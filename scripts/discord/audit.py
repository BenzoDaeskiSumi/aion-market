# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov, the user's own character, he gave his in-game Attack 4500): visible Attack (gear, stones, Daevanion, titles) x Attack% vs the real one. Numbers only.
import json, sys, urllib.request, urllib.parse
sys.path.insert(0, 'scripts/cp'); from parse import features, godstats
H = {'User-Agent': 'aion-market-tracker', 'Accept': 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
get = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read())
s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode({'keyword': 'Benzo', 'page': 1, 'size': 30, 'region': 'eu', 'localeInfo': 'en-US', 'serverId': 2305}))
c = next(x for x in s['list'] if x['name'].replace('<strong>', '').replace('</strong>', '') == 'Benzo')
cid = urllib.parse.unquote(c['characterId']); q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': cid, 'serverId': 2305, 'region': 'eu'})
info = get('https://aion2.plaync.com/api/character/info?' + q); eq = get('https://aion2.plaync.com/api/character/equipment?' + q)
items = []
for it in eq['equipment']['equipmentList']:
    p = urllib.parse.urlencode({'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'characterId': cid, 'serverId': 2305, 'slotPos': it['slotPos'], 'lang': 'en-US', 'region': 'eu'})
    d = get('https://aion2.plaync.com/api/character/equipment/item?' + p); items.append({'slot': it['slotPosName'], 'exceed': it.get('exceedLevel'), **d})
boards = []
for b in info['daevanion']['boardList']:
    if b.get('openNodeCount'):
        d = get('https://aion2.plaync.com/api/character/daevanion/detail?' + q + f"&boardId={b['id']}")
        boards.append({'effects': [e['desc'] for n in d.get('nodeList') or [] if n.get('open') for e in n.get('effectList') or []]})
C = {'items': items, 'boards': boards, 'titles': info.get('title'), 'stats': info['stat']['statList']}
f = features(C); g, p = godstats(C)
print('CP', info['profile']['combatPower'], 'class', info['profile']['className'])
print('visible flat atk', round(f.get('atk', 0)), 'atk%', p.get('atk%'), 'exceed pieces', sum((x.get('exceed') or 0) for x in items), '-> x(1+%)', round(f.get('atk', 0) * (1 + p.get('atk%', 0) / 100)))
print('weapon main', [ (x['name'], x['value'], x.get('extra'), x.get('minValue')) for x in next(i for i in items if i['slot'] == 'MainHand')['mainStats']])
print('Might', g.get('STR'), 'Destruction', g.get('Destruction'), 'def', round(f.get('def', 0)), 'crit', round(f.get('crit', 0)), 'hp', round(f.get('hp', 0)))
