import {
  VW,
  VH,
  generateMaze,
  buildGeometry,
  rasterizeGeometry,
  computeSdf,
  makeLevelSpec,
  hashString,
} from './maze.js';
import {
  FULLSCREEN_VS,
  ADVECT_FS,
  FORCES_FS,
  HEIGHT_FS,
  CENTERED_FS,
  SENSOR_FS,
  PARTICLE_INIT_FS,
  PARTICLE_UPDATE_FS,
  PARTICLE_VS,
  PARTICLE_FS,
  SCENE_FS,
  BRIGHT_FS,
  BLUR_FS,
  COMPOSITE_FS,
} from './shaders.js';
import { Program, RenderTarget, createTexture2D } from './glUtil.js';

const V3 = () => new Float32Array(3);

export const PALETTES = [
  {
    name: 'TIDAL',
    subtitle: 'Cold light through still water',
    accent: [0.07, 0.93, 0.80],
    mid: [0.012, 0.42, 0.52],
    deep: [0.004, 0.075, 0.175],
    warm: [1.0, 0.44, 0.10],
  },
  {
    name: 'ABYSSAL',
    subtitle: 'Pressure and electric blue',
    accent: [0.30, 0.56, 1.0],
    mid: [0.055, 0.20, 0.64],
    deep: [0.018, 0.04, 0.22],
    warm: [1.0, 0.42, 0.12],
  },
  {
    name: 'VERDANT',
    subtitle: 'Mineral springs, emerald tide',
    accent: [0.25, 0.95, 0.58],
    mid: [0.015, 0.40, 0.29],
    deep: [0.004, 0.085, 0.10],
    warm: [1.0, 0.47, 0.14],
  },
];

export const FILM_LEVELS = [
  { seed: 1171, cols: 10, rows: 6, paletteIndex: 0 },
  { seed: 4093, cols: 10, rows: 6, paletteIndex: 1 },
];

export const FILM_TIMING = {
  introOut: 4.0,
  pour1At: 4.05,
  targetWin1: 25.0,
  hold1Min: 2.9,
  latestLevel2At: 27.2,
  interDur: 1.35,
  targetFlow2Span: 20.5,
  hold2Min: 3.9,
  earliestOutroAt: 50.8,
  latestOutroAt: 53.6,
  outroAt: 51.5,
  endAt: 59.6,
};

const INTERACTIVE_SEED_BASE = 48271;
const INTERACTIVE_SEED_STEP = 7919;

export class FluidEngine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.film = !!opts.film;
    this.callbacks = opts.callbacks || {};
    this.gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!this.gl) throw new Error('WebGL2 is not available in this browser.');
    this.disposed = false;
    this.setup();
  }

  emit(evt) {
    if (this.callbacks && typeof this.callbacks.onEvent === 'function') {
      try {
        this.callbacks.onEvent(evt);
      } catch (e) {
        console.error('event handler error', e);
      }
    }
  }

  setup() {
    const gl = this.gl;
    this.extColorFloat = gl.getExtension('EXT_color_buffer_float');
    this.extFloatLinear = gl.getExtension('OES_texture_float_linear');
    this.extFloatBlend = gl.getExtension('EXT_float_blend');
    if (!this.extColorFloat) {
      throw new Error('Your GPU does not support floating point render targets (EXT_color_buffer_float).');
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.rendererName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
    const params = new URLSearchParams(window.location.search);
    const q = params.get('quality');
    this.testMode = params.get('test') === '1';
    const isSoftware = /llvmpipe|swiftshader|software|basic render/i.test(this.rendererName);
    this.lowPower = q === 'low' ? true : q === 'high' ? false : isSoftware;
    if (this.testMode) this.lowPower = true;
    this.canHdrBlend = !!this.extFloatBlend;
    const num = (key, def) => {
      if (!params.has(key)) return def;
      const v = parseFloat(params.get(key));
      return Number.isFinite(v) ? v : def;
    };
    this.simScale = num('simscale', this.testMode ? 0.3 : this.lowPower ? 0.5 : 1.0);
    this.simW = Math.round(VW * this.simScale);
    this.simH = Math.round(VH * this.simScale);
    this.pDims = this.testMode ? [256, 160] : this.lowPower ? [512, 320] : [2048, 1280];
    this.pCount = this.pDims[0] * this.pDims[1];
    this.baseRenderScale = this.testMode ? 0.32 : this.lowPower ? 0.55 : null;
    this.tuning = {
      cw: num('cw', 44),
      ch: num('ch', 42),
      gapFrac: num('gap', 1.0),
      g: num('g', 6000),
      dragQ: num('dragq', 0.008),
      dragL: num('dragl', 0.02),
      srcRate: num('srcrate', 400),
      srcMax: num('srcmax', 50),
      speed: num('speed', 400),
      substepRate: num('subr', 1000),
      drain: num('drain', 2.6),
    };
    this.pathWetThreshold = num('wet', 0.30);
    this.basinWinThreshold = num('basinwin', 0.18);

    this.adaptFactor = 1;
    this.drawW = 0;
    this.drawH = 0;
    this.viewScale = [1, 1];

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    // simulation programs
    this.pAdvect = new Program(gl, FULLSCREEN_VS, ADVECT_FS, 'advect');
    this.pForces = new Program(gl, FULLSCREEN_VS, FORCES_FS, 'forces');
    this.pHeight = new Program(gl, FULLSCREEN_VS, HEIGHT_FS, 'height');
    this.pCentered = new Program(gl, FULLSCREEN_VS, CENTERED_FS, 'centered');
    this.pSensor = new Program(gl, FULLSCREEN_VS, SENSOR_FS, 'sensor');
    this.pPInit = new Program(gl, FULLSCREEN_VS, PARTICLE_INIT_FS, 'particleInit');
    this.pPUpdate = new Program(gl, FULLSCREEN_VS, PARTICLE_UPDATE_FS, 'particleUpdate');
    this.pParticles = new Program(gl, PARTICLE_VS, PARTICLE_FS, 'particles');
    this.pScene = new Program(gl, FULLSCREEN_VS, SCENE_FS, 'scene');
    this.pBright = new Program(gl, FULLSCREEN_VS, BRIGHT_FS, 'bright');
    this.pBlur = new Program(gl, FULLSCREEN_VS, BLUR_FS, 'blur');
    this.pComposite = new Program(gl, FULLSCREEN_VS, COMPOSITE_FS, 'composite');

    const W = this.simW;
    const H = this.simH;
    const floatLin = {
      internalFormat: gl.RGBA32F,
      format: gl.RGBA,
      type: gl.FLOAT,
      filter: this.extFloatLinear ? gl.LINEAR : gl.NEAREST,
    };
    this.H = [
      new RenderTarget(gl, W, H, floatLin),
      new RenderTarget(gl, W, H, floatLin),
    ];
    this.Ua = new RenderTarget(gl, W, H, floatLin);
    this.U = [
      new RenderTarget(gl, W, H, floatLin),
      new RenderTarget(gl, W, H, floatLin),
    ];
    this.VelC = new RenderTarget(gl, W, H, floatLin);
    for (const rt of [...this.H, ...this.U, this.Ua, this.VelC]) rt.clear(0, 0, 0, 0);
    this.Hcur = this.H[0];
    this.Hnext = this.H[1];
    this.Ucur = this.U[0];
    this.Unext = this.U[1];

    // particles
    const pOpts = { internalFormat: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.NEAREST };
    this.P = [
      new RenderTarget(gl, this.pDims[0], this.pDims[1], pOpts),
      new RenderTarget(gl, this.pDims[0], this.pDims[1], pOpts),
    ];
    this.Pcur = this.P[0];
    this.Pnext = this.P[1];

    // Level-created textures
    this.solidTex = null;
    this.sdfTex = null;
    this.pathTex = null;
    this.sensorRT = null;
    this.sensorWidth = 128;
    this.sensorData = new Float32Array(this.sensorWidth * 4);

    // render targets
    this.sceneRT = null;
    this.b1a = null;
    this.b1b = null;
    this.b2a = null;
    this.b2b = null;

    // timing / state
    this.clock = 0;
    this.simTime = 0;
    this.lastTime = 0;
    this.frameHandle = 0;
    this.fps = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.lowFpsTime = 0;
    this.lastStatsEmit = -1;
    this.lastSensorTime = -1;
    this.sensorInterval = 0.075;
    this.boost = 1;
    this.boostDesired = 1;
    this.phase = 'idle';
    this.pouring = false;
    this.levelTime = 0;
    this.winAge = -1;
    this.winInfo = null;
    this.solveCount = 0;
    this.totalSolveTime = 0;
    this.lastSolveTime = 0;
    this.manual = { active: false, x: 0, y: 0, strength: 0 };
    this.pointer = { down: false, cx: 0, cy: 0 };
    this.mouseUv = [0, 0];

    // game / film
    this.levelIndex = 0;
    this.levelNumber = 1;
    this.seedBase = INTERACTIVE_SEED_BASE;
    this.levelColorOffset = 0;
    this.autoNextAt = 0;
    this.standbyDelay = 0.75;
    this.levelCardStart = -10;
    this.filmT = 0;
    this.filmStage = 'intro';
    this.pourStartT = 0;
    this.flowStartT = 0;
    this.nextLevelAt = 0;
    this.interEndAt = 0;
    this.outroAt = 999;
    this.outroEmitted = false;
    this.filmWinTimes = [];
    this.filmSpecs = (this.opts.filmSpecs || FILM_LEVELS).map((s) => ({ ...s }));
    this.filmTiming = { ...FILM_TIMING, ...(this.opts.filmTiming || {}) };

    this.loadLevelFor(this.film ? 0 : 0, { initial: true });

    // start director timers
    this.clock = 0;
    if (this.film) {
      this.filmT = 0;
      this.filmStage = 'intro';
      this.phase = 'idle';
      this.pouring = false;
      this.outroAt = 999;
      this.outroEmitted = false;
    } else {
      this.phase = 'standby';
      this.standbyDelay = 0.8;
      this.pouring = false;
    }
    this.emitStatsNow();
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    this.frameHandle = requestAnimationFrame(this.loop);
  }

  makeSpecFor(index) {
    if (this.film) {
      const s = this.filmSpecs[Math.min(index, this.filmSpecs.length - 1)];
      return { ...s };
    }
    const base = this.seedBase;
    const seed = (hashString(`${base}:${index}`) ^ Math.imul(index + 1, 2654435761)) >>> 0;
    return {
      seed: seed || 1,
      cols: 10,
      rows: 6,
      paletteIndex: (index + this.levelColorOffset) % PALETTES.length,
    };
  }

  loadLevelFor(index, opts = {}) {
    const spec = opts.spec || this.makeSpecFor(index);
    const paletteIndex = (spec.paletteIndex ?? index) % PALETTES.length;
    this.loadLevel(spec, index, paletteIndex, opts);
  }

  loadLevel(spec, index, paletteIndex, opts = {}) {
    const gl = this.gl;
    const W = this.simW;
    const H = this.simH;
    const s = this.simScale;
    const maze = generateMaze({ cols: spec.cols, rows: spec.rows, seed: spec.seed });
    const tp = this.tuning;
    const geom = buildGeometry(maze, { cw: tp.cw, ch: tp.ch, gapFrac: tp.gapFrac });
    const solid = rasterizeGeometry(geom, W, H);
    this.solidMask = solid;
    const sdf = computeSdf(solid, W, H);
    const palette = PALETTES[paletteIndex % PALETTES.length];

    // upload solid mask (RGBA8, nearest)
    const solidRGBA = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const v = solid[i] ? 255 : 0;
      solidRGBA[i * 4] = v;
      solidRGBA[i * 4 + 1] = v;
      solidRGBA[i * 4 + 2] = v;
      solidRGBA[i * 4 + 3] = 255;
    }
    if (this.solidTex) gl.deleteTexture(this.solidTex);
    this.solidTex = createTexture2D(gl, W, H, {
      internalFormat: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      filter: gl.NEAREST,
      data: solidRGBA,
    });

    // upload sdf (RGBA16F, linear) in virtual pixel units
    const sdfRGBA = new Float32Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      sdfRGBA[i * 4] = sdf[i];
      sdfRGBA[i * 4 + 1] = 0;
      sdfRGBA[i * 4 + 2] = 0;
      sdfRGBA[i * 4 + 3] = 1;
    }
    if (this.sdfTex) gl.deleteTexture(this.sdfTex);
    this.sdfTex = createTexture2D(gl, W, H, {
      internalFormat: gl.RGBA16F,
      format: gl.RGBA,
      type: gl.FLOAT,
      filter: gl.LINEAR,
      data: sdfRGBA,
    });

    // path samples: all path cells + basin target
    const pathPx = [];
    for (const [x, y] of geom.pathCoords) pathPx.push([x * s, y * s]);
    pathPx.push([geom.basinCenter[0] * s, geom.basinCenter[1] * s]);
    const pathData = new Float32Array(this.sensorWidth * 4);
    for (let i = 0; i < pathPx.length; i++) {
      pathData[i * 4] = pathPx[i][0];
      pathData[i * 4 + 1] = pathPx[i][1];
      pathData[i * 4 + 2] = 0;
      pathData[i * 4 + 3] = 1;
    }
    if (this.pathTex) gl.deleteTexture(this.pathTex);
    this.pathTex = createTexture2D(gl, this.sensorWidth, 1, {
      internalFormat: gl.RGBA32F,
      format: gl.RGBA,
      type: gl.FLOAT,
      filter: gl.NEAREST,
      data: pathData,
    });
    if (this.sensorRT) this.sensorRT.dispose();
    this.sensorRT = new RenderTarget(gl, this.sensorWidth, 1, {
      internalFormat: gl.RGBA32F,
      format: gl.RGBA,
      type: gl.FLOAT,
      filter: gl.NEAREST,
    });
    this.sensorRT.clear(0, 0, 0, 0);

    this.maze = maze;
    this.geom = geom;
    this.palette = palette;
    this.paletteIndex = paletteIndex;
    this.spec = spec;
    this.levelIndex = index;
    this.levelNumber = index + 1;
    this.pathLen = geom.pathCoords.length;
    this.reached = new Uint8Array(this.pathLen);
    this.progressRaw = 0;
    this.progressTarget = 0;
    this.progressSmooth = 0;
    this.maxPathIdx = -1;
    this.exitReachedAt = -1;
    this.basinH = 0;
    this.sensorBuffer = new Float32Array((this.pathLen + 1) * 4);
    this.lastSensorTime = -1;

    const src = geom.sourceRect;
    const drn = geom.drainRect;
    this.sourceInternal = [src.x0 * s, src.y0 * s, src.x1 * s, src.y1 * s];
    this.drainInternal = [drn.x0 * s, drn.y0 * s, drn.x1 * s, drn.y1 * s];
    this.exitPx = [(geom.basinX0 + geom.basinX1) * 0.5, (geom.basinY0 + geom.basinY1) * 0.5];
    this.basinPx = [...this.exitPx];
    this.sourcePx = [geom.entranceX, geom.chuteTop + 10];

    // clear sim fields
    for (const rt of [...this.H, ...this.U, this.Ua, this.VelC]) rt.clear(0, 0, 0, 0);
    this.Hcur = this.H[0];
    this.Hnext = this.H[1];
    this.Ucur = this.U[0];
    this.Unext = this.U[1];

    // particles init
    const bbox = [
      Math.max(2, (geom.mx0 - 3) * s),
      Math.max(2, (geom.chuteTop - 4) * s),
      (geom.mx1 + 3) * s,
      (geom.basinY1 + 3) * s,
    ];
    this.particleBBox = bbox;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    const initSeed = ((spec.seed % 100000) + 17 * (index + 1)) >>> 0;
    for (const target of this.P) {
      this.pPInit.use();
      target.bind();
      this.pPInit.u2f('uSize', W, H).u4f('uBBox', ...bbox).u1f('uSeed', initSeed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    this.Pcur = this.P[0];
    this.Pnext = this.P[1];

    this.phase = 'idle';
    this.pouring = false;
    this.levelTime = 0;
    this.winAge = -1;
    this.winInfo = null;
    this.boost = 1;
    this.boostDesired = 1;
    this.exitReachedAt = -1;
    this.levelCardStart = this.clock;
    this.autoNextAt = 0;
    this.manual.active = false;
    this.manual.strength = 0;

    this.emit({
      type: 'levelStart',
      film: this.film,
      levelIndex: index,
      levelNumber: this.levelNumber,
      seed: spec.seed,
      cols: spec.cols,
      rows: spec.rows,
      pathLen: this.pathLen,
      paletteName: palette.name,
      paletteIndex,
    });
  }

  // ---------- flow control ----------

  beginFlow(reason = 'manual') {
    if (this.phase === 'flow') {
      this.pouring = true;
      return;
    }
    this.phase = 'flow';
    this.pouring = true;
    this.boost = 1;
    this.boostDesired = 1;
    if (this.levelTime === 0) this.exitReachedAt = -1;
    this.emit({ type: 'pour', on: true, reason, levelIndex: this.levelIndex });
  }

  pauseFlow() {
    if (this.phase !== 'flow') return;
    this.phase = 'paused';
    this.pouring = false;
    this.emit({ type: 'pour', on: false, reason: 'pause', levelIndex: this.levelIndex });
  }

  resumeFlow() {
    if (this.phase !== 'paused') return;
    this.phase = 'flow';
    this.pouring = true;
    this.emit({ type: 'pour', on: true, reason: 'resume', levelIndex: this.levelIndex });
  }

  togglePour() {
    if (this.film) return;
    if (this.phase === 'flow') this.pauseFlow();
    else if (this.phase === 'paused') this.resumeFlow();
    else if (this.phase === 'standby') {
      this.standbyDelay = 0;
      this.beginFlow('manual');
    } else if (this.phase === 'won') {
      this.nextLevel();
    }
    this.emitStatsNow();
  }

  setPour(on) {
    if (this.film) return;
    if (this.phase === 'won') return;
    if (on) this.resumeFlow();
    else this.pauseFlow();
  }

  nextLevel() {
    if (this.film) return;
    const nextIndex = this.levelIndex + 1;
    this.levelIndex = nextIndex;
    const spec = this.makeSpecFor(nextIndex);
    this.loadLevelFor(nextIndex, { spec });
    this.beginFlow('next');
    this.emitStatsNow();
  }

  resetLevel() {
    if (this.film) return;
    const spec = { ...this.spec };
    this.loadLevel(spec, this.levelIndex, this.paletteIndex);
    this.beginFlow('reset');
    this.emitStatsNow();
  }

  newMaze() {
    if (this.film) return;
    this.nextLevel();
  }

  beginFilmLevel2() {
    const spec = this.filmSpecs[1] || this.filmSpecs[0];
    this.loadLevel(spec, 1, spec.paletteIndex ?? 1);
    this.phase = 'idle';
    this.pouring = false;
    this.filmStage = 'inter';
    this.interEndAt = this.filmT + this.filmTiming.interDur;
  }

  handleWin() {
    if (this.phase === 'won') return;
    this.phase = 'won';
    this.pouring = false;
    this.winAge = 0;
    const solveTime = this.levelTime;
    this.lastSolveTime = solveTime;
    this.solveCount += 1;
    this.totalSolveTime += solveTime;
    this.winInfo = {
      time: solveTime,
      levelNumber: this.levelNumber,
      levelIndex: this.levelIndex,
      paletteName: this.palette.name,
      progress: 1,
      particles: this.pCount,
      seed: this.spec.seed,
      at: this.clock,
    };
    this.emit({
      type: 'win',
      film: this.film,
      ...this.winInfo,
    });
    if (this.film) {
      this.filmWinTimes.push(solveTime);
      const T = this.filmTiming;
      if (this.filmStage === 'flow1') {
        this.filmStage = 'hold1';
        this.nextLevelAt = Math.min(T.latestLevel2At, this.filmT + T.hold1Min);
        this.emit({ type: 'filmStage', stage: 'hold1', levelIndex: 0 });
      } else if (this.filmStage === 'flow2') {
        this.filmStage = 'hold2';
        this.outroAt = Math.min(T.latestOutroAt, Math.max(T.earliestOutroAt, this.filmT + T.hold2Min));
        this.emit({ type: 'filmStage', stage: 'hold2', levelIndex: 1 });
      }
    } else {
      this.autoNextAt = this.clock + 10.5;
    }
    this.emitStatsNow();
  }

  // ---------- sensor ----------

  runSensor() {
    const gl = this.gl;
    const len = this.pathLen;
    this.sensorRT.bind();
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    this.pSensor.use();
    this.pSensor
      .tex('uH', 0, this.Hcur.tex)
      .tex('uU', 1, this.VelC.tex)
      .tex('uSdf', 2, this.sdfTex)
      .tex('uPath', 3, this.pathTex)
      .u2f('uSize', this.simW, this.simH)
      .u1f('uScale', this.simScale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, len + 1, 1, gl.RGBA, gl.FLOAT, this.sensorBuffer);
    const buf = this.sensorBuffer;
    const newly = [];
    let anyWet = false;
    for (let i = 0; i < len; i++) {
      const hV = buf[i * 4];
      if (!this.reached[i] && hV > this.pathWetThreshold) {
        this.reached[i] = 1;
        newly.push(i);
        if (i > this.maxPathIdx) this.maxPathIdx = i;
        anyWet = true;
      }
    }
    this.basinH = buf[len * 4];
    if (newly.length) {
      this.progressTarget = Math.max(this.progressTarget, (this.maxPathIdx + 1) / len);
      this.emit({
        type: 'progress',
        cells: newly,
        index: this.maxPathIdx,
        progress: this.progressTarget,
        pathLen: len,
        levelIndex: this.levelIndex,
        levelNumber: this.levelNumber,
      });
    }
    if (this.reached[len - 1] && this.exitReachedAt < 0) {
      this.exitReachedAt = this.clock;
      this.emit({ type: 'exitTouch', levelIndex: this.levelIndex });
    }
    if (this.phase === 'flow' && this.reached[len - 1]) {
      const waited = this.exitReachedAt >= 0 ? this.clock - this.exitReachedAt : 0;
      if (this.basinH > this.basinHThreshold || waited > 0.42) {
        this.handleWin();
      }
    }
  }

  // ---------- simulation ----------

  stepSim(dt) {
    const gl = this.gl;
    const W = this.simW;
    const H = this.simH;
    const s = this.simScale;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);

    // 1. advect velocities
    this.pAdvect.use();
    this.Ua.bind();
    this.pAdvect
      .tex('uU', 0, this.Ucur.tex)
      .tex('uSolid', 1, this.solidTex)
      .u2f('uSize', W, H)
      .u1f('uDt', dt)
      .u1f('uMaxSpeed', this.tuning.speed * s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. forces
    this.pForces.use();
    this.Unext.bind();
    this.pForces
      .tex('uU', 0, this.Ua.tex)
      .tex('uH', 1, this.Hcur.tex)
      .tex('uSolid', 2, this.solidTex)
      .u2f('uSize', W, H)
      .u1f('uDt', dt)
      .u1f('uG', this.tuning.g * s)
      .u1f('uDragQuad', this.tuning.dragQ)
      .u1f('uDragLin', this.tuning.dragL)
      .u1f('uMaxSpeed', this.tuning.speed * s)
      .u1f('uScale', s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.onAfterForces) this.onAfterForces();

    // 3. height + source + drain
    this.pHeight.use();
    this.Hnext.bind();
    const src = this.sourceInternal;
    const drn = this.drainInternal;
    const pour = this.pouring ? 1 : 0;
    let manX = 0;
    let manY = 0;
    let manStrength = 0;
    if (this.manual.active && !this.film) {
      manX = this.manual.x;
      manY = this.manual.y;
      manStrength = this.manual.strength;
    }
    this.pHeight
      .tex('uH', 0, this.Hcur.tex)
      .tex('uU', 1, this.Unext.tex)
      .tex('uSolid', 2, this.solidTex)
      .u2f('uSize', W, H)
      .u1f('uDt', dt)
      .u1f('uScale', s)
      .u4f('uSource', src[0], src[1], src[2], src[3])
      .u1f('uSourceRate', this.tuning.srcRate * s)
      .u1f('uSourceMax', s * (this.tuning.srcMax + 5 * Math.max(0, this.boost - 1)))
      .u1f('uPour', pour)
      .u1f('uBoost', this.boost)
      .u4f('uDrain', drn[0], drn[1], drn[2], drn[3])
      .u1f('uDrainRate', this.tuning.drain)
      .u4f('uManual', manX, manY, 25 * s, 0.0001 + manStrength);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 4. centered velocity
    this.pCentered.use();
    this.VelC.bind();
    this.pCentered
      .tex('uU', 0, this.Unext.tex)
      .tex('uH', 1, this.Hnext.tex)
      .tex('uSolid', 2, this.solidTex)
      .u2f('uSize', W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // swap
    const hu = this.Hcur;
    this.Hcur = this.Hnext;
    this.Hnext = hu;
    const uu = this.Ucur;
    this.Ucur = this.Unext;
    this.Unext = uu;
  }

  updateParticles(dt) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    this.pPUpdate.use();
    this.Pnext.bind();
    const b = this.particleBBox;
    this.pPUpdate
      .tex('uPos', 0, this.Pcur.tex)
      .tex('uH', 1, this.Hcur.tex)
      .tex('uVel', 2, this.VelC.tex)
      .tex('uSdf', 3, this.sdfTex)
      .u2f('uSize', this.simW, this.simH)
      .u1f('uDt', dt)
      .u1f('uTime', this.simTime)
      .u1f('uScale', this.simScale)
      .u4f('uBBox', b[0], b[1], b[2], b[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const tmp = this.Pcur;
    this.Pcur = this.Pnext;
    this.Pnext = tmp;
  }

  // ---------- rendering ----------

  ensureDrawSize() {
    const gl = this.gl;
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || window.innerWidth);
    const cssH = Math.max(1, rect.height || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const base = this.lowPower ? (this.baseRenderScale || 0.55) : dpr;
    let w = Math.round(cssW * base * this.adaptFactor);
    let h = Math.round(cssH * base * this.adaptFactor);
    const capW = this.lowPower ? 1280 : 2560;
    const capH = this.lowPower ? 800 : 1600;
    if (w > capW) {
      h = Math.round(h * (capW / w));
      w = capW;
    }
    if (h > capH) {
      w = Math.round(w * (capH / h));
      h = capH;
    }
    w = Math.max(64, w);
    h = Math.max(36, h);
    if (this.canvas.width !== w || this.canvas.height !== h || !this.sceneRT) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.drawW = w;
      this.drawH = h;
      if (this.sceneRT) this.sceneRT.dispose();
      if (this.b1a) this.b1a.dispose();
      if (this.b1b) this.b1b.dispose();
      if (this.b2a) this.b2a.dispose();
      if (this.b2b) this.b2b.dispose();
      const hdr = { internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: gl.LINEAR };
      this.sceneRT = new RenderTarget(gl, w, h, hdr);
      let w1 = Math.max(2, Math.round(w / 4));
      let h1 = Math.max(2, Math.round(h / 4));
      let w2 = Math.max(2, Math.round(w / 8));
      let h2 = Math.max(2, Math.round(h / 8));
      this.b1a = new RenderTarget(gl, w1, h1, hdr);
      this.b1b = new RenderTarget(gl, w1, h1, hdr);
      this.b2a = new RenderTarget(gl, w2, h2, hdr);
      this.b2b = new RenderTarget(gl, w2, h2, hdr);
    }
    const aspect = w / h;
    const worldAspect = VW / VH;
    if (aspect > worldAspect) {
      this.viewScale = [worldAspect / aspect, 1];
    } else {
      this.viewScale = [1, aspect / worldAspect];
    }
  }

  render() {
    const gl = this.gl;
    this.ensureDrawSize();
    const vw = this.drawW;
    const vh = this.drawH;
    const W = this.simW;
    const H = this.simH;
    const pal = this.palette;
    gl.bindVertexArray(this.vao);

    // ---- scene ----
    this.sceneRT.bind();
    gl.disable(gl.BLEND);
    this.pScene.use();
    this.pScene
      .tex('uH', 0, this.Hcur.tex)
      .tex('uSdf', 1, this.sdfTex)
      .tex('uVel', 2, this.VelC.tex)
      .u2f('uSimSize', W, H)
      .u2f('uViewScale', this.viewScale[0], this.viewScale[1])
      .u1f('uScale', this.simScale)
      .u1f('uTime', this.simTime)
      .u1f('uPour', this.pouring ? 1 : 0)
      .u1f('uWinAge', this.winAge)
      .u3f('uAccent', pal.accent[0], pal.accent[1], pal.accent[2])
      .u3f('uAccentMid', pal.mid[0], pal.mid[1], pal.mid[2])
      .u3f('uAccentDeep', pal.deep[0], pal.deep[1], pal.deep[2])
      .u3f('uWarm', pal.warm[0], pal.warm[1], pal.warm[2])
      .u2f('uExitPx', this.exitPx[0], this.exitPx[1])
      .u2f('uBasinPx', this.basinPx[0], this.basinPx[1])
      .u2f('uSourcePx', this.sourcePx[0], this.sourcePx[1])
      .u4f('uMazePx', this.geom.mx0, this.geom.my0, this.geom.mx1, this.geom.my1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- particles (additive into HDR scene) ----
    if (this.canHdrBlend) {
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
    } else {
      gl.disable(gl.BLEND);
    }
    this.pParticles.use();
    this.pParticles
      .tex('uPos', 0, this.Pcur.tex)
      .tex('uH', 1, this.Hcur.tex)
      .tex('uSdf', 2, this.sdfTex)
      .tex('uVel', 3, this.VelC.tex)
      .u2i('uPCount', this.pDims[0], this.pDims[1])
      .u2f('uViewScale', this.viewScale[0], this.viewScale[1])
      .u2f('uRes', vw, vh)
      .u1f('uScale', this.simScale)
      .u1f('uTime', this.simTime)
      .u3f('uAccent', pal.accent[0], pal.accent[1], pal.accent[2])
      .u3f('uAccentDeep', pal.deep[0], pal.deep[1], pal.deep[2]);
    gl.drawArrays(gl.POINTS, 0, this.pCount);
    gl.disable(gl.BLEND);

    // ---- bloom ----
    const b1w = this.b1a.w;
    const b1h = this.b1a.h;
    this.b1a.bind();
    this.pBright.use();
    this.pBright
      .tex('uTex', 0, this.sceneRT.tex)
      .u2f('uTexel', 1 / vw, 1 / vh)
      .u1f('uThreshold', 0.58);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const blurPass = (src, dst, dx, dy) => {
      dst.bind();
      this.pBlur.use();
      this.pBlur.tex('uTex', 0, src.tex).u2f('uDir', dx, dy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    blurPass(this.b1a, this.b1b, 1 / b1w, 0);
    blurPass(this.b1b, this.b1a, 0, 1 / b1h);
    blurPass(this.b1a, this.b1b, 1.6 / b1w, 0);
    blurPass(this.b1b, this.b1a, 0, 1.6 / b1h);

    const b2w = this.b2a.w;
    const b2h = this.b2a.h;
    blurPass(this.b1a, this.b2a, 0, 0);
    blurPass(this.b2a, this.b2b, 1 / b2w, 0);
    blurPass(this.b2b, this.b2a, 0, 1 / b2h);
    blurPass(this.b2a, this.b2b, 1.9 / b2w, 0);
    blurPass(this.b2b, this.b2a, 0, 1.9 / b2h);

    // ---- composite to canvas ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, vw, vh);
    this.pComposite.use();
    this.pComposite
      .tex('uScene', 0, this.sceneRT.tex)
      .tex('uBloom1', 1, this.b1a.tex)
      .tex('uBloom2', 2, this.b2a.tex)
      .u2f('uRes', vw, vh)
      .u1f('uTime', this.simTime)
      .u1f('uExposure', 1.18)
      .u1f('uBloomStrength', 0.78)
      .u1f('uFade', 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- input ----------

  updatePointerFromClient(cx, cy) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.cx = cx;
    this.pointer.cy = cy;
    const u = (cx - rect.left) / Math.max(1, rect.width);
    const v = (cy - rect.top) / Math.max(1, rect.height);
    const sx = (u - 0.5) / this.viewScale[0] + 0.5;
    const sy = (v - 0.5) / this.viewScale[1] + 0.5;
    this.mouseUv = [sx, sy];
    this.manual.x = sx * this.simW;
    this.manual.y = sy * this.simH;
  }

  pointerDown(cx, cy) {
    if (this.film) return;
    this.pointer.down = true;
    this.updatePointerFromClient(cx, cy);
    this.manual.active = true;
    this.manual.strength = 1.0;
    if (this.phase === 'standby') {
      this.standbyDelay = 0;
    }
  }

  pointerMove(cx, cy) {
    if (this.film) return;
    this.updatePointerFromClient(cx, cy);
  }

  pointerUp() {
    this.pointer.down = false;
    this.manual.active = false;
    this.manual.strength = 0;
  }

  pointerLeave() {
    if (!this.pointer.down) {
      this.manual.active = false;
      this.manual.strength = 0;
    }
  }

  // ---------- director ----------

  updateFilm(dt) {
    const T = this.filmTiming;
    this.filmT += dt;

    if (this.filmStage === 'intro') {
      if (this.filmT >= T.pour1At) {
        this.beginFlow('film');
        this.pourStartT = this.filmT;
        this.flowStartT = this.filmT;
        this.filmStage = 'flow1';
        this.emit({ type: 'filmStage', stage: 'flow1', levelIndex: 0 });
      }
      return;
    }

    if (this.filmStage === 'flow1' || this.filmStage === 'flow2') {
      const targetWin = this.filmStage === 'flow1' ? T.targetWin1 : this.flowStartT + T.targetFlow2Span;
      const startT = this.filmStage === 'flow1' ? T.pour1At : this.flowStartT;
      const span = Math.max(1, targetWin - startT);
      const expected = Math.min(1, Math.max(0, (this.filmT - startT) / span));
      const lag = expected - this.progressTarget;
      let desired = 1.0 + Math.max(0, lag) * 3.6;
      if (this.filmT > targetWin) desired = Math.max(desired, 1.45 + Math.min(1.15, (this.filmT - targetWin) * 0.35));
      if (this.filmT < targetWin - 4.5) desired = Math.min(desired, 1.35);
      desired = Math.min(desired, 2.65);
      this.boostDesired = desired;
      const rate = desired > this.boost ? 2.6 : 0.9;
      this.boost += (desired - this.boost) * Math.min(1, dt * rate);
      return;
    }

    if (this.filmStage === 'hold1') {
      if (this.filmT >= this.nextLevelAt) {
        this.beginFilmLevel2();
      }
      return;
    }
    if (this.filmStage === 'inter') {
      if (this.filmT >= this.interEndAt) {
        this.beginFlow('film');
        this.flowStartT = this.filmT;
        this.filmStage = 'flow2';
        this.emit({ type: 'filmStage', stage: 'flow2', levelIndex: 1 });
      }
      return;
    }
    if (this.filmStage === 'hold2' || this.filmStage === 'outro') {
      this.boost += (1 - this.boost) * Math.min(1, dt * 1.5);
      if (!this.outroEmitted && this.filmStage === 'hold2' && this.filmT >= this.outroAt) {
        this.filmStage = 'outro';
        this.outroEmitted = true;
        this.emit({ type: 'filmStage', stage: 'outro' });
      }
    }
  }

  updateInteractive(dt) {
    if (this.phase === 'standby') {
      this.standbyDelay -= dt;
      if (this.standbyDelay <= 0) {
        this.beginFlow('auto');
      }
    } else if (this.phase === 'won') {
      if (this.autoNextAt > 0 && this.clock >= this.autoNextAt) {
        this.nextLevel();
      }
    }
    this.boost += (1 - this.boost) * Math.min(1, dt * 3);
  }

  emitStatsNow() {
    this.lastStatsEmit = this.clock;
    if (!this.callbacks || typeof this.callbacks.onStats !== 'function') return;
    const filmIntro = this.film && this.filmT < this.filmTiming.introOut;
    const filmOutro = this.film && (this.filmStage === 'outro' || (this.filmStage === 'hold2' && this.outroAt < 900 && this.filmT >= this.outroAt));
    const stats = {
      isFilm: this.film,
      lowPower: this.lowPower,
      renderer: this.rendererName,
      clock: this.clock,
      filmT: this.filmT,
      filmStage: this.filmStage,
      filmIntro,
      filmOutro,
      filmOutroAt: this.outroAt,
      filmWinTimes: [...this.filmWinTimes],
      phase: this.phase,
      pouring: this.pouring,
      boost: this.boost,
      levelNumber: this.levelNumber,
      levelIndex: this.levelIndex,
      levelCardAge: this.clock - this.levelCardStart,
      paletteIndex: this.paletteIndex,
      paletteName: this.palette.name,
      paletteSubtitle: this.palette.subtitle,
      seed: this.spec.seed,
      cols: this.maze.cols,
      rows: this.maze.rows,
      elapsed: this.levelTime,
      winAge: this.winAge,
      winInfo: this.winInfo,
      solveCount: this.solveCount,
      totalSolveTime: this.totalSolveTime,
      lastSolveTime: this.lastSolveTime,
      progress: this.progressSmooth,
      progressTarget: this.progressTarget,
      progressRaw: this.progressTarget,
      basinH: this.basinH,
      pathLen: this.pathLen,
      fps: this.fps,
      particles: this.pCount,
      simW: this.simW,
      simH: this.simH,
      drawW: this.drawW,
      drawH: this.drawH,
      autoNextIn: !this.film && this.phase === 'won' ? Math.max(0, this.autoNextAt - this.clock) : null,
      pointer: this.manual,
    };
    try {
      this.callbacks.onStats(stats);
    } catch (e) {
      console.error('stats handler error', e);
    }
  }

  emitStats() {
    if (this.clock - this.lastStatsEmit >= 0.075) this.emitStatsNow();
  }

  // ---------- main loop ----------

  loop(now) {
    if (this.disposed) return;
    this.frameHandle = requestAnimationFrame(this.loop);
    let dtReal = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (!(dtReal > 0) || dtReal > 0.25) dtReal = 1 / 60;
    dtReal = Math.min(dtReal, 0.05);

    this.clock += dtReal;
    const instFps = 1 / Math.max(dtReal, 1e-4);
    this.fps += (instFps - this.fps) * 0.06;

    // adaptive render resolution (only after warmup)
    if (!this.lowPower && this.clock > 2.5) {
      if (this.fps < 29) this.lowFpsTime += dtReal;
      else this.lowFpsTime = Math.max(0, this.lowFpsTime - dtReal * 0.5);
      if (this.lowFpsTime > 2.4 && this.adaptFactor > 0.62) {
        this.adaptFactor = Math.max(0.62, this.adaptFactor - 0.14);
        this.lowFpsTime = 0;
      }
    } else if (this.lowPower && this.clock > 3.0) {
      if (this.fps < 16) this.lowFpsTime += dtReal;
      else this.lowFpsTime = Math.max(0, this.lowFpsTime - dtReal * 0.5);
      if (this.lowFpsTime > 2.5 && this.adaptFactor > 0.5) {
        this.adaptFactor = Math.max(0.5, this.adaptFactor - 0.15);
        this.lowFpsTime = 0;
      }
    }

    if (this.film) this.updateFilm(dtReal);
    else this.updateInteractive(dtReal);

    if (this.phase === 'flow') this.levelTime += dtReal;
    if (this.phase === 'won') this.winAge += dtReal;
    else this.winAge = -1;
    this.progressSmooth += (this.progressTarget - this.progressSmooth) * Math.min(1, dtReal * 7.5);

    // simulation substeps
    const simDt = Math.min(dtReal, 1 / 30);
    const nSub = Math.max(1, Math.min(34, Math.ceil(simDt * this.tuning.substepRate)));
    const h = simDt / nSub;
    for (let i = 0; i < nSub; i++) this.stepSim(h);
    this.simTime += simDt;
    this.updateParticles(simDt);

    // sensors
    if (this.clock - this.lastSensorTime >= this.sensorInterval) {
      this.lastSensorTime = this.clock;
      this.runSensor();
    }

    // render with optional intro dim
    this.render();

    this.emitStats();
  }

  getStats() {
    const filmIntro = this.film && this.filmT < this.filmTiming.introOut;
    const filmOutro = this.film && (this.filmStage === 'outro' || (this.filmStage === 'hold2' && this.outroAt < 900 && this.filmT >= this.outroAt));
    return {
      isFilm: this.film,
      lowPower: this.lowPower,
      renderer: this.rendererName,
      clock: this.clock,
      filmT: this.filmT,
      filmStage: this.filmStage,
      filmIntro,
      filmOutro,
      filmOutroAt: this.outroAt,
      filmWinTimes: [...this.filmWinTimes],
      phase: this.phase,
      pouring: this.pouring,
      boost: this.boost,
      levelNumber: this.levelNumber,
      levelIndex: this.levelIndex,
      levelCardAge: this.clock - this.levelCardStart,
      paletteIndex: this.paletteIndex,
      paletteName: this.palette.name,
      paletteSubtitle: this.palette.subtitle,
      seed: this.spec.seed,
      cols: this.maze.cols,
      rows: this.maze.rows,
      elapsed: this.levelTime,
      winAge: this.winAge,
      winInfo: this.winInfo,
      solveCount: this.solveCount,
      totalSolveTime: this.totalSolveTime,
      lastSolveTime: this.lastSolveTime,
      progress: this.progressSmooth,
      progressTarget: this.progressTarget,
      progressRaw: this.progressTarget,
      basinH: this.basinH,
      pathLen: this.pathLen,
      fps: this.fps,
      particles: this.pCount,
      simW: this.simW,
      simH: this.simH,
      drawW: this.drawW,
      drawH: this.drawH,
      autoNextIn: !this.film && this.phase === 'won' ? Math.max(0, this.autoNextAt - this.clock) : null,
      pointer: this.manual,
    };
  }

  // test / debug helper
  debugReadCell(nx, ny) {
    const gl = this.gl;
    const x = Math.min(this.simW - 1, Math.max(0, Math.floor(nx * this.simW)));
    const y = Math.min(this.simH - 1, Math.max(0, Math.floor(ny * this.simH)));
    const buf = new Float32Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.Hcur.fbo);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, buf);
    const buf2 = new Float32Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.VelC.fbo);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, buf2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { h: buf[0] / this.simScale, vx: buf2[0] / this.simScale, vy: buf2[1] / this.simScale };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameHandle);
    const gl = this.gl;
    try {
      for (const p of [
        this.pAdvect, this.pForces, this.pHeight, this.pCentered, this.pSensor, this.pPInit,
        this.pPUpdate, this.pParticles, this.pScene, this.pBright, this.pBlur, this.pComposite,
      ]) p && p.dispose();
      for (const rt of [...this.H, ...this.U, this.Ua, this.VelC, ...this.P]) rt && rt.dispose();
      for (const rt of [this.sceneRT, this.b1a, this.b1b, this.b2a, this.b2b, this.sensorRT]) rt && rt.dispose();
      for (const t of [this.solidTex, this.sdfTex, this.pathTex]) t && gl.deleteTexture(t);
      if (this.vao) gl.deleteVertexArray(this.vao);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    } catch (e) {
      // ignore teardown errors
    }
  }
}
