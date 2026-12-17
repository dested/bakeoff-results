// Shared by every simulation kernel. Lengths are in grid cells, time in seconds, y points down.
struct Params {
  nx : u32, ny : u32, cap : u32, seed : u32,
  dt : f32, grav : f32, flip : f32, ppc : f32,
  emit : vec4f,          // x, y, half width, speed
  emitDir : vec2f, ink : f32, time : f32,
  nEmit : u32, sinkY : u32, drift : f32, pitch : f32,
  stir : vec4f,          // x, y, vx, vy  (the pointer pushing water around)
  stirR : f32, inkMode : f32, thr : f32, frame : u32,
};
struct State {           // GPU-side bookkeeping, copied back to the CPU once a frame
  count : atomic<u32>, drained : atomic<u32>, emitted : atomic<u32>, lost : atomic<u32>,
  hot : atomic<u32>, vmax : atomic<u32>, pad0 : u32, pad1 : u32,
};
const FW = 65536.0;      // fixed point scale for weights
const FM = 2048.0;       // fixed point scale for momentum
const INVALID = 1e9;
fn hash(v : u32) -> u32 { var x = v * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (x >> 22u) ^ x; }
fn rnd(v : u32) -> f32 { return f32(hash(v) >> 8u) / 16777216.0; }
