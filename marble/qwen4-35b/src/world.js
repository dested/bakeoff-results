import { clamp, flightTime, makeRng, hashSeed, R, VSAFE, BEAT, APEX, JUMP, GRAV, PLAT_TH } from './core.js';

// A motif is a short phrase of the track. Widths and gaps trade off against
// each other so the required speed always stays under VSAFE.
const MOTIFS = [
  { n: 'meadow', len: [5, 9], w: [190, 268], gap: [46, 104], dy: [-46, 46], spike: 0.05, bead: 0.6 },
  { n: 'stair', len: [4, 7], w: [132, 208], gap: [56, 122], dy: [-148, 52], spike: 0.12, bead: 0.42 },
  { n: 'leap', len: [3, 6], w: [122, 190], gap: [128, 202], dy: [-66, 66], spike: 0.14, bead: 0.55 },
  { n: 'pillars', len: [4, 8], w: [98, 152], gap: [78, 158], dy: [-118, 118], spike: 0.2, bead: 0.45 },
  { n: 'thorn', len: [4, 7], w: [200, 262], gap: [52, 112], dy: [-52, 52], spike: 0.9, bead: 0.34 },
  { n: 'bridge', len: [2, 4], w: [252, 300], gap: [118, 186], dy: [-44, 44], spike: 0.1, bead: 0.62 },
  { n: 'wave', len: [5, 9], w: [150, 226], gap: [60, 128], dy: [-158, 158], spike: 0.1, bead: 0.5 },
];

const YMIN = -250, YMAX = 240;

export function createWorld(seed) {
  const s = hashSeed(seed);
  const rnd = makeRng(s ^ 0x51ed270b);
  const decor = makeRng(s ^ 0x1f83d975);

  const plats = [];
  const beads = [];
  let idx = 0;
  let prev = null;
  let motif = null, motifLeft = 0;
  const phase = decor.next() * Math.PI * 2;

  function pickMotif(beat) {
    if (beat < 3) return MOTIFS[0];
    const tension = 0.5 + 0.5 * Math.sin(beat * 0.19 + phase);
    const ramp = clamp(beat / 240, 0, 1);
    const weights = MOTIFS.map((m) => {
      let w = 1;
      const t = m.n === 'meadow' || m.n === 'bridge' ? 1.25 - tension : 0.55 + tension * 1.15;
      w *= t;
      if (m.n === 'pillars' || m.n === 'thorn') w *= 0.4 + ramp * 1.1;
      if (m.n === 'leap') w *= 0.6 + ramp * 0.9;
      return w;
    });
    let total = 0;
    for (const w of weights) total += w;
    let r = rnd.next() * total;
    for (let i = 0; i < MOTIFS.length; i++) {
      r -= weights[i];
      if (r <= 0) return MOTIFS[i];
    }
    return MOTIFS[0];
  }

  function safeSpans(p) {
    const out = [];
    let cursor = p.x + R * 0.55;
    const end = p.x + p.w - R * 0.55;
    const spikes = p.spikes;
    if (!spikes.length || cursor >= end) {
      if (end > cursor) out.push([cursor, end]);
      return out;
    }
    for (const s of spikes) {
      if (s.x0 > cursor) out.push([cursor, Math.min(s.x0, end)]);
      cursor = Math.max(cursor, s.x1 + R * 0.5);
    }
    if (end > cursor) out.push([cursor, end]);
    return out.filter(([a, b]) => b - a > 26);
  }

  function next() {
    if (!motif || motifLeft <= 0) {
      motif = pickMotif(idx);
      motifLeft = rnd.int(motif.len[0], motif.len[1]);
    }
    motifLeft--;
    const m = motif;
    const ramp = clamp(idx / 260, 0, 1);

    // ---- first slab: calm, and its sweet spot is where the marble actually lands
    if (!prev) {
      const p = { i: idx++, x: -300, w: 400, y: 0, th: PLAT_TH, spikes: [], bob: null, bead: null, sweet: -100, f: 0.5 };
      p.safe = [[p.x + R, p.x + p.w - R]];
      plats.push(p);
      prev = { x: p.x, w: p.w, y: p.y, f: 0.5, sweet: p.x + p.f * p.w };
      return p;
    }

    let w = rnd.range(m.w[0], m.w[1]) * (1 - 0.16 * ramp);
    w = clamp(w, 96, 292);
    const f = rnd.range(0.36, 0.68);
    let dy = rnd.range(m.dy[0], m.dy[1]);
    dy = clamp(dy, -188, 196);

    let y = prev.y + dy;
    if (y < YMIN) y = YMIN + (YMIN - y) * 0.28;
    if (y > YMAX) y = YMAX - (y - YMAX) * 0.28;
    y = clamp(y, YMIN - 40, YMAX + 40);
    dy = y - prev.y;

    const runup = prev.x + prev.w - prev.sweet;
    let gap = rnd.range(m.gap[0], m.gap[1]) * (1 + 0.2 * ramp);

    // Repair loop: keep the ideal line's speed inside VSAFE.
    let t = flightTime(prev.y, y) || BEAT;
    let tries = 0;
    while (tries < 4) {
      const dmax = VSAFE * t;
      let d = gap + runup + f * w;
      if (d <= dmax) break;
      gap = Math.max(26, gap - (d - dmax) * 0.9);
      d = gap + runup + f * w;
      if (d > dmax) {
        const wmax = (dmax - gap - runup) / Math.max(f, 0.2);
        if (wmax >= 96) w = Math.max(96, Math.min(w, wmax));
        d = gap + runup + f * w;
      }
      if (d > dmax && y < YMAX + 60) { y += 56; dy = y - prev.y; tries++; t = flightTime(prev.y, y) || BEAT; }
      else break;
    }
    t = flightTime(prev.y, y) || BEAT;

    const x = prev.x + prev.w + gap;
    const sweet = x + f * w;

    // ---- spikes: never cover the ideal landing point
    const spikes = [];
    if (rnd.next() < m.spike * (0.55 + 0.6 * ramp) && w > 130) {
      const room = f * w;
      const leftRoom = room - R * 1.5;
      const rightRoom = w - room - R * 1.5;
      const side = rnd.chance(0.5) ? 'l' : 'r';
      let sw = 0, sx0 = 0;
      if (side === 'l' && leftRoom > 34) { sw = Math.min(leftRoom, rnd.range(34, Math.max(36, leftRoom))); sx0 = x + 5; }
      else if (side === 'r' && rightRoom > 34) { sw = Math.min(rightRoom, rnd.range(34, Math.max(36, rightRoom))); sx0 = x + w - 5 - sw; }
      if (sw > 30) spikes.push({ x0: sx0, x1: sx0 + sw, h: rnd.range(22, 34) });
    }

    // ---- gentle bob on wide slabs
    let bob = null;
    if (w > 168 && rnd.chance(0.22)) {
      bob = { amp: rnd.range(7, 13), period: BEAT * rnd.pick([2, 4]), phase: rnd.next() * Math.PI * 2 };
    }

    const p = { i: idx++, x, w, y, th: PLAT_TH + rnd.range(-6, 16), spikes, bob, bead: null, sweet, f };
    p.safe = safeSpans(p);
    plats.push(p);

    // ---- beads trace the ideal arc
    if (rnd.next() < m.bead) {
      const vx = (sweet - prev.sweet) / t;
      const at = rnd.chance(0.55) ? JUMP / GRAV : t * rnd.range(0.3, 0.55);
      const bx = prev.sweet + vx * at;
      const by = (prev.y - R) - (JUMP * at - 0.5 * GRAV * at * at);
      beads.push({ x: bx, y: by, r: 13, got: false, i: p.i });
    }

    prev = { x, w, y, f, sweet };
    return p;
  }

  let genX = 0;
  const world = {
    seed: s,
    plats,
    beads,
    decorSeed: s,
    ensure(x) {
      let guard = 0;
      while (genX < x && guard++ < 4000) {
        const p = next();
        genX = p.x + p.w;
      }
    },
    // live y of a slab (bobbing)
    topOf(p, time) {
      return p.bob ? p.y + p.bob.amp * Math.sin((time / p.bob.period) * Math.PI * 2 + p.bob.phase) : p.y;
    },
    reset() {
      plats.length = 0;
      beads.length = 0;
      idx = 0;
      prev = null;
      motif = null;
      motifLeft = 0;
      genX = 0;
    },
  };
  world.ensure(1600);
  return world;
}