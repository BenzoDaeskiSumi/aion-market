# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'itaroles' (27 Nov 2026, the user asked): the honorary titles 'Shotcaller' and 'Callshotter' in the Italian community, identical
# (same colour, shown separately in the member list, no permissions, not mentionable), Callshotter right under Shotcaller. The staff gives them by hand.
# Re-run safe. Position: one BULK PATCH that permutes the position numbers of the block below Shotcaller (single-role moves don't converge on this server).
import json, os, time, urllib.request, urllib.error
G, T = '1553398446524731435', os.environ['DISCORD_TOKEN']
TITLES = ['Shotcaller', 'Callshotter']
BODY = {'color': 0xF1C40F, 'hoist': True, 'mentionable': False, 'permissions': '0'}


def api(m, p, b=None):
    for _ in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                headers={'Authorization': f'Bot {T}', 'User-Agent': 'DiscordBot (x, 1)', 'Content-Type': 'application/json', 'X-Audit-Log-Reason': 'Titoli onorifici'}))
            t = r.read(); return json.loads(t) if t else True
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429: time.sleep(json.loads(body).get('retry_after', 2) + 0.2); continue
            print('ERR', m, p, e.code, body[:200].decode(errors='replace')); return None


roles = api('GET', f'/guilds/{G}/roles'); byn = {r['name']: r for r in roles}
for n in TITLES:
    r = byn.get(n)
    if not r: byn[n] = api('POST', f'/guilds/{G}/roles', {'name': n, **BODY}); print('created', n)
    elif (r['color'], r['hoist'], r['mentionable'], r['permissions']) != (BODY['color'], BODY['hoist'], BODY['mentionable'], BODY['permissions']):
        api('PATCH', f"/guilds/{G}/roles/{r['id']}", BODY); print('fixed', n)
    else: print('ok', n)
roles = sorted(api('GET', f'/guilds/{G}/roles'), key=lambda r: -r['position']); byn = {r['name']: r for r in roles}
s, c = byn['Shotcaller'], byn['Callshotter']
if c['position'] != s['position'] - 1:
    top = max(s['position'], c['position'])
    block = [r for r in roles if 0 < r['position'] <= top]                 # from the higher of the two down to just above @everyone
    nums = [r['position'] for r in block]
    rest = [r for r in block if r['id'] not in (s['id'], c['id'])]
    hi = [r for r in rest if r['position'] > s['position']]
    new = hi + [s, c] + [r for r in rest if r['position'] < s['position']]
    ok = api('PATCH', f'/guilds/{G}/roles', [{'id': r['id'], 'position': p} for r, p in zip(new, nums)])
    print('moved' if ok else 'move FAILED')
roles = sorted(api('GET', f'/guilds/{G}/roles'), key=lambda r: -r['position'])
i = next(k for k, r in enumerate(roles) if r['name'] == 'Shotcaller')
print('around:', [r['name'][:18] for r in roles[max(0, i - 3):i + 4]])
