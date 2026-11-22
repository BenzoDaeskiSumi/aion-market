# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (22 Nov): can the Cloudflare token read aion2italia.com's analytics? (totals only)
import json, os, urllib.request, datetime
CF = os.environ['CF_TOKEN']; h = {'Authorization': f'Bearer {CF}', 'Content-Type': 'application/json'}
def call(u, body=None):
    try:
        return json.loads(urllib.request.urlopen(urllib.request.Request('https://api.cloudflare.com/client/v4' + u, data=body and json.dumps(body).encode(), headers=h), timeout=60).read())
    except urllib.error.HTTPError as e: return {'http': e.code, 'body': e.read()[:300].decode()}
z = call('/zones?name=aion2italia.com'); print('zone', z.get('success'), [(x['id'][:6], x['name'], x['plan']['name']) for x in z.get('result') or []], z.get('errors'))
zid = (z.get('result') or [{}])[0].get('id')
since = (datetime.date.today() - datetime.timedelta(days=8)).isoformat()
q = '{viewer{zones(filter:{zoneTag:"%s"}){httpRequests1dGroups(limit:10,filter:{date_gt:"%s"},orderBy:[date_ASC]){dimensions{date} sum{requests pageViews} uniq{uniques}}}}}' % (zid, since)
r = call('/graphql', {'query': q}); print(json.dumps(r)[:1500])
