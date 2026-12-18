// Shared view state. The UI lays out on a reference frame (about 1920x1080 units); `S` = css px per
// reference unit, so W = css width / S, H = css height / S. The 2D context transform is DEV = S * dpr.
import { setDeviceScale } from './text.js';

export const view = { w: 1920, h: 1080, dpr: 1, S: 1, W: 1920, H: 1080, dev: 1, wall: 0 };

export function setView(w, h, dpr) {
  view.w = w; view.h = h; view.dpr = dpr;
  view.S = Math.min(w / 1920, h / 1080);
  view.W = w / view.S; view.H = h / view.S;
  view.dev = view.S * dpr;
  setDeviceScale(view.dev);
}

// colour tokens used everywhere
export const COL = {
  p1: '#6bff3a', p2: '#ff4fd8', p1n: 0x6bff3a, p2n: 0xff4fd8,
  gold: '#ffd21a', gold2: '#ffb000', ink: '#0a0d1e', ink2: '#141a36', white: '#ffffff', red: '#ff3b30', green: '#3dff5a', cyan: '#4fe3ff',
  dim: '#8a93b8',
};
export const humanCol = (i) => (i === 1 ? COL.p2 : COL.p1);
