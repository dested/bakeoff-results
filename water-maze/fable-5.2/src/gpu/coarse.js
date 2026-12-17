// Compiles a sparse LDL^T factorisation for a small graph into flat operation lists for coarse.wgsl.
// Nodes are eliminated in parallel rounds: each round takes an independent set of the lowest-degree nodes,
// so a tree-shaped maze with hundreds of cells needs only about a dozen rounds.

export function compileCoarse(M, N, linked /* (a, b) => boolean */, used /* cell => boolean */) {
  const cells = [];
  const adj = new Map();
  for (let c = 0; c < M * N; c++) if (used(c)) { cells.push(c); adj.set(c, new Set()); }
  for (const c of cells) {
    if ((c % M) + 1 < M && adj.has(c + 1) && linked(c, c + 1)) { adj.get(c).add(c + 1); adj.get(c + 1).add(c); }
    if (c + M < M * N && adj.has(c + M) && linked(c, c + M)) { adj.get(c).add(c + M); adj.get(c + M).add(c); }
  }

  const order = [];            // order[k] = cell
  const rank = new Map();      // cell -> k
  const later = [];            // later[k] = cells adjacent to node k when it is eliminated
  const levelStart = [0];
  const left = new Set(cells);
  while (left.size) {
    let min = Infinity;
    for (const c of left) min = Math.min(min, adj.get(c).size);
    const limit = Math.max(2, min);
    const blocked = new Set();
    const round = [];
    const cand = [...left].filter((c) => adj.get(c).size <= limit).sort((a, b) => adj.get(a).size - adj.get(b).size);
    for (const c of cand) {
      if (blocked.has(c)) continue;
      round.push(c);
      blocked.add(c);
      for (const n of adj.get(c)) blocked.add(n);
    }
    for (const c of round) { rank.set(c, order.length); order.push(c); later.push([...adj.get(c)]); left.delete(c); }
    for (const c of round) {
      const nb = [...adj.get(c)];
      for (const a of nb) { adj.get(a).delete(c); for (const b of nb) if (a !== b) adj.get(a).add(b); }
    }
    levelStart.push(order.length);
  }

  const n = order.length, levels = levelStart.length - 1;
  const idx = new Map();       // "hi,lo" -> value slot
  const key = (a, b) => (a > b ? a * n + b : b * n + a);
  const init = [];
  for (let k = 0; k < n; k++) { idx.set(k * n + k, k); init.push(((order[k] << 2) | 2) >>> 0); }
  for (let k = 0; k < n; k++) for (const c of later[k]) {
    const r = rank.get(c);
    const kk = key(r, k);
    if (idx.has(kk)) continue;
    idx.set(kk, init.length);
    const a = order[k], b = c, lo = Math.min(a, b), hi = Math.max(a, b);
    const isEdge = (hi === lo + 1 && (lo % M) + 1 < M && linked(lo, hi)) ? 0 : (hi === lo + M && linked(lo, hi)) ? 1 : -1;
    init.push(isEdge < 0 ? 0xffffffff : ((lo << 2) | isEdge) >>> 0);
  }

  const targets = [], ops = [], targetStart = [0];
  for (let l = 0; l < levels; l++) {
    const by = new Map();
    for (let k = levelStart[l]; k < levelStart[l + 1]; k++) {
      const nb = later[k].map((c) => rank.get(c));
      for (let a = 0; a < nb.length; a++) for (let b = 0; b <= a; b++) {
        const dst = idx.get(key(nb[a], nb[b]));
        if (!by.has(dst)) by.set(dst, []);
        by.get(dst).push(idx.get(key(nb[a], k)), idx.get(key(nb[b], k)), k);
      }
    }
    for (const [dst, list] of by) { targets.push(dst, ops.length / 3, (ops.length + list.length) / 3); for (const v of list) ops.push(v); }
    targetStart.push(targets.length / 3);
  }

  const lower = Array.from({ length: n }, () => []), upper = Array.from({ length: n }, () => []);
  for (let k = 0; k < n; k++) for (const c of later[k]) {
    const r = rank.get(c), v = idx.get(key(r, k));
    upper[k].push(v, r); lower[r].push(v, k);
  }
  const flat = (lists) => { const ptr = [0], d = []; for (const l of lists) { for (const v of l) d.push(v); ptr.push(d.length / 2); } return [ptr, d]; };
  const [lp, ld] = flat(lower), [up, ud] = flat(upper);

  const prog = new Array(16).fill(0);
  const put = (slot, arr) => { prog[slot] = prog.length; for (const v of arr) prog.push(v); if (!arr.length) prog.push(0); };
  put(0, init); put(1, levelStart); put(2, targetStart); put(3, targets); put(4, ops); put(5, order);
  put(6, lp); put(7, up); put(8, ld); put(9, ud);
  return { n, nnz: init.length, levels, prog: new Uint32Array(prog), ops: ops.length / 3 };
}
