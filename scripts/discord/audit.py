# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (22 Nov, the user asked): daily visit counters st:YYYY-MM-DD from Mauro's KV (anonymous totals only)
import json, os, urllib.request, urllib.parse
CF, ACC = os.environ['CF_TOKEN'], os.environ['CF_ACCOUNT']; h = {'Authorization': f'Bearer {CF}'}
get = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request('https://api.cloudflare.com/client/v4/accounts/' + ACC + u, headers=h), timeout=60).read())
nid = next(n['id'] for n in get('/storage/kv/namespaces?per_page=100')['result'] if n['title'] == 'aion-market-bot-users')
keys, cur = [], ''
while True:
    r = get(f'/storage/kv/namespaces/{nid}/keys?prefix=st:&limit=1000' + (f'&cursor={cur}' if cur else ''))
    keys += [k['name'] for k in r['result']]; cur = r.get('result_info', {}).get('cursor')
    if not cur: break
for k in sorted(keys):
    v = urllib.request.urlopen(urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{ACC}/storage/kv/namespaces/{nid}/values/' + urllib.parse.quote(k, safe=''), headers=h), timeout=60).read().decode()
    d = json.loads(v); s = d.get('s', {})
    print(k[3:], d.get('v'), 'mobile', d.get('m'), 'lang', json.dumps(d.get('l')), 'marchutan', s.get('12305', 0), 'other', sum(v for kk, v in s.items() if kk != '12305'))
