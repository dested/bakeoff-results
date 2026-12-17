export const COMMON = /* wgsl */ `
struct SimParams {
  dt: f32,
  h: f32,
  h2: f32,
  restDensity: f32,
  relaxationEps: f32,
  gravityX: f32,
  gravityY: f32,
  viscosityStrength: f32,
  wallThickness: f32,
  particleRadius: f32,
  numParticles: u32,
  gridW: u32,
  gridH: u32,
  worldW: f32,
  worldH: f32,
  sdfW: u32,
  sdfH: u32,
  sdfScale: f32,
  corrK: f32,
  corrQ: f32,
  emitRate: f32,
  emitCount: u32,
  time: f32,
  surfaceTension: f32,
  _pad0: f32,
  _pad1: f32,
  _pad2: f32,
}

fn poly6(r2: f32, h: f32, h2: f32) -> f32 {
  if (r2 >= h2) { return 0.0; }
  let diff = h2 - r2;
  return 4.0 / (3.14159265 * pow(h, 8.0)) * diff * diff * diff;
}

fn spikyGrad(rij: vec2<f32>, r: f32, h: f32) -> vec2<f32> {
  if (r >= h || r < 1e-6) { return vec2<f32>(0.0); }
  let coeff = -30.0 / (3.14159265 * pow(h, 5.0)) * (h - r) * (h - r);
  return coeff * (rij / r);
}

fn gridIndex(pos: vec2<f32>, h: f32, gridW: u32, gridH: u32) -> u32 {
  let cx = clamp(u32(pos.x / h), 0u, gridW - 1u);
  let cy = clamp(u32(pos.y / h), 0u, gridH - 1u);
  return cy * gridW + cx;
}
`;

export const APPLY_FORCES = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> predicted: array<vec2<f32>>;
@group(0) @binding(3) var<uniform> params: SimParams;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }
  var v = velocities[i];
  v += vec2<f32>(params.gravityX, params.gravityY) * params.dt;
  velocities[i] = v;
  predicted[i] = positions[i] + v * params.dt;
}
`;

export const CLEAR_GRID = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> cellCount: array<atomic<u32>>;
@group(0) @binding(1) var<uniform> params: SimParams;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  let total = params.gridW * params.gridH;
  if (i >= total) { return; }
  atomicStore(&cellCount[i], 0u);
}
`;

export const BUILD_GRID = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read> predicted: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> cellCount: array<atomic<u32>>;
@group(0) @binding(2) var<storage, read_write> cellItems: array<u32>;
@group(0) @binding(3) var<uniform> params: SimParams;

const MAX_PER_CELL: u32 = 96u;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }
  let cell = gridIndex(predicted[i], params.h, params.gridW, params.gridH);
  let slot = atomicAdd(&cellCount[cell], 1u);
  if (slot < MAX_PER_CELL) {
    cellItems[cell * MAX_PER_CELL + slot] = i;
  }
}
`;

export const COMPUTE_LAMBDA = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read> predicted: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> lambdas: array<f32>;
@group(0) @binding(2) var<storage, read_write> densities: array<f32>;
@group(0) @binding(3) var<storage, read_write> cellCount: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read> cellItems: array<u32>;
@group(0) @binding(5) var<uniform> params: SimParams;

const MAX_PER_CELL: u32 = 96u;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }

  let pi = predicted[i];
  let h = params.h;
  let h2 = params.h2;

  var density = 0.0;
  var gradC = vec2<f32>(0.0);
  var sumGradC2 = 0.0;

  let cx = clamp(u32(pi.x / h), 0u, params.gridW - 1u);
  let cy = clamp(u32(pi.y / h), 0u, params.gridH - 1u);

  for (var dy = -1i; dy <= 1i; dy++) {
    for (var dx = -1i; dx <= 1i; dx++) {
      let nx = i32(cx) + dx;
      let ny = i32(cy) + dy;
      if (nx < 0 || ny < 0 || nx >= i32(params.gridW) || ny >= i32(params.gridH)) { continue; }
      let cell = u32(ny) * params.gridW + u32(nx);
      let count = min(atomicLoad(&cellCount[cell]), MAX_PER_CELL);
      for (var k = 0u; k < count; k++) {
        let j = cellItems[cell * MAX_PER_CELL + k];
        if (j == i) { continue; }
        let pj = predicted[j];
        let rij = pi - pj;
        let r2 = dot(rij, rij);
        if (r2 >= h2) { continue; }
        density += poly6(r2, h, h2);
        let grad = spikyGrad(rij, sqrt(r2), h) / params.restDensity;
        gradC += grad;
        sumGradC2 += dot(grad, grad);
      }
    }
  }

  density += poly6(0.0, h, h2);
  densities[i] = density;
  let C = density / params.restDensity - 1.0;
  sumGradC2 += dot(gradC, gradC);
  lambdas[i] = -C / (sumGradC2 + params.relaxationEps);
}
`;

export const COMPUTE_DELTAP = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> predicted: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read> lambdas: array<f32>;
@group(0) @binding(2) var<storage, read_write> cellCount: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read> cellItems: array<u32>;
@group(0) @binding(4) var<uniform> params: SimParams;

const MAX_PER_CELL: u32 = 96u;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }

  let pi = predicted[i];
  let li = lambdas[i];
  let h = params.h;
  let h2 = params.h2;

  var deltaP = vec2<f32>(0.0);

  let cx = clamp(u32(pi.x / h), 0u, params.gridW - 1u);
  let cy = clamp(u32(pi.y / h), 0u, params.gridH - 1u);

  for (var dy = -1i; dy <= 1i; dy++) {
    for (var dx = -1i; dx <= 1i; dx++) {
      let nx = i32(cx) + dx;
      let ny = i32(cy) + dy;
      if (nx < 0 || ny < 0 || nx >= i32(params.gridW) || ny >= i32(params.gridH)) { continue; }
      let cell = u32(ny) * params.gridW + u32(nx);
      let count = min(atomicLoad(&cellCount[cell]), MAX_PER_CELL);
      for (var k = 0u; k < count; k++) {
        let j = cellItems[cell * MAX_PER_CELL + k];
        if (j == i) { continue; }
        let pj = predicted[j];
        let rij = pi - pj;
        let r2 = dot(rij, rij);
        if (r2 >= h2) { continue; }
        let r = sqrt(r2);
        let grad = spikyGrad(rij, r, h);
        let w = poly6(r2, h, h2);
        let wq = poly6(params.corrQ * params.corrQ, h, h2);
        var scorr = 0.0;
        if (wq > 1e-8) {
          scorr = -params.corrK * pow(w / wq, 4.0);
        }
        deltaP += (li + lambdas[j] + scorr) * grad;
      }
    }
  }

  deltaP /= params.restDensity;
  predicted[i] = pi + deltaP;
}
`;

export const UPDATE_VELOCITY = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read> predicted: array<vec2<f32>>;
@group(0) @binding(3) var<uniform> params: SimParams;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }
  let p = predicted[i];
  let v = (p - positions[i]) / params.dt;
  positions[i] = p;
  velocities[i] = v;
}
`;

export const APPLYY_VISCOSITY = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> cellCount: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read> cellItems: array<u32>;
@group(0) @binding(4) var<uniform> params: SimParams;

const MAX_PER_CELL: u32 = 96u;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }

  let pi = positions[i];
  let vi = velocities[i];
  let h = params.h;
  let h2 = params.h2;

  var vAvg = vec2<f32>(0.0);
  var wSum = 0.0;

  let cx = clamp(u32(pi.x / h), 0u, params.gridW - 1u);
  let cy = clamp(u32(pi.y / h), 0u, params.gridH - 1u);

  for (var dy = -1i; dy <= 1i; dy++) {
    for (var dx = -1i; dx <= 1i; dx++) {
      let nx = i32(cx) + dx;
      let ny = i32(cy) + dy;
      if (nx < 0 || ny < 0 || nx >= i32(params.gridW) || ny >= i32(params.gridH)) { continue; }
      let cell = u32(ny) * params.gridW + u32(nx);
      let count = min(atomicLoad(&cellCount[cell]), MAX_PER_CELL);
      for (var k = 0u; k < count; k++) {
        let j = cellItems[cell * MAX_PER_CELL + k];
        if (j == i) { continue; }
        let pj = positions[j];
        let rij = pi - pj;
        let r2 = dot(rij, rij);
        if (r2 >= h2) { continue; }
        let w = poly6(r2, h, h2);
        vAvg += w * (velocities[j] - vi);
        wSum += w;
      }
    }
  }

  if (wSum > 1e-8) {
    velocities[i] = vi + params.viscosityStrength * vAvg / wSum;
  }
}
`;

export const COLLIDE_WALLS = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read> sdfData: array<f32>;
@group(0) @binding(3) var<uniform> params: SimParams;

fn sampleSDF(pos: vec2<f32>) -> f32 {
  let scale = params.sdfScale;
  let fx = pos.x / scale;
  let fy = pos.y / scale;
  let x = clamp(i32(fx), 0, i32(params.sdfW) - 1);
  let y = clamp(i32(fy), 0, i32(params.sdfH) - 1);
  let x1 = min(x + 1, i32(params.sdfW) - 1);
  let y1 = min(y + 1, i32(params.sdfH) - 1);
  let tx = fract(fx);
  let ty = fract(fy);
  let d00 = sdfData[u32(y) * params.sdfW + u32(x)];
  let d10 = sdfData[u32(y) * params.sdfW + u32(x1)];
  let d01 = sdfData[u32(y1) * params.sdfW + u32(x)];
  let d11 = sdfData[u32(y1) * params.sdfW + u32(x1)];
  return mix(mix(d00, d10, tx), mix(d01, d11, tx), ty);
}

fn sdfGradient(pos: vec2<f32>) -> vec2<f32> {
  let e = params.sdfScale * 1.5;
  let dx = sampleSDF(pos + vec2<f32>(e, 0.0)) - sampleSDF(pos - vec2<f32>(e, 0.0));
  let dy = sampleSDF(pos + vec2<f32>(0.0, e)) - sampleSDF(pos - vec2<f32>(0.0, e));
  return vec2<f32>(dx, dy) / (2.0 * e);
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }

  var p = positions[i];
  var v = velocities[i];
  let rad = params.particleRadius;

  let d = sampleSDF(p);
  if (d < rad) {
    var grad = sdfGradient(p);
    let gLen = length(grad);
    if (gLen > 1e-5) {
      grad = grad / gLen;
      let penetration = rad - d;
      p += grad * penetration;
      let vn = dot(v, grad);
      if (vn < 0.0) {
        v -= vn * grad * 1.3;
      }
      v *= 0.98;
    }
  }

  let margin = rad + 1.0;
  if (p.x < margin) { p.x = margin; if (v.x < 0.0) { v.x = -v.x * 0.3; } }
  if (p.x > params.worldW - margin) { p.x = params.worldW - margin; if (v.x > 0.0) { v.x = -v.x * 0.3; } }
  if (p.y > params.worldH - margin) { p.y = params.worldH - margin; if (v.y > 0.0) { v.y = -v.y * 0.3; } }
  if (p.y < -100.0) { p.y = -100.0; }

  positions[i] = p;
  velocities[i] = v;
}
`;

export const EMIT_PARTICLES = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> predicted: array<vec2<f32>>;
@group(0) @binding(3) var<storage, read_write> alive: array<u32>;
@group(0) @binding(4) var<uniform> params: SimParams;
@group(0) @binding(5) var<storage, read_write> emitState: array<atomic<u32>>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.numParticles) { return; }
  if (alive[i] == 1u) { return; }

  let currentEmit = atomicLoad(&emitState[0]);
  if (i < currentEmit) {
    let entranceX = params.worldW * 0.5;
    let col = i % 200u;
    let row = (i / 200u) % 50u;
    let spreadX = (f32(col) / 200.0 - 0.5) * params.worldW * 0.04;
    let spreadY = f32(row) * 0.8;

    positions[i] = vec2<f32>(entranceX + spreadX, -10.0 - spreadY);
    velocities[i] = vec2<f32>(spreadX * 3.0, 150.0 + f32(row) * 5.0);
    predicted[i] = positions[i];
    alive[i] = 1u;
  }
}
`;

export const ACTIVATE_EMIT = COMMON + /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> emitState: array<atomic<u32>>;
@group(0) @binding(1) var<uniform> params: SimParams;

@compute @workgroup_size(1)
fn main() {
  let current = atomicLoad(&emitState[0]);
  let maxP = params.numParticles;
  if (current >= maxP) { return; }
  let toAdd = u32(min(params.emitRate, f32(maxP - current)));
  let prev = atomicAdd(&emitState[0], toAdd);
  if (prev + toAdd > maxP) {
    atomicStore(&emitState[0], maxP);
  }
}
`;

// === RENDER SHADERS ===

export const SPLAT_SHADER = /* wgsl */ `
struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) velocity: vec2<f32>,
  @location(2) alive: f32,
};

struct RenderParams {
  screenW: f32,
  screenH: f32,
  splatRadius: f32,
  numParticles: u32,
}

@group(0) @binding(0) var<storage, read> positions: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read> velocities: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read> aliveArr: array<u32>;
@group(0) @binding(3) var<uniform> rp: RenderParams;

@vertex
fn vs_main(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VSOut {
  var out: VSOut;
  let quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
  );
  let corner = quad[vi];
  let pos = positions[ii];
  let r = rp.splatRadius;
  let screenPos = vec2<f32>(
    (pos.x / rp.screenW) * 2.0 - 1.0,
    1.0 - (pos.y / rp.screenH) * 2.0,
  ) + corner * vec2<f32>(r / rp.screenW * 2.0, r / rp.screenH * 2.0);
  out.pos = vec4<f32>(screenPos, 0.0, 1.0);
  out.uv = corner;
  out.velocity = velocities[ii];
  out.alive = f32(aliveArr[ii]);
  return out;
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  if (in.alive < 0.5) { discard; }
  let d2 = dot(in.uv, in.uv);
  if (d2 > 1.0) { discard; }
  let w = exp(-d2 * 3.0);
  return vec4<f32>(w, in.velocity.x * w, in.velocity.y * w, w);
}
`;

export const BLUR_SHADER = /* wgsl */ `
struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

struct BlurParams {
  direction: vec2<f32>,
  texelSize: vec2<f32>,
  _pad0: f32,
  _pad1: f32,
}

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VSOut {
  var out: VSOut;
  let quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
  );
  let p = quad[vi];
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 1.0 - (p.y * 0.5 + 0.5));
  return out;
}

@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;
@group(0) @binding(2) var<uniform> bp: BlurParams;

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  var result = vec4<f32>(0.0);
  var totalWeight = 0.0;
  for (var i = -4i; i <= 4i; i++) {
    let offset = f32(i) * bp.direction * bp.texelSize * 1.5;
    let w = exp(-f32(i * i) / 8.0);
    result += textureSampleLevel(srcTex, srcSampler, in.uv + offset, 0.0) * w;
    totalWeight += w;
  }
  return result / totalWeight;
}
`;

export const COMPOSITE_SHADER = /* wgsl */ `
struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

struct CompositeParams {
  screenW: f32,
  screenH: f32,
  time: f32,
  numParticles: u32,
  splatRadius: f32,
  _pad0: f32,
  _pad1: f32,
  _pad2: f32,
}

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VSOut {
  var out: VSOut;
  let quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
  );
  let p = quad[vi];
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 1.0 - (p.y * 0.5 + 0.5));
  return out;
}

@group(0) @binding(0) var fluidTex: texture_2d<f32>;
@group(0) @binding(1) var fluidSampler: sampler;
@group(0) @binding(2) var mazeTex: texture_2d<f32>;
@group(0) @binding(3) var mazeSampler: sampler;
@group(0) @binding(4) var<uniform> cp: CompositeParams;

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let texel = vec2<f32>(1.0 / cp.screenW, 1.0 / cp.screenH);

  let fluid = textureSampleLevel(fluidTex, fluidSampler, uv, 0.0);
  let thickness = fluid.r;
  let vel = fluid.gb / max(fluid.r, 0.001);

  let maze = textureSampleLevel(mazeTex, mazeSampler, uv, 0.0);

  let mask = smoothstep(1.5, 6.0, thickness);
  if (mask < 0.01) {
    return vec4<f32>(maze.rgb, 1.0);
  }

  let dx = textureSampleLevel(fluidTex, fluidSampler, uv + vec2<f32>(texel.x * 2.0, 0.0), 0.0).r -
           textureSampleLevel(fluidTex, fluidSampler, uv - vec2<f32>(texel.x * 2.0, 0.0), 0.0).r;
  let dy = textureSampleLevel(fluidTex, fluidSampler, uv + vec2<f32>(0.0, texel.y * 2.0), 0.0).r -
           textureSampleLevel(fluidTex, fluidSampler, uv - vec2<f32>(0.0, texel.y * 2.0), 0.0).r;

  let normal = normalize(vec3<f32>(-dx * 2.0, -dy * 2.0, 1.0));

  let refractOffset = normal.xy * min(thickness, 8.0) * 0.008;
  let refractUV = clamp(uv + refractOffset, vec2<f32>(0.0), vec2<f32>(1.0));
  let bg = textureSampleLevel(mazeTex, mazeSampler, refractUV, 0.0);

  let depth = min(thickness, 15.0) * 0.25;
  let absorption = vec3<f32>(0.15, 0.35, 0.55) * depth;
  let transmittance = exp(-absorption);
  let waterColor = bg.rgb * transmittance + vec3<f32>(0.04, 0.18, 0.42) * (1.0 - transmittance);

  let viewDir = vec3<f32>(0.0, 0.0, 1.0);
  let NdotV = max(dot(normal, viewDir), 0.0);
  let fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 5.0);

  let lightDir = normalize(vec3<f32>(-0.3, -0.5, 0.8));
  let halfDir = normalize(lightDir + viewDir);
  let NdotH = max(dot(normal, halfDir), 0.0);
  let spec = pow(NdotH, 80.0) * 1.5;

  let skyColor = mix(vec3<f32>(0.15, 0.25, 0.45), vec3<f32>(0.45, 0.65, 0.95), normal.y * 0.5 + 0.5);

  let speed = length(vel);
  let foam = smoothstep(200.0, 800.0, speed) * 0.5;

  var color = waterColor;
  color = mix(color, skyColor, fresnel * 0.5);
  color += vec3<f32>(1.0, 0.98, 0.95) * spec;
  color = mix(color, vec3<f32>(0.85, 0.92, 1.0), foam);

  let edge = smoothstep(1.5, 8.0, thickness);
  color *= 0.88 + 0.12 * edge;

  let finalColor = mix(maze.rgb, color, mask);
  return vec4<f32>(finalColor, 1.0);
}
`;
