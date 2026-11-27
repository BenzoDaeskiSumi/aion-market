/* © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. Copia, riuso o modifica vietati senza permesso scritto: vedi LICENSE. */
/* Board Daevanion: the optimiser (FYD's engine, used with the author's permission, unchanged).
   Pure functions on the board graph: buildModel(data) -> nodes with costs/effects/neighbours; optimize(model, opts) picks, per point pool
   (main = Nezekan..Triniel, ariel, azphel), the connected set of nodes from the Start with the most value for the points (greedy cheapest-path
   growth + local search that drops weak branches and regrows, 120 random restarts); takeOrder() = the order to take them in game.
   Loaded on daevanion.html and by js/fyd-worker.js (so the page stays responsive while it runs). */
const FYDCore = (() => {
"use strict";
const MAIN="main",ARIEL="ariel",AZPHEL="azphel";
function poolOf(boardName) {
  const n = boardName.toLowerCase();
  if (n === "ariel") return ARIEL;
  if (n === "azphel") return AZPHEL;
  return MAIN;
}

// "Attack Bonus +3; Critical Hit +5" -> [{k:"Attack Bonus",v:3,pct:false}, ...]
function parseEffects(s) {
  if (!s) return [];
  return s.split(";").map(t => t.trim()).filter(Boolean).map(t => {
    const m = t.match(/^(.*?)\s*([+-]\d+(?:\.\d+)?)(%?)$/);
    if (!m) return { k: t, v: 1, pct: false };
    return { k: m[1].trim(), v: parseFloat(m[2]), pct: m[3] === "%" };
  });
}

// Normalise the into a node graph.
function buildModel(data) {
  const L = data.labels;
  const boards = data.boards.map((b, bi) => {
    const nodes = b.n.map((a, i) => {
      const [row, col, cost, type, ni, ei, open] = a;
      const eff = parseEffects(L[ei]);
      const isSkill = type === 3;
      return {
        id: b.id + ":" + row + ":" + col, bi, i, row, col, cost, type, open: !!open,
        name: L[ni] || "", effects: eff,
        skill: isSkill ? (eff[0] ? eff[0].k : (L[ni] || "").replace(/^Skill Level Up - /, "")) : null,
        // Legend skill nodes are active skills, Rare are passives (verified on Gladiator boards)
        skillKind: isSkill ? (cost >= 3 ? "active" : "passive") : null,
      };
    });
    const at = {};
    nodes.forEach(n => (at[n.row + "," + n.col] = n));
    nodes.forEach(n => {
      n.adj = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dr, dc]) => at[(n.row + dr) + "," + (n.col + dc)])
        .filter(Boolean).map(m => m.i);
    });
    const start = nodes.find(n => n.type === 1);
    if (start) start.open = true; // the start is always taken
    return { id: b.id, name: b.name, pool: poolOf(b.name), unlocked: !!b.open, nodes, start: start ? start.i : -1 };
  });
  // catalogue of stat keys and skills
  const stats = {}, skills = {};
  for (const b of boards) for (const n of b.nodes) {
    if (n.type === 3) {
      const s = (skills[n.skill] = skills[n.skill] || { name: n.skill, kind: n.skillKind, nodes: 0, open: 0, pools: new Set() });
      s.nodes++; if (n.open) s.open++; s.pools.add(b.pool);
    } else if (n.type === 2) {
      for (const e of n.effects) {
        const st = (stats[e.k] = stats[e.k] || { key: e.k, pct: e.pct, unit: Infinity, total: 0, open: 0, nodes: 0, pools: new Set() });
        st.unit = Math.min(st.unit, Math.abs(e.v) || 1);
        st.total += e.v; st.nodes++; if (n.open) st.open += e.v; st.pools.add(b.pool);
      }
    }
  }
  for (const s of Object.values(stats)) s.pools = [...s.pools];
  for (const s of Object.values(skills)) s.pools = [...s.pools];
  return { ch: data.ch, boards, stats, skills };
}

function nodeValue(n, model, w) {
  if (n.type === 3) return (w.skills[n.skill] || 0);
  if (n.type !== 2) return 0;
  let v = 0;
  for (const e of n.effects) {
    const st = model.stats[e.k];
    v += (w.stats[e.k] || 0) * (e.v / (st ? st.unit : 1));
  }
  return v;
}

// Solve every pool with HiGHS. Connectivity is enforced by row generation:
// solve, find chosen groups cut off from the START, add "this group needs one of its border nodes", repeat.
// opts: {budgets:{main,ariel,azphel}, keep, weights, caps:{skills:{name:max}, stats:{key:maxNodes}}, pools, allowLocked, timeLimit}
function takeOrder(model, bi, selected, weights, alreadyOpen) {
  const B = model.boards[bi];
  const taken = new Set([B.start]);
  if (alreadyOpen) B.nodes.forEach(n => { if (n.open) taken.add(n.i); });
  const order = [];
  const want = B.nodes.filter(n => selected[n.i] && !taken.has(n.i)).length;
  // value of a node includes the best value reachable through it (look-ahead) so bridges are not starved
  const val = B.nodes.map(n => nodeValue(n, model, weights));
  while (order.length < want) {
    let best = null, bestScore = -Infinity;
    for (const n of B.nodes) {
      if (!selected[n.i] || taken.has(n.i)) continue;
      if (!n.adj.some(a => taken.has(a))) continue;
      // look-ahead: max value of selected, untaken neighbours
      const ahead = Math.max(0, ...n.adj.filter(a => selected[a] && !taken.has(a)).map(a => val[a] / B.nodes[a].cost));
      const score = val[n.i] / n.cost + 0.5 * ahead;
      if (score > bestScore) { bestScore = score; best = n; }
    }
    if (!best) break; // unreachable (should not happen)
    taken.add(best.i);
    order.push(best.i);
  }
  return order;
}

function isConnected(B, selected) {
  const seen = new Set([B.start]);
  const st = [B.start];
  while (st.length) {
    const i = st.pop();
    for (const a of B.nodes[i].adj) if (selected[a] && !seen.has(a)) { seen.add(a); st.push(a); }
  }
  return B.nodes.every(n => !selected[n.i] || seen.has(n.i));
}

// Totals of stats and skill levels for a selection (array per board of booleans).
function totals(model, selections) {
  const stats = {}, skills = {}, spent = { main: 0, ariel: 0, azphel: 0 };
  model.boards.forEach((B, bi) => {
    const sel = selections[bi];
    if (!sel) return;
    B.nodes.forEach(n => {
      if (!sel[n.i] || n.type === 1) return;
      spent[B.pool] += n.cost;
      if (n.type === 3) skills[n.skill] = (skills[n.skill] || 0) + 1;
      else for (const e of n.effects) stats[e.k] = (stats[e.k] || 0) + e.v;
    });
  });
  return { stats, skills, spent };
}

const EPS = 1e-4;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function optimizePool(model, pool, opts) {
  const bIdx = model.boards.map((b, i) => (b.pool === pool && b.start >= 0 ? i : -1)).filter(i => i >= 0);
  const budget = opts.budgets[pool] || 0;
  const caps = opts.caps || {};
  const W = opts.weights;
  const allowed = bi => model.boards[bi].unlocked || opts.allowLocked;
  const val = {}, cost = {}, capK = {};
  for (const bi of bIdx) {
    const B = model.boards[bi];
    val[bi] = B.nodes.map(n => (n.type === 1 ? 0 : nodeValue(n, model, W) - EPS * n.cost));
    cost[bi] = B.nodes.map(n => (n.type === 1 ? 0 : n.cost));
    capK[bi] = B.nodes.map(n => {
      const ks = [];
      if (n.type === 3 && caps.skills && caps.skills[n.skill] != null) ks.push("k:" + n.skill);
      if (n.type === 2 && caps.stats) for (const e of n.effects) if (caps.stats[e.k] != null) ks.push("s:" + e.k);
      return ks;
    });
  }
  const capMax = k => (k[0] === "k" ? caps.skills[k.slice(2)] : caps.stats[k.slice(2)]);
  const locked = (bi, i) => model.boards[bi].nodes[i].type === 1 || (opts.keep && model.boards[bi].nodes[i].open);

  // ---- state helpers
  const fresh = () => {
    const sel = {};
    for (const bi of bIdx) sel[bi] = model.boards[bi].nodes.map((n, i) => locked(bi, i));
    return sel;
  };
  const clone = sel => { const c = {}; for (const bi of bIdx) c[bi] = sel[bi].slice(); return c; };
  const stats = sel => {
    let v = 0, c = 0; const use = {};
    for (const bi of bIdx) sel[bi].forEach((on, i) => { if (!on) return; v += val[bi][i]; c += cost[bi][i]; for (const k of capK[bi][i]) use[k] = (use[k] || 0) + 1; });
    return { v, c, use };
  };

  // ---- greedy: repeatedly add the cheapest path to the node whose path has the best value per point
  function grow(sel) {
    let { c, use } = stats(sel);
    for (;;) {
      let best = null, bestR = 0;
      for (const bi of bIdx) {
        if (!allowed(bi)) continue;
        const B = model.boards[bi], s = sel[bi], N = B.nodes.length;
        // Dijkstra on node costs from the current tree, avoiding nodes whose cap is full
        const dist = new Float64Array(N).fill(Infinity), gain = new Float64Array(N), prev = new Int32Array(N).fill(-1);
        const pq = [];
        s.forEach((on, i) => { if (on) { dist[i] = 0; pq.push(i); } });
        const done = new Uint8Array(N);
        while (pq.length) {
          let bk = 0; for (let k = 1; k < pq.length; k++) if (dist[pq[k]] < dist[pq[bk]]) bk = k;
          const u = pq[bk]; pq[bk] = pq[pq.length - 1]; pq.pop();
          if (done[u]) continue; done[u] = 1;
          for (const a of B.nodes[u].adj) {
            if (s[a] || done[a]) continue;
            if (capK[bi][a].some(k => (use[k] || 0) + 1 > capMax(k))) continue;
            const nd = dist[u] + cost[bi][a];
            if (nd > budget - c) continue;
            // tie-break on value collected along the way
            const ng = gain[u] + val[bi][a];
            if (nd < dist[a] - 1e-9 || (Math.abs(nd - dist[a]) < 1e-9 && ng > gain[a])) { dist[a] = nd; gain[a] = ng; prev[a] = u; pq.push(a); }
          }
        }
        for (let t = 0; t < N; t++) {
          if (s[t] || dist[t] === Infinity || dist[t] === 0) continue;
          if (val[bi][t] <= 0) continue;
          // path caps: count capped nodes on the path
          let okCap = true; const extra = {};
          for (let w = t; !s[w]; w = prev[w]) for (const k of capK[bi][w]) { extra[k] = (extra[k] || 0) + 1; if ((use[k] || 0) + extra[k] > capMax(k)) okCap = false; }
          if (!okCap) continue;
          const r = gain[t] / dist[t];
          if (r > bestR + 1e-12) { bestR = r; best = { bi, t, prev, dist: dist[t] }; }
        }
      }
      if (!best) break;
      const s = sel[best.bi];
      for (let w = best.t; !s[w]; w = best.prev[w]) { s[w] = true; for (const k of capK[best.bi][w]) use[k] = (use[k] || 0) + 1; }
      c += best.dist;
    }
    return sel;
  }

  // branch hanging under node i (i plus everything that loses its link to START without i)
  function branch(sel, bi, i) {
    const B = model.boards[bi], s = sel[bi];
    s[i] = false;
    const reach = new Uint8Array(B.nodes.length); reach[B.start] = 1; const q = [B.start];
    for (let k = 0; k < q.length; k++) for (const a of B.nodes[q[k]].adj) if (s[a] && !reach[a]) { reach[a] = 1; q.push(a); }
    s[i] = true;
    const R = [i];
    s.forEach((on, j) => { if (on && j !== i && !reach[j]) R.push(j); });
    return R;
  }

  function removable(sel) {
    const out = [];
    for (const bi of bIdx) sel[bi].forEach((on, i) => {
      if (!on || locked(bi, i)) return;
      const R = branch(sel, bi, i);
      if (R.some(j => locked(bi, j))) return;
      let lost = 0, freed = 0; for (const j of R) { lost += val[bi][j]; freed += cost[bi][j]; }
      out.push({ bi, R, lost, freed, ratio: lost / freed });
    });
    return out.sort((a, b) => a.ratio - b.ratio);
  }

  // ---- local search: drop a weak branch, regrow, keep if better
  function improve(sel, maxTries) {
    let cur = stats(sel).v, tries = 0, improved = true;
    while (improved && tries < maxTries) {
      improved = false;
      const cands = removable(sel).slice(0, opts.candidates ?? 40);
      for (const cand of cands) {
        if (++tries > maxTries) break;
        const t = clone(sel);
        for (const j of cand.R) t[cand.bi][j] = false;
        grow(t);
        const v = stats(t).v;
        if (v > cur + 1e-9) { sel = t; cur = v; improved = true; break; }
      }
    }
    return sel;
  }

  const rand = rng(opts.seed ?? 12345);
  let best = improve(grow(fresh()), opts.maxTries ?? 1500);
  let bestV = stats(best).v;
  const restarts = opts.restarts ?? 120;
  for (let r = 0; r < restarts; r++) {
    // perturb: drop a few random branches (bigger kicks later), then regrow and polish
    const t = clone(best);
    const kicks = 1 + Math.floor(rand() * (2 + r / 5));
    for (let k = 0; k < kicks; k++) {
      const cands = removable(t);
      if (!cands.length) break;
      const c = cands[Math.floor(rand() * Math.min(cands.length, 25))];
      for (const j of c.R) t[c.bi][j] = false;
    }
    const s2 = improve(grow(t), opts.maxTries ?? 1500);
    const v2 = stats(s2).v;
    if (v2 > bestV + 1e-9) { best = s2; bestV = v2; }
  }
  const out = {};
  for (const bi of bIdx) out[bi] = best[bi];
  return { sel: out, value: bestV, bIdx };
}

function optimize(model, opts) {
  const boards = model.boards.map(() => null), value = {};
  for (const pool of opts.pools || ["main", "ariel", "azphel"]) {
    if (!model.boards.some(b => b.pool === pool)) continue;
    const r = optimizePool(model, pool, opts);
    for (const bi of r.bIdx) boards[bi] = r.sel[bi];
    value[pool] = r.value;
  }
  return { boards, value };
}
return {buildModel, optimize, totals, isConnected, takeOrder, nodeValue};
})();
