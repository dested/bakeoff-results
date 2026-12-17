// Sine, cosine, arctangent, exp and log built only from + - * / so that a seed
// gives the same run, bit for bit, in every JavaScript engine. (Chrome and Node
// differ in the last digit of several Math functions, and a crowd of ants
// magnifies that into a different run.) Polynomials mostly from fdlibm.

const TWO_OVER_PI = 0.6366197723675814;
const PIO2_HI = 1.5707963267948966;
const PIO2_LO = 6.123233995736766e-17;
const PI = 3.141592653589793;

function sinKernel(x) {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 +
    z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
}

function cosKernel(x) {
  const z = x * x;
  return 1 - 0.5 * z + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 +
    z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
}

export function sin(x) {
  const k = Math.round(x * TWO_OVER_PI);
  const r = x - k * PIO2_HI - k * PIO2_LO;
  switch (k & 3) {
    case 0: return sinKernel(r);
    case 1: return cosKernel(r);
    case 2: return -sinKernel(r);
    default: return -cosKernel(r);
  }
}

export function cos(x) {
  const k = Math.round(x * TWO_OVER_PI);
  const r = x - k * PIO2_HI - k * PIO2_LO;
  switch (k & 3) {
    case 0: return cosKernel(r);
    case 1: return -sinKernel(r);
    case 2: return -cosKernel(r);
    default: return sinKernel(r);
  }
}

// arctangent for 0 <= t <= 1
function atanUnit(t) {
  let base = 0;
  let x = t;
  if (t > 0.6875) {
    base = 0.7853981633974483;
    x = (t - 1) / (t + 1);
  } else if (t > 0.4375) {
    base = 0.4636476090008061;
    x = (2 * t - 1) / (2 + t);
  }
  const z = x * x;
  const w = z * z;
  const odd = z * (3.33333333333329318027e-1 + w * (1.42857142725034663711e-1 + w * (9.09088713343650656196e-2 +
    w * (6.66107313738753120669e-2 + w * (4.97687799461593236017e-2 + w * 1.62858201153657823623e-2)))));
  const even = w * (-1.99999999998764832476e-1 + w * (-1.11111104054623557880e-1 + w * (-7.69187620504482999495e-2 +
    w * (-5.83357013379057348645e-2 + w * -3.65315727442169155270e-2))));
  return base + x - x * (odd + even);
}

export function atan2(y, x) {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  let a = ay > ax ? PIO2_HI - atanUnit(ax / ay) : atanUnit(ay / ax);
  if (x < 0) a = PI - a;
  return y < 0 ? -a : a;
}

const LN2_HI = 6.93147180369123816490e-1;
const LN2_LO = 1.90821492927058770002e-10;
const bits = new DataView(new ArrayBuffer(8));

// 2 to the whole power k, for |k| < 1023
function twoTo(k) {
  bits.setInt32(0, (1023 + k) << 20);
  bits.setInt32(4, 0);
  return bits.getFloat64(0);
}

export function exp(x) {
  if (x < -700) return 0;
  const k = Math.round(x / 0.6931471805599453);
  const r = x - k * LN2_HI - k * LN2_LO;
  let sum = 1;
  for (let n = 13; n > 0; n--) sum = 1 + (r * sum) / n;
  return sum * twoTo(k);
}

// natural logarithm of a positive, ordinary number
export function log(x) {
  bits.setFloat64(0, x);
  const hi = bits.getInt32(0);
  let k = (hi >>> 20) - 1023;
  bits.setInt32(0, (hi & 0x000fffff) | 0x3ff00000);
  let m = bits.getFloat64(0);
  if (m > 1.4142135623730951) {
    m /= 2;
    k += 1;
  }
  const f = m - 1;
  const s = f / (2 + f);
  const z = s * s;
  const R = z * (6.666666666666735130e-1 + z * (3.999999999940941908e-1 + z * (2.857142874366239149e-1 +
    z * (2.222219843214978396e-1 + z * (1.818357216161805012e-1 + z * (1.531383769920937332e-1 + z * 1.479819860511658591e-1))))));
  const half = 0.5 * f * f;
  return k * LN2_HI - (half - (s * (half + R) + k * LN2_LO) - f);
}
