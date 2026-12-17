// Sculpts every model and packs them into one binary file the game loads.
import fs from 'node:fs';
import { UNICORNS, sculptUnicorn, sculptHorn } from '../src/sculpt/unicorn.js';

// hi: for computers. lo: the same toys with lighter unicorns, for iPads and phones.
export async function bake(hi, lo) {
  const models = {}; let t0 = Date.now(); const herd = (cell) => { for (const [n, spec] of Object.entries(UNICORNS)) { const u = sculptUnicorn(spec, cell); models['uni:' + n] = { mesh: u.sculpt.build(), extra: { joints: u.joints, meta: u.meta }, skin: true }; } };
  models.horn = { mesh: sculptHorn().build() };
  const { PROPS } = await import('../src/sculpt/props.js');
  for (const [n, make] of Object.entries(PROPS)) { const r = make(); const sc = r.sculpt ?? r; models[n] = { mesh: sc.build(), extra: r.extra }; }
  herd(0.023); pack(models, hi, t0); t0 = Date.now(); herd(0.029); pack(models, lo, t0);
}

function pack(models, out, t0) {
  const chunks = [], head = {}; let off = 0;
  const put = (arr) => { const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); chunks.push(b); const at = off; off += b.length; return at; };
  let tris = 0;
  for (const [n, { mesh: m, extra, skin }] of Object.entries(models)) {
    const N = m.position.length / 3; tris += m.index.length / 3;
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const v = m.position[i * 3 + k]; mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); }
    const P = new Uint16Array(N * 3), Q = new Int8Array(N * 4), C = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 3; k++) {
        P[i * 3 + k] = Math.round((m.position[i * 3 + k] - mn[k]) / (mx[k] - mn[k] || 1) * 65535);
        Q[i * 4 + k] = Math.round(m.normal[i * 3 + k] * 127); C[i * 4 + k] = Math.round(Math.min(1, Math.max(0, m.color[i * 3 + k])) * 255);
      }
      C[i * 4 + 3] = Math.round(m.ao[i] * 255);
    }
    const h = { n: N, t: m.index.length, mn, mx, P: put(P), N: put(Q), C: put(C), I: put(m.index), i32: m.index instanceof Uint32Array, anchors: m.anchors, ...extra };
    if (skin) {
      const W = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { let s = 0; for (let k = 1; k < 4; k++) { W[i * 4 + k] = Math.round(m.skinWeight[i * 4 + k] * 255); s += W[i * 4 + k]; } W[i * 4] = 255 - s; }
      h.S = put(m.skinIndex); h.W = put(W);
    }
    head[n] = h;
  }
  const j = Buffer.from(JSON.stringify(head)); const pre = Buffer.alloc(8); pre.writeUInt32LE(j.length, 0); const jp = Buffer.alloc((4 - j.length % 4) % 4, 32);
  pre.writeUInt32LE(8 + j.length + jp.length, 4);
  fs.writeFileSync(out, Buffer.concat([pre, j, jp, ...chunks]));
  console.log(`sculpted ${Object.keys(models).length} models, ${tris} triangles, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB in ${Date.now() - t0} ms`);
}
