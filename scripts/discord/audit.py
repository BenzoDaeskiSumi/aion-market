# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): Mauro moves 『👥 𝐓𝐄𝐀𝐌』 right after ⚔️ GIOCO and counts the members holding the team role (counts only; public output)
import json, os, re, urllib.request
T = os.environ['DISCORD_TOKEN']; G = '1553398446524731435'
def api(m, p, b=None):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                               headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)', 'X-Audit-Log-Reason': 'Team dopo GIOCO'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
chs = api('GET', f'/guilds/{G}/channels')
cats = sorted([c for c in chs if c['type'] == 4], key=lambda c: (c['position'], int(c['id'])))
team = next(c for c in cats if '👥' in c['name']); cats.remove(team)
gi = next(j for j, c in enumerate(cats) if 'GIOCO' in c['name'] or '𝐆𝐈𝐎𝐂𝐎' in c['name'])
cats.insert(gi + 1, team)
api('PATCH', f'/guilds/{G}/channels', [{'id': c['id'], 'position': j} for j, c in enumerate(cats)])
chs = api('GET', f'/guilds/{G}/channels')
print('order now:', ' > '.join(c['name'] for c in sorted([c for c in chs if c['type'] == 4], key=lambda c: (c['position'], int(c['id'])))))
role = next(r for r in api('GET', f'/guilds/{G}/roles') if r['name'].startswith('👥 '))
n, after = 0, '0'
while True:
    page = api('GET', f'/guilds/{G}/members?limit=1000&after={after}')
    n += sum(1 for m in page if role['id'] in m['roles'])
    if len(page) < 1000: break
    after = page[-1]['user']['id']
print('members with', role['name'], ':', n)
