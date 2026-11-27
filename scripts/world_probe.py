# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
"""Discord setup mode 'worldprobe' (27 Nov 2026, the user asked: is the World Market (cross-server, opened 25 Nov) in aion2.exchange's data yet?).
Prints the public API's parameters, any word about world/global/cross markets in its schema, and the server list's regions. No personal data."""
import collections, json, re, urllib.request
B = 'https://aion2.exchange'
def get(p):
    return json.loads(urllib.request.urlopen(urllib.request.Request(B + p, headers={'User-Agent': 'aion2italia.com probe (+https://aion2italia.com)'}), timeout=40).read())
o = get('/api/openapi.json')
for path, ops in sorted(o['paths'].items()):
    for m, op in ops.items():
        print(f"{m.upper()} {path}: {op.get('summary', '')}")
        for prm in op.get('parameters', []):
            sch = prm.get('schema', {}); en = sch.get('enum') or [e for a in sch.get('anyOf', []) for e in a.get('enum', [])]
            print(f"    {prm['name']} ({prm.get('in')}){' enum=' + str(en) if en else ''}: {(prm.get('description') or '')[:140]}")
txt = json.dumps(o)
print('\nschema mentions:', sorted(set(m.group(0) for m in re.finditer(r'.{0,80}(?:world|global|cross[- ]?server|exchange_scope|market_type).{0,80}', txt, re.I)))[:30])
s = get('/api/servers')
print('\nservers:', len(s['servers']), 'default', s.get('default'))
c = collections.Counter((x.get('region'), x.get('faction'), x.get('has_data')) for x in s['servers']); print(c)
odd = [x for x in s['servers'] if not str(x.get('server_id', '')).isdigit() or x.get('region') not in ('NAE', 'NAW', 'EU', 'SA', 'JP', 'ASIA', 'OCE') or re.search('world|global', json.dumps(x), re.I)]
print('unusual server entries:', odd[:10]); print('keys of a server row:', list(s['servers'][0]))
