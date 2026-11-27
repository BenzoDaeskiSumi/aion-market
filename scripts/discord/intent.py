# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Discord setup mode 'intent' (28 Nov 2026, the user asked and gave permission): switch on Gettulio's Message Content intent (the Developer Portal toggle;
# for apps in fewer than 100 servers it is the limited flag, editable with PATCH /applications/@me). Needed so Gettulio can read the images of the event
# forum posts (fashion week poll with the photos). Then a check: how many of the last messages in #screenshot-e-clip show their attachments (counts only).
import json, os, time, urllib.request, urllib.error
G, TOK = '1553398446524731435', os.environ['EVENTS_TOKEN']
BIT, LIMITED = 1 << 19, (1 << 13) | (1 << 15) | (1 << 19)      # GATEWAY_MESSAGE_CONTENT_LIMITED; presence / members / message content limited


def api(m, p, b=None):
    for _ in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                headers={'Authorization': f'Bot {TOK}', 'User-Agent': 'DiscordBot (x, 1)', 'Content-Type': 'application/json'}))
            t = r.read(); return json.loads(t) if t else True
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429: time.sleep(json.loads(body).get('retry_after', 2) + 0.2); continue
            print('ERR', m, p.split('?')[0], e.code, body[:200].decode(errors='replace')); return None


app = api('GET', '/applications/@me')
print('app:', app['name'], '| message content before:', bool(app['flags'] & BIT))
if not app['flags'] & BIT:
    r = api('PATCH', '/applications/@me', {'flags': app['flags'] | BIT}) or api('PATCH', '/applications/@me', {'flags': (app['flags'] & LIMITED) | BIT})
    app = api('GET', '/applications/@me')
    print('message content after:', bool(app['flags'] & BIT))
ch = next((c for c in api('GET', f'/guilds/{G}/channels') if c['type'] == 0 and c['name'].endswith('screenshot-e-clip')), None)
if ch:
    msgs = api('GET', f"/channels/{ch['id']}/messages?limit=50") or []
    print(f"check #screenshot-e-clip: {len(msgs)} messages read, {sum(1 for m in msgs if m.get('attachments'))} with attachments visible, "
          f"{sum(1 for m in msgs if m.get('content'))} with text visible")
