# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Cloudflare's own numbers for aion2italia.com (zone analytics: unique visitors, page views, requests per day, last 30 days)
# -> Mauro's KV key 'cf:stats' {t, days: [[date, uniques, pageViews, requests]]}, read by /statistiche. Totals only, nothing personal.
# Needs 'Zone > Analytics > Read' on CLOUDFLARE_API_TOKEN; without it this prints a note and exits 0.
import json, os, sys, time, datetime, urllib.request, urllib.error
TOK, ACC = os.environ.get('CF_TOKEN'), os.environ.get('CF_ACCOUNT')
if not TOK or not ACC: sys.exit(print('cf_stats: no token'))
H = {'Authorization': f'Bearer {TOK}', 'Content-Type': 'application/json'}
def call(path, body=None, method=None, raw=None):
    req = urllib.request.Request('https://api.cloudflare.com/client/v4' + path, method=method, headers=H if raw is None else {'Authorization': H['Authorization']},
                                 data=raw if raw is not None else (json.dumps(body).encode() if body else None))
    return json.loads(urllib.request.urlopen(req, timeout=60).read())
zid = call('/zones?name=aion2italia.com')['result'][0]['id']
since = (datetime.date.today() - datetime.timedelta(days=31)).isoformat()
q = ('{viewer{zones(filter:{zoneTag:"%s"}){httpRequests1dGroups(limit:40,filter:{date_gt:"%s"},orderBy:[date_ASC])'
     '{dimensions{date} sum{requests pageViews} uniq{uniques}}}}}') % (zid, since)
r = call('/graphql', {'query': q})
if r.get('errors'): sys.exit(print('cf_stats: no analytics permission' if 'permission' in json.dumps(r['errors']) else f"cf_stats: {r['errors'][0].get('message')}"))
days = [[g['dimensions']['date'], g['uniq']['uniques'], g['sum']['pageViews'], g['sum']['requests']] for g in r['data']['viewer']['zones'][0]['httpRequests1dGroups']]
nid = next(n['id'] for n in call('/accounts/%s/storage/kv/namespaces?per_page=100' % ACC)['result'] if n['title'] == 'aion-market-bot-users')
old = None
try: old = json.loads(urllib.request.urlopen(urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{ACC}/storage/kv/namespaces/{nid}/values/cf%3Astats', headers={'Authorization': H['Authorization']}), timeout=60).read()).get('days')
except urllib.error.HTTPError: pass
if old == days: sys.exit(print('cf_stats: unchanged'))            # one KV write only when the numbers moved (free plan: 1,000 writes/day)
call(f'/accounts/{ACC}/storage/kv/namespaces/{nid}/values/cf%3Astats', method='PUT', raw=json.dumps({'t': int(time.time()), 'days': days}).encode())
print('cf_stats: saved', len(days), 'days, last', days[-1] if days else None)
