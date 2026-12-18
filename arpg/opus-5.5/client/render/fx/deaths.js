// Material-specific monster deaths (death_<kind>), material hit sparks (hitSpark kinds), loot_pop and step_dust.
// All coordinates are GAME space: (x, y) on the ground, h = height. Uses only the shared pools (quads, decals, solids).
import { SPR } from './textures.js';
import { TAU, rand, pick, COL, RARITY_COL } from './util.js';

const { cos, sin, min, max, floor, hypot } = Math;

// size factor from the model radius passed by the game (p.r), relative to the kind's usual radius
const kOf = (p, base) => min(1.9, max(0.7, (p.r ?? base) / base));

function ringSprite(fx, x, y, h, size, grow, c, int = 2, life = 0.3, alpha = 1) {
  fx.burst(true, 1, { x, y, h, spr: SPR.ring, size, grow, col: c, int, alpha, life, rot: 0, fin: 0.01, fout: 0.15 });
}

// pooled ground decal that pops in, holds, then fades; released automatically
function splat(fx, o, dur, pop = 0.12, delay = 0) {
  const it = fx.decal(o);
  const R = o.r ?? 1, A = o.alpha ?? 1, heat = o.heat ?? 0;
  it.u.uAlpha.value = 0;
  it.u.uFill.value = heat;
  it.mesh.visible = delay <= 0;
  fx.anim(dur + delay, (k, t) => {
    const tt = t - delay;
    if (tt < 0) return;
    it.mesh.visible = true;
    const u = tt / dur;
    it.u.uAlpha.value = A * (u < 0.04 ? u / 0.04 : u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1);
    if (pop > 0) { const e = min(1, tt / pop); it.mesh.scale.set(R * (0.5 + 0.5 * (1 - (1 - e) ** 3)), 1, R * (0.5 + 0.5 * (1 - (1 - e) ** 3))); }
    if (heat > 0) it.u.uFill.value = heat * max(0, 1 - u * 1.4);
  }, null, [it]);
  return it;
}

// ash / clay pile with a few glowing bits (scorch style, alpha blended)
function pile(fx, x, y, r, dur, c2, heat = 0.6, glow = COL.ember, alpha = 0.8) {
  return splat(fx, { x, y, r, h: 0.022, style: 8, color: glow, int: 0.8, color2: c2, int2: 1, add: 0, alpha, heat }, dur, 0.25);
}

// glowing chunks with real bounces (own tiny sim, drawn as immediate quads; no geometry)
function bouncers(fx, x, y, h, n, o = {}) {
  n = Math.round(n * fx.quality);
  if (n <= 0) return;
  const S = new Float32Array(n * 9); // x y h vx vy vh life size alive
  for (let i = 0; i < n; i++) {
    const an = o.dir !== undefined ? o.dir + rand(-1, 1) * (o.cone ?? 0.6) : Math.random() * TAU;
    const sp = rand(o.spd?.[0] ?? 1.5, o.spd?.[1] ?? 4);
    const j = i * 9, rj = o.r ?? 0.2;
    S[j] = x + rand(-rj, rj); S[j + 1] = y + rand(-rj, rj); S[j + 2] = h + rand(-0.15, 0.15);
    S[j + 3] = cos(an) * sp; S[j + 4] = sin(an) * sp; S[j + 5] = rand(o.up?.[0] ?? 3, o.up?.[1] ?? 6);
    S[j + 6] = rand(o.life?.[0] ?? 0.8, o.life?.[1] ?? 1.3); S[j + 7] = rand(o.size?.[0] ?? 0.12, o.size?.[1] ?? 0.2); S[j + 8] = 1;
  }
  const hot = o.hot ?? '#ffd27a', glow = o.glow ?? COL.ember, int = o.int ?? 2.6, g = o.grav ?? 16, rest = o.rest ?? 0.45;
  const dark = o.dark; // optional dark core colour (cooling cinder)
  fx.anim(o.dur ?? 1.4, (k, t, dt) => {
    for (let i = 0; i < n; i++) {
      const j = i * 9;
      if (S[j + 8] === 0) continue;
      const L = S[j + 6];
      if (t >= L) { S[j + 8] = 0; continue; }
      S[j + 5] -= g * dt;
      S[j] += S[j + 3] * dt; S[j + 1] += S[j + 4] * dt; S[j + 2] += S[j + 5] * dt;
      const sz = S[j + 7];
      if (S[j + 2] < sz * 0.4) {
        S[j + 2] = sz * 0.4;
        if (S[j + 5] < -1.2) {
          if (o.sparks !== false && S[j + 5] < -2.5) fx.burst(true, 2, { x: S[j], y: S[j + 1], h: S[j + 2], sph: [0.5, 1.5], up: [0.8, 2], grav: 9, life: [0.12, 0.25], size: 0.035, stretch: 0.03, col: hot, int: 2.5 });
          S[j + 5] = -S[j + 5] * rest;
        } else S[j + 5] = 0;
        S[j + 3] *= 0.6; S[j + 4] *= 0.6;
      }
      const u = t / L;
      const heat = (1 - u) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      const px = S[j], py = S[j + 1], ph = S[j + 2];
      if (dark) fx.q(false, px, py, ph, sz * 1.1, dark, 1, min(1, (1 - u) * 4), SPR.shard, t * 6 + i);
      fx.q(true, px, py, ph, sz * 3.2, glow, 0.45 * int * heat, 0.5 * heat, SPR.glow);
      fx.q(true, px, py, ph, sz, hot, int * heat * (0.4 + 0.6 * heat), heat, SPR.shard, t * 6 + i);
    }
  });
}

// torn silk / fibre strands: short ropes flung outward that flutter down (immediate segments)
function strands(fx, x, y, h0, h1, n, o = {}) {
  n = Math.round(n * fx.quality);
  if (n <= 0) return;
  const NODES = 4;
  const S = new Float32Array(n * NODES * 3), V = new Float32Array(n * 3), L = new Float32Array(n), T = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const an = Math.random() * TAU, hh = rand(h0, h1), rr = o.r ?? 0.35, sp = rand(o.spd?.[0] ?? 1.5, o.spd?.[1] ?? 3.2);
    L[i] = rand(o.len?.[0] ?? 0.45, o.len?.[1] ?? 0.8) / (NODES - 1);
    T[i] = rand(o.life?.[0] ?? 0.9, o.life?.[1] ?? 1.4);
    V[i * 3] = cos(an) * sp; V[i * 3 + 1] = sin(an) * sp; V[i * 3 + 2] = rand(o.up?.[0] ?? 0.5, o.up?.[1] ?? 2.5);
    for (let k = 0; k < NODES; k++) {
      const j = (i * NODES + k) * 3, d = rr - k * L[i] * 0.5;
      S[j] = x + cos(an) * d; S[j + 1] = y + sin(an) * d; S[j + 2] = hh - k * L[i] * 0.4;
    }
  }
  const c = o.col ?? '#e8e2d4', w = o.w ?? 0.035, glowC = o.glow;
  fx.anim(o.dur ?? 1.5, (k, t, dt) => {
    const drag = Math.exp(-2.6 * dt);
    for (let i = 0; i < n; i++) {
      const u = t / T[i];
      if (u >= 1) continue;
      const fa = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      const vi = i * 3;
      V[vi] *= drag; V[vi + 1] *= drag; V[vi + 2] = V[vi + 2] * drag - 3.2 * dt;
      const b = i * NODES * 3;
      S[b] += V[vi] * dt + sin(t * 7 + i) * 0.3 * dt; S[b + 1] += V[vi + 1] * dt + cos(t * 6 + i * 2) * 0.3 * dt; S[b + 2] = max(0.03, S[b + 2] + V[vi + 2] * dt);
      for (let k = 1; k < NODES; k++) {
        const j = b + k * 3, pj = j - 3;
        S[j + 2] -= 1.2 * dt; // sag
        let dx = S[j] - S[pj], dy = S[j + 1] - S[pj + 1], dh = S[j + 2] - S[pj + 2];
        const d = hypot(dx, dy, dh) || 1, f = L[i] / d;
        S[j] = S[pj] + dx * f; S[j + 1] = S[pj + 1] + dy * f; S[j + 2] = max(0.03, S[pj + 2] + dh * f);
        fx.sg(false, S[pj], S[pj + 1], S[pj + 2], S[j], S[j + 1], S[j + 2], w, c, 1, 0.85 * fa, SPR.glow);
        if (glowC) fx.sg(true, S[pj], S[pj + 1], S[pj + 2], S[j], S[j + 1], S[j + 2], w * 0.6, glowC, 0.9 * fa, fa, SPR.glow);
      }
    }
  });
}

// a crumble front sweeping down the body: flakes + puffs shed at a falling height
function crumble(fx, x, y, H, R, dur, rate, o) {
  let acc = 0, acc2 = 0;
  fx.anim(dur, (k, t, dt) => {
    const lvl = max(0.15, H * (1 - k * (0.6 + 0.4 * k)));
    acc += dt * rate;
    while (acc >= 1) {
      acc--;
      fx.burst(false, 1, { x, y, h: lvl, shape: 'disc', r: R, hr: [-0.12, 0.12], spr: SPR.flake, col: o.col, col2: o.col2, alpha: 1, size: o.size ?? [0.08, 0.16],
        spd: [0.3, 1.3], out: true, up: [-0.4, 0.8], grav: 6, drag: 1.4, spin: [2, 7], life: [0.8, 1.25], floor: true, fin: 0.02, fout: 0.6, wob: 1.5 });
    }
    acc2 += dt * rate * 0.22;
    while (acc2 >= 1) {
      acc2--;
      fx.smoke(x, y, lvl, 1, o.smoke, { shape: 'disc', r: R * 0.8, out: true, spd: [0.3, 1.0], up: [-0.7, -0.1], alpha: o.alpha ?? 0.42, size: o.puff ?? [0.45, 0.7], grow: 2.2, life: [0.9, 1.3], drag: 2, col2: o.smoke2 });
    }
  });
}

// the server emits 'fx b_death' in the same tick as the boss 'die' (-> death_matriarch, which also plays b_death):
// true if a b_death already started within 1s near (x, y), so the duplicate is skipped
export function bossDeathPlayed(fx, p) {
  const g = fx._bDeath, x = p.x ?? 0, y = p.y ?? 0;
  if (g && Math.abs(fx.time - g.t) < 1 && hypot(g.x - x, g.y - y) < 8) return true;
  fx._bDeath = { t: fx.time, x, y };
  return false;
}

// ================================================================ material hit sparks (hitSpark kinds)
// shared "the hit landed" punch: tinted core flash + short star glint (comparable to the phys hit)
function punch(fx, x, y, h, c, size = 1, int = 2.8) {
  fx.flash(x, y, h, size, c, int, 0.08);
  fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: size * 1.15, grow: 0.4, col: c, int: 2, life: 0.1, rot: [0, 0.8], fin: 0.01 });
}

export const MAT_HITS = {
  ash(fx, x, y, h) {
    punch(fx, x, y, h, '#fff0e0');
    fx.burst(false, 11, { x, y, h, spr: SPR.flake, col: ['#bab4aa', '#7a756e'], alpha: 1, sph: [2, 4.5], up: [0.5, 2.5], grav: 10, drag: 2, size: [0.12, 0.2], spin: [4, 10], life: [0.3, 0.45], fin: 0.02 });
    fx.smoke(x, y, h, 3, '#8a847c', { spd: [0.6, 1.4], up: [0, 0.5], alpha: 0.45, size: [0.4, 0.55], grow: 1.8, life: [0.3, 0.45] });
    fx.burst(true, 6, { x, y, h, sph: [1.5, 3.5], up: [0.5, 2], spr: SPR.dot, col: [COL.amber, COL.ember], int: 3, size: [0.05, 0.07], drag: 2, life: [0.25, 0.4], flick: 25 });
  },
  straw(fx, x, y, h) {
    punch(fx, x, y, h, '#fff0c8');
    fx.burst(false, 12, { x, y, h, spr: SPR.glow, col: ['#f0dc98', '#c8a858'], alpha: 1, sph: [3, 6], up: [0.5, 2.5], grav: 9, drag: 2.5, size: 0.09, stretch: 0.05, stmin: 0.24, life: [0.28, 0.42], fin: 0.02 });
    fx.smoke(x, y, h, 2, '#9a8a60', { spd: [0.5, 1.2], up: [0, 0.4], alpha: 0.4, size: [0.35, 0.5], grow: 1.8, life: [0.3, 0.45] });
    fx.sparks(x, y, h, 4, '#ffc060', { spd: [2, 5], up: [0.5, 2.5], life: [0.15, 0.3], col2: COL.ember, size: 0.05 });
  },
  feather(fx, x, y, h) {
    punch(fx, x, y, h, '#fff4ee');
    fx.burst(false, 6, { x, y, h, spr: SPR.feather, col: ['#24222c', '#46445a'], alpha: 1, size: [0.24, 0.34], sph: [1.5, 3], up: [0.5, 1.5], grav: 3, drag: 3, flap: 9, spin: [2, 5], life: [0.45, 0.6], fin: 0.02, fout: 0.5 });
    fx.burst(true, 3, { x, y, h, spr: SPR.feather, col: '#7a80a0', int: 0.8, alpha: 0.8, size: [0.22, 0.3], sph: [1.5, 3], up: [0.5, 1.5], grav: 3, drag: 3, flap: 9, spin: [2, 5], life: [0.35, 0.5], fin: 0.02 });
    fx.sparks(x, y, h, 5, '#ffffff', { spd: [2, 5], life: [0.1, 0.2], int: 2.4 });
  },
  slime(fx, x, y, h) {
    punch(fx, x, y, h, '#d8ffa0', 1, 2.6);
    fx.burst(false, 12, { x, y, h, sph: [2, 4.5], up: [1, 3], grav: 14, spr: SPR.glow, size: [0.11, 0.17], stretch: 0.03, col: ['#5a8a1e', '#94c440'], alpha: 1, life: [0.3, 0.45], floor: true, fin: 0.02 });
    fx.burst(true, 8, { x, y, h, sph: [2, 4], up: [1, 2.5], grav: 12, spr: SPR.dot, size: [0.06, 0.09], col: ['#d8ff90', COL.toxic], int: 2.6, life: [0.25, 0.4] });
    fx.burst(true, 1, { x, y, h, spr: SPR.bubble, size: 0.3, grow: 1.8, col: COL.toxic, int: 1.4, life: 0.3, rot: 0 });
  },
  stone(fx, x, y, h) {
    punch(fx, x, y, h, '#ffe2c0');
    fx.burst(false, 10, { x, y, h, spr: SPR.shard, col: ['#c07a52', '#8a6a52'], alpha: 1, sph: [2.5, 5], up: [1, 3], grav: 16, drag: 1, size: [0.11, 0.17], spin: [5, 12], life: [0.3, 0.42], floor: true, fin: 0.02 });
    fx.smoke(x, y, h, 3, '#9a8a78', { spd: [0.6, 1.6], up: [0, 0.5], alpha: 0.45, size: [0.4, 0.55], grow: 1.8, life: [0.3, 0.45] });
    fx.sparks(x, y, h, 6, '#ffcf90', { spd: [3, 7], up: [1, 3], life: [0.1, 0.22], col2: COL.ember });
  },
  metal(fx, x, y, h) {
    fx.flash(x, y, h, 1.0, '#ffffff', 2.8, 0.06);
    fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: 1.3, grow: 0.5, col: '#e8f0ff', int: 2.4, life: 0.09, rot: [0.3, 0.5], fin: 0.01 });
    fx.sparks(x, y, h, 14, '#fff6e0', { spd: [6, 12], up: [1, 5], life: [0.12, 0.3], grav: 16, stretch: 0.05, col2: '#ffa040', size: 0.06 });
    fx.burst(true, 3, { x, y, h, spr: SPR.shard, sph: [2, 4], up: [1, 2.5], grav: 12, col: '#c8d4e8', int: 1.8, size: [0.07, 0.1], spin: [8, 14], life: [0.25, 0.35], flick: 40 });
  },
  ember(fx, x, y, h) {
    fx.flash(x, y, h, 1.1, '#ffc070', 2.8, 0.08);
    fx.sparks(x, y, h, 12, '#ffb040', { spd: [2, 6], up: [1, 4.5], life: [0.2, 0.4], grav: 6, col2: '#ff3a10', size: 0.06 });
    fx.burst(true, 2, { x, y, h, sph: [0.3, 1], up: [1, 2], spr: SPR.flame, rot: 0, size: [0.25, 0.35], grow: 0.3, col: COL.fire, col2: '#ff2a08', int: 2.4, int2: 1, life: [0.18, 0.28] });
    fx.smoke(x, y, h + 0.1, 1, '#1e140e', { spd: [0.2, 0.5], up: [0.4, 0.8], alpha: 0.4, size: [0.3, 0.4], life: [0.35, 0.45] });
  },
  ichor(fx, x, y, h) {
    punch(fx, x, y, h, '#e0c0ff', 1, 2.4);
    fx.burst(false, 12, { x, y, h, sph: [2, 4.5], up: [1, 3], grav: 14, spr: SPR.glow, size: [0.11, 0.16], stretch: 0.035, col: ['#1a0a1c', '#3a1838'], alpha: 1, life: [0.3, 0.42], floor: true, fin: 0.02 });
    fx.burst(true, 9, { x, y, h, sph: [2, 4], up: [0.5, 2], grav: 12, spr: SPR.glow, size: [0.09, 0.13], stretch: 0.03, col: ['#a050d0', '#70c050'], int: 1.8, life: [0.22, 0.36] });
    fx.smoke(x, y, h, 2, '#2a1030', { spd: [0.4, 1], up: [0, 0.4], alpha: 0.5, size: [0.3, 0.42], grow: 1.8, life: [0.3, 0.42] });
  },
  dust(fx, x, y, h) {
    punch(fx, x, y, h, '#fff8ec', 1, 2.4);
    fx.smoke(x, y, h, 4, '#e0d8c8', { spd: [0.6, 1.6], up: [0, 0.5], alpha: 0.42, size: [0.35, 0.5], grow: 2, life: [0.3, 0.45] });
    fx.burst(true, 14, { x, y, h, sph: [1.5, 3.5], up: [0, 1], spr: SPR.dot, col: ['#ffffff', '#d8d0ff'], int: 3, size: [0.04, 0.06], drag: 2, life: [0.25, 0.42], flick: 22 });
  },
};
export const MAT_HIT_KINDS = Object.keys(MAT_HITS);

// ================================================================ recipes
export const DEATHS = {
  // grey ghoul: body crumbles top-down into a sinking ash cloud, embers float out, an ash pile is left
  death_husk(fx, p) {
    const { x, y } = p, k = kOf(p, 0.45), H = 1.55 * k;
    crumble(fx, x, y, H, 0.3 * k, 0.5, 90, { col: ['#a8a298', '#6a655f'], col2: '#3e3a36', smoke: '#8a847c', smoke2: '#4a4642', size: [0.11, 0.2] });
    fx.smoke(x, y, 0.3, 10, '#8a847c', { shape: 'disc', r: 0.25 * k, hr: [0.1, 1.3 * k], out: true, spd: [0.2, 0.8], up: [-0.6, 0], alpha: 0.5, size: [0.5, 0.75], grow: 2.2, life: [1.0, 1.4], col2: '#4a4642' });
    fx.later(0.35, () => fx.smoke(x, y, 0.12, 8, '#6e6862', { shape: 'ring', r: 0.3 * k, out: true, spd: [1.2, 2.6], up: [0, 0.3], drag: 2.5, alpha: 0.38, size: [0.45, 0.7], grow: 2, life: [0.8, 1.2] }));
    fx.burst(true, 12, { x, y, h: 0.8 * k, shape: 'disc', r: 0.3 * k, hr: [-0.5, 0.7], up: [0.4, 1.5], spd: [0.2, 0.9], out: true, wob: 2, drag: 1, life: [0.8, 1.4], size: [0.04, 0.07], col: [COL.amber, COL.ember], col2: '#ff3a10', int: 3, spr: SPR.dot, flick: 14 });
    pile(fx, x, y, 0.6 * k, 1.5, '#4a4642', 0.3);
  },

  // black feather burst with dark down and a few glints
  death_crow(fx, p) {
    const { x, y } = p, k = kOf(p, 0.35), h = p.z ?? 1.0;
    fx.flash(x, y, h, 1.1, '#fff0ea', 2, 0.08, SPR.star4);
    fx.burst(false, 20, { x, y, h, spr: SPR.feather, col: ['#24222c', '#46445a'], alpha: 1, size: [0.3, 0.44].map((v) => v * k), sph: [1.6, 4.2], up: [0.6, 2.4], grav: 2.4, drag: 2.6, wob: 4, flap: 8, spin: [1.5, 5], life: [1.0, 1.5], floor: true, fin: 0.02, fout: 0.65 });
    fx.burst(true, 7, { x, y, h, spr: SPR.feather, col: ['#7a80a0', '#8a7aa8'], int: 0.75, alpha: 0.8, size: [0.26, 0.36], sph: [1.5, 3.5], up: [0.6, 2], grav: 2.4, drag: 2.6, wob: 4, flap: 8, spin: [1.5, 5], life: [0.7, 1.1], fin: 0.02, fout: 0.4 });
    fx.smoke(x, y, h, 5, '#3a3844', { spd: [0.4, 1.2], up: [0, 0.5], alpha: 0.5, size: [0.4, 0.55], grow: 2, life: [0.6, 0.9] });
    fx.burst(true, 10, { x, y, h, sph: [0.8, 2.5], spr: SPR.dot, col: ['#e8e8f0', '#b8b8c8'], int: 1.6, size: [0.03, 0.05], drag: 2.5, grav: 0.6, wob: 2, life: [0.5, 0.9] });
  },

  // scarecrow: straw bursts out, stitches burn and fly as dashes, a few embers drift
  death_strawman(fx, p) {
    const { x, y } = p, k = kOf(p, 0.45), hh = 1.45 * k;
    const straw = ['#d8b868', '#b89848', '#e8cc80', '#9a7a3a'];
    const n = Math.round(12 * fx.quality);
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU, sp = rand(1.5, 4), j = fx.thorns.spawn(0, x + cos(an) * 0.2, rand(0.5, 1.4) * k, y + sin(an) * 0.2, cos(an) * sp, rand(3, 6), sin(an) * sp, rand(0.4, 0.6) * k, rand(1.0, 1.4), pick(straw));
      if (j >= 0) { fx.thorns.wx[j] *= 0.6; fx.thorns.wz[j] *= 0.6; }
    }
    fx.burst(false, 24, { x, y, h: 0.9 * k, shape: 'disc', r: 0.25 * k, hr: [-0.4, 0.6], out: true, spr: SPR.glow, col: ['#f0dc98', '#d0b468'], alpha: 1, size: 0.1, stretch: 0.06, stmin: 0.26, spd: [1.5, 4], up: [1, 4], grav: 9, drag: 1.5, life: [0.7, 1.1], floor: true, fin: 0.02, fout: 0.6 });
    fx.smoke(x, y, 0.8 * k, 7, '#9a8a60', { shape: 'disc', r: 0.3, spd: [0.4, 1.2], out: true, up: [0.2, 0.8], alpha: 0.42, size: [0.45, 0.65], grow: 2, life: [0.8, 1.1] });
    fx.flash(x, y, hh, 1.0, '#ffb040', 2.6, 0.14);
    fx.burst(true, 14, { x, y, h: hh, shape: 'sphere', r: 0.22 * k, out: true, spd: [1.5, 3.5], sph: [0.5, 1.5], up: [1, 3], grav: 7, drag: 1, stretch: 0.03, stmin: 0.11, size: 0.05, col: ['#ffe080', '#ffb040'], col2: '#ff3a10', int: 3.2, int2: 1.6, life: [0.45, 0.8], floor: true });
    fx.burst(true, 6, { x, y, h: 1.0 * k, shape: 'disc', r: 0.3 * k, up: [1.5, 2.8], spd: [0.2, 0.8], spr: SPR.flame, rot: 0, size: [0.28, 0.42], grow: 0.3, col: [COL.fire, COL.amber], col2: '#ff2a08', int: 2.4, int2: 1, life: [0.25, 0.4], fout: 0.25 });
    fx.burst(true, 7, { x, y, h: 1.0 * k, shape: 'disc', r: 0.35 * k, hr: [0, 0.6], up: [0.5, 1.2], spd: [0.2, 0.6], wob: 2.5, drag: 0.8, life: [1.1, 1.5], size: [0.04, 0.065], col: [COL.amber, COL.ember], int: 3, spr: SPR.dot, flick: 12 });
    fx.lights.flash(x, y, hh, COL.fire, 18, 5, 0.25);
  },

  // big hooded brute: heavy crumble, slumping cloud, then the body hits the ground (dust ring + shake)
  death_harvester(fx, p) {
    const { x, y } = p, k = kOf(p, 0.6), H = 2.1 * k;
    crumble(fx, x, y, H, 0.45 * k, 0.4, 110, { col: ['#8a847c', '#5a5550'], col2: '#34302c', smoke: '#6a645c', smoke2: '#3a3632', size: [0.1, 0.2], puff: [0.6, 0.9], alpha: 0.48 });
    fx.smoke(x, y, 0.4, 10, '#2a2624', { shape: 'disc', r: 0.4 * k, hr: [0.3, 1.6 * k], out: true, spd: [0.3, 1.0], up: [-0.6, 0.1], alpha: 0.5, size: [0.6, 0.9], grow: 2.2, life: [1.0, 1.4], col2: '#4a4642' });
    fx.later(0.3, () => {
      fx.shock(x, y, 2.6 * k, 0.45, '#c8bca4', 0.55, { thick: 0.07 });
      fx.smoke(x, y, 0.15, 18, '#8a8274', { shape: 'ring', r: 0.5 * k, out: true, spd: [3, 5.5], up: [0.1, 0.6], drag: 3, alpha: 0.42, size: [0.6, 0.9], grow: 2.2, life: [0.8, 1.2] });
      fx.debris(x, y, 6, { r: 0.6 * k, spd: [1.5, 3.5], up: [2.5, 5], size: [0.1, 0.18], col: ['#4a4640', '#5e5850'], life: [0.9, 1.3] });
      fx.addShake(0.15);
    });
    fx.burst(true, 10, { x, y, h: 1.0 * k, shape: 'disc', r: 0.4 * k, hr: [-0.5, 0.8], up: [0.4, 1.4], spd: [0.2, 0.9], out: true, wob: 2, drag: 1, life: [0.9, 1.4], size: [0.045, 0.075], col: [COL.amber, COL.ember], int: 3, spr: SPR.dot, flick: 14 });
    pile(fx, x, y, 0.95 * k, 1.6, '#3e3a36', 0.28);
  },

  // the server plays the poison burst; this adds the wet splat, droplets and skin bits
  death_bloater(fx, p) {
    const { x, y } = p, k = kOf(p, 0.6);
    splat(fx, { x, y, r: 1.35 * k, h: 0.03, style: 4, color: '#9be04a', int: 0.22, color2: '#2a4010', int2: 1.2, add: 0.05, alpha: 0.95 }, 1.5, 0.14);
    for (let i = 0; i < 5; i++) {
      const an = Math.random() * TAU, d = rand(1.0, 1.9) * k;
      splat(fx, { x: x + cos(an) * d, y: y + sin(an) * d, r: rand(0.18, 0.34) * k, h: 0.031 + i * 0.001, style: 4, color: '#9be04a', int: 0.2, color2: '#2a4010', int2: 1.2, add: 0.05, alpha: 0.95 }, 1.2, 0.06, rand(0.22, 0.42));
    }
    fx.burst(false, 22, { x, y, h: 0.6, shape: 'disc', r: 0.4 * k, out: true, spd: [1.5, 4.5], up: [2, 5], grav: 14, spr: SPR.glow, size: [0.09, 0.16], stretch: 0.03, col: ['#3e6a12', '#6a9a28'], alpha: 1, life: [0.5, 0.8], floor: true, fin: 0.02, fout: 0.7 });
    fx.burst(true, 8, { x, y, h: 0.6, shape: 'disc', r: 0.4 * k, out: true, spd: [1.5, 4], up: [2, 4.5], grav: 14, spr: SPR.dot, size: [0.05, 0.08], col: ['#d8ff90', COL.toxic], int: 1.6, life: [0.4, 0.7], floor: true });
    fx.burst(false, 8, { x, y, h: 0.5, sph: [1.5, 3.5], up: [2, 4], grav: 12, spr: SPR.shard, size: [0.08, 0.14], col: ['#6a7a30', '#8a8a42'], alpha: 1, spin: [4, 10], life: [0.7, 1.0], floor: true, fin: 0.02 });
    fx.later(0.3, () => fx.burst(true, 6, { x, y, h: 0.05, shape: 'disc', r: 0.9 * k, up: [0.05, 0.25], life: [0.5, 0.8], size: [0.12, 0.22], grow: 1.4, col: COL.toxic, int: 0.8, spr: SPR.bubble, fout: 0.7 }));
  },

  // pale-green flame: sucks inward, pops softly, wisps and snuffed-candle smoke rise
  death_wisp(fx, p) {
    const { x, y } = p, k = kOf(p, 0.35), h = (p.z ?? 1.2);
    const T = 0.3;
    fx.burst(true, 26, { x, y, h, shape: 'sphere', shell: true, r: 1.0 * k, vin: [2.5, 4], pull: 16, drag: 0.5, life: [0.26, 0.32], size: [0.05, 0.08], stretch: 0.05, col: ['#e0ffd0', '#8adf60'], int: 3, fin: 0.3, fout: 0.7 });
    fx.anim(T, (u) => {
      const s = (1 - u * u) * k;
      fx.q(true, x, y, h, 1.8 * s, COL.mire, 0.9, 0.5, SPR.glow);
      fx.q(true, x, y, h, 0.7 * s + 0.1, '#f0ffe0', 2.4 * (0.7 + 0.3 * sin(u * 60)), 1, SPR.core);
      fx.lights.hold(x, y, h, '#a8ff80', 12 * (1 - u), 6);
    });
    fx.later(T, () => {
      fx.flash(x, y, h, 1.4, '#e0ffd0', 2.2, 0.1);
      ringSprite(fx, x, y, h, 0.3, 4.5, '#b8ff9a', 1.4, 0.25);
      fx.burst(true, 10, { x, y, h, shape: 'disc', r: 0.2, spr: SPR.flame, rot: 0, col: ['#c8ffa8', COL.mire], int: 1.5, alpha: 0.75, size: [0.4, 0.6], grow: 0.35, up: [1.0, 2.0], spd: [0.3, 0.8], out: true, wob: 3, drag: 0.8, life: [0.8, 1.2], fin: 0.1, fout: 0.4 });
      fx.burst(true, 10, { x, y, h, sph: [0.5, 1.5], up: [0.6, 1.6], wob: 2.5, drag: 1, spr: SPR.dot, col: ['#d8ffc0', '#8adf60'], int: 2.6, size: [0.04, 0.07], life: [0.8, 1.3], flick: 12 });
      fx.smoke(x, y, h, 7, '#7a8a76', { spd: [0.1, 0.3], up: [0.8, 1.4], alpha: 0.35, size: [0.3, 0.45], grow: 2.6, life: [1.0, 1.4], wob: 2, col2: '#3a4038' });
      fx.lights.flash(x, y, h, '#a8ff80', 18, 5, 0.25);
    });
  },

  // witch: green-black smoke billows, skull motes rise, the skull lantern pops
  death_hag(fx, p) {
    const { x, y } = p, k = kOf(p, 0.4);
    fx.smoke(x, y, 0.5 * k, 18, '#0a1208', { shape: 'disc', r: 0.4 * k, hr: [0, 1.0 * k], out: true, spd: [0.3, 1.2], up: [0.5, 1.4], alpha: 0.7, size: [0.5, 0.8], grow: 2.3, life: [1.1, 1.5], wob: 1.5, col2: '#2a3a1c' });
    fx.burst(true, 8, { x, y, h: 0.7 * k, shape: 'disc', r: 0.4 * k, hr: [0, 0.9], up: [0.6, 1.2], spr: SPR.smoke, col: ['#3a7a28', '#2a5a30'], int: 0.8, alpha: 0.5, size: [0.5, 0.75], grow: 2, life: [0.9, 1.3], spin: [0.3, 1] });
    fx.burst(true, 4, { x, y, h: 1.1 * k, shape: 'disc', r: 0.5 * k, hr: [0, 0.6], up: [0.6, 1.1], wob: 2, drag: 1, spr: SPR.skull, col: ['#c8ff9a', '#8adf60'], int: 0.95, size: [0.42, 0.55], rot: [-0.25, 0.25], life: [1.0, 1.4], fin: 0.2, fout: 0.5 });
    const lh = 1.8 * k, a = p.a ?? 0, lx = x + cos(a + 0.9) * 0.45, ly = y + sin(a + 0.9) * 0.45;
    fx.flash(lx, ly, lh, 1.2, '#c8ff90', 2.4, 0.12);
    fx.sparks(lx, ly, lh, 10, '#c8ff90', { sph: [1.5, 3.5], spd: 0, up: [0, 2], grav: 4, col2: '#3a7a28', life: [0.3, 0.6] });
    fx.glow(x, y, 1.2 * k, '#5a9a38', 0.8, 1.1, 0.7);
    fx.lights.flash(x, y, 1.2, '#8adf60', 16, 5, 0.3);
  },

  // burrowing worm: dirt erupts, dark ichor splashes
  death_lurker(fx, p) {
    const { x, y } = p, k = kOf(p, 0.5);
    fx.debris(x, y, 9, { r: 0.4 * k, spd: [1.5, 4], up: [4, 7.5], size: [0.1, 0.2], col: ['#3a2e22', '#4a3a2a', '#2e261e'], life: [1.0, 1.4] });
    fx.burst(false, 14, { x, y, h: 0.2, shape: 'disc', r: 0.4 * k, out: true, spr: SPR.shard, col: ['#2a2018', '#4a3a2a'], alpha: 1, spd: [1, 3], up: [3, 6], grav: 12, size: [0.08, 0.14], spin: [4, 10], life: [0.6, 1.0], floor: true });
    fx.smoke(x, y, 0.15, 14, '#6e5c48', { shape: 'ring', r: 0.45 * k, out: true, spd: [1.5, 3.5], up: [0.4, 1.4], alpha: 0.55, size: [0.55, 0.8], grow: 2.2, life: [0.8, 1.2] });
    fx.smoke(x, y, 0.3, 5, '#5a4a38', { shape: 'disc', r: 0.3, spd: [0.2, 0.6], up: [2, 3.2], drag: 2, alpha: 0.5, size: [0.5, 0.7], grow: 2, life: [0.8, 1.1] });
    fx.burst(false, 20, { x, y, h: 0.7, sph: [1.5, 4], up: [2, 4.5], grav: 14, spr: SPR.glow, size: [0.09, 0.15], stretch: 0.035, col: ['#160814', '#3a1636'], alpha: 1, life: [0.5, 0.8], floor: true, fin: 0.02, fout: 0.7 });
    fx.burst(true, 8, { x, y, h: 0.7, sph: [1.5, 3.5], up: [2, 4], grav: 14, spr: SPR.dot, size: [0.05, 0.08], col: ['#8a48a8', '#7aa048'], int: 1.4, life: [0.4, 0.7], floor: true });
    splat(fx, { x, y, r: 1.15 * k, h: 0.03, style: 4, color: '#6a3a6a', int: 0.35, color2: '#0e0610', int2: 1, add: 0.05, alpha: 0.95 }, 1.5, 0.12);
    for (let i = 0; i < 3; i++) {
      const an = Math.random() * TAU, d = rand(0.9, 1.6) * k;
      splat(fx, { x: x + cos(an) * d, y: y + sin(an) * d, r: rand(0.18, 0.3), h: 0.031 + i * 0.001, style: 4, color: '#6a3a6a', int: 0.35, color2: '#100612', int2: 1, add: 0.05, alpha: 0.95 }, 1.1, 0.06, rand(0.3, 0.45));
    }
    fx.addShake(0.08);
  },

  // small fire imp: cinder burst, glowing chunks bounce away and cool
  death_imp(fx, p) {
    const { x, y } = p, k = kOf(p, 0.35), h = 0.75 * k;
    fx.flash(x, y, h, 1.5, '#ffb060', 2.6, 0.1);
    fx.burst(true, 7, { x, y, h, sph: [1, 2.2], up: [1, 2.2], spr: SPR.flame, rot: 0, size: [0.28, 0.42], grow: 0.3, col: ['#ffd070', COL.fire], col2: '#ff2a08', int: 2.6, int2: 1, life: [0.22, 0.36], drag: 3 });
    fx.sparks(x, y, h, 12, '#ffb040', { sph: [2, 5], spd: 0, up: [1, 4], grav: 7, col2: COL.ember, life: [0.3, 0.6] });
    bouncers(fx, x, y, h, 9, { spd: [1.5, 4], up: [3, 6], size: [0.09, 0.15], life: [0.9, 1.4], dark: '#1a0e0a' });
    fx.burst(false, 8, { x, y, h, sph: [2, 4], up: [2, 4], grav: 12, spr: SPR.shard, size: [0.08, 0.13], col: ['#1a0e0a', '#2e1a12'], alpha: 1, spin: [4, 10], life: [0.7, 1.0], floor: true, fin: 0.02 });
    fx.smoke(x, y, h + 0.2, 6, '#1e140e', { spd: [0.3, 1], up: [0.6, 1.4], alpha: 0.45, size: [0.4, 0.6], grow: 2.3, life: [0.8, 1.2] });
    fx.scorch(x, y, 0.7 * k, 1.4, COL.ember, '#000', 0.55, 0.8);
    fx.lights.flash(x, y, h + 0.3, COL.fire, 26, 6, 0.3);
  },

  // kiln golem: the chest furnace bursts - brief flash, bricks fly, embers gush upward, then it slumps into dust
  death_golem(fx, p) {
    const { x, y } = p, k = kOf(p, 0.7), ch = 1.35 * k, a = p.a ?? 0;
    const fx0 = x + cos(a) * 0.25 * k, fy0 = y + sin(a) * 0.25 * k;
    fx.flash(fx0, fy0, ch, 1.8, '#ffc070', 2.0, 0.09, SPR.glow);
    fx.flash(fx0, fy0, ch, 0.8, '#fff0d0', 2.4, 0.06, SPR.core);
    ringSprite(fx, fx0, fy0, ch, 0.4, 5, '#ffb060', 1.6, 0.22);
    fx.debris(fx0, fy0, 14, { h: ch, r: 0.4 * k, spd: [2, 5.5], up: [3, 7], size: [0.18, 0.32].map((v) => v * k), col: ['#8a4a32', '#6e3a28', '#a05a3a', '#5a4a40'], life: [1.3, 1.8] });
    fx.burst(true, 11, { x: fx0, y: fy0, h: ch, shape: 'disc', r: 0.2 * k, up: [2.5, 5], spd: [0.5, 2], sph: [0.3, 1], spr: SPR.flame, rot: 0, size: [0.4, 0.6], grow: 0.3, col: ['#ffd070', COL.fire], col2: '#ff2a08', int: 2.1, int2: 1, life: [0.3, 0.5], drag: 2.5 });
    fx.sparks(fx0, fy0, ch, 34, '#ffc060', { spd: [1, 4], up: [4, 10], grav: 7, col2: COL.ember, life: [0.6, 1.1], size: 0.07, drag: 1.2 });
    bouncers(fx, fx0, fy0, ch, 8, { spd: [2, 4.5], up: [3, 6], size: [0.12, 0.2], life: [1.0, 1.5], dark: '#2a1a12' });
    fx.smoke(fx0, fy0, ch + 0.3, 12, '#241a14', { spd: [0.4, 1.4], up: [1, 2.4], alpha: 0.5, size: [0.6, 0.9], grow: 2.5, life: [1.0, 1.5] });
    fx.later(0.3, () => {
      fx.smoke(x, y, 0.15, 14, '#7a6a5a', { shape: 'ring', r: 0.6 * k, out: true, spd: [2, 4.5], up: [0.1, 0.6], drag: 3, alpha: 0.42, size: [0.6, 0.9], grow: 2.2, life: [0.8, 1.2] });
      fx.shock(x, y, 2.4 * k, 0.4, '#ffb080', 0.75, { thick: 0.07 });
      fx.addShake(0.12);
    });
    fx.scorch(x, y, 1.0 * k, 1.6, COL.ember, '#000', 0.45, 0.8);
    fx.lights.flash(fx0, fy0, ch, COL.fire, 25, 7, 0.3);
    fx.addShake(0.15);
  },

  // ember knight: armour clatters apart, the visor glow flickers out, smoke escapes
  death_knight(fx, p) {
    const { x, y } = p, k = kOf(p, 0.5), a = p.a ?? 0, vh = 1.72 * k, ch = 1.15 * k;
    const vx = x + cos(a) * 0.22 * k, vy = y + sin(a) * 0.22 * k, px = -sin(a) * 0.2 * k, py = cos(a) * 0.2 * k;
    const plates = ['#4a4a56', '#5e5e6a', '#3a3a44', '#6a6470'];
    // the clang: hot white-orange metal sparks from the breaking plates
    fx.flash(x, y, ch, 1.2, '#ffe8c8', 2.4, 0.07, SPR.star4);
    fx.sparks(x, y, ch, 18, '#fff2d8', { spd: [3, 7], up: [1, 4], life: [0.15, 0.35], grav: 14, col2: '#ff9040', size: 0.06, stretch: 0.05 });
    fx.debris(x, y, 7, { h: ch, r: 0.3 * k, spd: [1.2, 3.2], up: [2, 5], size: [0.18, 0.28], col: plates, life: [1.1, 1.5] });
    const n = Math.round(7 * fx.quality);
    for (let i = 0; i < n; i++) {
      const an = Math.random() * TAU, sp = rand(1.5, 3.5);
      fx.spikes.spawn(0, x + cos(an) * 0.2, rand(0.6, 1.4) * k, y + sin(an) * 0.2, cos(an) * sp, rand(2.5, 5), sin(an) * sp, rand(0.09, 0.14), rand(1.0, 1.4), pick(plates));
    }
    fx.burst(false, 10, { x, y, h: ch, shape: 'disc', r: 0.3 * k, hr: [-0.4, 0.6], out: true, spr: SPR.shard, col: ['#6a6a78', '#9a9aa8'], alpha: 1, spd: [1, 3], up: [2, 4], grav: 12, size: [0.1, 0.15], spin: [6, 14], life: [0.8, 1.1], floor: true, fin: 0.02 });
    fx.burst(true, 10, { x, y, h: ch, shape: 'disc', r: 0.3 * k, hr: [-0.4, 0.6], out: true, spr: SPR.shard, col: ['#d8e0f0', '#ffe8c8'], int: 2.2, spd: [1, 3], up: [2, 4], grav: 12, size: [0.08, 0.12], spin: [6, 14], life: [0.6, 0.9], flick: 35, floor: true });
    for (let i = 0; i < 4; i++) {
      fx.later(rand(0.28, 0.6), () => {
        const an = Math.random() * TAU, d = rand(0.6, 1.5) * k;
        fx.sparks(x + cos(an) * d, y + sin(an) * d, 0.1, 6, '#fff0d0', { spd: [1.5, 4], up: [1, 3], life: [0.1, 0.22], grav: 14, col2: '#ffa040', size: 0.055 });
      });
    }
    // visor slit: flickers and dies, then a thread of smoke escapes
    fx.anim(0.9, (u, t) => {
      const fl = (1 - u) ** 1.3 * (0.75 + 0.25 * sin(t * 47)) * (t > 0.3 && t < 0.38 ? 0.15 : 1) * (t > 0.55 && t < 0.6 ? 0.3 : 1);
      if (fl < 0.02) return;
      fx.sg(true, vx - px, vy - py, vh, vx + px, vy + py, vh, 0.11, '#ff9a4a', 3.2 * fl, fl);
      fx.sg(true, vx - px * 0.7, vy - py * 0.7, vh, vx + px * 0.7, vy + py * 0.7, vh, 0.04, '#fff0d0', 3 * fl, fl);
      fx.q(true, vx, vy, vh, 0.9, COL.ember, 0.55 * fl, 0.5 * fl, SPR.glow);
      fx.lights.hold(vx, vy, vh, COL.ember, 10 * fl, 4);
    });
    fx.later(0.75, () => fx.smoke(vx, vy, vh, 5, '#5a5650', { spd: [0.05, 0.2], up: [0.7, 1.1], alpha: 0.45, size: [0.2, 0.3], grow: 3, life: [0.8, 1.1], wob: 1.5 }));
    // smoke and the last embers escape the empty armour
    fx.smoke(x, y, ch, 10, '#3e3a36', { shape: 'disc', r: 0.3 * k, hr: [-0.3, 0.6], spd: [0.2, 0.8], up: [0.6, 1.4], alpha: 0.5, size: [0.45, 0.7], grow: 2.4, life: [1.0, 1.4], wob: 1 });
    fx.burst(true, 14, { x, y, h: ch, shape: 'disc', r: 0.3 * k, hr: [-0.3, 0.6], up: [0.8, 2], spd: [0.2, 0.8], wob: 2, drag: 1, spr: SPR.dot, col: [COL.amber, COL.ember], int: 3, size: [0.045, 0.07], life: [0.7, 1.2], flick: 14 });
    fx.lights.flash(x, y, ch, '#ffb070', 14, 5, 0.2);
  },

  // cocoon: pale dust puff, shell flakes and torn silk strands
  death_cocoon(fx, p) {
    const { x, y } = p, k = kOf(p, 0.5), hm = 0.85 * k;
    fx.flash(x, y, hm, 1.6, '#fff4e0', 1.4, 0.12);
    fx.smoke(x, y, hm, 14, '#d8d0c0', { shape: 'sphere', r: 0.4 * k, out: true, spd: [1, 2.4], up: [0.1, 0.8], alpha: 0.45, size: [0.5, 0.8], grow: 2.2, life: [1.0, 1.4], col2: '#a8a090' });
    fx.smoke(x, y, 0.12, 6, '#bdb4a4', { shape: 'ring', r: 0.4 * k, out: true, spd: [1.5, 3], up: [0, 0.3], alpha: 0.35, size: [0.5, 0.7], grow: 2, life: [0.8, 1.1] });
    fx.burst(false, 14, { x, y, h: hm, shape: 'sphere', r: 0.45 * k, out: true, spd: [1, 2.5], up: [1, 3], grav: 5, drag: 1.5, spr: SPR.flake, col: ['#e0d6c2', '#b8ae9a'], alpha: 1, size: [0.12, 0.2], spin: [3, 8], life: [0.9, 1.3], floor: true, fin: 0.02, fout: 0.65 });
    fx.burst(true, 16, { x, y, h: hm, shape: 'sphere', r: 0.4 * k, sph: [0.5, 2], up: [0.2, 1], drag: 1.5, wob: 1.5, spr: SPR.dot, col: ['#ffffff', '#e8e0ff'], int: 2.2, size: [0.035, 0.06], life: [0.8, 1.3], flick: 16 });
    strands(fx, x, y, 0.4 * k, 1.4 * k, 9, { r: 0.35 * k, spd: [1.6, 3.2], up: [0.8, 2.4], len: [0.5, 0.85], col: '#ece6d8', glow: '#fff8e8', w: 0.04 });
  },

  // small moth: puff of pale dust and glittering scales
  death_moth(fx, p) {
    const { x, y } = p, h = p.z ?? 1.3;
    fx.flash(x, y, h, 0.9, '#fff8ec', 1.6, 0.08);
    fx.smoke(x, y, h, 5, '#d8d0c0', { spd: [0.3, 1.0], up: [-0.2, 0.3], alpha: 0.4, size: [0.3, 0.45], grow: 2.2, life: [0.7, 1.0] });
    fx.burst(true, 14, { x, y, h, sph: [0.6, 1.8], up: [-0.3, 0.6], grav: 0.5, drag: 1.5, wob: 2, spr: SPR.dot, col: ['#ffffff', '#d8d0ff'], int: 2.2, size: [0.03, 0.05], life: [0.7, 1.2], flick: 18 });
    fx.burst(false, 6, { x, y, h, sph: [0.8, 2], up: [0.3, 1], grav: 1.6, drag: 2.2, wob: 3, flap: 10, spr: SPR.flake, col: ['#ece4d4', '#c8beac'], alpha: 1, size: [0.08, 0.13], spin: [2, 5], life: [0.9, 1.3], floor: true, fin: 0.02, fout: 0.6 });
  },

  // boss: the existing b_death sequence (with its toned-down gain), plus pale dust and scales settling afterwards
  death_matriarch(fx, p) {
    const sc = fx._sc, ig = fx._ig;
    fx.play('b_death', p); // own gain applies; skipped if the server's b_death already played (see bossDeathPlayed)
    fx._sc = sc; fx._ig = ig * 0.6;
    const { x, y } = p, k = kOf(p, 2.2);
    fx.later(2.15, () => {
      fx.smoke(x, y, 0.3, 24, '#c8c0b0', { shape: 'ring', r: 2.2 * k, out: true, spd: [1.5, 3.5], up: [0.1, 0.6], drag: 1.5, alpha: 0.35, size: [1.0, 1.5], grow: 2, life: [1.6, 2.4] });
      fx.burst(true, 50, { x, y, h: 5, shape: 'disc', r: 3.5 * k, hr: [-1.5, 1.5], up: [-0.8, -0.3], wob: 1.5, drag: 0.5, spr: SPR.dot, col: ['#ffffff', '#d8d0ff'], int: 2.2, size: [0.04, 0.08], life: [2.0, 3.0], flick: 10 });
      fx.burst(false, 24, { x, y, h: 4, shape: 'disc', r: 3 * k, hr: [-1, 1.5], up: [-0.6, -0.2], wob: 2.5, drag: 0.8, flap: 9, spr: SPR.flake, col: ['#ece4d4', '#c8beac'], alpha: 1, size: [0.12, 0.2], spin: [1, 3], life: [2.2, 3.0], floor: true, fin: 0.05, fout: 0.75 });
      splat(fx, { x, y, r: 4.5 * k, h: 0.02, style: 10, inner: 0.2, color: '#bdb4a4', int: 0.8, add: 0, alpha: 0.22 }, 2.6, 0.5);
    });
  },

  // item lands: rarity 0 grey puff, 1 blue sparkles, 2 gold, 3 violet, 4 orange flare + shockwave ring
  loot_pop(fx, p) {
    const { x, y } = p, r = min(4, max(0, floor(p.rarity ?? 0) || 0)), c = RARITY_COL[r], h = p.z ?? 0.3;
    if (r === 0) {
      fx.smoke(x, y, 0.15, 5, '#9a9a9a', { shape: 'disc', r: 0.15, out: true, spd: [0.6, 1.4], up: [0.1, 0.4], alpha: 0.38, size: [0.35, 0.5], grow: 1.8, life: [0.5, 0.8] });
      fx.burst(true, 4, { x, y, h, sph: [0.5, 1.2], up: [0.3, 0.8], spr: SPR.dot, col: '#d0d0d0', int: 1.2, size: 0.04, life: [0.3, 0.5] });
      return;
    }
    fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: 0.7 + 0.25 * r, grow: 0.3, col: c, int: 2.2, life: 0.2, rot: 0, fin: 0.01 });
    fx.burst(true, 5 + 4 * r, { x, y, h, sph: [1, 2 + 0.4 * r], up: [0.8, 2.2], grav: 3, drag: 1.5, spr: SPR.dot, col: [c, '#ffffff'], int: 2.8, size: [0.04, 0.075], life: [0.4, 0.8], flick: r >= 2 ? 14 : 0 });
    fx.burst(true, 2 + r, { x, y, h: h + 0.2, j: 0.8, hr: [0, 0.6], up: [0.2, 0.6], spr: SPR.star4, col: c, int: 2.4, size: [0.22, 0.32], grow: 0.2, life: [0.35, 0.55], rot: 0 });
    fx.glow(x, y, 0.6 + 0.2 * r, c, r === 1 ? 1.2 : 0.9, 0.5);
    if (r === 3) fx.burst(true, 10, { x, y, h: 0.1, shape: 'ring', r: 0.5, orbit: [3, 4], up: [0.8, 1.6], life: [0.6, 0.9], size: [0.04, 0.07], col: [c, '#e8c8ff'], int: 3, spr: SPR.dot });
    if (r === 4) {
      fx.flash(x, y, h + 0.2, 1.8, '#ffb060', 2.0, 0.14, SPR.glow);
      fx.burst(true, 1, { x, y, h: h + 0.1, spr: SPR.star4, size: 1.7, grow: 0.4, col: '#ffd8a0', int: 2.0, life: 0.2, rot: [0, 0.4], fin: 0.01 });
      fx.burst(true, 8, { x, y, h: 0.1, shape: 'disc', r: 0.3, up: [1.5, 3], spd: [0.2, 0.8], spr: SPR.flame, rot: 0, size: [0.3, 0.45], grow: 0.3, col: [COL.fire, COL.amber], col2: '#ff2a08', int: 2.4, int2: 1, life: [0.3, 0.45] });
      fx.sparks(x, y, h, 16, '#ffc060', { sph: [2, 4], spd: 0, up: [2, 5], grav: 6, col2: COL.ember, life: [0.4, 0.8] });
      fx.shock(x, y, 2.4, 0.4, COL.fire, 1.4, { thick: 0.09 });
      fx.lights.flash(x, y, 0.8, COL.fire, 25, 6, 0.3);
    }
  },

  // footstep puff for big monsters; internally rate-limited (safe to call every step)
  step_dust(fx, p) {
    const S = fx._stepDust || (fx._stepDust = { t: -1, n: 0 });
    if (fx.time - S.t > 0.25 || fx.time < S.t) { S.t = fx.time; S.n = 0; }
    if (S.n >= 6 || fx.alpha.n > fx.alpha.cap * 0.75) return;
    S.n++;
    const { x, y } = p;
    fx.smoke(x, y, 0.08, 3, p.color ?? '#7a7266', { shape: 'disc', r: 0.2, out: true, spd: [0.5, 1.2], up: [0.05, 0.3], drag: 3, alpha: 0.3, size: [0.3, 0.45], grow: 2, life: [0.5, 0.8] });
    fx.burst(false, 2, { x, y, h: 0.06, sph: [0.5, 1], up: [0.8, 1.6], grav: 10, spr: SPR.shard, col: '#3e3830', alpha: 1, size: [0.035, 0.05], life: [0.25, 0.4], floor: true });
  },
};
