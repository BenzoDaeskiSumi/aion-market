/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Gettulio — events of the Italian Aion 2 community: raid rooms of 10, opened with /raid (12 Nov, the user asked: no automatic daily list any more).
// Raids (RAIDS): Ludra, and since 25 Nov 2026 Corroded Decontamination Facility (the user asked; on Global every Sanctuary is 10 players in two parties of 5).
// A room = 2 parties of 1 tank + 1 cleric + 1 chanter + 2 DPS; members pick party and role; extras fill the same role's empty slot in the other party, else reserves.
//  * /raid quando [raid] [titolo] [note] [ping]: the board is posted in #🔥・ludra for every raid (KV raid:<id>, buttons lr:<id>:<party>:<role> / out / del / edit);
//    R.raid = key of RAIDS (missing = Ludra: rooms opened before 25 Nov); each raid has its emoji and colour, Ping Ludra is tagged for all of them.
//  * Each room has its own Discord role ('🔥 Ludra 12/11 21:30', '☣️ Corroded …'), given to everyone on the list (reserves too) and taken away when they leave:
//    Gettulio tags the role 1 hour before and again 15 minutes before; the role is deleted VOICE_TTL after the start.
//    The party voice channels are visible to every verified member (only the party + staff can join) and stay until the staff presses 🔒 Chiudi vocali.
//  * When the room is full: two TEMPORARY voice channels (one per party, only its 5 members + staff), kept in sync while people change.
//  * ✏️ Modifica (24 Nov): ephemeral panel = move people (le:/lm:), team (lx:), title/time/notes (lz:form -> modal lf:), call Ping Ludra again (lz:ping); staff only,
//    the room's creator gets title/time/notes. 🪑 Riserva = ONE button: role from the class role (Templar tank, Cleric, Chanter, else DPS), menu lv: to change it.
//  * Teams (18 Nov, the user asked): the staff builds named teams with /team; /raid team:<name> gives that team's members PRIORITY: when one of them takes
//    a seat held by a non-member, the non-member slides to the other party (same role, if free) or to the reserves, and gets a message. Rooms keep a copy
//    of the team (R.team = {id, name, m}) that /team changes update while the room is open.
// KV: raid:<id> = {title, t, ch, msg, note, by, byName, p, role, voice: [id, id] | null, pinged, called, done, team}; teams = {slug: {name, m: [uid]}}.
import {GUILD, verified, dapi, djson, oops, defer, hook, opt, uidOf, roleId, channelId, channels, isStaff, putErr, localDay, atLocal, TZ, STAFF_ROLES, charProfile, CLASS_EMOJI, plainBold} from './lib.js';
import {pollPress, pollsTick, testPoll} from './sondaggi.js';      // fashion week polls (28 Nov 2026)
const keyOf = async (env) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.DISCORD_TOKEN)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');

const LUDRA = {parties: 2};
// the raids a room can be for. info(t) = an extra line on the board (the Corroded event of 25 Nov - 16 Dec 2026: stats normalized to the event boss,
// Item Level 2,100; official patch notes of 25 Nov). A new raid = one more entry here + one more choice of /raid in commands.mjs.
const RAIDS = {
  ludra: {name: 'Ludra', emo: '🔥', color: 0xe8603c},
  corroded: {name: 'Corroded Decontamination Facility', emo: '☣️', color: 0x6fb43f,
    info: (t) => (t < Date.UTC(2026, 11, 16, 6) ? '☣️ **Evento fino al 16 dicembre**: statistiche livellate a quelle del boss, si entra con Item Level 2.100.' : '')},
};
const RA = (R) => RAIDS[R.raid] || RAIDS.ludra;
const VOICE_TTL = 3 * 36e5;                 // after this the room's role is deleted; the voice channels stay until an admin closes them
// KV lifetime: a day after the end, or 30 days while the room still has voice channels (so 'Chiudi vocali' keeps working)
const EXP = (R) => ({expiration: Math.floor(Math.max(R.t + VOICE_TTL + 864e5, R.voice ? Date.now() + 30 * 864e5 : 0) / 1000)});
const LU_ROLES = [['t', 'Tank', '🛡️', 1], ['c', 'Cleric', '✨', 1], ['ch', 'Chanter', '🎶', 1], ['d', 'DPS', '⚔️', 2]];
const TOT = LU_ROLES.reduce((a, [, , , n]) => a + n * LUDRA.parties, 0);
const hhmm = (t) => new Date(t).toLocaleTimeString('it-IT', {timeZone: TZ, hour: '2-digit', minute: '2-digit'});
const ddmm = (t) => new Date(t).toLocaleDateString('it-IT', {timeZone: TZ, day: '2-digit', month: '2-digit'});
const allIn = (R) => new Set([...R.p.flatMap((P) => Object.values(P).flat()), ...Object.values(R.r || {}).flat()]);
const RSV = (R) => LU_ROLES.flatMap(([k]) => (R.r?.[k] || []).map((u) => [k, u]));      // chosen reserves, in sign-up order per role
const dayName = (t) => new Date(t).toLocaleDateString('it-IT', {timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long'});
const emptyParties = () => [...Array(LUDRA.parties)].map(() => ({t: [], c: [], ch: [], d: []}));
const prio = (R) => new Set(R.team?.m || []);
// a team member goes first only in the role he has in the team (R.team.r[uid]; no role recorded = any role)
const hasPrio = (R, u, k) => prio(R).has(u) && (!R.team.r?.[u] || R.team.r[u] === k);
const teamFirst = (R, arr, k) => prio(R).size ? [...arr.filter((x) => hasPrio(R, x.u ?? x, k)), ...arr.filter((x) => !hasPrio(R, x.u ?? x, k))] : arr;
const TEAM_CAP = {t: 2, c: 2, ch: 2, d: 4};             // a team = one full room: 2 tank, 2 cleric, 2 chanter, 4 DPS
const roleOf = (k) => LU_ROLES.find((r) => r[0] === k);
const teamCount = (T) => `${T.m.length}/${Object.values(TEAM_CAP).reduce((a, b) => a + b, 0)}`;
const teamLines = (T, sep = '\n') => T.m.length ? LU_ROLES.flatMap(([k, , emo]) => T.m.filter((u) => (T.r?.[u] || '?') === k).map((u) => `${emo} <@${u}>`))
  .concat(T.m.filter((u) => !T.r?.[u]).map((u) => `❔ <@${u}>`)).join(sep) : '*ancora nessuno*';
function seat(R) {                    // sign-up order, but members of the room's team go first (they push the others to the other party or the reserves)
  const slots = R.p.map(() => ({})), res = [];
  for (const [k, , , n] of LU_ROLES) {
    let extra = [];
    R.p.forEach((P, pi) => { const q = teamFirst(R, P[k], k); slots[pi][k] = [...Array(n)].map((_, j) => q[j] || null); q.slice(n).forEach((u) => extra.push({pi, u})); });
    extra = teamFirst(R, extra, k).map(({pi, u}) => [pi, u]);
    for (const [pi, u] of extra) { const q = slots.findIndex((S) => S[k].includes(null)); if (q >= 0) slots[q][k][slots[q][k].indexOf(null)] = u; else res.push([k, pi, u]); }
  }
  return {slots, res};
}
const partyOf = (R) => seat(R).slots.map((S) => Object.values(S).flat().filter(Boolean));
const mains = (R) => new Set(partyOf(R).flat());
const free = (R) => TOT - mains(R).size;

function board(R, prefix) {
  const T = prio(R), who = (u) => (u ? `<@${u}>${T.has(u) ? ' ⭐' : ''}` : '*libero*'), past = Date.now() > R.t, ts = Math.floor(R.t / 1000), {slots, res} = seat(R);
  const fields = slots.map((S, p) => ({name: `Party ${p + 1}${R.voice?.[p] ? ` · 🔊 <#${R.voice[p]}>` : ''}`, inline: true,
    value: LU_ROLES.flatMap(([k, , emo]) => S[k].map((u) => `${emo} ${who(u)}`)).join('\n')}));
  const rs = [...RSV(R).map(([k, u]) => `${LU_ROLES.find((r) => r[0] === k)[2]} ${who(u)}`), ...res.map(([k, pi, u]) => `${LU_ROLES.find((r) => r[0] === k)[2]} ${who(u)} · voleva il Party ${pi + 1}`)];
  fields.push({name: `🪑 Riserve (${rs.length})`, inline: false, value: rs.join('\n') || '—'});
  const taken = TOT - free(R), btn = (id, label, emo, style, off = past) => ({type: 2, style, custom_id: `${prefix}:${id}`, label, emoji: {name: emo}, disabled: off});
  const STY = {t: 1, c: 3, ch: 3, d: 4};
  const A = RA(R), info = A.info?.(R.t);
  return {content: '', embeds: [{title: `${A.emo} ${R.title} · ${dayName(R.t)}`, color: past ? 0x5c5f66 : A.color,
      description: [...(R.title !== A.name ? [`${A.emo} **${A.name}**`] : []), `🕙 <t:${ts}:F> · <t:${ts}:R>`, ...(info ? [`\n${info}`] : []), R.note ? `\n${R.note}` : '',
        '\nScegli party e ruolo. Ogni party: 1 tank, 1 cleric, 1 chanter, 2 DPS.',
        R.team ? `👥 Priorità al team **${R.team.name}** (⭐): se uno di loro prende il tuo posto passi nell'altro party o in **riserva**, e torni dentro appena si libera un posto.` : '',
        'Se il tuo posto è preso ma nell\'altro party c\'è spazio per il tuo ruolo, ti metto lì; altrimenti vai in **riserva**. Se vuoi venire solo come riserva, premi **Riserva**: il ruolo lo prendo dalla tua classe e puoi cambiarlo.',
        R.role ? `Chi è in lista riceve il ruolo <@&${R.role}>: lo tagghiamo **un\'ora prima** e **15 minuti prima**.` : '',
        `\n**${taken}/${TOT}** posti presi${taken === TOT ? ' · 🔊 stanza piena: i vocali dei party sono qui sotto' : ' · quando la stanza è piena creo i vocali dei due party'}`].join('\n'),
      fields, footer: {text: (past ? 'Iscrizioni chiuse' : `${R.byName ? `Organizza ${R.byName} · ` : ''}Premi un altro pulsante per cambiare party o ruolo · lo staff può modificare la lista`) + `\n© 2026 BenzoDaeskiSumi · sistema di iscrizione originale di Gettulio: vietato copiarlo`}}],
    components: [...R.p.map((_, pi) => ({type: 1, components: LU_ROLES.map(([k, label, emo]) => btn(`${pi}:${k}`, `${pi + 1} · ${label}`, emo, STY[k]))})),
      {type: 1, components: [btn('res', 'Riserva', '🪑', 2), btn('out', 'Ritira', '✖️', 2), btn('edit', 'Modifica', '✏️', 2), btn('del', 'Annulla', '🗑️', 2), ...(R.voice ? [btn('close', 'Chiudi vocali (staff)', '🔒', 4, false)] : [])]}],
    allowed_mentions: {parse: []}};
}

// ---------- temporary voice channels of a full room ----------
const V = {VIEW: 0x400, CONNECT: 0x100000, SPEAK: 0x200000, STREAM: 0x200, VAD: 0x2000000, MOVE: 0x1000000, MANAGE: 0x10, HIST: 0x10000, SEND: 0x800};
const bits = (...k) => String(k.reduce((a, x) => a | V[x], 0));
async function voiceOverwrites(env, members) {
  const staff = (await Promise.all(STAFF_ROLES.map((n) => roleId(env, n)))).filter(Boolean);
  const ver = await roleId(env, 'Verificato'), osp = await roleId(env, 'Ospite');
  return [{id: GUILD, type: 0, allow: '0', deny: bits('VIEW', 'CONNECT')},
    ...(ver ? [{id: ver, type: 0, allow: bits('VIEW'), deny: bits('CONNECT')}] : []),
    ...(osp ? [{id: osp, type: 0, allow: bits('VIEW'), deny: bits('CONNECT')}] : []),
    {id: env.DISCORD_APP_ID, type: 1, allow: bits('VIEW', 'CONNECT', 'MANAGE', 'MOVE'), deny: '0'},
    ...staff.map((id) => ({id, type: 0, allow: bits('VIEW', 'CONNECT', 'SPEAK', 'STREAM', 'VAD', 'MOVE'), deny: '0'})),
    ...members.map((id) => ({id, type: 1, allow: bits('VIEW', 'CONNECT', 'SPEAK', 'STREAM', 'VAD', 'HIST', 'SEND'), deny: '0'}))];
}
async function syncVoice(env, R) {      // returns true when R changed (voice ids)
  const parties = partyOf(R);
  if (!R.voice) {
    if (free(R) > 0 || Date.now() > R.t + VOICE_TTL) return false;
    const cat = (await channels(env)).find((c) => c.type === 4 && /VOCALI/.test(c.name.normalize('NFKD')) || (c.type === 4 && c.name.includes('𝐕𝐎𝐂𝐀𝐋𝐈')));
    const ids = [];
    for (let p = 0; p < parties.length; p++) {
      const c = await djson(env, 'POST', `/guilds/${GUILD}/channels`, {name: `${RA(R).emo} ${R.title} ${hhmm(R.t)} · Party ${p + 1}`.slice(0, 100), type: 2, user_limit: 6,
        parent_id: cat?.id, permission_overwrites: await voiceOverwrites(env, parties[p])}, `${R.title}: stanza piena`);
      if (!c) { await putErr(env, 'voice_err', 'create failed (Manage Channels?)'); for (const id of ids) await dapi(env, 'DELETE', `/channels/${id}`); return false; }
      ids.push(c.id);
    }
    R.voice = ids;
    return true;
  }
  for (let p = 0; p < R.voice.length; p++)          // keep each party's channel on its current members
    await dapi(env, 'PATCH', `/channels/${R.voice[p]}`, {permission_overwrites: await voiceOverwrites(env, parties[p] || [])}, 'Party aggiornato');
  return false;
}
async function dropVoice(env, R) {
  for (const id of R.voice || []) await dapi(env, 'DELETE', `/channels/${id}`, undefined, `Fine di ${R.title}`);
  R.voice = null;
}
async function fullCall(env, R) {            // once, when the room fills up: tag the 10 with their channel
  const parties = partyOf(R);
  await dapi(env, 'POST', `/channels/${R.ch}/messages`, {content: `🔊 **${R.title}** delle ${hhmm(R.t)} al completo!\n` +
    parties.map((P, p) => `**Party ${p + 1}** <#${R.voice[p]}>: ${P.map((u) => `<@${u}>`).join(' ')}`).join('\n'), allowed_mentions: {users: parties.flat()}}).catch(() => {});
}

// ---------- moving people (members' buttons and staff edits go through the same place) ----------
const PLACE = (dest) => dest === 'out' ? 'fuori dalla lista' : `${dest[0] === 'r' ? 'Riserva' : `Party ${+dest.split(':')[0] + 1}`} · ${LU_ROLES.find((r) => r[0] === dest.split(':')[1])[1]}`;
async function place(env, ctx, R, kvKey, uid, dest) {        // dest = 'p:k' | 'out'
  const before = mains(R), beforeAll = allIn(R), wasFull = free(R) === 0;
  R.r ||= {t: [], c: [], ch: [], d: []};
  for (const P of [...R.p, R.r]) for (const [r] of LU_ROLES) P[r] = (P[r] || []).filter((x) => x !== uid);
  if (dest !== 'out') { const [pp, k] = dest.split(':'); (pp === 'r' ? R.r : R.p[+pp])[k].push(uid); }
  const created = await syncVoice(env, R);
  await env.KV.put(kvKey, JSON.stringify(R), EXP(R));
  const after = allIn(R);
  if (R.role) {                                               // the room's role follows the list
    if (after.has(uid) && !beforeAll.has(uid)) ctx.waitUntil(dapi(env, 'PUT', `/guilds/${GUILD}/members/${uid}/roles/${R.role}`, undefined, `Iscritto a ${R.title}`));
    if (!after.has(uid) && beforeAll.has(uid)) ctx.waitUntil(dapi(env, 'DELETE', `/guilds/${GUILD}/members/${uid}/roles/${R.role}`, undefined, `Uscito da ${R.title}`));
  }
  ctx.waitUntil(moved(env, R, before, uid));
  if (created && !wasFull) ctx.waitUntil(fullCall(env, R));
}
// after a change: who left the parties because a team member took their seat (always told), who got in from the reserves (told once the room was tagged)
async function moved(env, R, before, uid, why) {
  const now = mains(R), all = allIn(R), T = prio(R);
  const down = [...before].filter((u) => !now.has(u) && all.has(u) && u !== uid && !T.has(u));
  const up = [...now].filter((u) => !before.has(u) && u !== uid);
  const ref = R.msg ? {message_reference: {message_id: R.msg, fail_if_not_exists: false}} : {};
  if (down.length && T.size) await dapi(env, 'POST', `/channels/${R.ch}/messages`, {content: `⬇️ ${down.map((u) => `<@${u}>`).join(' ')} ${why || (uid ? `<@${uid}>, del team **${R.team.name}**, ha la precedenza` : `il team **${R.team.name}** ha la precedenza`)}: ${down.length > 1 ? 'siete' : 'sei'} in **riserva** per **${R.title}** delle ${hhmm(R.t)}. Se si libera un posto ${down.length > 1 ? 'tornate' : 'torni'} dentro da ${down.length > 1 ? 'soli' : 'solo'}.`,
    allowed_mentions: {users: down}, ...ref}).catch(() => {});
  if ((R.pinged || R.voice) && up.length)
    await dapi(env, 'POST', `/channels/${R.ch}/messages`, {content: `🔁 ${up.map((u) => `<@${u}>`).join(' ')} si è liberato un posto: sei nel party di **${R.title}** delle ${hhmm(R.t)}!`, allowed_mentions: {users: up}}).catch(() => {});
}
async function press(i, env, ctx) {
  const parts = i.data.custom_id.split(':'), key = parts[1], a = parts[2], b = parts[3], uid = uidOf(i), kvKey = 'raid:' + key;
  const R = JSON.parse(await env.KV.get(kvKey) || 'null');
  if (!R) return oops('Questa stanza non esiste più.');
  if (!R.msg && i.message?.id) { R.msg = i.message.id; R.ch = i.channel_id; }
  if (a === 'del') {
    if (uid !== R.by && !await isStaff(env, i)) return oops(`Solo chi l'ha creata (${R.byName}) o lo staff può annullarla.`);
    ctx.waitUntil(endRoom(env, R).then(() => env.KV.delete(kvKey)));
    return Response.json({type: 7, data: {content: '', embeds: [{title: `~~${R.title}~~`, color: 0x5c5f66, description: `Annullata da <@${uid}>.`}], components: [], allowed_mentions: {parse: []}}});
  }
  if (a === 'close') {
    if (!await isStaff(env, i)) return oops('Solo lo staff può chiudere i vocali del party.');
    if (!R.voice) return oops('Questa stanza non ha vocali aperti.');
    await dropVoice(env, R);
    if (Date.now() > R.t + VOICE_TTL && R.role) { await dapi(env, 'DELETE', `/guilds/${GUILD}/roles/${R.role}`, undefined, `Fine di ${R.title}`); R.role = null; }
    if (Date.now() > R.t + VOICE_TTL) R.done = true;
    await env.KV.put(kvKey, JSON.stringify(R), EXP(R));
    return Response.json({type: 7, data: board(R, `lr:${key}`)});
  }
  if (a === 'edit') {
    const staff = await isStaff(env, i);
    if (!staff && uid !== R.by) return oops('Solo lo staff (o chi ha aperto la stanza) può modificarla. Per cambiare il tuo posto premi un altro pulsante.');
    await env.KV.put(kvKey, JSON.stringify(R), EXP(R));
    return Response.json({type: 4, data: await editPanel(env, key, R, null, staff ? 'Cosa vuoi cambiare? Persone, team, titolo, orario o note.' : 'Puoi cambiare titolo, orario e note della tua stanza.', staff)});
  }
  if (Date.now() > R.t) return oops('Le iscrizioni sono chiuse: è già iniziato.');
  if (a === 'res') {                                          // one reserve button: role from the class, or ask
    const k = await classGuess(env, i);
    if (!k) return Response.json({type: 4, data: {flags: 64, content: `🪑 Con che ruolo vuoi stare in **riserva** per **${R.title}**?`, components: [resMenu(key, null)]}});
    return Response.json({type: 4, data: await reserveAs(env, ctx, R, key, uid, k)});
  }
  if (a !== 'out' && ((a !== 'r' && !R.p[+a]) || !LU_ROLES.some((r) => r[0] === b))) return oops('Pulsante non valido.');
  await place(env, ctx, R, kvKey, uid, a === 'out' ? 'out' : `${a}:${b}`);
  return Response.json({type: 7, data: board(R, `lr:${key}`)});
}

// ---------- staff edit panel (ephemeral): every setting of the room (24 Nov, the user asked: 'from the edit button change any setting, the team too') ----------
// rows: place select lm:<key>:<uid> (after picking someone) · user select le:<key> · team select lx:<key> · buttons lz:<key>:form (modal lf:<key>: title, time, notes) and
// lz:<key>:ping (calls Ping Ludra again while seats are free, at most every 30 min). The room's creator can open it too, but only for title/time/notes.
async function editPanel(env, key, R, uid, text, staff = true) {
  const rows = [];
  if (staff && uid) {
    const where = (() => { for (const [pi, P] of R.p.entries()) for (const [k] of LU_ROLES) if (P[k].includes(uid)) return `${pi}:${k}`; for (const [k] of LU_ROLES) if (R.r?.[k]?.includes(uid)) return `r:${k}`; return 'out'; })();
    rows.push({type: 1, components: [{type: 3, custom_id: `lm:${key}:${uid}`, placeholder: `Ora: ${PLACE(where)}`, options: [
      ...R.p.flatMap((_, pi) => LU_ROLES.map(([k, label, emo]) => ({label: `Party ${pi + 1} · ${label}`, value: `${pi}:${k}`, emoji: {name: emo}, default: where === `${pi}:${k}`}))),
      ...LU_ROLES.map(([k, label, emo]) => ({label: `Riserva · ${label}`, value: `r:${k}`, emoji: {name: '🪑'}, default: where === `r:${k}`})),
      {label: 'Togli dalla lista', value: 'out', emoji: {name: '✖️'}, default: where === 'out'}]}]});
  }
  if (staff) {
    rows.push({type: 1, components: [{type: 5, custom_id: `le:${key}`, placeholder: uid ? 'Sposta, aggiungi o togli un altro membro' : 'Sposta, aggiungi o togli un membro', min_values: 1, max_values: 1}]});
    const teams = await getTeams(env);
    const opts = Object.entries(teams).sort((a, b) => a[1].name.localeCompare(b[1].name, 'it')).slice(0, 24)
      .map(([id, T]) => ({label: `Team ${T.name}`.slice(0, 100), value: id, description: `${teamCount(T)} membri · priorità in lista`, emoji: {name: '👥'}, default: R.team?.id === id}));
    rows.push({type: 1, components: [{type: 3, custom_id: `lx:${key}`, placeholder: 'Team con la priorità', options: [{label: 'Nessun team', value: '-', emoji: {name: '➖'}, default: !R.team}, ...opts]}]});
  }
  rows.push({type: 1, components: [{type: 2, style: 1, custom_id: `lz:${key}:form`, label: 'Titolo, orario e note', emoji: {name: '📝'}},
    ...(staff ? [{type: 2, style: 2, custom_id: `lz:${key}:ping`, label: 'Richiama Ping Ludra', emoji: {name: '📣'}, disabled: free(R) === 0 || Date.now() > R.t}] : [])]});
  return {flags: 64, content: `✏️ **${R.title}** · ${dayName(R.t)} alle ${hhmm(R.t)}${R.team ? ` · 👥 team ${R.team.name}` : ''}\n${text}`, components: rows, allowed_mentions: {parse: []}};
}
const roomOf = async (env, key) => JSON.parse(await env.KV.get('raid:' + key) || 'null');
const byName = (i) => i.member?.nick || i.member?.user?.global_name || i.member?.user?.username;
const noteUnder = (env, R, content, mentions = {parse: []}) => R.msg ? dapi(env, 'POST', `/channels/${R.ch}/messages`, {content, allowed_mentions: mentions,
  message_reference: {message_id: R.msg, fail_if_not_exists: false}}).catch(() => {}) : null;
async function editPick(i, env) {                             // le:<key>  (user select)
  if (!await isStaff(env, i)) return oops('Solo lo staff può spostare le persone nella lista.');
  const key = i.data.custom_id.split(':')[1], R = await roomOf(env, key);
  if (!R) return oops('Questa stanza non esiste più.');
  const uid = i.data.values[0], u = i.data.resolved?.users?.[uid];
  if (u?.bot) return Response.json({type: 7, data: await editPanel(env, key, R, null, 'I bot non possono iscriversi. Scegli un membro.')});
  return Response.json({type: 7, data: await editPanel(env, key, R, uid, `Dove metto <@${uid}>? Se il posto è occupato va nell'altro party o in riserva, come con i pulsanti.`)});
}
async function editMove(i, env, ctx) {                        // lm:<key>:<uid>  (place select)
  if (!await isStaff(env, i)) return oops('Solo lo staff può spostare le persone nella lista.');
  const [, key, uid] = i.data.custom_id.split(':'), kvKey = 'raid:' + key, R = await roomOf(env, key);
  if (!R) return oops('Questa stanza non esiste più.');
  if (!R.msg) return oops('Non trovo il messaggio della lista: chiedi a qualcuno di premere un pulsante della lista, poi riprova.');
  const dest = i.data.values[0];
  await place(env, ctx, R, kvKey, uid, dest);
  const r = await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${key}`));
  if (!r.ok) await putErr(env, 'ev_err', `edit board ${r.status}`);
  ctx.waitUntil(noteUnder(env, R, `✏️ ${byName(i)} ha messo <@${uid}> ${dest === 'out' ? 'fuori dalla lista' : 'in ' + PLACE(dest)} di **${R.title}**.`, {users: [uid]}));
  return Response.json({type: 7, data: await editPanel(env, key, R, null, `✅ <@${uid}> → ${PLACE(dest)}. Vuoi cambiare altro?`)});
}
async function teamPick(i, env, ctx) {                        // lx:<key>  (team select)
  if (!await isStaff(env, i)) return oops('Solo lo staff può scegliere il team con la priorità.');
  const key = i.data.custom_id.split(':')[1], kvKey = 'raid:' + key, R = await roomOf(env, key);
  if (!R) return oops('Questa stanza non esiste più.');
  const v = i.data.values[0], before = mains(R), wasFull = free(R) === 0;
  if (v === '-') R.team = null;
  else {
    const T = (await getTeams(env))[v];
    if (!T) return Response.json({type: 7, data: await editPanel(env, key, R, null, 'Questo team non esiste più: scegline un altro.')});
    R.team = {id: v, name: T.name, m: [...T.m], r: {...(T.r || {})}};
  }
  const created = await syncVoice(env, R);
  await env.KV.put(kvKey, JSON.stringify(R), EXP(R));
  if (R.msg) await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${key}`));
  ctx.waitUntil(noteUnder(env, R, R.team ? `👥 ${byName(i)} ha dato la priorità al team **${R.team.name}** in **${R.title}**.` : `👥 ${byName(i)} ha tolto la priorità del team in **${R.title}**.`));
  if (R.team) ctx.waitUntil(moved(env, R, before, null));
  if (created && !wasFull) ctx.waitUntil(fullCall(env, R));
  return Response.json({type: 7, data: await editPanel(env, key, R, null, R.team ? `✅ Priorità al team **${R.team.name}**: i suoi membri passano davanti nel loro ruolo.` : '✅ Nessun team con la priorità.')});
}
async function panelButton(i, env, ctx) {                     // lz:<key>:form | lz:<key>:ping
  const [, key, what] = i.data.custom_id.split(':'), R = await roomOf(env, key), staff = await isStaff(env, i);
  if (!R) return oops('Questa stanza non esiste più.');
  if (what === 'form') {
    if (!staff && uidOf(i) !== R.by) return oops('Solo chi ha aperto la stanza o lo staff può cambiarne titolo, orario e note.');
    const input = (id, label, style, value, max, req, ph) => ({type: 1, components: [{type: 4, custom_id: id, label, style, max_length: max, required: req, ...(value ? {value} : {}), ...(ph ? {placeholder: ph} : {})}]});
    return Response.json({type: 9, data: {custom_id: `lf:${key}`, title: 'Modifica la stanza', components: [
      input('titolo', 'Titolo', 1, R.title, 60, true),
      input('quando', 'Quando (ora italiana)', 1, `${ddmm(R.t)} ${hhmm(R.t)}`, 40, true, 'es. 21:00 · domani 21 · sabato 21:30 · 25/11 21:00'),
      input('note', 'Note', 2, R.note || '', 300, false, 'facoltative')]}});
  }
  if (what === 'ping') {
    if (!staff) return oops('Solo lo staff può richiamare Ping Ludra.');
    if (Date.now() > R.t) return oops('La stanza è già iniziata.');
    const left = free(R);
    if (!left) return Response.json({type: 7, data: await editPanel(env, key, R, null, 'La stanza è piena: non serve richiamare nessuno.')});
    if (R.lastPing && Date.now() - R.lastPing < 30 * 6e4) return Response.json({type: 7, data: await editPanel(env, key, R, null, `Ping Ludra è già stato richiamato <t:${Math.floor(R.lastPing / 1000)}:R>: aspetta mezz'ora tra un richiamo e l'altro.`)});
    const ping = await roleId(env, 'Ping Ludra');
    if (!ping || !R.msg) return Response.json({type: 7, data: await editPanel(env, key, R, null, 'Non trovo il ruolo Ping Ludra o il messaggio della lista.')});
    R.lastPing = Date.now();
    await env.KV.put('raid:' + key, JSON.stringify(R), EXP(R));
    ctx.waitUntil(noteUnder(env, R, `<@&${ping}> servono ancora **${left}** ${left === 1 ? 'posto' : 'posti'} per **${R.title}** <t:${Math.floor(R.t / 1000)}:R>: firmate nella lista qui sopra!`, {roles: [ping]}));
    return Response.json({type: 7, data: await editPanel(env, key, R, null, `📣 Ping Ludra richiamato: mancano ${left} ${left === 1 ? 'posto' : 'posti'}.`)});
  }
  return oops('Pulsante non valido.');
}
async function formSave(i, env, ctx) {                        // lf:<key>  (modal: title, time, notes)
  const key = i.data.custom_id.split(':')[1], kvKey = 'raid:' + key, R = await roomOf(env, key), staff = await isStaff(env, i);
  if (!R) return oops('Questa stanza non esiste più.');
  if (!staff && uidOf(i) !== R.by) return oops('Solo chi ha aperto la stanza o lo staff può cambiarne titolo, orario e note.');
  const val = (id) => String((i.data.components || []).flatMap((r) => r.components || [r.component]).find((c) => c?.custom_id === id)?.value ?? '').trim();
  const title = val('titolo').slice(0, 60) || R.title, note = val('note').slice(0, 300), q = val('quando');
  const t = q && q !== `${ddmm(R.t)} ${hhmm(R.t)}` ? parseQuando(q) : R.t;
  if (!t) return oops('Non ho capito l\'orario. Esempi: `21:00`, `domani 21`, `sabato 21:30`, `25/11 21:00` (ora italiana).');
  if (t !== R.t && t < Date.now()) return oops('Il nuovo orario è già passato.');
  const changes = [];
  if (title !== R.title) changes.push(`titolo **${title}**`);
  if (t !== R.t) changes.push(`orario <t:${Math.floor(t / 1000)}:F> (<t:${Math.floor(t / 1000)}:R>)`);
  if (note !== (R.note || '')) changes.push(note ? 'note aggiornate' : 'note tolte');
  if (!changes.length) return Response.json({type: 7, data: await editPanel(env, key, R, null, 'Nessun cambiamento.', staff)});
  const timeMoved = t !== R.t;
  Object.assign(R, {title, t, note});
  if (timeMoved) { R.pinged = false; R.called = false; R.done = false; }          // the 1 h / 15 min tags start again for the new time
  if (R.role) ctx.waitUntil(dapi(env, 'PATCH', `/guilds/${GUILD}/roles/${R.role}`, {name: `${RA(R).emo} ${title} ${ddmm(t)} ${hhmm(t)}`.slice(0, 100)}, 'Stanza modificata'));
  for (const [p, id] of (R.voice || []).entries()) ctx.waitUntil(dapi(env, 'PATCH', `/channels/${id}`, {name: `${RA(R).emo} ${title} ${hhmm(t)} · Party ${p + 1}`.slice(0, 100)}, 'Stanza modificata'));
  await env.KV.put(kvKey, JSON.stringify(R), EXP(R));
  if (R.msg) await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${key}`));
  ctx.waitUntil(noteUnder(env, R, `✏️ ${timeMoved && R.role ? `<@&${R.role}> ` : ''}${byName(i)} ha modificato la stanza: ${changes.join(' · ')}.`, timeMoved && R.role ? {roles: [R.role]} : {parse: []}));
  return Response.json({type: 7, data: await editPanel(env, key, R, null, `✅ Modificato: ${changes.join(' · ')}.${timeMoved && R.role ? ' Ho avvisato chi è in lista.' : ''}`, staff)});
}
// ---------- one reserve button (24 Nov, the user asked): the role comes from the member's class (Templar -> tank, Cleric, Chanter, the rest DPS); a menu only they see changes it ----------
const CLASS_ROLE = {Templar: 't', Cleric: 'c', Chanter: 'ch'};
async function classGuess(env, i) {
  const mine = new Set(i.member?.roles || []);
  for (const c of ['Templar', 'Cleric', 'Chanter', 'Gladiator', 'Assassin', 'Ranger', 'Sorcerer', 'Spiritmaster']) { const id = await roleId(env, c); if (id && mine.has(id)) return CLASS_ROLE[c] || 'd'; }
  return null;
}
const resMenu = (key, k) => ({type: 1, components: [{type: 3, custom_id: `lv:${key}`, placeholder: 'Con che ruolo stai in riserva?', options: LU_ROLES.map(([r, label, emo]) => ({label, value: r, emoji: {name: emo}, default: r === k}))}]});
async function reserveAs(env, ctx, R, key, uid, k) {
  await place(env, ctx, R, 'raid:' + key, uid, `r:${k}`);
  if (R.msg) ctx.waitUntil(dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${key}`)));
  return {flags: 64, content: `🪑 Sei in **riserva** come **${roleOf(k)[1]}** per **${R.title}** delle ${hhmm(R.t)}: se si libera un posto per il tuo ruolo entri da solo. Ruolo sbagliato? Cambialo qui sotto.`, components: [resMenu(key, k)]};
}
async function resPick(i, env, ctx) {                         // lv:<key>  (reserve role select)
  const key = i.data.custom_id.split(':')[1], R = await roomOf(env, key), k = i.data.values[0];
  if (!R) return oops('Questa stanza non esiste più.');
  if (Date.now() > R.t) return oops('Le iscrizioni sono chiuse: è già iniziato.');
  if (!roleOf(k)) return oops('Ruolo non valido.');
  return Response.json({type: 7, data: await reserveAs(env, ctx, R, key, uidOf(i), k)});
}

// ---------- cron: tags 1 hour and 15 minutes before, cleanup after ----------
async function endRoom(env, R) {
  await dropVoice(env, R);
  if (R.role) { await dapi(env, 'DELETE', `/guilds/${GUILD}/roles/${R.role}`, undefined, `Fine di ${R.title}`); R.role = null; }
}
const lineup = (R) => partyOf(R).map((m, p) => `**Party ${p + 1}**${R.voice?.[p] ? ` <#${R.voice[p]}>` : ''}: ${m.map((u) => `<@${u}>`).join(' ') || '—'}`).join('\n');
async function roomsTick(env) {
  const now = Date.now();
  for (const {name: k} of (await env.KV.list({prefix: 'raid:'})).keys) {
    const R = JSON.parse(await env.KV.get(k) || 'null'); if (!R || R.done || !Array.isArray(R.p)) continue;   // old-style lists (before 12 Nov) have no parties
    if (R.v !== 2 && R.t > now) { await upgradeRoom(env, k, R); continue; }
    if (R.ui !== 5 && R.voice) for (const [p, m] of partyOf(R).entries()) if (R.voice[p]) await dapi(env, 'PATCH', `/channels/${R.voice[p]}`, {permission_overwrites: await voiceOverwrites(env, m)}, 'Vocali visibili a tutti');
    if (R.ui !== 5 && R.msg) {        // boards posted before the newest buttons: redraw them once
      const r = await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${k.slice(5)}`));
      if (r.ok) { R.ui = 5; await env.KV.put(k, JSON.stringify(R), EXP(R)); }
    }
    let dirty = false;
    const tag = R.role ? `<@&${R.role}>` : [...allIn(R)].map((u) => `<@${u}>`).join(' '), am = R.role ? {roles: [R.role]} : {users: [...allIn(R)].slice(0, 100)};
    if (now > R.t + VOICE_TTL) {
      if (R.role) { await dapi(env, 'DELETE', `/guilds/${GUILD}/roles/${R.role}`, undefined, `Fine di ${R.title}`); R.role = null; dirty = true; }
      if (!R.voice) { R.done = true; dirty = true; }
      if (R.voice && !R.closeNote) {          // the board gets the close button; voices stay until the staff closes them
        R.closeNote = true; dirty = true;
        if (R.msg) await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${k.slice(5)}`));
      }
    }
    else if (!R.pinged && R.t - now <= 61 * 6e4 && R.t - now > 20 * 6e4) {
      R.pinged = true; dirty = true;
      const res = [...RSV(R).map(([, u]) => u), ...seat(R).res.map(([, , u]) => u)];
      if (allIn(R).size) await dapi(env, 'POST', `/channels/${R.ch}/messages`, {allowed_mentions: am, content: `⏰ ${tag} **${R.title}** inizia <t:${Math.floor(R.t / 1000)}:R>, alle ${hhmm(R.t)}.\n` + lineup(R) +
        (res.length ? `\n🪑 **Riserve:** ${res.map((u) => `<@${u}>`).join(' ')}: restate disponibili, se qualcuno si ritira vi taggo.` : '') +
        (free(R) ? `\nMancano ancora **${free(R)}** posti.` : '')});
    } else if (!R.called && R.t - now <= 16 * 6e4 && R.t - now > -5 * 6e4) {
      R.called = true; dirty = true;
      if (allIn(R).size) await dapi(env, 'POST', `/channels/${R.ch}/messages`, {allowed_mentions: am, content: `${RA(R).emo} ${tag} **${R.title}** tra 15 minuti! Entrate nel vocale del vostro party.\n` + lineup(R)});
    }
    if (dirty) await env.KV.put(k, JSON.stringify(R), EXP(R));
  }
}
// rooms opened before the 12 Nov evening update (no role, old buttons, maybe outside #ludra): give them a role, give it to everyone
// already signed up, and re-post the board in #ludra with the new buttons (the old message is deleted). Runs once per room (R.v = 2).
async function upgradeRoom(env, k, R) {
  const id = k.slice(5), ludra = await channelId(env, '・ludra') || R.ch;
  let old = R.msg ? {id: R.msg} : null;
  if (!old && R.ch) old = ((await djson(env, 'GET', `/channels/${R.ch}/messages?limit=100`)) || [])
    .find((m) => m.author?.id === env.DISCORD_APP_ID && JSON.stringify(m.components || []).includes(`"lr:${id}:`));
  const role = await djson(env, 'POST', `/guilds/${GUILD}/roles`, {name: `🔥 ${R.title} ${ddmm(R.t)} ${hhmm(R.t)}`.slice(0, 100), color: 0xe8603c, mentionable: true, hoist: false}, `Stanza ${R.title}`);
  R.role = role?.id || null;
  if (R.role) for (const u of allIn(R)) await dapi(env, 'PUT', `/guilds/${GUILD}/members/${u}/roles/${R.role}`, undefined, `Iscritto a ${R.title}`);
  const posted = await djson(env, 'POST', `/channels/${ludra}/messages`, board(R, `lr:${id}`));
  if (!posted) return false;
  if (old) await dapi(env, 'DELETE', `/channels/${R.ch}/messages/${old.id}`, undefined, 'Lista rifatta con i nuovi pulsanti');
  Object.assign(R, {ch: ludra, msg: posted.id, v: 2});
  await env.KV.put(k, JSON.stringify(R), EXP(R));
  return true;
}
// tonight's automatic list (22:00) still had sign-ups when it was switched off: turn it into a /raid room with the same people (once)
async function convertDaily(env) {
  const d = localDay(Date.now()), key = `ludra:${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`, t = atLocal(d.y, d.m, d.d, 22 * 60);
  const old = JSON.parse(await env.KV.get(key) || 'null');
  if (!old || !Array.isArray(old.p) || t < Date.now()) return 'none';
  const R = {title: 'Ludra', t, note: '', by: null, byName: 'Gettulio', ch: await channelId(env, '・ludra'), msg: null, p: old.p, voice: old.voice || null, pinged: false, called: false};
  if (!allIn(R).size) { await env.KV.delete(key); return 'empty'; }
  const k = 'raid:' + crypto.randomUUID().slice(0, 8);
  await env.KV.put(k, JSON.stringify(R), EXP(R));
  const ok = await upgradeRoom(env, k, R);
  if (ok) await env.KV.delete(key);
  return ok ? `converted ${allIn(R).size}` : 'failed';
}
async function dropOldDaily(env) {        // the automatic daily list was switched off on 12 Nov: delete its last board once
  const msg = await env.KV.get('cfg:ludra_msg'); if (!msg) return;
  const ch = await channelId(env, '・ludra');
  if (ch) await dapi(env, 'DELETE', `/channels/${ch}/messages/${msg}`, undefined, 'Lista automatica sostituita da /raid');
  await env.KV.delete('cfg:ludra_msg'); await env.KV.delete('cfg:ludra_day');
}

// ---------- /raid = a raid room (Ludra or Corroded Decontamination Facility, RAIDS) ----------
const GIORNI = {dom: 0, domenica: 0, lun: 1, lunedi: 1, 'lunedì': 1, mar: 2, martedi: 2, 'martedì': 2, mer: 3, mercoledi: 3, 'mercoledì': 3, gio: 4, giovedi: 4, 'giovedì': 4, ven: 5, venerdi: 5, 'venerdì': 5, sab: 6, sabato: 6};
function parseQuando(txt, now = Date.now()) {
  const t = String(txt || '').toLowerCase().trim().replace(/\s+alle\s+|\s+ore\s+/g, ' ');
  const tm = t.match(/(\d{1,2})(?:[:.](\d{2}))?\s*$/);
  if (!tm || +tm[1] > 23 || +(tm[2] || 0) > 59) return null;
  const min = +tm[1] * 60 + +(tm[2] || 0), head = t.slice(0, tm.index).trim(), today = localDay(now);
  const dm = head.match(/^(\d{1,2})[/-](\d{1,2})$/);
  if (dm) { let ts = atLocal(today.y, +dm[2], +dm[1], min); if (ts < now - 864e5) ts = atLocal(today.y + 1, +dm[2], +dm[1], min); return ts; }
  let day;
  if (!head || head === 'oggi' || head === 'stasera') day = 0; else if (head === 'domani') day = 1; else if (head in GIORNI) day = (GIORNI[head] - today.dow + 7) % 7; else return null;
  const d = localDay(now + day * 864e5);
  let ts = atLocal(d.y, d.m, d.d, min);
  if (ts < now - 5 * 6e4) { if (head === 'oggi' || head === 'stasera') return null; const d2 = localDay(now + (head ? day + 7 : 1) * 864e5); ts = atLocal(d2.y, d2.m, d2.d, min); }
  return ts;
}
// ---------- teams (staff): /team crea|aggiungi|togli|lista|elimina ----------
const slugT = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const getTeams = async (env) => JSON.parse(await env.KV.get('teams') || '{}');
const findTeam = (teams, v) => teams[v] ? v : Object.keys(teams).find((k) => k === slugT(v) || teams[k].name.toLowerCase() === String(v || '').toLowerCase());
async function teamChoices(env, q) {
  const teams = await getTeams(env), s = slugT(q);
  return Object.entries(teams).filter(([k, T]) => !s || k.includes(s) || T.name.toLowerCase().includes(String(q).toLowerCase()))
    .slice(0, 25).map(([k, T]) => ({name: `${T.name} · ${teamCount(T)}`.slice(0, 100), value: k}));
}
async function syncTeamRooms(env, ctx, id, T) {            // a team changed: open rooms that use it follow (board redrawn, people moved told)
  for (const {name: k} of (await env.KV.list({prefix: 'raid:'})).keys) {
    const R = JSON.parse(await env.KV.get(k) || 'null');
    if (!R || R.v !== 2 || R.team?.id !== id || R.done || Date.now() > R.t) continue;
    const before = mains(R);
    R.team = T ? {id, name: T.name, m: [...T.m], r: {...(T.r || {})}} : null;
    await env.KV.put(k, JSON.stringify(R), EXP(R));
    if (R.msg) await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${k.slice(5)}`));
    if (T) ctx.waitUntil(moved(env, R, before, null));
  }
}
// read-only #👥・team: ONE Gettulio message with every team and its members, rewritten after each /team change (KV teams_msg = message id)
async function teamBoard(env) {
  let ch = await channelId(env, '・team');
  if (!ch) ch = (await djson(env, 'GET', `/guilds/${GUILD}/channels`) || []).find((c) => c.name.endsWith('・team'))?.id;
  if (!ch) return 'no channel';
  const teams = Object.values(await getTeams(env)).sort((a, b) => a.name.localeCompare(b.name, 'it'));
  const fields = teams.slice(0, 25).map((T) => {
    let v = teamLines(T);
    if (v.length > 1024) v = v.slice(0, 1000).replace(/\n[^\n]*$/, '') + '\n…';
    return {name: `⭐ ${T.name} · ${teamCount(T)}`, value: v, inline: true};
  });
  const body = {content: '', allowed_mentions: {parse: []}, embeds: [{color: 0xe8603c, title: '👥 Team dei raid',
    description: ['Ogni team ha al massimo 2 tank, 2 cleric, 2 chanter e 4 DPS, un suo ruolo 👥 e un canale privato che vedono solo i suoi membri. Quando lo staff apre una stanza con `/raid` e sceglie un team, i suoi membri hanno la **precedenza** nel loro ruolo: se uno di loro prende un posto già occupato, chi c\'era passa nell\'altro party o in riserva, e torna dentro appena si libera un posto.',
      '', teams.length ? 'Questa lista si aggiorna da sola.' : 'Non c\'è ancora nessun team.'].join('\n'),
    fields, footer: {text: `I team li gestisce lo staff con /team\n© 2026 BenzoDaeskiSumi · sistema di iscrizione originale di Gettulio: vietato copiarlo`}, timestamp: new Date().toISOString()}]};
  const old = await env.KV.get('teams_msg');
  if (old) {
    const [och, mid] = old.split(':');
    if (och === ch) { const r = await dapi(env, 'PATCH', `/channels/${ch}/messages/${mid}`, body); if (r.ok) return 'edited'; if (r.status !== 404) return 'edit ' + r.status; }
  }
  const m = await djson(env, 'POST', `/channels/${ch}/messages`, body);
  if (!m) return 'post failed';
  await env.KV.put('teams_msg', `${ch}:${m.id}`);
  return 'posted';
}
// ---------- private space per team (24 Nov, the user asked: 'every static team gets its own text channel, e.g. le carrozzine: give them the role, make the channel private') ----------
// role '👥 <name>' (mentionable) on every member + text channel '👥・<slug>' in the category 『👥 𝐓𝐄𝐀𝐌』 (after ⚔️ GIOCO), visible only to that role (admins see all anyway).
// KV teams[slug].role / .ch / .sv (the members the role was last given to: the sync adds/removes only the difference). syncTeamSpace() runs after every /team change,
// the */15 cron catches up teams not in sync (1 per run) and /tick does all. /team elimina deletes the role and ARCHIVES the channel ('🗄️・<slug>', admins only): the chat is never deleted.
const P = {VIEW: 1n << 10n, SEND: 1n << 11n, EMBED: 1n << 14n, ATTACH: 1n << 15n, HIST: 1n << 16n, EXT_EMOJI: 1n << 18n, REACT: 1n << 6n, MANAGE_CH: 1n << 4n,
  PUB_THREADS: 1n << 35n, EXT_STICKERS: 1n << 37n, SEND_THREADS: 1n << 38n};
const pb = (...k) => String(k.reduce((a, x) => a | P[x], 0n));
const TEAM_CAT = '『👥 𝐓𝐄𝐀𝐌』';
const MEMBER_BITS = pb('VIEW', 'SEND', 'HIST', 'EMBED', 'ATTACH', 'REACT', 'EXT_EMOJI', 'EXT_STICKERS', 'PUB_THREADS', 'SEND_THREADS');
const teamSynced = (T) => T.role && T.ch && [...(T.sv || [])].sort().join() === [...T.m].sort().join();
async function teamCategory(env) {
  const known = await env.KV.get('team_cat');
  if (known && (await dapi(env, 'GET', `/channels/${known}`)).ok) return known;
  const all = await djson(env, 'GET', `/guilds/${GUILD}/channels`) || [];
  let cat = all.find((c) => c.type === 4 && c.name === TEAM_CAT);
  if (!cat) {
    cat = await djson(env, 'POST', `/guilds/${GUILD}/channels`, {name: TEAM_CAT, type: 4, permission_overwrites: [
      {id: GUILD, type: 0, allow: '0', deny: pb('VIEW')},
      {id: env.DISCORD_APP_ID, type: 1, allow: pb('VIEW', 'SEND', 'HIST', 'MANAGE_CH'), deny: '0'}]}, 'Categoria dei canali privati dei team');
    if (!cat) return null;
    const cats = all.filter((c) => c.type === 4).sort((a, b) => a.position - b.position), gi = cats.findIndex((c) => /GIOCO/.test(plainBold(c.name)));
    if (gi >= 0) { cats.splice(gi + 1, 0, cat); await dapi(env, 'PATCH', `/guilds/${GUILD}/channels`, cats.map((c, j) => ({id: c.id, position: j})), 'Team dopo GIOCO'); }
  }
  await env.KV.put('team_cat', cat.id);
  return cat.id;
}
async function syncTeamSpace(env, slug) {
  const T = (await getTeams(env))[slug];
  if (!T) return 'gone';
  const out = {role: T.role, ch: T.ch, sv: [...(T.sv || [])]};
  // the role
  const allRoles = await djson(env, 'GET', `/guilds/${GUILD}/roles`) || [];
  if (!out.role || !allRoles.some((r) => r.id === out.role)) {
    const r = await djson(env, 'POST', `/guilds/${GUILD}/roles`, {name: `👥 ${T.name}`.slice(0, 100), mentionable: true, permissions: '0'}, `Team ${T.name}`);
    if (!r) return 'role failed';
    out.role = r.id; out.sv = [];
  }
  // the private channel
  const chan = out.ch ? await djson(env, 'GET', `/channels/${out.ch}`) : null;
  if (!chan) {
    const cat = await teamCategory(env);
    const c = await djson(env, 'POST', `/guilds/${GUILD}/channels`, {name: `👥・${slug}`.slice(0, 100), type: 0, parent_id: cat || undefined,
      topic: `Canale privato del team ${T.name}: lo vedono solo i suoi membri.`,
      permission_overwrites: [{id: GUILD, type: 0, allow: '0', deny: pb('VIEW')},
        {id: env.DISCORD_APP_ID, type: 1, allow: pb('VIEW', 'SEND', 'HIST', 'MANAGE_CH'), deny: '0'},
        {id: out.role, type: 0, allow: MEMBER_BITS, deny: '0'}]}, `Team ${T.name}: canale privato`);
    if (!c) return 'channel failed';
    out.ch = c.id;
    await dapi(env, 'POST', `/channels/${c.id}/messages`, {allowed_mentions: {parse: []}, embeds: [{color: 0xe8603c, title: `👥 ${T.name}`,
      description: `Questo è il canale privato del vostro team: lo vedete solo voi (e gli admin del server).\nPer chiamarvi tutti insieme taggate <@&${out.role}>.\n\nIl ruolo lo dà e lo toglie Gettulio quando lo staff cambia il team con \`/team\`.`,
      footer: {text: '© 2026 BenzoDaeskiSumi · Gettulio'}}]});
  } else if (!(chan.permission_overwrites || []).some((o) => o.id === out.role)) {
    await dapi(env, 'PUT', `/channels/${out.ch}/permissions/${out.role}`, {type: 0, allow: MEMBER_BITS, deny: '0'}, `Team ${T.name}`);
  }
  // the members: only the difference since the last sync
  const add = T.m.filter((u) => !out.sv.includes(u)), rem = out.sv.filter((u) => !T.m.includes(u));
  for (const u of add) { const r = await dapi(env, 'PUT', `/guilds/${GUILD}/members/${u}/roles/${out.role}`, undefined, `Team ${T.name}`); if (r.ok || r.status === 404) out.sv.push(u); }
  for (const u of rem) { const r = await dapi(env, 'DELETE', `/guilds/${GUILD}/members/${u}/roles/${out.role}`, undefined, `Fuori dal team ${T.name}`); if (r.ok || r.status === 404) out.sv = out.sv.filter((x) => x !== u); }
  const fresh = await getTeams(env);             // write on the latest list (a /team command may have run meanwhile)
  if (!fresh[slug]) return 'gone';
  Object.assign(fresh[slug], out);
  await env.KV.put('teams', JSON.stringify(fresh));
  return `ok +${add.length} -${rem.length}`;
}
async function archiveTeamSpace(env, slug, T) {
  if (T.role) await dapi(env, 'DELETE', `/guilds/${GUILD}/roles/${T.role}`, undefined, `Team ${T.name} eliminato`);
  if (T.ch) {
    await dapi(env, 'PATCH', `/channels/${T.ch}`, {name: `🗄️・${slug}`.slice(0, 100), topic: `Archivio del team ${T.name} (eliminato): lo vedono solo gli admin.`}, `Team ${T.name} eliminato`);
    await dapi(env, 'POST', `/channels/${T.ch}/messages`, {content: `🗄️ Il team **${T.name}** è stato eliminato: questo canale resta come archivio, visibile solo agli admin. Se non serve più, un admin può cancellarlo a mano.`, allowed_mentions: {parse: []}});
  }
}
async function teamSpacesTick(env, max = 1) {     // the cron does one team per run: the Worker has ~50 calls per run in all
  const teams = await getTeams(env), todo = Object.keys(teams).filter((k) => !teamSynced(teams[k])).slice(0, max), res = {};
  for (const k of todo) res[k] = await syncTeamSpace(env, k).catch((e) => 'err ' + String(e?.message || e).slice(0, 120));
  if (Object.values(res).some((v) => !String(v).startsWith('ok'))) await putErr(env, 'team_err', JSON.stringify(res).slice(0, 300)); else if (todo.length) await env.KV.delete('team_err');
  return res;
}
async function teamCmd(i, env, ctx) {
  if (!await isStaff(env, i)) return oops('Solo lo staff può gestire i team.');
  const sub = i.data.options?.[0]?.name, teams = await getTeams(env), name = String(opt(i.data, 'nome') || '').trim(), key = findTeam(teams, name);
  const say = (content) => Response.json({type: 4, data: {content, flags: 64, allowed_mentions: {parse: []}}});
  const list = (T) => teamLines(T, ' · ');
  if (sub === 'lista') {
    if (name) return key ? say(`👥 **${teams[key].name}** (${teamCount(teams[key])}): ${list(teams[key])}`) : say(`Non trovo il team **${name}**.`);
    const all = Object.values(teams);
    return say(all.length ? all.map((T) => `👥 **${T.name}** (${teamCount(T)}): ${list(T)}`).join('\n').slice(0, 1900) : 'Non c\'è ancora nessun team: crealo con `/team crea`.');
  }
  if (sub === 'crea') {
    const id = slugT(name);
    if (!id) return say('Scrivi un nome per il team.');
    if (teams[id]) return say(`Il team **${teams[id].name}** esiste già.`);
    teams[id] = {name: name.slice(0, 40), m: [], r: {}};
    await env.KV.put('teams', JSON.stringify(teams));
    ctx.waitUntil(teamBoard(env)); ctx.waitUntil(syncTeamSpace(env, id).catch(() => {}));
    return say(`✅ Team **${teams[id].name}** creato, con il suo ruolo **👥 ${teams[id].name}** e un canale privato (arrivano tra qualche secondo). Aggiungi i membri con \`/team aggiungi\` (scegli il ruolo: massimo 2 tank, 2 cleric, 2 chanter, 4 DPS): ricevono il ruolo e vedono il canale. Poi sceglilo quando apri una stanza con \`/raid\`.`);
  }
  let key2 = key;
  if (!key2 && sub === 'imposta' && slugT(name)) { key2 = slugT(name); teams[key2] = {name: name.slice(0, 40), m: [], r: {}}; }   // imposta also creates the team
  if (!key2) return say(`Non trovo il team **${name}**: scegli dai suggerimenti.`);
  const T = teams[key2];
  if (sub === 'elimina') {
    delete teams[key2];
    await env.KV.put('teams', JSON.stringify(teams));
    ctx.waitUntil(syncTeamRooms(env, ctx, key2, null)); ctx.waitUntil(teamBoard(env)); ctx.waitUntil(archiveTeamSpace(env, key2, T).catch(() => {}));
    return say(`🗑️ Team **${T.name}** eliminato: tolto il ruolo, il canale resta come archivio visibile solo agli admin (cancellalo a mano se non serve). Nelle stanze già aperte con questo team non c'è più la priorità.`);
  }
  if (sub === 'imposta') {               // the whole team in one command: one user option per seat, the seat gives the role
    const SLOTS = [['tank', 't'], ['tank2', 't'], ['cleric', 'c'], ['cleric2', 'c'], ['chanter', 'ch'], ['chanter2', 'ch'], ['dps', 'd'], ['dps2', 'd'], ['dps3', 'd'], ['dps4', 'd']];
    const picks = SLOTS.map(([n, k]) => [opt(i.data, n), k]).filter(([u]) => u && !i.data.resolved?.users?.[u]?.bot);
    if (!picks.length) return say('Scegli almeno un membro nelle caselle tank / cleric / chanter / dps.');
    const dup = picks.map(([u]) => u).find((u, j, a) => a.indexOf(u) !== j);
    if (dup) return say(`<@${dup}> è in due caselle: ognuno ha un ruolo solo.`);
    T.r ||= {};
    const fresh = opt(i.data, 'da_zero') === true, set = new Set(picks.map(([u]) => u));
    const keep = fresh ? [] : T.m.filter((u) => !set.has(u));
    for (const [k] of LU_ROLES) {
      const n = keep.filter((u) => T.r[u] === k).length + picks.filter(([, r]) => r === k).length;
      if (n > TEAM_CAP[k]) return say(`Così il team **${T.name}** avrebbe ${n} ${roleOf(k)[1]} (massimo ${TEAM_CAP[k]}): ` +
        `ci sono già ${keep.filter((u) => T.r[u] === k).map((u) => `<@${u}>`).join(' ')}. Toglili prima con \`/team togli\`, oppure usa \`da_zero: True\` per rifare il team da capo.`);
    }
    T.m = [...keep, ...picks.map(([u]) => u)];
    T.r = Object.fromEntries([...keep.map((u) => [u, T.r[u]]).filter(([, r]) => r), ...picks]);
    await env.KV.put('teams', JSON.stringify(teams));
    ctx.waitUntil(syncTeamRooms(env, ctx, key2, T)); ctx.waitUntil(teamBoard(env)); ctx.waitUntil(syncTeamSpace(env, key2).catch(() => {}));
    return say(`✅ Team **${T.name}** ${fresh ? 'rifatto da capo' : 'aggiornato'} (${teamCount(T)}):\n${teamLines(T)}\nLe stanze già aperte con questo team si aggiornano.`);
  }
  const users = ['utente', 'utente2', 'utente3', 'utente4', 'utente5'].map((n) => opt(i.data, n)).filter(Boolean).filter((u) => !i.data.resolved?.users?.[u]?.bot);
  if (!users.length) return say('Scegli almeno un membro (i bot non contano).');
  T.r ||= {};
  if (sub === 'aggiungi') {
    const k = opt(i.data, 'ruolo');
    if (!TEAM_CAP[k]) return say('Scegli il ruolo: Tank, Cleric, Chanter o DPS.');
    const others = T.m.filter((u) => T.r[u] === k && !users.includes(u)).length, room = TEAM_CAP[k] - others;
    if (users.length > room) return say((room <= 0 ? `Il team **${T.name}** ha già ${TEAM_CAP[k]} ${roleOf(k)[1]} (il massimo): togli prima qualcuno con \`/team togli\`.`
      : `Nel team **${T.name}** c'è posto solo per ${room} ${roleOf(k)[1]} in più (massimo ${TEAM_CAP[k]}): aggiungine di meno.`) +
      `\n${roleOf(k)[1]} ora: ${T.m.filter((u) => T.r[u] === k).map((u) => `<@${u}>`).join(' ') || 'nessuno'}`);
    users.forEach((u) => { if (!T.m.includes(u)) T.m.push(u); T.r[u] = k; });
  }
  if (sub === 'togli') { T.m = T.m.filter((u) => !users.includes(u)); users.forEach((u) => delete T.r[u]); }
  await env.KV.put('teams', JSON.stringify(teams));
  ctx.waitUntil(syncTeamRooms(env, ctx, key2, T)); ctx.waitUntil(teamBoard(env)); ctx.waitUntil(syncTeamSpace(env, key2).catch(() => {}));
  const rk = sub === 'aggiungi' ? roleOf(opt(i.data, 'ruolo')) : null;
  return say(`${sub === 'aggiungi' ? '➕' : '➖'} ${users.map((u) => `<@${u}>`).join(' ')} ${sub === 'aggiungi' ? 'aggiunt' : 'tolt'}${users.length > 1 ? 'i' : 'o'} ${sub === 'aggiungi' ? `al team **${T.name}** come ${rk[2]} ${rk[1]}` : `dal team **${T.name}**`} (${teamCount(T)}). Le stanze già aperte con questo team si aggiornano.`);
}
async function raidCreate(i, env) {
  // anyone can open a room (18 Nov: #🔥・ludra is open to writing so the command box shows there); the team option is staff-only
  const t = parseQuando(opt(i.data, 'quando'));
  if (!t) return {content: 'Non ho capito quando. Esempi: `21:00`, `domani 21`, `sabato 21:30`, `25/11 21:00` (ora italiana).'};
  const id = crypto.randomUUID().slice(0, 8), u = i.member?.user || i.user, ch = await channelId(env, '・ludra') || i.channel_id;
  const raid = RAIDS[opt(i.data, 'raid')] ? opt(i.data, 'raid') : 'ludra', A = RAIDS[raid];
  const title = String(opt(i.data, 'titolo') || A.name).slice(0, 60);
  let team = null;
  if (opt(i.data, 'team') && !await isStaff(env, i)) return {content: 'Le stanze con un team con la priorità le apre solo lo staff: rifai `/raid` senza la casella team.'};
  if (opt(i.data, 'team')) {
    const teams = await getTeams(env), k = findTeam(teams, opt(i.data, 'team'));
    if (!k) return {content: `Non trovo il team **${opt(i.data, 'team')}**: scegli dai suggerimenti (i team si creano con \`/team crea\`).`};
    team = {id: k, name: teams[k].name, m: [...teams[k].m], r: {...(teams[k].r || {})}};
  }
  const role = await djson(env, 'POST', `/guilds/${GUILD}/roles`, {name: `${A.emo} ${title} ${ddmm(t)} ${hhmm(t)}`.slice(0, 100), color: A.color, mentionable: true, hoist: false}, `Stanza /raid di ${u.username}`);
  if (!role) await putErr(env, 'ev_err', 'role create failed (Manage Roles?)');
  const R = {raid, title, t, note: String(opt(i.data, 'note') || '').slice(0, 300), by: u.id, byName: i.member?.nick || u.global_name || u.username,
    ch, msg: null, role: role?.id || null, p: emptyParties(), voice: null, pinged: false, called: false, v: 2, ui: 5, team};
  const msg = board(R, `lr:${id}`), ping = opt(i.data, 'ping') !== false ? await roleId(env, 'Ping Ludra') : null;
  if (ping) { msg.content = `<@&${ping}> nuova stanza **${R.title}** <t:${Math.floor(t / 1000)}:R>: firmate qui sotto!`; msg.allowed_mentions = {roles: [ping]}; }
  const posted = await djson(env, 'POST', `/channels/${ch}/messages`, msg);
  if (!posted) { if (role) await dapi(env, 'DELETE', `/guilds/${GUILD}/roles/${role.id}`); return {content: 'Non riesco a pubblicare la lista: riprova tra poco.'}; }
  R.msg = posted.id;
  await env.KV.put('raid:' + id, JSON.stringify(R), EXP(R));
  return {content: `✅ Stanza **${R.title}** creata in <#${ch}> per ${dayName(t)} alle ${hhmm(t)}. Chi si iscrive riceve il ruolo${role ? ` <@&${role.id}>` : ''}: lo tagghiamo un'ora prima e 15 minuti prima.${team ? ` Priorità al team **${team.name}** (${team.m.length} membri).` : ''}`};
}

const flatFocused = (data) => { const o = data?.options || [], l = o.length && o[0].type === 1 ? o[0].options || [] : o; return String(l.find((x) => x.focused)?.value || ''); };
// ---------- weekly progress (19 Nov, the user asked; like Mauro's old Legione report): every Wednesday at 14:00 Rome, in the read-only #📈・progressi,
// one list per legion (alphabetical, no ranking: the user's choice in October) with each verified member's Gear Score and CP and the change since last week.
// Members = Alberto's verified links (KV binding VKV = namespace ita-verifica, read-only use). The official site is read in batches of PER_RUN per cron run:
// from 12:30 on Wednesday (after maintenance) into wk:cur; the report goes out at the first run from 14:00 once everybody is fresh (15:00 at the latest).
// wk:snap = the baseline (values at the last report; the very first one is taken right after the deploy), wk:last = day of the last report.
const WK = {from: 12 * 60 + 30, post: 14 * 60, late: 15 * 60, PER_RUN: 15};
const nfmt = (n) => Math.round(n).toLocaleString('it-IT');
const delta = (a, b) => b == null ? '' : a > b ? ` (▲${nfmt(a - b)})` : a < b ? ` (▼${nfmt(b - a)})` : ' (=)';
async function wkFill(env, key) {            // refresh up to PER_RUN members into wk:<key>; returns {fresh, total}
  const links = [];
  for (const {name} of (await env.VKV.list({prefix: 'vlink:'})).keys) links.push(name.slice(6));
  const W = JSON.parse(await env.KV.get('wk:' + key) || '{"p":{}}'), since = W.since || Date.now();
  W.since = since;
  const todo = links.filter((u) => !W.p[u] || W.p[u].t < since).slice(0, WK.PER_RUN);
  for (const u of todo) {
    const L = JSON.parse(await env.VKV.get('vlink:' + u) || 'null'); if (!L) continue;
    const p = await charProfile(L.server, L.id).catch(() => null);
    W.p[u] = p ? {n: p.name, c: p.cls, il: p.il, cp: p.cp, lg: p.legion || '', s: p.serverName, t: Date.now()} : {...(W.p[u] || {n: L.name}), t: Date.now(), miss: true};
  }
  for (const u of Object.keys(W.p)) if (!links.includes(u)) delete W.p[u];       // no longer verified
  await env.KV.put('wk:' + key, JSON.stringify(W));
  return {fresh: links.filter((u) => W.p[u] && W.p[u].t >= since).length, total: links.length};
}
async function wkPost(env, cur, snap, day) {
  let ch = await channelId(env, '・progressi');
  if (!ch) ch = (await djson(env, 'GET', `/guilds/${GUILD}/channels`) || []).find((c) => c.name.endsWith('・progressi'))?.id;
  if (!ch) return 'no channel';
  const by = {};
  for (const [u, p] of Object.entries(cur.p)) if (!p.miss) (by[p.lg || ''] ||= []).push([u, p]);
  const big = Object.entries(by).filter(([lg, l]) => lg && l.length >= 2).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'it'));
  const rest = Object.entries(by).filter(([lg, l]) => !lg || l.length < 2).flatMap(([, l]) => l);
  const line = ([u, p]) => { const o = snap.p?.[u]; return `${CLASS_EMOJI[p.c] || '•'} **${p.n}** · GS ${nfmt(p.il)}${delta(p.il, o?.il)} · CP ${nfmt(p.cp)}${o ? delta(p.cp, o.cp) : ' · *nuovo*'}`; };
  const block = (title, l, withLegion) => {
    l.sort((a, b) => a[1].n.localeCompare(b[1].n, 'it'));
    const up = l.filter(([u, p]) => snap.p?.[u] && p.il > snap.p[u].il).length, avg = l.reduce((a, [, p]) => a + p.il, 0) / l.length;
    let d = l.map((x) => line(x) + (withLegion ? ` · ${x[1].lg || 'senza legione'}` : '')).join('\n');
    if (d.length > 4000) d = d.slice(0, 3990).replace(/\n[^\n]*$/, '') + '\n…';
    return {color: 0xc9a227, title, description: d, footer: {text: `${l.length} verificati · GS medio ${nfmt(avg)} · ${up} migliorati questa settimana`}};
  };
  // 🏆 who gained the most Combat Power this week (23 Nov 2026, the user asked)
  const gain = Object.entries(cur.p).filter(([u, p]) => !p.miss && snap.p?.[u]?.cp && p.cp > snap.p[u].cp).map(([u, p]) => [p, p.cp - snap.p[u].cp]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const podium = gain.length ? '\n\n🏆 **Chi è salito di più in CP**\n' + gain.map(([p, g], n) => `${['🥇', '🥈', '🥉'][n]} ${CLASS_EMOJI[p.c] || ''} **${p.n}** ▲${nfmt(g)}`).join('\n') : '';
  const from = snap.t ? new Date(snap.t).toLocaleDateString('it-IT', {timeZone: TZ, day: 'numeric', month: 'numeric'}) : null;
  const head = {color: 0x5fd6a0, title: `📈 Progressi della settimana · ${day}`, description: [
    from ? `Gear Score e CP di ogni membro verificato, con la differenza dal ${from}. Una lista per legione, in ordine alfabetico.` : 'Prima settimana: da qui in avanti vedrete anche quanto è cambiato ognuno.',
    '-# ▲ migliorato · ▼ sceso · = uguale · *nuovo* = verificato da poco. Dati dal sito ufficiale di Aion 2, presi il mercoledì dopo la manutenzione.'].join('\n') + podium,
    footer: {text: '© 2026 BenzoDaeskiSumi · Gettulio'}};
  await dapi(env, 'POST', `/channels/${ch}/messages`, {embeds: [head], allowed_mentions: {parse: []}});
  for (const [lg, l] of big) await dapi(env, 'POST', `/channels/${ch}/messages`, {embeds: [block(`🏰 ${lg}`, l)], allowed_mentions: {parse: []}});
  if (rest.length) await dapi(env, 'POST', `/channels/${ch}/messages`, {embeds: [block('🌍 Altre legioni e senza legione', rest, true)], allowed_mentions: {parse: []}});
  return `posted ${big.length + (rest.length ? 1 : 0)} lists`;
}
async function weeklyTick(env, force) {
  if (!env.VKV) return 'no VKV binding';
  const now = Date.now(), d = localDay(now), today = `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  const min = Math.floor((now - atLocal(d.y, d.m, d.d, 0)) / 6e4);
  const snap = JSON.parse(await env.KV.get('wk:snap') || 'null');
  if (!snap || !snap.done) {                 // first baseline, right after the deploy
    const r = await wkFill(env, 'snap');
    if (r.fresh >= r.total) { const S = JSON.parse(await env.KV.get('wk:snap')); S.done = true; S.t = Date.now(); await env.KV.put('wk:snap', JSON.stringify(S)); }
    return `baseline ${r.fresh}/${r.total}`;
  }
  if (!force && (d.dow !== 3 || min < WK.from || await env.KV.get('wk:last') === today)) return 'waiting';
  const r = await wkFill(env, 'cur');
  if (!force && (min < WK.post || (r.fresh < r.total && min < WK.late))) return `refreshing ${r.fresh}/${r.total}`;
  const cur = JSON.parse(await env.KV.get('wk:cur'));
  const out = await wkPost(env, cur, snap, `${d.d}/${d.m}`);
  if (!out.startsWith('posted')) return out;
  await env.KV.put('wk:snap', JSON.stringify({...cur, done: true, t: Date.now()}));
  await env.KV.delete('wk:cur'); await env.KV.put('wk:last', today);
  return out;
}
// ---------- 📰 news: official Aion 2 announcements on Steam -> #📰・patch-e-news (21 Nov 2026, the user asked) ----------
// Steam's public news API, only the developers' own announcements feed (no third-party sites). New items are posted once (KV news:seen);
// the first run posts just the newest one. The official Discord's announcements reach the channel through Discord's own 'Follow' button.
const STEAM_APP = 3393110;   // AION 2 on Steam
const steamImg = (s) => s.replace(/\{STEAM_CLAN_IMAGE\}/g, 'https://clan.akamai.steamstatic.com/images');
function steamText(raw) {
  const s = steamImg(String(raw || ''));
  const img = (s.match(/\[img[^\]]*\]\s*(https?:\/\/[^\s\[]+)\s*\[\/img\]/i) || s.match(/<img[^>]+src="(https?:\/\/[^"]+)"/i) || [])[1] || null;
  const text = s.replace(/\[img[^\]]*\][\s\S]*?\[\/img\]/gi, ' ').replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, '$1').replace(/\[\*\]/g, '\n• ')
    .replace(/\[\/?b\]/gi, '**').replace(/\[\/?i\]/gi, '*').replace(/\[\/?u\]/gi, '__').replace(/\[\/?(strike|spoiler|noparse)\]/gi, '')
    .replace(/\[\/?(h\d|list|olist|p|quote|code|hr|table|tr|td|th|previewyoutube[^\]]*|video[^\]]*)\]/gi, '\n')
    .replace(/\[[^\]]{1,40}\]/g, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return {img, text};
}
// Italian version (21 Nov, the user asked): Workers AI (binding AI) translates and condenses each announcement into {title, type, summary, points};
// if the model fails the English text is posted as before.
let NEWS_LAST = '';   // first 300 chars of the last raw answer (diagnostics for /news?redo)
const NEWS_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const NEWS_TYPE = {patch: ['🛠️', 'Patch note', 0x3fb6d0], manutenzione: ['⏰', 'Manutenzione', 0xe0a526], evento: ['🎉', 'Evento', 0xd9468f], notizia: ['📢', 'Notizia', 0x8a6cf0]};
async function newsIt(env, n, text) {
  if (!env.AI) return null;
  const sys = 'Sei il redattore di una community italiana di AION 2. Ricevi un annuncio ufficiale in inglese e lo rendi in italiano naturale e scorrevole. ' +
    'Lascia in inglese i nomi propri del gioco (oggetti, zone, dungeon, classi, eventi, valute, skill) come appaiono nel client europeo. Non inventare nulla e non aggiungere commenti. ' +
    'Rispondi SOLO con un oggetto JSON valido, senza testo prima o dopo: {"title": titolo tradotto, "type": "patch" | "manutenzione" | "evento" | "notizia", ' +
    '"summary": una o due frasi che spiegano di cosa si tratta, "points": array di al massimo 12 punti brevi con le novità più importanti, comprese date, orari (con il fuso orario indicato nell\'originale) e ricompense}.';
  const out = await env.AI.run(NEWS_MODEL, {messages: [{role: 'system', content: sys}, {role: 'user', content: `TITLE: ${n.title}\n\n${text.slice(0, 9000)}`}], max_tokens: 1400, temperature: 0.2});
  const r0 = out?.response ?? out?.result?.response ?? out;
  let j = r0 && typeof r0 === 'object' && !Array.isArray(r0) && r0.title ? r0 : null;     // some models hand back JSON already parsed
  if (!j) { const raw = typeof r0 === 'string' ? r0 : JSON.stringify(r0 || {}); NEWS_LAST = raw.slice(0, 300); j = JSON.parse((raw.match(/\{[\s\S]*\}/) || ['null'])[0]); }
  if (!j?.title || !Array.isArray(j.points)) return null;
  return {title: String(j.title).slice(0, 240), type: NEWS_TYPE[j.type] ? j.type : 'notizia', summary: String(j.summary || '').slice(0, 600), points: j.points.map((x) => String(x).trim()).filter(Boolean).slice(0, 12)};
}
async function newsMessage(env, n) {
  const {img, text} = steamText(n.contents), when = new Date(n.date * 1000).toISOString();
  const link = {type: 1, components: [{type: 2, style: 5, label: "Leggi l'originale su Steam", url: n.url}]};
  const it = await newsIt(env, n, text).catch(() => null);
  if (it) {
    const [emo, label, color] = NEWS_TYPE[it.type];
    let desc = it.summary ? `*${it.summary}*` : '';
    if (it.points.length) desc += `\n\n**In breve**\n${it.points.map((p) => `▸ ${p}`).join('\n')}`;
    return {content: `${emo} **${label} · AION 2**`, allowed_mentions: {parse: []}, components: [link],
      embeds: [{color, author: {name: 'Annuncio ufficiale · tradotto in italiano'}, title: it.title, url: n.url, description: desc.slice(0, 4000),
        image: img ? {url: img} : undefined, footer: {text: `Originale: ${String(n.title).slice(0, 150)} · Steam`}, timestamp: when}]};
  }
  const cut = text.length > 600 ? text.slice(0, 600).replace(/\s+\S*$/, '') + '…' : text;
  return {content: '📰 **Nuova notizia ufficiale di Aion 2**', allowed_mentions: {parse: []}, components: [link],
    embeds: [{color: 0x1b2838, title: String(n.title || 'Aion 2').slice(0, 250), url: n.url, description: cut.slice(0, 4000),
      image: img ? {url: img} : undefined, footer: {text: 'Steam · annuncio ufficiale di AION 2 (traduzione non riuscita)'}, timestamp: when}]};
}
async function steamItems() {
  const r = await fetch(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${STEAM_APP}&count=10&maxlength=0&feeds=steam_community_announcements&format=json`, {headers: {'User-Agent': 'ita-eventi (Discord bot)'}});
  if (!r.ok) throw new Error('steam ' + r.status);
  return ((await r.json())?.appnews?.newsitems || []).sort((a, b) => a.date - b.date);
}
async function steamNews(env) {
  const items = await steamItems();
  if (!items.length) return 'no items';
  const ch = await channelId(env, '・patch-e-news'); if (!ch) return 'no channel';
  const seen = JSON.parse(await env.KV.get('news:seen') || 'null');
  const fresh = seen ? items.filter((n) => !seen.includes(String(n.gid))) : items.slice(-1);
  let posted = 0;
  for (const n of fresh.slice(-3)) if ((await dapi(env, 'POST', `/channels/${ch}/messages`, await newsMessage(env, n))).ok) posted++;
  const all = [...new Set([...(seen || []), ...items.map((n) => String(n.gid))])].slice(-60);
  if (!seen || fresh.length) await env.KV.put('news:seen', JSON.stringify(all));
  return `ok ${items.length} items, ${posted} posted`;
}
async function newsRedo(env) {          // rewrites Gettulio's already posted news (last 30 messages) in the current format
  const items = await steamItems(), ch = await channelId(env, '・patch-e-news'), me = env.DISCORD_APP_ID;
  const msgs = await djson(env, 'GET', `/channels/${ch}/messages?limit=30`) || [];
  let n = 0, it_ = 0, err = '';
  for (const m of msgs) {
    const it = m.author?.id === me && items.find((x) => x.url === m.embeds?.[0]?.url);
    if (!it) continue;
    const body = await newsMessage(env, it); if (body.embeds[0].author) it_++;
    if ((await dapi(env, 'PATCH', `/channels/${ch}/messages/${m.id}`, body)).ok) n++;
  }
  if (!it_) err = await newsIt(env, items[items.length - 1], steamText(items[items.length - 1].contents).text).then((x) => x ? 'ok now' : 'model gave no json: ' + NEWS_LAST).catch((e) => String(e?.message || e).slice(0, 200));
  return `redone ${n}, translated ${it_}${err ? ' · ' + err : ''}`;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(Promise.allSettled([weeklyTick(env).then((r) => env.KV.put('wk_state', r)).catch((e) => putErr(env, 'wk_err', String(e?.stack || e).slice(0, 300))), env.KV.get('teams_msg').then((m) => m ? null : teamBoard(env)).catch(() => {}), teamSpacesTick(env).catch((e) => putErr(env, 'team_err', String(e?.message || e).slice(0, 200))), convertDaily(env).catch(() => {}).then(() => dropOldDaily(env)).catch(() => {}), roomsTick(env).catch((e) => putErr(env, 'raid_err', String(e?.stack || e).slice(0, 300))), steamNews(env).then(() => env.KV.get('news_err').then((e) => e && env.KV.delete('news_err'))).catch((e) => putErr(env, 'news_err', String(e?.message || e).slice(0, 200))), pollsTick(env).catch((e) => putErr(env, 'poll_err', String(e?.stack || e).slice(0, 300)))]));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/status') return Response.json({weekly: await env.KV.get('wk_state'), wk_err: await env.KV.get('wk_err'), ludra: await env.KV.get('ludra_err'), raid: await env.KV.get('raid_err'), voice: await env.KV.get('voice_err'), ev: await env.KV.get('ev_err'), news: await env.KV.get('news_err'), team: await env.KV.get('team_err'), poll: await env.KV.get('poll_err'), polls_open: await env.KV.get('fv:open')});
    if (url.pathname === '/fvtest') return url.searchParams.get('k') === await keyOf(env) ? Response.json(await testPoll(env).catch((e) => ({err: String(e?.message || e).slice(0, 300)}))) : new Response('no', {status: 403});
    if (url.pathname === '/news') return new Response(await (url.searchParams.get('redo') ? newsRedo(env) : steamNews(env)).catch((e) => 'err ' + e));
    if (url.pathname === '/tick') { let err = null; const conv = await convertDaily(env).catch((e) => 'err ' + e); await dropOldDaily(env).catch(() => {}); await roomsTick(env).catch((e) => { err = String(e?.stack || e).slice(0, 300); }); if (!err) await env.KV.delete('raid_err');
      const rooms = [];
      for (const {name: k} of (await env.KV.list({prefix: 'raid:'})).keys) { const R = JSON.parse(await env.KV.get(k) || 'null');
        if (R && url.searchParams.get('redraw') && R.v === 2 && R.msg && !R.done && Date.now() < R.t) { const r = await dapi(env, 'PATCH', `/channels/${R.ch}/messages/${R.msg}`, board(R, `lr:${k.slice(5)}`)); rooms.push({k, redrawn: r.status}); continue; }   // ?redraw=1: open boards get the current buttons
        if (R) rooms.push({k, keys: R.v === 2 ? undefined : Object.keys(R).join(','), list: R.v === 2 ? undefined : JSON.stringify(Object.fromEntries(Object.entries(R).filter(([x, y]) => Array.isArray(y) || (y && typeof y === 'object')).map(([x, y]) => [x, Array.isArray(y) ? y.length : Object.keys(y).length]))), v: R.v || 1, when: R.t ? new Date(R.t).toISOString() : null, n: Array.isArray(R.p) ? allIn(R).size : null, role: !!R.role, msg: !!R.msg, done: !!R.done}); }
      return Response.json({raid: err, conv, rooms, teams: await teamBoard(env).catch((e) => 'err ' + e), spaces: await teamSpacesTick(env, 4).catch((e) => 'err ' + e)}); }
    if (req.method !== 'POST') return new Response('Gettulio: ok');
    const body = await req.text();
    if (!(await verified(req, body, env))) return new Response('bad signature', {status: 401});
    const i = JSON.parse(body);
    if (i.type === 1) return Response.json({type: 1});
    if (i.guild_id && i.guild_id !== GUILD) return oops('Funziono solo nella community italiana di Aion 2.');
    try {
      if (i.type === 4) return Response.json({type: 8, data: {choices: await teamChoices(env, flatFocused(i.data))}});
      if (i.type === 2 && i.data.name === 'team') return await teamCmd(i, env, ctx);
      // /kuru (28 Nov 2026, the user asked): the dance GIF cut from his clip without the HUD, hosted on aion2italia.com (italia-site img/discord/kuru.gif)
      if (i.type === 2 && i.data.name === 'kuru') return Response.json({type: 4, data: {allowed_mentions: {parse: []}, embeds: [{color: 0xf2a7c3, image: {url: 'https://aion2italia.com/img/discord/kuru.gif'}}]}});
      if (i.type === 2 && i.data.name === 'raid') {        // role + post can take a moment: answer at once, finish in the background
        ctx.waitUntil(raidCreate(i, env).catch(async (e) => { await putErr(env, 'ev_err', String(e?.stack || e).slice(0, 300)); return {content: 'Qualcosa è andato storto, riprova tra poco.'}; })
          .then((d) => hook(i, env, {...d, allowed_mentions: {parse: []}})));
        return defer();
      }
      if (i.type === 3 && i.data.custom_id.startsWith('fv:')) return await pollPress(i, env, ctx);
      if (i.type === 3 && i.data.custom_id.startsWith('lr:')) return await press(i, env, ctx);
      if (i.type === 3 && i.data.custom_id.startsWith('le:')) return await editPick(i, env);
      if (i.type === 3 && i.data.custom_id.startsWith('lm:')) return await editMove(i, env, ctx);
      if (i.type === 3 && i.data.custom_id.startsWith('lx:')) return await teamPick(i, env, ctx);
      if (i.type === 3 && i.data.custom_id.startsWith('lz:')) return await panelButton(i, env, ctx);
      if (i.type === 3 && i.data.custom_id.startsWith('lv:')) return await resPick(i, env, ctx);
      if (i.type === 5 && i.data.custom_id.startsWith('lf:')) return await formSave(i, env, ctx);
      if (i.type === 3 && i.data.custom_id.startsWith('lu:')) return oops('La lista automatica non c\'è più: le stanze del Ludra si aprono con /raid.');
      if (i.type === 3 && i.data.custom_id.startsWith('rs:')) return oops('Questa vecchia lista non è più attiva: crea una stanza nuova con /raid.');
      return oops('Comando sconosciuto.');
    } catch (e) {
      await putErr(env, 'ev_err', String(e?.stack || e).slice(0, 300));
      return oops('Qualcosa è andato storto, riprova tra poco.');
    }
  },
};
