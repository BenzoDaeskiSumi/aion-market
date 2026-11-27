# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'fvtest' (28 Nov 2026, the user asked for a test of the fashion week poll): Gettulio opens a TEST poll (12 entries, images of aion2italia.com,
# no points) as a pinned post of 👗・fashion-week, still staff-only. Then prints Gettulio's /status (poll errors, open polls).
import hashlib, os, urllib.request
URL = 'https://ita-eventi.aion2-market.workers.dev'
k = hashlib.sha256(os.environ['EVENTS_TOKEN'].encode()).hexdigest()[:16]
get = lambda p: urllib.request.urlopen(urllib.request.Request(URL + p, headers={'User-Agent': 'aion-market setup'}), timeout=60).read().decode()[:600]
if os.environ.get('MODE') == 'fvtest':
    print('test poll:', get(f'/fvtest?k={k}'))
    print('status:', get('/status'))


# mode 'fvcheck': read back the test poll post (Gettulio's own messages): did Discord load every image? are the menus there?
if os.environ.get('MODE') == 'fvcheck':
    import json
    T = os.environ['EVENTS_TOKEN']
    api = lambda p: json.loads(urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, headers={'Authorization': f'Bot {T}', 'User-Agent': 'DiscordBot (x, 1)'}), timeout=30).read())
    th = [t for t in api('/guilds/1553398446524731435/threads/active')['threads'] if t['name'].startswith('🗳️ Votazione')]
    for t in th:
        msgs = api(f"/channels/{t['id']}/messages?limit=20")
        imgs = [e for m in msgs for e in m.get('embeds', []) if e.get('image')]
        print(t['name'], '| pinned:', bool(t.get('flags', 0) & 2), '| messages:', len(msgs), '| images:', len(imgs), '| loaded by Discord:', sum(1 for e in imgs if e['image'].get('width')),
              '| menus:', sum(len(r['components']) for m in msgs for r in m.get('components', [])))
