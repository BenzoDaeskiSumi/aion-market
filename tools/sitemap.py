# © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
"""Writes sitemap.xml (run by the deploy workflow, so it never goes stale): every public page in Italian and English (?lang=en), each with its
language alternates (hreflang it / en / x-default: the Italian page is the default). Addresses without .html, as Cloudflare Pages serves them.
Same rules as the canonical link the head script writes (tools/head.html): the Market views ?v=craft and ?v=db are pages of their own.
Usage: python3 tools/sitemap.py > sitemap.xml"""
import glob, os
from xml.sax.saxutils import escape
SITE = 'https://aion2italia.com'
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pages = []
for path in sorted(glob.glob(os.path.join(root, '*.html'))):
    name = os.path.basename(path)
    if name == '404.html' or 'name="robots" content="noindex' in open(path, encoding='utf-8').read(): continue
    base = SITE + '/' + ('' if name == 'index.html' else name[:-5])
    pages.append(base)
    if name == 'market.html': pages += [base + '?v=craft', base + '?v=db']
pages.sort(key=lambda u: (u != SITE + '/', u))     # home first


def en(u): return u + ('&' if '?' in u else '?') + 'lang=en'


out = ['<?xml version="1.0" encoding="UTF-8"?>',
       '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
for u in pages:
    alt = (f'    <xhtml:link rel="alternate" hreflang="it" href="{escape(u)}"/>\n'
           f'    <xhtml:link rel="alternate" hreflang="en" href="{escape(en(u))}"/>\n'
           f'    <xhtml:link rel="alternate" hreflang="x-default" href="{escape(u)}"/>')
    for loc in (u, en(u)): out.append(f'  <url>\n    <loc>{escape(loc)}</loc>\n{alt}\n  </url>')
out.append('</urlset>')
print('\n'.join(out))
