# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'grant <who> [role]' (27 Nov 2026, the user asked: Admin to artiks): Mauro gives a role (default Admin) in the Italian community
# to the ONE member whose username, display name or nick contains <who> (case and fancy letters ignored). More or fewer matches = nothing is changed,
# only the matching names are printed. The probe branch is public: names only, never ids.
import json, os, re, time, unicodedata, urllib.request, urllib.error
G, T = '1553398446524731435', os.environ['DISCORD_TOKEN']
_, WHO, *ROLE = os.environ['MODE'].split()
ROLE = ' '.join(ROLE) or 'Admin'


def api(m, p, b=None):
    for _ in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                headers={'Authorization': f'Bot {T}', 'User-Agent': 'DiscordBot (x, 1)', 'Content-Type': 'application/json',
                         'X-Audit-Log-Reason': f'{ROLE} (richiesto dal proprietario)'}))
            t = r.read(); return json.loads(t) if t else True
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429: time.sleep(json.loads(body).get('retry_after', 2) + 0.2); continue
            print('ERR', m, re.sub(r'\d{15,}', '<id>', p), e.code, body[:200].decode(errors='replace')); return None


def norm(s): return unicodedata.normalize('NFKC', s or '').casefold()


role = next((r for r in api('GET', f'/guilds/{G}/roles') if r['name'] == ROLE), None)
if not role: raise SystemExit(f'no role named {ROLE}')
members, after = [], '0'
while True:
    page = api('GET', f'/guilds/{G}/members?limit=1000&after={after}') or []
    members += page
    if len(page) < 1000: break
    after = page[-1]['user']['id']
names = lambda m: (m['user'].get('username'), m['user'].get('global_name'), m.get('nick'))
hits = [m for m in members if not m['user'].get('bot') and any(norm(WHO) in norm(n) for n in names(m))]
print(f'{len(members)} members, {len(hits)} match "{WHO}":', [' / '.join(n for n in names(m) if n) for m in hits])
if len(hits) != 1: raise SystemExit('nothing changed: need exactly one match')
m = hits[0]
if role['id'] in m['roles']: raise SystemExit(f'already has {ROLE}')
api('PUT', f"/guilds/{G}/members/{m['user']['id']}/roles/{role['id']}")
now = api('GET', f"/guilds/{G}/members/{m['user']['id']}") or {}
print(f'{ROLE} given' if role['id'] in now.get('roles', []) else f'{ROLE} NOT given')
