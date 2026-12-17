// Ten places, each a pottery tradition: its glazes, its light and the colour of the sea of slip below.
const c = (h) => [1, 3, 5].map((k) => Math.pow(parseInt(h.slice(k, k + 2), 16) / 255, 2.2));
export const THEME = [
  { name: 'celadon', glaze: '#8fb59a', deep: '#5d8f78', body: '#9a7350', p1: '#4f8068', p2: '#d9e6d2', rough: 0.12, sea: '#5f9580', sea2: '#2f5f52', skyTop: '#a9c0b6', skyHor: '#eef0e2', sun: '#fff1d6', scale: 'pent' },
  { name: 'delft', glaze: '#f2f0ea', deep: '#d9dde6', body: '#c9b89c', p1: '#1d3c8f', p2: '#5677c4', rough: 0.08, sea: '#2c4f9a', sea2: '#142a63', skyTop: '#93a9cf', skyHor: '#f3efe6', sun: '#fff6e8', scale: 'major' },
  { name: 'terracotta', glaze: '#b9603a', deep: '#8f4226', body: '#a4532f', p1: '#2a1c16', p2: '#e8c99a', rough: 0.55, sea: '#a8532f', sea2: '#5e2414', skyTop: '#e2b48d', skyHor: '#f7e2c4', sun: '#ffdcae', scale: 'dorian' },
  { name: 'zellige', glaze: '#1d8b86', deep: '#0f5e66', body: '#c8b598', p1: '#1b4c9c', p2: '#e2a72a', rough: 0.06, sea: '#1f7f86', sea2: '#0d4552', skyTop: '#86b9d6', skyHor: '#fbf3df', sun: '#fff4dc', scale: 'phryg' },
  { name: 'jasper', glaze: '#8ea8ca', deep: '#6d88b0', body: '#8ea8ca', p1: '#f6f4ee', p2: '#dfe6f0', rough: 0.62, sea: '#6f8cb8', sea2: '#3b5383', skyTop: '#b7c4de', skyHor: '#f6f2f0', sun: '#fff7ee', scale: 'major' },
  { name: 'tenmoku', glaze: '#3a2418', deep: '#1f130d', body: '#9c5a2c', p1: '#c58a45', p2: '#e9d2a8', rough: 0.05, sea: '#8a4420', sea2: '#3a1a0c', skyTop: '#c9875a', skyHor: '#f4c98f', sun: '#ffc68a', scale: 'minor' },
  { name: 'majolica', glaze: '#f4ebd6', deep: '#e9d9b4', body: '#c98a5a', p1: '#e6b92b', p2: '#3f7a35', rough: 0.09, sea: '#2f8f9c', sea2: '#155a73', skyTop: '#9fc9dc', skyHor: '#fbf1d8', sun: '#fff0cf', scale: 'lydian' },
  { name: 'jun', glaze: '#8f9ccc', deep: '#6b74ad', body: '#8a6a52', p1: '#8e2f63', p2: '#c4cbe8', rough: 0.1, sea: '#7a68a8', sea2: '#43336e', skyTop: '#b9a7cc', skyHor: '#f5e3e2', sun: '#ffe6d8', scale: 'minor' },
  { name: 'bisque', glaze: '#efe9df', deep: '#ddd3c4', body: '#e2d6c4', p1: '#c9962e', p2: '#b9ad9d', rough: 0.4, sea: '#b9ab97', sea2: '#7d6d5a', skyTop: '#d2d0cc', skyHor: '#f6f3ee', sun: '#fffaf0', scale: 'pent' },
  { name: 'sancai', glaze: '#efe2bf', deep: '#d2b178', body: '#d7b48a', p1: '#c7801f', p2: '#4d7c38', rough: 0.07, sea: '#b47a2c', sea2: '#5f3d12', skyTop: '#d7bd92', skyHor: '#fbecd0', sun: '#ffe7bf', scale: 'dorian' },
].map((t) => { const o = { ...t }; for (const k of ['glaze', 'deep', 'body', 'p1', 'p2', 'sea', 'sea2', 'skyTop', 'skyHor', 'sun']) o[k] = c(t[k]); return o; });

// Four times of day for the light: morning, noon, late afternoon, kiln night.
export const HOURS = [
  { sun: [-0.45, 0.62, -0.55], gain: 2.4, amb: 0.62, tint: [1, 1, 1], sky: 1 },
  { sun: [0.25, 0.86, -0.3], gain: 2.6, amb: 0.66, tint: [1, 1, 0.98], sky: 1.05 },
  { sun: [0.62, 0.34, -0.62], gain: 2.3, amb: 0.55, tint: [1.08, 0.9, 0.78], sky: 0.95 },
  { sun: [-0.3, 0.5, 0.5], gain: 1.6, amb: 0.42, tint: [0.85, 0.82, 1.0], sky: 0.62 },
];
