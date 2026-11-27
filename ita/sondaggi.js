/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Fashion week polls (28 Nov 2026, the user asked: every entry, no finalists; Discord's own poll stops at 10 answers): Gettulio's own poll, posted as a
// pinned post of 👗・fashion-week. Head message (theme, rules, live vote count) -> the photos as numbered embeds (10 per message) -> vote message(s) with
// string selects (25 entries each, 4 per message) + '🔒 Chiudi ora (staff)'. One vote per member, changeable until the end; results hidden until the close.
// Checked AT CLICK TIME: only verified members (Alberto's vlink in VKV) or staff vote, never for their own entry (ephemeral refusal).
// KV: fv:<id> = {id, theme, ch, head, vote: [msg ids], entries: [{uid, name, img, post}], ends, closed, test, skip: [uids]}; one vote = key fvv:<id>:<uid> with
// metadata {n} (no read-modify-write race, the close lists them without extra reads); fv:open = [ids] for the cron (pollsTick closes expired polls).
import {GUILD, dapi, djson, oops, uidOf, isStaff, channelId, putErr, COPY} from './lib.js';

const PER_SELECT = 25, SELECTS_PER_MSG = 4, EMBEDS_PER_MSG = 10, COLOR = 0xd9468f;
const keep = (P) => ({expiration: Math.floor(P.ends / 1000) + 30 * 86400});
const unix = (ms) => Math.floor(ms / 1000);

function headEmbed(P, votes) {
  const t = unix(P.ends);
  return {title: `👗 Fashion week · ${P.theme}`, color: COLOR,
    description: P.closed ? '🔒 **Votazione chiusa.** I risultati sono in fondo al post.'
      : `Guarda gli outfit qui sotto e scegli il tuo preferito dal menu in fondo.\n• Un voto a testa: puoi cambiarlo fino a <t:${t}:f> (<t:${t}:R>).\n• I risultati si vedono solo alla chiusura.\n• Votano i membri verificati; il proprio outfit non si può votare.`,
    fields: [{name: 'Voti', value: `🗳️ ${votes}`, inline: true}, {name: 'Outfit in gara', value: String(P.entries.length), inline: true}],
    footer: {text: (P.test ? 'Sondaggio di PROVA: nessun punto in palio · ' : '') + COPY}};
}

function voteMessages(P) {
  const selects = [];
  for (let a = 0; a < P.entries.length; a += PER_SELECT) {
    const part = P.entries.slice(a, a + PER_SELECT);
    selects.push({type: 3, custom_id: `fv:${P.id}:s${a / PER_SELECT}`, placeholder: `Vota un outfit (#${a + 1}–#${a + part.length})`,
      options: part.map((e, k) => ({label: `#${a + k + 1} · ${e.name}`.slice(0, 100), value: String(a + k)}))});
  }
  const msgs = [];
  for (let s = 0; s < selects.length; s += SELECTS_PER_MSG) msgs.push({content: s ? '' : '**🗳️ Scegli il tuo outfit preferito**', components: selects.slice(s, s + SELECTS_PER_MSG).map((c) => ({type: 1, components: [c]}))});
  msgs[msgs.length - 1].components.push({type: 1, components: [{type: 2, style: 2, label: 'Chiudi ora (staff)', emoji: {name: '🔒'}, custom_id: `fv:${P.id}:close`}]});
  return msgs;
}

async function votesOf(env, id) {             // {uid: entry index}
  const out = {}; let cursor;
  do {
    const r = await env.KV.list({prefix: `fvv:${id}:`, cursor});
    for (const k of r.keys) out[k.name.split(':')[2]] = k.metadata?.n;
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out;
}

export async function createPoll(env, {theme, entries, hours = 24, test = false, skip = []}) {
  const forum = await channelId(env, '・fashion-week');
  if (!forum) throw new Error('forum 👗・fashion-week not found');
  const P = {id: Date.now().toString(36), theme, entries, ends: Date.now() + hours * 36e5, test, skip, vote: []};
  const th = await djson(env, 'POST', `/channels/${forum}/threads`, {name: `🗳️ Votazione · ${theme}`.slice(0, 100), message: {embeds: [headEmbed(P, 0)], allowed_mentions: {parse: []}}});
  if (!th) throw new Error('could not open the poll post');
  P.ch = th.id; P.head = th.id;                            // a forum post's first message has the thread's id
  for (let a = 0; a < entries.length; a += EMBEDS_PER_MSG) {
    await dapi(env, 'POST', `/channels/${P.ch}/messages`, {allowed_mentions: {parse: []}, embeds: entries.slice(a, a + EMBEDS_PER_MSG).map((e, k) =>
      ({title: `#${a + k + 1} · ${e.name}`.slice(0, 256), color: COLOR, image: {url: e.img}, ...(e.post ? {url: e.post} : {}), ...(e.uid ? {description: `di <@${e.uid}>`} : {})}))});
  }
  for (const m of voteMessages(P)) { const r = await djson(env, 'POST', `/channels/${P.ch}/messages`, {...m, allowed_mentions: {parse: []}}); if (r) P.vote.push(r.id); }
  await dapi(env, 'PATCH', `/channels/${P.ch}`, {flags: 2}).catch(() => {});           // pinned at the top of the forum
  await env.KV.put('fv:' + P.id, JSON.stringify(P), keep(P));
  const open = JSON.parse(await env.KV.get('fv:open') || '[]'); open.push(P.id); await env.KV.put('fv:open', JSON.stringify(open));
  return P;
}

async function refreshCount(env, P) {
  const n = Object.keys(await votesOf(env, P.id)).length;
  await dapi(env, 'PATCH', `/channels/${P.ch}/messages/${P.head}`, {embeds: [headEmbed(P, n)]});
}

export async function closePoll(env, P) {
  if (P.closed) return P;
  const votes = await votesOf(env, P.id), count = P.entries.map(() => 0);
  for (const n of Object.values(votes)) if (count[n] !== undefined) count[n]++;
  const order = P.entries.map((e, n) => ({...e, n, v: count[n]})).sort((a, b) => b.v - a.v || a.n - b.n);
  const can = order.filter((e) => e.v > 0 && !(e.uid && (P.skip || []).includes(e.uid)));    // the last theme's winner can't win this one: it goes to the next
  const top = can.length ? can[0].v : 0, winners = can.filter((e) => e.v === top);
  P.closed = true; P.winners = winners.map((e) => e.n);
  await env.KV.put('fv:' + P.id, JSON.stringify(P), keep(P));
  await env.KV.put('fv:open', JSON.stringify(JSON.parse(await env.KV.get('fv:open') || '[]').filter((x) => x !== P.id)));
  const total = Object.keys(votes).length, bar = (v) => '▰'.repeat(Math.round(10 * v / Math.max(1, order[0].v))) || '▱';
  const rank = (e) => 1 + order.filter((x) => x.v > e.v).length;                       // ties share the place
  const medal = (e) => e.v > 0 && rank(e) <= 3 ? ['🥇', '🥈', '🥉'][rank(e) - 1] : `${rank(e)}.`;
  const lines = order.slice(0, 20).map((e, k) => `${medal(e)} **#${e.n + 1} · ${e.name}** — ${e.v} ${e.v === 1 ? 'voto' : 'voti'} ${bar(e.v)}${P.winners.includes(e.n) ? ' 🏆' : ''}${(P.skip || []).includes(e.uid) && e.uid ? ' *(ha vinto il tema prima)*' : ''}`);
  const win = winners.length ? winners.map((e) => `**#${e.n + 1} · ${e.name}**${e.uid ? ` (<@${e.uid}>)` : ''}`).join(' e ') : null;
  await dapi(env, 'POST', `/channels/${P.ch}/messages`, {allowed_mentions: {parse: []}, embeds: [{title: `🏆 Risultati · ${P.theme}`, color: COLOR,
    description: `${win ? `Vince ${win}${P.test ? ' · *prova: nessun punto*' : ' · **+4 punti**'}` : 'Nessun voto valido.'}\n\n${lines.join('\n')}`,
    footer: {text: `${total} ${total === 1 ? 'voto' : 'voti'} · ${COPY}`}}]});
  await dapi(env, 'PATCH', `/channels/${P.ch}/messages/${P.head}`, {embeds: [headEmbed(P, total)]});
  for (const m of P.vote) await dapi(env, 'PATCH', `/channels/${P.ch}/messages/${m}`, {components: []});
  return P;
}

export async function pollPress(i, env, ctx) {                 // fv:<id>:s<k> (select) | fv:<id>:close (button)
  const [, id, what] = i.data.custom_id.split(':');
  const P = JSON.parse(await env.KV.get('fv:' + id) || 'null');
  if (!P) return oops('Questo sondaggio non esiste più.');
  const uid = uidOf(i), staff = await isStaff(env, i);
  if (what === 'close') {
    if (!staff) return oops('Solo lo staff può chiudere la votazione in anticipo.');
    if (P.closed) return oops('La votazione è già chiusa.');
    ctx.waitUntil(closePoll(env, P).catch((e) => putErr(env, 'ev_err', String(e?.stack || e).slice(0, 300))));
    return oops('🔒 Chiudo la votazione e pubblico i risultati in fondo al post.');
  }
  if (P.closed || Date.now() > P.ends) return oops('La votazione è chiusa: i risultati sono in fondo al post.');
  const n = +i.data.values?.[0], e = P.entries[n];
  if (!e) return oops('Outfit non trovato, riprova.');
  if (!staff && !(env.VKV && await env.VKV.get('vlink:' + uid))) return oops('Possono votare solo i membri verificati: fai /verifica in #✅・verifica e poi torna qui.');
  if (e.uid && e.uid === uid) return oops('Non puoi votare il tuo outfit 😉 Scegline un altro.');
  const key = `fvv:${id}:${uid}`, before = (await env.KV.getWithMetadata(key)).metadata?.n;
  await env.KV.put(key, '', {...keep(P), metadata: {n}});
  ctx.waitUntil(refreshCount(env, P).catch(() => {}));
  const changed = before !== undefined && before !== n;
  return oops(`${changed ? '🔁 Voto cambiato' : before === n ? '✅ Avevi già votato' : '✅ Hai votato'}: **#${n + 1} · ${e.name}**. Puoi cambiarlo fino a <t:${unix(P.ends)}:R>.`);
}

export async function pollsTick(env) {                         // cron: close the first expired poll (one per run: Worker call budget)
  for (const id of JSON.parse(await env.KV.get('fv:open') || '[]')) {
    const P = JSON.parse(await env.KV.get('fv:' + id) || 'null');
    if (!P) { await env.KV.put('fv:open', JSON.stringify(JSON.parse(await env.KV.get('fv:open') || '[]').filter((x) => x !== id))); continue; }
    if (!P.closed && Date.now() > P.ends) return closePoll(env, P).then(() => `closed ${id}`);
  }
  return 'none due';
}

// Test poll (the user asked on 28 Nov: 'fai una prova, usa immagini a caso'): 12 entries with images of aion2italia.com; entry #1 belongs to the server's
// owner, so voting it shows the self-vote refusal. No points, ever (P.test).
export async function testPoll(env) {
  const g = await djson(env, 'GET', `/guilds/${GUILD}`);
  const B = 'https://aion2italia.com/img/';
  const items = [['Outfit del fondatore', 'logo.png'], ['Gettulio in alta uniforme', 'bots/gettulio.png'], ['Mauro da mercante', 'bots/mauro.png'],
    ['Alberto in divisa', 'bots/alberto.png'], ['Ciro in borghese', 'bots/ciro.png'], ['Templar corazzato', 'classi/templar.webp'],
    ['Gladiator da arena', 'classi/gladiator.webp'], ['Assassin nell\'ombra', 'classi/assassin.webp'], ['Ranger dei boschi', 'classi/ranger.webp'],
    ['Sorcerer elegante', 'classi/sorcerer.webp'], ['Cleric luminoso', 'classi/cleric.webp'], ['Chanter da festa', 'classi/chanter.webp']];
  const P = await createPoll(env, {theme: 'Prova del sondaggio', test: true, hours: 24,
    entries: items.map(([name, img], k) => ({name, img: B + img, uid: k === 0 ? g?.owner_id || null : null}))});
  return {ok: true, entries: P.entries.length, vote_messages: P.vote.length, ends: new Date(P.ends).toISOString()};
}
