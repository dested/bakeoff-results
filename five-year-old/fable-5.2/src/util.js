export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
export const dampAngle = (a, b, rate, dt) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * (1 - Math.exp(-rate * dt)); };
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeInOut = (t) => t * t * (3 - 2 * t);
export const backOut = (t) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

// small, fast, seedable
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.pick = (list) => list[Math.floor(r() * list.length) % list.length];
  r.chance = (p) => r() < p;
  r.sign = () => r() < 0.5 ? -1 : 1;
  r.shuffle = (list) => { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return r;
}

// a bouncy number. x is the value, kick() it, or move its target
export class Spring {
  constructor(x = 0, stiff = 180, dampn = 12) { this.x = x; this.v = 0; this.target = x; this.k = stiff; this.c = dampn; }
  kick(v) { this.v += v; }
  step(dt) { // semi-implicit, safe for our fixed 1/60 and 1/30 steps
    this.v += (-(this.x - this.target) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x;
  }
}

// The shape of the meadow. The same function lives in GLSL for the grass.
export const groundY = (x, z) => {
  const b = z < 0 ? z * z * 0.006 : 0;
  return 0.16 * Math.sin(x * 0.42 + 0.7) * Math.cos(z * 0.31) + 0.07 * Math.sin(x * 0.9 - z * 0.7) - 0.0085 * x * x - b - (z > 5 ? (z - 5) * (z - 5) * 0.02 : 0);
};
export const GROUND_GLSL = /* glsl */`
float groundY(vec2 p){ float b = p.y < 0.0 ? p.y*p.y*0.006 : 0.0; float f = p.y > 5.0 ? (p.y-5.0)*(p.y-5.0)*0.02 : 0.0;
  return 0.16*sin(p.x*0.42+0.7)*cos(p.y*0.31) + 0.07*sin(p.x*0.9-p.y*0.7) - 0.0085*p.x*p.x - b - f; }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
`;
export const RAINBOW = ['#ff4f6d', '#ff9a3d', '#ffe04a', '#5fe08a', '#4cc3ff', '#6f7dff', '#c47bff'];
