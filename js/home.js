/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Aion 2 Market Italia — home page: the same item on every server.
   The item list comes from the chosen server's summary.json; each server's current price is the last row of its small
   per-item history file (data/s/<id>/h/<slug>.json), so one comparison costs one small request per server. */
(async () => {
  const $ = (id) => document.getElementById(id);
  const slug = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const kinah = (v) => v >= 1e6 ? (v / 1e6).toLocaleString(LOCALE, {maximumFractionDigits: 2}) + ' M' : v.toLocaleString(LOCALE);
  const servers = await SERVERS_READY, sel = $('server');
  let home = +sel.value || DEFAULT_SERVER, names = [], token = 0;
  const paintHome = () => {
    const n = servers.find((s) => s.id === home)?.name || 'Marchutan';
    $('l-server').textContent = n; $('go-market').href = 'market.html?s=' + home;
  };
  async function compare(item) {
    const my = ++token, rows = $('brows'), note = $('bnote');
    note.textContent = `Leggo il prezzo di ${item} sui server ${(servers.find((s) => s.id === home) || {}).faction === 'Elyos' ? 'Elyos' : 'Asmodiani'}…`;
    const fac = (servers.find((s) => s.id === home) || {}).faction || 'Asmodian', same = servers.filter((s) => (s.faction || 'Asmodian') === fac);   // one faction can't buy on the other's market
    const list = await Promise.all(same.map((s) => getJson(`${SRC}data/s/${s.id}/h/${slug(item)}.json`)
      .then((h) => { const last = h[h.length - 1]; return {...s, price: last?.[1] || 0, n: last?.[2] || 0, t: last ? last[0] * 6e4 : 0}; })
      .catch(() => ({...s, price: 0, n: 0, t: 0}))));
    if (my !== token) return;
    const on = list.filter((x) => x.price > 0).sort((a, b) => a.price - b.price), off = list.length - on.length;
    if (!on.length) { rows.replaceChildren(); $('bline').replaceChildren(); note.textContent = `${item}: nessun server lo ha in vendita in questo momento.`; return; }
    const max = on[on.length - 1].price, min = on[0].price;
    // the 10 cheapest + your server (27 Nov 2026, unslop audit: 23 rows made the hero three times taller than its text); 'Mostra tutti' opens the rest
    const TOP = 10, hi = on.findIndex((x) => x.id === home), board = $('board');
    rows.replaceChildren(...on.map((x, k) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.dataset.r = k + 1; if (k >= TOP && x.id !== home) li.className = 'more';
      if (k >= TOP && x.id === home && k > TOP) li.classList.add('jump');
      a.href = `market.html?s=${x.id}&item=${encodeURIComponent(item)}`; if (x.id === home) a.setAttribute('aria-current', 'true');
      a.title = `Apri ${item} nel Market di ${x.name}`;
      const nm = Object.assign(document.createElement('span'), {className: 'bn', textContent: x.name});
      const bar = document.createElement('span'); bar.className = 'bbar'; bar.style.setProperty('--v', Math.max(2, x.price / max * 100).toFixed(1) + '%');
      const pr = Object.assign(document.createElement('span'), {className: 'bp', textContent: kinah(x.price)});
      const qt = Object.assign(document.createElement('span'), {className: 'bq', textContent: `${x.n.toLocaleString(LOCALE)} in vendita`});
      a.append(nm, bar, pr, qt); li.appendChild(a); return li;
    }));
    let tg = $('ball');
    if (!tg) { tg = Object.assign(document.createElement('button'), {id: 'ball', type: 'button', className: 'ball'}); rows.after(tg); tg.addEventListener('click', () => { board.classList.toggle('all'); tg.dataset.open = board.classList.contains('all') ? '1' : ''; tg.textContent = tg.dataset.open ? 'Mostra solo i primi 10' : tg.dataset.label; tg.setAttribute('aria-expanded', tg.dataset.open ? 'true' : 'false'); }); }
    tg.dataset.label = `Mostra tutti i ${on.length} server`; tg.hidden = on.length <= TOP + (hi >= TOP ? 1 : 0);
    tg.textContent = board.classList.contains('all') ? 'Mostra solo i primi 10' : tg.dataset.label; tg.setAttribute('aria-expanded', board.classList.contains('all') ? 'true' : 'false');
    drawLine(on, min, max);
    const spread = min > 0 ? Math.round((max / min - 1) * 100) : 0;
    note.textContent = `${item}: da ${kinah(min)} a ${kinah(max)} Kinah${spread ? ` (il più caro costa il ${spread}% in più)` : ''}.${off ? ` Non in vendita su ${off} server.` : ''}`;
  }
  // the line (27 Nov 2026 rework): every server as a point on one Kinah scale, cheapest in aether cyan, yours as a gold ring; the list below is the accessible version
  function drawLine(on, min, max) {
    const box = $('bline'), span = max - min || 1, at = (p) => max === min ? 50 : (p - min) / span * 100;
    const axis = Object.assign(document.createElement('span'), {className: 'axis'});
    const thr = 100 * 12 / Math.max(240, $('board').clientWidth || 1000);   // two points closer than ~12 px stack instead of overlapping
    const lanes = [];   // last position used on each level: a point goes on the lowest level where it doesn't touch its neighbour
    const pts = on.map((x, k) => {
      const pos = at(x.price); let stack = lanes.findIndex((l) => pos - l >= thr); if (stack < 0) stack = lanes.length; lanes[stack] = pos;
      const d = Object.assign(document.createElement('span'), {className: 'pt' + (k === 0 ? ' lo' : '') + (x.id === home ? ' me' : '')});
      d.style.left = pos + '%'; d.style.setProperty('--i', k); if (stack) d.style.setProperty('--dy', `${-stack * 9}px`);
      return d;
    });
    const tag = (cls, x, pos) => {
      const t = Object.assign(document.createElement('span'), {className: 'tag ' + cls}); t.style.left = pos + '%';
      t.append(Object.assign(document.createElement('b'), {textContent: kinah(x.price)}), document.createTextNode(x.name)); return t;
    };
    const lo = on[0], hi = on[on.length - 1], me = on.find((x) => x.id === home), tags = [tag('lo start', lo, 0)];
    if (hi !== lo) tags.push(tag('end', hi, 100));
    if (me && me !== lo && me !== hi) { const p = at(me.price); tags.push(tag('me up' + (p < 12 ? ' start' : p > 88 ? ' end' : ''), me, p)); }
    box.replaceChildren(axis, ...pts, ...tags);
  }
  async function load() {
    paintHome();
    try {
      const sum = await getJson(`${SRC}data/s/${home}/summary.json`);
      const rows = Object.entries(sum);
      names = rows.map(([n]) => n).sort((a, b) => a.localeCompare(b));
      $('bitems').replaceChildren(...names.map((n) => Object.assign(document.createElement('option'), {value: n})));
      // start from something everybody trades: the most liquid material on sale
      const start = lsGet('aion-it-compare') && sum[lsGet('aion-it-compare')] ? lsGet('aion-it-compare')
        : (rows.filter(([, r]) => r.p > 0 && /Material/.test(r.c)).sort((a, b) => (b[1].d || 0) - (a[1].d || 0))[0] || rows.find(([, r]) => r.p > 0) || rows[0])[0];
      $('bq').value = start; compare(start);
    } catch (e) { $('bnote').textContent = 'Non riesco a caricare i prezzi in questo momento. Riprova tra qualche minuto.'; }
  }
  $('bq').addEventListener('change', () => { const v = $('bq').value.trim(), hit = names.find((n) => n.toLowerCase() === v.toLowerCase()); if (hit) { lsSet('aion-it-compare', hit); compare(hit); } else if (v) $('bnote').textContent = 'Scegli un oggetto dai suggerimenti: il nome deve essere quello del gioco.'; });
  $('bq').addEventListener('focus', () => $('bq').select());
  sel.addEventListener('change', () => { home = +sel.value; load(); });
  load(); countVisit(home);
})();
