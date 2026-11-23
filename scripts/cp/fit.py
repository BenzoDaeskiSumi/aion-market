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
# skill level changes count too when their per-category sums are known (dskc, since 23 Nov): +1 level of an Active / Passive / Stigma skill
# usable: no hidden change (wings, pet, titles owned, theostones, skins), skills only when their per-category sums are known; equipped-title swaps are fine (their stats are in df)
clean = [e for e in ev if (not e['dsk'] or e.get('dskc') is not None) and not e['wing'] and not e['dpet'] and not e['dtowned'] and not e.get('gstone') and not e.get('dskins')
         and (e['df'] or e['dg'] or e.get('dexceed'))]
cnt = collections.Counter(k for e in clean for k in e['df']); cnt.update(k for e in clean for k in e['dg'])
SKC = {'skill_active': 'Active', 'skill_passive': 'Passive', 'skill_dp': 'Dp', 'skill_dpoff': 'DpOff', 'skill_active2': 'Active2', 'skill_passive2': 'Passive2', 'skill_dp2': 'Dp2'}
cnt.update(k for e in clean for k, c in SKC.items() if (e.get('dskc') or {}).get(c))
cnt.update('exceed' for e in clean if e.get('dexceed'))          # breakthrough levels: +% Attack/Defense that the armory doesn't list
# god/base stats show up both as their own value (dg) and as the % they give (p0): the fit uses the god stat points (dg)
feats = sorted(k for k, n in cnt.items() if n >= 8 and k not in ('ItemLevel',))   # 'atk%' from gear (Attack Increase +x%) gets its own weight per 1%
feats = [k for k in feats if not any(k.lower().startswith(g.lower() + ' [') for g in GOD)]
if len(clean) < 1000: feats = [k for k in feats if not k.endswith('2') and k != 'skill_dpoff']   # level-dependent / unequipped-stigma terms need many events first
print('events', len(ev), 'usable', len(clean), 'features', len(feats), flush=True)
if len(clean) < 300 or not feats: sys.exit(print('fit: not enough events yet, the provisional weights stay'))   # below this the KR x 5 estimate is steadier
def x(e):
    r = []
    for k in feats:
        if k in GOD: r.append(e['dg'].get(k, 0)); continue
        if k == 'exceed': r.append(e.get('dexceed') or 0); continue
        if k in SKC: r.append((e.get('dskc') or {}).get(SKC[k], 0)); continue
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
try:                                                   # stats not measured yet keep the provisional estimate (marked 'stima')
    prev = json.load(open(OUT)).get('weights', {})
    for k, v in prev.items():
        if k not in out['weights']: out['weights'][k] = {**v, 'src': 'stima' if v.get('src') in (None, 'kr', 'guess', 'stima') else v['src']}
except Exception: pass
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
json.dump(out, open(OUT, 'w'), indent=1)
print(json.dumps({k: out[k] for k in out if k != 'weights'}))
for k, v in sorted(out['weights'].items(), key=lambda kv: -kv[1]['n'])[:40]: print(f'{k:30s} {v["w"]:10.4f}  n={v["n"]}')
