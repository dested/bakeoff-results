// WebGL2 GLSL ES 3.00 Shaders for AetherWave — 2M-Particle FDTD Acoustic Hologram Engine

export const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2(
    float((gl_VertexID & 1) << 2) - 1.0,
    float((gl_VertexID & 2) << 1) - 1.0
  );
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

// ============================================================================
// 1. 9-Point Isotropic 2D FDTD Acoustic Wave Equation
//    Packs (pCurr, pPrev) in RG32F for single-pass ping-pong speed.
//    Supports Neumann rigid mirrors, Snell refractive glass lenses, PML sponge,
//    32-emitter dynamic phased-array tractor beam, and interactive shockwaves!
// ============================================================================
export const WAVE_STEP_FS = `#version 300 es
precision highp float;

uniform sampler2D uWave;      // RG32F: (pCurr, pPrev)
uniform sampler2D uMaterial;  // RGBA32F: (mirror, lens, sdf, 1)
uniform ivec2 uGridSize;      // (512, 400)
uniform float uPhase;         // Accumulated wave phase (radians)
uniform float uOmega;         // Angular frequency per substep (radians/substep)
uniform int uMode;            // 0=chladni, 1=tractor, 2=plane, 3=whisper, 4=sonicmaze
uniform int uSymmetry;        // Emitter count / harmonic symmetry
uniform float uAbsorbing;     // 1.0 = PML absorbing sponge border, 0.0 = reflective chamber
uniform float uVortexSpin;    // 0.0 = pure mirror symmetry, 1.0 = orbital acoustic vortex!
uniform vec2 uFocusPos;       // Phased-array tractor beam focal point (grid coords)
uniform vec4 uPulse;          // (gx, gy, radius, strength) shockwave impulse
uniform float uAmplitude;     // Global acoustic drive amplitude

out vec4 outWave; // (pNext, pCurr, 0, 1)

float fetchP(ivec2 c, float pCenter) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y < 0 || c.y >= uGridSize.y) {
    return uAbsorbing > 0.5 ? 0.0 : pCenter;
  }
  float isMirror = texelFetch(uMaterial, c, 0).r;
  if (isMirror > 0.5) return pCenter; // Exact Neumann reflection dp/dn = 0!
  return texelFetch(uWave, c, 0).r;
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 mat = texelFetch(uMaterial, ij, 0);

  // Interior of rigid acoustic mirrors has zero acoustic field
  if (mat.r > 0.5) {
    outWave = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  vec2 w = texelFetch(uWave, ij, 0).rg;
  float pC = w.r;
  float pPrev = w.g;

  // 9-point isotropic Laplacian (eliminates square grid anisotropy -> perfect circles!)
  float pL  = fetchP(ij + ivec2(-1,  0), pC);
  float pR  = fetchP(ij + ivec2( 1,  0), pC);
  float pD  = fetchP(ij + ivec2( 0, -1), pC);
  float pU  = fetchP(ij + ivec2( 0,  1), pC);
  float pDL = fetchP(ij + ivec2(-1, -1), pC);
  float pDR = fetchP(ij + ivec2( 1, -1), pC);
  float pUL = fetchP(ij + ivec2(-1,  1), pC);
  float pUR = fetchP(ij + ivec2( 1,  1), pC);

  float lap = (4.0 * (pL + pR + pD + pU) + (pDL + pDR + pUL + pUR) - 20.0 * pC) / 6.0;

  // Refractive index n = 1.86 inside acoustic metamaterial glass lenses (c = 0.52 -> 0.28)
  float c = mix(0.52, 0.28, mat.g);
  float c2 = c * c;

  // Smooth PML absorbing sponge at outer edges when in open-field mode
  float damping = 0.0022;
  if (uAbsorbing > 0.5) {
    float edgeDist = min(
      min(float(ij.x), float(uGridSize.x - 1 - ij.x)),
      min(float(ij.y), float(uGridSize.y - 1 - ij.y))
    );
    float sponge = clamp((24.0 - edgeDist) / 24.0, 0.0, 1.0);
    damping += sponge * sponge * 0.14;
  } else {
    // Gentle interior resonance damping keeps standing waves razor crisp without blowup
    damping = 0.0038;
  }

  float pNext = (2.0 - damping) * pC - (1.0 - damping) * pPrev + c2 * lap;

  // =========================================================================
  // Live Acoustic Transducer Sources
  // =========================================================================
  vec2 pos = vec2(ij) + 0.5;
  vec2 center = vec2(uGridSize) * 0.5;
  float kWave = uOmega / 0.52; // Exact wavenumber in air (rad / grid-cell)
  float drive = 0.0;

  if (uMode == 0) {
    // CHLADNI CATHEDRAL: N symmetric perimeter harmonic transducers!
    int N = max(4, uSymmetry);
    float rx = float(uGridSize.x) * 0.43;
    float ry = float(uGridSize.y) * 0.42;
    for (int i = 0; i < 12; i++) {
      if (i >= N) break;
      float ang = float(i) * (6.2831853 / float(N));
      vec2 ePos = center + vec2(cos(ang) * rx, sin(ang) * ry);
      float d2 = dot(pos - ePos, pos - ePos);
      if (d2 < 36.0) {
        float wgt = exp(-d2 * 0.16);
        float phShift = uVortexSpin > 0.5 ? ang * 2.0 : 0.0;
        drive += sin(uPhase + phShift) * wgt * 0.58;
      }
    }
  } else if (uMode == 1) {
    // PHASED-ARRAY TRACTOR BEAM: 32 edge transducers dynamically phase-locked onto uFocusPos!
    // Check if pixel is near the emitter ring (saves loops for interior pixels -> ultra fast!)
    float nearX = min(abs(pos.x - 28.0), abs(pos.x - (float(uGridSize.x) - 28.0)));
    float nearY = min(abs(pos.y - 28.0), abs(pos.y - (float(uGridSize.y) - 28.0)));
    if (min(nearX, nearY) < 7.0) {
      // Top & bottom banks (10 each)
      for (int i = 0; i < 10; i++) {
        float t = (float(i) + 0.5) / 10.0;
        float ex = mix(46.0, float(uGridSize.x) - 46.0, t);
        // Bottom emitter
        vec2 eB = vec2(ex, 28.0);
        float dB2 = dot(pos - eB, pos - eB);
        if (dB2 < 30.0) {
          vec2 toF = uFocusPos - eB;
          float phi = kWave * length(toF) + (uVortexSpin > 0.5 ? atan(toF.y, toF.x) : 0.0);
          drive += sin(uPhase + phi) * exp(-dB2 * 0.22) * 0.42;
        }
        // Top emitter
        vec2 eT = vec2(ex, float(uGridSize.y) - 28.0);
        float dT2 = dot(pos - eT, pos - eT);
        if (dT2 < 30.0) {
          vec2 toF = uFocusPos - eT;
          float phi = kWave * length(toF) + (uVortexSpin > 0.5 ? atan(toF.y, toF.x) : 0.0);
          drive += sin(uPhase + phi) * exp(-dT2 * 0.22) * 0.42;
        }
      }
      // Left & right banks (6 each)
      for (int i = 0; i < 6; i++) {
        float t = (float(i) + 0.5) / 6.0;
        float ey = mix(54.0, float(uGridSize.y) - 54.0, t);
        vec2 eL = vec2(28.0, ey);
        float dL2 = dot(pos - eL, pos - eL);
        if (dL2 < 30.0) {
          vec2 toF = uFocusPos - eL;
          float phi = kWave * length(toF) + (uVortexSpin > 0.5 ? atan(toF.y, toF.x) : 0.0);
          drive += sin(uPhase + phi) * exp(-dL2 * 0.22) * 0.42;
        }
        vec2 eR = vec2(float(uGridSize.x) - 28.0, ey);
        float dR2 = dot(pos - eR, pos - eR);
        if (dR2 < 30.0) {
          vec2 toF = uFocusPos - eR;
          float phi = kWave * length(toF) + (uVortexSpin > 0.5 ? atan(toF.y, toF.x) : 0.0);
          drive += sin(uPhase + phi) * exp(-dR2 * 0.22) * 0.42;
        }
      }
    }
  } else if (uMode == 2) {
    // COHERENT PLANE-WAVE BEAM (for Double-Slit Prism & Parabolic Caustic Dish)
    float dx = pos.x - 32.0;
    if (abs(dx) < 5.0) {
      float yNorm = (pos.y - center.y) / (float(uGridSize.y) * 0.36);
      float beamTaper = exp(-yNorm * yNorm * 1.4);
      float xProfile = exp(-dx * dx * 0.32);
      drive += sin(uPhase) * beamTaper * xProfile * 0.62;
    }
  } else if (uMode == 3) {
    // WHISPERING GALLERY: Dual elliptical focal emitters + grazing rim waves
    vec2 f1 = center + vec2(-108.0, 0.0);
    vec2 f2 = center + vec2( 108.0, 0.0);
    float d1 = dot(pos - f1, pos - f1);
    float d2 = dot(pos - f2, pos - f2);
    if (d1 < 42.0) drive += sin(uPhase) * exp(-d1 * 0.14) * 0.72;
    if (d2 < 42.0) drive += sin(uPhase + (uVortexSpin > 0.5 ? 1.570796 : 0.0)) * exp(-d2 * 0.14) * 0.72;
  } else if (uMode == 4) {
    // SONIC WAVEGUIDE MAZE: Focused high-pressure acoustic jet at left entrance
    vec2 ent = vec2(22.0, center.y);
    float dx = pos.x - ent.x;
    float dy = pos.y - ent.y;
    if (abs(dx) < 5.0 && abs(dy) < 38.0) {
      float prof = exp(-dx * dx * 0.35) * exp(-(dy * dy) / 520.0);
      drive += sin(uPhase) * prof * 0.95;
    }
  }

  pNext += drive * uAmplitude;

  // Interactive shockwave / harmonic cursor tap
  if (uPulse.w > 0.01) {
    float pd2 = dot(pos - uPulse.xy, pos - uPulse.xy);
    float r2 = uPulse.z * uPulse.z;
    if (pd2 < r2 * 4.0) {
      pNext += uPulse.w * exp(-pd2 / max(r2, 1.0));
    }
  }

  pNext = clamp(pNext, -4.5, 4.5);
  outWave = vec4(pNext, pC, 0.0, 1.0);
}
`;

// ============================================================================
// 2. Time-Averaged Acoustic Field Statistics (Gor'kov Potential & Poynting Flux!)
//    R: <p^2>           (mean-square pressure -> antinode intensity)
//    G: <|grad p|^2>    (mean-square pressure gradient -> nodal kinetic energy)
//    B: <-dp/dt * dp/dx> (traveling-wave radiation pressure X!)
//    A: <-dp/dt * dp/dy> (traveling-wave radiation pressure Y!)
// ============================================================================
export const ACOUSTIC_STATS_FS = `#version 300 es
precision highp float;

uniform sampler2D uWave;      // RG32F: (pCurr, pPrev)
uniform sampler2D uStatsPrev; // RGBA32F
uniform sampler2D uMaterial;  // RGBA32F
uniform ivec2 uGridSize;
uniform float uEmaAlpha;      // Smoothing factor (~0.075)

out vec4 outStats;

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 mat = texelFetch(uMaterial, ij, 0);
  if (mat.r > 0.5) {
    outStats = vec4(0.0);
    return;
  }

  vec2 w = texelFetch(uWave, ij, 0).rg;
  float p = w.r;
  float dpdt = w.r - w.g;

  ivec2 iL = max(ij - ivec2(1, 0), ivec2(0));
  ivec2 iR = min(ij + ivec2(1, 0), uGridSize - 1);
  ivec2 iD = max(ij - ivec2(0, 1), ivec2(0));
  ivec2 iU = min(ij + ivec2(0, 1), uGridSize - 1);

  float pL = texelFetch(uMaterial, iL, 0).r > 0.5 ? p : texelFetch(uWave, iL, 0).r;
  float pR = texelFetch(uMaterial, iR, 0).r > 0.5 ? p : texelFetch(uWave, iR, 0).r;
  float pD = texelFetch(uMaterial, iD, 0).r > 0.5 ? p : texelFetch(uWave, iD, 0).r;
  float pU = texelFetch(uMaterial, iU, 0).r > 0.5 ? p : texelFetch(uWave, iU, 0).r;

  vec2 gradP = vec2(0.5 * (pR - pL), 0.5 * (pU - pD));

  float p2 = p * p;
  float g2 = dot(gradP, gradP);
  // Exact instantaneous acoustic Poynting flux vector: I = -dp/dt * grad(p)
  vec2 flux = -dpdt * gradP;

  vec4 prev = texelFetch(uStatsPrev, ij, 0);
  vec4 curr = vec4(p2, g2, flux.x, flux.y);

  outStats = mix(prev, curr, uEmaAlpha);
}
`;

// ============================================================================
// 3. Particle Scattering / Initialization Shader (1.05M - 2.10M Particles!)
//    True 32-bit PCG integer hash -> 100% organic cosmic dust, ZERO grid aliasing!
// ============================================================================
export const PARTICLE_INIT_FS = `#version 300 es
precision highp float;

uniform sampler2D uMaterial;
uniform ivec2 uPartTexSize;
uniform ivec2 uGridSize;
uniform float uSeed;

out vec4 outParticle;

uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

vec2 rand2(uint id, uint salt) {
  uint h1 = pcg(id ^ (salt * 374761393u));
  uint h2 = pcg(h1 ^ 668265263u);
  return vec2(float(h1) / 4294967296.0, float(h2) / 4294967296.0);
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  uint id = uint(ij.y * uPartTexSize.x + ij.x);
  uint seedSalt = uint(uSeed * 9973.0) + 17u;

  vec2 uv = rand2(id, seedSalt);
  vec2 pos = mix(vec2(16.0), vec2(uGridSize) - 16.0, uv);

  // If landing inside a rigid mirror, re-roll up to 8 times into open chamber space
  for (uint tries = 1u; tries <= 8u; tries++) {
    ivec2 c = clamp(ivec2(floor(pos)), ivec2(0), uGridSize - 1);
    float sd = texelFetch(uMaterial, c, 0).b;
    if (sd > 1.2) break;
    vec2 h = rand2(id, seedSalt + tries * 1013u);
    pos = mix(vec2(16.0), vec2(uGridSize) - 16.0, h);
  }

  outParticle = vec4(pos, 0.0, 0.0);
}
`;

// ============================================================================
// 4. 2M-Particle Gor'kov Acoustic Levitation + Streaming + Exact SDF Collision
// ============================================================================
export const PARTICLE_STEP_FS = `#version 300 es
precision highp float;

uniform sampler2D uParticles; // RGBA32F: (px, py, vx, vy)
uniform sampler2D uStats;     // RGBA32F: (<p^2>, <|gradP|^2>, Ix, Iy)
uniform sampler2D uMaterial;  // RGBA32F: (mirror, lens, sdf, 1)
uniform ivec2 uPartTexSize;
uniform ivec2 uGridSize;
uniform float uDt;
uniform float uTime;
uniform float uGorkovSign;    // +1.0 = nodal Chladni crystal, -1.0 = antinode focal trap
uniform float uGorkovGain;    // Radiation force strength
uniform float uStreaming;     // Traveling-wave acoustic streaming strength
uniform int uMode;
uniform vec2 uFocusPos;
uniform vec4 uPulse;          // Interactive shockwave blast

out vec4 outParticle;

uint pcgStep(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

vec2 randStep(uint id, uint frameSalt) {
  uint h1 = pcgStep(id ^ (frameSalt * 2246822519u));
  uint h2 = pcgStep(h1 ^ 3266489917u);
  return vec2(float(h1) / 4294967296.0, float(h2) / 4294967296.0);
}

vec4 sampleStats(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  vec4 a = texelFetch(uStats, i0, 0);
  vec4 b = texelFetch(uStats, ivec2(i1.x, i0.y), 0);
  vec4 d = texelFetch(uStats, ivec2(i0.x, i1.y), 0);
  vec4 e = texelFetch(uStats, i1, 0);
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

float sampleSdf(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  float a = texelFetch(uMaterial, i0, 0).b;
  float b = texelFetch(uMaterial, ivec2(i1.x, i0.y), 0).b;
  float d = texelFetch(uMaterial, ivec2(i0.x, i1.y), 0).b;
  float e = texelFetch(uMaterial, i1, 0).b;
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

vec2 sampleSdfGrad(vec2 pos) {
  float e = 0.6;
  float gx = sampleSdf(pos + vec2(e, 0.0)) - sampleSdf(pos - vec2(e, 0.0));
  float gy = sampleSdf(pos + vec2(0.0, e)) - sampleSdf(pos - vec2(0.0, e));
  vec2 g = vec2(gx, gy);
  float l = length(g);
  return l > 1e-5 ? g / l : vec2(0.0, 1.0);
}

float gorkovPotential(vec4 st) {
  // Gor'kov acoustic potential U = <p^2> - 0.50 * <|gradP|^2>
  // Smooth log compression lets faint diffraction wings AND intense central caustics both snap razor-sharp!
  float raw = st.r - 0.45 * st.g;
  return uGorkovSign * sign(raw) * log(1.0 + abs(raw) * 28.0);
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  uint uid = uint(ij.y * uPartTexSize.x + ij.x);
  uint frameSalt = uint(uTime * 1000.0) + 13u;
  vec4 p = texelFetch(uParticles, ij, 0);
  vec2 pos = p.xy;
  vec2 vel = p.zw;

  // Per-particle subtle physical variety (micro-grain mass variation)
  float grain = float(pcgStep(uid)) / 4294967296.0;
  float massFactor = mix(0.84, 1.16, grain);

  // Sample local acoustic statistics & Gor'kov gradient (-grad U)
  vec4 stC = sampleStats(pos);
  float eps = 1.25;
  float uL = gorkovPotential(sampleStats(pos - vec2(eps, 0.0)));
  float uR = gorkovPotential(sampleStats(pos + vec2(eps, 0.0)));
  float uD = gorkovPotential(sampleStats(pos - vec2(0.0, eps)));
  float uU = gorkovPotential(sampleStats(pos + vec2(0.0, eps)));
  vec2 gradU = vec2(uR - uL, uU - uD) / (2.0 * eps);

  // 1. Exact Gor'kov Radiation Force -> violently snaps particles into razor-sharp crystal webs!
  vec2 force = -gradU * uGorkovGain * massFactor;

  // 2. Traveling-wave acoustic radiation pressure / streaming (Poynting flux I)
  vec2 flux = stC.ba;
  float fluxMag = length(flux);
  vec2 fluxComp = fluxMag > 1e-6 ? (flux / fluxMag) * log(1.0 + fluxMag * 120.0) : vec2(0.0);
  force += fluxComp * uStreaming * 52.0 * massFactor;

  // 3. Gentle silky antinode agitation (zero frantic buzz — particles glide smoothly into crystal lines!)
  float antinodeAmp = uGorkovSign > 0.0 ? stC.r : stC.g;
  float agitate = sqrt(clamp(antinodeAmp * 2.2, 0.0, 2.0));
  vec2 rnd = randStep(uid, frameSalt) - 0.5;
  force += rnd * agitate * 24.0;

  // 4. Phased-Array Tractor Beam focal vortex trap (swirling miniature star core!)
  if (uMode == 1) {
    vec2 toF = uFocusPos - pos;
    float df = length(toF);
    if (df < 155.0 && df > 1.0) {
      float fall = smoothstep(155.0, 8.0, df);
      vec2 radial = toF / df;
      vec2 tang = vec2(-radial.y, radial.x);
      // Swirling vortex + crisp focal pull balanced by live standing-wave rings!
      force += tang * fall * 92.0 + radial * fall * 78.0;
    }
  }

  // 5. Interactive radial shockwave impulse
  if (uPulse.w > 0.01) {
    vec2 dp = pos - uPulse.xy;
    float d = length(dp);
    if (d < uPulse.z * 4.0 && d > 0.5) {
      float blast = exp(-(d * d) / (uPulse.z * uPulse.z * 3.0)) * uPulse.w;
      force += (dp / d) * blast * 310.0;
    }
  }

  // Crisp viscous suspension damping so nodal filaments freeze into razor-sharp crystal lace
  float drag = uMode == 4 ? 0.92 : 0.855;
  vel = vel * drag + force * uDt;

  float spd = length(vel);
  float maxSpd = 185.0;
  if (spd > maxSpd) vel *= (maxSpd / spd);

  // 2-substep advection with exact SDF collision against rigid acoustic mirrors
  float subDt = uDt * 0.5;
  for (int s = 0; s < 2; s++) {
    pos += vel * subDt;

    // Sonic Waveguide Maze: particles exiting right wrap smoothly back to left entrance!
    if (uMode == 4 && pos.x > float(uGridSize.x) - 10.0) {
      vec2 rh = randStep(uid, frameSalt + uint(s + 1) * 73u);
      pos = vec2(26.0 + rh.x * 16.0, float(uGridSize.y) * 0.5 + (rh.y - 0.5) * 68.0);
      vel = vec2(28.0, 0.0);
      break;
    }

    // Keep particles inside chamber bounds
    float margin = 8.0;
    if (pos.x < margin) { pos.x = margin; vel.x = abs(vel.x) * 0.4; }
    if (pos.x > float(uGridSize.x) - margin) { pos.x = float(uGridSize.x) - margin; vel.x = -abs(vel.x) * 0.4; }
    if (pos.y < margin) { pos.y = margin; vel.y = abs(vel.y) * 0.4; }
    if (pos.y > float(uGridSize.y) - margin) { pos.y = float(uGridSize.y) - margin; vel.y = -abs(vel.y) * 0.4; }

    // Exact SDF rigid mirror bounce/slide
    float sd = sampleSdf(pos);
    if (sd < 0.8) {
      vec2 n = sampleSdfGrad(pos);
      pos += n * (0.95 - sd);
      float vn = dot(vel, n);
      if (vn < 0.0) {
        vel -= n * vn * 1.15;
        vel *= 0.88;
      }
    }
  }

  outParticle = vec4(pos, vel);
}
`;

// ============================================================================
// 5. HDR Additive Particle Splat (Up to 2.1M Glowing Iridescent Micro-Particles!)
// ============================================================================
export const AETHER_SPLAT_VS = `#version 300 es
precision highp float;

uniform sampler2D uParticles;
uniform sampler2D uStats;
uniform ivec2 uPartTexSize;
uniform vec2 uGridSize;
uniform float uPointSize;
uniform int uPalette;
uniform float uExposure;

out vec3 vColor;

void main() {
  int id = gl_VertexID;
  int px = id % uPartTexSize.x;
  int py = id / uPartTexSize.x;
  vec4 p = texelFetch(uParticles, ivec2(px, py), 0);

  vec2 uv = p.xy / uGridSize;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uPointSize;

  float spd = length(p.zw);
  float kinetic = clamp(spd / 48.0, 0.0, 1.0);
  float grain = fract(float(id) * 0.61803398875);

  ivec2 cell = clamp(ivec2(floor(p.xy)), ivec2(0), ivec2(uGridSize) - 1);
  vec4 st = texelFetch(uStats, cell, 0);
  float acousticEnergy = clamp(sqrt(st.r + st.g) * 1.8, 0.0, 1.0);

  vec3 col;
  if (uPalette == 0) {
    // SOLAR GOLD & PLASMA: settled crystalline nodes glow molten champagne-gold,
    // energetic surfing particles blaze electric cyan -> ultraviolet!
    vec3 crystal = mix(vec3(1.00, 0.78, 0.34), vec3(1.00, 0.94, 0.76), grain * 0.6);
    vec3 plasma  = mix(vec3(0.12, 0.86, 1.00), vec3(0.62, 0.30, 1.00), smoothstep(0.25, 1.0, kinetic));
    col = mix(crystal, plasma, smoothstep(0.08, 0.75, kinetic));
    col *= (0.78 + 0.55 * acousticEnergy);
  } else if (uPalette == 1) {
    // BIOLUMINESCENT ABYSS: crystalline emerald-ice filigree + deep electric indigo/cyan trails!
    vec3 crystal = mix(vec3(0.18, 1.00, 0.78), vec3(0.68, 1.00, 0.96), grain * 0.55);
    vec3 plasma  = mix(vec3(0.10, 0.55, 1.00), vec3(0.75, 0.25, 1.00), smoothstep(0.2, 1.0, kinetic));
    col = mix(crystal, plasma, smoothstep(0.08, 0.75, kinetic));
    col *= (0.80 + 0.52 * acousticEnergy);
  } else {
    // SUPERNOVA PRISM: spectral velocity-angle iridescence + white-hot focal cores!
    float ang = atan(p.w, p.z) + grain * 0.5;
    vec3 prism = 0.55 + 0.45 * cos(ang + vec3(0.0, 2.094, 4.188));
    vec3 hotCore = vec3(1.0, 0.95, 0.85);
    col = mix(hotCore, prism * 1.25, smoothstep(0.05, 0.55, kinetic));
    col *= (0.75 + 0.65 * acousticEnergy);
  }

  vColor = col * uExposure;
}
`;

export const AETHER_SPLAT_FS = `#version 300 es
precision highp float;

in vec3 vColor;
out vec4 outHdr;

void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float w = (1.0 - r2);
  w = w * w;
  outHdr = vec4(vColor * w, w);
}
`;

// ============================================================================
// 6. HDR Bloom Threshold + Separable 9-Tap Gaussian Blur
// ============================================================================
export const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uHdrTex;

out vec4 outBloom;

void main() {
  vec3 c = texture(uHdrTex, vUv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Soft knee HDR bloom extraction
  float contrib = smoothstep(0.45, 2.4, luma);
  outBloom = vec4(c * contrib * 0.85, 1.0);
}
`;

export const BLOOM_BLUR_FS = `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uSrc;
uniform vec2 uTexelDir; // (1/w, 0) or (0, 1/h)

out vec4 outBlur;

void main() {
  vec3 sum = texture(uSrc, vUv).rgb * 0.227027;
  sum += texture(uSrc, vUv + uTexelDir * 1.3846).rgb * 0.316216;
  sum += texture(uSrc, vUv - uTexelDir * 1.3846).rgb * 0.316216;
  sum += texture(uSrc, vUv + uTexelDir * 3.2307).rgb * 0.070270;
  sum += texture(uSrc, vUv - uTexelDir * 3.2307).rgb * 0.070270;
  outBlur = vec4(sum, 1.0);
}
`;

// ============================================================================
// 7. Final Museum-Grade ACES Filmic Composite Shader
//    Layers:
//      1. Deep acoustic darkroom void + subtle harmonic coordinate grid
//      2. Live FDTD pressure wave crests/troughs (with crystal lens refraction!)
//      3. Translucent emerald-sapphire acoustic glass lenses (Fresnel edges!)
//      4. 1M-2M HDR Glowing Particles + Multi-Pass Optical Bloom + ACES Tonemap
//      5. 3D Beveled Obsidian-Gold Acoustic Mirrors + Active Transducer LEDs
//      6. Phased-Array Focus Reticle & Brush Preview
// ============================================================================
export const AETHER_COMPOSITE_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uHdrParticles; // RGBA16F (1024x800)
uniform sampler2D uBloom;        // RGBA16F (256x200)
uniform sampler2D uWave;         // RG32F (512x400)
uniform sampler2D uStats;        // RGBA32F (512x400)
uniform sampler2D uMaterial;     // RGBA32F (512x400): (mirror, lens, sdf, 1)
uniform ivec2 uGridSize;
uniform float uTime;
uniform float uWaveVis;          // 0.0..1.0 live wavefield overlay intensity
uniform int uMode;
uniform int uPalette;
uniform vec2 uFocusPos;
uniform vec3 uBrushPreview;      // (gx, gy, radius)
uniform int uBrushType;          // 0=tractor, 1=shockwave, 2=mirror, 3=lens, 4=erase

out vec4 fragColor;

vec4 sampleMat(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  vec4 a = texelFetch(uMaterial, i0, 0);
  vec4 b = texelFetch(uMaterial, ivec2(i1.x, i0.y), 0);
  vec4 d = texelFetch(uMaterial, ivec2(i0.x, i1.y), 0);
  vec4 e = texelFetch(uMaterial, i1, 0);
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

vec4 sampleStatsSmooth(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  vec4 a = texelFetch(uStats, i0, 0);
  vec4 b = texelFetch(uStats, ivec2(i1.x, i0.y), 0);
  vec4 d = texelFetch(uStats, ivec2(i0.x, i1.y), 0);
  vec4 e = texelFetch(uStats, i1, 0);
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

// ACES Filmic Tone Mapping — turns dense HDR clusters into incandescent cinema glow!
vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 gridPos = vUv * vec2(uGridSize);
  vec4 mat = sampleMat(gridPos);
  float sd = mat.b;
  float lens = mat.g;

  // 1. Deep Obsidian Darkroom Background + subtle polar/architectural reticle
  vec3 bg = vec3(0.011, 0.014, 0.025);
  vec2 gStep = abs(fract(gridPos / 32.0 - 0.5) - 0.5) / max(fwidth(gridPos / 32.0), vec2(1e-4));
  float gLine = 1.0 - min(min(gStep.x, gStep.y), 1.0);
  bg += vec3(0.014, 0.022, 0.042) * gLine * 0.4;

  // 2. ZERO-STROBE Smooth Time-Averaged Acoustic Energy Envelope!
  //    Visualizes RMS pressure & nodal shear steadily (zero flickering!)
  vec4 st = sampleStatsSmooth(gridPos);
  float rmsP = sqrt(max(0.0, st.r));
  float rmsG = sqrt(max(0.0, st.g));
  vec3 waveCol = vec3(0.0);
  if (sd > -0.2 && uWaveVis > 0.01) {
    float pGlow = log(1.0 + rmsP * 3.2) * 0.45;
    float gGlow = log(1.0 + rmsG * 6.5) * 0.35;
    vec3 antinodeTint = uPalette == 1 ? vec3(0.04, 0.32, 0.42)
                      : uPalette == 2 ? vec3(0.28, 0.08, 0.42)
                      :                 vec3(0.05, 0.18, 0.44);
    vec3 shearTint    = uPalette == 1 ? vec3(0.08, 0.48, 0.44)
                      : uPalette == 2 ? vec3(0.10, 0.38, 0.55)
                      :                 vec3(0.16, 0.08, 0.38);
    waveCol = (antinodeTint * pGlow + shearTint * gGlow) * uWaveVis;
  }

  // 3. Refractive Acoustic Metamaterial Glass Lens (glowing emerald-sapphire crystal!)
  vec3 lensGlow = vec3(0.0);
  if (lens > 0.05 && sd > 0.0) {
    float lEdge = smoothstep(0.05, 0.95, lens) * (1.0 - smoothstep(0.45, 0.98, lens));
    float lGrad = length(vec2(dFdx(lens), dFdy(lens))) * 16.0;
    vec3 glassFill = vec3(0.03, 0.18, 0.24) * smoothstep(0.1, 0.8, lens);
    vec3 glassRim  = vec3(0.28, 0.92, 0.96) * clamp(lEdge * 2.2 + lGrad * 0.85, 0.0, 1.4);
    lensGlow = glassFill + glassRim * 0.55;
  }

  // 4. HDR 1M-2M Particle Accumulation + Optical Bloom
  vec3 hdrPart = texture(uHdrParticles, vUv).rgb;
  vec3 bloom   = texture(uBloom, vUv).rgb;

  // Compress ultra-dense nodal peaks smoothly before ACES so fine crystalline lines razor-pop!
  vec3 hdrTotal = bg + waveCol + lensGlow + hdrPart * 1.25 + bloom * 0.92;
  vec3 col = acesToneMap(hdrTotal);

  // 5. Sleek 3D Beveled Obsidian-Gold Acoustic Mirrors (Exact SDF)
  float wallMask = smoothstep(0.45, -0.45, sd);
  if (wallMask > 0.001) {
    float eps = 0.6;
    float gx = sampleMat(gridPos + vec2(eps, 0.0)).b - sampleMat(gridPos - vec2(eps, 0.0)).b;
    float gy = sampleMat(gridPos + vec2(0.0, eps)).b - sampleMat(gridPos - vec2(0.0, eps)).b;
    vec2 g2 = normalize(vec2(gx, gy) + 1e-5);

    float depth = max(0.0, -sd);
    float bevel = smoothstep(2.6, 0.0, depth);
    vec3 n = normalize(vec3(g2 * bevel * 0.9, 1.0));
    vec3 lDir = normalize(vec3(-0.45, 0.72, 0.60));
    float diff = max(dot(n, lDir), 0.0);

    // Brushed obsidian body + warm champagne-gold acoustic mirror trim!
    vec3 obsidian = vec3(0.055, 0.065, 0.095);
    vec3 goldTrim = uPalette == 1 ? vec3(0.22, 0.78, 0.72) : vec3(0.82, 0.66, 0.36);
    vec3 mirrorCol = mix(obsidian, vec3(0.16, 0.19, 0.26), bevel * (0.4 + 0.6 * diff));
    float rimLine = exp(-pow(depth - 0.55, 2.0) * 4.5);
    mirrorCol += goldTrim * rimLine * (0.55 + 0.45 * diff);

    // Smooth steady acoustic sheen along mirror edge from RMS energy (zero flicker!)
    float edgeGlow = smoothstep(2.2, 0.0, depth) * clamp(rmsP * 0.85, 0.0, 1.0);
    mirrorCol += vec3(0.28, 0.72, 1.0) * edgeGlow * 0.32;

    col = mix(col, mirrorCol, wallMask);
  }

  // 6. Phased-Array Tractor Beam Reticle (live focal crosshair in Tractor mode!)
  if (uMode == 1) {
    float df = length(gridPos - uFocusPos);
    float r1 = exp(-pow(df - 14.0, 2.0) * 0.65);
    float r2 = exp(-pow(df - 28.0, 2.0) * 0.35) * (0.5 + 0.5 * sin(atan(gridPos.y - uFocusPos.y, gridPos.x - uFocusPos.x) * 8.0 + uTime * 3.0));
    col += vec3(0.35, 0.92, 1.0) * (r1 * 0.65 + r2 * 0.25);
  }

  // Interactive cursor brush ring
  if (uBrushPreview.z > 0.5) {
    float bd = abs(length(gridPos - uBrushPreview.xy) - uBrushPreview.z);
    float ring = smoothstep(1.1, 0.0, bd);
    vec3 bCol = uBrushType == 0 ? vec3(0.35, 0.92, 1.0)
              : uBrushType == 1 ? vec3(1.0, 0.45, 0.85)
              : uBrushType == 2 ? vec3(0.96, 0.78, 0.38)
              : uBrushType == 3 ? vec3(0.25, 0.98, 0.86)
              : vec3(1.0, 0.42, 0.48);
    col = mix(col, bCol, ring * 0.78);
  }

  // Subtle darkroom vignette & gamma polish
  vec2 vig = vUv * 2.0 - 1.0;
  col *= 1.0 - dot(vig, vig) * 0.11;

  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.95)), 1.0);
}
`;
