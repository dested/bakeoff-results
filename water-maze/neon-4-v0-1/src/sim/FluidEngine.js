import { GRID_W, GRID_H, generateMaze, editMazeMask } from "./maze.js";
import {
  FULLSCREEN_VS,
  P2G_VS,
  P2G_FS,
  GRID_NORMALIZE_FS,
  DIVERGENCE_FS,
  PRESSURE_WARMSTART_FS,
  PRESSURE_SOR_FS,
  PROJECT_FS,
  ADVECT_PARTICLES_FS,
  PATH_TRACER_FS,
  EXIT_DETECT_FS,
  RENDER_SPLAT_VS,
  RENDER_SPLAT_FS,
  COMPOSITE_FS,
} from "./shaders.js";

export const CAPACITY_PRESETS = {
  "500k": {
    label: "524K",
    texW: 1024,
    texH: 512,
    maxParticles: 1024 * 512,
    restDensity: 9.0,
    baseSpawnPerFrame: 320,
    pointSize: 4.0,
  },
  "1m": {
    label: "1.05M",
    texW: 1024,
    texH: 1024,
    maxParticles: 1024 * 1024,
    restDensity: 15.5,
    baseSpawnPerFrame: 560,
    pointSize: 3.5,
  },
  "2m": {
    label: "2.10M",
    texW: 2048,
    texH: 1024,
    maxParticles: 2048 * 1024,
    restDensity: 24.0,
    baseSpawnPerFrame: 920,
    pointSize: 3.2,
  },
};

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error:\n${log}`);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error:\n${log}`);
  }
  // Cache uniform locations
  const uniforms = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (info) {
      uniforms[info.name] = gl.getUniformLocation(prog, info.name);
    }
  }
  return { prog, uniforms };
}

function createTexture(gl, width, height, internalFormat, format, type, filter, data = null) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, data);
  return tex;
}

function createFBO(gl, textures) {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  const drawBuffers = [];
  for (let i = 0; i < textures.length; i++) {
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0 + i,
      gl.TEXTURE_2D,
      textures[i],
      0
    );
    drawBuffers.push(gl.COLOR_ATTACHMENT0 + i);
  }
  gl.drawBuffers(drawBuffers);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return fbo;
}

export class FluidEngine {
  constructor(canvas, initialConfig = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error("WebGL2 is required to run the million-particle fluid simulation.");
    }
    this.gl = gl;

    // Require floating-point render targets (universal on modern WebGL2)
    const extCBF = gl.getExtension("EXT_color_buffer_float");
    if (!extCBF) {
      throw new Error("EXT_color_buffer_float is required for GPU fluid simulation.");
    }
    // Optional extensions
    gl.getExtension("EXT_float_blend");
    gl.getExtension("OES_texture_float_linear");

    this.gridW = GRID_W;
    this.gridH = GRID_H;
    this.velW = GRID_W + 1;
    this.velH = GRID_H + 1;
    this.fluidW = GRID_W * 2;
    this.fluidH = GRID_H * 2;

    // Simulation settings
    this.capacityKey = initialConfig.capacityKey || "1m";
    this.mazeSize = initialConfig.mazeSize || "medium";
    this.mazeStyle = initialConfig.mazeStyle || "classic";
    this.gravityMode = initialConfig.gravityMode || "gravity"; // 'gravity' | 'zerog'
    this.faucetOn = initialConfig.faucetOn ?? true;
    this.flowRate = initialConfig.flowRate ?? 1.25;
    this.paused = false;
    this.showPath = initialConfig.showPath ?? true;
    this.visualMode = initialConfig.visualMode ?? 0; // 0 = realistic water, 1 = pressure lens
    this.sorIterations = 24; // 24 full Red-Black SOR pairs = 48 half-passes

    // Interactive cursor state
    this.pointer = {
      active: false,
      hover: false,
      gx: -100,
      gy: -100,
      prevGx: -100,
      prevGy: -100,
      vx: 0,
      vy: 0,
      tool: "pour", // 'pour' | 'wall' | 'erase' | 'stir'
      brushRadius: 6.0,
    };

    // Runtime stats
    this.time = 0;
    this.frameCount = 0;
    this.spawnCursor = 0;
    this.activeCount = 0;
    this.solved = false;
    this.solveElapsed = 0;
    this.solvedGlow = 0;
    this.exitFlowRate = 0;
    this.simElapsed = 0;

    this._readBuf = new Uint8Array(4);
    this._resources = { textures: [], fbos: [], programs: [] };

    // Empty VAO required by WebGL2 for vertex-ID-only draw calls
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this._initPrograms();
    this._initGridResources();
    this._initParticleResources(this.capacityKey);

    this.generateNewMaze(this.mazeSize, this.mazeStyle);
  }

  _trackProg(p) {
    this._resources.programs.push(p.prog);
    return p;
  }

  _trackTex(t) {
    this._resources.textures.push(t);
    return t;
  }

  _trackFbo(f) {
    this._resources.fbos.push(f);
    return f;
  }

  _initPrograms() {
    const gl = this.gl;
    this.progs = {
      p2g: this._trackProg(createProgram(gl, P2G_VS, P2G_FS)),
      normalize: this._trackProg(createProgram(gl, FULLSCREEN_VS, GRID_NORMALIZE_FS)),
      divergence: this._trackProg(createProgram(gl, FULLSCREEN_VS, DIVERGENCE_FS)),
      warmStart: this._trackProg(createProgram(gl, FULLSCREEN_VS, PRESSURE_WARMSTART_FS)),
      sor: this._trackProg(createProgram(gl, FULLSCREEN_VS, PRESSURE_SOR_FS)),
      project: this._trackProg(createProgram(gl, FULLSCREEN_VS, PROJECT_FS)),
      advect: this._trackProg(createProgram(gl, FULLSCREEN_VS, ADVECT_PARTICLES_FS)),
      pathTracer: this._trackProg(createProgram(gl, FULLSCREEN_VS, PATH_TRACER_FS)),
      exitDetect: this._trackProg(createProgram(gl, FULLSCREEN_VS, EXIT_DETECT_FS)),
      renderSplat: this._trackProg(createProgram(gl, RENDER_SPLAT_VS, RENDER_SPLAT_FS)),
      composite: this._trackProg(createProgram(gl, FULLSCREEN_VS, COMPOSITE_FS)),
    };
  }

  _initGridResources() {
    const gl = this.gl;
    const { gridW, gridH, velW, velH, fluidW, fluidH } = this;

    // 1. Maze SDF (R32F, NEAREST — manual bilinear in shaders)
    this.sdfTex = this._trackTex(
      createTexture(gl, gridW, gridH, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST)
    );

    // 2. P2G additive accumulation targets (RGBA16F — core blendable in WebGL2!)
    this.velAccumTex = this._trackTex(
      createTexture(gl, velW, velH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST)
    );
    this.densityTex = this._trackTex(
      createTexture(gl, velW, velH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST)
    );
    this.p2gFbo = this._trackFbo(createFBO(gl, [this.velAccumTex, this.densityTex]));

    // 3. Normalized MAC velocities (RGBA32F, NEAREST)
    this.velOldTex = this._trackTex(
      createTexture(gl, velW, velH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)
    );
    this.velNewTex = this._trackTex(
      createTexture(gl, velW, velH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)
    );
    this.velProjTex = this._trackTex(
      createTexture(gl, velW, velH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)
    );
    this.normFbo = this._trackFbo(createFBO(gl, [this.velOldTex, this.velNewTex]));
    this.projFbo = this._trackFbo(createFBO(gl, [this.velProjTex]));

    // 4. Divergence & fluid mask (RGBA32F, NEAREST)
    this.divTex = this._trackTex(
      createTexture(gl, gridW, gridH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)
    );
    this.divFbo = this._trackFbo(createFBO(gl, [this.divTex]));

    // 5. Pressure ping-pong (R32F, NEAREST)
    this.pressureTex = [
      this._trackTex(createTexture(gl, gridW, gridH, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST)),
      this._trackTex(createTexture(gl, gridW, gridH, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST)),
    ];
    this.pressureFbo = [
      this._trackFbo(createFBO(gl, [this.pressureTex[0]])),
      this._trackFbo(createFBO(gl, [this.pressureTex[1]])),
    ];
    this.pressureIdx = 0;

    // 6. Physics-based upstream solved-path tracer ping-pong (RG32F)
    this.pathTex = [
      this._trackTex(createTexture(gl, gridW, gridH, gl.RG32F, gl.RG, gl.FLOAT, gl.NEAREST)),
      this._trackTex(createTexture(gl, gridW, gridH, gl.RG32F, gl.RG, gl.FLOAT, gl.NEAREST)),
    ];
    this.pathFbo = [
      this._trackFbo(createFBO(gl, [this.pathTex[0]])),
      this._trackFbo(createFBO(gl, [this.pathTex[1]])),
    ];
    this.pathIdx = 0;

    // 7. 1x1 Exit detector FBO (RGBA8 — universally readable via readPixels)
    this.exitTex = this._trackTex(
      createTexture(gl, 1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST)
    );
    this.exitFbo = this._trackFbo(createFBO(gl, [this.exitTex]));

    // 8. High-res Screen-Space Fluid Surface Field (2x grid resolution, RGBA16F LINEAR + additive blend!)
    this.fluidFieldTex = this._trackTex(
      createTexture(gl, fluidW, fluidH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR)
    );
    this.fluidFieldFbo = this._trackFbo(createFBO(gl, [this.fluidFieldTex]));
  }

  _initParticleResources(capacityKey) {
    const gl = this.gl;
    // Clean up existing particle textures/FBOs if resizing capacity
    if (this.partTex) {
      for (const t of this.partTex) gl.deleteTexture(t);
      for (const f of this.partFbo) gl.deleteFramebuffer(f);
    }

    const preset = CAPACITY_PRESETS[capacityKey] || CAPACITY_PRESETS["1m"];
    this.capacityKey = capacityKey;
    this.preset = preset;
    this.partW = preset.texW;
    this.partH = preset.texH;
    this.maxParticles = preset.maxParticles;

    // Initialize all particles to inactive (-100, -100, 0, 0)
    const initData = new Float32Array(this.maxParticles * 4);
    for (let i = 0; i < this.maxParticles; i++) {
      initData[i * 4] = -100.0;
      initData[i * 4 + 1] = -100.0;
    }

    this.partTex = [
      createTexture(gl, this.partW, this.partH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, initData),
      createTexture(gl, this.partW, this.partH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, initData),
    ];
    this.partFbo = [
      createFBO(gl, [this.partTex[0]]),
      createFBO(gl, [this.partTex[1]]),
    ];
    this.partIdx = 0;
    this.spawnCursor = 0;
    this.activeCount = 0;
  }

  setCapacity(capacityKey) {
    if (capacityKey === this.capacityKey) return;
    this._initParticleResources(capacityKey);
    this._clearGridFields();
    this._resetSolveStats();
  }

  _clearGridFields() {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    const clearFbo = (fbo, w, h) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    };
    clearFbo(this.pressureFbo[0], this.gridW, this.gridH);
    clearFbo(this.pressureFbo[1], this.gridW, this.gridH);
    clearFbo(this.pathFbo[0], this.gridW, this.gridH);
    clearFbo(this.pathFbo[1], this.gridW, this.gridH);
    clearFbo(this.fluidFieldFbo, this.fluidW, this.fluidH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _resetSolveStats() {
    this.solved = false;
    this.solveElapsed = 0;
    this.solvedGlow = 0;
    this.exitFlowRate = 0;
    this.simElapsed = 0;
  }

  clearWater() {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.partFbo[i]);
      gl.viewport(0, 0, this.partW, this.partH);
      gl.clearColor(-100.0, -100.0, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    this.spawnCursor = 0;
    this.activeCount = 0;
    this._clearGridFields();
    this._resetSolveStats();
  }

  uploadMazeSDF() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.sdfTex);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      this.gridW,
      this.gridH,
      gl.RED,
      gl.FLOAT,
      this.maze.sdf
    );
  }

  generateNewMaze(sizeKey = this.mazeSize, style = this.mazeStyle, seed = Date.now()) {
    this.mazeSize = sizeKey;
    this.mazeStyle = style;
    this.maze = generateMaze({ sizeKey, style, seed });
    this.uploadMazeSDF();
    this.clearWater();
  }

  // Interactive maze wall editing in grid coordinates
  paintMaze(gx, gy, isSolid) {
    const r = this.pointer.brushRadius;
    const changed = editMazeMask(this.maze, gx, gy, r, isSolid);
    if (changed) {
      this.uploadMazeSDF();
    }
  }

  // Convert client CSS coordinates on canvas -> simulation grid coordinates (y-up)
  clientToGrid(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const u = (clientX - rect.left) / Math.max(rect.width, 1);
    const v = 1.0 - (clientY - rect.top) / Math.max(rect.height, 1);
    return {
      gx: Math.max(0, Math.min(this.gridW, u * this.gridW)),
      gy: Math.max(0, Math.min(this.gridH, v * this.gridH)),
    };
  }

  updatePointer(clientX, clientY, isDown) {
    const { gx, gy } = this.clientToGrid(clientX, clientY);
    const p = this.pointer;
    p.hover = true;
    if (p.prevGx >= 0) {
      p.vx = Math.max(-140, Math.min(140, (gx - p.prevGx) * 45));
      p.vy = Math.max(-140, Math.min(140, (gy - p.prevGy) * 45));
    }
    p.prevGx = gx;
    p.prevGy = gy;
    p.gx = gx;
    p.gy = gy;
    p.active = isDown;

    if (isDown && (p.tool === "wall" || p.tool === "erase")) {
      this.paintMaze(gx, gy, p.tool === "wall");
    }
  }

  endPointer() {
    this.pointer.active = false;
    this.pointer.vx = 0;
    this.pointer.vy = 0;
  }

  leavePointer() {
    this.pointer.hover = false;
    this.pointer.active = false;
    this.pointer.prevGx = -100;
    this.pointer.prevGy = -100;
  }

  _bindTex(unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  step(rawDt) {
    const gl = this.gl;
    // Clamp dt strictly to keep FLIP rock-solid even on hiccups or tab switches
    const dt = Math.min(Math.max(rawDt, 0.004), 1 / 60);

    if (!this.paused) {
      this.time += dt;
      this.frameCount++;
      if (this.activeCount > 0 && !this.solved) {
        this.simElapsed += dt;
      }

      const { gridW, gridH, velW, velH, preset, maze } = this;
      const isZeroG = this.gravityMode === "zerog";

      // Compute spawn counts for top faucet and interactive pour hose
      // Shader guards `p.x < -10.0`, so wrapping around maxParticles only refills drained slots!
      let faucetSpawn = 0;
      let mouseSpawn = 0;

      if (this.faucetOn) {
        faucetSpawn = Math.round(preset.baseSpawnPerFrame * this.flowRate);
      }

      const mousePouring = this.pointer.active && this.pointer.tool === "pour";
      if (mousePouring) {
        mouseSpawn = Math.round(preset.baseSpawnPerFrame * Math.max(0.85, this.flowRate * 0.9));
      }

      const totalSpawn = Math.min(this.maxParticles, faucetSpawn + mouseSpawn);
      const spawnStart = this.spawnCursor;
      if (totalSpawn > 0) {
        this.spawnCursor = (this.spawnCursor + totalSpawn) % this.maxParticles;
        this.activeCount = Math.min(this.maxParticles, this.activeCount + totalSpawn);
      }

      // -----------------------------------------------------------------------
      // PASS 1: P2G Splat (All active particles -> MAC Grid u, v, density)
      // -----------------------------------------------------------------------
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.p2gFbo);
      gl.viewport(0, 0, velW, velH);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      if (this.activeCount > 0) {
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ONE, gl.ONE);

        const p2g = this.progs.p2g;
        gl.useProgram(p2g.prog);
        this._bindTex(0, this.partTex[this.partIdx]);
        gl.uniform1i(p2g.uniforms.uParticles, 0);
        gl.uniform2i(p2g.uniforms.uPartTexSize, this.partW, this.partH);
        gl.uniform2f(p2g.uniforms.uVelGridSize, velW, velH);
        gl.drawArrays(gl.POINTS, 0, this.activeCount);
        gl.disable(gl.BLEND);
      }

      // -----------------------------------------------------------------------
      // PASS 2: Normalize MAC Velocity + External Forces + Solid Wall BC
      // -----------------------------------------------------------------------
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.normFbo);
      gl.viewport(0, 0, velW, velH);
      const norm = this.progs.normalize;
      gl.useProgram(norm.prog);
      this._bindTex(0, this.velAccumTex);
      this._bindTex(1, this.sdfTex);
      gl.uniform1i(norm.uniforms.uVelAccum, 0);
      gl.uniform1i(norm.uniforms.uSdf, 1);
      gl.uniform2i(norm.uniforms.uGridSize, gridW, gridH);
      gl.uniform1f(norm.uniforms.uDt, dt);
      gl.uniform2f(norm.uniforms.uGravity, 0.0, isZeroG ? 0.0 : -185.0);
      gl.uniform2f(norm.uniforms.uInletPos, maze.inlet.x, maze.inlet.y);
      gl.uniform1f(norm.uniforms.uInletRadius, maze.inlet.radius);
      gl.uniform1f(norm.uniforms.uPressurized, isZeroG ? 1.0 : 0.0);
      gl.uniform1f(norm.uniforms.uFaucetOn, this.faucetOn ? 1.0 : 0.0);
      gl.uniform1f(norm.uniforms.uFlowRate, this.flowRate);
      const stirActive = this.pointer.active && this.pointer.tool === "stir";
      gl.uniform4f(
        norm.uniforms.uMouseForce,
        this.pointer.gx,
        this.pointer.gy,
        stirActive ? this.pointer.vx : 0,
        stirActive ? this.pointer.vy : 0
      );
      gl.uniform1f(norm.uniforms.uMouseRadius, stirActive ? this.pointer.brushRadius * 2.2 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // -----------------------------------------------------------------------
      // PASS 3: Divergence + Density Drift Compensation
      // -----------------------------------------------------------------------
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.divFbo);
      gl.viewport(0, 0, gridW, gridH);
      const divP = this.progs.divergence;
      gl.useProgram(divP.prog);
      this._bindTex(0, this.velNewTex);
      this._bindTex(1, this.densityTex);
      this._bindTex(2, this.sdfTex);
      gl.uniform1i(divP.uniforms.uVel, 0);
      gl.uniform1i(divP.uniforms.uDensity, 1);
      gl.uniform1i(divP.uniforms.uSdf, 2);
      gl.uniform2i(divP.uniforms.uGridSize, gridW, gridH);
      gl.uniform1f(divP.uniforms.uDt, dt);
      gl.uniform1f(divP.uniforms.uRestDensity, preset.restDensity);
      gl.uniform1f(divP.uniforms.uStiffness, isZeroG ? 0.92 : 0.85);
      gl.uniform1f(divP.uniforms.uFluidThreshold, Math.max(0.25, preset.restDensity * 0.04));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // -----------------------------------------------------------------------
      // PASS 4: Warm-Start Pressure + Red-Black SOR Poisson Solver
      // -----------------------------------------------------------------------
      const nextP = 1 - this.pressureIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pressureFbo[nextP]);
      gl.viewport(0, 0, gridW, gridH);
      const ws = this.progs.warmStart;
      gl.useProgram(ws.prog);
      this._bindTex(0, this.pressureTex[this.pressureIdx]);
      this._bindTex(1, this.divTex);
      gl.uniform1i(ws.uniforms.uPressurePrev, 0);
      gl.uniform1i(ws.uniforms.uDiv, 1);
      gl.uniform1f(ws.uniforms.uWarmFactor, 0.985);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.pressureIdx = nextP;

      const sor = this.progs.sor;
      gl.useProgram(sor.prog);
      this._bindTex(1, this.divTex);
      this._bindTex(2, this.sdfTex);
      gl.uniform1i(sor.uniforms.uPressure, 0);
      gl.uniform1i(sor.uniforms.uDiv, 1);
      gl.uniform1i(sor.uniforms.uSdf, 2);
      gl.uniform2i(sor.uniforms.uGridSize, gridW, gridH);
      gl.uniform1f(sor.uniforms.uOmega, 1.72);

      for (let it = 0; it < this.sorIterations; it++) {
        // Red half-pass
        let dst = 1 - this.pressureIdx;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.pressureFbo[dst]);
        this._bindTex(0, this.pressureTex[this.pressureIdx]);
        gl.uniform1i(sor.uniforms.uParity, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.pressureIdx = dst;

        // Black half-pass
        dst = 1 - this.pressureIdx;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.pressureFbo[dst]);
        this._bindTex(0, this.pressureTex[this.pressureIdx]);
        gl.uniform1i(sor.uniforms.uParity, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.pressureIdx = dst;
      }

      // -----------------------------------------------------------------------
      // PASS 5: Velocity Projection (Subtract Pressure Gradient)
      // -----------------------------------------------------------------------
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.projFbo);
      gl.viewport(0, 0, velW, velH);
      const proj = this.progs.project;
      gl.useProgram(proj.prog);
      this._bindTex(0, this.velNewTex);
      this._bindTex(1, this.pressureTex[this.pressureIdx]);
      this._bindTex(2, this.sdfTex);
      gl.uniform1i(proj.uniforms.uVel, 0);
      gl.uniform1i(proj.uniforms.uPressure, 1);
      gl.uniform1i(proj.uniforms.uSdf, 2);
      gl.uniform2i(proj.uniforms.uGridSize, gridW, gridH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // -----------------------------------------------------------------------
      // PASS 6: G2P + FLIP/PIC + 4x Substepped SDF Advection + Spawning
      // -----------------------------------------------------------------------
      const dstPart = 1 - this.partIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.partFbo[dstPart]);
      gl.viewport(0, 0, this.partW, this.partH);

      // Scissor optimization: only process rows containing active/spawning particles!
      const activeRows = Math.min(this.partH, Math.ceil(this.activeCount / this.partW) + 1);
      if (activeRows < this.partH) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, this.partW, activeRows);
      }

      const adv = this.progs.advect;
      gl.useProgram(adv.prog);
      this._bindTex(0, this.partTex[this.partIdx]);
      this._bindTex(1, this.velOldTex);
      this._bindTex(2, this.velProjTex);
      this._bindTex(3, this.sdfTex);
      gl.uniform1i(adv.uniforms.uParticles, 0);
      gl.uniform1i(adv.uniforms.uVelOld, 1);
      gl.uniform1i(adv.uniforms.uVelNew, 2);
      gl.uniform1i(adv.uniforms.uSdf, 3);
      gl.uniform2i(adv.uniforms.uPartTexSize, this.partW, this.partH);
      gl.uniform2i(adv.uniforms.uGridSize, gridW, gridH);
      gl.uniform1f(adv.uniforms.uDt, dt);
      gl.uniform1f(adv.uniforms.uFlipRatio, 0.92);
      gl.uniform1f(adv.uniforms.uTime, this.time);

      gl.uniform1i(adv.uniforms.uSpawnStart, spawnStart);
      gl.uniform1i(adv.uniforms.uFaucetSpawnCount, faucetSpawn);
      gl.uniform1i(adv.uniforms.uMouseSpawnCount, mouseSpawn);
      gl.uniform1i(adv.uniforms.uMaxParticles, this.maxParticles);
      gl.uniform2f(adv.uniforms.uMouseSpawnPos, this.pointer.gx, this.pointer.gy);
      gl.uniform1f(adv.uniforms.uMouseSpawnRadius, Math.max(2.5, this.pointer.brushRadius * 0.55));
      gl.uniform2f(
        adv.uniforms.uMouseSpawnVel,
        this.pointer.vx * 0.35,
        isZeroG ? this.pointer.vy * 0.35 : -25.0 + this.pointer.vy * 0.35
      );
      gl.uniform1f(adv.uniforms.uFaucetOn, this.faucetOn ? 1.0 : 0.0);
      gl.uniform2f(adv.uniforms.uInletPos, maze.inlet.x, maze.inlet.y);
      gl.uniform1f(adv.uniforms.uInletRadius, maze.inlet.radius);
      gl.uniform2f(adv.uniforms.uInletVel, 0.0, isZeroG ? -78.0 : -46.0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      this.partIdx = dstPart;

      // -----------------------------------------------------------------------
      // PASS 7: Physics-Based Upstream Solved-Path Tracer
      // -----------------------------------------------------------------------
      const dstPath = 1 - this.pathIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pathFbo[dstPath]);
      gl.viewport(0, 0, gridW, gridH);
      const pt = this.progs.pathTracer;
      gl.useProgram(pt.prog);
      this._bindTex(0, this.pathTex[this.pathIdx]);
      this._bindTex(1, this.velProjTex);
      this._bindTex(2, this.densityTex);
      this._bindTex(3, this.sdfTex);
      gl.uniform1i(pt.uniforms.uPathPrev, 0);
      gl.uniform1i(pt.uniforms.uVel, 1);
      gl.uniform1i(pt.uniforms.uDensity, 2);
      gl.uniform1i(pt.uniforms.uSdf, 3);
      gl.uniform2i(pt.uniforms.uGridSize, gridW, gridH);
      gl.uniform3f(pt.uniforms.uExitBox, maze.exit.minX, maze.exit.maxX, maze.exit.detectY);
      gl.uniform1f(pt.uniforms.uDt, dt);
      gl.uniform1f(pt.uniforms.uDecay, 0.996);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.pathIdx = dstPath;

      // -----------------------------------------------------------------------
      // PASS 8: Lightweight 1x1 Exit Detector (every 8 frames -> ~0.02ms)
      // -----------------------------------------------------------------------
      if (this.frameCount % 8 === 0 && this.activeCount > 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.exitFbo);
        gl.viewport(0, 0, 1, 1);
        const ex = this.progs.exitDetect;
        gl.useProgram(ex.prog);
        this._bindTex(0, this.densityTex);
        this._bindTex(1, this.velProjTex);
        gl.uniform1i(ex.uniforms.uDensity, 0);
        gl.uniform1i(ex.uniforms.uVel, 1);
        gl.uniform3f(ex.uniforms.uExitBox, maze.exit.minX, maze.exit.maxX, maze.exit.detectY);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this._readBuf);

        const exitRho = this._readBuf[0] / 255.0;
        const exitFlow = this._readBuf[1] / 255.0;
        this.exitFlowRate = exitFlow;

        if (!this.solved && exitRho > 0.14) {
          this.solved = true;
          this.solveElapsed = this.simElapsed;
        }
      }

      if (this.solved) {
        this.solvedGlow = Math.min(1.0, this.solvedGlow + dt * 1.8);
      }
    }

    this.render();
  }

  render() {
    const gl = this.gl;
    const { gridW, gridH, fluidW, fluidH, preset, maze } = this;

    // -------------------------------------------------------------------------
    // RENDER PASS A: Splat all active particles (up to 2.1M) -> Fluid Surface FBO
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fluidFieldFbo);
    gl.viewport(0, 0, fluidW, fluidH);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (this.activeCount > 0) {
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);

      const sp = this.progs.renderSplat;
      gl.useProgram(sp.prog);
      this._bindTex(0, this.partTex[this.partIdx]);
      gl.uniform1i(sp.uniforms.uParticles, 0);
      gl.uniform2i(sp.uniforms.uPartTexSize, this.partW, this.partH);
      gl.uniform2f(sp.uniforms.uGridSize, gridW, gridH);
      gl.uniform1f(sp.uniforms.uPointSize, preset.pointSize);
      // Normalized optical density so 500K, 1M, and 2M all look equally rich & crystal-clear
      gl.uniform1f(sp.uniforms.uDensityScale, 2.55 / preset.restDensity);
      gl.drawArrays(gl.POINTS, 0, this.activeCount);
      gl.disable(gl.BLEND);
    }

    // -------------------------------------------------------------------------
    // RENDER PASS B: Luminous Water Shading + Architectural SDF Walls -> Canvas
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    const comp = this.progs.composite;
    gl.useProgram(comp.prog);
    this._bindTex(0, this.fluidFieldTex);
    this._bindTex(1, this.sdfTex);
    this._bindTex(2, this.pressureTex[this.pressureIdx]);
    this._bindTex(3, this.pathTex[this.pathIdx]);
    gl.uniform1i(comp.uniforms.uFluidField, 0);
    gl.uniform1i(comp.uniforms.uSdf, 1);
    gl.uniform1i(comp.uniforms.uPressure, 2);
    gl.uniform1i(comp.uniforms.uPath, 3);
    gl.uniform2i(comp.uniforms.uGridSize, gridW, gridH);
    gl.uniform2f(comp.uniforms.uFluidTexSize, fluidW, fluidH);
    gl.uniform1f(comp.uniforms.uTime, this.time);
    gl.uniform1i(comp.uniforms.uShowPath, this.showPath ? 1 : 0);
    gl.uniform1i(comp.uniforms.uVisualMode, this.visualMode);
    gl.uniform2f(comp.uniforms.uInletPos, maze.inlet.x, maze.inlet.y);
    gl.uniform1f(comp.uniforms.uInletRadius, maze.inlet.radius);
    gl.uniform3f(comp.uniforms.uExitBox, maze.exit.minX, maze.exit.maxX, maze.exit.detectY);
    gl.uniform1f(comp.uniforms.uSolvedGlow, this.solvedGlow);

    const showBrush = this.pointer.hover;
    const brushTypeMap = { pour: 0, wall: 1, erase: 2, stir: 3 };
    const previewR =
      this.pointer.tool === "stir"
        ? this.pointer.brushRadius * 2.0
        : this.pointer.tool === "pour"
          ? Math.max(3.0, this.pointer.brushRadius * 0.6)
          : this.pointer.brushRadius;
    gl.uniform3f(
      comp.uniforms.uBrushPreview,
      this.pointer.gx,
      this.pointer.gy,
      showBrush ? previewR : 0.0
    );
    gl.uniform1i(comp.uniforms.uBrushType, brushTypeMap[this.pointer.tool] ?? 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  getStats() {
    return {
      activeParticles: this.activeCount,
      maxParticles: this.maxParticles,
      solved: this.solved,
      solveElapsed: this.solveElapsed,
      simElapsed: this.simElapsed,
      exitFlowRate: this.exitFlowRate,
    };
  }

  dispose() {
    const gl = this.gl;
    if (this.partTex) {
      for (const t of this.partTex) gl.deleteTexture(t);
      for (const f of this.partFbo) gl.deleteFramebuffer(f);
    }
    for (const t of this._resources.textures) gl.deleteTexture(t);
    for (const f of this._resources.fbos) gl.deleteFramebuffer(f);
    for (const p of this._resources.programs) gl.deleteProgram(p);
    if (this.vao) gl.deleteVertexArray(this.vao);
  }
}
