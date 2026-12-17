/**
 * Trigonometry from additions, multiplications and square roots only. The built-in Math.sin and friends
 * may differ in the last digit from one browser to the next, and in pinball the last digit decides the
 * game a few bounces later. With these, a seed plays the same everywhere. (Kernels after fdlibm.)
 */
const P1 = 1.5707963267341256, P2 = 6.077100506506192e-11, INV = 0.6366197723675814;
const ks = (x: number) => { const z = x * x; return x + x * z * (-0.16666666666666632 + z * (0.00833333333332249 + z * (-0.0001984126982985795 + z * (2.7557313707070068e-6 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10))))); };
const kc = (x: number) => { const z = x * x; return 1 - 0.5 * z + z * z * (0.0416666666666666 + z * (-0.001388888888887411 + z * (2.480158728947673e-5 + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11))))); };
export function sin(x: number): number { const n = Math.round(x * INV), r = x - n * P1 - n * P2; switch (((n % 4) + 4) % 4) { case 0: return ks(r); case 1: return kc(r); case 2: return -ks(r); default: return -kc(r); } }
export function cos(x: number): number { const n = Math.round(x * INV), r = x - n * P1 - n * P2; switch (((n % 4) + 4) % 4) { case 0: return kc(r); case 1: return -ks(r); case 2: return -kc(r); default: return ks(r); } }
export function tan(x: number): number { return sin(x) / cos(x); }
export function hypot(x: number, y: number): number { return Math.sqrt(x * x + y * y); }
function atan01(x: number): number { // 0 <= x <= 1
  let base = 0, t = x; if (x > 0.41421356237309503) { base = 0.7853981633974483; t = (x - 1) / (x + 1); }
  const z = t * t, w = z * z; const a = z * (0.3333333333333293 + w * (0.14285714272503466 + w * (0.09090887133436507 + w * (0.06661073137387531 + w * (0.049768779946159324 + w * 0.016285820115365782))))), b = w * (-0.19999999999876483 + w * (-0.11111110405462356 + w * (-0.0769187620504483 + w * (-0.058335701337905735 + w * -0.036531572744216916))));
  return base + (t - t * (a + b));
}
export function atan2(y: number, x: number): number { const ax = Math.abs(x), ay = Math.abs(y); if (ax === 0 && ay === 0) return 0; let a = ay <= ax ? atan01(ay / ax) : 1.5707963267948966 - atan01(ax / ay); if (x < 0) a = 3.141592653589793 - a; return y < 0 ? -a : a; }
export function acos(x: number): number { return atan2(Math.sqrt(Math.max(0, 1 - x * x)), x); }
export function atan(x: number): number { return atan2(x, 1); }
