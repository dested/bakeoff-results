// WebGL2 GLSL ES 3.00 Shaders for Million-Particle GPU FLIP Fluid Maze Solver

export const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  // Fullscreen triangle (3 vertices, no VBO needed)
  vec2 pos = vec2(
    float((gl_VertexID & 1) << 2) - 1.0,
    float((gl_VertexID & 2) << 1) - 1.0
  );
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

// ============================================================================
// 1. P2G (Particle -> MAC Grid) Splat Shader (gl.POINTS, gl_PointSize = 3.0)
// Scatters up to 2M+ particles onto MAC u-faces, v-faces, and cell-centered density
// in a single pass using additive blending onto RGBA16F MRT attachments.
// ============================================================================
export const P2G_VS = `#version 300 es
precision highp float;

uniform sampler2D uParticles; // RGBA32F: (px, py, vx, vy)
uniform ivec2 uPartTexSize;
uniform vec2 uVelGridSize;    // (W+1, H+1)

out vec2 vPos;
out vec2 vVel;
out float vActive;

void main() {
  int id = gl_VertexID;
  int pxIdx = id % uPartTexSize.x;
  int pyIdx = id / uPartTexSize.x;
  vec4 p = texelFetch(uParticles, ivec2(pxIdx, pyIdx), 0);

  if (p.x < -10.0) {
    vActive = 0.0;
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }

  vActive = 1.0;
  vPos = p.xy;
  vVel = p.zw;

  vec2 cell = floor(p.xy);
  vec2 ndc = ((cell + 0.5) / uVelGridSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 3.0;
}
`;

export const P2G_FS = `#version 300 es
precision highp float;

in vec2 vPos;
in vec2 vVel;
in float vActive;

layout(location = 0) out vec4 outVelAccum;  // (uSum, uWeight, vSum, vWeight)
layout(location = 1) out vec4 outDensity;   // (density, speedSum, 0, 1)

void main() {
  if (vActive < 0.5) discard;

  vec2 idx = floor(gl_FragCoord.xy);

  // MAC u-face at (ix, iy + 0.5)
  float wu = max(0.0, 1.0 - abs(vPos.x - idx.x))
           * max(0.0, 1.0 - abs(vPos.y - (idx.y + 0.5)));

  // MAC v-face at (ix + 0.5, iy)
  float wv = max(0.0, 1.0 - abs(vPos.x - (idx.x + 0.5)))
           * max(0.0, 1.0 - abs(vPos.y - idx.y));

  // Cell center at (ix + 0.5, iy + 0.5)
  float wc = max(0.0, 1.0 - abs(vPos.x - (idx.x + 0.5)))
           * max(0.0, 1.0 - abs(vPos.y - (idx.y + 0.5)));

  if (wu + wv + wc < 1e-6) discard;

  outVelAccum = vec4(vVel.x * wu, wu, vVel.y * wv, wv);
  outDensity = vec4(wc, length(vVel) * wc, 0.0, 0.0);
}
`;

// ============================================================================
// 2. Grid Normalize + External Forces + Solid Wall Boundary Conditions
// Writes MRT:
//   location 0: velOld (pre-force velocity for FLIP delta)
//   location 1: velNew (with gravity / pump / stir forces + solid BC)
// ============================================================================
export const GRID_NORMALIZE_FS = `#version 300 es
precision highp float;

uniform sampler2D uVelAccum;  // (uSum, uWeight, vSum, vWeight) size (W+1, H+1)
uniform sampler2D uSdf;       // R32F size (W, H), >0 open, <=0 solid
uniform ivec2 uGridSize;      // (W, H)
uniform float uDt;
uniform vec2 uGravity;
uniform vec2 uInletPos;
uniform float uInletRadius;
uniform float uPressurized;   // 1.0 in Zero-G pressurized mode, 0.0 in Gravity mode
uniform float uFaucetOn;
uniform float uFlowRate;
uniform vec4 uMouseForce;     // (gx, gy, vx, vy) for stir tool
uniform float uMouseRadius;

layout(location = 0) out vec4 outVelOld;
layout(location = 1) out vec4 outVelNew;

bool isSolidCell(ivec2 c) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y >= uGridSize.y) return true;
  if (c.y < 0) return false; // Bottom drain is open!
  return texelFetch(uSdf, c, 0).r <= 0.0;
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 acc = texelFetch(uVelAccum, ij, 0);

  float uOld = acc.y > 1e-5 ? (acc.x / acc.y) : 0.0;
  float vOld = acc.w > 1e-5 ? (acc.z / acc.w) : 0.0;

  float uNew = uOld;
  float vNew = vOld;

  // Apply external forces only to faces that actually carry fluid momentum
  if (acc.y > 1e-5) {
    uNew += uGravity.x * uDt;
  }
  if (acc.w > 1e-5) {
    vNew += uGravity.y * uDt;
  }

  // In Zero-G pressurized mode, add a gentle steady hydraulic pump thrust at the inlet
  if (uPressurized > 0.5 && uFaucetOn > 0.5) {
    vec2 uPos = vec2(float(ij.x), float(ij.y) + 0.5);
    vec2 vPos = vec2(float(ij.x) + 0.5, float(ij.y));
    float dV = length(vPos - uInletPos);
    if (dV < uInletRadius * 2.2 && acc.w > 1e-5) {
      float falloff = 1.0 - dV / (uInletRadius * 2.2);
      vNew -= (160.0 + 90.0 * uFlowRate) * falloff * uDt;
    }
    float dU = length(uPos - uInletPos);
    if (dU < uInletRadius * 1.5 && acc.y > 1e-5) {
      uNew *= 0.96;
    }
  }

  // Interactive Stir tool impulse
  if (uMouseRadius > 0.5) {
    vec2 uPos = vec2(float(ij.x), float(ij.y) + 0.5);
    vec2 vPos = vec2(float(ij.x) + 0.5, float(ij.y));
    float du = length(uPos - uMouseForce.xy);
    if (du < uMouseRadius && acc.y > 1e-5) {
      float f = smoothstep(uMouseRadius, 0.0, du);
      uNew += uMouseForce.z * f * 0.45;
    }
    float dv = length(vPos - uMouseForce.xy);
    if (dv < uMouseRadius && acc.w > 1e-5) {
      float f = smoothstep(uMouseRadius, 0.0, dv);
      vNew += uMouseForce.w * f * 0.45;
    }
  }

  // Enforce strict no-penetration on faces bordering solid maze walls
  bool solidL = isSolidCell(ij + ivec2(-1, 0));
  bool solidR = isSolidCell(ij);
  if (solidL || solidR) {
    uNew = 0.0;
  }

  bool solidD = isSolidCell(ij + ivec2(0, -1));
  bool solidU = isSolidCell(ij);
  if (solidD || solidU) {
    vNew = 0.0;
  }

  outVelOld = vec4(uOld, vOld, acc.y, acc.w);
  outVelNew = vec4(uNew, vNew, acc.y, acc.w);
}
`;

// ============================================================================
// 3. Divergence + Density Drift Compensation (Volume Preservation!)
// ============================================================================
export const DIVERGENCE_FS = `#version 300 es
precision highp float;

uniform sampler2D uVel;       // (u, v, uW, vW) size (W+1, H+1)
uniform sampler2D uDensity;   // (density, speedSum, 0, 0) size (W+1, H+1)
uniform sampler2D uSdf;       // R32F size (W, H)
uniform ivec2 uGridSize;
uniform float uDt;
uniform float uRestDensity;
uniform float uStiffness;
uniform float uFluidThreshold;

out vec4 outDiv; // (rhs, isFluid, openNeighborsCount, density)

bool isSolidCell(ivec2 c) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y >= uGridSize.y) return true;
  if (c.y < 0) return false;
  return texelFetch(uSdf, c, 0).r <= 0.0;
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  if (isSolidCell(ij)) {
    outDiv = vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }

  float rho = texelFetch(uDensity, ij, 0).r;
  float isFluid = rho > uFluidThreshold ? 1.0 : 0.0;

  if (isFluid < 0.5) {
    outDiv = vec4(0.0, 0.0, 0.0, rho);
    return;
  }

  float uL = texelFetch(uVel, ij, 0).x;
  float uR = texelFetch(uVel, ij + ivec2(1, 0), 0).x;
  float vD = texelFetch(uVel, ij, 0).y;
  float vU = texelFetch(uVel, ij + ivec2(0, 1), 0).y;

  float div = (uR - uL) + (vU - vD);

  // One-sided drift compensation: prevents particle compression in deep shafts
  // and generates authentic hydrostatic pressure to climb U-bends!
  float excess = max(0.0, (rho - uRestDensity) / max(1.0, uRestDensity));
  // Clamp excess slightly to guarantee unconditional numerical stability
  excess = min(excess, 2.5);
  float rhs = div - (uStiffness / max(uDt, 0.004)) * excess;

  float sL = isSolidCell(ij + ivec2(-1, 0)) ? 0.0 : 1.0;
  float sR = isSolidCell(ij + ivec2( 1, 0)) ? 0.0 : 1.0;
  float sD = isSolidCell(ij + ivec2( 0,-1)) ? 0.0 : 1.0;
  float sU = isSolidCell(ij + ivec2( 0, 1)) ? 0.0 : 1.0;
  float sSum = sL + sR + sD + sU;

  outDiv = vec4(rhs, isFluid, sSum, rho);
}
`;

// ============================================================================
// 4. Warm-Start Pressure Preparation
// Retains previous frame's hydrostatic pressure field on fluid cells and
// enforces Dirichlet p = 0 on air and solid cells.
// ============================================================================
export const PRESSURE_WARMSTART_FS = `#version 300 es
precision highp float;

uniform sampler2D uPressurePrev;
uniform sampler2D uDiv;
uniform float uWarmFactor;

out vec4 outPressure;

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 d = texelFetch(uDiv, ij, 0);
  if (d.y < 0.5 || d.z < 0.5) {
    outPressure = vec4(0.0);
    return;
  }
  float prev = texelFetch(uPressurePrev, ij, 0).r;
  outPressure = vec4(clamp(prev * uWarmFactor, -2500.0, 2500.0), 0.0, 0.0, 1.0);
}
`;

// ============================================================================
// 5. Red-Black SOR Pressure Poisson Solver
// Converges ~10-15x faster than Jacobi across long maze corridors & U-bends.
// ============================================================================
export const PRESSURE_SOR_FS = `#version 300 es
precision highp float;

uniform sampler2D uPressure;
uniform sampler2D uDiv;       // (rhs, isFluid, sSum, rho)
uniform sampler2D uSdf;
uniform ivec2 uGridSize;
uniform int uParity;          // 0 = Red pass, 1 = Black pass
uniform float uOmega;         // Over-relaxation factor (e.g. 1.75)

out vec4 outPressure;

bool isSolidCell(ivec2 c) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y >= uGridSize.y) return true;
  if (c.y < 0) return false;
  return texelFetch(uSdf, c, 0).r <= 0.0;
}

float sampleP(ivec2 c) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y < 0 || c.y >= uGridSize.y) return 0.0;
  return texelFetch(uPressure, c, 0).r;
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float pOld = texelFetch(uPressure, ij, 0).r;

  // Preserve opposite parity unchanged
  if (((ij.x + ij.y) & 1) != uParity) {
    outPressure = vec4(pOld, 0.0, 0.0, 1.0);
    return;
  }

  vec4 d = texelFetch(uDiv, ij, 0);
  if (d.y < 0.5 || d.z < 0.5) {
    outPressure = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  float pSum = 0.0;
  if (!isSolidCell(ij + ivec2(-1, 0))) pSum += sampleP(ij + ivec2(-1, 0));
  if (!isSolidCell(ij + ivec2( 1, 0))) pSum += sampleP(ij + ivec2( 1, 0));
  if (!isSolidCell(ij + ivec2( 0,-1))) pSum += sampleP(ij + ivec2( 0,-1));
  if (!isSolidCell(ij + ivec2( 0, 1))) pSum += sampleP(ij + ivec2( 0, 1));

  float pGS = (pSum - d.x) / d.z;
  float pNew = mix(pOld, pGS, uOmega);
  outPressure = vec4(clamp(pNew, -3000.0, 3000.0), 0.0, 0.0, 1.0);
}
`;

// ============================================================================
// 6. Velocity Projection (Subtract Pressure Gradient on MAC faces)
// ============================================================================
export const PROJECT_FS = `#version 300 es
precision highp float;

uniform sampler2D uVel;       // size (W+1, H+1)
uniform sampler2D uPressure;  // size (W, H)
uniform sampler2D uSdf;       // size (W, H)
uniform ivec2 uGridSize;

out vec4 outVel;

bool isSolidCell(ivec2 c) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y >= uGridSize.y) return true;
  if (c.y < 0) return false;
  return texelFetch(uSdf, c, 0).r <= 0.0;
}

float sampleP(ivec2 c) {
  if (c.x < 0 || c.x >= uGridSize.x || c.y < 0 || c.y >= uGridSize.y) return 0.0;
  return texelFetch(uPressure, c, 0).r;
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  vec4 v = texelFetch(uVel, ij, 0);
  float u = v.x;
  float vy = v.y;

  // u-face between (i-1, j) and (i, j)
  bool sL = isSolidCell(ij + ivec2(-1, 0));
  bool sR = isSolidCell(ij);
  if (sL || sR) {
    u = 0.0;
  } else {
    float pL = sampleP(ij + ivec2(-1, 0));
    float pR = sampleP(ij);
    u -= (pR - pL);
  }

  // v-face between (i, j-1) and (i, j)
  bool sD = isSolidCell(ij + ivec2(0, -1));
  bool sU = isSolidCell(ij);
  if (sD || sU) {
    vy = 0.0;
  } else {
    float pD = sampleP(ij + ivec2(0, -1));
    float pU = sampleP(ij);
    vy -= (pU - pD);
  }

  outVel = vec4(u, vy, v.z, v.w);
}
`;

// ============================================================================
// 7. G2P (Grid -> Particle) + FLIP/PIC Blend + 4x Substepped SDF Advection
//    + Ring-Buffer Spawning & Automatic Exit Recycling (100% GPU!)
// ============================================================================
export const ADVECT_PARTICLES_FS = `#version 300 es
precision highp float;

uniform sampler2D uParticles; // RGBA32F: (px, py, vx, vy)
uniform sampler2D uVelOld;    // RGBA32F: (W+1, H+1)
uniform sampler2D uVelNew;    // RGBA32F: (W+1, H+1)
uniform sampler2D uSdf;       // R32F: (W, H)
uniform ivec2 uPartTexSize;
uniform ivec2 uGridSize;
uniform float uDt;
uniform float uFlipRatio;
uniform float uTime;

// Spawning parameters (supports top faucet + mouse hose simultaneously!)
uniform int uSpawnStart;
uniform int uFaucetSpawnCount;
uniform int uMouseSpawnCount;
uniform int uMaxParticles;
uniform vec2 uMouseSpawnPos;
uniform float uMouseSpawnRadius;
uniform vec2 uMouseSpawnVel;
uniform float uFaucetOn;
uniform vec2 uInletPos;
uniform float uInletRadius;
uniform vec2 uInletVel;

out vec4 outParticle;

// High-quality deterministic 2D hash
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}

// Exact manual bilinear texelFetch on NEAREST float textures (works on 100% of GPUs)
float sampleSdf(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  float s00 = texelFetch(uSdf, i0, 0).r;
  float s10 = texelFetch(uSdf, ivec2(i1.x, i0.y), 0).r;
  float s01 = texelFetch(uSdf, ivec2(i0.x, i1.y), 0).r;
  float s11 = texelFetch(uSdf, i1, 0).r;
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}

vec2 sampleSdfGrad(vec2 pos) {
  float eps = 0.45;
  float gx = sampleSdf(pos + vec2(eps, 0.0)) - sampleSdf(pos - vec2(eps, 0.0));
  float gy = sampleSdf(pos + vec2(0.0, eps)) - sampleSdf(pos - vec2(0.0, eps));
  vec2 g = vec2(gx, gy);
  float len = length(g);
  return len > 1e-5 ? (g / len) : vec2(0.0, 1.0);
}

vec2 sampleMAC(sampler2D velTex, vec2 pos) {
  ivec2 maxV = uGridSize; // tex size is uGridSize + 1, max index = uGridSize

  // u lives at (i, j + 0.5) => continuous index (pos.x, pos.y - 0.5)
  vec2 cu = clamp(vec2(pos.x, pos.y - 0.5), vec2(0.0), vec2(maxV) - 0.001);
  ivec2 iu0 = ivec2(floor(cu));
  ivec2 iu1 = min(iu0 + 1, maxV);
  vec2 fu = fract(cu);
  float u00 = texelFetch(velTex, iu0, 0).x;
  float u10 = texelFetch(velTex, ivec2(iu1.x, iu0.y), 0).x;
  float u01 = texelFetch(velTex, ivec2(iu0.x, iu1.y), 0).x;
  float u11 = texelFetch(velTex, iu1, 0).x;
  float uVal = mix(mix(u00, u10, fu.x), mix(u01, u11, fu.x), fu.y);

  // v lives at (i + 0.5, j) => continuous index (pos.x - 0.5, pos.y)
  vec2 cv = clamp(vec2(pos.x - 0.5, pos.y), vec2(0.0), vec2(maxV) - 0.001);
  ivec2 iv0 = ivec2(floor(cv));
  ivec2 iv1 = min(iv0 + 1, maxV);
  vec2 fv = fract(cv);
  float v00 = texelFetch(velTex, iv0, 0).y;
  float v10 = texelFetch(velTex, ivec2(iv1.x, iv0.y), 0).y;
  float v01 = texelFetch(velTex, ivec2(iv0.x, iv1.y), 0).y;
  float v11 = texelFetch(velTex, iv1, 0).y;
  float vVal = mix(mix(v00, v10, fv.x), mix(v01, v11, fv.x), fv.y);

  return vec2(uVal, vVal);
}

vec4 spawnAt(vec2 center, float radius, vec2 baseVel, vec2 rnd) {
  float angle = rnd.x * 6.2831853;
  float r = sqrt(rnd.y) * radius;
  vec2 pos = center + vec2(cos(angle), sin(angle)) * r;
  // Nudge out of walls if user is pouring right next to a wall
  float sd = sampleSdf(pos);
  if (sd < 0.4) {
    pos += sampleSdfGrad(pos) * (0.45 - sd);
  }
  vec2 jitter = (rnd - 0.5) * 14.0;
  return vec4(pos, baseVel + jitter);
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  int id = ij.y * uPartTexSize.x + ij.x;
  vec4 p = texelFetch(uParticles, ij, 0);

  // Only spawn into inactive/empty slots so live pooled water NEVER teleports!
  int totalSpawn = uFaucetSpawnCount + uMouseSpawnCount;
  if (p.x < -10.0 && totalSpawn > 0) {
    int rel = id - uSpawnStart;
    if (rel < 0) rel += uMaxParticles;
    if (rel < totalSpawn) {
      vec2 rnd = hash2(vec2(float(id) * 0.0137, uTime * 19.37 + float(rel) * 0.17));
      if (rel < uFaucetSpawnCount) {
        outParticle = spawnAt(uInletPos, uInletRadius, uInletVel, rnd);
      } else {
        outParticle = spawnAt(uMouseSpawnPos, uMouseSpawnRadius, uMouseSpawnVel, rnd);
      }
      return;
    }
  }

  if (p.x < -10.0) {
    outParticle = p;
    return;
  }

  vec2 pos = p.xy;
  vec2 vel = p.zw;

  // G2P: FLIP/PIC velocity transfer
  vec2 vPIC = sampleMAC(uVelNew, pos);
  vec2 vOld = sampleMAC(uVelOld, pos);
  vec2 vFLIP = vel + (vPIC - vOld);
  vel = mix(vPIC, vFLIP, uFlipRatio);

  // Subtle air/micro damping & terminal speed clamp for CFL safety
  vel *= 0.9992;
  float spd = length(vel);
  float maxSpeed = 165.0;
  if (spd > maxSpeed) {
    vel *= (maxSpeed / spd);
  }

  // 4-substep advection with exact SDF wall collision -> ZERO tunneling!
  float subDt = uDt * 0.25;
  float wallMargin = 0.35;

  for (int s = 0; s < 4; s++) {
    vec2 stepVec = vel * subDt;
    // Hard per-substep clamp (< 0.65 cells) so thin walls are impenetrable
    float stepLen = length(stepVec);
    if (stepLen > 0.65) {
      stepVec *= (0.65 / stepLen);
    }
    pos += stepVec;

    // Check bottom exit drain BEFORE wall projection
    if (pos.y < 1.2) {
      if (uFaucetOn > 0.5) {
        vec2 rnd = hash2(vec2(float(id) * 0.031, uTime * 23.11 + float(s)));
        outParticle = spawnAt(uInletPos, uInletRadius, uInletVel, rnd);
      } else {
        outParticle = vec4(-100.0, -100.0, 0.0, 0.0);
      }
      return;
    }

    // Clamp to outer grid bounds
    pos.x = clamp(pos.x, 1.5, float(uGridSize.x) - 1.5);
    pos.y = min(pos.y, float(uGridSize.y) - 1.5);

    // Exact SDF wall collision (push out + smooth slip)
    float sd = sampleSdf(pos);
    if (sd < wallMargin) {
      vec2 n = sampleSdfGrad(pos);
      pos += n * (wallMargin - sd);
      float vn = dot(vel, n);
      if (vn < 0.0) {
        vel -= n * vn * 1.02; // slight non-sticking bounce
        vel *= 0.97;          // subtle wall boundary-layer drag
      }
    }
  }

  // Final safety check in case a user just painted a solid wall on top of fluid
  float sdFinal = sampleSdf(pos);
  if (sdFinal < 0.15) {
    vec2 n = sampleSdfGrad(pos);
    pos += n * (0.45 - sdFinal);
    vel *= 0.5;
  }

  outParticle = vec4(pos, vel);
}
`;

// ============================================================================
// 8. Physics-Based Upstream Solved-Path Tracer
// Injects tracer at bottom exit when water exits, and advects UPSTREAM along -u!
// Automatically illuminates ONLY the live flowing solution route(s), never dead ends.
// ============================================================================
export const PATH_TRACER_FS = `#version 300 es
precision highp float;

uniform sampler2D uPathPrev;
uniform sampler2D uVel;       // (W+1, H+1)
uniform sampler2D uDensity;   // (W+1, H+1)
uniform sampler2D uSdf;       // (W, H)
uniform ivec2 uGridSize;
uniform vec3 uExitBox;        // (minX, maxX, detectY)
uniform float uDt;
uniform float uDecay;

out vec4 outPath;

float samplePath(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  float a = texelFetch(uPathPrev, i0, 0).r;
  float b = texelFetch(uPathPrev, ivec2(i1.x, i0.y), 0).r;
  float d = texelFetch(uPathPrev, ivec2(i0.x, i1.y), 0).r;
  float e = texelFetch(uPathPrev, i1, 0).r;
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float sd = texelFetch(uSdf, ij, 0).r;
  if (sd <= 0.0) {
    outPath = vec4(0.0);
    return;
  }

  float rho = texelFetch(uDensity, ij, 0).r;
  if (rho < 0.25) {
    outPath = vec4(texelFetch(uPathPrev, ij, 0).r * 0.85, 0.0, 0.0, 1.0);
    return;
  }

  // Cell-centered velocity
  float uL = texelFetch(uVel, ij, 0).x;
  float uR = texelFetch(uVel, ij + ivec2(1, 0), 0).x;
  float vD = texelFetch(uVel, ij, 0).y;
  float vU = texelFetch(uVel, ij + ivec2(0, 1), 0).y;
  vec2 vel = vec2(0.5 * (uL + uR), 0.5 * (vD + vU));
  float spd = length(vel);

  vec2 pos = vec2(ij) + 0.5;
  float val = texelFetch(uPathPrev, ij, 0).r;

  // Semi-Lagrangian upstream advection:
  // A tracer moving UPSTREAM (-vel) arrives at 'pos' from DOWNSTREAM ('pos + dir * step')!
  if (spd > 1.8) {
    vec2 dir = vel / spd;
    // Fast upstream propagation speed so the winning current lights up cleanly in ~1-2 sec
    float stepDist = clamp(spd * uDt * 1.4, 0.4, 2.2);
    vec2 src = pos + dir * stepDist;
    float advected = samplePath(src);
    // Slight lateral diffusion across the corridor width so the ribbon fills the channel cleanly
    float nb = 0.25 * (
      texelFetch(uPathPrev, clamp(ij + ivec2(1, 0), ivec2(0), uGridSize - 1), 0).r +
      texelFetch(uPathPrev, clamp(ij + ivec2(-1, 0), ivec2(0), uGridSize - 1), 0).r +
      texelFetch(uPathPrev, clamp(ij + ivec2(0, 1), ivec2(0), uGridSize - 1), 0).r +
      texelFetch(uPathPrev, clamp(ij + ivec2(0, -1), ivec2(0), uGridSize - 1), 0).r
    );
    val = max(advected * 0.996, mix(advected, nb, 0.22) * 0.994);
    // Keep tracer strong only where water is genuinely moving
    float flowGate = smoothstep(1.2, 6.0, spd);
    val *= mix(0.95, 1.0, flowGate);
  } else {
    // Stagnant dead ends decay quickly!
    val *= 0.92;
  }

  // Inject pure 1.0 tracer right at the exit chute whenever water is flowing out
  if (pos.y < uExitBox.z && pos.x >= uExitBox.x && pos.x <= uExitBox.y && rho > 0.35) {
    val = 1.0;
  }

  outPath = vec4(clamp(val * uDecay, 0.0, 1.0), clamp(spd / 40.0, 0.0, 1.0), 0.0, 1.0);
}
`;

// ============================================================================
// 9. 1x1 Exit Detector Pass (for lightweight CPU solve detection & flow rate)
// ============================================================================
export const EXIT_DETECT_FS = `#version 300 es
precision highp float;

uniform sampler2D uDensity;
uniform sampler2D uVel;
uniform vec3 uExitBox; // (minX, maxX, detectY)

out vec4 outDetect;

void main() {
  float totalRho = 0.0;
  float totalOutFlow = 0.0;
  float samples = 0.0;

  int x0 = int(floor(uExitBox.x));
  int x1 = int(ceil(uExitBox.y));
  int y = int(floor(uExitBox.z)) - 2;

  for (int x = x0; x <= x1; x++) {
    float rho = texelFetch(uDensity, ivec2(x, y), 0).r;
    float vy = texelFetch(uVel, ivec2(x, y), 0).y;
    totalRho += rho;
    totalOutFlow += rho * max(0.0, -vy);
    samples += 1.0;
  }

  float avgRho = totalRho / max(samples, 1.0);
  float avgFlow = totalOutFlow / max(samples, 1.0);

  outDetect = vec4(
    clamp(avgRho / 8.0, 0.0, 1.0),
    clamp(avgFlow / 250.0, 0.0, 1.0),
    0.0,
    1.0
  );
}
`;

// ============================================================================
// 10. High-Res Fluid Particle Splat Pass (1M-2M real particles -> Surface Field!)
// Additive RGBA16F splat into 2x resolution screen-space fluid field.
// ============================================================================
export const RENDER_SPLAT_VS = `#version 300 es
precision highp float;

uniform sampler2D uParticles;
uniform ivec2 uPartTexSize;
uniform vec2 uGridSize;
uniform float uPointSize;

out float vSpeed;
out float vSeed;
out float vActive;

void main() {
  int id = gl_VertexID;
  int pxIdx = id % uPartTexSize.x;
  int pyIdx = id / uPartTexSize.x;
  vec4 p = texelFetch(uParticles, ivec2(pxIdx, pyIdx), 0);

  if (p.x < -10.0) {
    vActive = 0.0;
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }

  vActive = 1.0;
  vSpeed = length(p.zw);
  vSeed = fract(float(id) * 0.61803398875);

  vec2 ndc = (p.xy / uGridSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = uPointSize;
}
`;

export const RENDER_SPLAT_FS = `#version 300 es
precision highp float;

in float vSpeed;
in float vSeed;
in float vActive;

uniform float uDensityScale;

out vec4 outSplat; // (thickness, speedWeighted, sparkleWeighted, 1)

void main() {
  if (vActive < 0.5) discard;
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;

  // Smooth metaball kernel (cubic falloff)
  float w = (1.0 - r2);
  w = w * w * uDensityScale;

  // Individual sparkle / bubble shimmer modulated by speed
  float sparkle = smoothstep(0.75, 1.0, vSeed) * smoothstep(25.0, 110.0, vSpeed);

  outSplat = vec4(w, w * vSpeed, w * sparkle, w);
}
`;

// ============================================================================
// 11. Luminous Water & Architectural Maze Composite Shader
// Renders:
//   - Glossy Beer-Lambert depth-shaded water with 3D normals, specular, Fresnel
//   - Dynamic whitewater foam, splashes & animated velocity caustics
//   - Crisp beveled SDF architectural maze walls with ambient occlusion & wet edge
//   - Glowing inlet faucet & exit portal
//   - Toggleable physics-traced solved-path current ribbon!
// ============================================================================
export const COMPOSITE_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uFluidField; // RGBA16F (2x grid res): (thickness, speedW, sparkleW, w)
uniform sampler2D uSdf;        // R32F (W, H)
uniform sampler2D uPressure;   // R32F (W, H)
uniform sampler2D uPath;       // RG32F (W, H): (pathStrength, speedNorm)
uniform ivec2 uGridSize;
uniform vec2 uFluidTexSize;
uniform float uTime;
uniform int uShowPath;         // 0 = off, 1 = on
uniform int uVisualMode;       // 0 = realistic water, 1 = pressure/velocity lens
uniform vec2 uInletPos;
uniform float uInletRadius;
uniform vec3 uExitBox;         // (minX, maxX, detectY)
uniform float uSolvedGlow;     // 0..1 smooth celebration pulse
uniform vec3 uBrushPreview;    // (gx, gy, radius) >0 when hovering with tool
uniform int uBrushType;        // 0=pour, 1=wall, 2=erase, 3=stir

out vec4 fragColor;

float sampleSdf(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  float s00 = texelFetch(uSdf, i0, 0).r;
  float s10 = texelFetch(uSdf, ivec2(i1.x, i0.y), 0).r;
  float s01 = texelFetch(uSdf, ivec2(i0.x, i1.y), 0).r;
  float s11 = texelFetch(uSdf, i1, 0).r;
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}

float samplePressure(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  float p00 = texelFetch(uPressure, i0, 0).r;
  float p10 = texelFetch(uPressure, ivec2(i1.x, i0.y), 0).r;
  float p01 = texelFetch(uPressure, ivec2(i0.x, i1.y), 0).r;
  float p11 = texelFetch(uPressure, i1, 0).r;
  return mix(mix(p00, p10, f.x), mix(p01, p11, f.x), f.y);
}

vec2 samplePath(vec2 pos) {
  vec2 c = clamp(pos - 0.5, vec2(0.0), vec2(uGridSize) - 1.001);
  ivec2 i0 = ivec2(floor(c));
  ivec2 i1 = min(i0 + 1, uGridSize - 1);
  vec2 f = fract(c);
  vec2 p00 = texelFetch(uPath, i0, 0).rg;
  vec2 p10 = texelFetch(uPath, ivec2(i1.x, i0.y), 0).rg;
  vec2 p01 = texelFetch(uPath, ivec2(i0.x, i1.y), 0).rg;
  vec2 p11 = texelFetch(uPath, i1, 0).rg;
  return mix(mix(p00, p10, f.x), mix(p01, p11, f.x), f.y);
}

// Smooth organic caustic shimmer
float causticPattern(vec2 p, float t) {
  vec2 q = p * 0.22;
  float a = sin(q.x * 2.3 + t * 2.1 + cos(q.y * 1.9 - t * 1.6));
  float b = cos(q.y * 2.7 - t * 1.9 + sin(q.x * 2.1 + t * 1.4));
  float c = sin((q.x + q.y) * 1.7 + t * 1.2);
  return pow(clamp(0.5 + 0.28 * (a + b) + 0.12 * c, 0.0, 1.0), 3.0);
}

// Smooth 9-tap Gaussian blur of fluid surface field for silky liquid glass normals
vec4 sampleFluidSmooth(vec2 uv) {
  vec2 px = 1.65 / uFluidTexSize;
  vec4 c = texture(uFluidField, uv) * 0.25;
  c += texture(uFluidField, uv + vec2( px.x,  0.0)) * 0.125;
  c += texture(uFluidField, uv + vec2(-px.x,  0.0)) * 0.125;
  c += texture(uFluidField, uv + vec2( 0.0,  px.y)) * 0.125;
  c += texture(uFluidField, uv + vec2( 0.0, -px.y)) * 0.125;
  c += texture(uFluidField, uv + vec2( px.x,  px.y)) * 0.0625;
  c += texture(uFluidField, uv + vec2(-px.x,  px.y)) * 0.0625;
  c += texture(uFluidField, uv + vec2( px.x, -px.y)) * 0.0625;
  c += texture(uFluidField, uv + vec2(-px.x, -px.y)) * 0.0625;
  return c;
}

void main() {
  vec2 gridPos = vUv * vec2(uGridSize);
  float sd = sampleSdf(gridPos);

  // =========================================================================
  // 1. Sleek Recessed Glass-Tank Background (behind open water corridors)
  // =========================================================================
  vec3 bgBase = vec3(0.032, 0.048, 0.072);
  // Subtle vertical depth gradient
  bgBase += vec3(0.012, 0.022, 0.038) * (1.0 - vUv.y);
  // Delicate architectural blueprint grid
  vec2 gridLines = abs(fract(gridPos / 16.0 - 0.5) - 0.5) / fwidth(gridPos / 16.0);
  float gLine = 1.0 - min(min(gridLines.x, gridLines.y), 1.0);
  bgBase += vec3(0.024, 0.045, 0.072) * gLine * 0.45;

  // Soft ambient occlusion shadow cast by nearby maze walls onto the tank floor
  float wallAO = smoothstep(0.0, 4.5, sd);
  bgBase *= mix(0.45, 1.0, wallAO);

  // Subtle glow at Inlet & Exit portals on background
  float dInlet = length(gridPos - uInletPos);
  float inletGlow = exp(-dInlet * dInlet / (uInletRadius * uInletRadius * 5.5));
  bgBase += vec3(0.08, 0.36, 0.55) * inletGlow * 0.55;

  float exitCx = 0.5 * (uExitBox.x + uExitBox.y);
  vec2 exitDelta = vec2((gridPos.x - exitCx) * 0.55, gridPos.y - (uExitBox.z - 5.0));
  float exitGlow = exp(-dot(exitDelta, exitDelta) / 140.0);
  vec3 exitTint = mix(vec3(0.04, 0.42, 0.36), vec3(0.12, 0.92, 0.68), uSolvedGlow);
  bgBase += exitTint * exitGlow * (0.35 + 0.55 * uSolvedGlow);

  vec3 col = bgBase;

  // =========================================================================
  // 2. Luminous Realistic Water Surface Reconstruction & Shading
  // =========================================================================
  vec4 fRaw = texture(uFluidField, vUv);
  vec4 fSmooth = sampleFluidSmooth(vUv);

  // Combine sharp micro-droplets with silky smooth liquid body
  float thickness = mix(fRaw.r, fSmooth.r, 0.84);
  float wSum = max(fSmooth.a, 1e-4);
  float speed = fSmooth.g / wSum;
  float sparkle = fRaw.b / max(fRaw.a, 1e-4);

  // Smooth metaball surface mask (crystal-clear drops & merged water bodies)
  float fluidAlpha = smoothstep(0.10, 0.32, thickness);

  if (fluidAlpha > 0.002 && sd > -0.35) {
    // Reconstruct silky 3D screen-space surface normal from smoothed thickness gradient
    vec2 px = 2.2 / uFluidTexSize;
    float tR = sampleFluidSmooth(vUv + vec2(px.x, 0.0)).r;
    float tL = sampleFluidSmooth(vUv - vec2(px.x, 0.0)).r;
    float tU = sampleFluidSmooth(vUv + vec2(0.0, px.y)).r;
    float tD = sampleFluidSmooth(vUv - vec2(0.0, px.y)).r;

    // Soft-clamp thickness for smooth dome curvature (flat glassy interior, curved meniscus!)
    float hR = atan(tR * 1.15);
    float hL = atan(tL * 1.15);
    float hU = atan(tU * 1.15);
    float hD = atan(tD * 1.15);

    vec3 normal = normalize(vec3((hL - hR) * 2.4, (hD - hU) * 2.4, 0.72));

    // Refracted background sample (subtle optical distortion!)
    vec2 refractGrid = gridPos + normal.xy * 2.8;
    float caustic = causticPattern(refractGrid, uTime + speed * 0.015);
    vec3 refractedBg = bgBase + vec3(0.09, 0.34, 0.54) * caustic * smoothstep(0.2, 1.5, thickness);

    // Beer-Lambert optical absorption by fluid depth/thickness (vibrant crystal aquarium water)
    float opticalDepth = clamp(thickness * 0.72, 0.0, 2.8);
    vec3 shallowCol = vec3(0.32, 0.90, 1.00); // Luminous aqua meniscus
    vec3 midCol     = vec3(0.05, 0.56, 0.90); // Vibrant luminous cerulean
    vec3 deepCol    = vec3(0.02, 0.25, 0.58); // Deep illuminated sapphire

    vec3 waterBody = mix(shallowCol, midCol, smoothstep(0.14, 0.90, opticalDepth));
    waterBody = mix(waterBody, deepCol, smoothstep(0.90, 2.3, opticalDepth));

    // Optional hydrostatic pressure / energy lens mode
    float pVal = max(0.0, samplePressure(gridPos));
    if (uVisualMode == 1) {
      float pNorm = clamp(pVal / 120.0, 0.0, 1.0);
      vec3 lowP  = vec3(0.05, 0.55, 0.95);
      vec3 midP  = vec3(0.10, 0.92, 0.65);
      vec3 highP = vec3(1.00, 0.42, 0.18);
      vec3 pCol = mix(lowP, midP, smoothstep(0.0, 0.45, pNorm));
      pCol = mix(pCol, highP, smoothstep(0.45, 1.0, pNorm));
      waterBody = mix(waterBody, pCol, 0.78);
    } else {
      // Subtle luminous pressure depth glow even in realistic mode
      float pGlow = clamp(pVal / 180.0, 0.0, 1.0);
      waterBody += vec3(0.02, 0.16, 0.26) * pGlow * 0.5;
    }

    // Internal subsurface scattering + caustics shimmer
    waterBody += vec3(0.10, 0.42, 0.62) * caustic * 0.55;

    // Two-light glossy studio lighting (key top-left + cool rim bottom-right)
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 light1 = normalize(vec3(-0.45, 0.72, 0.65));
    vec3 light2 = normalize(vec3(0.55, -0.35, 0.50));
    vec3 half1 = normalize(light1 + viewDir);
    vec3 half2 = normalize(light2 + viewDir);

    float diff1 = max(dot(normal, light1), 0.0);
    float spec1 = pow(max(dot(normal, half1), 0.0), 48.0);
    float spec2 = pow(max(dot(normal, half2), 0.0), 28.0);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.8);

    // Blend refracted tank floor with optically absorbing water body
    float opacity = mix(0.48, 0.92, smoothstep(0.12, 1.05, opticalDepth));
    vec3 shadedWater = mix(refractedBg, waterBody * (0.76 + 0.34 * diff1), opacity);

    // Specular highlights + Fresnel glossy liquid edge
    shadedWater += vec3(0.90, 0.98, 1.0) * spec1 * 0.92;
    shadedWater += vec3(0.35, 0.85, 1.0) * spec2 * 0.28;
    shadedWater += vec3(0.55, 0.94, 1.0) * fresnel * 0.44;

    // Crisp whitewater foam reserved for fast jets, cascades & splashes (keeps calm water crystal clear!)
    float surfaceFactor = smoothstep(1.2, 0.25, thickness);
    float speedFoam = smoothstep(48.0, 128.0, speed) * (0.35 + 0.65 * surfaceFactor);
    float crestFoam = smoothstep(0.22, 0.55, length(normal.xy)) * smoothstep(32.0, 90.0, speed) * 0.35;
    float foam = clamp(speedFoam * 0.65 + crestFoam + sparkle * 0.55, 0.0, 1.0);
    shadedWater = mix(shadedWater, vec3(0.94, 0.99, 1.0), foam * 0.78);

    // =======================================================================
    // 3. Toggleable Physics-Traced Solved-Path Current Highlight!
    // =======================================================================
    if (uShowPath == 1) {
      vec2 pathData = samplePath(gridPos);
      float pStrength = smoothstep(0.08, 0.62, pathData.r);
      if (pStrength > 0.005) {
        // Animated flowing energy pulse moving along the live winning water stream
        float pulse = 0.78 + 0.22 * sin(gridPos.y * 0.22 + gridPos.x * 0.14 + uTime * 5.2);
        vec3 pathGlow = mix(vec3(0.10, 0.98, 0.76), vec3(1.0, 0.90, 0.32), smoothstep(0.35, 0.95, pStrength) * pulse);
        shadedWater = mix(shadedWater, pathGlow, pStrength * 0.62);
        shadedWater += pathGlow * pStrength * 0.28 * pulse;
      }
    }

    col = mix(col, shadedWater, fluidAlpha);
  }

  // =========================================================================
  // 4. Crisp Architectural Maze Walls (Exact SDF Beveled Slate + Wet Rim)
  // =========================================================================
  // Anti-aliased wall mask (~0.45 grid cells feather)
  float wallMask = smoothstep(0.35, -0.35, sd);
  if (wallMask > 0.001) {
    // Wall surface normal from SDF gradient for 3D architectural bevel
    float eps = 0.5;
    float gx = sampleSdf(gridPos + vec2(eps, 0.0)) - sampleSdf(gridPos - vec2(eps, 0.0));
    float gy = sampleSdf(gridPos + vec2(0.0, eps)) - sampleSdf(gridPos - vec2(0.0, eps));
    vec2 g2 = normalize(vec2(gx, gy) + 1e-5);

    // Bevel band right along the wall rim (-sd in [0..2.2])
    float depthInWall = max(0.0, -sd);
    float bevel = smoothstep(2.2, 0.0, depthInWall);
    vec3 wNormal = normalize(vec3(g2 * bevel * 0.85, 1.0));
    vec3 wLight = normalize(vec3(-0.45, 0.75, 0.55));
    float wDiff = max(dot(wNormal, wLight), 0.0);

    // Sleek dark slate architectural material
    vec3 wallTop = vec3(0.11, 0.14, 0.19);
    vec3 wallRim = vec3(0.24, 0.31, 0.40);
    vec3 wallCol = mix(wallTop, wallRim, bevel * (0.45 + 0.55 * wDiff));

    // Subtle brushed texture
    float grain = 0.97 + 0.03 * sin(gridPos.x * 1.4 + gridPos.y * 0.6);
    wallCol *= grain;

    // Wet aqua reflection along wall edge where water touches it!
    float wetEdge = smoothstep(1.6, 0.0, depthInWall) * smoothstep(0.12, 0.55, fSmooth.r);
    wallCol += vec3(0.18, 0.68, 0.88) * wetEdge * 0.45;

    // Crisp rim highlight line right at wall boundary
    float edgeLine = exp(-pow(depthInWall - 0.35, 2.0) * 6.0);
    wallCol += vec3(0.22, 0.34, 0.48) * edgeLine * 0.35;

    col = mix(col, wallCol, wallMask);
  }

  // =========================================================================
  // 5. Inlet Nozzle Indicator & Exit Gate Markers
  // =========================================================================
  // Crisp glowing ring at the top faucet nozzle
  float nozzleDist = abs(length(gridPos - vec2(uInletPos.x, uInletPos.y + 1.5)) - (uInletRadius + 0.8));
  float nozzleRing = smoothstep(1.0, 0.0, nozzleDist);
  col += vec3(0.25, 0.82, 1.0) * nozzleRing * 0.45;

  // Exit threshold beacon line at bottom exit chute
  if (gridPos.x >= uExitBox.x && gridPos.x <= uExitBox.y) {
    float dExitLine = abs(gridPos.y - (uExitBox.z - 2.0));
    float exitBar = smoothstep(1.2, 0.0, dExitLine);
    vec3 barCol = mix(vec3(0.12, 0.72, 0.62), vec3(0.35, 1.0, 0.72), uSolvedGlow);
    col += barCol * exitBar * (0.45 + 0.55 * uSolvedGlow);
  }

  // Interactive cursor brush ring preview
  if (uBrushPreview.z > 0.5) {
    float bd = abs(length(gridPos - uBrushPreview.xy) - uBrushPreview.z);
    float ring = smoothstep(0.9, 0.0, bd);
    vec3 bCol = uBrushType == 0 ? vec3(0.35, 0.88, 1.0)
              : uBrushType == 1 ? vec3(0.95, 0.78, 0.35)
              : uBrushType == 2 ? vec3(1.0, 0.42, 0.45)
              : vec3(0.45, 0.98, 0.72);
    col = mix(col, bCol, ring * 0.75);
  }

  // Subtle filmic tone mapping & vignette
  col = col / (1.0 + col * 0.14);
  vec2 vig = vUv * 2.0 - 1.0;
  col *= 1.0 - dot(vig, vig) * 0.08;

  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.96)), 1.0);
}
`;
