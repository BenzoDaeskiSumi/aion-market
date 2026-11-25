# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Gear meta (25 Nov 2026, the user asked for upgrade advice built on what the best players wear): which random lines the strongest players of each
# class carry on each slot, read from NCSOFT's official armory. Output = shares only (no names, no character ids).
#   python3 scripts/cp/meta.py probe            -> which official endpoints answer (Korean and EU armory), field names only, nothing personal printed
# Korean armory (found 25 Nov): same host and paths as the EU one, lang=en gives English names, no region; search on api-search.plaync.com/aion2/...;
# the search returns characterId URL-encoded (unquote before reusing it).
import collections, json, os, re, sys, time, urllib.request, urllib.parse

UA = 'aion-market-tracker (+https://aion2italia.com)'
def get(u, ref='https://aion2.plaync.com/ko-kr/characters/index', raw=False):
    h = {'User-Agent': UA, 'Accept': '*/*' if raw else 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': ref}
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=30)
        b = r.read()
        return r.status, (b.decode('utf-8', 'replace') if raw else json.loads(b))
    except urllib.error.HTTPError as e:
        if os.environ.get('META_BODY'): print('    body', e.code, e.read()[:200])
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

# ---------- run: build data/meta.json ----------
#   python3 scripts/cp/meta.py run kr [data/meta.json] [cp_sample.json.gz]
# 1) level-cap characters from the official search (Korean syllables / letters), 2) class + Combat Power of a few thousand of them,
# 3) the TOP players of each class by Combat Power, 4) their gear lines (official armory, English names), 5) per class and slot: share of pieces that carry
# each line. Also: highest roll of every line per slot (data/rolls.json pools) and grade cut-offs measured on the EU players of the CP sample.
WEAPON = {'Staff', 'Orb', 'Mace', 'Bow', 'Greatsword', 'Dagger', 'Spellbook', 'Longsword', 'Polearm', 'Cannon', 'Harp', 'Gun', 'Knuckle'}
def group(cat):                                   # slot group of an item category (same as js/meta.js and ita/meta.js)
    c = re.sub(r'\(.*?\)', '', str(cat or '')).strip()
    return 'weapon' if c in WEAPON else c.lower()
SYL = list(dict.fromkeys('가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후기니디리미비시이지치키티피히'
                         '김박최정강윤장임한서신권황안송류전홍문양손배백허유남심곽성민진엄원천방공현함변염여석선설길연위표명반왕금옥육인맹제탁국어은편용예경봉별달빛꽃'))
LAT = list('abcdefghiklmnoprstuvy')
def run(region, out, sample):
    from concurrent.futures import ThreadPoolExecutor
    import random, threading, gzip, math
    t0, lock, calls = time.time(), threading.Lock(), [0]
    kr = region == 'kr'
    LANG, REG = ('en', {}) if kr else ('en-US', {'region': 'eu'})
    ref = 'https://aion2.plaync.com/ko-kr/characters/index' if kr else 'https://aion2.plaync.com/en-us/characters/index'
    def call(u):
        for k in range(4):
            with lock: calls[0] += 1
            st, d = get(u, ref)
            if st == 200: return d
            if st == 404: return None
            time.sleep(2 * (k + 1) + random.random())
        return None
    # 1) candidates
    seen, cands, levels = set(), [], collections.Counter()
    for kw in SYL + LAT:
        for page in (1, 2, 3):
            q = {'keyword': kw, 'page': page, 'size': 50, 'localeInfo': 'ko-KR' if kr else 'en-US', **REG}
            d = call(f"https://api-search.plaync.com/{'aion2' if kr else 'aion2global'}/search/v2/character?" + urllib.parse.urlencode(q)) or {}
            lst = d.get('list') or []
            for c in lst:
                levels[c.get('level') or 0] += 1
                key = (c.get('serverId'), urllib.parse.unquote(str(c.get('characterId'))))
                if key not in seen: seen.add(key); cands.append((key, c.get('level') or 0))
            if len(lst) < 50: break
    cap = max(l for l, n in levels.items() if n >= 20)
    cands = [k for k, l in cands if l >= cap]
    random.seed(11); random.shuffle(cands)
    print(f'candidates at level {cap}+: {len(cands)} (searched {len(seen)}), calls {calls[0]}', flush=True)
    # 2) class + Combat Power
    def info(key):
        srv, cid = key
        d = call('https://aion2.plaync.com/api/character/info?' + urllib.parse.urlencode({'lang': LANG, 'characterId': cid, 'serverId': srv, **REG}))
        pr = (d or {}).get('profile') or {}
        return (key, pr.get('className'), pr.get('combatPower') or 0) if pr.get('combatPower') else None
    MAXI, TOP = int(os.environ.get('META_INFO', '4500')), int(os.environ.get('META_TOP', '100'))
    rows = []
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(info, cands[:MAXI]):
            if r: rows.append(r)
    bycls = collections.defaultdict(list)
    for key, cls, cp in rows: bycls[cls].append((cp, key))
    print('read', len(rows), 'profiles:', {c: len(v) for c, v in sorted(bycls.items())}, 'calls', calls[0], round(time.time() - t0), 's', flush=True)
    # 3+4) gear of the top players of each class
    pick = []
    for cls, v in bycls.items():
        v.sort(reverse=True)
        for cp, key in v[:TOP]: pick.append((cls, cp, key))
    def gear(job):
        cls, cp, (srv, cid) = job
        q = {'lang': LANG, 'characterId': cid, 'serverId': srv, **REG}
        e = call('https://aion2.plaync.com/api/character/equipment?' + urllib.parse.urlencode(q))
        out = []
        for it in ((e or {}).get('equipment') or {}).get('equipmentList') or []:
            d = call('https://aion2.plaync.com/api/character/equipment/item?' + urllib.parse.urlencode(
                {'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'slotPos': it['slotPos'], **q})) or {}
            out.append({'slot': it.get('slotPosName'), 'g': group(d.get('categoryName')), 'rnd': d.get('subStatRandom'), 'bind': d.get('soulBindRate'),
                        'lines': [[x.get('name'), x.get('value')] for x in d.get('subStats') or [] if not x.get('added')],     # 'added' lines are extra, not rerolled
                        'skills': [[x.get('name'), x.get('level') or 1] for x in d.get('subSkills') or [] if not x.get('added')],
                        'skmax': d.get('subSkillCountMax') or 0})
        return cls, cp, out
    BUDGET = float(os.environ.get('META_BUDGET', '4800'))
    got = []
    with ThreadPoolExecutor(6) as ex:
        futs = [ex.submit(gear, j) for j in pick]
        for f in futs:
            if time.time() - t0 > BUDGET: break
            try: got.append(f.result())
            except Exception: pass
            if len(got) % 100 == 0: print(len(got), 'players read', calls[0], 'calls', round(time.time() - t0), 's', flush=True)
        for f in futs: f.cancel()
    build(got, region, cap, out, sample)
    print('calls', calls[0], round(time.time() - t0), 's')

def build(got, region, cap, out, sample):
    """got = [(class, combat power, [piece: {g, rnd, bind, lines, skills, skmax}])] -> data/meta.json"""
    import gzip
    # 5) shares
    binds = collections.Counter(str(it['bind']) for _, _, g in got for it in g if it['rnd'])
    print('soulBindRate on random pieces:', binds.most_common(8), flush=True)
    # every soul-bind line of a piece is EITHER a stat or a class skill (stats + skills = the item's line count, checked on 6,500 EU pieces), so both
    # shares use the same base: the pieces of that slot that have random lines
    lines, skills, pieces, players, nlines = {}, {}, {}, collections.Counter(), collections.Counter()
    for cls, cp, g in got:
        players[cls] += 1
        for it in g:
            grp = it['g']
            if not ((it['rnd'] and it['lines']) or it['skills']): continue
            pieces.setdefault(cls, collections.Counter())[grp] += 1
            nlines[grp] = max(nlines[grp], len(it['lines']) + len(it['skills']))
            for n, v in it['lines']:
                if n and not n.startswith('PvP'): lines.setdefault(cls, {}).setdefault(grp, collections.Counter())[n] += 1
            for n, lv in it['skills']:
                if n: skills.setdefault(cls, {}).setdefault(grp, collections.Counter())[n] += 1
    R = json.load(open('data/rolls.json'))
    mx, nmax = {}, {}
    for name, it in R['items'].items():
        grp = group(it.get('cat'))
        nmax[grp] = max(nmax.get(grp, 0), it.get('n') or 0)
        for st, lo, hi, pct, ch in it.get('pool') or []:
            mx.setdefault(grp, {})[st] = max(mx.get(grp, {}).get(st, 0), hi)
    def tab(src, cnt, keep):
        res = {}
        for cls, gg in src.items():
            for grp, c in gg.items():
                n = cnt(cls, grp)
                if n < 15: continue
                top = [(k, v / n) for k, v in c.most_common() if v / n >= .03][:keep]
                if top: res.setdefault(cls, {})[grp] = {k: round(min(1, x), 3) for k, x in top}
        return res
    LINES = tab(lines, lambda c, g: pieces[c][g], 10)
    SKILLS = tab(skills, lambda c, g: pieces[c][g], 10)
    # highest skill level a line can have per slot: roll pools (per class, take the highest) and what the EU sample shows (Arcana are not in the pools)
    smax = collections.Counter()
    for name, it in R['items'].items():
        for c, v in (it.get('skills') or {}).items(): smax[group(it.get('cat'))] = max(smax[group(it.get('cat'))], v.get('max') or 1)
    # from the EU sample: highest skill levels, most lines per slot, and how often a rolled line is a skill instead of a stat
    sk_lines = all_lines = 0
    try:
        for c in json.load(gzip.open(sample, 'rt')):
            for it in c.get('items') or []:
                grp = group(it.get('categoryName')); sk = [x for x in it.get('subSkills') or [] if not x.get('added')]
                st = [x for x in it.get('subStats') or [] if not x.get('added')]
                for x in sk: smax[grp] = max(smax[grp], x.get('level') or 1)
                nlines[grp] = max(nlines[grp], len(sk) + len(st))
                pool = R['items'].get(it.get('name')) or {}
                if pool.get('n') and len(st) + len(sk) == pool['n']: sk_lines += len(sk); all_lines += pool['n']     # rollable pieces only
    except Exception as e: print('sample for skill levels:', e)
    for g, n in nmax.items(): nlines[g] = max(nlines[g], n)
    meta = {'updated': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'region': region, 'level': cap, 'players': dict(sorted(players.items())),
            'pieces': {c: dict(v) for c, v in sorted(pieces.items())}, 'lines': LINES, 'skills': SKILLS,
            'max': {g: {k: v for k, v in sorted(d.items())} for g, d in sorted(mx.items())}, 'nmax': dict(sorted(nmax.items())),
            'smax': dict(sorted(smax.items())), 'nlines': dict(sorted((g, n) for g, n in nlines.items() if n)),
            'qskill': round(sk_lines / all_lines, 3) if all_lines else .25}
    # grade cut-offs: scores of the EU players of the CP sample (top third of each class by Combat Power), same formula as the pages
    try:
        C = json.load(gzip.open(sample, 'rt'))
        S = []
        by = collections.defaultdict(list)
        for c in C: by[c.get('cls')].append(c)
        for cls, L in by.items():
            L.sort(key=lambda c: -(c.get('cp') or 0))
            for c in L[:max(5, len(L) // 3)]:
                for it in c.get('items') or []:
                    ls = [[x.get('name'), x.get('value')] for x in it.get('subStats') or [] if not x.get('added')]
                    sk = [[x.get('name'), x.get('level') or 1] for x in it.get('subSkills') or [] if not x.get('added')]
                    sc = piece_score(meta, cls, group(it.get('categoryName')), ls, sk)
                    if sc is not None and (ls or sk): S.append(sc)
        S.sort()
        pc = lambda p: round(S[min(len(S) - 1, int(p * len(S)))], 1)
        meta['grades'] = {'BiS': 90, 'S+': pc(.9), 'S': pc(.75), 'A': pc(.5), 'B': pc(.25), 'C': pc(.1), 'from': len(S)}
    except Exception as e:
        print('grade cut-offs failed:', e)
    with open(out, 'w') as f: json.dump(meta, f, ensure_ascii=False, separators=(',', ':'))
    print('saved', out, 'players', dict(players), 'grades', meta.get('grades'), 'qskill', meta['qskill'])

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
    mode = sys.argv[1] if len(sys.argv) > 1 else 'probe'
    if mode == 'probe': probe()
    if mode == 'run': run(sys.argv[2] if len(sys.argv) > 2 else 'kr', sys.argv[3] if len(sys.argv) > 3 else 'data/meta.json',
                          sys.argv[4] if len(sys.argv) > 4 else '/tmp/cp_sample.json.gz')
