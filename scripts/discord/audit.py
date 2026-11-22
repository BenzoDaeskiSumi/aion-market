# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (22 Nov, the user approved the text): today's additions in #📰・patch-e-news (Italian community), posted by Mauro
import json, os, urllib.request
T, G = os.environ['DISCORD_TOKEN'], '1553398446524731435'
def api(m, p, body=None):
    req = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(body).encode() if body is not None else None,
          headers={'Authorization': f'Bot {T}', 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (x, 1)'})
    with urllib.request.urlopen(req, timeout=60) as r: return json.load(r) if r.status != 204 else None
chs = api('GET', f'/guilds/{G}/channels')
ch = next(c for c in chs if c['name'].endswith('・patch-e-news')); av = next(c for c in chs if c['name'].endswith('・avvisi-prezzi'))
desc = ('**📊 "Quando conviene comprare" sul sito**\n'
 'Nella scheda di ogni consumabile e materiale su [aion2italia.com](https://aion2italia.com/market.html) c\'è un nuovo riquadro che mostra:\n'
 '▸ il momento della settimana in cui di solito costa meno, e quello in cui costa di più (per esempio *Domenica mattina −14%*);\n'
 '▸ una griglia giorni × fasce orarie: verde dove conviene comprare, rosso dove conviene vendere.\n'
 'È calcolato sulle ultime 6 settimane di tutti i server asmodiani e si aggiorna da solo ogni mercoledì.\n\n'
 f'**🔔 Nuovo canale <#{av["id"]}>**\n'
 '▸ I tuoi **avvisi di prezzo** (impostali dal sito con 🔔 o con `/alert`): quando il prezzo supera la soglia, Mauro ti tagga lì.\n'
 '▸ **Ogni sera dopo le 19**: chi sale e chi scende, le variazioni di prezzo più forti delle ultime 24 ore su Marchutan (solo consumabili e materiali, senza i prezzi troll).\n'
 '▸ Un avviso se i prezzi del sito restano fermi per più di 3 ore.')
api('POST', f"/channels/{ch['id']}/messages", {'allowed_mentions': {'parse': []}, 'embeds': [{'color': 0x3fb6d0, 'title': '🛠️ Novità del 22 novembre · Market e bot',
    'description': desc, 'footer': {'text': '© BenzoDaeskiSumi · dati aion2.exchange'}}],
    'components': [{'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Apri il Market', 'url': 'https://aion2italia.com/market.html'}]}]})
print('posted in', ch['name'])
