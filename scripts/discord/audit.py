# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): which official URL gives an item's stats at another enchant level?
import json, urllib.request
H = {'User-Agent': 'aion-market-tracker', 'Accept': 'application/json', 'Origin': 'https://aion2.plaync.com', 'Referer': 'https://aion2.plaync.com/en-us/characters/index'}
for u in ['https://aion2.plaync.com/en-us/api/gameconst/item?id=110630048&enchantLevel=11&lang=en-US&region=eu',
          'https://aion2.plaync.com/en-us/api/gameconst/item?id=110630048&enchantLevel=11&lang=en-us&region=eu',
          'https://aion2.plaync.com/en-us/api/gameconst/item?id=110630048&enchantLevel=11',
          'https://aion2.plaync.com/api/character/equipment/item?id=110630048&enchantLevel=11&lang=en-US&region=eu',
          'https://aion2.plaync.com/api/character/equipment/item?id=40101000&enchantLevel=0&lang=en-US&region=eu']:
    try: print('OK', u, json.dumps(json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read()).get('mainStats'))[:300])
    except Exception as e: print('FAIL', u, e)
