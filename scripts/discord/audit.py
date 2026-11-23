# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov, the user approved the text: 'pubblica in patch'): Mauro posts the gear calculator news in the Italian community's #patch-e-news
import json, os, urllib.request
T = os.environ['DISCORD_TOKEN']; G = '1553398446524731435'
def api(m, p, b=None):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                               headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
ch = next(c for c in api('GET', f'/guilds/{G}/channels') if c['type'] in (0, 5) and 'patch-e-news' in c['name'])
desc = ("Sul sito c'è una nuova sezione: **Calcolatore**. Cerchi il tuo personaggio, su qualsiasi server EU Elyos o Asmodiano, e vedi tutto l'equipaggiamento pezzo per pezzo:\n"
        "• statistiche principali, con il bonus del potenziamento a parte\n• sotto-statistiche (soul bind) e pietre del mana/dell'anima\n• abilità extra, set e da dove si ottiene ogni pezzo\n\n"
        "**Simula i roll**\n• cambi una sotto-statistica: il menu mostra solo quelle che quel pezzo può avere davvero, con la % di uscita e il minimo–massimo\n"
        "• cambi una pietra: grado, statistica e valori reali\n• alzi o abbassi il potenziamento: le statistiche del nuovo + vengono dal sito ufficiale\n\n"
        "**Quanto CP vale**\nOgni cambio mostra di quanto sale o scende il Combat Power, e c'è una tabella \"quanto vale ogni statistica per te\".\n"
        "⚠️ Per ora il CP è una **stima**: la tabella coreana, adattata ai server europei. Stiamo misurando i valori veri seguendo centinaia di personaggi, e nei prossimi giorni si aggiornerà da sola.\n\n"
        "Dalla sezione Personaggi c'è anche il pulsante \"Apri nel calcolatore\". Pool delle statistiche: MetaBot.GG.")
m = api('POST', f"/channels/{ch['id']}/messages", {
    'embeds': [{'title': '🛠️ Novità del 23 novembre · Calcolatore equipaggiamento', 'description': desc, 'color': 0xecbd4f,
                'footer': {'text': 'Mauro · © 2026 BenzoDaeskiSumi, tutti i diritti riservati'}}],
    'components': [{'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Apri il calcolatore', 'url': 'https://aion2italia.com/calcolatore.html'}]}]})
print('posted', bool(m.get('id')))
