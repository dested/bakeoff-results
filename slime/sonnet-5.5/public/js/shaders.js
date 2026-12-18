// All GLSL. The simulation is four passes per step:
//   agents  : every agent senses the trail ahead, steers, moves (one texel = one agent)
//   diffuse : trails spread, fade, and predators erode their prey's trail
//   deposit : every agent adds to its own species' channel (one GL point per agent)
//   field   : food, membranes, and an excitable medium that carries pulses along veins

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const COMMON = `
const float TAU = 6.28318530718;
uint seed;
void srand(uint a, uint b) { seed = a * 1664525u + b * 1013904223u + 374761393u; }
float rnd() {
  seed = seed * 747796405u + 2891336453u;
  uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u;
  w = (w >> 22u) ^ w;
  return float(w >> 8u) / 16777216.0;
}
vec2 closestOnSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  return a + ab * h;
}
`;

// tool ids: 0 feed, 1 cut, 2 seed, 3 stir, 4 membrane
const BRUSH = `
const int NB = 8;
uniform vec4 uSeg[NB];    // start.xy, end.xy (trail pixels)
uniform vec4 uBrush[NB];  // tool, radius, species, strength
uniform int uBrushN;
`;

export const FULL_VS = `${HEAD}
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// One texel of scent = what each of the four species thinks of that spot.
// Computing it once per pixel means every agent needs just one sample per sensor.
// an eighth-scale copy of the trails: what can be smelled from a long way off
export const FAR_FS = `${HEAD}
uniform sampler2D uTrail;
uniform vec2 uRes;
out vec4 o;
void main() {
  vec2 px = 1.0 / uRes;
  vec2 uv = gl_FragCoord.xy * 8.0 * px;
  vec4 s = vec4(0.0);
  s += texture(uTrail, uv + px * vec2(-2.0, -2.0));
  s += texture(uTrail, uv + px * vec2(2.0, -2.0));
  s += texture(uTrail, uv + px * vec2(-2.0, 2.0));
  s += texture(uTrail, uv + px * vec2(2.0, 2.0));
  o = s * 0.25;
}`;

// separable gaussian: isotropic, so territories have no preferred direction
export const BLUR_FS = `${HEAD}
uniform sampler2D uTex;
uniform vec2 uStep, uSize;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec4 s = texture(uTex, uv) * 0.2270270;
  s += (texture(uTex, uv + uStep * 1.3846154) + texture(uTex, uv - uStep * 1.3846154)) * 0.3162162;
  s += (texture(uTex, uv + uStep * 3.2307692) + texture(uTex, uv - uStep * 3.2307692)) * 0.0702703;
  o = s;
}`;

export const SCENT_FS = `${HEAD}
uniform sampler2D uTrail, uField, uFar;
uniform vec4 uR[4];
uniform vec2 uRes;
uniform vec4 uW[4];
uniform vec4 uCrowd;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 t = texture(uTrail, uv);
  vec4 f = texture(uField, uv);
  vec4 capped = min(t, uCrowd * 1.6);
  vec4 v = vec4(dot(capped, uW[0]), dot(capped, uW[1]), dot(capped, uW[2]), dot(capped, uW[3]));
  v -= max(t - uCrowd, 0.0) * 1.7;
  vec4 far = texture(uFar, uv);
  v -= vec4(dot(far, uR[0]), dot(far, uR[1]), dot(far, uR[2]), dot(far, uR[3]));
  v += f.r * 5.0 + textureLod(uField, uv, 4.0).r * 22.0 - f.g * 40.0;
  o = v;
}`;

export const AGENT_FS = `${HEAD}${COMMON}${BRUSH}
uniform sampler2D uState, uTrail, uField, uScent;
uniform vec2 uRes;
uniform float uTime, uScale, uRespawn;
uniform uint uFrame;
uniform vec4 uP0[4];  // sensor distance, sensor angle, turn angle, speed
uniform vec4 uP1[4];  // distance gain by density, speed gain by density, chirality, wander
uniform vec4 uCrowd;  // comfortable own-density per species
out vec4 outState;

float sense(vec2 p, int sp) { return texture(uScent, p / uRes)[sp]; }

void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uState, c, 0);
  int sp = c.x & 3;
  uint id = uint(c.y) * 2048u + uint(c.x);
  srand(id, uFrame);
  rnd();

  vec2 p = s.xy * uRes;
  float a = s.z;
  float boost = s.w * 0.95;

  vec4 here = texture(uTrail, s.xy);
  float x = clamp(here[sp] / (uCrowd[sp] * 1.2), 0.0, 1.0);

  // the dish is not uniform: two slow weathers stretch and shrink the senses
  vec2 q = p / uScale;
  float weather = sin(q.x * 0.0043 + uTime * 0.061 + float(sp) * 1.7) * sin(q.y * 0.0057 - uTime * 0.047 + float(sp) * 4.1);
  float weather2 = sin((q.x + q.y) * 0.0029 - uTime * 0.033 + float(sp) * 2.3);

  float sd = (uP0[sp].x + uP1[sp].x * x) * (1.0 + 0.45 * weather) * uScale;
  float sa = uP0[sp].y * (1.0 + 0.3 * weather2);
  float ta = uP0[sp].z;
  float speed = (uP0[sp].w + uP1[sp].y * x) * uScale;

  float f = sense(p + vec2(cos(a), sin(a)) * sd, sp);
  float l = sense(p + vec2(cos(a + sa), sin(a + sa)) * sd, sp);
  float r = sense(p + vec2(cos(a - sa), sin(a - sa)) * sd, sp);
  float turn = 0.0;
  if (f >= l && f >= r) turn = 0.0;
  else if (f < l && f < r) turn = rnd() < 0.5 ? -ta : ta;
  else turn = l > r ? ta : -ta;
  turn *= 0.75 + 0.5 * rnd();
  a += turn + uP1[sp].z + (rnd() - 0.5) * uP1[sp].w;

  // fright: standing in the hunter's trail makes prey bolt
  float hunter = sp == 0 ? here.g : sp == 1 ? here.b : sp == 2 ? here.a : here.r * 0.5;
  if (hunter > 0.55) { speed *= 1.55; boost = max(boost, 0.35); a += (rnd() - 0.5) * 0.6; }

  speed *= 1.0 + boost * 0.7;
  vec2 np = p + vec2(cos(a), sin(a)) * speed;

  for (int i = 0; i < NB; i++) {
    if (i >= uBrushN) break;
    int tool = int(uBrush[i].x);
    float R = uBrush[i].y;
    vec2 A = uSeg[i].xy, B = uSeg[i].zw;
    vec2 cp = closestOnSeg(np, A, B);
    float d = distance(np, cp);
    if (tool == 0) {
      if (d < R * 7.0 && rnd() < 0.09 * (1.0 - d / (R * 7.0))) {
        vec2 to = cp - np;
        a = atan(to.y, to.x) + (rnd() - 0.5) * 0.7;
        boost = max(boost, 0.8);
      }
    } else if (tool == 1) {
      if (d < R) {
        if (rnd() < 0.55) {
          np = vec2(rnd(), rnd()) * uRes;
          a = rnd() * TAU;
        } else {
          vec2 n = normalize(np - cp + vec2(rnd() - 0.5, rnd() - 0.5) * 0.01);
          np = cp + n * (R * (1.1 + rnd() * 1.2));
          a = atan(n.y, n.x) + (rnd() - 0.5) * 0.5;
          boost = 1.2;
        }
      }
    } else if (tool == 2) {
      if (sp == int(uBrush[i].z) && rnd() < uBrush[i].w) {
        float an = rnd() * TAU;
        float rr = (0.15 + 0.85 * sqrt(rnd())) * R;
        np = B + vec2(cos(an), sin(an)) * rr;
        a = an + (rnd() - 0.5) * 0.3;
        boost = 1.5;
      }
    } else if (tool == 3) {
      float RR = R * 1.9;
      if (d < RR) {
        float fall = 1.0 - d / RR;
        fall *= fall;
        float an = fall * 0.075 * uBrush[i].w;
        vec2 rel = np - B;
        np = B + mat2(cos(an), sin(an), -sin(an), cos(an)) * rel;
        np += (B - A) * fall * 0.8;
        a += an * 1.2;
        np = mix(np, B, fall * 0.016);
        boost = max(boost, fall * 0.7);
      }
    }
  }

  // membranes are solid
  // (explicit level 0: neighbouring texels here are unrelated agents, so an automatic
  // mip choice would read a blur of the whole dish and walls would leak)
  if (textureLod(uField, np / uRes, 0.0).g > 0.3) {
    if (textureLod(uField, p / uRes, 0.0).g > 0.3) np = p + vec2(cos(a), sin(a)) * speed * 2.0;
    else np = p;
    a += TAU * (0.3 + 0.4 * rnd());
  }

  // spores: now and then an agent dies and is reborn somewhere at random,
  // so no colony can lock up the whole dish
  if (rnd() < uRespawn) {
    np = vec2(rnd(), rnd()) * uRes;
    a = rnd() * TAU;
  }

  outState = vec4(fract(np / uRes), mod(a, TAU), min(boost, 1.5));
}`;

export const DIFFUSE_FS = `${HEAD}${COMMON}${BRUSH}
uniform sampler2D uTrail;
uniform vec2 uRes;
uniform vec4 uDecay, uDiffuse, uErode;
out vec4 outTrail;
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 src = fc;
  float keep = 1.0;
  for (int i = 0; i < NB; i++) {
    if (i >= uBrushN) break;
    int tool = int(uBrush[i].x);
    if (tool != 1 && tool != 3) continue;
    float R = uBrush[i].y;
    vec2 A = uSeg[i].xy, B = uSeg[i].zw;
    float d = distance(fc, closestOnSeg(fc, A, B));
    if (tool == 1) keep *= smoothstep(R * 0.55, R, d);
    else if (d < R * 1.9) {
      float fall = 1.0 - d / (R * 1.9);
      fall *= fall;
      float an = -fall * 0.055 * uBrush[i].w;
      src = B + mat2(cos(an), sin(an), -sin(an), cos(an)) * (src - B);
      src -= (B - A) * fall * 0.45;
    }
  }
  vec2 px = 1.0 / uRes;
  vec2 uv = src * px;
  vec4 c = texture(uTrail, uv);
  // four bilinear taps = a 3x3 gaussian
  vec4 b = texture(uTrail, uv + px * vec2(0.5, 0.5)) + texture(uTrail, uv + px * vec2(-0.5, 0.5))
         + texture(uTrail, uv + px * vec2(0.5, -0.5)) + texture(uTrail, uv + px * vec2(-0.5, -0.5));
  vec4 t = mix(c, b * 0.25, uDiffuse) * uDecay;
  // cyan hunts gold, magenta hunts cyan, violet hunts magenta, gold nibbles violet
  t *= exp(-max(c.gbar - 0.25, 0.0) * uErode);
  t = max(t * keep - 0.0004, 0.0);
  outTrail = min(t, vec4(24.0));
}`;

export const DEPOSIT_VS = `${HEAD}
uniform sampler2D uState;
uniform vec4 uDeposit;
out vec4 vCol;
void main() {
  vec4 s = texelFetch(uState, ivec2(gl_VertexID & 2047, gl_VertexID >> 11), 0);
  gl_Position = vec4(s.xy * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  int sp = gl_VertexID & 3;
  vec4 m = vec4(0.0);
  m[sp] = 1.0;
  vCol = m * uDeposit * (1.0 + s.w * 1.3);
}`;

export const DEPOSIT_FS = `${HEAD}
in vec4 vCol;
out vec4 o;
void main() { o = vCol; }`;

export const FIELD_FS = `${HEAD}${COMMON}${BRUSH}
uniform sampler2D uField, uTrail;
uniform vec2 uRes;       // field size
uniform float uTrailPx;  // trail pixels per field pixel
uniform uint uFrame;
uniform vec4 uExpo;
uniform vec4 uDrop;      // natural food: xy (field uv), radius (field px), amount
out vec4 outField;       // food, membrane, excitation, refractory
void main() {
  vec2 fc = gl_FragCoord.xy;
  srand(uint(fc.x) + uint(fc.y) * 4096u, uFrame);
  rnd();
  vec2 px = 1.0 / uRes;
  vec2 uv = fc * px;
  vec4 c = texture(uField, uv);
  vec4 n1 = texture(uField, uv + px * vec2(1.6, 0.4));
  vec4 n2 = texture(uField, uv + px * vec2(-1.6, -0.4));
  vec4 n3 = texture(uField, uv + px * vec2(-0.4, 1.6));
  vec4 n4 = texture(uField, uv + px * vec2(0.4, -1.6));
  vec4 t = texture(uTrail, uv);
  float dens = dot(t, uExpo);

  float food = mix(c.r, (n1.r + n2.r + n3.r + n4.r) * 0.25, 0.04);
  food *= 0.9982;
  food -= 0.0007 * min(dens, 2.5) * step(0.001, food);
  float wall = c.g * 0.9993;
  if (wall < 0.3) wall *= 0.983;   // cut wounds (and worn membranes) heal
  float exc = c.b, ref = c.a;

  for (int i = 0; i < uBrushN; i++) {
    int tool = int(uBrush[i].x);
    float R = uBrush[i].y / uTrailPx;
    vec2 A = uSeg[i].xy / uTrailPx, B = uSeg[i].zw / uTrailPx;
    float d = distance(fc, closestOnSeg(fc, A, B));
    if (tool == 0) {
      // crumbs, not paint
      vec2 cell = floor(fc / 5.0);
      float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      float crumb = 1.0 - smoothstep(1.2, 2.8, length(fract(fc / 5.0) - 0.5) * 5.0);
      if (d < R * 1.3 && h > 0.62) food = max(food, crumb * (1.5 - d / (R * 1.3)));
      else if (d < R * 0.6) food = max(food, 0.3);
    } else if (tool == 1) {
      if (d < R) { food = 0.0; wall = 0.285; exc = 0.0; ref = 1.0; }
      else if (d < R * 1.7 && ref <= 0.0) { exc = 1.0; ref = 1.0; }
    } else if (tool == 4) {
      if (d < R) wall = max(wall, smoothstep(R, R * 0.55, d));
    } else if (tool == 2) {
      if (d < R * 0.3 && uFrame % 24u == 0u) { exc = 1.0; ref = 1.0; }
    }
  }
  if (uDrop.w > 0.0) {
    float d = distance(fc, uDrop.xy * uRes);
    vec2 cell = floor(fc / 3.0);
    float h = fract(sin(dot(cell, vec2(39.3468, 11.135))) * 24634.6345);
    if (d < uDrop.z && h > 0.6) food = max(food, uDrop.w * (1.0 - d / uDrop.z));
  }

  // excitable medium: pulses travel only where there is living trail
  // exact-texel neighbours: a filtered sample would dilute a new wave front to nothing
  float nb = 0.0;
  for (int k = 0; k < 8; k++) {
    vec2 off = k < 4 ? vec2(k == 0 ? 2.0 : k == 1 ? -2.0 : 0.0, k == 2 ? 2.0 : k == 3 ? -2.0 : 0.0)
                     : vec2(k < 6 ? 1.0 : -1.0, (k == 4 || k == 6) ? 1.0 : -1.0);
    nb = max(nb, textureLod(uField, uv + off * px, 0.0).b);
  }
  exc *= 0.86;
  if (ref > 0.0) ref = max(ref - 0.011, 0.0);
  else if (dens > 0.95 && (nb > 0.55 || rnd() < 0.0000005)) { exc = 1.0; ref = 1.0; }
  if (food > 0.45 && ref <= 0.0 && uFrame % 40u < 2u) { exc = 1.0; ref = 1.0; }

  outField = vec4(clamp(food, 0.0, 1.5), wall, exc, ref);
}`;

export const STATS_FS = `${HEAD}
uniform sampler2D uTrail, uField;
uniform vec2 uCells;
out vec4 o;
uniform int uMode;
void main() {
  vec4 sum = vec4(0.0);
  for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) {
    vec2 uv = (floor(gl_FragCoord.xy) + (vec2(x, y) + 0.5) / 8.0) / uCells;
    sum += texture(uTrail, uv);
  }
  o = sum / 64.0;
}`;

export const COMPOSE_FS = `${HEAD}
uniform sampler2D uTrail, uField;
uniform vec2 uSize;   // output size
uniform vec2 uRes;    // trail size
uniform vec4 uExpo;
uniform float uTime;
uniform vec3 uCol[4], uHot[4];
const int NF = 24;
uniform vec4 uFlashSeg[NF];
uniform vec4 uFlash[NF];   // age 0..1, tool, species, radius
uniform int uFlashN;
out vec4 o;

float height(vec2 uv) { return log(1.0 + dot(texture(uTrail, uv), uExpo) * 1.4); }
vec2 closestOnSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  return a + ab * h;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 px = 1.0 / uRes;
  vec4 t = texture(uTrail, uv);
  vec4 n = t * uExpo;
  vec4 e = 1.0 - exp(-n * n * 0.6 - n * 0.045);
  vec4 f = texture(uField, uv);

  float total = dot(e, vec4(1.0));
  vec3 col = vec3(0.0);
  float mx = max(max(e.r, e.g), max(e.b, e.a));
  for (int i = 0; i < 4; i++) {
    float v = e[i];
    // the locally dominant species keeps its colour; others recede, so borders stay clean
    float share = pow(v / max(mx, 1e-4), 4.0);
    float nv = n[i];
    col += (uCol[i] * pow(v, 1.25) * 0.82 + uHot[i] * smoothstep(1.7, 5.5, nv) * 0.75) * (0.16 + 0.84 * share);
  }
  col /= 1.0 + 0.25 * max(total - mx, 0.0);

  // wet relief: the trail density is a height field lit from the upper left
  float hl = height(uv - vec2(px.x * 1.5, 0.0)), hr = height(uv + vec2(px.x * 1.5, 0.0));
  float hd = height(uv - vec2(0.0, px.y * 1.5)), hu = height(uv + vec2(0.0, px.y * 1.5));
  vec3 nor = normalize(vec3(hl - hr, hd - hu, 0.72));
  vec3 L = normalize(vec3(-0.55 + 0.25 * sin(uTime * 0.11), 0.65, 0.6));
  float diff = max(dot(nor, L), 0.0);
  float spec = pow(max(dot(reflect(-L, nor), vec3(0.0, 0.0, 1.0)), 0.0), 26.0);
  col *= 0.52 + 0.8 * diff;
  col += (col * 1.6 + 0.05) * spec * smoothstep(0.1, 0.7, mx);

  // pulses
  col += (col * 1.7 + vec3(0.02, 0.025, 0.04) * mx) * f.b * smoothstep(0.08, 0.6, mx);

  // deep water behind everything
  vec2 cv = uv - 0.5;
  cv.x *= uSize.x / uSize.y;
  vec3 bg = vec3(0.006, 0.009, 0.022) + vec3(0.008, 0.006, 0.018) * (0.5 + 0.5 * sin(cv.x * 2.1 + uTime * 0.07) * sin(cv.y * 2.7 - uTime * 0.05));
  vec4 soft = textureLod(uField, uv, 3.0);
  col += bg * (1.0 - mx * 0.7);

  // food
  float food = smoothstep(0.02, 0.9, f.r);
  float tw = 0.85 + 0.15 * sin(uTime * 4.0 + gl_FragCoord.x * 0.13 + gl_FragCoord.y * 0.17);
  col = mix(col, vec3(1.7, 1.45, 0.95) * tw, smoothstep(0.08, 0.7, f.r));
  col += vec3(1.0, 0.72, 0.30) * (food * 0.45 + smoothstep(0.0, 0.2, soft.r) * 0.28);

  // wounds stay dark until they heal
  col *= 1.0 - 0.85 * smoothstep(0.02, 0.2, f.g) * (1.0 - smoothstep(0.29, 0.34, f.g));

  // membranes: pearly, with a bright rim
  if (f.g > 0.29) {
    float body = smoothstep(0.3, 0.55, f.g);
    float rim = smoothstep(0.29, 0.42, f.g) * (1.0 - smoothstep(0.45, 0.85, f.g));
    vec3 pearl = 0.5 + 0.5 * cos(vec3(0.0, 1.4, 2.6) + gl_FragCoord.x * 0.006 - gl_FragCoord.y * 0.004 + uTime * 0.3);
    col = mix(col, vec3(0.16, 0.22, 0.32) + pearl * 0.22, body * 0.95);
    col += (vec3(0.7, 0.85, 1.0) + pearl * 0.3) * rim * 0.95;
  }

  // fading marks left by gestures, and the live brush
  vec2 fc = uv * uRes;
  for (int i = 0; i < uFlashN; i++) {
    float age = uFlash[i].x;
    int tool = int(uFlash[i].y);
    float R = uFlash[i].w;
    vec2 A = uFlashSeg[i].xy, B = uFlashSeg[i].zw;
    float d = distance(fc, closestOnSeg(fc, A, B));
    float k = (1.0 - age) * (1.0 - age);
    if (tool == 1) {
      col += vec3(0.75, 0.9, 1.0) * k * k * (exp(-d * d / (R * R * 0.03)) * 3.2 + exp(-abs(d - R) * 0.3) * 0.7);
    } else if (tool == 2) {
      int sp = int(uFlash[i].z);
      float dd = distance(fc, B);
      float ring = exp(-abs(dd - R * (0.4 + age * 3.2)) * 0.14);
      col += uHot[sp] * ring * k * 0.55;
    } else if (tool >= 5) {
      // cursor: a thin ring at the brush head
      float dd = distance(fc, B);
      float ring = exp(-abs(dd - R) * 0.9);
      vec3 tc = tool == 5 ? vec3(1.0, 0.82, 0.45) : tool == 6 ? vec3(0.7, 0.9, 1.0) : tool == 7 ? uHot[int(uFlash[i].z)] : tool == 8 ? vec3(0.75, 0.65, 1.0) : vec3(0.6, 0.8, 1.0);
      col += tc * ring * 0.55 * k + tc * exp(-dd * dd / (R * R * 0.3)) * 0.09 * k;
      if (tool == 8) {
        float an = atan(fc.y - B.y, fc.x - B.x);
        float arms = pow(0.5 + 0.5 * sin(an * 3.0 - uTime * 9.0 * uFlash[i].z + dd / R * 3.0), 6.0);
        col += tc * arms * exp(-abs(dd - R * 0.7) / (R * 0.35)) * 0.14 * k;
      }
    }
  }
  o = vec4(col, 1.0);
}`;

export const GLINT_VS = `${HEAD}
uniform sampler2D uState;
uniform int uStride;
uniform vec3 uHot[4];
uniform float uPt;
uniform uint uFrame;
out vec3 vCol;
void main() {
  // a sparse, stable sample of real agents, spread over all four species
  int id = gl_VertexID * uStride + (gl_VertexID & 3);
  vec4 s = texelFetch(uState, ivec2(id & 2047, id >> 11), 0);
  int sp = id & 3;
  gl_Position = vec4(s.xy * 2.0 - 1.0, 0.0, 1.0);
  float big = sp == 1 ? 1.15 : sp == 3 ? 1.0 : 0.85;
  gl_PointSize = uPt * big * (1.0 + s.w * 0.8);
  float w = sp == 1 ? 0.5 : sp == 3 ? 0.34 : 0.2;
  vCol = uHot[sp] * w * (0.6 + s.w * 1.2);
}`;

export const GLINT_FS = `${HEAD}
in vec3 vCol;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  o = vec4(vCol * max(0.0, 1.0 - dot(d, d) * 4.0), 0.0);
}`;

export const DOWN_FS = `${HEAD}
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThresh;
uniform vec2 uSize;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texture(uTex, uv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uTex, uv + uTexel * vec2(1.0, -1.0)).rgb
         + texture(uTex, uv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uTex, uv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  if (uThresh > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    c *= max(l - uThresh, 0.0) / max(l, 1e-4);
  }
  o = vec4(c, 1.0);
}`;

export const UP_FS = `${HEAD}
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uSize;
uniform float uGain;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texture(uTex, uv).rgb * 4.0;
  c += (texture(uTex, uv + uTexel * vec2(1.0, 0.0)).rgb + texture(uTex, uv - uTexel * vec2(1.0, 0.0)).rgb
      + texture(uTex, uv + uTexel * vec2(0.0, 1.0)).rgb + texture(uTex, uv - uTexel * vec2(0.0, 1.0)).rgb) * 2.0;
  c += texture(uTex, uv + uTexel).rgb + texture(uTex, uv - uTexel).rgb
     + texture(uTex, uv + uTexel * vec2(1.0, -1.0)).rgb + texture(uTex, uv + uTexel * vec2(-1.0, 1.0)).rgb;
  o = vec4(c / 16.0 * uGain, 1.0);
}`;

export const FINAL_FS = `${HEAD}
uniform sampler2D uScene, uBloom;
uniform vec2 uSize;
uniform float uFade, uTime;
out vec4 o;
float aces(float x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texture(uScene, uv).rgb;
  vec3 b = texture(uBloom, uv).rgb;
  c += b * 0.46;
  // filmic curve that keeps hue in the highlights (rational on purpose: cheap and portable)
  float l = max(c.r, max(c.g, c.b));
  vec3 byMax = c * (aces(l) / (l + 1e-4));
  vec3 byCh = vec3(aces(c.r), aces(c.g), aces(c.b));
  c = byMax * 0.55 + byCh * 0.45;
  vec2 v = uv - 0.5;
  c *= 1.0 - dot(v, v) * 0.55;
  float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.7, vec2(12.9898, 78.233))) * 43758.5453);
  c += (g - 0.5) / 255.0;
  o = vec4(c * uFade, 1.0);
}`;
