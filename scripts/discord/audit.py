# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov, the user asked and approved the text: summary of the official 'Tico Direct' video in the Italian community's #patch-e-news): Gettulio posts it like the Steam news
import json, os, sys, urllib.request
T = os.environ['EVENTS_TOKEN']; G = '1553398446524731435'
VID = 'aY4wguoKvX4'; URL = f'https://www.youtube.com/watch?v={VID}'
def api(m, p, b=None):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                               headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
D1 = """*Tico, Director of Operations di NC America, risponde ai temi più discussi dalla community e anticipa i prossimi mesi, fino alla Season 2.*

**🗓️ 25 novembre · aggiornamento**
▸ **Lag in EU**: compensazione per tutti i giocatori europei, i dettagli saranno nelle patch note del 25.
▸ **Sync Stone**: le missioni settimanali passano da **3 a 12** Sync Stone a settimana. Altre arriveranno con eventi, Twitch drop e giveaway.
▸ **Stigma**: si sblocca il **5° slot stigma** e arrivano **50 Stigma Shard** in più, da Shugo, Nightmare e Kina Shop. Già dalla settimana scorsa: 60.000 Abyss Point in più dai giochi Shugo e più AP da missioni e battleground normalizzati.
▸ **Evento raid Corroded Decontamination Facility** per 3 settimane, con statistiche **normalizzate**: tutti possono partecipare, a qualsiasi punto della progressione. Ricompense: Sync Stone, Philosopher's Stone, buoni per i ticket delle spedizioni e altro. Le ricompense sono per server e si può continuare ad aiutare gli amici anche dopo averle prese. Fa parte dei piani per il Thanksgiving, con altri regali.
▸ **Nuovo dungeon giornaliero**, per avere più contenuti e più Kina.
▸ **Nuovi Twitch drop**.

**💰 RMT**
▸ Dal 25 novembre NC recupera la Kina entrata nel gioco illegalmente. Chi ha fatto RMT può finire in **Kina negativa** e non potrà usare la casa d'aste finché non torna sopra zero.
▸ Le squadre con un giocatore coinvolto in RMT sono tolte dalla classifica dell'evento Ludra Hard e dalla Hall of Fame. Possono ancora fare Ludra, ma le loro prossime kill non contano per la Hall of Fame né per l'evento. Chi non ha fatto RMT può riprovarci con un'altra squadra. A fine settimana gli aggiornamenti sulla Hall of Fame e sui posti ancora liberi.

**⚔️ Ludra**
▸ Resta difficile apposta. Già fatto: tempo portato a 2 ore, meno HP al Central Abyss Fusion Reactor, aggiunta la modalità Easy.
▸ La Easy è un passaggio verso Normal e Hard, non una modalità definitiva. Ludra resta anche nella Season 2.

**🛡️ Abisso**
▸ Gli abbinamenti tra server si rifanno ogni 2 settimane (giocatori PvP attivi, Combat Power, risultati dell'Artifact Siege, grandezza del server, gear score).
▸ **Novità**: se il tuo server perde l'Artifact Siege **3 a 0**, nella vostra base si apre **un corridoio dell'Abisso in più** per continuare a fare Abyss Point. Chi vince tiene i soliti 3.

**🤖 Bot**: i ban continuano e verranno mostrati man mano. Continuate a segnalarli, servono davvero."""
D2 = """**🌟 16 dicembre · Season 2**
▸ Nuova classe **Brawler**: combatte corpo a corpo con i **gauntlet**, un'arma nuova che usa solo lui. Accumula rabbia mentre combatte e poi la scatena in uno stato potenziato, in cui le skill colpiscono più forte e più veloce.
▸ Arriva l'equipaggiamento **Heroic**: le Sync Stone di adesso serviranno anche per quello (niente pietra separata).
▸ Modifiche al sistema delle **macro di combattimento**.
▸ **Housing**, previsto per gennaio: un'isola personale da arredare con centinaia di decorazioni e mobili da craftare, alcuni con materiali dai boss. Solo estetico, la data esatta arriverà più avanti.

**📺 Prossimi appuntamenti**
▸ **11 dicembre**: live di approfondimento sulla Season 2. Da ora le live saranno di due tipi: *Community* (più leggere) e *Beyond the Abyss* (novità sui contenuti e problemi importanti).
▸ Tra 2–3 settimane un **sondaggio** per tutti i giocatori.
▸ La versione global avrà tempi e ordine dei contenuti propri, anche diversi da quelli visti in Corea."""
msg = {'content': '📢 **Notizia · AION 2**', 'allowed_mentions': {'parse': []},
       'components': [{'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Guarda il video su YouTube', 'url': URL}]}],
       'embeds': [{'color': 0x8a6cf0, 'author': {'name': 'Video ufficiale · riassunto in italiano'}, 'title': 'Tico Direct: cosa cambia e cosa arriva', 'url': URL,
                   'description': D1, 'image': {'url': f'https://i.ytimg.com/vi/{VID}/hqdefault.jpg'}},
                  {'color': 0x8a6cf0, 'description': D2,
                   'footer': {'text': "Originale: [AION 2] Tico Direct - What's Changing and What's Next · YouTube, 23 novembre 2026"}}]}
if 'check' in sys.argv: print(len(D1), len(D2), len(D1) + len(D2)); sys.exit()
ch = next(c for c in api('GET', f'/guilds/{G}/channels') if c['type'] in (0, 5) and 'patch-e-news' in c['name'])
m = api('POST', f"/channels/{ch['id']}/messages", msg)
print('posted', bool(m.get('id')))
