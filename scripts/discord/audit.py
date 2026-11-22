# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (22 Nov, the user confirmed): remove the market from MarchutanEU: delete 💰 MARKET, #market-site, #market-bot; drop the MARKET part of #server-guide.
import json, os, time, urllib.request, urllib.error
T, G = os.environ['DISCORD_TOKEN'], '1564968231410864160'
def api(m, p, body=None):
    for _ in range(6):
        req = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(body).encode() if body is not None else None,
              headers={'Authorization': f'Bot {T}', 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (x, 1)', 'X-Audit-Log-Reason': 'Market removed from this server'})
        try:
            with urllib.request.urlopen(req, timeout=60) as r: time.sleep(0.5); return json.load(r) if r.status != 204 else None
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(json.load(e).get('retry_after', 1) + .5); continue
            raise RuntimeError(f'{m} {p.split("?")[0][-30:]} -> {e.code} {e.read()[:150]!r}')
me = api('GET', '/users/@me')['id']
chs = api('GET', f'/guilds/{G}/channels')
# server guide: Mauro's own messages; remove the embed whose title mentions MARKET
guide = next((c for c in chs if c['type'] == 0 and c['name'].endswith('server-guide')), None)
if guide:
    for m in api('GET', f"/channels/{guide['id']}/messages?limit=20"):
        if m['author']['id'] != me: continue
        embeds = m.get('embeds', []); keep = [e for e in embeds if 'MARKET' not in (e.get('title') or '').upper()]
        fields_changed = False
        for e in keep:   # a MARKET field inside a bigger embed
            fs = e.get('fields') or []; nf = [f for f in fs if 'MARKET' not in (f.get('name') or '').upper()]
            if len(nf) != len(fs): e['fields'] = nf; fields_changed = True
        if len(keep) != len(embeds) or fields_changed:
            for e in keep:
                for k in ('type', 'video', 'provider'): e.pop(k, None)
                if e.get('image', {}).get('proxy_url'): e['image'] = {'url': e['image']['url']}
                if e.get('thumbnail', {}).get('proxy_url'): e['thumbnail'] = {'url': e['thumbnail']['url']}
            api('PATCH', f"/channels/{guide['id']}/messages/{m['id']}", {'embeds': keep}); print('server-guide: MARKET part removed')
else: print('no server-guide')
for c in sorted(chs, key=lambda c: c['type'] == 4):          # channels first, then the category
    if (c['type'] == 4 and 'MARKET' in c['name'].upper()) or (c['type'] == 0 and c['name'].endswith(('・market-site', '・market-bot'))):
        api('DELETE', f"/channels/{c['id']}"); print('deleted', c['name'])
