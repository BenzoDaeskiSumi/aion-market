# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov, the user asked: 'aggiungi questo screen'): the Season 2 roadmap image goes into Gettulio's Tico Direct post in #patch-e-news (message edited, nothing else changes)
import json, os, urllib.request, uuid
T = os.environ['EVENTS_TOKEN']; G = '1553398446524731435'
IMG = os.path.join(os.path.dirname(__file__), 'tmp_roadmap.jpg'); NAME = 'roadmap-season-2.jpg'
def api(m, p, b=None):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                               headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
me = api('GET', '/users/@me')['id']
ch = next(c for c in api('GET', f'/guilds/{G}/channels') if c['type'] in (0, 5) and 'patch-e-news' in c['name'])
msg = next(m for m in api('GET', f"/channels/{ch['id']}/messages?limit=30") if m['author']['id'] == me and m.get('embeds') and m['embeds'][0].get('title') == 'Tico Direct: cosa cambia e cosa arriva')
print('attachments', [a.get('filename') for a in msg.get('attachments') or []]); print('images', [((e.get('image') or {}).get('url') or '')[:60] for e in msg['embeds']])
