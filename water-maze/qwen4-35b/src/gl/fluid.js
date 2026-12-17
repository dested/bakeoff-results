import {
  createContext, Program, Target, PingPong, blit, clearTarget, setBlend,
  getEmptyVAO, getQuadVAO,
} from './util.js';
import {
  VS_QUAD, VS_PARTICLE, VS_PARTICLE_RENDER, FS_SPLAT, FS_PARTICLE,
  FS_INTEGRATE, FS_BG, FS_WALL, FS_WATER, VS_PATH, FS_PATHGLOW,
  FS_EMITTER, FS_FLOW, FS_BRIGHT, FS_BLUR, FS_COMPOSITE,
} from './shaders.js';
import {
  generateMaze, makeWorld, rasterise, buildWallField, solvePath, mulberry32, buildFlowField,
} from './maze.js';

export const DEFAULTS = {
  block: 20,
  cols: 50,
  rows: 26,
  marginX: 40,
  marginTop: 70,
  marginBottom: 60,
  pool: 1200000,
  minPool: 60000,
  maxPool: 3000000,
  spacing: 0.9,
  H: 3.0,
  particleR: 0.85,
  gravity: 290,
  K: 34000,
  visc: 26,
  tension: 0.22,
  vMax: 420,
  aMax: 7000,
  substeps: 3,
  fillTime: 40.0,
  flowSpeed: 220,
  wallCell: 2,
  pathSize: 9,
};

function computeRho0(s, H) {
  let sum = 0;
  const R = Math.ceil(H / s) + 1;
  for (let i = -R; i <= R; i++) {
    for (let j = -R; j <= R; j++) {
      const dx = i * s, dy = j * s;
      const r2 = dx * dx + dy * dy;
      if (r2 <= H * H) sum += Math.exp((-2 * r2) / (H * H));
    }
  }
  return sum;
}

export class Fluid {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.gl = createContext(canvas);
    const gl = this.gl;
    this.cfg = { ...DEFAULTS, ...opts };
    this.cfg.rho0 = computeRho0(this.cfg.spacing, this.cfg.H);

    this.time = 0;
    this.release = 0;
    this.active = this.cfg.pool;
    this.activeFactor = 1;
    this.substeps = this.cfg.substeps;
    this.renderScale = 1;
    this.paused = false;
    this.solved = false;
    this.solveTime = 0;
    this.flowInst = 0;
    this.flowSmooth = 0;
    this.flowCum = 0;
    this.fullTime = 0;
    this.emitDens = 0;
    this.mazeIndex = 0;
    this.emitter = { x: 0, y: 0 };
    this.emitterSize = [280, 16];
    this.emitterVel = [0, -150];
    this.pointerDown = false;
    this.fps = 60;
    this.frameMs = 16;

    this.rw = 2; this.rh = 2;
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.view = [10, 10];

    this.pathAmount = 0;
    this.solveHold = 0;
    this.soloPass = 'all';
    this.accum = 0;
    this.maxSteps = 4;
    this.onSolve = null;
    this.onMaze = null;

    this._initPrograms();
    this._initTargets();
    this.setPool(this.cfg.pool);
    this.setMaze(1);
    this.resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
  }

  _initPrograms() {
    const gl = this.gl;
    this.pSplat = new Program(gl, VS_PARTICLE, FS_SPLAT, 'splat');
    this.pInteg = new Program(gl, VS_QUAD, FS_INTEGRATE, 'integrate');
    this.pPart = new Program(gl, VS_PARTICLE_RENDER, FS_PARTICLE, 'particle');
    this.pBg = new Program(gl, VS_QUAD, FS_BG, 'bg');
    this.pWall = new Program(gl, VS_QUAD, FS_WALL, 'wall');
    this.pWater = new Program(gl, VS_QUAD, FS_WATER, 'water');
    this.pPath = new Program(gl, VS_PATH, FS_PATHGLOW, 'path');
    this.pEmit = new Program(gl, VS_QUAD, FS_EMITTER, 'emit');
    this.pFlow = new Program(gl, VS_QUAD, FS_FLOW, 'flow');
    this.pBright = new Program(gl, VS_QUAD, FS_BRIGHT, 'bright');
    this.pBlur = new Program(gl, VS_QUAD, FS_BLUR, 'blur');
    this.pComp = new Program(gl, VS_QUAD, FS_COMPOSITE, 'comp');
  }

  _initTargets() {
    const gl = this.gl;
    const c = this.cfg;
    this.statePP = new PingPong(gl, 2, 2, {
      internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: 'nearest',
    });
    this.dens = new Target(gl, 4, 4, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this.wall = new Target(gl, 4, 4, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'nearest',
    });
    this.flowF = new Target(gl, 4, 4, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this.flowPP = new PingPong(gl, 4, 4, {
      internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: 'nearest',
    });
    this.emitPP = new PingPong(gl, 4, 4, {
      internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: 'nearest',
    });
    this.scene = new Target(gl, 4, 4, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this.bloomA = new Target(gl, 2, 2, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this.bloomB = new Target(gl, 2, 2, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this.bloomC = new Target(gl, 2, 2, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this.bloomD = new Target(gl, 2, 2, {
      internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: 'linear',
    });
    this._fence = null;
    this._flowBuf = new Float32Array(4 * 4 * 4);
    void c;
  }

  /* ---------------------------------------------------------------- */
  /* Maze                                                              */
  /* ---------------------------------------------------------------- */

  setMaze(seed, cols, rows) {
    const gl = this.gl;
    const c = this.cfg;
    const mc = cols || c.cols;
    const mr = rows || c.rows;
    this.mazeIndex = seed;
    const rand = mulberry32(seed * 7919 + 13);
    const maze = generateMaze(mc, mr, rand);
    const world = makeWorld(mc, mr, c);
    this.dens.resize(world.DW, world.DH);
    this.world = world;

    const ic = 2 + ((rand() * (mc - 4)) | 0);
    const ec = 2 + ((rand() * (mc - 4)) | 0);
    const inlet = { col: ic, row: 0 };
    const exit = { col: ec, row: mr - 1 };
    this.inlet = inlet;
    this.exit = exit;

    const B = world.BLOCK;
    const cellX = (col) => world.mx + (col * 2 + 1) * B + B / 2;
    this.emitter.x = Math.min(
      Math.max(cellX(ic), world.mx + 150),
      world.mx + world.mazeW - 150
    );
    this.emitter.y = world.mazeY + (world.BH - 2) * B + B * 0.5;
    this.collectY = (this.cfg.collectY != null ? this.cfg.collectY : world.mb * 0.55);
    this.exitX = cellX(ec);

    const rast = rasterise(world, maze, inlet, exit, c.wallCell);
    this.wallMask = rast.mask;
    this.wallMW = rast.mw;
    this.wallMH = rast.mh;
    this._uploadWall();
    this._updateView();

    const ff = buildFlowField(world, maze, exit);
    this.flowF.resize(ff.cols, ff.rows);
    {
      const gl2 = this.gl;
      gl2.bindTexture(gl2.TEXTURE_2D, this.flowF.tex);
      gl2.texImage2D(gl2.TEXTURE_2D, 0, gl2.RGBA16F, ff.cols, ff.rows, 0, gl2.RGBA, gl2.FLOAT, ff.data);
      gl2.bindTexture(gl2.TEXTURE_2D, null);
    }
    const path = solvePath(world, maze, inlet, exit);
    this.path = path;
    this._buildPathGeometry(path);

    this.flowRegion = [
      Math.max(0, (this.exitX - 70) / world.DW), 0,
      Math.min(1, (this.exitX + 70) / world.DW),
      Math.min(1, (world.mb + 40) / world.DH),
    ];
    clearTarget(gl, this.flowPP.a, 0, 0, 0, 0);
    clearTarget(gl, this.flowPP.b, 0, 0, 0, 0);
    clearTarget(gl, this.emitPP.a, 0, 0, 0, 0);
    clearTarget(gl, this.emitPP.b, 0, 0, 0, 0);
    this.emitDens = 0;
    this._updateEmitRegion();
    this.flowCum = 0;
    this.flowInst = 0;
    this.flowSmooth = 0;
    this.solved = false;
    this.solveHold = 0;
    this.solveTime = 0;
    this.pathAmount = 0;
    this.resetWater();
  }

  _updateEmitRegion() {
    const w = this.world;
    const ex = this.emitter.x, ey = this.emitter.y;
    this.emitRegion = [
      Math.max(0, (ex - 60) / w.DW), Math.max(0, (ey - 26) / w.DH),
      Math.min(1, (ex + 60) / w.DW), Math.min(1, (ey + 26) / w.DH),
    ];
  }

  _uploadWall() {
    const gl = this.gl;
    this.wallData = buildWallField(this.wallMask, this.wallMW, this.wallMH, this.cfg.wallCell);
    this.wall.resize(this.wallMW, this.wallMH);
    gl.bindTexture(gl.TEXTURE_2D, this.wall.tex);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA16F, this.wallMW, this.wallMH, 0,
      gl.RGBA, gl.FLOAT, this.wallData
    );
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Paint into the solid mask in world coordinates. v=1 adds wall, v=0 removes. */
  paint(wx, wy, radius, v) {
    if (!this.wallMask) return;
    const cell = this.cfg.wallCell;
    const r = Math.max(1, Math.ceil(radius / cell));
    const cx = Math.round(wx / cell);
    const cy = Math.round(wy / cell);
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= this.wallMH) continue;
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= this.wallMW) continue;
        if (dx * dx + dy * dy > r2) continue;
        this.wallMask[y * this.wallMW + x] = v;
      }
    }
    this._wallDirty = true;
  }

  flushWall() {
    if (this._wallDirty) {
      this._wallDirty = false;
      this._uploadWall();
    }
  }

  /** Nearest open point to (wx,wy) using the wall field, for safe emitter placement. */
  nearestOpen(wx, wy) {
    if (!this.wallData) return [wx, wy];
    const cell = this.cfg.wallCell;
    const mw = this.wallMW, mh = this.wallMH;
    const x0 = Math.round(wx / cell), y0 = Math.round(wy / cell);
    if (x0 < 0 || y0 < 0 || x0 >= mw || y0 >= mh) return [wx, wy];
    if (this.wallData[(y0 * mw + x0) * 4] > 6) return [wx, wy];
    for (let r = 1; r <= 40; r++) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const x = Math.round(x0 + Math.cos(ang) * r);
        const y = Math.round(y0 + Math.sin(ang) * r);
        if (x < 0 || y < 0 || x >= mw || y >= mh) continue;
        if (this.wallData[(y * mw + x) * 4] > 8) return [x * cell, y * cell];
      }
    }
    return [wx, wy];
  }

  _buildPathGeometry(path) {
    const gl = this.gl;
    if (!path || path.length < 2) {
      this.pathCount = 0;
      return;
    }
    const pts = [];
    const stepLen = 5;
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    }
    let acc = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, y0] = path[i];
      const [x1, y1] = path[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.max(1, Math.ceil(len / stepLen));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        pts.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (acc + len * t) / Math.max(total, 1));
      }
      acc += len;
    }
    pts.push(path[path.length - 1][0], path[path.length - 1][1], 1);
    const data = new Float32Array(pts);
    this.pathCount = data.length / 3;
    if (!this.pathVAO) {
      this.pathVAO = gl.createVertexArray();
      this.pathBuf = gl.createBuffer();
    }
    gl.bindVertexArray(this.pathVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pathBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
    gl.bindVertexArray(null);
  }

  /* ---------------------------------------------------------------- */
  /* Particles                                                         */
  /* ---------------------------------------------------------------- */

  setPool(n) {
    n = Math.max(this.cfg.minPool, Math.min(this.cfg.maxPool, Math.round(n)));
    if (n === this.cfg.pool && this.statePP.w > 2) return;
    this.cfg.pool = n;
    this.activeFactor = 1;
    this.active = n;
    const pw = Math.ceil(Math.sqrt(n * 1.4));
    const ph = Math.ceil(n / pw);
    this.ptex = [pw, ph];
    this.statePP.resize(pw, ph);
    this._initState();
  }

  _initState() {
    const gl = this.gl;
    const [pw, ph] = this.ptex;
    const n = pw * ph;
    const data = new Float32Array(n * 4);
    const ex = this.emitter.x, ey = this.emitter.y;
    const [sw, sh] = this.emitterSize;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      data[o] = ex + (Math.random() - 0.5) * sw;
      data[o + 1] = ey + (Math.random() - 0.5) * sh;
      data[o + 2] = 0;
      data[o + 3] = -40 - Math.random() * 40;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.statePP.a.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, pw, ph, 0, gl.RGBA, gl.FLOAT, data);
    gl.bindTexture(gl.TEXTURE_2D, this.statePP.b.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, pw, ph, 0, gl.RGBA, gl.FLOAT, data);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.release = 0;
  }

  resetWater() {
    this._initState();
  }

  /* ---------------------------------------------------------------- */
  /* Sizing                                                            */
  /* ---------------------------------------------------------------- */

  resize(w, h) {
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let scale = dpr * this.renderScale;
    const maxPx = 4200000;
    let cw = Math.max(2, Math.round(w * scale));
    let ch = Math.max(2, Math.round(h * scale));
    if (cw * ch > maxPx) {
      const k = Math.sqrt(maxPx / (cw * ch));
      cw = Math.max(2, Math.round(cw * k));
      ch = Math.max(2, Math.round(ch * k));
    }
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.canvas.height !== ch) this.canvas.height = ch;
    this.rw = cw; this.rh = ch;
    this.scene.resize(cw, ch);
    this.bloomA.resize(Math.ceil(cw / 2), Math.ceil(ch / 2));
    this.bloomB.resize(Math.ceil(cw / 2), Math.ceil(ch / 2));
    this.bloomC.resize(Math.ceil(cw / 4), Math.ceil(ch / 4));
    this.bloomD.resize(Math.ceil(cw / 4), Math.ceil(ch / 4));
    this._updateView();
    void gl;
  }

  _updateView() {
    const w = this.world;
    const aspect = this.rw / Math.max(1, this.rh);
    const da = w.DW / w.DH;
    const z = Math.max(0.2, this.cam.zoom);
    let vw, vh;
    if (aspect > da) { vh = w.DH / z; vw = vh * aspect; }
    else { vw = w.DW / z; vh = vw / aspect; }
    this.view = [vw, vh];
    this.cam.x = Math.min(Math.max(this.cam.x, vw * 0.5), w.DW - vw * 0.5);
    this.cam.y = Math.min(Math.max(this.cam.y, vh * 0.5), w.DH - vh * 0.5);
    if (z <= 1.0001) { this.cam.x = w.DW / 2; this.cam.y = w.DH / 2; }
  }

  setCamera(x, y, zoom) {
    this.cam.x = x; this.cam.y = y; this.cam.zoom = zoom;
    this._updateView();
  }

  /* ---------------------------------------------------------------- */
  /* Simulation                                                        */
  /* ---------------------------------------------------------------- */

  update(dt) {
    this.time += dt;
    if (!this.paused) {
      const baseRate = this.cfg.pool / this.cfg.fillTime;
      const head = this.cfg.rho0 * 1.45 - this.emitDens;
      const gate = Math.max(0.05, Math.min(1, head / (this.cfg.rho0 * 0.7)));
      this.emitGate = gate;
      this.release = Math.min(1, this.release + (baseRate * gate * dt) / this.cfg.pool);
      this.accum += dt;
      const FIXED = 1 / 60;
      let n = 0;
      while (this.accum >= FIXED && n < this.maxSteps) {
        this.step();
        this.accum -= FIXED;
        n++;
      }
      if (this.accum > 0.25) this.accum = 0;
    }
    this._pollSensors();
    this._updateEmitRegion();

    if (this.release >= 1 && this.fullTime === 0) this.fullTime = this.time;
    const thresh = this.cfg.rho0 * 0.05;
    if (this.flowSmooth > thresh) this.solveHold += dt;
    else this.solveHold = Math.max(0, this.solveHold - dt * 1.6);
    const timedOut = this.fullTime > 0 && this.time - this.fullTime > 7;
    if (!this.solved && (this.solveHold > 0.55 || timedOut)) {
      this.solved = true;
      this.solveTime = this.time;
      if (this.onSolve) this.onSolve();
    }
    const target = this.solved ? 1 : 0;
    this.pathAmount += (target - this.pathAmount) * Math.min(1, dt * 2.6);
  }

  step() {
    this.stepCount = (this.stepCount || 0) + 1;
    const gl = this.gl;
    const c = this.cfg;
    const sub = Math.max(1, this.substeps | 0);
    const dt = (1 / 60) / sub;
    const [pw, ph] = this.ptex;
    const rows = Math.min(ph, Math.ceil(this.active / pw));

    for (let s = 0; s < sub; s++) {
      clearTarget(gl, this.dens, 0, 0, 0, 0);

      this.dens.bind();
      setBlend(gl, 'add');
      gl.bindVertexArray(getEmptyVAO(gl));
      this.pSplat.use().set({
        uState: { tex: this.statePP.read.tex, unit: 0 },
        uPTex: [pw, ph],
        uPointSize: c.H * 2,
        uScale: 1,
        uRelease: this.release,
        uActive: this.active,
        uRho0: c.rho0,
        uDomain: [this.world.DW, this.world.DH],
        uView: [this.world.DW, this.world.DH],
        uCam: [this.world.DW / 2, this.world.DH / 2],
        uMass: 1,
        uH: c.H,
      });
      gl.drawArrays(gl.POINTS, 0, this.active);
      setBlend(gl, 'off');

      this.statePP.write.bind();
      gl.viewport(0, 0, pw, rows);
      gl.bindVertexArray(getQuadVAO(gl));
      this.pInteg.use().set({
        uDomain: [this.world.DW, this.world.DH],
        uState: { tex: this.statePP.read.tex, unit: 0 },
        uFlow: { tex: this.flowF.tex, unit: 1 },
        uMaze: [this.world.mx, this.world.mazeY, this.world.mazeW, this.world.mazeH],
        uPTex: [pw, ph],
        uDt: dt,
        uGravity: c.gravity,
        uK: c.K,
        uRho0: c.rho0,
        uVisc: c.visc,
        uTension: c.tension,
        uFlowSpeed: c.flowSpeed,
        uRelease: this.release,
        uActive: this.active,
        uEmit: [this.emitter.x, this.emitter.y],
        uEmitSize: this.emitterSize,
        uEmitVel: this.emitterVel,
        uCollectY: this.collectY,
        uTime: this.time,
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.statePP.swap();
    }
    gl.bindVertexArray(null);
    this._sensorPass(this.flowPP, this.flowRegion, dt, 0.965, 'flow');
    this._sensorPass(this.emitPP, this.emitRegion, dt, 0.90, 'emit');
  }

  _sensorPass(pp, region, dt, decay, key) {
    const gl = this.gl;
    pp.write.bind();
    this.pFlow.use().set({
      uDens: { tex: this.dens.tex, unit: 0 },
      uPrev: { tex: pp.read.tex, unit: 1 },
      uRegion: region,
      uDt: dt,
      uDecay: decay,
    });
    gl.bindVertexArray(getQuadVAO(gl));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pp.swap();
    gl.bindVertexArray(null);

    const fk = '_fence_' + key;
    if (this[fk]) gl.deleteSync(this[fk]);
    this[fk] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this['_target_' + key] = pp.read;
    gl.flush();
  }

  _pollSensors() {
    this._pollSensor('flow');
    this._pollSensor('emit');
  }

  _pollSensor(key) {
    const gl = this.gl;
    const fk = '_fence_' + key;
    if (!this[fk]) return;
    const st = gl.clientWaitSync(this[fk], 0, 0);
    if (st === gl.TIMEOUT_EXPIRED) return;
    gl.deleteSync(this[fk]);
    this[fk] = null;
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this['_target_' + key].fbo);
      gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.FLOAT, this._flowBuf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      let inst = 0, cum = 0, sm = 0;
      for (let i = 0; i < 16; i++) {
        inst += this._flowBuf[i * 4];
        cum += this._flowBuf[i * 4 + 1];
        sm += this._flowBuf[i * 4 + 2];
      }
      if (key === 'flow') {
        this.flowInst = inst / 16;
        this.flowCum = cum / 16;
        this.flowSmooth = sm / 16;
      } else {
        this.emitDens = inst / 16;
      }
    } catch (e) {
      this._flowFailed = true;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Rendering                                                         */
  /* ---------------------------------------------------------------- */

  render() {
    const gl = this.gl;
    const c = this.cfg;
    const w = this.world;
    const dom = [w.DW, w.DH];
    const view = this.view;
    const cam = [this.cam.x, this.cam.y];
    const pixScale = this.rh / view[1];

    clearTarget(gl, this.scene, 0, 0, 0, 1);

    const pal = this.palette || {
      shallow: [0.10, 0.62, 0.88], deep: [0.015, 0.16, 0.44],
      edge: [0.16, 0.62, 0.98], bgA: [0.035, 0.055, 0.098], bgB: [0.006, 0.010, 0.024],
      path: [0.35, 0.95, 1.0], emit: [0.45, 0.9, 1.0], foam: [0.82, 0.95, 1.0],
    };
    const solo = this.soloPass;
    if (solo !== 'wall' && solo !== 'water' && solo !== 'part') {
      this.pBg.use().set({
        uDomain: dom, uView: view, uCam: cam, uTime: this.time,
        uBgA: pal.bgA, uBgB: pal.bgB,
      });
      blit(gl, this.pBg, this.scene);
    }

    setBlend(gl, 'off');
    if (solo !== 'water' && solo !== 'part') this.pWall.use().set({
      uDomain: dom, uView: view, uCam: cam, uTime: this.time,
      uWall: { tex: this.wall.tex, unit: 0 },
      uWallCol: [0.055, 0.075, 0.115],
      uEdgeCol: pal.edge,
    });
    if (solo !== 'water' && solo !== 'part') blit(gl, this.pWall, this.scene);

    setBlend(gl, 'premul');
    if (solo !== 'wall' && solo !== 'part') this.pWater.use().set({
      uDomain: dom, uView: view, uCam: cam, uTime: this.time,
      uDens: { tex: this.dens.tex, unit: 0 },
      uRho0: c.rho0,
      uShallow: pal.shallow,
      uDeep: pal.deep,
      uFoam: pal.foam || [0.82, 0.95, 1.0],
    });
    if (solo !== 'wall' && solo !== 'part') blit(gl, this.pWater, this.scene);

    setBlend(gl, 'add');

    if (this.pathCount > 0 && this.pathAmount > 0.001) {
      gl.bindVertexArray(this.pathVAO);
      this.pPath.use().set({
        uView: view, uCam: cam, uScale: pixScale,
        uSize: c.pathSize, uTime: this.time,
        uAmount: this.pathAmount, uCol: pal.path,
      });
      gl.drawArrays(gl.POINTS, 0, this.pathCount);
      gl.bindVertexArray(null);
    }

    // emitter glow (scissored to a small rect)
    {
      const sx = ((this.emitter.x - cam[0]) / view[0] + 0.5) * this.rw;
      const sy = ((this.emitter.y - cam[1]) / view[1] + 0.5) * this.rh;
      const r = 190 * pixScale;
      const x0 = Math.max(0, Math.floor(sx - r));
      const y0 = Math.max(0, Math.floor(sy - r));
      const x1 = Math.min(this.rw, Math.ceil(sx + r));
      const y1 = Math.min(this.rh, Math.ceil(sy + r));
      if (x1 > x0 && y1 > y0) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x0, y0, x1 - x0, y1 - y0);
        this.pEmit.use().set({
          uDomain: dom, uView: view, uCam: cam, uTime: this.time,
          uEmit: [this.emitter.x, this.emitter.y],
          uEmitSize: this.emitterSize,
          uRate: this.release > 0.001 ? 1 : 0,
          uCol: pal.emit,
        });
        blit(gl, this.pEmit, this.scene);
        gl.disable(gl.SCISSOR_TEST);
      }
    }

    // particles
    if (solo !== 'wall' && solo !== 'water') {
    gl.bindVertexArray(getEmptyVAO(gl));
    this.pPart.use().set({
      uState: { tex: this.statePP.read.tex, unit: 0 },
      uDens: { tex: this.dens.tex, unit: 1 },
      uPTex: this.ptex,
      uPointSize: 2.4,
      uScale: pixScale,
      uRelease: this.release,
      uActive: this.active,
      uRho0: c.rho0,
      uDomain: dom, uView: view, uCam: cam,
      uAlpha: 0.085,
      uCool: pal.shallow,
      uHot: [0.78, 0.97, 1.0],
    });
    gl.drawArrays(gl.POINTS, 0, this.active);
    }
    setBlend(gl, 'off');

    // bloom
    if (solo !== 'all') {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.rw, this.rh);
      this.pComp.use().set({
        uScene: { tex: this.scene.tex, unit: 0 },
        uBloomA: { tex: this.bloomA.tex, unit: 1 },
        uBloomB: { tex: this.bloomD.tex, unit: 2 },
        uBloom: 0.0, uTime: this.time, uExposure: 1.06, uRes: [this.rw, this.rh],
      });
      gl.bindVertexArray(getQuadVAO(gl));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
      if (this._debug) this._debugRead();
      return;
    }
    this.pBright.use().set({
      uTex: { tex: this.scene.tex, unit: 0 },
      uTexel: [1 / this.rw, 1 / this.rh],
      uThreshold: 0.62,
    });
    blit(gl, this.pBright, this.bloomA);
    const bw = this.bloomA.w, bh = this.bloomA.h;
    this.pBlur.use().set({ uTex: { tex: this.bloomA.tex, unit: 0 }, uDir: [1.6 / bw, 0] });
    blit(gl, this.pBlur, this.bloomB);
    this.pBlur.use().set({ uTex: { tex: this.bloomB.tex, unit: 0 }, uDir: [0, 1.6 / bh] });
    blit(gl, this.pBlur, this.bloomA);

    this.pBlur.use().set({ uTex: { tex: this.bloomA.tex, unit: 0 }, uDir: [2.4 / bw, 0] });
    blit(gl, this.pBlur, this.bloomC);
    this.pBlur.use().set({ uTex: { tex: this.bloomC.tex, unit:0 }, uDir: [0, 2.4 / bh] });
    blit(gl, this.pBlur, this.bloomD);
    this.pBlur.use().set({ uTex: { tex: this.bloomD.tex, unit: 0 }, uDir: [3.2 / this.bloomC.w, 0] });
    blit(gl, this.pBlur, this.bloomC);
    this.pBlur.use().set({ uTex: { tex: this.bloomC.tex, unit: 0 }, uDir: [0, 3.2 / this.bloomD.h] });
    blit(gl, this.pBlur, this.bloomD);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.rw, this.rh);
    this.pComp.use().set({
      uScene: { tex: this.scene.tex, unit: 0 },
      uBloomA: { tex: this.bloomA.tex, unit: 1 },
      uBloomB: { tex: this.bloomD.tex, unit: 2 },
      uBloom: 0.85,
      uTime: this.time,
      uExposure: 1.06,
      uRes: [this.rw, this.rh],
    });
    gl.bindVertexArray(getQuadVAO(gl));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    if (this._debug) this._debugRead();
  }

  _debugRead() {
    const gl = this.gl;
    const px = new Uint8Array(4);
    gl.readPixels(Math.floor(this.rw / 2), Math.floor(this.rh / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.lastPx = Array.from(px);
    this.lastErr = gl.getError();
  }

  debugStats() {
    const gl = this.gl;
    const [pw, ph] = this.ptex;
    const buf = new Float32Array(pw * ph * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.statePP.read.fbo);
    gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.FLOAT, buf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, sp = 0, n = 0, nan = 0;
    for (let i = 0; i < pw * ph; i++) {
      const x = buf[i * 4], y = buf[i * 4 + 1], vx = buf[i * 4 + 2], vy = buf[i * 4 + 3];
      if (!Number.isFinite(x) || !Number.isFinite(y)) { nan++; continue; }
      if (x < -1e6 || x > this.world.DW + 1e6) continue;
      minx = Math.min(minx, x); maxx = Math.max(maxx, x);
      miny = Math.min(miny, y); maxy = Math.max(maxy, y);
      sp += Math.hypot(vx, vy); n++;
    }
    const dw = 48, dh = 48;
    const dbuf = new Float32Array(dw * dh * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.dens.fbo);
    gl.readPixels(Math.floor(this.world.DW / 2 - dw / 2), Math.floor(this.world.DH / 2 - dh / 2), dw, dh, gl.RGBA, gl.FLOAT, dbuf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let dmin = 1e9, dmax = -1e9, dsum = 0;
    for (let i = 0; i < dw * dh; i++) {
      const d = dbuf[i * 4];
      dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); dsum += d;
    }
    const wb = new Float32Array(4);
    const samp = (x, y) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.wall.fbo);
      gl.readPixels(Math.max(0,Math.min(this.wall.w-1,Math.round(x))), Math.max(0,Math.min(this.wall.h-1,Math.round(y))), 1,1, gl.RGBA, gl.FLOAT, wb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return [+wb[0].toFixed(2), +wb[1].toFixed(2), +wb[2].toFixed(2), +wb[3].toFixed(2)];
    };
    const wallAt = { emit: samp(this.emitter.x, this.emitter.y), mid: samp(this.world.DW/2, this.world.DH/2), corner: samp(5,5) };
    const grab = (i) => [ +buf[i*4].toFixed(1), +buf[i*4+1].toFixed(1), +buf[i*4+2].toFixed(2), +buf[i*4+3].toFixed(2) ];
    const first = [grab(0), grab(100), grab(Math.floor(pw*ph/2))];
    const hist = new Array(10).fill(0);
    for (let i = 0; i < pw * ph; i++) {
      const y = buf[i * 4 + 1];
      if (!Number.isFinite(y) || y < -1e6 || y > this.world.DH + 1e6) continue;
      hist[Math.min(9, Math.max(0, Math.floor((y / this.world.DH) * 10)))]++;
    }
    return {
      hist, first, wallAt,
      active: this.active, paused: !!this.paused, steps: this.stepCount || 0,
      simTime: +this.time.toFixed(2),
      n, nan, release: +this.release.toFixed(3),
      bbox: [Math.round(minx), Math.round(miny), Math.round(maxx), Math.round(maxy)],
      avgspeed: +(sp / Math.max(1, n)).toFixed(1),
      dens: { min: +dmin.toFixed(2), max: +dmax.toFixed(2), avg: +(dsum / (dw * dh)).toFixed(2) },
      rho0: +this.cfg.rho0.toFixed(2),
      flowSmooth: +this.flowSmooth.toFixed(2),
      solved: this.solved,
    };
  }

  dispose() {
    const gl = this.gl;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
  }
}