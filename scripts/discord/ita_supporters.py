# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'sostenitori' (28 Nov 2026, the user asked): channel '💎・sostenitori' at the end of 『📢 𝐈𝐍𝐅𝐎』 in the Italian community, read-only for
# members (same view rights as the category: verified + guests), Mauro writes. Then asks Mauro's Worker to post the list (bot/src/sostenitori.js). Idempotent.
import json, os, re, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from ita_events import api, G, P, bits, NOWRITE
NAME, TOPIC = '💎・sostenitori', "Grazie a chi sostiene la community: chi boosta il server e chi offre un caffè su Ko-fi (ko-fi.com/benzodaeskisumi). Aggiornato da Mauro."
chs = api('GET', f'/guilds/{G}/channels')
if os.environ.get('MODE', '').startswith('kofi-add '):   # 'kofi-add <pub 1|0> <thank: ignored since no thank-yous> <Ko-fi name, spaces allowed>': a support made before the webhook existed
    import hashlib, urllib.parse
    _, pub, thank, *name = os.environ['MODE'].split(' ')
    k = hashlib.sha256(os.environ['DISCORD_TOKEN'].encode()).hexdigest()[:16]
    q = urllib.parse.urlencode({'k': k, 'name': ' '.join(name), 'pub': pub, 'thank': thank})
    print('Mauro:', urllib.request.urlopen(urllib.request.Request('https://aion-market-bot.aion2-market.workers.dev/kofi-add?' + q, headers={'User-Agent': 'aion-market setup'}), timeout=60).read().decode()[:200])
    sys.exit(0)
if os.environ.get('MODE') == 'sostenitori-clear':   # deletes Mauro's old thank-you messages (only when the user says so)
    print('Mauro:', urllib.request.urlopen(urllib.request.Request('https://aion-market-bot.aion2-market.workers.dev/sostenitori?clear=1', headers={'User-Agent': 'aion-market setup'}), timeout=60).read().decode()[:200])
    sys.exit(0)
if os.environ.get('MODE') == 'kofi-check':      # is the Ko-fi token on Mauro? did Ko-fi's 'Send a test' arrive in 🧹・log? (Mauro's own messages only)
    s = json.loads(urllib.request.urlopen(urllib.request.Request('https://aion-market-bot.aion2-market.workers.dev/timers/status', headers={'User-Agent': 'aion-market setup'}), timeout=60).read())
    print('ko-fi token on the Worker:', s.get('kofiReady'), '| errors:', {k: s.get(k) for k in ('sup', 'kofi')})
    log = next((c for c in chs if c['type'] == 0 and c['name'].endswith('・log')), None)
    me = api('GET', '/users/@me')['id']
    msgs = [m for m in (api('GET', f"/channels/{log['id']}/messages?limit=30") or []) if m['author']['id'] == me and 'Ko-fi' in m.get('content', '')]
    print('Ko-fi test notes in the log:', len(msgs), *(f"| {m['timestamp'][:16]} {m['content'][:120]}" for m in msgs[:3]))
    sup = next((c for c in chs if c['type'] == 0 and c['name'] == NAME), None)
    for m in reversed([m for m in (api('GET', f"/channels/{sup['id']}/messages?limit=10") or []) if m['author']['id'] == me]):
        # the probe branch is public: Discord mentions/ids never go into the output
        print('#sostenitori:', re.sub(r'<@[!&]?\d+>', '@membro', (m.get('content') or ' || '.join(f"{e.get('title')}: {(e.get('description') or '')[:80]}" for e in m.get('embeds', [])))).replace('\n', ' / ')[:200])
    sys.exit(0)
info = next(c for c in chs if c['type'] == 4 and 'INFO' in c['name'].translate({0x1D400 + i: 65 + i for i in range(26)}))
roles = {r['name']: r['id'] for r in api('GET', f'/guilds/{G}/roles')}
ow = [dict(o) for o in info['permission_overwrites']]
for rid in (G, roles['Verificato'], roles['Ospite']):
    o = next((x for x in ow if x['id'] == rid), None)
    if not o: o = {'id': rid, 'type': 0, 'allow': '0', 'deny': '0'}; ow.append(o)
    o['deny'] = str(int(o['deny']) | int(bits(*NOWRITE))); o['allow'] = str(int(o['allow']) & ~int(bits(*NOWRITE)))
last = max([c['position'] for c in chs if c.get('parent_id') == info['id']] or [0])
ex = next((c for c in chs if c['type'] == 0 and c['name'] == NAME), None)
body = {'name': NAME, 'type': 0, 'parent_id': info['id'], 'topic': TOPIC, 'permission_overwrites': ow}
if ex: api('PATCH', f"/channels/{ex['id']}", {k: v for k, v in body.items() if k != 'type'}); print('channel updated:', NAME)
else: print('channel +' if api('POST', f'/guilds/{G}/channels', {**body, 'position': last + 1}) else 'FAILED', NAME)
time.sleep(2)
r = urllib.request.urlopen(urllib.request.Request('https://aion-market-bot.aion2-market.workers.dev/sostenitori', headers={'User-Agent': 'aion-market setup'}), timeout=60).read().decode()
print('Mauro:', r[:300])
s = json.loads(urllib.request.urlopen(urllib.request.Request('https://aion-market-bot.aion2-market.workers.dev/timers/status', headers={'User-Agent': 'aion-market setup'}), timeout=60).read())
print('errors:', {k: s.get(k) for k in ('sup', 'kofi')}, '| ko-fi token on the Worker:', s.get('kofiReady'))
