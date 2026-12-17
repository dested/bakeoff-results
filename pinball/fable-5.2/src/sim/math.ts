// Deterministic maths. Math.sin & co. may differ in the last bit between JS engines;
// these only use + - * / and floor, which IEEE-754 pins down exactly. Same seed, same
// score holds across browsers and between the browser and the command line.

const TWO_PI_HI = 6.283185307179586;
const INV_TWO_PI = 0.15915494309189535;
export const PI = 3.141592653589793;
export const DEG = PI / 180;

/** sin for any reasonable angle. Max error ~1e-12. */
export function sin(a: number): number {
  a -= TWO_PI_HI * Math.floor(a * INV_TWO_PI + 0.5); // [-pi, pi]
  if (a > PI / 2) a = PI - a;
  else if (a < -PI / 2) a = -PI - a;
  const x = a * a;
  return a * (1 + x * (-1.6666666666666666e-1 + x * (8.333333333333333e-3 + x * (-1.984126984126984e-4 +
    x * (2.7557319223985893e-6 + x * (-2.505210838544172e-8 + x * (1.6059043836821613e-10 +
    x * (-7.647163731819816e-13 + x * 2.8114572543455206e-15))))))));
}
export function cos(a: number): number { return sin(a + PI / 2); }

function atanUnit(x: number): number { // |x| <= 1
  // Reduce with atan(x) = 2*atan(x / (1+sqrt(1+x^2))) twice, then series.
  x = x / (1 + Math.sqrt(1 + x * x));
  x = x / (1 + Math.sqrt(1 + x * x));
  const z = x * x;
  return 4 * x * (1 + z * (-1 / 3 + z * (1 / 5 + z * (-1 / 7 + z * (1 / 9 + z * (-1 / 11 + z * (1 / 13 + z * (-1 / 15))))))));
}
export function atan2(y: number, x: number): number {
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax === 0 && ay === 0) return 0;
  let a = ax >= ay ? atanUnit(ay / ax) : PI / 2 - atanUnit(ax / ay);
  if (x < 0) a = PI - a;
  return y < 0 ? -a : a;
}

/** Seeded PRNG (sfc32). State is four int32s so it can be snapshotted. */
export class Rng {
  s = new Int32Array(4);
  constructor(seed: number | string) { this.seed(seed); }
  seed(seed: number | string) {
    let h = 1779033703 ^ 0x9e3779b9;
    const str = String(seed);
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    for (let i = 0; i < 4; i++) {
      h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
      this.s[i] = h ^ (h >>> 16); h = (h + 0x6d2b79f5) | 0;
    }
    for (let i = 0; i < 12; i++) this.next();
  }
  next(): number {
    const s = this.s;
    const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
    s[3] = (s[3] + 1) | 0;
    s[0] = s[1] ^ (s[1] >>> 9);
    s[1] = (s[2] + (s[2] << 3)) | 0;
    s[2] = (s[2] << 21) | (s[2] >>> 11);
    s[2] = (s[2] + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  /** -1..1, triangular: most values near 0. */
  tri(): number { return this.next() + this.next() - 1; }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
}
