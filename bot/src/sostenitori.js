/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Italian community #💎・sostenitori (28 Nov 2026, the user asked: thank whoever boosts the server or supports him on Ko-fi, automatically, with a list).
//  * Boosts: once an hour Mauro reads the member list (it has the members intent); a premium_since not seen before = a new booster -> thank-you message
//    (the booster is pinged) + list updated. First run = baseline only (the list is posted, nobody is thanked twice). KV sup:boost {uid: premium_since}.
//  * Ko-fi: webhook POST /kofi (Ko-fi -> Settings -> API -> Webhook URL = https://aion-market-bot.aion2-market.workers.dev/kofi). Ko-fi sends a form field
//    'data' = JSON {verification_token, type Donation|Subscription|Commission|Shop Order, is_public, from_name, message, kofi_transaction_id,
//    is_subscription_payment, is_first_subscription_payment, tier_name, amount, currency, email}; the token is checked against the Worker secret KOFI_TOKEN
//    (repo secret, put by bot.yml). Kept: ONLY the public name, the date and how many times (KV sup:kofi [{n, t, c}]); private supports are thanked
//    anonymously and only counted (sup:anon). Email and amounts are never stored or shown. Monthly renewals update the list without a new message.
//    Ko-fi's 'Send a test' (transaction id of zeros) is answered in 🧹・log only. Retries are ignored (KV sup:tx = last transaction ids).
//  * The list = ONE Mauro message in the channel (KV sup:msg = message id), edited after every change; re-posted only if it was deleted (404).
const G = '1553398446524731435', KOFI = 'https://ko-fi.com/benzodaeskisumi', COLOR = 0xc93a37;
const api = (env, method, path, body) => fetch(`https://discord.com/api/v10${path}`, {method,
  headers: {Authorization: `Bot ${env.DISCORD_TOKEN}`, 'Content-Type': 'application/json', 'X-Audit-Log-Reason': 'Sostenitori'}, body: body ? JSON.stringify(body) : undefined});
const json = async (env, m, p, b) => { const r = await api(env, m, p, b); return r.ok ? r.json().catch(() => null) : null; };
const put = async (env, k, v) => { try { if ((await env.USERS.get(k)) !== v) await env.USERS.put(k, v); } catch (e) {} };
const ts = (d) => Math.floor(Date.parse(d) / 1000);
const clean = (s, n) => String(s || '').replace(/@(everyone|here)/gi, '@​$1').replace(/<@[!&]?\d+>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// 28 Nov night (the user: 'poco carino', 'non mi piace il link sotto'): thank-you = a warm embed with a banner in the server's style
// (img/discord/ita/grazie-kofi.png / grazie-boost.png on main, served from aion2italia.com/img/discord/), NO link button (the Ko-fi link stays only on the list).
const IMG = 'https://aion2italia.com/img/discord/', FOOT = {text: 'Community italiana di Aion 2 · aion2italia.com'};
function kofiThanks(name, what, msg) {
  return {allowed_mentions: {parse: []}, embeds: [{color: 0xc9a227, title: name ? `☕ Grazie di cuore, ${name}!` : '☕ Grazie di cuore!',
    description: `${name ? `**${name}**` : 'Un sostenitore anonimo'} ${what} alla community su Ko-fi.\nOgni caffè aiuta a tenere acceso il sito, i bot e tutto quello che costruiamo insieme. 💛${msg ? `\n\n💬 *“${msg}”*` : ''}`,
    image: {url: IMG + 'grazie-kofi.png'}, footer: FOOT, timestamp: new Date().toISOString()}], components: []};
}
function boostThanks(u, count) {
  return {content: `<@${u}>`, allowed_mentions: {users: [u]}, embeds: [{color: 0xe58cf2, title: '💎 Grazie per il boost!',
    description: `<@${u}> ha appena potenziato il server${count ? `: ora siamo a **${count} boost**` : ''}. 💜\nGrazie a te tutta la community ha più emoji, un audio migliore e altre comodità.`,
    image: {url: IMG + 'grazie-boost.png'}, footer: FOOT, timestamp: new Date().toISOString()}], components: []};
}

async function channel(env, suffix) {
  const chs = await json(env, 'GET', `/guilds/${G}/channels`) || [];
  return chs.find((c) => c.type === 0 && c.name.endsWith(suffix))?.id || null;
}

function listMessage(boost, kofi, anon) {
  const b = Object.entries(boost).sort((x, y) => Date.parse(x[1]) - Date.parse(y[1]));
  const k = [...kofi].sort((x, y) => y.t - x.t);
  const kl = k.slice(0, 40).map((s) => `**${s.n}**${s.c > 1 ? ` ×${s.c}` : ''} · <t:${Math.floor(s.t / 1000)}:D>`);
  if (k.length > 40) kl.push(`…e altri ${k.length - 40}`);
  if (anon) kl.push(`e ${anon} ${anon === 1 ? 'sostenitore anonimo' : 'sostenitori anonimi'} 💜`);
  return {allowed_mentions: {parse: []}, embeds: [
    {color: 0xf47fff, title: '💎 Chi sta boostando il server', description: b.length ? b.map(([u, d]) => `<@${u}> · dal <t:${ts(d)}:D>`).join('\n') : 'Ancora nessuno.'},
    {color: COLOR, title: '☕ Sostenitori su Ko-fi', description: kl.length ? kl.join('\n') : `Ancora nessuno: puoi essere il primo, da [ko-fi.com/benzodaeskisumi](${KOFI}).`,
      footer: {text: 'Grazie di cuore: tenete in piedi il sito, i bot e la community · aion2italia.com'}}],
    components: [{type: 1, components: [{type: 2, style: 5, label: 'Sostieni su Ko-fi', emoji: {name: '☕'}, url: KOFI}]}]};
}

async function drawList(env, ch) {
  const boost = JSON.parse(await env.USERS.get('sup:boost') || '{}'), kofi = JSON.parse(await env.USERS.get('sup:kofi') || '[]'), anon = +(await env.USERS.get('sup:anon') || 0);
  const msg = listMessage(boost, kofi, anon), id = await env.USERS.get('sup:msg');
  if (id) { const r = await api(env, 'PATCH', `/channels/${ch}/messages/${id}`, msg); if (r.ok || r.status !== 404) return; }
  const m = await json(env, 'POST', `/channels/${ch}/messages`, msg);
  if (m) await env.USERS.put('sup:msg', m.id);
}

// cron (hourly, and at once when the list was never posted): new boosters thanked, list kept up to date
export async function supportersTick(env, force = false) {
  const first = !(await env.USERS.get('sup:msg'));
  if (!force && !first && new Date().getUTCMinutes() >= 15) return 'not this run';
  const ch = await channel(env, '・sostenitori'); if (!ch) return 'no channel';
  const members = await json(env, 'GET', `/guilds/${G}/members?limit=1000`) || [];
  if (!members.length) return 'no member list';
  const now = Object.fromEntries(members.filter((m) => m.premium_since && !m.user?.bot).map((m) => [m.user.id, m.premium_since]));
  const raw = await env.USERS.get('sup:boost');
  const seen = raw === null ? null : JSON.parse(raw);
  const fresh = seen ? Object.keys(now).filter((u) => seen[u] !== now[u]) : [];
  const count = fresh.length ? (await json(env, 'GET', `/guilds/${G}`))?.premium_subscription_count : 0;
  for (const u of fresh) await api(env, 'POST', `/channels/${ch}/messages`, boostThanks(u, count));
  const changed = raw === null || fresh.length || Object.keys(seen).some((u) => !now[u]);
  if (changed) await put(env, 'sup:boost', JSON.stringify(now));
  if (changed || first) await drawList(env, ch);
  return `boosters ${Object.keys(now).length}, new ${fresh.length}${raw === null ? ' (baseline)' : ''}`;
}

// Supports made before the webhook existed (Ko-fi has no API for past payments): added by hand through Discord setup mode 'kofi-add'
// -> GET /kofi-add?k=<sha256(DISCORD_TOKEN)[:16]>&name=<Ko-fi name>&pub=1|0&thank=1|0 (same path as a real support; thank=0 = only the list).
export async function kofiAdd(url, env) {
  const k = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.DISCORD_TOKEN)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (url.searchParams.get('k') !== k) return new Response('no', {status: 403});
  const name = clean(url.searchParams.get('name'), 40), pub = url.searchParams.get('pub') !== '0';
  if (pub && !name) return new Response('name missing', {status: 400});
  await kofiPost(env, {type: 'Donation', from_name: name, is_public: pub, kofi_transaction_id: 'manual-' + Date.now(), quiet: url.searchParams.get('thank') === '0'});
  return Response.json({ok: true, list: JSON.parse(await env.USERS.get('sup:kofi') || '[]').length, anon: +(await env.USERS.get('sup:anon') || 0)});
}

// Ko-fi webhook
export async function kofiHook(req, env, ctx) {
  if (!env.KOFI_TOKEN) return new Response('not configured', {status: 503});
  let d;
  try { d = JSON.parse((await req.formData()).get('data') || 'null'); } catch (e) { d = null; }
  if (!d || d.verification_token !== env.KOFI_TOKEN) return new Response('bad token', {status: 401});
  ctx.waitUntil(kofiPost(env, d).catch((e) => put(env, 'kofi_err', String(e?.message || e).slice(0, 300))));
  return new Response('ok');
}

async function kofiPost(env, d) {
  const tx = String(d.kofi_transaction_id || d.message_id || '');
  if (/^[0-]+-1111-2222-3333-4444/.test(tx) || /^0{8}-/.test(tx)) {           // Ko-fi's 'Send a test'
    const log = await channel(env, '・log');
    if (log) await api(env, 'POST', `/channels/${log}/messages`, {allowed_mentions: {parse: []}, content: `☕ Prova del collegamento Ko-fi ricevuta (${clean(d.type, 30)} da "${clean(d.from_name, 40)}"): funziona. Le donazioni vere compariranno in #💎・sostenitori.`});
    return;
  }
  const done = JSON.parse(await env.USERS.get('sup:tx') || '[]');
  if (tx && done.includes(tx)) return;                                       // Ko-fi retried
  if (tx) await env.USERS.put('sup:tx', JSON.stringify([tx, ...done].slice(0, 200)));
  const ch = await channel(env, '・sostenitori'); if (!ch) return;
  const pub = d.is_public !== false && clean(d.from_name, 40), renewal = d.is_subscription_payment && !d.is_first_subscription_payment;
  if (pub) {
    const kofi = JSON.parse(await env.USERS.get('sup:kofi') || '[]'), key = pub.toLowerCase(), s = kofi.find((x) => x.n.toLowerCase() === key);
    if (s) { s.c = (s.c || 1) + 1; s.t = Date.now(); } else kofi.push({n: pub, t: Date.now(), c: 1});
    await env.USERS.put('sup:kofi', JSON.stringify(kofi));
  } else await env.USERS.put('sup:anon', String(+(await env.USERS.get('sup:anon') || 0) + 1));
  if (!renewal && !d.quiet) {
    const what = d.type === 'Subscription' ? `è diventato membro${d.tier_name ? ` (**${clean(d.tier_name, 40)}**)` : ''}` : d.type === 'Shop Order' ? 'ha fatto un acquisto' : 'ha offerto un caffè';
    await api(env, 'POST', `/channels/${ch}/messages`, kofiThanks(pub || '', what, pub && d.is_public !== false ? clean(d.message, 300) : ''));
  }
  await drawList(env, ch);
}

// GET /sostenitori?restyle=1: Mauro's thank-you messages already posted get the current look (old ones had a plain text/embed and a link button)
export async function restyle(env) {
  const ch = await channel(env, '・sostenitori'); if (!ch) return 'no channel';
  const me = (await json(env, 'GET', '/users/@me'))?.id, msgs = await json(env, 'GET', `/channels/${ch}/messages?limit=50`) || [];
  let n = 0;
  for (const m of msgs) {
    if (m.author?.id !== me || m.id === await env.USERS.get('sup:msg')) continue;
    const e = m.embeds?.[0], t = e?.title || '';
    const boost = (m.content || '').match(/^💎 Grazie <@(\d+)> per il boost/);
    if (boost) { await api(env, 'PATCH', `/channels/${ch}/messages/${m.id}`, boostThanks(boost[1], 0)); n++; continue; }
    if (!t.startsWith('☕ Grazie') || e.image) continue;
    const name = (t.match(/^☕ Grazie (?:di cuore, )?(.+)!$/) || [])[1] || '', d = e.description || '';
    const what = (d.match(/(ha offerto un caffè|è diventato membro(?: \(\*\*[^*]+\*\*\))?|ha fatto un acquisto)/) || [])[1] || 'ha offerto un caffè';
    const msg = (d.match(/^> (.+)$/m) || [])[1] || '';
    await api(env, 'PATCH', `/channels/${ch}/messages/${m.id}`, kofiThanks(name, what, msg)); n++;
  }
  return `restyled ${n}`;
}
