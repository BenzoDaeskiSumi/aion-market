# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (22 Nov, the user asked): Mauro's price alerts -> #🔔・avvisi-prezzi (KV cfg:alert_channel) + an intro message there
import json, os, urllib.request, urllib.parse
T, G = os.environ['DISCORD_TOKEN'], '1553398446524731435'
def api(m, p, body=None):
    req = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(body).encode() if body is not None else None,
          headers={'Authorization': f'Bot {T}', 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (x, 1)'})
    with urllib.request.urlopen(req, timeout=60) as r: return json.load(r) if r.status != 204 else None
ch = next(c for c in api('GET', f'/guilds/{G}/channels') if c['name'].endswith('・avvisi-prezzi'))
CF, ACC = os.environ['CF_TOKEN'], os.environ['CF_ACCOUNT']; cfh = {'Authorization': f'Bearer {CF}'}
ns = json.loads(urllib.request.urlopen(urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{ACC}/storage/kv/namespaces?per_page=100', headers=cfh)).read())['result']
nid = next(n['id'] for n in ns if n['title'] == 'aion-market-bot-users')
urllib.request.urlopen(urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{ACC}/storage/kv/namespaces/{nid}/values/' + urllib.parse.quote('cfg:alert_channel', safe=''),
    method='PUT', data=ch['id'].encode(), headers={**cfh, 'Content-Type': 'text/plain'}))
print('alerts ->', ch['name'])
if not api('GET', f"/channels/{ch['id']}/messages?limit=5"):
    api('POST', f"/channels/{ch['id']}/messages", {'embeds': [{'color': 0xd9b45a, 'title': '🔔 Avvisi prezzi', 'description':
        'Qui arrivano:\n'
        '▸ **I tuoi avvisi di prezzo**: impostali dal sito ([aion2italia.com](https://aion2italia.com/market.html), scheda di un oggetto → 🔔, con l\'accesso Discord) '
        'o con `/alert` di Mauro. Quando il prezzo passa la soglia, Mauro ti tagga qui.\n'
        '▸ **Ogni sera, dopo le 19**: chi sale e chi scende, le variazioni di prezzo più forti delle ultime 24 ore su Marchutan.\n'
        '▸ Se i prezzi del sito non si aggiornano da più di 3 ore, un avviso automatico.',
        'footer': {'text': '© BenzoDaeskiSumi · dati aion2.exchange'}}]})
    print('intro posted')
