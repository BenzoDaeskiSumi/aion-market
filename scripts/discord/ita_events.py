# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Community events (28 Nov 2026, the user asked: a points season with fashion week, lucky screenshots, treasure hunt, 5v5 PvP, invites; prize = a 10 euro voucher).
# Discord setup modes:
#   eventi      = create/update the category 『🏆 𝐄𝐕𝐄𝐍𝐓𝐈』 and its channels, visible ONLY to the staff (Admin, Moderatore, Helper) and the bots,
#                 plus '📥・invii-eventi' in STAFF; placed right after the GIOCO/TEAM categories. Idempotent (matches by name, never deletes).
#   eventi-open = launch: verified members take part (MEMBERS rules below), Ospite only reads. Run it only when the user says the events start.
# Separate from ita.py on purpose: a full ita-apply also reorders roles (legion/team roles move).
import json, os, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
G = '1553398446524731435'
MODE = os.environ.get('MODE', 'eventi')
TOK = os.environ['DISCORD_TOKEN']
from ita import P, bits, CHAT, VOICE, READ, NOWRITE     # same permission names as the rest of the community (ita.py runs code only for its own modes ita-check/ita-apply)

CAT = '『🏆 𝐄𝐕𝐄𝐍𝐓𝐈』'
STAFF_CAT = '『🔒 𝐒𝐓𝐀𝐅𝐅』'
# (type, name, topic, members' rights at launch, extra)  type 0 text, 15 forum
CHANNELS = [
    (0, '📣・eventi', "Gli eventi della community: sfide in corso, come si fanno i punti, regole e premio finale.", 'read', {}),
    (0, '🏆・classifica', "La classifica a punti dell'evento, aggiornata in automatico dal bot.", 'read', {}),
    (15, '👗・fashion-week', "Un tema ogni 2-3 giorni: apri un post con lo screenshot del tuo outfit e il tag del tema. Si vota con ⭐, niente voto a se stessi.",
     'posts', {'default_forum_layout': 2, 'default_sort_order': 1, 'default_reaction_emoji': {'emoji_name': '⭐'}, 'available_tags': [{'name': 'Vincitore', 'emoji_name': '🏆'}]}),
    (15, '🍀・colpi-di-fortuna', "Il tuo colpo di fortuna in gioco: apri un post con lo screenshot (si deve vedere il nome del personaggio). A fine settimana vince il più votato con ⭐.",
     'posts', {'default_forum_layout': 2, 'default_sort_order': 1, 'default_reaction_emoji': {'emoji_name': '⭐'}, 'available_tags': [{'name': 'Vincitore', 'emoji_name': '🏆'}]}),
    (0, '🗺️・caccia-al-tesoro', "Lo staff pubblica lo screenshot di un posto della mappa: trovalo, fai lo screenshot nello stesso punto e mandalo con il comando del bot, non qui, così nessuno copia.", 'read', {}),
    (0, '⚔️・torneo-pvp', "Il torneo 5v5 a squadre: iscrizioni, regole e risultati.", 'read', {}),
    (0, '💬・eventi-chat', "Domande e chiacchiere sugli eventi.", 'chat', {}),
]
STAFF_CH = (0, '📥・invii-eventi', "Gli invii degli eventi da controllare: ✅ dà i punti, ❌ rifiuta.")


def api(m, p, b=None):
    for _ in range(8):
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://discord.com/api/v10' + p, method=m, data=json.dumps(b).encode() if b is not None else None,
                headers={'Authorization': f'Bot {TOK}', 'User-Agent': 'DiscordBot (x, 1)', 'Content-Type': 'application/json',
                         'X-Audit-Log-Reason': 'Eventi della community'}))
            t = r.read(); return json.loads(t) if t else True
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429: time.sleep(json.loads(body).get('retry_after', 2) + 0.2); continue
            print('ERR', m, p, e.code, body[:300].decode(errors='replace')); return None


def main():
    me = api('GET', '/users/@me')
    roles = {r['name']: r['id'] for r in api('GET', f'/guilds/{G}/roles')}
    STAFF = [roles['Admin'], roles['Moderatore'], roles['Helper']]
    VER, OSP = roles['Verificato'], roles['Ospite']
    bots = [b for b in (os.environ.get(k) for k in ('VERIFY_APP_ID', 'EVENTS_APP_ID', 'MOD_APP_ID')) if b and api('GET', f'/guilds/{G}/members/{b}')]
    ow = ([{'id': G, 'type': 0, 'allow': '0', 'deny': bits('VIEW')}]
          + [{'id': s, 'type': 0, 'allow': bits(*CHAT, *VOICE, 'MSGMAN', 'MTHREADS'), 'deny': '0'} for s in STAFF]
          + [{'id': u, 'type': 1, 'allow': bits(*CHAT, 'MSGMAN', 'MTHREADS', 'PRIVTH', 'CONNECT'), 'deny': '0'} for u in [me['id'], *bots]])
    launch = MODE == 'eventi-open'
    chs = api('GET', f'/guilds/{G}/channels')
    find = lambda name, typ: next((c for c in chs if c['name'] == name and c['type'] == typ), None)

    # ---- category, right after GIOCO (and the TEAM category Gettulio made, if it sits there)
    cat = find(CAT, 4)
    cat_ow = ow + ([{'id': VER, 'type': 0, 'allow': bits(*READ), 'deny': bits(*NOWRITE)}, {'id': OSP, 'type': 0, 'allow': bits(*READ), 'deny': bits(*NOWRITE)}] if launch else [])
    if cat: api('PATCH', f'/channels/{cat["id"]}', {'permission_overwrites': cat_ow})
    else: cat = api('POST', f'/guilds/{G}/channels', {'name': CAT, 'type': 4, 'permission_overwrites': cat_ow}); chs.append(cat); print('category +', CAT)
    cats = sorted([c for c in chs if c['type'] == 4 and c['id'] != cat['id']], key=lambda c: c['position'])
    plain = lambda n: n.translate({0x1D400 + i: 65 + i for i in range(26)})          # bold capitals -> A-Z
    anchor = max((i for i, c in enumerate(cats) if any(w in plain(c['name']) for w in ('GIOCO', 'TEAM'))), default=len(cats) - 1)
    cats.insert(anchor + 1, cat)
    api('PATCH', f'/guilds/{G}/channels', [{'id': c['id'], 'position': i} for i, c in enumerate(cats)])

    # ---- channels
    for pi, (typ, name, topic, rights, extra) in enumerate(CHANNELS):
        cow = [dict(o) for o in ow]
        if launch:
            ver = {'read': (READ, NOWRITE), 'chat': (CHAT, ()), 'posts': ((*READ, 'SEND', 'THREADS', 'SLASH', 'ATTACH', 'EMBED'), ('PUBTH', 'PRIVTH'))}[rights]
            cow += [{'id': VER, 'type': 0, 'allow': bits(*ver[0]), 'deny': bits(*ver[1]) if ver[1] else '0'},
                    {'id': OSP, 'type': 0, 'allow': bits(*READ), 'deny': bits(*NOWRITE)}]
        body = {'name': name, 'type': typ, 'parent_id': cat['id'], 'position': pi, 'topic': topic, 'permission_overwrites': cow, **extra}
        ex = find(name, typ)
        if ex: api('PATCH', f'/channels/{ex["id"]}', {k: v for k, v in body.items() if k != 'type' and not (k == 'available_tags' and ex.get('available_tags'))})
        else: print('  +', name if api('POST', f'/guilds/{G}/channels', body) else 'FAILED ' + name)
    # ---- staff channel for the submissions (synced with the STAFF category)
    sc = find(STAFF_CAT, 4)
    typ, name, topic = STAFF_CH
    if sc and not find(name, typ):
        print('  +', name if api('POST', f'/guilds/{G}/channels', {'name': name, 'type': typ, 'parent_id': sc['id'], 'topic': topic,
                                                                 'permission_overwrites': sc['permission_overwrites']}) else 'FAILED ' + name)
    # ---- report: who can see what (names only)
    chs = api('GET', f'/guilds/{G}/channels'); rn = {v: k for k, v in roles.items()}
    for c in sorted([c for c in chs if c.get('parent_id') == cat['id'] or c['name'] == name], key=lambda c: c['position']):
        see = [rn.get(o['id'], 'everyone' if o['id'] == G else 'bot') for o in c['permission_overwrites'] if int(o['allow']) & P['VIEW']]
        hidden = any(o['id'] == G and int(o['deny']) & P['VIEW'] for o in c['permission_overwrites'])
        print(f"{c['name']:<26} type {c['type']:>2}  @everyone hidden: {hidden}  sees: {sorted(set(see))}")
    print('order:', [c['name'] for c in sorted([c for c in chs if c['type'] == 4], key=lambda c: c['position'])])


def audit():       # what the last category moves changed (names and positions only)
    chs = {c['id']: c['name'] for c in api('GET', f'/guilds/{G}/channels') if c['type'] == 4}
    for e in (api('GET', f'/guilds/{G}/audit-logs?action_type=11&limit=50') or {}).get('audit_log_entries', []):
        if e['target_id'] in chs:
            for ch in e.get('changes', []):
                if ch['key'] == 'position': print(chs[e['target_id']], ch.get('old_value'), '->', ch.get('new_value'))


if __name__ == '__main__': audit() if MODE == 'eventi-audit' else main()
