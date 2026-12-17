// node sculpt/bake.mjs --out dist/models.bin [--only name,name]   (names may end in *)
import { writeFileSync } from 'node:fs';
import { slim, pack } from './pack.mjs';
import { props } from './props.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const out = arg('--out') || 'dist/models.bin', only = arg('--only')?.split(',');
let all = { ...props };
try { const u = await import('./unicorn.mjs'); all = { ...all, ...u.parts }; } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
const want = Object.keys(all).filter((n) => !only || only.some((o) => o === n || (o.endsWith('*') && n.startsWith(o.slice(0, -1)))));
const done = {}, t0 = Date.now(); let tris = 0;
for (const n of want) {
  const t = Date.now(), s = all[n](), raw = s.mesh ? s.mesh() : s, m = await slim(raw, s.tris || 4000);
  done[n] = m; tris += m.I.length / 3;
  if (only || process.argv.includes('-v')) console.log(n.padEnd(18), 'tris', raw.I.length / 3, '->', m.I.length / 3, 'verts', m.P.length / 3, Date.now() - t, 'ms');
}
const bin = pack(done); writeFileSync(out, bin);
console.log(`sculpted ${want.length} models, ${tris} triangles, ${(bin.length / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
