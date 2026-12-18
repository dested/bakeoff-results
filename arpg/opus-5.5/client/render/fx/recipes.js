// Effect recipes for FX.play / hitSpark / projectiles / auras / loot beams.
// All recipe coordinates are GAME space: (x, y) on the ground, h = height.
import * as THREE from 'three';
import { SPR } from './textures.js';
import { TAU, rand, pick, COL, RARITY_COL } from './util.js';
import { DEATHS, MAT_HITS, bossDeathPlayed } from './deaths.js';

const { cos, sin, PI, hypot, atan2, min, max } = Math;
const V = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;

function srcPos(p, out) {
  if (p.src && p.src.parent) { p.src.getWorldPosition(V); out.x = V.x; out.y = V.z; return true; }
  return false;
}

// ---------------------------------------------------------------- shared bits
function crackStar(fx, x, y, n, len, c, dur = 1.6, w = 0.8) {
  for (let i = 0; i < n; i++) {
    const ca = Math.random() * TAU;
    const it = fx.decal({ x, y, rect: true, a: ca, len: rand(len * 0.5, len), w, style: 9, color: c, int: 1.6, color2: COL.amber, int2: 0.35 });
    fx.anim(dur, (k) => { it.u.uFill.value = min(1, k * 8); it.u.uAlpha.value = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6; }, null, [it]);
  }
}
function ringSprite(fx, x, y, h, size, grow, c, int = 2, life = 0.3, alpha = 1) {
  fx.burst(true, 1, { x, y, h, spr: SPR.ring, size, grow, col: c, int, alpha, life, rot: 0, fin: 0.01, fout: 0.15 });
}
function moths(fx, x, y, h, n, o = {}) {
  fx.burst(false, n, {
    x, y, h, spr: SPR.moth, col: o.col ?? ['#efe8da', '#b8b0a0'], int: o.int ?? 1.3, alpha: 1, size: o.size ?? [0.3, 0.45],
    sph: o.sph ?? [2, 6], up: o.up ?? [0.5, 3], spd: o.spd ?? 0, flap: o.flap ?? 32, life: o.life ?? [1.0, 1.8], wob: o.wob ?? 8,
    drag: o.drag ?? 0.8, rot: [-0.4, 0.4], fin: 0.05, fout: 0.6, shape: o.shape, r: o.r, out: o.out,
  });
  if (o.glow !== false) {
    fx.burst(true, Math.ceil(n * 0.6), {
      x, y, h, spr: SPR.dot, col: ['#ffffff', '#d8d0ff'], int: 2.5, size: [0.05, 0.09], sph: o.sph ?? [2, 6], up: o.up ?? [0.5, 3],
      life: o.life ?? [1.0, 1.8], wob: 4, drag: 0.8, flick: 14, shape: o.shape, r: o.r, out: o.out,
    });
  }
}
function slash(fx, o) {
  // o: x, y, h, r, a, arc (signed), sweep, hold, color, hot, int, trail, under(bool)
  const s = o.arc >= 0 ? 1 : -1, arc = Math.abs(o.arc);
  const start = o.a - s * arc / 2;
  const s1 = fx.decal({ x: o.x, y: o.y, h: o.h ?? 1, r: o.r, style: 5, color: o.color, int: o.int ?? 1.6, color2: o.hot ?? '#fff6e8', int2: o.int2 ?? 2.2, ang: start, arc: o.arc, inner: o.trail ?? 1.4 });
  const items = [s1];
  let s2 = null;
  if (o.under !== false) {
    s2 = fx.decal({ x: o.x, y: o.y, h: (o.h ?? 1) - 0.3, r: o.r * 0.9, style: 5, color: o.color2 ?? COL.amber, int: (o.int ?? 1.6) * 0.55, color2: o.hot ?? '#ffe0b0', int2: 0.8, ang: start, arc: o.arc, inner: (o.trail ?? 1.4) * 0.8, alpha: 0.6 });
    items.push(s2);
  }
  const sweep = o.sweep ?? 0.13, hold = o.hold ?? 0.25;
  fx.anim(sweep + hold, (k, t) => {
    const u = min(1, t / sweep), e = 1 - (1 - u) * (1 - u);
    s1.u.uFill.value = e;
    const fa = t < sweep ? 1 : max(0, 1 - (t - sweep) / hold);
    s1.u.uAlpha.value = fa;
    if (s2) { s2.u.uFill.value = max(0, e - 0.06); s2.u.uAlpha.value = fa * 0.6; }
    if (t < sweep + 0.02 && o.sparks !== false) {
      const ha = start + s * e * arc;
      const tx = o.x + cos(ha) * o.r * 0.93, ty = o.y + sin(ha) * o.r * 0.93;
      fx.sparks(tx, ty, o.h ?? 1, o.sparkN ?? 2, o.sparkCol ?? '#ffe2b0', { dir: ha + s * PI / 2, cone: 0.5, spd: [4, 9], up: [0, 3], life: [0.15, 0.3] });
    }
  }, null, items);
}

// ---------------------------------------------------------------- hit sparks
function hit(fx, p) {
  const { x, y } = p, h = p.z ?? 1, kind = p.kind;
  const mat = MAT_HITS[kind];
  if (mat) { mat(fx, x, y, h); return; } // material kinds (ash, straw, feather, slime, stone, metal, ember, ichor, dust)
  switch (kind) {
    case 'fire':
      fx.flash(x, y, h, 1.3, '#ffc060', 4, 0.1);
      fx.burst(true, 6, { x, y, h, sph: [0.5, 2], up: [1, 2.5], spr: SPR.flame, rot: 0, size: [0.3, 0.45], grow: 0.3, col: [COL.fire, COL.amber], col2: '#ff2a08', int: 3, int2: 1.2, life: [0.2, 0.35] });
      fx.sparks(x, y, h, 10, '#ffa040', { spd: [2, 6], up: [1, 5], col2: COL.ember, life: [0.25, 0.5], grav: 6 });
      fx.lights.flash(x, y, h + 0.3, COL.fire, 18, 5, 0.18);
      break;
    case 'frost':
      fx.flash(x, y, h, 1.2, '#d8f4ff', 3.5, 0.1);
      fx.burst(true, 9, { x, y, h, sph: [3, 6], up: [1, 3], grav: 10, spr: SPR.shard, size: [0.12, 0.2], col: ['#bfe8ff', '#ffffff'], int: 2.2, life: [0.3, 0.55], spin: [4, 10], drag: 1.5 });
      fx.burst(false, 3, { x, y, h, sph: [0.3, 0.8], spr: SPR.smoke, size: [0.4, 0.6], grow: 1.8, col: '#d8ecff', alpha: 0.3, life: [0.5, 0.8] });
      break;
    case 'poison':
      fx.flash(x, y, h, 1.1, '#c8ff80', 3, 0.1);
      fx.burst(true, 10, { x, y, h, sph: [2, 5], up: [1, 3], grav: 12, size: [0.07, 0.12], stretch: 0.03, col: [COL.toxic, '#e0ffa0'], int: 2.5, life: [0.3, 0.6] });
      fx.burst(true, 3, { x, y, h, sph: [0.3, 0.8], spr: SPR.bubble, size: [0.15, 0.25], grow: 1.5, col: COL.toxic, int: 1.8, life: [0.4, 0.6] });
      break;
    case 'gloom':
      fx.flash(x, y, h, 1.3, '#c0a0ff', 3.5, 0.1);
      fx.sparks(x, y, h, 10, COL.violet, { sph: [3, 7], spd: 0, up: [0, 2], grav: 1, col2: COL.gloom, life: [0.2, 0.4] });
      fx.smoke(x, y, h, 3, '#1a0c28', { spd: [0.3, 1], up: [0.2, 0.6], alpha: 0.5, size: [0.4, 0.6] });
      break;
    case 'light':
      fx.flash(x, y, h, 1.4, '#fff4d0', 4, 0.1);
      fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: 1.6, grow: 0.4, col: '#ffffff', int: 3, life: 0.15, rot: [0, 0.8], fin: 0.01 });
      fx.burst(true, 8, { x, y, h, sph: [1, 3], up: [0.5, 2], spr: SPR.dot, size: [0.06, 0.1], col: [COL.gold, '#ffffff'], int: 3, life: [0.3, 0.6], drag: 2 });
      break;
    case 'crit':
      fx.flash(x, y, h, 2.6, '#ffffff', 5, 0.12);
      fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: 3.4, grow: 0.5, col: '#fff2c0', int: 4, life: 0.2, rot: [0, 0.8], fin: 0.01 });
      ringSprite(fx, x, y, h, 0.5, 6, COL.gold, 2.5, 0.25);
      fx.sparks(x, y, h, 22, '#ffe0a0', { spd: [6, 14], up: [0, 6], sph: [0, 3], life: [0.2, 0.45], size: 0.09, col2: COL.amber });
      fx.burst(true, 6, { x, y, h, sph: [2, 4], up: [1, 3], spr: SPR.star4, size: [0.25, 0.4], col: COL.gold, int: 3, life: [0.3, 0.5], drag: 3, rot: 0 });
      fx.lights.flash(x, y, h + 0.4, '#ffe0b0', 40, 7, 0.2);
      fx.addShake(0.1);
      break;
    case 'block':
      fx.flash(x, y, h, 1.4, '#d8e8ff', 3.5, 0.1);
      ringSprite(fx, x, y, h, 0.3, 4, '#a8c8ff', 2.5, 0.2);
      fx.sparks(x, y, h, 14, '#e0ecff', { spd: [5, 11], up: [1, 5], life: [0.15, 0.35], col2: '#7aa0ff', grav: 14 });
      fx.lights.flash(x, y, h + 0.3, '#c0d8ff', 15, 5, 0.15);
      break;
    default: // phys
      fx.flash(x, y, h, 1.0, '#fff0e0', 3, 0.08);
      fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: 1.2, grow: 0.4, col: '#ffffff', int: 2.2, life: 0.1, rot: [0, 0.8], fin: 0.01 });
      fx.sparks(x, y, h, 9, '#ffe0b0', { spd: [4, 9], up: [0, 4], life: [0.12, 0.28], grav: 12, col2: '#ff9040' });
      fx.burst(false, 3, { x, y, h, sph: [1, 2.5], spr: SPR.shard, size: [0.07, 0.12], col: '#5a1010', alpha: 0.9, grav: 14, life: [0.3, 0.5], up: [0.5, 2] });
  }
}

// ---------------------------------------------------------------- projectiles
const PROJ_GLOW = {
  ember: { r: 2.0, c: COL.fire, i: 0.7 },
  firebolt: { r: 1.5, c: '#ff5a1a', i: 0.6 },
  gloambolt: { r: 2.2, c: COL.gloam, i: 0.7 },
  wisporb: { r: 1.5, c: '#a8ff80', i: 0.45 },
  hex: { r: 1.4, c: COL.hex, i: 0.45 },
  poison: { r: 1.1, c: COL.toxic, i: 0.35 },
};

function emitRate(pr, key, rate, dt) {
  pr[key] += rate * dt;
  const n = Math.floor(pr[key]);
  pr[key] -= n;
  return n;
}

function projDraw(fx, pr, dt) {
  const { x, y, h, a } = pr, ca = cos(a), sa = sin(a), s = pr.scale;
  switch (pr.kind) {
    case 'arrow': {
      fx.arrows.draw(x, h, y, ca, 0, sa, 1.2 * s, '#e0d2b4');
      fx.sg(true, x - ca * 1.8, y - sa * 1.8, h, x - ca * 0.35, y - sa * 0.35, h, 0.08, pr.color ?? '#e8f0ff', 1.2, 0.4);
      fx.q(true, x + ca * 0.55, y + sa * 0.55, h, 0.22, '#fff4d8', 1.5, 0.6, SPR.dot);
      break;
    }
    case 'gloambolt': {
      const c = pr.color ?? COL.gloam;
      fx.sg(true, x - ca * 2.6, y - sa * 2.6, h, x + ca * 0.4, y + sa * 0.4, h, 0.9 * s, c, 1.5, 0.75);
      fx.sg(true, x - ca * 1.6, y - sa * 1.6, h, x + ca * 0.3, y + sa * 0.3, h, 0.32 * s, '#efe4ff', 4, 1);
      fx.q(true, x, y, h, 3.0 * s, c, 0.7, 0.5, SPR.glow);
      fx.q(true, x + ca * 0.2, y + sa * 0.2, h, 1.0 * s, '#ffffff', 3, 1, SPR.core);
      if (Math.random() < 0.7) {
        const d = rand(1, 2.8);
        fx.bolt(x, y, h, x - ca * d + rand(-0.6, 0.6), y - sa * d + rand(-0.6, 0.6), h + rand(-0.6, 0.6), c, 2.5, 0.03, 4, 0.45);
      }
      for (let n = emitRate(pr, 'acc', 70, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.4, sph: [0.5, 2.5], dir: a + PI, spd: [1, 3], life: [0.25, 0.5], size: [0.05, 0.1], stretch: 0.05, col: [c, '#d8c4ff'], int: 3, drag: 3 });
      }
      for (let n = emitRate(pr, 'acc2', 30, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.2, life: [0.3, 0.45], size: [0.5, 0.7], grow: 1.8, col: c, int: 0.8, alpha: 0.4, spr: SPR.smoke });
      }
      fx.lights.hold(x, y, h, c, 30, 8);
      break;
    }
    case 'ember':
    case 'firebolt': {
      const big = pr.kind === 'ember';
      const k = (big ? 1 : 0.7) * s;
      const cOut = pr.color ?? (big ? COL.fire : '#ff4a10');
      fx.q(true, x, y, h, 2.0 * k, cOut, 0.8, 0.5, SPR.glow);
      fx.sg(true, x, y, h, x - ca * 1.3 * k, y - sa * 1.3 * k, h + 0.1, 0.9 * k, big ? '#ff9a30' : '#ff5a18', 2.4, 0.9, SPR.flame);
      const fl = 0.9 + 0.2 * sin(fx.time * 45 + pr.seed);
      fx.q(true, x, y, h, 0.8 * k * fl, big ? '#fff0c0' : '#ffd0a0', 3.5, 1, SPR.core);
      for (let n = emitRate(pr, 'acc', big ? 75 : 50, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.15 * k, sph: [0.2, 0.8], up: [0.3, 1.2], spd: [0.5, 1.5], dir: a + PI, cone: 0.5, life: [0.2, 0.34], size: [0.35 * k, 0.55 * k], grow: 0.25, col: ['#ffd070', cOut], col2: '#ff2a08', int: 3, int2: 1.2, fout: 0.2 });
      }
      for (let n = emitRate(pr, 'acc2', big ? 22 : 12, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.2, sph: [0.5, 2], up: [-0.5, 1], life: [0.4, 0.8], size: 0.05, stretch: 0.04, col: ['#ffb040', COL.ember], int: 3.5, grav: 3, flick: 30, drag: 1 });
      }
      if (big && Math.random() < dt * 10) fx.smoke(x, y, h + 0.2, 1, '#2a1a14', { spd: [0.2, 0.5], up: [0.5, 1], alpha: 0.35, size: [0.3, 0.5], life: [0.6, 0.9] });
      fx.lights.hold(x, y, h, cOut, big ? 28 : 15, big ? 8 : 6);
      break;
    }
    case 'wisporb': {
      const c = pr.color ?? '#b8ff9a';
      const pu = 1 + 0.15 * sin(fx.time * 9 + pr.seed);
      fx.q(true, x, y, h, 1.7 * pu * s, COL.mire, 1.0, 0.45, SPR.glow);
      fx.q(true, x, y, h, 0.62 * pu * s, '#f0ffe0', 2.8, 1, SPR.core);
      fx.q(true, x, y, h, 1.0 * s, c, 1.2, 0.5, SPR.ring, fx.time * 2);
      for (let n = emitRate(pr, 'acc', 40, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.3, sph: [0.1, 0.5], up: [0.2, 0.7], life: [0.5, 0.9], size: [0.18, 0.3], grow: 0.15, col: [c, COL.mire], int: 1.8, drag: 1, wob: 3 });
      }
      fx.lights.hold(x, y, h, '#a8ff80', 10, 6);
      break;
    }
    case 'hex': {
      const c = pr.color ?? COL.hex;
      fx.q(false, x, y, h, 1.3 * s, '#0e0418', 1, 0.6, SPR.glow);
      fx.q(true, x, y, h, 1.8 * s, c, 0.9, 0.5, SPR.glow);
      fx.q(true, x, y, h + 0.03 * sin(fx.time * 12), 0.8 * s, '#e8b0ff', 2.6, 1, SPR.skull, sin(fx.time * 6 + pr.seed) * 0.18);
      for (let n = emitRate(pr, 'acc', 28, dt); n > 0; n--) {
        fx.burst(false, 1, { x, y, h, j: 0.25, sph: [0.1, 0.4], up: [0.1, 0.5], life: [0.5, 0.8], size: [0.35, 0.5], grow: 2, col: '#2a0c40', alpha: 0.5, spr: SPR.smoke, spin: [0.5, 2] });
      }
      for (let n = emitRate(pr, 'acc2', 20, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.35, sph: [0.2, 0.8], life: [0.3, 0.6], size: [0.05, 0.09], col: [c, '#ffb0ff'], int: 3, spr: SPR.dot, drag: 1 });
      }
      fx.lights.hold(x, y, h, c, 10, 6);
      break;
    }
    case 'dust': {
      const c = pr.color ?? '#d8d0c0';
      fx.q(false, x, y, h, 1.3 * s, c, 1.1, 0.8, SPR.smoke, fx.time * 2 + pr.seed);
      fx.q(true, x, y, h, 1.5 * s, '#fff4e0', 0.5, 0.45, SPR.glow);
      for (let n = emitRate(pr, 'acc', 22, dt); n > 0; n--) {
        fx.burst(false, 1, { x, y, h, j: 0.3, sph: [0.1, 0.4], life: [0.6, 0.9], size: [0.45, 0.7], grow: 1.9, col: c, alpha: 0.32, spr: SPR.smoke, spin: [0.3, 1.5] });
      }
      for (let n = emitRate(pr, 'acc2', 14, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.5, sph: [0.2, 0.6], life: [0.4, 0.8], size: [0.04, 0.07], col: '#ffffff', int: 2, spr: SPR.dot, flick: 20 });
      }
      break;
    }
    case 'poison': {
      const c = pr.color ?? COL.toxic;
      fx.q(true, x, y, h, 1.1 * s, c, 1.1, 0.55, SPR.glow);
      fx.q(false, x, y, h, 0.55 * s, '#3c5c12', 1, 0.95, SPR.smoke, fx.time * 4);
      fx.q(true, x, y, h, 0.38 * s, '#e8ffb0', 2.5, 1, SPR.core);
      for (let n = emitRate(pr, 'acc', 26, dt); n > 0; n--) {
        fx.burst(true, 1, { x, y, h, j: 0.15, up: [-1, 0], grav: 9, life: [0.3, 0.6], size: [0.05, 0.09], stretch: 0.03, col: c, int: 2.5 });
      }
      break;
    }
    default:
      fx.q(true, x, y, h, 0.8, pr.color ?? '#ffffff', 2, 1, SPR.core);
  }
}

function projEnd(fx, pr, impact) {
  const { x, y, h, a } = pr;
  const ca = cos(a), sa = sin(a);
  if (impact === true) {
    switch (pr.kind) {
      case 'arrow':
        fx.flash(x, y, h, 0.7, '#fff0d8', 2.5, 0.07);
        fx.sparks(x, y, h, 6, '#ffe8c0', { dir: a + PI, cone: 1.2, spd: [2, 6], up: [0, 3], life: [0.1, 0.25] });
        fx.burst(false, 3, { x, y, h, spr: SPR.shard, col: '#6a5a40', alpha: 1, sph: [1, 3], grav: 12, size: [0.05, 0.09], life: [0.3, 0.5] });
        break;
      case 'gloambolt': {
        const c = pr.color ?? COL.gloam;
        fx.flash(x, y, h, 2.8, '#d8c8ff', 4, 0.14);
        ringSprite(fx, x, y, h, 0.4, 6, c, 2.5, 0.3);
        fx.sparks(x, y, h, 22, '#c8b0ff', { sph: [3, 9], spd: [2, 5], dir: a, cone: 1, up: [0, 3], col2: c, life: [0.2, 0.45], grav: 3 });
        fx.anim(0.18, () => {
          for (let i = 0; i < 3; i++) { const an = Math.random() * TAU, d = rand(0.8, 1.8); fx.bolt(x, y, h, x + cos(an) * d, y + sin(an) * d, h + rand(-0.8, 0.6), c, 2.5, 0.03, 4, 0.35); }
        });
        fx.lights.flash(x, y, h, c, 40, 8, 0.25);
        break;
      }
      case 'ember':
      case 'firebolt': {
        const big = pr.kind === 'ember';
        const k = big ? 1 : 0.65;
        fx.flash(x, y, h, 3.2 * k, '#ffd080', 4, 0.14, SPR.glow);
        fx.flash(x, y, h, 1.5 * k, '#ffffff', 4, 0.07, SPR.core);
        fx.burst(true, Math.round(18 * k), { x, y, h, sph: [1, 3.5 * k], up: [0.5, 2], life: [0.25, 0.45], size: [0.4 * k, 0.7 * k], grow: 0.35, col: ['#ffd070', COL.fire], col2: '#ff2a08', int: 3, int2: 1.2, drag: 3, fout: 0.25 });
        fx.sparks(x, y, h, Math.round(16 * k), '#ffb050', { sph: [3, 8], spd: [0, 1], up: [1, 4], col2: COL.ember, life: [0.3, 0.6], grav: 8 });
        fx.smoke(x, y, h + 0.2, Math.round(5 * k), '#24160f', { spd: [0.3, 1], up: [0.6, 1.3], alpha: 0.4, size: [0.4, 0.7], life: [0.8, 1.2] });
        if (big) { fx.shock(x, y, 1.8, 0.28, '#ffb060', 2.2, { thick: 0.3 }); fx.scorch(x, y, 0.9, 1.6, COL.ember, '#000', 0.6, 0.8); }
        fx.lights.flash(x, y, h + 0.2, COL.fire, big ? 60 : 30, big ? 8 : 6, 0.3);
        if (big) fx.addShake(0.03);
        break;
      }
      case 'wisporb':
        fx.flash(x, y, h, 2.0, '#d8ffc0', 3, 0.14);
        ringSprite(fx, x, y, h, 0.3, 5, COL.mire, 2, 0.3);
        fx.burst(true, 16, { x, y, h, sph: [1.5, 4], life: [0.3, 0.6], size: [0.08, 0.14], col: ['#b8ff9a', COL.mire], int: 3, drag: 2.5, spr: SPR.dot, stretch: 0.03 });
        fx.burst(true, 6, { x, y, h, sph: [0.3, 1], life: [0.5, 0.8], size: [0.3, 0.5], col: COL.mire, int: 1.2, alpha: 0.5, wob: 3 });
        break;
      case 'hex': {
        const c = pr.color ?? COL.hex;
        fx.flash(x, y, h, 2.2, '#e0a0ff', 3, 0.12);
        fx.burst(true, 1, { x, y, h, spr: SPR.skull, size: 0.8, grow: 2.4, col: c, int: 2.2, alpha: 0.9, life: 0.4, rot: 0, fin: 0.01, fout: 0.1 });
        fx.sparks(x, y, h, 14, '#d090ff', { sph: [2, 6], spd: 0, up: [0, 2], grav: 2, col2: COL.gloom });
        fx.smoke(x, y, h, 6, '#1e0830', { sph: [0.5, 1.5], spd: [0.3, 1], up: [0.2, 0.8], alpha: 0.55, size: [0.5, 0.7] });
        fx.lights.flash(x, y, h, c, 20, 6, 0.25);
        break;
      }
      case 'dust':
        fx.smoke(x, y, h, 10, '#d0c8b8', { spd: [1, 3], up: [0, 1], alpha: 0.45, size: [0.6, 0.9], grow: 2.2, life: [0.7, 1.1] });
        fx.burst(true, 14, { x, y, h, sph: [1, 3], life: [0.4, 0.8], size: [0.05, 0.08], col: '#ffffff', int: 2.5, spr: SPR.dot, drag: 1.5, flick: 20 });
        fx.flash(x, y, h, 1.8, '#fff8e8', 1.5, 0.12);
        break;
      case 'poison': {
        const c = pr.color ?? COL.toxic;
        const gy = 0.1;
        fx.flash(x, y, 0.4, 2.2, '#c8ff80', 3, 0.12);
        fx.burst(true, 22, { x, y, h: 0.2, spd: [1, 3.5], up: [2, 5], grav: 14, size: [0.07, 0.12], stretch: 0.03, col: [c, '#e0ffa0'], int: 2.5, life: [0.35, 0.7], floor: true });
        fx.smoke(x, y, gy, 6, '#4c6a20', { spd: [0.5, 1.5], up: [0.2, 0.6], alpha: 0.4, size: [0.5, 0.8], life: [0.8, 1.2] });
        const sp = fx.decal({ x, y, r: 1.3, style: 4, color: c, int: 1.2, color2: '#203010', int2: 1, add: 0.35, alpha: 0 });
        fx.anim(1.4, (k) => { sp.u.uAlpha.value = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9; sp.mesh.scale.setScalar(1.3 * (0.7 + 0.3 * min(1, k * 6))); }, null, [sp]);
        break;
      }
      default:
        fx.flash(x, y, h, 1.5, pr.color ?? '#ffffff', 3, 0.12);
    }
  } else if (impact === 'fizzle') {
    switch (pr.kind) {
      case 'arrow': break;
      case 'ember': case 'firebolt':
        fx.burst(true, 6, { x, y, h, sph: [0.5, 1.5], life: [0.2, 0.35], size: [0.25, 0.4], grow: 0.3, col: COL.fire, col2: '#ff2a08', int: 2.5 });
        fx.smoke(x, y, h, 3, '#24160f', { spd: [0.2, 0.6], up: [0.4, 1], alpha: 0.35, size: [0.3, 0.5] });
        break;
      case 'gloambolt':
        fx.sparks(x, y, h, 12, '#c8b0ff', { sph: [1, 4], spd: [2, 5], dir: a, cone: 0.5, up: [0, 1], grav: 1, col2: COL.gloam });
        fx.flash(x, y, h, 1.6, COL.gloam, 2, 0.12);
        break;
      case 'wisporb': case 'hex': case 'dust':
        fx.burst(true, 8, { x, y, h, sph: [0.5, 1.5], life: [0.3, 0.5], size: [0.06, 0.1], col: pr.kind === 'hex' ? COL.hex : pr.kind === 'dust' ? '#ffffff' : COL.mire, int: 2.5, spr: SPR.dot });
        if (pr.kind !== 'wisporb') fx.smoke(x, y, h, 3, pr.kind === 'hex' ? '#1e0830' : '#d0c8b8', { spd: [0.2, 0.6], alpha: 0.35, size: [0.4, 0.6] });
        break;
      default:
        fx.flash(x, y, h, 1, pr.color ?? '#ffffff', 1.5, 0.1);
    }
  }
}

// ---------------------------------------------------------------- auras
function auraStart(fx, A) {
  const o = A.opts;
  switch (A.kind) {
    case 'leader': {
      const c = o.color ?? '#ff3b3b';
      A.r = o.r ?? 1.4; A.c = c;
      A.items.push(fx.decal({ x: 0, y: 0, r: A.r, style: 3, color: c, int: 1.8, color2: c, int2: 1.2, fill: 1, alpha: 0 }));
      A.items.push(fx.decal({ x: 0, y: 0, r: A.r * 1.5, style: 1, color: c, int: 0.9, alpha: 0 }));
      break;
    }
    case 'warcry':
      A.c = o.color ?? COL.gold;
      A.items.push(fx.decal({ x: 0, y: 0, r: o.r ?? 1.3, style: 1, color: A.c, int: 1.1, alpha: 0 }));
      A.items.push(fx.decal({ x: 0, y: 0, r: o.r ?? 1.3, style: 2, color: A.c, int: 1.8, color2: A.c, int2: 0.4, fill: 0.85, inner: 0.12, alpha: 0 }));
      break;
    case 'shield':
      A.r = o.r ?? 1.0;
      A.items.push(fx.sphere({ x: 0, y: 0, h: 1, r: A.r, style: 0, color: o.color ?? '#fff0c8', int: 1.2, color2: '#b8d8ff', int2: 2.2, pow: 2.2, alpha: 0 }));
      A.pop = true;
      break;
    case 'burn':
      A.items.push(fx.decal({ x: 0, y: 0, r: 1.3, style: 1, color: COL.fire, int: 1.0, alpha: 0 }));
      break;
    case 'poison':
      A.items.push(fx.decal({ x: 0, y: 0, r: 1.1, style: 1, color: COL.toxic, int: 0.8, alpha: 0 }));
      break;
    case 'root': {
      A.items.push(fx.decal({ x: 0, y: 0, r: o.r ?? 1.0, style: 7, color: '#6a9a40', int: 1.0, color2: '#3a1f5a', int2: 1.0, alpha: 0, add: 0.4 }));
      A.thorns = [];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const an = (i / n) * TAU + rand(-0.25, 0.25);
        A.thorns.push({ an, d: rand(0.45, 0.75), s: rand(0.7, 1.1), tilt: rand(0.5, 0.9), c: pick(['#2a3520', '#33281e', '#2c2433', '#3a4a26']), delay: rand(0, 0.12) });
      }
      break;
    }
    case 'slow':
      A.items.push(fx.decal({ x: 0, y: 0, r: o.r ?? 0.95, style: 7, color: COL.frost, int: 1.3, color2: '#d8f0ff', int2: 0.7, alpha: 0 }));
      break;
    case 'heal':
      A.c = o.color ?? COL.heal;
      A.items.push(fx.decal({ x: 0, y: 0, r: 1.2, style: 1, color: A.c, int: 0.9, alpha: 0 }));
      break;
    case 'stun': case 'lantern': default:
      break;
  }
}

function auraUpdate(fx, A, dt, vis) {
  const { x, y } = A;
  const g = A.h; // feet height
  const f = A.fade, t = A.t, o = A.opts;
  const emit = vis && !A.removing;
  for (const it of A.items) {
    if (it.type === 'decal') it.mesh.position.set(x, g + 0.035, y);
    else if (it.type === 'sphere') it.mesh.position.set(x, g + (o.center ?? 1.0), y);
  }
  const rate = (r) => { A.acc += r * dt; const n = Math.floor(A.acc); A.acc -= n; return emit ? n : 0; };
  switch (A.kind) {
    case 'leader': {
      const pu = 0.75 + 0.25 * sin(t * 3 + A.seed);
      A.items[0].u.uAlpha.value = f * pu;
      A.items[1].u.uAlpha.value = f * 0.55 * pu;
      for (let n = rate(9); n > 0; n--) fx.burst(true, 1, { x, y, h: g + 0.05, shape: 'ring', r: A.r * 0.9, up: [0.6, 1.4], life: [0.8, 1.4], size: [0.06, 0.1], col: A.c, int: 2.5, spr: SPR.dot, wob: 1 });
      break;
    }
    case 'warcry': {
      A.items[0].u.uAlpha.value = f * 0.5;
      A.items[1].u.uAlpha.value = f * (0.5 + 0.3 * sin(t * 4));
      for (let n = rate(10); n > 0; n--) fx.burst(true, 1, { x, y, h: g + 0.2, shape: 'disc', r: 0.6, hr: [0, 1.2], up: [0.8, 1.6], life: [0.6, 1.0], size: [0.05, 0.09], col: [A.c, '#fff0b0'], int: 3, spr: SPR.dot });
      if (vis) for (let i = 0; i < 2; i++) {
        const an = t * 3 + i * PI;
        fx.q(true, x + cos(an) * 0.75, y + sin(an) * 0.75, g + 1.1 + 0.2 * sin(t * 2 + i), 0.35, A.c, 2.5 * f, f, SPR.star4);
      }
      break;
    }
    case 'shield': {
      const it = A.items[0];
      let k = 1;
      if (A.t < 0.3) { const u = A.t / 0.3; k = 1 + 0.25 * sin(u * PI) * (1 - u) + (u < 1 ? -0.4 * (1 - u) * (1 - u) : 0); }
      const b = 1 + 0.03 * sin(t * 4);
      it.mesh.scale.set(A.r * k * b, A.r * 1.2 * k * b, A.r * k * b);
      it.u.uAlpha.value = f * (0.85 + 0.15 * sin(t * 2.5));
      if (A.t < 0.05 && !A.popped) { A.popped = true; fx.flash(x, y, g + 1, 2.4, '#fff4d8', 2, 0.18); }
      for (let n = rate(4); n > 0; n--) fx.burst(true, 1, { x, y, h: g + 1, shape: 'sphere', shell: true, r: A.r * 1.05, life: [0.4, 0.7], size: [0.06, 0.1], col: '#fff4d8', int: 2.5, spr: SPR.dot, up: [0.2, 0.5] });
      break;
    }
    case 'burn': {
      A.items[0].u.uAlpha.value = f * (0.6 + 0.25 * sin(t * 17) * sin(t * 7));
      for (let n = rate(30); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.2, 1.3), shape: 'ring', r: o.r ?? 0.42, rj: 0.15, up: [1.2, 2.2], life: [0.22, 0.42], size: [0.25, 0.42], grow: 0.2, col: [COL.fire, COL.amber], col2: '#ff2a08', int: 2.6, int2: 1, spr: SPR.flame, rot: 0, fout: 0.3 });
      for (let n = rate(6); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.3, 1.4), shape: 'ring', r: o.r ?? 0.45, up: [1, 2.5], sph: [0.3, 1], life: [0.5, 0.9], size: 0.05, stretch: 0.03, col: '#ffb040', int: 3.5, flick: 25 });
      if (Math.random() < dt * 5 && emit) fx.smoke(x, y, g + 1.5, 1, '#201410', { spd: [0.1, 0.4], up: [0.6, 1.2], alpha: 0.3, size: [0.3, 0.5] });
      if (vis) fx.lights.hold(x, y, g + 1, COL.fire, 6 * f, 4);
      break;
    }
    case 'poison': {
      A.items[0].u.uAlpha.value = f * 0.6;
      for (let n = rate(10); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.3, 1.4), shape: 'ring', r: o.r ?? 0.45, up: [0.3, 0.8], life: [0.5, 0.9], size: [0.1, 0.18], grow: 1.3, col: COL.toxic, int: 1.8, spr: SPR.bubble });
      for (let n = rate(5); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.6, 1.3), shape: 'ring', r: o.r ?? 0.42, up: [-0.5, 0], grav: 8, life: [0.3, 0.5], size: 0.06, stretch: 0.03, col: '#c8ff60', int: 2.5 });
      break;
    }
    case 'stun': {
      const H = g + (o.height ?? 2.0);
      if (vis) {
        for (let i = 0; i < 3; i++) {
          const an = t * 5 + i * TAU / 3;
          const sx = x + cos(an) * 0.45, sy = y + sin(an) * 0.45, sh = H + 0.08 * sin(an * 2);
          fx.q(true, sx, sy, sh, 0.4, '#ffe066', 1.6 * f, f, SPR.star5, t * 3 + i);
          fx.q(true, sx, sy, sh, 0.6, '#ffd040', 0.35 * f, 0.5 * f, SPR.glow);
        }
      }
      for (let n = rate(12); n > 0; n--) { const an = t * 5 + Math.floor(Math.random() * 3) * TAU / 3; fx.burst(true, 1, { x: x + cos(an) * 0.45, y: y + sin(an) * 0.45, h: H, life: [0.2, 0.35], size: 0.05, col: '#fff0a0', int: 3, spr: SPR.dot }); }
      break;
    }
    case 'root': {
      A.items[0].u.uAlpha.value = f;
      if (vis) {
        for (const th of A.thorns) {
          const k = min(1, max(0, (t - th.delay) / 0.14));
          const e = k < 1 ? 1 - (1 - k) * (1 - k) * (1 - k) : 1;
          const s = th.s * e * (A.removing ? f : 1) * (0.97 + 0.03 * sin(t * 3 + th.an));
          if (s < 0.01) continue;
          const px = x + cos(th.an) * th.d, py = y + sin(th.an) * th.d;
          fx.thorns.draw(px, g, py, -cos(th.an) * th.tilt, 1, -sin(th.an) * th.tilt, s, th.c);
        }
      }
      for (let n = rate(5); n > 0; n--) fx.burst(true, 1, { x, y, h: g + 0.1, shape: 'disc', r: 0.8, up: [0.3, 0.8], life: [0.6, 1], size: 0.05, col: ['#9ad060', '#a070ff'], int: 2, spr: SPR.dot });
      break;
    }
    case 'slow': {
      A.items[0].u.uAlpha.value = f * 0.8;
      for (let n = rate(9); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.8, 1.9), shape: 'disc', r: 0.75, r0: 0.4, up: [-0.6, -0.2], wob: 1.5, life: [0.6, 1.0], size: [0.06, 0.1], col: ['#bfe8ff', '#ffffff'], int: 2.2, spr: SPR.flake, spin: [1, 3] });
      for (let n = rate(2); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.3, 1.5), j: 0.8, life: [0.2, 0.35], size: [0.2, 0.3], grow: 0.3, col: '#d8f4ff', int: 2.5, spr: SPR.star4, rot: 0 });
      break;
    }
    case 'heal': {
      A.items[0].u.uAlpha.value = f * (0.5 + 0.15 * sin(t * 3));
      for (let n = rate(16); n > 0; n--) fx.burst(true, 1, { x, y, h: g + 0.15, shape: 'disc', r: 0.7, r0: 0.4, up: [0.8, 1.6], life: [0.7, 1.2], size: [0.06, 0.11], col: [A.c, COL.healGreen], int: 2.6, spr: SPR.dot, wob: 1 });
      for (let n = rate(2); n > 0; n--) fx.burst(true, 1, { x, y, h: g + rand(0.4, 1.6), j: 0.8, up: [0.4, 0.8], life: [0.4, 0.6], size: [0.18, 0.26], grow: 0.4, col: '#fff4d0', int: 2.5, spr: SPR.star4, rot: 0 });
      break;
    }
    case 'lantern': {
      const lh = g + (o.height ?? 0.9);
      const ox = o.offsetX ?? 0, oy = o.offsetY ?? 0;
      for (let n = rate(o.rate ?? 7); n > 0; n--) fx.burst(true, 1, { x: x + ox, y: y + oy, h: lh, j: 0.35, up: [0.3, 0.9], wob: 1.2, life: [0.8, 1.5], size: [0.035, 0.065], col: [COL.amber, COL.ember], int: 3.5, spr: SPR.dot, flick: 12, drag: 0.5 });
      break;
    }
  }
}

// ---------------------------------------------------------------- loot beams
function beamStart(fx, B) {
  const c = RARITY_COL[B.rarity] ?? RARITY_COL[2];
  const H = 4 + B.rarity * 1.6;
  B.c = c; B.H = H;
  B.items.push(fx.column({ x: B.x, y: B.y, r: 0.4 + 0.05 * B.rarity, height: H, style: B.rarity >= 4 ? 1 : 0, color: c, int: 1.0, color2: c, int2: 2.0, alpha: 0 }));
  B.items.push(fx.column({ x: B.x, y: B.y, r: 0.11, height: H * 1.15, style: 0, color: c, int: 2.4, color2: '#ffffff', int2: 3.5, alpha: 0 }));
  B.items.push(fx.decal({ x: B.x, y: B.y, r: 1.3 + 0.1 * B.rarity, style: 1, color: c, int: 1.4, alpha: 0 }));
  B.items.push(fx.decal({ x: B.x, y: B.y, r: 0.9, style: 3, color: c, int: 1.0, color2: c, int2: 0.6, fill: 1, alpha: 0 }));
  fx.flash(B.x, B.y, 0.4, 2.5, c, 3, 0.3);
  fx.burst(true, 14, { x: B.x, y: B.y, h: 0.2, sph: [1, 3], up: [1, 4], grav: 4, life: [0.4, 0.8], size: [0.05, 0.09], col: [c, '#ffffff'], int: 3, spr: SPR.dot });
}

function beamUpdate(fx, B, dt) {
  const f = B.fade, t = B.t;
  const pu = 0.85 + 0.15 * sin(t * 3 + B.x);
  B.items[0].u.uAlpha.value = f * pu * 0.85;
  B.items[1].u.uAlpha.value = f * pu;
  B.items[2].u.uAlpha.value = f * 0.6 * pu;
  B.items[3].u.uAlpha.value = f * 0.45;
  if (B.removing) return;
  B.acc += dt * (2 + B.rarity * 1.5);
  while (B.acc >= 1) {
    B.acc -= 1;
    fx.burst(true, 1, { x: B.x, y: B.y, h: 0.1, shape: 'disc', r: 0.3, up: [0.8, 2.0], life: [1.0, 2.0], size: [0.05, 0.09], col: [B.c, '#ffffff'], int: 3, spr: SPR.dot, wob: 0.5, flick: B.rarity >= 3 ? 12 : 0 });
    if (B.rarity >= 4) fx.burst(true, 1, { x: B.x, y: B.y, h: 0.1, shape: 'disc', r: 0.25, up: [1, 2], life: [0.3, 0.5], size: [0.25, 0.4], grow: 0.2, col: [COL.fire, COL.amber], col2: '#ff2a08', int: 2.5, int2: 1, spr: SPR.flame, rot: 0 });
  }
}

// ================================================================ RECIPES
export const RECIPES = {
  // ------------------------------------------------ warden
  strike(fx, p) {
    const { x, y } = p, a = p.a ?? 0, r = p.r ?? 2.6 * fx._sc;
    const arc = p.arc ?? 2.3;
    slash(fx, { x, y, h: 1.0, r, a, arc, color: p.color ?? '#ffd49a', hot: '#fff6ea', int: 1.1, int2: 1.7, trail: 1.5, sweep: 0.12, hold: 0.24 });
    fx.smoke(x, y, 0.15, 6, COL.dust, { shape: 'arc', a, arc, r: r * 0.95, r0: r * 0.5, out: true, spd: [0.6, 1.6], up: [0.1, 0.5], alpha: 0.25, size: [0.4, 0.7], life: [0.6, 1.0] });
  },
  bash(fx, p) {
    const a = p.a ?? 0;
    const tx = p.tx ?? p.x + cos(a) * 1.1, ty = p.ty ?? p.y + sin(a) * 1.1, h = p.z ?? 1.0;
    const c = p.color ?? '#ffe2a8';
    fx.flash(tx, ty, h, 2.6, c, 4, 0.14);
    fx.flash(tx, ty, h, 1.2, '#ffffff', 5, 0.07, SPR.core);
    ringSprite(fx, tx, ty, h, 0.6, 6, c, 2.5, 0.25);
    fx.burst(true, 2, { x: tx, y: ty, h, spr: SPR.star4, size: 2.2, grow: 0.5, col: '#ffffff', int: 3, life: 0.16, rot: [0, 0.8], fin: 0.01 });
    fx.sparks(tx, ty, h, 18, '#ffd090', { spd: [5, 12], up: [0, 5], sph: [0, 3], life: [0.2, 0.45], col2: COL.ember });
    fx.shock(tx, ty, 1.9, 0.3, '#ffcf80', 2.2, { thick: 0.25 });
    fx.smoke(tx, ty, 0.2, 4, COL.dust, { spd: [1, 2], alpha: 0.3 });
    fx.lights.flash(tx, ty, h + 0.5, '#ffd8a0', 40, 7, 0.2);
    fx.addShake(0.12);
  },
  leap_land(fx, p) {
    const { x, y } = p, r = p.r ?? 3;
    const c = p.color ?? '#ffcf8a';
    fx.flash(x, y, 0.6, 4.5, '#fff0d0', 3.5, 0.18);
    fx.shock(x, y, r * 1.25, 0.45, c, 2.8, { thick: 0.22, color2: COL.ember, int2: 1.2 });
    fx.shock(x, y, r * 0.8, 0.35, '#fff4e0', 1.5, { thick: 0.12, delay: 0.05 });
    fx.scorch(x, y, r * 0.75, 2.2, COL.ember, '#000', 0.7, 0.8);
    crackStar(fx, x, y, 5, r * 0.95, COL.ember, 1.6);
    fx.debris(x, y, 14, { spd: [2, 6], up: [5, 10], r: r * 0.4, size: [0.12, 0.32] });
    fx.smoke(x, y, 0.2, 24, COL.dust, { shape: 'ring', r: 0.6, out: true, spd: [4, 8], up: [0.2, 1.2], drag: 3, size: [0.7, 1.1], grow: 2.6, alpha: 0.45, life: [0.8, 1.4] });
    fx.sparks(x, y, 0.4, 24, '#ffc070', { spd: [5, 12], up: [2, 7], life: [0.25, 0.6] });
    for (let i = 0; i < 6; i++) {
      const an = i / 6 * TAU + rand(-0.3, 0.3);
      fx.spike(fx.spikes, x + cos(an) * r * 0.6, y + sin(an) * r * 0.6, rand(0.35, 0.55), rand(0.5, 0.9), rand(0.7, 1.0), pick(['#4a443e', '#3d3833', '#57504a']), 0.6, an);
    }
    fx.lights.flash(x, y, 1.2, '#ffc080', 80, 10, 0.35);
    fx.addShake(0.5);
  },
  warcry(fx, p) {
    const { x, y } = p, r = p.r ?? 8, c = p.color ?? COL.gold;
    fx.shock(x, y, r, 0.6, c, 3.0, { thick: 0.1, color2: COL.amber, int2: 0.8 });
    fx.shock(x, y, r * 0.7, 0.55, '#fff0b0', 1.4, { thick: 0.06, delay: 0.1 });
    fx.glow(x, y, 2.6, c, 1.6, 0.8);
    for (let i = 0; i < 3; i++) fx.later(i * 0.08, () => fx.burst(true, 1, { x, y, h: 1.7, spr: SPR.ring, size: 1.0, grow: 7, col: c, int: 1.6, alpha: 0.6, life: 0.45, rot: 0, fin: 0.02, fout: 0.2 }));
    fx.burst(true, 40, { x, y, h: 1.2, shape: 'disc', r: 0.6, out: true, spd: [5, 11], up: [1, 4], drag: 3, life: [0.5, 1.0], size: [0.08, 0.15], col: [c, '#fff2c0'], int: 3, spr: SPR.dot, stretch: 0.03 });
    fx.burst(true, 18, { x, y, h: 0.2, shape: 'ring', r: 1.2, out: true, spd: [1, 3], up: [1.5, 3.5], life: [0.8, 1.4], size: [0.25, 0.4], grow: 0.4, col: c, int: 2.5, spr: SPR.star4, rot: 0 });
    const cl = fx.column({ x, y, r: 0.9, height: 4.5, style: 0, color: c, int: 1.5, color2: '#fff6d0', int2: 3 });
    fx.anim(0.55, (k) => { cl.u.uAlpha.value = (1 - k) * (1 - k); cl.mesh.scale.x = cl.mesh.scale.z = 0.9 + k * 0.9; }, null, [cl]);
    fx.lights.flash(x, y, 2, c, 60, 12, 0.5);
    fx.addShake(0.15);
  },
  whirl(fx, p) {
    const dur = p.dur ?? 1.2, r = p.r ?? 2.4, c = p.color ?? '#ffd49a';
    const pos = { x: p.x, y: p.y };
    srcPos(p, pos);
    const spins = p.spins ?? 3, total = spins * TAU, a0 = p.a ?? 0;
    const d1 = fx.decal({ x: pos.x, y: pos.y, h: 0.95, r, style: 5, color: c, int: 1.6, color2: '#fff6e8', int2: 2.2, ang: a0, arc: total, inner: 2.4, wrap: true });
    const d2 = fx.decal({ x: pos.x, y: pos.y, h: 0.6, r: r * 0.88, style: 5, color: COL.amber, int: 0.8, color2: '#ffe0b0', int2: 0.8, ang: a0 - 0.3, arc: total, inner: 1.8, wrap: true, alpha: 0.5 });
    const ring = fx.decal({ x: pos.x, y: pos.y, r: r * 1.08, style: 2, color: COL.dust, int: 0.7, color2: COL.dust, int2: 0.2, fill: 0.85, inner: 0.12, alpha: 0 });
    let acc = 0;
    fx.anim(dur + 0.25, (k, t, dt) => {
      srcPos(p, pos);
      d1.mesh.position.set(pos.x, 0.95, pos.y); d2.mesh.position.set(pos.x, 0.6, pos.y); ring.mesh.position.set(pos.x, 0.04, pos.y);
      const u = min(1, t / dur);
      d1.u.uFill.value = u; d2.u.uFill.value = u;
      const fa = min(1, t / 0.08) * (t > dur ? max(0, 1 - (t - dur) / 0.25) : 1);
      d1.u.uAlpha.value = fa; d2.u.uAlpha.value = fa * 0.5; ring.u.uAlpha.value = fa * 0.4;
      if (t < dur) {
        const ha = a0 + u * total;
        fx.sparks(pos.x + cos(ha) * r * 0.92, pos.y + sin(ha) * r * 0.92, 0.95, 1, '#ffe2b0', { dir: ha + PI / 2, cone: 0.4, spd: [5, 9], up: [0, 2], life: [0.12, 0.25] });
        acc += dt * 22;
        while (acc >= 1) { acc--; fx.smoke(pos.x + cos(ha) * r * 0.8, pos.y + sin(ha) * r * 0.8, 0.15, 1, COL.dust, { spd: [1, 2.5], dir: ha + PI / 2, alpha: 0.22, size: [0.5, 0.8] }); }
      }
    }, null, [d1, d2, ring]);
  },
  quake(fx, p) {
    const { x, y } = p, a = p.a ?? 0, len = p.len ?? 9, c = p.color ?? COL.ember;
    const ca = cos(a), sa = sin(a);
    const crack = fx.decal({ x, y, rect: true, a, len, w: 1.8, style: 9, color: c, int: 1.7, color2: COL.amber, int2: 0.35 });
    const travel = 0.5, step = 0.75, n = Math.ceil(len / step);
    fx.anim(travel + 1.6, (k, t) => {
      crack.u.uFill.value = min(1, t / travel + 0.05);
      crack.u.uAlpha.value = t < travel + 0.6 ? 1 : max(0, 1 - (t - travel - 0.6) / 1.0);
    }, null, [crack]);
    for (let i = 1; i <= n; i++) {
      const d = min(len, i * step);
      fx.later(d / len * travel, () => {
        const px = x + ca * d, py = y + sa * d;
        const m = 2 + (Math.random() < 0.5 ? 1 : 0);
        for (let j = 0; j < m; j++) {
          const off = (Math.random() - 0.5) * 1.3;
          const sx = px - sa * off + ca * (Math.random() - 0.5) * 0.4, sy = py + ca * off + sa * (Math.random() - 0.5) * 0.4;
          const lean = a + (off > 0 ? PI / 2 : -PI / 2) * 0.8 + rand(-0.3, 0.3);
          fx.spike(fx.spikes, sx, sy, rand(0.45, 0.7), rand(0.7, 1.25) * (0.75 + 0.45 * i / n), rand(0.95, 1.25), pick(['#4a443e', '#3d3833', '#57504a']), 0.5, lean, 0.07);
        }
        fx.debris(px, py, 2, { spd: [1, 3], up: [4, 8], size: [0.1, 0.22] });
        fx.smoke(px, py, 0.2, 3, COL.dust, { spd: [0.8, 2], up: [0.5, 1.5], alpha: 0.4, size: [0.6, 1.0] });
        fx.sparks(px, py, 0.3, 4, '#ffb060', { up: [3, 7], spd: [1, 4] });
        fx.flash(px, py, 0.4, 1.8, c, 2, 0.15, SPR.glow);
        fx.addShake(0.05);
      });
    }
    fx.lights.flash(x + ca * len * 0.5, y + sa * len * 0.5, 1, c, 50, 10, 0.8);
  },

  // ------------------------------------------------ stalker
  shot(fx, p) {
    const a = p.a ?? 0, hx = p.x + cos(a) * 0.7, hy = p.y + sin(a) * 0.7, h = p.z ?? 1.3, c = p.color ?? '#eaffd8';
    fx.flash(hx, hy, h, 1.0, c, 3, 0.08);
    fx.burst(true, 1, { x: hx, y: hy, h, spr: SPR.star4, size: 1.3, grow: 0.4, col: '#ffffff', int: 2.5, life: 0.12, rot: 0, fin: 0.01 });
    fx.burst(true, 6, { x: hx, y: hy, h, dir: a, cone: 0.25, spd: [8, 16], up: [-0.5, 0.5], life: [0.08, 0.16], size: 0.05, stretch: 0.03, col: c, int: 3, drag: 4 });
    ringSprite(fx, hx, hy, h, 0.25, 5, c, 1.5, 0.16, 0.6);
  },
  multi(fx, p) {
    const a = p.a ?? 0, hx = p.x + cos(a) * 0.7, hy = p.y + sin(a) * 0.7, h = p.z ?? 1.3, c = p.color ?? '#d8ffc0';
    fx.flash(hx, hy, h, 1.5, c, 3, 0.1);
    for (let k = -2; k <= 2; k++) {
      fx.burst(true, 3, { x: hx, y: hy, h, dir: a + k * 0.16, cone: 0.03, spd: [14, 24], life: [0.1, 0.16], size: 0.07, stretch: 0.035, col: c, int: 3, drag: 3 });
    }
    slash(fx, { x: p.x, y: p.y, h: h - 0.1, r: 1.8, a, arc: 0.9, color: '#b8f0a0', hot: '#f0ffe8', int: 1.2, int2: 1.6, trail: 0.8, sweep: 0.06, hold: 0.14, under: false, sparks: false });
    ringSprite(fx, hx, hy, h, 0.3, 5, c, 1.5, 0.18, 0.6);
  },
  roll(fx, p) {
    const a = p.a ?? 0;
    const x0 = p.x, y0 = p.y, tx = p.tx ?? x0 + cos(a) * 5, ty = p.ty ?? y0 + sin(a) * 5;
    const dir = atan2(ty - y0, tx - x0);
    let acc = 0;
    fx.anim(p.dur ?? 0.35, (k, t, dt) => {
      acc += dt * 50;
      while (acc >= 1) {
        acc--;
        const u = min(1, k + Math.random() * 0.05);
        const px = lerp(x0, tx, u), py = lerp(y0, ty, u);
        fx.smoke(px, py, 0.15, 1, COL.dust, { j: 0.5, spd: [0.3, 1.2], dir: dir + PI, cone: 1.2, up: [0.1, 0.5], alpha: 0.35, size: [0.4, 0.7], grow: 2.4, life: [0.6, 1.0] });
        if (Math.random() < 0.3) fx.burst(false, 1, { x: px, y: py, h: 0.1, j: 0.4, spr: SPR.flake, col: '#6a5a40', alpha: 1, up: [1, 2.5], spd: [0.5, 1.5], grav: 9, size: [0.05, 0.09], life: [0.4, 0.7], spin: [3, 8], floor: true });
      }
    });
  },
  trap_throw(fx, p) {
    const x0 = p.x, y0 = p.y, a = p.a ?? 0;
    const tx = p.tx ?? x0 + cos(a) * 5, ty = p.ty ?? y0 + sin(a) * 5;
    const dist = hypot(tx - x0, ty - y0);
    const dur = p.dur ?? clampDur(0.25 + dist * 0.04), H = 1.2 + dist * 0.15;
    let acc = 0;
    fx.anim(dur, (k, t, dt) => {
      const px = lerp(x0, tx, k), py = lerp(y0, ty, k), ph = lerp(1.2, 0.1, k) + 4 * H * k * (1 - k) * 0.6;
      fx.q(false, px, py, ph, 0.45, '#1e1a14', 1, 1, SPR.shard, t * 14);
      fx.q(true, px, py, ph, 0.3, '#d8ffb0', 2, 0.8, SPR.dot);
      acc += dt * 40;
      while (acc >= 1) { acc--; fx.burst(true, 1, { x: px, y: py, h: ph, j: 0.1, life: [0.2, 0.35], size: [0.04, 0.07], col: ['#b8f0a0', '#a070ff'], int: 2.5, spr: SPR.dot }); }
    }, () => {
      fx.smoke(tx, ty, 0.1, 4, COL.dust, { spd: [0.5, 1.5], up: [0.1, 0.4], alpha: 0.35, size: [0.4, 0.6] });
      fx.burst(true, 1, { x: tx, y: ty, h: 0.3, spr: SPR.star4, size: 0.8, grow: 0.3, col: '#e0ffc8', int: 2.5, life: 0.2, rot: 0 });
    });
  },
  trap(fx, p) {
    const { x, y } = p, r = p.r ?? 2.5, c = p.color ?? '#8fd060';
    for (let i = 0; i < 16; i++) {
      const an = Math.random() * TAU, d = Math.sqrt(Math.random()) * r * 0.9;
      fx.spike(fx.thorns, x + cos(an) * d, y + sin(an) * d, rand(0.9, 1.4), rand(0.8, 1.3), rand(1.3, 1.8), pick(['#2a3520', '#33281e', '#2c2433', '#3a4a26']), 0.9, an + rand(-0.5, 0.5), 0.07);
    }
    const ring = fx.decal({ x, y, r: r * 1.05, style: 7, color: c, int: 1.5, color2: '#3a1f5a', int2: 1.0, add: 0.4 });
    fx.anim(1.7, (k) => { ring.u.uAlpha.value = k < 0.05 ? k / 0.05 : k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; }, null, [ring]);
    fx.flash(x, y, 0.4, r * 1.3, '#a8e070', 2.2, 0.16, SPR.glow);
    fx.burst(false, 22, { x, y, h: 0.3, shape: 'disc', r: r * 0.5, out: true, spr: SPR.shard, col: ['#1c2416', '#241a2c'], alpha: 1, spd: [3, 7], up: [2, 5], grav: 12, size: [0.1, 0.18], life: [0.5, 0.8], spin: [5, 12], floor: true });
    fx.burst(true, 18, { x, y, h: 0.1, shape: 'disc', r, up: [0.8, 2], life: [0.6, 1.1], size: [0.05, 0.09], col: [c, '#a070ff'], int: 2.8, spr: SPR.dot, wob: 1.5 });
    fx.sparks(x, y, 0.3, 10, '#c0ff90', { spd: [2, 6], up: [1, 4], col2: '#7040c0' });
    fx.lights.flash(x, y, 1, c, 30, 8, 0.3);
  },
  pierce_charge(fx, p) {
    const a = p.a ?? 0, hx = p.x + cos(a) * 0.6, hy = p.y + sin(a) * 0.6, h = p.z ?? 1.25, dur = p.dur ?? 0.6, c = p.color ?? COL.gloam;
    let acc = 0;
    fx.anim(dur, (k, t, dt) => {
      acc += dt * 80;
      while (acc >= 1) {
        acc--;
        fx.burst(true, 1, { x: hx, y: hy, h, shape: 'sphere', shell: true, r: 1.7 * (1 - k * 0.4), vin: [1, 2.5], pull: 40, drag: 2.5, life: [0.25, 0.4], size: [0.06, 0.12], stretch: 0.04, col: [c, '#d8c0ff'], int: 3, fin: 0.25, fout: 0.6 });
      }
      const s = 0.3 + k * 0.9;
      fx.q(true, hx, hy, h, s * 2.4, c, 1.2, 0.6, SPR.glow);
      fx.q(true, hx, hy, h, s, '#efe6ff', 3, 1, SPR.core);
      fx.q(true, hx, hy, h, s * 1.6, c, 1.5, 0.5, SPR.ring, t * 4);
      if (Math.random() < dt * 14) fx.bolt(hx, hy, h, hx + rand(-1, 1) * s * 1.6, hy + rand(-1, 1) * s * 1.6, h + rand(-0.6, 0.6), c, 2.5, 0.03, 3, 0.3);
      fx.lights.hold(hx, hy, h, c, 8 + k * 25, 6);
    }, () => fx.flash(hx, hy, h, 2.6, '#d8c8ff', 3, 0.1));
  },
  rain(fx, p) {
    const { x, y } = p, r = p.r ?? 3.5, dur = p.dur ?? 2, c = p.color ?? '#d8ffc0';
    const ring = fx.decal({ x, y, r: r * 1.02, style: 3, color: '#a8e890', int: 1.0, color2: '#e0ffd0', int2: 0.6, fill: 1, alpha: 0 });
    let acc = 0;
    const ldx = 0.32, ldz = -0.18; // lean of falling arrows
    const L = hypot(ldx, 1, ldz), dX = ldx / L, dY = -1 / L, dZ = ldz / L;
    const spd = 30;
    const spawn = () => {
      const an = Math.random() * TAU, rad = Math.sqrt(Math.random()) * r;
      const gx = x + cos(an) * rad, gy = y + sin(an) * rad;
      const H = rand(10, 13);
      const T = (H - 0.15) / (spd * -dY);
      const sx = gx - dX * spd * T, sz = gy - dZ * spd * T;
      fx.arrows.spawn(2, sx, H, sz, dX * spd, dY * spd, dZ * spd, 1.15, T + 0.75, '#d8ccb0');
      fx.burst(true, 1, { x: sx, y: sz, h: H, dir: atan2(dZ, dX), spd: hypot(dX, dZ) * spd, up: dY * spd, life: T, size: 0.09, stretch: 0.035, col: c, int: 2.2, alpha: 0.7, fin: 0.2, fout: 0.85 });
      fx.later(T, () => {
        fx.smoke(gx, gy, 0.1, 1, COL.dust, { spd: [0.3, 1], up: [0.2, 0.6], size: [0.3, 0.5], alpha: 0.35, life: [0.5, 0.8] });
        fx.sparks(gx, gy, 0.15, 3, '#ffe8c0', { spd: [1.5, 4], up: [1, 3], life: [0.1, 0.25] });
        fx.flash(gx, gy, 0.2, 0.7, c, 2, 0.08);
      });
    };
    fx.anim(dur + 0.6, (k, t, dt) => {
      ring.u.uAlpha.value = 0.5 * min(1, t / 0.2) * (t > dur ? max(0, 1 - (t - dur) / 0.6) : 1);
      if (t < dur) { acc += dt * 30; while (acc >= 1) { acc--; spawn(); } }
    }, null, [ring]);
  },

  // ------------------------------------------------ lampwright
  ember_cast(fx, p) {
    const a = p.a ?? 0, hx = p.x + cos(a) * 0.55, hy = p.y + sin(a) * 0.55, h = p.z ?? 1.3;
    fx.flash(hx, hy, h, 1.5, '#ffd27a', 4, 0.1);
    fx.burst(true, 10, { x: hx, y: hy, h, dir: a, cone: 0.6, spd: [3, 7], up: [0, 2], life: [0.2, 0.4], size: [0.05, 0.09], stretch: 0.04, col: [COL.ember, '#ffd080'], int: 4, drag: 3, grav: 2 });
    fx.burst(true, 6, { x: hx, y: hy, h, spr: SPR.flame, rot: 0, size: [0.3, 0.45], grow: 0.3, up: [1, 2], spd: [0.5, 1.5], dir: a, cone: 0.8, life: [0.2, 0.3], col: [COL.fire, COL.amber], col2: COL.ember, int: 3 });
    fx.lights.flash(hx, hy, h, COL.fire, 25, 6, 0.15);
  },
  flare(fx, p) {
    const { x, y } = p, r = p.r ?? 4.5, c = p.color ?? '#fff1c8';
    const sp = fx.sphere({ x, y, h: 1.0, r: 0.5, style: 1, color: '#ffd27a', int: 3, color2: '#ffffff', int2: 3, fill: 1, pow: 1.5 });
    fx.anim(0.42, (k) => { const e = 1 - (1 - k) ** 3; sp.mesh.scale.setScalar(0.5 + e * r * 0.85); sp.u.uAlpha.value = (1 - k) ** 2; sp.u.uFill.value = 1 - k; }, null, [sp]);
    fx.flash(x, y, 1.2, 11, c, 3, 0.3, SPR.glow, 1.2);
    fx.flash(x, y, 1.2, 7, '#ffffff', 6, 0.16, SPR.star4, 1.5);
    fx.shock(x, y, r * 1.1, 0.4, '#ffe9b0', 4, { thick: 0.2, color2: COL.amber, int2: 1.5 });
    fx.glow(x, y, r * 1.4, '#ffd27a', 2.0, 0.6);
    fx.burst(true, 30, { x, y, h: 1.0, shape: 'sphere', shell: true, r: 0.3, out: true, spd: [18, 30], up: [-2, 5], life: [0.18, 0.3], size: [0.12, 0.2], stretch: 0.06, col: ['#ffffff', '#ffe0a0'], int: 6, drag: 3, fout: 0.2 });
    fx.burst(true, 30, { x, y, h: 1.0, shape: 'disc', r: r * 0.9, up: [0.3, 1.5], life: [0.4, 0.8], size: [0.3, 0.6], grow: 0.2, col: ['#fff6e0', COL.gold], int: 4, spr: SPR.star4, rot: 0, fin: 0.02 });
    fx.lights.flash(x, y, 2.5, '#ffe6b0', 400, 14, 0.45);
    fx.addShake(0.12);
  },
  mend(fx, p) {
    const { x, y } = p, r = p.r ?? 6, c = p.color ?? COL.heal, g = COL.healGreen;
    fx.shock(x, y, r, 0.85, c, 2.0, { thick: 0.12, color2: g, int2: 0.6, ease: 1.6 });
    const rune = fx.decal({ x, y, r: r * 0.55, style: 3, color: c, int: 1.3, color2: g, int2: 1, fill: 1, alpha: 0 });
    fx.anim(1.3, (k) => { rune.u.uAlpha.value = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; rune.mesh.scale.setScalar(r * (0.5 + 0.1 * k)); }, null, [rune]);
    fx.glow(x, y, r * 0.8, c, 0.8, 1.2, 0.7);
    fx.burst(true, 70, { x, y, h: 0.1, shape: 'disc', r: r * 0.85, up: [0.8, 2.2], life: [0.8, 1.6], size: [0.07, 0.14], col: [c, g], int: 3, spr: SPR.dot, wob: 1.5, drag: 0.5, flick: 10 });
    fx.burst(true, 14, { x, y, h: 0.4, shape: 'disc', r: r * 0.6, up: [0.6, 1.2], life: [0.6, 1.0], size: [0.35, 0.5], grow: 0.3, col: '#fff4d0', int: 3, spr: SPR.star4, rot: 0 });
    fx.lights.flash(x, y, 1.5, c, 50, 12, 0.8);
  },
  blink_out(fx, p) {
    const { x, y } = p, c = p.color ?? COL.amber;
    fx.flash(x, y, 1.0, 3, '#fff0c0', 4, 0.15);
    fx.sparks(x, y, 1.0, 30, c, { sph: [3, 9], spd: 0, up: [-1, 3], life: [0.25, 0.5], grav: 3, col2: COL.ember });
    fx.burst(true, 20, { x, y, h: 1.0, shape: 'sphere', r: 0.6, up: [0.5, 2], life: [0.4, 0.8], size: [0.06, 0.1], col: [c, '#ffe8b0'], int: 3, spr: SPR.dot, drag: 1, flick: 20 });
    const cl = fx.column({ x, y, r: 0.5, height: 3.5, style: 0, color: c, int: 2, color2: '#ffffff', int2: 4 });
    fx.anim(0.3, (k) => { cl.u.uAlpha.value = 1 - k; cl.mesh.scale.x = cl.mesh.scale.z = 0.5 * (1 - k) + 0.05; }, null, [cl]);
    fx.smoke(x, y, 0.4, 6, '#3a3040', { spd: [0.5, 1.5], alpha: 0.35 });
    fx.lights.flash(x, y, 1.2, c, 30, 6, 0.25);
  },
  blink_in(fx, p) {
    const { x, y } = p, c = p.color ?? COL.amber;
    fx.burst(true, 28, { x, y, h: 1.0, shape: 'sphere', shell: true, r: 2.2, vin: [8, 12], life: [0.16, 0.2], size: 0.07, stretch: 0.04, col: [c, '#fff0c0'], int: 3, fin: 0.3, fout: 0.8 });
    fx.later(0.15, () => {
      fx.flash(x, y, 1.0, 3.2, '#fff0c0', 4, 0.16);
      fx.shock(x, y, 1.9, 0.3, c, 2.2, { thick: 0.25 });
      fx.sparks(x, y, 0.6, 16, c, { spd: [2, 5], up: [1, 5], life: [0.3, 0.6], grav: 6, col2: COL.ember });
      const cl = fx.column({ x, y, r: 0.45, height: 3.5, style: 0, color: c, int: 2, color2: '#ffffff', int2: 4 });
      fx.anim(0.3, (k) => { cl.u.uAlpha.value = 1 - k; cl.mesh.scale.x = cl.mesh.scale.z = 0.05 + 0.6 * k; }, null, [cl]);
      fx.lights.flash(x, y, 1.2, c, 30, 6, 0.25);
    });
  },
  pillar_warn(fx, p) {
    const { x, y } = p, r = p.r ?? 2.2, dur = p.dur ?? 0.6, c = p.color ?? COL.amber;
    const rune = fx.decal({ x, y, r, style: 3, color: c, int: 1.8, color2: '#fff0c0', int2: 1.5, fill: 0, alpha: 0 });
    const gl = fx.decal({ x, y, r: r * 1.2, style: 1, color: COL.ember, int: 1.0, alpha: 0 });
    fx.anim(dur + 0.15, (k, t, dt) => {
      const u = min(1, t / dur);
      const fo = t < dur ? 1 : max(0, 1 - (t - dur) / 0.15);
      rune.u.uFill.value = u; rune.u.uAlpha.value = (0.5 + 0.5 * u) * fo;
      gl.u.uAlpha.value = u * 0.8 * fo;
      if (Math.random() < dt * 40) fx.burst(true, 1, { x, y, h: 0.05, shape: 'ring', r: r * 0.93, up: [1, 3], life: [0.3, 0.5], size: [0.05, 0.09], stretch: 0.04, col: c, int: 3 });
    }, null, [rune, gl]);
  },
  pillar(fx, p) {
    const { x, y } = p, r = p.r ?? 2.2, H = 16;
    const outer = fx.column({ x, y, r: r * 0.85, height: H, style: 1, color: '#ff6a18', int: 2.2, color2: '#ffe2a0', int2: 3.5 });
    const inner = fx.column({ x, y, r: r * 0.3, height: H, style: 0, color: '#ffc060', int: 2, color2: '#ffffff', int2: 3.5 });
    const dropT = 0.12, dur = 0.95;
    fx.anim(dur, (k, t) => {
      const bottom = t < dropT ? H * (1 - t / dropT) : 0;
      for (const it of [outer, inner]) { it.mesh.position.y = bottom; it.mesh.scale.y = max(0.01, H - bottom); }
      const fade = t < 0.5 ? 1 : max(0, 1 - (t - 0.5) / 0.45);
      const wob = 1 + 0.08 * sin(t * 40);
      outer.mesh.scale.x = outer.mesh.scale.z = r * 0.85 * wob * (0.6 + 0.4 * fade);
      inner.mesh.scale.x = inner.mesh.scale.z = r * 0.38 * (0.4 + 0.6 * fade);
      outer.u.uAlpha.value = fade; inner.u.uAlpha.value = fade;
      if (t > dropT && t < 0.6) fx.lights.hold(x, y, 2, COL.fire, 160, 14);
    }, null, [outer, inner]);
    fx.later(dropT, () => {
      fx.flash(x, y, 1, 8, '#fff0c0', 5, 0.25, SPR.glow);
      fx.shock(x, y, r * 1.8, 0.45, '#ffc060', 3.5, { thick: 0.2, color2: COL.ember, int2: 1.2 });
      fx.scorch(x, y, r * 1.2, 3.0, COL.ember, '#000', 0.8, 1);
      fx.burst(true, 50, { x, y, h: 0.3, shape: 'disc', r: r * 0.7, out: true, spd: [1, 4], up: [2, 6], life: [0.4, 0.8], size: [0.5, 0.9], grow: 0.3, col: [COL.fire, COL.amber], col2: '#ff3a10', int: 3, int2: 1.5, spr: SPR.flame, rot: 0, drag: 1.5 });
      fx.sparks(x, y, 0.5, 40, '#ffb060', { spd: [3, 9], up: [3, 10], life: [0.4, 0.9], grav: 8, col2: COL.ember });
      fx.smoke(x, y, 0.5, 10, '#2a2020', { shape: 'disc', r, up: [1, 2.5], spd: [1, 3], out: true, alpha: 0.4, size: [0.8, 1.2], life: [1, 1.6] });
      fx.debris(x, y, 6, { spd: [2, 5], up: [4, 8], r: r * 0.6, col: '#3a302a' });
      fx.lights.flash(x, y, 2, '#ffb060', 250, 14, 0.6);
      fx.addShake(0.25);
    });
  },
  sentinel_summon(fx, p) {
    const { x, y } = p, h = p.z ?? 1.6, c = p.color ?? COL.amber;
    fx.burst(true, 40, { x, y, h: 0.1, shape: 'ring', r: 1.0, orbit: [3, 5], up: [1.2, 2.2], drag: 0.5, life: [0.6, 1.0], size: [0.06, 0.12], stretch: 0.03, col: [c, '#ffe8b0'], int: 3, spr: SPR.dot });
    fx.shock(x, y, 1.8, 0.5, c, 2, { thick: 0.2 });
    fx.later(0.35, () => {
      fx.flash(x, y, h, 3, '#fff0c0', 4, 0.2);
      ringSprite(fx, x, y, h, 0.5, 6, c, 2.5, 0.35);
      fx.sparks(x, y, h, 14, c, { sph: [2, 5], spd: 0, up: [0, 2], grav: 3 });
      fx.lights.flash(x, y, h, c, 40, 8, 0.4);
    });
  },

  // ------------------------------------------------ monsters
  m_claw(fx, p) {
    const a = p.a ?? 0, h = p.z ?? 1.0, c = p.color ?? '#ff4a3a';
    const cx = p.x + cos(a) * 0.9, cy = p.y + sin(a) * 0.9;
    const px = -sin(a), py = cos(a);
    fx.anim(0.22, (k) => {
      const grow = min(1, k / 0.35), fade = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
      for (let i = -1; i <= 1; i++) {
        const ox = cos(a) * i * 0.3, oy = sin(a) * i * 0.3, L = 1.0;
        const sx = cx + ox + px * L, sy = cy + oy + py * L, sh = h + 0.5;
        const ex = cx + ox - px * L, ey = cy + oy - py * L, eh = h - 0.4;
        const mx = lerp(sx, ex, grow), my = lerp(sy, ey, grow), mh = lerp(sh, eh, grow);
        fx.sg(true, sx, sy, sh, mx, my, mh, 0.24, c, 2.2 * fade, fade);
        fx.sg(true, sx, sy, sh, mx, my, mh, 0.05, '#fff0e0', 3 * fade, fade);
      }
    });
    fx.sparks(cx, cy, h, 6, '#ff8060', { spd: [2, 5], life: [0.15, 0.3] });
  },
  m_peck(fx, p) {
    const a = p.a ?? 0, tx = p.x + cos(a) * 0.6, ty = p.y + sin(a) * 0.6, h = p.z ?? 1.0;
    fx.flash(tx, ty, h, 1.3, '#ffd0c0', 3, 0.1, SPR.star4);
    fx.burst(false, 4, { x: tx, y: ty, h, spr: SPR.feather, col: '#15131a', alpha: 0.95, size: [0.15, 0.22], spd: [1, 2.5], up: [0.5, 1.5], grav: 2, drag: 2, life: [0.6, 1.0], spin: [2, 5], wob: 2 });
    fx.sparks(tx, ty, h, 4, '#ffffff', { spd: [2, 4], life: [0.1, 0.2], int: 2 });
  },
  m_sweep(fx, p) {
    const { x, y } = p, a = p.a ?? 0, r = p.r ?? 4, arc = p.arc ?? 2.6, c = p.color ?? '#ff5a3a';
    slash(fx, { x, y, h: 0.7, r, a, arc: -arc, color: c, color2: '#a02010', hot: '#ffe8d8', int: 1.8, int2: 2.2, trail: 1.6, sweep: 0.2, hold: 0.3, sparkCol: '#ff9070', sparkN: 3 });
    fx.smoke(x, y, 0.15, 12, COL.dust, { shape: 'arc', a, arc, r: r * 0.95, r0: r * 0.55, out: true, spd: [1, 3], up: [0.1, 0.6], alpha: 0.3, size: [0.6, 0.9], life: [0.7, 1.1] });
    fx.lights.flash(x + cos(a) * r * 0.5, y + sin(a) * r * 0.5, 1, c, 30, 8, 0.3);
    fx.addShake(0.12);
  },
  m_leap_land(fx, p) {
    const { x, y } = p;
    fx.shock(x, y, p.r ?? 2.4, 0.35, '#e8d8a0', 1.8, { thick: 0.25 });
    fx.smoke(x, y, 0.2, 14, COL.dust, { shape: 'ring', r: 0.4, out: true, spd: [3, 6], up: [0.2, 1], drag: 3, alpha: 0.4 });
    fx.burst(false, 16, { x, y, h: 0.3, spr: SPR.flake, col: ['#c8a860', '#8a7040'], alpha: 1, size: [0.1, 0.18], spd: [2, 5], up: [2, 5], grav: 6, drag: 1.5, life: [0.8, 1.4], spin: [3, 8], wob: 2, floor: true });
    fx.debris(x, y, 5, { spd: [1.5, 4], up: [3, 6], size: [0.08, 0.18] });
    fx.addShake(0.15);
  },
  m_explode(fx, p) {
    const { x, y } = p, r = p.r ?? 2.5, c = p.color ?? COL.toxic;
    fx.flash(x, y, 0.8, 5, '#c8ff80', 4, 0.18, SPR.glow);
    const sp = fx.sphere({ x, y, h: 0.8, r: 0.3, style: 1, color: c, int: 2.5, color2: '#e8ffb0', int2: 4, fill: 1, pow: 1.8 });
    fx.anim(0.32, (k) => { sp.mesh.scale.setScalar(0.3 + (1 - (1 - k) ** 3) * r * 0.75); sp.u.uAlpha.value = (1 - k) ** 2; }, null, [sp]);
    fx.shock(x, y, r * 1.3, 0.4, c, 2.5, { thick: 0.25, color2: '#3a6020' });
    fx.smoke(x, y, 0.6, 26, '#5a7a28', { shape: 'sphere', r: 0.6, out: true, spd: [2, 5], up: [0.3, 2], drag: 2.5, size: [0.8, 1.3], grow: 2.6, alpha: 0.55, life: [1.0, 1.8], col2: '#2a3a18' });
    fx.burst(true, 36, { x, y, h: 0.7, sph: [3, 8], up: [2, 6], grav: 14, life: [0.4, 0.8], size: [0.08, 0.14], stretch: 0.03, col: [c, '#e0ff90'], int: 3, drag: 0.5, floor: true });
    fx.burst(true, 16, { x, y, h: 0.2, shape: 'disc', r: r * 0.8, up: [0.2, 0.6], life: [0.6, 1.2], size: [0.15, 0.3], col: c, int: 2, spr: SPR.bubble });
    const splat = fx.decal({ x, y, r: r * 0.9, style: 4, color: c, int: 1.4, color2: '#20300f', int2: 1, add: 0.35, alpha: 0 });
    fx.anim(1.8, (k) => { splat.u.uAlpha.value = k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92; }, null, [splat]);
    fx.lights.flash(x, y, 1, c, 70, 9, 0.4);
    fx.addShake(0.18);
  },
  poison_pool(fx, p) {
    const { x, y } = p, r = p.r ?? 2.2, dur = p.dur ?? 4, c = p.color ?? COL.toxic;
    const pool = fx.decal({ x, y, r, style: 4, color: c, int: 1.3, color2: '#2c4416', int2: 1, add: 0.35, alpha: 0 });
    let acc = 0, acc2 = 0;
    fx.anim(dur, (k, t, dt) => {
      pool.u.uAlpha.value = min(1, t / 0.3) * min(1, (dur - t) / 0.6);
      if (dur - t < 0.4) return;
      acc += dt * r * r * 2.2;
      while (acc >= 1) { acc--; fx.burst(true, 1, { x, y, h: 0.06, shape: 'disc', r: r * 0.75, up: [0.05, 0.3], life: [0.5, 0.9], size: [0.12, 0.25], grow: 1.4, col: c, int: 1.8, spr: SPR.bubble, fout: 0.8 }); }
      acc2 += dt * r * 1.2;
      while (acc2 >= 1) { acc2--; fx.smoke(x, y, 0.2, 1, '#4a6a28', { shape: 'disc', r: r * 0.7, spd: [0.1, 0.3], up: [0.2, 0.5], alpha: 0.18, size: [0.8, 1.4], grow: 1.8, life: [1.5, 2.5] }); }
    }, null, [pool]);
  },
  m_blink(fx, p) {
    const { x, y } = p, h = p.z ?? 1.2, c = p.color ?? '#b8ffb0';
    fx.flash(x, y, h, 2.5, c, 3, 0.15);
    fx.burst(true, 18, { x, y, h, sph: [2, 6], life: [0.25, 0.5], size: [0.06, 0.1], stretch: 0.04, col: [c, COL.mire], int: 3, drag: 3 });
    fx.burst(true, 12, { x, y, h, shape: 'sphere', r: 0.6, up: [0.3, 1], life: [0.5, 0.9], size: [0.2, 0.35], grow: 0.2, col: c, int: 1.5, spr: SPR.glow, wob: 2, fout: 0.2 });
    ringSprite(fx, x, y, h, 0.3, 6, c, 2, 0.3);
    fx.lights.flash(x, y, h, c, 20, 6, 0.25);
  },
  m_heal(fx, p) {
    const x0 = p.x, y0 = p.y, tx = p.tx ?? p.x, ty = p.ty ?? p.y, h0 = p.z ?? 1.8, h1 = 1.0, dur = p.dur ?? 0.6;
    const c = p.color ?? '#c8f07a';
    const dx = tx - x0, dy = ty - y0, L = hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    let acc = 0;
    fx.anim(dur, (k, t, dt) => {
      const fade = k < 0.15 ? k / 0.15 : 1 - max(0, (k - 0.6) / 0.4);
      let lx = x0, ly = y0, lh = h0;
      for (let i = 1; i <= 10; i++) {
        const u = i / 10, w = sin(u * PI) * 0.3 * sin(t * 25 + u * 9);
        const cx = lerp(x0, tx, u) + nx * w, cy = lerp(y0, ty, u) + ny * w, ch = lerp(h0, h1, u) + sin(u * PI) * 0.6;
        fx.sg(true, lx, ly, lh, cx, cy, ch, 0.5, c, 1.3 * fade, fade);
        fx.sg(true, lx, ly, lh, cx, cy, ch, 0.13, '#fffbe0', 3 * fade, fade);
        lx = cx; ly = cy; lh = ch;
      }
      acc += dt * 30;
      while (acc >= 1) { acc--; fx.burst(true, 1, { x: tx, y: ty, h: 0.2, shape: 'disc', r: 0.6, up: [1, 2], life: [0.5, 0.8], size: [0.06, 0.1], col: [c, '#ffe08a'], int: 3, spr: SPR.dot }); }
      fx.lights.hold(tx, ty, 1.5, c, 12 * fade, 6);
    });
    fx.flash(x0, y0, h0, 1.8, c, 3, 0.15);
    fx.later(0.12, () => { ringSprite(fx, tx, ty, 1.0, 0.4, 5, c, 2, 0.35); fx.burst(true, 6, { x: tx, y: ty, h: 1.0, sph: [0.5, 1.5], up: [0.5, 1.5], spr: SPR.star4, size: [0.25, 0.35], grow: 0.3, col: '#fff4c0', int: 3, life: [0.4, 0.6], rot: 0 }); });
  },
  m_hex(fx, p) {
    const { x, y } = p, h = p.z ?? 1.8, c = p.color ?? COL.hex;
    fx.flash(x, y, h, 2.2, c, 3, 0.15);
    fx.burst(true, 1, { x, y, h, spr: SPR.rune, size: 0.6, grow: 4, col: c, int: 2.5, life: 0.5, rot: 0, spin: [2, 2], fin: 0.05, fout: 0.4 });
    const rd = fx.decal({ x, y, r: 1.4, style: 3, color: c, int: 1.5, color2: '#ff80ff', int2: 0.8, fill: 1, alpha: 0 });
    fx.anim(0.8, (k) => { rd.u.uAlpha.value = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9; }, null, [rd]);
    fx.smoke(x, y, h, 8, '#1a0c24', { spd: [0.5, 1.5], up: [0.3, 1], alpha: 0.6, size: [0.4, 0.7] });
    fx.sparks(x, y, h, 10, '#d080ff', { spd: [2, 5], up: [0, 3], grav: 2 });
    fx.lights.flash(x, y, h, c, 30, 7, 0.3);
  },
  m_burrow(fx, p) {
    const { x, y } = p;
    fx.debris(x, y, 10, { spd: [1, 3], up: [3, 6], size: [0.1, 0.22], col: ['#3a2e22', '#4a3a2a'] });
    fx.smoke(x, y, 0.1, 14, '#6a5a48', { shape: 'ring', r: 0.5, out: true, spd: [1.5, 3.5], up: [0.3, 1.2], alpha: 0.5 });
    fx.scorch(x, y, 1.4, 2.0, '#000000', '#000', 0.85, 0);
    fx.burst(false, 12, { x, y, h: 0.2, spr: SPR.shard, col: '#2a2018', alpha: 1, sph: [2, 4], up: [2, 5], grav: 12, size: [0.08, 0.14], life: [0.5, 0.9], floor: true, spin: [4, 10] });
    fx.addShake(0.06);
  },
  m_emerge(fx, p) {
    const { x, y } = p;
    for (let i = 0; i < 7; i++) {
      const an = i / 7 * TAU + rand(-0.3, 0.3);
      fx.spike(fx.spikes, x + cos(an) * rand(0.6, 1.2), y + sin(an) * rand(0.6, 1.2), rand(0.4, 0.6), rand(0.7, 1.1), rand(0.8, 1.1), pick(['#3a2e22', '#4a3a2a', '#2e261e']), 0.7, an, 0.07);
    }
    fx.debris(x, y, 14, { spd: [2, 5], up: [5, 10], col: ['#3a2e22', '#4a3a2a'] });
    fx.smoke(x, y, 0.2, 20, '#5a4a3a', { shape: 'ring', r: 0.6, out: true, spd: [2, 5], up: [0.5, 2], alpha: 0.5 });
    fx.shock(x, y, 2.8, 0.4, '#c89060', 1.6, { thick: 0.25 });
    fx.burst(false, 16, { x, y, h: 0.3, spr: SPR.shard, col: '#2a2018', alpha: 1, sph: [3, 6], up: [3, 7], grav: 12, size: [0.08, 0.16], life: [0.6, 1.0], floor: true, spin: [4, 10] });
    fx.addShake(0.2);
  },
  m_charge(fx, p) {
    const x0 = p.x, y0 = p.y, a = p.a ?? 0;
    const tx = p.tx ?? x0 + cos(a) * 6, ty = p.ty ?? y0 + sin(a) * 6;
    const c = p.color ?? COL.ember, dur = p.dur ?? 0.3;
    const dist = hypot(tx - x0, ty - y0), ang = atan2(ty - y0, tx - x0);
    const crack = fx.decal({ x: x0, y: y0, rect: true, a: ang, len: max(0.5, dist), w: 1.6, style: 9, color: c, int: 1.4, color2: '#ff3a10', int2: 0.3 });
    let acc = 0;
    fx.anim(dur + 1.5, (k, t, dt) => {
      const u = min(1, t / dur);
      crack.u.uFill.value = u;
      crack.u.uAlpha.value = t < dur + 0.5 ? 1 : max(0, 1 - (t - dur - 0.5) / 1.0);
      if (t < dur + 0.15) {
        const fa = t < dur ? 1 : 1 - (t - dur) / 0.15;
        const hx = lerp(x0, tx, u), hy = lerp(y0, ty, u);
        const bx = lerp(x0, tx, max(0, u - 0.5)), by = lerp(y0, ty, max(0, u - 0.5));
        fx.sg(true, bx, by, 1.0, hx, hy, 1.0, 1.4, c, 1.2 * fa, 0.6 * fa);
        fx.sg(true, bx, by, 1.0, hx, hy, 1.0, 0.4, '#ffd8a0', 2.5 * fa, fa);
      }
      if (t < dur) {
        acc += dt * 70;
        while (acc >= 1) {
          acc--;
          const v = u * rand(0.85, 1), px = lerp(x0, tx, v), py = lerp(y0, ty, v);
          fx.burst(true, 1, { x: px, y: py, h: rand(0.3, 1.5), j: 0.8, up: [1, 2.5], spd: [0.5, 2], dir: ang + PI, cone: 0.6, life: [0.25, 0.45], size: [0.35, 0.6], grow: 0.3, col: [COL.fire, COL.amber], col2: '#ff2a08', int: 2.6, int2: 1, spr: SPR.flame, rot: 0 });
          if (Math.random() < 0.4) fx.smoke(px, py, 0.15, 1, COL.dust, { j: 0.8, spd: [0.5, 1.5], up: [0.2, 0.7], alpha: 0.35, size: [0.6, 0.9] });
          if (Math.random() < 0.5) fx.sparks(px, py, 0.8, 1, '#ffb050', { up: [2, 5], spd: [1, 3], life: [0.3, 0.6] });
        }
        fx.lights.hold(lerp(x0, tx, u), lerp(y0, ty, u), 1.2, COL.fire, 40, 8);
      }
    }, null, [crack]);
  },
  m_smash(fx, p) {
    const x = p.tx ?? p.x, y = p.ty ?? p.y, r = p.r ?? 3.2, c = p.color ?? '#ff9a50';
    fx.flash(x, y, 0.5, 5, '#ffd8a0', 3, 0.18);
    fx.shock(x, y, r * 1.2, 0.45, c, 2.4, { thick: 0.25, color2: COL.ember });
    fx.scorch(x, y, r * 0.7, 2.5, COL.ember, '#000', 0.75, 0.9);
    crackStar(fx, x, y, 4, r, COL.ember, 1.8);
    fx.debris(x, y, 18, { spd: [2, 7], up: [5, 11], r: 0.6 });
    fx.smoke(x, y, 0.2, 28, COL.dust, { shape: 'ring', r: 0.5, out: true, spd: [4, 9], up: [0.2, 1.5], drag: 3, size: [0.8, 1.2], alpha: 0.5 });
    fx.sparks(x, y, 0.4, 20, '#ffa050', { spd: [4, 10], up: [3, 8] });
    fx.lights.flash(x, y, 1, '#ffa060', 80, 10, 0.4);
    fx.addShake(0.4);
  },
  m_spawn(fx, p) {
    const { x, y } = p, h = p.z ?? 0.9;
    fx.flash(x, y, h, 2.5, '#f0e8d8', 2, 0.15);
    fx.burst(false, 22, { x, y, h, spr: SPR.flake, col: ['#d8ccb8', '#a89c88'], alpha: 1, sph: [2, 5], up: [1, 4], grav: 5, drag: 1.5, size: [0.12, 0.22], life: [0.8, 1.4], spin: [3, 8], floor: true });
    fx.smoke(x, y, h - 0.2, 10, '#bdb4a4', { spd: [1, 3], up: [0.2, 1], alpha: 0.4 });
    moths(fx, x, y, h + 0.1, 4, { sph: [1, 2], up: [1, 2], life: [0.8, 1.2], wob: 6 });
  },
  m_shieldslam(fx, p) {
    const a = p.a ?? 0, h = p.z ?? 1.0, c = p.color ?? COL.ember;
    const sx = p.x + cos(a) * 0.9, sy = p.y + sin(a) * 0.9;
    fx.flash(sx, sy, h, 2.6, '#ffd090', 4, 0.12);
    fx.sparks(sx, sy, h, 22, '#ffb060', { dir: a, cone: 0.7, spd: [6, 13], up: [1, 5], life: [0.25, 0.5], col2: c });
    const w = fx.decal({ x: p.x, y: p.y, r: 3, style: 6, ang: a, arc: 0.7, color: '#ffb070', int: 1.6, color2: '#ff5a20', int2: 0.8, fill: 0 });
    fx.anim(0.35, (k) => { w.u.uFill.value = 0.25 + k; w.u.uAlpha.value = 1 - k; }, null, [w]);
    ringSprite(fx, sx, sy, h, 0.4, 5, '#ffc080', 2.2, 0.25);
    fx.smoke(sx, sy, 0.2, 6, COL.dust, { dir: a, cone: 0.6, spd: [2, 4], alpha: 0.35 });
    fx.lights.flash(sx, sy, h, '#ffa050', 35, 7, 0.2);
    fx.addShake(0.15);
  },

  // ------------------------------------------------ boss
  b_buffet(fx, p) {
    const { x, y } = p, a = p.a ?? 0, r = p.r ?? 9, arc = p.arc ?? 1.6, c = p.color ?? '#ddd6c6';
    const w = fx.decal({ x, y, r, style: 6, ang: a, arc: arc / 2, color: c, int: 1.5, color2: '#8a8478', int2: 0.5, fill: 0 });
    fx.anim(0.85, (k) => { w.u.uFill.value = min(1, k * 1.8); w.u.uAlpha.value = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5; }, null, [w]);
    fx.smoke(x, y, 0.4, 40, '#b0a898', { shape: 'arc', a, arc: arc * 0.8, r: 2.5, r0: 1, out: true, spd: [8, 15], up: [0.2, 1.5], drag: 1.6, size: [0.9, 1.4], grow: 2.4, alpha: 0.4, life: [0.9, 1.5] });
    fx.burst(true, 44, { x, y, h: 1.0, shape: 'arc', a, arc: arc * 0.9, r: 3, r0: 1, out: true, spd: [18, 28], up: [-1, 1], hr: [0, 2], life: [0.25, 0.45], size: [0.06, 0.12], stretch: 0.05, col: '#f0ece0', int: 2, drag: 2 });
    fx.burst(true, 30, { x, y, h: 1.5, shape: 'arc', a, arc: arc * 0.8, r: 3, r0: 1, out: true, spd: [6, 12], hr: [-1, 2], up: [0, 1], life: [0.8, 1.4], size: [0.04, 0.08], col: '#ffffff', int: 2, spr: SPR.dot, drag: 1, flick: 15 });
    fx.addShake(0.25);
  },
  b_dust(fx, p) {
    const { x, y } = p, r = p.r ?? 10, c = p.color ?? '#d8d4c8';
    fx.shock(x, y, r, 1.1, c, 1.6, { thick: 0.12, color2: '#8a8478', int2: 0.5, ease: 1.5 });
    fx.smoke(x, y, 0.5, 48, '#c8c0b0', { shape: 'ring', r: 1.5, out: true, spd: [7, 10], up: [0, 0.6], drag: 0.6, size: [0.9, 1.3], grow: 2, alpha: 0.4, life: [1.0, 1.3] });
    fx.burst(true, 70, { x, y, h: 1.0, shape: 'ring', r: 1.5, out: true, spd: [6, 11], up: [-0.3, 1.2], hr: [-0.6, 1.5], drag: 0.6, life: [0.8, 1.3], size: [0.05, 0.1], col: ['#ffffff', '#d8d0ff'], int: 2.5, spr: SPR.dot, flick: 15 });
    fx.addShake(0.15);
  },
  b_dive(fx, p) {
    const { x, y } = p, r = p.r ?? 5;
    fx.flash(x, y, 1, 6, '#e8e4ff', 2.5, 0.22);
    fx.shock(x, y, r * 1.4, 0.55, '#e0dcd0', 2.2, { thick: 0.25 });
    fx.smoke(x, y, 0.3, 60, '#c0b8a8', { shape: 'disc', r: 1.5, out: true, spd: [4, 10], up: [0.5, 3], drag: 2, size: [1, 1.6], grow: 2.5, alpha: 0.5, life: [1.2, 2.0] });
    fx.debris(x, y, 20, { spd: [3, 8], up: [5, 12], r: 1.5 });
    crackStar(fx, x, y, 6, r * 1.1, '#c8b8ff', 2.0, 1.0);
    moths(fx, x, y, 1.5, 12, { sph: [3, 7], up: [2, 5] });
    fx.sparks(x, y, 0.5, 24, '#f0ecff', { spd: [4, 10], up: [2, 6] });
    fx.lights.flash(x, y, 2, '#d8d8ff', 100, 14, 0.5);
    fx.addShake(0.55);
  },
  b_eclipse(fx, p) {
    const { x, y } = p, r = p.r ?? 10, dur = p.dur ?? 1.6, c = p.color ?? '#8a5cff', ch = p.z ?? 2.5;
    const core = fx.sphere({ x, y, h: ch, r: 0.3, style: 2, color: '#05030a', int: 1, color2: c, int2: 0.8, add: 0, pow: 3.0 });
    const dark = fx.decal({ x, y, r: r * 1.1, style: 8, color: '#000000', int: 0, color2: '#000000', int2: 0, add: 0, alpha: 0 });
    dark.u.uColor.value.setRGB(0, 0, 0); dark.u.uColor2.value.setRGB(0, 0, 0);
    let acc = 0, acc2 = 0;
    fx.anim(dur, (k, t, dt) => {
      core.mesh.scale.setScalar(0.4 + 2.8 * k * k);
      dark.u.uAlpha.value = 0.8 * min(1, k * 1.5);
      acc += dt * 110;
      while (acc >= 1) {
        acc--;
        fx.burst(false, 1, { x, y, h: ch, shape: 'ring', r: r * rand(0.7, 1.1), hr: [-2, 2], pull: 26, drag: 1.2, life: [0.9, 1.3], size: [1.6, 2.8], grow: 0.35, col: ['#030206', '#0c0616'], alpha: [0.7, 0.95], spr: SPR.smoke, fin: 0.3, fout: 0.7, tan: [1, 3], spin: [0.5, 2] });
      }
      acc2 += dt * 90;
      while (acc2 >= 1) {
        acc2--;
        fx.burst(true, 1, { x, y, h: ch, shape: 'sphere', shell: true, r: r * rand(0.5, 0.9), vin: [4, 8], pull: 30, drag: 0.5, life: [0.6, 0.9], size: [0.06, 0.12], stretch: 0.05, col: [c, '#c8a8ff'], int: 3, fin: 0.3, fout: 0.6 });
      }
      if (Math.random() < dt * 8) {
        const an = Math.random() * TAU, d = r * rand(0.4, 0.8);
        fx.bolt(x + cos(an) * d, y + sin(an) * d, rand(0.5, 3), x, y, ch, c, 2.5, 0.05, 6, 0.8);
      }
      fx.lights.hold(x, y, ch, c, 15 + 30 * k, 10);
    }, () => {
      fx.flash(x, y, ch, 9, '#d0b8ff', 4, 0.25);
      ringSprite(fx, x, y, ch, 1, 10, c, 2.5, 0.4);
      fx.shock(x, y, r * 0.9, 0.5, c, 2.5, { thick: 0.15 });
      fx.sparks(x, y, ch, 40, '#d8c0ff', { sph: [5, 12], spd: 0, up: [0, 3], grav: 2, col2: c, life: [0.3, 0.7] });
      fx.lights.flash(x, y, ch, c, 120, 14, 0.4);
      fx.addShake(0.35);
    }, [core, dark]);
  },
  b_scream(fx, p) {
    const { x, y } = p, h = p.z ?? 4, c = p.color ?? '#d8c8ff';
    for (let i = 0; i < 3; i++) fx.shock(x, y, 9 + i * 1.5, 0.6, c, 1.8 - i * 0.4, { thick: 0.08, delay: i * 0.13 });
    for (let i = 0; i < 4; i++) fx.later(i * 0.1, () => fx.burst(true, 1, { x, y, h, spr: SPR.ring, size: 2, grow: 7, col: c, int: 1.4, alpha: 0.55, life: 0.55, rot: 0, fin: 0.02, fout: 0.2 }));
    fx.smoke(x, y, 0.3, 30, '#a8a098', { shape: 'ring', r: 2.5, out: true, spd: [5, 9], up: [0.2, 1], alpha: 0.3 });
    fx.flash(x, y, h, 6, c, 2, 0.2);
    fx.addShake(0.8);
  },
  b_phase(fx, p) {
    const { x, y } = p, h = p.z ?? 2.5, c = p.color ?? '#e8e0ff';
    const sp = fx.sphere({ x, y, h, r: 0.5, style: 1, color: '#c8b8ff', int: 1.6, color2: '#ffffff', int2: 1.4, fill: 0.6, pow: 1.5 });
    fx.anim(0.55, (k) => { sp.mesh.scale.setScalar(0.5 + (1 - (1 - k) ** 3) * 6); sp.u.uAlpha.value = (1 - k) ** 2; }, null, [sp]);
    fx.flash(x, y, h, 12, c, 3, 0.35, SPR.glow);
    fx.shock(x, y, 12, 0.7, c, 2.5, { thick: 0.08 });
    fx.shock(x, y, 9, 0.7, '#9a6bff', 1.8, { thick: 0.1, delay: 0.15 });
    const cl = fx.column({ x, y, r: 2, height: 20, style: 0, color: '#d8d0ff', int: 1.5, color2: '#ffffff', int2: 3 });
    fx.anim(1.2, (k) => { cl.u.uAlpha.value = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9; cl.mesh.scale.x = cl.mesh.scale.z = 2 * (1 - 0.6 * k); }, null, [cl]);
    moths(fx, x, y, h, 40, { sph: [4, 9], up: [1, 5], life: [1.4, 2.2], wob: 6, drag: 1 });
    fx.smoke(x, y, 0.4, 40, '#c8c0b0', { shape: 'ring', r: 2, out: true, spd: [5, 10], up: [0.2, 1.5], alpha: 0.4 });
    fx.burst(true, 80, { x, y, h, sph: [3, 10], up: [0, 3], drag: 1.5, life: [0.8, 1.6], size: [0.05, 0.1], col: ['#ffffff', '#c8b0ff'], int: 3, spr: SPR.dot, flick: 15 });
    fx.lights.flash(x, y, 3, c, 200, 18, 0.8);
    fx.addShake(0.6);
  },
  b_death(fx, p) {
    if (bossDeathPlayed(fx, p)) return; // dedupe server 'fx b_death' + client death_matriarch (same tick)
    const { x, y } = p, c = p.color ?? '#efe8ff';
    const pulses = [0, 0.45, 0.85, 1.2, 1.5];
    for (const t0 of pulses) {
      fx.later(t0, () => {
        const ox = rand(-2, 2), oy = rand(-2, 2), oh = rand(1.5, 4);
        fx.flash(x + ox, y + oy, oh, 6, c, 4, 0.2);
        fx.sparks(x + ox, y + oy, oh, 30, '#ffffff', { sph: [4, 10], spd: 0, up: [0, 3], grav: 4, col2: '#c8b0ff', life: [0.3, 0.7] });
        moths(fx, x + ox, y + oy, oh, 10, { sph: [3, 7], up: [1, 4] });
        fx.lights.flash(x + ox, y + oy, oh, c, 120, 16, 0.35);
        fx.addShake(0.25);
      });
    }
    fx.later(1.9, () => {
      const sp = fx.sphere({ x, y, h: 2.5, r: 1, style: 1, color: '#d8c8ff', int: 2, color2: '#ffffff', int2: 2, fill: 0.7, pow: 1.5 });
      fx.anim(0.8, (k) => { sp.mesh.scale.setScalar(1 + (1 - (1 - k) ** 3) * 10); sp.u.uAlpha.value = (1 - k) ** 2; }, null, [sp]);
      const cl = fx.column({ x, y, r: 3, height: 30, style: 0, color: '#e0d8ff', int: 2, color2: '#ffffff', int2: 5 });
      fx.anim(2.2, (k) => { cl.u.uAlpha.value = k < 0.05 ? k / 0.05 : 1 - (k - 0.05) / 0.95; cl.mesh.scale.x = cl.mesh.scale.z = 3 * (1 - 0.7 * k); }, null, [cl]);
      fx.flash(x, y, 3, 18, c, 4, 0.6, SPR.glow);
      fx.flash(x, y, 3, 14, '#ffffff', 6, 0.3, SPR.star4, 1.6);
      fx.shock(x, y, 16, 0.9, c, 3, { thick: 0.12 });
      fx.shock(x, y, 11, 0.8, '#9a6bff', 2, { thick: 0.1, delay: 0.15 });
      moths(fx, x, y, 2.5, 140, { shape: 'sphere', r: 1.5, sph: [4, 12], up: [1, 7], life: [1.8, 3.2], wob: 6, drag: 0.6 });
      fx.burst(true, 200, { x, y, h: 2.5, sph: [2, 12], up: [0, 4], drag: 1.2, life: [1.2, 2.6], size: [0.05, 0.12], col: ['#ffffff', '#d8c0ff'], int: 3, spr: SPR.dot, flick: 12, wob: 1 });
      fx.smoke(x, y, 0.5, 60, '#c8c0b0', { shape: 'ring', r: 2, out: true, spd: [5, 12], up: [0.3, 2], alpha: 0.45, size: [1, 1.6], life: [1.4, 2.2] });
      fx.lights.flash(x, y, 4, c, 600, 30, 1.6);
      fx.addShake(1.0);
    });
  },

  // ------------------------------------------------ general
  levelup(fx, p) {
    const { x, y } = p, c = p.color ?? COL.gold;
    const cl = fx.column({ x, y, r: 1.1, height: 7, style: 2, color: c, int: 1.8, color2: '#fff6d0', int2: 3.5 });
    const cl2 = fx.column({ x, y, r: 0.45, height: 9, style: 0, color: c, int: 2, color2: '#ffffff', int2: 4 });
    fx.anim(1.6, (k) => {
      const f = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9;
      cl.u.uAlpha.value = f; cl2.u.uAlpha.value = f;
      cl.mesh.scale.y = 7 * (0.5 + 0.5 * min(1, k * 5));
    }, null, [cl, cl2]);
    const rune = fx.decal({ x, y, r: 2.3, style: 3, color: c, int: 1.8, color2: '#fff0c0', int2: 1.2, fill: 1, alpha: 0 });
    fx.anim(1.8, (k) => { rune.u.uAlpha.value = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9; }, null, [rune]);
    fx.shock(x, y, 3.6, 0.6, c, 2.5, { thick: 0.15 });
    fx.burst(true, 60, { x, y, h: 0.1, shape: 'ring', r: 1.0, orbit: [2.5, 4], up: [1, 3], life: [0.8, 1.6], size: [0.06, 0.12], col: [c, '#fff4c0'], int: 3, spr: SPR.dot, drag: 0.3 });
    fx.burst(true, 12, { x, y, h: 0.5, shape: 'disc', r: 1.4, up: [1, 2.5], life: [0.6, 1.0], size: [0.3, 0.5], grow: 0.3, col: '#fff4d0', int: 3, spr: SPR.star4, rot: 0 });
    fx.flash(x, y, 1.0, 4, '#fff0c0', 3, 0.25);
    fx.lights.flash(x, y, 2, c, 80, 12, 1.0);
  },
  death(fx, p) {
    const { x, y } = p, c = p.color ?? '#1a1024';
    fx.smoke(x, y, 0.6, 14, c, { shape: 'disc', r: 0.5, spd: [0.2, 0.8], up: [0.8, 1.8], drag: 1, size: [0.5, 0.8], grow: 2.4, alpha: 0.7, life: [1.0, 1.6], wob: 1.5, col2: '#3a2050' });
    fx.burst(true, 10, { x, y, h: 0.8, shape: 'disc', r: 0.5, up: [1, 2.5], life: [0.8, 1.4], size: [0.05, 0.09], col: '#b090ff', int: 2, spr: SPR.dot, wob: 2, flick: 10 });
    fx.burst(true, 5, { x, y, h: 0.6, shape: 'disc', r: 0.4, up: [1.5, 2.5], life: [0.6, 1.0], size: [0.25, 0.35], stretch: 0.25, col: '#6a40a0', int: 1.2, alpha: 0.6, wob: 2 });
  },
  spawn(fx, p) {
    const { x, y } = p;
    fx.smoke(x, y, 0.3, 14, '#5a5560', { shape: 'disc', r: 0.5, out: true, spd: [1, 2.5], up: [0.3, 1.2], alpha: 0.55, size: [0.6, 0.9], grow: 2.2 });
    fx.flash(x, y, 0.8, 2.2, '#8a70c0', 1.5, 0.2, SPR.glow);
    fx.burst(true, 8, { x, y, h: 0.5, shape: 'disc', r: 0.6, up: [0.5, 1.5], life: [0.5, 0.9], size: [0.05, 0.08], col: '#b8a0ff', int: 2, spr: SPR.dot });
  },
  waypoint(fx, p) {
    const { x, y } = p, c = p.color ?? '#9fd0ff';
    const cl = fx.column({ x, y, r: 1.3, height: 4.5, style: 2, color: c, int: 1.6, color2: '#ffffff', int2: 3 });
    fx.anim(1.4, (k) => { cl.u.uAlpha.value = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9; }, null, [cl]);
    const rune = fx.decal({ x, y, r: 2.0, style: 3, color: c, int: 1.8, color2: '#ffffff', int2: 1, fill: 1, alpha: 0 });
    fx.anim(1.6, (k) => { rune.u.uAlpha.value = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9; }, null, [rune]);
    fx.burst(true, 70, { x, y, h: 0.1, shape: 'ring', r: 1.4, rj: 0.3, orbit: [3, 5], up: [0.5, 2.5], life: [0.8, 1.4], size: [0.06, 0.11], stretch: 0.03, col: [c, '#ffffff'], int: 3, spr: SPR.dot });
    fx.flash(x, y, 1.2, 3.5, '#d8f0ff', 3, 0.25);
    fx.lights.flash(x, y, 1.5, c, 60, 10, 0.8);
  },
  potion_hp(fx, p) { potion(fx, p, p.color ?? '#ff3a3a', '#ffa0a0'); },
  potion_mp(fx, p) { potion(fx, p, p.color ?? '#3a7aff', '#a0c8ff'); },
  revive(fx, p) {
    const { x, y } = p, c = p.color ?? '#fff0c8';
    const cl = fx.column({ x, y, r: 1.0, height: 20, style: 0, color: '#ffe0a0', int: 1.4, color2: '#ffffff', int2: 3 });
    fx.anim(1.6, (k) => { cl.u.uAlpha.value = k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92; cl.mesh.scale.x = cl.mesh.scale.z = 1.2 * (1 - 0.6 * k); }, null, [cl]);
    fx.flash(x, y, 1, 5, c, 3, 0.3);
    fx.shock(x, y, 3, 0.6, c, 2.2, { thick: 0.15 });
    fx.burst(true, 50, { x, y, h: 0.1, shape: 'disc', r: 1.2, up: [1, 3], life: [0.8, 1.5], size: [0.06, 0.11], col: [c, COL.gold], int: 3, spr: SPR.dot, wob: 1 });
    fx.lights.flash(x, y, 2, c, 120, 12, 1.2);
  },
  pickup(fx, p) {
    const { x, y } = p, h = p.z ?? 0.4, c = p.color ?? '#fff0b0';
    fx.burst(true, 1, { x, y, h, spr: SPR.star4, size: 1.0, grow: 0.3, col: c, int: 3, life: 0.25, rot: 0, fin: 0.01 });
    fx.burst(true, 8, { x, y, h, sph: [1, 3], up: [0.5, 2], spr: SPR.dot, size: [0.05, 0.08], col: [c, '#ffffff'], int: 3, life: [0.3, 0.5], grav: 2 });
  },
  brazier_light(fx, p) {
    const { x, y } = p, h = p.z ?? 1.2;
    fx.flash(x, y, h, 2.2, '#ffd080', 3, 0.15);
    fx.burst(true, 30, { x, y, h, shape: 'disc', r: 0.35, up: [2.5, 5], spd: [0.2, 1], life: [0.3, 0.6], size: [0.4, 0.7], grow: 0.2, col: [COL.fire, COL.amber], col2: '#ff3010', int: 3.5, int2: 1.5, spr: SPR.flame, rot: 0, drag: 2 });
    fx.sparks(x, y, h + 0.3, 20, '#ffb060', { spd: [0.5, 2.5], up: [3, 7], life: [0.5, 1.0], grav: 3, col2: COL.ember });
    ringSprite(fx, x, y, h, 0.3, 5, COL.amber, 2, 0.25);
    fx.smoke(x, y, h + 1, 4, '#201410', { spd: [0.2, 0.5], up: [1, 2], alpha: 0.35, size: [0.4, 0.6] });
    fx.lights.flash(x, y, h + 0.6, COL.fire, 60, 9, 0.5);
  },
  gold(fx, p) {
    const { x, y } = p, h = p.z ?? 0.3;
    fx.burst(false, 5, { x, y, h, spr: SPR.coin, col: '#ffcc40', int: 1.6, alpha: 1, spd: [0.5, 1.5], up: [3, 5], grav: 14, floor: 0.06, life: [0.7, 1.0], size: [0.14, 0.18], spin: [4, 8], fin: 0.01 });
    fx.burst(true, 7, { x, y, h, j: 0.6, hr: [0, 0.6], spr: SPR.star4, size: [0.25, 0.4], grow: 0.2, col: COL.gold, int: 3, life: [0.3, 0.6], rot: 0, up: [0.3, 1] });
  },
};

function potion(fx, p, c, c2) {
  const { x, y } = p;
  fx.burst(true, 24, { x, y, h: 0.3, shape: 'ring', r: 0.6, rj: 0.3, up: [1, 2.2], tan: [0.5, 1.2], life: [0.6, 1.1], size: [0.08, 0.14], col: [c, c2], int: 3, spr: SPR.dot, drag: 0.5, wob: 1 });
  fx.burst(true, 5, { x, y, h: 0.8, shape: 'disc', r: 0.5, up: [0.6, 1.2], life: [0.4, 0.6], size: [0.25, 0.35], grow: 0.3, col: c2, int: 2.5, spr: SPR.star4, rot: 0 });
  fx.glow(x, y, 1.3, c, 1.2, 0.7);
}

function clampDur(d) { return max(0.2, min(0.8, d)); }

// material-specific monster deaths, loot_pop, step_dust (see deaths.js)
Object.assign(RECIPES, DEATHS);

// internal hooks (non-enumerable so FX_NAMES lists only playable effects)
Object.defineProperties(RECIPES, {
  _hit: { value: hit },
  _projGlow: { value: PROJ_GLOW },
  _projStart: { value: () => {} },
  _projDraw: { value: projDraw },
  _projEnd: { value: projEnd },
  _auraStart: { value: auraStart },
  _auraUpdate: { value: auraUpdate },
  _beamStart: { value: beamStart },
  _beamUpdate: { value: beamUpdate },
});
