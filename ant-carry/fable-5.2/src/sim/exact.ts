/**
 * sin, cos, exp, log and atan2 built only from + - * / and sqrt, whose results
 * are fixed by the number format. The built-in versions differ in the last bit
 * between engines, and a crowd magnifies that into a different run. With these,
 * a seed plays out the same in Node, in Chrome, anywhere.
 * Polynomials are the standard fdlibm ones.
 */
const P1 = 1.5707963267341256, P2 = 6.077100506506192e-11, TWO_PI_INV = 0.6366197723675814;

const ks = (x: number): number => {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 +
    z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
};
const kc = (x: number): number => {
  const z = x * x;
  return 1 - 0.5 * z + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 +
    z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
};

export function sin(x: number): number {
  const n = Math.round(x * TWO_PI_INV), r = (x - n * P1) - n * P2, q = n & 3;
  return q === 0 ? ks(r) : q === 1 ? kc(r) : q === 2 ? -ks(r) : -kc(r);
}
export function cos(x: number): number {
  const n = Math.round(x * TWO_PI_INV), r = (x - n * P1) - n * P2, q = n & 3;
  return q === 0 ? kc(r) : q === 1 ? -ks(r) : q === 2 ? -kc(r) : ks(r);
}

const LN2 = 0.6931471805599453;
export function exp(x: number): number {
  const n = Math.round(x / LN2), r = x - n * LN2;
  let s = 1, t = 1;
  for (let i = 1; i < 15; i++) { t *= r / i; s += t; }
  for (let i = n; i > 0; i--) s *= 2;
  for (let i = n; i < 0; i++) s *= 0.5;
  return s;
}
/** Natural log for positive numbers of ordinary size. */
export function log(x: number): number {
  let e = 0;
  while (x > 1.4142135623730951) { x *= 0.5; e++; }
  while (x < 0.7071067811865476) { x *= 2; e--; }
  const f = (x - 1) / (x + 1), z = f * f;
  let s = 0;
  for (let k = 21; k >= 1; k -= 2) s = s * z + 1 / k;
  return 2 * f * s + e * LN2;
}

const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1,
  9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
  4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
function atan(x: number): number {           // for 0 <= x <= 1
  let base = 0;
  if (x > 0.4142135623730951) { x = (x - 1) / (x + 1); base = Math.PI / 4; }
  const z = x * x;
  let s = 0;
  for (let i = AT.length - 1; i >= 0; i--) s = s * z + AT[i];
  return base + (x - x * z * s);
}
export function atan2(y: number, x: number): number {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  let a = ay <= ax ? atan(ay / ax) : Math.PI / 2 - atan(ax / ay);
  if (x < 0) a = Math.PI - a;
  return y < 0 ? -a : a;
}
export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);
export const sq = (x: number): number => x * x;
