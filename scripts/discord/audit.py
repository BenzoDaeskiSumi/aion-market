# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): which static teams exist (names + member count only, from Gettulio's #👥・team board; public output: no member ids) and is the TEAM category there
import json, os, urllib.request
T = os.environ['EVENTS_TOKEN']; G = '1553398446524731435'
def api(m, p):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, headers={'Authorization': 'Bot ' + T, 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
me = api('GET', '/users/@me')['id']; chs = api('GET', f'/guilds/{G}/channels')
ch = next(c for c in chs if c['name'].endswith('・team'))
for m in api('GET', f"/channels/{ch['id']}/messages?limit=10"):
    if m['author']['id'] == me and m.get('embeds'):
        e = m['embeds'][0]; print('board edited', m.get('edited_timestamp')); print('teams:', [f['name'] for f in e.get('fields') or []] or 'none'); break
print('team category:', [c['name'] for c in chs if c['type'] == 4 and 'TEAM' in c['name'].upper()] or [c['name'] for c in chs if c['type'] == 4 and '👥' in c['name']])
print('team channels:', [c['name'] for c in chs if c['name'].startswith('👥・')])
