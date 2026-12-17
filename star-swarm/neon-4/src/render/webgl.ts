import { STATE_FLIGHT, SwarmEngine } from '../sim/engine';
import {
  CaptureEvent,
  getPalette,
  LaunchEvent,
  MAX_UNITS,
  NEUTRAL_PALETTE,
  SparkEvent,
  WORLD_H,
  WORLD_W,
} from '../sim/types';

export interface ViewTransform {
  width: number;
  height: number;
  dpr: number;
  scale: number;
  offX: number;
  offY: number;
}

export function computeViewTransform(cssW: number, cssH: number, dpr: number): ViewTransform {
  const scale = Math.min(cssW / WORLD_W, cssH / WORLD_H);
  const offX = (cssW - WORLD_W * scale) * 0.5;
  const offY = (cssH - WORLD_H * scale) * 0.5;
  return { width: cssW, height: cssH, dpr, scale, offX, offY };
}

export function worldToScreen(vt: ViewTransform, wx: number, wy: number): [number, number] {
  return [vt.offX + wx * vt.scale, vt.offY + wy * vt.scale];
}

export function screenToWorld(vt: ViewTransform, sx: number, sy: number): [number, number] {
  return [(sx - vt.offX) / vt.scale, (sy - vt.offY) / vt.scale];
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  startR: number;
  endR: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  r: number;
  g: number;
  b: number;
  size: number;
}

const MAX_SPARKS = 2400;
const MAX_RIPPLES = 96;
const MAX_LINKS = 128;

// -----------------------------------------------------------------------------
// GLSL ES 3.00 SHADERS
// -----------------------------------------------------------------------------

const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

// Deep celestial velvet sky with subtle FBM nebular washes, distant starfield, and faint astrolabe rings
const BACKDROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec4 uView; // offX, offY, scale, time (in CSS pixels)
uniform float uTime;
uniform float uIntensity; // smoothed battle intensity 0..1

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(11.3, 7.1);
    a *= 0.5;
  }
  return v;
}

float starLayer(vec2 uv, float scale, float density, float t) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  float h = hash21(id);
  if (h < density) return 0.0;
  vec2 offs = vec2(hash21(id + 13.7), hash21(id + 29.1)) - 0.5;
  float d = length(gv - offs * 0.65);
  float twinkle = 0.68 + 0.32 * sin(t * (0.9 + fract(h * 19.3) * 1.8) + h * 40.0);
  float size = mix(0.015, 0.042, fract(h * 57.1));
  return smoothstep(size, 0.0, d) * twinkle * mix(0.25, 0.78, fract(h * 11.7));
}

void main() {
  // Convert pixel UV to world coordinates centered at (800, 450)
  vec2 screenPx = vec2(vUv.x * uResolution.x, (1.0 - vUv.y) * uResolution.y);
  vec2 world = (screenPx - uView.xy) / uView.z;
  vec2 norm = (world - vec2(800.0, 450.0)) / 900.0;

  // Deep obsidian-indigo base gradient (warm midnight navy -> deep celestial ink)
  float radial = length(norm * vec2(0.75, 1.05));
  vec3 base = mix(vec3(0.036, 0.056, 0.102), vec3(0.016, 0.023, 0.047), smoothstep(0.0, 1.15, radial));

  // Whisper-soft flowing nebular clouds (low contrast so foreground stars & swarms shine)
  float t = uTime * 0.014;
  float n1 = fbm(norm * 2.3 + vec2(t, -t * 0.6));
  float n2 = fbm(norm * 3.8 - vec2(t * 0.8, t * 0.4) + n1 * 0.85);
  vec3 nebCool = vec3(0.045, 0.105, 0.185) * smoothstep(0.32, 0.82, n1);
  vec3 nebWarm = vec3(0.115, 0.072, 0.088) * smoothstep(0.45, 0.90, n2) * (0.65 + uIntensity * 0.45);
  vec3 col = base + nebCool * 0.42 + nebWarm * 0.28;

  // Subtle celestial atlas astrolabe rings & horizon crosshairs (4% ink)
  float rWorld = length(world - vec2(800.0, 450.0));
  float pxW = 1.0 / max(uView.z, 0.2);
  float ring1 = exp(-pow(abs(rWorld - 245.0) / (1.3 * pxW), 2.0));
  float ring2 = exp(-pow(abs(rWorld - 430.0) / (1.3 * pxW), 2.0));
  float ring3 = exp(-pow(abs(rWorld - 620.0) / (1.4 * pxW), 2.0));
  float axisX = exp(-pow(abs(world.y - 450.0) / (1.2 * pxW), 2.0)) * smoothstep(760.0, 180.0, abs(world.x - 800.0));
  float axisY = exp(-pow(abs(world.x - 800.0) / (1.2 * pxW), 2.0)) * smoothstep(420.0, 100.0, abs(world.y - 450.0));
  // Subtle degree ticks along middle astrolabe ring
  float ang = atan(world.y - 450.0, world.x - 800.0);
  float tick = smoothstep(0.96, 1.0, cos(ang * 36.0)) * smoothstep(10.0, 0.0, abs(rWorld - 430.0));
  float atlas = (ring1 * 0.65 + ring2 * 0.85 + ring3 * 0.4 + axisX * 0.28 + axisY * 0.28 + tick * 0.7) * 0.055;
  col += vec3(0.58, 0.70, 0.90) * atlas;

  // Multi-layer distant starlight dust
  vec2 suv = norm * vec2(1.0, 1.0);
  float s1 = starLayer(suv + vec2(0.12, 0.31), 22.0, 0.90, uTime);
  float s2 = starLayer(suv + vec2(3.71, 1.43), 46.0, 0.935, uTime * 1.2);
  float s3 = starLayer(suv + vec2(7.19, 5.82), 82.0, 0.965, uTime * 0.8);
  col += vec3(0.84, 0.90, 1.0) * (s1 * 0.26 + s2 * 0.18) + vec3(1.0, 0.92, 0.78) * (s3 * 0.20);

  fragColor = vec4(col, 1.0);
}
`;

// Trail buffer fade shader with micro-softening
const TRAIL_DECAY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uDecay;
void main() {
  vec4 c = texture(uPrev, vUv) * 0.76;
  c += texture(uPrev, vUv + vec2(uTexel.x, 0.0)) * 0.06;
  c += texture(uPrev, vUv - vec2(uTexel.x, 0.0)) * 0.06;
  c += texture(uPrev, vUv + vec2(0.0, uTexel.y)) * 0.06;
  c += texture(uPrev, vUv - vec2(0.0, uTexel.y)) * 0.06;
  fragColor = c * uDecay;
}
`;

// Constellation gossamer thread lines between stars
const LINK_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos; // world coords
layout(location = 1) in vec4 aCol;
uniform vec2 uResolution;
uniform vec4 uView;
out vec4 vCol;
void main() {
  vec2 sp = uView.xy + aPos * uView.z;
  vec2 ndc = (sp / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vCol = aCol;
}
`;

const LINK_FS = `#version 300 es
precision highp float;
in vec4 vCol;
out vec4 fragColor;
void main() {
  fragColor = vCol;
}
`;

// Procedural Star shader (photosphere + corona + subtle Hubble diffraction spikes + prod arc)
const STAR_VS = `#version 300 es
precision highp float;
// Quad corners -1..1
layout(location = 0) in vec2 aCorner;
// Per-instance attributes
layout(location = 1) in vec4 aPosRadTier;  // x, y, radius, tier
layout(location = 2) in vec4 aColor;       // r, g, b, fillRatio
layout(location = 3) in vec4 aCoreFlash;   // coreR, coreG, coreB, captureFlash
layout(location = 4) in vec4 aState;       // prodAccum, contested, pulsePhase, capRatio

uniform vec2 uResolution;
uniform vec4 uView;

out vec2 vLocal;
out vec4 vPosRadTier;
out vec4 vColor;
out vec4 vCoreFlash;
out vec4 vState;

void main() {
  float extent = aPosRadTier.z * 4.4;
  vec2 worldPos = aPosRadTier.xy + aCorner * extent;
  vec2 sp = uView.xy + worldPos * uView.z;
  vec2 ndc = (sp / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);

  vLocal = aCorner * 4.4; // measured in star radii!
  vPosRadTier = aPosRadTier;
  vColor = aColor;
  vCoreFlash = aCoreFlash;
  vState = aState;
}
`;

const STAR_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vPosRadTier;
in vec4 vColor;
in vec4 vCoreFlash;
in vec4 vState;
out vec4 fragColor;

uniform float uTime;

void main() {
  float d = length(vLocal);
  if (d > 4.4) discard;

  float tier = vPosRadTier.w;
  vec3 col = vColor.rgb;
  vec3 coreCol = vCoreFlash.rgb;
  float flash = vCoreFlash.w;
  float prod = vState.x;
  float contested = vState.y;
  float phase = vState.z;
  float capRatio = vState.w;

  float breathe = 1.0 + 0.045 * sin(uTime * 1.9 + phase);
  float heat = 1.0 + flash * 0.9 + contested * 0.25 * (0.5 + 0.5 * sin(uTime * 11.0 + phase));

  // 1. Soft multi-band atmospheric corona glow (dormant neutrals are quiet; owned stars blaze!)
  // Attenuate glow slightly inside d < 0.65 so the jewel-colored star core & crisp numerals stay rich!
  float isOwned = vColor.a; // 1.0 = active faction, 0.0 = dormant neutral
  float coreMask = mix(0.24, 1.0, smoothstep(0.28, 0.98, d));
  float coronaWide = exp(-d * 1.04) * mix(0.14, 0.42 + tier * 0.07 + capRatio * 0.16, isOwned);
  float coronaTight = exp(-d * d * 0.96) * mix(0.22, 0.68 + flash * 0.5, isOwned);
  vec3 glow = col * (coronaWide + coronaTight) * breathe * heat * coreMask;

  // 2. Delicate 4-point Hubble diffraction light spikes (stronger on owned Beacons & Nexus!)
  float spikeScale = mix(0.08, 0.26 + tier * 0.16 + flash * 0.4, isOwned);
  float sx = exp(-abs(vLocal.y) * (8.5 - tier * 0.6)) * exp(-abs(vLocal.x) * (1.22 - tier * 0.12));
  float sy = exp(-abs(vLocal.x) * (8.5 - tier * 0.6)) * exp(-abs(vLocal.y) * (1.22 - tier * 0.12));
  float diag = exp(-abs(vLocal.x - vLocal.y) * 9.0) * exp(-abs(vLocal.x + vLocal.y) * 2.2)
             + exp(-abs(vLocal.x + vLocal.y) * 9.0) * exp(-abs(vLocal.x - vLocal.y) * 2.2);
  glow += mix(col, coreCol, 0.52) * ((sx + sy) * 0.34 + diag * 0.09 * step(1.5, tier)) * spikeScale * breathe * coreMask;

  // 3. Luminous celestial jewel photosphere: rich deeper center for razor numeral legibility,
  //    blazing bright colored inner ring & white-hot eclipse rim!
  float bodyMask = smoothstep(1.03, 0.87, d);
  float ang = atan(vLocal.y, vLocal.x);
  float shimmer = 0.94 + 0.06 * sin(ang * 4.0 + uTime * 1.4 + phase) * sin(d * 6.0 - uTime * 2.1);

  vec3 dormantBody = mix(vec3(0.085, 0.115, 0.178), vec3(0.24, 0.30, 0.42), smoothstep(0.18, 0.96, d));
  vec3 ownedBody = mix(col * 0.28, col * 0.96, smoothstep(0.18, 0.88, d)) * shimmer;
  vec3 photosphere = mix(dormantBody, ownedBody, isOwned);

  // Crisp luminous rim edge (eclipse-like glowing perimeter!)
  float rimSheen = smoothstep(0.68, 0.93, d) * smoothstep(1.04, 0.91, d);
  photosphere += mix(vec3(0.55, 0.64, 0.78), coreCol, isOwned) * rimSheen * mix(0.45, 0.82 + flash * 0.55, isOwned);

  // 4. Delicate orbital astrolabe ring + subtle production progress arc
  float ringR = 1.25;
  float ringLine = exp(-pow((d - ringR) * 17.0, 2.0));
  float aNorm = fract((ang + 1.5707963) / 6.2831853);
  float prodArc = smoothstep(prod + 0.02, prod - 0.01, aNorm) * step(0.01, prod);
  vec3 ringCol = mix(col * 0.38, coreCol * 0.92, prodArc);
  float ringAlpha = ringLine * mix(0.22, 0.30 + prodArc * 0.52 + contested * 0.35, isOwned);

  // Subtle outer saturation halo for high-tier or well-stocked stars
  float outerRing = exp(-pow((d - 1.50) * 18.0, 2.0)) * (step(1.5, tier) * mix(0.14, 0.25, isOwned) + smoothstep(0.75, 1.0, capRatio) * 0.30);

  vec3 finalRgb = glow + photosphere * bodyMask + ringCol * ringAlpha + col * outerRing;
  float finalAlpha = clamp(max(bodyMask, clamp(length(glow) * 0.85 + ringAlpha + outerRing, 0.0, 1.0)), 0.0, 1.0);
  fragColor = vec4(finalRgb, finalAlpha);
}
`;

// Instanced Firefly / Comet Unit shader (renders 10,000+ real units in ONE draw call!)
const UNIT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;      // -1..1
layout(location = 1) in vec4 aPosVel;      // x, y, vx, vy
layout(location = 2) in vec4 aColFlags;    // r, g, b, flags (0=orbit, 1=flight, 2=neutral)

uniform vec2 uResolution;
uniform vec4 uView;
uniform float uTrailPass; // 1.0 when drawing into persistent trail buffer, 0.0 for crisp foreground

out vec2 vUv;
out vec3 vCol;
out float vFlight;
out float vTrailPass;

void main() {
  vec2 pos = aPosVel.xy;
  vec2 vel = aPosVel.zw;
  float speed = length(vel);
  vec2 dir = speed > 1.0 ? vel / speed : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);

  float isFlight = step(0.5, aColFlags.w) * step(aColFlags.w, 1.5);
  float isNeutral = step(1.5, aColFlags.w);

  // Sleek elongated comet for flying units, luminous firefly mote for orbiting units
  float len = uTrailPass > 0.5
    ? mix(3.4, 11.5, isFlight)
    : mix(mix(4.2, 3.6, isNeutral), 8.2, isFlight);
  float wid = uTrailPass > 0.5
    ? mix(2.0, 3.3, isFlight)
    : mix(mix(3.2, 2.8, isNeutral), 3.6, isFlight);

  // Shift center slightly backward along velocity so head sits cleanly on unit's physical position
  vec2 offset = dir * (aCorner.x * len - len * 0.32 * isFlight) + perp * (aCorner.y * wid);
  vec2 worldPos = pos + offset;

  vec2 sp = uView.xy + worldPos * uView.z;
  vec2 ndc = (sp / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);

  vUv = aCorner;
  vCol = aColFlags.rgb;
  vFlight = isFlight;
  vTrailPass = uTrailPass;
}
`;

const UNIT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vCol;
in float vFlight;
in float vTrailPass;
out vec4 fragColor;

void main() {
  // Asymmetric teardrop shape: bright sharp head at +x, tapered glowing tail at -x
  vec2 p = vUv;
  float headShift = mix(0.0, 0.34, vFlight);
  vec2 hp = vec2(p.x - headShift, p.y);
  float tailStretch = p.x < headShift ? mix(1.0, 0.56, vFlight) : mix(1.0, 1.55, vFlight);
  hp.x *= tailStretch;

  float d2 = dot(hp, hp);
  if (d2 > 1.0) discard;

  if (vTrailPass > 0.5) {
    float a = exp(-d2 * 4.2) * mix(0.09, 0.30, vFlight);
    fragColor = vec4(vCol * a, a);
    return;
  }

  float halo = exp(-d2 * 4.5) * mix(0.58, 0.92, vFlight);
  float core = exp(-d2 * 18.0) * mix(0.92, 1.28, vFlight);
  vec3 rgb = vCol * halo + mix(vCol, vec3(1.0, 0.99, 0.96), 0.48) * core;
  float alpha = clamp(halo + core, 0.0, 1.0);
  fragColor = vec4(rgb, alpha);
}
`;

// Expanding shockwave ripples (star capture & launch feedback)
const RIPPLE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aPosRadAlpha; // x, y, radius, alpha
layout(location = 2) in vec4 aColThick;    // r, g, b, thickness
uniform vec2 uResolution;
uniform vec4 uView;
out vec2 vLocal;
out vec4 vCol;
out float vAlpha;
out float vThick;
void main() {
  float r = aPosRadAlpha.z;
  vec2 worldPos = aPosRadAlpha.xy + aCorner * (r * 1.15);
  vec2 sp = uView.xy + worldPos * uView.z;
  vec2 ndc = (sp / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vLocal = aCorner * 1.15;
  vCol = vec4(aColThick.rgb, 1.0);
  vAlpha = aPosRadAlpha.w;
  vThick = aColThick.w;
}
`;

const RIPPLE_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vCol;
in float vAlpha;
in float vThick;
out vec4 fragColor;
void main() {
  float d = length(vLocal);
  float ring = exp(-pow((d - 0.92) / max(0.025, vThick), 2.0));
  float innerGlow = smoothstep(0.94, 0.55, d) * smoothstep(0.45, 0.92, d) * 0.22;
  float a = (ring + innerGlow) * vAlpha;
  if (a < 0.004) discard;
  vec3 rgb = mix(vCol.rgb, vec3(1.0, 0.99, 0.95), ring * 0.45) * a;
  fragColor = vec4(rgb, a);
}
`;

// Combat annihilation sparks (incandescent white-gold flares!)
const SPARK_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aPosSizeAlpha; // x, y, size, alpha
layout(location = 2) in vec4 aCol;          // r, g, b, 1
uniform vec2 uResolution;
uniform vec4 uView;
out vec2 vUv;
out vec3 vCol;
out float vAlpha;
void main() {
  vec2 worldPos = aPosSizeAlpha.xy + aCorner * aPosSizeAlpha.z;
  vec2 sp = uView.xy + worldPos * uView.z;
  vec2 ndc = (sp / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vUv = aCorner;
  vCol = aCol.rgb;
  vAlpha = aPosSizeAlpha.w;
}
`;

const SPARK_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vCol;
in float vAlpha;
out vec4 fragColor;
void main() {
  float d2 = dot(vUv, vUv);
  if (d2 > 1.0) discard;
  float glow = exp(-d2 * 5.0);
  float core = exp(-d2 * 22.0);
  float crossSpike = exp(-abs(vUv.x) * 14.0) * exp(-abs(vUv.y) * 2.5)
                   + exp(-abs(vUv.y) * 14.0) * exp(-abs(vUv.x) * 2.5);
  vec3 rgb = (vCol * glow + vec3(1.0, 0.98, 0.93) * (core * 1.2 + crossSpike * 0.35)) * vAlpha;
  fragColor = vec4(rgb, clamp((glow + core) * vAlpha, 0.0, 1.0));
}
`;

// Bloom extract + Kawase blur passes
const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
void main() {
  vec3 c = texture(uScene, vUv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = smoothstep(0.26, 0.85, lum);
  fragColor = vec4(c * soft, 1.0);
}
`;

const KAWASE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uOffset;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.25;
  sum += texture(uTex, vUv + vec2( uOffset.x,  uOffset.y)).rgb * 0.1875;
  sum += texture(uTex, vUv + vec2(-uOffset.x,  uOffset.y)).rgb * 0.1875;
  sum += texture(uTex, vUv + vec2( uOffset.x, -uOffset.y)).rgb * 0.1875;
  sum += texture(uTex, vUv + vec2(-uOffset.x, -uOffset.y)).rgb * 0.1875;
  fragColor = vec4(sum, 1.0);
}
`;

// Final ACES filmic composite + subtle vignette + anti-banding dither
const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform float uTime;

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 b1 = texture(uBloom1, vUv).rgb;
  vec3 b2 = texture(uBloom2, vUv).rgb;
  vec3 hdr = scene + b1 * 0.34 + b2 * 0.42;

  // Gentle vignette framing the starfield
  vec2 d = vUv - 0.5;
  float vig = 1.0 - dot(d, d) * 0.28;
  hdr *= vig;

  // Filmic ACES tonemap + subtle lift so shadows remain velvety indigo
  vec3 col = aces(hdr * 1.08);
  // Subtle micro-dither to prevent 8-bit sky banding
  float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime), vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) / 255.0;
  fragColor = vec4(col, 1.0);
}
`;

interface FBO {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

export class WebGLRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;

  private progBackdrop: WebGLProgram;
  private progTrailDecay: WebGLProgram;
  private progLink: WebGLProgram;
  private progStar: WebGLProgram;
  private progUnit: WebGLProgram;
  private progRipple: WebGLProgram;
  private progSpark: WebGLProgram;
  private progBloomExtract: WebGLProgram;
  private progKawase: WebGLProgram;
  private progComposite: WebGLProgram;

  private quadVbo: WebGLBuffer;
  private emptyVao: WebGLVertexArrayObject;

  // Star instanced VAO & buffers
  private starVao: WebGLVertexArrayObject;
  private starInstBuf: WebGLBuffer;
  private starData = new Float32Array(64 * 16);

  // Unit instanced VAO & buffer
  private unitVao: WebGLVertexArrayObject;
  private unitInstBuf: WebGLBuffer;
  private unitData = new Float32Array(MAX_UNITS * 8);

  // Constellation links VAO & buffer
  private linkVao: WebGLVertexArrayObject;
  private linkBuf: WebGLBuffer;
  private linkData = new Float32Array(MAX_LINKS * 2 * 6);
  private cachedLinks: [number, number][] = [];
  private cachedMapId = '';

  // Ripples & Sparks
  private rippleVao: WebGLVertexArrayObject;
  private rippleBuf: WebGLBuffer;
  private rippleData = new Float32Array(MAX_RIPPLES * 8);
  private ripples: Ripple[] = [];

  private sparkVao: WebGLVertexArrayObject;
  private sparkBuf: WebGLBuffer;
  private sparkData = new Float32Array(MAX_SPARKS * 8);
  private sparks: Spark[] = [];
  private sparkWrite = 0;

  // Multi-pass Framebuffers
  private fboScene: FBO | null = null;
  private fboTrailA: FBO | null = null;
  private fboTrailB: FBO | null = null;
  private fboBloomHalf: FBO | null = null;
  private fboBloomQuarter: FBO | null = null;
  private fboBloomEighth: FBO | null = null;
  private fboBloomTemp: FBO | null = null;
  private trailToggle = 0;

  private pixelW = 0;
  private pixelH = 0;
  private elapsed = 0;
  private battleIntensity = 0;
  private sparksThisFrame = 0;
  private clearTrailsNext = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 is required to render LYRA');
    }
    this.gl = gl;

    // Compile programs
    this.progBackdrop = this.createProgram(FULLSCREEN_VS, BACKDROP_FS);
    this.progTrailDecay = this.createProgram(FULLSCREEN_VS, TRAIL_DECAY_FS);
    this.progLink = this.createProgram(LINK_VS, LINK_FS);
    this.progStar = this.createProgram(STAR_VS, STAR_FS);
    this.progUnit = this.createProgram(UNIT_VS, UNIT_FS);
    this.progRipple = this.createProgram(RIPPLE_VS, RIPPLE_FS);
    this.progSpark = this.createProgram(SPARK_VS, SPARK_FS);
    this.progBloomExtract = this.createProgram(FULLSCREEN_VS, BLOOM_EXTRACT_FS);
    this.progKawase = this.createProgram(FULLSCREEN_VS, KAWASE_FS);
    this.progComposite = this.createProgram(FULLSCREEN_VS, COMPOSITE_FS);

    this.emptyVao = gl.createVertexArray()!;

    // Shared quad (-1..1 triangle strip -> 4 verts)
    this.quadVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // 1. Stars VAO (4 vec4 per instance = 64 bytes stride)
    this.starVao = gl.createVertexArray()!;
    this.starInstBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.starData.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }

    // 2. Units VAO (2 vec4 per instance = 32 bytes stride)
    this.unitVao = gl.createVertexArray()!;
    this.unitInstBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.unitVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.unitInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.unitData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(2, 1);

    // 3. Links VAO (pos vec2 + col vec4 = 24 bytes stride)
    this.linkVao = gl.createVertexArray()!;
    this.linkBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.linkVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linkBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.linkData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);

    // 4. Ripples VAO (2 vec4 per instance = 32 bytes)
    this.rippleVao = gl.createVertexArray()!;
    this.rippleBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.rippleVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rippleBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.rippleData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(2, 1);

    // 5. Sparks VAO (2 vec4 per instance = 32 bytes)
    this.sparkVao = gl.createVertexArray()!;
    this.sparkBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.sparkVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.sparkData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.bindVertexArray(null);

    // Pre-allocate spark pool
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({ x: 0, y: 0, vx: 0, vy: 0, age: 10, maxAge: 1, r: 1, g: 1, b: 1, size: 5 });
    }
  }

  private compileShader(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      throw new Error(`Shader compile error: ${log}`);
    }
    return sh;
  }

  private createProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      throw new Error(`Program link error: ${log}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  private createFBO(w: number, h: number): FBO {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  private destroyFBO(f: FBO | null): void {
    if (!f) return;
    this.gl.deleteFramebuffer(f.fbo);
    this.gl.deleteTexture(f.tex);
  }

  resize(cssW: number, cssH: number, dpr: number): void {
    const pw = Math.max(2, Math.round(cssW * dpr));
    const ph = Math.max(2, Math.round(cssH * dpr));
    if (pw === this.pixelW && ph === this.pixelH) return;

    this.pixelW = pw;
    this.pixelH = ph;
    this.canvas.width = pw;
    this.canvas.height = ph;

    this.destroyFBO(this.fboScene);
    this.destroyFBO(this.fboTrailA);
    this.destroyFBO(this.fboTrailB);
    this.destroyFBO(this.fboBloomHalf);
    this.destroyFBO(this.fboBloomQuarter);
    this.destroyFBO(this.fboBloomEighth);
    this.destroyFBO(this.fboBloomTemp);

    const hw = Math.max(2, pw >> 1);
    const hh = Math.max(2, ph >> 1);
    const qw = Math.max(2, pw >> 2);
    const qh = Math.max(2, ph >> 2);
    const ew = Math.max(2, pw >> 3);
    const eh = Math.max(2, ph >> 3);

    this.fboScene = this.createFBO(pw, ph);
    // Persistent trails at 75%-ish or full res (use full res on 1080p for crisp silky streaks!)
    this.fboTrailA = this.createFBO(pw, ph);
    this.fboTrailB = this.createFBO(pw, ph);
    this.fboBloomHalf = this.createFBO(hw, hh);
    this.fboBloomQuarter = this.createFBO(qw, qh);
    this.fboBloomEighth = this.createFBO(ew, eh);
    this.fboBloomTemp = this.createFBO(qw, qh);

    this.clearTrailsNext = true;
  }

  resetEffects(): void {
    this.ripples.length = 0;
    for (const s of this.sparks) s.age = 10;
    this.clearTrailsNext = true;
    this.cachedMapId = '';
  }

  onSpark(e: SparkEvent): void {
    this.sparksThisFrame++;
    const pA = getPalette(e.ownerA);
    const pB = getPalette(e.ownerB);
    const mr = (pA.coreRgb[0] + pB.coreRgb[0]) * 0.5;
    const mg = (pA.coreRgb[1] + pB.coreRgb[1]) * 0.5;
    const mb = (pA.coreRgb[2] + pB.coreRgb[2]) * 0.5;

    // Central bright flash flare
    const sp = this.sparks[this.sparkWrite];
    this.sparkWrite = (this.sparkWrite + 1) % MAX_SPARKS;
    sp.x = e.x;
    sp.y = e.y;
    sp.vx = (Math.random() - 0.5) * 28;
    sp.vy = (Math.random() - 0.5) * 28;
    sp.age = 0;
    sp.maxAge = 0.24 + Math.random() * 0.14;
    sp.r = mr;
    sp.g = mg;
    sp.b = mb;
    sp.size = 7.5 + Math.random() * 4.5;

    // Occasional crisp ember drift particle
    if ((this.sparkWrite & 1) === 0) {
      const sp2 = this.sparks[this.sparkWrite];
      this.sparkWrite = (this.sparkWrite + 1) % MAX_SPARKS;
      const a = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 65;
      sp2.x = e.x;
      sp2.y = e.y;
      sp2.vx = Math.cos(a) * spd;
      sp2.vy = Math.sin(a) * spd;
      sp2.age = 0;
      sp2.maxAge = 0.34 + Math.random() * 0.22;
      sp2.r = pA.rgb[0];
      sp2.g = pA.rgb[1];
      sp2.b = pA.rgb[2];
      sp2.size = 4.2 + Math.random() * 2.5;
    }
  }

  onLaunch(e: LaunchEvent): void {
    const pal = getPalette(e.side);
    if (this.ripples.length < MAX_RIPPLES) {
      const mag = Math.min(1, e.count / 90);
      this.ripples.push({
        x: e.x,
        y: e.y,
        age: 0,
        maxAge: 0.38 + mag * 0.16,
        startR: 20,
        endR: 54 + mag * 34,
        r: pal.rgb[0],
        g: pal.rgb[1],
        b: pal.rgb[2],
        intensity: 0.42 + mag * 0.25,
      });
    }
  }

  onCapture(e: CaptureEvent): void {
    const pal = getPalette(e.newOwner);
    // Double concentric luminous shockwave upon star ignition!
    if (this.ripples.length < MAX_RIPPLES - 1) {
      const sizeScale = 1 + e.tier * 0.28;
      this.ripples.push({
        x: e.x,
        y: e.y,
        age: 0,
        maxAge: 0.88,
        startR: 22 * sizeScale,
        endR: 135 * sizeScale,
        r: pal.coreRgb[0],
        g: pal.coreRgb[1],
        b: pal.coreRgb[2],
        intensity: 0.92,
      });
      this.ripples.push({
        x: e.x,
        y: e.y,
        age: 0,
        maxAge: 0.55,
        startR: 16 * sizeScale,
        endR: 82 * sizeScale,
        r: pal.rgb[0],
        g: pal.rgb[1],
        b: pal.rgb[2],
        intensity: 0.72,
      });
    }
    // Radiant celebratory burst of capture sparks
    const burst = 14 + e.tier * 6;
    for (let i = 0; i < burst; i++) {
      const sp = this.sparks[this.sparkWrite];
      this.sparkWrite = (this.sparkWrite + 1) % MAX_SPARKS;
      const a = (Math.PI * 2 * i) / burst + (Math.random() - 0.5) * 0.2;
      const spd = 65 + Math.random() * 90;
      sp.x = e.x + Math.cos(a) * 14;
      sp.y = e.y + Math.sin(a) * 14;
      sp.vx = Math.cos(a) * spd;
      sp.vy = Math.sin(a) * spd;
      sp.age = 0;
      sp.maxAge = 0.48 + Math.random() * 0.34;
      sp.r = pal.coreRgb[0];
      sp.g = pal.coreRgb[1];
      sp.b = pal.coreRgb[2];
      sp.size = 6.5 + Math.random() * 4.0;
    }
  }

  private ensureConstellationLinks(engine: SwarmEngine): void {
    const key = `${engine.map.id}-${engine.stars.length}`;
    if (this.cachedMapId === key) return;
    this.cachedMapId = key;
    this.cachedLinks = [];
    const ns = engine.stars.length;
    const seen = new Set<number>();

    // Connect each star to its 2 nearest neighbors (within 420 units) to weave a graceful star-chart
    for (let i = 0; i < ns; i++) {
      const dists: { j: number; d: number }[] = [];
      for (let j = 0; j < ns; j++) {
        if (i === j) continue;
        const d = engine.getDistance(i, j);
        if (d < 440) dists.push({ j, d });
      }
      dists.sort((a, b) => a.d - b.d);
      for (let k = 0; k < Math.min(2, dists.length); k++) {
        const a = Math.min(i, dists[k].j);
        const b = Math.max(i, dists[k].j);
        const pairKey = a * 100 + b;
        if (!seen.has(pairKey) && this.cachedLinks.length < MAX_LINKS) {
          seen.add(pairKey);
          this.cachedLinks.push([a, b]);
        }
      }
    }
  }

  render(engine: SwarmEngine, vt: ViewTransform, alpha: number, frameDt: number): void {
    const gl = this.gl;
    if (!this.fboScene || !this.fboTrailA || !this.fboTrailB) return;

    this.elapsed += frameDt;
    const targetIntensity = Math.min(1, this.sparksThisFrame / 28);
    this.battleIntensity += (targetIntensity - this.battleIntensity) * Math.min(1, frameDt * 3.5);
    this.sparksThisFrame = 0;

    // Pixel-space view transform for WebGL
    const vx = vt.offX * vt.dpr;
    const vy = vt.offY * vt.dpr;
    const vs = vt.scale * vt.dpr;
    const pw = this.pixelW;
    const ph = this.pixelH;

    // Update particles (ripples + sparks)
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += frameDt;
      if (r.age >= r.maxAge) {
        this.ripples.splice(i, 1);
      }
    }
    let liveSparkCount = 0;
    const sd = this.sparkData;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this.sparks[i];
      if (sp.age >= sp.maxAge) continue;
      sp.age += frameDt;
      if (sp.age >= sp.maxAge) continue;
      sp.x += sp.vx * frameDt;
      sp.y += sp.vy * frameDt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      const life = 1 - sp.age / sp.maxAge;
      const o = liveSparkCount * 8;
      sd[o] = sp.x;
      sd[o + 1] = sp.y;
      sd[o + 2] = sp.size * (0.45 + life * 0.75);
      sd[o + 3] = life * life;
      sd[o + 4] = sp.r;
      sd[o + 5] = sp.g;
      sd[o + 6] = sp.b;
      sd[o + 7] = 1;
      liveSparkCount++;
    }

    // Upload live unit instance buffer (interpolated smoothly between prev and curr ticks!)
    const activeIds = engine.activeIds;
    const activeCount = engine.activeCount;
    const uX = engine.uX;
    const uY = engine.uY;
    const uPrevX = engine.uPrevX;
    const uPrevY = engine.uPrevY;
    const uVx = engine.uVx;
    const uVy = engine.uVy;
    const uOwner = engine.uOwner;
    const uState = engine.uState;
    const ud = this.unitData;

    for (let i = 0; i < activeCount; i++) {
      const id = activeIds[i];
      const o = i * 8;
      const px = uPrevX[id];
      const py = uPrevY[id];
      ud[o] = px + (uX[id] - px) * alpha;
      ud[o + 1] = py + (uY[id] - py) * alpha;
      ud[o + 2] = uVx[id];
      ud[o + 3] = uVy[id];
      const ow = uOwner[id];
      const pal = ow < 0 ? NEUTRAL_PALETTE : getPalette(ow);
      ud[o + 4] = pal.rgb[0];
      ud[o + 5] = pal.rgb[1];
      ud[o + 6] = pal.rgb[2];
      ud[o + 7] = ow < 0 ? 2.0 : uState[id] === STATE_FLIGHT ? 1.0 : 0.0;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.unitInstBuf);
    if (activeCount > 0) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ud.subarray(0, activeCount * 8));
    }

    // Clear trail FBOs cleanly on map switch / resize
    if (this.clearTrailsNext) {
      this.clearTrailsNext = false;
      gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboTrailA.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboTrailB.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    // -------------------------------------------------------------------------
    // PASS 1: Update Persistent Light-Trail FBO (decay previous + stamp additive streaks)
    // -------------------------------------------------------------------------
    const prevTrail = this.trailToggle === 0 ? this.fboTrailA : this.fboTrailB;
    const currTrail = this.trailToggle === 0 ? this.fboTrailB : this.fboTrailA;
    this.trailToggle ^= 1;

    gl.bindFramebuffer(gl.FRAMEBUFFER, currTrail.fbo);
    gl.viewport(0, 0, currTrail.w, currTrail.h);
    gl.disable(gl.BLEND);
    gl.useProgram(this.progTrailDecay);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prevTrail.tex);
    gl.uniform1i(gl.getUniformLocation(this.progTrailDecay, 'uPrev'), 0);
    gl.uniform2f(gl.getUniformLocation(this.progTrailDecay, 'uTexel'), 1 / currTrail.w, 1 / currTrail.h);
    const decay = Math.pow(0.84, Math.min(2.5, frameDt * 60));
    gl.uniform1f(gl.getUniformLocation(this.progTrailDecay, 'uDecay'), decay);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (activeCount > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.progUnit);
      gl.uniform2f(gl.getUniformLocation(this.progUnit, 'uResolution'), pw, ph);
      gl.uniform4f(gl.getUniformLocation(this.progUnit, 'uView'), vx, vy, vs, this.elapsed);
      gl.uniform1f(gl.getUniformLocation(this.progUnit, 'uTrailPass'), 1.0);
      gl.bindVertexArray(this.unitVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, activeCount);
    }

    // -------------------------------------------------------------------------
    // PASS 2: Render Full HDR Scene FBO (Backdrop + Trails + Links + Stars + Units + VFX)
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboScene.fbo);
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.BLEND);

    // 2a. Deep celestial velvet sky & astrolabe backdrop
    gl.useProgram(this.progBackdrop);
    gl.uniform2f(gl.getUniformLocation(this.progBackdrop, 'uResolution'), pw, ph);
    gl.uniform4f(gl.getUniformLocation(this.progBackdrop, 'uView'), vx, vy, vs, this.elapsed);
    gl.uniform1f(gl.getUniformLocation(this.progBackdrop, 'uTime'), this.elapsed);
    gl.uniform1f(gl.getUniformLocation(this.progBackdrop, 'uIntensity'), this.battleIntensity);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2b. Composite persistent light trails additively onto sky
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.progTrailDecay);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, currTrail.tex);
    gl.uniform1i(gl.getUniformLocation(this.progTrailDecay, 'uPrev'), 0);
    gl.uniform2f(gl.getUniformLocation(this.progTrailDecay, 'uTexel'), 0, 0);
    gl.uniform1f(gl.getUniformLocation(this.progTrailDecay, 'uDecay'), 0.85);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2c. Gossamer Constellation Threads (links brighten gently between friendly stars!)
    this.ensureConstellationLinks(engine);
    if (this.cachedLinks.length > 0) {
      const ld = this.linkData;
      const stars = engine.stars;
      for (let i = 0; i < this.cachedLinks.length; i++) {
        const [a, b] = this.cachedLinks[i];
        const sa = stars[a];
        const sb = stars[b];
        const sameOwner = sa.owner >= 0 && sa.owner === sb.owner;
        const palA = getPalette(sa.owner);
        const palB = getPalette(sb.owner);
        const alphaA = sameOwner ? 0.14 : 0.045;
        const alphaB = sameOwner ? 0.14 : 0.045;
        const o = i * 12;
        ld[o] = sa.x;
        ld[o + 1] = sa.y;
        ld[o + 2] = palA.rgb[0];
        ld[o + 3] = palA.rgb[1];
        ld[o + 4] = palA.rgb[2];
        ld[o + 5] = alphaA;
        ld[o + 6] = sb.x;
        ld[o + 7] = sb.y;
        ld[o + 8] = palB.rgb[0];
        ld[o + 9] = palB.rgb[1];
        ld[o + 10] = palB.rgb[2];
        ld[o + 11] = alphaB;
      }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this.progLink);
      gl.uniform2f(gl.getUniformLocation(this.progLink, 'uResolution'), pw, ph);
      gl.uniform4f(gl.getUniformLocation(this.progLink, 'uView'), vx, vy, vs, this.elapsed);
      gl.bindVertexArray(this.linkVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.linkBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ld.subarray(0, this.cachedLinks.length * 12));
      gl.drawArrays(gl.LINES, 0, this.cachedLinks.length * 2);
    }

    // 2d. Procedural Luminous Stars
    const ns = engine.stars.length;
    const stData = this.starData;
    for (let i = 0; i < ns; i++) {
      const s = engine.stars[i];
      const pal = getPalette(s.owner);
      const o = i * 16;
      stData[o] = s.x;
      stData[o + 1] = s.y;
      stData[o + 2] = s.radius;
      stData[o + 3] = s.tier;
      stData[o + 4] = pal.rgb[0];
      stData[o + 5] = pal.rgb[1];
      stData[o + 6] = pal.rgb[2];
      stData[o + 7] = s.owner >= 0 ? 1.0 : 0.0;
      stData[o + 8] = pal.coreRgb[0];
      stData[o + 9] = pal.coreRgb[1];
      stData[o + 10] = pal.coreRgb[2];
      stData[o + 11] = s.captureFlash;
      stData[o + 12] = s.owner >= 0 ? s.prodAccum : 0;
      stData[o + 13] = s.contested ? 1.0 : s.recentThreat;
      stData[o + 14] = s.pulsePhase;
      stData[o + 15] = s.owner >= 0 ? Math.min(1, s.orbitCount / s.softCap) : 0;
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.progStar);
    gl.uniform2f(gl.getUniformLocation(this.progStar, 'uResolution'), pw, ph);
    gl.uniform4f(gl.getUniformLocation(this.progStar, 'uView'), vx, vy, vs, this.elapsed);
    gl.uniform1f(gl.getUniformLocation(this.progStar, 'uTime'), this.elapsed);
    gl.bindVertexArray(this.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, stData.subarray(0, ns * 16));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ns);

    // 2e. Capture & Launch Expanding Shockwave Ripples
    if (this.ripples.length > 0) {
      const rd = this.rippleData;
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const t = r.age / r.maxAge;
        const ease = 1 - Math.pow(1 - t, 3);
        const rad = r.startR + (r.endR - r.startR) * ease;
        const fade = (1 - t) * (1 - t) * r.intensity;
        const o = i * 8;
        rd[o] = r.x;
        rd[o + 1] = r.y;
        rd[o + 2] = rad;
        rd[o + 3] = fade;
        rd[o + 4] = r.r;
        rd[o + 5] = r.g;
        rd[o + 6] = r.b;
        rd[o + 7] = 0.055 * (1 - t * 0.5);
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.progRipple);
      gl.uniform2f(gl.getUniformLocation(this.progRipple, 'uResolution'), pw, ph);
      gl.uniform4f(gl.getUniformLocation(this.progRipple, 'uView'), vx, vy, vs, this.elapsed);
      gl.bindVertexArray(this.rippleVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rippleBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rd.subarray(0, this.ripples.length * 8));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.ripples.length);
    }

    // 2f. Instanced Real Units (Thousands of crisp bright firefly motes & comets!)
    if (activeCount > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this.progUnit);
      gl.uniform2f(gl.getUniformLocation(this.progUnit, 'uResolution'), pw, ph);
      gl.uniform4f(gl.getUniformLocation(this.progUnit, 'uView'), vx, vy, vs, this.elapsed);
      gl.uniform1f(gl.getUniformLocation(this.progUnit, 'uTrailPass'), 0.0);
      gl.bindVertexArray(this.unitVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, activeCount);
    }

    // 2g. Combat Annihilation Sparks
    if (liveSparkCount > 0) {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.progSpark);
      gl.uniform2f(gl.getUniformLocation(this.progSpark, 'uResolution'), pw, ph);
      gl.uniform4f(gl.getUniformLocation(this.progSpark, 'uView'), vx, vy, vs, this.elapsed);
      gl.bindVertexArray(this.sparkVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sd.subarray(0, liveSparkCount * 8));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, liveSparkCount);
    }

    // -------------------------------------------------------------------------
    // PASS 3: Dual-Filter Kawase Bloom Pyramid (1/2 -> 1/4 -> 1/8 -> 1/4)
    // -------------------------------------------------------------------------
    const bH = this.fboBloomHalf!;
    const bQ = this.fboBloomQuarter!;
    const bE = this.fboBloomEighth!;
    const bT = this.fboBloomTemp!;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);

    // Extract bright highlights into 1/2
    gl.bindFramebuffer(gl.FRAMEBUFFER, bH.fbo);
    gl.viewport(0, 0, bH.w, bH.h);
    gl.useProgram(this.progBloomExtract);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboScene.tex);
    gl.uniform1i(gl.getUniformLocation(this.progBloomExtract, 'uScene'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Blur 1/2 -> 1/4
    gl.useProgram(this.progKawase);
    const uTexLoc = gl.getUniformLocation(this.progKawase, 'uTex');
    const uOffLoc = gl.getUniformLocation(this.progKawase, 'uOffset');
    gl.uniform1i(uTexLoc, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, bQ.fbo);
    gl.viewport(0, 0, bQ.w, bQ.h);
    gl.bindTexture(gl.TEXTURE_2D, bH.tex);
    gl.uniform2f(uOffLoc, 1.5 / bH.w, 1.5 / bH.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Blur 1/4 -> 1/8
    gl.bindFramebuffer(gl.FRAMEBUFFER, bE.fbo);
    gl.viewport(0, 0, bE.w, bE.h);
    gl.bindTexture(gl.TEXTURE_2D, bQ.tex);
    gl.uniform2f(uOffLoc, 2.2 / bQ.w, 2.2 / bQ.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Upsample 1/8 -> Temp (1/4 wide soft glow)
    gl.bindFramebuffer(gl.FRAMEBUFFER, bT.fbo);
    gl.viewport(0, 0, bT.w, bT.h);
    gl.bindTexture(gl.TEXTURE_2D, bE.tex);
    gl.uniform2f(uOffLoc, 2.4 / bE.w, 2.4 / bE.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -------------------------------------------------------------------------
    // PASS 4: Final ACES Filmic Composite to Screen
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pw, ph);
    gl.useProgram(this.progComposite);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboScene.tex);
    gl.uniform1i(gl.getUniformLocation(this.progComposite, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bQ.tex);
    gl.uniform1i(gl.getUniformLocation(this.progComposite, 'uBloom1'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, bT.tex);
    gl.uniform1i(gl.getUniformLocation(this.progComposite, 'uBloom2'), 2);
    gl.uniform1f(gl.getUniformLocation(this.progComposite, 'uTime'), this.elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
