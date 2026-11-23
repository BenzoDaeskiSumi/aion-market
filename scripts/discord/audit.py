# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): skills, pet/wings and daevanion detail in the official armory (structure only)
import json, urllib.request, urllib.parse
H = {'User-Agent': 'aion-market-tracker', 'Accept': 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
def get(u):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read())
    except Exception as e: return {'ERR': str(e)[:120]}
s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode({'keyword': 'e', 'page': 1, 'size': 50, 'region': 'eu', 'localeInfo': 'en-US', 'serverId': 2305}))
for c in s.get('list', []):
    if (c.get('level') or 0) < 45: continue
    q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': urllib.parse.unquote(c['characterId']), 'serverId': c['serverId'], 'region': 'eu'})
    eq = get('https://aion2.plaync.com/api/character/equipment?' + q)
    print('PETWING', json.dumps(eq.get('petwing'))[:1500])
    sk = eq.get('skill') or {}
    print('SKILL keys', list(sk.keys()) if isinstance(sk, dict) else type(sk))
    print('SKILL', json.dumps(sk)[:2500])
    print('EQUIP slots', [ (x['slotPosName'], x.get('exceedLevel')) for x in eq['equipment']['equipmentList']])
    for bid in (21, 24):
        print('DAEV', bid, json.dumps(get('https://aion2.plaync.com/api/character/daevanion/detail?' + q + f'&boardId={bid}'))[:1500])
    for it in eq['equipment']['equipmentList']:
        if it['slotPosName'] in ('Necklace', 'Earring1', 'Ring1', 'Bracelet1', 'Amulet', 'Brooch', 'Wing', 'Arcana1'):
            p = urllib.parse.urlencode({'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'characterId': urllib.parse.unquote(c['characterId']), 'serverId': c['serverId'], 'slotPos': it['slotPos'], 'lang': 'en-US', 'region': 'eu'})
            print('ACC', it['slotPosName'], json.dumps(get('https://aion2.plaync.com/api/character/equipment/item?' + p))[:1800])
    break
