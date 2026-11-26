# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
"""Discord setup mode 'meunews': runs Mauro's MarchutanEU news task once (GET /news) and prints the last messages of #news (titles only, no member data)."""
import json, os, re, urllib.request
T, G = os.environ['DISCORD_TOKEN'], '1564968231410864160'
def get(url, auth=True):
    r = urllib.request.Request(url, headers={'Authorization': f'Bot {T}', 'User-Agent': 'DiscordBot (setup, 1)'} if auth else {'User-Agent': 'setup'})
    return urllib.request.urlopen(r, timeout=90).read().decode()
print('news task:', get('https://aion-market-bot.aion2-market.workers.dev/news', False))
chs = [c for c in json.loads(get(f'https://discord.com/api/v10/guilds/{G}/channels')) if c['type'] in (0, 5) and re.search(r'(^|・|-)news$', c['name'].lower())]
for c in chs:
    print('channel', c['name'], 'type', c['type'])
    for m in json.loads(get(f"https://discord.com/api/v10/channels/{c['id']}/messages?limit=5")):
        print(' ', m['timestamp'][:16], 'bot' if m['author'].get('bot') else 'user', m['author']['username'] if m['author'].get('bot') else '', '|', (m.get('embeds') or [{}])[0].get('title', m['content'][:60]))
