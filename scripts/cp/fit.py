# © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE.
# Combat Power study, part 3: from the recorded changes (events.jsonl.gz) work out how much CP each stat, skill level and breakthrough gives.
#
# Model (25 Nov 2026, after a full check on 1,034 clean changes; it follows the game's rules instead of one free number per stat):
#  * multiplied stats (Attack, Defense, HP, Crit, Accuracy, Evasion, Block, Crit Resist, MP): final = (visible flat + hidden base) x (1 + %).
#    Every base/divine point gives exactly +0.1% of the stats it lists (checked on 450 characters), gear 'Attack increase +x%' adds to the same %.
#    Features: F:<s> = change of (visible flat x (1 + %)) incl. the % change acting on the visible flat; B:<s> = % change (x100) acting on the
#    hidden base -> coefficient = weight x hidden base / 100 (the armory hides ~1,000 Attack and ~700 Accuracy: base stats, level...).
#  * every other stat (percent stats per 1%, other flat stats per point): S:<stat>; base/divine stats' own value G:<stat>.
#  * skills: CP per LEVEL by type, shared inside bands with single unlock levels (SKILL_BANDS): stigmas give ~100 per level up to 4, ~600 at 5,
#    ~180 for 6-9, ~1,200 at 10, ~390 for 11-14, ~1,900 at 15, ~800 for 16-19, ~2,750 at 20 (single-skill changes repeat the same values);
#    actives jump at 12, 16 and 20, passives only step up at 16 and 21.
#  * breakthrough level (exceed), set bonuses.
# Fit: Huber (hidden changes and the armory's rare CP glitches weigh little) + ridge toward a FIXED prior (data/cp_prior.json = the provisional
# weights of 23 Nov, + skill_prior) + no negative weights; ridge strength chosen by 5-fold cross-validation over characters (grouped).
# The result is written ONLY if it misses less than the published weights on changes those never saw (provisional ones: every change; measured
# ones: the changes recorded after them, refit only once MIN_NEW new ones exist). The old free fit had a hold-out error of 6,480 CP.
# Cross-validated on 1,026 changes: typical miss 102 CP (provisional weights 295, predicting no change 414); skill-only changes 50 (was 610).
import gzip, json, os, sys, time, calendar, collections
import numpy as np
from scipy.optimize import lsq_linear
DIR, OUT = sys.argv[1], sys.argv[2]
PRIOR_FILE = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'cp_prior.json')
MUL = {'atk': 'atk%', 'def': 'def%', 'hp': 'hp%', 'crit': 'crit%', 'acc': 'acc%', 'eva': 'eva%', 'block': 'block%', 'critres': 'critres%', 'mp': 'mp%'}
FLATS = list(MUL)
GODEFF = {'STR': {'atk%': .1}, 'DEX': {'eva%': .1, 'block%': .1, 'critres%': .1}, 'CON': {'hp%': .1}, 'AGI': {'acc%': .1, 'crit%': .1},
          'INT': {'status effect chance%': .1}, 'WIS': {'status effect resist%': .1}, 'Justice': {'def%': .1, 'perfect chance%': .1},
          'Freedom': {'acc%': .1, 'eva%': .1}, 'Illusion': {'cooldown reduction%': .1, 'endurance penetration%': .1}, 'Life': {'hp%': .1, 'regeneration%': .1},
          'Time': {'combat speed%': .1, 'double resist%': .1}, 'Destruction': {'atk%': .1, 'perfect resist%': .1}, 'Death': {'crit%': .1, 'regeneration penetration%': .1},
          'Wisdom': {'double chance%': .1}, 'Destiny': {'mp%': .1, 'endurance%': .1}, 'Space': {'move speed%': .1, 'block%': .1}}
GOD = list(GODEFF)
CATS = ('Active', 'Passive', 'Dp')
LMAX = 26                       # table length (skill levels from gear/Daevanion can pass 20)
# Levels inside a band give the same CP each; a level listed alone has its own value (it unlocks an effect). Stigmas follow an exact table
# (single-skill events repeat 200 / 400 / 800 / 1,200 / 1,900 / 2,800 CP): a few shared values are steadier than one free number per level.
SKILL_BANDS = json.loads(os.environ['CP_BANDS']) if os.environ.get('CP_BANDS') else {
    'Dp': [[1, 4], 5, [6, 9], 10, [11, 14], 15, [16, 19], 20, [21, 99]],
    'Active': [[1, 11], 12, [13, 15], 16, [17, 19], 20, [21, 99]],
    'Passive': [[1, 15], [16, 20], [21, 99]]}
def band(c, L):
    for x in SKILL_BANDS[c]:
        if isinstance(x, int):
            if x == L: return f'L:{c}:{L}', L
        elif x[0] <= L <= x[1]: return f'L:{c}:{x[0]}-{x[1]}', x[0]
    return f'L:{c}:{L}', L
def skill_prior(c, L):          # starting shape of the per-level values (the data moves them)
    if c == 'Dp':
        return {10: 1200, 15: 1900, 20: 2800}.get(L, 200 if L < 10 else 400 if L < 15 else 800 if L < 20 else 400)
    if c == 'Active':
        return {12: 400, 16: 1000, 20: 900}.get(L, 100 if L < 16 else 200 if L < 20 else 300)
    return 100 if L <= 15 else 220 if L <= 20 else 300

# ---------- events ----------
ev = []
try: ev = [json.loads(l) for l in gzip.open(os.path.join(DIR, 'events.jsonl.gz'), 'rt') if l.strip()]
except Exception as e: sys.exit(print('fit: no events', e))
def rebuild():                  # older events have no 'skl': walk back from the latest snapshot (every snapshot change made an event)
    try: st = json.load(gzip.open(os.path.join(DIR, 'state.json.gz'), 'rt'))
    except Exception: return {}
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
        for e in sorted(L, key=lambda e: e['t1'], reverse=True):
            if 'skl' not in e and e.get('dsk'):
                e['skl'] = [[cat.get(k), lv.get(k, 0) - d, lv.get(k, 0)] for k, d in e['dsk'].items()]
            for k, d in (e.get('dsk') or {}).items(): lv[k] = lv.get(k, 0) - d
    return st
STATE = rebuild()
# usable: no hidden change (wings, pet, titles owned, theostones, skins); skill changes only with known levels and categories
clean = [e for e in ev if (not e['dsk'] or (e.get('skl') and all(x[0] in CATS for x in e['skl']))) and not e['wing'] and not e['dpet'] and not e['dtowned']
         and not e.get('gstone') and not e.get('dskins') and (e['df'] or e['dg'] or e.get('dexceed') or e.get('dsk'))]
def skills_explained(e):     # equipping/removing a stigma changes CP with no level change (and the 5th stigma slot of 25 Nov 2026 will do it a lot): leave those out
    d = e.get('dskc') or {}
    if not d: return True     # changes recorded before 23 Nov carry no skill totals
    sk = collections.Counter()
    for c, b, a in e.get('skl') or []: sk[c] += a - b
    return all(d.get(c, 0) == sk.get(c, 0) for c in CATS) and not d.get('DpOff')
clean = [e for e in clean if skills_explained(e)]
SINCE = int(os.environ.get('CP_SINCE') or 0)             # epoch seconds: use only changes after it (e.g. a patch that changed the formula)
clean = [e for e in clean if e['t0'] >= SINCE]
published = json.load(open(OUT)) if os.path.exists(OUT) else {}
PUB_T = (published.get('data_to') or calendar.timegm(time.strptime(published['updated'], '%Y-%m-%dT%H:%MZ'))) if published.get('version', 1) >= 2 else 0
MIN_NEW = 400                                            # measured weights are refitted only after this many new usable changes (~1 day)
n_new = sum(e['t1'] > PUB_T for e in clean)
if PUB_T and n_new < MIN_NEW and not os.environ.get('CP_FORCE'):
    sys.exit(print(f"fit: {n_new} new usable changes since the published weights ({published['updated']}), waiting for {MIN_NEW}"))

def feats(e):
    r = collections.Counter(); gp = collections.Counter()
    for g, d in e['dg'].items():
        for k, v in GODEFF.get(g, {}).items(): gp[k] += v * d
    for s in FLATS:
        P = (e['p0'].get(s + '%', 0) + e['f0'].get(s + '%', 0)) / 100
        dP = (e['df'].get(s + '%', 0) + gp.get(s + '%', 0)) / 100
        F, dF = e['f0'].get(s, 0), e['df'].get(s, 0)
        a = dF * (1 + P + dP) + F * dP
        if a: r['F:' + s] += a
        if dP: r['B:' + s] += dP * 100
    for k, v in e['df'].items():
        if k in MUL or (k.endswith('%') and k[:-1] in MUL) or k.startswith('set:') or k in GODEFF or k == 'ItemLevel' or k.endswith(']'): continue
        r['S:' + k] += v
    for k, v in gp.items():
        if k.endswith('%') and k[:-1] in MUL: continue
        r['S:' + k] += v
    for g, d in e['dg'].items():
        if g in GODEFF and d: r['G:' + g] += d
    for c, b, a in e.get('skl') or []:
        lo, hi, s = (b, a, 1) if a > b else (a, b, -1)
        for L in range(lo + 1, hi + 1): r[band(c, L)[0]] += s
    if e.get('dexceed'): r['exceed'] += e['dexceed']
    for k, v in e['df'].items():
        if k.startswith('set:'): r['set'] += v
    return {k: v for k, v in r.items() if v}

Fs = [feats(e) for e in clean]
y = np.array([e['cp1'] - e['cp0'] for e in clean], float)
groups = np.array([e['h'] for e in clean])
cnt = collections.Counter(k for f in Fs for k in f)
names = sorted(k for k, n in cnt.items() if n >= 5)
print('events', len(ev), 'usable', len(clean), 'features', len(names), flush=True)
if len(clean) < 300 or not names: sys.exit(print('fit: not enough events yet, the published weights stay'))
ix = {n: i for i, n in enumerate(names)}
X = np.zeros((len(Fs), len(names)))
for i, f in enumerate(Fs):
    for k, v in f.items():
        if k in ix: X[i, ix[k]] = v
keep = np.abs(X).sum(1) > 0; X, y, groups = X[keep], y[keep], groups[keep]
used = [e for e, k in zip(clean, keep) if k]
t1 = np.array([e['t1'] for e in used])

# ---------- prior (fixed) and published model as feature vectors ----------
P0 = json.load(open(PRIOR_FILE)) if os.path.exists(PRIOR_FILE) else {'weights': {}}
def vec(Wj, prior=False):
    """feature vector of a weights file (v1 provisional or v2 measured); prior=True fills the skill levels with skill_prior()"""
    ww, sk, base = Wj.get('weights', {}), Wj.get('skills', {}), Wj.get('base', {})
    out = np.zeros(len(names))
    for n, i in ix.items():
        kind, _, rest = n.partition(':')
        if kind in ('F', 'S', 'G'): out[i] = (ww.get(rest) or {}).get('w', 0)
        elif kind == 'B': out[i] = (ww.get(rest) or {}).get('w', 0) * base.get(rest, 0) / 100
        elif kind == 'L' and prior: out[i] = skill_prior(rest.split(':')[0], int(rest.split(':')[1].split('-')[0]))
        elif n == 'exceed': out[i] = (ww.get('exceed') or {}).get('w', 200 if prior else 0)
        elif n == 'set': out[i] = (ww.get('set') or {}).get('w', 0)
    return out
prior = vec(P0, prior=True)
def skill_total(Wj, c, L):          # CP of one skill at level L under a weights file: v2 table per level, v1 linear + thresholds
    m = (Wj.get('skills') or {}).get(c) or {}
    if 'lv' in m: return sum(m['lv'].get(str(min(l, LMAX)), 0) for l in range(1, L + 1))
    return m.get('lin', 0) * min(L, 20) + m.get('over', 0) * max(L - 20, 0) + sum(v for t, v in (m.get('at') or {}).items() if L >= int(t))
def predict_file(Wj):               # a published file's own prediction for every used change (its skill table exactly, not through the bands)
    sk = np.array([sum(skill_total(Wj, c, a) - skill_total(Wj, c, b) for c, b, a in e.get('skl') or []) for e in used], float)
    return X @ vec(Wj) + sk

def fit_nn(Xm, yy, b0, lam, iters=40):       # Huber + ridge toward b0 + every weight >= 0
    # ridge scale = typical size of the feature when it changes (not its spread over all events): a rarely seen stat or level
    # is held near the prior per event as strongly as a common one, so a handful of events can't move it far
    nz = (Xm != 0).sum(0); sc = np.sqrt((Xm ** 2).sum(0) / np.maximum(nz, 1)); sc[nz == 0] = 1e3
    b = np.clip(b0, 0, None)
    for _ in range(iters):
        r = yy - Xm @ b; s = 1.4826 * np.median(np.abs(r)) or 1.0; c = 1.345 * s
        sw = np.sqrt(np.where(np.abs(r) <= c, 1, c / np.maximum(np.abs(r), 1e-9)))
        A = np.vstack([Xm * sw[:, None], np.sqrt(lam) * np.diag(sc)]); z = np.concatenate([yy * sw, np.sqrt(lam) * sc * b0])
        nb = lsq_linear(A, z, bounds=(0, np.inf), method='bvls').x
        if np.max(np.abs(nb - b)) < 1e-3: return nb
        b = nb
    return b
def folds(k=5):
    H = np.array(sorted(set(groups))); rng = np.random.default_rng(3); rng.shuffle(H)
    part = {h: i % k for i, h in enumerate(H)}
    f = np.array([part[g] for g in groups])
    return [(np.where(f != j)[0], np.where(f == j)[0]) for j in range(k)]
FOLDS = folds()
def score(err, yy):                 # median / p75 of the miss in CP, share of changes missed by <= 20% (or <= 100 CP)
    a = np.abs(err)
    return {'median': round(float(np.median(a)), 1), 'p75': round(float(np.percentile(a, 75)), 1),
            'ok20': round(float(np.mean(a <= np.maximum(100, .2 * np.abs(yy)))), 3), 'n': int(len(a))}
def cv_pred(lam):                   # every change predicted by weights fitted WITHOUT its character
    pred = np.zeros(len(y))
    for tr, te in FOLDS: pred[te] = X[te] @ fit_nn(X[tr], y[tr], prior, lam)
    return pred
best = None
for lam in tuple(float(x) for x in os.environ.get('CP_LAMS', '0.1,0.3,1').split(',')):
    pr = cv_pred(lam); s = score(y - pr, y); print('lambda', lam, s, flush=True)
    if not best or s['median'] < best[1]['median']: best = (lam, s, pr)
lam, cvs, cvp = best
baseline = score(y, y)
# quality gate, always on changes the published weights never saw: provisional weights (v1, guessed) on every change,
# measured weights (v2) only on the changes recorded after they were made; the new weights on the same changes, cross-validated
sel = t1 > PUB_T
if published and sel.sum():
    pub, mine = score(y[sel] - predict_file(published)[sel], y[sel]), score(y[sel] - cvp[sel], y[sel])
else: pub, mine = baseline, cvs
print('baseline (predict 0)', baseline, '| published', pub, '| new on the same changes', mine, '| new, all', cvs, flush=True)
if not (mine['median'] < (.95 if not PUB_T else 1) * pub['median'] and cvs['median'] < .7 * baseline['median']):
    sys.exit(print('fit: the new weights are not better than the published ones on changes they did not see: nothing written'))

b = fit_nn(X, y, prior, lam)
rng = np.random.default_rng(7); H = np.array(sorted(set(groups))); gi = {h: np.where(groups == h)[0] for h in H}
boot = []
for _ in range(60):                                   # uncertainty: refit on characters drawn with replacement
    rows = np.concatenate([gi[h] for h in rng.choice(H, len(H))]); boot.append(fit_nn(X[rows], y[rows], prior, lam, iters=25))
boot = np.array(boot); lo, hi = np.percentile(boot, 5, 0), np.percentile(boot, 95, 0)
n_used = (np.abs(X) > 0).sum(0)

# ---------- output (v2) ----------
src = lambda i: 'misura' if n_used[i] >= 20 else 'stima'
weights = {}
for k, v in (P0.get('weights') or {}).items():          # stats never seen changing keep the prior value
    if k.startswith('skill_') or k in MUL.values(): continue   # '+x% Attack' etc. follow from Attack's weight and the stat total ('typical')
    weights[k] = {'w': v['w'], 'n': 0, 'src': 'stima'}
base = {}
for n, i in ix.items():
    kind, _, rest = n.partition(':')
    if kind in ('F', 'S', 'G'): weights[rest] = {'w': round(float(b[i]), 3), 'n': int(n_used[i]), 'src': src(i), 'lo': round(float(lo[i]), 3), 'hi': round(float(hi[i]), 3)}
    if n in ('exceed', 'set'): weights[n] = {'w': round(float(b[i]), 1), 'n': int(n_used[i]), 'src': src(i), 'lo': round(float(lo[i]), 1), 'hi': round(float(hi[i]), 1)}
for n, i in ix.items():
    kind, _, s = n.partition(':')
    if kind == 'B' and weights.get(s, {}).get('w', 0) > 0 and lo[i] > 0:      # hidden base only where it is clearly there
        base[s] = round(float(b[i]) * 100 / weights[s]['w'])
lvn = collections.Counter()                          # changes that crossed each level
for e in used:
    for c, b0, a0 in e.get('skl') or []:
        for L in range(min(a0, b0) + 1, max(a0, b0) + 1): lvn[(c, L)] += 1
skills = {}
for c in CATS:
    lv = {}
    for L in range(1, LMAX + 1):
        i = ix.get(band(c, L)[0])
        lv[str(L)] = round(float(b[i])) if i is not None else skill_prior(c, L)
    skills[c] = {'lv': lv, 'bands': SKILL_BANDS[c], 'n': {str(L): lvn[(c, L)] for L in range(1, LMAX + 1) if lvn[(c, L)]},
                 'src': {str(L): ('misura' if (ix.get(band(c, L)[0]) is not None and n_used[ix[band(c, L)[0]]] >= 20) else 'stima') for L in range(1, LMAX + 1)}}
# typical values for tools that don't read the whole character (Alberto's /roll and /consiglio): '+1%' of a multiplied stat and one base/divine point
f_tot = collections.defaultdict(list)
for s in (STATE or {}).values():
    for k in FLATS: f_tot[k].append((s.get('f') or {}).get(k, 0) + base.get(k, 0))
med = {k: float(np.median(v)) for k, v in f_tot.items() if v}
typical = {}
for k in FLATS:
    if weights.get(k, {}).get('w') and med.get(k): typical[MUL[k]] = round(weights[k]['w'] * med[k] / 100, 1)
for g, eff in GODEFF.items():
    v = weights.get(g, {}).get('w', 0)
    for ek, per in eff.items():
        v += typical.get(ek, 0) * per if ek.endswith('%') and ek[:-1] in MUL else weights.get(ek, {}).get('w', 0) * per
    typical[g] = round(v, 1)
out = {'version': 2, 'updated': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'data_to': int(t1.max()), 'provisional': False, 'events': int(len(y)), 'mul': MUL,
       'cv': {'new': cvs, 'baseline': baseline, 'lambda': lam, 'published_before': pub, 'new_same': mine},
       'span': [time.strftime('%Y-%m-%d', time.gmtime(min(e['t0'] for e in used))), time.strftime('%Y-%m-%d', time.gmtime(max(e['t1'] for e in used)))],
       'method': "Misurati sui cambi reali di ~2.000 personaggi di livello 45 seguiti ogni 2 ore: statistica finale = (piatta + base nascosta) x (1 + %), ogni punto di statistica "
                 "base/divina = +0,1% delle statistiche che elenca; abilità con un valore per livello (fasce + i livelli che sbloccano un effetto); superamento per livello. "
                 "Huber + ridge verso una stima fissa, nessun peso negativo; pubblicati solo se sbagliano meno dei precedenti su personaggi esclusi dal calcolo.",
       'weights': weights, 'base': base, 'skills': skills, 'typical': typical}
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
json.dump(out, open(OUT, 'w'), indent=1, ensure_ascii=False)
print(json.dumps({k: out[k] for k in ('updated', 'events', 'cv', 'base')}, ensure_ascii=False))
for k in ('atk', 'crit', 'acc', 'def', 'hp', 'pen', 'exceed', 'weapon damage boost%', 'pve damage boost%', 'combat speed%'):
    if k in weights: print(f'{k:24s} {weights[k]}')
for c in CATS: print(c, skills[c]['lv'])
