/**
 * Sine, cosine, arctangent and logarithm from plain arithmetic.
 *
 * Browsers may round Math.sin and friends differently from version to version. In a crowd the last digit
 * soon decides who pulls where, so the same seed would play out differently. +, -, *, / and Math.sqrt are
 * exact everywhere, and so is everything built from them: a seed is one run, wherever it runs.
 */
const PIO2_HI = 1.5707963267341256;
const PIO2_LO = 6.077100506506192e-11;

const sinCore = (r: number) => {
  const z = r * r;
  return r + r * z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z / 6227020800)))));
};
const cosCore = (r: number) => {
  const z = r * r;
  return 1 + z * (-1 / 2 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600 - z / 87178291200))))));
};

export function sin(x: number): number {
  const k = Math.floor(x / (PIO2_HI + PIO2_LO) + 0.5);
  const r = x - k * PIO2_HI - k * PIO2_LO;
  switch (k & 3) {
    case 0:
      return sinCore(r);
    case 1:
      return cosCore(r);
    case 2:
      return -sinCore(r);
    default:
      return -cosCore(r);
  }
}

export function cos(x: number): number {
  const k = Math.floor(x / (PIO2_HI + PIO2_LO) + 0.5);
  const r = x - k * PIO2_HI - k * PIO2_LO;
  switch (k & 3) {
    case 0:
      return cosCore(r);
    case 1:
      return -sinCore(r);
    case 2:
      return -cosCore(r);
    default:
      return sinCore(r);
  }
}

/** Arctangent for 0 <= t <= 1. Two half-angle steps bring t under 0.2, then the series. */
function atanUnit(t: number): number {
  const a = t / (1 + Math.sqrt(1 + t * t));
  const b = a / (1 + Math.sqrt(1 + a * a));
  const z = b * b;
  return 4 * b * (1 + z * (-1 / 3 + z * (1 / 5 + z * (-1 / 7 + z * (1 / 9 + z * (-1 / 11 + z * (1 / 13 + z * (-1 / 15 + z / 17))))))));
}

export function atan2(y: number, x: number): number {
  const ax = x < 0 ? -x : x;
  const ay = y < 0 ? -y : y;
  if (ax === 0 && ay === 0) return 0;
  let a = ax >= ay ? atanUnit(ay / ax) : Math.PI / 2 - atanUnit(ax / ay);
  if (x < 0) a = Math.PI - a;
  return y < 0 ? -a : a;
}

/** Natural logarithm for 0 < x <= 1. */
export function log(x: number): number {
  let e = 0;
  while (x < 0.7071067811865476 && e > -1100) {
    x *= 2;
    e--;
  }
  const s = (x - 1) / (x + 1);
  const z = s * s;
  return e * 0.6931471805599453 + 2 * s * (1 + z * (1 / 3 + z * (1 / 5 + z * (1 / 7 + z * (1 / 9 + z * (1 / 11 + z * (1 / 13 + z / 15)))))));
}

export function length(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}
