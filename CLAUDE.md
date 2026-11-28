# Aion 2 Market Italia

Site of the Italian Aion 2 community: https://aion2italia.com (domain bought by the user on 12 Nov 2026).
Hosting: Cloudflare Pages, project 'aion2italia', deployed by .github/workflows/cloudflare.yml on every push to the 'italia-site'
branch of BenzoDaeskiSumi/aion-market (the site's code lives on that branch, not in a repo of its own: Claude can't create repos).
www serves the same site (Pages _redirects cannot redirect between hosts; a Cloudflare Redirect Rule would).
The repo's CLOUDFLARE_API_TOKEN can deploy Pages but has NO DNS permission: the two CNAME records (@ and www -> aion2italia.pages.dev, proxied)
were added by the user in the Cloudflare dashboard (the workflow only creates them when missing, and fails harmlessly without the permission). pages.yml (GitHub Pages) is kept for a future own repo but unused.
Created 12 Nov 2026 as an Italian-only redesign of the original tracker (repo BenzoDaeskiSumi/aion-market, English, Marchutan only).
The user is Nicola (Benzodaeskisumi), Italian: answer in Italian. Read the original repo's CLAUDE.md + docs/HANDOFF.md for the data
pipeline, Mauro (the Discord bot) and the user's rules; this file only covers what is different here.

## What this repo is (and is not)
- Static site, no build step, classic scripts with shared globals loaded in order (same as the original).
- NO DATA and NO SYNC here. Everything is read at run time from the original site (js/base.js `SRC`):
  data/s/<server>/{summary,meta}.json + h/<slug>.json, data/servers.json, settings.json, icons.json + icons/, recipes.json, db/items.json,
  data/map/*, img/mapicons/, map/tiles/. Cross-origin from aion2italia.com: works because GitHub Pages sends Access-Control-Allow-Origin: *.
  Locally SRC = '/aion-market/' (serve a folder that has both sites side by side). If the original site moves, change SRC.
- Rules for numbers still live in the original repo's scripts/sync.py; craftEngine here (js/craft.js) is a 4th copy to keep in step
  with js/craft.js, js/overlay.js and bot/src/index.js there.
- Same Supabase project and same Mauro Worker as the original (js/account.js, BOT in js/base.js): one login, favourites and alerts
  shared by the two sites. https://aion2italia.com must be in Supabase → Authentication → URL configuration → Redirect URLs, or the Discord login fails.

## Differences from the original
- Italian by default, English since 25 Nov 2026 (see 'English' below). Write UI text in Italian (+ its English, see below); item names, Market
  categories and game terms stay in the game's English in both languages. js/base.js keeps no-op NAMES/iname for the tracker scripts.
- Every synced server (23 EU Asmodian ones today; Elyos servers are NOT synced by the original pipeline yet): header picker
  (#srvbtn + #srvpop, hidden <select id="server"> is the source of truth and fires 'change'), ?s=<id>, localStorage 'aion-server'.
- Cross-server price comparison: one request per server to h/<slug>.json (last row = current price).
  Home board (js/home.js) and 'Sugli altri server' in the item details (drawCompare in js/main.js).
- Sections: Market, Crafting, Database (views of market.html, ?v=craft|db), Calcolatore (calcolatore.html), Mappa (mappa.html), Guide
  (guide.html + guida-<classe>.html), Board Daevanion (daevanion.html), Community (community.html: Discord join through Mauro's /join, verification steps, the four bots).
  No Deals tab, no overlay, no service worker (only manifest.webmanifest). No Legione branding.
- Personaggi view REMOVED (25 Nov 2026, the user: 'ormai inutile'): js/chars.js deleted, no nav link; old links market.html?v=char[&ch=S:ID] are redirected
  by the first lines of js/url.js to calcolatore.html[?ch=S:ID] (the calculator looks characters up too). Mauro's /character links there as well.
- No links to the old GitHub Pages site anywhere (25 Nov 2026, the user asked): it is only the DATA source (SRC); footer, privacy, LICENSE and the bots point to aion2italia.com.

## Files
- tools/head.html, header.html, footer.html = the parts every page shares; after editing them run `python3 tools/chrome.py`,
  which rewrites the <!--head-->, <!--header-->, <!--footer--> blocks of every *.html (current nav item from <body data-page>;
  market.html also gets the Tax settings row; the Account row is on every page). Never edit those blocks by hand in a page.
- css/base.css = design system (tokens, fonts, header, server picker, buttons, footer). css/market.css = tracker.
  css/home.css, css/pagine.css (community, privacy, 404), css/guide.css, css/mappa.css.
- js/base.js first on every page (SRC, BOT, LANG/LOCALE/T, theme, language buttons, settings panel, server picker, SERVERS_READY, countVisit), then js/i18n.js
  and js/auth.js (Discord login, since 27 Nov 2026) on every page. Tracker: base, i18n, core, market, craft, db, ui, alerts, account, url, main (in that order). js/home.js, js/map.js, js/calcolatore.js, js/community.js,
  js/fyd-data.js + js/fyd-core.js + js/daevanion.js (Board Daevanion; js/fyd-worker.js runs the engine).
- fonts/: Bricolage Grotesque (wght only, opsz 36 / wdth 100 pinned) and Figtree as WOFF, subset to Latin, made with fonttools from
  google/fonts (OFL licences next to them). Self-hosted on purpose: visitors never contact Google. Do not add other families.
- .github/workflows/pages.yml: on push to main; scripts/selfhost.py only moves the supabase-js CDN script into lib/.

## Redesign tried and REVERTED (27 Nov 2026)
- Two passes ('Abisso': night indigo + Bodoni Moda; 'Abisso corretto': graphite + Instrument Sans only, home split with price ticks) were published for a few
  minutes and reverted the same day: the user prefers this look ('preferivo prima'). The code is in the branch history (d92ee8f955, f21e71d71a, reverted
  by the next commit). Don't propose a new overall redesign unless he asks; small fixes inside this design are fine.

## Design (redesign of 12 Nov 2026, the user said 'scegli tu')
- Two themes named after the two sides: Asmodae (dark plum, default) and Elysea (light); localStorage 'aion-it-theme',
  <html data-theme="elysea">; a 'themechange' event redraws the chart.
- Kinah gold (--accent / --accent-fill with dark text --on-accent) = selected or interactive. --up / --down = price movement.
  Grade colours (--g-*) are the game's and are used for nothing else. The tricolour appears once, as the small tag after the brand.
- Bricolage Grotesque (--display) for headings, big numbers and the picked item's name; Figtree (--font) for everything else,
  tabular figures for prices. Sentence case everywhere, no uppercase labels.
- The one bold element is the home board (one item on every server, cheapest first); the rest stays quiet.
- Phone (<= 760 px): sections as a scrolling strip under the header, item details as a bottom sheet (body.sheet-open).

## Gear calculator (calcolatore.html, 23 Nov 2026, the user asked: 'much better than kisk.app', exact CP per stat roll)
- js/calcolatore.js + css/calcolatore.css; nav item 'Calcolatore' (tools/header.html); deep link ?ch=<NCSOFT server>:<characterId> (Mauro's /character, Alberto's /gear, old ?v=char links).
- Data: Mauro's Worker /char/search, /char/full (info + equipment + every item's detail + Daevanion nodes + titles + skills + pet/wings),
  /char/item?s&ch&slot&id&e (a worn item at another enchant level: the official site only answers with the character).
- Edits: sub-stat / stone rows (stat + value), enchant stepper; each edit = stat-key deltas; CP = sum of weight x delta x (1 + the character's % for that stat).
- Weights: SRC data/cpweights.json, written by the original repo's 'Combat Power tracker' (scripts/cp/track.py + fit.py, every 4 h): measured from real CP changes
  of a fixed panel of characters. Without the file the page says 'in calibrazione' and shows no CP numbers. Stat keys = scripts/cp/parse.py norm(): keep in step.
- Rolls (23 Nov, the user asked): data/rolls.json (original repo, scripts/cp/rolls.py, workflow 'Roll pools', weekly): per worn item MetaBot.GG's random-stat pool
  [stat, min, max, pct, chance%] + n rolls (n 0 = fixed lines, not editable); stones[mana|soul][grade][stat] = real values seen on players. Sub-stat select lists
  only the pool (with chance), slider min-max, a new stat keeps the roll quality; unknown item = nearest item of the same category/level ('stimato').
- Soul-bind skill lines (23 Nov, the user asked): subStats + subSkills share the slots (= subStatCount); each line can be a pool stat or a class skill +1
  (weapons/guards/rings active, the rest passive, from CH.skills); key skill_active|skill_passive|skill_dp, weight measured by the tracker ('valore in misura' until then).
  A piece never has the same stat or skill twice (6,765 pieces checked): menus leave out the other lines' choices.
- The CP readout is the page's one loud element; under 980 px it becomes a bar fixed at the bottom while simulating.
- Skills (23 Nov evening, the user asked after seeing shugo.gg): slot 'Abilità' under the gear (#gear-s, PICK 'skills') opens drawSkills() in the inspector: tabs Attive / Stigma / Passive
  (SKTAB), tiles with − level + (SK_MIN/SK_MAX: stigma 0-20, others 1-25), edits {id 'skill|<id>', kind 'skill', delta {skill_active|skill_passive|skill_dp: n}}; unequipped or not acquired
  stigmas in a <details>, not editable (they count only when equipped). CH.skills = official skill.skillList (level incl. gear/Daevanion +levels).
  Same evening (the user: 'levels 16-20 spike', 'show the total levels'): CP from cpweights.json 'skills' = lin per level to 20 + over per level above 20 + bonus at 12/14/16/20
  (unlock levels): skV/skCP/skJump; edits carry delta {skillcp: CP} (cpOf adds it as is). Panel: three total cards .sktots (levels per type = tabs), 'Il prossimo livello che rende
  di più', per tile a bar to 20 with threshold ticks + 'livello n: ≈ +x CP · sblocca un effetto'; the doll slot shows the totals per type. Soul-bind skill lines are priced
  where that skill's level sits (lineSkillCP; from = {sk, name, cat, v}). skill_* rows left the 'Quanto vale' table.
- 25 Nov 2026 (CP check, the user asked): data/cpweights.json is now MEASURED (version 2; original repo CLAUDE.md 'CP check'). totals() = {pre, m, fin} per multiplied stat:
  pre = visible flat + hidden base (W.base) or the typed in-game total / m; m = 1 + (base/god % + gear %)/100. A flat point = weight x m, '+1% Attack' = weight x pre / 100,
  a base/god point = own weight + its effects (effectsPerPoint: profile texts, 'Cooldown -x%' = Cooldown Reduction, else the fixed GODEFF table, 0.1% each).
  Skills: v2 'lv' table (CP of reaching each level) — skV/skCP/skJump (a level worth >= 2x its neighbours = unlocks an effect)/skJumps; drawSkills shows the measured scale
  as pills (.skscale, unlock levels in gold). Labels: no '≈' and no 'stima provvisoria' with v2; the 'Quanto vale' note shows the cross-validated typical miss (W.cv.new.median);
  real totals box: Attack, Critical Hit, Accuracy, Defense, HP (placeholders = our estimate). v1 files still work (old formulas), so the two deploys can land in any order.
- 23 Nov fix (a member reported it): the gear column spilled over the inspector on PC with long item names. Every grid track in .board/.doll is minmax(0, ..)
  and its children min-width 0; slot names wrap to 2 lines (full name in the title); .rinfo wraps. Check long names (e.g. 'Splendent Ebony Dragon Lord Ring') at 1000-1920 px.

- Grades and reroll advice (25 Nov 2026, the user asked: like kisk.app/scoring, our own data; original repo CLAUDE.md 'Gear grades and reroll advice'):
  js/meta.js (GEAR engine, loaded before js/calcolatore.js; ita/meta.js on main is an exact copy for Alberto: change both) + SRC data/meta.json (weekly, top Korean
  players per class). gearLines(slot) = the piece's soul-bind lines incl. simulated edits (row order: subStats then subSkills, 'added' lines dropped);
  gearPlan(slot) -> grade/score/best/rows/first/gain/tries. Shown as: a grade tag on every doll slot (.gtag, gold fill for S+ and BiS), the 'Voto per un <class>'
  block at the top of the inspector (metaBlock: score bar with this item's maximum, first reroll + targets in two tiers, route to S+ or 'massimo X', soul-bind
  note when soulBindRate < 100, 'Pezzo ideale per un <class>' = GEAR.ideal(): the slot's best lines ticked where the piece has them, 'il tuo ha x di queste n righe', 'non esce su questo pezzo' for a line its item can't roll, then the next 3 lines; Arcana and fixed pieces explained), and '#upg' Reroll consigliati (drawUpg: grade
  counts + up to 8 cards by points per try; click = open the piece). The shares are for GLOBAL items (original repo CLAUDE.md 'KOREAN POOLS ARE NOT GLOBAL ONES': 25 Nov the user saw Might/Combat Speed/Move Speed on accessories rated 0 and Perfect Chance missing on the torso; fixed in scripts/cp/meta.py globalize()). #upg is a grid item of .board: under the gear on >= 981 px (insp and side span 2 rows), after
  the inspector on phones. All texts via T().

## English (25 Nov 2026, the user asked: 'opzione lingua inglese, tutto tradotto')
- Italian stays the default. The <head> script (tools/head.html) sets <html lang="en" class="tr"> before paint when localStorage 'aion-it-lang' is 'en' or the URL has
  ?lang=en (?lang=it switches back; both are saved); .tr hides the page until js/i18n.js has translated it (1.5 s safety timeout). Switches: the EN/IT button in the
  header (#langbtn, one click, shows the other language) and 'Lingua' in the settings panel; both save and reload. LOCALE en-GB for numbers and dates.
- js/i18n.js = engine + EN dictionary + EN_RE patterns, built by Claude's session script from the main site's EN entries (same tracker strings) + this site's own:
  edit it directly now. tr() normalises whitespace, tries EN, then EN_RE, then ' · ' parts; a MutationObserver translates what scripts add later (text nodes +
  placeholder/title/aria-label/alt) and <title>. Skipped: [data-l], [translate="no"] (command names on the community page), elements with their own lang attribute,
  svg/script/style. I18N_MISS (Set) collects Italian-looking strings with no translation: check it in the browser console after adding UI.
- Sentences built in code with numbers/conditions use T(it, en) from js/base.js (calculator, map, community). Long texts are written twice in the HTML:
  <… data-l="it"> and <… data-l="en"> (css/base.css shows one): community, privacy, the Spiritmaster guide (EN copy with ids prefixed 'en-').
- RULE: any new Italian UI text needs its English (an EN entry, a pattern, T(), or a data-l="en" twin). Check: render the same views with ?lang=it and ?lang=en
  and compare the visible text (strings identical in both must be names/game terms only).

## Map (mappa.html, js/map.js; reworked 25 Nov 2026, the user asked: 'perfect it, add what other sites have')
- Compared with MetaBot.GG, AION2 Hub, Aion2.Online, Aion2Atlas, InteractiveMap.app, Questlog: added what they have and we lacked, data still MetaBot.GG only
  (other sites' datasets are not reused: no permission).
- Panel: regions, search (zones, bosses, dungeons, places AND gathering materials from data/map/items.json: rings every node that gives it in gold, other nodes fade;
  #hl chip to clear), 'Prossimi eventi' (D.timers: bosses + rifts with live countdown; server clock UTC+9 shared by all global regions per MetaBot/AION2 Hub/allthings.how,
  community data; local time shown), 'I tuoi progressi' (Hidden Cubes per group / Empyrean Traces marked found: localStorage 'aion-map-found' by MetaBot key,
  'aion-map-hidefound', reset per region), layers grouped (LGROUPS). Both boxes are <details> remembered in 'aion-map-open-<id>'.
- Popups: 'Segna come trovato', 'Copia link' (?m=<slug>&p=<layer>:<x>,<y> or zone:<id> opens that point), boss/rift countdowns. Zone labels open a zone card
  (level, PvP, description, monster/gathering types, found x/y). ?item=<name> (from the Market item detail 'Dove si raccoglie: apri la mappa', Gathering Material only)
  opens the region with the most nodes. Missing tiles show a note (#notiles). NAME_FIX: Abyss_Reshanta_D shown as 'Chaotic Outer Reshanta' (MetaBot's current name).
- MetaBot's API answers 403 to our weekly refresh since mid-November (original repo CLAUDE.md): the map data is the 11 Nov copy until they allow us again.

## Community page (25 Nov 2026, the user asked: 'keep it up to date with the commands')
- The bots' command lists come from SRC data/commands.json, written on every deploy of the original site by scripts/commands.mjs from the bots' own definitions
  (bot/commands.mjs, ita/commands.mjs): js/community.js renders them per bot (Italian/English descriptions, staff commands folded), the static lists in the HTML are
  only a fallback. Features that are not commands (channels, teams, news, progress...) are static text: update both data-l blocks when a bot gains one.

## Privacy / legal (25 Nov 2026)
- privacy.html = 'Privacy e note legali', IT + EN blocks: data table (login, alerts, verification, weekly progress, Ludra/teams/tickets, browser-only storage incl.
  language, calculator values, map progress), visit counter, the Combat Power study (hashed panel of ~2,000 characters; opt-out = add the character's hash to
  data/cp_exclude.json in the original repo: track.py drops it and its past records), providers (Cloudflare incl. Workers AI for news, GitHub, Supabase, Discord,
  NCSOFT icons, QuickChart), rights, copyright and trademarks. Contact = Discord (ticket with Ciro or DM Benzodaeskisumi), no GitHub links.

## Checks before pushing
- Serve both sites side by side and open every page at 1440 px and on a phone size, in both themes; no console errors, no horizontal scroll.
- Class names used by the scripts must exist in css/market.css (it was written from scratch for the markup the scripts generate).

## Ko-fi (27 Nov 2026, the user asked)
- https://ko-fi.com/benzodaeskisumi: plain link (no Ko-fi widget/script: the site loads no third-party scripts) in tools/footer.html ('☕ Sostieni il sito su Ko-fi',
  every page with the shared footer; mappa.html has none), section 'Sostieni il sito' on community.html (IT/EN), one line in privacy.html (payments stay on Ko-fi).
- Same day (the user asked: a button next to the server list, in a colour that stands out): header '.kofibtn' before #srvbtn in tools/header.html, coral #c93a37 + white
  ('☕ Sostienici' / EN 'Support us'; only ☕ under 1400 px since the Daevanion nav item, 27 Nov). The only header element not in the theme's colours.

## Unslop pass (27 Nov 2026, the user approved A, B, D of the audit; C = Discord button colour left as it is)
- A: numbers in the page language everywhere: js/core.js fmtK/fmtC/fmtP/fmtPct/fmtSales/fmtNum1 use Intl with LOCALE (it-IT 1.750.000, 1,77 Mln, −5,7%;
  English pages 1,750,000, 1.77M via en-US compact); market.js fmtY (chart axis) and craft.js use them too. No d3.format left for numbers.
- B: home board shows the 10 cheapest servers + yours (rank from data-r, dashed line above it when it is further down) and a 'Mostra tutti i N server' button
  (#ball, toggles .board.all); hero text vertically centred against the board.
- D: calculator 'Quanto vale ogni statistica': stats worth ~0 CP (Perfect Chance, regen, PvP…) moved under 'Non contano nel Combat Power' with 'non conta nel CP'.
- Character search (27 Nov 2026, the user asked: 'show the list in all that empty space, like kisk'): #cres is no longer a dropdown but a grid of cards under the search
  (.cgrid/.ccard: avatar, name, class from /char/meta pcId, level, server, faction; '<n> personaggi trovati'; 'Mostra altri' loads the next page of 20). Arrows move between cards.

## Board Daevanion (daevanion.html, 27 Nov 2026, the user asked: 'integra questo programmino', FYD by a guild mate; permission given, the author wants NO credit)
- FYD = 'Forge your Daevanions', a desktop app (Tauri) + web page that plans the six Daevanion boards. Source the user sent: FYD.rar (index.html, a Cloudflare Worker
  that only served that page, the Windows installer, FYD-Guida.pdf). Not in the repo; the installer is not hosted.
- How it works: per class, boards Nezekan/Zikel/Vaizel/Triniel (one 'main' pool, max 570 points; 416 default = level 45 + shops), Ariel (PvE, own pool, max 232,
  default 120) and Azphel (PvP, own pool, 232). Node types: start (star), stat (circle; cost 4 = diamond), skill level (hexagon; cost >= 3 = active skill, 2 = passive).
  The visitor sets stat importance 0-5/★ (★ = weight 12) per point (weights scaled by the cheapest cost of one unit of that stat), skill importance (★ = core,
  maxed first; active x3, passive x2), optional node caps per stat, points per pool. js/fyd-core.js optimize(): per pool, greedy growth along the cheapest path to the node
  with the best value per point + local search (drop a weak branch, regrow) + 120 random restarts, always connected to the start; fillLeftover() spends points worth 0
  on the cheapest reachable nodes; takeOrder() = order to take them (blue numbers). 'Confronta con la mia' = mark your in-game nodes (tap or drag), Δ table and score
  vs the generated build, unconnected nodes and overspent pools flagged. Saved builds in localStorage 'dvf3.saves'; codes 'FYD1z.' + base64url(deflate-raw(json))
  = the app's format (builds move between the app and the site); .json files; PNG/JPG poster of the six boards (canvas, current theme).
- Files: js/fyd-core.js = FYD's engine UNCHANGED inside 'const FYDCore = (() => {...})()' (checked: identical results to the original on the same input);
  js/fyd-worker.js imports it with the page's ?v= query; js/fyd-data.js = FYD_DATA, the boards from MetaBot.GG's Daevanion Planner (global client), same data as the app;
  img/classi/<class>.webp = the OFFICIAL class icons (NCSOFT CDN class_icon_<file>.png, Spiritmaster = elementalist; read through Discord setup mode 'classicons' on main, 160 px WebP), not the app's emblems (the user didn't like them); js/daevanion.js = the app's UI ported: T() for every text (IT/EN), colours read from the theme tokens (node colours by
  cost = --g-white/blue/gold/orange, path/order numbers = --fyd-path), site fonts, plain downloads (the app's 'FYD folder' in Documenti and its Tauri/claude bridges dropped),
  events only on #fyd. css/daevanion.css (everything under .fyd; the board tabs are .btabs because .tabs is the site header). Nav item 'Daevanion' after Calcolatore,
  home card, privacy (browser-only storage). Credit: MetaBot.GG link under the board (data source); no FYD author credit (his wish).

## Logged-in extras (27 Nov 2026, the user asked for all four: 'Il mio personaggio', 'Tutto nell'account', 'Avvisi in privato', 'I tuoi progressi')
- js/auth.js (every page, after i18n.js) = AUTH: the Supabase client (supabase-js loaded only with a saved session / the login callback / a click; on
  aion2italia.com the self-hosted copy lib/@supabase_supabase-js@2.45.4_dist_umd_supabase.js that 'Publish site' writes for market.html), the Account row of the
  settings panel on every page (login; name, logout, account deletion; 'Il tuo personaggio' link; two checkboxes = profiles.data.dm / data.digest + DM note),
  'aion-login-back' (sessionStorage) brings the user back to the page where they pressed login, whatever URL Supabase returns to.
  Sync: localStorage keys matching SYNC (dvf3.saves|cls|cfg.|mine.|plan., aion-owned, aion-calc-sim:, aion-calc-real:, aion-map-found) <-> profiles.data.ls
  {key: {v, t}}, newest wins per key (local times in 'aion-sync-t'); local changes found by a 5 s poll + pagehide, uploaded 1.5 s later. Events AUTH.on(ev):
  login / logout / deleted / data (keys changed from the account: Daevanion reloads the class, the Market reloads OWNED) / member.
  A device with no saved server takes the verified character's (Market id = NCSOFT id + 10000) before 'login' fires.
- js/account.js (Market only) now just reacts to AUTH: favourites/alerts/server columns as before; alerts.js shows a login button and says DM or channel.
- Calculator: no ?ch + logged in + verified -> opens AUTH.member's character (replaceState ?ch=); '#prog' I tuoi progressi (drawProg: CP and Gear Score sparklines from
  AUTH.progress() = my_progress(), only on your own character; 'fills in over the next days' under 2 points); simulations saved per character in localStorage
  'aion-calc-sim:<server>:<id>' {fp: {slot: hash of the piece / skills}, edits} after every redraw, restored on open only for pieces that did not change.
- Daevanion: class of the verified character until one is picked here ('dvf3.picked'); #acctline under the save bar (login button or 'saved in your account').
- Data side (main branch): bot/supabase.sql 27 Nov block (profiles.data, members, progress, record_members, forget_member, my_member, my_progress, all_alerts2,
  digest_users) — the USER runs it once in Supabase -> SQL Editor; until then the site works as before (AUTH.data null = no sync/flags, member undefined).
  Alberto writes members/progress (one record_members call per cron run); Mauro DMs alerts (all_alerts2.dm) and the 18-22 evening digest (digest_users).
  Supabase -> Authentication -> URL configuration -> Redirect URLs should include https://aion2italia.com/** (login from any page).

## Search engines (27 Nov 2026, the user asked after adding the seo-audit skill)
- robots.txt (allow all + sitemap). sitemap.xml is NOT in git: tools/sitemap.py writes it in the deploy workflow (every *.html except 404/noindex, plus
  market?v=craft and ?v=db, each in Italian and ?lang=en, with hreflang it/en/x-default alternates; addresses without .html, as Cloudflare Pages serves them).
- Canonical link: written by the head script (tools/head.html), never in the raw HTML (the same file serves Italian and English): https://aion2italia.com + path
  without .html (index -> /) + only v=craft|db (Market), m (map region) and lang=en. Same rules as sitemap.py: keep them in step.
- tools/chrome.py adds per page: og:url, og:title/og:description from <title>/description when the page has none of its own, JSON-LD (home WebSite + Organization,
  other pages BreadcrumbList, guides also Article with git dates and isBasedOn the original guide). 404.html is noindex.
- js/i18n.js translates the meta description and og:title/og:description on English pages: every page description needs an EN entry.
- Descriptions <= 160 characters, written for people. The deploy log prints robots.txt, the sitemap count and the status of /market.html vs /market.
- 28 Nov 2026: the user verified the Domain property aion2italia.com in Google Search Console and sent sitemap.xml. He wants the site found for 'aion 2 italia'
  (it only came up for 'aion 2 market italia'): home <title> starts with 'Aion 2 Italia', WebSite/Organization keep name 'Aion 2 Market Italia' with alternateName
  ['Aion 2 Italia', 'aion2italia']. Every page declares the 192 px icon too (search engines want a favicon that is a multiple of 48 px).
