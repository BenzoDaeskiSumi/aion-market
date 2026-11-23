# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov, the user asked: 'aggiorna il messaggio in patch'): Mauro edits its calculator post in #patch-e-news (new Alberto commands) and the Alberto block in #comandi-bot
import json, os, urllib.request
T = os.environ['DISCORD_TOKEN']; G = '1553398446524731435'
def api(m, p, b=None):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                               headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
chs = api('GET', f'/guilds/{G}/channels'); me = api('GET', '/users/@me')['id']
cid = lambda suf: next(c['id'] for c in chs if c['name'].endswith(suf))
prog = cid('・progressi')
# 1) #patch-e-news: add the Discord part to the calculator post
for m in api('GET', f"/channels/{cid('・patch-e-news')}/messages?limit=30"):
    e = (m.get('embeds') or [{}])[0]
    if m['author']['id'] == me and 'Calcolatore equipaggiamento' in (e.get('title') or ''):
        add = ("\n\n**Novità su Discord, con Alberto**\n"
               "• `/gear` · il tuo equipaggiamento in chat, o quello di un altro personaggio: dal menu apri un pezzo e vedi soul bind con gli intervalli, pietre e CP\n"
               "• `/roll` · hai appena rerollato? Scegli pezzo, statistica e valore: ti dice quanto è buono il roll, quanto era probabile e se conviene rispetto alla tua riga più debole\n"
               "• `/consiglio` · gli upgrade di sotto-statistiche e pietre che ti danno più CP\n"
               "• nuovi ruoli **Combat Power** (CP 100k+ … CP 300k+), aggiornati in automatico come quelli del Gear Score\n"
               f"• nel report del mercoledì in <#{prog}> c'è il podio di chi è salito di più in CP")
        desc = e['description'].split('\n\n**Novità su Discord')[0] + add
        api('PATCH', f"/channels/{m['channel_id']}/messages/{m['id']}", {'embeds': [{**{k: e[k] for k in ('title', 'color', 'footer') if k in e}, 'description': desc[:4096]}]})
        print('patch post updated'); break
# 2) #comandi-bot: the Alberto block
for m in api('GET', f"/channels/{cid('・comandi-bot')}/messages?limit=30"):
    if m['author']['id'] != me: continue
    embs = m.get('embeds') or []
    if any('Alberto' in (x.get('title') or '') for x in embs):
        for x in embs:
            if 'Alberto' in (x.get('title') or ''):
                x['description'] = x['description'].replace('`/aggiorna` · aggiorna fazione, classe e Gear Score dal sito ufficiale',
                    '`/aggiorna` · aggiorna fazione, classe, Gear Score e Combat Power dal sito ufficiale\n`/gear [personaggio]` · equipaggiamento in chat: apri un pezzo per soul bind, pietre e CP\n'
                    '`/roll pezzo statistica valore` · quanto è buono un reroll e se conviene tenerlo\n`/consiglio [personaggio]` · gli upgrade che ti danno più Combat Power')
        keep = [{k: v for k, v in x.items() if k in ('title', 'description', 'color', 'image', 'footer', 'url')} for x in embs]
        for x in keep:
            if 'image' in x: x['image'] = {'url': x['image']['url']}
        api('PATCH', f"/channels/{m['channel_id']}/messages/{m['id']}", {'embeds': keep}); print('comandi-bot updated'); break
