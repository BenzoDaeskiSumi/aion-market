# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
"""Daily market movers (22 Nov 2026, the user asked): the 8 biggest rises and drops of the last 24 hours on Marchutan,
posted by Mauro in MarchutanEU's #🌐・market-site (English) and the Italian community's #🌐・market (Italian).
Reads the data branch (data/s/12305/summary.json + h/<slug>.json). Run: python3 scripts/discord/movers.py <data_dir>"""
import json, os, re, sys, time, urllib.request, urllib.error

DATA = sys.argv[1] if len(sys.argv) > 1 else 'data'
SID, N = 12305, 8
TOKEN = os.environ.get('DISCORD_TOKEN')
TARGETS = [  # guild, channel name suffix, language, site link
    ('1564968231410864160', '・market-site', 'en', 'https://benzodaeskisumi.github.io/aion-market/market.html'),
    ('1553398446524731435', '・market', 'it', 'https://aion2italia.com/market.html'),
]
CATS = {'Potions', 'Food', 'Scroll', 'Candy', 'Manastone/Soulstone', 'Theostone', 'Wings', 'Duration Ticket', 'Chest', 'Consumable Miscellaneous',
        'Gathering Material', 'Crafting Material', 'Special Material', 'Substance Morph Material', 'Miscellaneous'}   # gear markets are too thin (troll listings)
slug = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower().replace("'", '').replace('’', '')).strip('-')


def movers():
    summ = json.load(open(os.path.join(DATA, 's', str(SID), 'summary.json'), encoding='utf-8'))
    now = int(time.time() // 60)
    out = []
    for name, r in summ.items():
        p, n, a7 = r.get('p') or 0, r.get('n') or 0, r.get('a7') or 0
        if r.get('c') not in CATS or p < 1000 or n < 5 or not a7 or r.get('q') not in ('alta', 'media') or r.get('x') or name.startswith(('Artwork #', 'Sealed wings #')):
            continue
        sane = lambda v: a7 / 2.5 <= v <= a7 * 2.5            # troll listings (10,000,001 …) are far from the 7-day average
        path = os.path.join(DATA, 's', str(SID), 'h', slug(name) + '.json')
        if not os.path.exists(path): continue
        h = json.load(open(path, encoding='utf-8'))
        old = sorted(v for t, v, _ in h if now - 30 * 60 <= t <= now - 18 * 60 and v > 0)   # prices around 24 h ago (18-30 h), median
        if not old: continue
        o = old[len(old) // 2]
        if not (sane(p) and sane(o)): continue
        ch = p / o - 1
        if abs(ch) < 0.05: continue
        out.append({'name': name, 'p': p, 'o': o, 'ch': ch, 'c': r.get('c')})
    up = sorted([x for x in out if x['ch'] > 0], key=lambda x: -x['ch'])[:N]
    down = sorted([x for x in out if x['ch'] < 0], key=lambda x: x['ch'])[:N]
    return up, down, len(out)


def fmt(v, lang):
    s = f'{round(v):,}'
    return s.replace(',', '.') if lang == 'it' else s


def embed(up, down, lang, site):
    pct = lambda c: ('+' if c > 0 else '−') + f'{abs(c) * 100:.0f}%'
    line = lambda x, arrow: f"{arrow} **{pct(x['ch'])}** {x['name']} · {fmt(x['p'], lang)}"[:120]
    T = {'en': ('📊 Market movers · Marchutan', 'Biggest price changes in the last 24 hours (lowest price on the Market; only items with enough listings).',
                '📈 Rising', '📉 Falling', 'Nothing moved more than 5%.', 'Open the Market', 'data aion2.exchange · © BenzoDaeskiSumi'),
         'it': ('📊 Chi sale e chi scende · Marchutan', 'Le variazioni di prezzo più forti delle ultime 24 ore (prezzo più basso sul Market; solo oggetti con abbastanza annunci).',
                '📈 In salita', '📉 In discesa', 'Niente si è mosso più del 5%.', 'Apri il Market', 'dati aion2.exchange · © BenzoDaeskiSumi')}[lang]
    fields = [{'name': T[2], 'value': '\n'.join(line(x, '▲') for x in up) or T[4], 'inline': False},
              {'name': T[3], 'value': '\n'.join(line(x, '▼') for x in down) or T[4], 'inline': False}]
    return {'embeds': [{'color': 0xd9b45a, 'title': T[0], 'description': T[1], 'fields': fields, 'footer': {'text': T[6]},
                        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}],
            'components': [{'type': 1, 'components': [{'type': 2, 'style': 5, 'label': T[5], 'url': site}]}], 'allowed_mentions': {'parse': []}}


def api(method, path, body=None):
    req = urllib.request.Request('https://discord.com/api/v10' + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': f'Bot {TOKEN}', 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (aion-market, 1)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r) if r.status != 204 else None


if __name__ == '__main__':
    up, down, n = movers()
    print(f'{n} items moved >= 5%; up {len(up)}, down {len(down)}')
    for x in up + down: print(f"  {x['ch'] * 100:+.0f}% {x['name']} {x['o']} -> {x['p']}")
    if not TOKEN: sys.exit('no DISCORD_TOKEN: nothing posted')
    for g, suffix, lang, site in TARGETS:
        try:
            ch = next(c for c in api('GET', f'/guilds/{g}/channels') if c['type'] in (0, 5) and c['name'].endswith(suffix))
            api('POST', f"/channels/{ch['id']}/messages", embed(up, down, lang, site))
            print('posted in', ch['name'])
        except Exception as e:
            print('failed', suffix, e)
