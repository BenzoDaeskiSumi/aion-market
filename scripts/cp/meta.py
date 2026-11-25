# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Gear meta (25 Nov 2026, the user asked for upgrade advice built on what the best players wear): which random lines the strongest players of each
# class carry on each slot, read from NCSOFT's official armory. Output = shares only (no names, no character ids).
#   python3 scripts/cp/meta.py probe            -> which official endpoints answer (Korean and EU armory), field names only, nothing personal printed
# Korean armory (found 25 Nov): same host and paths as the EU one, lang=en gives English names, no region; search on api-search.plaync.com/aion2/...;
# the search returns characterId URL-encoded (unquote before reusing it).
import collections, json, os, re, sys, time, urllib.request, urllib.parse

UA = 'aion-market-tracker (+https://aion2italia.com)'
RETRY_AFTER = [0]
def get(u, ref='https://aion2.plaync.com/ko-kr/characters/index', raw=False):
    h = {'User-Agent': UA, 'Accept': '*/*' if raw else 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': ref}
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=30)
        b = r.read()
        return r.status, (b.decode('utf-8', 'replace') if raw else json.loads(b))
    except urllib.error.HTTPError as e:
        if os.environ.get('META_BODY'): print('    body', e.code, e.read()[:200])
        if e.code == 429: RETRY_AFTER[0] = float(e.headers.get('Retry-After') or 0) if str(e.headers.get('Retry-After') or '').replace('.', '').isdigit() else 0
        return e.code, None
    except Exception as e:
        return type(e).__name__, None

def shape(x, depth=0):
    if isinstance(x, dict): return '{' + ', '.join(f'{k}: {shape(v, depth + 1) if depth < 1 else type(v).__name__}' for k, v in list(x.items())[:25]) + '}'
    if isinstance(x, list): return f'[{len(x)} x {shape(x[0], depth + 1) if x else "-"}]'
    return type(x).__name__

def probe():
    # 1) API paths the official Korean pages use (their JavaScript), to find search and ranking endpoints
    st, html = get('https://aion2.plaync.com/ko-kr/characters/index', raw=True)
    print('KR characters page', st, len(html or ''))
    found = set()
    srcs = re.findall(r'src="([^"]+\.js[^"]*)"', html or '')
    for s in srcs[:40]:
        u = s if s.startswith('http') else urllib.parse.urljoin('https://aion2.plaync.com/', s)
        st2, js = get(u, raw=True)
        for m in re.findall(r'(?:https://[a-z0-9.-]*plaync\.com)?/(?:api|search)/[A-Za-z0-9_/{}$.-]{3,80}', js or ''):
            found.add(m)
    for m in sorted(found)[:120]: print('  path', m)
    hosts, ctx = set(), []
    for s in srcs[:40]:
        u = s if s.startswith('http') else urllib.parse.urljoin('https://aion2.plaync.com/', s)
        st2, js = get(u, raw=True)
        hosts |= set(re.findall(r'https://[a-z0-9.-]+\.(?:plaync|ncsoft)\.com', js or ''))
        for m in re.finditer(r'character/info', js or ''):
            ctx.append(re.sub(r'\s+', ' ', js[max(0, m.start() - 260):m.end() + 160]))
    print('hosts', sorted(hosts))
    for c in ctx[:4]: print('  ctx', c)
    # the base URL map, the lang function and the extra params the call uses (names taken from the call above)
    for s in srcs[:40]:
        u = s if s.startswith('http') else urllib.parse.urljoin('https://aion2.plaync.com/', s)
        st2, js = get(u, raw=True)
        m = re.search(r'\$\{(\w+)\[n\]\}/api/character/info`,\{params:\{\.\.\.(\w+)\(\),lang:(\w+)\(n\)', js or '')
        if not m: continue
        for name in m.groups():
            for d in re.finditer(r'(?:const|let|var|,)\s*' + re.escape(name) + r'\s*=', js):
                print('  def', name, re.sub(r'\s+', ' ', js[d.start():d.start() + 320]))
                break
    # 2) servers, search and one character, Korean and EU
    for name, u in [('servers ko', 'https://aion2.plaync.com/ko-kr/api/gameinfo/servers?lang=ko-KR'),
                    ('servers root ko', 'https://aion2.plaync.com/api/gameinfo/servers?lang=ko-KR'),
                    ('servers root ko lower', 'https://aion2.plaync.com/api/gameinfo/servers?lang=ko-kr'),
                    ('servers ko+kr', 'https://aion2.plaync.com/ko-kr/api/gameinfo/servers?lang=ko-KR&region=kr'),
                    ('servers eu', 'https://aion2.plaync.com/en-us/api/gameinfo/servers?lang=en-US&region=eu')]:
        st, d = get(u)
        print(name, st, shape(d))
    kw = urllib.parse.quote('가')
    hit = eu = None
    for name, u in [('search aion2', f'https://api-search.plaync.com/aion2/search/v2/character?keyword={kw}&page=1&size=50&localeInfo=ko-KR'),
                    ('search aion2+kr', f'https://api-search.plaync.com/aion2/search/v2/character?keyword={kw}&page=1&size=50&region=kr&localeInfo=ko-KR'),
                    ('search aion2kr', f'https://api-search.plaync.com/aion2kr/search/v2/character?keyword={kw}&page=1&size=50&localeInfo=ko-KR'),
                    ('search global eu', 'https://api-search.plaync.com/aion2global/search/v2/character?keyword=ka&page=1&size=50&region=eu&localeInfo=en-US&serverId=2305')]:
        st, d = get(u)
        lst = (d or {}).get('list') or []
        print(name, st, shape(d), 'first item fields:', sorted(lst[0].keys()) if lst else None)
        if lst and not hit and 'global' not in name: hit = lst
        if lst and 'global' in name: eu = next((c for c in lst if (c.get('level') or 0) >= 45), lst[0])
    q = f"lang=en-US&characterId={urllib.parse.quote(urllib.parse.unquote(str(eu.get('characterId'))), safe='')}&serverId={eu.get('serverId')}&region=eu"
    st, d = get('https://aion2.plaync.com/api/character/info?' + q)
    print('EU info (sanity)', st, 'has CP:', bool(((d or {}).get('profile') or {}).get('combatPower')))
    os.environ['META_BODY'] = '1'
    if hit:
        lv = sorted({c.get('level') for c in hit if c.get('level')})
        print('levels seen', lv[-5:], 'classes', sorted({str(c.get('className') or c.get('classId') or c.get('pcId')) for c in hit})[:12])
        c = next((c for c in hit if (c.get('level') or 0) >= 45), hit[0])
        for name, extra in [('info ko', 'lang=ko'), ('info en', 'lang=en'), ('info en-US', 'lang=en-US')]:
            q = f"{extra}&characterId={urllib.parse.quote(urllib.parse.unquote(str(c.get('characterId'))), safe='')}&serverId={c.get('serverId')}"
            st, d = get('https://aion2.plaync.com/api/character/info?' + q)
            pr = (d or {}).get('profile') or {}
            print(name, st, 'profile fields:', sorted(pr.keys())[:30], 'has CP:', bool(pr.get('combatPower')))
            st, e = get('https://aion2.plaync.com/api/character/equipment?' + q)
            el = ((e or {}).get('equipment') or {}).get('equipmentList') or []
            print('   equipment', st, len(el), 'items')
            if el:
                it = next((x for x in el if x.get('slotPosName') == 'Boots'), el[0])
                st, dd = get('https://aion2.plaync.com/api/character/equipment/item?' + urllib.parse.urlencode(
                    {'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'characterId': urllib.parse.unquote(str(c.get('characterId'))), 'serverId': c.get('serverId'),
                     'slotPos': it['slotPos'], **dict(x.split('=') for x in extra.split('&'))}))
                print('   item', st, 'subStats:', [(s.get('name'), s.get('value')) for s in (dd or {}).get('subStats') or []], 'fields', sorted((dd or {}).keys())[:40])

# ---------- build data/meta.json, in three steps so the slow Korean armory is read by 8 runners at once (meta.yml) ----------
#   python3 scripts/cp/meta.py prep kr /tmp/prep.json                      1) level-cap characters from the official search, grouped by class
#   python3 scripts/cp/meta.py cls kr /tmp/prep.json Gladiator part.json   2) Combat Power of that class's characters, the TOP ones' gear lines
#   python3 scripts/cp/meta.py merge kr data/meta.json cp_sample.json.gz part*.json   3) shares per class and slot + grade cut-offs
# The first single run (25 Nov) read only 155 players in 80 minutes: the Korean armory answers ~2 calls a second per runner, a quarter of them failing.
WEAPON = {'Staff', 'Orb', 'Mace', 'Bow', 'Greatsword', 'Dagger', 'Spellbook', 'Longsword', 'Polearm', 'Cannon', 'Harp', 'Gun', 'Knuckle'}
def group(cat):                                   # slot group of an item category (same as js/meta.js and ita/meta.js)
    c = re.sub(r'\(.*?\)', '', str(cat or '')).strip()
    return 'weapon' if c in WEAPON else c.lower()
SYL = list(dict.fromkeys('가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후기니디리미비시이지치키티피히'
                         '김박최정강윤장임한서신권황안송류전홍문양손배백허유남심곽성민진엄원천방공현함변염여석선설길연위표명반왕금옥육인맹제탁국어은편용예경봉별달빛꽃'))
LAT = list('abcdefghiklmnoprstuvy')
SKIP_SLOTS = {'Rune1', 'Rune2', 'Amulet', 'Belt'}            # no random lines on these
STATUS = collections.Counter()
def region_args(region):
    kr = region == 'kr'
    return kr, ('en', {}) if kr else ('en-US', {'region': 'eu'}), 'https://aion2.plaync.com/ko-kr/characters/index' if kr else 'https://aion2.plaync.com/en-us/characters/index'
def caller(ref):
    # The Korean armory throttles each IP (HTTP 429): 25 Nov, 10 threads got ~500 calls through, then every call failed for minutes.
    # So: a shared pace of META_RATE calls a second for all threads, and on a 429 EVERY thread waits (Retry-After, else 15 s, 30 s, ...).
    import random, threading
    lock, rate = threading.Lock(), float(os.environ.get('META_RATE', '3'))
    state = {'next': 0.0, 'pause': 0.0, 'n429': 0}
    def slot():
        with lock:
            now = time.time(); t = max(now, state['next'], state['pause']); state['next'] = t + 1 / rate
        if t > now: time.sleep(t - now)
    def call(u):
        for k in range(6):
            slot()
            st, d = get(u, ref)
            with lock: STATUS[st] += 1
            if st == 200:
                with lock: state['n429'] = 0
                return d
            if st == 404: return None
            if st == 429:
                with lock:
                    state['n429'] += 1
                    wait = RETRY_AFTER[0] or min(120, 15 * state['n429'])
                    state['pause'] = max(state['pause'], time.time() + wait)
            else: time.sleep(2 * (k + 1) + random.random())
        return None
    return call
def prep(region, out):
    from concurrent.futures import ThreadPoolExecutor
    import random
    t0 = time.time()
    kr, (LANG, REG), ref = region_args(region)
    call = caller(ref)
    def search(kw):
        res = []
        for page in (1, 2, 3):
            q = {'keyword': kw, 'page': page, 'size': 50, 'localeInfo': 'ko-KR' if kr else 'en-US', **REG}
            lst = (call(f"https://api-search.plaync.com/{'aion2' if kr else 'aion2global'}/search/v2/character?" + urllib.parse.urlencode(q)) or {}).get('list') or []
            res += lst
            if len(lst) < 50: break
        return res
    seen, levels, bypc = set(), collections.Counter(), collections.defaultdict(list)
    with ThreadPoolExecutor(8) as ex:
        for lst in ex.map(search, SYL + LAT):
            for c in lst:
                levels[c.get('level') or 0] += 1
                key = (c.get('serverId'), urllib.parse.unquote(str(c.get('characterId'))))
                if key in seen: continue
                seen.add(key); bypc[c.get('pcId')].append((key, c.get('level') or 0))
    cap = max(l for l, n in levels.items() if n >= 20)
    # class of each pcId (the search has only the id): ask the armory about one or two of its characters
    cls_of = {}
    for pc, L in bypc.items():
        for (srv, cid), lv in L[:4]:
            d = call('https://aion2.plaync.com/api/character/info?' + urllib.parse.urlencode({'lang': LANG, 'characterId': cid, 'serverId': srv, **REG}))
            n = ((d or {}).get('profile') or {}).get('className')
            if n: cls_of[pc] = n; break
    by = collections.defaultdict(list)
    for pc, L in bypc.items():
        if pc in cls_of: by[cls_of[pc]] += [list(k) for k, lv in L if lv >= cap]
    random.seed(11)
    for v in by.values(): random.shuffle(v)
    json.dump({'region': region, 'cap': cap, 'classes': by}, open(out, 'w'))
    print(f'level {cap}: ' + ', '.join(f'{c} {len(v)}' for c, v in sorted(by.items())), f'| searched {len(seen)}, statuses {dict(STATUS)}, {round(time.time() - t0)} s')
def one_class(region, prepf, cls, out):
    from concurrent.futures import ThreadPoolExecutor
    t0 = time.time()
    kr, (LANG, REG), ref = region_args(region)
    call = caller(ref)
    P = json.load(open(prepf))
    MAXI, TOP, BUDGET = int(os.environ.get('META_INFO', '700')), int(os.environ.get('META_TOP', '100')), float(os.environ.get('META_BUDGET', '3000'))
    def info(key):
        srv, cid = key
        d = call('https://aion2.plaync.com/api/character/info?' + urllib.parse.urlencode({'lang': LANG, 'characterId': cid, 'serverId': srv, **REG}))
        pr = (d or {}).get('profile') or {}
        return (pr.get('combatPower') or 0, (srv, cid)) if pr.get('combatPower') and pr.get('className') == cls else None
    with ThreadPoolExecutor(10) as ex:
        rows = [r for r in ex.map(info, (P['classes'].get(cls) or [])[:MAXI]) if r]
    rows.sort(reverse=True)
    print(f'{cls}: {len(rows)} profiles, {round(time.time() - t0)} s, statuses {dict(STATUS)}', flush=True)
    def gear(job):
        cp, (srv, cid) = job
        q = {'lang': LANG, 'characterId': cid, 'serverId': srv, **REG}
        e = call('https://aion2.plaync.com/api/character/equipment?' + urllib.parse.urlencode(q))
        if not e: return None                                    # unreadable now: not counted (an empty gear list would bias the shares)
        pieces = []
        for it in ((e or {}).get('equipment') or {}).get('equipmentList') or []:
            if it.get('slotPosName') in SKIP_SLOTS: continue
            d = call('https://aion2.plaync.com/api/character/equipment/item?' + urllib.parse.urlencode(
                {'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'slotPos': it['slotPos'], **q})) or {}
            pieces.append({'slot': it.get('slotPosName'), 'g': group(d.get('categoryName')), 'rnd': d.get('subStatRandom'), 'bind': d.get('soulBindRate'),
                           'lines': [[x.get('name'), x.get('value')] for x in d.get('subStats') or [] if not x.get('added')],     # 'added' lines are extra, not rerolled
                           'skills': [[x.get('name'), x.get('level') or 1] for x in d.get('subSkills') or [] if not x.get('added')],
                           'skmax': d.get('subSkillCountMax') or 0})
        return [cls, cp, pieces]
    got = []
    with ThreadPoolExecutor(10) as ex:
        futs = [ex.submit(gear, j) for j in rows[:TOP]]
        for f in futs:
            if time.time() - t0 > BUDGET: break
            try:
                r = f.result()
                if r and r[2]: got.append(r)
            except Exception: pass
        for f in futs: f.cancel()
    json.dump({'cls': cls, 'cap': P['cap'], 'profiles': len(rows), 'got': got}, open(out, 'w'))
    print(f'{cls}: gear of {len(got)} players, {round(time.time() - t0)} s, statuses {dict(STATUS)}')
def merge(region, out, sample, parts):
    got, cap = [], 0
    for f in parts:
        d = json.load(open(f)); got += d['got']; cap = max(cap, d.get('cap') or 0)
        print(f"{d['cls']}: {len(d['got'])} players (of {d['profiles']} profiles)")
    build(got, region, cap, out, sample)

def build(got, region, cap, out, sample):
    """got = [(class, combat power, [piece: {g, rnd, bind, lines, skills, skmax}])] -> data/meta.json"""
    import gzip
    # 5) shares
    binds = collections.Counter(str(it['bind']) for _, _, g in got for it in g if it['rnd'])
    print('soulBindRate on random pieces:', binds.most_common(8), flush=True)
    # every soul-bind line of a piece is EITHER a stat or a class skill (stats + skills = the item's line count, checked on 6,500 EU pieces), so both
    # shares use the same base: the pieces of that slot that have random lines
    lines, skills, pieces, players, nlines = {}, {}, {}, collections.Counter(), collections.Counter()
    allp, seen = collections.Counter(), collections.defaultdict(collections.Counter)      # what Korean items of each slot roll at all (every class)
    for cls, cp, g in got:
        players[cls] += 1
        for it in g:
            grp = it['g']
            if not ((it['rnd'] and it['lines']) or it['skills']): continue
            pieces.setdefault(cls, collections.Counter())[grp] += 1
            nlines[grp] = max(nlines[grp], len(it['lines']) + len(it['skills']))
            allp[grp] += 1
            for n, v in it['lines']:
                if n: seen[grp][n] += 1
                if n and not n.startswith('PvP'): lines.setdefault(cls, {}).setdefault(grp, collections.Counter())[n] += 1
            for n, lv in it['skills']:
                if n: skills.setdefault(cls, {}).setdefault(grp, collections.Counter())[n] += 1
    def tab(src, cnt, keep):
        res = {}
        for cls, gg in src.items():
            for grp, c in gg.items():
                n = cnt(cls, grp)
                if n < 15: continue
                top = [(k, v / n) for k, v in c.most_common() if v / n >= .03][:keep]
                if top: res.setdefault(cls, {})[grp] = {k: round(min(1, x), 3) for k, x in top}
        return res
    kr = {'lines': tab(lines, lambda c, g: pieces[c][g], 10), 'skills': tab(skills, lambda c, g: pieces[c][g], 10),
          'pool': {g: {k: round(v / allp[g], 3) for k, v in c.most_common() if v / allp[g] >= .005} for g, c in sorted(seen.items())}}
    meta = {'updated': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'region': region, 'level': cap, 'players': dict(sorted(players.items())),
            'pieces': {c: dict(v) for c, v in sorted(pieces.items())}, 'kr': kr, 'lines': kr['lines'], 'skills': kr['skills']}
    finish(meta, sample)          # turns the Korean shares into shares for global items (globalize)
    with open(out, 'w') as f: json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    print('saved', out, 'players', dict(players), 'grades', meta.get('grades'), 'qskill', meta['qskill'], 'nlines', meta['nlines'])

def finish(meta, sample):
    """what the scoring needs besides the Korean shares, all about the GLOBAL game: highest roll per slot and stat (data/rolls.json), line count of the best
    global item of each slot, highest skill level, how often a rolled line is a skill, the shares turned into shares for global items (globalize), grade
    cut-offs from the EU players of the CP sample. (Korean items have up to 6 lines, Korea-only slots and other pools: global pieces are scored against the best
    GLOBAL piece.) Safe to re-run: the shares are always rebuilt from meta.kr."""
    import gzip
    R = json.load(open('data/rolls.json'))
    mx, nmax, smax, nlines = {}, collections.Counter(), collections.Counter(), collections.Counter()
    gsk, pct_st = collections.defaultdict(dict), set()          # class skills global items of a slot can roll; stats rolled as a %
    for name, it in R['items'].items():
        grp = group(it.get('cat'))
        nmax[grp] = max(nmax[grp], it.get('n') or 0)
        for st, lo, hi, pct, ch in it.get('pool') or []:
            mx.setdefault(grp, {})[st] = max(mx.get(grp, {}).get(st, 0), hi)
            if pct: pct_st.add(st)
        for c, v in (it.get('skills') or {}).items():
            smax[grp] = max(smax[grp], v.get('max') or 1)
            gsk[grp].setdefault(c, set()).update(n for _, n in v.get('list') or [])
    C = json.load(gzip.open(sample, 'rt'))
    sk_lines = all_lines = 0
    for c in C:
        for it in c.get('items') or []:
            grp = group(it.get('categoryName')); sk = [x for x in it.get('subSkills') or [] if not x.get('added')]
            st = [x for x in it.get('subStats') or [] if not x.get('added')]
            for x in sk: smax[grp] = max(smax[grp], x.get('level') or 1)
            if (it.get('slot') or '').startswith('Arcana'): nlines[grp] = max(nlines[grp], len(sk) + len(st))    # Arcana are not in the pools
            pool = R['items'].get(it.get('name')) or {}
            if pool.get('n') and len(st) + len(sk) == pool['n']: sk_lines += len(sk); all_lines += pool['n']     # rollable pieces only
    for g, n in nmax.items(): nlines[g] = max(nlines[g], n)
    meta.update({'max': {g: {k: v for k, v in sorted(d.items())} for g, d in sorted(mx.items())}, 'nmax': dict(sorted((g, n) for g, n in nmax.items() if n)),
                 'smax': dict(sorted(smax.items())), 'nlines': dict(sorted((g, n) for g, n in nlines.items() if n)),
                 'qskill': round(sk_lines / all_lines, 3) if all_lines else .25, 'pct': sorted(pct_st)})
    globalize(meta, mx, gsk)
    # grade cut-offs: scores of the EU players of the CP sample (top third of each class by Combat Power), same formula as the pages; only pieces that can
    # change (rollable lines, Arcana): fixed-line pieces (most EU bracelets, crafted weapons) are not graded
    S, by = [], collections.defaultdict(list)
    for c in C: by[c.get('cls')].append(c)
    for cls, L in by.items():
        L.sort(key=lambda c: -(c.get('cp') or 0))
        for c in L[:max(5, len(L) // 3)]:
            for it in c.get('items') or []:
                if not ((R['items'].get(it.get('name')) or {}).get('n') or (it.get('slot') or '').startswith('Arcana')): continue
                ls = [[x.get('name'), x.get('value')] for x in it.get('subStats') or [] if not x.get('added')]
                sk = [[x.get('name'), x.get('level') or 1] for x in it.get('subSkills') or [] if not x.get('added')]
                sc = piece_score(meta, cls, group(it.get('categoryName')), ls, sk)
                if sc is not None and (ls or sk): S.append(sc)
    S.sort()
    pc = lambda p: round(S[min(len(S) - 1, int(p * len(S)))], 1)
    g = {'BiS': 90, 'S+': pc(.9), 'S': pc(.75), 'A': pc(.5), 'B': pc(.25), 'C': pc(.1)}
    if g['C'] <= 0: g['C'] = round(g['B'] / 2, 1)            # D must stay for pieces with almost nothing the best players use
    meta['grades'] = {**g, 'from': len(S)}

def globalize(meta, mx, gsk):
    """Korean shares -> shares for GLOBAL items (meta.lines / meta.skills; the Korean ones stay in meta.kr).
    Korea is patches ahead and some of its slots roll other stats. Seen 25 Nov 2026 (Korea at level 55): Korean accessories no longer roll Might,
    Precision, Combat Speed or Move Speed (a Korea-only brooch has Might and Precision), Double Chance moved from shoulders to torso, Perfect Chance
    from torso to cape. Global items still roll the old ones (6,700 EU pieces: Might on 91 of 893 rings, Perfect Chance on tops, never on capes).
    Before this the global ring's Might scored 0 and the advice was to reroll it away (the user noticed, with kisk.app's ideal pieces next to ours).
      * a stat or skill that no global item of the slot can roll: dropped;
      * a MUST-HAVE stat (>= 90% somewhere for most classes in Korea) that global items of the slot roll but no Korean player carries there: the share the
        same class gives it where Korean items have it (highest), e.g. Might on a global ring = Might on Korean weapons, guards and brooches (~98%),
        Perfect Chance on a global torso = on legs/gloves/boots. Only must-haves: if a top Korean player could roll one on that slot he would carry it, so
        its absence means Korean items of the slot can't roll it. A lesser stat nobody carries (Accuracy on weapons) may just be worse than the rest: kept at 0.
        25 Nov this moves exactly: Might + Precision to necklace, earrings, ring; Combat Speed to necklace; Move Speed to earrings; Double Chance to
        shoulders; Perfect Chance to torso.
      * anything else: the Korean share of that slot.
    'Carried there' = seen on >= 1% of Korean pieces of the slot (meta.kr.pool, runs from 26 Nov on) or by >= 3% of some class's top players."""
    kr = meta.get('kr') or {'lines': meta.get('lines') or {}, 'skills': meta.get('skills') or {}}
    meta['kr'] = kr
    KL, KS = kr['lines'], kr.get('skills') or {}
    can = collections.defaultdict(set)
    for g, d in (kr.get('pool') or {}).items(): can[g].update(k for k, v in d.items() if v >= .01)
    for gg in KL.values():
        for g, sh in gg.items(): can[g].update(sh)
    must = collections.Counter()                # classes that carry the stat on >= 90% of some Korean slot
    for gg in KL.values():
        for st in {k for sh in gg.values() for k, v in sh.items() if v >= .9}: must[st] += 1
    must = {k for k, n in must.items() if n * 2 > len(KL)}
    lines, moved = {}, collections.defaultdict(set)
    for cls, gg in KL.items():
        for g, sh in gg.items():
            pool = mx.get(g)
            if not pool:                        # Korea-only slots (brooch) and Arcana (no stat lines here): as read
                lines.setdefault(cls, {})[g] = sh
                continue
            out = {}
            for st in pool:
                if st.startswith('PvP'): continue
                if st in can[g] or st not in must: v = sh.get(st, 0)
                else:
                    v = max((gg[o].get(st, 0) for o in gg if o != g and st in can[o]), default=0)
                    if v >= .03: moved[g].add(st)
                if v >= .03: out[st] = round(v, 3)
            out = dict(sorted(out.items(), key=lambda x: -x[1])[:10])
            if out: lines.setdefault(cls, {})[g] = out
    skills = {}
    for cls, gg in KS.items():
        for g, sh in gg.items():
            ok = (gsk.get(g) or {}).get(cls)
            keep = {k: v for k, v in sh.items() if not ok or k in ok}
            if keep: skills.setdefault(cls, {})[g] = keep
    meta['lines'], meta['skills'] = lines, skills
    meta['moved'] = {g: sorted(v) for g, v in sorted(moved.items())}
    print('globalize: stats taken from other Korean slots:', meta['moved'])

def num(v):
    try: return float(str(v).replace('%', '').replace('+', '').replace(',', ''))
    except ValueError: return 0.0
def best(meta, cls, grp):          # the best possible piece of the slot: its line count filled with the most-carried stats (highest roll) or skills (highest level)
    sh, mx = (meta['lines'].get(cls) or {}).get(grp) or {}, meta['max'].get(grp) or {}
    vals = [v for k, v in sh.items() if k in mx] + list(((meta.get('skills') or {}).get(cls) or {}).get(grp, {}).values())
    return sum(sorted(vals, reverse=True)[:(meta.get('nlines') or {}).get(grp) or 0])
def piece_score(meta, cls, grp, lines, skills=()):
    """0-100: the piece's lines against the best possible piece of the slot. Stat line = share among the top players of the class x roll / highest roll
    of the slot; skill line = share x level / highest level of the slot. Same formula as js/meta.js and ita/meta.js."""
    b = best(meta, cls, grp)
    if not b: return None
    sh, mx = (meta['lines'].get(cls) or {}).get(grp) or {}, meta['max'].get(grp) or {}
    ssh, smx = ((meta.get('skills') or {}).get(cls) or {}).get(grp) or {}, (meta.get('smax') or {}).get(grp) or 1
    v = sum(sh.get(n, 0) * min(1, num(x) / mx[n]) for n, x in lines if mx.get(n)) + sum(ssh.get(n, 0) * min(1, num(l) / smx) for n, l in skills)
    return min(100, 100 * v / b)

if __name__ == '__main__':
    mode, A = (sys.argv[1] if len(sys.argv) > 1 else 'probe'), sys.argv[2:]
    if mode == 'probe': probe()
    if mode == 'prep': prep(A[0], A[1])
    if mode == 'cls': one_class(A[0], A[1], A[2], A[3])
    if mode == 'merge': merge(A[0], A[1], A[2], A[3:])
    if mode == 'finish':                     # recompute the global parts of an existing data/meta.json (e.g. after data/rolls.json changed)
        m = json.load(open(A[0])); finish(m, A[1]); json.dump(m, open(A[0], 'w'), ensure_ascii=False, separators=(',', ':')); print('grades', m['grades'], 'nlines', m['nlines'])
