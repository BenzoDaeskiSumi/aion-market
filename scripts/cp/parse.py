# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Combat Power study: turns the official armory answer into stat totals (flat and %), shared by track.py and fit.py
import gzip, json, re, collections
def norm(n):
    n = n.strip().lower().replace(' bonus', '').replace(' increase', '')
    return {'attack': 'atk', 'accuracy': 'acc', 'critical hit': 'crit', 'defense': 'def', 'hp': 'hp', 'mp': 'mp', 'max hp': 'hp', 'max mp': 'mp',
            'block': 'block', 'evasion': 'eva', 'critical hit resist': 'critres', 'penetration': 'pen', 'might': 'STR', 'dexterity': 'DEX',
            'intelligence': 'INT', 'constitution': 'CON', 'precision': 'AGI', 'willpower': 'WIS'}.get(n, n)
NUM = re.compile(r'^(.*?)\s*\+?(-?[\d.,]+)(%?)$')
def add(d, name, val, pct=False):
    try: v = float(str(val).replace(',', '').replace('+', '').replace('%', ''))
    except ValueError: return
    k = norm(name) + ('%' if pct or str(val).endswith('%') else '')
    d[k] += v
def desc(d, s):
    m = NUM.match(s.strip())
    if m: add(d, m.group(1), m.group(2), m.group(3) == '%')
def features(c, use_extra=True, src=None):
    f = collections.defaultdict(float)
    for it in c['items']:
        if (it.get('slot') or '').startswith('Arcana'):
            pass
        for st in it.get('mainStats') or []:
            add(f, st['name'], st['value'])
            if use_extra and st.get('extra') not in (None, '0', '0%'): add(f, st['name'], st['extra'])
        for key in ('subStats', 'surpassStats'):
            for st in it.get(key) or []: add(f, st['name'], st['value'])
        for st in it.get('magicStoneStat') or []: add(f, st['name'], st['value'])
        for st in it.get('godStoneStat') or []:
            if st.get('name') and st.get('value'): add(f, st['name'], st['value'])
    for b in c['boards']:
        for e in b['effects']: desc(f, e)
    for t in (c.get('titles') or {}).get('titleList') or []:
        for e in t.get('equipStatList') or []: desc(f, e['desc'])
    wd = c.get('wingDetail') or {}
    for st in (wd.get('mainStats') or []) + (wd.get('subStats') or []): add(f, st['name'], st['value'])
    return f
def godstats(c):
    g, pct = {}, collections.defaultdict(float)
    for s in c['stats'] or []:
        g[s['type']] = s['value']
        for e in s.get('statSecondList') or []: desc(pct, e)
    return g, pct
