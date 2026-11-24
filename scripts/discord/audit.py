# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov, the user asked: 'a role for every 10k CP'): Mauro creates 'CP 30k+' … 'CP 300k+' (missing ones only) and orders them right under the
# 'Combat Power' separator, 300k on top. Touches no other role (a full ita-apply would also move the legion/team roles). Public output: role names/counts only.
import json, os, time, urllib.error, urllib.request
T = os.environ['DISCORD_TOKEN']; G = '1553398446524731435'
def api(m, p, b=None):
    for _ in range(6):
        try:
            r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                                       headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)', 'X-Audit-Log-Reason': 'Ruoli Combat Power ogni 10k'})
            return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(json.loads(e.read()).get('retry_after', 2) + .3); continue
            raise
WANT = [f'CP {n}k+' for n in range(300, 20, -10)]
roles = api('GET', f'/guilds/{G}/roles'); byn = {r['name']: r for r in roles}
sep = next(r for r in roles if r['name'].startswith('𝗖𝗼𝗺𝗯𝗮𝘁 𝗣𝗼𝘄𝗲𝗿'))
made = 0
for n in WANT:
    if n not in byn: byn[n] = api('POST', f'/guilds/{G}/roles', {'name': n, 'color': 0, 'hoist': False, 'mentionable': False, 'permissions': '0'}); made += 1
print('created', made, 'of', len(WANT))
for _ in range(4):                                    # one move at a time, re-reading positions (the separator stays put: new roles come from below it)
    moved = 0
    for i, n in enumerate(WANT):
        cur = {x['id']: x['position'] for x in api('GET', f'/guilds/{G}/roles')}
        want = cur[sep['id']] - 1 - i
        if cur[byn[n]['id']] != want: api('PATCH', f'/guilds/{G}/roles', [{'id': byn[n]['id'], 'position': want}]); moved += 1
    print('pass moved', moved)
    if not moved: break
roles = sorted(api('GET', f'/guilds/{G}/roles'), key=lambda r: -r['position'])
i = next(j for j, r in enumerate(roles) if r['id'] == sep['id'])
print('block:', ' | '.join(r['name'][:14] for r in roles[i:i + len(WANT) + 2]))
