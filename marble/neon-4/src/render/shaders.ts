/**
 * WebGL2 (GLSL ES 3.00) shader programs:
 *  - Shadow depth pass
 *  - Atmospheric sunlit sky dome
 *  - Curved-world procedural PBR architectural materials + PCF shadows + contact shadow & impact ripples
 *  - Hero Lapis-Cobalt & Molten-Gold Kintsugi Marble clearcoat shader
 */

export const SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;

uniform mat4 uLightVP;
uniform mat4 uModel;

void main() {
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}
`;

export const SHADOW_FS = `#version 300 es
precision highp float;
void main() {
  // Depth written automatically
}
`;

export const SKY_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.9999, 1.0);
}
`;

export const SKY_FS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uCloudColor;
uniform vec3 uCamForward;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;
uniform float uAspect;
uniform float uTime;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.04 + vec2(17.1, 31.7);
    a *= 0.48;
  }
  return s;
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 toLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 dir = normalize(
    uCamForward +
    uCamRight * (ndc.x * uAspect * uTanHalfFov) +
    uCamUp * (ndc.y * uTanHalfFov)
  );

  vec3 zenithLin = toLinear(uSkyZenith);
  vec3 horizonLin = toLinear(uSkyHorizon);
  vec3 sunLin = toLinear(uSunColor);
  vec3 cloudLin = toLinear(uCloudColor);

  float elev = dir.y;
  float horizonBand = exp(-abs(elev + 0.05) * 6.5);
  // Camera pitches slightly downward, so frame the rich sky gradient across [-0.14 .. +0.26]!
  float skyT = smoothstep(-0.14, 0.28, elev);
  vec3 col = mix(horizonLin, zenithLin, skyT);

  // Soft warm sunlit valley depth below the horizon
  if (elev < -0.02) {
    vec3 valleyTint = mix(horizonLin * 0.88, zenithLin * 0.55 + horizonLin * 0.45, smoothstep(-0.02, -0.45, elev));
    col = mix(col, valleyTint, smoothstep(-0.02, -0.42, elev));
  }

  // Warm sun glow & subtle sunlit disk
  vec3 sunD = normalize(uSunDir);
  float sunCos = max(dot(dir, sunD), 0.0);
  float mieGlow = pow(sunCos, 5.0) * 0.26 + pow(sunCos, 32.0) * 0.36;
  float sunDisk = smoothstep(0.9965, 0.9988, sunCos) * 1.45;
  col += sunLin * (mieGlow + sunDisk + horizonBand * pow(sunCos, 2.0) * 0.14);

  // Soft high-altitude painted cumulus wisps visible across upper sky!
  if (elev > -0.04) {
    vec2 cloudUv = dir.xz / (elev + 0.32) * 1.05 + vec2(uTime * 0.010, -uTime * 0.014);
    float n = fbm(cloudUv);
    float cloudMask = smoothstep(0.46, 0.76, n) * smoothstep(-0.04, 0.12, elev) * smoothstep(0.75, 0.20, elev);
    vec3 litCloud = mix(cloudLin * 0.82, sunLin * 1.15, pow(sunCos, 2.5) * 0.55 + 0.25);
    col = mix(col, litCloud, cloudMask * 0.46);
  }

  // Gentle artistic edge framing
  float vig = 1.0 - dot(ndc * vec2(0.55, 0.65), ndc * vec2(0.55, 0.65)) * 0.14;
  col *= vig;

  col = acesToneMap(col);
  col = pow(col, vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

export const WORLD_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uLightVP;
uniform vec3 uCamPos;
uniform vec2 uBend;      // (bendX, bendY) subtle horizon curvature
uniform vec3 uHalfSize;  // object half extents for crisp scale-independent edge trim

out vec3 vWorldPos;
out vec3 vBentWorldPos;
out vec3 vNormal;
out vec3 vLocalPos;
out vec3 vLocalNormal;
out vec2 vUv;
out vec4 vShadowCoord;
out float vForwardDist;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos * uHalfSize;
  vLocalNormal = aNormal;
  vUv = aUv;

  // Normal matrix (handles non-uniform scaling cleanly)
  mat3 m3 = mat3(uModel);
  vNormal = normalize(transpose(inverse(m3)) * aNormal);

  // Unbent shadow coordinate for mathematically exact shadow mapping
  vShadowCoord = uLightVP * wp;

  // Subtle curved-world horizon bend (nearly zero in foreground 0..14 units, sweeping into distance!)
  float dz = max(0.0, -(wp.z - uCamPos.z) - 4.0);
  vForwardDist = -(wp.z - uCamPos.z);
  vec3 bent = wp.xyz;
  bent.x += uBend.x * dz * dz;
  bent.y += uBend.y * dz * dz;
  vBentWorldPos = bent;

  gl_Position = uViewProj * vec4(bent, 1.0);
}
`;

export const WORLD_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vBentWorldPos;
in vec3 vNormal;
in vec3 vLocalPos;
in vec3 vLocalNormal;
in vec2 vUv;
in vec4 vShadowCoord;
in float vForwardDist;

out vec4 fragColor;

uniform sampler2D uShadowMap;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform vec3 uSkyHorizon;

uniform vec3 uColorPrimary;
uniform vec3 uColorSecondary;
uniform vec3 uColorTrim;
uniform vec3 uColorAccent;
uniform vec3 uHalfSize;

uniform int uObjectType;  // 0=slab, 1=architecture, 2=brass/gold, 3=monument, 4=cloud, 5=particle
uniform int uMaterialId;  // 0..9 architectural material
uniform int uTileKind;    // 0=solid, 1=resonator, 2=crumble, 3=moving, 4=slick, 5=tilt, 6=lotus, 7=threshold

uniform vec3 uMarblePos;     // (x, y, worldZ)
uniform float uBouncePhase;  // [0..1]
uniform vec4 uRipple;        // (worldX, worldZ, age, strength)
uniform float uTime;
uniform float uAlpha;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise2(p);
    p = p * 2.13 + vec2(11.3, 27.9);
    a *= 0.5;
  }
  return v;
}

// Cellular edge distance for ceramic crackle glaze & kintsugi veins
float crackleEdge(vec2 p) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash21(n + g), hash21(n + g + vec2(41.7, 17.3)));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return sqrt(d2) - sqrt(d1);
}

float sampleShadow(vec4 sc, float ndotl) {
  vec3 proj = sc.xyz / sc.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 0.999) {
    return 1.0;
  }
  float bias = max(0.0022 * (1.0 - ndotl), 0.0008);
  vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float depth = texture(uShadowMap, proj.xy + vec2(float(x), float(y)) * texel * 1.35).r;
      lit += (proj.z - bias <= depth) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 toLinearW(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vBentWorldPos);
  vec3 L = normalize(uSunDir);

  // Convert authored sRGB palette inputs to physically linear lighting space!
  vec3 cPrimary = toLinearW(uColorPrimary);
  vec3 cSecondary = toLinearW(uColorSecondary);
  vec3 cTrim = toLinearW(uColorTrim);
  vec3 cAccent = toLinearW(uColorAccent);
  vec3 cSun = toLinearW(uSunColor);
  vec3 cAmbSky = toLinearW(uAmbientSky);
  vec3 cAmbGnd = toLinearW(uAmbientGround);
  vec3 cFog = toLinearW(uFogColor);
  vec3 cSkyHor = toLinearW(uSkyHorizon);

  vec3 albedo = cPrimary;
  float roughness = 0.55;
  float metalness = 0.04;
  vec3 emissive = vec3(0.0);

  // =========================================================================
  // 0: HANDCRAFTED ARCHITECTURAL SLABS (10 procedural materials + tile kinds)
  // =========================================================================
  if (uObjectType == 0) {
    bool isTop = vLocalNormal.y > 0.75;
    bool isBevel = vLocalNormal.y > 0.25 && vLocalNormal.y <= 0.75;
    vec2 wpXZ = vWorldPos.xz;
    vec2 edgeDist = uHalfSize.xz - abs(vLocalPos.xz);
    float minEdge = min(edgeDist.x, edgeDist.y);

    if (isTop) {
      // Base procedural surface texture per material!
      if (uMaterialId == 0) {
        // Travertine Limestone: warm sedimentary veins + subtle pores + carved ashlar seams
        float veins = fbm2(wpXZ * vec2(0.55, 0.28));
        float pores = smoothstep(0.64, 0.76, noise2(wpXZ * 4.8));
        albedo = cPrimary * (0.86 + 0.24 * veins - 0.14 * pores);
        vec2 grid = abs(fract(vLocalPos.xz * 0.55 + 0.5) - 0.5);
        float seam = smoothstep(0.028, 0.0, min(grid.x, grid.y));
        albedo = mix(albedo, cPrimary * 0.66, seam * 0.45);
        roughness = 0.60;
      } else if (uMaterialId == 1) {
        // Hinoki Cedar Wood: fine longitudinal wood grain + plank seams + warm oiled sheen
        float grain = sin(wpXZ.x * 16.0 + fbm2(wpXZ * vec2(2.5, 0.35)) * 7.5) * 0.5 + 0.5;
        float plankIdx = floor(vLocalPos.x * 1.15);
        float plankTone = 0.88 + 0.20 * hash21(vec2(plankIdx, floor(vLocalPos.z * 0.25)));
        float seamX = smoothstep(0.036, 0.0, abs(fract(vLocalPos.x * 1.15) - 0.5));
        albedo = cPrimary * plankTone * (0.86 + 0.22 * grain);
        albedo = mix(albedo, cSecondary * 0.45, seamX * 0.65);
        roughness = 0.42;
      } else if (uMaterialId == 2) {
        // Celadon Kiln Crackle-Glaze Ceramic: glossy jade with fine dark crackle network!
        float cr = crackleEdge(wpXZ * 1.45);
        float crackLine = smoothstep(0.055, 0.01, cr);
        float glazePool = fbm2(wpXZ * 0.7);
        albedo = mix(cPrimary * (0.88 + 0.22 * glazePool), cAccent * 0.55, crackLine * 0.52);
        roughness = 0.16;
      } else if (uMaterialId == 3) {
        // Ochre Carved Sandstone: layered warm strata + fine sand grain
        float strata = sin(wpXZ.y * 2.2 + fbm2(wpXZ * 0.85) * 5.0) * 0.5 + 0.5;
        float grit = noise2(wpXZ * 7.5);
        albedo = mix(cPrimary * 0.78, cPrimary * 1.16, strata) * (0.90 + 0.16 * grit);
        roughness = 0.66;
      } else if (uMaterialId == 4) {
        // Honed Basalt & Astrolabe Brass Observatory: matte mineral basalt + engraved golden rings!
        float fleck = noise2(wpXZ * 6.0);
        albedo = cPrimary * (0.84 + 0.26 * fleck);
        float r = length(vLocalPos.xz);
        float ring1 = smoothstep(0.045, 0.01, abs(fract(r * 0.75) - 0.5));
        float crossLine = smoothstep(0.035, 0.008, min(abs(vLocalPos.x), abs(vLocalPos.z)));
        float brassMask = max(ring1 * 0.88, crossLine * 0.60) * smoothstep(0.22, 0.42, minEdge);
        albedo = mix(albedo, cTrim, brassMask);
        metalness = mix(0.08, 0.84, brassMask);
        roughness = mix(0.46, 0.22, brassMask);
      } else if (uMaterialId == 5) {
        // Rose Marble & Alabaster: flowing mineral marble veins + satin sheen
        float vWave = sin((wpXZ.x + wpXZ.y * 0.7) * 2.4 + fbm2(wpXZ * 1.1) * 6.0);
        float vein = pow(1.0 - abs(vWave), 3.6);
        albedo = mix(cPrimary, cSecondary * 1.05, vein * 0.52);
        roughness = 0.28;
      } else if (uMaterialId == 6) {
        // Kintsugi Ivory Porcelain: glossy cream ceramic + molten gold fracture lines!
        float cr = crackleEdge(wpXZ * 0.78);
        float goldSeam = smoothstep(0.052, 0.012, cr);
        albedo = mix(cPrimary * (0.94 + 0.08 * noise2(wpXZ * 2.0)), cTrim * 1.15, goldSeam);
        metalness = mix(0.05, 0.90, goldSeam);
        roughness = mix(0.16, 0.18, goldSeam);
        emissive += cTrim * goldSeam * 0.12;
      } else if (uMaterialId == 7) {
        // Kiln Terracotta Tile Grid + lime mortar
        vec2 g = abs(fract(vLocalPos.xz * 0.85) - 0.5);
        float mortar = smoothstep(0.044, 0.012, min(g.x, g.y));
        float kilnVar = 0.86 + 0.24 * hash21(floor(vLocalPos.xz * 0.85));
        albedo = mix(cPrimary * kilnVar, cSecondary, mortar * 0.75);
        roughness = 0.56;
      } else if (uMaterialId == 8) {
        // Cloud Citadel Carved Limestone + Delft Sky Border
        float n = fbm2(wpXZ * 0.8);
        albedo = cPrimary * (0.92 + 0.12 * n);
        float delftBand = smoothstep(0.055, 0.0, abs(minEdge - 0.38));
        albedo = mix(albedo, cSecondary, delftBand * 0.88);
        roughness = 0.40;
      } else {
        // Silver Slate Atelier: fine mineral slate grain + gilded brass geometry
        float slate = fbm2(wpXZ * vec2(1.4, 0.45));
        albedo = cPrimary * (0.84 + 0.26 * slate);
        float diamond = smoothstep(0.038, 0.008, abs(abs(vLocalPos.x) + abs(vLocalPos.z) - 1.15));
        albedo = mix(albedo, cTrim, diamond * 0.80);
        metalness = mix(0.10, 0.82, diamond * 0.80);
        roughness = mix(0.45, 0.22, diamond * 0.80);
      }

      // Inlaid Brushed Brass / Accent Perimeter Frame on every slab top!
      float trimBand = smoothstep(0.040, 0.0, abs(minEdge - 0.16));
      albedo = mix(albedo, cTrim, trimBand * 0.88);
      metalness = mix(metalness, 0.80, trimBand * 0.88);
      roughness = mix(roughness, 0.24, trimBand * 0.88);

      // Subtle centerline sightline groove
      float centerGuide = smoothstep(0.055, 0.0, abs(vLocalPos.x)) * smoothstep(0.25, 0.55, edgeDist.y);
      albedo = mix(albedo, cAccent, centerGuide * 0.22);

      // ---- SPECIAL TILE VISUAL SIGNATURES (100% wordless readability!) ----
      if (uTileKind == 1) {
        // BRASS RESONATOR PAD: gleaming concentric bronze gong rings + pulsing warm glow!
        float d = length(vLocalPos.xz);
        float rings = smoothstep(0.055, 0.01, abs(fract(d * 1.45 - uTime * 0.35) - 0.5)) * smoothstep(1.35, 0.2, d);
        float disc = smoothstep(1.22, 0.98, d);
        vec3 bronze = toLinearW(vec3(0.95, 0.70, 0.24));
        albedo = mix(albedo, bronze, disc * 0.90);
        metalness = mix(metalness, 0.90, disc);
        roughness = mix(roughness, 0.18, disc);
        float pulse = 0.55 + 0.45 * sin(uTime * 6.0);
        emissive += toLinearW(vec3(0.98, 0.68, 0.20)) * (rings * 0.48 + smoothstep(0.45, 0.0, d) * 0.36 * pulse);
      } else if (uTileKind == 2) {
        // CRUMBLING TERRACOTTA: dry kiln clay with warm glowing fracture cracks!
        float cr = crackleEdge(vLocalPos.xz * 1.65 + vec2(3.1, 1.7));
        float crack = smoothstep(0.095, 0.018, cr);
        vec3 clay = toLinearW(vec3(0.76, 0.38, 0.25));
        albedo = mix(albedo * 0.45 + clay * 0.55, toLinearW(vec3(0.18, 0.08, 0.05)), crack * 0.88);
        emissive += toLinearW(vec3(0.95, 0.45, 0.15)) * smoothstep(0.045, 0.008, cr) * 0.42;
        roughness = 0.76;
      } else if (uTileKind == 4) {
        // CELADON GLAZE SLICK DRIFT PLATE: mirror-smooth translucent aquamarine sheen!
        vec3 aqua = toLinearW(vec3(0.44, 0.82, 0.84));
        float sheen = sin((vLocalPos.x + vLocalPos.z) * 3.5) * 0.5 + 0.5;
        albedo = mix(albedo, aqua, 0.64 + 0.14 * sheen);
        roughness = 0.08;
        metalness = 0.18;
      } else if (uTileKind == 5) {
        // CANTILEVER SEE-SAW SLAB: central brass pivot fulcrum bar + balance chevrons!
        float pivotBar = smoothstep(0.10, 0.03, abs(vLocalPos.x));
        float chev = smoothstep(0.055, 0.01, abs(abs(vLocalPos.x) - 0.65 - abs(vLocalPos.z) * 0.35));
        albedo = mix(albedo, toLinearW(vec3(0.90, 0.70, 0.28)), max(pivotBar, chev * 0.70));
        metalness = mix(metalness, 0.85, pivotBar);
      } else if (uTileKind == 6) {
        // BLOOMING LOTUS PORCELAIN: delicate luminous petal ribs
        float ang = atan(vLocalPos.z, vLocalPos.x);
        float petals = smoothstep(0.22, 0.0, abs(sin(ang * 4.0))) * smoothstep(0.15, 0.9, length(vLocalPos.xz));
        albedo = mix(albedo, toLinearW(vec3(0.97, 0.94, 0.86)), 0.38);
        albedo = mix(albedo, cTrim, petals * 0.65);
        roughness = 0.18;
      } else if (uTileKind == 7) {
        // GRAND SANCTUARY THRESHOLD: radiant ceremonial brass sunburst inlay!
        float r = length(vLocalPos.xz);
        float ang = atan(vLocalPos.z, vLocalPos.x);
        float rays = smoothstep(0.25, 0.02, abs(sin(ang * 8.0))) * smoothstep(0.3, 1.5, r);
        float circle = smoothstep(0.08, 0.01, abs(r - 1.15));
        float goldMask = max(rays * 0.62, circle);
        albedo = mix(albedo, cTrim * 1.15, goldMask);
        metalness = mix(metalness, 0.88, goldMask);
        emissive += cTrim * goldMask * 0.18;
      }

      // ---- EXPANDING IMPACT RIPPLE RING ON LANDING ----
      if (uRipple.z < 1.35 && uRipple.w > 0.01) {
        float dRip = length(vWorldPos.xz - uRipple.xy);
        float radius = uRipple.z * 4.6;
        float ring = exp(-pow((dRip - radius) * 5.2, 2.0));
        float fade = (1.0 - uRipple.z / 1.35);
        fade *= fade;
        emissive += toLinearW(vec3(1.0, 0.86, 0.42)) * ring * fade * uRipple.w * 0.78;
      }

      // ---- MARBLE CONTACT SHADOW + BEAT-CONTRACTING BRASS AIM RING ----
      float heightAbove = uMarblePos.y - vWorldPos.y;
      if (heightAbove > -0.35 && heightAbove < 7.5) {
        float dXZ = length(vWorldPos.xz - uMarblePos.xz);
        float hNorm = clamp(heightAbove / 3.4, 0.0, 1.0);
        // Tight dark AO shadow directly beneath marble (strongest depth cue!)
        float shadowRad = mix(0.48, 0.96, hNorm);
        float shadowStrength = mix(0.76, 0.28, hNorm);
        float contactShadow = smoothstep(shadowRad, shadowRad * 0.16, dXZ) * shadowStrength;
        albedo *= (1.0 - contactShadow);

        // Delicate brass aim ring tightening cleanly to marble footprint on beat!
        float aimRad = mix(1.08, 0.44, uBouncePhase);
        float aimRing = smoothstep(0.055, 0.012, abs(dXZ - aimRad)) * (0.34 + 0.56 * uBouncePhase);
        emissive += toLinearW(vec3(0.95, 0.76, 0.30)) * aimRing * (1.0 - hNorm * 0.32);
      }
    } else if (isBevel) {
      // Sun-catching chamfered terracotta / accent bevel!
      albedo = mix(cSecondary, cTrim, 0.14);
      roughness = 0.40;
    } else {
      // Carved masonry side walls & tapered corbel underside
      float strata = 0.85 + 0.18 * noise2(vWorldPos.zy * 1.4);
      float vertAO = smoothstep(-uHalfSize.y, 0.0, vLocalPos.y);
      albedo = mix(cSecondary * 0.78, cPrimary * 0.72, 0.28) * strata * (0.68 + 0.32 * vertAO);
      roughness = 0.66;
    }
  }
  // =========================================================================
  // 1: ARCHITECTURAL SCULPTURES (fluted pillars, curved arches, barriers, pistons)
  // =========================================================================
  else if (uObjectType == 1) {
    float n = fbm2(vWorldPos.xy * 1.1 + vWorldPos.z * 0.5);
    albedo = mix(cPrimary, cSecondary, 0.32) * (0.85 + 0.22 * n);
    float collar = smoothstep(0.035, 0.008, abs(vUv.y - 0.12)) + smoothstep(0.035, 0.008, abs(vUv.y - 0.87));
    albedo = mix(albedo, cTrim, clamp(collar, 0.0, 1.0) * 0.88);
    metalness = mix(0.06, 0.84, clamp(collar, 0.0, 1.0));
    roughness = mix(0.50, 0.22, clamp(collar, 0.0, 1.0));
  }
  // =========================================================================
  // 2: BURNISHED BRASS & GOLD (medallions, pendulums, resonator bowls, rails)
  // =========================================================================
  else if (uObjectType == 2) {
    float brush = noise2(vec2(vLocalPos.x * 14.0, vLocalPos.z * 3.0));
    albedo = cTrim * (0.94 + 0.14 * brush);
    metalness = 0.88;
    roughness = 0.18;
    emissive = cTrim * 0.18;
  }
  // =========================================================================
  // 3: DISTANT ARCHITECTURAL MONUMENTS (viaducts, pagodas, spires)
  // =========================================================================
  else if (uObjectType == 3) {
    float strata = 0.86 + 0.18 * noise2(vWorldPos.xy * 0.22);
    albedo = cPrimary * strata;
    roughness = 0.76;
    metalness = 0.02;
  }
  // =========================================================================
  // 4: SOFT LIT VOLUMETRIC-STYLE CUMULUS CLOUDS
  // =========================================================================
  else if (uObjectType == 4) {
    float wrap = max(0.0, dot(N, L) * 0.5 + 0.5);
    vec3 col = mix(cAmbSky * 0.82, cPrimary * (0.85 + 0.35 * cSun), wrap);
    float dist = max(0.0, vForwardDist);
    float fog = 1.0 - exp(-pow(dist * 0.0054, 1.65));
    col = mix(col, cFog, clamp(fog, 0.0, 0.88));
    col = acesToneMap(col);
    col = pow(col, vec3(1.0 / 2.2));
    fragColor = vec4(col, uAlpha);
    return;
  }
  // =========================================================================
  // 5: PARTICLES / SHARDS / GOLDEN SPARKS / WIND RIBBONS
  // =========================================================================
  else {
    float ndl = max(dot(N, L), 0.0);
    vec3 col = cPrimary * (0.55 + 0.65 * ndl) + cTrim * 0.42;
    col = acesToneMap(col);
    col = pow(col, vec3(1.0 / 2.2));
    fragColor = vec4(col, uAlpha);
    return;
  }

  // ---- PHYSICALLY INSPIRED DAYLIGHT + PCF SOFT SHADOWS ----
  float ndotl = max(dot(N, L), 0.0);
  float shadow = (uObjectType <= 2) ? sampleShadow(vShadowCoord, ndotl) : 1.0;
  float shadowTerm = mix(0.32, 1.0, shadow);

  vec3 H = normalize(L + V);
  float ndoth = max(dot(N, H), 0.0);
  float ndotv = max(dot(N, V), 0.0);

  float specPow = mix(140.0, 12.0, roughness * roughness);
  float spec = pow(ndoth, specPow) * mix(0.20, 1.55, 1.0 - roughness);
  vec3 F0 = mix(vec3(0.04), albedo, metalness);
  vec3 fresnel = F0 + (1.0 - F0) * pow(1.0 - ndotv, 4.0);

  // Crisp sunlit lighting + warm sky/ground ambient bounce!
  vec3 hemi = mix(cAmbGnd, cAmbSky, N.y * 0.5 + 0.5);
  vec3 diffuse = albedo * (1.0 - metalness * 0.72) * (hemi * 0.55 + cSun * ndotl * shadowTerm * 1.45);

  vec3 reflDir = reflect(-V, N);
  vec3 envRefl = mix(cSkyHor, cAmbSky * 1.3, clamp(reflDir.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 specular = cSun * spec * shadowTerm * mix(vec3(1.0), albedo, metalness)
                + envRefl * fresnel * (1.0 - roughness * 0.76) * 0.72;

  vec3 color = diffuse + specular + emissive;

  // Atmospheric distance perspective seamlessly matching sunlit horizon (less milky, richer depth!)
  float dist = max(0.0, vForwardDist);
  float fogDensity = (uObjectType == 3) ? 0.0056 : 0.0050;
  float fogAmt = 1.0 - exp(-pow(dist * fogDensity, 1.85));
  float sunScatter = pow(max(dot(-V, L), 0.0), 4.0);
  vec3 fogCol = mix(cFog, cSun * 0.95, sunScatter * 0.22);
  color = mix(color, fogCol, clamp(fogAmt, 0.0, 0.94));

  color = acesToneMap(color);
  color = pow(color, vec3(1.0 / 2.2));
  fragColor = vec4(color, uAlpha);
}
`;

export const MARBLE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform vec3 uCamPos;
uniform vec2 uBend;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vObjPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vObjPos = normalize(aPos);
  mat3 m3 = mat3(uModel);
  vNormal = normalize(transpose(inverse(m3)) * aNormal);

  float dz = max(0.0, -(wp.z - uCamPos.z) - 4.0);
  vec3 bent = wp.xyz;
  bent.x += uBend.x * dz * dz;
  bent.y += uBend.y * dz * dz;
  vWorldPos = bent;

  gl_Position = uViewProj * vec4(bent, 1.0);
}
`;

export const MARBLE_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vObjPos;

out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uAmbientGround;
uniform float uResonanceGlow; // [0..1] grows as medallion streak builds!

float hash31(vec3 p) {
  p = fract(p * vec3(127.1, 311.7, 74.7));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0,0,0));
  float n100 = hash31(i + vec3(1,0,0));
  float n010 = hash31(i + vec3(0,1,0));
  float n110 = hash31(i + vec3(1,1,0));
  float n001 = hash31(i + vec3(0,0,1));
  float n101 = hash31(i + vec3(1,0,1));
  float n011 = hash31(i + vec3(0,1,1));
  float n111 = hash31(i + vec3(1,1,1));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 toLinearM(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);

  vec3 cSun = toLinearM(uSunColor);
  vec3 cZen = toLinearM(uSkyZenith);
  vec3 cHor = toLinearM(uSkyHorizon);
  vec3 cGnd = toLinearM(uAmbientGround);

  // Handcrafted Lapis-Cobalt Glazed Porcelain & Molten Gold Kintsugi Meridian Marble!
  vec3 p = normalize(vObjPos);
  float swirl = sin(p.y * 5.0 + noise3(p * 3.4) * 5.2 + p.x * 2.5) * 0.5 + 0.5;
  vec3 lapisDeep = toLinearM(vec3(0.08, 0.19, 0.48));
  vec3 lapisBright = toLinearM(vec3(0.18, 0.42, 0.76));
  vec3 lapisCream = toLinearM(vec3(0.78, 0.86, 0.94));
  vec3 body = mix(lapisDeep, lapisBright, swirl);
  body = mix(body, lapisCream, smoothstep(0.84, 0.98, swirl) * 0.45);

  // Gleaming inlaid brushed-gold equatorial & meridian rings (makes physical rolling clearly visible!)
  float eqBand = smoothstep(0.095, 0.045, abs(p.y));
  float merBand = smoothstep(0.075, 0.032, abs(p.x)) * smoothstep(0.25, 0.45, abs(p.z));
  float goldVein = smoothstep(0.065, 0.015, abs(sin(p.x * 4.5 + p.z * 3.8 + noise3(p * 4.2) * 3.2))) * 0.42;
  float goldMask = clamp(max(max(eqBand, merBand), goldVein), 0.0, 1.0);

  vec3 goldColor = toLinearM(vec3(0.98, 0.78, 0.28));
  vec3 albedo = mix(body, goldColor, goldMask);

  float ndotl = max(dot(N, L), 0.0);
  float ndoth = max(dot(N, H), 0.0);
  float ndotv = max(dot(N, V), 0.0);

  // Warm diffused lighting + sky reflection + double clearcoat glaze highlight!
  vec3 hemi = mix(cGnd * 1.1, cZen * 1.25, N.y * 0.5 + 0.5);
  vec3 diff = albedo * (hemi * 0.58 + cSun * ndotl * 1.35);

  // Metallic gold specular + ultra-glossy ceramic clearcoat specular
  float metalSpec = pow(ndoth, 48.0) * goldMask * 1.65;
  float coatSpec = pow(ndoth, 180.0) * 1.95;
  float fresnel = pow(1.0 - ndotv, 3.4);

  vec3 reflDir = reflect(-V, N);
  vec3 env = mix(cHor * 1.15, cZen * 1.35, clamp(reflDir.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 rimGlow = mix(toLinearM(vec3(0.96, 0.85, 0.62)), toLinearM(vec3(1.0, 0.82, 0.34)), uResonanceGlow) * fresnel * (0.48 + 0.52 * uResonanceGlow);

  // Molten gold resonance pulse along kintsugi bands as streak climbs!
  vec3 emissive = goldColor * goldMask * (0.14 + 0.46 * uResonanceGlow);

  vec3 color = diff + goldColor * metalSpec + cSun * coatSpec + env * fresnel * 0.55 + rimGlow * 0.38 + emissive;
  color = acesToneMap(color);
  color = pow(color, vec3(1.0 / 2.2));
  fragColor = vec4(color, 1.0);
}
`;
