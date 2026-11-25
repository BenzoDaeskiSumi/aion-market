# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Combat Power study, part 2: follow the SAME characters over time. When a character's Combat Power or gear changes, read everything again
# and record what changed (stat totals before/after) next to how much CP changed: hidden parts (collections, ...) cancel out in the difference.
# The panel is rebuilt every run from the same searches and kept by a hash of server+id: no names or character ids are stored anywhere.
# Files on the 'cpdata' branch: state.json.gz {hash: snapshot}, events.jsonl.gz (one change per line).
import gzip, hashlib, json, os, random, string, sys, time, threading, urllib.request, urllib.parse, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
from parse import features, godstats
H = {'User-Agent': 'aion-market-tracker (+https://aion2italia.com)', 'Accept': 'application/json',
     'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
PANEL = int(os.environ.get('CP_PANEL', '2000')); BUDGET = float(os.environ.get('CP_BUDGET_MIN', '140')) * 60; T0 = time.time()
SERVERS = [2305, None]          # Marchutan, then every EU server (no server filter)
DIR = sys.argv[1] if len(sys.argv) > 1 else '.'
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
hkey = lambda srv, cid: hashlib.sha256(f'{srv}:{cid}'.encode()).hexdigest()[:16]
def load(name, default):
    try: return json.load(gzip.open(os.path.join(DIR, name), 'rt'))
    except Exception: return default
state = load('state.json.gz', {})
# panel: level-45 characters found by fixed searches, the PANEL smallest hashes (stable from run to run)
found = {}
KW = list(string.ascii_lowercase) + ['ar', 'el', 'in', 'on', 'ka', 'ra', 'ia', 'da', 'ri', 'na', 'le', 'li', 'an', 'er', 'mi', 'lo', 'ze', 'ys', 'th', 'ky']
for srv in SERVERS:
    for kw, page in [(k, pg) for k in KW for pg in (1, 2)]:
        s = get('https://api-search.plaync.com/aion2global/search/v2/character?' + urllib.parse.urlencode(
            {'keyword': kw, 'page': page, 'size': 50, 'region': 'eu', 'localeInfo': 'en-US', **({'serverId': srv} if srv else {})})) or {}
        for c in s.get('list') or []:
            if (c.get('level') or 0) >= 45:
                cid = urllib.parse.unquote(c['characterId']); found[hkey(c['serverId'], cid)] = (c['serverId'], cid)
# opt-out (privacy page): characters whose owner asked to be left out, by the same hash (data/cp_exclude.json on main); their old records go too
try: EXCL = set(json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'cp_exclude.json'))))
except Exception: EXCL = set()
for h in EXCL: found.pop(h, None); state.pop(h, None)
panel = sorted(found)[:PANEL]
panel.sort(key=lambda h: h not in state)          # characters already read first: they give the changes; new ones fill the rest of the time budget
print('found', len(found), 'panel', len(panel), 'known', sum(1 for h in panel if h in state), flush=True)
def full(srv, cid, info, eq):
    q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': cid, 'serverId': srv, 'region': 'eu'})
    items = []
    for it in (eq.get('equipment') or {}).get('equipmentList') or []:
        p = urllib.parse.urlencode({'id': it['id'], 'enchantLevel': it.get('enchantLevel', 0), 'characterId': cid, 'serverId': srv, 'slotPos': it['slotPos'], 'lang': 'en-US', 'region': 'eu'})
        d = get('https://aion2.plaync.com/api/character/equipment/item?' + p) or {}
        items.append({'slot': it['slotPosName'], 'id': it['id'], 'enchant': it.get('enchantLevel'), 'exceed': it.get('exceedLevel'),
                      **{k: d.get(k) for k in ('mainStats', 'subStats', 'surpassStats', 'magicStoneStat', 'godStoneStat', 'subSkills', 'set')}})
    boards = []
    for b in (info.get('daevanion') or {}).get('boardList') or []:
        if not b.get('openNodeCount'): continue
        d = get('https://aion2.plaync.com/api/character/daevanion/detail?' + q + f"&boardId={b['id']}") or {}
        boards.append({'id': b['id'], 'open': b['openNodeCount'], 'effects': [e['desc'] for n in d.get('nodeList') or [] if n.get('open') for e in n.get('effectList') or []]})
    pw = eq.get('petwing') or {}
    c = {'items': items, 'boards': boards, 'titles': info.get('title'), 'stats': (info.get('stat') or {}).get('statList'), 'wing': pw.get('wing'), 'pet': pw.get('pet')}
    f = features(c); g, pct = godstats(c)
    skills = (eq.get('skill') or {}).get('skillList') or []
    sknames = {str(x.get('name') or '').lower() for x in skills}
    f = {k: v for k, v in f.items() if k not in sknames}          # Daevanion 'Judgment +1' nodes are skill levels (counted in skc), not stats
    for it in items:                                                 # active set bonuses (Arcana sets…): one feature per set tier reached
        st = it.get('set') or {}
        for b in st.get('bonuses') or []:
            if st.get('name') and (st.get('equippedCount') or 0) >= (b.get('degree') or 99): f[f"set:{st['name']}:{b['degree']}"] = 1
    return {'f': {k: round(v, 3) for k, v in f.items() if v}, 'g': g, 'p': {k: round(v, 3) for k, v in pct.items() if v},
            'exceed': sum((it.get('exceed') or 0) for it in items),
            'sk': {str(s['id']): s.get('skillLevel') or 0 for s in skills if s.get('skillLevel')},
            'skt': {str(s['id']): s.get('category') for s in skills if s.get('skillLevel')},   # skill id -> Active | Passive | Dp
            'skc': {**{c: sum(s.get('skillLevel') or 0 for s in skills if s.get('category') == c) for c in ('Active', 'Passive', 'Dp')},
                    # stigmas acquired but not equipped (do they count?) and sums of squares (is a high level worth more than a low one?)
                    'DpOff': sum(s.get('skillLevel') or 0 for s in skills if s.get('category') == 'Dp' and not s.get('equip')),
                    **{c + '2': sum((s.get('skillLevel') or 0) ** 2 for s in skills if s.get('category') == c) for c in ('Active', 'Passive', 'Dp')}},
            'gstone': sorted(str(x.get('name')) for it in items for x in (it.get('godStoneStat') or [])),
            'skins': len((eq.get('equipment') or {}).get('skinList') or []),
            'pet': (pw.get('pet') or {}).get('level') or 0, 'wing': [(pw.get('wing') or {}).get('id'), (pw.get('wing') or {}).get('enchantLevel')],
            'titles': sorted(t.get('id') or 0 for t in (info.get('title') or {}).get('titleList') or []), 'towned': (info.get('title') or {}).get('ownedCount')}
def sig(eq):   # what the plain equipment list shows: item ids, enchant and breakthrough levels
    return sorted([it['slotPosName'], it['id'], it.get('enchantLevel'), it.get('exceedLevel')] for it in (eq.get('equipment') or {}).get('equipmentList') or [])
events, stats = [], collections.Counter()
def one(h):
    try: one_(h)
    except Exception as e: stats['error'] += 1; print('error', type(e).__name__, str(e)[:120], flush=True)
def one_(h):
    if time.time() - T0 > BUDGET: stats['skipped_budget'] += 1; return
    srv, cid = found[h]
    q = urllib.parse.urlencode({'lang': 'en-US', 'characterId': cid, 'serverId': srv, 'region': 'eu'})
    info = get('https://aion2.plaync.com/api/character/info?' + q); eq = get('https://aion2.plaync.com/api/character/equipment?' + q)
    if not info or not eq or not (info.get('profile') or {}).get('combatPower'): stats['error'] += 1; return
    cp, cls, sg = info['profile']['combatPower'], info['profile'].get('className'), sig(eq)
    old = state.get(h)
    if old and old['cp'] == cp and old['sig'] == sg: stats['same'] += 1; old['t'] = int(time.time()); return
    snap = {'cp': cp, 'cls': cls, 'sig': sg, 't': int(time.time()), **full(srv, cid, info, eq),
            'skn': sorted({str(x.get('name') or '') for x in ((eq.get('skill') or {}).get('skillList') or [])})}
    if old and 'f' in old:
        skn = {str(n).lower() for n in snap.get('skn', [])}
        of = {k: v for k, v in old['f'].items() if k not in skn}
        df = {k: round(snap['f'].get(k, 0) - of.get(k, 0), 3) for k in set(snap['f']) | set(of) if abs(snap['f'].get(k, 0) - of.get(k, 0)) > 1e-9}
        if 'gstone' not in old or 'skins' not in old: df = {k: v for k, v in df.items() if not k.startswith('set:')}     # set features did not exist in older snapshots
        dg = {k: snap['g'].get(k, 0) - old['g'].get(k, 0) for k in set(snap['g']) | set(old['g']) if snap['g'].get(k, 0) != old['g'].get(k, 0)}
        dsk = {k: snap['sk'].get(k, 0) - old['sk'].get(k, 0) for k in set(snap['sk']) | set(old['sk']) if snap['sk'].get(k, 0) != old['sk'].get(k, 0)}
        with lock:
            skc0, skc1 = old.get('skc'), snap.get('skc')
            dskc = {c: skc1[c] - skc0[c] for c in skc1 if c in skc0 and skc1[c] != skc0[c]} if skc0 and skc1 else None   # keys added later count from the next snapshot
            events.append({'h': h, 'cls': cls, 'dskc': dskc, 't0': old['t'], 't1': snap['t'], 'cp0': old['cp'], 'cp1': cp, 'df': df, 'dg': dg, 'dsk': dsk,
                           'dexceed': snap['exceed'] - old['exceed'], 'dpet': snap['pet'] - old['pet'], 'wing': old['wing'] != snap['wing'],
                           'titles': old['titles'] != snap['titles'], 'dtowned': (snap['towned'] or 0) - (old['towned'] or 0),
                           'gstone': old.get('gstone') is not None and old.get('gstone') != snap['gstone'],
                           'dskins': (snap['skins'] - old['skins']) if 'skins' in old else None,
                           # every skill level change with its category: [category, level before, level after] (levels 12/14/16/20 unlock extra effects = CP jumps)
                           'skl': [[(snap.get('skt') or {}).get(k) or (old.get('skt') or {}).get(k), old['sk'].get(k, 0), snap['sk'].get(k, 0)] for k in dsk],
                           'f0': old['f'], 'p0': old['p'], 'g0': old['g']})
        stats['changed'] += 1
    else: stats['new'] += 1
    with lock: state[h] = snap
with ThreadPoolExecutor(4) as ex: list(ex.map(one, panel))
for h in list(state):
    if h not in found and time.time() - state[h].get('t', 0) > 14 * 86400: del state[h]      # gone from the searches for two weeks
os.makedirs(DIR, exist_ok=True)
with gzip.open(os.path.join(DIR, 'state.json.gz'), 'wt') as f: json.dump(state, f)
old_ev = []
try: old_ev = [l for l in gzip.open(os.path.join(DIR, 'events.jsonl.gz'), 'rt').read().splitlines() if l]
except Exception: pass
if EXCL: old_ev = [l for l in old_ev if json.loads(l).get('h') not in EXCL]
with gzip.open(os.path.join(DIR, 'events.jsonl.gz'), 'wt') as f: f.write('\n'.join(old_ev + [json.dumps(e) for e in events]) + '\n')
print('run', dict(stats), 'events now', len(old_ev) + len(events), 'calls', calls[0], 'minutes', round((time.time() - T0) / 60, 1))
