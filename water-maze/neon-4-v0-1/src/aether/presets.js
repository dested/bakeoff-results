// Acoustic Chamber Geometries, Refractive Metamaterial Lenses & Exact 2D SDF for AetherWave
import { computeSDF } from "../sim/maze.js";

export const WAVE_W = 512;
export const WAVE_H = 400;

export const AETHER_PRESETS = {
  chladni: {
    name: "Chladni Cathedral",
    tagline: "1M+ levitating gold particles sculpted into standing-wave sacred geometry",
    defaultFreq: 0.16,
    defaultMode: 0, // 0=perimeter symmetric, 1=tractor phased array, 2=plane wave, 3=dual/whisper, 4=maze
    absorbing: false,
    gorkovSign: 1.0, // Nodal trap
    streaming: 0.12,
    symmetry: 8,
  },
  tractor: {
    name: "Phased Tractor Beam",
    tagline: "32 coherent emitters trap a swirling star of 1M+ particles at your cursor",
    defaultFreq: 0.22,
    defaultMode: 1,
    absorbing: true,
    gorkovSign: -1.0, // Trap right inside the blazing focal core & interference rings!
    streaming: 0.42,
    symmetry: 32,
  },
  doubleslit: {
    name: "Double-Slit Prism",
    tagline: "Real wave diffraction + glass lens assembling interference bands live",
    defaultFreq: 0.28,
    defaultMode: 2,
    absorbing: true,
    gorkovSign: 1.0,
    streaming: 0.55,
    symmetry: 2,
  },
  parabolic: {
    name: "Caustic Dish & Lens",
    tagline: "Parabolic obsidian mirror + acoustic glass lens focusing sound beams",
    defaultFreq: 0.24,
    defaultMode: 2,
    absorbing: true,
    gorkovSign: 1.0,
    streaming: 0.45,
    symmetry: 4,
  },
  whisper: {
    name: "Whispering Gallery",
    tagline: "Elliptical harmonic cavern spinning silky orbital interference rings",
    defaultFreq: 0.18,
    defaultMode: 3,
    absorbing: false,
    gorkovSign: 1.0,
    streaming: 0.32,
    symmetry: 6,
  },
  sonicmaze: {
    name: "Sonic Waveguide",
    tagline: "Diffracting sound beams push stardust through an acoustic labyrinth",
    defaultFreq: 0.28,
    defaultMode: 4,
    absorbing: true,
    gorkovSign: 1.0,
    streaming: 1.15,
    symmetry: 1,
  },
};

/**
 * Material packing for RGBA32F (WAVE_W x WAVE_H):
 *   R: mirrorMask (1.0 = rigid acoustic reflector wall, 0.0 = open/lens)
 *   G: lensMask   (1.0 = refractive acoustic metamaterial glass n=1.85, 0.0 = air)
 *   B: sdf        (signed distance in cells to nearest rigid mirror; >0 open, <=0 solid)
 *   A: 1.0
 */
export function buildChamber(presetKey = "chladni") {
  const size = WAVE_W * WAVE_H;
  const mirrorMask = new Uint8Array(size);
  const lensMask = new Uint8Array(size);
  const sdf = new Float32Array(size);

  const setMirror = (x, y, v = 1) => {
    if (x >= 0 && x < WAVE_W && y >= 0 && y < WAVE_H) {
      mirrorMask[y * WAVE_W + x] = v;
      if (v) lensMask[y * WAVE_W + x] = 0;
    }
  };
  const setLens = (x, y, v = 1) => {
    if (x >= 0 && x < WAVE_W && y >= 0 && y < WAVE_H) {
      if (!mirrorMask[y * WAVE_W + x]) {
        lensMask[y * WAVE_W + x] = v;
      }
    }
  };

  const drawRectMirror = (x0, y0, x1, y1) => {
    const ix0 = Math.max(0, Math.floor(x0));
    const ix1 = Math.min(WAVE_W - 1, Math.ceil(x1));
    const iy0 = Math.max(0, Math.floor(y0));
    const iy1 = Math.min(WAVE_H - 1, Math.ceil(y1));
    for (let y = iy0; y <= iy1; y++) {
      for (let x = ix0; x <= ix1; x++) setMirror(x, y, 1);
    }
  };

  const drawDisc = (cx, cy, r, targetFn) => {
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(WAVE_W - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(WAVE_H - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) targetFn(x, y, 1);
      }
    }
  };

  const cx = WAVE_W * 0.5;
  const cy = WAVE_H * 0.5;

  if (presetKey === "chladni") {
    // Sleek chamfered octagonal resonant cathedral boundary!
    const pad = 14;
    const corner = 72;
    for (let y = 0; y < WAVE_H; y++) {
      for (let x = 0; x < WAVE_W; x++) {
        const dx = Math.abs(x - cx);
        const dy = Math.abs(y - cy);
        const outBox = x < pad || x >= WAVE_W - pad || y < pad || y >= WAVE_H - pad;
        const outChamfer =
          dx + dy > (WAVE_W * 0.5 - pad) + (WAVE_H * 0.5 - pad) - corner;
        if (outBox || outChamfer) setMirror(x, y, 1);
      }
    }
    // Central acoustic crystal ring lens that refracts standing waves into wild floral sub-harmonics!
    for (let y = 0; y < WAVE_H; y++) {
      for (let x = 0; x < WAVE_W; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > 48 && d < 66) setLens(x, y, 1);
      }
    }
  } else if (presetKey === "tractor") {
    // Open acoustic holo-chamber with thin outer frame (absorbing sponge sits just inside)
    // Add two decorative flanking refractive focusing lenses on left & right edges
    for (let y = 0; y < WAVE_H; y++) {
      for (let x = 0; x < WAVE_W; x++) {
        if (x < 4 || x >= WAVE_W - 4 || y < 4 || y >= WAVE_H - 4) setMirror(x, y, 1);
      }
    }
  } else if (presetKey === "doubleslit") {
    // Classic Young's Double-Slit Acoustic Interferometer + Bi-Convex Acoustic Lens!
    const wallX = 165;
    const wallT = 9;
    const slitGap = 44; // half-spacing between slit centers
    const slitHalfW = 13;
    for (let y = 0; y < WAVE_H; y++) {
      const inSlit1 = Math.abs(y - (cy - slitGap)) < slitHalfW;
      const inSlit2 = Math.abs(y - (cy + slitGap)) < slitHalfW;
      if (!inSlit1 && !inSlit2) {
        drawRectMirror(wallX - wallT * 0.5, y, wallX + wallT * 0.5, y);
      }
    }
    // Add a gleaming bi-convex acoustic lens downstream to refract the interference bands!
    const lensX = 330;
    for (let y = 0; y < WAVE_H; y++) {
      const dy = (y - cy) / 115;
      if (Math.abs(dy) < 1.0) {
        const halfThick = 20 * Math.sqrt(1 - dy * dy);
        for (let x = Math.floor(lensX - halfThick); x <= Math.ceil(lensX + halfThick); x++) {
          setLens(x, y, 1);
        }
      }
    }
  } else if (presetKey === "parabolic") {
    // Huge gleaming parabolic acoustic dish on the right focusing waves back to focal point!
    const vertexX = 435;
    const focalLen = 135; // focus at (vertexX - focalLen, cy) = (300, 200)
    for (let y = 26; y < WAVE_H - 26; y++) {
      const dy = y - cy;
      const px = vertexX - (dy * dy) / (4 * focalLen);
      if (px > 260) {
        drawDisc(px, y, 5.5, setMirror);
      }
    }
    // Secondary acoustic convex lens near left emitter to create dual caustic convergence!
    const lensX = 148;
    for (let y = 0; y < WAVE_H; y++) {
      const dy = (y - cy) / 96;
      if (Math.abs(dy) < 1.0) {
        const halfThick = 22 * Math.sqrt(1 - dy * dy);
        for (let x = Math.floor(lensX - halfThick); x <= Math.ceil(lensX + halfThick); x++) {
          setLens(x, y, 1);
        }
      }
    }
  } else if (presetKey === "whisper") {
    // Elliptical Whispering Gallery Cavern (sound emitted at one focus focuses at the other!)
    const rx = WAVE_W * 0.455;
    const ry = WAVE_H * 0.445;
    for (let y = 0; y < WAVE_H; y++) {
      for (let x = 0; x < WAVE_W; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny > 1.0) setMirror(x, y, 1);
      }
    }
    // Subtle circular refractive prism in the heart of the gallery
    drawDisc(cx, cy, 34, setLens);
  } else if (presetKey === "sonicmaze") {
    // Sculpted Acoustic Waveguide Labyrinth (wide channels tuned to acoustic wavelength!)
    drawRectMirror(0, 0, WAVE_W - 1, 14);
    drawRectMirror(0, WAVE_H - 15, WAVE_W - 1, WAVE_H - 1);
    drawRectMirror(0, 0, 14, WAVE_H - 1);
    drawRectMirror(WAVE_W - 15, 0, WAVE_W - 1, WAVE_H - 1);

    // Open entrance gap on left & exit funnel on right
    for (let y = cy - 42; y <= cy + 42; y++) {
      for (let x = 0; x <= 16; x++) setMirror(x, y, 0);
      for (let x = WAVE_W - 17; x < WAVE_W; x++) setMirror(x, y, 0);
    }

    // Alternating acoustic baffle walls + corner 45-degree acoustic deflectors!
    drawRectMirror(115, 14, 128, 285);
    drawRectMirror(220, 115, 233, WAVE_H - 15);
    drawRectMirror(325, 14, 338, 285);
    drawRectMirror(420, 125, 433, WAVE_H - 15);

    // Curved acoustic lenses nestled in turns to accelerate & bend sound beams around corners!
    drawDisc(174, 332, 26, setLens);
    drawDisc(278, 68, 26, setLens);
    drawDisc(378, 332, 26, setLens);
  }

  // Compute exact SDF for rigid mirrors
  computeSDF(mirrorMask, WAVE_W, WAVE_H, sdf);

  const packed = packMaterial(mirrorMask, lensMask, sdf);
  return {
    width: WAVE_W,
    height: WAVE_H,
    mirrorMask,
    lensMask,
    sdf,
    packed,
  };
}

export function packMaterial(mirrorMask, lensMask, sdf, out = null) {
  const size = WAVE_W * WAVE_H;
  const buf = out || new Float32Array(size * 4);
  for (let i = 0; i < size; i++) {
    const o = i * 4;
    buf[o] = mirrorMask[i] ? 1.0 : 0.0;
    buf[o + 1] = lensMask[i] ? 1.0 : 0.0;
    buf[o + 2] = sdf[i];
    buf[o + 3] = 1.0;
  }
  return buf;
}

/**
 * Interactive real-time brush for painting acoustic mirrors, refractive lenses, or erasing!
 */
export function editChamber(chamber, gx, gy, radius, mode) {
  const { width, height, mirrorMask, lensMask, sdf, packed } = chamber;
  const r2 = radius * radius;
  const x0 = Math.max(4, Math.floor(gx - radius));
  const x1 = Math.min(width - 5, Math.ceil(gx + radius));
  const y0 = Math.max(4, Math.floor(gy - radius));
  const y1 = Math.min(height - 5, Math.ceil(gy + radius));

  let mirrorChanged = false;
  let anyChanged = false;

  for (let y = y0; y <= y1; y++) {
    const dy = y - gy;
    const off = y * width;
    for (let x = x0; x <= x1; x++) {
      const dx = x - gx;
      if (dx * dx + dy * dy > r2) continue;
      const idx = off + x;
      if (mode === "mirror") {
        if (!mirrorMask[idx] || lensMask[idx]) {
          mirrorMask[idx] = 1;
          lensMask[idx] = 0;
          mirrorChanged = true;
          anyChanged = true;
        }
      } else if (mode === "lens") {
        if (mirrorMask[idx] || !lensMask[idx]) {
          if (mirrorMask[idx]) mirrorChanged = true;
          mirrorMask[idx] = 0;
          lensMask[idx] = 1;
          anyChanged = true;
        }
      } else if (mode === "erase") {
        if (mirrorMask[idx] || lensMask[idx]) {
          if (mirrorMask[idx]) mirrorChanged = true;
          mirrorMask[idx] = 0;
          lensMask[idx] = 0;
          anyChanged = true;
        }
      }
    }
  }

  if (mirrorChanged) {
    computeSDF(mirrorMask, width, height, sdf);
  }
  if (anyChanged) {
    packMaterial(mirrorMask, lensMask, sdf, packed);
  }
  return anyChanged;
}
