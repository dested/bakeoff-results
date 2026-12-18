// The GPU side: textures, passes, and the species' temperaments.
import * as S from './shaders.js';

export const AGENT_W = 2048;          // state texture width (a multiple of 4: species = x & 3)
export const MAX_ROWS = 4096;         // 8.4 million (with ?agents=)
export const MAX_BRUSH = 8;
export const MAX_FLASH = 24;

export const SPECIES = [
  // Gold veins: slow and patient, builds thick transport networks. Flees cyan.
  { name: 'veins', col: [1.0, 0.50, 0.07], hot: [1.0, 0.86, 0.48],
    W: [1.0, -1.3, -0.7, 0.2], P0: [13, 0.42, 0.46, 0.95], P1: [12, 0.35, 0.0, 0.08],
    crowd: 3.6, decay: 0.955, diffuse: 0.45, mean: 0.42, erode: 0.05 },
  // Cyan streams: fast, far-sighted rivers that hunt the gold.
  { name: 'streams', col: [0.01, 0.74, 0.80], hot: [0.55, 1.0, 0.97],
    W: [0.22, 1.0, -1.3, -0.8], P0: [34, 0.34, 0.20, 2.5], P1: [10, 0.6, 0.0, 0.03],
    crowd: 2.6, decay: 0.89, diffuse: 0.35, mean: 0.30, erode: 0.07 },
  // Magenta cells: jittery, short-sighted, curdles into pulsing foam. Hunts cyan.
  { name: 'cells', col: [1.0, 0.035, 0.36], hot: [1.0, 0.55, 0.76],
    W: [-0.7, 0.25, 1.0, -1.3], P0: [8, 1.15, 0.95, 0.85], P1: [7, 0.2, 0.0, 0.25],
    crowd: 3.0, decay: 0.925, diffuse: 0.6, mean: 0.32, erode: 0.06 },
  // Violet whorls: every one leans the same way, so they spin. Hunts magenta.
  { name: 'whorls', col: [0.22, 0.13, 1.0], hot: [0.62, 0.62, 1.0],
    W: [-1.3, -0.7, 0.25, 1.0], P0: [24, 0.55, 0.32, 1.7], P1: [12, 0.4, 0.06, 0.05],
    crowd: 2.2, decay: 0.92, diffuse: 0.4, mean: 0.28, erode: 0.03 },
];

export class Sim {
  constructor(canvas, maxRows) {
    const gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This GPU cannot render to float textures.');
    this.gl = gl;
    this.canvas = canvas;
    // state textures are allocated once, in whole bands of 512 rows
    this.maxRows = Math.min(MAX_ROWS, Math.max(2048, Math.ceil(maxRows / 512) * 512));
    this.rows = maxRows;
    this.frame = 1;
    this.time = 0;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.prog = {
      far: this.program(S.FULL_VS, S.FAR_FS),
      blur: this.program(S.FULL_VS, S.BLUR_FS),
      scent: this.program(S.FULL_VS, S.SCENT_FS),
      agent: this.program(S.FULL_VS, S.AGENT_FS),
      diffuse: this.program(S.FULL_VS, S.DIFFUSE_FS),
      deposit: this.program(S.DEPOSIT_VS, S.DEPOSIT_FS),
      field: this.program(S.FULL_VS, S.FIELD_FS),
      stats: this.program(S.FULL_VS, S.STATS_FS),
      compose: this.program(S.FULL_VS, S.COMPOSE_FS),
      glint: this.program(S.GLINT_VS, S.GLINT_FS),
      down: this.program(S.FULL_VS, S.DOWN_FS),
      up: this.program(S.FULL_VS, S.UP_FS),
      final: this.program(S.FULL_VS, S.FINAL_FS),
    };

    this.segBuf = new Float32Array(MAX_BRUSH * 4);
    this.brushBuf = new Float32Array(MAX_BRUSH * 4);
    this.brushN = 0;
    this.flashSeg = new Float32Array(MAX_FLASH * 4);
    this.flash = new Float32Array(MAX_FLASH * 4);
    this.flashN = 0;
    this.drop = [0, 0, 0, 0];
    this.expo = new Float32Array([1.6, 1.8, 1.5, 2.0]);
    // long range: row = who is smelling, column = whose trail (positive repels).
    // Each hunts the one before it: cyan > gold, magenta > cyan, violet > magenta, gold > violet.
    this.rivalry = new Float32Array([
      -0.8, 4.0, 3.0, 0.4,
       0.4, -0.8, 4.0, 3.0,
       3.0, 0.4, -0.8, 4.0,
       4.0, 3.0, 0.4, -0.8,
    ]);

    // statistics come back asynchronously so the pipeline never stalls
    this.cellsX = 32; this.cellsY = 18;
    this.statsData = new Float32Array(this.cellsX * this.cellsY * 4);
    this.stats = { mean: [0, 0, 0, 0], cx: [0.5, 0.5, 0.5, 0.5], alive: 4, grid: this.statsData, ready: false };
    this.statsTex = this.texture(this.cellsX, this.cellsY, gl.RGBA16F, gl.NEAREST, gl.CLAMP_TO_EDGE);
    this.statsFbo = this.fbo(this.statsTex);
    this.pbo = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, this.statsData.byteLength, gl.STREAM_READ);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.fence = null;

    this.state = [0, 1].map(() => this.texture(AGENT_W, this.maxRows, gl.RGBA32F, gl.NEAREST, gl.CLAMP_TO_EDGE));
    this.stateFbo = this.state.map(t => this.fbo(t));
    this.si = 0;
    this.seedAgents();
  }

  get agents() { return this.rows * AGENT_W; }

  program(vs, fs) {
    const gl = this.gl;
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  texture(w, h, fmt, filter, wrap, mips) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    const levels = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    t.w = w; t.h = h;
    return t;
  }

  fbo(tex) {
    const gl = this.gl;
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    f.w = tex.w; f.h = tex.h;
    return f;
  }

  resize(cw, ch) {
    const gl = this.gl;
    this.canvas.width = cw; this.canvas.height = ch;
    // the trail grid follows the window, capped around 1080p's pixel count
    const k = Math.min(1, Math.sqrt((1920 * 1080) / (cw * ch)));
    const tw = Math.max(64, Math.round(cw * k)), th = Math.max(64, Math.round(ch * k));
    this.cw = cw; this.ch = ch;
    const same = tw === this.tw && th === this.th;
    this.tw = tw; this.th = th;
    this.scale = Math.sqrt((tw * th) / (1920 * 1080));
    this.scale = Math.max(0.6, this.scale);
    for (const t of [this.scene, ...(this.bloom || [])]) if (t) gl.deleteTexture(t.tex || t);
    this.scene = this.texture(cw, ch, gl.RGBA16F, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.sceneFbo = this.fbo(this.scene);
    this.bloom = [];
    let w = cw, h = ch;
    for (let i = 0; i < 6; i++) {
      w = Math.max(2, w >> 1); h = Math.max(2, h >> 1);
      const tex = this.texture(w, h, gl.RGBA16F, gl.LINEAR, gl.CLAMP_TO_EDGE);
      this.bloom.push({ tex, fbo: this.fbo(tex), w, h });
    }
    if (same) return;
    for (const t of [...(this.trail || []), ...(this.field || []), this.scent]) if (t) gl.deleteTexture(t);
    this.scent = this.texture(tw, th, gl.RGBA16F, gl.LINEAR, gl.REPEAT);
    this.scentFbo = this.fbo(this.scent);
    if (this.far) gl.deleteTexture(this.far);
    this.far = this.texture(Math.ceil(tw / 8), Math.ceil(th / 8), gl.RGBA16F, gl.LINEAR, gl.REPEAT);
    this.farFbo = this.fbo(this.far);
    if (this.farTmp) gl.deleteTexture(this.farTmp);
    this.farTmp = this.texture(this.far.w, this.far.h, gl.RGBA16F, gl.LINEAR, gl.REPEAT);
    this.farTmpFbo = this.fbo(this.farTmp);
    this.trail = [0, 1].map(() => this.texture(tw, th, gl.RGBA16F, gl.LINEAR, gl.REPEAT));
    this.trailFbo = this.trail.map(t => this.fbo(t));
    this.fw = tw >> 1; this.fh = th >> 1;
    this.field = [0, 1].map(() => this.texture(this.fw, this.fh, gl.RGBA16F, gl.LINEAR, gl.REPEAT, true));
    this.fieldFbo = this.field.map(t => this.fbo(t));
    for (const t of this.field) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
    this.ti = 0; this.fi = 0;
  }

  // Opening composition: a handful of colonies per species, each thrown as a ring of spores.
  // Everything after this first instant is the agents' own doing.
  seedAgents() {
    const gl = this.gl;
    const BAND = 512;
    const data = new Float32Array(AGENT_W * BAND * 4);
    const aspect = Math.max(0.4, innerWidth / innerHeight);
    const colonies = [
      // x, y (0..1), radius (in heights), species
      [0.50, 0.50, 0.33, 0], [0.09, 0.84, 0.15, 0], [0.91, 0.14, 0.16, 0],
      [0.83, 0.70, 0.24, 1], [0.17, 0.24, 0.23, 1],
      [0.20, 0.64, 0.19, 2], [0.76, 0.27, 0.19, 2], [0.55, 0.97, 0.14, 2],
      [0.39, 0.09, 0.19, 3], [0.64, 0.86, 0.17, 3], [0.96, 0.46, 0.17, 3],
    ];
    const by = [0, 1, 2, 3].map(s => colonies.filter(c => c[3] === s));
    const area = by.map(l => l.reduce((a, c) => a + c[2] * c[2], 0));
    for (let i = 0; i < AGENT_W * BAND; i++) {
      const sp = i & 3;
      let pick = Math.random() * area[sp], c = by[sp][0];
      for (const k of by[sp]) { c = k; pick -= k[2] * k[2]; if (pick <= 0) break; }
      const th = Math.random() * Math.PI * 2;
      const r = c[2] * (Math.random() < 0.3 ? 0.9 + Math.random() * 0.14 : Math.sqrt(Math.random()) * 0.98);
      const x = c[0] + Math.cos(th) * r / aspect, y = c[1] + Math.sin(th) * r;
      data[i * 4] = x - Math.floor(x);
      data[i * 4 + 1] = y - Math.floor(y);
      // heading: tangent-ish for a spiralling start
      data[i * 4 + 2] = th + (sp === 1 ? 1.9 : sp === 3 ? 1.3 : sp === 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.6;
    }
    gl.activeTexture(gl.TEXTURE7);
    for (const t of this.state) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (let row = 0; row < this.maxRows; row += BAND) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, AGENT_W, BAND, gl.RGBA, gl.FLOAT, data);
      }
    }
  }

  use(name, fbo, w, h) {
    const gl = this.gl;
    const pr = this.prog[name];
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    return pr.u;
  }

  bind(loc, unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  brushes(u) {
    const gl = this.gl;
    gl.uniform1i(u.uBrushN, this.brushN);
    if (this.brushN) {
      gl.uniform4fv(u.uSeg, this.segBuf);
      gl.uniform4fv(u.uBrush, this.brushBuf);
    }
  }

  step() {
    const gl = this.gl;
    this.frame++;
    this.time += 1 / 60;
    const t = this.time;
    gl.disable(gl.BLEND);

    // long-range smell
    let u = this.use('far', this.farFbo, this.far.w, this.far.h);
    this.bind(u.uTrail, 0, this.trail[this.ti]);
    gl.uniform2f(u.uRes, this.tw, this.th);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    for (const [src, dst, dx, dy] of [[this.far, this.farTmpFbo, 1, 0], [this.farTmp, this.farFbo, 0, 1]]) {
      u = this.use('blur', dst, this.far.w, this.far.h);
      this.bind(u.uTex, 0, src);
      gl.uniform2f(u.uSize, this.far.w, this.far.h);
      gl.uniform2f(u.uStep, dx * 1.5 / this.far.w, dy * 1.5 / this.far.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // what every spot smells like to each species
    u = this.use('scent', this.scentFbo, this.tw, this.th);
    this.bind(u.uTrail, 0, this.trail[this.ti]);
    this.bind(u.uField, 1, this.field[this.fi]);
    this.bind(u.uFar, 2, this.far);
    gl.uniform2f(u.uRes, this.tw, this.th);
    gl.uniform4fv(u.uW, SPECIES.flatMap(s => s.W));
    gl.uniform4fv(u.uR, this.rivalry);
    gl.uniform4fv(u.uCrowd, SPECIES.map(s => s.crowd));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // agents
    u = this.use('agent', this.stateFbo[1 - this.si], AGENT_W, this.rows);
    this.bind(u.uState, 0, this.state[this.si]);
    this.bind(u.uTrail, 1, this.trail[this.ti]);
    this.bind(u.uField, 2, this.field[this.fi]);
    this.bind(u.uScent, 3, this.scent);
    gl.uniform2f(u.uRes, this.tw, this.th);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uScale, this.scale);
    gl.uniform1f(u.uRespawn, 0.0012);
    gl.uniform1ui(u.uFrame, this.frame);
    const P0 = [], P1 = [];
    SPECIES.forEach((s, i) => {
      // slow seasons: each temperament drifts, so the dish never finds a final shape
      const a = Math.sin(t * 0.047 + i * 1.9), b = Math.sin(t * 0.031 + i * 3.3);
      P0.push(s.P0[0] * (1 + 0.28 * a), s.P0[1] * (1 + 0.18 * b), s.P0[2], s.P0[3] * (1 + 0.1 * b));
      P1.push(s.P1[0] * (1 + 0.4 * b), s.P1[1], s.P1[2] * (i === 3 ? (Math.sin(t * 0.021) > -0.6 ? 1 : -1) : 1), s.P1[3]);
    });
    gl.uniform4fv(u.uP0, P0);
    gl.uniform4fv(u.uP1, P1);
    gl.uniform4fv(u.uCrowd, SPECIES.map(s => s.crowd));
    this.brushes(u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.si ^= 1;

    // trails spread and fade
    u = this.use('diffuse', this.trailFbo[1 - this.ti], this.tw, this.th);
    this.bind(u.uTrail, 0, this.trail[this.ti]);
    gl.uniform2f(u.uRes, this.tw, this.th);
    gl.uniform4fv(u.uDecay, SPECIES.map(s => s.decay));
    gl.uniform4fv(u.uDiffuse, SPECIES.map(s => s.diffuse));
    gl.uniform4fv(u.uErode, SPECIES.map(s => s.erode));
    this.brushes(u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // deposit: scaled so the picture does not depend on how many agents there are
    u = this.use('deposit', this.trailFbo[1 - this.ti], this.tw, this.th);
    this.bind(u.uState, 0, this.state[this.si]);
    const perSpecies = this.agents / 4;
    gl.uniform4fv(u.uDeposit, SPECIES.map(s => s.mean * (1 - s.decay) * this.tw * this.th / perSpecies));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, this.agents);
    gl.disable(gl.BLEND);
    this.ti ^= 1;

    // food, membranes, pulses
    u = this.use('field', this.fieldFbo[1 - this.fi], this.fw, this.fh);
    this.bind(u.uField, 0, this.field[this.fi]);
    this.bind(u.uTrail, 1, this.trail[this.ti]);
    gl.uniform2f(u.uRes, this.fw, this.fh);
    gl.uniform1f(u.uTrailPx, this.tw / this.fw);
    gl.uniform1ui(u.uFrame, this.frame);
    gl.uniform4fv(u.uExpo, this.expo);
    gl.uniform4fv(u.uDrop, this.drop);
    this.brushes(u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.fi ^= 1;
    this.drop = [0, 0, 0, 0];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.field[this.fi]);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  render(fade) {
    const gl = this.gl;
    let u = this.use('compose', this.sceneFbo, this.cw, this.ch);
    this.bind(u.uTrail, 0, this.trail[this.ti]);
    this.bind(u.uField, 1, this.field[this.fi]);
    gl.uniform2f(u.uSize, this.cw, this.ch);
    gl.uniform2f(u.uRes, this.tw, this.th);
    gl.uniform4fv(u.uExpo, this.expo);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform3fv(u.uCol, SPECIES.flatMap(s => s.col));
    gl.uniform3fv(u.uHot, SPECIES.flatMap(s => s.hot));
    gl.uniform1i(u.uFlashN, this.flashN);
    if (this.flashN) {
      gl.uniform4fv(u.uFlashSeg, this.flashSeg);
      gl.uniform4fv(u.uFlash, this.flash);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // glints: real agents, drawn as sparks, so the movement itself is visible
    u = this.use('glint', this.sceneFbo, this.cw, this.ch);
    this.bind(u.uState, 0, this.state[this.si]);
    // as many sparks per pixel on a phone as on a desktop
    const count = Math.max(2000, Math.round(26000 * Math.min(1, (this.cw * this.ch) / (1920 * 1080))));
    const stride = Math.max(4, Math.floor(this.agents / count / 4) * 4);
    gl.uniform1i(u.uStride, stride);
    gl.uniform3fv(u.uHot, SPECIES.flatMap(s => s.hot));
    gl.uniform1f(u.uPt, Math.max(1.6, 2.2 * this.ch / 1080));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, Math.min(count, Math.floor(this.agents / stride)));
    gl.disable(gl.BLEND);

    // bloom
    let src = this.scene;
    for (let i = 0; i < this.bloom.length; i++) {
      const b = this.bloom[i];
      u = this.use('down', b.fbo, b.w, b.h);
      this.bind(u.uTex, 0, src);
      gl.uniform2f(u.uTexel, 0.5 / b.w, 0.5 / b.h);
      gl.uniform2f(u.uSize, b.w, b.h);
      gl.uniform1f(u.uThresh, i === 0 ? 0.28 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = b.tex;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bloom.length - 2; i >= 0; i--) {
      const b = this.bloom[i], s = this.bloom[i + 1];
      u = this.use('up', b.fbo, b.w, b.h);
      this.bind(u.uTex, 0, s.tex);
      gl.uniform2f(u.uTexel, 1 / s.w, 1 / s.h);
      gl.uniform2f(u.uSize, b.w, b.h);
      gl.uniform1f(u.uGain, 0.78);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);

    u = this.use('final', null, this.cw, this.ch);
    this.bind(u.uScene, 0, this.scene);
    this.bind(u.uBloom, 1, this.bloom[0].tex);
    gl.uniform2f(u.uSize, this.cw, this.ch);
    gl.uniform1f(u.uFade, fade);
    gl.uniform1f(u.uTime, this.time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  requestStats() {
    const gl = this.gl;
    if (this.fence) return;
    const u = this.use('stats', this.statsFbo, this.cellsX, this.cellsY);
    this.bind(u.uTrail, 0, this.trail[this.ti]);
    gl.uniform2f(u.uCells, this.cellsX, this.cellsY);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.readPixels(0, 0, this.cellsX, this.cellsY, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  pollStats() {
    const gl = this.gl;
    if (!this.fence) return false;
    const r = gl.clientWaitSync(this.fence, 0, 0);
    if (r === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(this.fence);
    this.fence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.statsData);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const n = this.cellsX * this.cellsY;
    const mean = [0, 0, 0, 0], cx = [0, 0, 0, 0], sq = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const x = ((i % this.cellsX) + 0.5) / this.cellsX;
      for (let k = 0; k < 4; k++) {
        const v = this.statsData[i * 4 + k] || 0;
        mean[k] += v; cx[k] += v * x; sq[k] += v * v;
      }
    }
    let alive = 0;
    for (let k = 0; k < 4; k++) {
      cx[k] = mean[k] > 0 ? cx[k] / mean[k] : 0.5;
      // typical density where this species actually lives (weighted towards its structures)
      const where = mean[k] > 1e-6 ? sq[k] / mean[k] : 0;
      mean[k] /= n;
      if (mean[k] > 0.004) alive++;
      if (where > 0.02 && this.frame > 60) {
        // auto exposure: never black, never blown out
        const target = [1.45, 1.2, 1.4, 1.4][k] / Math.max(where, 0.12);
        this.expo[k] += (Math.min(9, Math.max(0.5, target)) - this.expo[k]) * 0.08;
      }
    }
    this.stats = { mean, cx, alive, grid: this.statsData, ready: true };
    return true;
  }
}
