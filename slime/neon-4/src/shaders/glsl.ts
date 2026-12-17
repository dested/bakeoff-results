export const GLSL_COMMON = /* glsl */ `
float hash11(uint n) {
  n = (n ^ 61u) ^ (n >> 16u);
  n = n + (n << 3u);
  n = n ^ (n >> 4u);
  n = n * 0x27d4eb2du;
  n = n ^ (n >> 15u);
  return float(n) * (1.0 / 4294967296.0);
}

vec3 distToSegment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float len2 = dot(ab, ab);
  float t = len2 > 0.0001 ? clamp(dot(p - a, ab) / len2, 0.0, 1.0) : 0.0;
  vec2 closest = a + ab * t;
  return vec3(length(p - closest), closest.x, closest.y);
}

vec3 evaluateSpeciesRadiance(vec4 trail) {
  float d0 = 1.0 - exp(-max(trail.x, 0.0) * 0.72);
  float d1 = 1.0 - exp(-max(trail.y, 0.0) * 0.85);
  float d2 = 1.0 - exp(-max(trail.z, 0.0) * 0.78);
  float d3 = 1.0 - exp(-max(trail.w, 0.0) * 0.80);

  vec3 c0 = mix(
    mix(vec3(0.24, 0.07, 0.01), vec3(1.05, 0.62, 0.10), smoothstep(0.0, 0.58, d0)),
    vec3(1.38, 1.18, 0.78),
    smoothstep(0.55, 0.98, d0)
  );
  vec3 c1 = mix(
    mix(vec3(0.01, 0.14, 0.28), vec3(0.05, 0.82, 1.08), smoothstep(0.0, 0.56, d1)),
    vec3(0.78, 1.24, 1.38),
    smoothstep(0.56, 0.98, d1)
  );
  vec3 c2 = mix(
    mix(vec3(0.22, 0.01, 0.11), vec3(1.08, 0.12, 0.44), smoothstep(0.0, 0.58, d2)),
    vec3(1.36, 0.76, 0.96),
    smoothstep(0.56, 0.98, d2)
  );
  vec3 c3 = mix(
    mix(vec3(0.01, 0.18, 0.09), vec3(0.10, 0.98, 0.52), smoothstep(0.0, 0.56, d3)),
    vec3(0.78, 1.32, 0.98),
    smoothstep(0.58, 0.98, d3)
  );

  float w0 = pow(d0, 1.32);
  float w1 = pow(d1, 1.32);
  float w2 = pow(d2, 1.32);
  float w3 = pow(d3, 1.32);
  float wSum = w0 + w1 + w2 + w3 + 0.0001;

  vec3 domColor = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / wSum;
  float totalRaw = d0 + d1 + d2 + d3;
  float totalAmp = 1.0 - exp(-totalRaw * 1.15);

  float maxD = max(max(d0, d1), max(d2, d3));
  float overlap = max(totalRaw - maxD, 0.0);
  vec3 junctionSpark = vec3(0.96, 0.98, 1.05) * pow(clamp(overlap * 0.65, 0.0, 1.0), 1.8) * 0.55;

  return domColor * totalAmp * 1.25 + junctionSpark;
}
`;

export const FULLSCREEN_VS = /* glsl */ `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
  vUv = p * 0.5 + 0.5;
}
`;

export const AGENT_TF_VS = /* glsl */ `#version 300 es
precision highp float;

layout(location = 0) in vec4 aPosAngSp;     // x, y, angle, species (0..3)
layout(location = 1) in vec4 aMeta;         // energy, phase, speedMul, state

out vec4 vPosAngSp;
out vec4 vMeta;
out vec4 vDeposit;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform vec4 uSim;      // simW, simH, time, dt
uniform vec4 uCounts;   // activeAgents, frameIdx, seedStart, densityComp
uniform vec4 uBrush0;   // prevX, prevY, currX, currY (sim coords, Y-down normalized to GL Y-up)
uniform vec4 uBrush1;   // radius, strength, toolId, seedSpecies
uniform vec4 uBrush2;   // velX, velY, activeFlag, pulseAmp
uniform vec4 uKin[4];   // sensorDist, sensorAng, turnAng, speed
uniform vec4 uBeh[4];   // deposit, chiral, pulseFreq, pulseDepth
uniform vec4 uAff[4];   // affinity matrix rows
uniform vec4 uEco[4];   // foodWeight, crowdThresh, wander, arterial

${GLSL_COMMON}

float getChannel(vec4 v, int idx) {
  if (idx == 0) return v.x;
  if (idx == 1) return v.y;
  if (idx == 2) return v.z;
  return v.w;
}

float senseValue(vec2 pos, vec2 invSize, int sp, vec4 aff, vec4 eco) {
  vec2 uv = clamp(pos * invSize, vec2(0.001), vec2(0.999));
  vec4 tr = texture(uTrail, uv);
  vec4 ev = texture(uEnv, uv);
  float v = dot(tr, aff);
  float selfD = getChannel(tr, sp);
  if (selfD > eco.y) {
    v -= (selfD - eco.y) * 1.65;
  }
  v += ev.r * eco.x;
  v -= ev.g * 10.0;
  v += ev.b * 0.65;

  float edgeMargin = 20.0;
  if (pos.x < edgeMargin) v -= (edgeMargin - pos.x) * 0.14;
  if (pos.x > uSim.x - edgeMargin) v -= (pos.x - (uSim.x - edgeMargin)) * 0.14;
  if (pos.y < edgeMargin) v -= (edgeMargin - pos.y) * 0.14;
  if (pos.y > uSim.y - edgeMargin) v -= (pos.y - (uSim.y - edgeMargin)) * 0.14;
  return v;
}

void main() {
  uint idx = uint(gl_VertexID);
  float simW = uSim.x;
  float simH = uSim.y;
  vec2 invSize = vec2(1.0 / simW, 1.0 / simH);
  float time = uSim.z;
  float dtScale = clamp(uSim.w * 60.0, 0.45, 1.8);

  vec2 pos = aPosAngSp.xy;
  float angle = aPosAngSp.z;
  int sp = clamp(int(aPosAngSp.w + 0.5), 0, 3);
  float energy = aMeta.x;
  float phase = aMeta.y;
  float speedMul = aMeta.z;
  float state = aMeta.w;

  vec4 kin = uKin[sp];
  vec4 beh = uBeh[sp];
  vec4 aff = uAff[sp];
  vec4 eco = uEco[sp];

  uint rngBase = idx * 747796405u + uint(uCounts.y) * 2891336453u + 1234567u;
  float r1 = hash11(rngBase);
  float r2 = hash11(rngBase + 1013904223u);
  float r3 = hash11(rngBase + 1664525u);

  int toolId = int(uBrush1.z + 0.5);
  bool brushActive = uBrush2.z > 0.5;

  if (brushActive && toolId == 3) {
    int seedSpec = int(uBrush1.w + 0.5);
    if (seedSpec == 4 || seedSpec == sp) {
      uint activeN = uint(uCounts.x);
      uint seedStart = uint(uCounts.z);
      uint batchSize = max(activeN / 95u, 4096u);
      uint rel = (idx + activeN - (seedStart % activeN)) % activeN;
      if (rel < batchSize) {
        vec2 segP = mix(uBrush0.xy, uBrush0.zw, r1);
        float rad = uBrush1.x * (0.14 + 0.68 * sqrt(r2));
        float ang = r3 * 6.2831853;
        pos = clamp(segP + vec2(cos(ang), sin(ang)) * rad, vec2(8.0), vec2(simW - 8.0, simH - 8.0));
        angle = (sp == 3) ? (ang + 1.48) : (sp == 2 ? ang + 1.57 + (r1 - 0.5) * 0.8 : ang + (r1 - 0.5) * 0.7);
        energy = 2.15;
        state = 1.0;
      }
    }
  }

  if (brushActive && toolId != 3) {
    vec3 seg = distToSegment(pos, uBrush0.xy, uBrush0.zw);
    float dist = seg.x;
    float bRad = uBrush1.x;
    if (dist < bRad * 1.45) {
      float fall = pow(clamp(1.0 - dist / (bRad * 1.45), 0.0, 1.0), 1.4);
      vec2 away = pos - seg.yz;
      vec2 awayDir = away / max(length(away), 0.001);
      if (toolId == 2) {
        pos += awayDir * fall * 11.0 * uBrush1.y;
        if (fall > 0.15) {
          angle = atan(awayDir.y, awayDir.x) + (r1 - 0.5) * 0.7;
          state = 1.0;
        }
      } else if (toolId == 4) {
        vec2 tang = vec2(-awayDir.y, awayDir.x);
        vec2 flow = uBrush2.xy * 0.65 + tang * (4.2 + length(uBrush2.xy) * 0.25);
        pos += flow * fall * 0.65;
        if (length(flow) > 0.2 && fall > 0.12) {
          float targetAng = atan(flow.y, flow.x);
          float diff = atan(sin(targetAng - angle), cos(targetAng - angle));
          angle += diff * clamp(fall * 0.55, 0.0, 0.75);
          energy = min(energy + 0.18 * fall, 2.2);
          state = max(state, fall * 0.8);
        }
      } else if (toolId == 5) {
        pos += awayDir * fall * 14.0 * uBrush1.y;
        angle = atan(awayDir.y, awayDir.x) + (r2 - 0.5) * 0.55;
        energy = min(energy + 0.85 * fall, 2.5);
        state = 1.0;
      } else if (toolId == 1 && dist > 6.0 && fall > 0.08) {
        vec2 toFood = -awayDir;
        float targetAng = atan(toFood.y, toFood.x);
        float diff = atan(sin(targetAng - angle), cos(targetAng - angle));
        angle += diff * fall * 0.22;
        energy = min(energy + 0.14 * fall, 2.4);
      }
    }
  }

  float resScale = simH / 1080.0;
  float sDist = kin.x * resScale * (0.88 + 0.16 * energy);
  float sAng = kin.y;
  float turnAng = kin.z * dtScale;

  float sC = senseValue(pos + vec2(cos(angle), sin(angle)) * sDist, invSize, sp, aff, eco);
  float sL = senseValue(pos + vec2(cos(angle + sAng), sin(angle + sAng)) * sDist, invSize, sp, aff, eco);
  float sR = senseValue(pos + vec2(cos(angle - sAng), sin(angle - sAng)) * sDist, invSize, sp, aff, eco);

  float randTurn = 0.65 + 0.7 * r1;
  float turnDelta = 0.0;
  if (sC > sL && sC > sR) {
    turnDelta = (r2 - 0.5) * eco.z * 0.45;
  } else if (sC < sL && sC < sR) {
    turnDelta = (((r3 + beh.y * 2.5) > 0.5) ? 1.0 : -1.0) * turnAng * randTurn;
  } else if (sL > sR) {
    turnDelta = turnAng * randTurn;
  } else if (sR > sL) {
    turnDelta = -turnAng * randTurn;
  } else {
    turnDelta = (r2 - 0.5) * turnAng * 0.6;
  }

  float gradCalm = 1.0 / (1.0 + abs(sL - sR) * 1.4 + max(sC, 0.0) * 0.55);
  angle += turnDelta + beh.y * dtScale * (0.55 + 0.85 * gradCalm);

  vec2 curUv = clamp(pos * invSize, vec2(0.001), vec2(0.999));
  vec4 hereTrail = texture(uTrail, curUv);
  vec4 hereEnv = texture(uEnv, curUv);

  if (hereEnv.r > 0.015) {
    energy = min(2.45, energy + hereEnv.r * 0.28 * dtScale);
    state = min(1.0, state + 0.12);
  } else {
    energy = mix(energy, 1.0, 0.018 * dtScale);
    state = max(0.0, state - 0.03 * dtScale);
  }

  float spatialWave = (pos.x * 0.011 + pos.y * 0.0085) / max(resScale, 0.4);
  float waveArg = time * beh.z + phase * 0.35 + spatialWave;
  float pulseWave = pow(0.5 + 0.5 * sin(waveArg), 2.4);
  float pulseFactor = (1.0 - beh.w) + beh.w * (0.28 + 1.38 * pulseWave) * uBrush2.w;

  float selfHere = getChannel(hereTrail, sp);
  float arterial = 1.0 + eco.w * min(selfHere, 2.2) * 0.34;
  float stepDist = kin.w * resScale * speedMul * pulseFactor * arterial * (0.76 + 0.32 * energy) * dtScale;

  vec2 nextPos = pos + vec2(cos(angle), sin(angle)) * stepDist;
  vec4 nextEnv = texture(uEnv, clamp(nextPos * invSize, vec2(0.001), vec2(0.999)));
  if (nextEnv.g > 0.28) {
    angle += 2.35 + (r1 - 0.5) * 1.4;
    nextPos = pos;
    state = 0.85;
  }

  float pad = 3.0;
  if (nextPos.x < pad) {
    nextPos.x = pad + (pad - nextPos.x) * 0.5;
    angle = 3.14159265 - angle + (r1 - 0.5) * 0.4;
  } else if (nextPos.x >= simW - pad) {
    nextPos.x = (simW - pad) - (nextPos.x - (simW - pad)) * 0.5;
    angle = 3.14159265 - angle + (r1 - 0.5) * 0.4;
  }
  if (nextPos.y < pad) {
    nextPos.y = pad + (pad - nextPos.y) * 0.5;
    angle = -angle + (r2 - 0.5) * 0.4;
  } else if (nextPos.y >= simH - pad) {
    nextPos.y = (simH - pad) - (nextPos.y - (simH - pad)) * 0.5;
    angle = -angle + (r2 - 0.5) * 0.4;
  }
  nextPos = clamp(nextPos, vec2(1.0), vec2(simW - 2.0, simH - 2.0));
  if (angle > 6.2831853) angle -= 6.2831853;
  if (angle < -6.2831853) angle += 6.2831853;

  vPosAngSp = vec4(nextPos, angle, float(sp));
  vMeta = vec4(energy, phase, speedMul, state);

  float dep = beh.x * (0.68 + 0.45 * energy + 0.25 * state) * (0.72 + 0.40 * pulseWave) * uCounts.w;
  vDeposit = vec4(
    sp == 0 ? dep : 0.0,
    sp == 1 ? dep : 0.0,
    sp == 2 ? dep : 0.0,
    sp == 3 ? dep : 0.0
  );

  vec2 ndc = (nextPos * invSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`;

export const AGENT_DEPOSIT_FS = /* glsl */ `#version 300 es
precision highp float;
in vec4 vDeposit;
out vec4 fragColor;
void main() {
  fragColor = vDeposit;
}
`;

export const INIT_FIELD_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outTrail;
layout(location = 1) out vec4 outEnv;

uniform vec4 uSim; // w, h, seed, 0

void main() {
  float aspect = uSim.x / max(uSim.y, 1.0);
  vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);
  float seedPhase = uSim.z * 0.013;
  float n1 = sin(p.x * 8.5 + seedPhase) * cos(p.y * 9.2 - seedPhase * 0.7);
  float n2 = sin((p.x * 13.0 - p.y * 11.0) + seedPhase * 1.3);
  float food = smoothstep(0.62, 0.96, n1 * 0.65 + n2 * 0.35) * 0.55;
  food += exp(-dot(p, p) * 26.0) * 0.35;
  vec2 dL = p - vec2(-0.44, -0.05);
  vec2 dR = p - vec2(0.44, 0.06);
  food += exp(-dot(dL, dL) * 36.0) * 0.30 + exp(-dot(dR, dR) * 36.0) * 0.30;
  outTrail = vec4(0.0);
  outEnv = vec4(food, 0.0, 0.0, 0.0);
}
`;

export const DIFFUSE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outTrail;
layout(location = 1) out vec4 outEnv;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform sampler2D uDeposit;
uniform vec4 uSim;       // w, h, time, dt
uniform vec4 uDecay;
uniform vec4 uDiffuse;
uniform vec4 uEnvParams; // foodDecay, cutHeal, regen, pulseAmp
uniform vec4 uBrush0;
uniform vec4 uBrush1;
uniform vec4 uBrush2;

${GLSL_COMMON}

void main() {
  vec2 simSize = uSim.xy;
  vec2 texel = 1.0 / simSize;
  vec2 pos = vUv * simSize;
  float time = uSim.z;

  vec4 fresh = texture(uDeposit, vUv);
  int toolId = int(uBrush1.z + 0.5);
  bool brushActive = uBrush2.z > 0.5;

  vec2 sampleUv = vUv;
  float brushDist = 99999.0;
  float brushFall = 0.0;
  if (brushActive) {
    vec3 seg = distToSegment(pos, uBrush0.xy, uBrush0.zw);
    brushDist = seg.x;
    float bRad = uBrush1.x;
    if (brushDist < bRad * 1.5) {
      brushFall = pow(clamp(1.0 - brushDist / (bRad * 1.5), 0.0, 1.0), 1.6);
      if (toolId == 4) {
        vec2 away = pos - seg.yz;
        vec2 awayDir = away / max(length(away), 0.001);
        vec2 tang = vec2(-awayDir.y, awayDir.x);
        vec2 flow = uBrush2.xy * 0.55 + tang * 4.0;
        sampleUv = clamp((pos - flow * brushFall * 0.55) * texel, vec2(0.0005), vec2(0.9995));
      }
    }
  }

  vec4 origTrail = texture(uTrail, sampleUv);
  vec4 origEnv = texture(uEnv, vUv);

  vec4 sumTrail = vec4(0.0);
  float sumW = 0.0;
  float sumFood = 0.0;
  float sumExcite = 0.0;
  float sumBarrier = 0.0;

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 nuv = clamp(vUv + vec2(float(dx), float(dy)) * texel, vec2(0.0005), vec2(0.9995));
      float k = (dx == 0 && dy == 0) ? 4.0 : ((dx == 0 || dy == 0) ? 2.0 : 1.0);
      vec4 nEnv = texture(uEnv, nuv);
      vec4 nTrail = texture(uTrail, nuv);
      float passability = 1.0 - clamp(nEnv.g * 1.35, 0.0, 0.96);
      float w = k * passability;
      sumTrail += nTrail * w;
      sumW += w;
      sumFood += nEnv.r * k;
      sumExcite += nEnv.b * k;
      sumBarrier += nEnv.g * k;
    }
  }

  vec4 blurTrail = sumTrail / max(sumW, 0.001);
  vec4 nextTrail = mix(origTrail, blurTrail, uDiffuse) * uDecay + fresh;
  nextTrail = nextTrail / (vec4(1.0) + nextTrail * 0.055);

  float totalFresh = fresh.x + fresh.y + fresh.z + fresh.w;
  float totalTrail = nextTrail.x + nextTrail.y + nextTrail.z + nextTrail.w;

  float nextFood = mix(origEnv.r, sumFood * (1.0 / 16.0), 0.22) * uEnvParams.x;
  nextFood = max(0.0, nextFood - totalFresh * 0.055);

  if (totalTrail < 0.14 && origEnv.g < 0.05) {
    float w1 = sin(vUv.x * 14.0 + time * 0.17) * cos(vUv.y * 11.0 - time * 0.13);
    float w2 = sin((vUv.x * 19.0 - vUv.y * 16.0) - time * 0.11);
    float upwell = smoothstep(0.68, 0.98, w1 * 0.6 + w2 * 0.4);
    nextFood = min(0.75, nextFood + upwell * uEnvParams.z);
  }

  float nextBarrier = mix(origEnv.g, sumBarrier * (1.0 / 16.0), 0.08) * uEnvParams.y;
  if (nextBarrier < 0.003) nextBarrier = 0.0;
  nextTrail *= (1.0 - clamp(nextBarrier * 0.82, 0.0, 0.95));

  float nextExcite = mix(origEnv.b, sumExcite * (1.0 / 16.0), 0.38) * 0.935;
  float nextFlux = mix(origEnv.a * 0.78, min(3.2, totalFresh * 1.65), 0.42);

  if (brushActive && brushDist < uBrush1.x * 1.4) {
    float bRad = uBrush1.x;
    float innerFall = pow(clamp(1.0 - brushDist / bRad, 0.0, 1.0), 1.5);
    float softNoise = 0.78 + 0.22 * sin(pos.x * 0.19 + time * 3.0) * cos(pos.y * 0.17 - time * 2.5);

    if (toolId == 1) {
      nextFood = min(3.2, nextFood + innerFall * softNoise * 0.65 * uBrush1.y);
      nextExcite = min(2.0, nextExcite + innerFall * 0.45);
    } else if (toolId == 2) {
      float cutRad = max(bRad * 0.38, 10.0);
      float cutMask = smoothstep(cutRad, cutRad * 0.25, brushDist);
      nextBarrier = min(1.5, nextBarrier + cutMask * 1.15 * uBrush1.y);
      nextTrail *= (1.0 - cutMask * 0.96);
      nextFood *= (1.0 - cutMask * 0.7);
      float rim = smoothstep(cutRad * 1.45, cutRad * 0.9, brushDist) * (1.0 - cutMask);
      nextExcite = min(2.0, nextExcite + rim * 0.65);
    } else if (toolId == 3) {
      int seedSpec = int(uBrush1.w + 0.5);
      float bloomAmt = innerFall * softNoise * 0.72 * uBrush1.y;
      if (seedSpec == 0) nextTrail.x += bloomAmt;
      else if (seedSpec == 1) nextTrail.y += bloomAmt;
      else if (seedSpec == 2) nextTrail.z += bloomAmt;
      else if (seedSpec == 3) nextTrail.w += bloomAmt;
      else {
        float ang = atan(pos.y - uBrush0.w, pos.x - uBrush0.z) + time * 0.8;
        vec4 q = vec4(
          max(0.0, cos(ang)),
          max(0.0, cos(ang - 1.5708)),
          max(0.0, cos(ang - 3.1416)),
          max(0.0, cos(ang - 4.7124))
        );
        nextTrail += q * bloomAmt * 1.15;
      }
      nextFood = min(2.0, nextFood + innerFall * 0.22);
      nextExcite = min(2.0, nextExcite + innerFall * 0.55);
    } else if (toolId == 4) {
      nextExcite = min(1.8, nextExcite + innerFall * 0.32);
    } else if (toolId == 5) {
      float ringDist = abs(brushDist - bRad * 0.68);
      float ring = exp(-(ringDist * ringDist) / max(bRad * bRad * 0.035, 16.0));
      nextExcite = min(2.5, nextExcite + ring * 0.95);
      nextTrail *= (1.0 - smoothstep(bRad * 0.55, 0.0, brushDist) * 0.45);
    }
  }

  outTrail = nextTrail;
  outEnv = vec4(nextFood, nextBarrier, nextExcite, nextFlux);
}
`;

export const BLOOM_EXTRACT_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform vec2 uTexel;

${GLSL_COMMON}

void main() {
  vec4 tr = (
    texture(uTrail, vUv + vec2(-uTexel.x, -uTexel.y)) +
    texture(uTrail, vUv + vec2( uTexel.x, -uTexel.y)) +
    texture(uTrail, vUv + vec2(-uTexel.x,  uTexel.y)) +
    texture(uTrail, vUv + vec2( uTexel.x,  uTexel.y))
  ) * 0.25;
  vec4 ev = texture(uEnv, vUv);
  vec3 col = evaluateSpeciesRadiance(tr);
  col += vec3(0.55, 0.75, 0.95) * min(ev.r, 1.5) * 0.16;
  col += vec3(0.70, 0.88, 1.05) * min(ev.b, 1.5) * 0.24;

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float threshold = 0.26;
  float knee = 0.24;
  float soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  float contrib = max(lum - threshold, (soft * soft) / (4.0 * knee + 0.0001)) / max(lum, 0.0001);
  fragColor = vec4(col * contrib, 1.0);
}
`;

export const BLOOM_BLUR_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSrc;
uniform vec2 uStep;

void main() {
  vec3 sum = texture(uSrc, vUv).rgb * 0.204164;
  sum += texture(uSrc, vUv + uStep * 1.407333).rgb * 0.304005;
  sum += texture(uSrc, vUv - uStep * 1.407333).rgb * 0.304005;
  sum += texture(uSrc, vUv + uStep * 3.294215).rgb * 0.093913;
  sum += texture(uSrc, vUv - uStep * 3.294215).rgb * 0.093913;
  fragColor = vec4(sum, 1.0);
}
`;

export const RENDER_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTrail;
uniform sampler2D uEnv;
uniform sampler2D uBloom;
uniform vec4 uSim;     // w, h, time, filmFlag
uniform vec4 uBrush0;
uniform vec4 uBrush1;
uniform vec4 uBrush2;  // velX, velY, activeFlag, cursorVis

${GLSL_COMMON}

vec3 acesFilm(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  vec2 simSize = uSim.xy;
  vec2 texel = 1.0 / simSize;
  float time = uSim.z;

  vec4 tr = texture(uTrail, uv);
  vec4 ev = texture(uEnv, uv);
  vec3 bloom = texture(uBloom, uv).rgb;

  vec2 centered = (uv - 0.5) * vec2(simSize.x / max(simSize.y, 1.0), 1.0);
  float r2 = dot(centered, centered);
  vec3 bgBase = mix(vec3(0.015, 0.024, 0.044), vec3(0.005, 0.008, 0.016), clamp(r2 * 1.15, 0.0, 1.0));
  float agarWave = 0.5 + 0.5 * sin(uv.x * 18.0 + sin(uv.y * 12.0 + time * 0.08));
  vec3 color = bgBase * (0.94 + 0.12 * agarWave);

  float food = clamp(ev.r, 0.0, 2.5);
  if (food > 0.01) {
    float shimmer = 0.88 + 0.12 * sin(uv.x * 90.0 + time * 2.2) * cos(uv.y * 85.0 - time * 1.9);
    float foodGlow = pow(smoothstep(0.02, 1.6, food), 1.15);
    vec3 foodCol = mix(vec3(0.07, 0.14, 0.22), vec3(0.42, 0.56, 0.68), foodGlow) * shimmer;
    color += foodCol * foodGlow * 0.42;
  }

  vec3 slimeCol = evaluateSpeciesRadiance(tr);
  float heightC = dot(tr, vec4(1.0));

  float hR = log2(1.0 + dot(texture(uTrail, uv + vec2(texel.x * 1.5, 0.0)), vec4(1.0)) * 2.5);
  float hL = log2(1.0 + dot(texture(uTrail, uv - vec2(texel.x * 1.5, 0.0)), vec4(1.0)) * 2.5);
  float hD = log2(1.0 + dot(texture(uTrail, uv + vec2(0.0, texel.y * 1.5)), vec4(1.0)) * 2.5);
  float hU = log2(1.0 + dot(texture(uTrail, uv - vec2(0.0, texel.y * 1.5)), vec4(1.0)) * 2.5);

  vec2 grad = vec2(hL - hR, hU - hD);
  vec3 N = normalize(vec3(grad * 2.6, 1.0));
  vec3 halfVec = normalize(normalize(vec3(-0.45, 0.55, 0.70)) + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, halfVec), 0.0), 26.0);
  float rim = pow(clamp(length(grad) * 1.35, 0.0, 1.0), 1.6);

  float filmPresence = smoothstep(0.03, 0.45, heightC);
  vec3 wetSheen = (slimeCol * 0.45 + vec3(0.45, 0.52, 0.62)) * (spec * 0.48 + rim * 0.14) * filmPresence;

  float flux = clamp(ev.a, 0.0, 3.0);
  float fluxSpark = pow(clamp(flux * 0.52, 0.0, 1.0), 1.35) * 0.85;
  vec3 fluxCol = (slimeCol * 0.82 + vec3(0.22, 0.24, 0.28)) * fluxSpark * 0.58;

  color += slimeCol + wetSheen + fluxCol;

  float scar = clamp(ev.g, 0.0, 1.5);
  if (scar > 0.01) {
    float trench = smoothstep(0.15, 0.85, scar);
    color *= (1.0 - trench * 0.88);
    float scarEdge = smoothstep(0.02, 0.28, scar) * (1.0 - smoothstep(0.32, 0.85, scar));
    color += vec3(0.42, 0.08, 0.18) * scarEdge * 0.75;
  }

  float exc = clamp(ev.b, 0.0, 2.5);
  color += vec3(0.45, 0.72, 1.0) * pow(exc * 0.45, 1.4) * 0.35;
  color += bloom * 0.56;

  bool showHalo = (uBrush2.w > 0.5) || (uBrush2.z > 0.5);
  if (showHalo) {
    vec2 pixelPos = uv * simSize;
    float dCur = length(pixelPos - uBrush0.zw);
    float rad = uBrush1.x;
    int toolId = int(uBrush1.z + 0.5);
    float ringW = uBrush2.z > 0.5 ? 2.2 : 1.4;
    float ring = exp(-pow((dCur - rad * 0.72) / ringW, 2.0));
    vec3 haloCol = vec3(1.0, 0.85, 0.55);
    if (toolId == 2) haloCol = vec3(1.0, 0.32, 0.44);
    else if (toolId == 3) haloCol = vec3(0.35, 1.0, 0.65);
    else if (toolId == 4) haloCol = vec3(0.25, 0.85, 1.0);
    else if (toolId == 5) haloCol = vec3(0.82, 0.52, 1.0);
    float haloAlpha = uBrush2.z > 0.5 ? 0.42 : 0.18;
    float filmScale = uSim.w > 0.5 ? 0.38 : 1.0;
    color += haloCol * ring * haloAlpha * filmScale;
  }

  color *= 1.12;
  color = acesFilm(color);
  color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.15));
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  fragColor = vec4(clamp(color + dither, 0.0, 1.0), 1.0);
}
`;
