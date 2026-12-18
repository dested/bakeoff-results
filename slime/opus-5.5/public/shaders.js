// WGSL for the simulation. Three passes per step:
//   agents  : each agent senses the trail map ahead of it, steers, moves and deposits (atomics)
//   diffuse : trail map blur + decay + deposits, plus brush effects on the field (cut / swirl / food)
//   render  : colour, glow and relief shading of the four trail channels

const COMMON = /* wgsl */`
struct Species {
  sa: f32, sd: f32, turn: f32, speed: f32,
  w: vec4f,
  food: f32, dep: f32, wander: f32, frac: f32,
};
struct P {
  a: vec4f,     // W, H, time, dtScale
  b: vec4u,     // frame, numAgents, tool, seedSpecies
  brush: vec4f, // x, y, prevX, prevY
  c: vec4f,     // radius, strength, seedProb, decay
  d: vec4f,     // diffuseMix, balanceRate, resScale, depositScale
  e: vec4f,     // cursorAlpha, cursorTool, nucleusX, nucleusY
  sp: array<Species, 4>,
};
@group(0) @binding(0) var<uniform> U: P;

fn hash(x: u32) -> u32 {
  var v = x;
  v ^= v >> 16u; v *= 0x7feb352du; v ^= v >> 15u; v *= 0x846ca68bu; v ^= v >> 16u;
  return v;
}
fn segDist(p: vec2f, a: vec2f, b: vec2f) -> vec3f {
  let ab = b - a;
  let t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  let c = a + ab * t;
  return vec3f(distance(p, c), c);
}
`;

export const AGENT_WGSL = COMMON + /* wgsl */`
@group(0) @binding(1) var<storage, read_write> agents: array<vec4f>;
@group(0) @binding(2) var<storage, read> trail: array<vec4f>;
@group(0) @binding(3) var<storage, read> food: array<f32>;
@group(0) @binding(4) var<storage, read_write> dep: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read_write> counts: array<atomic<u32>>;

var<workgroup> wc: array<atomic<u32>, 4>;

fn rnd(s: ptr<function, u32>) -> f32 {
  *s = hash(*s);
  return f32(*s >> 8u) / 16777216.0;
}
fn idxOf(p: vec2f) -> u32 {
  let W = i32(U.a.x); let H = i32(U.a.y);
  var x = i32(floor(p.x)); var y = i32(floor(p.y));
  x = ((x % W) + W) % W; y = ((y % H) + H) % H;
  return u32(y * W + x);
}
fn sense(p: vec2f, ang: f32, dist: f32, w: vec4f, fw: f32) -> f32 {
  let i = idxOf(p + vec2f(cos(ang), sin(ang)) * dist);
  return dot(trail[i], w) + food[i] * fw;
}
fn angDiff(a: f32, b: f32) -> f32 {
  var d = a - b;
  d = d - 6.2831853 * floor((d + 3.14159265) / 6.2831853);
  return d;
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) li: u32) {
  if (li < 4u) { atomicStore(&wc[li], 0u); }
  workgroupBarrier();
  let i = gid.x;
  let N = U.b.y;
  let frame = U.b.x;
  let cur = (frame & 1u) * 4u;
  let prev = 4u - cur;
  if (i < N) {
    let a = agents[i];
    var pos = a.xy;
    var ang = a.z;
    var s = min(u32(a.w), 3u);
    var seed = hash(i * 1664525u + frame * 1013904223u + 7u);
    let size = U.a.xy;
    let t = U.a.z;
    let rs = U.d.z;

    // ---- population balance: over-represented species slowly "die" and are reborn
    //      next to a living member of the most under-represented species (growth).
    let cs = f32(atomicLoad(&counts[prev + s]));
    let tgt = max(f32(N) * U.sp[s].frac, 1.0);
    let excess = cs / tgt - 1.1;
    if (excess > 0.0 && rnd(&seed) < U.d.y * excess) {
      var u = 0u; var best = 1e9;
      for (var k = 0u; k < 4u; k++) {
        let r = f32(atomicLoad(&counts[prev + k])) / max(f32(N) * U.sp[k].frac, 1.0);
        if (r < best) { best = r; u = k; }
      }
      if (best < 0.03) {
        // (nearly) extinct: nucleate a new colony around a shared point
        let th = rnd(&seed) * 6.2831853;
        let rr = sqrt(rnd(&seed)) * 40.0 * rs;
        pos = U.e.zw + vec2f(cos(th), sin(th)) * rr;
        ang = th; s = u;
      } else {
        let j = hash(seed) % N;
        let b = agents[j];
        if (min(u32(b.w), 3u) == u) {
          pos = b.xy + (vec2f(rnd(&seed), rnd(&seed)) - 0.5) * 6.0;
          ang = rnd(&seed) * 6.2831853;
          s = u;
        }
      }
    }

    // ---- brush
    let tool = U.b.z;
    let R = U.c.x;
    let strength = U.c.y;
    if (strength > 0.0) {
      if (tool == 2u) {            // cut: throw agents out of the blade's path
        let sd = segDist(pos, U.brush.zw, U.brush.xy);
        if (sd.x < R) {
          var dir = pos - sd.yz;
          let l = length(dir);
          if (l < 0.01) { dir = vec2f(cos(ang), sin(ang)); } else { dir = dir / l; }
          pos = sd.yz + dir * (R + 1.0 + rnd(&seed) * R * 1.5);
          ang = atan2(dir.y, dir.x) + (rnd(&seed) - 0.5) * 1.2;
        }
      } else if (tool == 3u) {     // swirl: vortex around the brush
        let d = pos - U.brush.xy;
        let l = length(d);
        let R2 = R;
        if (l < R2 && l > 0.5) {
          let f = 1.0 - l / R2;
          let tang = vec2f(-d.y, d.x) / l;
          pos += (tang * 3.2 * f - d / l * 0.5 * f) * strength * rs;
          let ta = atan2(tang.y, tang.x);
          ang = ang + angDiff(ta, ang) * f * 0.35;
        }
      } else if (tool == 4u) {     // seed: recruit agents into a new colony
        if (rnd(&seed) < U.c.z) {
          let th = rnd(&seed) * 6.2831853;
          let r = sqrt(rnd(&seed)) * R * 0.5;
          pos = U.brush.xy + vec2f(cos(th), sin(th)) * r;
          ang = th + (rnd(&seed) - 0.5) * 0.3;
          s = U.b.w;
        }
      }
    }

    // ---- sense & steer
    let sp = U.sp[s];
    let fs = f32(s);
    let br = sin(t * 0.9 + fs * 1.9);
    let sd = sp.sd * rs * (1.0 + 0.28 * br);
    let sa = sp.sa * (1.0 + 0.3 * sin(t * 0.047 + fs * 2.3));
    let F = sense(pos, ang, sd, sp.w, sp.food);
    let L = sense(pos, ang + sa, sd, sp.w, sp.food);
    let Rr = sense(pos, ang - sa, sd, sp.w, sp.food);
    let r = rnd(&seed);
    if (F >= L && F >= Rr) {
    } else if (F < L && F < Rr) {
      ang += (r - 0.5) * 2.0 * sp.turn;
    } else if (L > Rr) {
      ang += sp.turn * (0.6 + 0.4 * r);
    } else {
      ang -= sp.turn * (0.6 + 0.4 * r);
    }
    ang += (rnd(&seed) - 0.5) * sp.wander;
    ang = ang - 6.2831853 * floor(ang / 6.2831853);
    let spd = sp.speed * rs * U.a.w * (1.0 + 0.12 * br);
    pos += vec2f(cos(ang), sin(ang)) * spd;
    pos = pos - floor(pos / size) * size;

    agents[i] = vec4f(pos, ang, fs);
    let di = idxOf(pos);
    atomicAdd(&dep[di * 4u + s], u32(sp.dep * U.d.w * 256.0));
    atomicAdd(&wc[s], 1u);
  }
  workgroupBarrier();
  if (li < 4u) {
    let v = atomicLoad(&wc[li]);
    if (v > 0u) { atomicAdd(&counts[cur + li], v); }
  }
}
`;

export const DIFFUSE_WGSL = COMMON + /* wgsl */`
@group(0) @binding(1) var<storage, read> tin: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> tout: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> food: array<f32>;
@group(0) @binding(4) var<storage, read_write> dep: array<u32>;
@group(0) @binding(5) var<storage, read_write> counts: array<u32>;

fn at(x: i32, y: i32) -> vec4f {
  let W = i32(U.a.x); let H = i32(U.a.y);
  let xx = ((x % W) + W) % W; let yy = ((y % H) + H) % H;
  return tin[u32(yy * W + xx)];
}

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let W = i32(U.a.x); let H = i32(U.a.y);
  if (gid.x == 0u && gid.y == 0u) {
    let nxt = 4u - (U.b.x & 1u) * 4u;
    counts[nxt] = 0u; counts[nxt + 1u] = 0u; counts[nxt + 2u] = 0u; counts[nxt + 3u] = 0u;
  }
  if (i32(gid.x) >= W || i32(gid.y) >= H) { return; }
  let p = vec2f(gid.xy) + 0.5;
  let tool = U.b.z;
  let R = U.c.x;
  let strength = U.c.y;
  var q = p;
  if (tool == 3u && strength > 0.0) {   // swirl: advect the field around the brush
    let d = p - U.brush.xy;
    let l = length(d);
    if (l < R) {
      let f = 1.0 - l / R;
      let a = -0.06 * f * f * strength;
      let cs = cos(a); let sn = sin(a);
      q = U.brush.xy + vec2f(d.x * cs - d.y * sn, d.x * sn + d.y * cs) * (1.0 + 0.01 * f);
    }
  }
  let x = i32(floor(q.x)); let y = i32(floor(q.y));
  var sum = vec4f(0.0);
  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      sum += at(x + dx, y + dy);
    }
  }
  let c0 = at(x, y);
  var v = mix(c0, sum / 9.0, U.d.x);
  let idx = gid.y * u32(W) + gid.x;
  let b = idx * 4u;
  let d4 = vec4f(f32(dep[b]), f32(dep[b + 1u]), f32(dep[b + 2u]), f32(dep[b + 3u])) / 256.0;
  dep[b] = 0u; dep[b + 1u] = 0u; dep[b + 2u] = 0u; dep[b + 3u] = 0u;
  v = (v + d4) * U.c.w;
  v = min(v, vec4f(80.0));

  if (tool == 2u && strength > 0.0) {
    let sd = segDist(p, U.brush.zw, U.brush.xy);
    v *= smoothstep(R * 0.6, R * 1.1, sd.x);
  }

  var f = food[idx];
  let dens = v.x + v.y + v.z + v.w;
  if (f >= 0.0) {
    f = f * 0.9992 - f * min(dens * 0.0012, 0.03);
  } else {
    f = f * 0.993;   // a cut leaves a repellent scar that fades over a few seconds
  }
  if (tool == 2u && strength > 0.0) {
    let sdc = segDist(p, U.brush.zw, U.brush.xy);
    if (sdc.x < R * 1.4) { f = min(f, -0.8 * smoothstep(R * 1.4, R * 0.5, sdc.x)); }
  }
  if (tool == 1u && strength > 0.0) {
    let sd = segDist(p, U.brush.zw, U.brush.xy);
    if (sd.x < R) {
      let h = hash(idx * 747796405u + 2891336453u);
      let grain = select(0.3, 1.0, (h & 15u) == 0u);
      let fall = 1.0 - sd.x / R;
      f += strength * 0.35 * fall * grain;
    }
  }
  food[idx] = clamp(f, -1.0, 1.5);
  tout[idx] = v;
}
`;

export const RENDER_WGSL = COMMON + /* wgsl */`
@group(0) @binding(1) var<storage, read> trail: array<vec4f>;
@group(0) @binding(2) var<storage, read> food: array<f32>;

const C0 = vec3f(1.00, 0.52, 0.10);
const C1 = vec3f(0.08, 0.72, 1.00);
const C2 = vec3f(1.00, 0.16, 0.42);
const C3 = vec3f(0.62, 1.00, 0.22);

fn T(p: vec2i) -> vec4f {
  let W = i32(U.a.x); let H = i32(U.a.y);
  let x = clamp(p.x, 0, W - 1); let y = clamp(p.y, 0, H - 1);
  return trail[u32(y * W + x)];
}
fn shade(t: vec4f) -> vec3f {
  let m = 1.0 - exp(-t * vec4f(0.16, 0.16, 0.16, 0.2));
  return C0 * m.x + C1 * m.y + C2 * m.z + C3 * m.w;
}

@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}

@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let W = U.a.x; let H = U.a.y;
  let p = vec2i(fc.xy);
  let uv = fc.xy / vec2f(W, H);
  let rs = U.d.z;
  let t = T(p);
  var c = shade(t);

  // soft glow from the neighbourhood
  var g = vec4f(0.0);
  for (var k = 0; k < 8; k++) {
    let a = f32(k) * 0.785398 + 0.2;
    let o1 = vec2i(vec2f(cos(a), sin(a)) * 5.0 * rs);
    let o2 = vec2i(vec2f(cos(a + 0.39), sin(a + 0.39)) * 15.0 * rs);
    let o3 = vec2i(vec2f(cos(a + 0.2), sin(a + 0.2)) * 34.0 * rs);
    g += T(p + o1) * 0.5 + T(p + o2) * 0.32 + T(p + o3) * 0.18;
  }
  c += shade(g / 8.0) * 0.55;

  // wet relief lighting
  let hx = dot(T(p + vec2i(2, 0)) - T(p - vec2i(2, 0)), vec4f(1.0));
  let hy = dot(T(p + vec2i(0, 2)) - T(p - vec2i(0, 2)), vec4f(1.0));
  let n = normalize(vec3f(-hx, -hy, 14.0));
  let L = normalize(vec3f(-0.45, -0.6, 0.65));
  let hv = normalize(L + vec3f(0.0, 0.0, 1.0));
  let h = dot(t, vec4f(1.0));
  let dif = clamp(dot(n, L) * 1.25, 0.0, 1.2);
  c *= 0.45 + 0.75 * dif;
  let spec = pow(max(dot(n, hv), 0.0), 36.0);
  c += vec3f(1.0, 0.95, 0.88) * spec * (1.0 - exp(-h * 0.08)) * 0.42;

  // food
  let W_ = i32(W);
  let fi = u32(clamp(p.y, 0, i32(H) - 1) * W_ + clamp(p.x, 0, W_ - 1));
  let f = food[fi];
  c += vec3f(1.0, 0.8, 0.45) * (1.0 - exp(-max(f, 0.0) * 2.0)) * 0.7;
  c *= 1.0 + 0.6 * min(f, 0.0);

  // background + vignette
  let bg = mix(vec3f(0.010, 0.012, 0.028), vec3f(0.022, 0.012, 0.036), uv.y + 0.2 * sin(uv.x * 3.0 + U.a.z * 0.05));
  c += bg;
  let vq = (uv - 0.5) * vec2f(W / H, 1.0);
  c *= 1.0 - 0.45 * smoothstep(0.35, 1.05, length(vq));

  // tonemap (keeps hue, rolls off highlights)
  let m = max(c.r, max(c.g, c.b));
  c = c / (1.0 + 0.35 * m);
  c = pow(max(c, vec3f(0.0)), vec3f(0.92));

  // brush cursor
  let ca = U.e.x;
  if (ca > 0.001) {
    let ct = u32(U.e.y);
    var cc = vec3f(1.0, 0.92, 0.75);
    if (ct == 2u) { cc = vec3f(1.0, 0.55, 0.55); }
    if (ct == 3u) { cc = vec3f(0.6, 0.8, 1.0); }
    if (ct == 4u) {
      let s = U.b.w;
      cc = select(select(select(C3, C2, s == 2u), C1, s == 1u), C0, s == 0u) * 0.6 + 0.4;
    }
    let dd = distance(fc.xy, U.brush.xy);
    let R = U.c.x;
    let ring = smoothstep(1.6, 0.2, abs(dd - R)) * 0.55 + smoothstep(2.2, 0.0, dd) * 0.8;
    c = mix(c, cc, clamp(ring * ca, 0.0, 1.0));
  }

  // dither
  let hh = f32(hash(u32(p.x) * 1973u + u32(p.y) * 9277u + u32(U.b.x) * 26699u) & 255u) / 255.0;
  c += (hh - 0.5) / 255.0;
  return vec4f(c, 1.0);
}
`;

// Species: sensor angle (rad), sensor distance (px @1080p), turn (rad), speed (px/step),
// weights on [amber, cyan, rose, lime] trails, food attraction, deposit, wander, target share.
export const SPECIES = [
  { name: 'amber vein', sa: 0.42, sd: 13, turn: 0.32, speed: 1.25, w: [1.0, -0.45, -0.45, -0.75], food: 35, dep: 1.0, wander: 0.05, frac: 0.28 },
  { name: 'cyan lace', sa: 0.22, sd: 27, turn: 0.17, speed: 1.9, w: [-0.45, 1.0, -0.45, -0.75], food: 35, dep: 0.85, wander: 0.03, frac: 0.27 },
  { name: 'rose cells', sa: 1.05, sd: 6.5, turn: 0.75, speed: 0.95, w: [-0.45, -0.45, 1.0, -0.75], food: 35, dep: 1.25, wander: 0.1, frac: 0.28 },
  { name: 'lime hunter', sa: 0.6, sd: 19, turn: 0.4, speed: 1.6, w: [0.4, 0.4, 0.4, 0.2], food: 10, dep: 0.9, wander: 0.05, frac: 0.17 },
];
