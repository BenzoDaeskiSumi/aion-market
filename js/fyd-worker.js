/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Board Daevanion: runs the optimiser off the page thread. Same query string as the page's own fyd-core.js link, so a deploy never mixes versions. */
importScripts('fyd-core.js' + self.location.search);
self.onmessage = (e) => {
  const m = FYDCore.buildModel(e.data.data);
  m.boards.forEach((B) => { B.unlocked = true; B.nodes.forEach((n) => { n.open = n.type === 1; }); });
  self.postMessage(FYDCore.optimize(m, e.data.opts));
};
