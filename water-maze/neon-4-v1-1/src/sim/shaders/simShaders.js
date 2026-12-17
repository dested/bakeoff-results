import { NX, NY, NX1, NY1, NX2, NY2 } from '../constants.js';

// Shared WGSL uniform struct matching 16-byte aligned Float32/Uint32 layout (32 scalars = 128 bytes)
const SIM_PARAMS_WGSL = /* wgsl */ `
struct SimParams {
  // [0..3]
  dt: f32,
  gravX: f32,
  gravY: f32,
  restDens: f32,
  // [4..7]
  flipRatio: f32,
  densityStiffness: f32,
  inletX0: f32,
  inletX1: f32,
  // [8..11]
  inletY: f32,
  exitX0: f32,
  exitX1: f32,
  jetSpeed: f32,
  // [12..15]
  activeCount: u32,
  topEmitBudget: u32,
  brushEmitBudget: u32,
  frameSeed: u32,
  // [16..19]
  brushX: f32,
  brushY: f32,
  brushVx: f32,
  brushVy: f32,
  // [20..23]
  brushRadius: f32,
  brushMode: u32,       // 0=none, 1=pour, 2=dye-jet, 3=stir/carve
  faucetOn: u32,
  inletDye: f32,
  // [24..27]
  pressurizedMode: u32, // 0=gravity, 1=0G pressurized inlet
  inletPressure: f32,
  inletRowMax: f32,
  timeSec: f32,
  // [28..31]
  brushOverwriteStart: u32,
  brushOverwriteCount: u32,
  maxParticles: u32,
  _pad0: u32,
};

struct Counters {
  spawnedTop: atomic<u32>,
  spawnedBrush: atomic<u32>,
  exitedFrame: atomic<u32>,
  liveParticles: atomic<u32>,
  totalSpeedAccum: atomic<u32>,
  totalFoamAccum: atomic<u32>,
  maxYReach: atomic<u32>,
  inletDensityAvg: atomic<u32>,
};

const NX: i32 = ${NX};
const NY: i32 = ${NY};
const NCELLS: i32 = ${NX * NY};
const U_STRIDE: i32 = ${NX + 1};
const V_STRIDE: i32 = ${NX};
const CELL_AIR: u32 = 0u;
const CELL_FLUID: u32 = 1u;
const CELL_SOLID: u32 = 2u;
const V_SCALE: f32 = 2048.0;
const W_SCALE: f32 = 4096.0;

fn hash_u32(x_in: u32) -> u32 {
  var x = x_in;
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
}

fn rand01(seed: u32) -> f32 {
  return f32(hash_u32(seed) & 0x00ffffffu) / 16777216.0;
}
`;

export const INIT_PARTICLES_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read_write> posVel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> pMeta: array<vec2<u32>>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.maxParticles) { return; }
  posVel[i] = vec4<f32>(-10.0, -10.0, 0.0, 0.0);
  pMeta[i] = vec2<u32>(0u, 0u);
}
`;

export const CLEAR_COUNTERS_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<storage, read_write> counters: Counters;

@compute @workgroup_size(1)
fn main() {
  atomicStore(&counters.spawnedTop, 0u);
  atomicStore(&counters.spawnedBrush, 0u);
  atomicStore(&counters.exitedFrame, 0u);
  atomicStore(&counters.liveParticles, 0u);
  atomicStore(&counters.totalSpeedAccum, 0u);
  atomicStore(&counters.totalFoamAccum, 0u);
  atomicStore(&counters.maxYReach, 0u);
  // Note: inletDensityAvg is computed in build_rhs of previous frame, kept for advect!
}
`;

export const ADVECT_PARTICLES_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read_write> posVel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> pMeta: array<vec2<u32>>;
@group(0) @binding(3) var<storage, read> wallSdf: array<f32>;
@group(0) @binding(4) var<storage, read> density: array<u32>;
@group(0) @binding(5) var<storage, read_write> counters: Counters;

fn sampleSdf(p: vec2<f32>) -> f32 {
  let x = clamp(p.x - 0.5, 0.0, f32(NX - 2));
  let y = clamp(p.y - 0.5, 0.0, f32(NY - 2));
  let x0 = i32(floor(x));
  let y0 = i32(floor(y));
  let fx = x - f32(x0);
  let fy = y - f32(y0);
  let i00 = y0 * NX + x0;
  let s00 = wallSdf[i00];
  let s10 = wallSdf[i00 + 1];
  let s01 = wallSdf[i00 + NX];
  let s11 = wallSdf[i00 + NX + 1];
  return mix(mix(s00, s10, fx), mix(s01, s11, fx), fy);
}

fn sampleSdfNormal(p: vec2<f32>) -> vec2<f32> {
  let eps = 0.5;
  let gx = sampleSdf(p + vec2<f32>(eps, 0.0)) - sampleSdf(p - vec2<f32>(eps, 0.0));
  let gy = sampleSdf(p + vec2<f32>(0.0, eps)) - sampleSdf(p - vec2<f32>(0.0, eps));
  let g = vec2<f32>(gx, gy);
  let len = length(g);
  if (len > 1e-5) { return g / len; }
  return vec2<f32>(0.0, -1.0);
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.activeCount) { return; }

  var pv = posVel[i];
  var m0 = unpack2x16float(pMeta[i].x); // x=dye, y=foam
  var m1 = unpack2x16float(pMeta[i].y); // x=age, y=smoothSpeed

  let seedBase = i * 747796405u + params.frameSeed * 2891336453u;

  // Allow user brush overwrite when pool is saturated so cursor jet always sprays!
  var forceBrushSpawn = false;
  if (params.brushOverwriteCount > 0u) {
    let rel = (i + params.maxParticles - params.brushOverwriteStart) % params.maxParticles;
    if (rel < params.brushOverwriteCount) {
      forceBrushSpawn = true;
    }
  }

  // Inactive particle: try to emit from faucet or user pour brush
  if (pv.x < 0.0 || forceBrushSpawn) {
    if (forceBrushSpawn || params.brushMode == 1u || params.brushMode == 2u) {
      var claimed = forceBrushSpawn;
      if (!claimed && params.brushEmitBudget > 0u) {
        let s = atomicAdd(&counters.spawnedBrush, 1u);
        if (s < params.brushEmitBudget) {
          claimed = true;
        }
      }
      if (claimed) {
        let ang = rand01(seedBase + 1u) * 6.2831853;
        let rad = sqrt(rand01(seedBase + 2u)) * max(2.0, params.brushRadius * 0.65);
        let sp = vec2<f32>(
          clamp(params.brushX + cos(ang) * rad, 2.0, f32(NX) - 3.0),
          clamp(params.brushY + sin(ang) * rad, 2.0, f32(NY) - 3.0)
        );
        if (sampleSdf(sp) > 0.4) {
          let jx = (rand01(seedBase + 3u) - 0.5) * 14.0 + params.brushVx * 0.45;
          let jy = (rand01(seedBase + 4u) - 0.5) * 14.0 + params.brushVy * 0.45 + 18.0;
          posVel[i] = vec4<f32>(sp.x, sp.y, jx, jy);
          let dVal = select(0.08, 1.0, params.brushMode == 2u);
          pMeta[i] = vec2<u32>(
            pack2x16float(vec2<f32>(dVal, 0.55)),
            pack2x16float(vec2<f32>(0.0, 24.0))
          );
          atomicAdd(&counters.liveParticles, 1u);
          return;
        }
      }
    }

    if (pv.x < 0.0 && params.faucetOn != 0u && params.topEmitBudget > 0u) {
      let s = atomicAdd(&counters.spawnedTop, 1u);
      if (s < params.topEmitBudget) {
        let pad = 1.2;
        let span = max(2.0, (params.inletX1 - params.inletX0) - 2.0 * pad);
        let spawnBandH = max(2.5, params.jetSpeed * params.dt * 1.4);
        let u0 = rand01(seedBase + 11u);
        let u1 = rand01(seedBase + 12u);
        let sx = params.inletX0 + pad + u0 * span;
        let sy = 1.3 + u1 * spawnBandH;
        let cellIdx = clamp(i32(sy), 0, NY - 1) * NX + clamp(i32(sx), 0, NX - 1);
        if (f32(density[cellIdx]) < params.restDens * 1.38) {
          let spread = (rand01(seedBase + 13u) - 0.5) * 14.0;
          let jetY = params.jetSpeed * (0.90 + 0.20 * rand01(seedBase + 14u));
          posVel[i] = vec4<f32>(sx, sy, spread, jetY);
          pMeta[i] = vec2<u32>(
            pack2x16float(vec2<f32>(params.inletDye, 0.55)),
            pack2x16float(vec2<f32>(0.0, jetY))
          );
          atomicAdd(&counters.liveParticles, 1u);
          return;
        }
      }
    }
    return;
  }

  // Live particle integration
  var pos = pv.xy;
  var vel = pv.zw;
  var dye = m0.x;
  var foam = m0.y;
  var age = min(60.0, m1.x + params.dt);
  var smoothSpd = m1.y;

  // Apply gravity & slight hydrodynamic drag
  vel.x += params.gravX * params.dt;
  vel.y += params.gravY * params.dt;
  vel *= 0.9995;

  // Interactive cursor dye / stir impulse on existing water
  if (params.brushMode == 2u) {
    let diff = pos - vec2<f32>(params.brushX, params.brushY);
    let d2 = dot(diff, diff);
    let r = params.brushRadius * 1.45;
    if (d2 < r * r) {
      let falloff = 1.0 - sqrt(d2) / r;
      dye = max(dye, falloff);
      vel += vec2<f32>(params.brushVx, params.brushVy) * (0.12 * falloff);
    }
  }

  // Clamp velocity for crisp stability
  let maxSpd = 320.0;
  let spd = length(vel);
  if (spd > maxSpd) {
    vel *= maxSpd / spd;
  }

  // Swept SDF sub-stepping (guarantees zero wall tunneling across 4-cell walls!)
  let disp = vel * params.dt;
  let distMove = length(disp);
  let subSteps = clamp(i32(ceil(distMove / 0.45)), 1, 10);
  let subDisp = disp / f32(subSteps);

  for (var step = 0; step < subSteps; step++) {
    pos += subDisp;

    // Check bottom exit spillway breakthrough!
    if (pos.y >= f32(NY) - 1.5 && pos.x >= params.exitX0 - 3.0 && pos.x <= params.exitX1 + 3.0) {
      atomicAdd(&counters.exitedFrame, 1u);
      posVel[i] = vec4<f32>(-10.0, -10.0, 0.0, 0.0);
      pMeta[i] = vec2<u32>(0u, 0u);
      return;
    }

    // Domain bounds
    if (pos.x < 1.2) { pos.x = 1.2; if (vel.x < 0.0) { vel.x *= -0.1; } }
    if (pos.x > f32(NX) - 1.2) { pos.x = f32(NX) - 1.2; if (vel.x > 0.0) { vel.x *= -0.1; } }
    if (pos.y < 1.0) { pos.y = 1.0; if (vel.y < 0.0) { vel.y *= -0.1; } }
    if (pos.y > f32(NY) - 1.2) { pos.y = f32(NY) - 1.2; if (vel.y > 0.0) { vel.y *= -0.1; } }

    // Exact Euclidean SDF boundary projection
    let s = sampleSdf(pos);
    let minClearance = 0.35;
    if (s < minClearance) {
      let n = sampleSdfNormal(pos);
      pos += n * (minClearance - s + 0.02);
      let vn = dot(vel, n);
      if (vn < 0.0) {
        let impact = -vn;
        vel -= n * (vn * 1.03);
        // Smooth polished acrylic wall retention
        vel *= 0.997;
        // Aerate whitewater foam on energetic waterfall impacts!
        if (impact > 34.0) {
          foam = min(1.0, foam + (impact - 34.0) * 0.0065);
        }
      }
    }
  }

  // Sample local density to classify airborne splash vs submerged bulk
  let cx = clamp(i32(pos.x), 0, NX - 1);
  let cy = clamp(i32(pos.y), 0, NY - 1);
  let locD = f32(density[cy * NX + cx]);
  let instSpd = length(vel);
  smoothSpd = mix(smoothSpd, instSpd, 0.075);

  if (locD < params.restDens * 0.35 && instSpd > 38.0) {
    foam = min(1.0, foam + params.dt * 1.35);
  } else if (instSpd > 78.0) {
    foam = min(1.0, foam + params.dt * (instSpd - 78.0) * 0.009);
  } else {
    foam *= exp(-params.dt * 1.45);
  }

  // Gentle natural dye fade over long residence time (keeps fresh tracer waves crisp!)
  dye *= exp(-params.dt * 0.022);

  posVel[i] = vec4<f32>(pos.x, pos.y, vel.x, vel.y);
  pMeta[i] = vec2<u32>(
    pack2x16float(vec2<f32>(dye, foam)),
    pack2x16float(vec2<f32>(age, smoothSpd))
  );

  // Sub-sampled fast atomic telemetry (every 16th particle avoids global atomic contention!)
  if ((i & 15u) == 0u) {
    atomicAdd(&counters.liveParticles, 16u);
    atomicAdd(&counters.totalSpeedAccum, u32(min(instSpd, 200.0)));
    atomicAdd(&counters.totalFoamAccum, u32(foam * 64.0));
    atomicMax(&counters.maxYReach, u32(pos.y * 100.0));
  }
}
`;

export const CLEAR_GRID_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<storage, read_write> uAccum: array<i32>;
@group(0) @binding(1) var<storage, read_write> vAccum: array<i32>;
@group(0) @binding(2) var<storage, read_write> density: array<u32>;
@group(0) @binding(3) var<storage, read_write> cellType: array<u32>;
@group(0) @binding(4) var<storage, read> solid: array<u32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = i32(gid.x);
  if (idx < (NX + 1) * NY) {
    uAccum[idx * 2] = 0;
    uAccum[idx * 2 + 1] = 0;
  }
  if (idx < NX * (NY + 1)) {
    vAccum[idx * 2] = 0;
    vAccum[idx * 2 + 1] = 0;
  }
  if (idx < NCELLS) {
    density[idx] = 0u;
    cellType[idx] = select(CELL_AIR, CELL_SOLID, solid[idx] != 0u);
  }
}
`;

export const P2G_SCATTER_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read> posVel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> uAccum: array<atomic<i32>>;
@group(0) @binding(3) var<storage, read_write> vAccum: array<atomic<i32>>;
@group(0) @binding(4) var<storage, read_write> density: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read_write> cellType: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read> solid: array<u32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.activeCount) { return; }

  let pv = posVel[i];
  if (pv.x < 0.0) { return; }

  let px = clamp(pv.x, 0.5, f32(NX) - 0.51);
  let py = clamp(pv.y, 0.5, f32(NY) - 0.51);
  let vx = clamp(pv.z, -330.0, 330.0);
  let vy = clamp(pv.w, -330.0, 330.0);

  // Mark cell fluid & increment density
  let cx = i32(px);
  let cy = i32(py);
  let cidx = cy * NX + cx;
  if (solid[cidx] == 0u) {
    atomicStore(&cellType[cidx], CELL_FLUID);
    atomicAdd(&density[cidx], 1u);
  }

  // Staggered U transfer: u(i, j) lives at (i, j + 0.5)
  let ux = px;
  let uy = py - 0.5;
  let ui = clamp(i32(floor(ux)), 0, NX - 1);
  let uj = clamp(i32(floor(uy)), 0, NY - 2);
  let ufx = clamp(ux - f32(ui), 0.0, 1.0);
  let ufy = clamp(uy - f32(uj), 0.0, 1.0);

  let uw00 = (1.0 - ufx) * (1.0 - ufy);
  let uw10 = ufx * (1.0 - ufy);
  let uw01 = (1.0 - ufx) * ufy;
  let uw11 = ufx * ufy;

  let u00 = (uj * U_STRIDE + ui) * 2;
  let u10 = u00 + 2;
  let u01 = ((uj + 1) * U_STRIDE + ui) * 2;
  let u11 = u01 + 2;

  atomicAdd(&uAccum[u00], i32(vx * uw00 * V_SCALE));
  atomicAdd(&uAccum[u00 + 1], i32(uw00 * W_SCALE));
  atomicAdd(&uAccum[u10], i32(vx * uw10 * V_SCALE));
  atomicAdd(&uAccum[u10 + 1], i32(uw10 * W_SCALE));
  atomicAdd(&uAccum[u01], i32(vx * uw01 * V_SCALE));
  atomicAdd(&uAccum[u01 + 1], i32(uw01 * W_SCALE));
  atomicAdd(&uAccum[u11], i32(vx * uw11 * V_SCALE));
  atomicAdd(&uAccum[u11 + 1], i32(uw11 * W_SCALE));

  // Staggered V transfer: v(i, j) lives at (i + 0.5, j)
  let vxPos = px - 0.5;
  let vyPos = py;
  let vi = clamp(i32(floor(vxPos)), 0, NX - 2);
  let vj = clamp(i32(floor(vyPos)), 0, NY - 1);
  let vfx = clamp(vxPos - f32(vi), 0.0, 1.0);
  let vfy = clamp(vyPos - f32(vj), 0.0, 1.0);

  let vw00 = (1.0 - vfx) * (1.0 - vfy);
  let vw10 = vfx * (1.0 - vfy);
  let vw01 = (1.0 - vfx) * vfy;
  let vw11 = vfx * vfy;

  let v00 = (vj * V_STRIDE + vi) * 2;
  let v10 = v00 + 2;
  let v01 = ((vj + 1) * V_STRIDE + vi) * 2;
  let v11 = v01 + 2;

  atomicAdd(&vAccum[v00], i32(vy * vw00 * V_SCALE));
  atomicAdd(&vAccum[v00 + 1], i32(vw00 * W_SCALE));
  atomicAdd(&vAccum[v10], i32(vy * vw10 * V_SCALE));
  atomicAdd(&vAccum[v10 + 1], i32(vw10 * W_SCALE));
  atomicAdd(&vAccum[v01], i32(vy * vw01 * V_SCALE));
  atomicAdd(&vAccum[v01 + 1], i32(vw01 * W_SCALE));
  atomicAdd(&vAccum[v11], i32(vy * vw11 * V_SCALE));
  atomicAdd(&vAccum[v11 + 1], i32(vw11 * W_SCALE));
}
`;

export const GRID_NORMALIZE_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<storage, read> uAccum: array<i32>;
@group(0) @binding(1) var<storage, read> vAccum: array<i32>;
@group(0) @binding(2) var<storage, read_write> uBuf: array<vec2<f32>>; // x=cur, y=prev
@group(0) @binding(3) var<storage, read_write> vBuf: array<vec2<f32>>; // x=cur, y=prev
@group(0) @binding(4) var<storage, read> solid: array<u32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = i32(gid.x);

  // Normalize U faces: (NX + 1) * NY
  if (idx < (NX + 1) * NY) {
    let x = idx % U_STRIDE;
    let y = idx / U_STRIDE;
    var val = 0.0;
    let isSolidFace = (x == 0 || x == NX || solid[y * NX + (x - 1)] != 0u || solid[y * NX + x] != 0u);
    if (!isSolidFace) {
      let w = f32(uAccum[idx * 2 + 1]) / W_SCALE;
      if (w > 1e-4) {
        let s = f32(uAccum[idx * 2]) / V_SCALE;
        val = s / w;
      }
    }
    uBuf[idx] = vec2<f32>(val, val);
  }

  // Normalize V faces: NX * (NY + 1)
  if (idx < NX * (NY + 1)) {
    let x = idx % V_STRIDE;
    let y = idx / V_STRIDE;
    var val = 0.0;
    let isSolidFace = (y == 0 || y == NY || solid[(y - 1) * NX + x] != 0u || solid[y * NX + x] != 0u);
    if (!isSolidFace) {
      let w = f32(vAccum[idx * 2 + 1]) / W_SCALE;
      if (w > 1e-4) {
        let s = f32(vAccum[idx * 2]) / V_SCALE;
        val = s / w;
      }
    }
    vBuf[idx] = vec2<f32>(val, val);
  }
}
`;

export const BUILD_RHS_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read> uBuf: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read> vBuf: array<vec2<f32>>;
@group(0) @binding(3) var<storage, read> density: array<u32>;
@group(0) @binding(4) var<storage, read_write> cellType: array<u32>;
@group(0) @binding(5) var<storage, read_write> rhs0: array<f32>;
@group(0) @binding(6) var<storage, read_write> p0: array<f32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let x = i32(gid.x);
  let y = i32(gid.y);
  if (x >= NX || y >= NY) { return; }
  let i = y * NX + x;

  if (x == 0 || x == NX - 1 || y == 0 || y == NY - 1) {
    rhs0[i] = 0.0;
    p0[i] = 0.0;
    return;
  }

  var ct = cellType[i];

  // Zero-extra-pass single-cell vacuum pinhole closure:
  // If an empty non-solid cell is completely surrounded by fluid/solid (0 original air neighbors),
  // promote it to FLUID so vacuum cavities never disturb calm hydrostatic pools!
  if (ct == CELL_AIR) {
    let iL = i - 1;
    let iR = i + 1;
    let iT = i - NX;
    let iB = i + NX;
    let airL = (density[iL] == 0u && cellType[iL] != CELL_SOLID);
    let airR = (density[iR] == 0u && cellType[iR] != CELL_SOLID);
    let airT = (density[iT] == 0u && cellType[iT] != CELL_SOLID);
    let airB = (density[iB] == 0u && cellType[iB] != CELL_SOLID);
    let anyFluid = (density[iL] > 0u || density[iR] > 0u || density[iT] > 0u || density[iB] > 0u);
    if (!airL && !airR && !airT && !airB && anyFluid) {
      ct = CELL_FLUID;
      cellType[i] = CELL_FLUID;
    }
  }

  if (ct != CELL_FLUID) {
    rhs0[i] = 0.0;
    p0[i] = 0.0;
    return;
  }

  // Divergence of intermediate MAC velocity field
  let uR = uBuf[y * U_STRIDE + (x + 1)].x;
  let uL = uBuf[y * U_STRIDE + x].x;
  let vB = vBuf[(y + 1) * V_STRIDE + x].x;
  let vT = vBuf[y * V_STRIDE + x].x;
  var div = (uR - uL) + (vB - vT);

  // Volume-preserving drift stabilization (keeps bulk fluid incompressible without injecting bounce!)
  let d = f32(density[i]);
  let drift = clamp((d - params.restDens) / max(1.0, params.restDens), 0.0, 1.8);
  div -= params.densityStiffness * drift;

  // Pressurized top faucet head when water backs up into top inlet manifold (or in 0G Pressurized Mode)
  if (params.faucetOn != 0u && y >= 2 && y <= i32(params.inletRowMax) &&
      f32(x) >= params.inletX0 + 1.0 && f32(x) < params.inletX1 - 1.0 &&
      (params.pressurizedMode != 0u || d >= params.restDens * 0.55)) {
    div -= params.inletPressure;
  }

  rhs0[i] = div;
  // Near-exact warm-start preserves full hydrostatic head across multi-story U-bends!
  p0[i] = clamp(p0[i] * 0.9998, -3000.0, 10000.0);
}
`;

// Multigrid level uniform struct (16 bytes)
const MG_PARAMS_WGSL = /* wgsl */ `
struct MgParams {
  nx: i32,
  ny: i32,
  color: i32,
  omega: f32,
};
const CELL_AIR: u32 = 0u;
const CELL_FLUID: u32 = 1u;
const CELL_SOLID: u32 = 2u;
`;

export const MG_COARSEN_TYPE_WGSL = /* wgsl */ `
${MG_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> mg: MgParams; // coarse nx, ny
@group(0) @binding(1) var<storage, read> fineType: array<u32>;
@group(0) @binding(2) var<storage, read_write> coarseType: array<u32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let cx = i32(gid.x);
  let cy = i32(gid.y);
  if (cx >= mg.nx || cy >= mg.ny) { return; }

  let fnx = mg.nx * 2;
  let fx = cx * 2;
  let fy = cy * 2;
  let t00 = fineType[fy * fnx + fx];
  let t10 = fineType[fy * fnx + fx + 1];
  let t01 = fineType[(fy + 1) * fnx + fx];
  let t11 = fineType[(fy + 1) * fnx + fx + 1];

  var ct = CELL_AIR;
  if (t00 == CELL_SOLID || t10 == CELL_SOLID || t01 == CELL_SOLID || t11 == CELL_SOLID) {
    ct = CELL_SOLID;
  } else if (t00 == CELL_AIR || t10 == CELL_AIR || t01 == CELL_AIR || t11 == CELL_AIR) {
    ct = CELL_AIR;
  } else {
    ct = CELL_FLUID;
  }
  coarseType[cy * mg.nx + cx] = ct;
}
`;

export const MG_RB_SOR_WGSL = /* wgsl */ `
${MG_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> mg: MgParams;
@group(0) @binding(1) var<storage, read_write> p: array<f32>;
@group(0) @binding(2) var<storage, read> rhs: array<f32>;
@group(0) @binding(3) var<storage, read> cellType: array<u32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  // Zero warp divergence: each thread handles one cell of the active red/black color!
  let y = i32(gid.y);
  let x = i32(gid.x) * 2 + ((y + mg.color) & 1);
  if (x <= 0 || x >= mg.nx - 1 || y <= 0 || y >= mg.ny - 1) { return; }

  let i = y * mg.nx + x;
  if (cellType[i] != CELL_FLUID) {
    p[i] = 0.0;
    return;
  }

  let iL = i - 1;
  let iR = i + 1;
  let iT = i - mg.nx;
  let iB = i + mg.nx;

  let tL = cellType[iL];
  let tR = cellType[iR];
  let tT = cellType[iT];
  let tB = cellType[iB];

  var diag = 0.0;
  var sum = 0.0;
  if (tL != CELL_SOLID) { diag += 1.0; if (tL == CELL_FLUID) { sum += p[iL]; } }
  if (tR != CELL_SOLID) { diag += 1.0; if (tR == CELL_FLUID) { sum += p[iR]; } }
  if (tT != CELL_SOLID) { diag += 1.0; if (tT == CELL_FLUID) { sum += p[iT]; } }
  if (tB != CELL_SOLID) { diag += 1.0; if (tB == CELL_FLUID) { sum += p[iB]; } }

  if (diag > 0.0) {
    let gs = (sum - rhs[i]) / diag;
    p[i] = p[i] + mg.omega * (gs - p[i]);
  }
}
`;

export const MG_RESTRICT_WGSL = /* wgsl */ `
${MG_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> mg: MgParams; // coarse nx, ny
@group(0) @binding(1) var<storage, read> pFine: array<f32>;
@group(0) @binding(2) var<storage, read> rhsFine: array<f32>;
@group(0) @binding(3) var<storage, read> typeFine: array<u32>;
@group(0) @binding(4) var<storage, read_write> pCoarse: array<f32>;
@group(0) @binding(5) var<storage, read_write> rhsCoarse: array<f32>;
@group(0) @binding(6) var<storage, read> typeCoarse: array<u32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let cx = i32(gid.x);
  let cy = i32(gid.y);
  if (cx >= mg.nx || cy >= mg.ny) { return; }

  let ci = cy * mg.nx + cx;
  pCoarse[ci] = 0.0;

  if (cx == 0 || cx == mg.nx - 1 || cy == 0 || cy == mg.ny - 1 || typeCoarse[ci] != CELL_FLUID) {
    rhsCoarse[ci] = 0.0;
    return;
  }

  let fnx = mg.nx * 2;
  let fx0 = cx * 2;
  let fy0 = cy * 2;
  var rsum = 0.0;

  for (var dy = 0; dy < 2; dy++) {
    for (var dx = 0; dx < 2; dx++) {
      let fx = fx0 + dx;
      let fy = fy0 + dy;
      let fi = fy * fnx + fx;
      if (typeFine[fi] != CELL_FLUID) { continue; }
      let tL = typeFine[fi - 1];
      let tR = typeFine[fi + 1];
      let tT = typeFine[fi - fnx];
      let tB = typeFine[fi + fnx];
      var diag = 0.0;
      var sum = 0.0;
      if (tL != CELL_SOLID) { diag += 1.0; if (tL == CELL_FLUID) { sum += pFine[fi - 1]; } }
      if (tR != CELL_SOLID) { diag += 1.0; if (tR == CELL_FLUID) { sum += pFine[fi + 1]; } }
      if (tT != CELL_SOLID) { diag += 1.0; if (tT == CELL_FLUID) { sum += pFine[fi - fnx]; } }
      if (tB != CELL_SOLID) { diag += 1.0; if (tB == CELL_FLUID) { sum += pFine[fi + fnx]; } }
      rsum += rhsFine[fi] - (sum - diag * pFine[fi]);
    }
  }
  rhsCoarse[ci] = rsum;
}
`;

export const MG_PROLONG_WGSL = /* wgsl */ `
${MG_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> mg: MgParams; // fine nx, ny
@group(0) @binding(1) var<storage, read_write> pFine: array<f32>;
@group(0) @binding(2) var<storage, read> typeFine: array<u32>;
@group(0) @binding(3) var<storage, read> pCoarse: array<f32>;
@group(0) @binding(4) var<storage, read> typeCoarse: array<u32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let fx = i32(gid.x);
  let fy = i32(gid.y);
  if (fx <= 0 || fx >= mg.nx - 1 || fy <= 0 || fy >= mg.ny - 1) { return; }

  let fi = fy * mg.nx + fx;
  if (typeFine[fi] != CELL_FLUID) { return; }

  let cnx = mg.nx / 2;
  let cny = mg.ny / 2;
  // Bilinear prolongation masked strictly to FLUID coarse neighbors (never bleeds across walls!)
  let cx = fx / 2;
  let cy = fy / 2;
  let sx = select(-1, 1, (fx & 1) == 1);
  let sy = select(-1, 1, (fy & 1) == 1);
  let cx2 = clamp(cx + sx, 0, cnx - 1);
  let cy2 = clamp(cy + sy, 0, cny - 1);

  var acc = 0.0;
  var wsum = 0.0;

  let i00 = cy * cnx + cx;
  if (typeCoarse[i00] == CELL_FLUID) { acc += pCoarse[i00] * 9.0; wsum += 9.0; }
  let i10 = cy * cnx + cx2;
  if (typeCoarse[i10] == CELL_FLUID) { acc += pCoarse[i10] * 3.0; wsum += 3.0; }
  let i01 = cy2 * cnx + cx;
  if (typeCoarse[i01] == CELL_FLUID) { acc += pCoarse[i01] * 3.0; wsum += 3.0; }
  let i11 = cy2 * cnx + cx2;
  if (typeCoarse[i11] == CELL_FLUID) { acc += pCoarse[i11] * 1.0; wsum += 1.0; }

  if (wsum > 0.0) {
    pFine[fi] += acc / wsum;
  }
}
`;

export const APPLY_PRESSURE_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<storage, read> p0: array<f32>;
@group(0) @binding(1) var<storage, read> solid: array<u32>;
@group(0) @binding(2) var<storage, read> cellType: array<u32>;
@group(0) @binding(3) var<storage, read_write> uBuf: array<vec2<f32>>;
@group(0) @binding(4) var<storage, read_write> vBuf: array<vec2<f32>>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let x = i32(gid.x);
  let y = i32(gid.y);
  if (x >= NX || y >= NY) { return; }

  // Update U face (x, y) between cell (x-1, y) and (x, y)
  if (x > 0 && x < NX) {
    let sL = solid[y * NX + (x - 1)];
    let sR = solid[y * NX + x];
    let uIdx = y * U_STRIDE + x;
    if (sL == 0u && sR == 0u) {
      let cL = cellType[y * NX + (x - 1)];
      let cR = cellType[y * NX + x];
      if (cL == CELL_FLUID || cR == CELL_FLUID) {
        let pL = select(0.0, p0[y * NX + (x - 1)], cL == CELL_FLUID);
        let pR = select(0.0, p0[y * NX + x], cR == CELL_FLUID);
        uBuf[uIdx].x -= (pR - pL);
      }
    } else {
      uBuf[uIdx].x = 0.0;
    }
  }

  // Update V face (x, y) between cell (x, y-1) and (x, y)
  if (y > 0 && y < NY) {
    let sT = solid[(y - 1) * NX + x];
    let sB = solid[y * NX + x];
    let vIdx = y * V_STRIDE + x;
    if (sT == 0u && sB == 0u) {
      let cT = cellType[(y - 1) * NX + x];
      let cB = cellType[y * NX + x];
      if (cT == CELL_FLUID || cB == CELL_FLUID) {
        let pT = select(0.0, p0[(y - 1) * NX + x], cT == CELL_FLUID);
        let pB = select(0.0, p0[y * NX + x], cB == CELL_FLUID);
        vBuf[vIdx].x -= (pB - pT);
      }
    } else {
      vBuf[vIdx].x = 0.0;
    }
  }
}
`;

export const FILL_GRID_FIELD_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<storage, read> p0: array<f32>;
@group(0) @binding(1) var<storage, read> cellType: array<u32>;
@group(0) @binding(2) var<storage, read> uBuf: array<vec2<f32>>;
@group(0) @binding(3) var<storage, read> vBuf: array<vec2<f32>>;
@group(0) @binding(4) var<storage, read_write> gridField: array<vec4<f32>>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let x = i32(gid.x);
  let y = i32(gid.y);
  if (x >= NX || y >= NY) { return; }
  let i = y * NX + x;
  let ct = cellType[i];
  if (ct != CELL_FLUID) {
    gridField[i] = vec4<f32>(0.0, 0.0, 0.0, 0.0);
    return;
  }
  let uc = 0.5 * (uBuf[y * U_STRIDE + x].x + uBuf[y * U_STRIDE + x + 1].x);
  let vc = 0.5 * (vBuf[y * V_STRIDE + x].x + vBuf[(y + 1) * V_STRIDE + x].x);
  gridField[i] = vec4<f32>(uc, vc, max(0.0, p0[i]), 1.0);
}
`;

export const G2P_UPDATE_WGSL = /* wgsl */ `
${SIM_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read_write> posVel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> uBuf: array<vec2<f32>>;
@group(0) @binding(3) var<storage, read> vBuf: array<vec2<f32>>;
@group(0) @binding(4) var<storage, read> density: array<u32>;
@group(0) @binding(5) var<storage, read> solid: array<u32>;
@group(0) @binding(6) var<storage, read> wallSdf: array<f32>;

fn sampleSdf(p: vec2<f32>) -> f32 {
  let x = clamp(p.x - 0.5, 0.0, f32(NX - 2));
  let y = clamp(p.y - 0.5, 0.0, f32(NY - 2));
  let x0 = i32(floor(x));
  let y0 = i32(floor(y));
  let fx = x - f32(x0);
  let fy = y - f32(y0);
  let i00 = y0 * NX + x0;
  return mix(
    mix(wallSdf[i00], wallSdf[i00 + 1], fx),
    mix(wallSdf[i00 + NX], wallSdf[i00 + NX + 1], fx),
    fy
  );
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.activeCount) { return; }

  var pv = posVel[i];
  if (pv.x < 0.0) { return; }

  var px = clamp(pv.x, 0.5, f32(NX) - 0.51);
  var py = clamp(pv.y, 0.5, f32(NY) - 0.51);
  var vx = pv.z;
  var vy = pv.w;
  let flip = params.flipRatio;

  // Sample staggered U (valid non-solid faces only!)
  let ux = px;
  let uy = py - 0.5;
  let ui = clamp(i32(floor(ux)), 0, NX - 1);
  let uj = clamp(i32(floor(uy)), 0, NY - 2);
  let ufx = clamp(ux - f32(ui), 0.0, 1.0);
  let ufy = clamp(uy - f32(uj), 0.0, 1.0);

  var picU = 0.0;
  var oldU = 0.0;
  var wSumU = 0.0;
  for (var dy = 0; dy <= 1; dy++) {
    for (var dx = 0; dx <= 1; dx++) {
      let ii = ui + dx;
      let jj = uj + dy;
      let solidFace = (ii == 0 || ii == NX || solid[jj * NX + ii - 1] != 0u || solid[jj * NX + ii] != 0u);
      if (!solidFace) {
        let w = select(1.0 - ufx, ufx, dx == 1) * select(1.0 - ufy, ufy, dy == 1);
        let uv = uBuf[jj * U_STRIDE + ii];
        picU += uv.x * w;
        oldU += uv.y * w;
        wSumU += w;
      }
    }
  }
  if (wSumU > 1e-5) {
    picU /= wSumU;
    oldU /= wSumU;
    vx = mix(picU, vx + (picU - oldU), flip);
  }

  // Sample staggered V (valid non-solid faces only!)
  let vxP = px - 0.5;
  let vyP = py;
  let vi = clamp(i32(floor(vxP)), 0, NX - 2);
  let vj = clamp(i32(floor(vyP)), 0, NY - 1);
  let vfx = clamp(vxP - f32(vi), 0.0, 1.0);
  let vfy = clamp(vyP - f32(vj), 0.0, 1.0);

  var picV = 0.0;
  var oldV = 0.0;
  var wSumV = 0.0;
  for (var dy = 0; dy <= 1; dy++) {
    for (var dx = 0; dx <= 1; dx++) {
      let ii = vi + dx;
      let jj = vj + dy;
      let solidFace = (jj == 0 || jj == NY || solid[(jj - 1) * NX + ii] != 0u || solid[jj * NX + ii] != 0u);
      if (!solidFace) {
        let w = select(1.0 - vfx, vfx, dx == 1) * select(1.0 - vfy, vfy, dy == 1);
        let vv = vBuf[jj * V_STRIDE + ii];
        picV += vv.x * w;
        oldV += vv.y * w;
        wSumV += w;
      }
    }
  }
  if (wSumV > 1e-5) {
    picV /= wSumV;
    oldV /= wSumV;
    vy = mix(picV, vy + (picV - oldV), flip);
  }

  // Zero-energy grid density-gradient positional push-apart (prevents particle clumping cleanly!)
  let cx = clamp(i32(px), 1, NX - 2);
  let cy = clamp(i32(py), 1, NY - 2);
  let dC = f32(density[cy * NX + cx]);
  if (dC > params.restDens * 1.05) {
    let dL = f32(density[cy * NX + cx - 1]);
    let dR = f32(density[cy * NX + cx + 1]);
    let dT = f32(density[(cy - 1) * NX + cx]);
    let dB = f32(density[(cy + 1) * NX + cx]);
    let invR = 1.0 / max(1.0, params.restDens);
    let gx = clamp((dR - dL) * 0.5 * invR, -1.5, 1.5);
    let gy = clamp((dB - dT) * 0.5 * invR, -1.5, 1.5);
    let cand = vec2<f32>(px - gx * 0.085, py - gy * 0.085);
    if (sampleSdf(cand) > 0.35) {
      px = cand.x;
      py = cand.y;
    }
  }

  posVel[i] = vec4<f32>(px, py, vx, vy);
}
`;
