# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): check the 'Le carrozzine' team space (counts only; public output: no member ids)
import json, os, urllib.request
T = os.environ['EVENTS_TOKEN']; G = '1553398446524731435'
def api(m, p):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, headers={'Authorization': 'Bot ' + T, 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
roles = api('GET', f'/guilds/{G}/roles'); role = next((r for r in roles if r['name'].startswith('👥 ')), None)
print('role:', role and role['name'], 'mentionable', role and role['mentionable'])
chs = api('GET', f'/guilds/{G}/channels'); ch = next(c for c in chs if c['name'] == '👥・le-carrozzine')
ev = next(o for o in ch['permission_overwrites'] if o['id'] == G)
print('channel: @everyone view denied', bool(int(ev['deny']) & 1024), '| role allowed view', any(o['id'] == role['id'] and int(o['allow']) & 1024 for o in ch['permission_overwrites']))
cats = sorted([c for c in chs if c['type'] == 4], key=lambda c: c['position']); print('category order:', ' > '.join(c['name'] for c in cats))
try:
    mem = api('GET', f'/guilds/{G}/members?limit=1000'); print('members with the role:', sum(1 for m in mem if role['id'] in m['roles']))
except Exception as e: print('member list not readable:', e)
