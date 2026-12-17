import {
  NX, NY, NCELLS, NX1, NY1, NX2, NY2, FIXED_DT, PARTICLE_TIERS,
} from './constants.js';
import {
  INIT_PARTICLES_WGSL,
  CLEAR_COUNTERS_WGSL,
  ADVECT_PARTICLES_WGSL,
  CLEAR_GRID_WGSL,
  P2G_SCATTER_WGSL,
  GRID_NORMALIZE_WGSL,
  BUILD_RHS_WGSL,
  MG_COARSEN_TYPE_WGSL,
  MG_RB_SOR_WGSL,
  MG_RESTRICT_WGSL,
  MG_PROLONG_WGSL,
  APPLY_PRESSURE_WGSL,
  FILL_GRID_FIELD_WGSL,
  G2P_UPDATE_WGSL,
} from './shaders/simShaders.js';
import {
  SPLAT_PARTICLES_WGSL,
  BLUR_FIELD_WGSL,
  COMPOSITE_WGSL,
} from './shaders/renderShaders.js';

function createStorageBuf(device, byteLength, extraUsage = 0) {
  return device.createBuffer({
    size: Math.max(16, (byteLength + 15) & ~15),
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | extraUsage,
  });
}

function createUniformBuf(device, dataArray) {
  const buf = device.createBuffer({
    size: Math.max(16, (dataArray.byteLength + 15) & ~15),
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buf, 0, dataArray);
  return buf;
}

function makeMgUniform(device, nx, ny, color, omega) {
  const ab = new ArrayBuffer(16);
  const iv = new Int32Array(ab);
  const fv = new Float32Array(ab);
  iv[0] = nx;
  iv[1] = ny;
  iv[2] = color;
  fv[3] = omega;
  return createUniformBuf(device, ab);
}

export class WebGPUFluidEngine {
  constructor(device, adapterInfo, canvas, context, format, initialMaze, options) {
    this.backend = 'webgpu';
    this.device = device;
    this.adapterInfo = adapterInfo;
    this.isFallbackAdapter = !!adapterInfo?.isFallbackAdapter;
    this.canvas = canvas;
    this.context = context;
    this.format = format;
    this.maze = initialMaze;

    // Select default particle tier: 2.5M on hardware GPU (RTX 4090), configurable up to 4.0M!
    const requestedMax = options.maxParticles || (this.isFallbackAdapter ? 262144 : 2621440);
    const tier = PARTICLE_TIERS.find((t) => t.count === requestedMax) || {
      id: 'custom',
      count: requestedMax,
      restDens: Math.max(3.5, Math.min(26.0, requestedMax / 160000)),
    };

    this.maxParticles = tier.count;
    this.restDens = tier.restDens;
    this.activeCount = 0;
    this.frameIndex = 0;
    this.simTime = 0;
    this.brushOverwriteCursor = 0;

    // Interactive state
    this.faucetOn = true;
    this.faucetRate = 1.0; // multiplier 0.4..2.0
    this.gravityMag = 620.0;
    this.gravityAngle = Math.PI * 0.5; // straight down (+Y)
    this.pressurizedMode = false;
    this.viewMode = 0;
    this.dyePulseRemaining = 0; // seconds of automatic tracer dye emission
    this.brush = { active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 14, mode: 0, hoverTool: 0 };

    // Telemetry state
    this.stats = {
      liveParticles: 0,
      maxParticles: this.maxParticles,
      exitedPerSec: 0,
      totalExited: 0,
      avgSpeed: 0,
      splashEnergy: 0,
      progressPct: 0,
      solved: false,
      solveTimeSec: null,
      exitGlow: 0,
      faucetGlow: 1,
    };
    this.readbackInFlight = false;
    this.consecutiveExitFrames = 0;
    this.destroyed = false;

    // Uniform staging arrays
    this.simUniformAB = new ArrayBuffer(128);
    this.simUniformF32 = new Float32Array(this.simUniformAB);
    this.simUniformU32 = new Uint32Array(this.simUniformAB);

    this.renderUniformAB = new ArrayBuffer(80);
    this.renderUniformF32 = new Float32Array(this.renderUniformAB);
    this.renderUniformU32 = new Uint32Array(this.renderUniformAB);

    this.blurHUniformAB = new ArrayBuffer(80);
    this.blurVUniformAB = new ArrayBuffer(80);

    this._initPipelines();
    this._initGridBuffers();
    this._initParticleBuffers(this.maxParticles);
    this._initRenderTargets();
    this._buildAllBindGroups();
    this.uploadMaze(initialMaze, true);
  }

  static async create(canvas, initialMaze, options = {}) {
    if (!navigator.gpu) return null;
    let adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      adapter = await navigator.gpu.requestAdapter({ forceFallbackAdapter: true });
    }
    if (!adapter) return null;

    const limits = adapter.limits;
    const reqLimits = {
      maxStorageBufferBindingSize: Math.min(limits.maxStorageBufferBindingSize, 512 * 1024 * 1024),
      maxBufferSize: Math.min(limits.maxBufferSize, 512 * 1024 * 1024),
      maxStorageBuffersPerShaderStage: Math.min(limits.maxStorageBuffersPerShaderStage, 8),
    };
    if (limits.maxStorageBuffersInVertexStage >= 2) {
      reqLimits.maxStorageBuffersInVertexStage = Math.min(limits.maxStorageBuffersInVertexStage, 4);
    }

    const device = await adapter.requestDevice({ requiredLimits: reqLimits });
    device.lost.then((info) => {
      console.warn('[WebGPU] Device lost:', info.message);
    });

    const context = canvas.getContext('webgpu');
    if (!context) return null;
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({
      device,
      format,
      alphaMode: 'opaque',
    });

    const info = adapter.info || {
      vendor: 'unknown',
      description: 'WebGPU Adapter',
      isFallbackAdapter: false,
    };

    return new WebGPUFluidEngine(device, info, canvas, context, format, initialMaze, options);
  }

  _mkCompute(code, label) {
    const module = this.device.createShaderModule({ code, label });
    return this.device.createComputePipeline({
      label,
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    });
  }

  _initPipelines() {
    const d = this.device;
    this.pInitParticles = this._mkCompute(INIT_PARTICLES_WGSL, 'init_particles');
    this.pClearCounters = this._mkCompute(CLEAR_COUNTERS_WGSL, 'clear_counters');
    this.pAdvect = this._mkCompute(ADVECT_PARTICLES_WGSL, 'advect_particles');
    this.pClearGrid = this._mkCompute(CLEAR_GRID_WGSL, 'clear_grid');
    this.pP2G = this._mkCompute(P2G_SCATTER_WGSL, 'p2g_scatter');
    this.pGridNorm = this._mkCompute(GRID_NORMALIZE_WGSL, 'grid_normalize');
    this.pBuildRhs = this._mkCompute(BUILD_RHS_WGSL, 'build_rhs');
    this.pMgCoarsen = this._mkCompute(MG_COARSEN_TYPE_WGSL, 'mg_coarsen');
    this.pMgRbSor = this._mkCompute(MG_RB_SOR_WGSL, 'mg_rb_sor');
    this.pMgRestrict = this._mkCompute(MG_RESTRICT_WGSL, 'mg_restrict');
    this.pMgProlong = this._mkCompute(MG_PROLONG_WGSL, 'mg_prolong');
    this.pApplyP = this._mkCompute(APPLY_PRESSURE_WGSL, 'apply_pressure');
    this.pFillField = this._mkCompute(FILL_GRID_FIELD_WGSL, 'fill_grid_field');
    this.pG2P = this._mkCompute(G2P_UPDATE_WGSL, 'g2p_update');

    // Render pipeline 1: Hardware-rasterized additive particle splat into rgba16float
    const splatMod = d.createShaderModule({ code: SPLAT_PARTICLES_WGSL, label: 'splat_particles' });
    this.rSplat = d.createRenderPipeline({
      label: 'splat_particles',
      layout: 'auto',
      vertex: { module: splatMod, entryPoint: 'vs_main' },
      fragment: {
        module: splatMod,
        entryPoint: 'fs_main',
        targets: [{
          format: 'rgba16float',
          blend: {
            color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
            alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
          },
        }],
      },
      primitive: { topology: 'triangle-list' },
    });

    // Render pipeline 2: Separable surface curvature blur
    const blurMod = d.createShaderModule({ code: BLUR_FIELD_WGSL, label: 'blur_field' });
    this.rBlur = d.createRenderPipeline({
      label: 'blur_field',
      layout: 'auto',
      vertex: { module: blurMod, entryPoint: 'vs_main' },
      fragment: {
        module: blurMod,
        entryPoint: 'fs_main',
        targets: [{ format: 'rgba16float' }],
      },
      primitive: { topology: 'triangle-list' },
    });

    // Render pipeline 3: Full-res optical water & 3D beveled SDF maze composite
    const compMod = d.createShaderModule({ code: COMPOSITE_WGSL, label: 'composite' });
    this.rComposite = d.createRenderPipeline({
      label: 'composite',
      layout: 'auto',
      vertex: { module: compMod, entryPoint: 'vs_main' },
      fragment: {
        module: compMod,
        entryPoint: 'fs_main',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list' },
    });

    this.linearSampler = d.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });
  }

  _initGridBuffers() {
    const d = this.device;
    this.simUniformBuf = d.createBuffer({
      size: 128,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.renderUniformBuf = d.createBuffer({
      size: 80,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.blurHUniformBuf = d.createBuffer({
      size: 80,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.blurVUniformBuf = d.createBuffer({
      size: 80,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // Staggered MAC velocity accumulators & float velocity buffers
    this.uAccumBuf = createStorageBuf(d, (NX + 1) * NY * 2 * 4);
    this.vAccumBuf = createStorageBuf(d, NX * (NY + 1) * 2 * 4);
    this.uBuf = createStorageBuf(d, (NX + 1) * NY * 2 * 4);
    this.vBuf = createStorageBuf(d, NX * (NY + 1) * 2 * 4);

    // Cell buffers (Level 0: 512x288)
    this.densityBuf = createStorageBuf(d, NCELLS * 4);
    this.solidBuf = createStorageBuf(d, NCELLS * 4);
    this.wallSdfBuf = createStorageBuf(d, NCELLS * 4);
    this.cellType0Buf = createStorageBuf(d, NCELLS * 4);
    this.p0Buf = createStorageBuf(d, NCELLS * 4);
    this.rhs0Buf = createStorageBuf(d, NCELLS * 4);
    this.gridFieldBuf = createStorageBuf(d, NCELLS * 16);

    // Multigrid Level 1 (256x144) and Level 2 (128x72)
    this.cellType1Buf = createStorageBuf(d, NX1 * NY1 * 4);
    this.p1Buf = createStorageBuf(d, NX1 * NY1 * 4);
    this.rhs1Buf = createStorageBuf(d, NX1 * NY1 * 4);

    this.cellType2Buf = createStorageBuf(d, NX2 * NY2 * 4);
    this.p2Buf = createStorageBuf(d, NX2 * NY2 * 4);
    this.rhs2Buf = createStorageBuf(d, NX2 * NY2 * 4);

    // Pre-baked immutable Multigrid uniform buffers (zero CPU writes during V-cycles!)
    this.mgU = {
      coarsen1: makeMgUniform(d, NX1, NY1, 0, 1.0),
      coarsen2: makeMgUniform(d, NX2, NY2, 0, 1.0),
      sor0R: makeMgUniform(d, NX, NY, 0, 1.0),
      sor0B: makeMgUniform(d, NX, NY, 1, 1.0),
      sor1R: makeMgUniform(d, NX1, NY1, 0, 1.0),
      sor1B: makeMgUniform(d, NX1, NY1, 1, 1.0),
      sor2R: makeMgUniform(d, NX2, NY2, 0, 1.78),
      sor2B: makeMgUniform(d, NX2, NY2, 1, 1.78),
      prolong1: makeMgUniform(d, NX1, NY1, 0, 1.0),
      prolong0: makeMgUniform(d, NX, NY, 0, 1.0),
    };

    // Telemetry atomic counters + async staging readback buffer
    this.countersBuf = createStorageBuf(d, 32, GPUBufferUsage.COPY_SRC);
    this.readbackBuf = d.createBuffer({
      size: 32,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
  }

  _initParticleBuffers(count) {
    if (this.posVelBuf) this.posVelBuf.destroy();
    if (this.metaBuf) this.metaBuf.destroy();
    this.maxParticles = count;
    this.posVelBuf = createStorageBuf(this.device, count * 16); // vec4<f32>
    this.metaBuf = createStorageBuf(this.device, count * 8);    // vec2<u32> packed f16x4
  }

  _initRenderTargets() {
    if (this.splatTex) this.splatTex.destroy();
    if (this.blurTempTex) this.blurTempTex.destroy();
    if (this.smoothTex) this.smoothTex.destroy();

    // 1280x720 fluid attribute accumulation on hardware GPU, 960x540 on software fallback
    const rw = this.isFallbackAdapter ? 960 : 1280;
    const rh = this.isFallbackAdapter ? 540 : 720;
    this.splatW = rw;
    this.splatH = rh;

    const desc = {
      size: [rw, rh, 1],
      format: 'rgba16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    };
    this.splatTex = this.device.createTexture(desc);
    this.blurTempTex = this.device.createTexture(desc);
    this.smoothTex = this.device.createTexture(desc);
    this.splatView = this.splatTex.createView();
    this.blurTempView = this.blurTempTex.createView();
    this.smoothView = this.smoothTex.createView();
  }

  _bg(pipeline, entries) {
    return this.device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: entries.map((resource, binding) => ({
        binding,
        resource: resource instanceof GPUBuffer ? { buffer: resource } : resource,
      })),
    });
  }

  _buildAllBindGroups() {
    this.bgInitParticles = this._bg(this.pInitParticles, [this.simUniformBuf, this.posVelBuf, this.metaBuf]);
    this.bgClearCounters = this._bg(this.pClearCounters, [this.countersBuf]);
    this.bgAdvect = this._bg(this.pAdvect, [
      this.simUniformBuf, this.posVelBuf, this.metaBuf, this.wallSdfBuf, this.densityBuf, this.countersBuf,
    ]);
    this.bgClearGrid = this._bg(this.pClearGrid, [
      this.uAccumBuf, this.vAccumBuf, this.densityBuf, this.cellType0Buf, this.solidBuf,
    ]);
    this.bgP2G = this._bg(this.pP2G, [
      this.simUniformBuf, this.posVelBuf, this.uAccumBuf, this.vAccumBuf,
      this.densityBuf, this.cellType0Buf, this.solidBuf,
    ]);
    this.bgGridNorm = this._bg(this.pGridNorm, [
      this.uAccumBuf, this.vAccumBuf, this.uBuf, this.vBuf, this.solidBuf,
    ]);
    this.bgBuildRhs = this._bg(this.pBuildRhs, [
      this.simUniformBuf, this.uBuf, this.vBuf, this.densityBuf,
      this.cellType0Buf, this.rhs0Buf, this.p0Buf,
    ]);

    // Pre-baked Multigrid BindGroups
    this.bgCoarsen1 = this._bg(this.pMgCoarsen, [this.mgU.coarsen1, this.cellType0Buf, this.cellType1Buf]);
    this.bgCoarsen2 = this._bg(this.pMgCoarsen, [this.mgU.coarsen2, this.cellType1Buf, this.cellType2Buf]);

    this.bgSor0R = this._bg(this.pMgRbSor, [this.mgU.sor0R, this.p0Buf, this.rhs0Buf, this.cellType0Buf]);
    this.bgSor0B = this._bg(this.pMgRbSor, [this.mgU.sor0B, this.p0Buf, this.rhs0Buf, this.cellType0Buf]);
    this.bgSor1R = this._bg(this.pMgRbSor, [this.mgU.sor1R, this.p1Buf, this.rhs1Buf, this.cellType1Buf]);
    this.bgSor1B = this._bg(this.pMgRbSor, [this.mgU.sor1B, this.p1Buf, this.rhs1Buf, this.cellType1Buf]);
    this.bgSor2R = this._bg(this.pMgRbSor, [this.mgU.sor2R, this.p2Buf, this.rhs2Buf, this.cellType2Buf]);
    this.bgSor2B = this._bg(this.pMgRbSor, [this.mgU.sor2B, this.p2Buf, this.rhs2Buf, this.cellType2Buf]);

    this.bgRestrict1 = this._bg(this.pMgRestrict, [
      this.mgU.coarsen1, this.p0Buf, this.rhs0Buf, this.cellType0Buf,
      this.p1Buf, this.rhs1Buf, this.cellType1Buf,
    ]);
    this.bgRestrict2 = this._bg(this.pMgRestrict, [
      this.mgU.coarsen2, this.p1Buf, this.rhs1Buf, this.cellType1Buf,
      this.p2Buf, this.rhs2Buf, this.cellType2Buf,
    ]);

    this.bgProlong1 = this._bg(this.pMgProlong, [
      this.mgU.prolong1, this.p1Buf, this.cellType1Buf, this.p2Buf, this.cellType2Buf,
    ]);
    this.bgProlong0 = this._bg(this.pMgProlong, [
      this.mgU.prolong0, this.p0Buf, this.cellType0Buf, this.p1Buf, this.cellType1Buf,
    ]);

    this.bgApplyP = this._bg(this.pApplyP, [
      this.p0Buf, this.solidBuf, this.cellType0Buf, this.uBuf, this.vBuf,
    ]);
    this.bgFillField = this._bg(this.pFillField, [
      this.p0Buf, this.cellType0Buf, this.uBuf, this.vBuf, this.gridFieldBuf,
    ]);
    this.bgG2P = this._bg(this.pG2P, [
      this.simUniformBuf, this.posVelBuf, this.uBuf, this.vBuf,
      this.densityBuf, this.solidBuf, this.wallSdfBuf,
    ]);

    // Render BindGroups
    this.bgSplat = this._bg(this.rSplat, [this.renderUniformBuf, this.posVelBuf, this.metaBuf]);
    this.bgBlurH = this._bg(this.rBlur, [this.blurHUniformBuf, this.splatView, this.linearSampler]);
    this.bgBlurV = this._bg(this.rBlur, [this.blurVUniformBuf, this.blurTempView, this.linearSampler]);
    this.bgComposite = this._bg(this.rComposite, [
      this.renderUniformBuf, this.splatView, this.smoothView, this.linearSampler,
      this.wallSdfBuf, this.gridFieldBuf,
    ]);
  }

  uploadWallData(maze) {
    this.maze = maze;
    const solidU32 = new Uint32Array(NCELLS);
    for (let i = 0; i < NCELLS; i++) solidU32[i] = maze.solid[i];
    this.device.queue.writeBuffer(this.solidBuf, 0, solidU32);
    this.device.queue.writeBuffer(this.wallSdfBuf, 0, maze.sdf);
  }

  uploadMaze(maze, resetFluid = true) {
    this.uploadWallData(maze);
    if (resetFluid) {
      this.resetFluid();
    }
  }

  resetFluid() {
    this.activeCount = 0;
    this.simTime = 0;
    this.frameIndex = 0;
    this.consecutiveExitFrames = 0;
    this.dyePulseRemaining = 0;
    this.stats.liveParticles = 0;
    this.stats.exitedPerSec = 0;
    this.stats.totalExited = 0;
    this.stats.avgSpeed = 0;
    this.stats.splashEnergy = 0;
    this.stats.progressPct = 0;
    this.stats.solved = false;
    this.stats.solveTimeSec = null;
    this.stats.exitGlow = 0;

    // Write current maxParticles uniform and run init_particles + clear p0/density/counters
    this._writeSimUniforms(0, 0, 0, 0);
    const enc = this.device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(this.pInitParticles);
    pass.setBindGroup(0, this.bgInitParticles);
    pass.dispatchWorkgroups(Math.ceil(this.maxParticles / 256));

    pass.setPipeline(this.pClearGrid);
    pass.setBindGroup(0, this.bgClearGrid);
    pass.dispatchWorkgroups(Math.ceil((NX + 1) * (NY + 1) / 256));

    pass.setPipeline(this.pClearCounters);
    pass.setBindGroup(0, this.bgClearCounters);
    pass.dispatchWorkgroups(1);
    pass.end();

    enc.clearBuffer(this.p0Buf);
    enc.clearBuffer(this.gridFieldBuf);
    enc.clearBuffer(this.countersBuf);
    this.device.queue.submit([enc.finish()]);
  }

  setParticleTier(tier) {
    if (tier.count === this.maxParticles) return;
    this.restDens = tier.restDens;
    this.stats.maxParticles = tier.count;
    this._initParticleBuffers(tier.count);
    this._buildAllBindGroups();
    this.resetFluid();
  }

  triggerDyePulse(durationSec = 2.6) {
    this.dyePulseRemaining = Math.max(this.dyePulseRemaining, durationSec);
  }

  setBrush(state) {
    Object.assign(this.brush, state);
  }

  _writeSimUniforms(topEmitBudget, brushEmitBudget, overwriteStart, overwriteCount) {
    const f = this.simUniformF32;
    const u = this.simUniformU32;
    const m = this.maze;
    const gx = this.pressurizedMode ? 0.0 : Math.cos(this.gravityAngle) * this.gravityMag;
    const gy = this.pressurizedMode ? 0.0 : Math.sin(this.gravityAngle) * this.gravityMag;

    f[0] = FIXED_DT;
    f[1] = gx;
    f[2] = gy;
    f[3] = this.restDens;

    f[4] = 0.935; // FLIP ratio: lively energetic splashes with smooth calm pools
    f[5] = 18.0;  // Crisp incompressible volume-preserving drift stiffness
    f[6] = m.inlet.x0;
    f[7] = m.inlet.x1;

    f[8] = m.inlet.y;
    f[9] = m.exit.x0;
    f[10] = m.exit.x1;
    f[11] = (this.pressurizedMode ? 130.0 : 165.0) * (0.72 + 0.36 * this.faucetRate);

    u[12] = this.activeCount;
    u[13] = topEmitBudget;
    u[14] = brushEmitBudget;
    u[15] = (this.frameIndex * 1664525 + 1013904223) >>> 0;

    f[16] = this.brush.x;
    f[17] = this.brush.y;
    f[18] = this.brush.vx;
    f[19] = this.brush.vy;

    f[20] = this.brush.radius;
    u[21] = this.brush.active ? this.brush.mode : 0;
    u[22] = this.faucetOn ? 1 : 0;
    f[23] = this.dyePulseRemaining > 0 ? 1.0 : 0.0;

    u[24] = this.pressurizedMode ? 1 : 0;
    f[25] = (this.pressurizedMode ? 42.0 : 36.0) * this.faucetRate; // Pressurized top faucet manifold head
    f[26] = Math.min(18.0, m.y0 + m.wall);
    f[27] = this.simTime;

    u[28] = overwriteStart;
    u[29] = overwriteCount;
    u[30] = this.maxParticles;
    u[31] = 0;

    this.device.queue.writeBuffer(this.simUniformBuf, 0, this.simUniformAB);
  }

  _writeRenderUniforms() {
    const f = this.renderUniformF32;
    const u = this.renderUniformU32;
    const m = this.maze;

    // Auto-calibrate particle splat size & optical mass per particle so water looks lush from 250K to 4M!
    const splatRadius = Math.max(0.82, Math.min(1.55, 1.38 * Math.pow(16.0 / this.restDens, 0.22)));
    // Area integral of (1 - r^2)^2 over disk of radius R is (pi/3) * R^2.
    // Expected overlapping mass in a full cell (density = restDens) should equal ~1.05!
    const kernelArea = (Math.PI / 3.0) * splatRadius * splatRadius;
    const massScale = 1.12 / (this.restDens * kernelArea);

    f[0] = this.canvas.width;
    f[1] = this.canvas.height;
    f[2] = splatRadius;
    f[3] = massScale;

    u[4] = this.viewMode;
    f[5] = this.simTime;
    f[6] = this.stats.exitGlow;
    f[7] = this.stats.faucetGlow;

    f[8] = m.inlet.x0;
    f[9] = m.inlet.x1;
    f[10] = m.exit.x0;
    f[11] = m.exit.x1;

    f[12] = m.y0;
    f[13] = m.y0 + m.mazeH;
    f[14] = this.brush.x;
    f[15] = this.brush.y;

    f[16] = this.brush.radius;
    u[17] = this.brush.hoverTool;
    f[18] = 0.0;
    f[19] = 0.0;

    this.device.queue.writeBuffer(this.renderUniformBuf, 0, this.renderUniformAB);

    // Horizontal & Vertical blur uniforms
    const bhF = new Float32Array(this.blurHUniformAB);
    bhF.set(f);
    bhF[18] = 1.15;
    bhF[19] = 0.0;
    this.device.queue.writeBuffer(this.blurHUniformBuf, 0, this.blurHUniformAB);

    const bvF = new Float32Array(this.blurVUniformAB);
    bvF.set(f);
    bvF[18] = 0.0;
    bvF[19] = 1.15;
    this.device.queue.writeBuffer(this.blurVUniformBuf, 0, this.blurVUniformAB);
  }

  step(paused = false) {
    if (this.destroyed) return;
    this.frameIndex++;

    if (!paused) {
      this.simTime += FIXED_DT;
      if (this.dyePulseRemaining > 0) {
        this.dyePulseRemaining = Math.max(0, this.dyePulseRemaining - FIXED_DT);
      }
      this.stats.faucetGlow += ((this.faucetOn ? 1.0 : 0.0) - this.stats.faucetGlow) * 0.12;
      const targetExitGlow = this.stats.solved ? 1.0 : Math.min(0.6, this.stats.exitedPerSec / 600.0);
      this.stats.exitGlow += (targetExitGlow - this.stats.exitGlow) * 0.08;

      // Exact continuous nozzle-lip flux budget scaled with restDens & capped inlet width so narrow mazes never over-pressurize!
      const jetSpeed = (this.pressurizedMode ? 130.0 : 165.0) * (0.72 + 0.36 * this.faucetRate);
      const spawnBandH = Math.max(2.5, jetSpeed * FIXED_DT * 1.45);
      const effWidth = Math.min(24.0, Math.max(6.0, this.maze.inlet.width - 2.0));
      const baseTopEmit = Math.round(effWidth * spawnBandH * this.restDens * 0.95);
      const topEmitBudget = this.faucetOn ? Math.max(150, baseTopEmit) : 0;

      const brushPouring = this.brush.active && (this.brush.mode === 1 || this.brush.mode === 2);
      const brushEmitBudget = brushPouring ? Math.max(120, Math.round(this.restDens * 42.0)) : 0;

      // Grow activeCount dynamically so early frames don't waste GPU threads on unused slots
      const grow = topEmitBudget + brushEmitBudget;
      if (this.activeCount < this.maxParticles && grow > 0) {
        this.activeCount = Math.min(this.maxParticles, this.activeCount + grow);
      }

      // If pool is nearly full and user holds Pour/Dye tool, recycle a small rolling window for cursor jet
      let overwriteStart = 0;
      let overwriteCount = 0;
      if (brushPouring && this.stats.liveParticles > this.maxParticles * 0.96) {
        overwriteStart = this.brushOverwriteCursor;
        overwriteCount = Math.min(brushEmitBudget, this.maxParticles);
        this.brushOverwriteCursor = (this.brushOverwriteCursor + overwriteCount) % this.maxParticles;
      }

      this._writeSimUniforms(topEmitBudget, brushEmitBudget, overwriteStart, overwriteCount);

      const enc = this.device.createCommandEncoder();
      const cp = enc.beginComputePass();

      // 1. Clear per-frame telemetry counters
      cp.setPipeline(this.pClearCounters);
      cp.setBindGroup(0, this.bgClearCounters);
      cp.dispatchWorkgroups(1);

      // 2. Advect, emit, collide with exact SDF, check exit spillway
      if (this.activeCount > 0) {
        cp.setPipeline(this.pAdvect);
        cp.setBindGroup(0, this.bgAdvect);
        cp.dispatchWorkgroups(Math.ceil(this.activeCount / 256));
      }

      // 3. Clear MAC grid accumulators
      cp.setPipeline(this.pClearGrid);
      cp.setBindGroup(0, this.bgClearGrid);
      cp.dispatchWorkgroups(Math.ceil((NX + 1) * (NY + 1) / 256));

      // 4. P2G Scatter
      if (this.activeCount > 0) {
        cp.setPipeline(this.pP2G);
        cp.setBindGroup(0, this.bgP2G);
        cp.dispatchWorkgroups(Math.ceil(this.activeCount / 256));
      }

      // 5. Normalize MAC grid & enforce solid faces
      cp.setPipeline(this.pGridNorm);
      cp.setBindGroup(0, this.bgGridNorm);
      cp.dispatchWorkgroups(Math.ceil((NX + 1) * (NY + 1) / 256));

      // 6. Build Poisson RHS (divergence + drift stabilization) & warm-start pressure
      cp.setPipeline(this.pBuildRhs);
      cp.setBindGroup(0, this.bgBuildRhs);
      cp.dispatchWorkgroups(NX / 8, NY / 8);

      // 7. 3-Level Geometric Multigrid Pressure Solve (512x288 -> 256x144 -> 128x72)
      cp.setPipeline(this.pMgCoarsen);
      cp.setBindGroup(0, this.bgCoarsen1);
      cp.dispatchWorkgroups(NX1 / 8, NY1 / 8);
      cp.setBindGroup(0, this.bgCoarsen2);
      cp.dispatchWorkgroups(NX2 / 8, NY2 / 8);

      const vCycles = this.isFallbackAdapter ? 1 : 2;
      const coarseIters = this.isFallbackAdapter ? 20 : 48;
      const wg0Half = (NX / 2) / 8; // 32
      const wg1Half = (NX1 / 2) / 8; // 16
      const wg2Half = (NX2 / 2) / 8; // 8

      for (let v = 0; v < vCycles; v++) {
        // Pre-smooth L0 (2 RB-GS)
        cp.setPipeline(this.pMgRbSor);
        for (let k = 0; k < 2; k++) {
          cp.setBindGroup(0, this.bgSor0R); cp.dispatchWorkgroups(wg0Half, NY / 8);
          cp.setBindGroup(0, this.bgSor0B); cp.dispatchWorkgroups(wg0Half, NY / 8);
        }
        // Restrict L0 -> L1
        cp.setPipeline(this.pMgRestrict);
        cp.setBindGroup(0, this.bgRestrict1);
        cp.dispatchWorkgroups(NX1 / 8, NY1 / 8);

        // Pre-smooth L1 (4 RB-GS)
        cp.setPipeline(this.pMgRbSor);
        for (let k = 0; k < 4; k++) {
          cp.setBindGroup(0, this.bgSor1R); cp.dispatchWorkgroups(wg1Half, NY1 / 8);
          cp.setBindGroup(0, this.bgSor1B); cp.dispatchWorkgroups(wg1Half, NY1 / 8);
        }
        // Restrict L1 -> L2
        cp.setPipeline(this.pMgRestrict);
        cp.setBindGroup(0, this.bgRestrict2);
        cp.dispatchWorkgroups(NX2 / 8, NY2 / 8);

        // Deep Coarse Solve L2 (128x72, over-relaxed RB-SOR omega=1.72 — fits in L1 cache!)
        cp.setPipeline(this.pMgRbSor);
        for (let k = 0; k < coarseIters; k++) {
          cp.setBindGroup(0, this.bgSor2R); cp.dispatchWorkgroups(wg2Half, NY2 / 8);
          cp.setBindGroup(0, this.bgSor2B); cp.dispatchWorkgroups(wg2Half, NY2 / 8);
        }

        // Prolong L2 -> L1 & Post-smooth L1
        cp.setPipeline(this.pMgProlong);
        cp.setBindGroup(0, this.bgProlong1);
        cp.dispatchWorkgroups(NX1 / 8, NY1 / 8);
        cp.setPipeline(this.pMgRbSor);
        for (let k = 0; k < 4; k++) {
          cp.setBindGroup(0, this.bgSor1R); cp.dispatchWorkgroups(wg1Half, NY1 / 8);
          cp.setBindGroup(0, this.bgSor1B); cp.dispatchWorkgroups(wg1Half, NY1 / 8);
        }

        // Prolong L1 -> L0 & Post-smooth L0
        cp.setPipeline(this.pMgProlong);
        cp.setBindGroup(0, this.bgProlong0);
        cp.dispatchWorkgroups(NX / 8, NY / 8);
        cp.setPipeline(this.pMgRbSor);
        for (let k = 0; k < 3; k++) {
          cp.setBindGroup(0, this.bgSor0R); cp.dispatchWorkgroups(wg0Half, NY / 8);
          cp.setBindGroup(0, this.bgSor0B); cp.dispatchWorkgroups(wg0Half, NY / 8);
        }
      }

      // 8. Subtract pressure gradient & compute cell-centered velocity/pressure field
      cp.setPipeline(this.pApplyP);
      cp.setBindGroup(0, this.bgApplyP);
      cp.dispatchWorkgroups(NX / 8, NY / 8);

      cp.setPipeline(this.pFillField);
      cp.setBindGroup(0, this.bgFillField);
      cp.dispatchWorkgroups(NX / 8, NY / 8);

      // 9. G2P (93.5% FLIP + 6.5% PIC + zero-energy density-gradient nudge)
      if (this.activeCount > 0) {
        cp.setPipeline(this.pG2P);
        cp.setBindGroup(0, this.bgG2P);
        cp.dispatchWorkgroups(Math.ceil(this.activeCount / 256));
      }
      cp.end();

      // Async telemetry copy every 4 frames (never stalls GPU!)
      const doReadback = !this.readbackInFlight && (this.frameIndex % 4 === 0);
      if (doReadback) {
        enc.copyBufferToBuffer(this.countersBuf, 0, this.readbackBuf, 0, 32);
      }

      // Render pass sequence in the exact same command buffer!
      this._encodeRenderPasses(enc);
      this.device.queue.submit([enc.finish()]);

      if (doReadback) {
        this._scheduleReadback();
      }
    } else {
      // Paused: still render smoothly (allows toggling views, inspecting pressure/particles, editing walls!)
      const enc = this.device.createCommandEncoder();
      this._encodeRenderPasses(enc);
      this.device.queue.submit([enc.finish()]);
    }
  }

  _encodeRenderPasses(enc) {
    this._writeRenderUniforms();

    // Pass 1: Hardware-rasterized additive splat of all active particles into rgba16float
    const rp1 = enc.beginRenderPass({
      colorAttachments: [{
        view: this.splatView,
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
        loadOp: 'clear',
        storeOp: 'store',
      }],
    });
    if (this.activeCount > 0) {
      rp1.setPipeline(this.rSplat);
      rp1.setBindGroup(0, this.bgSplat);
      rp1.draw(6, this.activeCount, 0, 0);
    }
    rp1.end();

    // Pass 2 & 3: Separable surface curvature blur (H + V)
    const rp2 = enc.beginRenderPass({
      colorAttachments: [{
        view: this.blurTempView,
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
        loadOp: 'clear',
        storeOp: 'store',
      }],
    });
    rp2.setPipeline(this.rBlur);
    rp2.setBindGroup(0, this.bgBlurH);
    rp2.draw(3);
    rp2.end();

    const rp3 = enc.beginRenderPass({
      colorAttachments: [{
        view: this.smoothView,
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
        loadOp: 'clear',
        storeOp: 'store',
      }],
    });
    rp3.setPipeline(this.rBlur);
    rp3.setBindGroup(0, this.bgBlurV);
    rp3.draw(3);
    rp3.end();

    // Pass 4: Full-resolution optical water + 3D SDF beveled slate maze composite
    const swapView = this.context.getCurrentTexture().createView();
    const rp4 = enc.beginRenderPass({
      colorAttachments: [{
        view: swapView,
        clearValue: { r: 0.02, g: 0.03, b: 0.05, a: 1.0 },
        loadOp: 'clear',
        storeOp: 'store',
      }],
    });
    rp4.setPipeline(this.rComposite);
    rp4.setBindGroup(0, this.bgComposite);
    rp4.draw(3);
    rp4.end();
  }

  _scheduleReadback() {
    this.readbackInFlight = true;
    this.readbackBuf.mapAsync(GPUMapMode.READ).then(() => {
      if (this.destroyed) return;
      const u32 = new Uint32Array(this.readbackBuf.getMappedRange());
      const exitedFrame = u32[2];
      const liveParticles = Math.min(this.maxParticles, u32[3]);
      const speedAccum = u32[4];
      const foamAccum = u32[5];
      const maxYFixed = u32[6];
      this.readbackBuf.unmap();
      this.readbackInFlight = false;

      const sampleCount = Math.max(1, liveParticles / 16);
      const avgSpeed = speedAccum / sampleCount;
      const splashEnergy = Math.min(1.0, (foamAccum / (sampleCount * 64.0)) * 2.4);
      const exitedPerSec = exitedFrame * 60;
      const progressPct = Math.min(100, Math.max(0, (maxYFixed / 100.0 - this.maze.y0) / this.maze.mazeH * 100));

      this.stats.liveParticles = liveParticles;
      this.stats.exitedPerSec = this.stats.exitedPerSec * 0.72 + exitedPerSec * 0.28;
      this.stats.totalExited += exitedFrame * 4;
      this.stats.avgSpeed = this.stats.avgSpeed * 0.8 + avgSpeed * 0.2;
      this.stats.splashEnergy = this.stats.splashEnergy * 0.75 + splashEnergy * 0.25;
      this.stats.progressPct = this.stats.solved ? 100 : progressPct;

      if (exitedFrame >= 2) {
        this.consecutiveExitFrames++;
        if (!this.stats.solved && this.consecutiveExitFrames >= 2) {
          this.stats.solved = true;
          this.stats.solveTimeSec = this.simTime;
        }
      } else {
        this.consecutiveExitFrames = Math.max(0, this.consecutiveExitFrames - 1);
      }
    }).catch(() => {
      this.readbackInFlight = false;
    });
  }

  resize(width, height) {
    if (this.destroyed) return;
    this.canvas.width = Math.max(2, width | 0);
    this.canvas.height = Math.max(2, height | 0);
  }

  destroy() {
    this.destroyed = true;
    const bufs = [
      this.simUniformBuf, this.renderUniformBuf, this.blurHUniformBuf, this.blurVUniformBuf,
      this.uAccumBuf, this.vAccumBuf, this.uBuf, this.vBuf,
      this.densityBuf, this.solidBuf, this.wallSdfBuf, this.cellType0Buf, this.p0Buf, this.rhs0Buf,
      this.gridFieldBuf, this.cellType1Buf, this.p1Buf, this.rhs1Buf, this.cellType2Buf, this.p2Buf, this.rhs2Buf,
      this.countersBuf, this.readbackBuf, this.posVelBuf, this.metaBuf,
      ...Object.values(this.mgU || {}),
    ];
    for (const b of bufs) {
      try { b?.destroy(); } catch {}
    }
    try { this.splatTex?.destroy(); } catch {}
    try { this.blurTempTex?.destroy(); } catch {}
    try { this.smoothTex?.destroy(); } catch {}
  }
}
