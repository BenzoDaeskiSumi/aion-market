# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): put 'CP 300k+' … 'CP 30k+' right under the 'Combat Power' separator, in order. Every other role keeps its place relative to the rest.
# First one bulk PATCH (same position numbers, only permuted); if Discord refuses it, swaps of two neighbours (2-item PATCH, known to work). Public output: names only.
import json, os, time, urllib.error, urllib.request
T = os.environ['DISCORD_TOKEN']; G = '1553398446524731435'
def api(m, p, b=None):
    for _ in range(8):
        try:
            r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                                       headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)', 'X-Audit-Log-Reason': 'Ordine ruoli Combat Power'})
            return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429: time.sleep(json.loads(body).get('retry_after', 2) + .3); continue
            raise RuntimeError(f'{e.code} {body[:200]}')
WANT = [f'CP {n}k+' for n in range(300, 20, -10)]
me = api('GET', '/users/@me')['id']
def state():
    roles = sorted(api('GET', f'/guilds/{G}/roles'), key=lambda r: (-r['position'], r['id']))
    top = max(r['position'] for r in roles if r['id'] in api('GET', f'/guilds/{G}/members/{me}')['roles'])
    movable = [r for r in roles if 0 < r['position'] < top]
    sep = next(r for r in movable if r['name'].startswith('𝗖𝗼𝗺𝗯𝗮𝘁 𝗣𝗼𝘄𝗲𝗿'))
    rest = [r for r in movable if r['name'] not in WANT]
    byn = {r['name']: r for r in movable}
    i = rest.index(sep) + 1
    desired = rest[:i] + [byn[n] for n in WANT] + rest[i:]
    return movable, desired
movable, desired = state()
if [r['id'] for r in movable] == [r['id'] for r in desired]: print('already in order')
else:
    pos = [r['position'] for r in movable]                    # the same numbers, handed out in the new order
    try:
        api('PATCH', f'/guilds/{G}/roles', [{'id': r['id'], 'position': p} for r, p in zip(desired, pos) if r['position'] != p]); print('bulk ok')
    except Exception as e:
        print('bulk refused:', str(e)[:120], '-> neighbour swaps')
        for _ in range(400):
            movable, desired = state()
            rank = {r['id']: j for j, r in enumerate(desired)}
            bad = next((j for j in range(len(movable) - 1) if rank[movable[j]['id']] > rank[movable[j + 1]['id']]), None)
            if bad is None: break
            a, b = movable[bad], movable[bad + 1]
            api('PATCH', f'/guilds/{G}/roles', [{'id': a['id'], 'position': b['position']}, {'id': b['id'], 'position': a['position']}])
movable, desired = state()
print('in order:', [r['id'] for r in movable] == [r['id'] for r in desired])
i = next(j for j, r in enumerate(movable) if r['name'].startswith('𝗖𝗼𝗺𝗯𝗮𝘁 𝗣𝗼𝘄𝗲𝗿'))
print('block:', ' | '.join(r['name'][:14] for r in movable[i:i + len(WANT) + 2]))
