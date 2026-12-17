import type { Face, Mood } from '../sim/types';
import type { Op } from './scene';

export interface FacePose {
  mood: Mood;
  /** 0..1 mouth openness for talking */
  talk?: number;
  blink?: boolean;
  eyeDir?: -1 | 0 | 1;
}

class PB {
  d = '';
  constructor(
    private X: (v: number) => number,
    private Y: (v: number) => number,
  ) {}
  M(a: number, b: number) {
    this.d += `M${this.X(a).toFixed(1)} ${this.Y(b).toFixed(1)}`;
    return this;
  }
  L(a: number, b: number) {
    this.d += `L${this.X(a).toFixed(1)} ${this.Y(b).toFixed(1)}`;
    return this;
  }
  C(a: number, b: number, c: number, e: number, f: number, g: number) {
    this.d += `C${this.X(a).toFixed(1)} ${this.Y(b).toFixed(1)} ${this.X(c).toFixed(1)} ${this.Y(e).toFixed(1)} ${this.X(f).toFixed(1)} ${this.Y(g).toFixed(1)}`;
    return this;
  }
  Q(a: number, b: number, c: number, e: number) {
    this.d += `Q${this.X(a).toFixed(1)} ${this.Y(b).toFixed(1)} ${this.X(c).toFixed(1)} ${this.Y(e).toFixed(1)}`;
    return this;
  }
  Z() {
    this.d += 'Z';
    return this;
  }
}

const TAU = Math.PI * 2;

function arc(p: PB, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, segs = 18) {
  const n = Math.max(4, Math.round((Math.abs(a1 - a0) / TAU) * segs * 2));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    if (i === 0) p.M(x, y);
    else p.L(x, y);
  }
  return p;
}

function shade(hex: string, amt: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = (n >> 16) + amt;
  let g = ((n >> 8) & 255) + amt;
  let b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export const INK = '#1F1A17';

/** Draws a face into a 100x100 box placed at (x,y) with size s. */
export function faceOps(face: Face, pose: FacePose, x: number, y: number, s: number): Op[] {
  const X = (v: number) => x + (v * s) / 100;
  const Y = (v: number) => y + (v * s) / 100;
  const R = (v: number) => (v * s) / 100;
  const p = new PB(X, Y);
  const ops: Op[] = [];
  const mood = pose.mood;
  const skin = face.skin;
  const skinDark = shade(skin, -28);
  const hair = face.hairColor;
  const hairDark = shade(hair, -22);
  const eye = { x: 39, y: 47, gap: 22 };
  const eyeDir = pose.eyeDir ?? 0;

  // head geometry
  let hx = 50;
  let hy = 47;
  let hrx = 30;
  let hry = 32;
  if (face.head === 'oval') {
    hrx = 27;
    hry = 33;
  }
  if (face.head === 'square') {
    hrx = 31;
    hry = 31;
  }
  if (face.head === 'heart') {
    hrx = 30;
    hry = 31;
  }

  const headPath = () => {
    const q = new PB(X, Y);
    if (face.head === 'square') {
      // rounded square with a slightly tapered chin
      q.M(20, 30)
        .Q(20, 16, 50, 16)
        .Q(80, 16, 80, 30)
        .L(80, 54)
        .Q(80, 74, 50, 78)
        .Q(20, 74, 20, 54)
        .Z();
    } else if (face.head === 'heart') {
      q.M(20, 34)
        .Q(20, 14, 50, 14)
        .Q(80, 14, 80, 34)
        .Q(80, 52, 66, 66)
        .Q(58, 76, 50, 78)
        .Q(42, 76, 34, 66)
        .Q(20, 52, 20, 34)
        .Z();
    } else {
      arc(q, 50, hy, hrx, hry, 0, TAU, 24).Z();
    }
    return q.d;
  };

  // ---- behind the head: long hair styles
  const behind = new PB(X, Y);
  if (face.hair === 'long' || face.hair === 'braids') {
    behind
      .M(18, 46)
      .Q(14, 20, 50, 16)
      .Q(86, 20, 82, 46)
      .L(84, 92)
      .Q(70, 98, 50, 96)
      .Q(30, 98, 16, 92)
      .Z();
    ops.push({ k: 'path', d: behind.d, fill: hair });
  } else if (face.hair === 'waves') {
    const w = new PB(X, Y);
    w.M(16, 46).Q(12, 16, 50, 14).Q(88, 16, 84, 46).L(88, 70).Q(80, 80, 84, 90).Q(70, 98, 60, 88).L(40, 88).Q(30, 98, 16, 90).Q(20, 80, 12, 70).Z();
    ops.push({ k: 'path', d: w.d, fill: hair });
  } else if (face.hair === 'bob') {
    const b = new PB(X, Y);
    b.M(17, 48).Q(14, 14, 50, 13).Q(86, 14, 83, 48).L(84, 70).Q(70, 76, 62, 68).L(38, 68).Q(30, 76, 16, 70).Z();
    ops.push({ k: 'path', d: b.d, fill: hair });
  }

  // ---- body / shirt
  const body = new PB(X, Y);
  if (face.collar === 'hoodie') {
    body.M(14, 100).Q(16, 84, 34, 80).L(40, 100).Z();
    body.M(86, 100).Q(84, 84, 66, 80).L(60, 100).Z();
    ops.push({ k: 'path', d: body.d, fill: face.shirt });
    const hood = new PB(X, Y);
    hood.M(34, 82).Q(50, 92, 66, 82).Q(60, 96, 50, 97).Q(40, 96, 34, 82).Z();
    ops.push({ k: 'path', d: hood.d, fill: shade(face.shirt, -30) });
  } else {
    body.M(12, 100).Q(14, 82, 50, 80).Q(86, 82, 88, 100).Z();
    ops.push({ k: 'path', d: body.d, fill: face.shirt });
    if (face.collar === 'vneck') {
      const v = new PB(X, Y);
      v.M(40, 80).L(50, 94).L(60, 80).Z();
      ops.push({ k: 'path', d: v.d, fill: shade(face.shirt, -35) });
    } else if (face.collar === 'shirt') {
      const c = new PB(X, Y);
      c.M(40, 80).L(50, 90).L(60, 80).L(56, 79).L(50, 84).L(44, 79).Z();
      ops.push({ k: 'path', d: c.d, fill: shade(face.shirt, 40) });
    }
  }
  // neck
  ops.push({ k: 'rect', x: X(43), y: Y(70), w: R(14), h: R(12), fill: skinDark });

  // ears
  ops.push({ k: 'ellipse', cx: X(20), cy: Y(50), rx: R(4.5), ry: R(6), fill: skin });
  ops.push({ k: 'ellipse', cx: X(80), cy: Y(50), rx: R(4.5), ry: R(6), fill: skin });

  // head
  ops.push({ k: 'path', d: headPath(), fill: skin });
  // subtle shading on the right
  const sh = new PB(X, Y);
  if (face.head === 'square') sh.M(66, 18).Q(80, 22, 80, 36).L(80, 54).Q(80, 72, 60, 77).Q(74, 60, 66, 18).Z();
  else sh.M(60, 17).Q(80, 26, 76, 56).Q(72, 74, 56, 78).Q(74, 56, 60, 17).Z();
  ops.push({ k: 'path', d: sh.d, fill: skinDark, opacity: 0.18 });

  // ---- front hair
  const fh = new PB(X, Y);
  const capTop = 14;
  switch (face.hair) {
    case 'buzz':
      arc(fh, 50, hy, hrx - 0.5, hry - 0.5, Math.PI * 1.12, Math.PI * 1.88).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair, opacity: 0.55 });
      break;
    case 'curly': {
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.08 + (i / 6) * 0.84);
        ops.push({ k: 'circle', cx: X(50 + Math.cos(a) * (hrx - 2)), cy: Y(hy + Math.sin(a) * (hry - 1)), r: R(9), fill: hair });
      }
      ops.push({ k: 'circle', cx: X(50), cy: Y(15), r: R(9), fill: hairDark });
      break;
    }
    case 'bun':
      ops.push({ k: 'circle', cx: X(50), cy: Y(10), r: R(9), fill: hair });
      fh.M(22, 40).Q(20, 14, 50, 14).Q(80, 14, 78, 40).Q(66, 26, 50, 28).Q(34, 26, 22, 40).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      break;
    case 'bob':
      fh.M(19, 44).Q(16, 13, 50, 13).Q(84, 13, 81, 44).Q(70, 24, 52, 26).Q(50, 20, 44, 24).Q(30, 28, 19, 44).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      break;
    case 'mop':
      fh.M(20, 40)
        .Q(18, 14, 50, 13)
        .Q(82, 14, 80, 40)
        .L(74, 30)
        .L(68, 36)
        .L(62, 27)
        .L(56, 34)
        .L(50, 26)
        .L(44, 34)
        .L(38, 27)
        .L(32, 36)
        .L(26, 30)
        .Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      break;
    case 'bald':
      break;
    case 'beanie':
      fh.M(20, 38).Q(18, 8, 50, 8).Q(82, 8, 80, 38).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      ops.push({ k: 'rect', x: X(19), y: Y(32), w: R(62), h: R(8), r: R(3), fill: hairDark });
      break;
    case 'long':
    case 'braids':
      fh.M(20, 42).Q(18, 13, 50, 13).Q(82, 13, 80, 42).Q(68, 24, 52, 24).Q(36, 24, 20, 42).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      if (face.hair === 'braids') {
        for (const side of [18, 82]) {
          for (let i = 0; i < 4; i++) {
            ops.push({ k: 'ellipse', cx: X(side), cy: Y(62 + i * 9), rx: R(5.5), ry: R(5), fill: hair });
          }
        }
      }
      break;
    case 'waves':
      fh.M(18, 42).Q(16, 12, 50, 12).Q(84, 12, 82, 42).Q(74, 30, 66, 26).Q(58, 20, 50, 26).Q(40, 18, 30, 28).Q(24, 32, 18, 42).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      break;
    case 'slick':
      fh.M(20, 38).Q(20, 12, 52, 12).Q(84, 12, 80, 36).Q(64, 24, 54, 22).Q(40, 22, 20, 38).Z();
      ops.push({ k: 'path', d: fh.d, fill: hair });
      break;
    default:
      break;
  }

  // ---- expressions
  const browY = mood === 'shocked' || mood === 'happy' ? 37 : mood === 'angry' ? 40 : 41;
  const browTilt =
    mood === 'angry' ? 5 : mood === 'worried' || mood === 'guilty' || mood === 'sad' ? -4 : face.brows === 'angry' ? 4 : face.brows === 'raised' ? -3 : 0;
  const browColor = hairDark === '#000000' ? INK : hair === '#C9C9C9' ? '#8E8E8E' : hairDark;
  for (const side of [-1, 1]) {
    const ex = eye.x + eye.gap / 2 + side * (eye.gap / 2);
    const b = new PB(X, Y);
    const tilt = face.brows === 'raised' && mood === 'smug' && side === 1 ? -6 : browTilt;
    b.M(ex - 6, browY + (side === -1 ? tilt : -tilt) * 0.0 + (side === -1 ? -tilt : tilt) * 0.5).L(ex + 6, browY + (side === -1 ? tilt : -tilt) * 0.5);
    ops.push({ k: 'path', d: b.d, stroke: browColor, sw: R(2.2), cap: 'round' });
  }

  // eyes
  const wide = mood === 'shocked' || mood === 'guilty';
  for (const side of [-1, 1]) {
    const ex = eye.x + eye.gap / 2 + side * (eye.gap / 2);
    if (face.eyes === 'wide' || wide) {
      ops.push({ k: 'ellipse', cx: X(ex), cy: Y(eye.y), rx: R(5.2), ry: R(wide ? 6.4 : 5.6), fill: '#FFFFFF', stroke: INK, sw: R(0.8) });
      if (!pose.blink) ops.push({ k: 'circle', cx: X(ex + eyeDir * 1.6), cy: Y(eye.y + 0.5), r: R(wide ? 3.2 : 2.6), fill: INK });
    } else {
      if (!pose.blink) ops.push({ k: 'circle', cx: X(ex + eyeDir * 1.4), cy: Y(eye.y), r: R(2.7), fill: INK });
    }
    if (face.eyes === 'tired' && mood !== 'shocked') {
      const l = new PB(X, Y);
      l.M(ex - 5, eye.y - 4.5).L(ex + 5, eye.y - 4.5);
      ops.push({ k: 'path', d: l.d, stroke: skinDark, sw: R(1.4), cap: 'round' });
    }
    if (pose.blink) {
      const l = new PB(X, Y);
      l.M(ex - 4, eye.y).L(ex + 4, eye.y);
      ops.push({ k: 'path', d: l.d, stroke: INK, sw: R(1.8), cap: 'round' });
    }
  }

  // nose
  const nose = new PB(X, Y);
  nose.M(50, 52).Q(52, 56, 49, 57);
  ops.push({ k: 'path', d: nose.d, stroke: skinDark, sw: R(1.5), cap: 'round' });

  // mouth
  const open = pose.talk ?? 0;
  const mouthKind = mood === 'shocked' ? 'open' : mood === 'angry' || mood === 'sad' ? 'frown' : mood === 'guilty' ? 'flat' : mood === 'smug' || mood === 'sideeye' ? 'smirk' : mood === 'happy' ? 'grin' : face.mouth;
  const my = 66;
  if (open > 0.08) {
    ops.push({ k: 'ellipse', cx: X(50), cy: Y(my), rx: R(5), ry: R(2 + open * 4), fill: '#5B1E1E' });
  } else if (mouthKind === 'grin') {
    const g = new PB(X, Y);
    g.M(40, 63).Q(50, 76, 60, 63).Z();
    ops.push({ k: 'path', d: g.d, fill: '#5B1E1E' });
    const t = new PB(X, Y);
    t.M(41.5, 63.5).Q(50, 66.5, 58.5, 63.5).Z();
    ops.push({ k: 'path', d: t.d, fill: '#FFFFFF' });
  } else if (mouthKind === 'smile') {
    const m = new PB(X, Y);
    m.M(42, 64).Q(50, 71, 58, 64);
    ops.push({ k: 'path', d: m.d, stroke: INK, sw: R(2), cap: 'round' });
  } else if (mouthKind === 'smirk') {
    const m = new PB(X, Y);
    m.M(42, 66).Q(50, 70, 59, 63);
    ops.push({ k: 'path', d: m.d, stroke: INK, sw: R(2), cap: 'round' });
  } else if (mouthKind === 'frown') {
    const m = new PB(X, Y);
    m.M(42, 69).Q(50, 62, 58, 69);
    ops.push({ k: 'path', d: m.d, stroke: INK, sw: R(2), cap: 'round' });
  } else {
    const m = new PB(X, Y);
    m.M(43, 66).L(57, 66);
    ops.push({ k: 'path', d: m.d, stroke: INK, sw: R(2), cap: 'round' });
  }

  // facial hair
  const fhair = new PB(X, Y);
  if (face.facialHair === 'beard') {
    fhair.M(24, 56).Q(28, 80, 50, 82).Q(72, 80, 76, 56).Q(72, 70, 50, 70).Q(28, 70, 24, 56).Z();
    ops.push({ k: 'path', d: fhair.d, fill: hair });
    const st = new PB(X, Y);
    st.M(42, 62.5).Q(50, 65, 58, 62.5).Q(50, 66.5, 42, 62.5).Z();
    ops.push({ k: 'path', d: st.d, fill: hair });
  } else if (face.facialHair === 'stubble') {
    fhair.M(25, 58).Q(28, 78, 50, 80).Q(72, 78, 75, 58).Q(70, 70, 50, 70).Q(30, 70, 25, 58).Z();
    ops.push({ k: 'path', d: fhair.d, fill: hair, opacity: 0.28 });
  } else if (face.facialHair === 'goatee') {
    fhair.M(43, 69).Q(50, 72, 57, 69).Q(58, 80, 50, 81).Q(42, 80, 43, 69).Z();
    ops.push({ k: 'path', d: fhair.d, fill: hair });
    const mo = new PB(X, Y);
    mo.M(42, 63).Q(50, 60, 58, 63).Q(50, 65, 42, 63).Z();
    ops.push({ k: 'path', d: mo.d, fill: hair });
  } else if (face.facialHair === 'mustache') {
    fhair.M(40, 63).Q(50, 58, 60, 63).Q(50, 64, 40, 63).Z();
    ops.push({ k: 'path', d: fhair.d, fill: hair });
  }

  // extras
  const ex = face.extras ?? [];
  if (ex.includes('blush')) {
    ops.push({ k: 'ellipse', cx: X(30), cy: Y(59), rx: R(6), ry: R(3.2), fill: '#F28C8C', opacity: 0.55 });
    ops.push({ k: 'ellipse', cx: X(70), cy: Y(59), rx: R(6), ry: R(3.2), fill: '#F28C8C', opacity: 0.55 });
  }
  if (ex.includes('freckles')) {
    for (const [fx, fy] of [
      [31, 56],
      [35, 59],
      [29, 60],
      [69, 56],
      [65, 59],
      [71, 60],
    ]) {
      ops.push({ k: 'circle', cx: X(fx), cy: Y(fy), r: R(0.9), fill: skinDark });
    }
  }
  if (ex.includes('earrings')) {
    ops.push({ k: 'circle', cx: X(20), cy: Y(58), r: R(2), fill: '#E8B93B' });
    ops.push({ k: 'circle', cx: X(80), cy: Y(58), r: R(2), fill: '#E8B93B' });
  }
  if (ex.includes('mole')) ops.push({ k: 'circle', cx: X(64), cy: Y(60), r: R(1.1), fill: INK });
  if (ex.includes('bandaid')) {
    ops.push({ k: 'rect', x: X(62), y: Y(26), w: R(14), h: R(5.5), r: R(2), fill: '#EBCF9B', stroke: '#C9A76B', sw: R(0.8), });
  }
  if (ex.includes('wrinkles')) {
    for (const side of [-1, 1]) {
      const w = new PB(X, Y);
      const exx = 50 + side * 18;
      w.M(exx + side * 6, 50).L(exx + side * 10, 52);
      ops.push({ k: 'path', d: w.d, stroke: skinDark, sw: R(1), cap: 'round', opacity: 0.7 });
    }
  }

  // glasses
  if (face.glasses) {
    const g = face.glasses;
    const col = g === 'sunglasses' ? INK : g === 'reading' ? '#7A4A2E' : '#2B2B33';
    const r = g === 'reading' ? 7 : 8.5;
    for (const side of [-1, 1]) {
      const exx = 50 + side * 11;
      if (g === 'square') {
        ops.push({ k: 'rect', x: X(exx - r), y: Y(eye.y - r + 1), w: R(r * 2), h: R(r * 2 - 2), r: R(2.5), fill: g === 'sunglasses' ? INK : '#FFFFFF', opacity: g === 'sunglasses' ? 1 : 0.22 });
        ops.push({ k: 'rect', x: X(exx - r), y: Y(eye.y - r + 1), w: R(r * 2), h: R(r * 2 - 2), r: R(2.5), fill: 'none', stroke: col, sw: R(1.6) });
      } else {
        if (g === 'sunglasses') ops.push({ k: 'circle', cx: X(exx), cy: Y(eye.y), r: R(r), fill: INK });
        else ops.push({ k: 'circle', cx: X(exx), cy: Y(eye.y), r: R(r), fill: '#FFFFFF', opacity: 0.28 });
        ops.push({ k: 'circle', cx: X(exx), cy: Y(eye.y), r: R(r), fill: 'none', stroke: col, sw: R(1.6) });
      }
    }
    const br = new PB(X, Y);
    br.M(50 - 11 + r, eye.y).L(50 + 11 - r, eye.y);
    ops.push({ k: 'path', d: br.d, stroke: col, sw: R(1.6) });
    const arms = new PB(X, Y);
    arms.M(50 - 11 - r, eye.y).L(20, eye.y - 2);
    arms.M(50 + 11 + r, eye.y).L(80, eye.y - 2);
    ops.push({ k: 'path', d: arms.d, stroke: col, sw: R(1.4) });
  }

  // mood extras
  if (mood === 'guilty') {
    ops.push({ k: 'path', d: new PB(X, Y).M(80, 26).Q(84, 32, 80, 35).Q(76, 32, 80, 26).Z().d, fill: '#7FB8E8' });
  }
  if (mood === 'shocked') {
    const sp = new PB(X, Y);
    sp.M(74, 22).L(78, 26).M(80, 18).L(80, 24).M(86, 22).L(82, 26);
    ops.push({ k: 'path', d: sp.d, stroke: INK, sw: R(1.6), cap: 'round' });
  }
  if (mood === 'angry') {
    const cr = new PB(X, Y);
    cr.M(24, 20).L(28, 24).M(30, 15).L(32, 20).M(76, 20).L(72, 24);
    ops.push({ k: 'path', d: cr.d, stroke: '#C8342B', sw: R(1.8), cap: 'round' });
  }
  if (mood === 'sad') {
    ops.push({ k: 'path', d: new PB(X, Y).M(36, 54).Q(35, 60, 36.5, 61).Q(38, 60, 36, 54).Z().d, fill: '#7FB8E8' });
  }
  return ops;
}
