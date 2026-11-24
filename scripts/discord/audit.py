# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): open Ludra rooms get the new buttons (Riserva | Ritira | Modifica | Annulla) — Gettulio /tick?redraw=1. Public output: room keys and HTTP status only.
import json, urllib.request
r = json.loads(urllib.request.urlopen(urllib.request.Request('https://ita-eventi.aion2-market.workers.dev/tick?redraw=1', headers={'User-Agent': 'aion-market setup'}), timeout=90).read())
print('redrawn:', [x for x in r.get('rooms', []) if 'redrawn' in x], '| other rooms:', sum(1 for x in r.get('rooms', []) if 'redrawn' not in x), '| raid err:', r.get('raid'))
