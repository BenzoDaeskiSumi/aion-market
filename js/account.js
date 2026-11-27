/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Aion 2 Market — the Market's part of the Discord login: favourites, server and price alerts in the user's profile. Classic script (shared globals).
   27 Nov 2026: the login itself (client, account row, logout, deletion, sync) moved to js/auth.js, which every page loads; this file only reacts to it. */
let sb = null, USER = null, saveTimer = null, profileReady = false;
function saveProfile() {
  if (!sb || !USER || !profileReady) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => sb.from('profiles').upsert({id: USER.id, server_id: SERVER, favorites: [...FAVS], updated_at: new Date().toISOString()}), 600);
}
async function loadProfile() {
  profileReady = false;
  const m = USER.user_metadata || {};
  const {data, error} = await sb.from('profiles').select('server_id,favorites,alerts').eq('id', USER.id).maybeSingle();
  if (error) { console.warn('profile', error.message); return; }
  if (data) {
    (data.favorites || []).forEach((f) => FAVS.add(f));
    ALERTS = Array.isArray(data.alerts) ? data.alerts : [];          // keep favourites added before logging in
    if (!lsGet('aion-server') && data.server_id && data.server_id !== SERVER && [...srvSel.options].some((o) => +o.value === data.server_id)) {
      SERVER = data.server_id; srvSel.value = String(SERVER); store.set('aion-server', String(SERVER)); await loadServer();
    }
  }
  store.set('aion-favs', JSON.stringify([...FAVS]));
  await sb.from('profiles').upsert({id: USER.id, discord_name: m.full_name || m.name || null, server_id: SERVER, favorites: [...FAVS], updated_at: new Date().toISOString()});
  profileReady = true; paintFav(); drawTable(); drawChart();
}
AUTH.on((ev, a) => {
  sb = a.sb; const was = USER?.id; USER = a.user;
  if (ev === 'login' && USER && USER.id !== was) setTimeout(loadProfile, 0);
  if (ev === 'deleted') { FAVS.clear(); ALERTS = []; store.set('aion-favs', '[]'); paintFav(); drawTable(); }
  if (ev === 'logout') { profileReady = false; ALERTS = []; }
  if (ev === 'data') {                         // owned ingredients came from the account
    try { OWNED = JSON.parse(localStorage.getItem(OWN_KEY)) || {}; } catch (e) {}
    if (VIEW === 'craft') { drawCraft(); if (pickedCraft) drawCraftDetail(); }
  }
  if (ITEMS.length) drawChart();
});
