# Aion 2 Market tracker

Static GitHub Pages site: https://benzodaeskisumi.github.io/aion-market

Overview for a new model: docs/HANDOFF.md (architecture, how-to, Mauro, rules). This file is the detailed log.

## Old GitHub Pages site CLOSED (2 Dec 2026, the user asked: people still used it)
- index/market/map/guide/guida-spiritmaster/privacy/overlay/404.html on main are tiny redirect pages to https://aion2italia.com (same page; map -> mappa,
  overlay/404 -> home; ?s=&item=, ?v=craft|db, ?m= kept; ?v=deals dropped; ?lang=en unless the visitor's saved 'aion-lang' is 'it'). js/, css/ and the
  old tracker code stay in the repo but nothing links them. The DATA (data/, icons/, img/ ...) is still published by pages.yml: bots and aion2italia.com read it.

## Crafting: ingredients already owned (13 Nov 2026, the user asked; same js/craft.js on main and italia-site)
- Recipe detail (redesigned the same evening, the user asked for exact amounts): per ingredient a stepper '− have/q +' under the price (tap the count = all/none),
  localStorage 'aion-owned' {product: {'step|ingredient': pieces | true}} (old ticked-array format migrated); leftCost() = what one craft still costs (missing pieces only;
  crafted ingredients = their step's remaining / per); summary card '.owned' (Ti resta da spendere, green bar 'Hai già il x%', Azzera), row 'Ti manca' per step,
  steps whose product you fully have get .skip. For one craft: the cost with failures is not reduced. EN/ES/FR entries + patterns in js/i18n.js.
- Deploys stamp every local css/js link with ?v=<commit> (pages.yml, cloudflare.yml): aion2italia.com sends max-age 4 h for assets.

## #andamento-prezzi analysis (scripts/price_patterns.py)
- 13 Nov 2026 (the user asked): Wednesday 07:00-11:59 Rome (usual maintenance, MAINT) is left out of every number ('manut.' cells in the Excel, striped cells in the image);
  a day/band cell needs >= 3 usable hours (MIN_BAND_H), so Wednesday 'mattina' is empty. Price 0 (nothing on sale) now ends the previous price instead of being skipped by the 13 h fill.
  Weekly run moved to Wednesday 13:23 Rome (after maintenance).
  GitHub never ran that schedule (18 Nov): sync.yml (hourly, cron-job.org) now starts prezzi.yml on Wednesday from 13:00 Rome if it hasn't run since 12:00 (needs actions: write).
- Optional 3rd argument = server ids (e.g. `python3 scripts/price_patterns.py out data 12305` = Marchutan only; with 1-2 servers an item needs 3 weeks instead of 8 server-weeks).

## World Market (cross-server, opened in game 25 Nov 2026): NOT in the data yet (checked 27 Nov, the user asked)
- aion2.exchange's API (openapi 0.1.0, 19 paths) has only per-server markets: every endpoint takes ?server=<id>, /api/servers = 106 servers in 10 region x faction
  groups, no world/region market, unknown params (market=world, region=EU) are ignored. NCSOFT's web API has no market data. Re-check with Discord setup mode
  'worldprobe' (scripts/world_probe.py prints the API parameters and server list); the World Market has a 20% tax and 10 listings a day, Membership only.

## Elyos markets (19 Nov 2026, the user asked)
- sync.py syncs EU Asmodian AND Elyos servers (46; aion2.exchange has data for both); servers.json rows have 'faction' (Asmodian first), meta.json too; crafts.json only for Asmodian.
- pages.yml no longer publishes data/s/*/price_log.json (only the data branch, price_patterns, names_fr, backfill read it): the Pages site stays well under 1 GB.
- italia site: server picker grouped Asmodiani / Elyos, home comparison only across servers of the same faction. main site still Marchutan only.
- Mauro: footers show the server's faction (FAC from servers.json); the 'server' option choices stay Asmodian (Discord max 25). price_patterns.py = Asmodian only.
- Crafting recipes are the Asmodian ones (MetaBot.GG): on Elyos servers faction-specific item names may not match.
- 21 Nov: aion2.exchange answered many 503s, runs hit the 45-min timeout (nothing saved, watchdog fired). sync.py now: /health failures keep waiting,
  no crafts.json calls any more, time budget BUDGET = 33 min from start (remaining servers are skipped until the next run; Marchutan is among the first).

## Market movers + when to buy (22 Nov 2026, the user asked)
- scripts/discord/movers.py (workflow movers.yml, started once a day from 19:00 Rome by sync.yml): Mauro posts the 8 biggest rises and drops of the last 24 h on
  Marchutan (consumables + materials only; >= 5 listings, confidence alta/media, both prices within 2.5x of the 7-day mean 'a7' so troll listings stay out;
  'then' = median price 18-30 h ago from h/<slug>.json) in the Italian community #🔔・avvisi-prezzi (Italian), with a link button (MarchutanEU dropped 22 Nov).
- '🔔・avvisi-prezzi' (22 Nov, the user asked; 💰 MARKET, read-only): Mauro's price alerts (KV cfg:alert_channel, also the stale-data watchdog) + the daily movers.
- price_patterns.py also writes out/patterns.json (per item: 7 days x 4 bands % vs the week's mean, buy/sell cell, server-weeks); prezzi.yml commits it to main as
  data/patterns.json (dispatch with post=no to refresh it without posting on Discord). Item detail on both sites: '#when' panel 'Quando conviene comprare'
  (drawWhen in js/market.js: best/worst cell + 7x4 heatmap, green = cheaper; EN/ES/FR entries + one EN_RE/ES_RE/FR_RE pattern); italia hides it on Elyos servers.

## Gear calculator + Combat Power study (23 Nov 2026, the user asked: better than kisk.app, exact CP per stat roll)
- Page on aion2italia.com only (italia-site calcolatore.html, see its CLAUDE.md). Worker routes /char/full and /char/item (bot/src/index.js charApi).
- Official armory facts: /api/character/equipment/item?id&enchantLevel&characterId&serverId&slotPos&lang=en-US&region=eu gives mainStats (value + extra = enchant
  bonus), subStats, magicStoneStat, subSkills, set, sources; works for OTHER enchant levels too, but only with the character context (gameconst/item 404s).
  /api/character/daevanion/detail?...&boardId=<id> = nodes with effect texts. info.stat.statList = base + god stats only (with their % in statSecondList), NO final
  Attack/Crit totals. NCSOFT never published the CP formula (server side); KR table (Attack 1.25, Def 1, Crit .25, HP .05, 1% = 100) does NOT fit global data.
- Cross-section (scripts/cp/collect.py -> 'Combat Power sample', 450 chars) explains CP only to ~7% (hidden collections etc.): so CP weights are MEASURED from
  changes: scripts/cp/track.py follows a panel of 2,000 level-45 characters (kept by sha256(server:id), no ids/names stored; known ones first, new ones within the time budget) every 2 h (started by sync.yml),
  records CP change vs stat change (events.jsonl.gz on the 'cpdata' branch), scripts/cp/fit.py (robust least squares, multipliers from base/god %) ->
  data/cpweights.json on main (read by the page). Since 23 Nov snapshots also keep skc (skill levels per category; Daevanion "Skill +1" nodes are dropped from the stat features), active set bonuses (set:<name>:<degree>), gstone + skins (changes flagged, left out); the fit measures skill_active/passive/dp, exceed (breakthrough level) and set tiers; title swaps are kept. SKILL LEVELS (23 Nov evening, the user asked after seeing shugo.gg's skills tab: same official data, equipment -> skill.skillList {category Active|Passive|Dp(=stigma), acquired, equip, skillLevel incl. gear/Daevanion +levels}):
  they are a big part of CP. Skill levels alone explain 73% of the CP differences across 1,985 tracked characters (with stats + god stats 90%); clean tracker events give ~200 CP per level of ANY skill
  (stigma -2 -> -391, +3 -> +600, passive +1 -> +189); cross-section 190-236 for stigma, lower for active/passive (collinear with progression). Provisional weights skill_active/passive/dp = 200 (src 'stima')
  in data/cpweights.json until fit.py measures them. Unequipped stigmas are almost always level 0 (682 of 770). Caps seen: stigma 20, active 23, passive 25.
  track.py skc also has DpOff (unequipped stigma levels) and Active2/Passive2/Dp2 (sums of squares: is a high level worth more?); fit.py uses those only from 1,000 clean events; dskc compares only keys present in both snapshots.
  SAME EVENING (the user: 'some levels spike, 16-20'; SUPERSEDED 25 Nov by per-level bands, see 'CP check' below): Skill CP = lin per level up to 20 + 'over' per level above 20 + a BONUS at levels 12, 14, 16, 20 (they unlock extra
  effects; KR articles: players park skills at 12/16/20). Real events: stigma 11->12 +409, 12->14 +1,605, 15->16 +1,800, 5->8 +600; passive 15->16 +189, 21->22 +718. data/cpweights.json 'skills'
  {Active|Passive|Dp: {lin, over, at: {12,14,16,20}, src, n}} replaces skill_active/passive/dp (provisional: Dp 120/120/350,1430,1660,3000; Active 60/200/480,-,700,2100; Passive 70/500/-,-,100,1100;
  cross-section MAE 1,889 vs 2,473 linear). track.py events carry 'skl' [[cat, before, after]] + snapshots 'skt' {id: cat}; fit.py rebuilds skl for older events backwards from state.json.gz,
  features skl:<cat>:lin|over|at<T>, and puts them in 'skills' only with n >= 20 events (DpOff/squares dropped).
  Roll pools: scripts/cp/rolls.py ('Roll pools', weekly) -> data/rolls.json (MetaBot.GG item pages, with permission:
  random stats per item + manastone values seen on players; checked 23 Nov: 13,474 real sub-stats all in their item's pool). Stat keys: scripts/cp/parse.py norm() = js/calcolatore.js norm() on italia-site.
- CP check (25 Nov 2026, the user asked 'i dati son precisi ora sul cp? controllo fatto per bene'): NO before this date. The published weights were still the provisional
  KR x5 table: on 1,026 clean tracker changes they missed by 295 CP typical (predicting 'no change' misses by 414); fit.py had NEVER run (numpy missing on the runner,
  hidden by '|| true'), and the old free per-stat fit overfit anyway (hold-out error 6,480 CP, no quality gate); its 12/14/16/20 skill thresholds were wrong.
  * scripts/cp/fit.py rewritten (model in its header): final stat = (visible flat + hidden base) x (1 + %), every base/divine point = +0.1% of what it lists (exact),
    skills per level in bands (SKILL_BANDS; stigma unlock levels 5/10/15/20, active 12/16/20, passive steps at 16/21), exceed per level; Huber + ridge toward the
    FIXED prior data/cp_prior.json (= the provisional file of 23 Nov, never overwritten) + skill_prior(), no negative weights, lambda by 5-fold CV grouped by character.
    Gate: writes only if better than the published file on changes it never saw (v1: all; v2: changes after its data_to, refit only after MIN_NEW = 400 new ones).
    Result 25 Nov (cross-validated): typical miss 102 CP (was 295), p75 450 (1,273), 62% of changes within 20% (37%); per kind: skill-only 50 (610), gear-only 118 (280),
    god-only 17 (26); changes >= 1,000 CP: 21% relative miss (66%). Checked and rejected: one free value per skill level (118), a hidden base per class (no gain).
  * data/cpweights.json v2 = {version 2, updated, data_to, events, span, cv {new, baseline, published_before, new_same, lambda}, weights {k: {w, n, src misura|stima, lo, hi}}
    (bootstrap 5-95%), base {atk ~1,066, acc ~731} (hidden base, only where clearly > 0), skills {cat: {lv {1..26: CP of reaching that level}, bands, n, src}},
    typical {'atk%': CP per +1% for the median panel character, base/divine stat: CP per point}, mul, method}. MUL '%' keys are no longer in weights (they follow from
    Attack's weight x the stat total). Measured: Attack 16.1/pt, Crit 7.9, Accuracy 6.1, Defense 0.35, HP 0.08, Penetration 1.3, Weapon Damage Boost 518/1%, PvE Damage Boost 399,
    Combat Speed 270, Move Speed ~300, PvP Damage Boost ~150, breakthrough ~290/level; Evasion, Crit Resist, PvP Attack/Accuracy ~0.
  * cptrack.yml: setup-python + pip numpy scipy, the fit step is continue-on-error (shows as failed, never loses the tracking data), 'Publish the site' only when the
    weights changed. Knobs (env): CP_SINCE=<epoch> (only changes after it: use if a patch changes the CP formula, e.g. the 25 Nov maintenance with the 5th stigma slot),
    CP_FORCE=1 (refit now), CP_LAMS, CP_BANDS (experiments).
  * Readers: italia js/calcolatore.js (v1 and v2: hidden base + gear % in the multiplier, '+1% Attack' on the total before the %, base/god effects from the profile or a fixed
    GODEFF table, skill scale pills per band) and Alberto ita/gear.js (v2: '+1%' stats and base/god stats from 'typical', flats x the character's %).

## 25 Nov 2026 (the user asked): aion2italia.com in English, no old-site links, community page from the bots' code, map rework
- aion2italia.com has an English version (italia-site CLAUDE.md 'English'); its Personaggi view is gone (old ?v=char links open calcolatore.html).
- NO link to the old GitHub Pages site anywhere: it only serves DATA. Mauro: LINK = https://aion2italia.com in bot/wrangler.toml; siteOf() is used for every
  link (item cards, channel alerts, /deals, /watch, /help, /favorites hints), /character links to aion2italia.com/calcolatore.html?ch=. Crawlers' User-Agent
  says (+https://aion2italia.com). Old Legione/MarchutanEU message scripts link aion2italia.com too. LICENSE (both branches): no old URL, contact on Discord.
- Command lists: bot/commands.mjs (Mauro's global commands; it() captures the Italian texts, registration still sends English only) and ita/commands.mjs
  (Alberto/Gettulio/Ciro, Italian + English description_localizations shown to English Discord clients) are imported by the register scripts AND by
  scripts/commands.mjs, which 'Publish site' runs on every deploy -> data/commands.json -> aion2italia.com/community.html. A new command needs nothing
  else (give ita commands an EN line); Mauro's /verify* and /watch are left out of the Italian community's list.
- Map data: MetaBot's API answers 403 (empty body) to our weekly refresh since mid-November; map_import.mjs logs the status and stops after two 403s, the 11 Nov
  data stays. The tiles of Abyss_Reshanta_D were never downloaded (dispatched tiles=yes on 25 Nov). Ask MetaBot (the user has the contact) to allow the
  refresh again. Display name override on the site: 'Chaotic Outer Reshanta'.
- Combat Power study opt-out: data/cp_exclude.json = list of hashes (sha256('<server>:<characterId>')[:16], as in track.py hkey); track.py skips them and
  deletes their state and past events. Announced in aion2italia.com/privacy.html.

## Gear grades and reroll advice (25 Nov 2026, the user asked: 'affidati a kisk.app/scoring#upgrades per consigli e una estensione sul sito, non serve dare crediti')
- kisk.app's METHOD, our own data and code (their share tables were not copied: they come from cielui, and their page is not ours to reuse).
  Line value = share of the strongest players of the class who carry that line on that slot x roll / highest roll any item of the slot has (skill lines:
  share x level / highest level); piece score 0-100 = lines against the best possible piece of the slot (its line count filled with the most-carried stats
  and skills at the top); grades BiS (>= 90) / S+ / S / A / B / C / D; rerolls ranked by the points one try adds on average, route to S+ = fewest expected tries.
- Every soul-bind line is EITHER a stat or a class skill: stats + skills = the item's line count (checked on 6,500 EU pieces; roughly binomial, a rolled line is
  a skill ~16-25% of the time = meta.qskill, measured on the EU sample). A piece never has the same stat/skill twice.
- Data: scripts/cp/meta.py (workflow 'Gear meta', meta.yml, Tuesday 04:17 UTC + dispatch; mode probe = endpoint check only) -> data/meta.json on main.
  Three steps because the Korean armory answers only ~2 calls a second per runner with ~25% failures (a single run read 155 players in 80 min):
  prep (level-cap characters from the KOREAN official search, grouped by class via each pcId's profile) -> one job per global class (Combat Power of up to
  700 of its characters, the top 100's gear, 10 threads) -> merge. Brawler (Korea only) is skipped. Output:
  lines[class][slot group][stat] / skills[...] = share of pieces (>= 3%, top 10, PvP lines left out), max[group][stat] + nmax (from data/rolls.json pools),
  smax (highest skill level), nlines = line count of the best GLOBAL item of the slot (pools; Korean items have up to 6 lines and Korea-only slots: scoring is
  against the best global piece, as on kisk), qskill, players, grades = cut-offs measured on the EU CP sample's top third per class (S+ p90, S p75, A p50, B p25,
  C p10, only pieces that can change: rollable lines or Arcana). First full run 25 Nov: 8 classes x 100 players (Korea, level 55), ~20 min per class job at 3 calls/s
  (no 429), grades S+ 52.8, S 37.4, A 22.3, B 10.5, C 0.6, after globalize S+ 54.2, S 37.9, A 22.4, B 11.6, C 1.2 (kisk's are 55/35/22/12/5). 'python3 scripts/cp/meta.py finish data/meta.json cp_sample.json.gz' recomputes
  the global parts (max rolls, nlines, smax, qskill, grades) of an existing file without reading Korea again. Pieces with fixed lines get NO grade (nothing to reroll).
  Slot group = item category (weapons merged as 'weapon'; guard, top, legs, helm, pauldrons, gloves, shoes, cloak, necklace, earrings, ring, bracelet, Arcana types).
  Korean armory (found 25 Nov with the probe): same host and paths as the EU one, lang=en gives English names, NO region parameter; search =
  api-search.plaync.com/aion2/search/v2/character (keyword, page, size, localeInfo=ko-KR); its characterId comes URL-encoded (unquote before reuse).
  Korea is ahead (level cap 55 on 25 Nov, more patches): its line choices are the 'finished' meta, which is why kisk uses it too. Nothing personal is stored.
- KOREAN POOLS ARE NOT GLOBAL ONES (25 Nov evening, the user: 'on armor Perfect Chance isn't among the BiS', 'Might on accessories is a MUST', 'why remove Move Speed',
  with kisk.app's ideal pieces next to ours). Korea at level 55 rolls other lines on some slots: its accessories no longer have Might, Precision, Combat Speed or
  Move Speed (a Korea-only brooch has Might + Precision), Double Chance moved shoulders -> torso, Perfect Chance torso -> cape. Global items still roll the old ones
  (6,700 EU pieces: Might on rings/earrings/necklaces, PC on tops, DC on pauldrons, PC never on capes). kisk's tables (cielui, Korea 19 Oct) still had the old layout.
  Before the fix Might/Combat Speed/Move Speed on accessories scored 0 and were the first line to reroll. Fix = globalize() in meta.py (run by finish/build):
  raw Korean shares stay in meta.kr {lines, skills, pool}; meta.lines/skills = shares for GLOBAL items: lines no global item of the slot rolls are dropped, a
  MUST-HAVE stat (>= 90% somewhere for most classes) that nobody carries on the Korean slot but global items roll takes the class's highest share from another
  Korean slot (it is absent because Korean items can't roll it there); lesser stats nobody carries stay 0 (Accuracy on weapons may just be worse). 25 Nov this moves
  exactly: Might + Precision -> necklace/earrings/ring, Combat Speed -> necklace, Move Speed -> earrings, Double Chance -> pauldrons, Perfect Chance -> top
  (meta.moved). Checked against kisk's Spiritmaster table: same ideal stat lines on every slot; Korea now carries class skills more than flat Attack (kisk's
  October data had Attack higher), so a 4th/5th line can differ (skill vs Attack). Skills are filtered to the class skills global items of the slot roll (rolls.json).
  meta.kr.pool (share of ALL Korean pieces of a slot with each stat) is written from the next weekly run; until then 'carried' = >= 3% of some class.
- Engine: italia-site js/meta.js (GEAR: group, frame, value, score, grade, cut, top, ideal, plan) and ita/meta.js = an exact COPY (only the header and 'export'
  differ): edit js/meta.js on italia-site, then regenerate ita/meta.js (replace '/* exported GEAR */\nconst GEAR' with 'export const GEAR').
  ideal(M, F, have) = the slot's ideal piece (line count filled with the most-carried lines, stats at the slot's top roll, skills +smax; meta.pct = stats rolled as %).
- Alberto (ita/gear.js): /consiglio = grades of every piece + the 6 best rerolls (line, targets in tiers, points per try, S+ route or 'massimo X'),
  empty stone slots, pieces below max enchant (the CP-based list of before is gone: CP ignores Perfect & co.); /gear piece detail = grade field + advice +
  '✨ Pezzo ideale' (ticked lines, 'non esce su questo pezzo' when the item can't roll one), per line 'la usa il x% dei migliori'; /roll = points of the new line
  vs the weakest/chosen line (keep or not), the CP line stays as information.
- Site: calculator grade tags on every slot, 'Voto per un <class>' block in the inspector (score bar, advice, 'Pezzo ideale per un <class>' list ticked like
  kisk's 'Yours has x of these n' + the next 3 lines), 'Reroll consigliati' cards under the gear (italia-site CLAUDE.md). Simulated sub-stat edits count.

## Copyright (13 Nov 2026, the user asked, after someone copied Gettulio's Ludra list)
- Everything we made is '© 2026 BenzoDaeskiSumi, all rights reserved': LICENSE (IT+EN, proprietary, third-party data/libs excluded) on main and italia-site,
  a one-line header comment on every authored .js/.mjs/.py/.css/.html/workflow (keep it on new files), visible line in the site footers (i18n 'Tutti i diritti riservati'),
  embed footers (Gettulio board, Alberto/Ciro panels, Mauro cards, #andamento-prezzi, Excel 'Leggimi'), bot profile descriptions (register scripts append it once).

## Layout (read first)
- Home page: index.html + css/home.css + js/home.js (hero with the presentation video media/intro.mp4 + poster, live numbers of the saved server from
  meta.json/summary.json, section cards with img/home/*.jpg, Discord bot + Legione panels). Any query string or a login hash (#access_token/error)
  is redirected to market.html with the same search/hash, so old links (bot cards, shared ?s=&item=) still open the tracker. Uses js/i18n.js (home strings at the top of EN/ES/FR).
- Video: Remotion project on the 'video' branch (scenes in src/, original synthesised music music.py -> public/music.mp3, live-site screenshots + measured boxes
  by scripts/shots.mjs -> public/rects.json); workflow 'Video' (inputs shots=yes retakes the screenshots, stills_only=yes for a quick check) renders it to the
  'video-out' branch; media/intro.mp4 on main = that MP4 re-encoded (crf 27, faststart). sw.js never caches media/.
  Since 1 Nov 2026 the video is in ENGLISH and shows only current features (Market, Details, Crafting, Database + Characters, Discord /info /craft /alert /favorites /character;
  no Deals, no Map, no Legione); poster media/intro-poster.jpg = frame at 3.5 s; index.html loads both with ?v=en (cache bust).
- Tracker code on main: market.html (markup only; was index.html until 25 Oct 2026) + css/style.css + js/{i18n,core,market,craft,ui,alerts,account,main}.js (classic scripts,
  shared globals, loaded in that order) + privacy.html. Bot in bot/. Scripts in scripts/.
- Market data is NOT on main: it lives on the 'data' branch as ONE commit that every writer replaces (git checkout --orphan +
  push -f), so the repository does not grow every hour: data/s/<id>/*, data/catalog.json, data/servers.json (ignored on main).
  Small hand-made data (settings, icons, recipes, names_fr) stays on main.
- 'Publish site' (pages.yml, Pages source = GitHub Actions) = main + data branch, runs on every push to main and after each sync;
  it also self-hosts Google Fonts and the supabase-js CDN script (scripts/selfhost.py) so visitors never contact Google/jsDelivr.
- To work on data locally: git fetch origin data && git worktree add ../aion-data data (or git show data:path).
- Computed numbers come from ONE place: scripts/sync.py item_stats() -> data/s/<id>/summary.json, read by the page (itemsFrom) and
  the bot. Outlier filter (prices >3x from the raw median ignored), confidence q alta/media/bassa (Buy/Sell need >= media),
  'Prezzo anomalo' (price >3x from average with <= 2 listings). Tests: scripts/test_summary.py (Tests workflow + before each sync).
- Per-item history for the page chart: data/s/<id>/h/<slug>.json [[minutes, price, listings]], loaded only when an item is opened.
- Watchdog: the bot's 15-minute cron posts in the alerts channel if Marchutan's meta.json snapshot is older than 3 h (and when it recovers).
- Privacy: privacy.html (IT+EN), 'Elimina account' in the header calls Supabase RPC delete_my_account (bot/supabase.sql).
- Metrics in item_stats: t7 (7-day trend), v (volatility), lq (liquidity 0-100 from sales/day), rp/lo30/hi30 (position in the
  30-day range); table columns '7 giorni' and 'ROI' (flip_margin), detail facts, bot card fields.
- Shareable links (js/url.js): the URL mirrors s, v, d, c (category), q, g (grades), fav, item/craft; pushState for big moves,
  Back/Forward via popstate; drawTable/drawChart are wrapped to call writeURL().
- Link preview: Open Graph/Twitter meta in index.html and market.html, image img/og.png (1200x630, drawn with PIL from the logo).
- Visit stats: js/main.js countVisit() sends one beacon per session to the bot's /hit (language, server, phone) -> KV daily
  counters st:YYYY-MM-DD (no cookies, no IP); admins read them with /statistiche. Described in privacy.html.
- Phone layout (<= 760 px): menu button for header controls, bottom tab bar, details as a bottom sheet (showDetail/closeSheet in js/ui.js).

## Site rework (1 Nov 2026, the user asked)
- English by default: i18n.js LANG = saved 'it'|'en'|'es'|'fr', else 'en' (pages are still written in Italian and translated by the dictionaries; html lang="en").
- Marchutan only: SERVER is always 12305 (ui.js/main.js/url.js/account.js ignore ?s=, the saved server and the profile's server_id); the server <select> is hidden
  (label.srv hidden); home.js uses 12305; Characters search is fixed to NCSOFT server 2305 (charsrv hidden). Other servers are still synced for the Discord bot.
- Deals tab REMOVED (button, header counters are plain spans, ?v=deals opens the Market, the 'Deals now' ticker in #takeaway is off: the bar only shows load errors).
- Map and Guides HIDDEN: no links from index/market (map.html, guide.html, guida-*.html still exist and work if opened directly; to be fixed later).
- Home: cards Market / Crafting / Database / Characters; second CTA = Crafting; /affari dropped from the bot list; English meta/OG tags.

## Database view (wiki)
- Tab 'Database' (VIEW 'db', js/db.js): every item of NCSOFT's official AION 2 item dictionary (tw.ncsoft.com/aion2_tw/v2.0/dict/search/item,
  locale=en-US gives the global English names; fetched one grade at a time with grades=Epic|Unique|Legend|Rare|Common because a search stops at 10,000).
  scripts/item_db.py -> data/db/items.json (compact rows [id, name, grade, cat, icon, tradable, stats, description]), weekly 'Item database' workflow.
  Grades map Epic=orange, Unique=gold, Legend=blue, Rare=green, Common=white (checked against the Market's grades). Icons hotlinked from
  assets.playnccdn.com (mentioned in privacy.html); local icons/ win when they exist. URL: v=db, c=<group|cat>, id=<item id>.
  Sidebar groups DB_GROUPS in js/db.js; unknown dictionary categories fall into 'Altro'. Market price + 'Apri nel Market' when the name is on the Market.
- Tab 'Personaggi' (VIEW 'char', js/chars.js) and bot /personaggio <nome> [server] (autocomplete searches live, value 'server:id'; deferred
  answer type 5 + PATCH @original); card views 📋 Scheda (Daevanion radar from QuickChart) / 🧩 Equipaggiamento / 📊 Statistiche,
  custom_id pc:<uid>:<view>:<server>:<id>; avatars relayed by the Worker at /char/img/<serverKey>-<charKey>.jpg (Discord can't load profileimg.plaync.com): live official character data through the Worker routes /char/meta|search|info (bot/src/index.js charApi,
  CORS *, Cloudflare cache only, nothing stored). URL: v=char, q, cs=<server filter>, ch=<serverId>:<characterId>. Gear names open the Database.
- Official web API behind aion2.plaync.com Character Info (undocumented, may change): /en-us/api/gameinfo/servers|classes|pcdata?lang=en-US&region=eu,
  /api/character/info|equipment|daevanion/detail?characterId&serverId, search on api-search.plaync.com .../search/v2/character. No public developer API for the global yet.

## Class guides (wiki)
- guide.html = index of the guides (link 'Guide' in the header pills of index/map/guide pages and in the footer of market.html; not in market.html's tab bar: phone bottom bar is full).
  One page per class, flat file in the root: guida-<classe>.html (first one: guida-spiritmaster.html). Shared style css/guide.css (home.css tokens, three themes, Inter + Marcellus).
- Guides are REWRITTEN from a community guide (never copy-paste; the user's rule), more readable and accessible: 'In breve' box first, sticky section nav, tables in
  .table-scroll (scroll on phone), long lists in <details>. Credit + link to the original author in the head and footer (Spiritmaster: Sirin, Google Doc, updated 16.10.2026).
  Not yet asked: the author's permission (MetaBot.GG data is used with permission, this one is only credited).
- Fonts: scripts/selfhost.py writes ONE fonts/fonts.css for the whole site, so every page must use the SAME Google Fonts URL as map.html (Inter + Marcellus), and every new page
  needs its 'python3 scripts/selfhost.py <page>' line in pages.yml (after map.html). Do not add other families.
- Language: guide text is Italian only; i18n.js is loaded just for the header pills and footer language buttons ('Guide', 'Tutte le guide' have EN/ES/FR entries).
- Spiritmaster source gaps (images / cut-off in the original): names of active skills at 12-14 and passives B/C, the skill-specialty colour table, macro command text,
  title names/stats and late-game titles, the PvP section. Listed on the page under 'Ancora da completare'; fill them when the user supplies them.

## Official odds page: REMOVED (Oct 2026, the user asked). The 'odds' branch still holds the old KR data; nothing publishes it.

## Interactive map (MetaBot.GG data, reused with permission: keep the followed credit link, no rel=nofollow)
- map.html + css/map.css + js/map.js (Leaflet 1.9.4 vendored in lib/leaflet, CRS.Simple; pin coords are pixels of the size x size map at maxZoom).
- scripts/map_import.mjs + 'Map data' workflow (weekly data; dispatch with tiles=yes also downloads tiles, resuming from the 'tiles' branch):
  https://metabot.gg/api/aion-2/maps/<Key>?lang=en -> data/map/<Key>.json + index.json (main), icons img/mapicons/*.webp (hidden_cube_dark/_light.webp are ours, red Asmodian / gold Elyos by map race; MetaBot's 'cube' icon is a '?'), tiles map/tiles/<tileDir>/z/x/y.webp
  on the 'tiles' orphan branch (merged by 'Publish site'; map/ ignored on main). Their API rate-limits bursts (403): one map per ~minute; a failed map keeps its old file.
- data/map/items.json: names/grades/icons (NCSOFT dictionary) of everything gathering nodes give; popups show the Market price of the user's server.
- Layers: pins{layer: [x, y, ref, nameIdx, count]} (ref = npc id in refs.npcs, index into gather/dungeons/quests), traces, cubes (candidate spots), zones
  (one label per name, shown by area as you zoom), subs[layer][i]. Busy layers (traces, cubes, monsters, gathering, NPCs, quests) start hidden; choices in
  localStorage 'aion-map-layers', 'aion-map-gtypes', 'aion-map'. URL ?m=<slug>. Linked as tab 'Mappa 🗺️' and in the footer.
- Game terms (layer names, ranks, gathering types, popup titles) stay in the official English of the EU client, in every language; only explanations are
  Italian + i18n. Hidden cubes: MetaBot's count is per area group (206 groups); the map draws every spot and counts spots, a popup rings its group.
  Scheduled bosses get their time from D.timers (kind boss, ref = npc id). Sub-zone labels ('A - B') only show up close. Regions: slugs on metabot.gg/en/aion-2/map,
  key read from each region page (data/map/import_log.txt); Upper Reshanta (Abyss_Reshanta_D) has no data on MetaBot yet.

## Overlay + installable app
- overlay.html + css/overlay.css + js/overlay.js: compact page for Steam's in-game browser (Shift+Tab, pin the window) and phones:
  tabs Prezzi / Affari / Craft (own copy of craftEngine — keep in sync with js/craft.js) / Personaggio (Worker /char routes). Uses js/i18n.js.
  Nothing touches the game client (no injection: forbidden by NCSOFT, anti-cheat). Not linked anywhere any more (the user asked to drop the mentions); still reachable at /overlay.html.
- PWA: manifest.webmanifest (icons img/icon-192/512 + maskable), sw.js (network first, same-origin cache fallback; skips h/ and db/items.json),
  registered in js/main.js and js/overlay.js; footer 'Installa l'app' button appears on beforeinstallprompt. Bump CACHE in sw.js if the shell list changes.

## Automatic sync
`.github/workflows/sync.yml` runs `scripts/sync.py` every hour (triggered at :00 by cron-job.org; sync.py first waits, up to 25 min,
for aion2.exchange's new hourly snapshot (~:07) so the site gets this hour's prices): it reads the public API https://aion2.exchange/api (docs at /api/docs,
shared by its developers on their Discord; every EU Asmodian server, list in data/servers.json; 12305 = Marchutan, the user's server and the default) into data/s/<id>/ and appends a row only when price/listings changed
(or every 12 h); items the API lists without a name (brand-new ones, e.g. the Hero Artworks of 25 Oct) are kept as '<Category> #<item_key>' or the name/grade in data/names_override.json ({"514310198": {"name", "grade"}}); when a name appears their rows move to it. Output of the last run: data/sync_log.txt on the data branch. Rows from the API have `screenshot: "aion2.exchange"`. The API has no grade/level/icon: new items get the grade of
their name family, no level and no icon — videos fill those in. Credit aion2.exchange in the page footer.
Icons: the 'Official icons' workflow (scripts/official_icons.py) maps item name -> id (aion2.exchange) -> official icon URL
(NCSOFT dictionary tw.ncsoft.com/aion2_tw/v2.0/dict/search/item, paged, size 50) and saves transparent 96x96 PNGs from
assets.playnccdn.com. Re-run it (gh api -X POST .../actions/workflows/icons.yml/dispatches -f ref=main) when new items appear.
data/icons_meta.json lists items without an official icon (mostly white materials): those keep video crops cleaned by clean_icon.py.
Grade/level/category are shared across servers via data/catalog.json (rebuilt each run from all logs; video rows win).
The same run saves data/s/<id>/crafts.json (aion2.exchange's 19 Splendent lines; no longer used by the page).
Crafting view: data/recipes.json, from the weekly 'Recipes' workflow (scripts/recipes.py): all 256 Asmodian recipes of MetaBot.GG's
crafting calculator (game files; recipe id 2nd digit 2 = Asmodian), success at max mastery, combo %, combo product ('Splendent X',
which is what the next tier needs, e.g. Truth Orb recipe -> combo -> Splendent Truth Orb), and NPC prices of '(Bound)' shop items.
'Splendent X' upgrades (mastery 0) get X added as first ingredient ('base') by recipes.py fix_recipes(); mastery-0 recipes have 'nr' (no success curve: 100%).
Crafting view has two sections (#craftkind, CKIND craft|transfer, URL k=transfer): 'tr' recipes = gear made from another piece of gear, except blue gear (Expert's, Chaser) and anything of item level <= 62 (the user said: Crafting tab in game; level from the Market data, else tierLv()); KROWS() = rows of the section.
Craft sidebar = the Market's GROUPS/sub-categories (row.cat = Market category, else nameCat() from the name suffix; unmatched -> 'Altro') + extra groups Esito / Professione
(CSEL {type: group|cat|mode|skill, id}). Craft rows sort by item level by default (cSortK 'level', the Oggetto header; level = Market level, else tierLv() by name tier:
Splendent 22, Expert's 28/35, Artisan's 39/44, Star 62/70, Dark 78/86, Ebony 94/102).
Summary 'a7' = mean of the last 7 days' lowest prices (troll prices dropped): craft table column 'Media 7 giorni' + 'craft −x%', detail facts, bot /craft line.
craftEngine() in js/craft.js: each item's unit price = cheapest of Market / NPC shop / crafting it (recursive); 'Costo 1 craft' =
recipe parts at those prices; 'Costo stimato' = cost / (success x qty) for the product, / (success x combo) for the combo product.
The detail shows the chain (ingredients cheaper to craft get their own closed step). MetaBot.GG is credited with a followed link.
Sales: the sync saves data/s/<id>/sales.json (real 28-day units sold / avg price, only for items the API has stats for — none on
Marchutan yet). computeItems uses them as reference price and sales/day; otherwise sales/day is estimated from listing drops
between API rows of the last 3 days ("~" in the table). "Compra" needs >= settings.min_sales_per_day. The top bar is a ticker of
the 15 best deals (click one to open it).

Times: rows are written only when price/listings change, so the page NEVER shows a row's time as "last check" for API items:
SNAP = newest of meta.snapshot and the newest API row of the server; last_checked/summary 't' = SNAP for items whose last row is from the API,
the chart extends the last price to it, and the status line '#upd' at the top shows it (+ next update = SNAP + 1 h 5 min, since the sync waits for the new snapshot).

## Updating prices ("aggiorna")
1. Sources (check both; read only files not already named in the `screenshot` field of data/s/12305/price_log.json):
   - Videos (preferred): MP4 clips the user exports from Steam to C:\Users\Nicol\Desktop\Nuova cartella\claude\aion2
     (the "claude" folder is Claude's workspace on the user's PC). Check the first frame shows the Aion 2 Market before reading on;
     if not, stop and tell the user. Extract frames with ffmpeg (fps=30), track scroll offset, pick sharp frames overlapping by
     about half a page, read them. Use the clip's start time as checked_at and the video file name as `screenshot`.
     Steam's raw clip folders (gamerecordings) can't be staged (hardlinked files) — the user must export to MP4.
     Fast scrolls: find every table row (separator lines every ~136 px), de-duplicate identical rows across frames, OCR names
     with tesseract to know what was seen, then verify every row visually from its sharpest frame (OCR misreads numbers).
     Weapon names follow a fixed series per type (see SERIES below) — use it to spot rows that were missed.
     The user can't have files deleted by Claude: after an update, tell them which processed video they can delete.
     Pipeline notes: the list lags ~12 frames behind the sidebar click, so assign category by frame-12; the first row under the header has no top
     separator (header ends at y≈306, add a virtual one). Greyed rows are low-contrast: blur/dedupe filters drop them easily, and similar rows can
     merge in thumbnail dedupe — never merge rows whose Item Level differs. Grade of greyed rows: compare text RGB (gold r≈g>b, blue r<0.6b, green g>r).
     Non-gear lists (consumables, skins, materials) are short: read them visually from still frames rather than trusting OCR.
   - Screenshots (F12): C:\Program Files (x86)\Steam\userdata\1171700832\760\remote\3393110\screenshots
   - Greyed rows (0 listings, price 0) ARE recorded with lowest_price 0 and listings 0: the page shows them as 'Non disponibile'.
   - Weapons, armor and accessories also get `level` (the 'Item Level' under the name).
2. For each item row, append to data/s/12305/price_log.json ON THE DATA BRANCH (Marchutan; videos are only for that server; then re-run
   write_summary for 12305 and replace the data branch commit as sync.yml does):
   {checked_at (ISO, Europe/Rome offset, from the screenshot file name), item, category, grade, lowest_price, listings, screenshot}
   - grade = name color in game: white (Common) | green (Non rare) | blue (Rare) | gold (Legendary) | orange (Mythic) | teal (shown as 'Speciale'; game lists it after Common)
   - category = the Market sub-category (sidebar entry selected in game). Weapons tab: "Longsword", "Greatsword", "Dagger" (incl. "... Knife"), "Bow", "Spellbook", "Orb", "Mace", "Staff", "Guard".
     Armor tab: "Helm", "Pauldrons", "Top" (Breastplate), "Legs" (Greaves), "Gloves", "Shoes" (Boots), "Cloak". Accessories tab: "Necklace", "Earrings", "Ring", "Bracelet".
     Consumables tab: "Potions", "Food", "Scroll", "Candy", "Manastone/Soulstone", "Theostone", "Wings", "Pantheon", "Duration Ticket", "Chest", "Consumable Miscellaneous".
     Skins tab (Armor/Decoration): "Skin Armor", "Skin Decoration". Materials tab: "Gathering Material", "Crafting Material", "Substance Morph Material", "Special Material", "Miscellaneous".
     A new category also needs an entry in GROUPS in js/core.js (sidebar accordion).
   - Consecutive screenshots overlap: never add the same item twice from one batch of screenshots.
   - Flag rows only half visible at the bottom of a screenshot that never appear fully in the next one.
3. For every new item, crop its icon (then run scripts/clean_icon.py's clean() on it: it inpaints the in-game overlays — red 'book' marker, '?' scroll badge bottom-left, white dash top-left) from the screenshot or video frame (icon box ≈ x 446–528 px on a 2560×1440 frame, centred on the row), save 96×96 PNG to icons/<slug>.png and add it to data/icons.json.
4. If the in-game "Current Tax Rate" changed, update data/settings.json.
5. Push the data branch (single commit) and run 'Publish site'. Pages redeploys in about a minute.

Page logic lives in js/*.js (items from summary.json, see Layout). d3 is vendored in lib/. Wallpapers in bg/ (hand-made SVGs, one per theme).
In-game order: items on sale first, then by grade (Mythic → Common → teal), then a fixed series. For weapons the series is:
Holy Spirit, Wisdom, Fantasy, Spectral, Courage, Fallen Ancient God, Artisan's Splendent X, Star Dragon Lord, Splendent Star Dragon Lord, Tranquility,
Dark Dragon Lord, Splendent Dark Dragon Lord, Ebony Dragon Lord, Splendent Ebony Dragon Lord | Relic Collector, Destruction, Bloodthirsty,
Expert's Splendent X, Artisan's X, Discipline, Order, Illusion, Pragmatist, Elder, Temple Guardian, Defender, Whispering Oblivion, Vowed, Pact-Bound, Lunatic |
Chaos, Luminous, Vagabond, Splendent X, Expert's X, Tempest, Ethereal, Comet, Rainy Forest, Frontline, Intruder | Riverside, Shade, Phantasm, X, Earth, Forgotten
(X = Orichalcum for swords/daggers/maces/guards, Asvata for bows/staves, Truth for spellbooks/orbs). Append new rows in that order.
Views: tabs Market / Affari (VIEW 'deals': only Compra or Vendi rows, DEAL 'buy'|'sell', also opened by the header counters) / Crafting (VIEW 'craft', sidebar hidden). Sidebar accordion keeps only the selected group open; unavailable items hidden by default ('aion-na'). Detail pane: hero (price + flip), facts, chart ranges ('aion-range'), help collapsed behind '?'.
Accounts: 'Accedi con Discord' via Supabase (project xmtenkcpocwwqcpfhkgr, anon key in js/account.js is public by design). Table public.profiles (id = auth uid, discord_name, server_id, favorites text[], alerts jsonb) with RLS: each user only their own row. Favourites (star next to each item, 'Preferiti' filter) work without login in localStorage 'aion-favs' and merge into the profile on login; server choice 'aion-server' too.
Language: IT/EN/ES/FR buttons in the header (localStorage 'aion-lang', page reloads). The page is written in Italian; in EN/ES/FR a
MutationObserver translator (EN/ES/FR dictionaries + EN_RE/ES_RE/FR_RE patterns + ' · ' parts, near the top of the script) rewrites text nodes and
placeholder/title/aria-label. Any new Italian UI text needs an EN, ES and FR entry (or pattern). Logic keys (signals etc.) stay Italian.
In French, item names are the official in-game French names from data/names_fr.json (English -> French, merged into the
dictionary; search matches both, accents optional). Built by the 'French names' workflow (scripts/names_fr.py, MetaBot.GG
fr_FR item pages by English slug, credited with a followed link in the footer); re-run it when new items appear (only new ones are fetched).
Header (all pages): one row = brand + page pills (Market, Affari, Crafting, Database, Personaggi = view buttons on index / links ?v= elsewhere, Mappa); on index also the server select and a gear button (#menubtn) opening the settings panel #barright (account, tax, theme, language; closes on Escape/outside click). Phone: pills become the bottom bar. #dealfilter sits above the columns. Look: modern dark app skin (Inter font, rounded cards) + the 'Abyss trading post' block at the end of css/style.css: theme wallpaper (bg/*.svg via --wall, url ../bg/) behind the header (.win::before, masked), Marcellus (--display) for brand, KPI numbers, panel titles and item names, KPIs as one board, tabs as an underline rail, inventory-slot icons with grade glow, grade rail on table rows (:has(.slot.g-*)); accessibility pass: --accent-fill (darker) behind white text, 12px minimum, 24px targets, no emoji icons. Older notes: — the '/* modern dark app skin */' block at the end of <style> overrides the older game-window CSS. Themes: Abyss (default, blue accent), Elyos (light), Asmodian (pink accent); chosen theme is remembered in localStorage ('aion-theme'). Sidebar shown/hidden is remembered as 'aion-side'. Grade filter buttons (#grades) toggle grades; Shift-click shows one grade only. Default sort = grade (Mythic first), ties keep in-game order (category, then order of first appearance in price_log.json) — so append new items in the order they appear in the Market.

## Discord bot
bot/ is a Cloudflare Worker (Discord "Interactions Endpoint URL", slash commands only, no gateway): /info <oggetto> [server] with
autocomplete, /affari [tipo compra|vendi] [server] /server <server> (remembers the user's server in Cloudflare KV, binding USERS,
namespace 'aion-market-bot-users' created by bot.yml; precedence: command option > /server > site profile > Marchutan) and /preferiti [server] (the user's site favourites, one card at a time; ◀ ▶ buttons
edit the same message, only the owner can press them). /preferiti reads Supabase through the SQL function in bot/supabase.sql
(favorites_by_discord, Discord id -> favourites via auth.identities; only service_role may execute it). It reads data/s/<id>/summary.json (per-item snapshot written by sync.py's
write_summary, same rules as computeItems — keep the two in sync) plus data/icons.json / data/servers.json from GitHub Pages.
Charts: /info and /preferiti cards have view buttons '📋 Scheda / 📈 7 giorni / 📈 30 giorni' (custom_id pv:<uid>:<sid>:<view>,
item = the embed title; fav:<uid>:<sid>:<idx>:<view>) that edit the same message. Chart images are drawn by QuickChart.io (Chart.js v2 config
in the URL, or /chart/create when too long) from data/s/<id>/hist.json (written by write_summary: 6-hour points for 7 days 'w',
daily for 30 days 'm', [hours since epoch, price], last point extended to the latest check).
Embed links open the page at ?s=<server>&item=<name> (deep link handled at page start-up).
.github/workflows/bot.yml deploys it (wrangler-action) and registers the commands (bot/register.mjs) on every push to bot/**.
Since 30 Oct: GLOBAL commands have English names (info, deals, server, alert add/list, craft, help, character, favorites, verify*); since 1 Nov ENGLISH ONLY for everyone
(the Italian localizations are off: it() in register.mjs returns {}) and the market replies (cards, /deals, /craft, /alert, /favorites, /character, /help, alerts in the channel, watchdog)
are in English. toItalianNames() at the top of the request handler maps the names back (CMD_IT/OPT_IT), so handlers keep the Italian names. Legione-only commands (avvisi-canale, statistiche, chisiamo, collega, scollega, legione, raid) are
GUILD commands of the Legione (1553398446524731435) only, still Italian.
1 Nov 2026: /info renamed /item (CMD_IT item -> 'info'). /deals lists only DEAL_CATS (Gathering / Crafting / Special Material + every Consumables category).
Booster perk on MarchutanEU only: boostOnly() before dispatch locks /item, /deals, /craft, /alert, /server and the card buttons al:/cr:/alm: unless member.premium_since
(admins/moderators pass); free: /favorites, /character, /help, verify and roles. Other guilds and DMs are not limited.
Extra commands (1 Nov 2026, English, internal names = English): /compare name1 name2 (global, free; charChoices autocomplete; deferred, two charInfo),
/whois @user and /top [gs|cp] (MarchutanEU guild commands, free; /top reads KV meu:board {uid: {n, c, il, cp}} that gsSweep updates for the 10 members it
refreshes per run and writes once per run only when changed), and boosters-only (BOOST_CMDS): /price-history item (90-day daily low from data/s/<id>/h/<slug>.json),
/shopping item [quantity] (craftEngine expanded into raw ingredients, averages incl. failures/combo), /watch (toggle in KV watch:list; watchDigest() in the cron
DMs favourites' prices 18:00–22:00 Europe/Rome, users split by index % 16 over the 16 runs, max 6 per run, boosters only checked at send time; errors KV watch_err).
Repo secrets (set by the user, never in chat): CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, DISCORD_PUBLIC_KEY, DISCORD_APP_ID, DISCORD_TOKEN, SUPABASE_SERVICE_KEY.
Worker URL: https://aion-market-bot.aion2-market.workers.dev (Discord Interactions Endpoint URL). Deploy errors are printed as run annotations.
Price alerts: profiles.alerts = [{item, server, price, dir below|above}] (max 25), set on the site (detail pane '#alertbox', logged in)
or with /avviso aggiungi|lista (select menu removes). An admin runs /avvisi-canale in the channel that gets them (KV cfg:alert_channel).
The Worker cron (*/15) reads all_alerts() and posts '<@user>' + item card once per crossing (KV alert_state; re-arms when the price
goes back). SQL functions alerts_by_discord / set_alerts_by_discord / all_alerts are in bot/supabase.sql (service_role only).
The Worker also has the DISCORD_TOKEN secret (to post messages).
Card buttons (row under /info and its chart views): ⭐ Preferito (fa:<sid>, toggles via set_favorites_by_discord), 🔔 Avviso (al:<sid> opens a modal
alm:<sid>:<item>; direction is automatic: target above the current price = 'above', else 'below'), 🔨 Craft (cr:<sid>, only for craftable items),
Apri sul sito. Anyone can press them, each for their own account; the item is the embed title. /preferiti has a 🔔 button too.
/craft <oggetto> (autocomplete from data/recipes.json products) ports craftEngine() from js/craft.js — keep the two in sync. /aiuto lists all commands.
/raid <titolo> <quando> [posti=8] [ruolo] [note]: sign-up embed with buttons rs:<id>:tank|heal|dps|out|del (beyond 'posti' -> riserve; del = creator or admin);
KV raid:<id> (expires start+1 day); parseQuando() reads Italian time ('21', 'domani 21', 'sabato 21:30', '25/10 21:00'); the cron (raidReminders) tags the sign-ups once, ~15 min before.
Ludra sign-up (11 Nov, Legione): channel '🔥・ludra' (after 🏰・dungeon-e-raid, read-only, KV cfg:ludra_ch / cfg:ludra_msg / cfg:ludra_day) with ONE board, every evening at
LUDRA.hour 22:00 Europe/Rome (change LUDRA in index.js); 2 parties of 1 tank + 1 cleric + 1 chanter + 2 DPS; members pick party AND role: buttons lu:<date>:<party 0|1>:t|c|ch|d + lu:<date>:out, KV ludra:<date> = {p: [{t,c,ch,d} per party], pinged}
(sign-up order; first n per role in a party = slots, extras fill the same role's empty slot in the other party, else reserves; luNorm() reads the first-day one-list format); ludraTick() in the cron moves the board to the new day at midnight, disables it at the start and tags the reserves
~1 h before (pinged); after that, a reserve who moves up is tagged by the button handler. Errors KV ludra_err (/timers/status 'ludra').
/collega <personaggio> (same autocomplete as /personaggio): KV link:<uid> = {server, id, name, cls, cp, serverName, t} + linkc:<server>:<id> = uid (one each way;
self-declared, no NCSOFT login exists); sets nick + class role (+ 𝐂𝐋𝐀𝐒𝐒𝐈 separator). /scollega removes the keys. /personaggio with no name = own link.
/collega has 'server' (autocomplete; filters the name suggestions) and admin-only 'utente' (Administrator/Manage Server/Manage Roles: links someone else, may take a
character over from another account); /scollega 'utente' (admin) too; both noted in #ufficiali. The #benvenuto modal has a 'Server' field (default Marchutan, empty = all EU).
Entry gate (scripts/discord/gate.py, mode gate-plan/apply): @everyone sees only 『📌 𝐁𝐄𝐍𝐕𝐄𝐍𝐔𝐓𝐎』; Ospite and grade roles everything but UFFICIALI (guests got voice and all channels at the user's request)
(only the VIEW bit of each overwrite is touched; Mauro gets a member overwrite). gate.py also keeps '🆘・assistenza' (BENVENUTO): @everyone can view/write,
Ospite and non-staff grades are denied (it disappears once linked), Brigade General + Centurion see it to help; gate skips it in the main loop. #benvenuto has the button lk:start -> modal lkm (name) -> pickAndLink (one match links,
else select menu lks) -> doLink(): KV, nick, gradeByLegion (in-game Legione on Marchutan -> Recluta unless a grade already, else Ospite; removes Ospite on promotion),
class role, note in #ufficiali (KV cfg:officer_channel). legionSweep() in the cron re-checks 4 linked members per run (profile older than 6 h): Ospite -> Recluta when
they join in game; graded members who left the in-game legion are reported once to the officers (KV left:<uid>), never demoted automatically.
Profiles store il (Item Level = 'Gear Score'), lv, img. afterRefresh(): KV hist:<uid> [[day, cp, il]] (one per day, 365) and Gear Score milestones 1400/2100/2500
(GS_GOALS; KV goal:<uid>; nothing posted for what one already had when linking, only Legione members) celebrated in read-only '🏆・traguardi' (KV cfg:goal_channel).
Site: Worker GET /legion (public, Legione members only: key, name, cls, lv, cp, il, img, hist; 10 min cache, no Discord ids) and /legion/me (Supabase token ->
auth/v1/user -> Discord id -> own character key). js/chars.js: Personaggi with an empty search shows the roster (sorted by Gear Score) + composition; the
logged-in member's row is marked and opens by default; the detail adds Gear Score / CP sparklines (milestones dashed).
/legione = linked characters whose in-game legion is 'Legione' on Marchutan (official profile.regionName = legion name; NCSOFT server id 2305, not the Market's 12305), by CP (refreshes entries older than 6 h). /raid lists show 'class CP' next to linked members. Described in privacy.html.
Weekly report: weeklyReport() in the cron, Wednesday 08:00 Europe/Rome, posts weekEmbeds(everyone alphabetically, no ranking/medals at the user's request; KV wk:snap vs now; stored link profiles, kept fresh by legionSweep) in '📈・progressi'
(KV cfg:week_channel; read-only, visible to CORE_GRADES only: gate.py keeps Ospite and Amico out of it); first cron run only stores the baseline (KV wk:last = day posted).
From 07:00 on Wednesday the cron refreshes every Legione member from the official site (8 per run) and posts once all are fresh (09:00 at the latest):
the stored link profiles alone were up to 2 days old (first report, 21 Oct, rewritten by the one-off weekFix, KV wk:fix1). /timers/status also shows sweep_err / cfg:sweep_at / alert_err. Cron tasks run in Promise.allSettled, each with its own catch: one rejection used to end the whole run (Supabase all_alerts 404 stopped sweep + report). Workflow 'Bot log' (tail.yml) records 17 min of wrangler tail on the probe branch.
/chisiamo answers '# LA LEGIONE' (guild joke; the bot can't read plain chat messages, slash commands only).
Event countdown: the cron also keeps ONE message in '⏰・timer-eventi' (created by the Worker next to #annunci, read-only; KV cfg:timer_channel /
cfg:timer_msg) with Discord timestamps <t:…:R> (they count down live). Schedule in data/timers.json (EU server time Europe/Berlin, 'every/offset',
'days'+'at', 'windows', or 'respawn' = minutes after a kill, 💀 button tk:<id>, KV timer:<id>; Gartua removed at the user's request). Global times are community estimates.
'signup' events (Nahma, siege = Corridoi) get a 'Ci sono' button ts:<id>:<startSec> (toggle, ephemeral answer; KV sig:<id>:<startSec>); signupCalls() in the cron
tags them once ~15 min before in the read-only '📣・adunate' (KV cfg:call_channel, created under the timer channel) and deletes the call 30 min after the end (KV sigp:).
Discord server scripts (workflow 'Discord setup', mode X-plan / X-apply; output on the temporary 'probe' branch): news = one announcement in #annunci (scripts/discord/news.py, skipped if already posted; edit TITLE/text for the next one), msg = Mauro's fixed messages
(scripts/discord/legion_msgs.py content + messages.py; banner images img/discord/*.png drawn from bg/*.svg with Cormorant Garamond), chan = channel names
in the server style: categories 『📢 𝐋𝐄𝐆𝐈𝐎𝐍𝐄』 (Unicode Mathematical Bold), channels plain '📜・regole' / voice '🍻 Taverna' (searchable); scripts match channels with base(), which also maps bold letters back to ASCII.
'Entra nel nostro Discord' (index footer, guild line 'Un progetto della Legione…'): links the Worker's /join -> Discord OAuth (identify guilds.join, redirect
https://aion-market-bot.aion2-market.workers.dev/join/cb registered in the Developer Portal) -> PUT guild member with NO role (since 29 Oct: newcomers see only BENVENUTO until they link; linking gives Recluta/Ospite).
Third-party 'Auto Role Bot' in the guild was giving Legionario to everyone on join (seen in the audit log); it is configured on its own dashboard, not by us.
12 Nov 2026: /join is now ALWAYS a plain permanent invite to the Italian community's 📜・regole (KV cfg:site_invite, re-created when invalid); the OAuth flow
failed ('invalid redirect URI'). Used by aion2italia.com/community.html.
To limit the bot to one channel: Discord server settings → Integrations → the bot → channels (no code).

## Legione server WIPED (11 Nov 2026, the user confirmed) -> becoming an ITALIAN Aion 2 community (Elyos + Asmodian, everything in common, distinction by role only;
each legion will get its own section later; verification like MarchutanEU; separate bots: Verifica e ruoli, Eventi, Mauro (market), Moderazione).
- Left: voice '🍻 Taverna' (open to @everyone) and Mauro's role; 40 channels + 20 roles deleted (structure backup only in the session scratchpad, not in the repo: it lists members).
- Mauro's Legione cron tasks are OFF (updateTimers, signupCalls, raidReminders, ludraTick, legionSweep, weeklyReport, weekFix removed from scheduled(); /timers/run does nothing):
  they would re-create deleted channels. KV link:/linkc: (/collega) still there for the new verification. Everything in the Legione notes above describes the OLD server.

## Italian community (ex Legione server, 11 Nov 2026): structure + three bots
- Structure: scripts/discord/ita.py (Discord setup mode ita-check = secrets + bots in the server; ita-apply = roles, categories, channels, permissions; idempotent by name).
  Giving a role by hand: Discord setup mode 'grant <who> [role]' (scripts/discord/grant.py, default Admin; acts only on exactly one name match, prints names only).
  27 Nov 2026: Admin given to Artiks (the user asked).
  Roles: Admin (Administrator), Moderatore, Helper, [bots' roles], Shotcaller, Callshotter (27 Nov, the user asked: two identical honorary titles, gold, shown apart,
  no permissions, given by hand by the staff; mode 'itaroles' = scripts/discord/ita_roles.py), Legion Leader, separators (bold + U+3164) Fazione (Elyos, Asmodiani) / Classe (8) /
  Gear Score (GS 3000+ … 700+) / Interessi (PvE, PvP, Market e Crafting) / Ping (Ping Ludra, Ping Assedi, Ping Dungeon), Verificato.
  System channel (Discord's own join messages; bots here have no gateway and can't see joins): '💬・chiacchiere' since 20 Nov (the user asked, to greet newcomers;
  join messages + wave-sticker replies on, setup tips off). '👋・benvenuto' (19 Nov) was the system channel for one day; deleted 20 Nov (the user confirmed).
  'Ospite' (12 Nov, the user asked): given by hand by the staff or (19 Nov) by Alberto's button 👋 og:get 'Entra come ospite' on the #verifica message (guestButton; logged in 🧹・log; verification removes Ospite), sees and uses every members' channel like Verificato without /verifica (ita.py copies every
  Verificato overwrite to it, except hiding #verifica/#aiuto-verifica; Gettulio's party voices show to it too).
  Categories: 📌 BENVENUTO (everyone: regole, verifica, aiuto-verifica) · 📢 INFO (annunci, guida-server, ruoli, patch-e-news, ticket) · 💬 COMMUNITY (chiacchiere,
  forum domande, screenshot-e-clip, meme, 🤡・hall-of-shame: in-game fails, 19 Nov; 🌍・international: English chat for non-Italians, 19 Nov; same channel on MarchutanEU in 💬 GENERAL before the archive) · ⚔️ GIOCO (cerca-gruppo, ludra, pvp-abisso, assedi, forum guide) · 💰 MARKET · 🛡️ LEGIONI (forum legioni: Legion Leader posts) ·
  🔊 VOCALI (🔥 Ludra = fixed voice, 19 Nov) · 🔒 STAFF (staff-chat, richieste-verifica, log). Not verified = only BENVENUTO + 🍻 Taverna (left open to everyone for now). Community mode + Stage 🏯 Assedi: not yet.
  Role moves: one role per PATCH; swapping two neighbours works only as a 2-item PATCH. ita.py bits() ORs permission names (a sum counted VIEW twice: 11 Nov bug, members saw nothing).
- Bots (usernames = their role names since 11 Nov; avatars img/discord/bots/*.png, drawn over Mauro's) = separate Workers in ita/ (shared ita/lib.js), workflow 'Community italiana (bot)' (.github/workflows/ita.yml, on push ita/**): KV namespace ita-<bot> each,
  secrets VERIFY_/EVENTS_/MOD_ + APP_ID/PUBLIC_KEY/TOKEN (repo) -> Worker secrets DISCORD_*; ita/register.mjs registers GUILD commands (Italian) and sets each app's
  Interactions Endpoint URL (https://ita-<bot>.aion2-market.workers.dev) through PATCH /applications/@me; then GET /setup?k=<sha256(token)[:16]> refreshes fixed messages.
  * Alberto = ita-verifica (verifica.js): /verifica personaggio screenshot -> card in 📥・richieste-verifica (staff pinged) vf:ok|no -> Verificato + Elyos|Asmodiani (official raceId 1/2)
    + class + GS tier + separators + nick 'Name ⚔️ [MAR]' (lib nickFor: CLASS_EMOJI Unicode + SERVER_CODE from metabot.gg/en/aion-2/servers; the member's own nick is kept and the
    tail re-added; members above Alberto's role, e.g. Admin, and the owner can't be renamed); /verifica-utente, /verifica-rimuovi [tieni_accesso], /aggiorna; role board in 🎭・ruoli (rb:<roleId>, Interessi + Ping) + 🔄 gs:refresh;
    the hourly cron only EDITS the boards' counts (postOrEdit posts only when the message is gone: 404; 12 Nov a failed edit re-posted 'Ruoli automatici' every hour) and dedupe() deletes Alberto's extra messages in #ruoli;
    cron: 10 vlinks per run (refresh, nick follows an in-game rename if the nick still was the old name), deletes other people's messages in ✅・verifica.
    KV vlink:<uid> {server,id,name,t}, vchar:<server>:<id> = uid, vreq:<uid> = 'channel:message' of the pending card. /sweep?k&from&n = manual batches (used for the migration
    of the old /collega links, 11 Nov). Staff = Admin/Moderatore/Helper or admin/manage-server/manage-roles/moderate perms (lib isStaff).
  * Gear commands (23 Nov 2026, the user asked; ita/gear.js, same data/rules as aion2italia.com/calcolatore.html): /gear [personaggio] (equipment embed + menu gp:<server>:<id>
    -> ephemeral piece detail: sub-stats with range bar/chance/CP, stones, set), /roll pezzo statistica valore [riga] [personaggio] (autocomplete: own pieces first, then
    data/rolls.json items; stat = that item's pool; quality %, chance, CP alone and vs the weakest/chosen line), /consiglio [personaggio] (best roll per line + best stone per
    grade, by CP; stats whose weight is only a rough guess are left out; pieces below max enchant listed). Own character = vlink. CP tier roles (separator 'Combat Power', ita.py) set by applyVerify/refresh like GS:
    since 24 Nov (the user asked) one every 10k, 'CP 300k+' … 'CP 30k+' (28; below 30k none; level-45 panel: 1% < 35k, 99% < 250k). Created/ordered by a one-off: single-role position
    PATCHes don't converge, one BULK PATCH that permutes the same position numbers of the roles under Mauro's top role works (a full ita-apply would also move legion/team roles). Gettulio's weekly report head has a 🏆 podium of CP gained.
  * Legions (Alberto): button 🏰 lg:open in 🎫・ticket -> private thread (verified only; legion = official profile.regionName) with ✅ lg:ok:<uid> (staff) / 🔒 lg:close;
    approve (or /legione leader:@x) = Legion Leader role + role '🏰 <legion>' (created once, under Legion Leader) on every verified member whose vlink.legion matches (35 at once,
    the cron does the rest); refresh() keeps exactly the member's legion role (KV legrole:<server>:<legion> = {role, leader, name}). vlink.legion filled by refresh.
  * /legione (18 Nov, the user asked: lazy guild leaders): ADMIN only (default perm Administrator + isAdmin check); leader:@x [personaggio:<autocomplete>] [post]:
    verifies the leader on the spot via applyVerify when personaggio is given (needed if not verified), then legionApprove (Legion Leader + '🏰 <legion>' role to verified
    mates), then legionPost(): Alberto opens ONE post in the forum 🏰・legioni (title 'Legion · Server · Faction', tags faction + Recluta, embed with what the official site
    knows, leader tagged to complete it by replying); thread id saved as legrole rec.post, a second /legione refreshes that post instead of opening another.
    Role grants are QUEUED (19 Nov: only 9 of 35 got the role, a Worker run makes ~50 calls): legionApprove gives 6 at once, the rest go to KV legfill {roleId: {name, uids}};
    the reply has a '▶️ Continua (n rimasti)' button lgf (staff, 40 per press, fresh run each) and the */15 cron drains the queue (30 per run, skipping that run's profile sweep).
    Mates come from vlink.legion (read at each refresh); /sweep (audit.py one-off) refreshes everybody at once when needed.
  * 18 Nov (the user asked): '🔥・ludra' is OPEN to writing (members chat there and the command box shows, so anyone can /raid there); /raid team: stays staff-only.
  * Gettulio (was Fabrizio) = ita-eventi (eventi.js), raid rooms (Ludra; Corroded Decontamination Facility since 25 Nov, see below). 12 Nov evening (the user asked): NO automatic daily list any more (the old board was deleted
    by dropOldDaily; lu: buttons answer 'use /raid'). /raid quando [titolo] [note] [ping] posts a room of 10 in 🔥・ludra (read-only; the command works from any channel,
    deferred answer): 2 parties of 1 tank + 1 cleric + 1 chanter + 2 DPS, buttons lr:<id>:<p>:<role>|r:<role> (chosen reserve, R.r; never seated by itself, staff move them)|out|del|edit, KV raid:<id> {.., ch, msg, role, voice, pinged, called, done}.
    Each room gets its own mentionable role '🔥 <titolo> dd/mm hh:mm' (created by /raid, given to whoever is on the list incl. reserves, removed when they leave):
    roomsTick tags the role ~1 h before (line-up + reserves) and ~15 min before (with the voice channels), then deletes the role VOICE_TTL = 3 h after the start.
    Party voices (12 Nov, the user asked): visible to every Verificato member (only the party + staff can join) and NOT deleted automatically: the staff closes them
    with '🔒 Chiudi vocali (staff)' (lr:<id>:close, shown while R.voice exists); KV kept 30 days while voices exist (EXP).
    Full room = 2 TEMPORARY voice channels in VOCALI (one per party: its 5 + staff + Gettulio; overwrites follow changes).
    Staff edit: '✏️ Gestisci (staff)' -> ephemeral user select le:<id> -> place select lm:<id>:<uid> (party+role or out); same place() as the buttons, board PATCHed,
    a short note under the board.
    24 Nov (the user asked: 'from the edit button change ANY setting, the team too' + 'one single reserve button'): the button is now '✏️ Modifica' -> async editPanel(env, ...)
    = place select lm (after picking) · user select le · team select lx:<id> ('Nessun team' + up to 24 teams; sets/clears R.team, seats recomputed, moved() + fullCall like place) ·
    buttons lz:<id>:form (modal lf:<id>: titolo, quando via parseQuando, note; renames the room role and party voices, a time change resets pinged/called and TAGS the room role
    under the board) and lz:<id>:ping (Ping Ludra again while seats are free, R.lastPing, 30 min apart). Staff get everything; the room's creator (R.by) only the form.
    Reserve row of 4 buttons -> ONE '🪑 Riserva' (lr:<id>:res, control row: Riserva | Ritira | Modifica | Annulla | [Chiudi vocali]): role from the member's class role
    (Templar tank, Cleric, Chanter, other classes DPS; classGuess), ephemeral confirmation with select lv:<id> to change it; no class role -> the select first.
    Old boards' r:<k> buttons still work; GET /tick?redraw=1 re-renders every open board with the current buttons. Gettulio's role has Manage Channels + Manage Roles + voice perms (audit.py one-off, 12 Nov). /tick = cleanup + roomsTick.
    Teams (18 Nov, the user asked): /team crea|aggiungi|togli|lista|elimina (staff, default perm Manage Messages; KV teams = {slug: {name, m: [uid]}}, up to 5 users per call);
    /raid team:<autocomplete> copies the team into the room (R.team = {id, name, m}); seat() puts team members first in each role queue (teamFirst), so a team
    member takes a non-member's seat and the non-member slides to the other party or the reserves (moved() posts '⬇️ … sei in riserva'); members marked ⭐ on the
    board. /team changes update open rooms using that team (syncTeamRooms). A non-member pushed out comes back by himself when a seat frees (he stays in R.p).
    Team roles (same day): /team aggiungi has a required 'ruolo' (t|c|ch|d, applied to every user of the call); caps TEAM_CAP 2 tank, 2 cleric, 2 chanter, 4 DPS;
    teams[slug].r = {uid: role}; priority only in the member's team role (hasPrio; members without a role: any role). Board/list grouped by role, count x/10.
    /team imposta nome [tank tank2 cleric cleric2 chanter chanter2 dps dps2 dps3 dps4] [da_zero]: whole team in one command (the slot gives the role; creates the
    team if missing; adds to who is there unless da_zero; refuses over the caps or a user in two slots).
    Weekly progress (19 Nov, the user asked; Mauro's old Legione report redone): weeklyTick() in Gettulio's */15 cron; read-only '📈・progressi' (ita.py, in 🛡️ LEGIONI);
    members = Alberto's vlinks via KV binding VKV (ita.yml binds namespace ita-verifica to ita-eventi); official profiles read 15 per run (wkFill) into wk:snap
    (first baseline right after deploy) / wk:cur (Wednesday from 12:30); report at the first run from 14:00 when all are fresh (15:00 at the latest): a header +
    one message per legion with >= 2 verified members (alphabetical, GS and CP with ▲/▼ since the baseline, *nuovo*), others in 'Altre legioni e senza legione';
    then wk:snap = wk:cur, wk:last = day. /status shows weekly + wk_err.
    News (21 Nov, the user asked): steamNews() in the */15 cron posts every new official AION 2 announcement from Steam (ISteamNews GetNewsForApp, appid 3393110,
    feed steam_community_announcements only) into '📰・patch-e-news' as an embed (title, link, ~600 chars, first image); KV news:seen (gids), errors news_err, GET /news runs it.
    Italian (same day, the user asked): newsMessage() asks Workers AI (binding AI in wrangler-eventi.toml, model llama-3.3-70b-instruct-fp8-fast) for JSON {title, type patch|manutenzione|evento|notizia, summary, points};
    embed = type emoji/colour, translated title, italic summary, 'In breve' bullets, image, link button to Steam; English fallback if the model fails. /news?redo=1 rewrites already posted ones.
    The official Discord's announcements: the user follows them with Discord's 'Follow' button (no API for bots outside that server).
    Team spaces (24 Nov, the user asked: 'each static team its own text channel, e.g. le carrozzine, give them the role, private channel'): syncTeamSpace() gives role '👥 <name>'
    (mentionable) to the members and keeps a private text channel '👥・<slug>' in category 『👥 𝐓𝐄𝐀𝐌』 (created by Gettulio, KV team_cat; Gettulio can't reorder categories it can't see (STAFF), so Mauro moved it after ⚔️ GIOCO on 24 Nov; @everyone denied, team role allowed,
    Gettulio member overwrite; admins see it anyway, Moderatore/Helper don't). KV teams[slug].role/.ch/.sv (members already given the role: only the difference is synced).
    Runs after /team crea|aggiungi|togli|imposta; the */15 cron syncs 1 team out of sync per run (subrequest budget), GET /tick up to 4; errors KV team_err (/status 'team').
    /team elimina deletes the role and ARCHIVES the channel ('🗄️・<slug>', admins only, note posted): channels are never deleted by the bot.
    First one, 24 Nov: 'Le carrozzine' (10/10) -> role 👥 Le carrozzine + #👥・le-carrozzine, set up by the cron right after deploy. Gettulio has no member-list access (403): counts go through Mauro.
    Read-only channel '👥・team' (ita.py, after 🔥・ludra): ONE Gettulio message listing every team (teamBoard(), KV teams_msg = 'channel:message'), rewritten after each
    /team change and by /tick; the cron posts it once if missing (re-posts only when the message is gone: 404).
    Corroded Decontamination Facility (25 Nov 2026, the user asked: 'nel comando raid aggiungi il nuovo raid'): /raid has an optional choice 'raid' (ludra = default |
    corroded). RAIDS in eventi.js = {name, emo, color, info(t)}; rooms keep R.raid (missing = Ludra). Same room of 10 (on Global every Sanctuary is 10 players in
    two parties of 5), same channel #🔥・ludra, same Ping Ludra; Corroded rooms use ☣️ and green for the board, the room role and the party voices, and the board adds
    a line about the Global event (25 Nov - 16 Dec 2026, official patch notes: stats normalized to the event boss Bargott, Item Level 2,100+) until 16 Dec 07:00 Rome.
    Team board title is now '👥 Team dei raid'. 29 Nov (the user asked): fixed voice '🦠 Corroded' in VOCALI under 🔥 Ludra (created by hand in Discord: GitHub is
    flagged and Discord can't be reached from Claude's cloud session; it is in ita.py so a later ita-apply keeps it). Discord guide texts (ita_msgs.py, ita.py topics) updated in the sources only: not re-posted.
    /kuru (28 Nov 2026, the user asked): Gettulio answers with an embed showing https://aion2italia.com/img/discord/kuru.gif (italia-site): the user's 23 s clip
    (dance + cat on a beach), cropped to 800x650 at x 560 / y 190 of the 1920x1080 frame so no HUD shows (the name tag drops to y 120-181 during a camera pan at
    12.6-13.2 s, HP bars start at y 845), 360 px wide, 12 fps, 128 colours, 9.2 MB.
  * Ciro (was Marcello) = ita-mod (mod.js): /avverti (3rd = 1 h timeout) /avvertimenti /azzera-avvertimenti /timeout /togli-timeout /kick /ban /sban /pulisci, all logged in 🧹・log;
    tickets in 🎫・ticket (tk:open:segnalazione|idea|aiuto -> private thread, tk:close:<uid>); /setup also owns the AutoMod rules (mention spam 15, invite links, Kinah selling,
    spam; the single-instance types are taken over from older rules). Its role got Manage Server for AutoMod.
- Content (11 Nov): scripts/discord/ita_msgs.py (Discord setup mode itamsg, re-run safe: replaces Mauro's own messages, forum posts once by title): banners img/discord/ita/*.png
  (1200x300, Playwright from bg/abyss.svg, top line 'AION 2 · COMMUNITY ITALIANA'), rules (14 + sanctions), server guide, market (site buttons), comandi-bot (pinned list of
  all four bots), cerca-gruppo how-to, pinned+locked posts in the forums domande / guide / legioni (legion template), patch-e-news intro; it also re-posts Alberto's
  role board in order (Interessi, Ping, Force PvP, Ruoli automatici, each with a banner) and sets Mauro's KV cfg:alert_channel to 🤖・comandi-bot.
  Force PvP roles (Corridors, Abyss Bosses, Duty, Spacetime Rift, Battlefield; mentionable, separator 'Force PvP') + AutoMod 'Force PvP solo in #pvp-abisso' (ita.py).
- Mauro: no guild commands there any more (register.mjs puts [] for that guild); its global commands (/item, /character, /verify…) still show (12 Nov: Mauro answers every /verify* there with 'use Alberto's /verifica'); hide /verify* in the server's
  Integrations settings if confusing.

## #💎・sostenitori (28 Nov 2026, the user asked: thank boosters and Ko-fi supporters automatically, with a list; Italian community)
- Channel '💎・sostenitori' at the end of 『📢 𝐈𝐍𝐅𝐎』 (Discord setup mode 'sostenitori' = scripts/discord/ita_supporters.py: INFO's overwrites, read-only for members;
  then calls Mauro's GET /sostenitori). Code = bot/src/sostenitori.js (Mauro, imported by index.js): supportersTick() in the */15 cron (works once an hour, or at once
  when the list is missing): member list -> new premium_since = 'Grazie @x per il boost' (the booster is pinged) + list; first run = baseline (28 Nov: 1 booster).
  ONE list message (KV sup:msg): '💎 Chi sta boostando il server' + '☕ Sostenitori su Ko-fi' (public names, ×count, newest first, + anonymous count) + Ko-fi button.
- Ko-fi webhook: POST https://aion-market-bot.aion2-market.workers.dev/kofi (form field 'data'), checked against the Worker secret KOFI_TOKEN (repo secret KOFI_TOKEN,
  put by bot.yml; set by the user on 28 Nov 01:15 with the Webhook URL in Ko-fi (ko-fi.com/manage/webhooks), Mauro redeployed: kofiReady true). Check: setup mode 'kofi-check'.
  Public support = embed 'Grazie <name>' (+ their public message, mentions neutralised); private = 'Un sostenitore anonimo' (counted in sup:anon); renewals update the list silently;
  Ko-fi's 'Send a test' (zero transaction id) -> note in 🧹・log; retries skipped (sup:tx). Email and amounts are never stored or shown. /timers/status: sup, kofi, kofiReady.
  Tested locally against a fake Discord (/tmp/supt/run.mjs). privacy.html on italia-site has the row (IT + EN).
- 28 Nov night: after three looks (banner embeds, then 'grazie del caffè <name> <33') the user said 'non mandare proprio messaggi': NO thank-you messages
  at all (boost or Ko-fi); Mauro only keeps the list (with the Ko-fi button) up to date. GET /sostenitori?clear=1 (setup mode 'sostenitori-clear') deletes
  Mauro's leftover thank-you messages: run it only when the user says so. Past supports: setup mode 'kofi-add <pub 1|0> <thank, ignored> <name>'
  (Mauro /kofi-add with the sha256(DISCORD_TOKEN)[:16] key): 28 Nov 'leeife' (public, thanked; donated before the webhook existed).

## Community events (28 Nov 2026, the user asked; Italian community)
- Plan: a points season with several challenges at once; the top scorer wins a 10 euro voucher (Discord Nitro / Amazon / Steam), sent by the staff (the bot never
  handles codes). Challenges: fashion week (a theme every 2-3 days, vote), lucky screenshot of the week (vote), treasure hunt (staff posts a map spot, members send
  their own screenshot from the same spot privately), 5v5 PvP (teams play 10 Arena matches, points per win; cross-server grouping still to test), invites (points per
  newcomer who gets verified, capped). Merit only: no draws, no purchase/donation/boost needed (DPR 430/2001 excludes prizes for personal merit).
- POINTS (28 Nov night, after several rounds with the user). His rules: treasure hunt DAILY and worth least per find (1), fashion theme EVERY 2 DAYS with one winner,
  lucky screenshot over the WHOLE WEEK ranked by stars (not one winner), PvP 0.5 per win (low-CP players not crushed), invites capped; seasons of 1-2 weeks;
  then: 'in a 1-week season all challenges must weigh the same, invites ~6%'. Tuned by grid search on Monte Carlo seasons (30 players; /tmp/opt1w.py in that session;
  weight = share of the season winner's points). 1-week result: fashion 23%, colpi 23%, caccia 24-25%, PvP 25%, inviti 5%; winner ~11 points; won by one challenge
  alone 7% of the time. Without the hunt cap the daily hunt alone was 34-42%; invites at 1.5 points jumped to 9%, so 1 point (≈5%, closest to the 6% asked).
  * caccia al tesoro: one clue a day, 1 point to everyone who finds the spot, max 4 points a week;
  * fashion week: theme every 2 days (3 a week), 4 points to the most-starred post; the winner of a theme cannot win the next one (runner-up gets it); ties = both;
  * colpi di fortuna: weekly ranking by stars, 1st 5, 2nd 4, 3rd 4, 4th 3, 5th 2, 6th-10th 1; only each member's best post of the week counts;
  * PvP: 0.5 points per win over 12 Arena matches per team (max 6; with 10 matches PvP weighed ~21%), every result sent (losses too);
    28 Nov: the user says the 5v5 Arena can be done (cross-server OK); he will first ask how many want to play, then choose teams of 3 or 5;
  * inviti: 1 point per newcomer who names you in /verifica, gets verified and is still there at the end; max 4;
  * votes: only verified members' stars, never your own; 1 vote per fashion theme and 3 per week for screenshots: more stars = the vote is split among them.
  * 2-week season NOT tuned yet: the same rules per week drift to caccia 28%, PvP 29%, colpi 18% (retune when the user picks 2 weeks).
- VOTING (28 Nov, the user chose): colpi di fortuna = free ⭐ reactions on the forum posts all week, counted by Gettulio on Sunday evening (rules above).
  Fashion = NO finalists and NO native Discord poll (max 10 answers): at each theme's close Gettulio posts ITS OWN poll with every entry: photos as numbered
  embeds (10 per message) + string selects (25 options each, 5 per message), one vote per member changeable for 24 h (the next theme already runs), results
  hidden until the close, verified-only and no self-vote checked AT CLICK TIME (ephemeral refusal); then winner, 4 points, tag 🏆 Vincitore, no-two-in-a-row rule.
- POLL CODE (28 Nov night): ita/sondaggi.js (imported by eventi.js): createPoll / pollPress (custom_id fv:<id>:s<k> select, fv:<id>:close staff button) / closePoll /
  pollsTick (in the */15 cron, closes one expired poll per run) / testPoll. Votes = KV keys fvv:<id>:<uid> with metadata {n} (no race), fv:<id>, fv:open; ties share
  the place and all win; P.skip = last theme's winners (no two in a row); /status shows poll + polls_open. Tested locally against a fake Discord (/tmp/fvt/run.mjs):
  vote, same vote, change, self-vote refusal, unverified refusal, staff votes, non-staff close refused, results, menus removed. Live TEST poll (mode 'fvtest',
  check with 'fvcheck'): post '🗳️ Votazione · Prova del sondaggio' pinned in 👗・fashion-week (staff-only), 12 images all loaded by Discord, entry #1 belongs to
  the server owner (self-vote demo), no points, closes by itself after 24 h. Not done yet: themes (staff command + auto start every 2 days), points ledger, classifica.
- Gettulio's Message Content intent is ON since 28 Nov (the user asked and gave permission; Discord setup mode 'intent' = scripts/discord/intent.py sets the
  limited flag 1<<19 with PATCH /applications/@me): it lets Gettulio read the images of the event forum posts. Check right after: 11 of 17 recent messages in
  #screenshot-e-clip showed their attachments. Use it ONLY for the event posts; mention it in privacy.html when the event code ships.
- Channels: scripts/discord/ita_events.py, Discord setup mode 'eventi' (created 28 Nov, STAFF ONLY until the launch): category 『🏆 𝐄𝐕𝐄𝐍𝐓𝐈』 after GIOCO/TEAM with
  📣・eventi, 🏆・classifica, 👗・fashion-week + 🍀・colpi-di-fortuna (forums, gallery layout, ⭐ default reaction, tag Vincitore), 🗺️・caccia-al-tesoro, ⚔️・torneo-pvp,
  💬・eventi-chat; 📥・invii-eventi in STAFF. Mode 'eventi-open' = launch (Verificato posts/chats as planned in CHANNELS, Ospite reads): run it ONLY when the user says so.
  Mode 'eventi-audit' prints category position changes from the audit log (Discord logs none for bulk moves).

## Concept-art friends' server (not Aion; the user's academy friends, guild 1565296605257670727, Mauro is admin there)
- scripts/discord/art.py (Discord setup mode art-plan / art-apply): never deletes; renames Discord's defaults, creates INFO (benvenuto/regole/annunci read-only),
  STUDIO (wip, forum aiuto with tags — the user dislikes the word 'critica': use 'aiuto', lavori-finiti, sfida-settimanale, studi), RISORSE, CHIACCHIERE, VOCALI; specialty roles via the picker rp:spec (generic rolePick).
- Worker artChallenge(): every Monday 10:00 Europe/Rome a brief from ART_PROMPTS in #sfida-settimanale + a thread (KV art:n, art:last, cfg:art_channel, art_err).
  Mauro's Aion slash commands are global, so they also show there (hide them in that server's Integrations settings).

## Screenshot verification (on Mauro: the user couldn't reset a new bot's token; the separate verify/ Worker was removed again)
- /verify-setup (admin, in that server; English only, renamed from /verifica on 29 Oct): creates role 'Verified', '✅・verify' (everyone reads, can't write; instructions message) and '🛡️・verify-requests'
  (hidden; admin roles + Mauro). KV vcfg:<guild> = {role, ch, mod}. It does NOT hide the rest of the server (the admins decide: remove View Channels from @everyone, give it to the verified role).
- /verify character:<autocomplete server:id, EU servers, Marchutan (2305) results first> screenshot:<attachment>: Mauro posts the official character (name, class, level, server, legion, CP, avatar) + the screenshot
  in the mod channel with ✅ vf:ok:<uid> / ❌ vf:no:<uid> (modal vfm: with an optional reason). Approve = card deleted from the mod channel (verifyClean also drops cards of already-verified members) + role + nick (in-game name) + class role (server role named like the class, CLASS_ROLES; others removed) + DM; reject = DM with reason.
  /verify-user user:<member> character:<autocomplete> (moderators; command visible to Manage Roles by default): verifies someone directly, no screenshot,
  may move a character from another account (old vlink dropped). Both paths go through applyVerify().
  /verify-remove user:<member> [keep_access] (moderators, 1 Nov): drops vlink/vchar/vreq; unless keep_access also removes the verified role + class roles and resets the nick.
  Not sent to the Exposed bot (its API has no delete).
  KV FREE LIMIT 1,000 writes/day was hit on 29 Oct (sweep every 3 h + error notes every run): now putErr() writes error notes only when they change,
  the legion sweep rotates by clock (no cfg:sweep_at) and refreshes a member every 12 h, hist is written only on change; verification no longer needs
  KV writes (the ✅ button carries vf:ok:<uid>:<server>:<id>, all KV writes in it are best effort).
  'Temporary Access' role + button vt:get (29 Oct) — CLOSED 30 Oct: role deleted (38 holders lost access), button gone; tempAccess() now answers 'closed'.
  vreq stores the card's message id (msg): a request blocks a new /verify only while that card still exists; failures go to KV verify_err
  (the background part is wrapped in a catch that answers the member).
  KV vreq:<g>:<uid> (14 days), vlink:<g>:<uid>, vchar:<g>:<server>:<id> (one character per account), separate from the Legione's link:/linkc:.
  Moderators = Administrator / Manage Server / Manage Roles / Manage Messages / Moderate Members / Kick Members. No AI check yet (would need an API key secret). In privacy.html.

- Live on MarchutanEU AION2 (guild 1564968231410864160, English server): set up by scripts/discord/verify_setup.py (mode vsetup-plan/apply), texts in English
  (commands /verify and /verify-setup, English only, no Italian localizations). Approval gives the existing role 'Marchutans'; #✅・verify (top, hidden from Marchutans but visible to Admins/Moderator; @everyone CAN send — Discord hides the command box otherwise — slowmode 5 min, the cron's verifyClean() deletes every message not by Mauro) and
  2 Nov: #📜・server-rules = Mauro's message (banner img/discord/rules.png + embeds General 1-10, Voice 11-13, Aion 2 14-18 (new: fair play, no RMT, honest verify,
  language channels, no leaks), sanctions); the old text message by _zer0zinga_ must be deleted by a human (Mauro can't read other users' messages: no Message Content intent).
  #🧭・server-guide (2 Nov, 2nd in 📌 INFO, read-only, Marchutans): two Mauro messages = banner img/discord/guide.png + one embed per category (INFO, NEWS, GENERAL, MARKET,
  INTERNATIONAL, PVP·SIEGE·ABYSS, CLASS CHATS, PVE, LEGIONS, MEDIA, VOICE) with each channel's purpose (staff and LEADERS not described). Re-post it when channels change.
  #🎫・support (2 Nov, last in 📌 INFO; Marchutans view + write only inside threads, Admins/Moderator full): buttons st:open:idea|bug|help -> supportTicket()
  opens a PRIVATE thread '<emoji> <kind> · <username>' with the member + pings Admins/Moderator; 🔒 st:close:<uid> (opener or mod) archives+locks; one open ticket each.
  #💎・boosters (2 Nov, last in 📌 INFO, read-only, Marchutans): '📜 Boost history' (posted once: system-channel boost messages types 8-11 + current boosters'
  premium_since) and '💎 Current boosters' (edited by boostLog() from gsSweep's member list); each new booster gets a thank-you line. KV boost:seen {uid: premium_since}
  (baseline on first run, written only on change), errors KV boost_err.
  Category '💰 MARKET' (right after 💬 GENERAL, Marchutans only): 🌐・market-site (read-only, banner market.png + site features + link buttons), 🤖・market-bot
  (command channel, slowmode 5 s, pinned command list free/booster, banner market-bot.png). (💱・wts-wtb was made and deleted the same day: player trading doesn't work that way on Aion 2 global.)
  1 Nov: in #verify only /verify works (the request handler answers every other Mauro command there with an ephemeral note; reads vcfg.ch) and every other bot
  (its managed role + its member) is denied view/send/threads/reactions there (bots with Administrator ignore overwrites).
  #verify instructions (30 Oct): ONE Mauro message = big markdown headings (3 steps incl. how to screenshot) + video media/verify-howto.mp4 (user's recording,
  cropped, voice panel blurred, no audio); verify_setup.py re-runs no longer touch it.
  #🛡️・verify-requests (Admins, Moderator), #🆘・verify-help (under #verify: @everyone can write, Marchutans can't see it, Admins/Moderator answer; slowmode 30 s). All categories are hidden from @everyone and visible to Marchutans (NEWS too since 30 Oct): a member with no role sees ONLY #server-rules (read-only), #verify, #verify-help, #verify-now.
  29 Oct: scripts/discord/vreset.py removed Marchutans from 141 unverified members (kept: verified, bots, Admins/Moderator; ids in KV vreset:<g>) and made
  #📢・verify-now (only role-less members see it; Admins/Moderator write and @everyone-ping it). Mode vresetfix-apply = nick + class role for already-verified members; vresetcls-apply = unverified members lose class roles (53 removed on 29 Oct).
  #❓・questions (💬 GENERAL) is a FORUM since 3 Nov (same permissions; tags Market/Crafting/Classes/PvP/PvE/Gear/Discord/Other/Answered); old text channel = '🗄️・questions-archive' (read-only, end of the category).
  #🏰・legion is a FORUM since 29 Oct (only role 'Legion Leader' + Admins/Moderator post and reply; Marchutans/Temporary Access/Faction-Leaders read and react; tags Recruiting/Event/News/Info); the old text channel is '🗄️・legion-archive' (read-only).
  Language channels in '🌍 INTERNATIONAL CHANNELS' (hidden from @everyone, Marchutans see it): 🪆 russian, 💃 spanish, 🥐 french, 🥨 german, 🥟 polish, 🍕 italian, ⛰️ balkan, 🌲 romanian — typical emojis, not flags (Windows Discord shows flags as letters; user's choice).
  1 Nov: each language channel is visible ONLY to its language role (Russian, Spanish, French, German, Polish, Italian, Balkan, Romanian) + Admins/Moderator; members pick
  them in '🎭・pick-your-roles' (was pick-your-language; top of the category, Marchutans read-only) from Mauro's menu rp:lang (generic rolePick, English replies on MarchutanEU).
  1 Nov tidy-up: category '📌 INFO' (first; @everyone reads, nobody writes) = 📜・server-rules + 🎭・pick-your-roles; staff channels (just-staff, siege-staff,
  bot-staff, verify-requests, logs, roles, raidprotect-logs, jobs) in the user's 'staff' category (FIRST category, then 👑 LEADERS, then 📌 INFO; channels keep their own permissions); only verify-now / verify / verify-help
  stay outside categories. Someone added 🍲 lithuanian: role Lithuanian (board + LANGS_R) like the other languages; 🌻 ukrainian back to role-only.
  Same channel: menu rp:style (roles PvE / PvP) and a note on the Gear Score roles. 🌻 ukrainian (role Ukrainian) added after russian.
  Role groups with SEPARATOR roles: 'Class', 'Gear Score', 'Languages', 'Playstyle' each followed by many U+3164 (Hangul filler) so the pill fills the whole row
  in the profile, like other servers' headers (user wanted it plain, no ✧･ﾟ: decoration; SEPS/sepRole in index.js match the name start + U+3164),
  each directly above its roles in one block where the class roles were; a member holds a separator only while holding a role of its group (setGroup(), rolePick).
  Gear Score tiers 'GS 700+' 'GS 1400+' 'GS 2100+' 'GS 2500+' 'GS 2800+' 'GS 3000+' (one at a time, official ItemLevel; below 700 none): set on verification (applyVerify -> setGs),
  by /refresh (MarchutanEU guild command, registered in register.mjs meuCommands) and by gsSweep() in the cron: 10 verified members per run by clock rotation
  (Discord member list + KV vlink reads + charProfile, no KV writes) = everyone about once a day at 1,000 members. Errors in KV gs_err (/timers/status 'gs').
  /verify-remove also drops the GS tier, the class role, All Classes and the separators left empty.
  'Server' separator (1 Nov): over the staff/community roles (Admins, Moderator, Bot Moderator, LanguageModerator, *-Mod, and everything between it and the Class separator:
  Server Booster, Faction-Leaders, Shotcallers, Marchutans; not the bots' 'bot' role). Mauro can't place it above 'bot', so an admin must drag it above Admins by hand.
  sepGroups()/fixSeps() in index.js: applyVerify, /verify-remove and gsSweep (10 members per cron run) keep every separator in sync.
  Separator names are bold sans letters (𝗖𝗹𝗮𝘀𝘀, 𝗦𝗲𝗿𝘃𝗲𝗿…; plainBold() maps them back) + U+3164 padding.
  #🎭・pick-your-roles = role board (1 Nov, template like other servers' role boards, Aion look): per section a banner embed (img/discord/roles-languages|playstyle|classes|gearscore.png,
  1200x300, rendered with Playwright from bg/abyss.svg + Cormorant Garamond) + an embed listing 'emoji ➜ @role' + grey buttons rb:<roleId> (emoji + member count;
  roleButton() toggles, only PICKABLE roles; pickCounts() in gsSweep refreshes the counts hourly) and, for Gear Score, a 🔄 button gs:refresh (= /refresh).
  The old select menus rp:lang/style/peek were deleted (rolePick still handles them).
  Force roles (3 Nov): Corridors / Abyss Bosses / Duty / Spacetime Rift / Battlefield (FORCE_R, mentionable, under PvP in the Playstyle group, buttons in the Playstyle section of the board);
  AutoMod rule 'Force pings only in #pvp' (regex <@&id>, exempt channel ⚔️・pvp + Admins/Moderator) blocks pinging them elsewhere.
  🧙 CLASS CHATS (1 Nov): each class channel visible only to its class role + 'All Classes' (peek role, menu rp:peek in #pick-your-roles; gives NO class role) + Admins/Moderator.
  '🎙️ Podcast' voice (Caller speaks, others listen) was made 29 Oct and later deleted by someone on the server; role 'Caller' still exists.
  30 Oct (user agreed): server switched to COMMUNITY (rules channel = server-rules, updates = staff, verification level low, explicit filter all) to allow
  Stage channels; '🏯 Siege Stage' (type 13, top of VOICE CHANNELS): Marchutans listen + raise hand; Shotcallers, Caller, Faction-Leaders, Admins, Moderator are stage moderators.
  Class = ROLE ICON (server is boost level 3): each class role has the official class icon, Discord shows it right after the name; nicknames are the plain
  in-game name (the Unicode emoji prefix tried first was removed on 29 Oct: the user wanted the class icons; custom emojis can't go in nicknames).
  Server emojis (29 Oct): :gladiator: … :chanter: (official class icons, NCSOFT CDN), :hidden_cube: (ours), :aion_market: (site logo).
  29 Oct 20:05: 26 channels had their own permissions with @everyone able to view (unverified saw them): all synced to their category
  (legion forum/archive keep their extras, View copied from the category). Channels outside categories: verify*, staff/logs/roles (Faction-Leaders see staff/logs/roles).
  Legion section (30 Oct): pinned+locked example post '📌 How to post your legion (example)' in the forum = one compact text post with an emoji line per field
  (the user didn't want an image; img/discord/legion-example.png is unused), then 4 rules (title format, one post per legion, Recruiting tag, Legion Leaders only). Fields: legion level,
  leader+officers,
  languages, focus, style, members x/128, classes wanted, requirements, play times in server time CET, siege/abyss, Legion Hall, voice, how to join; facts:
  128 members at every legion level 1-20, ranks High Commander / Elite Officer / Soldier, Asmodian halls Altgard/Morheim — MetaBot.GG legion guide).
  #🎫・legion-leader-tickets (was legion-leader-apply; vcfg.lapp): button lt:open -> legionTicket() opens a PRIVATE thread '🎫 <username>' with the member and
  pings Admins/Moderator; ✅ lt:ok:<uid> (mods) gives 'Legion Leader' and archives+locks, 🔒 lt:close:<uid> (opener or mod) closes. One open ticket per person.
  Verified members can only write inside threads there. /legion-apply is no longer registered (legionApply/legionDecide kept as dead code).
  Category 👑 LEADERS (29 Oct): 👑・leaders-chat + 👑 Leaders voice, only Admins, Moderator, Legion Leader, Faction-Leaders (@everyone hidden).
  Channel look: scripts/discord/mstyle.py (mode mstyle-plan/apply): same channels renamed '📢 NEWS' / '📣・announcements' / voice '🌌 Abyss' (light style, user's choice).
  30 Oct: someone added RaidProtect (captcha bot, role 'Unverified' on join, channels verification / typing-prohibited / raidprotect-logs). It has the 'bot'
  role (Administrator, same position as Mauro's top role) so Mauro can't kick it: Unverified no longer hides our verify channels and was removed from 6 members;
  the user has to remove RaidProtect in Server Settings → Integrations.
  Carl-bot was giving Marchutans to everyone (autorole / reaction role, seen in the audit log): that must be switched off on carl.gg, otherwise nobody needs to verify.

- 22 Nov 2026 (the user asked): ALL market stuff removed from MarchutanEU: category 💰 MARKET + #🌐・market-site + #🤖・market-bot deleted, the MARKET part of
  #server-guide dropped, marketOff() (replaces the booster perk boostOnly) answers every market command/button there 'not available on this server',
  watchDigest is off (it was MarchutanEU boosters only), the boosters footer no longer mentions perks, movers.py posts only on the Italian community.
- MarchutanEU #📰・news (26 Nov 2026, the user asked): meuNews() in Mauro's */15 cron posts every new official AION 2 announcement from Steam (same feed as Gettulio's
  Italian #patch-e-news), in ENGLISH (no translation), embed with type emoji (maintenance/patch/event/news by title), ~1,500 chars, first image, button to Steam.
  Channel found by name (…news); KV meu:news:seen (first run posted only the newest: '[Notice] Hall of Fame & Ludra Hunt Updates'), errors news_err in /timers/status,
  GET /news runs it; Discord setup mode 'meunews' runs it and lists the channel's last messages.
- Exposed bot (31 Oct, the user agreed; Vagari's siege/party-search bot): applyVerify() POSTs every MarchutanEU verification to https://onlyexposed.tech/api/app/characters
  ({players: [{discord_id, characters: [{name, server, character_id}]}]}, Bearer = repo secret EXPOSED_API_KEY, put on the Worker by bot.yml); exposedBulk() in the cron sends
  everyone already verified once (KV exposed:bulk = {n, t}; errors in exposed_err; both shown by /timers/status). A failed push (their 502s) goes to KV exposed:retry, re-sent by the cron. Without the secret nothing is sent.

## No Legione on the site (29 Oct, the user asked)
- The site no longer mentions the Legione: no guild line / 'Entra nel nostro Discord' in market.html's footer, no Legione panel on the home, no roster in Personaggi
  (empty search = a hint; drawRoster/loadLegion are dead code), the Worker's public /legion routes are switched off. Mauro still runs its Legione features
  inside the Legione Discord (gate, /collega, /legione, progressi, traguardi, timers) — the user chose to keep those. Do not add Legione branding back to the site.

## Logged-in extras on aion2italia.com (27 Nov 2026, the user asked; details in the italia-site CLAUDE.md 'Logged-in extras')
- bot/supabase.sql 27 Nov block, run once by the user in Supabase -> SQL Editor (tested locally on PostgreSQL 16 with a mock auth schema, idempotent):
  profiles.data jsonb {ls, dm, digest}; tables members (verified character by Discord id) + progress (discord_id, char_id, day, cp, gs), RLS on, no policies;
  record_members(jsonb) / forget_member(did) / all_alerts2() / digest_users() = service_role only; my_member() / my_progress() = authenticated (own Discord id).
- Alberto (ita/verifica.js): applyVerify, /aggiorna, 🔄 and the sweep (one call per run) send record_members; /verifica-rimuovi sends forget_member; errors KV sb_err
  (/status 'supabase'). Same day the check (Discord setup mode 'sbcheck', scripts/sb_check.py: counts only) found the sweep dying on 'Too many subrequests' (10 members
  per run > 50 calls): now windows of 6 rotating with the clock, every fetch counted (SUBREQ), the sweep stops at 38 calls (22 in the hourly setup run).
  Mauro clears alert_err after a good run. ita.yml puts SUPABASE_SERVICE_KEY on ita-verifica; SUPABASE_URL is in wrangler-verifica.toml.
- Mauro (bot/src/index.js): checkAlerts reads all_alerts2 (fallback all_alerts): dm users get the alert by DM (2 calls), channel as fallback; watchDigest is back
  in the cron for everyone in digest_users (18-22 Rome, index % 16 per 15-min slot, max 8 per run, their own server's prices); errors KV digest_err.
- Discord setup mode 'classicons' (scripts/class_icons.py): prints the 8 official class icons as base64 (used for the Daevanion page).
