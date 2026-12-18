import { COLORS_RGB, NEUTRAL_RGB, swarmRadius } from '../game/constants.js';
import { pathPoint } from '../game/engine.js';
import { RNG } from '../game/rng.js';

const TAU = Math.PI * 2;
const MAXP = 60000;
const STRIDE = 8;

function hash1(n) {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const BG_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_par;
uniform float u_director;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = rot * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return s;
}

void main() {
  vec2 uv = vUv;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 q = p + u_par * 0.055;
  float t = u_time;

  float n1 = fbm(q * 1.35 + vec2(0.0, t * 0.010) + 2.3);
  float n2 = fbm(q * 2.05 + vec2(4.1, -t * 0.007) + n1 * 0.9);
  float n3 = fbm(q * 0.8 + vec2(-t * 0.004, 1.2));

  vec3 col = vec3(0.008, 0.012, 0.026);
  col += vec3(0.028, 0.115, 0.135) * smoothstep(0.42, 0.86, n1) * 0.72;
  col += vec3(0.105, 0.050, 0.165) * smoothstep(0.46, 0.90, n2) * 0.58;
  col += vec3(0.13, 0.085, 0.035) * smoothstep(0.58, 0.93, n1 * n2 * 1.85) * 0.34;
  col += vec3(0.018, 0.030, 0.055) * smoothstep(0.35, 0.8, n3);

  float r = length((uv - 0.5) * vec2(1.18, 1.0));
  col *= mix(1.12, 0.52, smoothstep(0.22, 0.92, r));

  // Two sparse layers of quiet stars with a little parallax.
  for (int i = 0; i < 2; i++) {
    float sc = i == 0 ? 62.0 : 128.0;
    vec2 off = (i == 0 ? vec2(3.1, 7.7) : vec2(13.4, 2.2)) + u_par * float(i + 1) * 0.018;
    vec2 sp = vec2(uv.x * aspect, uv.y) * sc + off;
    vec2 cell = floor(sp);
    vec2 f = fract(sp) - 0.5;
    float h = hash21(cell + float(i) * 17.3);
    if (h > 0.84) {
      vec2 jitter = vec2(hash21(cell + 1.7), hash21(cell + 5.3)) - 0.5;
      float d = length(f - jitter * 0.72);
      float tw = 0.62 + 0.38 * sin(t * (0.45 + 1.7 * h) + h * 41.0);
      float s = smoothstep(i == 0 ? 0.085 : 0.055, 0.0, d);
      s *= (0.20 + 0.50 * tw) * (i == 0 ? 1.0 : 0.62);
      vec3 sc3 = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.86, 0.68), hash21(cell + 9.1));
      col += sc3 * s;
    }
  }

  // Very faint drifting dust.
  float dust = smoothstep(0.84, 0.99, noise(p * 17.0 + vec2(t * 0.012, -t * 0.009)));
  col += vec3(0.055, 0.075, 0.11) * dust * 0.30;

  // A soft anamorphic breath in film/attract mode.
  col *= 1.0 + u_director * 0.10 * smoothstep(0.5, 0.0, r);

  o = vec4(col, 1.0);
}`;

const STAR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_center;
layout(location=1) in float a_radius;
layout(location=2) in vec3 a_color;
layout(location=3) in vec4 a_info; // fill, pulse, highlight, gauge
layout(location=4) in float a_neutral;
uniform vec2 u_res;
uniform vec2 u_off;
uniform float u_pxScale;
const float STAR_EXT = 4.2;
out vec2 vUv;
out vec3 vColor;
flat out vec4 vInfo;
flat out float vNeutral;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  vec2 world = a_center + corner * a_radius * STAR_EXT;
  vec2 scr = world * u_pxScale + u_off;
  gl_Position = vec4(scr.x / u_res.x * 2.0 - 1.0, 1.0 - scr.y / u_res.y * 2.0, 0.0, 1.0);
  vUv = corner * STAR_EXT;
  vColor = a_color;
  vInfo = a_info;
  vNeutral = a_neutral;
}`;

const STAR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vColor;
flat in vec4 vInfo;
flat in float vNeutral;
out vec4 o;
uniform float u_time;
const float TAU = 6.28318530718;
const float STAR_EXT = 4.2;
void main() {
  float d = length(vUv);
  float fill = vInfo.x;
  float pulse = vInfo.y;
  float hi = vInfo.z;
  float gauge = vInfo.w;
  float neutral = vNeutral;
  float lum = mix(1.0, 0.30, neutral);
  vec3 col = vColor;
  vec3 white = vec3(1.0, 0.96, 0.90);

  // Soft atmosphere. The gaussian is windowed to zero well before the quad
  // edge so the bloom pass never sees a rectangular cutoff.
  float window = smoothstep(STAR_EXT - 0.04, 2.35, d);
  float halo = (exp(-d * d * 0.52) * 0.36 + exp(-d * d * 0.15) * 0.115) * window;
  float body = smoothstep(1.03, 0.86, d);
  float rim = exp(-pow((d - 0.955) / 0.06, 2.0));
  float limb = sqrt(max(0.0, 1.0 - d * d));

  vec3 outc = col * halo * lum;
  // Saturated sun-body with a gentle limb darkening and a compact warm core.
  outc += col * body * (0.58 + 0.34 * limb) * lum;
  outc += mix(col, white, 0.34) * exp(-d * d * 5.2) * 0.50 * lum;
  outc += mix(col, white, 0.22) * rim * 0.34 * lum;
  outc += white * exp(-d * d * 16.0) * 0.22 * lum;

  // Pulse after capture / arrival.
  if (pulse > 0.001) {
    float pr = 1.02 + 0.25 * (1.0 - pulse);
    outc += mix(col, white, 0.3) * exp(-pow((d - pr) / 0.075, 2.0)) * pulse * 0.95;
    outc += col * exp(-d * d * 0.3) * pulse * 0.28;
  }

  // Capacity ring (fill grows clockwise from the top) and drag gauge.
  float ang = atan(vUv.x, -vUv.y);
  float f = ang / TAU;
  if (f < 0.0) f += 1.0;

  float ringD = abs(d - 2.94);
  float ring = smoothstep(0.034, 0.0, ringD);
  float capA = smoothstep(0.03, 0.006, ringD) * 0.10;
  float fillA = 1.0 - smoothstep(fill - 0.010, fill + 0.003, f);
  outc += col * capA * (0.34 + 0.38 * lum);
  outc += mix(col, white, 0.20) * ring * fillA * 0.62 * (0.40 + 0.34 * lum);

  if (gauge >= 0.0) {
    float gd = abs(d - 3.19);
    float gr = smoothstep(0.06, 0.018, gd);
    float gArc = 1.0 - smoothstep(gauge - 0.008, gauge + 0.004, f);
    float gBase = smoothstep(0.032, 0.0, gd) * 0.13;
    outc += mix(col, white, 0.55) * (gArc * gr * 1.15 + gBase);
  }

  if (hi > 0.001) {
    float hr = 1.30 + 0.03 * sin(u_time * 3.2);
    float hline = smoothstep(0.05, 0.0, abs(d - hr));
    float dashes = 0.55 + 0.45 * step(0.5, fract(f * 12.0 - u_time * 0.7));
    outc += white * hline * dashes * hi * 0.36;
    outc += col * exp(-d * d * 0.3) * hi * 0.15;
  }

  o = vec4(outc, 1.0);
}`;

const PT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_pos;
layout(location=1) in float a_size;
layout(location=2) in vec3 a_color;
layout(location=3) in float a_int;
layout(location=4) in float a_ring;
uniform vec2 u_res;
uniform vec2 u_off;
uniform float u_pxScale;
out vec3 vColor;
out float vInt;
flat out float vRing;
void main() {
  vec2 scr = a_pos * u_pxScale + u_off;
  gl_Position = vec4(scr.x / u_res.x * 2.0 - 1.0, 1.0 - scr.y / u_res.y * 2.0, 0.0, 1.0);
  gl_PointSize = max(1.0, a_size * u_pxScale * 2.15);
  vColor = a_color;
  vInt = a_int;
  vRing = a_ring;
}`;

const PT_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vInt;
flat in float vRing;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = length(p);
  if (vRing > 0.5) {
    float ring = smoothstep(0.18, 0.0, abs(d - 0.77));
    float inner = smoothstep(0.75, 0.0, d) * 0.07;
    float a = (ring + inner) * vInt * smoothstep(1.0, 0.92, d);
    o = vec4(vColor * a, 1.0);
  } else {
    float core = smoothstep(0.54, 0.04, d);
    float halo = exp(-d * d * 3.8) * 0.55;
    float a = (core * 0.92 + halo) * vInt * smoothstep(1.0, 0.82, d);
    o = vec4(mix(vColor, vec3(1.0), core * 0.42) * a, 1.0);
  }
}`;

const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D u_tex;
uniform vec2 u_texel;
void main() {
  vec3 c = texture(u_tex, vUv + u_texel * vec2(-1.0, -1.0)).rgb;
  c += texture(u_tex, vUv + u_texel * vec2(1.0, -1.0)).rgb;
  c += texture(u_tex, vUv + u_texel * vec2(-1.0, 1.0)).rgb;
  c += texture(u_tex, vUv + u_texel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float br = max(c.r, max(c.g, c.b));
  float k = smoothstep(0.60, 1.05, br);
  o = vec4(c * k, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D u_tex;
uniform vec2 u_dir;
void main() {
  vec3 c = texture(u_tex, vUv).rgb * 0.227027;
  c += (texture(u_tex, vUv + u_dir * 1.3846).rgb + texture(u_tex, vUv - u_dir * 1.3846).rgb) * 0.316216;
  c += (texture(u_tex, vUv + u_dir * 3.2307).rgb + texture(u_tex, vUv - u_dir * 3.2307).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

const COMP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D u_scene;
uniform sampler2D u_bloomTex;
uniform vec2 u_res;
uniform float u_time;
uniform float u_bloom;
uniform float u_fade;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  vec3 c = texture(u_scene, vUv).rgb;
  vec3 b = texture(u_bloomTex, vUv).rgb;
  vec3 col = c + b * u_bloom;
  col = 1.0 - exp(-col * 1.55);
  col = pow(col, vec3(0.96));
  vec2 q = vUv - 0.5;
  float v = smoothstep(0.86, 0.30, length(q * vec2(1.12, 1.0)));
  col *= mix(0.68, 1.0, v);
  // Fine grain / dither keeps the dark gradients alive.
  float g = hash(gl_FragCoord.xy + fract(u_time) * 61.0) - 0.5;
  col += g * 0.022;
  col *= u_fade;
  o = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    console.error('Shader compile error:', log);
    throw new Error(log || 'shader compile failed');
  }
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    console.error('Program link error:', log);
    throw new Error(log || 'program link failed');
  }
  return p;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.realTime = 0;
    this.fx = [];
    this.pulses = new Map();
    this.rng = new RNG('swarmsong-fx');
    this.pdata = new Float32Array(MAXP * STRIDE);
    this.pcount = 0;
    this.fxTime = 0;

    this.progBg = program(gl, BG_VS, BG_FS);
    this.progStar = program(gl, STAR_VS, STAR_FS);
    this.progPt = program(gl, PT_VS, PT_FS);
    this.progBright = program(gl, BG_VS, BRIGHT_FS);
    this.progBlur = program(gl, BG_VS, BLUR_FS);
    this.progComp = program(gl, BG_VS, COMP_FS);

    this.uBg = this.uniforms(this.progBg, ['u_res', 'u_time', 'u_par', 'u_director']);
    this.uStar = this.uniforms(this.progStar, ['u_res', 'u_off', 'u_pxScale', 'u_time']);
    this.uPt = this.uniforms(this.progPt, ['u_res', 'u_off', 'u_pxScale']);
    this.uBright = this.uniforms(this.progBright, ['u_tex', 'u_texel']);
    this.uBlur = this.uniforms(this.progBlur, ['u_tex', 'u_dir']);
    this.uComp = this.uniforms(this.progComp, ['u_scene', 'u_bloomTex', 'u_res', 'u_time', 'u_bloom', 'u_fade']);

    this.fsVao = gl.createVertexArray();
    gl.bindVertexArray(this.fsVao);

    // Instanced star data: [cx, cy, r, col(3), fill, pulse, highlight, gauge, neutral]
    this.maxStars = 64;
    this._starExpanded = new Float32Array(this.maxStars * 11);
    this._starVao2 = gl.createVertexArray();
    gl.bindVertexArray(this._starVao2);
    this._starVbo2 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._starVbo2);
    gl.bufferData(gl.ARRAY_BUFFER, this._starExpanded.byteLength, gl.DYNAMIC_DRAW);
    {
      const st = 11 * 4;
      const sizes = [2, 1, 3, 4, 1];
      const offs = [0, 8, 12, 24, 40];
      for (let a = 0; a < 5; a++) {
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, sizes[a], gl.FLOAT, false, st, offs[a]);
        gl.vertexAttribDivisor(a, 1);
      }
    }

    // Dynamic particles
    this.ptVao = gl.createVertexArray();
    gl.bindVertexArray(this.ptVao);
    this.ptVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.pdata.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, STRIDE * 4, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, STRIDE * 4, 12);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, STRIDE * 4, 24);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, STRIDE * 4, 28);
    gl.bindVertexArray(null);

    this.useHdr = !!gl.getExtension('EXT_color_buffer_float');
    this.fbo = null;
    this.resize(canvas.clientWidth || 1920, canvas.clientHeight || 1080, Math.min(window.devicePixelRatio || 1, 2));
  }

  uniforms(prog, names) {
    const out = {};
    for (const n of names) out[n] = this.gl.getUniformLocation(prog, n);
    return out;
  }

  targets() {
    const gl = this.gl;
    if (this.fbo) {
      gl.deleteFramebuffer(this.fbo.scene);
      gl.deleteFramebuffer(this.fbo.a);
      gl.deleteFramebuffer(this.fbo.b);
      gl.deleteTexture(this.fbo.sceneTex);
      gl.deleteTexture(this.fbo.aTex);
      gl.deleteTexture(this.fbo.bTex);
    }
    const w = this.width;
    const h = this.height;
    const hw = Math.max(1, w >> 1);
    const hh = Math.max(1, h >> 1);
    const fmt = this.useHdr ? gl.RGBA16F : gl.RGBA8;
    const type = this.useHdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const makeTex = (tw, th, filter) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, tw, th, 0, gl.RGBA, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    const makeFbo = (tex) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return f;
    };
    let sceneTex = makeTex(w, h, gl.LINEAR);
    let scene = makeFbo(sceneTex);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && this.useHdr) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(scene);
      gl.deleteTexture(sceneTex);
      this.useHdr = false;
      return this.targets();
    }
    const aTex = makeTex(hw, hh, gl.LINEAR);
    const a = makeFbo(aTex);
    const bTex = makeTex(hw, hh, gl.LINEAR);
    const b = makeFbo(bTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.fbo = { scene, a, b, sceneTex, aTex, bTex, hw, hh };
  }

  resize(cssW, cssH, dpr) {
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    const w = Math.max(2, Math.floor(cssW * dpr));
    const h = Math.max(2, Math.floor(cssH * dpr));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.targets();
  }

  ingestEvents(events) {
    const gl = this.gl;
    for (const ev of events) {
      if (ev.type === 'capture') {
        const side = ev.to;
        const col = COLORS_RGB[side] || NEUTRAL_RGB;
        this.pulses.set(ev.star, { t: this.realTime, color: col, strength: 1.0, cap: true });
        this.fx.push({
          x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0, max: 0.95 + Math.min(0.5, ev.count * 0.01),
          size: 26, r: col[0], g: col[1], b: col[2], int: 0.85, ring: 1, grow: 36, kind: 'ripple',
        });
        const n = Math.min(14, 5 + Math.floor(ev.count * 0.08));
        for (let i = 0; i < n; i++) {
          const a = this.rng.range(0, TAU);
          const sp = this.rng.range(25, 125);
          this.fx.push({
            x: ev.x + Math.cos(a) * 10, y: ev.y + Math.sin(a) * 10,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0, max: this.rng.range(0.4, 0.95), size: this.rng.range(2.2, 4.2),
            r: col[0], g: col[1], b: col[2], int: this.rng.range(0.8, 1.3), ring: 0, kind: 'spark',
            drag: 1.8,
          });
        }
      } else if (ev.type === 'battle') {
        if (this.fx.length > 500) continue;
        const ca = COLORS_RGB[ev.a] || NEUTRAL_RGB;
        const cb = COLORS_RGB[ev.b] || NEUTRAL_RGB;
        const n = Math.min(4, ev.count);
        for (let i = 0; i < n; i++) {
          if (this.rng.chance(0.25)) continue;
          const a = this.rng.range(0, TAU);
          const sp = this.rng.range(20, 105);
          const mixc = this.rng.float();
          const white = this.rng.chance(0.35);
          this.fx.push({
            x: ev.x + this.rng.range(-8, 8), y: ev.y + this.rng.range(-8, 8),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0, max: this.rng.range(0.22, 0.62), size: this.rng.range(1.9, 3.8),
            r: white ? 1.0 : ca[0] * (1 - mixc) + cb[0] * mixc,
            g: white ? 0.95 : ca[1] * (1 - mixc) + cb[1] * mixc,
            b: white ? 0.9 : ca[2] * (1 - mixc) + cb[2] * mixc,
            int: this.rng.range(0.9, 1.6), ring: 0, kind: 'spark', drag: 2.6,
          });
        }
        if (this.rng.chance(0.06)) {
          this.fx.push({
            x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0, max: 0.34, size: 8,
            r: 1.0, g: 0.95, b: 0.86, int: 0.45, ring: 1, grow: 24, kind: 'ripple',
          });
        }
      } else if (ev.type === 'arrive' || ev.type === 'launch') {
        if (this.fx.length > 520) continue;
        if (ev.type === 'arrive' && this.rng.chance(0.55)) {
          const col = COLORS_RGB[ev.side] || NEUTRAL_RGB;
          this.fx.push({
            x: ev.x, y: ev.y, vx: 0, vy: 0, life: 0, max: 0.32, size: 7,
            r: col[0], g: col[1], b: col[2], int: 0.38, ring: 1, grow: 16, kind: 'ripple',
          });
        }
      }
    }
  }

  setStarPulse(starId, strength = 1, cap = false) {
    this.pulses.set(starId, { t: this.realTime, strength, cap });
  }

  updateFx(dt) {
    this.realTime += dt;
    if (!this.fx.length) return;
    const out = [];
    for (const p of this.fx) {
      p.life += dt;
      if (p.life >= p.max) continue;
      if (p.kind === 'spark') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const d = Math.exp(-(p.drag || 2) * dt);
        p.vx *= d;
        p.vy *= d;
        p.vy += 8 * dt;
      }
      out.push(p);
    }
    this.fx = out;
  }

  push(x, y, size, r, g, b, int, ring = 0) {
    if (this.pcount >= MAXP) return;
    const i = this.pcount * STRIDE;
    const d = this.pdata;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = size;
    d[i + 3] = r;
    d[i + 4] = g;
    d[i + 5] = b;
    d[i + 6] = int;
    d[i + 7] = ring;
    this.pcount++;
  }

  addAmbient(sim, t) {
    const stars = sim.stars;
    for (const s of stars) {
      const count = s.units;
      if (count <= 0) continue;
      const own = s.owner >= 0;
      const col = own ? COLORS_RGB[s.owner] : NEUTRAL_RGB;
      const rings = Math.min(8, 4 + (count > 190 ? 1 : 0) + (count > 320 ? 1 : 0) + (count > 480 ? 1 : 0) + (count > 700 ? 1 : 0));
      const sq = Math.sqrt(Math.min(count, 520));
      const baseR = s.r * 1.30 + sq * 0.62;
      const stepR = s.r * 0.265;
      const ct = Math.cos(s.tilt || 0);
      const st = Math.sin(s.tilt || 0);
      const lum = own ? 1.0 : 0.72;
      for (let i = 0; i < count; i++) {
        const ring = i % rings;
        const idx = (i / rings) | 0;
        const cnt = Math.floor((count - 1 - ring) / rings) + 1;
        const dir = ring & 1 ? -1 : 1;
        const speed = (0.62 - ring * 0.045) * dir;
        const ang = s.phase + (idx / cnt) * TAU + t * speed;
        const rr = baseR + ring * stepR + Math.sin(idx * 2.1 + ring) * 1.3;
        const ex = Math.cos(ang) * rr;
        const ey = Math.sin(ang) * rr * (0.68 - ring * 0.028);
        const x = s.x + ex * ct - ey * st;
        const y = s.y + ex * st + ey * ct;
        const bright = lum * (0.62 + 0.34 * hash1(i + s.id * 5.7 + ring));
        const tw = 0.86 + 0.14 * Math.sin(t * 1.8 + i * 2.4);
        this.push(x, y, 2.55, col[0], col[1], col[2], bright * tw);
      }
    }
  }

  addFlights(sim, t) {
    for (const f of sim.flights) {
      const count = f.count;
      if (count <= 0) continue;
      const col = COLORS_RGB[f.side];
      const R = swarmRadius(count);
      const c = pathPoint(f.pair, f.forward, f.u);
      // Comet tail along the lane.
      const tailWorld = R * 2.1 + 26;
      const tailU = Math.min(0.34, tailWorld / f.length);
      const steps = 22;
      for (let k = 0; k < steps; k++) {
        const uu = f.u - ((k + 1) / steps) * tailU;
        if (uu <= 0.005) break;
        const p = pathPoint(f.pair, f.forward, uu);
        const fade = Math.pow(1 - k / steps, 1.65);
        const wave = 0.72 + 0.28 * Math.sin(k * 0.9 - t * 6.0 + f.id);
        this.push(p.x, p.y, 2.4 + fade * 2.3, col[0], col[1], col[2], (0.10 + 0.42 * fade) * wave);
      }
      // The swarm itself: every unit is individually placed around the path.
      for (let j = 0; j < count; j++) {
        const h1 = hash1(j * 1.37 + f.id * 9.13);
        const h2 = hash1(j * 2.71 + f.id * 3.77);
        const h3 = hash1(j * 5.19 + f.id * 1.61);
        const a = j * 2.399963 + t * (1.35 + h3 * 0.6) + f.id;
        const spread = Math.sqrt(count);
        const along = ((j / count - 0.5) * 2.15 + (h1 - 0.5) * 0.55 + Math.cos(a) * 0.34) * R * 0.98 + Math.sin(t * 2.2 + j * 0.37 + f.id) * spread * 0.22;
        const perp = ((h2 - 0.5) * 1.15 + Math.sin(a) * 0.42) * R * 0.80;
        const x = c.x + c.tx * along - c.ty * perp;
        const y = c.y + c.ty * along + c.tx * perp;
        const tw = 0.78 + 0.22 * Math.sin(t * 3.1 + j * 2.27 + f.id);
        this.push(x, y, 2.65, col[0], col[1], col[2], (0.66 + 0.32 * h3) * tw);
      }
    }
  }

  addFx() {
    for (const p of this.fx) {
      const k = p.life / p.max;
      if (p.ring) {
        const size = p.size + (p.grow || 20) * k;
        const fade = Math.pow(1 - k, 1.6);
        this.push(p.x, p.y, size, p.r, p.g, p.b, p.int * fade, 1);
      } else {
        const fade = Math.pow(1 - k, 1.3);
        this.push(p.x, p.y, p.size * (1 - 0.35 * k), p.r, p.g, p.b, p.int * fade, 0);
      }
    }
  }

  addTether(sim, drag, realTime) {
    if (!drag || !drag.active) return;
    const from = sim.stars[drag.fromId];
    if (!from) return;
    const col = COLORS_RGB[drag.side] || [1, 1, 1];
    if (drag.targetId != null && sim.stars[drag.targetId]) {
      const link = sim.paths[drag.fromId][drag.targetId];
      const path = link.path;
      const n = 34;
      for (let k = 0; k < n; k++) {
        const u = 0.045 + (k / (n - 1)) * 0.905;
        const p = pathPoint(path, link.forward, u);
        const flow = 0.5 + 0.5 * Math.sin(k * 0.72 - realTime * 8.5);
        const edge = Math.min(1, Math.min(u, 1 - u) * 9);
        const inten = (0.13 + 0.56 * flow * flow) * edge;
        const siz = 2.6 + 1.4 * flow;
        this.push(p.x, p.y, siz, 1.0, 0.98, 0.92, inten * 0.85);
        this.push(p.x, p.y, siz, col[0], col[1], col[2], inten * 0.55);
      }
      // Arrowhead chevrons near the target.
      const end = pathPoint(path, link.forward, 0.935);
      const nx = -end.ty;
      const ny = end.tx;
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < 4; k++) {
          const back = k * 5.5;
          const off = side * (12 - k * 2.6);
          this.push(end.x - end.tx * (8 + back) + nx * off, end.y - end.ty * (8 + back) + ny * off, 4.0, 1, 0.98, 0.92, 0.85 - k * 0.14);
        }
      }
    } else if (drag.pointerWorld) {
      const dx = drag.pointerWorld.x - from.x;
      const dy = drag.pointerWorld.y - from.y;
      const dl = Math.hypot(dx, dy) || 1;
      const len = Math.min(dl, 86);
      for (let k = 0; k < 12; k++) {
        const d = from.r * 1.2 + (k / 11) * (len - from.r * 1.2 + 24);
        const a = (1 - k / 12) * 0.28 * (0.6 + 0.4 * Math.sin(k * 0.9 - realTime * 8));
        this.push(from.x + (dx / dl) * d, from.y + (dy / dl) * d, 2.8, col[0], col[1], col[2], a);
      }
    }
  }

  // Main draw. `cam` is {scale, ox, oy} in CSS pixels.
  draw(sim, opts = {}) {
    const gl = this.gl;
    const cam = opts.camera || { scale: 1, ox: 0, oy: 0 };
    const dpr = this.dpr;
    const realTime = opts.realTime ?? this.realTime;
    const simT = sim ? sim.time : 0;
    const pxScale = cam.scale * dpr;
    const offX = cam.ox * dpr;
    const offY = cam.oy * dpr;
    const W = this.width;
    const H = this.height;
    const fbo = this.fbo;

    // --- Scene -----------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.scene);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.fsVao);
    gl.useProgram(this.progBg);
    const par = opts.parallax || [0, 0];
    gl.uniform2f(this.uBg.u_res, W, H);
    gl.uniform1f(this.uBg.u_time, realTime);
    gl.uniform2f(this.uBg.u_par, par[0], par[1]);
    gl.uniform1f(this.uBg.u_director, opts.director ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    if (sim) {
      // Star instances
      const n = sim.stars.length;
      const drag = opts.drag || null;
      const hoverId = opts.hoverId ?? -1;
      const ex = this._starExpanded;
      for (let i = 0; i < n; i++) {
        const s = sim.stars[i];
        const e = i * 11;
        ex[e] = s.x;
        ex[e + 1] = s.y;
        ex[e + 2] = s.r;
        const col = s.owner >= 0 ? COLORS_RGB[s.owner] : NEUTRAL_RGB;
        ex[e + 3] = col[0];
        ex[e + 4] = col[1];
        ex[e + 5] = col[2];
        ex[e + 6] = Math.max(0, Math.min(1, s.units / s.cap));
        const pulse = this.pulses.get(s.id);
        let pv = 0;
        if (pulse) {
          const age = realTime - pulse.t;
          if (age < 2.5) pv = Math.exp(-age * 3.8) * pulse.strength;
          else this.pulses.delete(s.id);
        }
        let hi = 0;
        if (drag && drag.active) {
          if (drag.targetId === s.id) hi = 1.0;
          else if (drag.fromId === s.id) hi = 0.35;
        } else if (hoverId === s.id) hi = 0.55;
        ex[e + 7] = pv;
        ex[e + 8] = hi;
        ex[e + 9] = drag && drag.active && drag.fromId === s.id && drag.targetId != null && s.owner >= 0 ? drag.gauge ?? -1 : -1;
        ex[e + 10] = s.owner < 0 ? 1 : 0;
      }
      gl.bindVertexArray(this._starVao2);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._starVbo2);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ex.subarray(0, n * 11));
      gl.useProgram(this.progStar);
      gl.uniform2f(this.uStar.u_res, W, H);
      gl.uniform2f(this.uStar.u_off, offX, offY);
      gl.uniform1f(this.uStar.u_pxScale, pxScale);
      gl.uniform1f(this.uStar.u_time, realTime);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);

      // Points: tether, orbital units, flights, effects.
      this.pcount = 0;
      this.addTether(sim, drag, realTime);
      this.addAmbient(sim, simT);
      this.addFlights(sim, simT);
      this.addFx();
    } else {
      this.pcount = 0;
      this.addFx();
    }

    if (this.pcount > 0) {
      gl.bindVertexArray(this.ptVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ptVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pdata.subarray(0, this.pcount * STRIDE));
      gl.useProgram(this.progPt);
      gl.uniform2f(this.uPt.u_res, W, H);
      gl.uniform2f(this.uPt.u_off, offX, offY);
      gl.uniform1f(this.uPt.u_pxScale, pxScale);
      gl.drawArrays(gl.POINTS, 0, this.pcount);
    }

    // --- Bloom -----------------------------------------------------------
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.fsVao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.a);
    gl.viewport(0, 0, fbo.hw, fbo.hh);
    gl.useProgram(this.progBright);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fbo.sceneTex);
    gl.uniform1i(this.uBright.u_tex, 0);
    gl.uniform2f(this.uBright.u_texel, 1 / W, 1 / H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const blur = (src, dst, dx, dy) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst);
      gl.viewport(0, 0, fbo.hw, fbo.hh);
      gl.useProgram(this.progBlur);
      gl.bindTexture(gl.TEXTURE_2D, src);
      gl.uniform1i(this.uBlur.u_tex, 0);
      gl.uniform2f(this.uBlur.u_dir, dx / fbo.hw, dy / fbo.hh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // Two ping-pong blur iterations for a soft, wide halo (textures swizzled
    // by binding; bloom result ends in fbo.aTex/ fbo.a).
    blur(fbo.aTex, fbo.b, 1, 0);
    blur(fbo.bTex, fbo.a, 0, 1);
    blur(fbo.aTex, fbo.b, 2.2, 0);
    blur(fbo.bTex, fbo.a, 0, 2.2);

    // --- Composite -------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.progComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fbo.sceneTex);
    gl.uniform1i(this.uComp.u_scene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fbo.aTex);
    gl.uniform1i(this.uComp.u_bloomTex, 1);
    gl.uniform2f(this.uComp.u_res, W, H);
    gl.uniform1f(this.uComp.u_time, realTime);
    gl.uniform1f(this.uComp.u_bloom, opts.bloom ?? 0.95);
    gl.uniform1f(this.uComp.u_fade, opts.fade ?? 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
