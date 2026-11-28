# © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
"""Keeps the parts every page shares in step: <head> basics, header and footer.
Edit tools/head.html, tools/header.html or tools/footer.html, then run:  python3 tools/chrome.py
Each page marks the three places with <!--head-->…<!--/head-->, <!--header-->…<!--/header-->, <!--footer-->…<!--/footer-->.
The page's own section is marked as current from <body data-page="…">; market.html also gets the Market-only settings row (tax)."""
import glob, html as H, json, os, re, subprocess
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
part = {k: open(os.path.join(here, k + '.html'), encoding='utf-8').read().strip() for k in ('head', 'header', 'footer')}
SITE = 'https://aion2italia.com'
# Search engines (27 Nov 2026 SEO pass): per page og:url, og:title/og:description when the page has none of its own, structured data (JSON-LD).
# The canonical link is set by the head script (tools/head.html), the language alternates are in sitemap.xml (tools/sitemap.py, run at deploy).
CRUMB = {'market.html': ['Market'], 'calcolatore.html': ['Calcolatore'], 'daevanion.html': ['Board Daevanion'], 'mappa.html': ['Mappa'],
         'community.html': ['Community'], 'guide.html': ['Guide'], 'guida-spiritmaster.html': ['Guide', 'Spiritmaster'], 'privacy.html': ['Privacy']}
CRUMB_URL = {'Guide': 'guide.html'}
ORG = {'@type': 'Organization', '@id': SITE + '/#org', 'name': 'Aion 2 Market Italia', 'alternateName': ['Aion 2 Italia', 'aion2italia'], 'url': SITE + '/', 'logo': SITE + '/img/logo.png'}


def url_of(name): return SITE + '/' + ('' if name == 'index.html' else name[:-5])


def git_day(name, first):
    try:
        out = subprocess.run(['git', 'log', '--format=%cs', '--follow', '--', name], cwd=root, capture_output=True, text=True).stdout.split()
        return (out[-1] if first else out[0]) if out else None
    except OSError: return None


def seo(name, html):
    if name == '404.html': return ''
    own = re.sub(r'<!--head-->.*?<!--/head-->', '', html, flags=re.S)
    meta = lambda pat: (re.search(pat, own) or [None, ''])[1]
    out = [f'<meta property="og:url" content="{url_of(name)}">']
    if 'property="og:title"' not in own: out.append(f'<meta property="og:title" content="{H.escape(H.unescape(meta(r"<title>([^<]*)</title>")))}">')
    if 'property="og:description"' not in own: out.append(f'<meta property="og:description" content="{meta(r'name="description" content="([^"]*)"')}">')
    if name == 'index.html':
        ld = {'@context': 'https://schema.org', '@graph': [
            {'@type': 'WebSite', '@id': SITE + '/#website', 'url': SITE + '/', 'name': 'Aion 2 Market Italia', 'alternateName': ['Aion 2 Italia', 'aion2italia'], 'inLanguage': ['it', 'en'], 'publisher': {'@id': SITE + '/#org'}}, ORG]}
    else:
        trail = [('Home', 'index.html')] + [(n, CRUMB_URL.get(n, name)) for n in CRUMB.get(name, [])]
        ld = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': url_of(u)} for i, (n, u) in enumerate(trail)]}
        if name.startswith('guida-'):
            src = meta(r'class="credit">[^<]*<a href="([^"]+)"')
            art = {'@type': 'Article', 'headline': H.unescape(meta(r'<title>([^<·]*)')).strip(), 'inLanguage': ['it', 'en'], 'mainEntityOfPage': url_of(name),
                   'author': {'@id': SITE + '/#org'}, 'publisher': ORG, 'image': SITE + '/img/og.png',
                   'datePublished': git_day(name, True), 'dateModified': git_day(name, False), **({'isBasedOn': src} if src else {})}
            ld = {'@context': 'https://schema.org', '@graph': [{k: v for k, v in ld.items() if k != '@context'}, {k: v for k, v in art.items() if v}]}
    out.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(',', ':')) + '</script>')
    return '\n'.join(out)


MARKET_SET = '<div class="setrow"><span class="setlbl">Tassa del Market</span><span><span class="coin"></span><b id="t-tax">—</b></span></div>'   # the Account row is on every page since 27 Nov (js/auth.js)
for path in sorted(glob.glob(os.path.join(root, '*.html'))):
    html = open(path, encoding='utf-8').read(); name = os.path.basename(path)
    page = (re.search(r'<body[^>]*data-page="([^"]+)"', html) or [None, ''])[1]
    header = part['header'].replace('<!--market-settings-->', MARKET_SET if name == 'market.html' else '')
    if page and name != 'market.html':
        header = header.replace(f'data-page="{page}"', f'data-page="{page}" aria-current="page"')
    footer = part['footer'].replace('<!--foot-server-->', ' del server <span id="f-server">Marchutan</span>' if name == 'market.html' else '')
    head = part['head'] + ('\n' + seo(name, html) if seo(name, html) else '')
    for key, text in (('head', head), ('header', header), ('footer', footer)):
        html, n = re.subn(rf'<!--{key}-->.*?<!--/{key}-->', lambda m: f'<!--{key}-->\n{text}\n<!--/{key}-->', html, flags=re.S)
    open(path, 'w', encoding='utf-8').write(html)
    print('ok', name)
