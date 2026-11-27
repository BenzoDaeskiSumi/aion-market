# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'sitenews': Mauro posts ONE announcement of new site features in the Italian community's #📰・patch-e-news (text approved by the user).
# Skipped if a Mauro message with the same title is already there. Footer 'Novità del sito …' = ita_msgs.py's replace() keeps it when it re-posts the channel intro.
# For the next announcement: change TITLE / TEXT / URL and run the mode again.
import json, os, time, urllib.request, urllib.error
G, T = '1553398446524731435', os.environ['DISCORD_TOKEN']
TITLE = '🧭 Novità sul sito: Board Daevanion e funzioni per chi fa il login'
URL = 'https://aion2italia.com/daevanion.html'
TEXT = '\n'.join([
    '**🔷 Board Daevanion** (nuova pagina)',
    '• Scegli classe, ruolo (DPS, Tank o Supporto; PvE, PvP o entrambi) e le skill che usi di più: il sito trova quali nodi prendere su tutte e sei le board, da Nezekan ad Azphel, e in che ordine, con i punti che hai.',
    '• Con «Confronta con la mia» segni i nodi che hai in gioco e vedi cosa cambia, skill per skill e statistica per statistica.',
    '• Salvi le build, le passi alla gilda con un codice da incollare qui su Discord ed esporti un\'immagine con tutte e sei le board.',
    '',
    '**🔑 Con il login Discord** (⚙️ Impostazioni → Account, ora su ogni pagina)',
    '• Se sei verificato qui con /verifica, il calcolatore apre da solo il tuo personaggio e ti mostra un grafico di Combat Power e Gear Score giorno per giorno.',
    '• Build Daevanion, simulazioni del calcolatore, ingredienti del crafting e progressi sulla mappa restano nel tuo account: li ritrovi su PC e telefono.',
    '• Mauro può mandarti gli avvisi di prezzo in privato invece di taggarti nel canale e, se lo attivi, un riepilogo serale dei tuoi preferiti. Servono i messaggi diretti aperti per questo server.',
])


def api(m, p, b=None):
    for _ in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                headers={'Authorization': f'Bot {T}', 'User-Agent': 'DiscordBot (x, 1)', 'Content-Type': 'application/json'}))
            t = r.read(); return json.loads(t) if t else True
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429: time.sleep(json.loads(body).get('retry_after', 2) + 0.2); continue
            print('ERR', m, p, e.code, body[:200].decode(errors='replace')); return None


me = api('GET', '/users/@me')['id']
ch = next(c for c in api('GET', f'/guilds/{G}/channels') if c['name'].endswith('・patch-e-news'))
if any(m['author']['id'] == me and any(e.get('title') == TITLE for e in m.get('embeds', [])) for m in api('GET', f"/channels/{ch['id']}/messages?limit=50") or []):
    print('already posted:', TITLE)
else:
    r = api('POST', f"/channels/{ch['id']}/messages", {'allowed_mentions': {'parse': []}, 'embeds': [{'color': 0xc9a227, 'title': TITLE, 'url': URL, 'description': TEXT,
        'footer': {'text': 'Novità del sito · aion2italia.com · © 2026 BenzoDaeskiSumi'}}],
        'components': [{'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Apri il sito', 'url': URL}]}]})
    print('posted' if r else 'NOT posted', 'in #' + ch['name'])
