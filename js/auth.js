/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Discord login on every page (27 Nov 2026, the user asked: extra features for logged-in users). Loaded right after js/i18n.js.
   - supabase-js is loaded only when needed (a saved session, the login callback, or a click on 'Accedi'): visitors without an account download nothing.
     On aion2italia.com it is the self-hosted copy that 'Publish site' writes for market.html (scripts/selfhost.py names it like LIB below).
   - The account row in the settings panel (#acct): login, name, logout, account deletion, the verified character, the two Discord DM choices.
   - Sync: localStorage keys matching SYNC are copied into profiles.data.ls {key: {v, t}} (newest wins per key) so Daevanion builds, calculator
     simulations, owned ingredients and map progress follow the account on PC and phone. Local changes are noticed by a light poll (5 s) and on pagehide.
   - AUTH.member = the character verified on the Discord (Alberto writes it, my_member()); AUTH.progress() = its daily CP / Gear Score (my_progress()).
   - Listeners: AUTH.on((ev) => …) with ev = 'login' | 'logout' | 'deleted' | 'data' (synced keys changed here) | 'member'.
   SQL: bot/supabase.sql on main (27 Nov block). Without it the login and the old features still work; the extras simply stay empty. */
const AUTH = (() => {
  const SB_URL = 'https://xmtenkcpocwwqcpfhkgr.supabase.co';
  const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtdGVua2Nwb2N3d3FjcGZoa2dyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5NTkxNTcsImV4cCI6MjEwNzUzNTE1N30.OyMn5OjdXWPf38L5qPDGePKOk1eFmsPJY8Dr4cYSnmk';
  const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  const LIB = ['localhost', '127.0.0.1'].includes(location.hostname) ? CDN : 'lib/@supabase_supabase-js@2.45.4_dist_umd_supabase.js';
  const TOKEN = 'sb-xmtenkcpocwwqcpfhkgr-auth-token';
  const SYNC = /^(dvf3\.(saves|cls|cfg\.|mine\.|plan\.)|aion-owned$|aion-calc-sim:|aion-calc-real:|aion-map-found$)/;
  const STAMPS = 'aion-sync-t';
  const api = {sb: null, user: null, data: null, member: undefined, ready: null, on, login, logout, progress, setFlag};
  const fns = new Set();
  function on(f) { fns.add(f); }
  const emit = (ev) => fns.forEach((f) => { try { f(ev, api); } catch (e) { console.warn(e); } });
  const stamps = () => { try { return JSON.parse(localStorage.getItem(STAMPS) || '{}'); } catch (e) { return {}; } };
  const lsKeys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (SYNC.test(k)) out.push(k); } } catch (e) {} return out; };

  function lib() {
    if (window.supabase) return Promise.resolve();
    return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  }
  let initP = null;
  function init() {
    initP = initP || lib().then(() => {
      api.sb = window.supabase.createClient(SB_URL, SB_KEY);
      api.sb.auth.onAuthStateChange((ev, session) => {
        const was = api.user?.id; api.user = session?.user || null; paint();
        if (api.user && api.user.id !== was) setTimeout(afterLogin, 0);
        if (!api.user && was) { api.data = null; api.member = undefined; stopPoll(); emit('logout'); }
      });
    });
    return initP;
  }
  // a saved session or the OAuth callback: load the client now; otherwise wait for a click
  const want = () => { try { return !!localStorage.getItem(TOKEN); } catch (e) { return false; } };
  api.ready = (window.supabase || want() || /access_token=|error_description=/.test(location.hash)) ? init().catch(() => {}) : Promise.resolve();

  async function login() {
    try { await init(); } catch (e) { paintErr(T('Non riesco a caricare il login. Riprova tra poco.', "Couldn't load the login. Try again shortly.")); return; }
    try { sessionStorage.setItem('aion-login-back', location.pathname + location.search); } catch (e) {}
    api.sb.auth.signInWithOAuth({provider: 'discord', options: {redirectTo: location.origin + location.pathname}});
  }
  async function logout() { if (api.sb) await api.sb.auth.signOut(); }

  // ---------- after login: back to the page that asked, profile data, synced keys, verified character ----------
  async function afterLogin() {
    try { const back = sessionStorage.getItem('aion-login-back'); sessionStorage.removeItem('aion-login-back');
      if (back && back !== location.pathname + location.search && /^\/[\w./?=&%:-]*$/.test(back)) { location.replace(back); return; } } catch (e) {}
    if (/access_token=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    const [p, m] = await Promise.all([
      api.sb.from('profiles').select('data').eq('id', api.user.id).maybeSingle().then((r) => (r.error ? null : r.data || {})),
      api.sb.rpc('my_member').then((r) => (r.error ? undefined : (r.data || [])[0] || null)),   // undefined = not available yet (SQL not run)
    ]);
    api.data = p ? (p.data || {}) : null;               // null = no data column yet (SQL not run): nothing is synced
    api.member = m;
    useServer(m);                                       // before 'login': the Market then keeps it instead of the profile's default
    emit('login');
    if (api.data) merge();
    paint(); emit('member');
  }
  // a device that never picked a server gets the verified character's (Market ids = NCSOFT server id + 10000)
  function useServer(m) {
    if (!m || lsGet('aion-server')) return;
    const id = String(+m.server + 10000), sel = document.getElementById('server');
    if (!sel) return;
    const apply = () => { if (![...sel.options].some((o) => o.value === id)) return; sel.value = id; lsSet('aion-server', id); sel.dispatchEvent(new Event('change')); sel.dispatchEvent(new Event('paint')); };
    if (sel.options.length > 1) apply(); else SERVERS_READY.then(() => setTimeout(apply, 0));
  }
  function merge() {
    const remote = api.data.ls || {}, st = stamps(), changed = [];
    let push = false;
    for (const k of new Set([...Object.keys(remote), ...lsKeys()])) {
      if (!SYNC.test(k)) continue;
      const lv = localStorage.getItem(k), lt = st[k] || 0, r = remote[k];
      if (r && r.t > lt && r.v !== lv) { r.v == null ? localStorage.removeItem(k) : localStorage.setItem(k, r.v); st[k] = r.t; changed.push(k); }
      else if (lv !== (r ? r.v : null) && lv != null) { remote[k] = {v: lv, t: lt || Date.now()}; push = true; }
    }
    api.data.ls = remote;
    try { localStorage.setItem(STAMPS, JSON.stringify(st)); } catch (e) {}
    snap = current();
    if (push) upload();
    if (changed.length) emit('data');
    startPoll();
  }
  // ---------- noticing local changes (the tools write localStorage themselves) ----------
  let snap = {}, timer = null, upTimer = null;
  const current = () => Object.fromEntries(lsKeys().map((k) => [k, localStorage.getItem(k)]));
  function check() {
    if (!api.user || !api.data) return;
    const now = current(), st = stamps(), t = Date.now();
    let dirty = false;
    for (const k of new Set([...Object.keys(now), ...Object.keys(snap)])) {
      if (now[k] === snap[k]) continue;
      st[k] = t; api.data.ls[k] = {v: now[k] ?? null, t}; dirty = true;
    }
    if (!dirty) return;
    snap = now;
    try { localStorage.setItem(STAMPS, JSON.stringify(st)); } catch (e) {}
    clearTimeout(upTimer); upTimer = setTimeout(upload, 1500);
  }
  function upload() {
    if (!api.user || !api.data) return;
    api.sb.from('profiles').upsert({id: api.user.id, discord_name: name(), data: api.data, updated_at: new Date().toISOString()}).then((r) => { if (r.error) console.warn('sync', r.error.message); });
  }
  function startPoll() { stopPoll(); timer = setInterval(check, 5000); }
  function stopPoll() { clearInterval(timer); timer = null; }
  addEventListener('pagehide', () => { check(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) check(); });

  const name = () => { const m = api.user?.user_metadata || {}; return m.full_name || m.name || null; };
  async function setFlag(k, v) {
    if (!api.user || !api.data) return false;
    api.data[k] = v;
    const r = await api.sb.from('profiles').upsert({id: api.user.id, discord_name: name(), data: api.data, updated_at: new Date().toISOString()});
    return !r.error;
  }
  async function progress() {
    if (!api.sb || !api.user) return [];
    const r = await api.sb.rpc('my_progress');
    return r.error ? [] : r.data || [];
  }

  // ---------- the account row in the settings panel ----------
  const DC = '<svg class="dc" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.5 0L8.7 3a19.5 19.5 0 0 0-4.9 1.5C.7 9.1-.2 13.6.3 18a19.7 19.7 0 0 0 6 3l1.3-2.1a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 11.8 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.6 19.6 0 0 0 6-3c.5-5.1-.8-9.6-3.5-13.6ZM8.5 15.3c-1.2 0-2.1-1-2.1-2.3s.9-2.3 2.1-2.3 2.2 1 2.1 2.3c0 1.2-.9 2.3-2.1 2.3Zm7 0c-1.2 0-2.1-1-2.1-2.3s.9-2.3 2.1-2.3 2.2 1 2.1 2.3c0 1.2-.9 2.3-2.1 2.3Z"/></svg>';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function paintErr(t) { const box = document.getElementById('acct'); if (box) box.replaceChildren(el('span', 'err', t)); }
  function paint() {
    const box = document.getElementById('acct'); if (!box) return;
    box.replaceChildren();
    if (!api.user) {
      const b = el('button'); b.type = 'button'; b.className = 'dcbtn'; b.innerHTML = DC + `<span>${T('Accedi con Discord', 'Log in with Discord')}</span>`;
      b.addEventListener('click', login);
      box.append(b, el('p', 'acctnote', T('Con il login ritrovi preferiti, build e simulazioni su PC e telefono, e il sito riconosce il personaggio che hai verificato sul Discord.',
        'Log in to keep favourites, builds and simulations on PC and phone, and the site recognises the character you verified on the Discord.')));
      return;
    }
    const m = api.user.user_metadata || {}, who = el('div', 'who');
    if (m.avatar_url) { const img = el('img'); img.src = m.avatar_url; img.alt = ''; who.append(img); }
    who.append(el('span', null, m.full_name || m.name || m.user_name || 'Account'));
    const out = el('button', 'out', T('Esci', 'Log out')); out.type = 'button'; out.addEventListener('click', logout);
    // delete the account and everything saved with it (GDPR): two clicks, the second within 5 seconds
    const del = el('button', 'out del', T('Elimina account', 'Delete account')); del.type = 'button';
    del.title = T('Elimina il tuo account e i dati salvati (preferiti, server, avvisi, build e simulazioni)', 'Delete your account and what it saved (favourites, server, alerts, builds and simulations)');
    del.addEventListener('click', async () => {
      if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = T('Sicuro? Clicca di nuovo', 'Sure? Click again'); setTimeout(() => { delete del.dataset.armed; del.textContent = T('Elimina account', 'Delete account'); }, 5000); return; }
      del.disabled = true;
      const {error} = await api.sb.rpc('delete_my_account');
      if (error) { del.textContent = T('Errore, riprova', 'Error, try again'); del.disabled = false; return; }
      emit('deleted'); await api.sb.auth.signOut();
    });
    who.append(out, del); box.append(who);
    if (api.member) {
      const c = api.member, mc = el('p', 'acctchar');
      const a = el('a', null, c.name); a.href = `calcolatore.html?ch=${c.server}:${encodeURIComponent(c.char_id)}`;
      mc.append(document.createTextNode(T('Il tuo personaggio: ', 'Your character: ')), a, document.createTextNode(` · ${c.cls || ''}`));
      box.append(mc);
    } else if (api.member === null) box.append(el('p', 'acctnote', T('Nessun personaggio verificato: fai /verifica sul Discord della community e il sito lo riconosce.',
      'No verified character: run /verifica on the community Discord and the site will recognise it.')));
    if (api.data) {
      const flag = (k, label) => {
        const l = el('label', 'acctflag'), c = el('input'); c.type = 'checkbox'; c.checked = !!api.data[k];
        c.addEventListener('change', async () => { c.disabled = true; const ok = await setFlag(k, c.checked); if (!ok) c.checked = !c.checked; c.disabled = false; });
        l.append(c, el('span', null, label)); return l;
      };
      box.append(flag('dm', T('Avvisi di prezzo in privato su Discord', 'Price alerts as Discord DMs')), flag('digest', T('Riepilogo serale dei preferiti in privato', 'Evening digest of my favourites by DM')),
        el('p', 'acctnote', T('Mauro scrive in privato solo se sei nel server Discord della community e accetti i messaggi diretti dai membri.',
          'Mauro can DM you only if you are in the community Discord and accept direct messages from members.')));
    }
  }
  // Discord / Supabase sent the user back with an error: say so instead of silently showing the logged-out page
  (() => {
    const q = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
    const err = q.get('error_description') || q.get('error');
    if (!err) return;
    const box = el('div', 'loginerr', T('Accesso con Discord non riuscito: ', 'Discord login failed: ') + err.replace(/\+/g, ' ')); box.setAttribute('role', 'alert');
    document.body.prepend(box); setTimeout(() => box.remove(), 15000);
    history.replaceState(null, '', location.pathname);
  })();
  paint();
  return api;
})();
