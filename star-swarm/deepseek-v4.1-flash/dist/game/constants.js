export const WORLD_W = 1600;
export const WORLD_H = 900;
export const CENTER_X = 800;
export const CENTER_Y = 450;

export const UNIT_SPEED = 165;
export const DT = 1 / 60;

export const COLORS_HEX = [
  '#5fe9cd',
  '#ff6f86',
  '#ffd166',
  '#b393ff',
  '#a6e85c',
  '#62a8ff',
];

export const SIDE_NAMES = ['Lyra', 'Vela', 'Aster', 'Nyx', 'Juno', 'Vesper'];

export const NEUTRAL_HEX = '#f3e7cf';

export const COLORS_RGB = COLORS_HEX.map((h) => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
]);

export const NEUTRAL_RGB = [0.55, 0.64, 0.84];

export const AI_PACE = {
  easy: { min: 2.25, max: 2.9, think: 0.7, delay: 1.6 },
  medium: { min: 0.9, max: 1.2, think: 0.3, delay: 0.8 },
  hard: { min: 0.36, max: 0.5, think: 0.1, delay: 0.35 },
  random: { min: 0.36, max: 0.5, think: 0.2, delay: 0.35 },
};

export const MAX_MATCH_SECONDS = 300;

export function swarmRadius(count) {
  return 8 + 3.2 * Math.sqrt(Math.max(0, count));
}

export function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}
