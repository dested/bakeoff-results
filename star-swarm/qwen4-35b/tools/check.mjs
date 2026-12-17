import { playMatch } from "./simtest.js";

for (const m of ["rng", "maps", "sim", "ai", "particles", "render", "render2d", "fx", "audio", "game"]) {
  await import(new URL(`../js/${m}.js`, import.meta.url).href);
}

const r = playMatch(4242, ["hard", "random"]);
if (r.winner !== 0) throw new Error("smoke test: hard should beat random on seed 4242");
console.log(`check ok: smoke match winner=p${r.winner} in ${r.seconds.toFixed(1)}s`);