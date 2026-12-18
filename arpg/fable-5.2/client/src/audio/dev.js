// Audio measurement harness: renders every voice offline (same synthesis code) and reports levels,
// then drives the live engine with fake events and meters the master output. Console lines start with [audio].
import { createMixer } from './core.js';
import { S } from './sounds.js';
import { initAudio, sfx, levelOf } from './index.js';
import { createState } from '../state.js';

const out = document.getElementById('out');
const log = (s) => { console.log('[audio] ' + s); if (out) out.textContent += s + '\n'; };
const db = (v) => (v > 0 ? (20 * Math.log10(v)).toFixed(1) : '-inf');
function stats(buf) {
  let pk = 0, sum = 0, n = 0, nan = 0, zc = 0, prev = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) { const v = d[i]; if (v !== v) { nan++; continue; } const a = Math.abs(v); if (a > pk) pk = a; sum += v * v; n++; if (ch === 0 && ((v >= 0) !== (prev >= 0))) zc++; prev = v; } }
  return { pk, rms: Math.sqrt(sum / Math.max(1, n)), nan, zcr: zc / (buf.length / buf.sampleRate) / 2 };
}
async function one(name) {
  const s = S[name], sr = 44100, ctx = new OfflineAudioContext(2, Math.ceil(sr * (s.len + 0.7)), sr);
  const A = createMixer(ctx, { bare: true, offline: true, seed: 7, reverb: 0 });
  s.fn(A, A.sfxBus, 0.02, { dur: 0.9 });
  return stats(await ctx.startRendering());
}
async function fightMix() {
  const sr = 44100, ctx = new OfflineAudioContext(2, sr * 20, sr), A = createMixer(ctx, { master: 1.1, offline: true, seed: 3 });
  A.sfxVol.gain.value = 0.8; A.sfxBus.gain.value = 1.0; const sr2 = ctx.createGain(); sr2.gain.value = 0.1; A.sfxBus.connect(sr2); sr2.connect(A.rev);
  const r = A.rnd, pool = ['sk_cleave', 'sk_cleave', 'sk_bolt', 'sk_loose', 'sk_bash', 'sk_flare', 'sk_volley', 'm_growl', 'm_bite', 'm_snarl', 'm_spit'];
  for (let t = 0.2; t < 19; t += 0.22 + r() * 0.3) {
    const P = (n, at, o) => { const g = ctx.createGain(); g.gain.value = (0.5 + r() * 0.5) * levelOf(n); g.connect(A.sfxBus); S[n].fn(A, g, at, o); };
    P(pool[(r() * pool.length) | 0], t, { dur: 0.8 });
    if (r() < 0.8) P(r() < 0.2 ? 'hit_crit' : 'hit_flesh', t + 0.15, {});
    if (r() < 0.12) P('die_med', t + 0.2, {});
    if (r() < 0.05) P('aoe_quake', t + 0.3, {});
  }
  return stats(await ctx.startRendering());
}
(async () => {
  let bad = 0; const peaks = {};
  const quick = location.search.includes('quick');
  for (const name of quick ? [] : Object.keys(S)) {
    try { const st = await one(name); peaks[name] = +st.pk.toFixed(4); const flag = st.nan || st.pk > 1 || st.pk < 0.01 ? '  <-- CHECK' : ''; if (flag) bad++; log(`${name.padEnd(16)} len ${S[name].len.toFixed(2)} peak ${st.pk.toFixed(3)} (${db(st.pk)} dB) rms ${db(st.rms)} dB zcr ${st.zcr.toFixed(0)} Hz -> calibrated peak ${(st.pk * levelOf(name)).toFixed(3)}${st.nan ? ' NaN!' : ''}${flag}`); }
    catch (e) { bad++; log(`${name} THREW ${e && e.message}`); }
  }
  try { const m = await fightMix(); log(`FIGHT MIX 20s through master: peak ${db(m.pk)} dB rms ${db(m.rms)} dB nan ${m.nan}`); } catch (e) { log('fight mix THREW ' + e.message); bad++; }
  // live engine smoke test
  const G = createState(); G.myId = 1; G.joined = true; G.zone = 1;
  G.me = { id: 1, k: 'p', x: 10, y: 10, hp: 20, mhp: 100, st: 0, moving: true };
  G.entities.set(1, G.me); G.entities.set(2, { id: 2, k: 'm', t: 'husk', x: 13, y: 9, hp: 10, mhp: 10, st: 0, el: 0 });
  G.entities.set(3, { id: 3, k: 'm', t: 'suneater', x: 14, y: 14, hp: 100, mhp: 100, st: 0, el: 3 });
  G.entities.set(4, { id: 4, k: 'l', x: 11, y: 11, it: { rar: 3 } });
  const au = initAudio(G); const ctx = au.ctx;
  for (let i = 0; i < 40 && ctx.state !== 'running'; i++) await new Promise((r) => setTimeout(r, 100));
  log('live context state: ' + ctx.state + ' sr ' + ctx.sampleRate);
  if (ctx.state === 'running') {
    const an = ctx.createAnalyser(); an.fftSize = 2048; au.A.comp.connect(an); const buf = new Float32Array(2048);
    const meter = async (label, ms) => { let pk = 0, sum = 0, n = 0; const end = performance.now() + ms; while (performance.now() < end) { an.getFloatTimeDomainData(buf); for (const v of buf) { pk = Math.max(pk, Math.abs(v)); sum += v * v; n++; } await new Promise((r) => setTimeout(r, 40)); } log(`${label}: peak ${db(pk)} dB rms ${db(Math.sqrt(sum / n))} dB (pre-limiter)`); };
    await meter('LIVE music+ambience (fields, 6s)', 6000);
    const evs = [['cast', 1, 'cleave', 0, 0, 0, 0.5], ['matk', 2, 'melee', 0, 0, 0, 0.5], ['hit', 2, 12, 1, 1], ['hit', 1, 30, 0, 2], ['hit', 1, 5, 8, 1], ['hit', 2, 3, 4, 1], ['hit', 2, 3, 2, 1], ['die', 2, 1],
      ['proj', 9, 'thorn', 12, 12, 1, 0, 1, 2, 0], ['pend', 9, 12, 12, 1], ['aoe', 'sunfall', 12, 12, 3, 0.4, 0, 0], ['aoe', 'slam', 12, 12, 3, 0.4, 0, 1], ['cone', 'bosscleave', 12, 12, 0, 1, 4, 0.3, 1], ['line', 'bosslance', 1, 1, 9, 9, 1, 0.3, 1],
      ['tp', 2, 1, 1, 2, 2], ['lvl', 1, 5], ['buff', 1, 'critnext', 3], ['drop', 4, 10, 10], ['pick', 4, 1], ['rez', 1], ['boss', 'phase', 2], ['boss', 'eclipse', 6, 1], ['boss', 'eclipse_end'], ['way', 'bridge', 1], ['matk', 3, 'eclipse', 0, 0, 0, 1], ['bogus', 1], null];
    for (const ev of evs) G.emit('ev', ev);
    for (const sk of ['bolt', 'flare', 'step', 'hearth', 'sunfall', 'lance', 'loose', 'volley', 'tumble', 'snare', 'mark', 'barrage', 'bash', 'charge', 'rally', 'quake', 'whirl']) G.emit('localcast', sk, 0, 0, 0, 0.5);
    for (const n of ['click', 'open', 'close', 'equip', 'sell', 'buy', 'error', 'coins', 'drop', 'invite', 'whisper', 'heartbeat', 'nonsense']) G.emit('uisound', n);
    G.emit('sys', 'x', 'warn'); G.emit('dead'); G.emit('zone', 3); G.zone = 3;
    await meter('LIVE event storm + boss music (5s)', 5000);
    G.emit('ev', ['boss', 'dead']); G.entities.delete(3);
    await meter('LIVE boss dead resolve (4s)', 4000);
    log('voices tracked ' + au.voices.length + ', sfx ok ' + sfx('ui_click', { pri: 1 }));
  }
  log('DONE bad=' + bad);
})();
