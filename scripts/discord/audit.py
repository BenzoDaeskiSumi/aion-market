# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): how does a MetaBot.GG item page list its random skill options? (MetaBot data reused with permission)
import re, urllib.request
H = {'User-Agent': 'aion-market-tracker (+https://benzodaeskisumi.github.io/aion-market)', 'Accept': 'text/html'}
for slug in ['enraged-kromede-necklace', 'enraged-kromede-ring']:
    t = urllib.request.urlopen(urllib.request.Request('https://metabot.gg/en/aion-2/items/' + slug, headers=H), timeout=40).read().decode('utf-8', 'replace')
    i = t.find('id="random-skills"'); j = t.find('</section>', i)
    sec = re.sub(r'\s+', ' ', t[i:j])
    print('==', slug, len(sec)); print(sec[:3500])
