export const COMMON_WGSL = /* wgsl */ `
struct SimUniforms {
  // (simW, simH, time, dt)
  u0: vec4<f32>,
  // (activeAgents, frameIndex, seedStart, densityComp)
  u1: vec4<f32>,
  // (prevX, prevY, currX, currY) in sim pixels
  brush0: vec4<f32>,
  // (radius, strength, toolId, seedSpecies)
  brush1: vec4<f32>,
  // (velX, velY, activeFlag, cursorVisibleFlag)
  brush2: vec4<f32>,
  // per-species trail decay
  decay: vec4<f32>,
  // per-species diffusion blend
  diffuse: vec4<f32>,
  // (foodDecay, cutHealRate, nutrientRegen, pulseAmp)
  envParams: vec4<f32>,
  // (exposure, bloomStrength, reliefStrength, fluxStrength)
  renderParams: vec4<f32>,
  // (canvasW, canvasH, dpr, filmFlag)
  viewParams: vec4<f32>,
};

struct SpeciesParam {
  // (sensorDist, sensorAngleRad, turnAngleRad, moveSpeed)
  kinematics: vec4<f32>,
  // (depositAmt, chiralBias, pulseFreq, pulseDepth)
  behavior: vec4<f32>,
  // attraction/repulsion weights to species 0..3
  affinity: vec4<f32>,
  // (foodWeight, crowdThreshold, wanderJitter, arterialBoost)
  ecology: vec4<f32>,
};

struct Agent {
  x: f32,
  y: f32,
  angle: f32,
  species: u32,
  energy: f32,
  phase: f32,
  speedMul: f32,
  state: f32,
};

fn hashU32(n_in: u32) -> u32 {
  var n = n_in;
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return n;
}

fn rand01(seed: u32) -> f32 {
  return f32(hashU32(seed)) * (1.0 / 4294967296.0);
}

// Distance and closest point from p to segment a->b
fn distToSegment(p: vec2<f32>, a: vec2<f32>, b: vec2<f32>) -> vec3<f32> {
  let ab = b - a;
  let len2 = dot(ab, ab);
  var t = 0.0;
  if (len2 > 0.0001) {
    t = clamp(dot(p - a, ab) / len2, 0.0, 1.0);
  }
  let closest = a + ab * t;
  return vec3<f32>(length(p - closest), closest.x, closest.y);
}

// Perceptual 4-species bioluminescent color synthesis (non-muddy, jewel-like)
fn evaluateSpeciesRadiance(trail: vec4<f32>) -> vec3<f32> {
  // Soft logarithmic/exponential perceptual compression per species
  let d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  let d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  let d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  let d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  // Rich 3-stop ramps: deep shadow glow -> vivid signature -> hot incandescent core
  // 0: Aurelia (Molten Amber-Gold)
  let c0 = mix(
    mix(vec3<f32>(0.24, 0.07, 0.01), vec3<f32>(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3<f32>(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  // 1: Cyanos (Electric Azure-Cyan)
  let c1 = mix(
    mix(vec3<f32>(0.01, 0.14, 0.28), vec3<f32>(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3<f32>(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  // 2: Carminia (Bioluminescent Crimson-Magenta)
  let c2 = mix(
    mix(vec3<f32>(0.22, 0.01, 0.11), vec3<f32>(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3<f32>(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  // 3: Viridis (Phosphor Emerald-Jade)
  let c3 = mix(
    mix(vec3<f32>(0.01, 0.18, 0.09), vec3<f32>(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3<f32>(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  // Competitive dominant-species weighting prevents muddy gray overlap
  let w0 = pow(d0, 1.32);
  let w1 = pow(d1, 1.32);
  let w2 = pow(d2, 1.32);
  let w3 = pow(d3, 1.32);
  let wSum = w0 + w1 + w2 + w3 + 0.0001;

  let domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  let totalRaw = d0 + d1 + d2 + d3;
  let totalAmp = 1.0 - exp(-totalRaw * 1.15);

  // At lively multi-species intersections, add a crisp pearlescent highlight
  let maxD = max(max(d0, d1), max(d2, d3));
  let overlap = max(totalRaw - maxD, 0.0);
  let junctionSpark = vec3<f32>(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}
`;

export const INIT_FIELD_WGSL = /* wgsl */ `
${COMMON_WGSL}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(2) var envOut: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let simW = u32(u.u0.x);
  let simH = u32(u.u0.y);
  if (gid.x >= simW || gid.y >= simH) {
    return;
  }
  let uv = (vec2<f32>(f32(gid.x), f32(gid.y)) + 0.5) / vec2<f32>(u.u0.x, u.u0.y);
  let seedPhase = u.u1.z * 0.013;

  // Organic scattered initial agar nutrient pools so colonies immediately sense gradients
  let aspect = u.u0.x / max(u.u0.y, 1.0);
  let p = vec2<f32>((uv.x - 0.5) * aspect, uv.y - 0.5);
  var food = 0.0;

  let n1 = sin(p.x * 8.5 + seedPhase) * cos(p.y * 9.2 - seedPhase * 0.7);
  let n2 = sin((p.x * 13.0 - p.y * 11.0) + seedPhase * 1.3);
  let spots = smoothstep(0.62, 0.96, n1 * 0.65 + n2 * 0.35);
  food = spots * 0.55;

  // Gentle nutrient pockets near center and golden-ratio points
  let dMid = length(p);
  food += exp(-dMid * dMid * 26.0) * 0.35;
  let dLeft = length(p - vec2<f32>(-0.44, -0.05));
  food += exp(-dLeft * dLeft * 36.0) * 0.30;
  let dRight = length(p - vec2<f32>(0.44, 0.06));
  food += exp(-dRight * dRight * 36.0) * 0.30;

  textureStore(trailOut, vec2<i32>(gid.xy), vec4<f32>(0.0));
  textureStore(envOut, vec2<i32>(gid.xy), vec4<f32>(food, 0.0, 0.0, 0.0));
}
`;

export const AGENT_COMPUTE_WGSL = /* wgsl */ `
${COMMON_WGSL}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<uniform> speciesParams: array<SpeciesParam, 4>;
@group(0) @binding(2) var<storage, read_write> agents: array<Agent>;
@group(0) @binding(3) var trailTex: texture_2d<f32>;
@group(0) @binding(4) var envTex: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var<storage, read_write> depositBuf: array<atomic<u32>>;

fn senseValue(
  pos: vec2<f32>,
  invSize: vec2<f32>,
  sp: u32,
  p: SpeciesParam
) -> f32 {
  let uv = clamp(pos * invSize, vec2<f32>(0.001), vec2<f32>(0.999));
  let tr = textureSampleLevel(trailTex, linearSampler, uv, 0.0);
  let ev = textureSampleLevel(envTex, linearSampler, uv, 0.0);

  var v = dot(tr, p.affinity);

  // Overcrowding dispersal: keeps veins hollow, branching & alive forever
  let selfD = tr[sp];
  if (selfD > p.ecology.y) {
    v -= (selfD - p.ecology.y) * 1.65;
  }

  // Strong nutrient chemotaxis + strict avoidance of cut scars + subtle wake attraction
  v += ev.r * p.ecology.x;
  v -= ev.g * 10.0;
  v += ev.b * 0.65;

  // Soft edge boundary steering so tendrils curve gracefully along full viewport
  let edgeMargin = 20.0;
  if (pos.x < edgeMargin) { v -= (edgeMargin - pos.x) * 0.14; }
  if (pos.x > u.u0.x - edgeMargin) { v -= (pos.x - (u.u0.x - edgeMargin)) * 0.14; }
  if (pos.y < edgeMargin) { v -= (edgeMargin - pos.y) * 0.14; }
  if (pos.y > u.u0.y - edgeMargin) { v -= (pos.y - (u.u0.y - edgeMargin)) * 0.14; }

  return v;
}

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let activeAgents = u32(u.u1.x);
  if (idx >= activeAgents) {
    return;
  }

  let simW = u.u0.x;
  let simH = u.u0.y;
  let invSize = vec2<f32>(1.0 / simW, 1.0 / simH);
  let time = u.u0.z;
  let dtScale = clamp(u.u0.w * 60.0, 0.45, 1.8);
  let frameIdx = u32(u.u1.y);
  let densityComp = u.u1.w;

  var a = agents[idx];
  let sp = a.species & 3u;
  let p = speciesParams[sp];

  let rngBase = idx * 747796405u + frameIdx * 2891336453u + 1234567u;
  let r1 = rand01(rngBase);
  let r2 = rand01(rngBase + 1013904223u);
  let r3 = rand01(rngBase + 1664525u);

  let toolId = u32(u.brush1.z + 0.5);
  let brushActive = u.brush2.z > 0.5;

  // --- Tool 3: SEED COLONY (recruit a rotating slice of matching agents directly into brush) ---
  if (brushActive && toolId == 3u) {
    let seedSpec = u32(u.brush1.w + 0.5);
    let matchesSpecies = (seedSpec == 4u) || (seedSpec == sp);
    if (matchesSpecies) {
      let seedStart = u32(u.u1.z);
      let batchSize = max(activeAgents / 95u, 4096u);
      let rel = (idx + activeAgents - (seedStart % activeAgents)) % activeAgents;
      if (rel < batchSize) {
        let segP = mix(u.brush0.xy, u.brush0.zw, r1);
        let rad = u.brush1.x * (0.14 + 0.68 * sqrt(r2));
        let ang = r3 * 6.2831853;
        a.x = clamp(segP.x + cos(ang) * rad, 8.0, simW - 8.0);
        a.y = clamp(segP.y + sin(ang) * rad, 8.0, simH - 8.0);
        // Outward/tangential inoculation angle matching species personality
        if (sp == 3u) {
          a.angle = ang + 1.48;
        } else if (sp == 2u) {
          a.angle = ang + 1.57 + (r1 - 0.5) * 0.8;
        } else {
          a.angle = ang + (r1 - 0.5) * 0.7;
        }
        a.energy = 2.15;
        a.state = 1.0;
      }
    }
  }

  // --- Direct physical forces from active brush (Cut, Swirl, Pulse, Feed) ---
  if (brushActive && toolId != 3u) {
    let pos = vec2<f32>(a.x, a.y);
    let seg = distToSegment(pos, u.brush0.xy, u.brush0.zw);
    let dist = seg.x;
    let bRad = u.brush1.x;
    if (dist < bRad * 1.45) {
      let fall = pow(clamp(1.0 - dist / (bRad * 1.45), 0.0, 1.0), 1.4);
      let away = pos - seg.yz;
      let awayDir = away / max(length(away), 0.001);

      if (toolId == 2u) {
        // CUT: sever & violently push agents perpendicular to scalpel stroke
        let push = fall * 11.0 * u.brush1.y;
        a.x += awayDir.x * push;
        a.y += awayDir.y * push;
        if (fall > 0.15) {
          a.angle = atan2(awayDir.y, awayDir.x) + (r1 - 0.5) * 0.7;
          a.state = 1.0;
        }
      } else if (toolId == 4u) {
        // SWIRL: hydrodynamic advection + tangential curl!
        let tang = vec2<f32>(-awayDir.y, awayDir.x);
        let dragV = u.brush2.xy;
        let flow = dragV * 0.65 + tang * (4.2 + length(dragV) * 0.25);
        a.x += flow.x * fall * 0.65;
        a.y += flow.y * fall * 0.65;
        if (length(flow) > 0.2 && fall > 0.12) {
          let targetAng = atan2(flow.y, flow.x);
          let diff = atan2(sin(targetAng - a.angle), cos(targetAng - a.angle));
          a.angle += diff * clamp(fall * 0.55, 0.0, 0.75);
          a.energy = min(a.energy + 0.18 * fall, 2.2);
          a.state = max(a.state, fall * 0.8);
        }
      } else if (toolId == 5u) {
        // PULSE: dramatic radial shockwave ring outward
        let shock = fall * 14.0 * u.brush1.y;
        a.x += awayDir.x * shock;
        a.y += awayDir.y * shock;
        a.angle = atan2(awayDir.y, awayDir.x) + (r2 - 0.5) * 0.55;
        a.energy = min(a.energy + 0.85 * fall, 2.5);
        a.state = 1.0;
      } else if (toolId == 1u) {
        // FEED: immediate tactile excitement & gentle attraction toward fresh nectar
        if (dist > 6.0 && fall > 0.08) {
          let toFood = -awayDir;
          let targetAng = atan2(toFood.y, toFood.x);
          let diff = atan2(sin(targetAng - a.angle), cos(targetAng - a.angle));
          a.angle += diff * fall * 0.22;
          a.energy = min(a.energy + 0.14 * fall, 2.4);
        }
      }
    }
  }

  // --- Scale sensor distance smoothly with viewport scale ---
  let resScale = simH / 1080.0;
  let sDist = p.kinematics.x * resScale * (0.88 + 0.16 * a.energy);
  let sAng = p.kinematics.y;
  let turnAng = p.kinematics.z * dtScale;

  let curPos = vec2<f32>(a.x, a.y);
  let dirC = vec2<f32>(cos(a.angle), sin(a.angle));
  let dirL = vec2<f32>(cos(a.angle + sAng), sin(a.angle + sAng));
  let dirR = vec2<f32>(cos(a.angle - sAng), sin(a.angle - sAng));

  let sC = senseValue(curPos + dirC * sDist, invSize, sp, p);
  let sL = senseValue(curPos + dirL * sDist, invSize, sp, p);
  let sR = senseValue(curPos + dirR * sDist, invSize, sp, p);

  // --- Chemotactic steering ---
  let randTurn = 0.65 + 0.7 * r1;
  var turnDelta = 0.0;

  if (sC > sL && sC > sR) {
    // Stay on track with delicate biological micro-wander
    turnDelta = (r2 - 0.5) * p.ecology.z * 0.45;
  } else if (sC < sL && sC < sR) {
    // Saddle / repulsion ahead: decisive turn
    let bias = select(-1.0, 1.0, (r3 + p.behavior.y * 2.5) > 0.5);
    turnDelta = bias * turnAng * randTurn;
  } else if (sL > sR) {
    turnDelta = turnAng * randTurn;
  } else if (sR > sL) {
    turnDelta = -turnAng * randTurn;
  } else {
    turnDelta = (r2 - 0.5) * turnAng * 0.6;
  }

  // Asymmetric chirality (gives Viridis its signature rotating spiral vortices!)
  let gradCalm = 1.0 / (1.0 + abs(sL - sR) * 1.4 + max(sC, 0.0) * 0.55);
  a.angle += turnDelta + p.behavior.y * dtScale * (0.55 + 0.85 * gradCalm);

  // Sample local environment & own vein density for metabolic speed & feeding
  let curUv = clamp(curPos * invSize, vec2<f32>(0.001), vec2<f32>(0.999));
  let hereTrail = textureSampleLevel(trailTex, linearSampler, curUv, 0.0);
  let hereEnv = textureSampleLevel(envTex, linearSampler, curUv, 0.0);

  // Nutrient feeding boosts metabolic vigor & glow
  if (hereEnv.r > 0.015) {
    a.energy = min(2.45, a.energy + hereEnv.r * 0.28 * dtScale);
    a.state = min(1.0, a.state + 0.12);
  } else {
    a.energy = mix(a.energy, 1.0, 0.018 * dtScale);
    a.state = max(0.0, a.state - 0.03 * dtScale);
  }

  // Rhythmic peristaltic wave (unmistakable living pulse on Carminia!)
  let spatialWave = (a.x * 0.011 + a.y * 0.0085) / max(resScale, 0.4);
  let waveArg = time * p.behavior.z + a.phase * 0.35 + spatialWave;
  let pulseWave = pow(0.5 + 0.5 * sin(waveArg), 2.4);
  let pulseFactor = (1.0 - p.behavior.w) + p.behavior.w * (0.28 + 1.38 * pulseWave) * u.envParams.w;

  // Arterial highway velocity boost along established self-veins
  let selfHere = hereTrail[sp];
  let arterial = 1.0 + p.ecology.w * min(selfHere, 2.2) * 0.34;

  let stepDist = p.kinematics.w * resScale * a.speedMul * pulseFactor * arterial * (0.76 + 0.32 * a.energy) * dtScale;
  var nx = a.x + cos(a.angle) * stepDist;
  var ny = a.y + sin(a.angle) * stepDist;

  // Check if destination hits a fresh user CUT barrier
  let nextUv = clamp(vec2<f32>(nx, ny) * invSize, vec2<f32>(0.001), vec2<f32>(0.999));
  let nextEnv = textureSampleLevel(envTex, linearSampler, nextUv, 0.0);
  if (nextEnv.g > 0.28) {
    // Recoil smoothly off the cauterized cut edge and pool along it!
    a.angle += 2.35 + (r1 - 0.5) * 1.4;
    nx = a.x;
    ny = a.y;
    a.state = 0.85;
  }

  // Smooth reflection at viewport edges (edge-to-edge living frame)
  let pad = 3.0;
  if (nx < pad) {
    nx = pad + (pad - nx) * 0.5;
    a.angle = 3.14159265 - a.angle + (r1 - 0.5) * 0.4;
  } else if (nx >= simW - pad) {
    nx = (simW - pad) - (nx - (simW - pad)) * 0.5;
    a.angle = 3.14159265 - a.angle + (r1 - 0.5) * 0.4;
  }
  if (ny < pad) {
    ny = pad + (pad - ny) * 0.5;
    a.angle = -a.angle + (r2 - 0.5) * 0.4;
  } else if (ny >= simH - pad) {
    ny = (simH - pad) - (ny - (simH - pad)) * 0.5;
    a.angle = -a.angle + (r2 - 0.5) * 0.4;
  }

  a.x = clamp(nx, 1.0, simW - 2.0);
  a.y = clamp(ny, 1.0, simH - 2.0);
  // Keep angle bounded to avoid precision loss over long sessions
  if (a.angle > 6.2831853) { a.angle -= 6.2831853; }
  if (a.angle < -6.2831853) { a.angle += 6.2831853; }

  agents[idx] = a;

  // --- Atomic fixed-point trail deposit ---
  let px = u32(a.x);
  let py = u32(a.y);
  let dep = p.behavior.x * (0.68 + 0.45 * a.energy + 0.25 * a.state) * (0.72 + 0.40 * pulseWave) * densityComp;
  let fixedDep = u32(clamp(dep * 256.0, 1.0, 4096.0));
  let bufIdx = (py * u32(simW) + px) * 4u + sp;
  atomicAdd(&depositBuf[bufIdx], fixedDep);
}
`;

export const DIFFUSE_COMPUTE_WGSL = /* wgsl */ `
${COMMON_WGSL}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailIn: texture_2d<f32>;
@group(0) @binding(2) var envIn: texture_2d<f32>;
@group(0) @binding(3) var trailOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var envOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var<storage, read_write> depositBuf: array<atomic<u32>>;
@group(0) @binding(6) var linearSampler: sampler;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let simW = u32(u.u0.x);
  let simH = u32(u.u0.y);
  if (gid.x >= simW || gid.y >= simH) {
    return;
  }

  let coord = vec2<i32>(i32(gid.x), i32(gid.y));
  let maxC = vec2<i32>(i32(simW) - 1, i32(simH) - 1);
  let pos = vec2<f32>(f32(gid.x) + 0.5, f32(gid.y) + 0.5);
  let invSize = vec2<f32>(1.0 / u.u0.x, 1.0 / u.u0.y);
  let time = u.u0.z;

  // Consume fresh agent deposits atomically
  let baseIdx = (gid.y * simW + gid.x) * 4u;
  let fresh = vec4<f32>(
    f32(atomicExchange(&depositBuf[baseIdx + 0u], 0u)),
    f32(atomicExchange(&depositBuf[baseIdx + 1u], 0u)),
    f32(atomicExchange(&depositBuf[baseIdx + 2u], 0u)),
    f32(atomicExchange(&depositBuf[baseIdx + 3u], 0u))
  ) * (1.0 / 256.0);

  let toolId = u32(u.brush1.z + 0.5);
  let brushActive = u.brush2.z > 0.5;

  // Swirl fluid advection directly on the slime trail field for tactile ribboning!
  var sampleUv = pos * invSize;
  var brushDist = 99999.0;
  var brushFall = 0.0;
  if (brushActive) {
    let seg = distToSegment(pos, u.brush0.xy, u.brush0.zw);
    brushDist = seg.x;
    let bRad = u.brush1.x;
    if (brushDist < bRad * 1.5) {
      brushFall = pow(clamp(1.0 - brushDist / (bRad * 1.5), 0.0, 1.0), 1.6);
      if (toolId == 4u) {
        let away = pos - seg.yz;
        let awayDir = away / max(length(away), 0.001);
        let tang = vec2<f32>(-awayDir.y, awayDir.x);
        let flow = u.brush2.xy * 0.55 + tang * 4.0;
        sampleUv = clamp((pos - flow * brushFall * 0.55) * invSize, vec2<f32>(0.0005), vec2<f32>(0.9995));
      }
    }
  }

  // Barrier-aware 3x3 Gaussian diffusion
  var origTrail = textureLoad(trailIn, coord, 0);
  if (brushActive && toolId == 4u && brushFall > 0.01) {
    origTrail = textureSampleLevel(trailIn, linearSampler, sampleUv, 0.0);
  }
  let origEnv = textureLoad(envIn, coord, 0);

  var sumTrail = vec4<f32>(0.0);
  var sumWeight = 0.0;
  var sumFood = 0.0;
  var sumExcite = 0.0;
  var sumBarrier = 0.0;

  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      let nc = clamp(coord + vec2<i32>(dx, dy), vec2<i32>(0), maxC);
      let k = select(select(1.0, 2.0, dx == 0 || dy == 0), 4.0, dx == 0 && dy == 0);
      let nEnv = textureLoad(envIn, nc, 0);
      let nTrail = textureLoad(trailIn, nc, 0);
      // Trails do not diffuse across a cauterized Cut barrier
      let passability = 1.0 - clamp(nEnv.g * 1.35, 0.0, 0.96);
      let w = k * passability;
      sumTrail += nTrail * w;
      sumWeight += w;
      sumFood += nEnv.r * k;
      sumExcite += nEnv.b * k;
      sumBarrier += nEnv.g * k;
    }
  }

  let blurTrail = sumTrail / max(sumWeight, 0.001);
  let blurFood = sumFood * (1.0 / 16.0);
  let blurExcite = sumExcite * (1.0 / 16.0);
  let blurBarrier = sumBarrier * (1.0 / 16.0);

  var nextTrail = mix(origTrail, blurTrail, u.diffuse) * u.decay + fresh;

  // Soft biological saturation so intersections gleam vibrantly without numeric blowup
  nextTrail = nextTrail / (vec4<f32>(1.0) + nextTrail * 0.055);

  // Environment fields: food (r), cut barrier (g), excitation/ripple (b), live flux (a)
  let totalFresh = fresh.x + fresh.y + fresh.z + fresh.w;
  let totalTrail = nextTrail.x + nextTrail.y + nextTrail.z + nextTrail.w;

  // Nutrient diffusion, consumption by living agents, and gentle agar micro-upwelling in empty dark zones
  var nextFood = mix(origEnv.r, blurFood, 0.22) * u.envParams.x;
  nextFood = max(0.0, nextFood - totalFresh * 0.055);

  // Organic slow-drifting agar upwelling in quiet voids keeps ecosystem endlessly alive
  if (totalTrail < 0.14 && origEnv.g < 0.05) {
    let p = pos * invSize;
    let w1 = sin(p.x * 14.0 + time * 0.17) * cos(p.y * 11.0 - time * 0.13);
    let w2 = sin((p.x * 19.0 - p.y * 16.0) - time * 0.11);
    let upwell = smoothstep(0.68, 0.98, w1 * 0.6 + w2 * 0.4);
    nextFood = min(0.75, nextFood + upwell * u.envParams.z);
  }

  // Cut barrier slowly heals over ~18 seconds
  var nextBarrier = mix(origEnv.g, blurBarrier, 0.08) * u.envParams.y;
  if (nextBarrier < 0.003) { nextBarrier = 0.0; }
  // Strong cut barrier suppresses trail directly inside the trench
  nextTrail *= (1.0 - clamp(nextBarrier * 0.82, 0.0, 0.95));

  // Excitation / glow ripple
  var nextExcite = mix(origEnv.b, blurExcite, 0.38) * 0.935;

  // Instantaneous cytoplasmic streaming flux (fast decay shows live flowing currents inside veins!)
  let nextFlux = mix(origEnv.a * 0.78, min(3.2, totalFresh * 1.65), 0.42);

  // --- Apply brush directly to environment & trail fields ---
  if (brushActive && brushDist < u.brush1.x * 1.4) {
    let bRad = u.brush1.x;
    let innerFall = pow(clamp(1.0 - brushDist / bRad, 0.0, 1.0), 1.5);
    let softNoise = 0.78 + 0.22 * sin(pos.x * 0.19 + time * 3.0) * cos(pos.y * 0.17 - time * 2.5);

    if (toolId == 1u) {
      // FEED: rich glowing agar nectar trail
      nextFood = min(3.2, nextFood + innerFall * softNoise * 0.65 * u.brush1.y);
      nextExcite = min(2.0, nextExcite + innerFall * 0.45);
    } else if (toolId == 2u) {
      // CUT: sharp immediate severance & dark cauterized scar
      let cutRad = max(bRad * 0.38, 10.0);
      let cutMask = smoothstep(cutRad, cutRad * 0.25, brushDist);
      nextBarrier = min(1.5, nextBarrier + cutMask * 1.15 * u.brush1.y);
      nextTrail *= (1.0 - cutMask * 0.96);
      nextFood *= (1.0 - cutMask * 0.7);
      // Luminous severed rim along cut edge
      let rim = smoothstep(cutRad * 1.45, cutRad * 0.9, brushDist) * (1.0 - cutMask);
      nextExcite = min(2.0, nextExcite + rim * 0.65);
    } else if (toolId == 3u) {
      // SEED: vibrant starter bloom in chosen species channel
      let seedSpec = u32(u.brush1.w + 0.5);
      let bloomAmt = innerFall * softNoise * 0.72 * u.brush1.y;
      if (seedSpec == 0u) { nextTrail.x += bloomAmt; }
      else if (seedSpec == 1u) { nextTrail.y += bloomAmt; }
      else if (seedSpec == 2u) { nextTrail.z += bloomAmt; }
      else if (seedSpec == 3u) { nextTrail.w += bloomAmt; }
      else {
        // Mixed swirling bloom: angularly separate the 4 species so they start gorgeous, not muddy!
        let ang = atan2(pos.y - u.brush0.w, pos.x - u.brush0.z) + time * 0.8;
        let q = vec4<f32>(
          max(0.0, cos(ang)),
          max(0.0, cos(ang - 1.5708)),
          max(0.0, cos(ang - 3.1416)),
          max(0.0, cos(ang - 4.7124))
        );
        nextTrail += q * bloomAmt * 1.15;
      }
      nextFood = min(2.0, nextFood + innerFall * 0.22);
      nextExcite = min(2.0, nextExcite + innerFall * 0.55);
    } else if (toolId == 4u) {
      // SWIRL: subtle fluid shimmer along vortex
      nextExcite = min(1.8, nextExcite + innerFall * 0.32);
    } else if (toolId == 5u) {
      // PULSE: luminous shockwave ring + crater
      let ringDist = abs(brushDist - bRad * 0.68);
      let ring = exp(-(ringDist * ringDist) / max(bRad * bRad * 0.035, 16.0));
      nextExcite = min(2.5, nextExcite + ring * 0.95);
      nextTrail *= (1.0 - smoothstep(bRad * 0.55, 0.0, brushDist) * 0.45);
    }
  }

  textureStore(trailOut, coord, nextTrail);
  textureStore(envOut, coord, vec4<f32>(nextFood, nextBarrier, nextExcite, nextFlux));
}
`;

export const BLOOM_EXTRACT_WGSL = /* wgsl */ `
${COMMON_WGSL}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailTex: texture_2d<f32>;
@group(0) @binding(2) var envTex: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var bloomOut: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let outDims = textureDimensions(bloomOut);
  if (gid.x >= outDims.x || gid.y >= outDims.y) {
    return;
  }
  let uv = (vec2<f32>(f32(gid.x), f32(gid.y)) + 0.5) / vec2<f32>(f32(outDims.x), f32(outDims.y));
  let texel = 1.0 / vec2<f32>(u.u0.x, u.u0.y);

  // 4-tap box downsample for silky alias-free bloom extraction
  let tr = (
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>(-texel.x, -texel.y), 0.0) +
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>( texel.x, -texel.y), 0.0) +
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>(-texel.x,  texel.y), 0.0) +
    textureSampleLevel(trailTex, linearSampler, uv + vec2<f32>( texel.x,  texel.y), 0.0)
  ) * 0.25;

  let ev = textureSampleLevel(envTex, linearSampler, uv, 0.0);

  var col = evaluateSpeciesRadiance(tr);
  // Subtle glow from nutrient nectar & interaction ripples
  col += vec3<f32>(0.55, 0.75, 0.95) * min(ev.r, 1.5) * 0.16;
  col += vec3<f32>(0.70, 0.88, 1.05) * min(ev.b, 1.5) * 0.24;

  // Soft-knee threshold so bright veins, nodes & feeding surges get lush optical halation
  let lum = dot(col, vec3<f32>(0.2126, 0.7152, 0.0722));
  let threshold = 0.26;
  let knee = 0.24;
  let soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  let contrib = max(lum - threshold, (soft * soft) / (4.0 * knee + 0.0001)) / max(lum, 0.0001);

  textureStore(bloomOut, vec2<i32>(gid.xy), vec4<f32>(col * contrib, 1.0));
}
`;

export const BLOOM_BLUR_WGSL = /* wgsl */ `
struct BlurParams {
  dir: vec2<f32>,
  stride: f32,
  _pad: f32,
};

@group(0) @binding(0) var<uniform> bp: BlurParams;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var dstTex: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let dims = textureDimensions(dstTex);
  if (gid.x >= dims.x || gid.y >= dims.y) {
    return;
  }
  let inv = 1.0 / vec2<f32>(f32(dims.x), f32(dims.y));
  let uv = (vec2<f32>(f32(gid.x), f32(gid.y)) + 0.5) * inv;
  let stepUv = bp.dir * inv * bp.stride;

  // 9-tap wide Gaussian kernel (linearly filtered taps)
  var sum = textureSampleLevel(srcTex, linearSampler, uv, 0.0).rgb * 0.204164;
  sum += textureSampleLevel(srcTex, linearSampler, uv + stepUv * 1.407333, 0.0).rgb * 0.304005;
  sum += textureSampleLevel(srcTex, linearSampler, uv - stepUv * 1.407333, 0.0).rgb * 0.304005;
  sum += textureSampleLevel(srcTex, linearSampler, uv + stepUv * 3.294215, 0.0).rgb * 0.093913;
  sum += textureSampleLevel(srcTex, linearSampler, uv - stepUv * 3.294215, 0.0).rgb * 0.093913;

  textureStore(dstTex, vec2<i32>(gid.xy), vec4<f32>(sum, 1.0));
}
`;

export const RENDER_WGSL = /* wgsl */ `
${COMMON_WGSL}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var trailTex: texture_2d<f32>;
@group(0) @binding(2) var envTex: texture_2d<f32>;
@group(0) @binding(3) var bloomTex: texture_2d<f32>;
@group(0) @binding(4) var linearSampler: sampler;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vsMain(@builtin(vertex_index) vid: u32) -> VSOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 3.0, -1.0),
    vec2<f32>(-1.0,  3.0)
  );
  let p = positions[vid];
  var out: VSOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  // Flip Y so UV (0,0) is top-left matching simulation & pointer coordinates!
  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return out;
}

fn acesFilm(x: vec3<f32>) -> vec3<f32> {
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

@fragment
fn fsMain(in: VSOut) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let simSize = u.u0.xy;
  let texel = 1.0 / simSize;
  let time = u.u0.z;

  let tr = textureSample(trailTex, linearSampler, uv);
  let ev = textureSample(envTex, linearSampler, uv);
  let bloom = textureSample(bloomTex, linearSampler, uv).rgb;

  // --- 1. Deep Dark-Field Obsidian Petri-Agar Substrate ---
  let centered = (uv - 0.5) * vec2<f32>(simSize.x / max(simSize.y, 1.0), 1.0);
  let r2 = dot(centered, centered);
  // Velvety obsidian-indigo center gently darkening to deep abyss at edges
  let bgBase = mix(vec3<f32>(0.015, 0.024, 0.044), vec3<f32>(0.005, 0.008, 0.016), clamp(r2 * 1.15, 0.0, 1.0));
  // Whisper-subtle organic agar micro-depth (zero noisy static)
  let agarWave = 0.5 + 0.5 * sin(uv.x * 18.0 + sin(uv.y * 12.0 + time * 0.08));
  var color = bgBase * (0.94 + 0.12 * agarWave);

  // --- 2. Subtle Opalescent Nutrient Nectar Pools (env.r) ---
  let food = clamp(ev.r, 0.0, 2.5);
  if (food > 0.01) {
    let shimmer = 0.88 + 0.12 * sin(uv.x * 90.0 + time * 2.2) * cos(uv.y * 85.0 - time * 1.9);
    let foodGlow = pow(smoothstep(0.02, 1.6, food), 1.15);
    // Delicate pale pearlescent-blue-gold agar droplets waiting to be eaten
    let foodCol = mix(vec3<f32>(0.07, 0.14, 0.22), vec3<f32>(0.42, 0.56, 0.68), foodGlow) * shimmer;
    color += foodCol * foodGlow * 0.42;
  }

  // --- 3. 4-Species Bioluminescent Radiance ---
  let slimeCol = evaluateSpeciesRadiance(tr);
  let heightC = dot(tr, vec4<f32>(1.0));

  // --- 4. Wet Biofilm 3D Micro-Relief & Specular Gel Sheen ---
  let trR = textureSample(trailTex, linearSampler, uv + vec2<f32>(texel.x * 1.5, 0.0));
  let trL = textureSample(trailTex, linearSampler, uv - vec2<f32>(texel.x * 1.5, 0.0));
  let trD = textureSample(trailTex, linearSampler, uv + vec2<f32>(0.0, texel.y * 1.5));
  let trU = textureSample(trailTex, linearSampler, uv - vec2<f32>(0.0, texel.y * 1.5));

  let hR = log2(1.0 + dot(trR, vec4<f32>(1.0)) * 2.5);
  let hL = log2(1.0 + dot(trL, vec4<f32>(1.0)) * 2.5);
  let hD = log2(1.0 + dot(trD, vec4<f32>(1.0)) * 2.5);
  let hU = log2(1.0 + dot(trU, vec4<f32>(1.0)) * 2.5);

  let grad = vec2<f32>(hL - hR, hU - hD);
  let reliefAmt = u.renderParams.z;
  let N = normalize(vec3<f32>(grad.x * 2.6 * reliefAmt, grad.y * 2.6 * reliefAmt, 1.0));
  let lightDir = normalize(vec3<f32>(-0.45, -0.55, 0.70));
  let viewDir = vec3<f32>(0.0, 0.0, 1.0);
  let halfVec = normalize(lightDir + viewDir);
  let spec = pow(max(dot(N, halfVec), 0.0), 26.0);
  let rim = pow(clamp(length(grad) * 1.35, 0.0, 1.0), 1.6);

  let filmPresence = smoothstep(0.03, 0.45, heightC);
  // Subtle wet dark-field glistening sheen tinted by underlying species color
  let wetSheen = (slimeCol * 0.45 + vec3<f32>(0.45, 0.52, 0.62)) * (spec * 0.48 + rim * 0.14) * filmPresence;

  // --- 5. Live Cytoplasmic Streaming Shimmer (env.a = instantaneous agent flux!) ---
  let flux = clamp(ev.a, 0.0, 3.0);
  let fluxSpark = pow(clamp(flux * 0.52, 0.0, 1.0), 1.35) * u.renderParams.w;
  // Tinted with the local vein hue + bright spark core so you see millions of tiny currents rushing through veins!
  let fluxCol = (slimeCol * 0.82 + vec3<f32>(0.22, 0.24, 0.28)) * fluxSpark * 0.58;

  color += slimeCol + wetSheen + fluxCol;

  // --- 6. Cauterized Cut Scars (env.g) ---
  let scar = clamp(ev.g, 0.0, 1.5);
  if (scar > 0.01) {
    // Deep etched trench with faint cooling violet-ember rim
    let trench = smoothstep(0.15, 0.85, scar);
    color *= (1.0 - trench * 0.88);
    let scarEdge = smoothstep(0.02, 0.28, scar) * (1.0 - smoothstep(0.32, 0.85, scar));
    color += vec3<f32>(0.42, 0.08, 0.18) * scarEdge * 0.75;
  }

  // --- 7. Excitation / Interaction Ripple Glow (env.b) ---
  let exc = clamp(ev.b, 0.0, 2.5);
  color += vec3<f32>(0.45, 0.72, 1.0) * pow(exc * 0.45, 1.4) * 0.35;

  // --- 8. Multi-Pass Optical Bloom Composite ---
  color += bloom * u.renderParams.y;

  // --- 9. Subtle Tactile Cursor / Touch Halo ---
  let showHalo = (u.brush2.w > 0.5) || (u.brush2.z > 0.5);
  if (showHalo) {
    let pixelPos = uv * simSize;
    let dCur = length(pixelPos - u.brush0.zw);
    let rad = u.brush1.x;
    let toolId = u32(u.brush1.z + 0.5);
    let ringW = select(1.4, 2.2, u.brush2.z > 0.5);
    let ring = exp(-pow((dCur - rad * 0.72) / ringW, 2.0));
    var haloCol = vec3<f32>(1.0, 0.85, 0.55); // feed
    if (toolId == 2u) { haloCol = vec3<f32>(1.0, 0.32, 0.44); }
    else if (toolId == 3u) { haloCol = vec3<f32>(0.35, 1.0, 0.65); }
    else if (toolId == 4u) { haloCol = vec3<f32>(0.25, 0.85, 1.0); }
    else if (toolId == 5u) { haloCol = vec3<f32>(0.82, 0.52, 1.0); }
    let haloAlpha = select(0.18, 0.42, u.brush2.z > 0.5);
    // In film mode, keep interaction feedback ultra-delicate & organic (barely-there fluid ripple)
    let filmScale = select(1.0, 0.38, u.viewParams.w > 0.5);
    color += haloCol * ring * haloAlpha * filmScale;
  }

  // --- 10. ACES Filmic Tone Map + Subtle Gamma Lift + Gentle Micro-Dither ---
  color *= u.renderParams.x;
  color = acesFilm(color);
  // Subtle sRGB perceptual curve
  color = pow(max(color, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.15));

  // Tiny blue-noise-like dither to prevent 8-bit banding in deep dark gradients
  let dither = (fract(sin(dot(in.pos.xy, vec2<f32>(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  color = clamp(color + dither, vec3<f32>(0.0), vec3<f32>(1.0));

  return vec4<f32>(color, 1.0);
}
`;
