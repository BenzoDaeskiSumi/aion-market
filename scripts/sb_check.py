# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'sbcheck': is the 27 Nov 2026 SQL (logged-in extras) in place and working? Prints ONLY statuses and counts (the probe branch is public):
# no ids, names or data. Also reads the bots' error notes and checks which page Supabase sends people back to after a Discord login.
import base64, json, os, urllib.parse, urllib.request, urllib.error
URL, KEY = 'https://xmtenkcpocwwqcpfhkgr.supabase.co', os.environ.get('SUPABASE_SERVICE_KEY', '')
H = {'apikey': KEY, 'Content-Type': 'application/json', **({'Authorization': f'Bearer {KEY}'} if KEY.startswith('eyJ') else {})}
def call(method, path, body=None, extra=None):
    req = urllib.request.Request(URL + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={**H, **(extra or {})})
    try:
        with urllib.request.urlopen(req, timeout=30) as r: return r.status, r.headers, r.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.headers, e.read().decode()[:160]
print('service key present:', bool(KEY))
s, h, b = call('GET', '/rest/v1/profiles?select=data&limit=1'); print('profiles.data column:', s, 'OK' if s == 200 else b)
for t in ('profiles', 'members', 'progress'):
    s, h, b = call('HEAD', f'/rest/v1/{t}?select=*', extra={'Prefer': 'count=exact', 'Range': '0-0'}); print(f'{t} rows:', s, (h.get('Content-Range') or '').split('/')[-1] if h else '')
s, h, b = call('GET', '/rest/v1/profiles?select=data'); 
if s == 200:
    rows = json.loads(b); print('profiles with synced keys:', sum(1 for r in rows if (r.get('data') or {}).get('ls')), '· dm on:', sum(1 for r in rows if (r.get('data') or {}).get('dm')),
                              '· digest on:', sum(1 for r in rows if (r.get('data') or {}).get('digest')))
for fn, body in (('all_alerts2', {}), ('digest_users', {}), ('my_member', {}), ('my_progress', {}), ('record_members', {'m': []}), ('forget_member', {'did': '0-sbcheck'})):
    s, h, b = call('POST', f'/rest/v1/rpc/{fn}', body)
    n = len(json.loads(b)) if s == 200 and b.strip().startswith('[') else (b.strip()[:40] if s == 200 else b[:120])
    print(f'rpc {fn}:', s, n)
s, h, b = call('GET', '/rest/v1/progress?select=day&order=day.desc&limit=1'); print('newest progress day:', s, b[:40])
for name, u in (('alberto', 'https://ita-verifica.aion2-market.workers.dev/status'), ('mauro', 'https://aion-market-bot.aion2-market.workers.dev/timers/status')):
    try:
        d = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'aion-market-check'}), timeout=30).read())
        keys = ['verify', 'sweep', 'supabase'] if name == 'alberto' else ['alerts', 'digest']
        print(name, {k: d.get(k) for k in keys})
    except Exception as e: print(name, 'status error', e)
# where Supabase would send someone back after logging in from each page (the state JWT carries the accepted redirect)
class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None
op = urllib.request.build_opener(NoRedir)
for page in ('market.html', 'calcolatore.html', 'daevanion.html'):
    u = f'{URL}/auth/v1/authorize?provider=discord&redirect_to=https%3A%2F%2Faion2italia.com%2F{page}'
    try: op.open(u, timeout=30); loc = ''
    except urllib.error.HTTPError as e: loc = e.headers.get('Location', '')
    st = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get('state', [''])[0] if loc else ''
    try: ref = json.loads(base64.urlsafe_b64decode(st.split('.')[1] + '==')).get('referrer') if st else None
    except Exception: ref = None
    print(f'login from {page} returns to:', ref)
