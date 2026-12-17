// "Look inside": marks showing what each ant is doing and which way it wants to
// go, what the crowd adds up to, and everything one chosen ant can sense.

import { ROLE_COLORS } from './renderer.js';

const WHITE = [1, 1, 1];
const DARK = [0.12, 0.09, 0.07];
const GOLD = [1.0, 0.82, 0.15];
const PINK = [0.95, 0.2, 0.62];

// Drawn under the ants.
export function insideUnder(marks, world) {
  for (const a of world.ants) {
    if (a.site < 0) continue;
    if (a.mind.fresh > 0) marks.ring(a.x, a.y, 0.72, 0.075, GOLD, 0.95);
    // Nearly out of patience: a ring that closes in.
    const fed = a.mind.stall / a.mind.patience;
    if (fed > 0.65) marks.ring(a.x, a.y, 1.3 - 0.6 * fed, 0.045, PINK, (fed - 0.65) * 2.2);
  }
}

// Drawn over the ants.
export function insideOver(marks, world, pose) {
  for (const a of world.ants) {
    if (a.site >= 0) {
      // The way it wants the load to go.
      const want = a.felt + a.mind.want;
      const c = a.pulling ? ROLE_COLORS.pull : ROLE_COLORS.lift;
      const x = a.x + Math.cos(want) * 0.45;
      const y = a.y + Math.sin(want) * 0.45;
      marks.arrow(x, y, want, 1.35, 0.075, c, a.pulling ? 0.95 : 0.7);
    } else {
      marks.arrow(a.x + Math.cos(a.heading) * 0.45, a.y + Math.sin(a.heading) * 0.45, a.heading, 0.65, 0.04, DARK, 0.45);
    }
  }

  // What all the pulling adds up to, against the friction it has to beat.
  const { fx, fy, friction, torque } = world.stats;
  const net = Math.sqrt(fx * fx + fy * fy);
  const k = 0.42;
  marks.ring(pose.x, pose.y, friction * k, 0.07, WHITE, 0.75);
  if (net > 0.2) {
    const angle = Math.atan2(fy, fx);
    marks.arrow(pose.x, pose.y, angle, Math.min(13, net * k), 0.26, DARK, 0.55);
    marks.arrow(pose.x, pose.y, angle, Math.min(13, net * k), 0.16, WHITE, 0.98);
  }
  marks.puff(pose.x, pose.y, 0.35, DARK, 1);

  // Twist, drawn as an arc round the middle.
  const twist = Math.max(-2.4, Math.min(2.4, torque / 22));
  if (Math.abs(twist) > 0.15) {
    const r = 2.6;
    const n = 14;
    let px = pose.x, py = pose.y - r;
    for (let i = 1; i <= n; i++) {
      const t = -Math.PI / 2 + (twist * i) / n;
      const x = pose.x + Math.cos(t) * r;
      const y = pose.y + Math.sin(t) * r;
      if (i < n) marks.line(px, py, x, y, 0.13, WHITE, 0.95);
      else marks.arrow(px, py, Math.atan2(y - py, x - px), 0.9, 0.13, WHITE, 0.95);
      px = x;
      py = y;
    }
  }
}

// The senses of one ant, drawn around it.
export function inspectMarks(marks, world, a) {
  const sense = a.sense;
  marks.ring(a.x, a.y, 0.95, 0.08, WHITE, 1);
  marks.ring(a.x, a.y, 1.15, 0.05, DARK, 0.8);
  if (!sense) return;
  const s = world.cfg.sense;
  marks.ring(a.x, a.y, s.wallRange, 0.04, DARK, 0.45);
  if (a.site < 0) marks.ring(a.x, a.y, s.seeRange, 0.04, WHITE, 0.55);
  const hx = Math.cos(a.felt), hy = Math.sin(a.felt);
  for (const [dx, dy] of [[hx, hy], [-hx, -hy], [hy, -hx], [-hy, hx]]) {
    marks.puff(a.x + dx * s.feeler, a.y + dy * s.feeler, 0.17, [0.1, 0.55, 0.3], 1);
  }
  if (sense.wall) {
    const t = a.felt + sense.wall.bearing;
    marks.line(a.x, a.y, a.x + Math.cos(t) * sense.wall.dist, a.y + Math.sin(t) * sense.wall.dist, 0.055, PINK, 0.95);
  }
  if (sense.spot) {
    const t = a.felt + sense.spot.bearing;
    marks.line(a.x, a.y, a.x + Math.cos(t) * sense.spot.dist, a.y + Math.sin(t) * sense.spot.dist, 0.055, WHITE, 0.95);
  }
  if (sense.grip) {
    const t = a.felt + sense.grip.moved.bearing;
    marks.arrow(a.x, a.y, t, Math.min(4, 0.6 + sense.grip.moved.speed), 0.09, [0.1, 0.75, 0.35], 1);
  }
}

const deg = (r) => `${Math.round((r * 180) / Math.PI)}°`;

function side(r) {
  const d = Math.round((r * 180) / Math.PI);
  if (Math.abs(d) < 8) return 'ahead';
  if (Math.abs(d) > 172) return 'behind';
  return `${Math.abs(d)}° ${d > 0 ? 'right' : 'left'}`;
}

export function inspectText(world, a) {
  const s = a.sense;
  if (!s) return '';
  const m = a.mind;
  const role = a.site < 0 ? 'searching' : a.pulling ? 'pulling' : 'lifting';
  const rows = [];
  const row = (k, v) => rows.push(`<div class="kv"><span>${k}</span><b>${v}</b></div>`);
  const lr = (s.smell.right - s.smell.left) * 1000;
  const fb = (s.smell.front - s.smell.back) * 1000;
  row('nose, right − left', `${lr >= 0 ? '+' : ''}${lr.toFixed(0)}`);
  row('nose, front − back', `${fb >= 0 ? '+' : ''}${fb.toFixed(0)}`);
  row('nearest wall', s.wall ? `${s.wall.dist.toFixed(1)}, ${side(s.wall.bearing)}` : 'none felt');
  if (s.grip) {
    row('its spot moves', s.grip.moved.speed < world.cfg.ant.stallSpeed ? 'hardly at all' : `${s.grip.moved.speed.toFixed(1)}, ${side(s.grip.moved.bearing)}`);
    row('surface it holds', `square is ${deg(s.grip.square)} off`);
  } else {
    row('load in sight', s.spot ? `${s.spot.dist.toFixed(1)}, ${side(s.spot.bearing)}` : 'no');
  }
  const own = [];
  const mem = (k, v) => own.push(`<div class="kv"><span>${k}</span><b>${v}</b></div>`);
  if (a.site >= 0) {
    mem('wants to go', side(m.want));
    mem('trusts its nose', m.fresh > 0 ? `${m.fresh.toFixed(1)} s more` : 'no, follows');
    mem('patience used', `${Math.min(100, Math.round((100 * m.stall) / m.patience))}%`);
  } else {
    mem('resting before grip', m.rest > 0 ? `${m.rest.toFixed(1)} s` : 'no');
    mem('remembers the load', m.lostFor < 8 ? `${side(m.lastSpot)}` : 'no');
  }
  return `<h3>Ant ${a.id} <span class="role ${role}">${role}</span></h3>
    <h4>what it senses now</h4>${rows.join('')}
    <h4>what it remembers</h4>${own.join('')}
    <p class="note">Bearings are from its own body. That is all it knows.</p>`;
}
