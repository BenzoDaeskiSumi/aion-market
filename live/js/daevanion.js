/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Board Daevanion (daevanion.html): FYD's planner, brought into the site (27 Nov 2026, the user asked; the author gave permission and wants no credit).
   Five steps on the left (class, role, stat importance, core skills, points), the six boards on the right. The engine is js/fyd-core.js (run in
   js/fyd-worker.js), the boards js/fyd-data.js (MetaBot.GG Daevanion Planner). Everything stays in this browser: localStorage 'dvf3.*' (choices per
   class, last plan, your build, saved builds). Build codes 'FYD1z.…' are the desktop app's own format, so the two exchange builds.
   Changes from the app: site look and both themes (colours read from the CSS tokens), Italian + English, plain downloads (no 'FYD folder'). */
(() => {
'use strict';
const root = document.getElementById('fyd');
if (!root) return;
const CLASS_DATA = FYD_DATA, Core = FYDCore;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

// ---------------- symbols for the roles (drawn for FYD) and the official class icons (img/classi)
const G = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICON = {
  dps: `<svg viewBox="0 0 40 40" ${G} class="ic-dps" aria-hidden="true"><path d="M8 32 L28 8 L32 8 L32 12 L12 32"/><path d="M32 32 L12 8 L8 8 L8 12 L28 32"/><path d="M6 30 l4 4 M34 30 l-4 4"/></svg>`,
  tank: `<svg viewBox="0 0 40 40" ${G} class="ic-tank" aria-hidden="true"><path d="M20 5 L33 10 V20 C33 28 27 33 20 36 C13 33 7 28 7 20 V10 Z"/><path d="M20 11 V30 M13 18 H27"/></svg>`,
  sup: `<svg viewBox="0 0 40 40" ${G} class="ic-sup" aria-hidden="true"><circle cx="20" cy="20" r="6"/><path d="M20 4 V10 M20 30 V36 M4 20 H10 M30 20 H36 M9 9 l4 4 M27 27 l4 4 M31 9 l-4 4 M13 27 l-4 4"/></svg>`,
};
const CLASSES = [['gladiator', 'Gladiator'], ['templar', 'Templar'], ['assassin', 'Assassin'], ['ranger', 'Ranger'], ['sorcerer', 'Sorcerer'], ['spiritmaster', 'Spiritmaster'], ['cleric', 'Cleric'], ['chanter', 'Chanter']];
const imgOf = (id) => `img/classi/${CLASS_DATA[id] ? id : 'gladiator'}.webp`;   // official class icons (NCSOFT)
const classIcon = (id) => `<img class="emblem" alt="" src="${imgOf(id)}" width="64" height="64">`;
const className = (id) => (CLASSES.find((c) => c[0] === id) || [0, id])[1];

// ---------------- labels on the nodes
const ABBR = {
  'Attack Bonus': 'ATK', 'Critical Hit': 'CRIT', 'Defense Bonus': 'DEF', 'HP': 'HP', 'MP': 'MP', 'Critical Hit Resist': 'R.CRT',
  'Combat Speed': T('VEL', 'SPD'), 'Cooldown Reduction': 'CDR', 'Damage Boost': 'DMG', 'Damage Tolerance': 'TOL', 'Critical Damage Boost': 'D.CRT',
  'Critical Damage Tolerance': 'T.CRT', 'Multi-hit Chance': 'MULTI', 'Multi-hit Resist': 'R.MLT',
  'PvE Attack': 'E.ATK', 'PvE Defense': 'E.DEF', 'PvE Accuracy': 'E.ACC', 'PvE Evasion': 'E.EVA', 'PvE Damage Boost': 'E.DMG', 'PvE Damage Tolerance': 'E.TOL',
  'Boss Attack': 'B.ATK', 'Boss Defense': 'B.DEF', 'Boss Damage Boost': 'B.DMG', 'Boss Damage Tolerance': 'B.TOL',
  'PvP Attack': 'P.ATK', 'PvP Defense': 'P.DEF', 'PvP Accuracy': 'P.ACC', 'PvP Evasion': 'P.EVA', 'PvP Critical Hit': 'P.CRT', 'PvP Critical Hit Resist': 'P.RCR',
  'PvP Damage Boost': 'P.DMG', 'PvP Damage Tolerance': 'P.TOL', 'Status Effect Chance': T('STATO', 'STS'), 'Status Effect Resist': T('R.STA', 'R.STS'),
};
const abbr = (k) => ABBR[k] || k.split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 5);
const skillAbbr = (s) => { const w = s.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean); return w.length === 1 ? w[0].slice(0, 4) : w.slice(0, 2).map((x) => x.slice(0, 2)).join(''); };
function nodeAbbr(n) {
  if (n.type === 1) return '';
  if (n.type === 3) return skillAbbr(n.skill);
  if (n.effects.length > 1) return n.effects.map((e) => abbr(e.k).split('.').pop()).join('/').slice(0, 7);
  return abbr(n.effects[0] ? n.effects[0].k : n.name);
}
const nodeText = (n) => (n.type === 1 ? 'Start' : n.skill ? n.skill + T(' +1 livello', ' +1 level') : n.effects.map((e) => e.k + ' ' + (e.v > 0 ? '+' : '') + e.v + (e.pct ? '%' : '')).join(' · '));

// ---------------- roles and presets
const ROLES = [{id: 'dps', name: 'DPS', sub: T('danno, critico, velocità', 'damage, critical, speed')}, {id: 'tank', name: 'Tank', sub: T('difesa, HP, tolleranza', 'defense, HP, tolerance')},
  {id: 'sup', name: T('Supporto', 'Support'), sub: T('sopravvivenza, cooldown', 'survival, cooldowns')}];
const FOCUS = [['pve', 'PvE'], ['pvp', 'PvP'], ['both', T('Entrambi', 'Both')]];
const PRESET = {
  dps: {'Attack Bonus': 4, 'Critical Hit': 4, 'Combat Speed': 4, 'Damage Boost': 5, 'Critical Damage Boost': 4, 'Multi-hit Chance': 3, 'Cooldown Reduction': 3, 'HP': 1, 'Defense Bonus': 1, 'Critical Hit Resist': 1, 'MP': 1},
  tank: {'Defense Bonus': 5, 'HP': 5, 'Damage Tolerance': 5, 'Critical Hit Resist': 3, 'Critical Damage Tolerance': 4, 'Multi-hit Resist': 3, 'Attack Bonus': 2, 'Critical Hit': 2, 'Cooldown Reduction': 3, 'Combat Speed': 2, 'MP': 1, 'Damage Boost': 2},
  sup: {'HP': 4, 'Defense Bonus': 3, 'Cooldown Reduction': 5, 'Combat Speed': 4, 'MP': 3, 'Damage Tolerance': 4, 'Attack Bonus': 2, 'Critical Hit': 2, 'Damage Boost': 2, 'Critical Hit Resist': 2},
};
const PRESET_PVE = {
  dps: {'PvE Attack': 4, 'Boss Attack': 4, 'Boss Damage Boost': 5, 'PvE Damage Boost': 5, 'PvE Accuracy': 3, 'PvE Defense': 1, 'Boss Defense': 1},
  tank: {'PvE Defense': 4, 'Boss Defense': 4, 'Boss Damage Tolerance': 5, 'PvE Damage Tolerance': 5, 'PvE Evasion': 3, 'PvE Attack': 2, 'Boss Attack': 2, 'PvE Accuracy': 2},
  sup: {'PvE Damage Tolerance': 4, 'Boss Damage Tolerance': 4, 'PvE Defense': 3, 'Boss Defense': 3, 'PvE Attack': 2, 'PvE Accuracy': 2, 'PvE Damage Boost': 2},
};
const PRESET_PVP = {
  dps: {'PvP Attack': 4, 'PvP Critical Hit': 4, 'PvP Damage Boost': 5, 'PvP Accuracy': 3, 'Status Effect Chance': 3, 'PvP Defense': 2, 'PvP Damage Tolerance': 3, 'PvP Critical Hit Resist': 2, 'PvP Evasion': 1, 'Status Effect Resist': 2},
  tank: {'PvP Defense': 5, 'PvP Damage Tolerance': 5, 'PvP Critical Hit Resist': 4, 'PvP Evasion': 3, 'Status Effect Resist': 4, 'PvP Attack': 2, 'PvP Accuracy': 2},
  sup: {'PvP Damage Tolerance': 4, 'PvP Defense': 4, 'Status Effect Resist': 4, 'PvP Critical Hit Resist': 3, 'PvP Evasion': 2, 'PvP Accuracy': 2},
};
function presetFor(role, focus) {
  const p = {...PRESET[role]};
  for (const [k, v] of Object.entries(PRESET_PVE[role])) p[k] = focus === 'pvp' ? Math.max(1, Math.round(v / 2)) : v;
  for (const [k, v] of Object.entries(PRESET_PVP[role])) p[k] = focus === 'pve' ? Math.max(1, Math.round(v / 2)) : v;
  return p;
}

// ---------------- state
const POOLS = [['main', T('Board principali', 'Main boards'), 'Nezekan, Zikel, Vaizel, Triniel'], ['ariel', 'Ariel', T('PvE, punti propri', 'PvE, its own points')], ['azphel', 'Azphel', T('PvP, punti propri', 'PvP, its own points')]];
const IMP = [0, 1, 2, 3, 4, 5, 12];
let cls = store.get('dvf3.cls', null);
if (!CLASS_DATA[cls]) cls = Object.keys(CLASS_DATA)[0];
let model, cfg, result, mine, curBoard = 0, selNode = null, view = 'plan';
let openStep = store.get('dvf3.step', 1);
let cmpScope = store.get('dvf3.scope', 'board');
let zoom = store.get('dvf3.zoom', window.innerWidth < 600 ? 0.8 : 1);
const openGroups = new Set([0]);

function defaultCfg() {
  const c = {v: 4, role: 'dps', focus: 'both', budgets: {main: 416, ariel: 120, azphel: 232}, skillW: {}, statW: {}, caps: {stats: {}}};
  for (const s of Object.values(model.skills)) c.skillW[s.name] = s.kind === 'active' ? 3 : 2;
  const P = presetFor(c.role, c.focus);
  for (const k of Object.keys(model.stats)) c.statW[k] = P[k] ?? 0;
  return c;
}
const saveCfg = () => store.set('dvf3.cfg.' + cls, cfg);
const saveMine = () => store.set('dvf3.mine.' + cls, mine.map((sel) => sel.reduce((a, on, i) => (on ? (a.push(i), a) : a), [])));
const saveResult = () => store.set('dvf3.plan.' + cls, result ? {pools: result.pools, sig: result.sig, at: result.at, boards: result.boards.map((s) => (s ? s.reduce((a, on, i) => (on ? (a.push(i), a) : a), []) : null))} : null);
const cfgSig = () => JSON.stringify([cfg.budgets, cfg.skillW, cfg.statW, cfg.caps]);

function loadClass(id) {
  cls = id; store.set('dvf3.cls', cls);
  model = Core.buildModel(CLASS_DATA[cls]);
  model.boards.forEach((B) => { B.unlocked = true; B.nodes.forEach((n) => { n.open = n.type === 1; }); });
  cfg = store.get('dvf3.cfg.' + cls, null) || defaultCfg();
  if (cfg.v !== 4) { cfg.v = 4; cfg.budgets.ariel = 120; cfg.budgets.azphel = 232; saveCfg(); store.set('dvf3.plan.' + cls, null); }
  const m = store.get('dvf3.mine.' + cls, null);
  mine = model.boards.map((B, bi) => B.nodes.map((n) => n.type === 1 || !!(m && m[bi] && m[bi].includes(n.i))));
  const p = store.get('dvf3.plan.' + cls, null);
  result = null;
  if (p && p.boards) {
    const boards = model.boards.map((B, bi) => (p.boards[bi] ? B.nodes.map((n) => n.type === 1 || p.boards[bi].includes(n.i)) : null));
    result = {pools: p.pools, sig: p.sig, at: p.at || null, boards, orders: []};
    result.orders = model.boards.map((B, bi) => (boards[bi] ? Core.takeOrder(model, bi, boards[bi], weights(), false) : []));
  }
  curBoard = 0; selNode = null;
  renderAll();
}

function unitCosts() {
  const uc = {};
  for (const B of model.boards) for (const n of B.nodes) {
    if (n.type !== 2) continue;
    for (const e of n.effects) {
      const st = model.stats[e.k];
      const c = n.effects.length === 1 && Math.abs(e.v) === st.unit ? n.cost : n.cost / n.effects.length * (st.unit / Math.abs(e.v));
      uc[e.k] = Math.min(uc[e.k] ?? Infinity, c);
    }
  }
  return uc;
}
function weights() {
  const uc = unitCosts(), w = {skills: {}, stats: {}};
  for (const [k, L] of Object.entries(cfg.skillW)) { const s = model.skills[k]; if (s && L) w.skills[k] = IMP[L] * (s.kind === 'active' ? 3 : 2); }
  for (const [k, L] of Object.entries(cfg.statW)) if (model.stats[k] && L) w.stats[k] = IMP[L] * (uc[k] || 1);
  return w;
}
const poolTotal = (p) => model.boards.reduce((t, B) => t + (B.pool === p ? B.nodes.reduce((u, n) => u + (n.type !== 1 ? n.cost : 0), 0) : 0), 0);
const fmt = (v, pct) => (pct ? (+v.toFixed(2)).toLocaleString(LOCALE) + '%' : (+v.toFixed(1)).toLocaleString(LOCALE));
const isPrio = (kind, k) => ((kind === 'k' ? cfg.skillW[k] : cfg.statW[k]) ?? 0) >= 3;

// ---------------- render: steps
function renderSteps() {
  root.querySelectorAll('.step').forEach((s) => {
    const n = +s.dataset.step, open = n === openStep;
    s.classList.toggle('open', open); s.classList.toggle('done', n < openStep);
    s.querySelector('.head').setAttribute('aria-expanded', open);
    s.querySelector('.body').hidden = !open;
  });
  $('sum1').textContent = className(cls);
  $('sum2').textContent = ROLES.find((r) => r.id === cfg.role).name + ' · ' + FOCUS.find((f) => f[0] === cfg.focus)[1];
  $('sum3').textContent = Object.entries(cfg.statW).filter(([k]) => model.stats[k]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => abbr(k)).join(' · ');
  const cores = Object.entries(cfg.skillW).filter(([, L]) => L === 6).map(([k]) => k);
  $('sum4').textContent = cores.length ? cores.join(', ') : T('nessuna core', 'no core skill');
  $('sum5').textContent = POOLS.filter(([p]) => cfg.budgets[p] > 0).map(([p, n]) => (p === 'main' ? T('Principali', 'Main') : n) + ' ' + cfg.budgets[p]).join(' · ') + (result && result.sig !== cfgSig() ? T(' · da rigenerare', ' · generate again') : '');
}
function renderStep1() {
  $('classes').innerHTML = CLASSES.map(([id, name]) => {
    const ok = !!CLASS_DATA[id];
    return `<button type="button" class="card cls" data-cls="${id}" aria-pressed="${cls === id}"${ok ? '' : ' disabled'}>${classIcon(id)}<b>${name}</b>${ok ? '' : `<span class="soon">${T('in arrivo', 'coming soon')}</span>`}</button>`;
  }).join('');
}
function renderStep2() {
  $('roles').innerHTML = ROLES.map((r) => `<button type="button" class="card" data-role="${r.id}" aria-pressed="${cfg.role === r.id}">${ICON[r.id]}<b>${r.name}</b><small>${r.sub}</small></button>`).join('');
  $('focus').innerHTML = FOCUS.map(([k, v]) => `<button type="button" data-focus="${k}" aria-pressed="${cfg.focus === k}">${v}</button>`).join('');
}
function impButtons(id, L) {
  return `<div class="imp" role="group" aria-label="${T('Importanza', 'Importance')}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button type="button" data-id="${esc(id)}" data-l="${i}" class="${i === 6 ? 'core' : ''}" aria-pressed="${L === i}" aria-label="${i === 6 ? 'core' : T('livello ', 'level ') + i}">${i === 6 ? '★' : i}</button>`).join('')}</div>`;
}
function renderStep3() {
  $('presets').innerHTML = `<span class="label">${T('Ripristina', 'Reset to')}</span>` + ROLES.map((r) => `<button type="button" class="btn sm" data-preset="${r.id}">${r.name}</button>`).join('');
  const groups = [[], [], []];
  for (const st of Object.values(model.stats)) groups[st.pools.includes('main') ? 0 : st.pools.includes('ariel') ? 1 : 2].push(st);
  const titles = [T('Board principali', 'Main boards'), 'Ariel · PvE', 'Azphel · PvP'];
  let html = '';
  groups.forEach((g, gi) => {
    if (!g.length) return;
    g.sort((a, b) => (cfg.statW[b.key] ?? 0) - (cfg.statW[a.key] ?? 0) || a.key.localeCompare(b.key));
    html += `<details class="group" data-g="${gi}"${openGroups.has(gi) ? ' open' : ''}><summary>${titles[gi]} <span>${g.length}</span></summary><div class="plist">`;
    for (const st of g) {
      const cap = cfg.caps.stats[st.key];
      html += `<div class="prow"><div class="lbl"><span class="chip">${esc(abbr(st.key))}</span>${esc(st.key)}<small>${T(`fino a ${fmt(st.total, st.pct)} in ${st.nodes} nodi`, `up to ${fmt(st.total, st.pct)} in ${st.nodes} nodes`)}</small>` +
        `<span class="capbox"><label for="cap-${esc(st.key)}">${T('limite nodi', 'node limit')}</label><input class="capin" type="number" min="0" max="${st.nodes}" id="cap-${esc(st.key)}" data-cap="${esc(st.key)}" value="${cap ?? ''}" placeholder="${T('nessuno', 'none')}" title="${T('Numero massimo di nodi di questa statistica. Vuoto = nessun limite.', 'Most nodes of this stat to take. Empty = no limit.')}"></span></div>${impButtons('s:' + st.key, cfg.statW[st.key] ?? 0)}</div>`;
    }
    html += '</div></details>';
  });
  $('statList').innerHTML = html;
}
function renderStep4() {
  const sk = Object.values(model.skills).sort((a, b) => (a.kind === b.kind ? (cfg.skillW[b.name] ?? 0) - (cfg.skillW[a.name] ?? 0) || a.name.localeCompare(b.name) : a.kind === 'active' ? -1 : 1));
  let html = '', last = null;
  for (const s of sk) {
    if (s.kind !== last) { html += `${last ? '</div></details>' : ''}<details class="group" open><summary>${s.kind === 'active' ? T('Attive · 3 pt a livello', 'Active · 3 pt a level') : T('Passive · 2 pt a livello', 'Passive · 2 pt a level')}</summary><div class="plist">`; last = s.kind; }
    html += `<div class="prow"><div class="lbl"><span class="chip">${esc(skillAbbr(s.name))}</span>${esc(s.name)}<small>${T(`fino a +${s.nodes} livelli dalle board`, `up to +${s.nodes} levels from the boards`)}</small></div>${impButtons('k:' + s.name, cfg.skillW[s.name] ?? 0)}</div>`;
  }
  $('skillList').innerHTML = html + (last ? '</div></details>' : '');
}
function renderStep5() {
  $('budgets').innerHTML = POOLS.filter(([p]) => model.boards.some((B) => B.pool === p)).map(([p, name, sub]) =>
    `<label for="b-${p}">${name}<small>${sub} · ${T('massimo', 'max')} ${poolTotal(p)}${p === 'main' ? T(' · a liv. 45 circa 316, fino a 416 con gli shop', ' · about 316 at level 45, up to 416 with the shops')
      : p === 'ariel' ? T(' · con i dungeon Hard oggi circa 120 (controlla in gioco)', ' · about 120 today with the Hard dungeons (check in game)') : T(' · la board si può completare tutta', ' · the whole board can be completed')}</small></label>` +
    `<input type="number" id="b-${p}" data-budget="${p}" min="0" max="${poolTotal(p)}" value="${cfg.budgets[p] ?? 0}" inputmode="numeric">`).join('');
  renderSummary();
}
function renderSummary() {
  const box = $('summary');
  if (!result) { box.innerHTML = ''; return; }
  const t = Core.totals(model, result.boards);
  const cores = Object.entries(cfg.skillW).filter(([, L]) => L === 6).map(([k]) => k);
  let html = POOLS.filter(([p]) => result.pools.includes(p)).map(([p, name]) => `<div class="stat"><b>${t.spent[p]}/${cfg.budgets[p]}</b><span>${name}</span></div>`).join('');
  if (cores.length) html += `<div class="stat"><b>${cores.map((k) => '+' + (t.skills[k] || 0)).join(' ')}</b><span>${cores.map(esc).join(', ')}</span></div>`;
  if (result.sig !== cfgSig()) html += `<div class="stat stale"><b>!</b><span>${T('Hai cambiato le scelte: premi Genera per aggiornare', 'You changed your choices: press Generate to update')}</span></div>`;
  box.innerHTML = html;
}

// ---------------- board (colours come from the site's theme tokens, so both themes work and the exported image matches the page)
const planFor = (bi) => (result ? result.boards[bi] : null);
function colors() {
  const cs = getComputedStyle(root), v = (k) => cs.getPropertyValue(k).trim();
  return {path: v('--fyd-path'), red: v('--down'), off: v('--field'), edge: v('--line'),
    on: v('--bg'), start: v('--accent-fill'), startLine: v('--accent'), sel: v('--accent'), bg: v('--bg'), panel: v('--panel'), card: v('--card'), text: v('--text'), dim: v('--dim'), accent: v('--accent'),
    idle: v('--mute'), field: v('--field'), tag: v('--accent-fill'), onTag: v('--on-accent')};
}
// the site's fonts (Dec 2026 rework): display for titles, mono for node labels and numbers, Figtree for text
const FONT = "Figtree, system-ui, sans-serif", DISPLAY = "'Big Shoulders', Figtree, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace";
function hex(x, y, r) { const p = []; for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; p.push((x + r * Math.cos(a)).toFixed(1) + ',' + (y + r * Math.sin(a)).toFixed(1)); } return p.join(' '); }
function star(x, y, R, r) { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r : R; p.push((x + q * Math.cos(a)).toFixed(1) + ',' + (y + q * Math.sin(a)).toFixed(1)); } return p.join(' '); }
function unreached(B, sel) {
  const reach = new Set([B.start]), st = [B.start];
  while (st.length) { const i = st.pop(); for (const a of B.nodes[i].adj) if (sel[a] && !reach.has(a)) { reach.add(a); st.push(a); } }
  return B.nodes.filter((n) => sel[n.i] && !reach.has(n.i)).map((n) => n.i);
}
function boardSVG(bi, opt = {}) {
  const C = opt.C || colors();
  const B = model.boards[bi], plan = planFor(bi), S = 48;
  const lit = view === 'mine' ? mine[bi] : (plan || B.nodes.map((n) => n.type === 1));
  const order = view === 'plan' && result ? result.orders[bi] : [];
  const num = new Map(order.map((i, k) => [i, k + 1]));
  const bad = view === 'mine' ? new Set(unreached(B, mine[bi])) : new Set();
  const minC = Math.min(...B.nodes.map((n) => n.col)), minR = Math.min(...B.nodes.map((n) => n.row));
  const maxC = Math.max(...B.nodes.map((n) => n.col)), maxR = Math.max(...B.nodes.map((n) => n.row));
  const xy = (n) => [(n.col - minC) * S + S / 2 + 6, (n.row - minR) * S + S / 2 + 6];
  // Dec 2026 rework: one colour. Not taken = dark node, thin grey outline; taken = the accent (outline, soft fill, halo) and a glowing path.
  // The cost is shown by 1-4 dots under the label (shape still says what it is: circle stat, hexagon skill, diamond rare node, star start).
  let glow = '', edges = '', nodes = '';
  for (const n of B.nodes) for (const a of n.adj) if (a > n.i) {
    const [x1, y1] = xy(n), [x2, y2] = xy(B.nodes[a]), on = lit[n.i] && lit[a];
    if (on) glow += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.path}" stroke-opacity=".22" stroke-width="9" stroke-linecap="round"/>`;
    edges += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${on ? C.path : C.edge}" stroke-width="${on ? 2.4 : 1.5}"/>`;
  }
  const outline = (n, x, y, grow) => {
    if (n.type === 3) return ['polygon', `points="${hex(x, y, (n.cost >= 3 ? 20 : 18) + grow)}"`];
    if (n.cost === 4) { const h = 15 + grow * .75; return ['rect', `x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}" transform="rotate(45 ${x} ${y})"`]; }
    return ['circle', `cx="${x}" cy="${y}" r="${(n.cost >= 2 ? 18 : 17) + grow}"`];
  };
  for (const n of B.nodes) {
    const [x, y] = xy(n), on = lit[n.i], ink = on ? C.path : C.idle;
    let shape, lab = nodeAbbr(n), ly = y + 1.5;
    if (n.type === 1) {
      shape = `<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="${C.path}" stroke-opacity=".3" stroke-width="1"/><polygon class="shape" points="${star(x, y, 16, 7)}" fill="${C.start}" stroke="${C.startLine}" stroke-width="1.5"/>`;
      lab = '';
    } else {
      const [tag, geo] = outline(n, x, y, 0), [htag, hgeo] = outline(n, x, y, 5);
      shape = (on ? `<${htag} ${hgeo} fill="none" stroke="${C.path}" stroke-opacity=".28" stroke-width="1"/>` : '') +
        `<${tag} ${geo} fill="${C.field}"/>` + (on ? `<${tag} ${geo} fill="${C.path}" fill-opacity=".16"/>` : '') +
        `<${tag} class="shape" ${geo} fill="none" stroke="${ink}" stroke-opacity="${on ? 1 : .8}" stroke-width="${on ? 2 : 1.3}"/>`;
      const d = 4.4, x0 = x - (n.cost - 1) * d / 2;
      for (let k = 0; k < n.cost; k++) shape += `<circle cx="${(x0 + k * d).toFixed(1)}" cy="${y + 9.5}" r="1.35" fill="${ink}"/>`;
      ly = y + 1;
    }
    const size = lab.length > 5 ? 6.6 : lab.length > 4 ? 7.4 : 8.2, txt = on ? C.text : C.dim;
    if (opt.texts && lab) opt.texts.push({x, y: ly, size, fill: txt, s: lab, mono: true});
    const text = lab && !opt.texts ? `<text x="${x}" y="${ly}" text-anchor="middle" font-family="${MONO}" font-size="${size}" fill="${txt}" pointer-events="none">${esc(lab)}</text>` : '';
    let ring = '';
    if (view === 'mine' && plan && n.type !== 1) {
      if (plan[n.i] && !mine[bi][n.i]) ring = `<circle cx="${x}" cy="${y}" r="24" fill="none" stroke="${C.path}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      else if (!plan[n.i] && mine[bi][n.i]) ring = `<circle cx="${x}" cy="${y}" r="24" fill="none" stroke="${C.red}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
    }
    if (bad.has(n.i)) ring += `<circle cx="${x}" cy="${y}" r="24" fill="none" stroke="${C.red}" stroke-width="2.6"/>`;
    // the order to take it: a small accent tag at the top right, like the site's labels
    let badge = '';
    if (num.has(n.i)) {
      const s = String(num.get(n.i)), w = s.length * 5.6 + 6, bx = x + 8, by = y - 25;
      if (opt.texts) opt.texts.push({x: bx + w / 2, y: by + 9.4, size: 9, fill: C.onTag, s, mono: true});
      badge = `<g pointer-events="none"><rect x="${bx}" y="${by}" width="${w}" height="13" fill="${C.tag}"/>${opt.texts ? '' : `<text x="${bx + w / 2}" y="${by + 9.6}" text-anchor="middle" font-family="${MONO}" font-size="9" fill="${C.onTag}">${s}</text>`}</g>`;
    }
    nodes += `<g class="node${selNode === n.i ? ' sel' : ''}" tabindex="0" role="button" data-i="${n.i}" aria-label="${esc(nodeText(n) + (num.has(n.i) ? T(', passo ', ', step ') + num.get(n.i) : ''))}">${ring}${shape}${text}${badge}<title>${esc(nodeText(n) + (n.type === 1 ? '' : ' · ' + n.cost + ' pt'))}</title></g>`;
  }
  const W = (maxC - minC + 1) * S + 12, H = (maxR - minR + 1) * S + 12;
  const k = opt.texts ? 1 : zoom * fitScale(W, H);
  if (opt.texts) { opt.W = W; opt.H = H; }
  return `<svg ${opt.texts ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}viewBox="0 0 ${W} ${H}" width="${Math.round(W * k)}" height="${Math.round(H * k)}" role="img" aria-label="Board ${esc(B.name)}">${glow}${edges}${nodes}</svg>`;
}
// on wide screens the board grows to fill its field (up to 1.45x, never taller than the window); zoom multiplies on top of it
function fitScale(W, H) {
  const wrap = $('boardwrap');
  if (!wrap || window.innerWidth < 760 || !wrap.clientWidth) return 1;
  return Math.max(1, Math.min((wrap.clientWidth - 26) / W, (window.innerHeight - 140) / H, 1.45));
}
let fitT = 0;
window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { if (model && !paint) $('boardwrap').innerHTML = boardSVG(curBoard); }, 150); });
function boardPts(bi, sel) { let t = 0; model.boards[bi].nodes.forEach((n) => { if (n.type !== 1 && sel && sel[n.i]) t += n.cost; }); return t; }
function infoFor(n) {
  if (view === 'mine') return `<b>${esc(nodeText(n))}</b> <span class="muted">· ${n.type === 1 ? T('sempre presa', 'always taken') : n.cost + ' pt · ' + (mine[curBoard][n.i] ? T("ce l'hai", 'you have it') : T('non ce l\'hai', "you don't have it"))} · ${T('tocca per cambiare', 'tap to change')}</span>`;
  const plan = planFor(curBoard), order = result ? result.orders[curBoard] : [], k = order.indexOf(n.i);
  const state = n.type === 1 ? T('sempre presa', 'always taken') : plan ? (plan[n.i] ? T('nel piano · passo ', 'in the plan · step ') + (k + 1) : T('non nel piano', 'not in the plan')) : '';
  return `<b>${esc(nodeText(n))}</b> <span class="muted">· ${n.type === 1 ? '' : n.cost + ' pt · '}${state} · ${T(`riga ${n.row}, colonna ${n.col}`, `row ${n.row}, column ${n.col}`)}</span>`;
}
function renderViewer() {
  $('viewPlan').setAttribute('aria-pressed', view === 'plan');
  $('viewMine').setAttribute('aria-pressed', view === 'mine');
  root.querySelector('.viewer').classList.toggle('paint', view === 'mine');
  $('btabs').innerHTML = model.boards.map((B, bi) => {
    const pts = view === 'mine' ? boardPts(bi, mine[bi]) : boardPts(bi, planFor(bi));
    const gen = view === 'mine' && planFor(bi) ? boardPts(bi, planFor(bi)) : null;
    const sub = gen == null ? `${pts} pt` : `<span class="${pts > gen ? 'over' : ''}">${pts}</span> / ${gen} pt`;
    return `<button type="button" role="tab" aria-selected="${bi === curBoard}" data-board="${bi}"><b>${esc(B.name)}</b><small>${sub}</small></button>`;
  }).join('');
  $('boardwrap').innerHTML = boardSVG(curBoard);
  const ico = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`, st = 'fill="none" stroke="currentColor" stroke-width="1.3"';
  $('legend').innerHTML = `<span>${ico(`<circle cx="8" cy="8" r="6" ${st}/>`)}${T('statistica', 'stat')}</span><span>${ico(`<polygon points="8,1.5 13.6,4.8 13.6,11.2 8,14.5 2.4,11.2 2.4,4.8" ${st}/>`)}${T('skill', 'skill')}</span>` +
    `<span>${ico(`<rect x="3.5" y="3.5" width="9" height="9" transform="rotate(45 8 8)" ${st}/>`)}${T('nodo raro', 'rare node')}</span><span>${ico('<circle cx="4" cy="8" r="1.6" fill="currentColor"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="12" cy="8" r="1.6" fill="currentColor"/>')}${T('punti che costa', 'points it costs')}</span>` +
    (view === 'plan' ? `<span><b class="path">${T('azzurro', 'blue')}</b> = ${T('da prendere', 'take it')} · <b class="path">${T('etichetta', 'tag')}</b> = ${T('ordine di presa', 'order to take it')}</span>`
      : `<span><b class="path">${T('azzurro', 'blue')}</b> = ${T('la tua build', 'your build')} · <span class="path">${T('tratteggio azzurro', 'blue dashes')}</span> = ${T('nella generata ma non nella tua', 'in the generated one, not in yours')} · <span class="red">${T('tratteggio rosso', 'red dashes')}</span> = ${T('nella tua ma non nella generata', 'in yours, not in the generated one')} · <span class="red">${T('cerchio rosso pieno', 'solid red ring')}</span> = ${T('non collegato', 'not connected')}</span>`);
  const B = model.boards[curBoard];
  $('nodeInfo').innerHTML = selNode != null ? infoFor(B.nodes[selNode]) :
    `<span class="muted">${view === 'mine' ? T('Tocca un nodo per accenderlo o spegnerlo. Tieni premuto e trascina per farne tanti di fila.', 'Tap a node to switch it on or off. Press and drag to do many in a row.')
      : result ? T("Tocca un nodo per il dettaglio. Il numero sull'etichetta è l'ordine in cui prenderlo.", 'Tap a node for details. The number on the tag is the order to take it in.') : T('Completa i passi e premi Genera.', 'Go through the steps and press Generate.')}</span>`;
  view === 'plan' ? renderOrder() : renderCompare();
}
function renderOrder() {
  const pane = $('pane'), B = model.boards[curBoard], plan = planFor(curBoard);
  if (!result) { pane.innerHTML = ''; return; }
  if (!plan) { pane.innerHTML = `<div class="empty">${T('Questa board non è stata generata: nel passo 5 i suoi punti sono a zero.', 'This board was not generated: its points are zero in step 5.')}</div>`; return; }
  const order = result.orders[curBoard];
  let acc = 0;
  pane.innerHTML = `<div class="row spread"><span class="label">${T('Ordine di presa', 'Order to take')} · ${esc(B.name)}</span><button class="btn sm" type="button" id="copyOrder">${T('Copia ordine', 'Copy order')}</button></div>` +
    (order.length ? `<ol class="order">${order.map((i, k) => { const n = B.nodes[i]; acc += n.cost; return `<li><span class="n">${k + 1}</span><span>${esc(nodeText(n))}<span class="e">${T(`riga ${n.row}, colonna ${n.col}`, `row ${n.row}, column ${n.col}`)}</span></span><span class="c">${n.cost} pt · ${acc}</span></li>`; }).join('')}</ol>`
      : `<div class="empty">${T('Nessun nodo da prendere su questa board.', 'No node to take on this board.')}</div>`);
}
function value(sels) {
  const w = weights(); let v = 0;
  model.boards.forEach((B, bi) => { const s = sels[bi]; if (s) B.nodes.forEach((n) => { if (s[n.i]) v += Core.nodeValue(n, model, w); }); });
  return v;
}
function renderCompare() {
  const pane = $('pane');
  const pools = result ? result.pools : POOLS.map((p) => p[0]);
  const entered = (bi) => mine[bi].some((on, i) => on && model.boards[bi].nodes[i].type !== 1);
  const inScope = (bi) => (cmpScope === 'board' ? bi === curBoard : pools.includes(model.boards[bi].pool) && entered(bi));
  const mineSel = model.boards.map((B, bi) => (inScope(bi) ? mine[bi] : null));
  const genSel = model.boards.map((B, bi) => (inScope(bi) && result ? result.boards[bi] : null));
  const tm = Core.totals(model, mineSel);
  const badCount = model.boards.reduce((t, B, bi) => t + unreached(B, mine[bi]).length, 0);
  const skipped = model.boards.filter((B, bi) => pools.includes(B.pool) && !entered(bi)).map((B) => B.name);
  const scopeNames = model.boards.filter((B, bi) => inScope(bi)).map((B) => B.name);
  // budget check over the whole pool: this is the in-game limit, whatever is being compared
  const tAll = Core.totals(model, model.boards.map((B, bi) => (pools.includes(B.pool) ? mine[bi] : null)));
  const poolList = POOLS.filter(([p]) => pools.includes(p) && model.boards.some((B) => B.pool === p));
  const overPools = poolList.filter(([p]) => tAll.spent[p] > (cfg.budgets[p] || 0));
  let budgetHtml = `<div class="row small">${poolList.map(([p, name]) => `<span class="tag ${tAll.spent[p] > (cfg.budgets[p] || 0) ? 'over' : ''}">${name}: ${tAll.spent[p]} / ${cfg.budgets[p] || 0} pt</span>`).join('')}</div>`;
  for (const [p, name] of overPools) {
    const extra = tAll.spent[p] - (cfg.budgets[p] || 0);
    const rows = model.boards.map((B, bi) => ({B, bi})).filter(({B}) => B.pool === p).map(({B, bi}) => {
      const pm = boardPts(bi, mine[bi]), pg = result && result.boards[bi] ? boardPts(bi, result.boards[bi]) : 0;
      const nm = mine[bi].filter((on, i) => on && B.nodes[i].type !== 1).length;
      const d = pm - pg;
      return `<tr><td>${esc(B.name)}</td><td>${nm}</td><td>${pm}</td><td>${pg}</td><td class="${d > 0 ? 'bad' : d < 0 ? 'good' : ''}">${d > 0 ? '+' : d < 0 ? '−' : ''}${d ? Math.abs(d) : '='}</td></tr>`;
    }).join('');
    budgetHtml += `<span class="warn"><b>${T(`${name}: hai inserito ${tAll.spent[p]} punti, il massimo è ${cfg.budgets[p] || 0}. Ci sono ${extra} punti in più.`, `${name}: you entered ${tAll.spent[p]} points, the maximum is ${cfg.budgets[p] || 0}. That is ${extra} points too many.`)}</b> ` +
      T('Controlla le board in rosso qui sotto: lì hai più punti della generata. Confronta il numero di nodi con quello che vedi in gioco per trovare quella sbagliata. Se in gioco hai davvero più punti, correggi il valore nel passo 5.',
        'Check the boards in red below: there you have more points than the generated build. Compare the number of nodes with what you see in game to find the wrong one. If you really have more points in game, fix the value in step 5.') + `</span>
      <div class="tblwrap"><table><thead><tr><th>Board</th><th>${T('Nodi tuoi', 'Your nodes')}</th><th>${T('Punti tuoi', 'Your points')}</th><th>${T('Punti generata', 'Generated points')}</th><th>${T('Differenza', 'Difference')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  let html = `<div class="cmpbar"><p>${T('Accendi sulle board i nodi che hai in gioco, una board alla volta. Per fare prima, parti dalla build generata e correggi le differenze.', 'Switch on the nodes you have in game, one board at a time. To be quicker, start from the generated build and fix the differences.')}</p>
    <div class="row"><button class="btn sm" type="button" id="fromPlan"${result ? '' : ' disabled'}>${T('Parti dalla generata', 'Start from the generated one')}</button><button class="btn sm" type="button" id="clearBoard">${T('Svuota questa board', 'Clear this board')}</button><button class="btn sm" type="button" id="clearAll">${T('Svuota tutto', 'Clear all')}</button></div>
    <div class="row"><span class="label">${T('Confronta', 'Compare')}</span><div class="seg" role="group" aria-label="${T('Cosa confrontare', 'What to compare')}"><button type="button" id="scopeBoard" aria-pressed="${cmpScope === 'board'}">${T('Solo', 'Only')} ${esc(model.boards[curBoard].name)}</button><button type="button" id="scopeAll" aria-pressed="${cmpScope === 'all'}">${T('Tutte quelle inserite', 'All the ones you entered')}</button></div></div>
    ${budgetHtml}
    ${badCount ? `<span class="warn">${T(`${badCount} nodi non sono collegati alla Start: in gioco non è possibile. Controlla i cerchi rossi.`, `${badCount} nodes are not connected to the Start: that is not possible in game. Check the red rings.`)}</span>` : ''}</div>`;
  if (!result) { pane.innerHTML = html + `<div class="empty">${T('Genera prima la build (passo 5) per vedere il confronto.', 'Generate the build first (step 5) to see the comparison.')}</div>`; return; }
  if (!scopeNames.length || (cmpScope === 'board' && !entered(curBoard))) {
    pane.innerHTML = html + `<div class="empty">${cmpScope === 'board' ? T('Non hai ancora inserito nodi su ', "You haven't entered any node on ") + esc(model.boards[curBoard].name) + '.' : T('Non hai ancora inserito nessuna board.', "You haven't entered any board yet.")} ${T('Tocca i nodi che hai in gioco.', 'Tap the nodes you have in game.')}</div>`; return;
  }
  const tg = Core.totals(model, genSel);
  const vm = value(mineSel), vg = value(genSel);
  const ptsM = Object.values(tm.spent).reduce((a, b) => a + b, 0), ptsG = Object.values(tg.spent).reduce((a, b) => a + b, 0);
  const diff = vm > 0 ? (vg / vm - 1) * 100 : null;
  html += `<div class="scorebox">
    <div class="stat"><b>${diff == null ? '—' : (diff >= 0 ? '+' : '−') + Math.abs(diff).toLocaleString(LOCALE, {minimumFractionDigits: 1, maximumFractionDigits: 1}) + '%'}</b><span>${diff == null ? T('inserisci la tua build per il confronto', 'enter your build to compare') : diff > 0.05 ? T('la generata vale di più, con le tue priorità', 'the generated one is worth more, with your priorities') : diff < -0.05 ? T('la tua vale di più, con le tue priorità', 'yours is worth more, with your priorities') : T('equivalenti', 'the same')}</span></div>
    <div class="stat"><b>${ptsM} / ${ptsG}</b><span>${T('punti: tua / generata', 'points: yours / generated')} · ${esc(scopeNames.join(', '))}</span></div>
    ${ptsM !== ptsG ? `<div class="stat"><b class="gold">!</b><span>${T('Le due build spendono punti diversi qui', 'The two builds spend different points here')}${cmpScope === 'board' ? T(': la generata distribuisce i punti su tutte le board, quindi una singola board non è sempre alla pari', ': the generated one spreads the points over every board, so a single board is not always even') : ''}.</span></div>` : ''}
    ${cmpScope === 'all' && skipped.length ? `<div class="stat"><b class="muted">${skipped.length}</b><span>${T('board escluse perché vuote', 'boards left out because they are empty')}: ${esc(skipped.join(', '))}</span></div>` : ''}</div>`;
  const line = (kind, k, a, b, pct) => {
    const d = b - a, prio = isPrio(kind, k);
    const cl = d > 0 ? 'good' : d < 0 ? 'bad' : '';
    return `<tr class="${prio ? 'prio' : ''}"><td>${esc(k)}${kind === 'k' && cfg.skillW[k] === 6 ? ' ★' : ''}</td><td>${fmt(a, pct)}</td><td>${fmt(b, pct)}</td><td class="${cl}">${d > 0 ? '+' : d < 0 ? '−' : ''}${d ? fmt(Math.abs(d), pct) : '='}</td></tr>`;
  };
  const sk = Object.keys(model.skills).filter((k) => (cfg.skillW[k] ?? 0) > 0 || (tm.skills[k] || 0) !== (tg.skills[k] || 0)).sort((a, b) => (cfg.skillW[b] ?? 0) - (cfg.skillW[a] ?? 0) || a.localeCompare(b));
  const st = Object.keys(model.stats).filter((k) => (cfg.statW[k] ?? 0) > 0 || (tm.stats[k] || 0) !== (tg.stats[k] || 0)).sort((a, b) => (cfg.statW[b] ?? 0) - (cfg.statW[a] ?? 0) || a.localeCompare(b));
  html += `<p class="small muted">${T('Δ = generata meno tua', 'Δ = generated minus yours')}: <span class="good">${T('verde', 'green')}</span> ${T('la generata ti dà di più', 'the generated one gives you more')}, <span class="bad">${T('rosso', 'red')}</span> ${T('ti dà di meno', 'it gives you less')}. <span class="gold">◆</span> = ${T('voci che hai messo a importanza 3 o più', 'entries you set to importance 3 or more')}.</p>
    <div class="tblwrap"><table><thead><tr><th>Skill</th><th>${T('Tua', 'Yours')}</th><th>${T('Generata', 'Generated')}</th><th>Δ</th></tr></thead><tbody>${sk.map((k) => line('k', k, tm.skills[k] || 0, tg.skills[k] || 0)).join('')}</tbody>
    <thead><tr><th>${T('Statistica', 'Stat')}</th><th>${T('Tua', 'Yours')}</th><th>${T('Generata', 'Generated')}</th><th>Δ</th></tr></thead><tbody>${st.map((k) => line('s', k, tm.stats[k] || 0, tg.stats[k] || 0, model.stats[k].pct)).join('')}</tbody></table></div>`;
  pane.innerHTML = html;
}
function renderSource() {
  const src = CLASS_DATA[cls].src;
  $('source').innerHTML = src ? `${T('Board e skill', 'Boards and skills')}: <a href="${src}" target="_blank" rel="noopener">${esc(CLASS_DATA[cls].cls)} Daevanion Planner, MetaBot.GG</a>, ${T('dati del client global', 'global client data')}.` : '';
}
function renderAll() { renderLib(); renderSource(); renderStep1(); renderStep2(); renderStep3(); renderStep4(); renderStep5(); renderSteps(); renderViewer(); }

// ---------------- generation in a worker (runs in the visitor's browser: no server, no AI); same version as the page's fyd-core.js
let worker = null;
function getWorker() {
  if (worker !== null) return worker;
  try { const src = document.querySelector('script[src*="fyd-core.js"]').src; worker = new Worker(src.replace('fyd-core.js', 'fyd-worker.js')); }
  catch (e) { worker = false; }
  return worker;
}
function runSolve() {
  const pools = POOLS.map(([p]) => p).filter((p) => model.boards.some((B) => B.pool === p) && (cfg.budgets[p] || 0) > 0);
  const caps = {stats: {}};
  for (const [k, v] of Object.entries(cfg.caps.stats)) if (v !== '' && v != null && !isNaN(v)) caps.stats[k] = +v;
  const w = weights(), sig = cfgSig(), forCls = cls;
  const opts = {budgets: cfg.budgets, keep: false, weights: w, caps, allowLocked: true, pools};
  $('runBtn').disabled = true; $('busy').hidden = false;
  const done = (r) => {
    $('runBtn').disabled = false; $('busy').hidden = true;
    if (forCls !== cls) return;
    fillLeftover(r.boards, pools, caps);
    result = {boards: r.boards, pools, sig, at: Date.now(), orders: model.boards.map((B, bi) => (r.boards[bi] ? Core.takeOrder(model, bi, r.boards[bi], w, false) : []))};
    saveResult(); selNode = null;
    if (!r.boards[curBoard]) { const f = r.boards.findIndex(Boolean); if (f >= 0) curBoard = f; }
    renderSummary(); renderSteps(); renderViewer();
  };
  const wk = getWorker();
  if (wk) { wk.onmessage = (e) => done(e.data); wk.onerror = () => { worker = false; setTimeout(() => done(Core.optimize(model, opts)), 20); }; wk.postMessage({data: CLASS_DATA[cls], opts}); }
  else setTimeout(() => done(Core.optimize(model, opts)), 20);
}
// Points the optimizer left unspent (nodes worth 0 to you) still give stats in game: spend them last,
// cheapest reachable node first, respecting the "max" limits.
function fillLeftover(boards, pools, caps) {
  for (const p of pools) {
    const bIdx = model.boards.map((B, bi) => (B.pool === p && boards[bi] ? bi : -1)).filter((bi) => bi >= 0);
    let left = (cfg.budgets[p] || 0) - bIdx.reduce((t, bi) => t + boardPts(bi, boards[bi]), 0);
    const use = {};
    bIdx.forEach((bi) => model.boards[bi].nodes.forEach((n) => { if (boards[bi][n.i] && n.type === 2) n.effects.forEach((e) => { use[e.k] = (use[e.k] || 0) + 1; }); }));
    const capped = (n) => n.type === 2 && n.effects.some((e) => caps.stats[e.k] != null && (use[e.k] || 0) + 1 > caps.stats[e.k]);
    for (;;) {
      let best = null;
      for (const bi of bIdx) for (const n of model.boards[bi].nodes) {
        if (boards[bi][n.i] || n.type === 1 || n.cost > left || capped(n)) continue;
        if (!n.adj.some((a) => boards[bi][a])) continue;
        if (!best || n.cost < best[1].cost) best = [bi, n];
      }
      if (!best) break;
      boards[best[0]][best[1].i] = true; left -= best[1].cost;
      if (best[1].type === 2) best[1].effects.forEach((e) => { use[e.k] = (use[e.k] || 0) + 1; });
    }
  }
}
function orderText() {
  const B = model.boards[curBoard], order = result.orders[curBoard];
  return [`${className(cls)} · ${B.name} · aion2italia.com`, ...order.map((i, k) => { const n = B.nodes[i]; return `${k + 1}. ${nodeText(n)} (r${n.row} c${n.col}, ${n.cost} pt)`; })].join('\n');
}
async function copy(text, btn) {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = T('Copiato', 'Copied'); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); btn.textContent = T('Copiato', 'Copied'); } catch (e2) { btn.textContent = T('Copia a mano', 'Copy it by hand'); } ta.remove(); }
  setTimeout(() => (btn.textContent = old), 1500);
}

// ---------------- saved builds: library in this browser, text codes, .json files, PNG/JPG posters
const VAULT = 'dvf3.saves';
const idxOf = (sel) => sel.reduce((a, on, i) => (on ? (a.push(i), a) : a), []);
const vaultList = () => { const v = store.get(VAULT, []); return Array.isArray(v) ? v : []; };
const vaultSet = (v) => store.set(VAULT, v);
let libOpen = false, libFocus = null, delArm = null, ioOpen = false;
const fmtDate = (t) => { try { return new Date(t).toLocaleString(LOCALE, {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}); } catch (e) { return ''; } };
const roleText = (c) => (ROLES.find((r) => r.id === c.role) || {name: ''}).name + ' · ' + (FOCUS.find((f) => f[0] === c.focus) || [0, ''])[1];
function snapshot(name) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), v: 1, name, cls, at: Date.now(),
    cfg: JSON.parse(JSON.stringify(cfg)),
    plan: result ? {pools: result.pools, sig: result.sig, at: result.at, boards: result.boards.map((s) => (s ? idxOf(s) : null))} : null,
    mine: mine.map(idxOf),
  };
}
function validEntry(e) {
  return e && typeof e === 'object' && CLASS_DATA[e.cls] && e.cfg && e.cfg.budgets && e.cfg.statW && e.cfg.skillW && Array.isArray(e.mine)
    && (e.plan == null || Array.isArray(e.plan.boards));
}
function setMsg(t, bad) { const m = $('vaultMsg'); m.textContent = t; m.classList.toggle('bad', !!bad); clearTimeout(setMsg.t); if (t) setMsg.t = setTimeout(() => (m.textContent = ''), 5000); }
function saveBuild() {
  if (!result && !mine.some((sel) => idxOf(sel).length > 1)) { setMsg(T('Niente da salvare: genera le board o segna la tua build.', 'Nothing to save: generate the boards or mark your build.'), true); return; }
  const d = new Date();
  const name = `${className(cls)} ${roleText(cfg)} · ${d.toLocaleDateString(LOCALE, {day: 'numeric', month: 'short'})}`;
  const e = snapshot(name), v = vaultList();
  v.unshift(e); vaultSet(v);
  if (!store.get(VAULT, null)) setMsg(T('Il browser non permette di salvare qui: usa File o Copia codice.', "This browser won't save here: use File or Copy code."), true);
  else setMsg(T('Salvata. Puoi rinominarla qui sotto.', 'Saved. You can rename it below.'));
  libOpen = true; libFocus = e.id; renderLib();
}
function loadEntry(e) {
  store.set('dvf3.cfg.' + e.cls, {...e.cfg, v: 4});
  store.set('dvf3.plan.' + e.cls, e.plan || null);
  store.set('dvf3.mine.' + e.cls, e.mine);
  view = e.plan ? 'plan' : 'mine';
  loadClass(e.cls);
  if (!store.get('dvf3.cfg.' + e.cls, null)) { // storage blocked: apply in memory
    cfg = {...e.cfg, v: 4};
    mine = model.boards.map((B, bi) => B.nodes.map((n) => n.type === 1 || !!(e.mine[bi] && e.mine[bi].includes(n.i))));
    result = e.plan ? {pools: e.plan.pools, sig: e.plan.sig, at: e.plan.at, boards: model.boards.map((B, bi) => (e.plan.boards[bi] ? B.nodes.map((n) => n.type === 1 || e.plan.boards[bi].includes(n.i)) : null))} : null;
    if (result) result.orders = model.boards.map((B, bi) => (result.boards[bi] ? Core.takeOrder(model, bi, result.boards[bi], weights(), false) : []));
    renderAll();
  }
  setMsg(T('Caricata: ', 'Loaded: ') + e.name);
  root.querySelector('.viewer').scrollIntoView({block: 'start', behavior: 'smooth'});
}
// text code: "FYD1z." + base64url(deflate(json)), or "FYD1." + base64url(json) where deflate is missing (same format as the FYD desktop app)
const b64u = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
async function toCode(e) {
  const {id, ...rest} = e, raw = new TextEncoder().encode(JSON.stringify(rest));
  if (typeof CompressionStream === 'function') { try { return 'FYD1z.' + b64u(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (x) {} }
  return 'FYD1.' + b64u(raw);
}
async function fromText(text) {
  const t = String(text || '').trim();
  const found = [];
  const m = t.match(/FYD1z?\.[A-Za-z0-9_-]+/g);
  if (m) for (const c of m) {
    let raw = unb64u(c.slice(c.indexOf('.') + 1));
    if (c.startsWith('FYD1z.')) raw = await pipe(raw, new DecompressionStream('deflate-raw'));
    found.push(JSON.parse(new TextDecoder().decode(raw)));
  } else {
    const j = JSON.parse(t);
    found.push(...(Array.isArray(j) ? j : Array.isArray(j.builds) ? j.builds : [j]));
  }
  const ok = found.filter(validEntry);
  if (!ok.length) throw new Error('bad');
  return ok.map((e) => ({...e, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(e.name || T('Build importata', 'Imported build')).slice(0, 80)}));
}
async function importText(text) {
  try {
    const add = await fromText(text), v = vaultList();
    v.unshift(...add); vaultSet(v); libOpen = true; libFocus = null; renderLib();
    setMsg(add.length === 1 ? T('Importata: ', 'Imported: ') + add[0].name : T(`${add.length} build importate.`, `${add.length} builds imported.`));
    return true;
  } catch (e) { setMsg(T('Questo testo non è un codice o un file FYD valido.', 'This text is not a valid FYD code or file.'), true); return false; }
}
function renderLib() {
  const v = vaultList();
  $('libBtn').textContent = T(`Le mie build (${v.length})`, `My builds (${v.length})`);
  $('libBtn').setAttribute('aria-expanded', libOpen);
  const box = $('lib'); box.hidden = !libOpen;
  if (!libOpen) return;
  box.innerHTML = (v.length ? `<ul class="libl">${v.map((e) => `<li data-sid="${esc(e.id)}"${e.cls === cls ? ' class="cur"' : ''}>
      <img alt="" src="${imgOf(e.cls)}" width="36" height="36">
      <div class="lmeta"><input type="text" class="lname" value="${esc(e.name)}" maxlength="80" aria-label="${T('Nome della build', 'Build name')}"><small>${esc(className(e.cls))} · ${esc(roleText(e.cfg))} · ${e.plan ? T('generata il ', 'generated on ') + esc(fmtDate(e.plan.at || e.at)) : T('solo la tua', 'only yours') + ' · ' + esc(fmtDate(e.at))}</small></div>
      <div class="lact"><button class="btn sm primary" type="button" data-act="load">${T('Carica', 'Load')}</button><button class="btn sm" type="button" data-act="code">${T('Copia codice', 'Copy code')}</button><button class="btn sm" type="button" data-act="file">File</button><button class="btn sm del" type="button" data-act="del">${delArm === e.id ? T('Sicuro?', 'Sure?') : T('Elimina', 'Delete')}</button></div>
    </li>`).join('')}</ul>` : `<div class="empty">${T('Nessuna build salvata. Premi <b>Salva build</b> dopo aver generato le board.', 'No saved build. Press <b>Save build</b> after generating the boards.')}</div>`) +
    `<details class="libio" id="libio"${ioOpen ? ' open' : ''}><summary>${T('Importa o fai un backup', 'Import or back up')}</summary>
      <p class="small muted">${T('Le build salvate restano in questo browser. Per non perderle (o per passarle alla gilda) copia il codice o scarica il file; qui puoi rimetterle dentro. I codici FYD1… dell\'app FYD funzionano anche qui.', 'Saved builds stay in this browser. To keep them (or share them with your guild) copy the code or download the file; you can put them back in here. FYD1… codes from the FYD app work here too.')}</p>
      <textarea id="importBox" rows="3" placeholder="${T('Incolla qui un codice FYD1… (anche più di uno)', 'Paste an FYD1… code here (even several)')}"></textarea>
      <div class="row"><button class="btn sm" type="button" id="importCode">${T('Importa codice', 'Import code')}</button><label class="btn sm filebtn">${T('Importa file', 'Import file')}<input type="file" id="importFile" accept=".json,.txt,application/json,text/plain" hidden></label>${v.length ? `<button class="btn sm" type="button" id="exportAll">${T('Scarica tutte (.json)', 'Download all (.json)')}</button>` : ''}</div>
    </details>`;
  if (libFocus) { const el = box.querySelector(`li[data-sid="${CSS.escape(libFocus)}"] .lname`); libFocus = null; if (el) { el.focus(); el.select(); } }
}
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'build';
const ROLE_DIR = {dps: 'DPS', tank: 'Tank', sup: T('Supporto', 'Support')};
const stamp = (t) => { const d = new Date(t || Date.now()), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}`; };
const whenText = (t) => { const d = new Date(t); return d.toLocaleDateString(LOCALE) + T(' alle ', ' at ') + d.toLocaleTimeString(LOCALE, {hour: '2-digit', minute: '2-digit'}); };
// a plain download (the app's 'FYD folder' in Documenti needs the desktop app or a page opened on its own; on a website the browser's Downloads is enough)
function offerFile(filename, data, mime) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type: mime}));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); setMsg(T('File pronto: ', 'File ready: ') + filename);
}

// ---------------- poster: all six boards of the current view in one image, in the page's theme
function loadImg(src) { return new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src; }); }
async function exportImage(kind) {
  const btn = $(kind === 'png' ? 'expPng' : 'expJpg');
  if (view === 'plan' && !result) { setMsg(T('Prima genera le board (passo 5).', 'Generate the boards first (step 5).'), true); return; }
  btn.disabled = true; setMsg(T("Preparo l'immagine…", 'Preparing the image…'));
  try {
    try { await Promise.all(["700 20px 'Big Shoulders'", "400 10px 'Geist Mono'", '500 16px Figtree', '600 16px Figtree'].map((f) => document.fonts.load(f))); } catch (e) {}
    const C = colors();
    const keepSel = selNode; selNode = null;
    const parts = model.boards.map((B, bi) => { const opt = {texts: [], C}; const svg = boardSVG(bi, opt); return {B, bi, svg, opt}; });
    selNode = keepSel;
    const imgs = await Promise.all(parts.map((p) => loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(p.svg))));
    const CW = Math.max(...parts.map((p) => p.opt.W)), CH = Math.max(...parts.map((p) => p.opt.H)), GAP = 28, HEAD = 190, TT = 46, FOOT = 74;
    const cols = 3, rows = Math.ceil(parts.length / cols);
    const W = cols * CW + (cols + 1) * GAP, H = HEAD + rows * (TT + CH) + (rows - 1) * GAP + FOOT;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    // header: the site on the left, the class and the build on the right
    const logo = await loadImg('img/favicon-256.png').catch(() => null), icon = await loadImg(imgOf(cls)).catch(() => null);
    if (logo) x.drawImage(logo, GAP, 40, 110, 110);
    x.textBaseline = 'alphabetic';
    x.fillStyle = C.text; x.font = `700 72px ${DISPLAY}`; x.fillText('BOARD DAEVANION', GAP + 136, 104);
    x.fillStyle = C.dim; x.font = `400 24px ${MONO}`; x.fillText('aion2italia.com', GAP + 138, 142);
    const RX = W - GAP;
    if (icon) x.drawImage(icon, RX - 120, 30, 120, 120);
    x.textAlign = 'right';
    x.fillStyle = C.text; x.font = `700 56px ${DISPLAY}`; x.fillText(className(cls).toUpperCase(), RX - 140, 82);
    x.fillStyle = C.dim; x.font = `600 26px ${FONT}`;
    const made = view === 'plan' && result && result.at ? result.at : Date.now();
    x.fillText((view === 'mine' ? T('La mia build · ', 'My build · ') : T('Build generata · ', 'Generated build · ')) + roleText(cfg) + ' · ' + (view === 'plan' && result && result.at ? T('generata il ', 'generated on ') : '') + whenText(made), RX - 140, 122);
    const cores = Object.entries(cfg.skillW).filter(([, L]) => L === 6).map(([k]) => k);
    x.fillStyle = C.accent; x.font = `500 22px ${FONT}`;
    if (cores.length) x.fillText(T('Skill core: ', 'Core skills: ') + cores.join(', '), RX - 140, 156, W / 2);
    x.textAlign = 'left';
    x.fillStyle = C.edge; x.fillRect(GAP, HEAD - 14, W - 2 * GAP, 2);
    // boards
    parts.forEach((p, k) => {
      const c = k % cols, r = Math.floor(k / cols), X = GAP + c * (CW + GAP), Y = HEAD + r * (TT + CH + GAP);
      const sel = view === 'mine' ? mine[p.bi] : planFor(p.bi), pts = boardPts(p.bi, sel);
      x.fillStyle = C.text; x.font = `700 34px ${DISPLAY}`; x.fillText(p.B.name.toUpperCase(), X + 6, Y + 32);
      x.textAlign = 'right'; x.fillStyle = sel ? C.path : C.dim; x.font = `400 24px ${MONO}`;
      x.fillText(sel ? pts + ' pt' : T('non generata', 'not generated'), X + CW - 6, Y + 32); x.textAlign = 'left';
      const by = Y + TT;
      x.fillStyle = C.field; x.fillRect(X, by, CW, CH); x.strokeStyle = C.edge; x.lineWidth = 2; x.strokeRect(X + 1, by + 1, CW - 2, CH - 2);
      x.fillStyle = C.accent; x.fillRect(X, by, 22, 3); x.fillRect(X, by, 3, 22); x.fillRect(X + CW - 22, by, 22, 3); x.fillRect(X + CW - 3, by, 3, 22);
      const ox = X + (CW - p.opt.W) / 2, oy = by + (CH - p.opt.H) / 2;
      x.drawImage(imgs[k], ox, oy, p.opt.W, p.opt.H);
      x.textAlign = 'center';
      for (const t of p.opt.texts) { x.fillStyle = t.fill; x.font = t.mono ? `400 ${t.size}px ${MONO}` : `700 ${t.size}px ${FONT}`; x.fillText(t.s, ox + t.x, oy + t.y); }
      x.textAlign = 'left';
    });
    // footer: legend + source
    const fy = H - FOOT + 30; let fx = GAP;
    const item = (draw, label) => { x.strokeStyle = C.dim; x.fillStyle = C.dim; x.lineWidth = 2; draw(fx + 11, fy - 8); x.fillStyle = C.text; x.font = `500 22px ${FONT}`; x.fillText(label, fx + 30, fy); fx += 44 + x.measureText(label).width + 20; };
    item((cx, cy) => { x.beginPath(); x.arc(cx, cy, 10, 0, Math.PI * 2); x.stroke(); }, T('statistica', 'stat'));
    item((cx, cy) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; x[k ? 'lineTo' : 'moveTo'](cx + 11 * Math.cos(a), cy + 11 * Math.sin(a)); } x.closePath(); x.stroke(); }, 'skill');
    item((cx, cy) => { x.beginPath(); x.moveTo(cx, cy - 11); x.lineTo(cx + 11, cy); x.lineTo(cx, cy + 11); x.lineTo(cx - 11, cy); x.closePath(); x.stroke(); }, T('nodo raro', 'rare node'));
    item((cx, cy) => { for (let k = -1; k <= 1; k++) { x.beginPath(); x.arc(cx + k * 7, cy, 2.4, 0, Math.PI * 2); x.fill(); } }, T('punti', 'points'));
    x.fillStyle = C.dim; x.font = `500 22px ${FONT}`;
    x.fillText(view === 'plan' ? T('azzurro = da prendere · etichetta = ordine di presa', 'blue = take it · tag = order to take it')
      : T('azzurro = la mia build · tratteggio azzurro = nella generata ma non nella mia · rosso = nella mia ma non nella generata', 'blue = my build · blue dashes = in the generated one, not in mine · red = in mine, not in the generated one'), fx, fy);
    x.textAlign = 'right'; x.fillStyle = C.dim; x.font = `500 20px ${FONT}`;
    x.fillText(T('Board e skill: MetaBot.GG · aion2italia.com', 'Boards and skills: MetaBot.GG · aion2italia.com'), W - GAP, fy); x.textAlign = 'left';
    const blob = await new Promise((ok) => cv.toBlob(ok, kind === 'png' ? 'image/png' : 'image/jpeg', 0.92));
    if (!blob) throw new Error('toBlob');
    offerFile(`Daevanion_${slug(className(cls))}_${ROLE_DIR[cfg.role] || 'DPS'}-${cfg.focus === 'pve' ? 'PvE' : cfg.focus === 'pvp' ? 'PvP' : 'PvE-PvP'}_${view === 'mine' ? T('mia_', 'mine_') : ''}${stamp(made)}.${kind === 'png' ? 'png' : 'jpg'}`, blob, blob.type);
  } catch (e) { setMsg(T("Non sono riuscito a creare l'immagine.", "Couldn't create the image."), true); }
  finally { btn.disabled = false; }
}

// ---------------- events (on the tool only, not on the site's header)
const changed = () => { saveCfg(); renderSteps(); renderSummary(); if (view === 'mine') renderCompare(); };
root.addEventListener('click', (e) => {
  const t = e.target.closest('button, .node');
  if (!t || t.disabled) return;
  if (t.classList.contains('head')) { const n = +t.closest('.step').dataset.step; openStep = openStep === n ? 0 : n; store.set('dvf3.step', openStep); renderSteps(); return; }
  if (t.dataset.goto) { openStep = +t.dataset.goto; store.set('dvf3.step', openStep); renderSteps(); root.querySelector(`.step[data-step="${openStep}"]`).scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; }
  if (t.dataset.cls) { store.set('dvf3.picked', true); if (t.dataset.cls !== cls) loadClass(t.dataset.cls); return; }
  if (t.dataset.role || t.dataset.focus || t.dataset.preset) {
    if (t.dataset.role) cfg.role = t.dataset.role;
    if (t.dataset.focus) cfg.focus = t.dataset.focus;
    if (t.dataset.preset) cfg.role = t.dataset.preset;
    const P = presetFor(cfg.role, cfg.focus); for (const k of Object.keys(model.stats)) cfg.statW[k] = P[k] ?? 0;
    renderStep2(); renderStep3(); changed(); return;
  }
  if (t.dataset.id) {
    const [kind, ...rest] = t.dataset.id.split(':'), key = rest.join(':');
    (kind === 'k' ? cfg.skillW : cfg.statW)[key] = +t.dataset.l;
    t.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === t));
    changed(); return;
  }
  if (t.dataset.board != null) { curBoard = +t.dataset.board; selNode = null; renderViewer(); return; }
  if (t.classList.contains('node')) {
    const i = +t.dataset.i, n = model.boards[curBoard].nodes[i];
    selNode = i;
    if (view === 'mine' && n.type !== 1) { if (e.detail !== 0) return; mine[curBoard][i] = !mine[curBoard][i]; saveMine(); renderViewer(); return; }
    root.querySelectorAll('.node.sel').forEach((g) => g.classList.remove('sel')); t.classList.add('sel');
    $('nodeInfo').innerHTML = infoFor(n); return;
  }
  if (t.dataset.act) {
    const li = t.closest('li[data-sid]'), v = vaultList(), e = li && v.find((x) => x.id === li.dataset.sid);
    if (!e) return;
    if (t.dataset.act === 'load') return loadEntry(e);
    if (t.dataset.act === 'code') { toCode(e).then((c) => copy(c, t)); return; }
    if (t.dataset.act === 'file') { offerFile(`FYD_${slug(e.name)}_${stamp(e.at)}.json`, JSON.stringify({app: 'FYD', v: 1, builds: [e]}, null, 1), 'application/json'); return; }
    if (t.dataset.act === 'del') { if (delArm !== e.id) { delArm = e.id; renderLib(); return; } delArm = null; vaultSet(v.filter((x) => x.id !== e.id)); renderLib(); setMsg(T('Eliminata: ', 'Deleted: ') + e.name); return; }
  }
  switch (t.id) {
    case 'runBtn': return runSolve();
    case 'copyOrder': return copy(orderText(), t);
    case 'viewPlan': case 'viewMine': view = t.id === 'viewPlan' ? 'plan' : 'mine'; selNode = null; renderViewer(); return;
    case 'fromPlan': if (result) { mine = model.boards.map((B, bi) => (result.boards[bi] ? result.boards[bi].slice() : B.nodes.map((n) => n.type === 1))); saveMine(); renderViewer(); } return;
    case 'clearBoard': mine[curBoard] = model.boards[curBoard].nodes.map((n) => n.type === 1); saveMine(); renderViewer(); return;
    case 'scopeBoard': case 'scopeAll': cmpScope = t.id === 'scopeBoard' ? 'board' : 'all'; store.set('dvf3.scope', cmpScope); renderCompare(); return;
    case 'clearAll': mine = model.boards.map((B) => B.nodes.map((n) => n.type === 1)); saveMine(); renderViewer(); return;
    case 'zoomIn': zoom = Math.min(1.8, +(zoom + 0.2).toFixed(1)); store.set('dvf3.zoom', zoom); renderViewer(); return;
    case 'zoomOut': zoom = Math.max(0.6, +(zoom - 0.2).toFixed(1)); store.set('dvf3.zoom', zoom); renderViewer(); return;
    case 'saveBtn': return saveBuild();
    case 'libBtn': libOpen = !libOpen; delArm = null; renderLib(); return;
    case 'expPng': return exportImage('png');
    case 'expJpg': return exportImage('jpg');
    case 'importCode': { const ta = $('importBox'); importText(ta.value).then((ok) => { if (ok) ta.value = ''; }); return; }
    case 'exportAll': { const v = vaultList(); offerFile(`FYD_${T('build-salvate', 'saved-builds')}_${stamp()}.json`, JSON.stringify({app: 'FYD', v: 1, builds: v}, null, 1), 'application/json'); return; }
  }
});
// drag to paint: press on a node and slide over others (mouse, pen or finger)
let paint = null;
function paintAt(x, y) {
  const el = document.elementFromPoint(x, y), g = el && el.closest && el.closest('#boardwrap .node');
  if (!g) return false;
  const i = +g.dataset.i, n = model.boards[curBoard].nodes[i];
  if (n.type === 1 || paint.seen.has(i)) return false;
  paint.seen.add(i); selNode = i;
  if (mine[curBoard][i] === paint.mode) return false;
  mine[curBoard][i] = paint.mode; return true;
}
$('boardwrap').addEventListener('pointerdown', (e) => {
  if (view !== 'mine' || e.button > 0) return;
  const g = e.target.closest('.node'); if (!g) return;
  const i = +g.dataset.i; if (model.boards[curBoard].nodes[i].type === 1) return;
  e.preventDefault();
  paint = {mode: !mine[curBoard][i], last: [e.clientX, e.clientY], seen: new Set()};
  if (paintAt(e.clientX, e.clientY)) $('boardwrap').innerHTML = boardSVG(curBoard);
});
document.addEventListener('pointermove', (e) => {
  if (!paint) return;
  const [x0, y0] = paint.last, dx = e.clientX - x0, dy = e.clientY - y0, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
  let ch = false;
  for (let k = 1; k <= steps; k++) ch = paintAt(x0 + dx * k / steps, y0 + dy * k / steps) || ch;
  paint.last = [e.clientX, e.clientY];
  if (ch) $('boardwrap').innerHTML = boardSVG(curBoard);
});
const endPaint = () => { if (!paint) return; paint = null; saveMine(); renderViewer(); };
document.addEventListener('pointerup', endPaint);
document.addEventListener('pointercancel', endPaint);
root.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('lname')) { e.target.blur(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('node')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', {bubbles: true})); }
});
root.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.budget) { const p = el.dataset.budget; cfg.budgets[p] = Math.max(0, Math.min(+el.max, Math.round(+el.value || 0))); el.value = cfg.budgets[p]; changed(); return; }
  if (el.classList.contains('lname')) { const li = el.closest('li[data-sid]'), v = vaultList(), en = v.find((x) => x.id === li.dataset.sid); if (en) { en.name = el.value.trim().slice(0, 80) || en.name; el.value = en.name; vaultSet(v); setMsg(T('Nome aggiornato.', 'Name updated.')); } return; }
  if (el.id === 'importFile' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; if (f.size > 5e6) { setMsg(T('File troppo grande.', 'File too large.'), true); return; } f.text().then(importText); return; }
  if (el.dataset.cap != null) { const v = el.value.trim(); if (v === '') delete cfg.caps.stats[el.dataset.cap]; else cfg.caps.stats[el.dataset.cap] = Math.max(0, Math.round(+v)); changed(); }
});
root.addEventListener('toggle', (e) => { if (e.target.id === 'libio') { ioOpen = e.target.open; return; } const g = e.target.dataset && e.target.dataset.g; if (g != null) e.target.open ? openGroups.add(+g) : openGroups.delete(+g); }, true);
document.addEventListener('themechange', () => { if (model) renderViewer(); });
// logged in (js/auth.js): builds and choices come from the account; the class of the character verified on the Discord, until one is picked here
function renderAcct() {
  const box = $('acctline'); if (!box) return;
  box.replaceChildren();
  if (AUTH.user) { if (AUTH.data) box.append(T('Build e scelte si salvano anche nel tuo account: le ritrovi su ogni dispositivo.', 'Builds and choices are also saved in your account: you find them on every device.')); return; }
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = T('Accedi con Discord', 'Log in with Discord'); b.addEventListener('click', () => AUTH.login());
  box.append(T('Vuoi le build su PC e telefono? ', 'Want your builds on PC and phone? '), b);
}
AUTH.on((ev) => {
  if (ev === 'data') { const c = store.get('dvf3.cls', cls); loadClass(CLASS_DATA[c] ? c : cls); }
  if (ev === 'member' && AUTH.member && !store.get('dvf3.picked', false)) {
    const id = String(AUTH.member.cls || '').toLowerCase();
    if (CLASS_DATA[id] && id !== cls) loadClass(id);
  }
  renderAcct();
});
renderAcct();

loadClass(cls);
})();
