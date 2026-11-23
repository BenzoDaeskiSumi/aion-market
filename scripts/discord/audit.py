# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (23 Nov, the user asked: 'aggiungi questo screen'): the Season 2 roadmap image goes into Gettulio's Tico Direct post in #patch-e-news (message edited, nothing else changes)
import json, os, urllib.request, uuid
T = os.environ['EVENTS_TOKEN']; G = '1553398446524731435'
IMG = os.path.join(os.path.dirname(__file__), 'tmp_roadmap.jpg'); NAME = 'roadmap-season-2.jpg'
def api(m, p, b=None):
    r = urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                               headers={'Authorization': 'Bot ' + T, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)'})
    return json.loads(urllib.request.urlopen(r, timeout=30).read() or 'null')
me = api('GET', '/users/@me')['id']
ch = next(c for c in api('GET', f'/guilds/{G}/channels') if c['type'] in (0, 5) and 'patch-e-news' in c['name'])
msg = next(m for m in api('GET', f"/channels/{ch['id']}/messages?limit=30") if m['author']['id'] == me and m.get('embeds') and m['embeds'][0].get('title') == 'Tico Direct: cosa cambia e cosa arriva')
emb = msg['embeds']
for e in emb:                                   # keep the embeds as posted (drop read-only fields Discord adds)
    e.pop('type', None); e.pop('content_scan_version', None)
    if e.get('image'): e['image'] = {'url': e['image']['url']}
emb[-1]['image'] = {'url': 'attachment://' + NAME}
payload = {'embeds': emb, 'attachments': [{'id': 0, 'filename': NAME, 'description': 'Roadmap della Season 2 di AION 2: dicembre, gennaio, febbraio'}]}
b = uuid.uuid4().hex
body = (f'--{b}\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n{json.dumps(payload)}\r\n'
        f'--{b}\r\nContent-Disposition: form-data; name="files[0]"; filename="{NAME}"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + open(IMG, 'rb').read() + f'\r\n--{b}--\r\n'.encode()
r = urllib.request.Request(f"https://discord.com/api/v10/channels/{ch['id']}/messages/{msg['id']}", method='PATCH', data=body,
                           headers={'Authorization': 'Bot ' + T, 'Content-Type': f'multipart/form-data; boundary={b}', 'User-Agent': 'DiscordBot (aion-market, 1)'})
out = json.loads(urllib.request.urlopen(r, timeout=60).read())
print('edited', bool(out.get('id')), 'attachments', len(out.get('attachments') or []), 'embeds', len(out.get('embeds') or []))
