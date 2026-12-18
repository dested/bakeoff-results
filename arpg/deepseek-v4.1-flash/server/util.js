import { randomBytes } from 'node:crypto';

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function r1(v) { return Math.round(v * 10) / 10; }
export function r2(v) { return Math.round(v * 100) / 100; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function rand(a, b) { return a + Math.random() * (b - a); }
export function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
export function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function token(bytes = 18) {
  return randomBytes(bytes).toString('hex');
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function sanitizeText(s, max = 160) {
  if (typeof s !== 'string') return '';
  return s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function validName(name) {
  if (typeof name !== 'string') return null;
  const n = name.replace(/\s+/g, ' ').trim();
  if (n.length < 2 || n.length > 14) return null;
  if (!/^[A-Za-z][A-Za-z0-9 _'-]*$/.test(n)) return null;
  return n;
}

export function validClass(cls) {
  return cls === 'warden' || cls === 'embercaller' || cls === 'nightblade';
}
