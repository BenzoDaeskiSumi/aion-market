/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Gear calculator: one character's equipment piece by piece (official armory, through Mauro's Worker /char/full and /char/item),
   and what a different roll would do to its Combat Power.
   CP weights come from data/cpweights.json (original repo, scripts/cp/fit.py): measured on real characters, comparing each CP change
   with the stats that changed (v2 since 25 Nov 2026: final stat = (visible flat + hidden base) x (1 + %), skills priced per level).
   Stat keys follow scripts/cp/parse.py (norm) exactly: keep the two in step.
   Classic script after js/base.js (SRC, BOT, LOCALE, getJson). */
const CAPI = BOT + '/char';
const GRADE = {Epic: 'orange', Unique: 'gold', Legend: 'blue', Rare: 'green', Common: 'white', Special: 'teal'};
const LEFT = ['MainHand', 'SubHand', 'Helmet', 'Shoulder', 'Torso', 'Pants', 'Gloves', 'Boots', 'Cape', 'Belt'];
const RIGHT = ['Necklace', 'Earring1', 'Earring2', 'Ring1', 'Ring2', 'Bracelet1', 'Bracelet2', 'Amulet', 'Rune1', 'Rune2'];
const ARC = ['Arcana1', 'Arcana2', 'Arcana3', 'Arcana4', 'Arcana5'];
const SLOT_IT = {MainHand: 'Arma', SubHand: 'Seconda mano', Helmet: 'Elmo', Shoulder: 'Spallacci', Torso: 'Corazza', Pants: 'Gambali', Gloves: 'Guanti',
  Boots: 'Stivali', Cape: 'Mantello', Belt: 'Cintura', Necklace: 'Collana', Earring1: 'Orecchino', Earring2: 'Orecchino', Ring1: 'Anello', Ring2: 'Anello',
  Bracelet1: 'Bracciale', Bracelet2: 'Bracciale', Amulet: 'Amuleto', Rune1: 'Runa', Rune2: 'Runa', Arcana1: 'Arcana', Arcana2: 'Arcana', Arcana3: 'Arcana',
  Arcana4: 'Arcana', Arcana5: 'Arcana'};
if (LANG === 'en') Object.assign(SLOT_IT, {MainHand: 'Weapon', SubHand: 'Off-hand', Helmet: 'Helm', Shoulder: 'Pauldrons', Torso: 'Breastplate', Pants: 'Greaves',
  Gloves: 'Gloves', Boots: 'Boots', Cape: 'Cloak', Belt: 'Belt', Necklace: 'Necklace', Earring1: 'Earring', Earring2: 'Earring', Ring1: 'Ring', Ring2: 'Ring',
  Bracelet1: 'Bracelet', Bracelet2: 'Bracelet', Amulet: 'Amulet', Rune1: 'Rune', Rune2: 'Rune', Arcana1: 'Arcana', Arcana2: 'Arcana', Arcana3: 'Arcana', Arcana4: 'Arcana', Arcana5: 'Arcana'});
const GOD = ['STR', 'DEX', 'INT', 'CON', 'AGI', 'WIS', 'Justice', 'Freedom', 'Illusion', 'Life', 'Time', 'Destruction', 'Death', 'Wisdom', 'Destiny', 'Space'];
// stats the character's base and god stats multiply (Might -> Attack +x%, ...): one extra point is worth more on a character with more %
const MUL = {atk: 'atk%', def: 'def%', hp: 'hp%', crit: 'crit%', acc: 'acc%', eva: 'eva%', block: 'block%', critres: 'critres%', mp: 'mp%'};
const MUL_PCT = new Set(Object.values(MUL));
// what a sub-stat or a stone can be (official English names; the select also lists whatever this character's gear shows)
const ROLLS = ['Attack', 'Defense', 'Accuracy', 'Critical Hit', 'HP', 'MP', 'Block', 'Evasion Bonus', 'Critical Hit Resist', 'Penetration',
  'Might', 'Dexterity', 'Intelligence', 'Constitution', 'Precision', 'Willpower', 'Natural MP Regen', 'Natural HP Regen'];

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const nf = (n, d = 0) => Number(n).toLocaleString(LOCALE, {maximumFractionDigits: d, minimumFractionDigits: 0});
const signed = (n, d = 0) => (n > 0 ? '+' : n < 0 ? '−' : '±') + nf(Math.abs(n), d);

// ---------- stat keys: same rules as scripts/cp/parse.py ----------
const NORM = {'attack': 'atk', 'accuracy': 'acc', 'critical hit': 'crit', 'defense': 'def', 'hp': 'hp', 'mp': 'mp', 'max hp': 'hp', 'max mp': 'mp',
  'block': 'block', 'evasion': 'eva', 'critical hit resist': 'critres', 'penetration': 'pen', 'might': 'STR', 'dexterity': 'DEX',
  'intelligence': 'INT', 'constitution': 'CON', 'precision': 'AGI', 'willpower': 'WIS'};
function norm(name) {
  const n = String(name).trim().toLowerCase().replace(' bonus', '').replace(' increase', '');
  return NORM[n] || n;
}
function num(v) { const x = parseFloat(String(v ?? '').replace(/[+,%\s]/g, '')); return Number.isFinite(x) ? x : 0; }
const isPct = (v) => String(v ?? '').trim().endsWith('%');
function key(name, value) {
  const k = norm(name) + (isPct(value) ? '%' : '');
  const god = GOD.find((g) => k.startsWith(g.toLowerCase() + ' ['));       // 'time [siel]' on an Arcana card = the Time god stat
  return god || k;
}
function parseDesc(s) {
  const m = String(s).trim().match(/^(.*?)\s*\+?(-?[\d.,]+)(%?)$/);
  return m ? [key(m[1], m[3] ? m[2] + '%' : m[2]), num(m[2])] : null;
}

// ---------- state ----------
let W = null;              // data/cpweights.json
let CH = null;             // /char/full answer
let CHID = null;           // [server, characterId] of the open character
let PICK = null;           // selected slot
let EDITS = [];            // [{id, slot, label, from: {k, v}, to: {k, v}}] or enchant edits {slot, kind: 'enchant', from, to, delta: {k: v}}
const ENCH = new Map();    // 'itemId|level' -> mainStats at that level

const weightsReady = getJson(SRC + 'data/cpweights.json').then((w) => { W = w; }).catch(() => { W = null; });
// random-stat pools per item (MetaBot.GG item pages) and manastone values per grade: data/rolls.json (scripts/cp/rolls.py)
let R = null;
const rollsReady = getJson(SRC + 'data/rolls.json').then((r) => { R = r; }).catch(() => { R = null; });
// grades and reroll advice (js/meta.js): what the strongest Korean players of each class carry on each slot (data/meta.json, weekly)
let MT = null;
const metaReady = getJson(SRC + 'data/meta.json').then((m) => { MT = m; }).catch(() => { MT = null; });
const GRADE_ORDER = ['Common', 'Rare', 'Legend', 'Unique', 'Epic'];
const GRADE_IT = LANG === 'en' ? {Common: 'Common', Rare: 'Rare', Legend: 'Legend', Unique: 'Unique', Epic: 'Epic'} : {Common: 'Comune', Rare: 'Rara', Legend: 'Leggendaria', Unique: 'Unica', Epic: 'Mitica'};
const ACC = ['Necklace', 'Earrings', 'Ring', 'Bracelet', 'Belt', 'Amulet', 'Rune', 'Brooch'];
// pool of the picked item: exact name, else the closest item of the same category and level (marked as an estimate)
// 11 Dec 2026: the official armory writes 'Multi-Hit Chance', rolls.json and meta.json 'Multi-hit Chance': sub-stat names take the rolls.json spelling,
// so the row menus, the chances and the grade see the same stat (before, the line scored 0 and was always the first to reroll)
function canonNames(d) {
  const m = new Map();
  for (const q of Object.values(R?.items || {})) for (const r of q.pool || []) m.set(String(r[0]).toLowerCase(), r[0]);
  for (const it of d.items || []) for (const x of it.subStats || []) { const c = m.get(String(x.name).toLowerCase()); if (c) x.name = c; }
}
function poolOf(it) {
  if (!R?.items) return null;
  const p = R.items[it.name];
  if (p) return p;
  let best = null;
  for (const [n, q] of Object.entries(R.items)) {
    if (q.cat !== it.categoryName || !q.pool?.length) continue;
    const d = Math.abs((q.lv || 0) - (it.level || 0));
    if (!best || d < best.d) best = {d, q, n};
  }
  return best ? {...best.q, near: best.n} : null;
}
const quality = (v, r) => (r && r[2] > r[1] ? Math.max(0, Math.min(1, (v - r[1]) / (r[2] - r[1]))) : 1);
const snap = (v, pct) => (pct ? Math.round(v * 10) / 10 : Math.round(v));

// percent bonuses from base and god stats ('Attack increase +3.9%'), as in godstats() of parse.py
function charPct() {
  const p = {};
  for (const s of CH?.stats || []) for (const d of s.statSecondList || []) { const r = parseDesc(d); if (r) p[r[0]] = (p[r[0]] || 0) + r[1]; }
  return p;
}
// CP of one point of a stat for this character (null = not measured yet)
// Multiplied stats (Attack, Defense, HP, Critical Hit, Accuracy…): final = (visible flat + hidden base) x (1 + %).
//  visible flat = gear, stones, Daevanion, equipped titles; hidden base = what the armory doesn't show (base stats, level…), measured by fit.py ('base');
//  % = base/god stats ('Attack increase +3.9%') + gear 'Attack Increase +x%'. '+1% Attack' acts on the total BEFORE the % (pre), one more point of flat Attack is
//  worth weight x (1 + %). If the user typed the in-game total (window P), pre = that total / (1 + %).
let TOT = null;
function totals() {
  if (TOT) return TOT;
  const f = {}, add = (k, v) => { f[k] = (f[k] || 0) + v; };
  for (const it of CH?.items || []) {
    for (const x of it.mainStats || []) add(statKey(x), statVal(x));
    for (const x of [...(it.subStats || []), ...(it.magicStoneStat || [])]) add(key(x.name, x.value), num(x.value));
  }
  for (const b of CH?.boards || []) for (const d of b.effects || []) { const r = parseDesc(d); if (r) add(r[0], r[1]); }
  for (const t of CH?.titles?.titleList || []) for (const d of t.equipStatList || []) { const r = parseDesc(d.desc); if (r) add(r[0], r[1]); }
  const p = charPct(), real = realTotals(), hid = W?.version >= 2 ? W.base || {} : {};
  TOT = {};
  for (const [k, pk] of Object.entries(MUL)) {
    const m = 1 + ((p[pk] || 0) + (W?.version >= 2 ? f[pk] || 0 : 0)) / 100, pre = real[k] ? real[k] / m : (f[k] || 0) + (hid[k] || 0);
    TOT[k] = {pre, m, fin: real[k] || pre * m};
  }
  return TOT;
}
// the character's real Attack / Defense / HP from the in-game window (P), typed by the user: the armory hides part of them (base stats, breakthrough…)
const REAL_KEY = () => 'aion-calc-real:' + (CHID ? CHID.join(':') : '');
const realTotals = () => { try { return JSON.parse(lsGet(REAL_KEY()) || '{}'); } catch (e) { return {}; } };
// what each point of a base stat (Might, Precision…) or god stat (Destruction, Time…) gives: +0.1% of every stat it lists (official profile,
// 'Might 8 -> Attack increase +0.8%'; the same for all 16 on 450 characters). 'Cooldown -0.7%' = Cooldown Reduction on gear; values are taken as gains.
const GODEFF = {STR: {'atk%': .1}, DEX: {'eva%': .1, 'block%': .1, 'critres%': .1}, CON: {'hp%': .1}, AGI: {'acc%': .1, 'crit%': .1},
  INT: {'status effect chance%': .1}, WIS: {'status effect resist%': .1}, Justice: {'def%': .1, 'perfect chance%': .1}, Freedom: {'acc%': .1, 'eva%': .1},
  Illusion: {'cooldown reduction%': .1, 'endurance penetration%': .1}, Life: {'hp%': .1, 'regeneration%': .1}, Time: {'combat speed%': .1, 'double resist%': .1},
  Destruction: {'atk%': .1, 'perfect resist%': .1}, Death: {'crit%': .1, 'regeneration penetration%': .1}, Wisdom: {'double chance%': .1, 'mp cost%': .1},
  Destiny: {'mp%': .1, 'endurance%': .1}, Space: {'move speed%': .1, 'block%': .1}};
const EFF_ALIAS = {'cooldown%': 'cooldown reduction%'};
function effectsPerPoint(k) {
  const s = (CH?.stats || []).find((x) => x.type === k);
  const own = s?.value ? (s.statSecondList || []).map(parseDesc).filter(Boolean).map(([ek, v]) => [EFF_ALIAS[ek] || ek, Math.abs(v / s.value)]) : [];
  return own.length ? own : Object.entries(GODEFF[k] || {});
}
function directPoint(k) {
  const w = W?.weights?.[k];
  if (!w) return null;
  return w.w * (MUL[k] ? (W.version >= 2 ? totals()[k].m : 1 + (charPct()[MUL[k]] || 0) / 100) : 1);
}
function perPoint(k) {
  // '+1% Attack / Defense / HP…' (from gear or anywhere): 1% of the character's total of that stat, at that stat's weight
  const base = Object.keys(MUL).find((m) => MUL[m] === k);
  const onPre = (b) => totals()[b][W?.version >= 2 ? 'pre' : 'fin'];       // v1 (provisional) used the total after the %
  if (base && W?.weights?.[base] && onPre(base)) return W.weights[base].w * onPre(base) / 100;
  if (!GOD.includes(k)) return directPoint(k);
  // base / god stat: its own weight (measured in v2; v1: base stats only) + the CP of the % it adds: '% of a multiplied stat' acts on that stat's total, any other % on its own weight
  let cp = 0, known = false;
  const own = W?.weights?.[k]; if (own && (W.version >= 2 || !GOD.slice(6).includes(k))) { cp += own.w; known = true; }
  for (const [ek, v] of effectsPerPoint(k)) {
    const base = Object.keys(MUL).find((m) => MUL[m] === ek);
    if (base) { const w = W?.weights?.[base]; if (w) { cp += w.w * onPre(base) * v / 100; known = true; } }
    else { const w = W?.weights?.[ek]; if (w) { cp += w.w * v; known = true; } }
  }
  return known ? cp : directPoint(k);
}
function cpOf(delta) {     // delta: {key: change} -> {cp, unknown: [keys]}
  let cp = 0; const unknown = [];
  for (const [k, v] of Object.entries(delta)) {
    if (k === 'skillcp') { if (v == null) unknown.push(k); else cp += v; continue; }     // skills: CP already worked out from their levels
    if (!v) continue;
    const pp = perPoint(k);
    if (pp == null) unknown.push(k); else cp += pp * v;
  }
  return {cp, unknown};
}
function editDelta(e) {
  if (e.delta) return e.delta;
  const d = {};
  if (e.from?.sk || e.to?.kind === 'skill') {
    d.skillcp = lineSkillCP(e.from, e.to);
    if (!e.from?.sk && e.from?.k && Number.isFinite(e.from.v)) d[e.from.k] = -e.from.v;      // a stat line turned into a skill
    if (e.to?.kind !== 'skill' && e.to?.k) d[e.to.k] = (d[e.to.k] || 0) + e.to.v;            // a skill line turned into a stat
    return d;
  }
  if (e.from?.k && Number.isFinite(e.from.v)) d[e.from.k] = (d[e.from.k] || 0) - e.from.v;
  if (e.to?.k) d[e.to.k] = (d[e.to.k] || 0) + e.to.v;
  return d;
}
function totalDelta() {
  const d = {};
  for (const e of EDITS) for (const [k, v] of Object.entries(editDelta(e))) d[k] = (d[k] || 0) + v;
  return d;
}
const item = (slot) => (CH?.items || []).find((x) => x.slot === slot);
// Amplify (3 Dec 2026, the user asked): after +maxEnchantLevel a piece goes on with Amplify levels ✦1…✦maxExceedEnchantLevel (Amplify Stones).
// The official armory asks the item detail at enchantLevel = enchant + amplify, and the answer adds the bonus lines as mainStats with exceed: true.
const enLv = (it) => (it.enchant || 0) + (it.exceed || 0);
const lvText = (lv, max) => lv > max ? `+${max} ✦${lv - max}` : `+${lv}`;
const statKey = (s) => key(s.name, isPct(s.extra) ? s.extra : s.value);       // Amplify lines: value '0%', extra '4%'
const statVal = (s) => num(s.value) + num(s.extra);
// a Worker older than 3 Dec asked /char/full for the bare enchant level: amplified pieces came without their bonus lines
const ampFill = (d, server, id) => Promise.all((d.items || []).filter((it) => it.exceed && !(it.mainStats || []).some((s) => s.exceed)).map((it) =>
  getJson(`${CAPI}/item?s=${server}&ch=${encodeURIComponent(id)}&slot=${it.slotPos}&id=${it.id}&e=${enLv(it)}`).then((x) => { if (x?.mainStats?.length) it.mainStats = x.mainStats; }).catch(() => {})));

// ---------- search ----------
let ST = null, SKEY = '';
const cq = $('cq'), cres = $('cres'), csrv = $('csrv');
// server filter (Elyos / Asmodian groups from the official server list), remembered in localStorage 'aion-calc-srv'
getJson(`${CAPI}/meta`).then((m) => {
  for (const [race, label] of [[2, 'Asmodiani'], [1, 'Elyos']]) {
    const g = el('optgroup'); g.label = label;
    for (const x of (m.servers || []).filter((x) => x.race === race).sort((a, b) => a.name.localeCompare(b.name))) g.append(Object.assign(el('option', null, x.name), {value: String(x.id)}));
    csrv.append(g);
  }
  csrv.value = lsGet('aion-calc-srv') || '';
}).catch(() => {});
csrv.addEventListener('change', () => { lsSet('aion-calc-srv', csrv.value); const q = cq.value.trim(); if (q.length >= 2) search(q); });
cq.addEventListener('input', () => {
  clearTimeout(ST);
  const q = cq.value.trim();
  if (q.length < 2) { cres.hidden = true; cq.setAttribute('aria-expanded', 'false'); return; }
  ST = setTimeout(() => search(q), 280);
});
cq.addEventListener('keydown', (e) => {
  const opts = [...cres.querySelectorAll('.ccard')];
  if (!opts.length) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); opts[0].focus(); }
  if (e.key === 'Escape') { cres.hidden = true; cq.setAttribute('aria-expanded', 'false'); }
});
cres.addEventListener('keydown', (e) => {
  const opts = [...cres.querySelectorAll('.ccard')], i = opts.indexOf(document.activeElement);
  if (i < 0) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); opts[Math.min(opts.length - 1, i + 1)]?.focus(); }
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); (i <= 0 ? cq : opts[i - 1]).focus(); }
  if (e.key === 'Escape') { cres.hidden = true; cq.focus(); }
});
// results as a grid of cards under the search, in the page (27 Nov 2026, the user: 'show the list in all that empty space, like kisk'): class from /char/meta,
// 20 per page from the official search, 'Mostra altri' for the next page
const CMETA = getJson(`${CAPI}/meta`).catch(() => ({classes: {}}));
function search(q, page = 1) {
  SKEY = q + '|' + csrv.value; const key = SKEY;
  if (page === 1) { cres.replaceChildren(el('p', 'muted', 'Cerco…')); cres.hidden = false; cq.setAttribute('aria-expanded', 'true'); }
  Promise.all([getJson(`${CAPI}/search?q=${encodeURIComponent(q)}&p=${page}${csrv.value ? '&s=' + csrv.value : ''}`), CMETA]).then(([d, meta]) => {
    if (SKEY !== key) return;
    const list = (d.list || []).filter((c) => c.level >= 1);
    if (page === 1 && !list.length) { cres.replaceChildren(el('p', 'muted', csrv.value ? 'Nessun personaggio con questo nome su questo server.' : 'Nessun personaggio con questo nome: prova a scegliere il server.')); return; }
    let grid = cres.querySelector('.cgrid');
    if (page === 1) {
      grid = el('div', 'cgrid');
      cres.replaceChildren(el('p', 'ccount', T(`${nf(d.total || list.length)} personaggi trovati`, `${nf(d.total || list.length)} characters found`)), grid);
    }
    cres.querySelector('.cmore')?.remove();
    grid.append(...list.map((c) => {
      const b = el('button', 'ccard'); b.type = 'button';
      const f = el('span', 'mini');
      if (c.img) { const i = el('img'); i.src = c.img; i.alt = ''; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; f.append(i); }
      const cls = meta.classes?.[c.pcId] || '', t = el('span', 'mt');
      t.append(el('b', null, c.name), el('small', null, [cls, `Lv ${c.level}`].filter(Boolean).join(' · ')), el('small', null, `${c.serverName} · ${c.race === 1 ? 'Elyos' : 'Asmodian'}`));
      b.append(f, t);
      b.addEventListener('click', () => { cres.hidden = true; cq.setAttribute('aria-expanded', 'false'); cq.value = c.name; open(c.server, c.id, true); });
      return b;
    }));
    if (page < (d.pages || 1)) {
      const m = el('button', 'cmore', T('Mostra altri', 'Show more')); m.type = 'button';
      m.addEventListener('click', () => { m.disabled = true; m.textContent = T('Carico…', 'Loading…'); search(q, page + 1); });
      cres.append(m);
    }
  }).catch(() => { if (SKEY === key && page === 1) cres.replaceChildren(el('p', 'err', 'Il sito ufficiale non risponde. Riprova tra poco.')); });
}

// ---------- load a character ----------
function open(server, id, push) {
  $('sheet').hidden = false; $('intro').classList.add('compact');
  $('cname').textContent = 'Carico…'; $('csub').textContent = 'Leggo l\'armeria ufficiale: equipaggiamento, pietre, Daevanion.';
  ['gear-l', 'gear-r', 'gear-a', 'gear-s', 'legend', 'insp', 'ledger', 'worth', 'upg', 'sum'].forEach((x) => $(x).replaceChildren());
  $('cpnum').textContent = '—'; $('cpdelta').hidden = true; $('sum').hidden = true; $('simbar').hidden = true; setTab('gear');
  if (push) history.pushState(null, '', `?ch=${server}:${encodeURIComponent(id)}`);
  Promise.all([getJson(`${CAPI}/full?s=${server}&id=${encodeURIComponent(id)}`), weightsReady, rollsReady, metaReady]).then(([d]) => {
    if (!d?.profile) throw new Error('empty');
    return ampFill(d, server, id).then(() => d);
  }).then((d) => {
    canonNames(d);
    CH = d; CHID = [server, id]; EDITS = restoreSims(); TOT = null; STOPEN.clear(); SIMOPEN = false; PICK = (d.items.find((x) => x.slot === 'MainHand') || d.items[0])?.slot || null;
    draw(); drawProg();
  }).catch(() => {
    $('cname').textContent = 'Non riesco a leggere questo personaggio';
    $('csub').textContent = 'Il sito ufficiale non ha risposto. Riprova tra qualche secondo.';
  });
}
window.addEventListener('popstate', fromURL);
function fromURL() {
  const m = (new URLSearchParams(location.search).get('ch') || '').match(/^(\d{4}):(.+)$/);
  if (m) open(+m[1], m[2], false);
}

// ---------- drawing ----------
function draw() { drawHero(); drawDoll(); drawInsp(); drawSim(); drawWorth(); drawUpg(); drawSum(); }

// ---------- sections (29 Nov 2026, the user: 'la pagina del calcolatore è troppo confusionaria'): summary on top, then tabs
// Equipaggiamento (gear + the picked piece with its own advice) / Tutti i consigli / Valore statistiche / I tuoi progressi (own verified character only) ----------
const TABS = ['gear', 'adv', 'worth', 'prog'];
let TAB = 'gear';
function setTab(t, focus) {
  TAB = t;
  for (const x of TABS) { const b = $('t-' + x), on = x === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('p-' + x).hidden = !on; }
  if (focus) $('t-' + t).focus();
}
for (const x of TABS) $('t-' + x).addEventListener('click', () => setTab(x));
document.querySelector('.ctabs').addEventListener('keydown', (e) => {
  const vis = TABS.filter((x) => !$('t-' + x).hidden), i = vis.indexOf(TAB);
  const j = {ArrowRight: (i + 1) % vis.length, ArrowLeft: (i - 1 + vis.length) % vis.length, Home: 0, End: vis.length - 1}[e.key];
  if (j == null) return;
  e.preventDefault(); setTab(vis[j], true);
});
const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
// open a piece in the Equipaggiamento section (doll, summary, advice cards): scroll only when the piece's panel is out of sight
function showPiece(slot) {
  PICK = slot; setTab('gear'); drawDoll(); drawInsp();
  const r = $('insp').getBoundingClientRect();
  if (matchMedia('(max-width: 980px)').matches || r.top < 0 || r.top > innerHeight * .7) $('insp').scrollIntoView({behavior: smooth(), block: 'start'});
}
function iconEl(it, cls) {
  const ic = el('span', `${cls || 'ic'} g-${GRADE[it.grade] || 'white'}`);
  if (it.icon) { const i = el('img'); i.src = it.icon; i.alt = ''; i.loading = 'lazy'; ic.append(i); }
  return ic;
}
const slotName = (slot) => (SLOT_IT[slot] || slot) + (/^(Earring|Ring|Bracelet)[12]$/.test(slot) ? ' ' + slot.slice(-1) : '');

function drawHero() {
  const p = CH.profile, face = $('face');
  face.replaceChildren();
  if (p.profileImage) { const i = el('img'); i.src = p.profileImage.startsWith('http') ? p.profileImage : 'https://profileimg.plaync.com' + p.profileImage; i.alt = ''; i.referrerPolicy = 'no-referrer'; face.append(i); }
  $('cname').textContent = p.characterName;
  const il = (CH.stats.find((s) => s.type === 'ItemLevel') || {}).value;
  $('csub').textContent = [p.className, p.serverName, p.raceName === 'Asmodians' ? 'Asmodian' : p.raceName, p.regionName, il ? `Item Level ${nf(il)}` : ''].filter(Boolean).join(' · ');
  drawCP();
}
function drawCP() {
  const base = CH.profile.combatPower, t = cpOf(totalDelta()), box = $('cpbox');
  const sim = EDITS.length && W ? Math.round(base + t.cp) : base;
  $('cpnum').textContent = nf(sim);
  box.classList.toggle('sim', EDITS.length > 0 && !!W);
  const dl = $('cpdelta');
  if (EDITS.length && W) {
    dl.hidden = false; dl.textContent = signed(Math.round(t.cp)) + ' CP';
    dl.className = 'cpdelta ' + (t.cp > 0.5 ? 'up' : t.cp < -0.5 ? 'down' : '');
    dl.classList.remove('bump'); void dl.offsetWidth; dl.classList.add('bump');
  } else dl.hidden = true;
  $('cpnote').textContent = EDITS.length && W ? T(`${W.provisional ? 'Stima provvisoria' : 'Simulato'}. Ufficiale: ${nf(base)}${t.unknown.length ? ' · alcune statistiche non hanno ancora un peso' : ''}`,
    `${W.provisional ? 'Provisional estimate' : 'Simulated'}. Official: ${nf(base)}${t.unknown.length ? ' · some stats have no weight yet' : ''}`)
    : W ? 'Valore ufficiale' : 'Valore ufficiale · i pesi del CP sono in calibrazione';
}

function slotButton(slot) {
  const it = item(slot), b = el('button', 'slot'); b.type = 'button'; b.dataset.slot = slot;
  b.setAttribute('aria-pressed', String(PICK === slot));
  const edited = EDITS.some((e) => e.slot === slot);
  if (!it) { b.classList.add('empty'); b.disabled = true; b.append(el('span', 'sl', SLOT_IT[slot] || slot)); b.setAttribute('aria-label', `${SLOT_IT[slot]}: vuoto`); return b; }
  const g = GRADE[it.grade] || 'white';
  b.classList.add('g-' + g); if (edited) b.classList.add('edited');
  const ic = el('span', 'ic');
  if (it.icon) { const i = el('img'); i.src = it.icon; i.alt = ''; i.loading = 'lazy'; ic.append(i); }
  if (it.enchant) ic.append(el('span', 'en', '+' + it.enchant));
  if (it.exceed) ic.append(el('span', 'ex', '✦' + it.exceed));
  const tx = el('span', 'tx'); tx.append(el('span', 'sl', SLOT_IT[slot] || slot), el('span', 'nm', it.name || '—'));
  b.append(ic, tx);
  const gp = gearPlan(slot);
  if (gp) { const g = gradeTag(gp.grade); g.title = T(`Voto ${gp.grade}: ${nf(gp.score)} su 100 per la tua classe`, `Grade ${gp.grade}: ${nf(gp.score)} out of 100 for your class`); b.append(g); }
  b.setAttribute('aria-label', `${SLOT_IT[slot]}: ${it.name}${it.enchant ? ' +' + it.enchant : ''}${it.exceed ? ' ✦' + it.exceed : ''}`); b.title = it.name || '';
  b.addEventListener('click', () => showPiece(slot));
  return b;
}
function drawDoll() {
  $('gear-l').replaceChildren(...LEFT.map(slotButton));
  $('gear-r').replaceChildren(...RIGHT.map(slotButton));
  const arc = ARC.filter((s) => item(s));
  $('gear-a').replaceChildren(...(arc.length ? [el('h3', null, 'Arcana'), ...ARC.map(slotButton)] : []));
  $('gear-s').replaceChildren(...(CH.skills?.length ? [skillsButton()] : []));
  drawLegend();
}
// what the grade tags on the slots mean, above the gear
function drawLegend() {
  const box = $('legend');
  if (!MT || typeof GEAR === 'undefined' || !plansAll().length) { box.replaceChildren(); return; }
  const tags = el('span', 'lgt'); [...GEAR.ORDER, 'D'].forEach((g) => tags.append(gradeTag(g)));
  const how = el('button', 'linkbtn', T('Come si calcola', 'How it works')); how.type = 'button';
  how.addEventListener('click', () => { setTab('adv'); $('advnote')?.scrollIntoView({behavior: smooth(), block: 'center'}); });
  box.replaceChildren(el('span', 'lgl', T(`Voto di ogni pezzo per un ${CH.profile.className}, dal migliore al peggiore`, `Grade of each piece for a ${CH.profile.className}, best to worst`)), tags, how);
}

// ---------- skills: their levels are a big part of Combat Power ----------
// official equipment -> skill.skillList: category Active | Passive | Dp (= stigma), acquired, equip, skillLevel (incl. +levels from gear and Daevanion).
// CP of a skill (data/cpweights.json 'skills', measured by the tracker). v2: 'lv' = CP of reaching each level, the same inside a band ('bands'), with
// single levels that unlock an effect (stigma: 5, 10, 15, 20 — 14 -> 15 is +1,900 CP, 19 -> 20 +2,800). v1: 'lin' per level + 'over' above 20 + bonus 'at' 12/14/16/20.
const SK_CAT = T({Active: 'Attive', Dp: 'Stigma', Passive: 'Passive'}, {Active: 'Active', Dp: 'Stigma', Passive: 'Passive'});
const SK_ONE = T({Active: 'attiva', Dp: 'stigma', Passive: 'passiva'}, {Active: 'active', Dp: 'stigma', Passive: 'passive'});
const SK_MIN = {Active: 1, Passive: 1, Dp: 0}, SK_MAX = {Active: 25, Passive: 25, Dp: 20};   // caps seen on 450 characters: active 23, passive 25, stigma 20
let SKTAB = 'Active';
const skModel = (cat) => W?.skills?.[cat] || W?.skills?.Active || null;
const skLv = (m, l) => { const n = Object.keys(m.lv).length; return +(m.lv[String(Math.min(Math.max(l, 1), n))] || 0); };   // CP of reaching level l (v2)
function skV(cat, L) {                 // CP a skill gives at level L
  const m = skModel(cat); if (!m) return null; L = Math.max(0, L);
  if (m.lv) { let v = 0; for (let l = 1; l <= L; l++) v += skLv(m, l); return v; }
  let v = (m.lin || 0) * Math.min(L, 20) + (m.over || 0) * Math.max(L - 20, 0);
  for (const [t, b] of Object.entries(m.at || {})) if (L >= +t) v += b;
  return v;
}
const skCP = (cat, a, b) => { const x = skV(cat, b), y = skV(cat, a); return x == null || y == null ? null : x - y; };
function skJump(cat, L) {              // reaching L unlocks an effect: its CP is at least twice the levels around it
  const m = skModel(cat); if (!m || L < 2) return false;
  if (m.lv) return skLv(m, L) >= 2 * Math.max(skLv(m, L - 1), skLv(m, L + 1));
  return (+(m.at?.[L]) || 0) > (m.lin || 0) * 2;
}
const skJumps = (cat) => Array.from({length: 24}, (_, i) => i + 2).filter((L) => L <= (SK_MAX[cat] ?? 25) && skJump(cat, L));
const skEdit = (s) => EDITS.find((e) => e.id === 'skill|' + s.id);
const skLevel = (s) => skEdit(s)?.to ?? (s.skillLevel || 0);
const skCounts = (s) => s.category !== 'Dp' || (s.equip && s.acquired);      // stigmas count while equipped (unequipped ones show level 0 almost always)
const skLive = () => (CH.skills || []).filter(skCounts);
const skHi = (s) => Math.max(SK_MAX[s.category] ?? 25, s.skillLevel || 0);
const skTotal = (c) => skLive().filter((s) => !c || s.category === c).reduce((a, s) => a + skLevel(s), 0);
function skillsButton() {
  const b = el('button', 'slot skslot'); b.type = 'button'; b.dataset.slot = 'skills';
  b.setAttribute('aria-pressed', String(PICK === 'skills'));
  if (EDITS.some((e) => e.kind === 'skill')) b.classList.add('edited');
  const tx = el('span', 'tx'); tx.append(el('span', 'sl', 'Abilità · livelli totali'), el('span', 'nm', T(`${nf(skTotal('Active'))} attive · ${nf(skTotal('Dp'))} stigma · ${nf(skTotal('Passive'))} passive`, `${nf(skTotal('Active'))} active · ${nf(skTotal('Dp'))} stigma · ${nf(skTotal('Passive'))} passive`)));
  const badge = el('span', 'sklv'); badge.append(el('b', null, nf(skTotal())), el('small', null, 'livelli'));
  b.append(badge, tx);
  b.setAttribute('aria-label', T(`Abilità: ${nf(skTotal())} livelli in totale; ${nf(skTotal('Active'))} attive, ${nf(skTotal('Dp'))} stigma, ${nf(skTotal('Passive'))} passive`,
    `Skills: ${nf(skTotal())} levels in total; ${nf(skTotal('Active'))} active, ${nf(skTotal('Dp'))} stigma, ${nf(skTotal('Passive'))} passive`));
  b.addEventListener('click', () => showPiece('skills'));
  return b;
}
function setSkill(s, lv) {
  const id = 'skill|' + s.id, from = s.skillLevel || 0;
  EDITS = EDITS.filter((e) => e.id !== id);
  if (lv !== from) EDITS.push({id, slot: 'skills', kind: 'skill', label: `${s.category === 'Dp' ? 'Stigma' : T('Abilità', 'Skill')} · ${s.name}`, text: T(`livello ${from} → ${lv}`, `level ${from} → ${lv}`),
    from, to: lv, delta: {skillcp: skCP(s.category, from, lv)}});
  redraw();
}
function skillTile(s) {
  const lv = skLevel(s), ed = skEdit(s), live = skCounts(s), box = el('div', 'sk' + (ed ? ' changed' : '') + (live ? '' : ' off'));
  const ic = el('span', 'skic'); if (s.icon) { const i = el('img'); i.src = s.icon; i.alt = ''; i.loading = 'lazy'; ic.append(i); }
  box.append(ic, el('span', 'skn', s.name));
  box.title = s.name;
  if (!live) { box.append(el('small', 'skoff', s.acquired ? 'non equipaggiata' : T(`non acquisita · livello ${s.needLevel || '?'}`, `not acquired · level ${s.needLevel || '?'}`))); return box; }
  const st = el('div', 'skst'), lo = SK_MIN[s.category] ?? 1, hi = skHi(s);
  const minus = el('button', 'step sm', '−'), plus = el('button', 'step sm', '+');
  [minus, plus].forEach((x) => { x.type = 'button'; });
  minus.setAttribute('aria-label', T(`Abbassa ${s.name}`, `Lower ${s.name}`)); plus.setAttribute('aria-label', T(`Alza ${s.name}`, `Raise ${s.name}`));
  minus.disabled = lv <= lo; plus.disabled = lv >= hi;
  minus.addEventListener('click', () => setSkill(s, lv - 1)); plus.addEventListener('click', () => setSkill(s, lv + 1));
  const n = el('b', 'sknum', String(lv)); n.setAttribute('aria-label', T(`livello ${lv}`, `level ${lv}`));
  st.append(minus, n, plus);
  if (ed) { const c = chip(editDelta(ed)); c.textContent = c.textContent.replace(/^≈ /, '').replace(/ CP$/, ''); c.classList.add('skchip'); c.title = 'Combat Power di questo cambio (stima)'; st.append(c); }
  // progress to 20 with the unlock levels marked
  const bar = el('span', 'skbar'); bar.setAttribute('aria-hidden', 'true');
  const fill = el('i'); fill.style.width = `${Math.min(lv, 20) / 20 * 100}%`; bar.append(fill);
  for (const t of skJumps(s.category)) if (t < 20) { const k = el('b', lv >= t ? 'on' : ''); k.style.left = `${t / 20 * 100}%`; bar.append(k); }
  const nx = lv < hi ? skCP(s.category, lv, lv + 1) : null, jump = lv < hi && skJump(s.category, lv + 1);
  const next = el('small', 'sknext' + (jump ? ' jump' : ''), lv >= hi ? 'livello massimo' : nx == null ? '' : T(`livello ${lv + 1}: ≈ +${nf(Math.round(nx))} CP${jump ? ' · sblocca un effetto' : ''}`, `level ${lv + 1}: ≈ +${nf(Math.round(nx))} CP${jump ? ' · unlocks an effect' : ''}`));
  box.append(st, bar, next);
  if (jump) box.classList.add('nearjump');
  return box;
}
function drawSkills(box) {
  const L = CH.skills || [], byLv = (a, b) => (b.skillLevel || 0) - (a.skillLevel || 0);
  const worth = skLive().reduce((a, s) => a + (skV(s.category, skLevel(s)) || 0), 0);
  const head = el('div', 'ihead'), t = el('div');
  t.append(el('h3', null, 'Abilità'), el('p', 'meta', [CH.profile.className, T(`${nf(skTotal())} livelli in totale`, `${nf(skTotal())} levels in total`), W?.skills ? T(`valgono ≈ ${nf(Math.round(worth / 100) * 100)} CP`, `worth ≈ ${nf(Math.round(worth / 100) * 100)} CP`) : ''].filter(Boolean).join(' · ')));
  head.append(t);
  // the three totals, always visible
  const tots = el('div', 'sktots');
  for (const c of ['Active', 'Dp', 'Passive']) {
    const b = el('button', null); b.type = 'button'; b.setAttribute('aria-pressed', String(SKTAB === c));
    b.append(el('span', null, SK_CAT[c]), el('b', null, nf(skTotal(c))), el('small', null, T(`livelli · ${L.filter((s) => s.category === c && skCounts(s)).length} abilità`, `levels · ${L.filter((s) => s.category === c && skCounts(s)).length} skills`)));
    if (EDITS.some((e) => e.kind === 'skill' && L.find((s) => 'skill|' + s.id === e.id)?.category === c)) b.classList.add('edited');
    b.addEventListener('click', () => { SKTAB = c; drawInsp(); });
    tots.append(b);
  }
  tots.setAttribute('role', 'group'); tots.setAttribute('aria-label', 'Tipo di abilità');
  const parts = [head, tots];
  // where one more level gives the most CP right now
  const best = skLive().map((s) => ({s, lv: skLevel(s)})).filter((x) => x.lv < skHi(x.s) && x.lv >= (SK_MIN[x.s.category] ?? 1))
    .map((x) => ({...x, cp: skCP(x.s.category, x.lv, x.lv + 1)})).filter((x) => x.cp != null).sort((a, b) => b.cp - a.cp)[0];
  if (best && W?.skills) {
    const p = el('p', 'skbest');
    p.append(T('Il prossimo livello che rende di più: ', 'The next level worth the most: '), el('b', null, best.s.name), ` (${SK_ONE[best.s.category]}, ${best.lv} → ${best.lv + 1}) ≈ +${nf(Math.round(best.cp))} CP.`);
    parts.push(p);
  }
  const m = skModel(SKTAB);
  const jumps = skJumps(SKTAB), and = (a) => a.join(', ').replace(/, (\d+)$/, T(' e $1', ' and $1'));
  if (m?.lv && m.bands) {
    // the measured scale: one pill per band ('6–9 · 182 l'uno') and per unlock level ('10° · +1.187', gold)
    const sc = el('div', 'skscale'); sc.setAttribute('role', 'list'); sc.setAttribute('aria-label', T(`CP per livello, ${SK_CAT[SKTAB]}`, `CP per level, ${SK_CAT[SKTAB]}`));
    for (const b of m.bands) {
      const lo = Array.isArray(b) ? b[0] : b, hi = Array.isArray(b) ? b[1] : b;
      if (lo > (SK_MAX[SKTAB] ?? 25)) continue;
      const one = !Array.isArray(b), j = one && skJump(SKTAB, lo), x = el('span', j ? 'j' : null); x.setAttribute('role', 'listitem');
      x.append(el('b', null, one ? T(`${lo}°`, `Lv ${lo}`) : lo > 20 ? T('oltre il 20', 'above 20') : `${lo}–${Math.min(hi, SK_MAX[SKTAB] ?? 25)}`), ` ${one ? '+' : ''}${nf(skLv(m, lo))}${one ? '' : T(' l\'uno', ' each')}`);
      sc.append(x);
    }
    parts.push(el('p', 'help', T(`${SK_CAT[SKTAB]}: CP che dà ogni livello${jumps.length ? `; a ${and(jumps)} l'abilità sblocca un effetto e il CP salta` : ''}. ` +
      'Il livello comprende i +livelli da equipaggiamento e Daevanion. Misurato sui cambi reali dei giocatori.',
      `${SK_CAT[SKTAB]}: the CP each level gives${jumps.length ? `; at ${and(jumps)} the skill unlocks an effect and CP jumps` : ''}. ` +
      'The level includes the +levels from gear and Daevanion. Measured on real players\' changes.')), sc);
  } else {
    parts.push(el('p', 'help', !m ? T('Il valore delle abilità è in calibrazione.', 'Skill values are being calibrated.') : T(`${SK_CAT[SKTAB]}: ogni livello vale circa ${nf(m.lin)} CP${m.over ? ` (oltre il 20: ${nf(m.over)})` : ''}` +
      (jumps.length ? `, ma il CP salta quando un'abilità arriva a ${and(jumps)}: sono i livelli che sbloccano un effetto in più (${jumps.map((x) => `${x}° ≈ +${nf(Math.round(skCP(SKTAB, x - 1, x)))}`).join(', ')}).` : '.') +
      ` Il livello comprende i +livelli da equipaggiamento e Daevanion. Stima dai cambi reali dei giocatori, si affina da sola.`,
      `${SK_CAT[SKTAB]}: each level is worth about ${nf(m.lin)} CP${m.over ? ` (above 20: ${nf(m.over)})` : ''}` +
      (jumps.length ? `, but CP jumps when a skill reaches ${and(jumps)}: those levels unlock an extra effect (${jumps.map((x) => `Lv ${x} ≈ +${nf(Math.round(skCP(SKTAB, x - 1, x)))}`).join(', ')}).` : '.') +
      ` The level includes the +levels from gear and Daevanion. Estimated from real players' changes, it refines itself.`)));
  }
  const grid = el('div', 'sks'), mine = L.filter((s) => s.category === SKTAB);
  grid.append(...mine.filter(skCounts).sort(byLv).map(skillTile));
  parts.push(grid);
  const off = mine.filter((s) => !skCounts(s));
  if (off.length) {
    const d = el('details', 'skmore'); d.append(el('summary', null, T(`Stigma non equipaggiate o non acquisite (${off.length})`, `Stigmas not equipped or not acquired (${off.length})`)));
    const g2 = el('div', 'sks'); g2.append(...off.sort(byLv).map(skillTile)); d.append(g2, el('p', 'help', 'Contano per il Combat Power solo quando le equipaggi.'));
    parts.push(d);
  }
  box.replaceChildren(...parts);
}
// a soul-bind line '+n Skill': priced where that skill's level sits (crossing 12/14/16/20 is worth much more than a low level)
function lineSkillCP(from, to) {
  const lvOf = (name) => (CH.skills || []).find((s) => s.name === name);
  if (from?.sk && to?.kind === 'skill' && from.name === to.name) {
    const s = lvOf(from.name), l = s?.skillLevel ?? from.v; return skCP(s?.category || from.cat, l, l - from.v + to.v);
  }
  let cp = 0;
  if (from?.sk) { const s = lvOf(from.name), l = s?.skillLevel ?? from.v, x = skCP(s?.category || from.cat, l, l - from.v); if (x == null) return null; cp += x; }
  if (to?.kind === 'skill') { const s = lvOf(to.name), l = s?.skillLevel || 0, x = skCP(s?.category || to.cat, l, l + to.v); if (x == null) return null; cp += x; }
  return cp;
}

function chip(delta) {
  const c = el('span', 'chip');
  if (!W) return c;
  const r = cpOf(delta);
  if (r.unknown.length && !r.cp) { c.textContent = 'non misurata'; c.classList.add('na'); return c; }
  c.textContent = (W.provisional ? '≈ ' : '') + signed(Math.round(r.cp)) + ' CP' + (r.unknown.length ? ' + ?' : '');
  if (r.unknown.length) c.title = 'Una parte di questo cambio (es. un\'abilità) non ha ancora un valore misurato';
  c.classList.add(r.cp > 0.5 ? 'up' : r.cp < -0.5 ? 'down' : 'flat');
  return c;
}
const perText = (k) => { const pp = perPoint(k); if (pp == null || !W) return ''; return pp * 10 < 0.5 ? T('non conta nel CP', 'not in CP') : `+1${k.endsWith('%') ? '%' : ''} = ${nf(pp, pp < 10 ? 2 : 1)} CP`; };
function undoBtn(id, label) {
  const u = el('button', 'undo', 'Annulla'); u.type = 'button'; u.setAttribute('aria-label', T(`Annulla la modifica a ${label}`, `Undo the change to ${label}`));
  u.addEventListener('click', () => { EDITS = EDITS.filter((e) => e.id !== id); redraw(); });
  return u;
}
function setEdit(id, label, text, from, to, same) {
  EDITS = EDITS.filter((e) => e.id !== id);
  if (!same) EDITS.push({id, slot: PICK, label: `${SLOT_IT[PICK]} · ${label}`, text, from, to});
  redraw();
}
// a sub-stat (soul binding) row: only the stats this piece can roll, value inside its real range
// a soul-bind line: a stat (from the piece's pool, value inside its range) OR a class skill +level — they share the same slots
// (subStats + subSkills = subStatCount on every piece checked). A piece never has the same stat or skill twice: 'taken' = the other lines.
const SKILL_ACTIVE = /^(Ring|Guard|Longsword|Greatsword|Dagger|Bow|Spellbook|Orb|Mace|Staff)/;     // weapons, guards, rings roll active skills; the rest passives
function skillCat(it) {
  const own = (it.subSkills || []).map((x) => (CH.skills || []).find((k) => k.id === x.id)?.category).find(Boolean);
  return own || (SKILL_ACTIVE.test(it.categoryName || '') ? 'Active' : 'Passive');
}
// the skills this piece can roll for this character's class (MetaBot.GG 'Random skill options': chance each, highest level);
// without that data, the class's own skills of the slot's kind
function skillPool(it) {
  const all = R?.items?.[it.name]?.skills; if (!all) return null;
  const cls = String(CH.profile?.className || '').toLowerCase().replace(/\s/g, '');
  return Object.entries(all).find(([c]) => c.toLowerCase().replace(/\s/g, '') === cls)?.[1] || null;
}
function skillChoices(it) {
  const cat = skillCat(it), p = skillPool(it);
  if (p?.list?.length) return p.list.map(([id, name]) => ({name, cat: (CH.skills || []).find((k) => k.id === id || k.name === name)?.category || cat, each: p.each, max: p.max}));
  const seen = new Set();
  return (CH.skills || []).filter((k) => k.category === cat && !seen.has(k.name) && seen.add(k.name)).map((k) => ({name: k.name, cat}));
}
function subRow(it, idx, orig, pool, random, taken, tip) {
  const id = `${PICK}|sub|${idx}`, ed = EDITS.find((e) => e.id === id), label = T(`riga ${idx + 1}`, `line ${idx + 1}`);
  const row = el('div', 'srow' + (ed ? ' changed' : '') + (tip ? ' tip' : ''));
  const rows = (pool?.pool || []).slice().sort((a, b) => b[4] - a[4]);
  const rOf = (n) => rows.find((r) => r[0] === n);
  const show = (l) => (l.kind === 'skill' ? `${l.name} +${l.level}` : `${l.name} ${nf(num(l.value ?? l.raw), 1)}${l.pct || isPct(l.value) ? '%' : ''}`);
  if (!random) {                          // fixed line: the official armory says this piece does not reroll it
    row.classList.add('fixed');
    row.append(el('span', 'lbl', label), el('span', 'fname', orig.kind === 'skill' ? `Abilità: ${orig.name}` : orig.name),
      el('b', 'fval', orig.kind === 'skill' ? `+${orig.level}` : nf(num(orig.value), 1) + (isPct(orig.value) ? '%' : '')), el('span', 'unit', ''), el('span', 'rgt per', 'fissa'));
    return row;
  }
  const opct = orig.kind === 'stat' && isPct(orig.value), ov = orig.kind === 'skill' ? orig.level : num(orig.value);
  const from = orig.kind === 'skill' ? {sk: true, name: orig.name, cat: orig.cat, v: orig.level} : {k: key(orig.name, opct ? '1%' : '1'), v: ov};
  const cur = ed ? ed.to : orig.kind === 'skill' ? {kind: 'skill', name: orig.name, level: orig.level, cat: orig.cat} : {kind: 'stat', name: orig.name, raw: ov};
  const isSkill = cur.kind === 'skill', r = isSkill ? null : rOf(cur.name), pct = r ? r[3] : (!isSkill && opct);
  // the menu: the stats of the pool, then the class skills this slot can roll
  const sel = el('select', 'rollk'); sel.setAttribute('aria-label', T(`Statistica o abilità della ${label}`, `Stat or skill of ${label}`));
  const gS = el('optgroup'); gS.label = 'Statistiche';
  const names = (rows.length ? rows.map((x) => x[0]) : ROLLS.slice()).filter((n) => n === cur.name || !taken?.has(n));
  if (!isSkill && !names.includes(cur.name)) names.unshift(cur.name);
  for (const n of names) { const x = rOf(n); gS.append(Object.assign(el('option', null, x ? `${n} · ${nf(x[4], 1)}%` : rows.length ? `${n} (attuale)` : n), {value: 'stat:' + n})); }
  const gK = el('optgroup'); gK.label = 'Abilità di classe';
  const sk = skillChoices(it).filter((k) => k.name === cur.name || !taken?.has(k.name));
  if (isSkill && !sk.some((k) => k.name === cur.name)) sk.unshift({name: cur.name, cat: cur.cat});
  for (const k of sk) gK.append(Object.assign(el('option', null, `${k.name}${k.each ? ` · ${nf(k.each, 1)}%` : ''}`), {value: 'skill:' + k.name}));
  const maxLv = skillPool(it)?.max || 5;
  sel.append(gS); if (sk.length) sel.append(gK);
  sel.value = (isSkill ? 'skill:' : 'stat:') + cur.name;
  const inp = el('input', 'rollv'); inp.type = 'number'; inp.inputMode = 'decimal'; inp.step = pct ? '0.1' : '1';
  inp.value = String(isSkill ? cur.level : cur.raw); inp.setAttribute('aria-label', isSkill ? T(`Livello di ${cur.name}`, `Level of ${cur.name}`) : T(`Valore di ${cur.name}`, `Value of ${cur.name}`));
  if (isSkill) { inp.min = 1; inp.max = maxLv; } else if (r) { inp.min = r[1]; inp.max = r[2]; }
  const slide = el('input', 'rolls'); slide.type = 'range';
  if (r) { slide.min = r[1]; slide.max = r[2]; slide.step = pct ? '0.1' : '1'; slide.value = String(cur.raw); slide.setAttribute('aria-label', T(`Valore di ${cur.name} nel suo intervallo`, `Value of ${cur.name} within its range`)); }
  else slide.hidden = true;
  const sp = skillPool(it);
  const info = el('span', 'rinfo', isSkill ? T(`abilità di classe · ${skillCat(it) === 'Active' ? 'attiva' : 'passiva'}${sp ? ` · livello massimo ${sp.max}${sp.each ? ` · ognuna esce nel ${nf(sp.each, 1)}% dei roll abilità` : ''}` : ''}`,
    `class skill · ${skillCat(it) === 'Active' ? 'active' : 'passive'}${sp ? ` · max level ${sp.max}${sp.each ? ` · each comes out in ${nf(sp.each, 1)}% of skill rolls` : ''}` : ''}`)
    : r ? `${nf(r[1], 1)}${pct ? '%' : ''} – ${nf(r[2], 1)}${pct ? '%' : ''} · ${nf(r[4], 1)}% ${T('di uscire', 'chance')}` : rows.length ? 'non in questo pool' : 'intervallo non ancora disponibile');
  const same = (to) => to.kind === orig.kind && to.name === orig.name && (to.kind === 'skill' ? to.level === orig.level : to.raw === ov);
  const commit = (to) => {
    if (to.kind === 'stat') {
      const rr = rOf(to.name), p2 = rr ? rr[3] : (orig.kind === 'stat' && opct);
      let v = to.raw; if (rr) v = Math.max(rr[1], Math.min(rr[2], v)); v = snap(v, p2);
      to = {kind: 'stat', name: to.name, raw: v, pct: p2, k: key(to.name, p2 ? '1%' : '1'), v};
    } else to = {...to, v: to.level};
    setEdit(id, label, `${show(orig.kind === 'skill' ? orig : {...orig, pct: opct})} → ${show(to)}`, from, to, same(to));
  };
  sel.addEventListener('change', () => {
    const [kind, ...rest] = sel.value.split(':'), name = rest.join(':');
    if (kind === 'skill') return commit({kind: 'skill', name, level: 1, cat: skillCat(it)});
    const q = isSkill ? 0.5 : quality(cur.raw, rOf(cur.name)), rr = rOf(name);    // a new stat keeps the roll quality (from a skill: the middle of the range)
    commit({kind: 'stat', name, raw: rr ? rr[1] + q * (rr[2] - rr[1]) : (isSkill ? 0 : cur.raw)});
  });
  inp.addEventListener('change', () => commit(isSkill ? {...cur, level: Math.max(1, Math.min(maxLv, Math.round(num(inp.value))))} : {kind: 'stat', name: cur.name, raw: num(inp.value)}));
  slide.addEventListener('input', () => { inp.value = slide.value; });
  slide.addEventListener('change', () => commit({kind: 'stat', name: cur.name, raw: num(slide.value)}));
  const right = el('span', 'rgt');
  if (ed) right.append(chip(editDelta(ed)), undoBtn(id, label));
  else right.append(el('span', 'per', isSkill ? (() => { const s = (CH.skills || []).find((k) => k.name === cur.name), l = s?.skillLevel || 0, x = W ? skCP(s?.category || cur.cat, l, l + 1) : null; return x != null ? `+1 ${T('livello', 'level')} ≈ ${nf(Math.round(x))} CP` : 'valore in misura'; })() : perText(key(cur.name, pct ? '1%' : '1'))));
  const ctl = el('div', 'rctl'); ctl.append(slide, info);
  if (tip) ctl.prepend(el('span', 'tipb', T('da cambiare per prima', 'change this one first')));
  row.append(el('span', 'lbl', label), sel, inp, el('span', 'unit', pct ? '%' : isSkill ? 'Lv' : ''), right, ctl);
  return row;
}
// a manastone row: grade, stat and value from the stones players really have
function stoneKind(it) {
  const ic = (it.magicStoneStat || []).map((x) => x.icon || '').join(' ');
  if (/SoulStone/.test(ic)) return 'soul';
  if (/MagicStone/.test(ic)) return 'mana';
  return ACC.some((c) => (it.categoryName || '').startsWith(c)) ? 'soul' : 'mana';
}
// stone values: data/rolls.json, plus whatever this character already has mounted (so the menus are never empty)
function stoneTable(kind) {
  const tab = {};
  const add = (g, n, v) => { ((tab[g] ||= {})[n] ||= []); if (!tab[g][n].includes(v)) tab[g][n].push(v); };
  for (const [g, st] of Object.entries(R?.stones?.[kind] || {})) for (const [n, vs] of Object.entries(st)) vs.forEach((v) => add(g, n, v));
  for (const x of CH?.items || []) if (stoneKind(x) === kind) for (const st of x.magicStoneStat || []) add(st.grade || 'Common', st.name, num(st.value));
  for (const g of Object.values(tab)) for (const vs of Object.values(g)) vs.sort((a, b) => a - b);
  return tab;
}
// stones read as one line each; 'Cambia' opens the three menus (29 Nov 2026: twelve open menus made the piece hard to read)
const STOPEN = new Set();
function stoneRow(it, idx, orig) {
  const id = `${PICK}|stone|${idx}`, ed = EDITS.find((e) => e.id === id), label = orig ? T(`pietra ${idx + 1}`, `stone ${idx + 1}`) : T('slot libero', 'empty slot');
  const ST = stoneTable(stoneKind(it));      // values that exist, per grade and stat
  const cur = ed ? ed.to : orig ? {grade: orig.grade || 'Common', name: orig.name, raw: num(orig.value)} : null;
  if (!ed && !STOPEN.has(id)) {
    const row = el('div', 'srow stone ro' + (cur ? ' gr-' + (GRADE[cur.grade] || 'white') : ' free'));
    const what = el('span', 'sname');
    if (cur) what.append(el('b', null, `${cur.name} +${nf(cur.raw, 1)}`), el('small', null, ' · ' + (GRADE_IT[cur.grade] || cur.grade)));
    else what.append(el('span', 'muted', T('nessuna pietra', 'no stone')));
    const b = el('button', 'simbtn sm', cur ? T('Cambia', 'Change') : T('Aggiungi', 'Add')); b.type = 'button';
    b.setAttribute('aria-label', cur ? T(`Cambia la ${label}`, `Change ${label}`) : T('Aggiungi una pietra nello slot libero', 'Add a stone to the empty slot'));
    b.addEventListener('click', () => { STOPEN.add(id); drawInsp(); document.querySelector(`[data-sid="${id}"] select`)?.focus(); });
    row.append(el('span', 'lbl', label), what, el('span', 'per', cur ? perText(key(cur.name, '1')) : ''), b);
    return row;
  }
  const row = el('div', 'srow stone' + (ed ? ' changed' : '') + (cur ? ' gr-' + (GRADE[cur.grade] || 'white') : ' free'));
  row.dataset.sid = id;
  const grades = GRADE_ORDER.filter((g) => ST[g]);
  const gsel = el('select', 'rollg'); gsel.setAttribute('aria-label', T(`Grado della ${label}`, `Grade of ${label}`));
  if (!cur) gsel.append(Object.assign(el('option', null, 'Vuoto'), {value: ''}));
  for (const g of grades) gsel.append(Object.assign(el('option', null, GRADE_IT[g] || g), {value: g}));
  if (cur && !grades.includes(cur.grade)) gsel.append(Object.assign(el('option', null, GRADE_IT[cur.grade] || cur.grade), {value: cur.grade}));
  gsel.value = cur ? cur.grade : '';
  const stats = cur ? Object.keys(ST[cur.grade] || {}) : [];
  if (cur && !stats.includes(cur.name)) stats.unshift(cur.name);
  const ssel = el('select', 'rollk'); ssel.setAttribute('aria-label', T(`Statistica della ${label}`, `Stat of ${label}`)); ssel.disabled = !cur;
  for (const n of stats) ssel.append(Object.assign(el('option', null, n), {value: n}));
  if (cur) ssel.value = cur.name;
  const vals = cur ? (ST[cur.grade]?.[cur.name] || [cur.raw]) : [];
  if (cur && !vals.includes(cur.raw)) vals.push(cur.raw);
  const vsel = el('select', 'rollv'); vsel.setAttribute('aria-label', T(`Valore della ${label}`, `Value of ${label}`)); vsel.disabled = !cur;
  for (const v of vals.slice().sort((a, b) => a - b)) vsel.append(Object.assign(el('option', null, '+' + nf(v, 1)), {value: String(v)}));
  if (cur) vsel.value = String(cur.raw);
  const from = orig ? {k: key(orig.name, orig.value), v: num(orig.value)} : null;
  const commit = (grade, name, value) => {
    if (!grade) { EDITS = EDITS.filter((e) => e.id !== id); redraw(); return; }
    const pool = ST[grade] || {};
    if (!pool[name]) name = Object.keys(pool).includes(cur?.name) ? cur.name : Object.keys(pool)[0];
    const vs = pool[name] || [value];
    if (!vs.includes(value)) value = vs[vs.length - 1];        // a new grade or stat starts at its best value
    setEdit(id, label, `${orig ? `${orig.name} +${nf(num(orig.value), 1)}` : 'vuoto'} → ${name} +${nf(value, 1)} (${GRADE_IT[grade] || grade})`, from,
      {k: key(name, '1'), v: value, name, raw: value, grade}, !!orig && name === orig.name && value === num(orig.value) && grade === (orig.grade || 'Common'));
  };
  gsel.addEventListener('change', () => commit(gsel.value, cur?.name, NaN));
  ssel.addEventListener('change', () => commit(cur.grade, ssel.value, NaN));
  vsel.addEventListener('change', () => commit(cur.grade, cur.name, num(vsel.value)));
  const right = el('span', 'rgt');
  if (ed) right.append(chip(editDelta(ed)), undoBtn(id, label));
  else {
    if (cur) right.append(el('span', 'per', perText(key(cur.name, '1'))));
    const c = el('button', 'undo', T('Chiudi', 'Close')); c.type = 'button';
    c.addEventListener('click', () => { STOPEN.delete(id); drawInsp(); });
    right.append(c);
  }
  row.append(el('span', 'lbl', label), gsel, ssel, vsel, right);
  return row;
}
function redraw() { drawCP(); drawDoll(); drawInsp(); drawSim(); drawUpg(); drawSum(); saveSims(); }

// ---------- simulations kept per character (27 Nov 2026, the user asked: 'tutto nell'account'): localStorage 'aion-calc-sim:<server>:<id>',
// copied into the account by js/auth.js when logged in. An edit comes back only if its piece (or the skills) is still the same as when it was made.
const SIM_KEY = () => 'aion-calc-sim:' + CHID.join(':');
const hashOf = (x) => { const t = JSON.stringify(x ?? null); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const slotFp = (slot) => hashOf(slot === 'skills' ? (CH.skills || []).map((x) => [x.id, x.skillLevel || 0, x.equip]) : CH.items.find((x) => x.slot === slot));
function saveSims() {
  if (!CH || !CHID) return;
  if (!EDITS.length) { try { localStorage.removeItem(SIM_KEY()); } catch (e) {} return; }
  const fp = {}; for (const e of EDITS) fp[e.slot] = slotFp(e.slot);
  lsSet(SIM_KEY(), JSON.stringify({fp, edits: EDITS}));
}
function restoreSims() {
  try {
    const s = JSON.parse(lsGet(SIM_KEY()) || 'null');
    return s && Array.isArray(s.edits) ? s.edits.filter((e) => e && s.fp?.[e.slot] && s.fp[e.slot] === slotFp(e.slot)) : [];
  } catch (e) { return []; }
}

// ---------- your verified character: opened by itself, and its Combat Power / Gear Score over time (Alberto writes one point a day) ----------
const isMine = () => !!(CHID && AUTH.member && +AUTH.member.server === +CHID[0] && String(AUTH.member.char_id) === String(CHID[1]));
async function drawProg() {
  const box = $('prog'), tab = $('t-prog'); if (!box) return;
  if (!isMine()) { tab.hidden = true; box.replaceChildren(); if (TAB === 'prog') setTab('gear'); return; }
  const pts = await AUTH.progress();
  if (!isMine()) return;
  tab.hidden = false;
  const h = el('h3', null, T('I tuoi progressi', 'Your progress'));
  if (pts.length < 2) {
    box.replaceChildren(h, el('p', 'muted', T('Alberto segna ogni giorno Combat Power e Gear Score del tuo personaggio verificato: il grafico si riempie da solo nei prossimi giorni.',
      'Alberto records the Combat Power and Gear Score of your verified character every day: the chart fills in by itself over the next days.')));
    return;
  }
  const spark = (label, key) => {
    const vals = pts.map((p) => +p[key] || 0), lo = Math.min(...vals), hi = Math.max(...vals), W = 280, H = 56, n = vals.length;
    const x = (i) => (i / (n - 1)) * (W - 4) + 2, y = (v) => H - 4 - (hi === lo ? (H - 8) / 2 : ((v - lo) / (hi - lo)) * (H - 8));
    const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const diff = vals[n - 1] - vals[0], wrap = el('div', 'pspark');
    const top = el('div', 'phead');
    top.append(el('span', null, label), el('b', null, nf(vals[n - 1])), el('small', diff > 0 ? 'up' : diff < 0 ? 'down' : 'muted', `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${nf(Math.abs(diff))}`));
    wrap.append(top);
    wrap.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(n - 1).toFixed(1)}" cy="${y(vals[n - 1]).toFixed(1)}" r="3" fill="currentColor"/></svg>`);
    return wrap;
  };
  const first = new Date(pts[0].day), since = first.toLocaleDateString(LOCALE, {day: 'numeric', month: 'short'});
  box.replaceChildren(h, spark('Combat Power', 'cp'), spark('Gear Score', 'gs'), el('p', 'muted', T(`Dal ${since}, un punto al giorno (aggiornamenti di Alberto).`, `Since ${since}, one point a day (Alberto's updates).`)));
}
AUTH.on((ev) => {
  if (ev === 'member' && AUTH.member && !CHID && !new URLSearchParams(location.search).get('ch')) {
    history.replaceState(null, '', `?ch=${AUTH.member.server}:${encodeURIComponent(AUTH.member.char_id)}`);
    open(+AUTH.member.server, AUTH.member.char_id, false);
  } else if (ev === 'member' || ev === 'logout') drawProg();
  if (ev === 'data' && CH && !EDITS.length) { EDITS = restoreSims(); if (EDITS.length) { TOT = null; redraw(); } }
});

function drawInsp() {
  const box = $('insp');
  if (PICK === 'skills' && CH?.skills?.length) return drawSkills(box);
  const it = item(PICK);
  if (!it) { box.replaceChildren(el('p', 'muted', 'Scegli un pezzo a sinistra.')); return; }
  const g = GRADE[it.grade] || 'white';
  const head = el('div', 'ihead');
  const t = el('div', 'iht');
  t.append(el('h3', 'g-' + g, it.name || '—'));
  t.append(el('p', 'meta', [SLOT_IT[PICK], it.categoryName, it.level ? T(`livello ${it.level}`, `level ${it.level}`) : '', it.gradeName].filter(Boolean).join(' · ')));
  head.append(iconEl(it, 'ic big'), t);
  const plan = gearPlan(PICK);
  if (plan) { const gb = el('div', 'igr'); gb.append(gradeTag(plan.grade, true), el('small', null, T(`${nf(plan.score)} su 100`, `${nf(plan.score)} out of 100`))); head.append(gb); }
  const parts = [head];
  const mb = metaBlock(it, plan); if (mb) parts.push(mb);

  // enchant: official stats of the same item at another level
  const ed = EDITS.find((e) => e.id === `${PICK}|enchant`), max = it.maxEnchantLevel || 15, amp = it.maxExceedEnchantLevel || 0;
  if (it.enchantable || it.maxEnchantLevel) {
    const lv = ed ? ed.to : enLv(it), top = max + amp;
    const en = el('div', 'ench');
    const minus = el('button', 'step', '−'), plus = el('button', 'step', '+');
    minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'Un livello in meno'); plus.setAttribute('aria-label', 'Un livello in più');
    minus.disabled = lv <= 0; plus.disabled = lv >= top;
    const val = el('span', 'ev'); val.append(el('b', null, lvText(lv, max)), el('small', null, T(` su ${lvText(top, max)}`, ` of ${lvText(top, max)}`)));
    minus.addEventListener('click', () => setEnchant(it, lv - 1)); plus.addEventListener('click', () => setEnchant(it, lv + 1));
    en.append(el('span', 'lbl', 'Potenziamento'), minus, val, plus);
    if (ed) en.append(chip(ed.delta));
    parts.push(en);
  }

  const ms = (it.mainStats || []).filter((s) => !s.exceed);
  if (ms.length) {
    const sec = el('section', 'blk'); sec.append(el('h4', null, 'Statistiche principali'));
    for (const s of ms) {
      const r = el('div', 'mrow');
      const tot = num(s.value) + num(s.extra), pct = isPct(s.value);
      r.append(el('span', 'lbl', s.name), el('b', null, nf(tot, 1) + (pct ? '%' : '')));
      if (num(s.extra)) r.append(el('small', 'muted', T(`${nf(num(s.value), 1)} + ${nf(num(s.extra), 1)} dal potenziamento`, `${nf(num(s.value), 1)} + ${nf(num(s.extra), 1)} from enchantment`)));
      if (s.minValue) r.append(el('small', 'muted', T(`minimo ${s.minValue}`, `minimum ${s.minValue}`)));
      if (ed?.preview?.[s.name] != null && ed.preview[s.name] !== tot) r.append(el('small', 'muted', `→ ${nf(ed.preview[s.name], 1)}${pct ? '%' : ''} ${T('a', 'at')} ${lvText(ed.to, max)}`));
      sec.append(r);
    }
    parts.push(sec);
  }
  if (amp) parts.push(ampBlock(it, ed, max, amp));
  for (const s of it.surpassStats || []) parts.push(el('p', 'meta', `${T('Superamento', 'Breakthrough')}: ${s.name} ${s.value}`));

  const sub = it.subStats || [], pool = poolOf(it);
  if (sub.length || it.subStatCount || it.subSkills?.length) {
    const sec = el('section', 'blk'); sec.append(el('h4', null, 'Sotto-statistiche'));
    // rollable = the official flag; without it, trust the pool (MetaBot lists 0 random stats for fixed pieces)
    const random = it.subStatRandom === true || (!!pool?.pool?.length && !pool.near);
    sec.append(el('p', 'help', !random ? 'Questo pezzo ha sotto-statistiche fisse: non si rollano.'
      : pool?.pool?.length ? T(`Ogni riga può essere una statistica del pool di questo pezzo (valore nel suo intervallo reale) o un'abilità di classe +1. Cambiando statistica tieni la stessa qualità del roll.${pool.near ? ` Pool preso da ${pool.near} (stesso tipo): gli intervalli possono variare un po'.` : ''}`,
        `Each line can be a stat from this piece's pool (value within its real range) or a class skill +1. Changing the stat keeps the same roll quality.${pool.near ? ` Pool taken from ${pool.near} (same type): ranges may differ a little.` : ''}`)
      : 'Il pool di questo pezzo non è ancora disponibile: puoi scegliere qualsiasi statistica e valore.'));
    // one list of soul-bind lines: stats first, then skills (they share the slots)
    const lines = [...sub.map((x) => ({kind: 'stat', name: x.name, value: x.value})),
      ...(it.subSkills || []).map((x) => ({kind: 'skill', name: x.name, level: x.level || 1, cat: (CH.skills || []).find((k) => k.id === x.id)?.category || skillCat(it)}))];
    const curName = (i) => EDITS.find((e) => e.id === `${PICK}|sub|${i}`)?.to.name || lines[i].name;
    const tip = plan?.no != null ? plan.no - 1 : -1;
    lines.forEach((l, i) => sec.append(subRow(it, i, l, random ? pool : null, random, new Set(lines.map((_, j) => j !== i ? curName(j) : null).filter(Boolean)), i === tip)));
    const tot = Math.max(it.subStatCount || 0, pool?.n || 0);
    if (random && tot > lines.length) sec.append(el('p', 'muted', T(`${tot - lines.length} righe ancora da sbloccare su ${tot}.`, `${tot - lines.length} of ${tot} lines still locked.`)));
    parts.push(sec);
  }
  const st = it.magicStoneStat || [];
  if (st.length || it.magicStoneSlotCount) {
    const sec = el('section', 'blk'); sec.append(el('h4', null, stoneKind(it) === 'soul' ? 'Pietre dell\'anima' : 'Pietre del mana'));
    sec.append(el('p', 'help', T('Con «Cambia» scegli grado, statistica e valore tra quelli che esistono davvero.', 'With «Change» you pick grade, stat and value among the ones that really exist.')));
    st.forEach((s, i) => sec.append(stoneRow(it, i, s)));
    for (let i = st.length; i < (it.magicStoneSlotCount || 0); i++) sec.append(stoneRow(it, i, null));
    parts.push(sec);
  }
  if (it.godStoneSlotCount) parts.push(el('p', 'meta', `${T('Pietra divina', 'God stone')}: ${it.godStoneStat?.length ? it.godStoneStat.map((x) => x.name).join(', ') : T('slot vuoto', 'empty slot')}`));
  if (it.set?.name) {
    const sec = el('section', 'blk'); sec.append(el('h4', null, `Set ${it.set.name} · ${it.set.equippedCount || 0} ${T('pezzi', 'pieces')}`));
    for (const b of it.set.bonuses || []) sec.append(el('p', 'meta', `${b.count || b.equipCount || ''} ${T('pezzi', 'pieces')}: ${(b.descs || b.statList || []).map((x) => x.desc || x).join(', ') || b.desc || ''}`));
    parts.push(sec);
  }
  if (it.sources?.length) parts.push(el('p', 'meta', 'Si ottiene da: ' + it.sources.join(', ')));
  box.replaceChildren(...parts);
}
// Amplify lines of the picked piece: what it has now and, with a simulated level, what it would have
function ampBlock(it, ed, max, amp) {
  const now = enLv(it) - max, sec = el('section', 'blk amp');
  sec.append(el('h4', null, `${T('Amplificazione', 'Amplify')} ${now > 0 ? '✦' + now : ''}`.trim()));
  const cur = (it.mainStats || []).filter((s) => s.exceed), to = ed && ed.to !== enLv(it) ? ed.amp || [] : null;
  const rows = new Map();
  for (const s of cur) rows.set(statKey(s), {name: s.name, pct: isPct(s.extra) || isPct(s.value), a: statVal(s), b: 0});
  for (const s of to || []) { const k = statKey(s), r = rows.get(k) || {name: s.name, pct: isPct(s.extra) || isPct(s.value), a: 0}; r.b = statVal(s); rows.set(k, r); }
  if (!rows.size) {
    sec.append(el('p', 'help', T(`Dopo il +${max} il pezzo si amplifica fino a ✦${amp} con le Pietre di amplificazione: ogni livello aggiunge statistiche in più. Porta il potenziamento oltre il +${max} per vederle.`,
      `Past +${max} the piece can be amplified up to ✦${amp} with Amplify Stones: each level adds more stats. Take the enchantment past +${max} to see them.`)));
    return sec;
  }
  for (const r of rows.values()) {
    const row = el('div', 'mrow'), u = r.pct ? '%' : '';
    row.append(el('span', 'lbl', r.name), el('b', null, `+${nf(r.a, 1)}${u}`));
    if (to && r.b !== r.a) row.append(el('small', 'muted', `→ +${nf(r.b, 1)}${u} ${T('a', 'at')} ${lvText(ed.to, max)}`));
    sec.append(row);
  }
  if (now < amp && !to) sec.append(el('p', 'muted', T(`Fino a ✦${amp}: usa + per vedere il livello successivo.`, `Up to ✦${amp}: press + to see the next level.`)));
  return sec;
}
function setEnchant(it, lv) {
  const id = `${PICK}|enchant`, cur = enLv(it), slot = PICK, max = it.maxEnchantLevel || 15;
  EDITS = EDITS.filter((e) => e.id !== id);
  if (lv === cur) { redraw(); return; }
  const k = `${it.id}|${lv}`;
  const got = ENCH.has(k) ? Promise.resolve(ENCH.get(k)) : getJson(`${CAPI}/item?s=${CHID[0]}&ch=${encodeURIComponent(CHID[1])}&slot=${it.slotPos}&id=${it.id}&e=${lv}`).then((d) => { ENCH.set(k, d?.mainStats || []); return ENCH.get(k); });
  got.then((ms) => {
    const delta = {}, preview = {};
    for (const s of ms) { delta[statKey(s)] = (delta[statKey(s)] || 0) + statVal(s); if (!s.exceed) preview[s.name] = statVal(s); }
    for (const s of it.mainStats || []) delta[statKey(s)] = (delta[statKey(s)] || 0) - statVal(s);
    EDITS = EDITS.filter((e) => e.id !== id);
    EDITS.push({id, slot, kind: 'enchant', label: `${SLOT_IT[slot]} · ${T('potenziamento', 'enchantment')}`, text: `${lvText(cur, max)} → ${lvText(lv, max)}`, from: cur, to: lv, delta, preview,
      amp: ms.filter((s) => s.exceed)});
    redraw();
  }).catch(() => { $('cpnote').textContent = 'Non riesco a leggere le statistiche a quel livello. Riprova.'; });
}

// ---------- simulation bar (29 Nov 2026): fixed at the bottom while something is changed, on every screen size; the list of changes opens above it ----------
let SIMOPEN = false;
$('simshow').addEventListener('click', () => { SIMOPEN = !SIMOPEN; drawSim(); });
$('simreset').addEventListener('click', () => { EDITS = []; SIMOPEN = false; redraw(); });
function drawSim() {
  const bar = $('simbar'), list = $('ledger'), n = EDITS.length;
  document.body.classList.toggle('simming', n > 0);
  if (!n || !CH) { bar.hidden = true; list.replaceChildren(); return; }
  bar.hidden = false;
  $('simn').textContent = T(`${n} ${n === 1 ? 'modifica' : 'modifiche'}`, `${n} ${n === 1 ? 'change' : 'changes'}`);
  const c = chip(totalDelta()), d = $('simd'); d.className = c.className; d.textContent = c.textContent; d.title = c.title || '';
  $('simcp').textContent = W ? `${nf(Math.round(CH.profile.combatPower + cpOf(totalDelta()).cp))} CP` : '';
  const show = $('simshow'); show.setAttribute('aria-expanded', String(SIMOPEN)); show.textContent = SIMOPEN ? T('Nascondi', 'Hide') : T('Mostra le modifiche', 'Show the changes');
  list.hidden = !SIMOPEN;
  list.replaceChildren(...EDITS.map((e) => {
    const li = el('li'), t = el('button', 'eopen'); t.type = 'button';
    t.append(el('b', null, e.label), el('small', null, e.text));
    t.addEventListener('click', () => showPiece(e.slot));
    const x = el('button', 'undo', T('Annulla', 'Undo')); x.type = 'button'; x.setAttribute('aria-label', `${T('Annulla', 'Undo')}: ${e.label}`);
    x.addEventListener('click', () => { EDITS = EDITS.filter((y) => y !== e); redraw(); });
    li.append(t, chip(editDelta(e)), x);
    return li;
  }));
}

const WORTH = [['atk', 'Attack'], ['crit', 'Critical Hit'], ['acc', 'Accuracy'], ['pen', 'Penetration'], ['critical attack', 'Critical Attack'], ['def', 'Defense'],
  ['hp', 'HP'], ['block', 'Block'], ['eva', 'Evasion'], ['critres', 'Critical Hit Resist'], ['mp', 'MP'], ['STR', 'Might'], ['AGI', 'Precision'], ['DEX', 'Dexterity'],
  ['CON', 'Constitution'], ['INT', 'Intelligence'], ['WIS', 'Willpower'], ['natural hp regen', 'Natural HP Regen'], ['natural mp regen', 'Natural MP Regen'],
  ['damage boost%', 'Damage Boost 1%'], ['weapon damage boost%', 'Weapon Damage Boost 1%'], ['critical damage boost%', 'Critical Damage Boost 1%'],
  ['pve damage boost%', 'PvE Damage Boost 1%'], ['multi-hit chance%', 'Multi-Hit Chance 1%'], ['perfect chance%', 'Perfect Chance 1%'], ['combat speed%', 'Combat Speed 1%'],
  ['move speed%', 'Move Speed 1%'], ['cooldown reduction%', 'Cooldown Reduction 1%'], ['atk%', 'Attack Increase 1%'], ['damage tolerance%', 'Damage Tolerance 1%'],
  ['status effect resist%', 'Status Effect Resist 1%'], ['Time', 'Time [Siel]'], ['Destruction', 'Destruction [Zikel]'], ['Death', 'Death [Triniel]'],
  ['flight power', 'Flight Power'], ['pvp attack', 'PvP Attack']];
function drawWorth() {
  const box = $('worth');
  if (!W) {
    box.replaceChildren(el('p', 'muted', 'Sto ancora misurando quanto CP dà ogni statistica: seguiamo centinaia di personaggi e confrontiamo ogni cambio di equipaggiamento con il cambio di CP. I numeri compaiono qui appena le misure sono abbastanza.'));
    return;
  }
  const head = $('worth-h'); head.textContent = W.provisional ? 'Quanto vale ogni statistica per te (stima)' : 'Quanto vale ogni statistica per te';
  // v2: '+1% Attack' and base/god stats follow from measured weights (Attack's, and the % they give): no star for them
  const guess = (k) => !(W.version >= 2 && (MUL_PCT.has(k) || GOD.includes(k))) && ['guess', 'stima'].includes(W.weights[k]?.src);
  const rows = WORTH.map(([k, label]) => [label + (guess(k) ? ' *' : ''), perPoint(k), W.weights[k]?.n || 0]).filter((r) => r[1] != null).sort((a, b) => b[1] - a[1]);
  const tb = el('table', 'wtab');
  const thead = el('thead'), hr = el('tr'); hr.append(el('th', null, 'Statistica'), el('th', 'num', '1 punto vale'), el('th', 'num', '+10 valgono')); thead.append(hr);
  const tbody = el('tbody');
  // stats the game leaves out of Combat Power (measured ~0: Perfect Chance, regen, PvP…) at the bottom, said in words instead of '0 CP' (27 Nov, unslop audit)
  const zero = (v) => v * 10 < 0.5;
  for (const [label, v] of rows.filter((r) => !zero(r[1]))) { const tr = el('tr'); tr.append(el('td', null, label), el('td', 'num', nf(v, v < 10 ? 2 : 1) + ' CP'), el('td', 'num', nf(v * 10) + ' CP')); tbody.append(tr); }
  const zs = rows.filter((r) => zero(r[1]));
  if (zs.length) {
    const sep = el('tr', 'wzero-h'), th = el('th', null, T('Non contano nel Combat Power', 'Not counted in Combat Power')); th.colSpan = 3; th.scope = 'rowgroup'; sep.append(th); tbody.append(sep);
    for (const [label] of zs) { const tr = el('tr', 'wzero'), td = el('td', 'num', T('non conta nel CP', 'not in CP')); td.colSpan = 2; tr.append(el('td', null, label), td); tbody.append(tr); }
  }
  tb.append(thead, tbody);
  const when = W.updated ? new Date(W.updated.replace('Z', ':00Z')) : null;
  const note = W.provisional
    ? el('p', 'muted prov', 'Stima provvisoria: la community coreana ha ricostruito quanto CP dà ogni statistica; confrontandola con 450 personaggi europei va moltiplicata per circa 5 (le percentuali difensive, come Damage Tolerance, molto meno: circa 1,6). ' +
      'È indicativa (su una singola statistica può sbagliare anche della metà): stiamo misurando i valori veri sui cambi reali dei giocatori e la tabella si aggiornerà da sola.')
    : el('p', 'muted', T(`Misurato su ${nf(W.events)} cambi reali di circa 2.000 personaggi seguiti ogni 2 ore` +
      `${W.cv?.new ? `: su personaggi esclusi dal calcolo sbaglia di ±${nf(W.cv.new.median)} CP a cambio (errore tipico)` : `. Errore tipico ±${nf(W.holdout_median_abs_err || W.median_abs_err)} CP su un cambio`}. ` +
      `Per te i valori di Attack, Critical Hit, Defense… includono le tue percentuali e la parte che l'armeria non mostra.${when && !isNaN(when) ? ' Aggiornato il ' + when.toLocaleDateString(LOCALE) + '.' : ''}`,
      `Measured on ${nf(W.events)} real changes of about 2,000 characters followed every 2 hours` +
      `${W.cv?.new ? `: on characters left out of the fit it misses by ±${nf(W.cv.new.median)} CP per change (typical error)` : `. Typical error ±${nf(W.holdout_median_abs_err || W.median_abs_err)} CP per change`}. ` +
      `For you, Attack, Critical Hit, Defense… include your percentages and the part the armory doesn't show.${when && !isNaN(when) ? ' Updated ' + when.toLocaleDateString(LOCALE) + '.' : ''}`));
  const star = el('p', 'muted', W.version >= 2 ? '* misurata su pochi cambi (meno di 20): indicativa.' : '* stima più grezza: la tabella coreana non le elenca. PvP e Flight Power non contano per il Combat Power.');
  // real totals: makes Might, Destruction, Justice… exact for this character
  const real = realTotals(), form = el('div', 'realbox');
  form.append(el('h4', null, T('Più preciso: i tuoi valori in gioco', 'More precise: your in-game values')),
    el('p', 'help', T('Scrivili dalla finestra del personaggio in gioco (tasto P). L\'armeria non li mostra tutti (nelle caselle vuote c\'è la nostra stima), e servono per le percentuali: Might, Precision, Destruction…',
      'Type them from the in-game character window (P key). The armory doesn\'t show them all (empty boxes hold our estimate), and they are needed for the percentages: Might, Precision, Destruction…')));
  for (const [k, label] of [['atk', 'Attack'], ['crit', 'Critical Hit'], ['acc', 'Accuracy'], ['def', 'Defense'], ['hp', 'HP']]) {
    const lab = el('label', 'realf'), inp = el('input'); inp.type = 'number'; inp.inputMode = 'numeric'; inp.min = '0'; inp.placeholder = nf(Math.round(totals()[k]?.fin || 0));
    inp.value = real[k] ? String(real[k]) : '';
    inp.addEventListener('change', () => { const r = realTotals(); if (num(inp.value) > 0) r[k] = num(inp.value); else delete r[k]; lsSet(REAL_KEY(), JSON.stringify(r)); TOT = null; drawWorth(); redraw(); });
    lab.append(el('span', null, label), inp); form.append(lab);
  }
  const intro = el('p', 'wintro', T('Quanto Combat Power ti dà un punto in più di ogni statistica, con il tuo equipaggiamento di adesso: serve a capire quale riga o pietra conviene. Cambia da personaggio a personaggio, perché dipende dalle tue percentuali.',
    'How much Combat Power one more point of each stat gives you, with your gear as it is now: it tells you which line or stone is worth more. It changes from character to character, because it depends on your percentages.'));
  const l = el('div', 'wl'), r = el('div', 'wr');
  l.append(rows.length ? tb : el('p', 'muted', 'Nessuna statistica ancora misurata.'));
  r.append(intro, form, star, note);
  const grid = el('div', 'wgrid'); grid.append(l, r);
  box.replaceChildren(grid);
}

// ---------- grades and reroll advice (25 Nov 2026, the user asked: like kisk.app's scoring, from our own data) ----------
// GEAR (js/meta.js) scores a piece's soul-bind lines against the best possible piece of its slot for the character's class; rerolls ranked by the
// points one try adds on average. Simulated sub-stat edits count (the grade follows what you try in the rows).
const ARCANA = /^Arcana/;
const GT = {BiS: 'bis', 'S+': 'sp', S: 's', A: 'a', B: 'b', C: 'c', D: 'd'};
function gradeTag(g, big) { const t = el('span', 'gtag gt-' + (GT[g] || 'd') + (big ? ' big' : ''), g); t.setAttribute('aria-label', T(`voto ${g}`, `grade ${g}`)); return t; }
function gearLines(slot) {               // the piece's soul-bind lines as they are now, in the order of the rows (subStats, then subSkills); idx = row index
  const it = item(slot); if (!it) return [];
  const all = [...(it.subStats || []).map((x) => ({kind: 'stat', name: x.name, value: num(x.value), pct: isPct(x.value), added: x.added})),
    ...(it.subSkills || []).map((x) => ({kind: 'skill', name: x.name, level: x.level || 1, added: x.added}))];
  return all.map((l, i) => {
    const e = EDITS.find((x) => x.id === `${slot}|sub|${i}`)?.to;
    return {...(!e ? l : e.kind === 'skill' ? {kind: 'skill', name: e.name, level: e.level} : {kind: 'stat', name: e.name, value: e.raw, pct: e.pct}), added: l.added, idx: i};
  }).filter((l) => !l.added);
}
function gearPlan(slot) {
  const it = item(slot), cls = CH?.profile?.className;
  if (!it || !MT || typeof GEAR === 'undefined') return null;
  const F = GEAR.frame(MT, cls, it.categoryName); if (!F) return null;
  const lines = gearLines(slot); if (!lines.length) return null;
  const arcana = ARCANA.test(slot), p0 = arcana || it.subStatRandom === false ? null : poolOf(it), pool = p0?.pool?.length || p0?.skills ? p0 : null;
  if (!arcana && !pool) return null;          // fixed lines: nothing to reroll, no grade (the cut-offs are measured on pieces that can change)
  const p = GEAR.plan(MT, F, lines, pool, cls, GEAR.cut(MT, 'S+'));
  return {...p, F, lines, arcana, cls, pool, no: p.first != null ? lines[p.first].idx + 1 : null};      // no = the row number shown on the piece
}
const plansAll = () => [...LEFT, ...RIGHT, ...ARC].filter((s) => item(s)).map((s) => [s, gearPlan(s)]).filter(([, p]) => p);
const lineText = (l) => (l.kind === 'skill' ? `${l.name} +${l.level}` : `${l.name} ${nf(l.value, 1)}${l.pct ? '%' : ''}`);
const targetText = (x) => x.name + (x.kind === 'skill' ? T(' (abilità)', ' (skill)') : '');
function targetsEl(row, short) {
  const s = el('span', 'tg');
  const t1 = row.targets.filter((x) => x.tier === 1).slice(0, short ? 3 : 4), t2 = short ? [] : row.targets.filter((x) => x.tier === 2);
  t1.forEach((x, i) => { if (i) s.append(i === t1.length - 1 && short ? T(' o ', ' or ') : ', '); s.append(el('b', null, targetText(x))); });
  if (t2.length) s.append(t1.length ? T(' · anche ', ' · also ') : '', t2.map(targetText).join(', '));
  return s;
}
function goalText(p, short) {
  if (p.score >= (GEAR.cut(MT, 'S+') ?? 101)) return short ? T('già S+', 'already S+') : T('Già S+: tra i pezzi migliori per la tua classe.', 'Already S+: among the best pieces for your class.');
  if (!p.reach) return short ? T(`al massimo ${GEAR.grade(MT, p.best)}`, `tops out at ${GEAR.grade(MT, p.best)}`)
    : T(`Con i roll migliori questo pezzo arriva al massimo a ${GEAR.grade(MT, p.best)} (${nf(p.best)} su 100): per S+ serve un pezzo migliore.`,
      `With the best rolls this piece tops out at ${GEAR.grade(MT, p.best)} (${nf(p.best)} out of 100): S+ needs a better piece.`);
  if (p.tries == null) return '';
  const n = Math.max(1, Math.round(p.tries));
  return short ? T(`S+ in circa ${nf(n)} tentativi`, `S+ in about ${nf(n)} tries`)
    : T(`Per arrivare a S+ servono circa ${nf(n)} tentativi.`, `Reaching S+ takes about ${nf(n)} tries.`);
}
const gainText = (p) => T(`Ogni tentativo alza il voto di ${nf(p.gain, 1)} punti in media.`, `Each try raises the grade by ${nf(p.gain, 1)} points on average.`);
const HOW = () => T(`Il voto confronta le righe di ogni pezzo con il pezzo migliore possibile su quello slot per un ${CH.profile.className}: le righe che usano di più i giocatori coreani più forti della classe, al roll più alto (0 = nessuna riga utile, 100 = il pezzo ideale). ` +
  'Dove in Corea una riga indispensabile è passata su un altro slot (Might sugli accessori, Perfect Chance sul torso), vale quanto la usano lì. Le soglie dei voti sono misurate sui giocatori europei: S+ = tra il 10% migliore. ' +
  'Un tentativo di reroll vale in media quanto il voto sale contando tutte le righe che possono uscire, con la loro probabilità.',
  `The grade compares each piece's lines with the best possible piece for that slot for a ${CH.profile.className}: the lines the strongest Korean players of the class use most, at the top roll (0 = no useful line, 100 = the ideal piece). ` +
  'Where a must-have line moved to another slot in Korea (Might on accessories, Perfect Chance on the torso), it counts as much as they use it there. The grade thresholds are measured on European players: S+ = among the top 10%. ' +
  'A reroll try is worth, on average, how much the grade goes up counting every line that can come out, with its chance.');

// the picked piece: what to do with it, right under its name (29 Nov 2026: the advice used to live in a separate column)
function metaBlock(it, p) {
  if (!p) return null;
  const sec = el('section', 'blk mblk');
  sec.append(el('h4', null, T('Cosa fare', 'What to do')));
  if (p.arcana) {
    const best = GEAR.top(p.F, 2).map((x) => x.name).join(T(' e ', ' and '));
    sec.append(el('p', 'madv', T(`Gli Arcana non si rerollano: si potenziano, oppure se ne crea uno nuovo con le abilità che i migliori usano di più${best ? ` (${best})` : ''}.`,
      `Arcana can't be rerolled: enchant it, or craft a new one with the skills the best players use most${best ? ` (${best})` : ''}.`)));
  } else if (p.first == null && !p.rows.length) {
    sec.append(el('p', 'madv', T('Righe fisse: questo pezzo non si rerolla. Per salire di voto serve un altro pezzo.', 'Fixed lines: this piece can\'t be rerolled. A better grade needs another piece.')));
  } else if (p.first != null) {
    const r = p.rows[p.first], adv = el('p', 'madv');
    adv.append(T(`Cambia la riga ${p.no} (${lineText(p.lines[p.first])}) e punta a `, `Change line ${p.no} (${lineText(p.lines[p.first])}) and aim for `), targetsEl(r), '.');
    sec.append(adv, el('p', 'madv', [gainText(p), goalText(p)].filter(Boolean).join(' ')));
    if (it.soulBindRate != null && it.soulBindRate < 100) sec.append(el('p', 'muted', T('Lega il pezzo (soul bind) dopo i reroll: una riga cambiata dopo il legame va legata di nuovo.',
      'Soul-bind the piece after your rerolls: a line changed after binding has to be bound again.')));
  } else sec.append(el('p', 'madv', goalText(p) || T('Le righe di questo pezzo sono già le migliori che può avere.', 'This piece already has the best lines it can get.')));
  // where the piece is now, and the most it can reach with the best rolls
  if (!p.arcana && p.best > p.score + .5) {
    const bar = el('div', 'mbar'), fill = el('i'), mk = el('b');
    fill.style.width = `${Math.max(2, p.score)}%`; mk.style.left = `${p.best}%`; bar.append(fill, mk); bar.setAttribute('aria-hidden', 'true');
    sec.append(bar, el('p', 'mcap', T(`Ora ${nf(p.score)} su 100 · con i roll migliori arriva a ${nf(p.best)} (${GEAR.grade(MT, p.best)})`, `Now ${nf(p.score)} out of 100 · with the best rolls it reaches ${nf(p.best)} (${GEAR.grade(MT, p.best)})`)));
  }
  // the ideal piece of this slot for the class, line by line, ticked where this piece has it (25 Nov, the user: kisk.app shows the BiS of every piece)
  const idl = GEAR.ideal(MT, p.F, p.lines.map((l) => l.name));
  if (idl.length) {
    const on = idl.filter((x) => x.on).length, w = el('details', 'mideal'), sm = el('summary');
    sm.append(el('span', 'mih', T(`Pezzo ideale per un ${p.cls}`, `Ideal piece for a ${p.cls}`)), el('small', null, T(`il tuo ha ${on} di queste ${idl.length} righe`, `yours has ${on} of these ${idl.length} lines`)));
    const ul = el('ul');
    // a line of the ideal piece that this item can't roll (other items of the slot can): said, so nobody rerolls for it
    const rolls = (x) => !p.pool || (x.kind === 'skill' ? !!p.pool.skills?.[p.cls]?.list?.some(([, n]) => n === x.name) : !!p.pool.pool?.some((r) => r[0] === x.name));
    for (const x of idl) {
      const no = !x.on && !p.pool?.near && !rolls(x), li = el('li', x.on ? 'on' : no ? 'no' : null), mk = el('span', 'mk', x.on ? '✓' : '');
      mk.setAttribute('aria-hidden', 'true');
      const top = x.kind === 'skill' ? `+${x.top}` : nf(x.top, 1) + (x.pct ? '%' : ''), share = nf(Math.round(x.share * 100)) + '%';
      const nm = el('span', 'nm', targetText(x)); if (no) nm.append(el('small', null, T(' · non esce su questo pezzo', ' · can\'t roll on this piece')));
      li.append(mk, nm, el('span', 'tv', top), el('b', null, share));
      li.setAttribute('aria-label', T(`${targetText(x)} ${top}, la usa il ${share} dei migliori${x.on ? ', ce l\'hai' : no ? ', non esce su questo pezzo' : ''}`,
        `${targetText(x)} ${top}, carried by ${share} of the best players${x.on ? ', you have it' : no ? ', can\'t roll on this piece' : ''}`));
      ul.append(li);
    }
    w.append(sm, el('p', 'mnote', T('A destra: quanti dei giocatori migliori della classe hanno quella riga su questo slot.', 'On the right: how many of the class\'s best players carry that line on this slot.')), ul);
    const next = GEAR.top(p.F, idl.length + 3).slice(idl.length);
    if (next.length) w.append(el('p', 'mnext', T('Subito dopo: ', 'Next best: ') + next.map((x) => `${targetText(x)} ${nf(Math.round(x.share * 100))}%`).join(' · ')));
    sec.append(w);
  }
  const how = el('details', 'mhow'); how.append(el('summary', null, T('Come si calcola il voto', 'How the grade is worked out')), el('p', null, HOW()));
  sec.append(how);
  return sec;
}

// one reroll as a row (summary) or a card (Tutti i consigli): click = open the piece
function moveEl(slot, p, card) {
  const it = item(slot), b = el('button', card ? 'ucard' : 'move'); b.type = 'button';
  const tx = el('span', 'tx'); tx.append(el('span', 'sl', slotName(slot)), el('span', 'nm', it.name || '—'));
  tx.style.setProperty('--gc', `var(--g-${GRADE[it.grade] || 'white'})`);
  const ln = el('span', 'ul');
  ln.append(T(`Riga ${p.no}: ${lineText(p.lines[p.first])} → `, `Line ${p.no}: ${lineText(p.lines[p.first])} → `), targetsEl(p.rows[p.first], !card));
  const gs = el('span', 'ug'); gs.append(gradeTag(p.grade), el('small', null, `${nf(p.score)}/100`));
  if (card) {
    const top = el('span', 'ut'); top.append(iconEl(it), tx, gs);
    const ft = el('span', 'uf'); ft.append(el('b', null, T(`+${nf(p.gain, 1)} punti di voto a tentativo`, `+${nf(p.gain, 1)} grade points per try`)));
    const g = goalText(p, true); if (g) ft.append(el('span', null, g));
    b.append(top, ln, ft);
  } else {
    const mid = el('span', 'mvm'); mid.append(tx, ln);
    b.append(iconEl(it), mid, gs, el('span', 'mvg', goalText(p, true)));
  }
  b.setAttribute('aria-label', `${slotName(slot)}: ${it.name}, ${T('voto', 'grade')} ${p.grade}. ${T(`Cambia la riga ${p.no}`, `Change line ${p.no}`)}. ${goalText(p, true)}`);
  b.addEventListener('click', () => showPiece(slot));
  return b;
}
// summary under the hero: the average grade of the pieces and the three rerolls worth the most
function drawSum() {
  const box = $('sum'), plans = CH && MT && typeof GEAR !== 'undefined' ? plansAll() : [];
  if (!plans.length) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false;
  // the grade at least half of the pieces reach (a mean of scores read as one grade looked worse than most pieces: 6 B and 3 D gave C)
  const ORD = [...GEAR.ORDER, 'D'], sorted = plans.map(([, p]) => p.grade).sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b)), mid = sorted[Math.ceil(sorted.length / 2) - 1];
  const cnt = {}; for (const g of sorted) cnt[g] = (cnt[g] || 0) + 1;
  const dist = el('p', 'usum'); ORD.filter((g) => cnt[g]).forEach((g) => { const x = el('span'); x.append(gradeTag(g), ` × ${cnt[g]}`); dist.append(x); });
  const left = el('div', 'sumg'), lt = el('div');
  lt.append(el('h3', null, T('I tuoi pezzi', 'Your pieces')),
    el('p', 'muted', T(`Almeno metà dei ${plans.length} pezzi che si possono rerollare è ${mid}${mid === 'BiS' ? '' : ' o meglio'}.`, `At least half of the ${plans.length} pieces that can be rerolled are ${mid}${mid === 'BiS' ? '' : ' or better'}.`)), dist);
  left.append(gradeTag(mid, true), lt);
  const best = plans.filter(([, p]) => p.first != null).sort((a, b) => b[1].gain - a[1].gain);
  const right = el('div', 'sumr'), rh = el('div', 'sumh');
  rh.append(el('h3', null, T('I reroll che rendono di più', 'The rerolls worth the most')));
  if (best.length > 3) {
    const all = el('button', 'linkbtn', T(`Tutti i consigli (${best.length})`, `All advice (${best.length})`)); all.type = 'button';
    all.addEventListener('click', () => { setTab('adv'); $('t-adv').scrollIntoView({behavior: smooth(), block: 'start'}); });
    rh.append(all);
  }
  right.append(rh);
  if (!best.length) right.append(el('p', 'muted', T('Nessun reroll da consigliare: le righe dei tuoi pezzi sono già le migliori che possono avere.', 'No reroll to suggest: your pieces already have the best lines they can get.')));
  else { const ol = el('ol', 'moves'); for (const [slot, p] of best.slice(0, 3)) { const li = el('li'); li.append(moveEl(slot, p)); ol.append(li); } right.append(ol); }
  box.replaceChildren(left, right);
}
// 'Tutti i consigli': every reroll worth doing, best first, and how the grade works
function drawUpg() {
  const box = $('upg'); if (!box) return;
  if (!CH) { box.replaceChildren(); return; }
  const plans = MT && typeof GEAR !== 'undefined' ? plansAll() : [];
  const h = el('div', 'uhead'); h.append(el('h3', null, T('Reroll consigliati, dal più utile', 'Suggested rerolls, most useful first')));
  const tab = $('t-adv'), list = plans.filter(([, p]) => p.first != null).sort((a, b) => b[1].gain - a[1].gain);
  tab.textContent = list.length ? T(`Tutti i consigli (${list.length})`, `All advice (${list.length})`) : T('Tutti i consigli', 'All advice');
  if (!MT) { box.replaceChildren(h, el('p', 'muted', T('I dati dei giocatori migliori non sono ancora pronti: riprova più tardi.', 'The best players\' data is not ready yet: try again later.'))); return; }
  if (!plans.length) { box.replaceChildren(h, el('p', 'muted', T(`Per i ${CH.profile.className || '—'} non abbiamo ancora i dati dei giocatori migliori.`, `No data on the best ${CH.profile.className || '—'} players yet.`))); return; }
  const cards = el('div', 'ucards');
  for (const [slot, p] of list) cards.append(moveEl(slot, p, true));
  const when = MT.updated ? new Date(MT.updated.replace('Z', ':00Z')) : null;
  const note = el('div', 'unote'); note.id = 'advnote';
  note.append(el('h4', null, T('Come si calcola il voto', 'How the grade is worked out')), el('p', null, HOW()),
    el('p', 'muted', T(`Dati: i ${nf(MT.players?.[CH.profile.className] || 0)} ${CH.profile.className} coreani più forti (armeria ufficiale NCSOFT)${when && !isNaN(when) ? `, letti il ${when.toLocaleDateString(LOCALE)}` : ''}, adattati agli oggetti del global. Se provi un reroll cambiando una riga nel pezzo, voto e consigli si aggiornano.`,
      `Data: the ${nf(MT.players?.[CH.profile.className] || 0)} strongest Korean ${CH.profile.className} players (NCSOFT's official armory)${when && !isNaN(when) ? `, read on ${when.toLocaleDateString(LOCALE)}` : ''}, adapted to global items. If you try a reroll by changing a line in the piece, grade and advice update.`)));
  box.replaceChildren(h, el('p', 'uintro', T('Ordinati da quello che alza di più il voto a ogni tentativo. Tocca un pezzo per aprirlo e provare il reroll.', 'Sorted by what raises the grade most per try. Tap a piece to open it and try the reroll.')),
    list.length ? cards : el('p', 'muted', T('Nessun reroll da consigliare: le righe dei tuoi pezzi sono già le migliori che possono avere.', 'No reroll to suggest: your pieces already have the best lines they can get.')), note);
}

fromURL();
