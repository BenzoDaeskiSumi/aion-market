# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Gear calculator: which random stats (soul binding) each piece can roll, with min-max and chance, and which class skills (per class, chance, max level), from MetaBot.GG item pages
# (reused with permission: the page credits MetaBot.GG with a followed link), and the real manastone values by grade seen on players' gear.
# Items = everything worn by the characters of the Combat Power sample/tracker. Output: data/rolls.json, read by aion2italia.com/calcolatore.html.
import gzip, html, json, os, re, sys, time, urllib.request, collections
UA = 'aion-market-tracker (+https://benzodaeskisumi.github.io/aion-market)'
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower().replace("'", '')).strip('-')
WORD = {'Common': 'Common', 'Rare': 'Rare', 'Legend': 'Epic', 'Unique': 'Unique', 'Epic': 'Legendary'}   # official grade -> MetaBot's word (gradeName)
SRC, OUT = sys.argv[1], sys.argv[2]
def fetch(u):
    req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'text/html'})
    with urllib.request.urlopen(req, timeout=40) as r: return r.read().decode('utf-8', 'replace')
def skills(page):    # 'Random skill options': per class {each: % per skill, max: highest level, list: [[skill id, name]]}
    i = page.find('id="random-skills"')
    if i < 0: return {}
    sec, out = page[i:page.find('</section>', i)], {}
    for row in re.findall(r'<tr><th scope="row">(.*?)</tr>', sec, re.S):
        m = re.match(r'<span>([A-Za-z ]+)<span[^>]*>(.*?)</span>', row, re.S)
        if not m: continue
        sub = re.sub(r'<!--.*?-->', '', m.group(2))
        each = re.search(r'([\d.]+)% each', sub); mx = re.search(r'Lv\. (\d+)', sub)
        out[m.group(1).strip()] = {'each': float(each.group(1)) if each else None, 'max': int(mx.group(1)) if mx else 1,
            'list': [[int(a), html.unescape(b)] for a, b in re.findall(r'skills%2F(\d+)\.webp.*?B32I9a_nameText">(.*?)</span>', row, re.S)]}
    return out
def parse(page):
    d = re.search(r'<meta name="description" content="[^:]*: (\w+) ([^,]+), item level (\d+)', page)
    info = {'g': d.group(1), 'cat': html.unescape(d.group(2)), 'lv': int(d.group(3))} if d else {}
    m = re.search(r'Random stats \((\d+) rolls?\)</h3>(.*?)</table>', page, re.S)
    if not m:
        n = re.search(r'rolls (\d+) random stats', page)
        return {**info, 'n': int(n.group(1)) if n else 0, 'pool': [], 'skills': skills(page)}
    pool = []
    for name, rng, ch in re.findall(r'<th scope="row">(.*?)</th><td class="[^"]*_num">(.*?)</td><td>.*?inlineVal">(.*?)</span>', m.group(2), re.S):
        vals = [float(x) for x in re.findall(r'-?[\d.]+', html.unescape(rng))]
        if not vals: continue
        pool.append([html.unescape(re.sub(r'<[^>]+>', '', name)).strip(), vals[0], vals[-1], '%' in rng, float(re.sub(r'[^\d.]', '', ch) or 0)])
    return {**info, 'n': int(m.group(1)), 'pool': pool, 'skills': skills(page)}
# items worn in the sample (name, official grade) + manastone values
C = json.load(gzip.open(SRC))
want = collections.OrderedDict()
stones = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(set)))
for c in C:
    for it in c['items']:
        if it.get('name') and not (it.get('slot') or '').startswith('Arcana'): want.setdefault(it['name'], it.get('grade'))
        for s in it.get('magicStoneStat') or []:
            kind = 'soul' if 'SoulStone' in (s.get('icon') or '') else 'mana'
            try: stones[kind][s.get('grade') or 'Common'][s['name']].add(float(str(s['value']).replace('+', '').replace('%', '')))
            except ValueError: pass
old = {}
try: old = json.load(open(OUT)).get('items', {})
except Exception: pass
items, miss = {}, []
for i, (name, grade) in enumerate(want.items()):
    if name in old and 'skills' in old[name] and old[name].get('src_t', 0) > time.time() - 6 * 86400: items[name] = old[name]; continue
    got = None
    for s in [slug(name), slug(name) + '-' + WORD.get(grade, '').lower()]:
        try: p = parse(fetch('https://metabot.gg/en/aion-2/items/' + s))
        except Exception: p = None
        time.sleep(1.2)                              # gentle: about one page a second
        if p and (not got or p.get('g') == WORD.get(grade)): got = p
        if p and p.get('g') == WORD.get(grade): break
    if got: items[name] = {**got, 'src_t': int(time.time())}
    elif name in old: items[name] = old[name]
    else: miss.append(name)
    if i % 25 == 0: print(i, len(want), 'ok', len(items), 'missing', len(miss), flush=True)
out = {'updated': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'source': 'MetaBot.GG item pages (random stats) + manastones seen on players',
       'items': items, 'stones': {k: {g: {n: sorted(v) for n, v in sorted(st.items())} for g, st in sorted(gs.items())} for k, gs in stones.items()}}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print('saved', len(items), 'items, missing', len(miss), miss[:20])
