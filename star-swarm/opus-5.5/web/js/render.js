// WebGL2 renderer: painted background, territory light, motion-trail accumulation,
// thousands of point-sprite units, star bodies and sparks.
import { COLORS } from './palette.js';
import { ST_ENGAGED, ST_DIVE, ST_INVEST, ST_TRAVEL, ST_FREE } from './sim.js';

const VS_FULL = `#version 300 es
in vec2 a; out vec2 uv;
void main(){ uv = a*0.5+0.5; gl_Position = vec4(a,0.,1.); }`;

const FS_BG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 res; uniform float seed;
float h(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 32768) + uvec2(uint(seed*1000.0)); q = q*1664525u + 1013904223u; q.x += q.y*1664525u; q.y += q.x*1664525u; q ^= q>>16u; q.x += q.y*1664525u; q.y += q.x*1664525u; q ^= q>>16u; return float(q.x ^ q.y) / 4294967295.0; }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<6;i++){ v+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
void main(){
  vec2 p = (uv-0.5)*vec2(res.x/res.y,1.);
  float r = length(p);
  vec3 col = mix(vec3(0.012,0.016,0.035), vec3(0.004,0.005,0.012), smoothstep(0.1,1.0,r));
  float a = fbm(p*2.2+vec2(3.1,1.3));
  float b = fbm(p*3.7-vec2(a*1.6, 2.0) + 7.0);
  float neb = smoothstep(0.45, 0.95, a*0.65 + b*0.55);
  col += neb * mix(vec3(0.05,0.035,0.09), vec3(0.015,0.06,0.08), b) * 0.9;
  float dust = smoothstep(0.55,0.9,fbm(p*9.0+b*2.0));
  col += dust*vec3(0.02,0.022,0.03);
  // tiny distant stars
  vec2 g = uv*res/2.2; vec2 gi = floor(g);
  float s = h(gi);
  if (s > 0.9965) { vec2 f = fract(g)-0.5; float tw = h(gi+3.7); col += vec3(0.55,0.6,0.75)*(0.25+0.6*tw)*smoothstep(0.5,0.0,length(f)); }
  col *= 1.0 - 0.35*smoothstep(0.5, 1.2, r);
  o = vec4(col,1.);
}`;

const FS_COPY = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex; uniform float gain;
void main(){ o = texture(tex, uv)*gain; }`;

// world-space trail texture drawn through the screen camera
const FS_TRAILCOMP = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex; uniform vec2 res; uniform vec4 cam; uniform vec4 world; // world: x0, y0, w, h
void main(){
  vec2 px = uv*res; vec2 ds = vec2((px.x-res.x*0.5)/cam.z, (res.y*0.5-px.y)/cam.z);
  if (cam.w > 0.5) ds = vec2(ds.y, -ds.x);
  vec2 w = cam.xy + ds;
  vec2 t = vec2((w.x-world.x)/world.z, 1.0-(w.y-world.y)/world.w);
  o = (t.x<0.||t.y<0.||t.x>1.||t.y>1.) ? vec4(0.) : texture(tex, t);
}`;

// territory light: soft colour around owned stars
const FS_TERR = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 res; uniform vec4 cam; // cx, cy, zoom, unused
uniform int n; uniform vec4 st[48]; uniform vec4 sc[48];
void main(){
  vec2 px = uv*res; vec2 ds = vec2((px.x-res.x*0.5)/cam.z, (res.y*0.5-px.y)/cam.z);
  if (cam.w > 0.5) ds = vec2(ds.y, -ds.x);
  vec2 w = cam.xy + ds;
  vec3 c = vec3(0.);
  for (int i=0;i<48;i++){ if(i>=n) break;
    vec2 d = w - st[i].xy; float r2 = dot(d,d); float R = st[i].z;
    c += sc[i].rgb * sc[i].a * exp(-r2/(R*R));
  }
  o = vec4(c, 1.);
}`;

const FS_FADE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D prev; uniform vec4 xf; uniform float decay;
void main(){
  vec2 q = (uv-0.5)*xf.x + 0.5 + xf.yz;
  vec4 c = (q.x<0.||q.y<0.||q.x>1.||q.y>1.) ? vec4(0.) : texture(prev, q);
  o = max(c*decay - vec4(0.0015), vec4(0.));
}`;

const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 texel;
void main(){
  vec3 c = vec3(0.);
  c += texture(tex, uv + texel*vec2(-1.,-1.)).rgb; c += texture(tex, uv + texel*vec2(1.,-1.)).rgb;
  c += texture(tex, uv + texel*vec2(-1.,1.)).rgb; c += texture(tex, uv + texel*vec2(1.,1.)).rgb;
  c *= 0.25;
  o = vec4(max(c - vec3(0.06), vec3(0.)), 1.);
}`;
const FS_BLUR = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 dir;
void main(){
  vec3 c = texture(tex, uv).rgb * 0.227027;
  c += texture(tex, uv + dir*1.3846153846).rgb * 0.3162162162; c += texture(tex, uv - dir*1.3846153846).rgb * 0.3162162162;
  c += texture(tex, uv + dir*3.2307692308).rgb * 0.0702702703; c += texture(tex, uv - dir*3.2307692308).rgb * 0.0702702703;
  o = vec4(c, 1.);
}`;
const FS_FINAL = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o; uniform sampler2D scene; uniform sampler2D b1; uniform sampler2D b2; uniform float bloom; uniform float fade;
void main(){
  vec3 c = texture(scene, uv).rgb + (texture(b1, uv).rgb*0.7 + texture(b2, uv).rgb*0.9) * bloom;
  c = vec3(1.) - exp(-c*1.25);
  c = pow(c, vec3(0.95));
  vec2 d = uv - 0.5; c *= 1.0 - dot(d,d)*0.35;
  o = vec4(c*fade, 1.);
}`;

const VS_PTS = `#version 300 es
in vec4 a; // x, y, colour index, flags
uniform vec4 cam; uniform vec2 res; uniform float size; uniform vec3 pal[7];
out vec3 col; out float bright;
void main(){
  vec2 d = a.xy - cam.xy; if (cam.w > 0.5) d = vec2(-d.y, d.x);
  vec2 c = vec2(d.x*cam.z*2./res.x, -d.y*cam.z*2./res.y);
  gl_Position = vec4(c,0.,1.);
  int ci = int(a.z);
  col = pal[ci];
  float f = a.w;
  bright = f;
  gl_PointSize = size * (f > 1.5 ? 1.5 : 1.0) * (f < 0.7 ? 0.85 : 1.0);
}`;
const FS_PTS = `#version 300 es
precision highp float;
in vec3 col; in float bright; out vec4 o; uniform float gain;
void main(){
  vec2 d = gl_PointCoord-0.5; float r = length(d)*2.;
  float core = exp(-r*r*5.0);
  float a = core*gain*clamp(bright,0.,2.);
  vec3 c = mix(col, vec3(1.), core*0.35*(bright>1.5?1.:0.4));
  o = vec4(c*a, a);
}`;

const VS_STAR = `#version 300 es
in vec2 a; // quad corner -1..1
in vec4 s; // x, y, radius, colour index
in vec4 f; // level/maxLevel pulse, glow, flash, rot
uniform vec4 cam; uniform vec2 res; uniform vec3 pal[7];
out vec2 q; out vec3 col; out vec4 ff; out float rad;
void main(){
  float ext = s.z*5.0;
  vec2 w = s.xy + a*ext;
  q = a*5.0; // in units of star radius
  col = pal[int(s.w)]; ff = f; rad = s.z;
  vec2 d = w - cam.xy; if (cam.w > 0.5) d = vec2(-d.y, d.x);
  gl_Position = vec4(d.x*cam.z*2./res.x, -d.y*cam.z*2./res.y, 0., 1.);
}`;
const FS_STAR = `#version 300 es
precision highp float;
in vec2 q; in vec3 col; in vec4 ff; in float rad; out vec4 o;
uniform float time;
void main(){
  float r = length(q);
  float ang = atan(q.y,q.x);
  float glow = ff.y;
  vec3 c = vec3(0.);
  // corona
  float cor = exp(-max(r-0.85,0.)*2.1) * 0.55 * glow;
  float rays = 0.75 + 0.25*sin(ang*7.0 + time*0.35 + ff.w) * sin(ang*3.0 - time*0.21);
  c += col * cor * rays;
  c += col * exp(-r*r*0.18) * 0.12 * glow;
  // body
  float body = smoothstep(1.0, 0.92, r);
  float limb = pow(max(0., 1. - r*r), 0.35);
  vec3 bc = mix(col*0.55, mix(col, vec3(1.), 0.65), limb);
  c = mix(c, bc*(0.35+0.6*glow), body);
  // flash on capture / hits
  c += vec3(1.)*ff.z*exp(-r*r*0.9);
  float a = clamp(max(max(c.r,c.g),c.b),0.,1.);
  o = vec4(c, a);
}`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is required');
    this.gl = gl;
    this.half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.pBg = compile(gl, VS_FULL, FS_BG);
    this.pCopy = compile(gl, VS_FULL, FS_COPY);
    this.pTerr = compile(gl, VS_FULL, FS_TERR);
    this.pFade = compile(gl, VS_FULL, FS_FADE);
    this.pPts = compile(gl, VS_PTS, FS_PTS);
    this.pStar = compile(gl, VS_STAR, FS_STAR);
    this.pBright = compile(gl, VS_FULL, FS_BRIGHT);
    this.pBlur = compile(gl, VS_FULL, FS_BLUR);
    this.pFinal = compile(gl, VS_FULL, FS_FINAL);
    this.pTrailComp = compile(gl, VS_FULL, FS_TRAILCOMP);
    this.world = null;
    this.fade = 1;
    this.full = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.full);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.vaoFull = gl.createVertexArray();
    gl.bindVertexArray(this.vaoFull);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // points
    this.ptsData = new Float32Array(4 * 32768);
    this.ptsBuf = gl.createBuffer();
    this.vaoPts = gl.createVertexArray();
    gl.bindVertexArray(this.vaoPts);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptsBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.ptsData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    // stars (instanced quads)
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.starData = new Float32Array(8 * 128);
    this.starBuf = gl.createBuffer();
    this.vaoStar = gl.createVertexArray();
    gl.bindVertexArray(this.vaoStar);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.starData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    this.pal = new Float32Array(21);
    COLORS.forEach((c, i) => this.pal.set(c, i * 3));
    this.palUnits = new Float32Array(this.pal);
    for (let k = 0; k < 3; k++) this.palUnits[k] *= 0.55; // neutral garrisons sit quietly in the background
    this.w = 0; this.h = 0;
    this.trail = null; this.prevCam = null;
    this.sparks = { n: 0, x: new Float32Array(6000), y: new Float32Array(6000), vx: new Float32Array(6000), vy: new Float32Array(6000), life: new Float32Array(6000), o: new Uint8Array(6000) };
    this.flash = new Float32Array(128);
    this.bgSeed = Math.random() * 10;
  }

  makeTarget(w, h, float) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }

  freeTarget(t) {
    if (!t) return;
    const gl = this.gl;
    gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb);
  }

  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    const gl = this.gl;
    for (const t of [this.bg, this.scene, ...(this.bl || []), ...(this.bl4 || []), ...(this.bl8 || [])]) this.freeTarget(t);
    this.canvas.width = w; this.canvas.height = h;
    this.bg = this.makeTarget(w, h, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bg.fb);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.pBg.p);
    gl.uniform2f(this.pBg.u.res, w, h); gl.uniform1f(this.pBg.u.seed, this.bgSeed);
    gl.bindVertexArray(this.vaoFull); gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (this.world) this.setWorld(this.world.b, true);
    this.scene = this.makeTarget(w, h, this.half);
    const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), w4 = Math.ceil(w / 4), h4 = Math.ceil(h / 4), w8 = Math.ceil(w / 8), h8 = Math.ceil(h / 8);
    this.bl = [this.makeTarget(w2, h2, this.half), this.makeTarget(w2, h2, this.half)];
    this.bl4 = [this.makeTarget(w4, h4, this.half), this.makeTarget(w4, h4, this.half)];
    this.bl8 = [this.makeTarget(w8, h8, this.half), this.makeTarget(w8, h8, this.half)];
    this.prevCam = null;
  }

  // trails live in a texture covering the whole map, so camera moves never smear them
  setWorld(b, force) {
    const pad = 200;
    const x0 = b.x0 - pad, y0 = b.y0 - pad, ww = b.x1 - b.x0 + pad * 2, wh = b.y1 - b.y0 + pad * 2;
    const scale = Math.min(this.w * 1.25 / ww, this.h * 1.25 / wh, 2600 / ww, 2600 / wh);
    const tw = Math.max(64, Math.ceil(ww * scale)), th = Math.max(64, Math.ceil(wh * scale));
    const same = this.world && this.trail && this.trail[0].w === tw && this.trail[0].h === th;
    this.world = { b, x0, y0, ww, wh, scale, tw, th };
    if (same && !force) {
      const gl = this.gl;
      for (const t of this.trail) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return;
    }
    if (!this.w) return;
    if (this.trail) for (const t of this.trail) this.freeTarget(t);
    this.trail = [this.makeTarget(tw, th, this.half), this.makeTarget(tw, th, this.half)];
  }

  // spark particles from simulation fx
  addFx(sim) {
    const S = this.sparks;
    for (let k = 0; k < sim.fxN; k++) {
      const kind = sim.fxK[k];
      if (kind === 0) {
        const m = 2;
        for (let j = 0; j < m; j++) {
          if (S.n >= 6000) break;
          const i = S.n++;
          const a = Math.random() * 6.283, v = 20 + Math.random() * 60;
          S.x[i] = sim.fxX[k]; S.y[i] = sim.fxY[k]; S.vx[i] = Math.cos(a) * v; S.vy[i] = Math.sin(a) * v;
          S.life[i] = 0.35 + Math.random() * 0.45; S.o[i] = sim.fxO[k];
        }
      }
    }
  }

  stepSparks(dt) {
    const S = this.sparks;
    for (let i = 0; i < S.n; i++) {
      S.life[i] -= dt;
      if (S.life[i] <= 0) {
        const j = --S.n;
        S.x[i] = S.x[j]; S.y[i] = S.y[j]; S.vx[i] = S.vx[j]; S.vy[i] = S.vy[j]; S.life[i] = S.life[j]; S.o[i] = S.o[j];
        i--; continue;
      }
      const d = Math.exp(-3 * dt);
      S.vx[i] *= d; S.vy[i] *= d;
      S.x[i] += S.vx[i] * dt; S.y[i] += S.vy[i] * dt;
    }
  }

  draw(sim, cam, alpha, time, opts = {}) {
    const gl = this.gl, w = this.w, h = this.h;
    const u = sim.u;
    // ---- gather points ----
    let n = 0;
    const P = this.ptsData;
    const hi = sim.hi;
    const a1 = alpha, a0 = 1 - alpha;
    for (let i = 0; i < hi; i++) {
      const st = u.st[i];
      if (st === ST_FREE) continue;
      const k = n * 4;
      let x = u.px[i] * a0 + u.x[i] * a1, y = u.py[i] * a0 + u.y[i] * a1;
      if (st === ST_TRAVEL) {
        // a swarm in flight undulates a little (drawing only; the simulation path is straight)
        const vx = u.vx[i], vy = u.vy[i], vl = Math.abs(vx) + Math.abs(vy) + 1e-3;
        const w = Math.sin(time * 4.2 + u.sd[i] * 37.0 + u.lat[i] * 3.0) * 3.2 * Math.min(1, u.age[i] * 0.8);
        x += (-vy / vl) * w; y += (vx / vl) * w;
      }
      P[k] = x;
      P[k + 1] = y;
      P[k + 2] = u.own[i];
      P[k + 3] = st === ST_ENGAGED ? 1.9 : st === ST_TRAVEL ? 1.15 : (st === ST_DIVE || st === ST_INVEST) ? 1.6 : 0.85;
      n++;
    }
    const S = this.sparks;
    for (let i = 0; i < S.n && n < 32768; i++) {
      const k = n * 4;
      P[k] = S.x[i]; P[k + 1] = S.y[i]; P[k + 2] = S.o[i]; P[k + 3] = 0.6 + S.life[i] * 2.5;
      n++;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptsBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, P, 0, n * 4);
    const camv = [cam.x, cam.y, cam.zoom, cam.rot ? 1 : 0];
    const dpr = opts.dpr || 1;

    // ---- trails (ping-pong with camera reprojection) ----
    const [A, Bt] = this.trail;
    gl.bindFramebuffer(gl.FRAMEBUFFER, Bt.fb);
    gl.viewport(0, 0, Bt.w, Bt.h);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pFade.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex);
    gl.uniform1i(this.pFade.u.prev, 0);
    gl.uniform4f(this.pFade.u.xf, 1, 0, 0, 0);
    gl.uniform1f(this.pFade.u.decay, opts.trailDecay ?? 0.86);
    gl.bindVertexArray(this.vaoFull);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.prevCam = { x: cam.x, y: cam.y, zoom: cam.zoom };
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const W0 = this.world;
    gl.useProgram(this.pPts.p);
    gl.uniform4f(this.pPts.u.cam, W0.x0 + W0.ww / 2, W0.y0 + W0.wh / 2, W0.scale, 0); gl.uniform2f(this.pPts.u.res, Bt.w, Bt.h);
    gl.uniform3fv(this.pPts.u.pal, this.palUnits);
    const ps = Math.max(2.2, Math.min(6, 3.4 * cam.zoom)) * dpr;
    gl.uniform1f(this.pPts.u.size, Math.max(1.5, ps * 2.4 * W0.scale / cam.zoom)); gl.uniform1f(this.pPts.u.gain, 0.16);
    gl.bindVertexArray(this.vaoPts);
    gl.drawArrays(gl.POINTS, 0, n);
    this.trail = [Bt, A];

    // ---- main (into the HDR scene target) ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pCopy.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bg.tex);
    gl.uniform1i(this.pCopy.u.tex, 0); gl.uniform1f(this.pCopy.u.gain, 1);
    gl.bindVertexArray(this.vaoFull);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    // territory
    const stars = sim.stars;
    const terr = this.terr || (this.terr = new Float32Array(48 * 4)), terc = this.terc || (this.terc = new Float32Array(48 * 4));
    let tn = 0;
    for (const s of stars) {
      if (tn >= 48) break;
      const o = s.owner;
      const c = COLORS[o];
      terr[tn * 4] = s.x; terr[tn * 4 + 1] = s.y; terr[tn * 4 + 2] = o ? 150 + 45 * s.level : 80;
      terc[tn * 4] = c[0]; terc[tn * 4 + 1] = c[1]; terc[tn * 4 + 2] = c[2]; terc[tn * 4 + 3] = o ? 0.085 : 0.02;
      tn++;
    }
    gl.useProgram(this.pTerr.p);
    gl.uniform2f(this.pTerr.u.res, w, h); gl.uniform4fv(this.pTerr.u.cam, camv);
    gl.uniform1i(this.pTerr.u.n, tn); gl.uniform4fv(this.pTerr.u.st, terr); gl.uniform4fv(this.pTerr.u.sc, terc);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // trails
    gl.useProgram(this.pTrailComp.p);
    gl.bindTexture(gl.TEXTURE_2D, this.trail[0].tex);
    gl.uniform1i(this.pTrailComp.u.tex, 0);
    gl.uniform2f(this.pTrailComp.u.res, w, h); gl.uniform4fv(this.pTrailComp.u.cam, camv);
    gl.uniform4f(this.pTrailComp.u.world, W0.x0, W0.y0, W0.ww, W0.wh);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // stars
    const SD = this.starData;
    let sn = 0;
    for (const s of stars) {
      const k = sn * 8;
      this.flash[s.id] = Math.max(0, this.flash[s.id] - 0.03);
      SD[k] = s.x; SD[k + 1] = s.y; SD[k + 2] = s.cr * (0.78 + 0.04 * Math.sin(time * 1.3 + s.id));
      SD[k + 3] = s.owner;
      SD[k + 4] = s.level / s.maxLevel; SD[k + 5] = s.owner ? 0.75 + 0.15 * s.level : 0.22;
      SD[k + 6] = this.flash[s.id]; SD[k + 7] = s.id * 1.7;
      sn++;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, SD, 0, sn * 8);
    gl.useProgram(this.pStar.p);
    gl.uniform4fv(this.pStar.u.cam, camv); gl.uniform2f(this.pStar.u.res, w, h);
    gl.uniform3fv(this.pStar.u.pal, this.pal); gl.uniform1f(this.pStar.u.time, time);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vaoStar);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sn);
    // units, crisp
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.pPts.p);
    gl.uniform4fv(this.pPts.u.cam, camv); gl.uniform2f(this.pPts.u.res, w, h);
    gl.uniform3fv(this.pPts.u.pal, this.palUnits);
    gl.uniform1f(this.pPts.u.size, ps * 1.7); gl.uniform1f(this.pPts.u.gain, 1.1);
    gl.bindVertexArray(this.vaoPts);
    gl.drawArrays(gl.POINTS, 0, n);
    // ---- bloom ----
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vaoFull);
    const pass = (prog, src, dst, setup) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(prog.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform1i(prog.u.tex, 0);
      setup && setup(prog); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(this.pBright, this.scene, this.bl[0], (pr) => gl.uniform2f(pr.u.texel, 1 / w, 1 / h));
    pass(this.pBlur, this.bl[0], this.bl[1], (pr) => gl.uniform2f(pr.u.dir, 1 / this.bl[0].w, 0));
    pass(this.pBlur, this.bl[1], this.bl[0], (pr) => gl.uniform2f(pr.u.dir, 0, 1 / this.bl[0].h));
    pass(this.pBright, this.bl[0], this.bl4[0], (pr) => gl.uniform2f(pr.u.texel, 0.5 / this.bl[0].w, 0.5 / this.bl[0].h));
    pass(this.pBlur, this.bl4[0], this.bl4[1], (pr) => gl.uniform2f(pr.u.dir, 1 / this.bl4[0].w, 0));
    pass(this.pBlur, this.bl4[1], this.bl4[0], (pr) => gl.uniform2f(pr.u.dir, 0, 1 / this.bl4[0].h));
    pass(this.pBright, this.bl4[0], this.bl8[0], (pr) => gl.uniform2f(pr.u.texel, 0.5 / this.bl4[0].w, 0.5 / this.bl4[0].h));
    pass(this.pBlur, this.bl8[0], this.bl8[1], (pr) => gl.uniform2f(pr.u.dir, 1.5 / this.bl8[0].w, 0));
    pass(this.pBlur, this.bl8[1], this.bl8[0], (pr) => gl.uniform2f(pr.u.dir, 0, 1.5 / this.bl8[0].h));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.useProgram(this.pFinal.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene.tex); gl.uniform1i(this.pFinal.u.scene, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bl4[0].tex); gl.uniform1i(this.pFinal.u.b1, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.bl8[0].tex); gl.uniform1i(this.pFinal.u.b2, 2);
    gl.uniform1f(this.pFinal.u.bloom, opts.bloom ?? 1.0); gl.uniform1f(this.pFinal.u.fade, this.fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
    return n;
  }
}
