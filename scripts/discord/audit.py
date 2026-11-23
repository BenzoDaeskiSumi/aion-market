# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): how does a MetaBot.GG item page carry the random-stat (soul binding) pool? (MetaBot data reused with permission)
import re, urllib.request
H = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36', 'Accept': 'text/html'}
for slug in ['enraged-kromede-necklace', 'spiritforged-orb', 'liberator-breastplate']:
    try: t = urllib.request.urlopen(urllib.request.Request('https://metabot.gg/en/aion-2/items/' + slug, headers=H), timeout=40).read().decode('utf-8', 'replace')
    except Exception as e: print(slug, 'FAIL', e); continue
    print('==', slug, len(t))
    for kw in ['oulBind', 'soul', 'Random', 'random', 'pool', 'chance', 'Combat Speed', 'apiUrl', '/api/aion-2/']:
        for m in list(re.finditer(kw, t))[:2]: print(kw, '::', t[max(0, m.start() - 250):m.end() + 350].replace('\n', ' '))
