# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
"""Discord setup mode 'worldprobe' (27 Nov 2026, the user asked: is the World Market (cross-server, opened 25 Nov) in aion2.exchange's data yet?).
Reads the public API's docs/health/servers and prints every path or field that mentions world/global/cross/region. Prints no personal data."""
import json, re, urllib.request
B = 'https://aion2.exchange'
def get(p):
    try:
        r = urllib.request.urlopen(urllib.request.Request(B + p, headers={'User-Agent': 'aion2italia.com probe (+https://aion2italia.com)'}), timeout=40)
        return r.status, r.headers.get('content-type', ''), r.read().decode('utf-8', 'replace')
    except Exception as e:
        return getattr(e, 'code', 0), '', str(e)[:200]
KW = re.compile(r'world|global|cross|region', re.I)
for p in ['/api/docs', '/api/openapi.json', '/api/docs/openapi.json', '/openapi.json', '/api/health', '/api/servers', '/api/markets', '/api/regions', '/api/world', '/api/items?server=world&limit=3', '/api/items?market=world&limit=3', '/api/items?region=EU&limit=3']:
    st, ct, body = get(p)
    print(f'== {p} -> {st} {ct} {len(body)} bytes')
    if 'json' in ct:
        try:
            j = json.loads(body)
            if 'paths' in j: print('  paths:', sorted(j['paths'])[:80])
            s = json.dumps(j)[:1500]; print('  ', s)
        except Exception: print('  ', body[:400])
    else:
        hits = sorted(set(m.group(0) for m in re.finditer(r'[^\s<>"]{0,60}(?:world|global|cross|region)[^\s<>"]{0,60}', body, re.I)))[:40]
        print('  mentions:', hits)
        print('  paths in page:', sorted(set(re.findall(r'/api/[a-zA-Z0-9_/{}\-]+', body)))[:60])
