import {
  VS_QUAD, FS_INIT, FS_UPDATE, FS_TRAIL, FS_TRAILDRAW,
  VS_POINTS, FS_DEPOSIT, FS_AGENT, FS_DOWN, FS_COMP,
} from './shaders.js';
import { clamp, mulberry32 } from './util.js';

export const WORLD_W = 1920;
export const WORLD_H = 1080;

const AGENT_TEX = 1024;

const DEPOSIT = { r: 1.4, g: 1.3, b: 0.9, ero: 1.6 };

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('shader compile failed: ' + log);
  }
  return s;
}

function program(gl, vsSrc, fsSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error('program link failed: ' + log);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    const name = info.name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

function makeTex(gl, w, h, internal, format, type, filter, wrap) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}

function makeFbo(gl, texs) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  texs.forEach((t, i) => {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
  });
  if (texs.length > 1) {
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (st !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('framebuffer incomplete: 0x' + st.toString(16));
  }
  return f;
}

export class SlimeSim {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.film = !!opts.film;
    this.trailW = clamp(Math.round(opts.trailW || 1280), 160, 1920);
    this.trailH = Math.max(90, Math.round((this.trailW * WORLD_H) / WORLD_W / 2) * 2);
    const want = opts.agents ? Math.round(Math.sqrt(opts.agents)) : AGENT_TEX;
    this.active = clamp(want, 128, AGENT_TEX);
    this.maxActive = AGENT_TEX;
    this.cur = 0;
    this.simTime = 0;
    this.presTime = 0;
    this.pending = { food: [], cuts: [], warp: null, stir: null };
    this.rng = mulberry32(opts.seed !== undefined ? opts.seed >>> 0 : (Date.now() & 0xffffffff));
    this.fpsEma = 60;
    this.slowFrames = 0;
    this.fastFrames = 0;
    this.onFrame = null;
    this.lastT = 0;
    this._raf = 0;
    this.pointMax = 64;
  }

  agentCount() {
    return this.active * this.active;
  }

  init() {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL2 is not available in this browser');
    this.gl = gl;
    if (!gl.getExtension('EXT_color_buffer_float')) {
      throw new Error('float render targets are unavailable (EXT_color_buffer_float missing)');
    }
    const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
    if (range && range[1]) this.pointMax = range[1];

    this.progInit = program(gl, VS_QUAD, FS_INIT);
    this.progUpdate = program(gl, VS_QUAD, FS_UPDATE);
    this.progTrail = program(gl, VS_QUAD, FS_TRAIL);
    this.progTrailDraw = program(gl, VS_QUAD, FS_TRAILDRAW);
    this.progDeposit = program(gl, VS_POINTS, FS_DEPOSIT);
    this.progAgent = program(gl, VS_POINTS, FS_AGENT);
    this.progDown = program(gl, VS_QUAD, FS_DOWN);
    this.progComp = program(gl, VS_QUAD, FS_COMP);

    this.quadVao = gl.createVertexArray();
    gl.bindVertexArray(this.quadVao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.pointsVao = gl.createVertexArray();
    this.vb = vb;

    const TW = this.trailW;
    const TH = this.trailH;
    this.trailTex = [
      makeTex(gl, TW, TH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.REPEAT),
      makeTex(gl, TW, TH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.REPEAT),
    ];
    this.trailFbo = this.trailTex.map((t) => makeFbo(gl, [t]));
    this.statePos = [
      makeTex(gl, AGENT_TEX, AGENT_TEX, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE),
      makeTex(gl, AGENT_TEX, AGENT_TEX, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE),
    ];
    this.stateMeta = [
      makeTex(gl, AGENT_TEX, AGENT_TEX, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE),
      makeTex(gl, AGENT_TEX, AGENT_TEX, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE),
    ];
    this.stateFbo = [0, 1].map((i) => makeFbo(gl, [this.statePos[i], this.stateMeta[i]]));

    this.resize();
    this._initAgents();
    this._initWarm();
  }

  _initAgents() {
    const gl = this.gl;
    const j = () => (this.rng() - 0.5) * 0.06;
    const colonies = new Float32Array([
      (0.30 + j()) * WORLD_W, (0.34 + j()) * WORLD_H,
      (0.70 + j()) * WORLD_W, (0.30 + j()) * WORLD_H,
      (0.52 + j()) * WORLD_W, (0.70 + j()) * WORLD_H,
    ]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stateFbo[0]);
    gl.viewport(0, 0, AGENT_TEX, AGENT_TEX);
    gl.disable(gl.BLEND);
    gl.useProgram(this.progInit.p);
    gl.uniform2f(this.progInit.u.uWorld, WORLD_W, WORLD_H);
    gl.uniform2fv(this.progInit.u.uColonies, colonies);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    this.cur = 0;
  }

  _initWarm() {
    const steps = this.opts.warm !== undefined ? Math.max(0, Math.round(this.opts.warm)) : 620;
    this._warm = {
      steps,
      s: 0,
      t0: performance.now(),
      capMs: this.opts.warmMs !== undefined ? this.opts.warmMs : 6000,
      budgetMs: 10,
      feeds: [
        { s: 150, c: 0 },
        { s: 330, c: 1 },
        { s: 500, c: 2 },
      ],
      colony: [
        [0.30 * WORLD_W, 0.34 * WORLD_H],
        [0.70 * WORLD_W, 0.30 * WORLD_H],
        [0.52 * WORLD_W, 0.70 * WORLD_H],
      ],
      done: steps <= 0,
    };
  }

  _warmTick() {
    const w = this._warm;
    if (w.done) return;
    const tFrame = performance.now();
    while (w.s < w.steps) {
      const now = performance.now();
      if (now - tFrame >= w.budgetMs || now - w.t0 >= w.capMs) break;
      for (const f of w.feeds) {
        if (f.s === w.s) {
          const [cx, cy] = w.colony[f.c];
          this.feedAt(cx + (this.rng() - 0.5) * 160, cy + (this.rng() - 0.5) * 160, 80, 1.2);
        }
      }
      if (w.s === 540) {
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          this.cutAt(WORLD_W * (0.30 + 0.40 * t), WORLD_H * (0.52 + 0.10 * Math.sin(t * 5.0)), 42);
        }
      }
      this._sim(1 / 60);
      w.s++;
    }
    if (w.s >= w.steps || performance.now() - w.t0 >= w.capMs) w.done = true;
  }

  resize() {
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = Math.max(2, Math.round((this.canvas.clientWidth || window.innerWidth) * dpr));
    let h = Math.max(2, Math.round((this.canvas.clientHeight || window.innerHeight) * dpr));
    const maxPx = 3.6e6;
    if (w * h > maxPx) {
      const f = Math.sqrt(maxPx / (w * h));
      w = Math.round(w * f);
      h = Math.round(h * f);
    }
    this.canvas.width = w;
    this.canvas.height = h;
    this.cw = w;
    this.ch = h;
    if (this.sceneTex) {
      this.sceneTex.forEach((t) => gl.deleteTexture(t));
      this.b1Tex.forEach((t) => gl.deleteTexture(t));
      this.b2Tex.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(this.sceneFbo);
      gl.deleteFramebuffer(this.b1Fbo);
      gl.deleteFramebuffer(this.b2Fbo);
    }
    const bw = Math.max(2, Math.ceil(w / 2));
    const bh = Math.max(2, Math.ceil(h / 2));
    const qw = Math.max(2, Math.ceil(w / 4));
    const qh = Math.max(2, Math.ceil(h / 4));
    this.bw = bw; this.bh = bh; this.qw = qw; this.qh = qh;
    this.sceneTex = makeTex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.sceneFbo = makeFbo(gl, [this.sceneTex]);
    this.b1Tex = makeTex(gl, bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.b1Fbo = makeFbo(gl, [this.b1Tex]);
    this.b2Tex = makeTex(gl, qw, qh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.b2Fbo = makeFbo(gl, [this.b2Tex]);
  }

  feedAt(x, y, r, s) {
    const a = this.pending.food;
    a.push({ x, y, r, s });
    if (a.length > 12) a.splice(0, a.length - 12);
  }

  cutAt(x, y, r) {
    const a = this.pending.cuts;
    a.push({ x, y, r });
    if (a.length > 12) a.splice(0, a.length - 12);
  }

  seedAt(x, y, species, frac) {
    this.pending.warp = {
      x, y, species, frac,
      salt: this.rng() * 100,
      spread: 30 + this.rng() * 22,
    };
  }

  stirAt(x, y, r, s) {
    this.pending.stir = { x, y, r, s, salt: this.rng() * 100 };
  }

  _bindTex(unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    return unit;
  }

  _sim(dt) {
    const gl = this.gl;
    const TW = this.trailW;
    const TH = this.trailH;
    const cur = this.cur;
    const nxt = 1 - cur;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.trailFbo[nxt]);
    gl.viewport(0, 0, TW, TH);
    gl.disable(gl.BLEND);
    gl.useProgram(this.progTrail.p);
    gl.uniform1i(this.progTrail.u.uTrail, this._bindTex(0, this.trailTex[cur]));
    gl.uniform2f(this.progTrail.u.uTexel, 1 / TW, 1 / TH);
    gl.uniform2f(this.progTrail.u.uWorld, WORLD_W, WORLD_H);
    gl.uniform1f(this.progTrail.u.uDt, dt);
    const food = this.pending.food.slice(-8);
    gl.uniform1i(this.progTrail.u.uFoodN, food.length);
    if (food.length) {
      const arr = new Float32Array(32);
      food.forEach((f, i) => {
        arr[i * 4] = f.x; arr[i * 4 + 1] = f.y; arr[i * 4 + 2] = f.r; arr[i * 4 + 3] = f.s;
      });
      gl.uniform4fv(this.progTrail.u.uFood, arr);
    }
    const cuts = this.pending.cuts.slice(-8);
    gl.uniform1i(this.progTrail.u.uCutN, cuts.length);
    if (cuts.length) {
      const arr = new Float32Array(32);
      cuts.forEach((k, i) => {
        arr[i * 4] = k.x; arr[i * 4 + 1] = k.y; arr[i * 4 + 2] = k.r; arr[i * 4 + 3] = 0;
      });
      gl.uniform4fv(this.progTrail.u.uCut, arr);
    }
    this.pending.food.length = 0;
    this.pending.cuts.length = 0;
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stateFbo[nxt]);
    gl.viewport(0, 0, this.active, this.active);
    gl.useProgram(this.progUpdate.p);
    const pu = this.progUpdate.u;
    gl.uniform1i(pu.uStatePos, this._bindTex(0, this.statePos[cur]));
    gl.uniform1i(pu.uStateMeta, this._bindTex(1, this.stateMeta[cur]));
    gl.uniform1i(pu.uTrail, this._bindTex(2, this.trailTex[nxt]));
    gl.uniform2f(pu.uWorld, WORLD_W, WORLD_H);
    gl.uniform1f(pu.uTime, this.simTime);
    gl.uniform1f(pu.uDt, dt);
    const w = this.pending.warp;
    if (w) {
      gl.uniform1f(pu.uWarpSpecies, w.species);
      gl.uniform2f(pu.uWarpPos, w.x, w.y);
      gl.uniform1f(pu.uWarpFrac, w.frac);
      gl.uniform1f(pu.uWarpSalt, w.salt);
      gl.uniform1f(pu.uWarpSpread, w.spread);
      this.pending.warp = null;
    } else {
      gl.uniform1f(pu.uWarpSpecies, -1);
      gl.uniform1f(pu.uWarpFrac, 0);
      gl.uniform1f(pu.uWarpSalt, 0);
      gl.uniform1f(pu.uWarpSpread, 1);
    }
    const st = this.pending.stir;
    if (st) {
      gl.uniform2f(pu.uStirPos, st.x, st.y);
      gl.uniform1f(pu.uStirR, st.r);
      gl.uniform1f(pu.uStirS, st.s);
      gl.uniform1f(pu.uStirSalt, st.salt);
      this.pending.stir = null;
    } else {
      gl.uniform2f(pu.uStirPos, 0, 0);
      gl.uniform1f(pu.uStirR, 1);
      gl.uniform1f(pu.uStirS, 0);
      gl.uniform1f(pu.uStirSalt, 0);
    }
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.trailFbo[nxt]);
    gl.viewport(0, 0, TW, TH);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.progDeposit.p);
    const pd = this.progDeposit.u;
    gl.uniform1i(pd.uStatePos, this._bindTex(0, this.statePos[nxt]));
    gl.uniform1f(pd.uActive, this.active);
    gl.uniform2f(pd.uWorld, WORLD_W, WORLD_H);
    gl.uniform1f(pd.uPointScale, TW / WORLD_W);
    gl.uniform1f(pd.uPointSize, 2.8);
    gl.uniform3f(pd.uDep, DEPOSIT.r * dt, DEPOSIT.g * dt, DEPOSIT.b * dt);
    gl.uniform1f(pd.uEro, DEPOSIT.ero * dt);
    gl.bindVertexArray(this.pointsVao);
    gl.drawArrays(gl.POINTS, 0, this.agentCount());
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);

    this.cur = nxt;
    this.simTime += dt;
  }

  _drawPoints(prog, stateTex, pointSize, pointScale, intensity, time) {
    const gl = this.gl;
    const pu = prog.u;
    gl.uniform1i(pu.uStatePos, this._bindTex(0, stateTex));
    gl.uniform1f(pu.uActive, this.active);
    gl.uniform2f(pu.uWorld, WORLD_W, WORLD_H);
    gl.uniform1f(pu.uPointScale, pointScale);
    gl.uniform1f(pu.uPointSize, clamp(pointSize, 1, this.pointMax));
    if (intensity !== undefined) {
      gl.uniform1f(pu.uIntensity, intensity);
      gl.uniform1f(pu.uTime, time);
    }
    gl.bindVertexArray(this.pointsVao);
    gl.drawArrays(gl.POINTS, 0, this.agentCount());
  }

  render() {
    const gl = this.gl;
    const cur = this.cur;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.viewport(0, 0, this.cw, this.ch);
    gl.disable(gl.BLEND);
    gl.useProgram(this.progTrailDraw.p);
    gl.uniform1i(this.progTrailDraw.u.uTrail, this._bindTex(0, this.trailTex[cur]));
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.progAgent.p);
    const pa = this.progAgent.u;
    gl.uniform3f(pa.uColA, 1.0, 0.78, 0.42);
    gl.uniform3f(pa.uColB, 0.55, 0.92, 1.0);
    gl.uniform3f(pa.uColC, 1.0, 0.52, 0.78);
    const scale = this.ch / WORLD_H;
    this._drawPoints(this.progAgent, this.statePos[cur], 5.2, scale, 0.04, this.simTime);
    this._drawPoints(this.progAgent, this.statePos[cur], 1.9, scale, 0.30, this.simTime);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.b1Fbo);
    gl.viewport(0, 0, this.bw, this.bh);
    gl.useProgram(this.progDown.p);
    gl.uniform1i(this.progDown.u.uSrc, this._bindTex(0, this.sceneTex));
    gl.uniform2f(this.progDown.u.uSrcTexel, 1 / this.cw, 1 / this.ch);
    gl.uniform2f(this.progDown.u.uStride, 1, 1);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.b2Fbo);
    gl.viewport(0, 0, this.qw, this.qh);
    gl.uniform1i(this.progDown.u.uSrc, this._bindTex(0, this.b1Tex));
    gl.uniform2f(this.progDown.u.uSrcTexel, 1 / this.bw, 1 / this.bh);
    gl.uniform2f(this.progDown.u.uStride, 2, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.cw, this.ch);
    gl.useProgram(this.progComp.p);
    const pc = this.progComp.u;
    gl.uniform1i(pc.uScene, this._bindTex(0, this.sceneTex));
    gl.uniform1i(pc.uB1, this._bindTex(1, this.b1Tex));
    gl.uniform1i(pc.uB2, this._bindTex(2, this.b2Tex));
    gl.uniform2f(pc.uRes, this.cw, this.ch);
    gl.uniform1f(pc.uTime, this.simTime);
    const f = clamp(this.presTime / 1.4, 0, 1);
    gl.uniform1f(pc.uFade, f * f * (3 - 2 * f));
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  frame(now) {
    this._raf = requestAnimationFrame((t) => this.frame(t));
    const rawDt = (now - this.lastT) / 1000;
    this.lastT = now;
    const dt = clamp(rawDt, 1 / 240, 1 / 30);
    this.presTime += dt;
    this._warmTick();
    if (this.onFrame) this.onFrame(dt, now);
    this._sim(dt);
    this.render();
    if (rawDt > 0 && rawDt < 1) {
      const inst = 1 / rawDt;
      this.fpsEma = this.fpsEma * 0.93 + inst * 0.07;
    }
    if (!this._warm.done) return;
    const emaMs = 1000 / Math.max(this.fpsEma, 1);
    if (emaMs > 17.4) {
      this.slowFrames++;
      this.fastFrames = 0;
    } else {
      this.slowFrames = 0;
      if (emaMs < 12.8) this.fastFrames++;
      else this.fastFrames = 0;
    }
    if (this.slowFrames > 40 && this.active > 256) {
      this.active = Math.max(256, this.active - 64);
      this.slowFrames = 0;
    } else if (this.fastFrames > 300 && this.active < this.maxActive) {
      this.active = Math.min(this.maxActive, this.active + 32);
      this.fastFrames = 0;
    }
  }

  start() {
    this.lastT = performance.now();
    this._raf = requestAnimationFrame((t) => this.frame(t));
  }

  stop() {
    cancelAnimationFrame(this._raf);
  }
}