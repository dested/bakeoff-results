const { T, D, monoVariants } = require('./lib.js');
for (const id of process.argv.slice(2)) {
  let best = null;
  for (const [name, o] of monoVariants(id)) for (const s of [1, 2, 3, 4, 5]) { const r = T.play(s, o); if (!best || r.wave > best.r.wave) best = { r, name, s, o }; }
  const hist = []; let prev = 20;
  T.play(best.s, best.o, { onWave: (w, S) => { const c = {}; S.leaks.forEach(l => { c[l.type] = (c[l.type] || 0) + 1; }); hist.push(w + ':' + (prev - S.lives) + (Object.keys(c).length ? JSON.stringify(c) : '') + ' n' + S.towers.length); prev = S.lives; } });
  console.log(id, best.name, 's' + best.s, 'wave', best.r.wave, '\n  ', hist.slice(6).join('\n   '));
}
