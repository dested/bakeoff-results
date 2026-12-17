// Scripted match used by the audio tests (offline render + live stress run).
// calm 0-20 s -> growing battle 20-40 s -> heavy battle 40-52 s -> elimination + win (or lose).
// step(t, dt, audio) is called once per simulated frame and feeds audio.update()/audio.event().

function rng(seed) { // deterministic, independent of the audio engine's own RNG
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));

export function makeScenario({ ending = 'win', seed = 1, burst = true, duration = 60 } = {}) {
  const R = rng(seed);
  let nextLaunch = 0, nextCap = 6, nextLost = 25, nextLvl = 24, nextUi = 2, burstDone = false, elimDone = false, endDone = false, startDone = false;
  const pickN = () => Math.max(1, Math.round(Math.exp(R() * Math.log(400))));
  const ev = (a, n, d) => a.event(n, d);
  function state(t) {
    let kr, tension, units;
    if (t < 20) { kr = R() < 0.15 ? R() * 3 : 0; tension = lerp(0.05, 0.14, t / 20); units = lerp(400, 1800, t / 20); }
    else if (t < 40) { const p = (t - 20) / 20; kr = lerp(3, 350, p * p) * (0.6 + 0.8 * R()); tension = lerp(0.15, 0.65, p); units = lerp(1800, 6500, p); }
    else if (t < 52) { kr = (700 + 800 * R()) * (R() < 0.05 ? 1.5 : 1); tension = lerp(0.85, 0.95, (t - 40) / 12); units = 9000; }
    else { const p = (t - 52) / 4; kr = lerp(300, 0, p) * R(); tension = lerp(0.6, 0.05, p); units = lerp(5000, 1500, p); }
    return { kr, tension, units, bx: Math.sin(t * 0.37) * 0.8, sides: 4, alive: t < 52 ? 3 : 1 };
  }
  return function step(t, dt, a) {
    const s = state(t);
    a.update({ dt, units: s.units, killRate: s.kr, battleX: s.bx, tension: s.tension, sides: s.sides, alive: s.alive, mine: true });
    if (!startDone) { startDone = true; ev(a, 'start'); }
    const x = () => R() * 2 - 1, o = () => (R() * 6) | 0, l = () => 1 + ((R() * 4) | 0);
    if (t >= nextUi) { const k = ['select', 'send', 'error', 'fraction'][(R() * 4) | 0]; ev(a, 'ui', { kind: k, step: (R() * 4) | 0 }); nextUi = t + 0.8 + R() * 3; }
    const phase = t < 20 ? 0 : t < 40 ? 1 : 2;
    if (t >= nextLaunch && t < 54) { ev(a, 'launch', { owner: o(), n: pickN(), x: x() }); nextLaunch = t + [1.8, 0.45, 0.12][phase] * (0.5 + R()); }
    if (t >= nextCap && t < 53) { ev(a, 'capture', { owner: o(), x: x(), level: l(), mine: R() < 0.4 }); nextCap = t + [7, 3, 1.1][phase] * (0.5 + R()); }
    if (t >= nextLost && t < 53) { ev(a, 'lost', { owner: o(), x: x() }); nextLost = t + 4 + R() * 3; }
    if (t >= nextLvl && t < 53) { ev(a, 'levelup', { owner: o(), x: x(), level: l() }); nextLvl = t + 2.5 + R() * 3; }
    if (burst && !burstDone && t >= 45) { // 120 events inside one frame: must not spike loudness/CPU
      burstDone = true;
      for (let i = 0; i < 70; i++) ev(a, 'launch', { owner: o(), n: pickN(), x: x() });
      for (let i = 0; i < 20; i++) ev(a, 'capture', { owner: o(), x: x(), level: l(), mine: i % 3 === 0 });
      for (let i = 0; i < 15; i++) ev(a, 'lost', { owner: o(), x: x() });
      for (let i = 0; i < 15; i++) ev(a, 'levelup', { owner: o(), x: x(), level: l() });
    }
    if (!elimDone && t >= 52) { elimDone = true; ev(a, 'eliminated', { owner: 3, x: -0.3 }); }
    if (!endDone && t >= 54) { endDone = true; ev(a, ending); }
  };
}
