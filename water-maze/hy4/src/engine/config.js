const q = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
export const SCALE = Math.max(0.1, Math.min(1, parseFloat(q.get('scale') || '1') || 1))
const r = (v) => Math.max(8, Math.round(v * SCALE))
export const W = 1600
export const H = 900
export const FIELD_W = r(1024)
export const FIELD_H = r(576)
export const GRID_W = r(512)
export const GRID_H = r(288)
export const COV_W = r(1600)
export const COV_H = r(900)
export const MAX_PARTICLES = Math.max(4096, Math.floor(2097152 * SCALE * SCALE))
export const TEXEL = W / FIELD_W
