# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Combat Power study: full official armory data (stats, gear details, daevanion, titles, skills, pet/wings) of level-45 EU characters,
# to fit how each stat feeds Combat Power. Output is ANONYMOUS (no names, no character ids): cp_sample.json.gz (workflow artifact).
import gzip, json, os, random, string, sys, time, threading, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
H = {'User-Agent': 'aion-market-tracker (+https://benzodaeskisumi.github.io/aion-market)', 'Accept': 'application/json',
     'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
N = int(os.environ.get('CP_N', '350')); SERVERS = [int(x) for x in os.environ.get('CP_SERVERS', '2305').split(',')]
lock = threading.Lock(); calls = [0]
def get(u, tries=4):
    for k in range(tries):
        try:
            with lock: calls[0] += 1
            return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read())
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(2 * (k + 1) + random.random() * 2)
        except Exception: time.sleep(2 * (k + 1))
    return None
# 1) characters: search by short keywords, keep level 45
seen, cands = set(), []
for srv in SERVERS:
    for kw in list(string.ascii_lowercase) + ['ar', 'el', 'in', 'on', 'ka', 'ra', 'ia', 'da', 'ri', 'na', 'le', 'li']:
        for page in (1, 2):
            s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode(
                {'keyword': kw, 'page': page, 'size': 50, 'region': 'eu', 'localeInfo': 'en-US', 'serverId': srv})) or {}
            for c in s.get('list') or []:
                key = (c['serverId'], c['characterId'])
                if (c.get('level') or 0) >= 45 and key not in seen: seen.add(key); cands.append(key)
print('candidates', len(cands), 'calls', calls[0], flush=True)
random.seed(7); random.shuffle(cands)
def one(key):
    srv, cid = key; cid = urllib.parse.unquote(cid)
    q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': cid, 'serverId': srv, 'region': 'eu'})
    info = get('https://aion2.plaync.com/api/character/info?' + q)
    eq = get('https://aion2.plaync.com/api/character/equipment?' + q)
    if not info or not eq or not (info.get('profile') or {}).get('combatPower'): return None
    pr = info['profile']
    items = []
    for it in (eq.get('equipment') or {}).get('equipmentList') or []:
        p = urllib.parse.urlencode({'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'characterId': cid, 'serverId': srv,
                                    'slotPos': it['slotPos'], 'lang': 'en-US', 'region': 'eu'})
        d = get('https://aion2.plaync.com/api/character/equipment/item?' + p) or {}
        items.append({'slot': it['slotPosName'], 'id': it['id'], 'enchant': it.get('enchantLevel'), 'exceed': it.get('exceedLevel'), 'grade': it.get('grade'),
                      **{k: d.get(k) for k in ('name', 'level', 'categoryName', 'mainStats', 'subStats', 'surpassStats', 'magicStoneStat', 'godStoneStat', 'subSkills', 'set', 'type')}})
    boards = []
    for b in (info.get('daevanion') or {}).get('boardList') or []:
        if not b.get('openNodeCount'): continue
        d = get('https://aion2.plaync.com/api/character/daevanion/detail?' + q + f"&boardId={b['id']}") or {}
        boards.append({'id': b['id'], 'name': b['name'], 'open': b['openNodeCount'],
                       'effects': [e['desc'] for n in d.get('nodeList') or [] if n.get('open') for e in n.get('effectList') or []]})
    pw = eq.get('petwing') or {}
    wing = pw.get('wing') or {}
    wd = get('https://aion2.plaync.com/api/gameconst/item?' + urllib.parse.urlencode({'id': wing['id'], 'enchantLevel': wing.get('enchantLevel') or 0, 'lang': 'en-US', 'region': 'eu'})) if wing.get('id') else None
    return {'cp': pr['combatPower'], 'cls': pr.get('className'), 'race': pr.get('raceId'), 'server': srv, 'level': pr.get('characterLevel'),
            'stats': (info.get('stat') or {}).get('statList'), 'titles': info.get('title'), 'boards': boards, 'items': items,
            'skins': len((eq.get('equipment') or {}).get('skinList') or []),
            'pet': pw.get('pet'), 'wing': wing, 'wingDetail': {k: (wd or {}).get(k) for k in ('mainStats', 'subStats', 'name')} if wd else None,
            'skills': [{k: s.get(k) for k in ('id', 'name', 'category', 'skillLevel', 'equip', 'acquired')} for s in ((eq.get('skill') or {}).get('skillList') or [])]}
out, t0 = [], time.time()
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(one, cands[:N]):
        if r: out.append(r)
        if len(out) % 25 == 0:
            print(len(out), 'done', calls[0], 'calls', round(time.time() - t0), 's', flush=True)
            with gzip.open('cp_sample.json.gz', 'wt') as f: json.dump(out, f)      # partial save: a timeout keeps what was read
with gzip.open('cp_sample.json.gz', 'wt') as f: json.dump(out, f)
print('saved', len(out), 'characters,', calls[0], 'calls')
