import { NX, NY } from '../constants.js';

const RENDER_PARAMS_WGSL = /* wgsl */ `
struct RenderParams {
  // [0..3]
  canvasW: f32,
  canvasH: f32,
  splatRadius: f32,
  massScale: f32,
  // [4..7]
  viewMode: u32,
  timeSec: f32,
  exitGlow: f32,
  faucetGlow: f32,
  // [8..11]
  inletX0: f32,
  inletX1: f32,
  exitX0: f32,
  exitX1: f32,
  // [12..15]
  mazeY0: f32,
  mazeY1: f32,
  cursorX: f32,
  cursorY: f32,
  // [16..19]
  cursorRadius: f32,
  cursorTool: u32, // 0=hidden, 1=pour, 2=dye, 3=carve, 4=wall
  blurDirX: f32,
  blurDirY: f32,
};

const NX: f32 = ${NX}.0;
const NY: f32 = ${NY}.0;
const NXI: i32 = ${NX};
const NYI: i32 = ${NY};
`;

export const SPLAT_PARTICLES_WGSL = /* wgsl */ `
${RENDER_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> rparams: RenderParams;
@group(0) @binding(1) var<storage, read> posVel: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> pMeta: array<vec2<u32>>;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) local: vec2<f32>,
  @location(1) attrs: vec4<f32>, // mass, speedNorm, dye, foam
};

@vertex
fn vs_main(
  @builtin(vertex_index) vIdx: u32,
  @builtin(instance_index) iIdx: u32
) -> VSOut {
  var out: VSOut;
  let pv = posVel[iIdx];
  if (pv.x < 0.0) {
    out.pos = vec4<f32>(2.0, 2.0, 0.0, 1.0);
    out.local = vec2<f32>(0.0);
    out.attrs = vec4<f32>(0.0);
    return out;
  }

  var quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 1.0, -1.0),
    vec2<f32>(-1.0,  1.0),
    vec2<f32>(-1.0,  1.0),
    vec2<f32>( 1.0, -1.0),
    vec2<f32>( 1.0,  1.0)
  );
  let corner = quad[vIdx];

  let m0 = unpack2x16float(pMeta[iIdx].x); // dye, foam
  let m1 = unpack2x16float(pMeta[iIdx].y); // age, smoothSpeed
  let instSpd = length(pv.zw);
  let speedBlend = mix(m1.y, instSpd, 0.35);
  let speedNorm = clamp(speedBlend / 96.0, 0.0, 1.4);

  // Subtle radius boost for fast airborne droplets so mist sparkles cleanly
  let rad = rparams.splatRadius * (1.0 + 0.12 * m0.y);
  let gx = pv.x + corner.x * rad;
  let gy = pv.y + corner.y * rad;

  // Grid space (0..NX, 0..NY top-down) -> NDC (-1..1, +1..-1)
  let ndcX = (gx / NX) * 2.0 - 1.0;
  let ndcY = 1.0 - (gy / NY) * 2.0;

  out.pos = vec4<f32>(ndcX, ndcY, 0.0, 1.0);
  out.local = corner;
  out.attrs = vec4<f32>(rparams.massScale, speedNorm, m0.x, m0.y);
  return out;
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  let r2 = dot(in.local, in.local);
  if (r2 >= 1.0) { discard; }
  // Smooth cubic radial kernel (C1 continuous at r=1, crisp peak at center)
  let t = 1.0 - r2;
  let w = t * t * in.attrs.x;
  return vec4<f32>(
    w,
    w * in.attrs.y,
    w * in.attrs.z,
    w * in.attrs.w
  );
}
`;

export const BLUR_FIELD_WGSL = /* wgsl */ `
${RENDER_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> rparams: RenderParams;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var srcSamp: sampler;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vIdx: u32) -> VSOut {
  var p = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 3.0, -1.0),
    vec2<f32>(-1.0,  3.0)
  );
  let xy = p[vIdx];
  var out: VSOut;
  out.pos = vec4<f32>(xy, 0.0, 1.0);
  out.uv = vec2<f32>(xy.x * 0.5 + 0.5, 0.5 - xy.y * 0.5);
  return out;
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  let dims = vec2<f32>(textureDimensions(srcTex));
  let stepUv = vec2<f32>(rparams.blurDirX, rparams.blurDirY) / dims;

  // 7-tap Gaussian filter (smooth liquid curvature without washing out thin waterfalls)
  let c0 = textureSample(srcTex, srcSamp, in.uv);
  let c1 = textureSample(srcTex, srcSamp, in.uv + stepUv * 1.0) + textureSample(srcTex, srcSamp, in.uv - stepUv * 1.0);
  let c2 = textureSample(srcTex, srcSamp, in.uv + stepUv * 2.0) + textureSample(srcTex, srcSamp, in.uv - stepUv * 2.0);
  let c3 = textureSample(srcTex, srcSamp, in.uv + stepUv * 3.0) + textureSample(srcTex, srcSamp, in.uv - stepUv * 3.0);

  return c0 * 0.265 + c1 * 0.215 + c2 * 0.112 + c3 * 0.0405;
}
`;

export const COMPOSITE_WGSL = /* wgsl */ `
${RENDER_PARAMS_WGSL}

@group(0) @binding(0) var<uniform> rparams: RenderParams;
@group(0) @binding(1) var rawSplatTex: texture_2d<f32>;
@group(0) @binding(2) var smoothSplatTex: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;
@group(0) @binding(4) var<storage, read> wallSdf: array<f32>;
@group(0) @binding(5) var<storage, read> gridField: array<vec4<f32>>;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vIdx: u32) -> VSOut {
  var p = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 3.0, -1.0),
    vec2<f32>(-1.0,  3.0)
  );
  let xy = p[vIdx];
  var out: VSOut;
  out.pos = vec4<f32>(xy, 0.0, 1.0);
  out.uv = vec2<f32>(xy.x * 0.5 + 0.5, 0.5 - xy.y * 0.5);
  return out;
}

fn sampleSdfGrid(g: vec2<f32>) -> f32 {
  let x = clamp(g.x - 0.5, 0.0, f32(NXI - 2));
  let y = clamp(g.y - 0.5, 0.0, f32(NYI - 2));
  let x0 = i32(floor(x));
  let y0 = i32(floor(y));
  let fx = x - f32(x0);
  let fy = y - f32(y0);
  let i00 = y0 * NXI + x0;
  return mix(
    mix(wallSdf[i00], wallSdf[i00 + 1], fx),
    mix(wallSdf[i00 + NXI], wallSdf[i00 + NXI + 1], fx),
    fy
  );
}

fn sampleGridField(g: vec2<f32>) -> vec4<f32> {
  let x = clamp(g.x - 0.5, 0.0, f32(NXI - 2));
  let y = clamp(g.y - 0.5, 0.0, f32(NYI - 2));
  let x0 = i32(floor(x));
  let y0 = i32(floor(y));
  let fx = x - f32(x0);
  let fy = y - f32(y0);
  let i00 = y0 * NXI + x0;
  return mix(
    mix(gridField[i00], gridField[i00 + 1], fx),
    mix(gridField[i00 + NXI], gridField[i00 + NXI + 1], fx),
    fy
  );
}

fn hash21(p: vec2<f32>) -> f32 {
  let h = dot(p, vec2<f32>(127.1, 311.7));
  return fract(sin(h) * 43758.5453);
}

fn valueNoise(p: vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2<f32>(1.0, 0.0)), u.x),
    mix(hash21(i + vec2<f32>(0.0, 1.0)), hash21(i + vec2<f32>(1.0, 1.0)), u.x),
    u.y
  );
}

// Perceptual Turbo-inspired scientific pressure colormap
fn pressurePalette(t_in: f32) -> vec3<f32> {
  let t = clamp(t_in, 0.0, 1.0);
  let c0 = vec3<f32>(0.04, 0.09, 0.24);
  let c1 = vec3<f32>(0.05, 0.44, 0.68);
  let c2 = vec3<f32>(0.12, 0.80, 0.66);
  let c3 = vec3<f32>(0.96, 0.78, 0.18);
  let c4 = vec3<f32>(0.98, 0.28, 0.18);
  let c5 = vec3<f32>(1.00, 0.96, 0.90);
  if (t < 0.22) { return mix(c0, c1, t / 0.22); }
  if (t < 0.44) { return mix(c1, c2, (t - 0.22) / 0.22); }
  if (t < 0.66) { return mix(c2, c3, (t - 0.44) / 0.22); }
  if (t < 0.86) { return mix(c3, c4, (t - 0.66) / 0.20); }
  return mix(c4, c5, (t - 0.86) / 0.14);
}

// Architectural machined dark-slate tank floor (refracted visibly behind water!)
fn sampleTankFloor(g: vec2<f32>, darkMode: bool) -> vec3<f32> {
  let uv = g / vec2<f32>(NX, NY);
  let centerDist = length((uv - vec2<f32>(0.5, 0.48)) * vec2<f32>(1.25, 1.0));
  let spotlight = exp(-centerDist * centerDist * 1.45);

  var base = select(
    mix(vec3<f32>(0.032, 0.048, 0.072), vec3<f32>(0.068, 0.098, 0.138), spotlight),
    mix(vec3<f32>(0.012, 0.018, 0.030), vec3<f32>(0.025, 0.038, 0.058), spotlight),
    darkMode
  );

  // Subtle CNC-milled precision backplate grid (makes optical water refraction unmistakable!)
  let minor = abs(fract(g * 0.25) - 0.5);
  let major = abs(fract(g * 0.0625) - 0.5);
  let minorLine = smoothstep(0.45, 0.495, max(minor.x, minor.y));
  let majorLine = smoothstep(0.465, 0.498, max(major.x, major.y));
  let microTex = (valueNoise(g * 0.85) - 0.5) * 0.014;

  let gridAlpha = select(1.0, 0.45, darkMode);
  base += vec3<f32>(0.020, 0.032, 0.048) * minorLine * 0.35 * gridAlpha;
  base += vec3<f32>(0.038, 0.062, 0.090) * majorLine * 0.65 * gridAlpha;
  base += vec3<f32>(microTex);
  return base;
}

@fragment
fn fs_main(in: VSOut) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let g = vec2<f32>(uv.x * NX, uv.y * NY);
  let sdf = sampleSdfGrid(g);

  // Directional soft shadow cast by 3D walls onto the tank floor & water
  let shadowOffset = vec2<f32>(-2.2, -2.6);
  let sdfShadow = sampleSdfGrid(g + shadowOffset);
  let shadowMask = smoothstep(-0.6, 2.4, sdfShadow);
  let wallShadowFactor = mix(0.56, 1.0, shadowMask);

  // Sample both smooth surface field and crisp raw particle splat field
  let dims = vec2<f32>(textureDimensions(smoothSplatTex));
  let texel = 1.0 / dims;
  let sm = textureSample(smoothSplatTex, linSamp, uv);
  let raw = textureSample(rawSplatTex, linSamp, uv);

  // Neighbor samples for silky surface normals & caustic curvature
  let smL = textureSample(smoothSplatTex, linSamp, uv - vec2<f32>(texel.x * 1.4, 0.0)).r;
  let smR = textureSample(smoothSplatTex, linSamp, uv + vec2<f32>(texel.x * 1.4, 0.0)).r;
  let smT = textureSample(smoothSplatTex, linSamp, uv - vec2<f32>(0.0, texel.y * 1.4)).r;
  let smB = textureSample(smoothSplatTex, linSamp, uv + vec2<f32>(0.0, texel.y * 1.4)).r;

  let gf = sampleGridField(g); // u_c, v_c, pressure, fluidMask
  let darkMode = (rparams.viewMode == 1u || rparams.viewMode == 3u);
  let floorCol = sampleTankFloor(g, darkMode) * wallShadowFactor;

  // Normalized fluid attributes
  let tau = sm.r;
  let rawTau = raw.r;
  let safeTau = max(tau, 0.001);
  let safeRaw = max(rawTau, 0.001);
  let avgSpd = clamp(mix(sm.g / safeTau, raw.g / safeRaw, 0.35), 0.0, 1.4);
  let avgDye = clamp(mix(sm.b / safeTau, raw.b / safeRaw, 0.45), 0.0, 1.0);
  let avgFoam = clamp(mix(sm.a / safeTau, raw.a / safeRaw, 0.60), 0.0, 1.2);
  let gridSpd = clamp(length(gf.xy) / 76.0, 0.0, 1.3);
  let flowEnergy = clamp(max(avgSpd, gridSpd * 0.85), 0.0, 1.35);

  var col = floorCol;

  // Fluid surface alpha: continuous liquid + sharp flying micro-droplets!
  let bulkAlpha = smoothstep(0.14, 0.48, tau);
  let dropAlpha = smoothstep(0.08, 0.28, rawTau) * 0.92;
  let fluidAlpha = clamp(max(bulkAlpha, dropAlpha), 0.0, 1.0);

  if (rparams.viewMode == 0u) {
    // =========================================================================
    // MODE 0: CRYSTAL WATER — Beer-Lambert Optics, Refraction, Caustics, Foam
    // =========================================================================
    if (fluidAlpha > 0.002) {
      // Surface normal from smoothed height gradient + velocity-advected micro-ripples
      let flowOff = gf.xy * 0.018 * rparams.timeSec;
      let rip1 = valueNoise(g * 0.42 - flowOff + vec2<f32>(0.0, rparams.timeSec * 0.8));
      let rip2 = valueNoise(g * 0.88 - flowOff * 1.4 - vec2<f32>(rparams.timeSec * 0.6, 0.0));
      let ripAmp = 0.045 + 0.14 * flowEnergy;
      let dx = (smR - smL) * 2.1 + (rip1 - 0.5) * ripAmp;
      let dy = (smB - smT) * 2.1 + (rip2 - 0.5) * ripAmp;
      let N = normalize(vec3<f32>(-dx, -dy, 0.34));

      // Optical background refraction via surface normal
      let refractedFloor = sampleTankFloor(g - N.xy * 5.2, false) * wallShadowFactor;

      // Underwater caustic light webs (wave curvature + advected interference)
      let curv = max(0.0, 4.0 * tau - (smL + smR + smT + smB));
      let cWave = pow(clamp(0.5 + 0.5 * sin(g.x * 0.52 - flowOff.x * 3.0 + rip1 * 5.2) *
                            cos(g.y * 0.52 - flowOff.y * 3.0 + rip2 * 5.2), 0.0, 1.0), 4.0);
      let caustics = (curv * 1.8 + cWave * (0.28 + 0.55 * flowEnergy)) * smoothstep(0.15, 0.7, tau);

      // Beer-Lambert depth absorption:
      // Stagnant dead ends -> deep calm jewel sapphire;
      // Active solution current -> luminous aerated cerulean/aquamarine rapids!
      let depth = clamp(tau * 1.35, 0.0, 3.0);
      let absorb = exp(-depth * vec3<f32>(1.45, 0.58, 0.24));
      let deepSapphire = vec3<f32>(0.012, 0.095, 0.245);
      let liveAqua = vec3<f32>(0.025, 0.56, 0.84);
      let rapidCyan = vec3<f32>(0.22, 0.90, 1.0);

      let flowMix = smoothstep(0.08, 0.52, flowEnergy);
      let rapidMix = smoothstep(0.42, 1.02, flowEnergy);
      var waterBody = mix(deepSapphire, liveAqua, flowMix);
      waterBody = mix(waterBody, rapidCyan, rapidMix * 0.78);

      // Subtle animated directional flow shimmer inside active rivers
      let spdLen = length(gf.xy);
      if (spdLen > 3.0) {
        let dir = gf.xy / spdLen;
        let perp = vec2<f32>(-dir.y, dir.x);
        let along = dot(g, dir) * 0.16 - rparams.timeSec * (2.0 + flowEnergy * 4.5);
        let across = dot(g, perp) * 0.55;
        let streak = pow(max(0.0, sin(across + valueNoise(g * 0.12) * 3.2)), 4.0) *
                     (0.5 + 0.5 * sin(along));
        waterBody += vec3<f32>(0.18, 0.56, 0.72) * streak * flowMix * 0.48;
      }

      // Bioluminescent Fluorescein Tracer Dye (vibrant emerald-aqua with electric chartreuse glow!)
      if (avgDye > 0.01) {
        let dyeCol = mix(vec3<f32>(0.02, 0.96, 0.68), vec3<f32>(0.42, 1.0, 0.28), smoothstep(0.45, 0.98, avgDye));
        waterBody = mix(waterBody, dyeCol, clamp(avgDye * 1.18, 0.0, 0.94));
      }

      // Combine refracted floor through Beer-Lambert absorption + scattered water body + caustics
      var liquidCol = mix(waterBody, refractedFloor * vec3<f32>(0.78, 0.95, 1.04) + waterBody * 0.42, absorb * 0.55);
      liquidCol += vec3<f32>(0.22, 0.72, 0.92) * caustics * (0.28 + 0.35 * flowMix);
      liquidCol += vec3<f32>(0.08, 0.95, 0.58) * avgDye * 0.42;

      // Whitewater foam & aerated splashes (keep vibrant dye visible through thin foam!)
      let foamNoise = valueNoise(g * 1.35 - flowOff * 1.5);
      let foamEdge = smoothstep(0.55, 0.16, tau) * smoothstep(0.10, 0.25, rawTau) * 0.32;
      let foamMask = clamp((avgFoam * 0.92 + foamEdge) * (0.68 + 0.55 * foamNoise) - 0.16, 0.0, 1.0);
      let foamTint = mix(vec3<f32>(0.91, 0.97, 1.0), vec3<f32>(0.72, 1.0, 0.88), avgDye * 0.75);
      liquidCol = mix(liquidCol, foamTint, foamMask * (0.82 - 0.35 * avgDye));

      // Twin-light Blinn-Phong glossy specular glints + Fresnel sky reflection
      let V = vec3<f32>(0.0, 0.0, 1.0);
      let L1 = normalize(vec3<f32>(-0.46, -0.68, 0.57));
      let L2 = normalize(vec3<f32>(0.58, -0.32, 0.75));
      let H1 = normalize(L1 + V);
      let H2 = normalize(L2 + V);
      let spec1 = pow(max(dot(N, H1), 0.0), 84.0) * 1.25;
      let spec2 = pow(max(dot(N, H2), 0.0), 28.0) * 0.34;
      let fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);

      liquidCol += vec3<f32>(0.88, 0.97, 1.0) * spec1;
      liquidCol += vec3<f32>(0.42, 0.78, 0.98) * (spec2 + fresnel * 0.42);

      // Wet contact meniscus against slate walls
      let wallAO = smoothstep(0.0, 2.2, sdf);
      let wetRim = exp(-abs(sdf - 0.55) * 2.8) * (0.18 + 0.25 * flowMix);
      liquidCol *= mix(0.76, 1.0, wallAO);
      liquidCol += vec3<f32>(0.24, 0.65, 0.88) * wetRim;

      // Subtle sub-pixel particle sparkle shimmer (gives unmistakable tactile feel of millions of particles!)
      let sparkle = clamp((rawTau - tau) * 1.6, 0.0, 0.45);
      liquidCol += vec3<f32>(0.45, 0.86, 1.0) * sparkle * (0.25 + 0.65 * flowEnergy);

      col = mix(floorCol, liquidCol, fluidAlpha);
    }
  } else if (rparams.viewMode == 1u) {
    // =========================================================================
    // MODE 1: BIOLUMINESCENT FLUORESCEIN DYE — Pure Solution-Channel Contrast
    // =========================================================================
    if (fluidAlpha > 0.002) {
      let N = normalize(vec3<f32>(-(smR - smL) * 2.2, -(smB - smT) * 2.2, 0.35));
      let stagnant = vec3<f32>(0.018, 0.025, 0.11);
      let activeCyan = vec3<f32>(0.02, 0.76, 0.98);
      let rapidGlow = vec3<f32>(0.28, 1.0, 0.96);
      let dyeNeon = mix(vec3<f32>(0.04, 1.0, 0.62), vec3<f32>(0.48, 1.0, 0.22), smoothstep(0.45, 0.98, avgDye));

      let flowMix = smoothstep(0.07, 0.48, flowEnergy);
      var bioCol = mix(stagnant, activeCyan, flowMix);
      bioCol = mix(bioCol, rapidGlow, smoothstep(0.42, 1.02, flowEnergy) * 0.78);
      bioCol = mix(bioCol, dyeNeon, clamp(avgDye * 1.25, 0.0, 0.96));

      let spec = pow(max(dot(N, normalize(vec3<f32>(-0.4, -0.65, 1.5))), 0.0), 64.0);
      bioCol += vec3<f32>(0.45, 1.0, 0.88) * (spec * 0.65 + avgFoam * (0.38 - 0.2 * avgDye));
      bioCol *= mix(0.65, 1.05, smoothstep(0.0, 2.0, sdf));

      col = mix(floorCol, bioCol, fluidAlpha);
    }
  } else if (rparams.viewMode == 2u) {
    // =========================================================================
    // MODE 2: HYDROSTATIC PRESSURE — Real-Time Multigrid Pascal Field + Streamlines
    // =========================================================================
    if (fluidAlpha > 0.002) {
      // Normalize pressure perceptually (log-compressed so both upper U-bends and deep basins read cleanly!)
      let pNorm = log2(1.0 + gf.z * 0.018) / 5.4;
      var pCol = pressurePalette(pNorm);

      // Animated crisp velocity-aligned streamline chevrons
      let spdLen = length(gf.xy);
      if (spdLen > 1.8) {
        let dir = gf.xy / spdLen;
        let perp = vec2<f32>(-dir.y, dir.x);
        let along = dot(g, dir) * 0.24 - rparams.timeSec * (2.5 + clamp(spdLen * 0.08, 0.0, 5.0));
        let across = dot(g, perp) * 0.48;
        let line = smoothstep(0.65, 0.95, sin(across)) * smoothstep(0.15, 0.85, sin(along));
        pCol = mix(pCol, vec3<f32>(1.0, 1.0, 1.0), line * clamp(spdLen / 35.0, 0.0, 0.78));
      }
      pCol *= mix(0.75, 1.0, smoothstep(0.0, 1.8, sdf));
      col = mix(floorCol, pCol, fluidAlpha * 0.96);
    }
  } else {
    // =========================================================================
    // MODE 3: RAW PARTICLE CLOUD — Unfiltered Million-Particle Inspector
    // =========================================================================
    let pAlpha = clamp(rawTau * 1.65, 0.0, 1.0);
    if (pAlpha > 0.002) {
      let spd = clamp(raw.g / safeRaw, 0.0, 1.3);
      let dye = clamp(raw.b / safeRaw, 0.0, 1.0);
      let foam = clamp(raw.a / safeRaw, 0.0, 1.0);
      var dotCol = mix(vec3<f32>(0.08, 0.30, 0.78), vec3<f32>(0.10, 0.90, 1.0), smoothstep(0.05, 0.50, spd));
      dotCol = mix(dotCol, vec3<f32>(1.0, 0.78, 0.25), smoothstep(0.55, 1.15, spd));
      dotCol = mix(dotCol, vec3<f32>(0.25, 1.0, 0.65), dye * 0.85);
      dotCol = mix(dotCol, vec3<f32>(1.0, 1.0, 1.0), clamp(foam * 0.65 + smoothstep(1.1, 2.2, rawTau) * 0.25, 0.0, 0.8));
      col = floorCol + dotCol * pAlpha * 0.95;
    }
  }

  // ===========================================================================
  // LAYER C: 3D ARCHITECTURAL CHAMFERED BASALT/SLATE MAZE WALLS (Exact SDF!)
  // ===========================================================================
  let wallMask = smoothstep(0.22, -0.22, sdf);
  if (wallMask > 0.001) {
    let eps = 0.55;
    let gx = sampleSdfGrid(g + vec2<f32>(eps, 0.0)) - sampleSdfGrid(g - vec2<f32>(eps, 0.0));
    let gy = sampleSdfGrid(g + vec2<f32>(0.0, eps)) - sampleSdfGrid(g - vec2<f32>(0.0, eps));
    let gLen = max(length(vec2<f32>(gx, gy)), 1e-4);
    let wallGrad = vec2<f32>(gx, gy) / gLen; // points outward toward fluid

    let depth = max(0.0, -sdf);
    let bevelW = 1.65;
    let onBevel = 1.0 - smoothstep(bevelW * 0.55, bevelW, depth);

    // 3D surface normal: tilted 45° on outer chamfer, flat on machined top face
    let wN = normalize(vec3<f32>(wallGrad.x * onBevel * 0.85, wallGrad.y * onBevel * 0.85, 0.75 + (1.0 - onBevel) * 0.45));
    let keyL = normalize(vec3<f32>(-0.55, -0.72, 0.42));
    let rimL = normalize(vec3<f32>(0.65, 0.45, 0.60));
    let diff = max(dot(wN, keyL), 0.0);
    let rim = max(dot(wN, rimL), 0.0);
    let wSpec = pow(max(dot(wN, normalize(keyL + vec3<f32>(0.0, 0.0, 1.0))), 0.0), 32.0);

    // Subtle machined slate micro-grain
    let grain = (valueNoise(g * 1.4) - 0.5) * 0.028;
    let slateBase = vec3<f32>(0.115, 0.145, 0.190) + vec3<f32>(grain);
    let bevelHighlight = vec3<f32>(0.24, 0.31, 0.40);
    var wallCol = slateBase * (0.58 + 0.72 * diff) + bevelHighlight * (wSpec * 0.65 + rim * 0.14);

    // Crisp recessed inner groove along wall centerline
    let seam = exp(-abs(depth - bevelW) * 4.5);
    wallCol *= (1.0 - seam * 0.24);

    // Subtle wet cyan bounce light on chamfer edges when water touches this wall!
    let wetBounce = smoothstep(0.05, 0.45, tau) * onBevel;
    wallCol += vec3<f32>(0.05, 0.24, 0.36) * wetBounce;

    col = mix(col, wallCol, wallMask);
  }

  // ===========================================================================
  // LAYER D: BRASS INLET SPILLWAY NOZZLE & ILLUMINATED EXIT GATE
  // ===========================================================================
  // Top inlet manifold glow right above inlet opening
  if (g.y < rparams.mazeY0 + 2.0 && g.x > rparams.inletX0 - 6.0 && g.x < rparams.inletX1 + 6.0) {
    let inBar = smoothstep(3.5, 0.8, abs(g.y - 1.2)) *
                smoothstep(rparams.inletX0 - 4.0, rparams.inletX0, g.x) *
                smoothstep(rparams.inletX1 + 4.0, rparams.inletX1, g.x);
    let nozzleGlow = vec3<f32>(0.22, 0.82, 1.0) * (0.22 + 0.65 * rparams.faucetGlow);
    col += nozzleGlow * inBar * 0.55;
  }

  // Bottom exit spillway gate indicator (transitions from cool steel to luminous emerald-aqua on breakthrough!)
  if (g.y > rparams.mazeY1 - 6.0 && g.x > rparams.exitX0 - 10.0 && g.x < rparams.exitX1 + 10.0) {
    let distL = abs(g.x - (rparams.exitX0 - 1.2));
    let distR = abs(g.x - (rparams.exitX1 + 1.2));
    let cheekGlow = (exp(-distL * 0.9) + exp(-distR * 0.9)) * smoothstep(rparams.mazeY1 - 5.0, rparams.mazeY1 + 2.0, g.y);
    let idleCol = vec3<f32>(0.18, 0.45, 0.65);
    let solvedCol = vec3<f32>(0.15, 1.0, 0.72);
    let pulse = 0.82 + 0.18 * sin(rparams.timeSec * 4.5);
    let gateCol = mix(idleCol, solvedCol, rparams.exitGlow) * (0.45 + 0.95 * rparams.exitGlow * pulse);
    col += gateCol * cheekGlow * 0.72;
  }

  // ===========================================================================
  // LAYER E: INTERACTIVE CURSOR BRUSH RETICLE
  // ===========================================================================
  if (rparams.cursorTool > 0u) {
    let dCur = length(g - vec2<f32>(rparams.cursorX, rparams.cursorY));
    let ring = exp(-abs(dCur - rparams.cursorRadius) * 2.2);
    let dotC = exp(-dCur * 1.8) * 0.45;
    var ringCol = vec3<f32>(0.35, 0.88, 1.0); // pour
    if (rparams.cursorTool == 2u) { ringCol = vec3<f32>(0.25, 1.0, 0.72); } // dye
    else if (rparams.cursorTool == 3u) { ringCol = vec3<f32>(1.0, 0.62, 0.28); } // carve
    else if (rparams.cursorTool == 4u) { ringCol = vec3<f32>(0.85, 0.90, 0.98); } // wall
    col = mix(col, ringCol, clamp((ring * 0.85 + dotC), 0.0, 0.9));
  }

  // Filmic ACES-like gentle tone curve & gamma polish
  col = max(col, vec3<f32>(0.0));
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  return vec4<f32>(clamp(col, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
}
`;
