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
    const my = ++token, rows = $('brows'), note = $('bnote'), hs = servers.find((s) => s.id === home) || {};
    const fac = hs.faction || 'Asmodian', same = servers.filter((s) => (s.faction || 'Asmodian') === fac);   // one faction can't buy on the other's market
    note.textContent = `Leggo il prezzo di ${item} sui server ${fac === 'Elyos' ? 'Elyos' : 'Asmodiani'}…`;
    const list = await Promise.all(same.map((s) => getJson(`${SRC}data/s/${s.id}/h/${slug(item)}.json`)
      .then((h) => { const last = h[h.length - 1]; return {...s, price: last?.[1] || 0, n: last?.[2] || 0, t: last ? last[0] * 6e4 : 0}; })
      .catch(() => ({...s, price: 0, n: 0, t: 0}))));
    if (my !== token) return;
    const on = list.filter((x) => x.price > 0).sort((a, b) => a.price - b.price), off = list.length - on.length;
    if (!on.length) {
      rows.replaceChildren(); $('bline').replaceChildren(); $('bfigs').replaceChildren(); $('bsub').textContent = '';
      note.textContent = `${item}: nessun server lo ha in vendita in questo momento.`; return;
    }
    const max = on[on.length - 1].price, min = on[0].price;
    // the 10 cheapest + your server (27 Nov 2026, unslop audit: 23 rows made the page three times taller than its text); 'Mostra tutti' opens the rest
    const TOP = 10, hi = on.findIndex((x) => x.id === home), board = $('board');
    rows.replaceChildren(...on.map((x, k) => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.dataset.r = k + 1; if (k >= TOP && x.id !== home) li.className = 'more';
      if (k >= TOP && x.id === home && k > TOP) li.classList.add('jump');
      if (k === 0) li.classList.add('lo');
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
    const lo = on[0], me = on.find((x) => x.id === home), name = hs.name || 'Marchutan';
    drawFigs(lo, me, on[on.length - 1], name); drawLine(on, min, max);
    const pct = me && me !== lo ? Math.round((1 - lo.price / me.price) * 100) : 0, offs = off ? T(` Non è in vendita su ${off} server.`, ` Not on sale on ${off} servers.`) : '';
    note.textContent = (me === lo ? T(`${name} è il server più economico per questo oggetto.`, `${name} is the cheapest server for this item.`)
      : me ? T(`Su ${lo.name} lo paghi il ${pct}% in meno che su ${name}.`, `On ${lo.name} it costs ${pct}% less than on ${name}.`)
      : T(`Su ${name} non è in vendita in questo momento.`, `It isn't on sale on ${name} right now.`)) + offs;
    $('bsub').textContent = T(`${item}: prezzo più basso di oggi su ${on.length} server ${fac === 'Elyos' ? 'Elyos' : 'Asmodiani'}. Ogni Market è separato.`,
      `${item}: today's lowest price on ${on.length} ${fac === 'Elyos' ? 'Elyos' : 'Asmodian'} servers. Each server has its own Market.`);
  }
  // two figures above the line: your server (gold) and the cheapest one (green); if yours is the cheapest, the dearest one instead
  function drawFigs(lo, me, hi, name) {
    const fig = (cls, label, value) => {
      const d = Object.assign(document.createElement('div'), {className: 'fig ' + cls});
      d.append(Object.assign(document.createElement('span'), {textContent: label}), Object.assign(document.createElement('b'), {textContent: value}));
      return d;
    };
    const mine = fig('me', T(`Su ${name}`, `On ${name}`), me ? kinah(me.price) : T('non in vendita', 'not on sale'));
    if (!me) mine.classList.add('none');
    const other = me === lo ? fig('hi', T(`Su ${hi.name}, il più caro`, `On ${hi.name}, the highest`), kinah(hi.price))
      : fig('lo', T(`Su ${lo.name}, il più basso`, `On ${lo.name}, the lowest`), kinah(lo.price));
    $('bfigs').replaceChildren(mine, other);
  }
  // the line (rework 27 Nov 2026, second pass after the user's review: 'the idea is nice, the line isn't'): every server is a thin tick on one
  // Kinah scale, so close prices thicken into a darker band instead of piling up; the cheapest is green, yours gold and taller; round values below.
  function drawLine(on, min, max) {
    const box = $('bline');
    const n = $('probe').clientWidth < 460 ? 3 : 5, step = (() => { const raw = (max - min) / n || max / n || 1, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; })();
    const lo0 = Math.floor(min / step) * step, hi0 = Math.max(Math.ceil(max / step) * step, lo0 + step), at = (p) => (p - lo0) / (hi0 - lo0) * 100;
    const track = Object.assign(document.createElement('div'), {className: 'track'});
    on.forEach((x, k) => {
      const t = Object.assign(document.createElement('span'), {className: 'tk' + (k === 0 ? ' lo' : '') + (x.id === home ? ' me' : '')});
      t.style.left = at(x.price) + '%'; t.title = `${x.name}: ${kinah(x.price)}`; track.appendChild(t);
    });
    // yours last, so it is drawn over its neighbours
    const mine = track.querySelector('.tk.me'); if (mine) track.appendChild(mine);
    const scale = Object.assign(document.createElement('div'), {className: 'scale'});
    for (let v = lo0; v <= hi0 + step / 2; v += step) {
      const l = Object.assign(document.createElement('span'), {textContent: kinah(v)}); l.style.left = at(v) + '%';
      if (v === lo0) l.className = 'first'; else if (v + step > hi0 + step / 2) l.className = 'last';
      scale.appendChild(l);
    }
    box.replaceChildren(track, scale);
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
