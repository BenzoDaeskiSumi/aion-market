/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Community page: each bot's command list comes from data/commands.json, which the original repo writes on every deploy straight from the
   bots' own command definitions (scripts/commands.mjs <- bot/commands.mjs, ita/commands.mjs). So the page always lists the commands the bots
   really have, in Italian or English; the static lists in the HTML are only the fallback when the file can't be read. Classic script after js/i18n.js. */
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const txt = (c) => (LANG === 'en' ? c.en || c.it : c.it || c.en);
  const row = (c) => {
    const d = el('div'), dd = el('dd', null, txt(c));
    const dt = el('dt', null, '/' + c.name); dt.translate = false;      // command names are typed as they are
    d.append(dt, dd);
    if (c.sub?.length) { const sm = el('small', 'subs', c.sub.map((x) => x.name).join(' · ')); sm.translate = false; dd.append(sm); }
    return d;
  };
  getJson(SRC + 'data/commands.json').then((data) => {
    let n = 0;
    document.querySelectorAll('dl.cmds[data-bot]').forEach((dl) => {
      const list = data.bots?.[dl.dataset.bot]; if (!list?.length) return;
      const open = list.filter((c) => !c.staff), staff = list.filter((c) => c.staff);
      dl.replaceChildren(...open.map(row)); dl.hidden = !open.length;
      dl.parentElement.querySelector('.staffcmds')?.remove();
      if (staff.length) {        // staff-only commands folded under the list (a sibling of the <dl>, in the card's text column)
        const det = el('details', 'staffcmds'), sum = el('summary', null, T(`Comandi dello staff (${staff.length})`, `Staff commands (${staff.length})`));
        const inner = el('dl', 'cmds'); inner.append(...staff.map(row)); det.append(sum, inner);
        if (!open.length) det.open = true;
        dl.after(det);
      }
      n += list.length;
    });
    const note = document.getElementById('cmdnote');
    if (note && n) {
      const when = new Date(data.updated.replace('Z', ':00Z'));
      note.textContent = T(`Elenco dei comandi letto dal codice dei bot: ${n} comandi, aggiornato il ${when.toLocaleDateString(LOCALE)}.`,
        `Command list read from the bots' code: ${n} commands, updated ${when.toLocaleDateString(LOCALE)}.`);
      note.hidden = false;
    }
  }).catch(() => {});
})();
