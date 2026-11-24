# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): sync the existing static teams' roles and private channels now (Gettulio /tick); prints only the per-team result (public output: no member ids)
import json, urllib.request
for n in range(3):
    r = json.loads(urllib.request.urlopen(urllib.request.Request('https://ita-eventi.aion2-market.workers.dev/tick', headers={'User-Agent': 'aion-market setup'}), timeout=90).read())
    print('run', n + 1, 'spaces', json.dumps(r.get('spaces'), ensure_ascii=False))
    if not r.get('spaces'): break
s = json.loads(urllib.request.urlopen(urllib.request.Request('https://ita-eventi.aion2-market.workers.dev/status', headers={'User-Agent': 'aion-market setup'}), timeout=30).read())
print('team_err', s.get('team'))
