# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): test the Worker's /char/full and /char/item; print an ANONYMISED /char/full answer as a test fixture for the calculator page
import json, urllib.request, urllib.parse
W = 'https://aion-market-bot.aion2-market.workers.dev/char'
get = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'probe'}), timeout=60).read())
s = get(W + '/search?q=' + urllib.parse.quote('ar') + '&s=2305&p=1')
c = max(s['list'], key=lambda c: c['level'])
d = get(f"{W}/full?s={c['server']}&id={urllib.parse.quote(c['id'])}")
it = next(x for x in d['items'] if x['slot'] == 'MainHand')
try: print('ITEMTEST', json.dumps(get(f"{W}/item?id={it['id']}&e={min(15, (it.get('enchant') or 0) + 1)}").get('mainStats')))
except Exception as e: print('ITEMTEST fail', e)
print('WING', json.dumps(d.get('wing'))[:400])
p = d['profile']; p.update(characterName='Testa', characterId='x', regionName='Legione di prova', profileImage=None)
print('FIXTURE', json.dumps(d))
