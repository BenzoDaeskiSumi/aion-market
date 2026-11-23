# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): does the per-character item URL answer for another enchant level? (stats only printed)
import json, urllib.request, urllib.parse
H = {'User-Agent': 'aion-market-tracker', 'Accept': 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
get = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read())
s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode({'keyword': 'ar', 'page': 1, 'size': 30, 'region': 'eu', 'localeInfo': 'en-US', 'serverId': 2305}))
c = max(s['list'], key=lambda c: c['level']); cid = urllib.parse.unquote(c['characterId'])
q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': cid, 'serverId': 2305, 'region': 'eu'})
eq = get('https://aion2.plaync.com/api/character/equipment?' + q)
it = next(x for x in eq['equipment']['equipmentList'] if x['slotPosName'] == 'MainHand')
for lv in [it['enchantLevel'], it['enchantLevel'] + 1, 15, 0]:
    u = 'https://aion2.plaync.com/api/character/equipment/item?' + urllib.parse.urlencode({'id': it['id'], 'enchantLevel': lv, 'characterId': cid, 'serverId': 2305, 'slotPos': it['slotPos'], 'lang': 'en-US', 'region': 'eu'})
    try: d = get(u); print('LV', lv, d.get('enchantLevel'), json.dumps(d.get('mainStats'))[:300], 'subs', len(d.get('subStats') or []))
    except Exception as e: print('LV', lv, 'FAIL', e)
