# © 2026 BenzoDaeskiSumi — Aion 2 Market. Tutti i diritti riservati / All rights reserved.
import json, urllib.request
def get(u):
    try:
        r = urllib.request.Request(u, headers={'User-Agent': 'aion-market probe (+https://aion2italia.com)'})
        b = urllib.request.urlopen(r, timeout=60).read(); return b.decode('utf-8', 'replace')
    except Exception as e: return 'ERR ' + repr(e)
out = []
for p in ['/api/openapi.json', '/openapi.json', '/api/docs/openapi.json']:
    t = get('https://aion2.exchange' + p); out.append(f'== {p} {len(t)}'); 
    if not t.startswith('ERR'):
        try:
            j = json.loads(t); out.append('version ' + str(j.get('info', {}).get('version')) + ' paths ' + str(len(j.get('paths', {}))))
            out += sorted(j.get('paths', {}).keys())
            out.append('world mentions: ' + str([k for k in json.dumps(j).lower().split('"') if 'world' in k or 'global' in k or 'cross' in k][:20]))
            break
        except Exception as e: out.append(t[:300])
s = json.loads(get('https://aion2.exchange/api/servers'))
regs = sorted({(x.get('region'), x.get('faction')) for x in s['servers']}); out.append(f"servers {len(s['servers'])} groups {regs}")
out.append('non-numeric/odd servers: ' + str([x for x in s['servers'] if 'world' in json.dumps(x).lower()][:5]))
for q in ['/api/items?server=world&limit=2', '/api/items?market=world&server=12305&limit=2', '/api/world/items?limit=2', '/api/items?region=EU&limit=2']:
    out.append(f'== {q}: ' + get('https://aion2.exchange' + q)[:200])
home = get('https://aion2.exchange/'); out.append('home mentions world: ' + str(home.lower().count('world')))
open('out.txt', 'w').write('\n'.join(out) + '\n'); open('out.json', 'w').write('{}')
