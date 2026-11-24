# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# one-off (24 Nov): refresh every verified member now (Alberto's /sweep) so the new 10k CP roles are given, then count holders per role. Public output: counts only.
import hashlib, json, os, time, urllib.error, urllib.request
G = '1553398446524731435'
def call(url, token=None):
    h = {'User-Agent': 'DiscordBot (aion-market, 1)'}
    if token: h['Authorization'] = f'Bot {token}'
    for _ in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=90); t = r.read()
            return r.status, (json.loads(t) if t[:1] in (b'{', b'[') else t)
        except urllib.error.HTTPError as e:
            b = e.read()
            if e.code == 429: time.sleep(json.loads(b).get('retry_after', 2) + .3); continue
            return e.code, b[:200]
        except Exception as e: return 0, str(e)
k = hashlib.sha256(os.environ['VERIFY_TOKEN'].encode()).hexdigest()[:16]
frm, res = 0, {}
while True:
    s, r = call(f'https://ita-verifica.aion2-market.workers.dev/sweep?k={k}&from={frm}&n=6')
    if s != 200: print('sweep stopped at', frm, s, str(r)[:120]); break
    for x in r['out']: res[x if x in ('ok', 'gone') else 'error'] = res.get(x if x in ('ok', 'gone') else 'error', 0) + 1
    frm += 6
    if frm >= r['total']: break
print('refreshed:', res)
T = os.environ['DISCORD_TOKEN']
s, roles = call(f'https://discord.com/api/v10/guilds/{G}/roles', T)
cp = {r['id']: r['name'] for r in roles if r['name'].startswith('CP ') and r['name'].endswith('k+')}
cnt, after = {}, '0'
while True:
    s, page = call(f'https://discord.com/api/v10/guilds/{G}/members?limit=1000&after={after}', T)
    for m in page:
        for rid in m['roles']:
            if rid in cp: cnt[cp[rid]] = cnt.get(cp[rid], 0) + 1
    if len(page) < 1000: break
    after = page[-1]['user']['id']
order = [f'CP {n}k+' for n in range(300, 20, -10)]
print('holders:', ', '.join(f'{n.replace("CP ", "")} {cnt[n]}' for n in order if cnt.get(n)), '| total', sum(cnt.values()))
