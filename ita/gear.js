/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Alberto's gear commands (23 Nov 2026, the user asked): /gear (equipment in chat + a menu to open one piece), /roll (is this reroll good? how much CP?),
// /consiglio (the upgrades that give the most CP). Same data and rules as aion2italia.com/calcolatore.html:
// official armory (aion2.plaync.com), random-stat pools + stone values (data/rolls.json, MetaBot.GG with permission),
// CP weights (data/cpweights.json, measured by scripts/cp/fit.py since 25 Nov 2026; before that a provisional Korean table x 5). Stat keys = scripts/cp/parse.py norm().
import {nc, avatar, fmt, oops, defer, hook, opt, uidOf, CLASS_EMOJI} from './lib.js';

const SITE = 'https://benzodaeskisumi.github.io/aion-market';
const CALC = 'https://aion2italia.com/calcolatore.html';
const DOT = {Epic: '🟧', Unique: '🟨', Legend: '🟦', Rare: '🟩', Common: '⬜', Special: '🟪'};
const GRADE_IT = {Common: 'Comune', Rare: 'Rara', Legend: 'Leggendaria', Unique: 'Unica', Epic: 'Mitica'};
const SLOT = {MainHand: 'Arma', SubHand: 'Seconda mano', Helmet: 'Elmo', Shoulder: 'Spallacci', Torso: 'Corazza', Pants: 'Gambali', Gloves: 'Guanti',
  Boots: 'Stivali', Cape: 'Mantello', Belt: 'Cintura', Necklace: 'Collana', Earring1: 'Orecchino', Earring2: 'Orecchino', Ring1: 'Anello', Ring2: 'Anello',
  Bracelet1: 'Bracciale', Bracelet2: 'Bracciale', Amulet: 'Amuleto', Rune1: 'Runa', Rune2: 'Runa'};
const slotIt = (s) => SLOT[s] || (/^Arcana/.test(s) ? 'Arcana' : s);
const ARMOR = ['MainHand', 'SubHand', 'Helmet', 'Shoulder', 'Torso', 'Pants', 'Gloves', 'Boots', 'Cape', 'Belt'];
const ACCS = ['Necklace', 'Earring1', 'Earring2', 'Ring1', 'Ring2', 'Bracelet1', 'Bracelet2', 'Amulet', 'Rune1', 'Rune2'];
const GOD = ['STR', 'DEX', 'INT', 'CON', 'AGI', 'WIS', 'Justice', 'Freedom', 'Illusion', 'Life', 'Time', 'Destruction', 'Death', 'Wisdom', 'Destiny', 'Space'];
const MUL = {atk: 'atk%', def: 'def%', hp: 'hp%', crit: 'crit%', acc: 'acc%', eva: 'eva%', block: 'block%', critres: 'critres%', mp: 'mp%'};
const MUL_PCT = new Set(Object.values(MUL));
const NORM = {'attack': 'atk', 'accuracy': 'acc', 'critical hit': 'crit', 'defense': 'def', 'hp': 'hp', 'mp': 'mp', 'max hp': 'hp', 'max mp': 'mp',
  'block': 'block', 'evasion': 'eva', 'critical hit resist': 'critres', 'penetration': 'pen', 'might': 'STR', 'dexterity': 'DEX',
  'intelligence': 'INT', 'constitution': 'CON', 'precision': 'AGI', 'willpower': 'WIS'};
const norm = (n) => { const s = String(n).trim().toLowerCase().replace(' bonus', '').replace(' increase', ''); return NORM[s] || s; };
const num = (v) => { const x = parseFloat(String(v ?? '').replace(/[+,%\s]/g, '')); return Number.isFinite(x) ? x : 0; };
const isPct = (v) => String(v ?? '').trim().endsWith('%');
function key(name, pct) { const k = norm(name) + (pct ? '%' : ''); return GOD.find((g) => k.startsWith(g.toLowerCase() + ' [')) || k; }
const nf = (v, d = 0) => Number(v).toLocaleString('it-IT', {maximumFractionDigits: d});
const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(Math.abs(Math.round(v)));
const bar = (q, n = 8) => '▰'.repeat(Math.round(q * n)) + '▱'.repeat(n - Math.round(q * n));

async function site(path, ttl) {
  const r = await fetch(`${SITE}/${path}`, {cf: {cacheTtl: ttl, cacheEverything: true}});
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}
const rolls = () => site('data/rolls.json', 3600).catch(() => ({items: {}, stones: {}}));
const weights = () => site('data/cpweights.json', 1800).catch(() => null);

// ---------- character ----------
async function whose(i, env) {         // 'personaggio' option (server:id) or the member's verified character
  const v = opt(i.data, 'personaggio');
  if (v && /^\d{4}:.+/.test(v)) { const [s, ...r] = v.split(':'); return {server: +s, id: r.join(':')}; }
  const L = JSON.parse(await env.KV.get('vlink:' + uidOf(i)) || 'null');
  return L ? {server: L.server, id: L.id, own: true} : null;
}
const NOCHAR = 'Non sei ancora verificato: scegli un personaggio nell\'opzione **personaggio**, oppure verificati con /verifica.';
const q = (c) => `lang=en-US&characterId=${encodeURIComponent(c.id)}&serverId=${c.server}&region=eu`;
async function base(c) {
  const [info, eq] = await Promise.all([nc(`https://aion2.plaync.com/api/character/info?${q(c)}`, 300), nc(`https://aion2.plaync.com/api/character/equipment?${q(c)}`, 300)]);
  if (!info?.profile?.characterName) throw new Error('no character');
  const seen = new Set(), list = (eq?.equipment?.equipmentList || []).filter((x) => !seen.has(x.slotPosName) && seen.add(x.slotPosName));
  const pct = {};
  for (const s of info.stat?.statList || []) for (const d of s.statSecondList || []) {
    const m = String(d).match(/^(.*?)\s*\+?(-?[\d.,]+)(%?)$/); if (m) { const k = key(m[1], !!m[3]); pct[k] = (pct[k] || 0) + num(m[2]); }
  }
  return {p: info.profile, il: (info.stat?.statList || []).find((x) => x.type === 'ItemLevel')?.value, list, pct};
}
const detail = (c, it) => nc(`https://aion2.plaync.com/api/character/equipment/item?id=${it.id}&enchantLevel=${it.enchantLevel || 0}&${q(c)}&slotPos=${it.slotPos}`, 300);

// ---------- CP model (same as the site) ----------
// measured weights (v2): '+1% Attack…' and base/god stats act on stat totals the armory doesn't show, so they use the typical level-45 character's value
// (W.typical, written by fit.py); a flat point = its weight x (1 + the character's %). The site's calculator reads the whole character and is a bit more exact.
function model(W, pct) {
  const v2 = (W?.version || 1) >= 2, derived = (k) => v2 && (MUL_PCT.has(k) || GOD.includes(k));
  const per = (k) => {
    if (derived(k)) return W.typical?.[k] ?? null;
    const w = W?.weights?.[k]; return w ? w.w * (1 + (MUL[k] ? (pct[MUL[k]] || 0) : 0) / 100) : null;
  };
  const rough = (name, pctStat) => { const k = key(name, pctStat); return !derived(k) && ['guess', 'stima'].includes(W?.weights?.[k]?.src); };   // weight barely measured yet
  return {per, rough, cp: (name, pctStat, v) => { const p = per(key(name, pctStat)); return p == null ? null : p * v; }, est: !!W?.provisional};
}
function poolOf(R, it) {
  if (R.items?.[it.name]) return R.items[it.name];
  let best = null;
  for (const [n, p] of Object.entries(R.items || {})) if (p.cat === it.categoryName && p.pool?.length) { const d = Math.abs((p.lv || 0) - (it.level || 0)); if (!best || d < best.d) best = {d, p: {...p, near: n}}; }
  return best?.p || null;
}
const cpText = (m, v, rough) => (v == null ? 'peso non ancora noto' : `${m.est ? '≈ ' : ''}${signed(v)} CP${rough ? ' (stima grezza)' : ''}`);
const estNote = (m) => (m.est ? '\n-# CP: stima provvisoria (tabella coreana adattata ai server EU), diventa precisa quando avremo misurato i valori veri.' : '');

// ---------- /gear ----------
export async function gearCmd(i, env, ctx) {
  const c = await whose(i, env);
  if (!c) return oops(NOCHAR);
  ctx.waitUntil((async () => {
    try {
      const b = await base(c), p = b.p, by = Object.fromEntries(b.list.map((x) => [x.slotPosName, x]));
      const line = (s) => { const x = by[s]; return x ? `${DOT[x.grade] || '▫️'} ${slotIt(s)} · **${x.name}**${x.enchantLevel ? ` \`+${x.enchantLevel}\`` : ''}${x.exceedLevel ? ` ✦${x.exceedLevel}` : ''}` : null; };
      const arc = b.list.filter((x) => /^Arcana/.test(x.slotPosName)).map((x) => `${DOT[x.grade] || '▫️'} ${x.name}${x.enchantLevel ? ` +${x.enchantLevel}` : ''}`);
      const fields = [{name: '⚔️ Armi e armatura', value: ARMOR.map(line).filter(Boolean).join('\n') || '—'},
        {name: '💍 Accessori', value: ACCS.map(line).filter(Boolean).join('\n') || '—'}];
      if (arc.length) fields.push({name: '🃏 Arcana', value: arc.join('\n').slice(0, 1024)});
      const menu = b.list.filter((x) => !/^Arcana/.test(x.slotPosName)).slice(0, 25).map((x) => ({label: `${slotIt(x.slotPosName)} · ${x.name}`.slice(0, 100),
        description: `${GRADE_IT[x.grade] || x.grade || ''}${x.enchantLevel ? ` · +${x.enchantLevel}` : ''} · soul bind, pietre e CP`.slice(0, 100), value: String(x.slotPos)}));
      await hook(i, env, {embeds: [{color: 0xc9a227, title: `${CLASS_EMOJI[p.className] || ''} ${p.characterName}`.trim(), url: `${CALC}?ch=${c.server}:${encodeURIComponent(c.id)}`,
        description: `${p.className} · ${p.serverName} · ${p.raceId === 1 ? 'Elyos' : 'Asmodiani'}${p.regionName && !/^none$/i.test(p.regionName) ? ` · ${p.regionName}` : ''}\n` +
          `**Combat Power ${fmt(p.combatPower)}** · Gear Score ${fmt(b.il)}`, thumbnail: p.profileImage ? {url: avatar(p.profileImage)} : undefined, fields,
        footer: {text: 'Scegli un pezzo dal menu per sotto-statistiche, pietre e CP · © 2026 BenzoDaeskiSumi'}}],
      components: [{type: 1, components: [{type: 3, custom_id: `gp:${c.server}:${c.id}`.slice(0, 100), placeholder: '🔍 Apri un pezzo', options: menu}]},
        {type: 1, components: [{type: 2, style: 5, label: 'Apri nel calcolatore', url: `${CALC}?ch=${c.server}:${encodeURIComponent(c.id)}`}]}]});
    } catch (e) { await hook(i, env, {content: 'Non riesco a leggere questo personaggio dal sito ufficiale. Riprova tra poco.'}); }
  })());
  return defer(false);
}
// menu 'gp:<server>:<id>' -> one piece in detail (only the member who opens it sees it)
export async function gearPiece(i, env, ctx) {
  const [, s, ...rest] = i.data.custom_id.split(':'), c = {server: +s, id: rest.join(':')}, pos = +i.data.values[0];
  ctx.waitUntil((async () => {
    try {
      const [b, R, W] = await Promise.all([base(c), rolls(), weights()]);
      const it = b.list.find((x) => x.slotPos === pos); if (!it) throw new Error('slot');
      const d = await detail(c, it), m = model(W, b.pct), pool = poolOf(R, d);
      const random = d.subStatRandom === true || (!!pool?.pool?.length && !pool.near);
      const main = (d.mainStats || []).map((x) => `${x.name} **${nf(num(x.value) + num(x.extra), 1)}${isPct(x.value) ? '%' : ''}**${num(x.extra) ? ` (+${nf(num(x.extra), 1)} dal potenziamento)` : ''}`);
      const subs = (d.subStats || []).map((x, n) => {
        const r = random && pool?.pool?.find((y) => y[0] === x.name), v = num(x.value), pc = isPct(x.value) || (r && r[3]);
        const cp = m.cp(x.name, pc, v);
        if (!random) return `\`${n + 1}\` ${x.name} **${nf(v, 1)}${pc ? '%' : ''}** · fissa`;
        if (!r) return `\`${n + 1}\` ${x.name} **${nf(v, 1)}${pc ? '%' : ''}**${cp != null ? ` · ${cpText(m, cp)}` : ''}`;
        const qq = r[2] > r[1] ? (v - r[1]) / (r[2] - r[1]) : 1;
        return `\`${n + 1}\` ${x.name} **${nf(v, 1)}${pc ? '%' : ''}** ${bar(Math.max(0, Math.min(1, qq)))} ${nf(r[1], 1)}–${nf(r[2], 1)} · esce ${nf(r[4], 1)}%${cp != null ? ` · ${cpText(m, cp)}` : ''}`;
      });
      const tot = Math.max(d.subStatCount || 0, pool?.n || 0);
      if (random && tot > subs.length) subs.push(`-# ${tot - subs.length} righe ancora da sbloccare su ${tot}`);
      const stones = (d.magicStoneStat || []).map((x) => `${DOT[x.grade] || '▫️'} ${x.name} **${x.value}** (${GRADE_IT[x.grade] || x.grade})${(() => { const v = m.cp(x.name, false, num(x.value)); return v != null ? ` · ${cpText(m, v)}` : ''; })()}`);
      for (let n = stones.length; n < (d.magicStoneSlotCount || 0); n++) stones.push('▫️ slot libero');
      const fields = [];
      if (main.length) fields.push({name: 'Statistiche principali', value: main.join('\n').slice(0, 1024)});
      if (subs.length) fields.push({name: random ? 'Sotto-statistiche (soul bind)' : 'Sotto-statistiche (fisse)', value: subs.join('\n').slice(0, 1024)});
      if (stones.length) fields.push({name: 'Pietre', value: stones.join('\n').slice(0, 1024)});
      if (d.subSkills?.length) fields.push({name: 'Abilità extra', value: d.subSkills.map((x) => `${x.name}${x.level ? ' Lv ' + x.level : ''}`).join(' · ').slice(0, 1024)});
      if (d.set?.name) fields.push({name: `Set ${d.set.name}`, value: `${d.set.equippedCount || 0} pezzi indossati`});
      await hook(i, env, {embeds: [{color: 0xc9a227, title: `${DOT[d.grade] || ''} ${d.name}${it.enchantLevel ? ` +${it.enchantLevel}` : ''}`.trim(),
        description: `${slotIt(it.slotPosName)} · ${d.categoryName || ''} · livello ${d.level || '—'}${d.maxEnchantLevel ? ` · potenziamento +${it.enchantLevel || 0} su +${d.maxEnchantLevel}` : ''}` +
          (pool?.near && random ? `\n-# Intervalli presi da ${pool.near} (stesso tipo): possono variare un po'.` : '') + estNote(m),
        fields, footer: {text: 'Intervalli e probabilità: MetaBot.GG · © 2026 BenzoDaeskiSumi'}}],
      components: [{type: 1, components: [{type: 2, style: 5, label: 'Simula nel calcolatore', url: `${CALC}?ch=${c.server}:${encodeURIComponent(c.id)}`}]}]});
    } catch (e) { await hook(i, env, {content: 'Non riesco a leggere questo pezzo dal sito ufficiale. Riprova tra poco.'}); }
  })());
  return defer(true);
}

// ---------- /roll ----------
export async function rollAuto(i, env) {           // autocomplete for 'pezzo' (own gear first, then any known item) and 'statistica' (the pool of that piece)
  const f = (i.data.options || []).find((o) => o.focused), typed = String(f?.value || '').toLowerCase(), R = await rolls();
  if (f?.name === 'statistica') {
    const name = String(opt(i.data, 'pezzo') || '').split('|').pop();
    const pool = R.items?.[name]?.pool || [];
    if (!pool.length) return [{name: name ? 'Questo pezzo non ha statistiche casuali (o non lo conosco): scrivi tu la statistica' : 'Scegli prima il pezzo', value: typed || '-'}];
    return pool.filter((r) => r[0].toLowerCase().includes(typed)).sort((a, b) => b[4] - a[4]).slice(0, 25)
      .map((r) => ({name: `${r[0]} · ${nf(r[1], 1)}–${nf(r[2], 1)}${r[3] ? '%' : ''} · esce ${nf(r[4], 1)}%`.slice(0, 100), value: r[0]}));
  }
  const out = [];
  const L = JSON.parse(await env.KV.get('vlink:' + uidOf(i)) || 'null');
  if (L) {
    const eq = await nc(`https://aion2.plaync.com/api/character/equipment?${q(L)}`, 300).catch(() => null);
    for (const x of eq?.equipment?.equipmentList || []) {
      if (/^Arcana/.test(x.slotPosName) || !R.items?.[x.name]?.pool?.length) continue;
      if (typed && !x.name.toLowerCase().includes(typed) && !slotIt(x.slotPosName).toLowerCase().includes(typed)) continue;
      out.push({name: `Il tuo: ${slotIt(x.slotPosName)} · ${x.name}`.slice(0, 100), value: `${x.slotPos}|${x.name}`.slice(0, 100)});
    }
  }
  for (const [n, p] of Object.entries(R.items || {})) {
    if (out.length >= 25) break;
    if (p.pool?.length && n.toLowerCase().includes(typed) && !out.some((o) => o.value.endsWith('|' + n))) out.push({name: `${n} · ${p.cat} lv ${p.lv}`.slice(0, 100), value: `|${n}`.slice(0, 100)});
  }
  return out.slice(0, 25).length ? out.slice(0, 25) : [{name: 'Nessun pezzo con statistiche casuali con questo nome', value: '-'}];
}
export async function rollCmd(i, env, ctx) {
  const pz = String(opt(i.data, 'pezzo') || ''), stat = String(opt(i.data, 'statistica') || '').trim(), val = +opt(i.data, 'valore'), riga = opt(i.data, 'riga');
  const [posTxt, name] = pz.includes('|') ? pz.split('|') : ['', pz];
  if (!name || !stat || !Number.isFinite(val)) return oops('Scegli pezzo, statistica e valore dai suggerimenti.');
  ctx.waitUntil((async () => {
    try {
      const [R, W] = await Promise.all([rolls(), weights()]);
      const pool = R.items?.[name], r = pool?.pool?.find((x) => x[0].toLowerCase() === stat.toLowerCase());
      const c = await whose(i, env).catch(() => null);
      let b = null, d = null;
      if (c) b = await base(c).catch(() => null);
      const own = b && posTxt !== '' ? b.list.find((x) => String(x.slotPos) === posTxt) : null;
      if (own) d = await detail(c, own).catch(() => null);
      const m = model(W, b?.pct || {}), pct = r ? r[3] : false, sName = r ? r[0] : stat;
      const lines = [];
      if (r) {
        const qq = r[2] > r[1] ? Math.max(0, Math.min(1, (val - r[1]) / (r[2] - r[1]))) : 1;
        const verdict = val > r[2] || val < r[1] ? '⚠️ fuori dall\'intervallo di questo pezzo: controlla il valore' : qq >= .85 ? '🔥 roll quasi perfetto' : qq >= .6 ? '👍 buon roll' : qq >= .35 ? '😐 roll nella media' : '👎 roll basso';
        lines.push(`**${sName} ${nf(val, 1)}${pct ? '%' : ''}** ${bar(qq)} ${Math.round(qq * 100)}% dell'intervallo (${nf(r[1], 1)}–${nf(r[2], 1)}${pct ? '%' : ''})`, verdict,
          `🎲 Questa statistica esce nel **${nf(r[4], 1)}%** dei roll su questo pezzo (${pool.n || '?'} righe).`);
      } else lines.push(`**${sName} ${nf(val, 1)}** · ${pool ? 'questa statistica non esce su questo pezzo' : 'pezzo non nel nostro elenco: niente intervallo'}`);
      const cpNew = m.cp(sName, pct, val);
      if (cpNew != null) lines.push(`💪 Da sola vale ${cpText(m, cpNew, m.rough(sName, pct))}${b ? ` per ${b.p.characterName}` : ''}.`);
      const dup = d?.subStats?.findIndex((x) => x.name.toLowerCase() === sName.toLowerCase());
      if (dup >= 0 && (!riga || riga - 1 !== dup)) lines.push(`⚠️ Su questo pezzo hai già **${d.subStats[dup].name}** alla riga ${dup + 1}: la stessa statistica non può uscire su due righe.`);
      if (d?.subStats?.length && cpNew != null) {
        const rows = d.subStats.map((x, n) => ({n: n + 1, x, cp: m.cp(x.name, isPct(x.value), num(x.value))}));
        const target = riga ? rows[riga - 1] : rows.filter((x) => x.cp != null).sort((a, b2) => a.cp - b2.cp)[0];
        if (target && target.cp != null) {
          const dlt = cpNew - target.cp;
          lines.push(`${riga ? '🔁' : '🔎'} Al posto della riga ${target.n} (**${target.x.name} ${target.x.value}**${riga ? '' : ', la più debole'}): ${cpText(m, dlt)} → ${dlt > 0 ? '**conviene tenerlo** ✅' : '**meglio la riga che hai** ❌'}`);
        }
      }
      await hook(i, env, {embeds: [{color: 0xc9a227, title: `🎲 Roll su ${name}`, description: lines.join('\n') + estNote(m),
        footer: {text: 'Intervalli e probabilità: MetaBot.GG · © 2026 BenzoDaeskiSumi'}}]});
    } catch (e) { await hook(i, env, {content: 'Qualcosa è andato storto, riprova tra poco.'}); }
  })());
  return defer(false);
}

// ---------- /consiglio ----------
export async function adviceCmd(i, env, ctx) {
  const c = await whose(i, env);
  if (!c) return oops(NOCHAR);
  ctx.waitUntil((async () => {
    try {
      const [b, R, W] = await Promise.all([base(c), rolls(), weights()]);
      if (!W) throw new Error('weights');
      const m = model(W, b.pct), ideas = [];
      const pieces = b.list.filter((x) => !/^Arcana/.test(x.slotPosName));
      const dets = await Promise.all(pieces.map((it) => detail(c, it).then((d) => [it, d]).catch(() => [it, null])));
      const stoneT = (kind) => R.stones?.[kind] || {};
      for (const [it, d] of dets) {
        if (!d) continue;
        const where = `${slotIt(it.slotPosName)} (${d.name})`, pool = R.items?.[d.name];
        // sub-stats: a piece never has the same stat twice (checked on 6,765 pieces), so the new stat must be one the piece doesn't have.
        // Per piece: replace its weakest line with the best missing stat at top value; and push the line with the most room to its maximum.
        if ((d.subStatRandom === true || pool?.pool?.length) && pool?.pool?.length && (d.subStats || []).length) {
          const have = new Set((d.subStats || []).map((x) => x.name));
          const rows = (d.subStats || []).map((x, n) => ({n, x, now: m.cp(x.name, isPct(x.value), num(x.value))})).filter((r) => r.now != null);
          const weak = rows.slice().sort((a, b2) => a.now - b2.now)[0];
          const best = pool.pool.filter((r) => !have.has(r[0])).map((r) => ({r, cp: m.cp(r[0], r[3], r[2])})).filter((x) => x.cp != null && !m.rough(x.r[0], x.r[3])).sort((a, b2) => b2.cp - a.cp)[0];
          if (weak && best && best.cp - weak.now > 0)
            ideas.push({g: best.cp - weak.now, k: where + 'roll', t: `🎲 **${where}**, riga ${weak.n + 1} (la più debole): ${weak.x.name} ${weak.x.value} → **${best.r[0]} ${nf(best.r[2], 1)}${best.r[3] ? '%' : ''}** al massimo (esce ${nf(best.r[4], 1)}%)`});
          const room = rows.map((r) => { const same = pool.pool.find((y) => y[0] === r.x.name); return same ? {...r, same, top: m.cp(r.x.name, same[3], same[2])} : null; })
            .filter((r) => r && r.top - r.now > 0 && !m.rough(r.x.name, r.same[3])).sort((a, b2) => (b2.top - b2.now) - (a.top - a.now))[0];
          if (room) ideas.push({g: room.top - room.now, k: where + 'max', t: `⬆️ **${where}**, riga ${room.n + 1}: ${room.x.name} da ${room.x.value} al massimo **${nf(room.same[2], 1)}${room.same[3] ? '%' : ''}**`});
        }
        // stones: best stone of the same grade (or of a higher grade for empty slots)
        const kind = /SoulStone/.test((d.magicStoneStat || []).map((x) => x.icon || '').join(' ')) || /Necklace|Earring|Ring|Bracelet|Belt|Amulet|Rune/.test(d.categoryName || '') ? 'soul' : 'mana';
        const T = stoneT(kind), bestIn = (g) => Object.entries(T[g] || {}).map(([s, vs]) => ({s, v: vs[vs.length - 1], cp: m.cp(s, false, vs[vs.length - 1])})).filter((x) => x.cp != null).sort((a, b2) => b2.cp - a.cp)[0];
        for (const [n, x] of (d.magicStoneStat || []).entries()) {
          const now = m.cp(x.name, false, num(x.value)), bst = bestIn(x.grade || 'Common');
          if (now != null && bst && bst.cp - now > 0) ideas.push({g: bst.cp - now, k: where + 'stone' + n, t: `💎 **${where}**, pietra ${n + 1}: ${x.name} ${x.value} → **${bst.s} +${nf(bst.v, 1)}** (${GRADE_IT[x.grade] || x.grade})`});
        }
        const free = (d.magicStoneSlotCount || 0) - (d.magicStoneStat || []).length;
        if (free > 0) { const bst = bestIn('Unique') || bestIn('Legend'); if (bst) ideas.push({g: bst.cp * free, t: `💎 **${where}**: ${free} slot ${free > 1 ? 'liberi' : 'libero'} → **${bst.s} +${nf(bst.v, 1)}**${free > 1 ? ' in ognuno' : ''}`}); }
      }
      const low = dets.filter(([it, d]) => d?.maxEnchantLevel && (it.enchantLevel || 0) < d.maxEnchantLevel).map(([it, d]) => `${slotIt(it.slotPosName)} +${it.enchantLevel || 0}/${d.maxEnchantLevel}`);
      ideas.sort((a, b2) => b2.g - a.g);
      const seen = new Set(), top = ideas.filter((x) => { const k = x.k || x.t; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
      const desc = top.length ? top.map((x) => `${x.t} · ${cpText(m, x.g)}`).join('\n') : 'Non trovo upgrade di sotto-statistiche o pietre: il tuo equipaggiamento è già al massimo di quello che sappiamo calcolare. 💪';
      await hook(i, env, {embeds: [{color: 0x5fd6a0, title: `🧭 Upgrade consigliati · ${b.p.characterName}`,
        description: (desc + (low.length ? `\n\n🔨 **Potenziamento ancora possibile:** ${low.slice(0, 10).join(' · ')}` : '') + estNote(m)).slice(0, 4000),
        footer: {text: 'Per ogni pezzo: la riga più debole e quella con più margine, ordinati per CP · intervalli: MetaBot.GG · © 2026 BenzoDaeskiSumi'}}],
      components: [{type: 1, components: [{type: 2, style: 5, label: 'Prova nel calcolatore', url: `${CALC}?ch=${c.server}:${encodeURIComponent(c.id)}`}]}]});
    } catch (e) { await hook(i, env, {content: 'Non riesco a leggere il personaggio dal sito ufficiale (o i dati del CP). Riprova tra poco.'}); }
  })());
  return defer(false);     // visible to everyone in the channel (the user asked)
}
