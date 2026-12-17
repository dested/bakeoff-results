// Copies the game into dist/. No dependencies, no bundler: the sources are plain browser scripts.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'src'), { recursive: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const copy = (f) => fs.copyFileSync(path.join(root, f), path.join(out, f));
for (const f of ['index.html', 'style.css', 'win.json', 'lazy.json']) if (fs.existsSync(path.join(root, f))) copy(f);
for (const f of fs.readdirSync(path.join(root, 'src'))) if (f.endsWith('.js')) { cp.execFileSync(process.execPath, ['--check', path.join(root, 'src', f)]); copy('src/' + f); }
for (const f of fs.readdirSync(path.join(root, 'assets'))) copy('assets/' + f);
// sanity: the two scripts do what they claim, using the same engine the browser runs
const Sim = require(path.join(root, 'src', 'sim.js'));
for (const f of ['win.json', 'lazy.json']) {
  const p = path.join(root, f); if (!fs.existsSync(p)) { console.log('note: ' + f + ' missing'); continue; }
  const r = Sim.play(1, JSON.parse(fs.readFileSync(p, 'utf8')));
  console.log(f.padEnd(10), 'seed 1 ->', JSON.stringify({ wave: r.wave, lives: r.lives, won: r.won }));
}
// The film (?film=1) shows the last wave of win.json. Waves 1-29 are played out here, on the same engine, so the
// page can open on the wave-30 market at once instead of freezing for a few seconds while it replays the night.
// film.js falls back to doing this in the browser if the file is missing or does not match.
{
  const p = path.join(root, 'win.json');
  if (fs.existsSync(p)) {
    const text = fs.readFileSync(p, 'utf8'), orders = JSON.parse(text), FROM = 30;
    const S = Sim.create(1), by = Sim.bucket(orders);
    const hist = {}; // what slipped through on the way, so the end card can account for every lantern
    for (let w = 1; w < FROM && S.phase === 'build'; w++) {
      for (const o of by[w]) Sim.order(S, o); Sim.startWave(S); Sim.runWave(S);
      for (const l of S.leaks) { const h = hist[l.code] || (hist[l.code] = { n: 0, lives: 0, type: l.type, text: l.text, wave: w }); h.n++; h.lives += l.lives; h.type = l.type; h.text = l.text; h.wave = w; }
    }
    if (S.phase === 'build') {
      const state = JSON.stringify(S);
      // when does the final wave's climax come? (the film paces itself by it)
      const C = Sim.clone(S); for (const o of by[FROM]) Sim.order(C, o); Sim.startWave(C);
      let n = 0, king = -1, had = false;
      while (C.phase === 'wave' && n < 60 * 900) { Sim.tick(C); n++; const k = C.enemies.some(e => Sim.D.ENEMIES[e.type].boss); if (k) had = true; else if (had && king < 0) king = n / 60; }
      let h = 0; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
      fs.writeFileSync(path.join(out, 'film.json'), JSON.stringify({ from: FROM, seed: 1, ordersHash: h, climax: king > 0 ? king : n / 60, end: n / 60, boss: king > 0, hist, state: JSON.parse(state) }));
      console.log('film.json   wave ' + FROM + ' market, ' + S.towers.length + ' stalls, ' + S.lives + ' lanterns; climax at ' + (king > 0 ? king : n / 60).toFixed(0) + 's of ' + (n / 60).toFixed(0) + 's');
    }
  }
}
console.log('built dist/');
