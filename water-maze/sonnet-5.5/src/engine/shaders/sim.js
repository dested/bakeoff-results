// WGSL for the particle half of the APIC fluid: emission, particle-to-grid,
// grid-to-particle and the periodic spatial sort.

export const VSCALE = 1 << 19; // fixed point for momentum (cells per substep)
export const WSCALE = 1 << 14; // fixed point for weights

export const COMMON = /* wgsl */ `
struct Params {
  W: u32, H: u32, stride: u32, nodes: u32,
  dt: f32, gravity: f32, ppc: f32, stiffness: f32,
  capacity: u32, emitA: u32, emitB: u32, maxAlive: u32,
  nozzle: vec4f,        // x, y, width, speed
  pour: vec4f,          // x, y, radius, speed
  mouse: vec4f,         // x, y, vx, vy
  mouseRadius: f32, vmax: f32, time: f32, basinY: f32,
  fluxAlpha: f32, dissolveR: f32, dissolveX: f32, dissolveY: f32,
}
`;

export const PARTICLE = /* wgsl */ `
struct Particle {
  pos: vec2f,
  vel: u32,     // 2x f16, cells per second
  birth: f32,
  c0: u32,      // du/dx, du/dy
  c1: u32,      // dv/dx, dv/dy
}
`;

const STATE_RW = /* wgsl */ `
struct State {
  highWater: atomic<u32>,
  drained: atomic<u32>,
  exited: atomic<u32>,
  kinetic: atomic<u32>,
  impacts: atomic<u32>,
  impactX: atomic<u32>,
  tick: atomic<u32>,
  alive: atomic<u32>,
  front: atomic<u32>,   // deepest moving drop, packed y<<16 | x
  pad0: u32,
  pad1: u32,
  pad2: u32,
}
`;

export const emitWGSL = COMMON + PARTICLE + STATE_RW + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(2) var<storage, read_write> state: State;
@group(0) @binding(3) var<storage, read> count: array<i32>;
@group(0) @binding(4) var<storage, read> solid: array<u32>;

fn hash(n: u32) -> f32 {
  var x = n * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return f32((x >> 22u) ^ x) / 4294967295.0;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let k = gid.x;
  if (k >= P.emitA + P.emitB) { return; }
  let t = atomicLoad(&state.tick);
  let r = vec2f(hash(k * 2u + t * 8191u), hash(k * 2u + 1u + t * 8191u));
  var pos: vec2f;
  var vel: vec2f;
  if (k < P.emitA) {
    // A slab of the falling stream, as tall as the distance it moves in a step.
    pos = P.nozzle.xy + vec2f(r.x * P.nozzle.z, r.y * max(1.0, P.nozzle.w * P.dt));
    vel = vec2f((r.x - 0.5) * 4.0, P.nozzle.w);
  } else {
    let a = r.x * 6.2831853;
    pos = P.pour.xy + vec2f(cos(a), sin(a)) * sqrt(r.y) * P.pour.z;
    vel = vec2f(0.0, P.pour.w);
  }
  pos = clamp(pos, vec2f(1.5), vec2f(f32(P.W), f32(P.H)) - 1.5);
  let cell = u32(pos.y) * P.stride + u32(pos.x);
  if (solid[cell] != 0u || f32(count[cell]) > P.ppc * 1.7) { return; }
  if (atomicLoad(&state.highWater) >= P.maxAlive) { return; }
  let i = atomicAdd(&state.highWater, 1u);
  if (i >= P.capacity) { return; }
  particles[i] = Particle(pos, pack2x16float(vel), P.time, 0u, 0u);
}
`;

// Writes indirect dispatch/draw arguments from the live particle count.
export const argsWGSL = COMMON + STATE_RW + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read_write> state: State;
@group(0) @binding(2) var<storage, read_write> args: array<u32>;

@compute @workgroup_size(1)
fn main() {
  let n = min(atomicLoad(&state.highWater), P.capacity);
  atomicStore(&state.highWater, n);
  atomicAdd(&state.tick, 1u);
  args[0] = (n + 255u) / 256u;
  args[1] = 1u;
  args[2] = 1u;
  args[3] = 4u;   // vertices per particle sprite
  args[4] = n;
  args[5] = 0u;
  args[6] = 0u;
}
`;

const p2gFace = (name, offset, slot, velc, cname) => /* wgsl */ `
  {
    let g = p.pos - vec2f(${offset});
    let base = floor(g);
    let f = g - base;
    let b = vec2u(base);
    let n00 = b.y * P.stride + b.x;
    let wx = vec2f(1.0 - f.x, f.x);
    let wy = vec2f(1.0 - f.y, f.y);
    let c = unpack2x16float(p.${cname}) * P.dt;
    let m0 = v.${velc} - dot(c, f);
    let w0 = wx.x * wy.x; let w1 = wx.y * wy.x; let w2 = wx.x * wy.y; let w3 = wx.y * wy.y;
    var n = n00 * 4u + ${slot}u;
    atomicAdd(&accum[n], i32(w0 * m0 * VS)); atomicAdd(&accum[n + 1u], i32(w0 * WS));
    n += 4u;
    atomicAdd(&accum[n], i32(w1 * (m0 + c.x) * VS)); atomicAdd(&accum[n + 1u], i32(w1 * WS));
    n = (n00 + P.stride) * 4u + ${slot}u;
    atomicAdd(&accum[n], i32(w2 * (m0 + c.y) * VS)); atomicAdd(&accum[n + 1u], i32(w2 * WS));
    n += 4u;
    atomicAdd(&accum[n], i32(w3 * (m0 + c.x + c.y) * VS)); atomicAdd(&accum[n + 1u], i32(w3 * WS));
  }
`;

export const p2gWGSL = COMMON + PARTICLE + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;
@group(0) @binding(2) var<storage, read_write> accum: array<atomic<i32>>;
@group(0) @binding(3) var<storage, read_write> count: array<atomic<i32>>;
@group(0) @binding(4) var<storage, read> state: array<u32>;

const VS = ${VSCALE}.0;
const WS = ${WSCALE}.0;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= state[0]) { return; }
  let p = particles[i];
  if (p.pos.x < 0.0) { return; }
  let v = unpack2x16float(p.vel) * P.dt;
  atomicAdd(&count[u32(p.pos.y) * P.stride + u32(p.pos.x)], 1);
  ${p2gFace('u', '0.0, 0.5', 0, 'x', 'c0')}
  ${p2gFace('v', '0.5, 0.0', 2, 'y', 'c1')}
}
`;

const g2pFace = (offset, comp, flag, out, cout) => /* wgsl */ `
  {
    let g = p.pos - vec2f(${offset});
    let base = floor(g);
    let f = g - base;
    let b = vec2u(base);
    let n00 = b.y * P.stride + b.x;
    let a = grid[n00];
    let bb = grid[n00 + 1u];
    let cc = grid[n00 + P.stride];
    let d = grid[n00 + P.stride + 1u];
    let raw = vec4f(a.${comp}, bb.${comp}, cc.${comp}, d.${comp});
    let ok = vec4f(a.${flag}, bb.${flag}, cc.${flag}, d.${flag});
    let w = vec4f((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
    let sum = dot(w, ok);
    if (sum > 0.001) {
      // Extrapolate into faces with no data (inside walls, or air) so the
      // velocity gradient survives next to them.
      let fill = dot(w * ok, raw) / sum;
      let val = mix(vec4f(fill), raw, ok);
      ${out} = dot(w, val);
      ${cout} = vec2f(
        mix(val.y - val.x, val.w - val.z, f.y),
        mix(val.z - val.x, val.w - val.y, f.x));
    }
  }
`;

export const g2pWGSL = COMMON + PARTICLE + STATE_RW + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(2) var<storage, read> grid: array<vec4f>;
@group(0) @binding(3) var<storage, read> sdf: array<f32>;
@group(0) @binding(4) var<storage, read_write> state: State;
@group(0) @binding(5) var<storage, read> count: array<i32>;

fn hash(n: u32) -> f32 {
  var x = n * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return f32((x >> 22u) ^ x) / 4294967295.0;
}

// Particle shifting: nudge crowded particles towards emptier neighbourhoods so
// they stay evenly spread. This is what keeps the water from losing volume.
fn shift(pos: vec2f, i: u32) -> vec2f {
  let g = pos - 0.5;
  let base = floor(g);
  let f = g - base;
  let n = u32(base.y) * P.stride + u32(base.x);
  let own = f32(count[u32(pos.y) * P.stride + u32(pos.x)]);
  var c = vec4f(f32(count[n]), f32(count[n + 1u]), f32(count[n + P.stride]), f32(count[n + P.stride + 1u]));
  let open = vec4f(sdf[n], sdf[n + 1u], sdf[n + P.stride], sdf[n + P.stride + 1u]);
  c = select(vec4f(own), c, open > vec4f(0.0));
  let rho = mix(mix(c.x, c.y, f.x), mix(c.z, c.w, f.x), f.y);
  let excess = clamp(rho / P.ppc - 1.0, 0.0, 1.5);
  if (excess <= 0.0) { return vec2f(0.0); }
  let grad = vec2f(mix(c.y - c.x, c.w - c.z, f.y), mix(c.z - c.x, c.w - c.y, f.x)) / P.ppc;
  let t = atomicLoad(&state.tick);
  let jitter = vec2f(hash(i * 2u + t * 1013u), hash(i * 2u + 1u + t * 1013u)) - 0.5;
  let d = (jitter * 0.22 - grad * 0.16) * excess;
  return d * min(1.0, 0.22 / max(length(d), 1e-4));
}

fn sdfAt(p: vec2f) -> f32 {
  let g = clamp(p - 0.5, vec2f(0.0), vec2f(f32(P.W), f32(P.H)) - 1.001);
  let base = floor(g);
  let f = g - base;
  let n = u32(base.y) * P.stride + u32(base.x);
  return mix(
    mix(sdf[n], sdf[n + 1u], f.x),
    mix(sdf[n + P.stride], sdf[n + P.stride + 1u], f.x), f.y);
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= atomicLoad(&state.highWater)) { return; }
  var p = particles[i];
  if (p.pos.x < 0.0) { return; }

  var vel = unpack2x16float(p.vel);
  var cu = vec2f(0.0);
  var cv = vec2f(0.0);
  vel.y += P.gravity * P.dt;     // used only if no grid face is valid
  ${g2pFace('0.0, 0.5', 'x', 'z', 'vel.x', 'cu')}
  ${g2pFace('0.5, 0.0', 'y', 'w', 'vel.y', 'cv')}

  let speed = length(vel);
  if (speed > P.vmax) { vel *= P.vmax / speed; }

  var pos = clamp(p.pos + shift(p.pos, i), vec2f(1.05), vec2f(f32(P.W), f32(P.H)) - 1.05);
  var hit = 0.0;
  let half = P.dt * 0.5;
  for (var s = 0; s < 2; s++) {
    pos += vel * half;
    pos = clamp(pos, vec2f(1.05), vec2f(f32(P.W), f32(P.H)) - 1.05);
    let d = sdfAt(pos);
    if (d < 0.3) {
      var n = vec2f(
        sdfAt(pos + vec2f(1.0, 0.0)) - sdfAt(pos - vec2f(1.0, 0.0)),
        sdfAt(pos + vec2f(0.0, 1.0)) - sdfAt(pos - vec2f(0.0, 1.0)));
      let len = length(n);
      if (len > 1e-4) {
        n /= len;
        pos += n * (0.3 - d);
        let vn = dot(vel, n);
        if (vn < 0.0) {
          hit = max(hit, -vn);
          vel -= vn * n;
        }
      }
    }
  }

  // Statistics for the HUD, the film director and the sound.
  if (hit > P.vmax * 0.3 && (i & 15u) == 0u) {
    atomicAdd(&state.impacts, 1u);
    atomicAdd(&state.impactX, u32(pos.x));
  }
  if ((i & 127u) == 0u) {
    atomicAdd(&state.kinetic, u32(length(vel)));
    if (P.time - p.birth < 4.0 && pos.y < P.basinY) { atomicMax(&state.front, (u32(pos.y) << 16u) | u32(pos.x)); }
  }
  if (p.pos.y <= P.basinY && pos.y > P.basinY) { atomicAdd(&state.exited, 1u); }
  if (pos.y > P.basinY + 1.0 && (pos.x < 5.0 || pos.x > f32(P.W) - 5.0)) {
    atomicAdd(&state.drained, 1u);
    pos = vec2f(-1.0);
  }

  p.pos = pos;
  p.vel = pack2x16float(vel);
  p.c0 = pack2x16float(cu);
  p.c1 = pack2x16float(cv);
  particles[i] = p;
}
`;

// ---- Counting sort into 4x4-cell bins so neighbours in memory are neighbours
// in space. It also compacts away drained particles.
const KEY = /* wgsl */ `
fn keyOf(pos: vec2f) -> u32 {
  let bw = (P.W + 3u) / 4u;
  let bh = (P.H + 3u) / 4u;
  if (pos.x < 0.0) { return bw * bh; }
  return (u32(pos.y) >> 2u) * bw + (u32(pos.x) >> 2u);
}
`;

export const sortCountWGSL = COMMON + PARTICLE + KEY + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;
@group(0) @binding(2) var<storage, read_write> bins: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read> state: array<u32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= state[0]) { return; }
  atomicAdd(&bins[keyOf(particles[i].pos)], 1u);
}
`;

export const scanWGSL = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> bins: array<u32>;
@group(0) @binding(1) var<storage, read_write> blocks: array<u32>;

@compute @workgroup_size(1)
fn local(@builtin(global_invocation_id) gid: vec3u) {
  var acc = 0u;
  let start = gid.x * 256u;
  let end = min(start + 256u, arrayLength(&bins));
  for (var j = start; j < end; j++) {
    let c = bins[j];
    bins[j] = acc;
    acc += c;
  }
  blocks[gid.x] = acc;
}

@compute @workgroup_size(1)
fn global() {
  var acc = 0u;
  for (var j = 0u; j < arrayLength(&blocks); j++) {
    let c = blocks[j];
    blocks[j] = acc;
    acc += c;
  }
}

@compute @workgroup_size(1)
fn add(@builtin(global_invocation_id) gid: vec3u) {
  let base = blocks[gid.x];
  let start = gid.x * 256u;
  let end = min(start + 256u, arrayLength(&bins));
  for (var j = start; j < end; j++) { bins[j] += base; }
}
`;

export const scatterWGSL = COMMON + PARTICLE + KEY + /* wgsl */ `
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;
@group(0) @binding(2) var<storage, read_write> bins: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read> state: array<u32>;
@group(0) @binding(4) var<storage, read_write> sorted: array<Particle>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= state[0]) { return; }
  let p = particles[i];
  if (p.pos.x < 0.0) { return; }
  sorted[atomicAdd(&bins[keyOf(p.pos)], 1u)] = p;
}
`;

export const sortDoneWGSL = STATE_RW + /* wgsl */ `
@group(0) @binding(0) var<storage, read> bins: array<u32>;
@group(0) @binding(1) var<storage, read_write> state: State;

@compute @workgroup_size(1)
fn main() {
  // The dead bin is last, so its offset is the number of live particles.
  let n = bins[arrayLength(&bins) - 1u];
  atomicStore(&state.highWater, n);
  atomicStore(&state.alive, n);
}
`;
