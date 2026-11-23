# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov): live check of the calculator: page online, Worker /char/item at another enchant level
import json, urllib.request, urllib.parse
W = 'https://aion-market-bot.aion2-market.workers.dev/char'
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'probe'}), timeout=60).read()
print('PAGE', len(get('https://aion2italia.com/calcolatore.html')), b'calcolatore.js' in get('https://aion2italia.com/calcolatore.html'))
s = json.loads(get(W + '/search?q=ar&s=2305&p=1')); c = max(s['list'], key=lambda c: c['level'])
d = json.loads(get(f"{W}/full?s={c['server']}&id={urllib.parse.quote(c['id'])}"))
it = next(x for x in d['items'] if x['slot'] == 'MainHand')
e = json.loads(get(f"{W}/item?s={c['server']}&ch={urllib.parse.quote(c['id'])}&slot={it['slotPos']}&id={it['id']}&e={min(15, (it.get('enchant') or 0) + 1)}"))
print('NOW', json.dumps(it['mainStats'])[:200]); print('NEXT', json.dumps(e.get('mainStats'))[:200])
