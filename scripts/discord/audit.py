# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (22 Nov, read-only): MarchutanEU channels/roles that mention the market (names only)
import json, os, urllib.request
T, G = os.environ['DISCORD_TOKEN'], '1564968231410864160'
api = lambda p: json.load(urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, headers={'Authorization': f'Bot {T}', 'User-Agent': 'DiscordBot (x, 1)'}), timeout=60))
chs = api(f'/guilds/{G}/channels'); byid = {c['id']: c for c in chs}
for c in chs:
    if any(k in c['name'].lower() for k in ('market', 'trade', 'price', 'deal')) or (c.get('parent_id') and 'market' in byid.get(c['parent_id'], {}).get('name', '').lower()):
        print('channel', c['type'], c['name'], '| in', byid.get(c.get('parent_id'), {}).get('name'))
for r in api(f'/guilds/{G}/roles'):
    if any(k in r['name'].lower() for k in ('market', 'trad', 'craft')): print('role', r['name'])
