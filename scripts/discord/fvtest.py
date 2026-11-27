# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'fvtest' (28 Nov 2026, the user asked for a test of the fashion week poll): Gettulio opens a TEST poll (12 entries, images of aion2italia.com,
# no points) as a pinned post of 👗・fashion-week, still staff-only. Then prints Gettulio's /status (poll errors, open polls).
import hashlib, os, urllib.request
URL = 'https://ita-eventi.aion2-market.workers.dev'
k = hashlib.sha256(os.environ['EVENTS_TOKEN'].encode()).hexdigest()[:16]
get = lambda p: urllib.request.urlopen(urllib.request.Request(URL + p, headers={'User-Agent': 'aion-market setup'}), timeout=60).read().decode()[:600]
print('test poll:', get(f'/fvtest?k={k}'))
print('status:', get('/status'))
