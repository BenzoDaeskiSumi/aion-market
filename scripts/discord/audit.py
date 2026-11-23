# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): what does the official character info give about stats and combat power? (structure only, no names / ids)
import json, urllib.request, urllib.parse
H = {'User-Agent': 'aion-market-tracker', 'Accept': 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
def get(u):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read())
    except Exception as e: return {'ERR': str(e)[:120]}
s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode({'keyword': 'e', 'page': 1, 'size': 50, 'region': 'eu', 'localeInfo': 'en-US', 'serverId': 2305}))
n = 0
for c in s.get('list', []):
    if (c.get('level') or 0) < 45: continue
    q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': urllib.parse.unquote(c['characterId']), 'serverId': c['serverId'], 'region': 'eu'})
    d = get('https://aion2.plaync.com/api/character/info?' + q)
    if n == 0:
        print('TOP KEYS', list(d.keys()))
        for k, v in d.items():
            if k != 'profile': print('KEY', k, json.dumps(v)[:3000])
        pr = d.get('profile') or {}
        print('PROFILE KEYS', {k: (v if k not in ('characterName', 'characterId', 'profileImage', 'regionName', 'characterKey') else '…') for k, v in pr.items()})
        dv = get('https://aion2.plaync.com/api/character/daevanion/detail?' + q + '&boardId=1')
        print('DAEV', json.dumps(dv)[:800])
    st = {x.get('type'): x.get('value') for x in (d.get('stat') or {}).get('statList') or []}
    print('ROW', json.dumps(st), 'cp', (d.get('profile') or {}).get('combatPower'))
    n += 1
    if n >= 8: break
