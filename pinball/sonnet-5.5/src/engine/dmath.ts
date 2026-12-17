// Trigonometry that gives the same bits everywhere. Math.sin and friends differ in the last
// place between JavaScript engines (Node and Chrome do), and pinball is chaotic enough to turn
// that into a different game. Only + - * / and sqrt are exactly specified, so build on those.

const PI = 3.141592653589793;
const TAU = 6.283185307179586;
const HALF = 1.5707963267948966;

export function sin(x: number): number {
  // bring into [-pi/2, pi/2]
  x -= TAU * Math.floor((x + PI) / TAU);
  if (x > HALF) x = PI - x;
  else if (x < -HALF) x = -PI - x;
  const q = x * x;
  return (
    x *
    (1 +
      q *
        (-1 / 6 +
          q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 + q * (-1 / 1307674368000))))))))
  );
}

export function cos(x: number): number {
  return sin(x + HALF);
}

export function hypot(x: number, y: number, z = 0): number {
  return Math.sqrt(x * x + y * y + z * z);
}
