// Shared helpers for town structures (palette, wall-face frames, windows, doors, roofs, lanterns).
import { shade, mix, TAU } from './kit.js';

export const T = {
  stone: 0x8d887a, stoneD: 0x6b685f, stoneL: 0xa9a495, stoneM: 0x7d796d,
  plaster: 0xd8c59a, plasterD: 0xb9a57c,
  timber: 0x6b4a30, timberD: 0x45301f, timberL: 0x8a6440, plank: 0x7a5a3a,
  slate: 0x66738f, slateD: 0x505b76, slateP: 0x75638a, slateT: 0x4f7282,
  glow: 0xffb347, glowL: 0xffd98a, glowD: 0xff9a3a,
  brass: 0xc89b3c, iron: 0x33343c, ironL: 0x5a5b66,
  teal: 0x1f7a78, tealD: 0x15524f, gold: 0xe0aa3c,
  hay: 0xd2ae52, hayD: 0xa98536,
  red: 0x9a3b34, cream: 0xe8dcb8,
};

// run fn in the local frame of a wall face (local +z = outward normal, local x along the wall)
export function face(c, f, hx, hz, fn) {
  if (f === 'f') c.at(0, 0, hz, 0, fn);
  else if (f === 'b') c.at(0, 0, -hz, Math.PI, fn);
  else if (f === 'r') c.at(hx, 0, 0, Math.PI / 2, fn);
  else c.at(-hx, 0, 0, -Math.PI / 2, fn);
}

// half-timber frame drawn as flat quads on the wall plane (z=0, +z outward)
export function timberFrame(c, len, y0, y1, o = {}) {
  const L = c.L, z = 0.05, tw = o.tw ?? 0.17, col = o.col ?? T.timber;
  const n = Math.max(1, Math.round(len / (o.spacing ?? 1.8)));
  const q = (xa, ya, xb, yb) => L.quad([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z], col, { j: 0.12 });
  for (let i = 0; i <= n; i++) {
    let x = -len / 2 + (len * i) / n;
    if (i === 0) x += tw / 2; else if (i === n) x -= tw / 2;
    q(x - tw / 2, y0, x + tw / 2, y1);
  }
  q(-len / 2, y0, len / 2, y0 + tw);
  q(-len / 2, y1 - tw, len / 2, y1);
  if (o.mid) q(-len / 2, o.mid - tw / 2, len / 2, o.mid + tw / 2);
  if (o.brace !== false) {
    for (let i = 0; i < n; i++) {
      if (c.r() < (o.braceP ?? 0.55)) {
        const xa = -len / 2 + (len * i) / n + tw, xb = -len / 2 + (len * (i + 1)) / n - tw;
        const ya = y0 + tw, yb = (o.mid ?? y1) - tw, dir = c.r() < 0.5;
        const bw = tw * 0.8;
        if (dir) L.quad([xa, ya, z], [xa + bw * 1.4, ya, z], [xb, yb, z], [xb - bw * 1.4, yb, z], col, { j: 0.12 });
        else L.quad([xb - bw * 1.4, ya, z], [xb, ya, z], [xa + bw * 1.4, yb, z], [xa, yb, z], col, { j: 0.12 });
      }
    }
  }
}

export function archPts(hw, yb, ySpring, n = 4, rise) {
  const pts = [[-hw, yb], [hw, yb], [hw, ySpring]];
  const rr = rise ?? hw;
  for (let i = 1; i < n; i++) { const t = (i / n) * Math.PI; pts.push([hw * Math.cos(t), ySpring + rr * Math.sin(t)]); }
  pts.push([-hw, ySpring]);
  return pts;
}

// glowing window in the wall-face frame (wall surface z=0). y = sill height, w x h = pane size
export function win(c, x, y, w, h, o = {}) {
  const { L, G } = c;
  L.quad([x - w / 2 - 0.15, y - 0.1, 0.06], [x + w / 2 + 0.15, y - 0.1, 0.06], [x + w / 2 + 0.15, y + h + 0.1, 0.06], [x - w / 2 - 0.15, y + h + 0.1, 0.06], o.frame ?? T.timberD, { j: 0.05 });
  const z = 0.085;
  G.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], o.glow ?? T.glowL, { grad: T.glowD, gh: h, gy0: y, j: 0.02 });
  const m = 0.035, z2 = 0.1;
  L.quad([x - m, y, z2], [x + m, y, z2], [x + m, y + h, z2], [x - m, y + h, z2], o.frame ?? T.timberD, { j: 0 });
  L.quad([x - w / 2, y + h * 0.5 - m, z2], [x + w / 2, y + h * 0.5 - m, z2], [x + w / 2, y + h * 0.5 + m, z2], [x - w / 2, y + h * 0.5 + m, z2], o.frame ?? T.timberD, { j: 0 });
  if (o.shut) for (const s of [-1, 1]) {
    const xa = x + s * (w / 2 + 0.06), xb = x + s * (w / 2 + 0.5);
    L.quad([Math.min(xa, xb), y - 0.04, 0.1], [Math.max(xa, xb), y - 0.04, 0.1], [Math.max(xa, xb), y + h + 0.04, 0.1], [Math.min(xa, xb), y + h + 0.04, 0.1], o.shut, { j: 0.1 });
  }
}

export function door(c, x, w = 1.2, h = 2.2, o = {}) {
  const { L } = c;
  const col = o.col ?? T.timberL;
  const hw = w / 2 + 0.17;
  L.at(x, 0, 0, () => {
    L.extrude(archPts(hw, 0, h - hw * 0.9, 5, hw * 0.9), 0.2, o.frame ?? T.stoneL, { j: 0.08 });
    L.at(0, 0, 0.07, () => L.extrude(archPts(w / 2, 0, h - w / 2 * 0.9 - 0.17, 5, w / 2 * 0.9), 0.14, col, { j: 0.1 }));
    for (const yy of [0.55, 1.45]) L.quad([-w / 2, yy, 0.16], [w / 2, yy, 0.16], [w / 2, yy + 0.12, 0.16], [-w / 2, yy + 0.12, 0.16], T.iron, { j: 0 });
    L.at(w * 0.3, 1.0, 0.16, () => L.box(0.1, 0.1, 0.07, T.brass, { j: 0 }));
    if (!o.noStep) L.at(0, 0, 0.3, () => L.box(w + 0.9, 0.16, 0.8, T.stoneM, { j: 0.08 }));
  });
}

// small lantern; y = bottom. glow core goes to the glow builder.
export function lantern(c, x, y, z, s = 1, o = {}) {
  const { L, G } = c;
  L.at(x, y, z, () => {
    L.box(0.22 * s, 0.05 * s, 0.22 * s, T.iron, { j: 0 });
    L.at(0, 0.3 * s, 0, () => L.frustum(0.3 * s, 0.3 * s, 0.07 * s, 0.07 * s, 0.1 * s, T.iron, { j: 0 }));
    L.at(0, 0.4 * s, 0, () => L.box(0.04 * s, 0.1 * s, 0.04 * s, T.iron, { j: 0 }));
    if (o.posts) for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.at(px * 0.1 * s, 0.05 * s, pz * 0.1 * s, () => L.box(0.025 * s, 0.25 * s, 0.025 * s, T.iron, { j: 0 }));
  });
  G.at(x, y + 0.05 * s, z, () => G.box(0.17 * s, 0.25 * s, 0.17 * s, o.glow ?? T.glowL, { grad: o.glow2 ?? T.glow, j: 0.02 }));
}

export function chimney(c, x, z, y0, y1, w = 0.9) {
  const { L } = c;
  L.at(x, y0, z, () => {
    L.box(w, y1 - y0, w, T.stoneM, { j: 0.1 });
    L.at(0, y1 - y0 - 0.05, 0, () => { L.frustum(w + 0.3, w + 0.3, w + 0.05, w + 0.05, 0.22, T.stoneD, { j: 0.05 }); L.at(0, 0.22, 0, () => L.box(w * 0.55, 0.02, w * 0.55, 0x15110f, { j: 0 })); });
  });
}

// gable roof, ridge along X, built from overlapping slate courses (slabs). open ends show the gable wall behind.
export function gableRoof(c, W, hd, yEave, yRidge, color, o = {}) {
  const L = c.L, rows = o.rows ?? 4, th = o.th ?? 0.16, drop = yRidge - yEave;
  const side = () => {
    for (let k = 0; k < rows; k++) {
      const z0 = (hd * k) / rows, z1 = (hd * (k + 1)) / rows;
      const y0 = yRidge - (drop * z0) / hd, y1 = yRidge - (drop * z1) / hd, off = (rows - 1 - k) * 0.035;
      const col = shade(color, 1 + (k % 2 ? 0.07 : -0.05));
      L.slab([-W / 2, y1 + off, z1 + off * 0.5], [W / 2, y1 + off, z1 + off * 0.5], [W / 2, y0 + off, z0], [-W / 2, y0 + off, z0], th, col, { j: 0.09 });
    }
  };
  side(); L.push(); L.scale(1, 1, -1); side(); L.pop();
  L.at(0, yRidge - 0.02, 0, () => L.box(W + 0.08, 0.14, 0.34, shade(color, 0.7), { j: 0.05 }));
}

// hip roof from stepped frustums. W x D footprint at yBase, rises `rise`.
export function hipRoof(c, W, D, yBase, rise, color, o = {}) {
  const L = c.L, n = o.rows ?? 3, rl = o.ridge ?? Math.max(0, W - D);
  const wx = (f) => W + (rl - W) * f, dz = (f) => D * (1 - f);
  for (let k = 0; k < n; k++) {
    const f0 = k / n, f1 = (k + 1) / n;
    L.at(0, yBase + (rise * k) / n, 0, () => L.frustum(wx(f0) + 0.1, dz(f0) + 0.1, wx(f1), dz(f1), rise / n + 0.02, shade(color, 1 + (k % 2 ? 0.07 : -0.05)), { j: 0.09 }));
  }
}

export function bracket(c, x, y, z, len = 0.5, dir = 1) {
  const { L } = c;
  L.at(x, y, z, () => { L.box(0.06, 0.06, len, T.iron, { j: 0 }); L.limb([0, 0, 0.02], [0, -0.35, 0.02 + len * 0.5], 0.025, 0.025, 4, T.iron, { j: 0 }); });
}
