/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Aion 2 Market — interactive map (mappa.html). Map data, icons and tiles come from MetaBot.GG (scripts/map_import.mjs: data/map/*.json,
   img/mapicons/, map/tiles/ from the 'tiles' branch), reused with their permission and a followed credit link.
   Gathering nodes show what they give and its Market price (data/map/items.json names + data/s/<server>/summary.json).
   Coordinates are pixels of the full-size map (size x size at maxZoom), so latlng = map.unproject([x, y], maxZoom).
   25 Nov 2026 rework (the user asked: 'make it perfect, add what other sites have'): layers in groups, Hidden Cubes / Empyrean Traces
   you mark as found (localStorage 'aion-map-found', by MetaBot's keys; per-region progress, hide found), upcoming bosses and rifts with live
   countdowns (server clock UTC+9, shared by every global region: MetaBot, AION2 Hub and allthings.how agree, not official), zone cards,
   search for gathering materials (rings every node that gives it; ?item=<name> from the Market), a link to any point (?m=<region>&p=<layer>:<x>,<y>).
   Italian and English: sentences built here use T(it, en) from js/base.js. */
const $ = (id) => document.getElementById(id);
const getJSON = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u))));
const store = {get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const SID = String(savedServer());
const LOC = LOCALE;
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toLocaleString(LOC, {maximumFractionDigits: 2}) + 'M' : n >= 1e4 ? Math.round(n / 1e3).toLocaleString(LOC) + 'K' : n.toLocaleString(LOC));

// layer key -> [name, icon file (img/mapicons) or null for a coloured dot]. Game terms stay in the official English of the EU client (what players see in game).
const LAYERS = {
  zones: ['Zone Names', null], empyrean_trace: ['Empyrean Traces', 'trace'], hidden_cube: ['Hidden Cubes', 'hidden_cube'], kibelisk: ['Kibelisks', 'kisk'],
  named: ['Named Monsters', 'named'], monster: ['Monsters', null], dungeon: ['Dungeon Entrances', 'dungeon'], instance: ['Instances', 'instance'],
  gather: ['Gathering', 'gather'], service: ['NPCs & Services', 'npc'], rift: ['Spacetime Rifts', 'rift'], monolith: ['Monoliths', 'monolith'],
  updraft: ['Updrafts', 'updraft'], portal: ['Teleport Portals', 'portal'], abyss_portal: ['Abyss Portals', 'abyss_portal'],
  garrison: ['Garrisons', 'garrison'], field_event: ['Field Events', 'field_event'], quest: ['Quests', 'quest_hero'],
  flight_ring: ['Flight Rings', 'flight_ring'], abyss_artifact: ['Abyss Artifacts', 'abyss_artifact'],
};
// the layer list in groups, so a long list reads at a glance
const LGROUPS = [
  [T('Esplorazione', 'Exploration'), ['hidden_cube', 'empyrean_trace', 'monolith', 'updraft', 'flight_ring']],
  [T('Boss e combattimento', 'Bosses and combat'), ['named', 'rift', 'field_event', 'garrison', 'abyss_artifact', 'monster']],
  [T('Viaggi', 'Travel'), ['kibelisk', 'portal', 'abyss_portal']],
  [T('Attività', 'Activities'), ['dungeon', 'instance', 'quest', 'gather', 'service']],
  [T('Mappa', 'Map'), ['zones']],
];
const RACE = {Dark: 'Asmodian', Light: 'Elyos', All: 'Abyss'};
const NAME_FIX = {Abyss_Reshanta_D: 'Chaotic Outer Reshanta'};      // MetaBot's current name for this map (it was 'Upper' in the data of 11 Nov)
const GCOLOR = {Herb: '#6fdc8c', Berry: '#ff6b9a', Vegetable: '#b6e36b', Tree: '#c99a5b', Metal: '#b8c4d6', Jewelry: '#5ad1ff', Od: '#b48cff', Shellfish: '#ffb36b'};
const RANK = {normal: 'Normal', elite: 'Elite', named: 'Named', boss: 'Boss', hero: 'Hero', legend: 'Legendary'};
const SUBS = {sealed: 'Sealed', quest: 'Quest', party: 'Party', garrison: 'Garrison', renegade: 'Renegade', balaur: 'Balaur', bandit: 'Bandit',
  hero: 'Hero Quest', district: 'District Quest', ground: 'Ground', air: 'Air', water: 'Water'};
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// ---------- server clock (UTC+9) and countdowns ----------
const TZ = 9 * 60, DAY = 86400000;
const DAYS = T(['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
function nextAt(t, now = Date.now()) {          // next start of a MetaBot timer {type: cycle|day, offset, cycle, days} in real time (ms)
  const srv = new Date(now + TZ * 60000), midnight = Date.UTC(srv.getUTCFullYear(), srv.getUTCMonth(), srv.getUTCDate()) - TZ * 60000;
  for (let d = 0; d < 8; d++) {
    const wd = (srv.getUTCDay() + d) % 7;
    if (t.days && t.days.length && !t.days.includes(wd)) continue;
    const mins = t.type === 'cycle' && t.cycle ? Array.from({length: Math.ceil((1440 - t.offset) / t.cycle)}, (_, i) => t.offset + i * t.cycle) : [t.offset];
    for (const m of mins) { const at = midnight + d * DAY + m * 60000; if (at > now) return at; }
  }
  return null;
}
const inTime = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d ? T(`${d} g ${h} h`, `${d} d ${h} h`) : h ? `${h} h ${mm} min` : `${mm} min`;
};
const localAt = (at) => new Date(at).toLocaleString(LOC, {weekday: 'short', hour: '2-digit', minute: '2-digit'});
const schedule = (t) => (t.type === 'cycle' && t.cycle
  ? T(`Ogni ${t.cycle % 60 ? t.cycle + ' minuti' : t.cycle / 60 + ' ore'} dalle ${hhmm(t.offset)}`, `Every ${t.cycle % 60 ? t.cycle + ' minutes' : t.cycle / 60 + ' hours'} from ${hhmm(t.offset)}`)
  : `${(t.days || []).map((d) => DAYS[d]).join(', ')} ${hhmm(t.offset)}`);
const whenHtml = (t) => { const at = nextAt(t); return `<p class="when">⏰ ${esc(schedule(t))} <small>${T('ora del server', 'server time')} (UTC+9)</small>` +
  (at ? `<br><b>${T('Prossimo', 'Next')}: ${esc(localAt(at))}</b> <small>${T('da te', 'your time')} · ${T('tra', 'in')} ${esc(inTime(at - Date.now()))}</small>` : '') + '</p>'; };

// ---------- state ----------
const map = L.map('map', {crs: L.CRS.Simple, zoomSnap: 0.5, zoomDelta: 0.5, attributionControl: true, zoomControl: true, preferCanvas: false});
map.attributionControl.setPrefix(false);
const canvas = L.canvas({padding: 0.5, tolerance: 6});
map.createPane('labels').style.zIndex = 650; map.getPane('labels').style.pointerEvents = 'none';
let ring, hl, IDX, META, D, G, tiles, groups = {}, zoneLabels, SEARCH = [], ITEMS = null, PRICES = null, GFILTER = store.get('aion-map-gtypes', null), HL_ITEM = null, HL_REFS = null;
const ON = store.get('aion-map-layers', {});
const FOUND = store.get('aion-map-found', {});                  // {MetaBot key of a trace or cube group: 1}
let HIDE_FOUND = !!store.get('aion-map-hidefound', false);
const GT = $('gtypes');

const ll = (x, y) => map.unproject([x, y], G.maxZoom);
const iconFor = (name, size = 26) => L.divIcon({html: `<img src="${SRC}img/mapicons/${name}.webp" alt="">`, iconSize: [size, size], className: 'pin'});
const ICONS = {};
const icon = (name, size) => (ICONS[name + size] ??= iconFor(name, size));
const raceIcon = (base) => (D.map.race === 'Light' ? `${base}_light` : D.map.race === 'Dark' ? `${base}_dark` : base === 'kisk' ? 'kisk_abyss' : `${base}_dark`);
const P = (v) => (typeof v === 'string' ? JSON.parse(v) : v);
const nameOf = (i) => (i >= 0 ? D.names[i] : '');
const npc = (id) => D.refs?.npcs?.[id];
const mapName = (m) => NAME_FIX[m.key] || m.name;
const zoneById = (id) => (D.zones || []).find((z) => z.id === id);

// ---------- popups ----------
function itemInfo(id) {
  const r = ITEMS?.items?.[id], m = D.refs?.items?.[id];
  const name = r?.[0] || m?.name; if (!name) return null;
  return {name, grade: r?.[1] || m?.grade || 'Common', icon: r?.[2] ? ITEMS.icon_base + r[2] + '.png' : null};
}
const itemLi = (id, extra) => {
  const it = itemInfo(id); if (!it) return '';
  const p = PRICES?.[it.name], price = p && p.p > 0 ? `<span class="pr" title="${T('Prezzo più basso sul Market', 'Lowest Market price')}">${fmt(p.p)}</span>` : '';
  const label = PRICES?.[it.name] ? `<a class="g-${it.grade}" href="market.html?s=${SID}&item=${encodeURIComponent(it.name)}" target="_blank">${esc(it.name)}</a>` : `<span class="g-${it.grade}">${esc(it.name)}</span>`;
  return `<li>${it.icon ? `<img src="${esc(it.icon)}" alt="" loading="lazy">` : ''}${label}${extra ? ` <small>${extra}</small>` : ''}${price}</li>`;
};
// the names/prices files are only needed by gathering popups and item search: fetched the first time
let extrasLoading;
const loadExtras = () => (extrasLoading ??= Promise.all([getJSON(SRC + 'data/map/items.json').catch(() => ({items: {}})), getJSON(`${SRC}data/s/${SID}/summary.json`).catch(() => ({}))])
  .then(([i, p]) => { ITEMS = i; PRICES = p; }));

const card = (title, subline, body = '', actions = '') => `<div class="pp"><h3>${esc(title)}</h3>${subline ? `<div class="sub">${subline}</div>` : ''}${body}${actions ? `<div class="acts">${actions}</div>` : ''}</div>`;
const shareBtn = (pid) => `<button type="button" class="pbtn" data-share="${esc(pid)}">🔗 ${T('Copia link', 'Copy link')}</button>`;
const foundBtn = (key) => `<button type="button" class="pbtn found${FOUND[key] ? ' on' : ''}" data-found="${esc(key)}" aria-pressed="${!!FOUND[key]}">${FOUND[key] ? '✓ ' + T('Trovato', 'Found') : T('Segna come trovato', 'Mark as found')}</button>`;

function popupFor(layer, pin, i) {
  const [x, y, ref, ni, count] = pin, sub = D.subs?.[layer]?.[i], pid = `${layer}:${x},${y}`;
  switch (layer) {
    case 'monster': case 'named': case 'service': {
      const n = npc(ref) || {};
      const bits = [n.level ? `Lv ${n.level}` : '', n.rank ? RANK[n.rank] || n.rank : '', n.aggro ? 'Aggressive' : '', count > 1 ? `× ${count}` : ''].filter(Boolean);
      const tm = (D.timers || []).filter((t) => t.kind === 'boss' && String(t.ref) === String(ref));      // scheduled bosses (MetaBot timers)
      return card(n.name || nameOf(ni) || LAYERS[layer][0], esc(bits.join(' · ')), tm.map(whenHtml).join(''), shareBtn(pid));
    }
    case 'gather': {
      const g = D.gather?.[ref]; if (!g) return card('Gathering');
      const extra = [...new Set(g.drops.flatMap((d) => d.extra || []))].filter((id) => !g.items.includes(id));
      return card(g.label, esc([g.type, g.grade, g.mastery ? `Mastery ${g.mastery}` : ''].filter(Boolean).join(' · ')),
        `<ul>${g.items.map((id) => itemLi(id)).join('')}</ul>${extra.length ? `<div class="sub" style="margin-top:8px">${T('A volte anche', 'Sometimes also')}</div><ul>${extra.map((id) => itemLi(id)).join('')}</ul>` : ''}`, shareBtn(pid));
    }
    case 'dungeon': { const g = D.dungeons?.[ref]; return card(g?.name || nameOf(ni) || 'Dungeon', esc(SUBS[sub] || SUBS[g?.type] || ''), '', shareBtn(pid)); }
    case 'quest': { const q = D.quests?.[ref]; return card(q?.name || nameOf(ni) || 'Quest', esc([SUBS[sub], q?.type].filter(Boolean).join(' · ')), '', shareBtn(pid)); }
    case 'abyss_portal': return card('Abyss Portal', esc(D.destMaps?.[sub] || ''), '', shareBtn(pid));
    case 'rift': {
      const tm = (D.timers || []).find((t) => t.kind === 'rift' && t.pts.some(([x1, y1]) => x1 === x && y1 === y));
      return card(nameOf(ni) || 'Spacetime Rift', '', tm ? whenHtml(tm) : '', shareBtn(pid));
    }
    default: return card(nameOf(ni) || LAYERS[layer]?.[0] || layer, esc(SUBS[sub] || (sub && typeof sub === 'string' ? sub : '')), '', shareBtn(pid));
  }
}
function zoneCard(z) {
  const lv = P(z.lv), lvl = lv && lv[0] ? (lv[0] === lv[1] ? `Lv ${lv[0]}` : `Lv ${lv[0]}–${lv[1]}`) : '';
  const head = [lvl, z.type === 'village' ? T('Villaggio', 'Village') : '', z.pk && !/^normal$/i.test(z.pk) ? `PvP: ${z.pk}` : ''].filter(Boolean).join(' · ');
  const tr = (D.traces || []).filter((t) => t.zone === z.id), cu = (D.cubes || []).filter((c) => c.zone === z.id);
  const rows = [];
  if (z.monsters) rows.push([T('Tipi di mostri', 'Monster types'), z.monsters]);
  if (z.gather) rows.push([T('Tipi di raccolta', 'Gathering node types'), z.gather]);
  if (tr.length) rows.push(['Empyrean Traces', `${tr.filter((t) => FOUND[t.key]).length} / ${tr.length} ${T('trovate', 'found')}`]);
  if (cu.length) rows.push(['Hidden Cubes', `${cu.filter((c) => FOUND[c.key]).length} / ${cu.length} ${T('trovati', 'found')}`]);
  for (const [k, n] of Object.entries(z.counts || {})) if (!['empyrean_trace', 'hidden_cube', 'gather', 'monster'].includes(k) && LAYERS[k]) rows.push([LAYERS[k][0], n]);
  const body = (z.desc ? `<p>${esc(z.desc)}</p>` : '') + (rows.length ? `<dl class="zrows">${rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(String(b))}</dd></div>`).join('')}</dl>` : '');
  return card(z.name, esc(head), body, shareBtn(`zone:${z.id}`));
}
// buttons inside popups (Leaflet gives HTML strings: wire them when a popup opens)
map.on('popupopen', (e) => {
  const el = e.popup.getElement(); if (!el) return;
  el.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', () => {
    const u = new URL(location.href); u.search = ''; u.searchParams.set('m', META.slug); u.searchParams.set('p', b.dataset.share);
    if (LANG === 'en') u.searchParams.set('lang', 'en');
    const done = () => { b.textContent = '✓ ' + T('Link copiato', 'Link copied'); };
    (navigator.clipboard?.writeText(u.href) || Promise.reject()).then(done, () => { prompt(T('Copia il link:', 'Copy the link:'), u.href); });
  }));
  el.querySelectorAll('[data-found]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.found, on = !FOUND[k];
    if (on) FOUND[k] = 1; else delete FOUND[k];
    store.set('aion-map-found', FOUND);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '✓ ' + T('Trovato', 'Found') : T('Segna come trovato', 'Mark as found');
    paintFound(); drawProgress();
  }));
});

function pinIcon(layer, i, pin) {
  const sub = D.subs?.[layer]?.[i];
  if (layer === 'kibelisk') return icon(raceIcon('kisk'), 28);
  if (layer === 'monolith') return icon(raceIcon('monolith'), 30);
  if (layer === 'dungeon' && sub === 'sealed') return icon('sealed', 24);
  if (layer === 'quest' && sub === 'district') return icon('quest_district', 24);
  if (layer === 'named') return icon('named', 28);
  return icon(LAYERS[layer]?.[1] || 'npc', layer === 'empyrean_trace' ? 18 : 24);
}

// ---------- build one region ----------
function build() {
  Object.values(groups).forEach((g) => g.remove()); groups = {}; SEARCH = []; hl?.remove(); hl = null; HL_ITEM = null; HL_REFS = null; drawHl();
  const add = (key, m, label, extra) => { (groups[key] ??= L.layerGroup()).addLayer(m); if (label) SEARCH.push({label, key, m, extra}); };
  // zones: faint outlines + labels (labels only when zoomed in enough); one label per name (its biggest area); the whole-region zone gets none
  zoneLabels = {2: L.layerGroup(), 3: L.layerGroup(), 4: L.layerGroup()};
  groups.zones = L.layerGroup();
  const area = (pl) => { let a = 0; for (let i = 0; i < pl.length - 1; i++) a += pl[i][0] * pl[i + 1][1] - pl[i + 1][0] * pl[i][1]; return Math.abs(a / 2); };
  const best = {};
  for (const z of D.zones || []) { try { const a = area(P(z.poly)); if (!best[z.name] || a > best[z.name].a) best[z.name] = {z, a}; } catch (e) {} }
  const full = (G.size * G.size) / 6;
  for (const z of D.zones || []) {
    let poly, c, lv; try { poly = P(z.poly); c = P(z.c); lv = P(z.lv); } catch (e) { continue; }
    if (!Array.isArray(poly) || !Array.isArray(c)) continue;
    const village = z.type === 'village', b = best[z.name], k = (G.size / 8192) ** 2, a = b.a / k;
    const tier = b.z !== z || b.a > full ? 0 : village || / - /.test(z.name) ? 4 : a >= 300000 ? 2 : a >= 40000 ? 3 : 4;
    groups.zones.addLayer(L.polygon(poly.map(([x, y]) => ll(x, y)), {color: village ? '#ffe6a8' : '#ffffff', weight: 1, opacity: village ? 0.35 : 0.25, fillOpacity: 0, interactive: false}));
    const lvl = lv && lv[0] ? (lv[0] === lv[1] ? `Lv ${lv[0]}` : `Lv ${lv[0]}–${lv[1]}`) : '';
    // labels open the zone card (the label pane lets clicks through everywhere else)
    const lab = L.marker(ll(...c), {keyboard: false, pane: 'labels', icon: L.divIcon({className: 'zl' + (village ? ' v' : ''), html: `<span>${esc(z.name)}${lvl && !village && tier < 4 ? `<small>${lvl}</small>` : ''}</span>`, iconSize: [160, 30], iconAnchor: [80, 15]})});
    lab.bindPopup(() => zoneCard(z)); lab.pid = `zone:${z.id}`;
    if (tier) zoneLabels[tier].addLayer(lab);
    if (b.z === z) SEARCH.push({label: z.name, key: 'zones', at: c, zone: z, extra: lvl});
  }
  // pins
  for (const [layer, pins] of Object.entries(D.pins || {})) {
    if (layer === 'hidden_cube' || layer === 'empyrean_trace') continue;
    pins.forEach((pin, i) => {
      const at = ll(pin[0], pin[1]);
      let m;
      if (layer === 'monster') m = L.circleMarker(at, {renderer: canvas, radius: 4, color: '#0b1020', weight: 1, fillColor: '#4ea8ff', fillOpacity: 0.9});
      else if (layer === 'gather') {
        const g = D.gather?.[pin[2]];
        m = L.circleMarker(at, {renderer: canvas, radius: 5, color: '#0b1020', weight: 1, fillColor: GCOLOR[g?.type] || '#5fd08f', fillOpacity: 0.95});
        m.gtype = g?.type; m.gref = pin[2];
      } else m = L.marker(at, {icon: pinIcon(layer, i, pin), riseOnHover: true});
      m.pid = `${layer}:${pin[0]},${pin[1]}`;
      m.bindPopup(() => popupFor(layer, pin, i));
      if (layer === 'gather') m.on('popupopen', (e) => { if (!ITEMS) loadExtras().then(() => e.popup.setContent(popupFor(layer, pin, i))); });
      const n = layer === 'monster' || layer === 'named' ? npc(pin[2])?.name : layer === 'dungeon' ? D.dungeons?.[pin[2]]?.name : nameOf(pin[3]);
      add(layer, m, layer === 'monster' ? null : n, layer === 'named' && npc(pin[2])?.level ? `Lv ${npc(pin[2]).level}` : '');
      if (layer === 'monster' && n && !SEARCH.some((s) => s.label === n && s.key === 'monster')) SEARCH.push({label: n, key: 'monster', m, extra: npc(pin[2])?.level ? `Lv ${npc(pin[2]).level}` : ''});
    });
  }
  // Empyrean Traces: each one can be marked as found
  for (const tr of D.traces || []) {
    const m = L.marker(ll(...tr.pt), {icon: icon('trace', 18)});
    m.fkey = tr.key; m.pid = `empyrean_trace:${tr.pt[0]},${tr.pt[1]}`;
    m.bindPopup(() => card('Empyrean Trace', esc([SUBS[tr.sub] || tr.sub || '', zoneById(tr.zone)?.name].filter(Boolean).join(' · ')), '', foundBtn(tr.key) + shareBtn(m.pid)));
    m.on('add', () => paintOne(m)); add('empyrean_trace', m);
  }
  // Hidden Cubes: every spot where one can appear; a group is one cube (found = the whole group), its popup rings the group's spots
  for (const c of D.cubes || []) {
    for (const pt of c.pts) {
      const m = L.marker(ll(...pt), {icon: icon(raceIcon('hidden_cube'), 24)});
      m.fkey = c.key; m.pid = `hidden_cube:${pt[0]},${pt[1]}`;
      m.bindPopup(() => card('Hidden Cube', esc([zoneById(c.zone)?.name, T(`compare in uno di questi ${c.pts.length} punti (cerchiati)`, `appears at one of these ${c.pts.length} spots (ringed)`)].filter(Boolean).join(' · ')), '', foundBtn(c.key) + shareBtn(m.pid)));
      m.on('popupopen', () => { ring?.remove(); ring = L.layerGroup(c.pts.map((q) => L.circleMarker(ll(...q), {renderer: canvas, radius: 13, color: '#ff8a1f', weight: 2, fill: false, interactive: false}))).addTo(map); });
      m.on('popupclose', () => { ring?.remove(); ring = null; });
      m.on('add', () => paintOne(m)); add('hidden_cube', m);
    }
  }
  drawLayers(); applyGather(); zoneLabelsByZoom(); iconScale(); drawProgress(); drawEvents();
}

// ---------- found: dim (or hide) what the player already collected ----------
function paintOne(m) { const el = m.getElement?.(); if (el) el.classList.toggle('isfound', !!FOUND[m.fkey]); }
function paintFound() {
  map.getContainer().classList.toggle('hidefound', HIDE_FOUND);
  for (const k of ['empyrean_trace', 'hidden_cube']) groups[k]?.eachLayer(paintOne);
}
function drawProgress() {
  const box = $('prog'); if (!box) return;
  const tr = D.traces || [], cu = D.cubes || [];
  if (!tr.length && !cu.length) { box.hidden = true; return; }
  box.hidden = false;
  const row = (label, n, of) => { const d = document.createElement('div'); d.className = 'pr';
    d.innerHTML = `<span>${esc(label)}</span><b>${n.toLocaleString(LOC)} / ${of.toLocaleString(LOC)}</b><i style="--p:${of ? Math.round(n / of * 100) : 0}%"></i>`; return d; };
  const list = $('progrows'); list.replaceChildren(
    ...(cu.length ? [row('Hidden Cubes', cu.filter((c) => FOUND[c.key]).length, cu.length)] : []),
    ...(tr.length ? [row('Empyrean Traces', tr.filter((t) => FOUND[t.key]).length, tr.length)] : []));
  $('hidefound').checked = HIDE_FOUND;
  paintFound();
}
$('hidefound').addEventListener('change', (e) => { HIDE_FOUND = e.target.checked; store.set('aion-map-hidefound', HIDE_FOUND); paintFound(); });
$('resetfound').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = T('Sicuro? Premi di nuovo', 'Sure? Press again'); setTimeout(() => { delete b.dataset.sure; b.textContent = T('Azzera questa regione', 'Reset this region'); }, 4000); return; }
  delete b.dataset.sure; b.textContent = T('Azzera questa regione', 'Reset this region');
  for (const t of D.traces || []) delete FOUND[t.key];
  for (const c of D.cubes || []) delete FOUND[c.key];
  store.set('aion-map-found', FOUND); drawProgress(); map.closePopup();
});

// ---------- upcoming bosses and rifts of this region ----------
let evTimer;
function drawEvents() {
  const box = $('events'), list = $('evlist'); clearInterval(evTimer);
  const tms = (D.timers || []).map((t) => ({t, at: nextAt(t)})).filter((x) => x.at).sort((a, b) => a.at - b.at);
  box.hidden = !tms.length; if (!tms.length) return;
  const label = (t) => (t.kind === 'boss' ? npc(t.ref)?.name || 'Boss' : 'Spacetime Rift');
  const paint = () => {
    const now = Date.now();
    for (const x of tms) if (x.at <= now) x.at = nextAt(x.t, now);
    tms.sort((a, b) => a.at - b.at);
    list.replaceChildren(...tms.slice(0, 8).map(({t, at}) => {
      const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
      const z = zoneById(t.zone)?.name, soon = at - now < 30 * 60000;
      b.innerHTML = `<img src="${SRC}img/mapicons/${t.kind === 'boss' ? 'named' : 'rift'}.webp" alt=""><span><b>${esc(label(t))}</b><small>${esc([z, localAt(at)].filter(Boolean).join(' · '))}</small></span>` +
        `<em class="${soon ? 'soon' : ''}">${esc(T('tra ', 'in ') + inTime(at - now))}</em>`;
      b.addEventListener('click', () => goEvent(t)); li.append(b); return li;
    }));
  };
  paint(); evTimer = setInterval(paint, 30000);
}
function goEvent(t) {
  closePanel();
  const key = t.kind === 'boss' ? 'named' : 'rift';
  const m = (groups[key]?.getLayers() || []).find((x) => t.pts.some(([a, b]) => x.pid === `${key}:${a},${b}`)) ||
    (t.kind === 'boss' ? (groups.monster?.getLayers() || []).find((x) => t.pts.some(([a, b]) => x.pid === `monster:${a},${b}`)) : null);
  if (m) return go({key: m.pid.split(':')[0], m});
  const pts = t.pts.map(([a, b]) => ll(a, b));
  map.flyToBounds(L.latLngBounds(pts).pad(0.4), {maxZoom: G.maxZoom - 1});
  L.popup().setLatLng(pts[0]).setContent(card(t.kind === 'boss' ? npc(t.ref)?.name || 'Boss' : 'Spacetime Rift', esc(zoneById(t.zone)?.name || ''), whenHtml(t))).openOn(map);
}

// ---------- layers ----------
function counts() {                      // what is actually drawn (MetaBot's own counts are per group for cubes)
  const c = {}; for (const [k, g] of Object.entries(groups)) c[k] = g.getLayers().length;
  c.zones = new Set((D.zones || []).map((z) => z.name)).size; return c;
}
const BUSY = new Set(['empyrean_trace', 'hidden_cube', 'monster', 'gather', 'service', 'quest', 'instance', 'flight_ring']);
const isOn = (k) => (k in ON ? ON[k] : k === 'zones' || (!BUSY.has(k) && !!(D.layers || []).find((l) => l.key === k)?.on));
function layerRow(k, c) {
  const li = document.createElement('li'), lab = document.createElement('label'), cb = document.createElement('input');
  cb.type = 'checkbox'; cb.checked = !!isOn(k);
  cb.addEventListener('change', () => { ON[k] = cb.checked; store.set('aion-map-layers', ON); show(k); });
  const ic = document.createElement('span'); ic.className = 'ic';
  const f = LAYERS[k]?.[1], file = k === 'kibelisk' ? raceIcon('kisk') : k === 'monolith' ? raceIcon('monolith') : k === 'hidden_cube' ? raceIcon('hidden_cube') : f;
  if (file) ic.append(Object.assign(document.createElement('img'), {src: `${SRC}img/mapicons/${file}.webp`, alt: ''}));
  else { const d = document.createElement('span'); d.className = 'dot'; d.style.background = k === 'zones' ? 'transparent' : (D.layers.find((l) => l.key === k)?.color || '#888'); if (k === 'zones') d.style.borderColor = '#fff'; ic.append(d); }
  lab.append(cb, ic, document.createTextNode(LAYERS[k]?.[0] || k), Object.assign(document.createElement('span'), {className: 'n', textContent: (c[k] ?? '').toLocaleString(LOC)}));
  li.append(lab); if (k === 'gather') li.append(GT); show(k); return li;
}
function drawLayers() {
  const c = counts(), have = new Set(Object.keys(groups)), placed = new Set(), out = [];
  for (const [title, keys] of [...LGROUPS, [T('Altro', 'Other'), Object.keys(groups)]]) {
    const ks = keys.filter((k) => have.has(k) && !placed.has(k)); if (!ks.length) continue;
    ks.forEach((k) => placed.add(k));
    const li = document.createElement('li'); li.className = 'lgrp'; li.textContent = title; out.push(li, ...ks.map((k) => layerRow(k, c)));
  }
  $('layers').replaceChildren(...out);
}
function show(k) {
  const g = groups[k]; if (!g) return;
  if (isOn(k)) g.addTo(map); else g.remove();
  if (k === 'zones') zoneLabelsByZoom();
  if (k === 'gather') GT.hidden = !isOn('gather');
  if (k === 'empyrean_trace' || k === 'hidden_cube') paintFound();
}
function zoneLabelsByZoom() {
  const z = map.getZoom() - (G.maxZoom - 5), on = isOn('zones');      // smaller maps have fewer zoom levels
  for (const [k, g] of Object.entries(zoneLabels || {})) { if (on && z >= +k) g.addTo(map); else g.remove(); }
}
// icons shrink when zoomed out, so a whole region stays readable
function iconScale() { const dz = G.maxZoom - map.getZoom(); map.getContainer().style.setProperty('--s', dz >= 3 ? 0.5 : dz >= 2 ? 0.65 : dz >= 1 ? 0.82 : 1); }
map.on('zoomend', () => { zoneLabelsByZoom(); iconScale(); });

// gathering: filter by node type
function applyGather() {
  const types = [...new Set((D.pins.gather || []).map((p) => D.gather?.[p[2]]?.type).filter(Boolean))];
  GT.hidden = !isOn('gather') || types.length < 2;
  const sel = GFILTER && GFILTER.some((t) => types.includes(t)) ? GFILTER : null;
  GT.replaceChildren(...types.map((t) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(!sel || sel.includes(t)));
    b.style.borderColor = GCOLOR[t] || ''; b.title = T('Maiusc+clic: solo questo tipo', 'Shift+click: this type only');
    b.addEventListener('click', (e) => {
      let cur = GFILTER && GFILTER.some((x) => types.includes(x)) ? GFILTER.filter((x) => types.includes(x)) : [...types];
      cur = e.shiftKey ? [t] : cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t];
      GFILTER = cur.length && cur.length < types.length ? cur : null; store.set('aion-map-gtypes', GFILTER); applyGather();
    }); return b;
  }));
  // with a highlighted material, the other nodes fade so the gold rings stand out
  groups.gather?.eachLayer((m) => { const vis = !sel || sel.includes(m.gtype), dim = HL_REFS && !HL_REFS.has(m.gref);
    m.setStyle({opacity: vis ? (dim ? 0.25 : 1) : 0, fillOpacity: vis ? (dim ? 0.2 : 0.95) : 0}); m.options.interactive = vis; });
}

// ---------- gathering materials: where to find an item ----------
const nodesWith = (ids, d = D) => (d.pins?.gather || []).filter((p) => { const g = d.gather?.[p[2]]; return g && (g.items.some((x) => ids.has(x)) || g.drops.some((x) => ids.has(x.id) || (x.extra || []).some((e) => ids.has(e)))); });
const idsNamed = (name) => new Set(Object.entries(ITEMS?.items || {}).filter(([, r]) => r[0] === name).map(([id]) => +id));
function highlightItem(name, fly = true) {
  hl?.remove(); hl = null; HL_ITEM = null; HL_REFS = null;
  const ids = idsNamed(name), pts = nodesWith(ids);
  if (!pts.length) { drawHl(); applyGather(); return 0; }
  if (!isOn('gather')) { ON.gather = true; store.set('aion-map-layers', ON); drawLayers(); }
  HL_ITEM = {name, n: pts.length}; HL_REFS = new Set(pts.map((p) => p[2])); applyGather();
  hl = L.layerGroup(pts.map((p) => L.circleMarker(ll(p[0], p[1]), {renderer: canvas, radius: 11, color: '#ecbd4f', weight: 2.5, fill: false, interactive: false}))).addTo(map);
  if (fly) map.flyToBounds(L.latLngBounds(pts.map((p) => ll(p[0], p[1]))).pad(0.25), {maxZoom: G.maxZoom - 1});
  drawHl(); return pts.length;
}
function drawHl() {
  const box = $('hl'); if (!box) return;
  box.hidden = !HL_ITEM; if (!HL_ITEM) return;
  $('hltext').textContent = T(`${HL_ITEM.name}: ${HL_ITEM.n} punti di raccolta cerchiati in oro`, `${HL_ITEM.name}: ${HL_ITEM.n} gathering spots ringed in gold`);
}
$('hlclear').addEventListener('click', () => { hl?.remove(); hl = null; HL_ITEM = null; HL_REFS = null; drawHl(); applyGather(); const u = new URL(location.href); u.searchParams.delete('item'); history.replaceState(null, '', u); });
// an item from the Market (?item=<name>): its region (the one with the most nodes) — every region file is read once, only for this
async function openItem(name) {
  await loadExtras();
  const ids = idsNamed(name); if (!ids.size) return false;
  if (nodesWith(ids).length) { highlightItem(name); return true; }
  let bestKey = null, bestN = 0;
  for (const m of IDX.maps) { if (m.key === META.key) continue; const d = await getJSON(`${SRC}data/map/${m.key}.json`).catch(() => null); const n = d ? nodesWith(ids, d).length : 0; if (n > bestN) { bestN = n; bestKey = m.key; } }
  if (!bestKey) return false;
  await openMap(bestKey); highlightItem(name); return true;
}

// ---------- search: zones, bosses, dungeons, named places, gathering materials ----------
$('q').addEventListener('focus', loadExtras, {once: true});
$('q').addEventListener('input', function search() {
  const q = $('q').value.trim().toLowerCase(), hits = $('hits');
  if (q.length < 2) { hits.hidden = true; return; }
  if (!ITEMS) loadExtras().then(() => { if ($('q').value.trim().toLowerCase() === q) search(); });     // material names arrive a moment later
  const seen = new Set(), res = SEARCH.filter((s) => s.label && s.label.toLowerCase().includes(q) && !seen.has(s.label + s.key) && seen.add(s.label + s.key)).slice(0, 24);
  const items = [];
  if (ITEMS) {
    const names = [...new Set(Object.values(ITEMS.items).map((r) => r[0]).filter((n) => n && n.toLowerCase().includes(q)))].slice(0, 40);
    for (const n of names) { const c = nodesWith(idsNamed(n)).length; if (c) items.push({label: n, item: true, extra: `${T('Raccolta', 'Gathering')} · ${c} ${T('punti', 'spots')}`}); if (items.length >= 8) break; }
  }
  const all = [...items, ...res];
  hits.replaceChildren(...all.map((s) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    b.append(document.createTextNode(s.label), Object.assign(document.createElement('small'), {textContent: s.item ? s.extra : [s.key === 'zones' ? 'Zone' : LAYERS[s.key]?.[0], s.extra].filter(Boolean).join(' · ')}));
    b.addEventListener('click', () => { if (s.item) { $('hits').hidden = true; closePanel(); highlightItem(s.label); } else go(s); });
    li.append(b); return li;
  }));
  hits.hidden = !all.length;
});
function closePanel() { $('panel').classList.remove('open'); $('handle').setAttribute('aria-expanded', 'false'); }
function go(s) {
  $('hits').hidden = true; closePanel();
  if (s.zone) { const at = ll(...P(s.zone.c)); map.flyTo(at, Math.max(map.getZoom(), G.maxZoom - 2)); L.popup().setLatLng(at).setContent(zoneCard(s.zone)).openOn(map); return; }
  if (!isOn(s.key)) { ON[s.key] = true; store.set('aion-map-layers', ON); drawLayers(); }
  map.flyTo(s.m.getLatLng(), Math.max(map.getZoom(), G.maxZoom - 1)); map.once('moveend', () => s.m.openPopup());
}
// a shared point: ?p=<layer>:<x>,<y> or zone:<id>
function openPid(pid) {
  const [layer, rest] = String(pid).split(':');
  if (layer === 'zone') { const z = zoneById(+rest); if (z) go({zone: z}); return; }
  const m = (groups[layer]?.getLayers() || []).find((x) => x.pid === pid);
  if (m) go({key: layer, m});
}

// ---------- regions ----------
let tileErr = 0, tileOk = 0;
function openMap(key, push = true) {
  const meta = IDX.maps.find((m) => m.key === key) || IDX.maps[0]; META = meta;
  document.querySelectorAll('#regions button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === meta.key)));
  $('cur').textContent = `${mapName(meta)} · ${RACE[meta.race] || ''}`;
  if (push) { const u = new URL(location.href); u.searchParams.set('m', meta.slug); u.searchParams.delete('p'); u.searchParams.delete('item'); history.replaceState(null, '', u); }
  store.set('aion-map', meta.key);
  return getJSON(`${SRC}data/map/${meta.key}.json`).then((d) => {
    D = d; G = d.geometry; map.closePopup();
    tiles?.remove(); tileErr = 0; tileOk = 0; $('notiles').hidden = true;
    const size = G.size, bounds = L.latLngBounds(map.unproject([0, size], G.maxZoom), map.unproject([size, 0], G.maxZoom));
    tiles = L.tileLayer(`${SRC}map/tiles/${d.map.tileDir}/{z}/{x}/{y}.webp`, {minZoom: 0, maxZoom: G.maxZoom + 1, maxNativeZoom: G.maxZoom, noWrap: true, bounds,
      attribution: `${T('Mappa', 'Map')} © NCSOFT · ${T('dati e immagini', 'data and images')} <a href="https://metabot.gg/en/aion-2/map" target="_blank">MetaBot.GG</a>`}).addTo(map);
    tiles.on('tileload', () => { tileOk++; $('notiles').hidden = true; });
    tiles.on('tileerror', () => { if (++tileErr >= 3 && !tileOk) $('notiles').hidden = false; });
    map.setMinZoom(0); map.setMaxZoom(G.maxZoom + 1); map.setMaxBounds(bounds.pad(0.25));
    // frame the part of the map that has content
    const xs = [], ys = []; for (const z of d.zones || []) { try { const c = P(z.c); xs.push(c[0]); ys.push(c[1]); } catch (e) {} }
    if (xs.length > 3) { const pad = 250; map.fitBounds(L.latLngBounds(ll(Math.min(...xs) - pad, Math.max(...ys) + pad), ll(Math.max(...xs) + pad, Math.min(...ys) - pad))); }
    else map.fitBounds(bounds);
    document.title = `${mapName(meta)} · ${T('Mappa', 'Map')} · Aion 2 Market Italia`;
    build();
  });
}

// the two panel boxes remember whether they are open
for (const id of ['events', 'prog']) { const d = $(id), k = 'aion-map-open-' + id; if (store.get(k, true) === false) d.open = false; d.addEventListener('toggle', () => store.set(k, d.open)); }
$('handle').addEventListener('click', () => { const o = $('panel').classList.toggle('open'); $('handle').setAttribute('aria-expanded', String(o)); });
$('none').addEventListener('click', () => { for (const k of Object.keys(groups)) ON[k] = false; store.set('aion-map-layers', ON); drawLayers(); });

getJSON(SRC + 'data/map/index.json').then(async (idx) => {
  IDX = idx;
  const order = ['Dark', 'Light', 'All'];
  $('regions').replaceChildren(...order.filter((r) => idx.maps.some((m) => m.race === r)).map((r) => {
    const g = document.createElement('div'); g.className = 'grp';
    g.append(Object.assign(document.createElement('b'), {textContent: RACE[r]}), ...idx.maps.filter((m) => m.race === r).map((m) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.key = m.key; b.textContent = mapName(m);
      b.addEventListener('click', () => openMap(m.key)); return b;
    }));
    return g;
  }));
  const p = new URLSearchParams(location.search), want = p.get('m');
  const byUrl = idx.maps.find((m) => m.slug === want || m.key === want);
  await openMap(byUrl?.key || store.get('aion-map', 'World_D_A'), false);
  if (p.get('item')) { if (!(await openItem(p.get('item')))) { $('hl').hidden = false; $('hltext').textContent = T(`${p.get('item')}: non si raccoglie in nessuna regione della mappa.`, `${p.get('item')}: not gathered in any region of the map.`); } }
  else if (p.get('p')) openPid(p.get('p'));
}).catch(() => { $('map').innerHTML = `<p style="padding:30px;text-align:center;color:#8d9bb5">${T('La mappa non è ancora disponibile. Riprova tra poco.', "The map isn't available right now. Try again shortly.")}</p>`; });
