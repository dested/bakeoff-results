// JS leaves the last bits of trigonometry up to the engine. In a colony
// one different grab can change all subsequent grabs. Keep the operations
// identical on desktop Chrome and the offline Node test runner.
const pi = Math.PI,
  half = pi / 2,
  two = pi * 2
export function sin(a) {
  let x = a - two * Math.round(a / two)
  if (x > half) x = pi - x
  if (x < -half) x = -pi - x
  const v = -x * x
  // Taylor series through degree 21 on [-pi/2, pi/2].
  let p = 1 / 51090942171709440000
  p = 1 / 121645100408832000 + v * p
  p = 1 / 355687428096000 + v * p
  p = 1 / 1307674368000 + v * p
  p = 1 / 6227020800 + v * p
  p = 1 / 39916800 + v * p
  p = 1 / 362880 + v * p
  p = 1 / 5040 + v * p
  p = 1 / 120 + v * p
  p = 1 / 6 + v * p
  return x * (1 + v * p)
}
export function cos(a) {
  return sin(half + a)
}
export function atan2(y, x) {
  const u = Math.abs(x),
    v = Math.abs(y)
  if (!u && !v) return 0
  let t = v > u ? u / v : v / u
  const reduce = t > 0.41421356237309503
  if (reduce) t = (t - 1) / (t + 1)
  const q = -t * t
  let p = 1 / 39
  for (let i = 37; i >= 1; i -= 2) p = 1 / i + q * p
  let a = reduce ? pi / 4 + t * p : t * p
  if (v > u) a = half - a
  if (x < 0) a = pi - a
  return y < 0 ? -a : a
}
