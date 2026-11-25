# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Gear meta (25 Nov 2026, the user asked for upgrade advice built on what the best players wear): which random lines the strongest players of each
# class carry on each slot, read from NCSOFT's official armory. Output = shares only (no names, no character ids).
#   python3 scripts/cp/meta.py probe            -> which official endpoints answer (Korean and EU armory), field names only, nothing personal printed
import json, os, re, sys, time, urllib.request, urllib.parse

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

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'probe'
    if mode == 'probe': probe()
