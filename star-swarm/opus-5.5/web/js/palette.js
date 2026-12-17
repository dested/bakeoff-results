// Colours: index 0 is the pale neutral; 1..6 are the sides.
export const COLORS = [
  [0.60, 0.65, 0.76],
  [0.33, 0.86, 1.00], // tide (cyan) — the human side by default
  [1.00, 0.47, 0.33], // ember
  [0.72, 0.55, 1.00], // iris
  [0.60, 0.95, 0.40], // moss
  [1.00, 0.80, 0.32], // amber
  [1.00, 0.40, 0.66], // rose
];
export const NAMES = ['neutral', 'Tide', 'Ember', 'Iris', 'Moss', 'Amber', 'Rose'];
export function css(o, a = 1) {
  const c = COLORS[o] || COLORS[0];
  return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
}
