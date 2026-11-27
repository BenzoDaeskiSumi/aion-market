# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Prints the 8 official AION 2 class icons (NCSOFT CDN, same files as the Discord class emojis) as '<class> <width>x<height> <base64 png>' lines,
# so a session without internet can read them from the probe branch (Discord setup mode 'classicons'). Used for aion2italia.com/daevanion.html.
import base64, io, urllib.request
from PIL import Image
FILES = [('gladiator', 'gladiator'), ('templar', 'templar'), ('assassin', 'assassin'), ('ranger', 'ranger'), ('sorcerer', 'sorcerer'),
         ('spiritmaster', 'elementalist'), ('cleric', 'cleric'), ('chanter', 'chanter')]
for cls, f in FILES:
    url = f'https://assets.playnccdn.com/static-aion2/characters/img/class/class_icon_{f}.png'
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
        im = Image.open(io.BytesIO(raw))
        print(cls, f'{im.width}x{im.height}', base64.b64encode(raw).decode())
    except Exception as e:
        print(cls, 'ERROR', url, e)
