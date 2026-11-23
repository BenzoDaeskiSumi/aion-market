# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Combat Power study, part 3: from the recorded changes (events.jsonl.gz) work out how much CP one point of each stat gives.
# Model: dCP = sum_k w_k * d(flat_k) * (1 + pct_k)  for stats the character's base/god stats multiply (Attack, Defense, HP...),
#        + sum_j w_j * d(stat_j) for every other stat (percent stats, Penetration...). Robust least squares (Huber), events with changes the
#        armory does not show in detail (skills, titles owned, pet, wings) are left out. Output: data/cpweights.json for the gear calculator.
import gzip, json, os, sys, time, collections
import numpy as np
DIR, OUT = sys.argv[1], sys.argv[2]
MUL = {'atk': 'atk%', 'def': 'def%', 'hp': 'hp%', 'crit': 'crit%', 'acc': 'acc%', 'eva': 'eva%', 'block': 'block%', 'critres': 'critres%', 'mp': 'mp%'}
GOD = ['STR', 'DEX', 'INT', 'CON', 'AGI', 'WIS', 'Justice', 'Freedom', 'Illusion', 'Life', 'Time', 'Destruction', 'Death', 'Wisdom', 'Destiny', 'Space']
ev = []
try: ev = [json.loads(l) for l in gzip.open(os.path.join(DIR, 'events.jsonl.gz'), 'rt') if l.strip()]
except Exception as e: sys.exit(print('fit: no events', e))
# SKILL LEVELS (23 Nov): a skill's CP = per level up to 20 ('lin') + per level above 20 ('over', gear/Daevanion +levels) + a bonus when it reaches
# 12, 14, 16 or 20 (the levels that unlock extra effects; the KR community parks skills at 12/16/20). Separate values for Active, Passive and Dp (stigma).
# Events carry 'skl' [[category, before, after]] since 23 Nov evening; older ones are rebuilt backwards from the latest snapshot (state.json.gz).
THR = (12, 14, 16, 20)
CATS = ('Active', 'Passive', 'Dp')
def rebuild():
    try:
        st = json.load(gzip.open(os.path.join(DIR, 'state.json.gz'), 'rt'))
    except Exception: return
    cat = {}
    try:
        for ch in json.load(gzip.open(os.path.join(DIR, 'cp_sample.json.gz'), 'rt')):
            for k in ch.get('skills') or []: cat[str(k['id'])] = k.get('category')
    except Exception: pass
    for s in st.values(): cat.update(s.get('skt') or {})
    by = collections.defaultdict(list)
    for e in ev: by[e['h']].append(e)
    for h, L in by.items():
        lv = dict((st.get(h) or {}).get('sk') or {})
        if not lv: continue
        for e in sorted(L, key=lambda e: e['t1'], reverse=True):    # every snapshot change made an event, so walking back gives each level before
            if 'skl' not in e and e.get('dsk'):
                e['skl'] = [[cat.get(k), lv.get(k, 0) - d, lv.get(k, 0)] for k, d in e['dsk'].items()]
            for k, d in (e.get('dsk') or {}).items(): lv[k] = lv.get(k, 0) - d
rebuild()
def skx(e):     # skill features of one event
    r = collections.Counter()
    for c, b, a in e.get('skl') or []:
        r[f'skl:{c}:lin'] += min(a, 20) - min(b, 20); r[f'skl:{c}:over'] += max(a - 20, 0) - max(b - 20, 0)
        for t in THR: r[f'skl:{c}:at{t}'] += (a >= t) - (b >= t)
    return {k: v for k, v in r.items() if v}
# usable: no hidden change (wings, pet, titles owned, theostones, skins), skill changes only with known levels and categories; equipped-title swaps are fine (their stats are in df)
clean = [e for e in ev if (not e['dsk'] or (e.get('skl') and all(x[0] in CATS for x in e['skl']))) and not e['wing'] and not e['dpet'] and not e['dtowned']
         and not e.get('gstone') and not e.get('dskins') and (e['df'] or e['dg'] or e.get('dexceed') or e.get('dsk'))]
for e in clean: e['dskl'] = skx(e)
cnt = collections.Counter(k for e in clean for k in e['df']); cnt.update(k for e in clean for k in e['dg'])
cnt.update(k for e in clean for k in e['dskl'])
cnt.update('exceed' for e in clean if e.get('dexceed'))          # breakthrough levels: +% Attack/Defense that the armory doesn't list
# god/base stats show up both as their own value (dg) and as the % they give (p0): the fit uses the god stat points (dg)
feats = sorted(k for k, n in cnt.items() if n >= 8 and k not in ('ItemLevel',))   # 'atk%' from gear (Attack Increase +x%) gets its own weight per 1%
feats = [k for k in feats if not any(k.lower().startswith(g.lower() + ' [') for g in GOD)]
print('events', len(ev), 'usable', len(clean), 'features', len(feats), flush=True)
if len(clean) < 300 or not feats: sys.exit(print('fit: not enough events yet, the provisional weights stay'))   # below this the KR x 5 estimate is steadier
def x(e):
    r = []
    for k in feats:
        if k in GOD: r.append(e['dg'].get(k, 0)); continue
        if k == 'exceed': r.append(e.get('dexceed') or 0); continue
        if k.startswith('skl:'): r.append(e['dskl'].get(k, 0)); continue
        d = e['df'].get(k, 0)
        r.append(d * (1 + e['p0'].get(MUL[k], 0) / 100) if k in MUL else d)
    return r
X = np.array([x(e) for e in clean], float); y = np.array([e['cp1'] - e['cp0'] for e in clean], float)
keep = np.abs(X).sum(1) > 0; X, y = X[keep], y[keep]
w = np.linalg.lstsq(X, y, rcond=None)[0]
for _ in range(30):                                     # Huber: big misses (a hidden change) weigh less
    r = y - X @ w; s = 1.4826 * np.median(np.abs(r)) or 1; c = 1.345 * s
    wt = np.where(np.abs(r) <= c, 1, c / np.maximum(np.abs(r), 1e-9)); sw = np.sqrt(wt)
    w = np.linalg.lstsq(X * sw[:, None], y * sw, rcond=None)[0]
r = y - X @ w
# hold-out check: fit on 80%, measure on the other 20%
rng = np.random.default_rng(1); idx = rng.permutation(len(y)); cut = int(len(y) * .8)
wt_ = np.linalg.lstsq(X[idx[:cut]], y[idx[:cut]], rcond=None)[0]; ho = y[idx[cut:]] - X[idx[cut:]] @ wt_
n_used = (np.abs(X) > 0).sum(0)
out = {'updated': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'events': int(len(y)), 'mul': MUL,
       'median_abs_err': round(float(np.median(np.abs(r))), 1), 'holdout_median_abs_err': round(float(np.median(np.abs(ho))), 1),
       'median_abs_change': round(float(np.median(np.abs(y))), 1),
       'weights': {k: {'w': round(float(v), 4), 'n': int(n), 'src': 'misura'} for k, v, n in zip(feats, w, n_used)}}
prevall = {}
try:                                                   # stats not measured yet keep the provisional estimate (marked 'stima')
    prevall = json.load(open(OUT)); prev = prevall.get('weights', {})
    for k, v in prev.items():
        if k not in out['weights'] and not k.startswith('skl:') and not k.startswith('skill_'):
            out['weights'][k] = {**v, 'src': 'stima' if v.get('src') in (None, 'kr', 'guess', 'stima') else v['src']}
except Exception: pass
# skill level model for the page: measured values (n >= 8 events) replace the provisional ones one by one
sk = json.loads(json.dumps(prevall.get('skills') or {}))
for c in CATS:
    m = sk.setdefault(c, {'lin': 0, 'over': 0, 'at': {}, 'src': {}})
    for part in ['lin', 'over'] + [f'at{t}' for t in THR]:
        w_ = out['weights'].pop(f'skl:{c}:{part}', None)
        if not w_ or w_['n'] < 20: continue          # a threshold seen in a handful of events is still noise: keep the estimate
        if part.startswith('at'): m['at'][part[2:]] = round(w_['w'])
        else: m[part] = round(w_['w'], 1)
        m.setdefault('src', {})[part] = 'misura'; m.setdefault('n', {})[part] = w_['n']
if sk: out['skills'] = sk
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
json.dump(out, open(OUT, 'w'), indent=1)
print(json.dumps({k: out[k] for k in out if k != 'weights'}))
for k, v in sorted(out['weights'].items(), key=lambda kv: -kv[1]['n'])[:40]: print(f'{k:30s} {v["w"]:10.4f}  n={v["n"]}')
