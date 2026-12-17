import { RADIUS_BY_SIZE } from "./maps.js";

const STAR_PAD = 3.2;

const NEBULA_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const NEBULA_FS = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_time;
out vec4 frag;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = (gl_FragCoord.xy - u_res * 0.5) / u_res.y;
  float t = u_time * 0.008;

  float n1 = fbm(p * 2.2 + vec2(t, -t * 0.6));
  float n2 = fbm(p * 4.5 + vec2(-t * 0.4, t * 0.8) + n1 * 1.4);

  vec3 deep = vec3(0.012, 0.020, 0.045);
  vec3 mid = vec3(0.035, 0.055, 0.11);
  vec3 teal = vec3(0.05, 0.10, 0.14);
  vec3 col = mix(deep, mid, smoothstep(0.25, 0.85, n1));
  col = mix(col, teal, smoothstep(0.55, 0.95, n2) * 0.5);

  vec2 cell = floor(gl_FragCoord.xy / 3.0);
  float h = hash(cell);
  if (h > 0.9975) {
    float tw = 0.55 + 0.45 * sin(u_time * (1.0 + h * 4.0) + h * 90.0);
    col += vec3(0.5, 0.55, 0.6) * tw * 0.35;
  }

  float vig = 1.0 - 0.55 * length(p * vec2(0.85, 1.1));
  frag = vec4(col * vig, 1.0);
}`;

const STAR_VS = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec2 a_pos;
layout(location = 2) in float a_r;
layout(location = 3) in vec3 a_col;
layout(location = 4) in float a_pulse;
layout(location = 5) in float a_glow;
uniform vec2 u_cam;
uniform float u_zoom;
uniform vec2 u_half;
uniform float u_time;
out vec3 v_col;
out vec2 v_uv;
out float v_glow;
void main() {
  float pulse = 1.0 + 0.05 * sin(u_time * 1.7 + a_pulse * 6.2831);
  float r = a_r * pulse;
  vec2 world = a_pos + a_corner * r * ${STAR_PAD.toFixed(1)};
  vec2 px = (world - u_cam) * u_zoom;
  gl_Position = vec4(px.x / u_half.x, -px.y / u_half.y, 0.0, 1.0);
  v_col = a_col;
  v_uv = a_corner * ${STAR_PAD.toFixed(1)};
  v_glow = a_glow;
}`;

const STAR_FS = `#version 300 es
precision highp float;
in vec3 v_col;
in vec2 v_uv;
in float v_glow;
out vec4 frag;
void main() {
  float d = length(v_uv);
  float core = smoothstep(0.62, 0.16, d);
  float hot = smoothstep(0.30, 0.0, d);
  float halo = exp(-d * d * 1.9) * (0.34 + 0.5 * v_glow);
  float ring = smoothstep(0.05, 0.0, abs(d - 0.72)) * 0.16 * v_glow;
  vec3 col = v_col * (core * 0.85 + hot * 1.1 + halo + ring) + vec3(hot * 0.5);
  frag = vec4(col, 1.0);
}`;

const PT_VS = `#version 300 es
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec3 a_col;
layout(location = 2) in float a_bright;
uniform vec2 u_cam;
uniform float u_zoom;
uniform vec2 u_half;
uniform float u_dpr;
uniform float u_ptScale;
out vec3 v_col;
out float v_b;
void main() {
  vec2 px = (a_pos - u_cam) * u_zoom;
  gl_Position = vec4(px.x / u_half.x, -px.y / u_half.y, 0.0, 1.0);
  gl_PointSize = (2.1 + a_bright * 1.5) * u_dpr * u_ptScale;
  v_col = a_col;
  v_b = a_bright;
}`;

const PT_FS = `#version 300 es
precision highp float;
in vec3 v_col;
in float v_b;
out vec4 frag;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.08, d);
  float hot = smoothstep(0.22, 0.0, d);
  frag = vec4(v_col * (a * 0.75 + hot * 0.9) * (0.7 + v_b * 0.5), 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  return p;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;

    this.nebula = program(gl, NEBULA_VS, NEBULA_FS);
    this.starProg = program(gl, STAR_VS, STAR_FS);
    this.ptProg = program(gl, PT_VS, PT_FS);

    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.starVao = gl.createVertexArray();
    gl.bindVertexArray(this.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.starInstBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    const S = 8 * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, S, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, S, 8);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, S, 12);
    gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, S, 24);
    gl.vertexAttribDivisor(4, 1);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, S, 28);
    gl.vertexAttribDivisor(5, 1);

    this.ptVao = gl.createVertexArray();
    gl.bindVertexArray(this.ptVao);
    this.ptBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 20);
    gl.bindVertexArray(null);

    this.ptData = new Float32Array(0);
    this.cam = { x: 800, y: 450, zoom: 1 };
    this.dpr = 1;
    gl.disable(gl.DEPTH_TEST);
    this.u = {
      nebula: {
        res: gl.getUniformLocation(this.nebula, "u_res"),
        time: gl.getUniformLocation(this.nebula, "u_time"),
      },
      star: {
        cam: gl.getUniformLocation(this.starProg, "u_cam"),
        zoom: gl.getUniformLocation(this.starProg, "u_zoom"),
        half: gl.getUniformLocation(this.starProg, "u_half"),
        time: gl.getUniformLocation(this.starProg, "u_time"),
      },
      pt: {
        cam: gl.getUniformLocation(this.ptProg, "u_cam"),
        zoom: gl.getUniformLocation(this.ptProg, "u_zoom"),
        half: gl.getUniformLocation(this.ptProg, "u_half"),
        dpr: gl.getUniformLocation(this.ptProg, "u_dpr"),
        ptScale: gl.getUniformLocation(this.ptProg, "u_ptScale"),
      },
    };
  }

  resize(w, h, dpr) {
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.half = [this.canvas.width / 2, this.canvas.height / 2];
  }

  render(state, particles, time, cam, ptScale) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.nebula);
    gl.uniform2f(this.u.nebula.res, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.nebula.time, time);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const zoom = cam.zoom;
    const stars = state.stars;
    const data = new Float32Array(stars.length * 8);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const c = s.owner >= 0 ? state.palette[s.owner] : [0.30, 0.34, 0.42];
      const o = i * 8;
      data[o] = s.x;
      data[o + 1] = s.y;
      data[o + 2] = RADIUS_BY_SIZE[s.size];
      data[o + 3] = c[0];
      data[o + 4] = c[1];
      data[o + 5] = c[2];
      data[o + 6] = (i * 0.37) % 1;
      data[o + 7] = s.owner >= 0 ? Math.min(1, 0.3 + s.g / 70) : 0.18;
    }
    gl.useProgram(this.starProg);
    gl.uniform2f(this.u.star.cam, cam.x, cam.y);
    gl.uniform1f(this.u.star.zoom, zoom);
    gl.uniform2f(this.u.star.half, this.half[0], this.half[1]);
    gl.uniform1f(this.u.star.time, time);
    gl.bindVertexArray(this.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, stars.length);

    const cap = particles.count;
    if (cap > 0) {
      if (this.ptData.length < cap * 6) this.ptData = new Float32Array(cap * 6);
      const d = this.ptData;
      const n = particles.fillGpu(d, state.palette);
      if (n > 0) {
        gl.useProgram(this.ptProg);
        gl.uniform2f(this.u.pt.cam, cam.x, cam.y);
        gl.uniform1f(this.u.pt.zoom, zoom);
        gl.uniform2f(this.u.pt.half, this.half[0], this.half[1]);
        gl.uniform1f(this.u.pt.dpr, this.dpr);
        gl.uniform1f(this.u.pt.ptScale, ptScale);
        gl.bindVertexArray(this.ptVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ptBuf);
        gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 6), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, n);
      }
    }
    gl.bindVertexArray(null);
  }
}