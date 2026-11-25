/* © 2026 BenzoDaeskiSumi — Aion 2 Market, bot Mauro, Alberto, Gettulio, Ciro. Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
// Gear grades and reroll advice (25 Nov 2026, the user asked: advice built on what the best players wear). COPY of aion2italia.com's js/meta.js
// (branch italia-site): edit that one and regenerate this file (CLAUDE.md 'Gear grades'), the two must stay identical. Data: data/meta.json (scripts/cp/meta.py, weekly) = what the strongest Korean players of each class carry on each slot,
// turned into shares for GLOBAL items (Korean slots that roll other stats: a must-have global items have there takes its share from another slot).
//  * Every soul-bind line of a piece is a stat or a class skill. Value of a stat line = share of those players who carry it on that slot x roll / highest roll
//    any item of that slot can have; of a skill line = share x level / highest level.
//  * Score of a piece (0-100) = its lines against the best possible piece of the slot (its line count filled with the most-carried stats and skills, at the top).
//  * Grade: cut-offs measured on EU players (meta.grades): BiS, S+, S, A, B, C, else D.
//  * Reroll: a line becomes a skill with chance meta.qskill, else a stat of the item's pool (chance %); never one the piece already has on another line;
//    value uniform in its range. You keep the better one, so a try adds E[max(0, new - old)].
export const GEAR = (() => {
  const WEAPON = new Set(['Staff', 'Orb', 'Mace', 'Bow', 'Greatsword', 'Dagger', 'Spellbook', 'Longsword', 'Polearm', 'Cannon', 'Harp', 'Gun', 'Knuckle']);
  const group = (cat) => { const c = String(cat || '').replace(/\(.*?\)/g, '').trim(); return WEAPON.has(c) ? 'weapon' : c.toLowerCase(); };
  const num = (v) => { const x = parseFloat(String(v ?? '').replace(/[+,%\s]/g, '')); return Number.isFinite(x) ? x : 0; };
  const ORDER = ['BiS', 'S+', 'S', 'A', 'B', 'C'];

  // what scoring a piece of this class and category needs; null when we have no data for it
  function frame(M, cls, cat) {
    const grp = group(cat), sh = M?.lines?.[cls]?.[grp] || {}, ssh = M?.skills?.[cls]?.[grp] || {}, mx = M?.max?.[grp] || {};
    const n = M?.nlines?.[grp] || 0;
    const vals = [...Object.entries(sh).filter(([k]) => mx[k]).map(([, v]) => v), ...Object.values(ssh)].sort((a, b) => b - a);
    const best = vals.slice(0, n).reduce((a, b) => a + b, 0);
    return best > 0 ? {grp, sh, ssh, mx, smx: M?.smax?.[grp] || 1, n, best} : null;
  }
  // line: {kind: 'stat', name, value} | {kind: 'skill', name, level}
  const value = (F, l) => (l.kind === 'skill' ? (F.ssh[l.name] || 0) * Math.min(1, num(l.level) / F.smx)
    : F.mx[l.name] ? (F.sh[l.name] || 0) * Math.min(1, num(l.value) / F.mx[l.name]) : 0);
  const pts = (F, x) => 100 * x / F.best;
  const score = (F, lines) => Math.min(100, pts(F, lines.reduce((a, l) => a + value(F, l), 0)));
  function grade(M, s) { const g = M?.grades || {}; for (const k of ORDER) if (g[k] != null && s >= g[k]) return k; return 'D'; }
  const cut = (M, k) => M?.grades?.[k];
  // the five most-carried lines of the slot (what to aim for), stats and skills together
  const top = (F, k = 8) => [...Object.entries(F.sh).filter(([n]) => F.mx[n]).map(([name, share]) => ({kind: 'stat', name, share})),
    ...Object.entries(F.ssh).map(([name, share]) => ({kind: 'skill', name, share}))].sort((a, b) => b.share - a.share).slice(0, k);
  // the ideal piece of the slot (score 100): its line count filled with the most-carried lines, stats at the slot's highest roll, skills at the top level.
  // have = names on the piece now -> each line gets on: true/false (like kisk's 'Yours has x of these n')
  const ideal = (M, F, have = []) => { const H = new Set(have); return top(F, F.n).map((x) => ({...x, top: x.kind === 'skill' ? F.smx : F.mx[x.name],
    pct: x.kind === 'stat' && (M?.pct || []).includes(x.name), on: H.has(x.name)})); };

  // E[max(0, k v - c)] and P(k v >= t) for v uniform in [a, b]
  function above(k, a, b, c) {
    if (k <= 0) return 0;
    if (b <= a) return Math.max(0, k * a - c);
    const v0 = Math.max(a, c / k);
    return v0 >= b ? 0 : (k / 2 * (b * b - v0 * v0) - c * (b - v0)) / (b - a);
  }
  function chance(k, a, b, t) {
    if (k <= 0) return 0;
    if (b <= a) return k * a >= t ? 1 : 0;
    return Math.max(0, Math.min(1, (b - t / k) / (b - a)));
  }
  // what one reroll of line i can give: [{kind, name, p (chance per try), k (value per unit), a, b}]
  function outcomes(M, F, lines, i, pool, cls) {
    const other = new Set(lines.filter((_, j) => j !== i).map((l) => l.name));
    const st = (pool?.pool || []).filter((r) => r[4] > 0 && !other.has(r[0]));
    const sk = pool?.skills?.[cls] ? (pool.skills[cls].list || []).filter(([, n]) => !other.has(n)) : [];
    const q = !st.length ? (sk.length ? 1 : 0) : !sk.length ? 0 : (M?.qskill ?? .25);
    const zs = st.reduce((a, r) => a + r[4], 0) || 1, lv = pool?.skills?.[cls]?.max || 1;
    return [...st.map((r) => ({kind: 'stat', name: r[0], p: (1 - q) * r[4] / zs, k: (F.sh[r[0]] || 0) / (F.mx[r[0]] || Infinity), a: r[1], b: r[2]})),
      ...sk.map(([, n]) => ({kind: 'skill', name: n, p: q / sk.length, k: (F.ssh[n] || 0) / F.smx, a: 1, b: Math.min(lv, F.smx)}))];
  }
  // the advice for one piece. lines = its soul-bind lines now; pool = data/rolls.json item (null = cannot reroll); goal = score to reach (e.g. the S+ cut-off)
  function plan(M, F, lines, pool, cls, goal) {
    const now = lines.map((l) => value(F, l)), total = now.reduce((a, b) => a + b, 0), s = Math.min(100, pts(F, total));
    const out = {score: s, grade: grade(M, s), rows: [], first: null, gain: 0, best: s, tries: null, reach: true};
    if (!pool || !(pool.pool?.length || pool.skills?.[cls])) return out;
    const O = lines.map((_, i) => outcomes(M, F, lines, i, pool, cls));
    out.rows = lines.map((l, i) => {
      const gain = O[i].reduce((a, x) => a + x.p * (x.kind === 'skill' ? Math.max(0, x.k * x.b - now[i]) : above(x.k, x.a, x.b, now[i])), 0);
      const better = O[i].map((x) => ({kind: x.kind, name: x.name, p: x.p, top: x.k * x.b})).filter((x) => x.top > now[i] + 1e-9).sort((a, b) => b.top - a.top);
      const hi = better[0]?.top || 0;
      return {i, now: pts(F, now[i]), gain: pts(F, gain),
        targets: (() => { const t = better.filter((x) => x.top >= hi * .5).map((x) => ({...x, top: pts(F, x.top), tier: x.top >= hi * .8 ? 1 : 2}));
          return [...t.filter((x) => x.tier === 1).slice(0, 4), ...t.filter((x) => x.tier === 2).slice(0, 2)]; })()};
    });
    const f = out.rows.slice().sort((a, b) => b.gain - a.gain)[0];
    if (f && f.gain > .05) { out.first = f.i; out.gain = f.gain; }
    // the highest this item can reach: its line count filled with the best stats of its pool (top roll) and class skills (top level)
    const all = O.length ? O[0].concat(O.slice(1).flat()) : outcomes(M, F, [], 0, pool, cls);
    const bestOf = new Map(); for (const x of all) bestOf.set(x.name, Math.max(bestOf.get(x.name) || 0, x.k * x.b));
    const n = Math.max(pool.n || 0, lines.length);
    out.best = Math.max(s, Math.min(100, pts(F, [...bestOf.values()].sort((a, b) => b - a).slice(0, n).reduce((a, b) => a + b, 0))));
    // expected tries to reach the goal: per line a target value (reroll until a result reaches it: 1 / chance tries). Greedy on the marginal cost:
    // each step raises one line's target (a line can be raised again), the move with the most value per extra expected try, until the goal is met.
    if (goal != null && goal > s) {
      if (out.best + 1e-9 < goal) { out.reach = false; return out; }
      const L = O.map((o, i) => {          // per line: reachable targets above the current value with their chance, best value first
        const lv = new Set();
        for (const x of o) for (const q of (x.kind === 'skill' ? [1] : [.25, .5, .75, .9, 1])) lv.add(x.k * (x.a + q * (x.b - x.a)));
        return [...lv].filter((t) => t > now[i] + 1e-12).map((t) => ({t, p: o.reduce((a, x) => a + x.p * (x.kind === 'skill' ? (x.k * x.b >= t ? 1 : 0) : chance(x.k, x.a, x.b, t)), 0)}))
          .filter((x) => x.p > 0);
      });
      const at = now.slice(), cost = now.map(() => 0);
      let need = goal / 100 * F.best - total;
      for (let step = 0; need > 1e-9 && step < 40; step++) {
        let pick = null;
        L.forEach((opts, i) => {
          for (const o of opts) {
            if (o.t <= at[i] + 1e-12) continue;
            const extra = 1 / o.p - cost[i], eff = Math.min(o.t - at[i], need) / Math.max(extra, 1e-6);
            if (!pick || eff > pick.eff) pick = {i, o, eff};
          }
        });
        if (!pick) break;
        need -= pick.o.t - at[pick.i]; at[pick.i] = pick.o.t; cost[pick.i] = 1 / pick.o.p;
      }
      if (need > 1e-9) out.reach = false;
      else out.tries = cost.reduce((a, b) => a + b, 0);
    }
    return out;
  }
  return {group, frame, value, score, grade, cut, top, ideal, plan, ORDER};
})();
