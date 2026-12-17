// Shared screen layout (CSS pixels). The world (1600x900) is letterboxed into the area between the
// top bar, the bottom palette and the right sidebar; the canvas itself covers the whole window.
export const WORLD_W = 1600, WORLD_H = 900;
export function computeLayout(W, H) {
  const top = 56, bottom = 104;
  const side = Math.max(250, Math.min(310, Math.round(W * 0.158)));
  const aw = W - side, ah = H - top - bottom;
  const scale = Math.max(0.2, Math.min(aw / WORLD_W, ah / WORLD_H));
  const w = WORLD_W * scale, h = WORLD_H * scale;
  return { W, H, top, bottom, side, scale, ox: (aw - w) / 2, oy: top + (ah - h) / 2, w, h };
}
export const toScreen = (L, x, y) => [L.ox + x * L.scale, L.oy + y * L.scale];
export const toWorld = (L, sx, sy) => [(sx - L.ox) / L.scale, (sy - L.oy) / L.scale];
