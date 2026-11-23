# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): what item details does the official armory give? (structure only: keys and item stats, no names / ids printed)
import json, re, urllib.request, urllib.parse
H = {'User-Agent': 'aion-market-tracker', 'Accept': 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
def get(u, raw=False):
    try:
        b = urllib.request.urlopen(urllib.request.Request(u, headers=dict(H, Accept='text/html,*/*') if raw else H), timeout=30).read()
        return b.decode('utf-8', 'replace') if raw else json.loads(b)
    except Exception as e: return {'ERR': str(e)[:120]}
s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode({'keyword': 'a', 'page': 1, 'size': 30, 'region': 'eu', 'localeInfo': 'en-US', 'serverId': 2305}))
print('search', json.dumps(s)[:300])
lst = sorted(s.get('list', []), key=lambda c: -(c.get('level') or 0))
for c in lst[:6]:
    cid, srv = urllib.parse.unquote(c['characterId']), c['serverId']
    q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': cid, 'serverId': srv, 'region': 'eu'})
    eq = get('https://aion2.plaync.com/api/character/equipment?' + q)
    L = (eq.get('equipment') or {}).get('equipmentList') or []
    if len(L) < 5: continue
    print('equipment keys:', list((eq.get('equipment') or {}).keys()), '| top keys', list(eq.keys()))
    for k, v in (eq.get('equipment') or {}).items():
        if k != 'equipmentList': print(' extra', k, json.dumps(v)[:600])
    for it in L[:3]: print('ITEM', json.dumps(it)[:1500])
    for it in L[:4]:
        p = urllib.parse.urlencode({'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'characterId': cid, 'serverId': srv, 'slotPos': it['slotPos'], 'lang': 'en-US', 'region': 'eu'})
        r = get('https://aion2.plaync.com/api/character/equipment/item?' + p)
        print('DETAIL', it['slotPosName'], json.dumps(r)[:2500])
    break
