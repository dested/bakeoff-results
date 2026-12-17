// node build.mjs [names...]  ->  writes src/assets/models.bin (all models) ; with names: only those, to $OUT
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MODELS } from './models.mjs';
import { surfaceNets, decimate, polish, ao, audit, dropHidden } from './mesh.mjs';
const here = dirname(fileURLToPath(import.meta.url));

function bake(name) {
  const t0 = performance.now(), m = MODELS[name](), M = [9, 9, 9];
  const mask = (x, y, z, lod = 0) => { M[0] = M[1] = M[2] = 9; m.mask(x, y, z, M, lod); return M; };
  const raw = dropHidden(surfaceNets(m.f, m.h || 0.0115));
  const near = (d, w) => { d = Math.abs(d) / w; return d > 2 ? 0 : Math.exp(-d * d); };
  // masks with small features attract vertices
  const [wa, wg, wi] = m.imp || [5, 7, 40];
  const imp = (x, y, z) => { mask(x, y, z); return wa * near(M[0], 0.02) + wg * near(M[1], 0.02) + wi * near(M[2], 0.022); };
  const tHi = m.hi || 4800, tLo = m.lo || 900;
  const rawTris = raw.F.length / 3, levels = decimate(raw, m.shard ? [tHi] : [tHi, tLo], imp, m.lambda || 0.021);
  const occ = m.f, out = { name, rawTris, dropped: raw.dropped, lods: [] };
  let T = null;
  levels.forEach((lv, li) => {
    const p = polish(m.f, lv, li ? { iters: 3, comp: 0.75, maxc: 0.02, relax: 0.3 } : { iters: 5 });
    const n = p.P.length / 3, A = ao(occ, p.S, p.N, p.F, li || m.shard ? 1 : 2), info = audit(p);
    const pos = new Float32Array(n * 3), nrm = new Int8Array(n * 4), paint = new Uint8Array(n * 4), w = li || m.shard ? 0.085 : 0.05;
    const b = [9, 9, 9, -9, -9, -9];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p.P[i * 3 + k]); b[k + 3] = Math.max(b[k + 3], p.P[i * 3 + k]); }
    if (!T) T = { b };
    const H = T.b[4] - T.b[1], s = m.shard ? 1 / Math.max(T.b[3] - T.b[0], T.b[5] - T.b[2]) : 1 / H, sy = m.shard ? s : 1 / (b[4] - b[1]);
    const c = m.shard ? [(T.b[0] + T.b[3]) / 2, (T.b[1] + T.b[4]) / 2, (T.b[2] + T.b[5]) / 2] : [m.center?.[0] || 0, b[1], m.center?.[2] || 0];
    const yo = m.hang ? -1 : 0;
    let R = 0, base = 0;
    for (let i = 0; i < n; i++) {
      const x = (p.P[i * 3] - c[0]) * s, y = (p.P[i * 3 + 1] - c[1]) * sy + yo, z = (p.P[i * 3 + 2] - c[2]) * s;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const r = Math.sqrt(x * x + z * z); R = Math.max(R, r); if (y < yo + 0.03) base = Math.max(base, r);
      for (let k = 0; k < 3; k++) nrm[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, p.N[i * 3 + k])) * 127);
      mask(p.S[i * 3], p.S[i * 3 + 1], p.S[i * 3 + 2], li);
      paint[i * 4] = Math.round(A[i] ** (m.aoGamma || 1) * 255);
      for (let k = 0; k < 3; k++) paint[i * 4 + 1 + k] = Math.round(255 * Math.max(0, Math.min(1, 0.5 - M[k] / (2 * w))));
    }
    if (!li) { out.height = m.shard ? (T.b[4] - T.b[1]) * s : 1; out.radius = m.R ? m.R * s : R; out.base = m.shard ? R : m.base ? m.base * s : base; }
    out.lods.push({ pos, nrm, paint, idx: Uint16Array.from(p.F), info, b });
  });
  out.ms = performance.now() - t0;
  return out;
}

if (!isMainThread) {
  parentPort.on('message', (name) => { if (!name) process.exit(0); parentPort.postMessage(bake(name)); });
} else {
  const t0 = performance.now(), only = process.argv.slice(2), names = only.length ? only : Object.keys(MODELS);
  const OUT = process.env.OUT || join(here, '../../src/assets/models.bin');
  const order = [...names].sort((a, b) => ['bull', 'cup_stack', 'dancer', 'koi', 'elephant', 'cat'].indexOf(b) - ['bull', 'cup_stack', 'dancer', 'koi', 'elephant', 'cat'].indexOf(a));
  const res = {};
  await Promise.all(Array.from({ length: Math.min(3, names.length) }, () => new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url)); const next = () => w.postMessage(order.length ? order.shift() : null);
    w.on('message', (r) => { res[r.name] = r; next(); }); w.on('exit', ok); w.on('error', no); next();
  })));
  const head = { models: {} }, chunks = []; let off = 0;
  const add = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = off; chunks.push(b); off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return o; };
  const rnd = (x) => Math.round(x * 1e4) / 1e4;
  for (const n of names) {
    const r = res[n], L = r.lods.map((l) => ({ verts: l.pos.length / 3, tris: l.idx.length / 3, pos: add(l.pos), nrm: add(l.nrm), paint: add(l.paint), idx: add(l.idx) }));
    head.models[n] = { hi: L[0], lo: L[1] || L[0], height: rnd(r.height), radius: rnd(r.radius), base: rnd(r.base) };
    const i = r.lods.map((l) => `${l.idx.length / 3}t ${l.info.bad ? 'BAD' + l.info.bad : 'ok'} parts=${l.info.parts} vol=${l.info.vol.toFixed(3)}`).join(' | ');
    console.log(`${n.padEnd(11)} raw ${r.rawTris} -${r.dropped} -> ${i}  R=${rnd(r.radius)} base=${rnd(r.base)} x[${rnd(r.lods[0].b[0])},${rnd(r.lods[0].b[3])}] y[${rnd(r.lods[0].b[1])},${rnd(r.lods[0].b[4])}] z[${rnd(r.lods[0].b[2])},${rnd(r.lods[0].b[5])}] ${Math.round(r.ms)}ms`);
  }
  let js = JSON.stringify(head); while ((Buffer.byteLength(js) + 4) % 4) js += ' ';
  const h = Buffer.alloc(4); h.writeUInt32LE(Buffer.byteLength(js));
  mkdirSync(dirname(OUT), { recursive: true }); const buf = Buffer.concat([h, Buffer.from(js), ...chunks]); writeFileSync(OUT, buf);
  console.log(`${OUT} ${(buf.length / 1024).toFixed(0)} KB, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
