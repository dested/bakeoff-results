// Shared palette. Index = side (0..5). Neutral is separate.
export const SIDE_HEX = ['#ffab3d', '#3fd0ff', '#ff4f7b', '#6dffa8', '#a98bff', '#f3efe4'];
export const SIDE_NAME = ['Amber', 'Azure', 'Rose', 'Mint', 'Violet', 'Pearl'];
export const NEUTRAL_HEX = '#5b657a';
export const BG_HEX = '#05070d';
export function hexToRgb(h) {
  const v = parseInt(h.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}
export const SIDE_RGB = SIDE_HEX.map(hexToRgb);
export const NEUTRAL_RGB = hexToRgb(NEUTRAL_HEX);
