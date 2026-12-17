import * as shaders from "../shaders/wgsl.js";

export class FluidSim {
  constructor(device, canvas, config, canvasFormat) {
    this.device = device;
    this.canvas = canvas;
    this.config = config;
    this.canvasFormat = canvasFormat || "bgra8unorm";
    this.frame = 0;
    this.time = 0;
    this.emitCount = 0;

    this._initBuffers();
    this._initPipelines();
    this._initTextures();
    this._initRenderPipelines();
    this._updateUniforms(1 / 60);
  }

  _initBuffers() {
    const { numParticles, worldW, worldH, h } = this.config;
    const gridW = Math.ceil(worldW / h) + 1;
    const gridH = Math.ceil(worldH / h) + 1;
    this.gridW = gridW;
    this.gridH = gridH;
    const numCells = gridW * gridH;
    const MAX_PER_CELL = 96;

    const mk = (size, usage, label) =>
      this.device.createBuffer({ size, usage, label });

    this.bufPositions = mk(numParticles * 8, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC);
    this.bufVelocities = mk(numParticles * 8, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufPredicted = mk(numParticles * 8, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufLambdas = mk(numParticles * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufDensities = mk(numParticles * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufAlive = mk(numParticles * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufCellCount = mk(numCells * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufCellItems = mk(numCells * MAX_PER_CELL * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.bufEmitState = mk(4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC);

    this.bufParams = mk(256, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.bufRenderParams = mk(32, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.bufBlurParams = mk(32, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.bufCompositeParams = mk(32, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);

    // SDF buffer
    const { sdf } = this.config;
    this.sdfW = sdf.width;
    this.sdfH = sdf.height;
    this.sdfScale = sdf.cellSize;
    this.bufSDF = mk(sdf.width * sdf.height * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.device.queue.writeBuffer(this.bufSDF, 0, sdf.sdf);

    // Initialize particles
    const aliveData = new Uint32Array(numParticles);
    this.device.queue.writeBuffer(this.bufAlive, 0, aliveData);

    const posData = new Float32Array(numParticles * 2);
    for (let i = 0; i < numParticles; i++) {
      posData[i * 2] = -1000;
      posData[i * 2 + 1] = -1000;
    }
    this.device.queue.writeBuffer(this.bufPositions, 0, posData);
    this.device.queue.writeBuffer(this.bufPredicted, 0, posData);
    this.device.queue.writeBuffer(this.bufEmitState, 0, new Uint32Array([0]));
  }

  _initPipelines() {
    const d = this.device;
    const mkCS = (code) => {
      const module = d.createShaderModule({ code });
      return d.createComputePipeline({
        layout: "auto",
        compute: { module, entryPoint: "main" },
      });
    };

    this.pipeApplyForces = mkCS(shaders.APPLY_FORCES);
    this.pipeClearGrid = mkCS(shaders.CLEAR_GRID);
    this.pipeBuildGrid = mkCS(shaders.BUILD_GRID);
    this.pipeLambda = mkCS(shaders.COMPUTE_LAMBDA);
    this.pipeDeltaP = mkCS(shaders.COMPUTE_DELTAP);
    this.pipeUpdateVel = mkCS(shaders.UPDATE_VELOCITY);
    this.pipeViscosity = mkCS(shaders.APPLYY_VISCOSITY);
    this.pipeCollide = mkCS(shaders.COLLIDE_WALLS);
    this.pipeEmit = mkCS(shaders.EMIT_PARTICLES);
    this.pipeActivateEmit = mkCS(shaders.ACTIVATE_EMIT);
  }

  _initTextures() {
    const d = this.device;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.texW = w;
    this.texH = h;

    const texDesc = {
      size: [w, h],
      format: "rgba16float",
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    };
    this.texFluid = d.createTexture(texDesc);
    this.texFluidBlur = d.createTexture(texDesc);
    this.texFluidBlur2 = d.createTexture(texDesc);
    this.texMaze = d.createTexture({
      size: [w, h],
      format: "rgba8unorm",
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });

    this.viewFluid = this.texFluid.createView();
    this.viewFluidBlur = this.texFluidBlur.createView();
    this.viewFluidBlur2 = this.texFluidBlur2.createView();
    this.viewMaze = this.texMaze.createView();

    this.sampler = d.createSampler({
      magFilter: "linear",
      minFilter: "linear",
      addressModeU: "clamp-to-edge",
      addressModeV: "clamp-to-edge",
    });
  }

  uploadMaze(imageData) {
    this.device.queue.writeTexture(
      { texture: this.texMaze },
      imageData,
      { bytesPerRow: this.texW * 4, rowsPerImage: this.texH },
      { width: this.texW, height: this.texH }
    );
  }

  _initRenderPipelines() {
    const d = this.device;

    // Splat pipeline
    const splatModule = d.createShaderModule({ code: shaders.SPLAT_SHADER });
    this.pipeSplat = d.createRenderPipeline({
      layout: "auto",
      vertex: { module: splatModule, entryPoint: "vs_main" },
      fragment: {
        module: splatModule,
        entryPoint: "fs_main",
        targets: [{ format: "rgba16float", blend: {
          color: { srcFactor: "one", dstFactor: "one", operation: "add" },
          alpha: { srcFactor: "one", dstFactor: "one", operation: "add" },
        }}],
      },
      primitive: { topology: "triangle-list" },
    });

    // Blur pipeline
    const blurModule = d.createShaderModule({ code: shaders.BLUR_SHADER });
    this.pipeBlur = d.createRenderPipeline({
      layout: "auto",
      vertex: { module: blurModule, entryPoint: "vs_main" },
      fragment: {
        module: blurModule,
        entryPoint: "fs_main",
        targets: [{ format: "rgba16float" }],
      },
      primitive: { topology: "triangle-list" },
    });

    // Composite pipeline
    const compositeModule = d.createShaderModule({ code: shaders.COMPOSITE_SHADER });
    this.pipeComposite = d.createRenderPipeline({
      layout: "auto",
      vertex: { module: compositeModule, entryPoint: "vs_main" },
      fragment: {
        module: compositeModule,
        entryPoint: "fs_main",
        targets: [{ format: this.canvasFormat }],
      },
      primitive: { topology: "triangle-list" },
    });
  }

  _updateUniforms(dt) {
    const c = this.config;
    // SimParams layout: f32 x 10, u32 x 3, f32 x 2, u32 x 2, f32 x 2, f32 x 2, u32 x 1, f32 x 4, f32 x 3
    // Total 32 floats (128 bytes)
    const buf = new ArrayBuffer(256);
    const f32 = new Float32Array(buf);
    const u32 = new Uint32Array(buf);

    f32[0] = dt;
    f32[1] = c.h;
    f32[2] = c.h * c.h;
    f32[3] = c.restDensity;
    f32[4] = c.relaxationEps;
    f32[5] = c.gravityX;
    f32[6] = c.gravityY;
    f32[7] = c.viscosityStrength;
    f32[8] = c.wallThickness;
    f32[9] = c.particleRadius;
    u32[10] = c.numParticles;
    u32[11] = this.gridW;
    u32[12] = this.gridH;
    f32[13] = c.worldW;
    f32[14] = c.worldH;
    u32[15] = this.sdfW;
    u32[16] = this.sdfH;
    f32[17] = this.sdfScale;
    f32[18] = c.corrK;
    f32[19] = c.corrQ;
    f32[20] = c.emitRate;
    u32[21] = c.emitCount;
    f32[22] = this.time;
    f32[23] = c.surfaceTension;
    this.device.queue.writeBuffer(this.bufParams, 0, buf, 0, 128);

    const rpBuf = new ArrayBuffer(32);
    const rpF = new Float32Array(rpBuf);
    rpF[0] = c.worldW;
    rpF[1] = c.worldH;
    rpF[2] = c.splatRadius;
    new Uint32Array(rpBuf)[3] = c.numParticles;
    this.device.queue.writeBuffer(this.bufRenderParams, 0, rpBuf);

    const cpBuf = new ArrayBuffer(32);
    const cpF = new Float32Array(cpBuf);
    cpF[0] = c.worldW;
    cpF[1] = c.worldH;
    cpF[2] = this.time;
    new Uint32Array(cpBuf)[3] = c.numParticles;
    cpF[4] = c.splatRadius;
    this.device.queue.writeBuffer(this.bufCompositeParams, 0, cpBuf);
  }

  _bindGroup(pipeline, buffers) {
    return this.device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((buf, i) => ({
        binding: i,
        resource: { buffer: buf },
      })),
    });
  }

  _dispatchCompute(encoder, pipeline, bindGroups, workgroups) {
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    for (let i = 0; i < bindGroups.length; i++) {
      pass.setBindGroup(i, bindGroups[i]);
    }
    pass.dispatchWorkgroups(workgroups);
    pass.end();
  }

  step(dt) {
    const d = this.device;
    this.time += dt;
    this.frame++;

    // Track emit count on CPU
    const prevEmit = this.emitCount;
    this.emitCount = Math.min(
      this.config.numParticles,
      this.emitCount + this.config.emitRate
    );

    this._updateUniforms(dt);

    const numWg = Math.ceil(this.config.numParticles / 256);
    const gridWg = Math.ceil((this.gridW * this.gridH) / 256);

    const encoder = d.createCommandEncoder();

    // Activate emission
    {
      const bg = this._bindGroup(this.pipeActivateEmit, [this.bufEmitState, this.bufParams]);
      this._dispatchCompute(encoder, this.pipeActivateEmit, [bg], 1);
    }

    // Emit new particles
    {
      const bg = this._bindGroup(this.pipeEmit, [
        this.bufPositions, this.bufVelocities, this.bufPredicted,
        this.bufAlive, this.bufParams, this.bufEmitState,
      ]);
      this._dispatchCompute(encoder, this.pipeEmit, [bg], numWg);
    }

    // Apply forces + predict
    {
      const bg = this._bindGroup(this.pipeApplyForces, [
        this.bufPositions, this.bufVelocities, this.bufPredicted, this.bufParams,
      ]);
      this._dispatchCompute(encoder, this.pipeApplyForces, [bg], numWg);
    }

    // Clear grid
    {
      const bg = this._bindGroup(this.pipeClearGrid, [this.bufCellCount, this.bufParams]);
      this._dispatchCompute(encoder, this.pipeClearGrid, [bg], gridWg);
    }

    // Build grid
    {
      const bg = this._bindGroup(this.pipeBuildGrid, [
        this.bufPredicted, this.bufCellCount, this.bufCellItems, this.bufParams,
      ]);
      this._dispatchCompute(encoder, this.pipeBuildGrid, [bg], numWg);
    }

    // PBF iterations
    for (let iter = 0; iter < this.config.solverIters; iter++) {
      {
        const bg = this._bindGroup(this.pipeLambda, [
          this.bufPredicted, this.bufLambdas, this.bufDensities,
          this.bufCellCount, this.bufCellItems, this.bufParams,
        ]);
        this._dispatchCompute(encoder, this.pipeLambda, [bg], numWg);
      }
      {
        const bg = this._bindGroup(this.pipeDeltaP, [
          this.bufPredicted, this.bufLambdas,
          this.bufCellCount, this.bufCellItems, this.bufParams,
        ]);
        this._dispatchCompute(encoder, this.pipeDeltaP, [bg], numWg);
      }
    }

    // Update velocity
    {
      const bg = this._bindGroup(this.pipeUpdateVel, [
        this.bufPositions, this.bufVelocities, this.bufPredicted, this.bufParams,
      ]);
      this._dispatchCompute(encoder, this.pipeUpdateVel, [bg], numWg);
    }

    // Viscosity
    {
      const bg = this._bindGroup(this.pipeViscosity, [
        this.bufPositions, this.bufVelocities, this.bufCellCount, this.bufCellItems, this.bufParams,
      ]);
      this._dispatchCompute(encoder, this.pipeViscosity, [bg], numWg);
    }

    // Wall collision
    {
      const bg = this._bindGroup(this.pipeCollide, [
        this.bufPositions, this.bufVelocities, this.bufSDF, this.bufParams,
      ]);
      this._dispatchCompute(encoder, this.pipeCollide, [bg], numWg);
    }

    d.queue.submit([encoder.finish()]);
  }

  render(encoder, targetView) {
    // Pass 1: Splat particles
    {
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: this.viewFluid,
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: "clear",
          storeOp: "store",
        }],
      });
      pass.setPipeline(this.pipeSplat);
      const bg = this.device.createBindGroup({
        layout: this.pipeSplat.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.bufPositions } },
          { binding: 1, resource: { buffer: this.bufVelocities } },
          { binding: 2, resource: { buffer: this.bufAlive } },
          { binding: 3, resource: { buffer: this.bufRenderParams } },
        ],
      });
      pass.setBindGroup(0, bg);
      pass.draw(6, this.config.numParticles);
      pass.end();
    }

    // Pass 2: Blur horizontal
    {
      const bp = new Float32Array(8);
      bp[0] = 1;
      bp[1] = 0;
      bp[2] = 1 / this.texW;
      bp[3] = 1 / this.texH;
      this.device.queue.writeBuffer(this.bufBlurParams, 0, bp);

      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: this.viewFluidBlur,
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: "clear",
          storeOp: "store",
        }],
      });
      pass.setPipeline(this.pipeBlur);
      const bg = this.device.createBindGroup({
        layout: this.pipeBlur.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.viewFluid },
          { binding: 1, resource: this.sampler },
          { binding: 2, resource: { buffer: this.bufBlurParams } },
        ],
      });
      pass.setBindGroup(0, bg);
      pass.draw(6);
      pass.end();
    }

    // Pass 3: Blur vertical
    {
      const bp = new Float32Array(8);
      bp[0] = 0;
      bp[1] = 1;
      bp[2] = 1 / this.texW;
      bp[3] = 1 / this.texH;
      this.device.queue.writeBuffer(this.bufBlurParams, 0, bp);

      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: this.viewFluidBlur2,
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: "clear",
          storeOp: "store",
        }],
      });
      pass.setPipeline(this.pipeBlur);
      const bg = this.device.createBindGroup({
        layout: this.pipeBlur.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.viewFluidBlur },
          { binding: 1, resource: this.sampler },
          { binding: 2, resource: { buffer: this.bufBlurParams } },
        ],
      });
      pass.setBindGroup(0, bg);
      pass.draw(6);
      pass.end();
    }

    // Pass 4: Composite
    {
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: targetView,
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          loadOp: "clear",
          storeOp: "store",
        }],
      });
      pass.setPipeline(this.pipeComposite);
      const bg = this.device.createBindGroup({
        layout: this.pipeComposite.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.viewFluidBlur2 },
          { binding: 1, resource: this.sampler },
          { binding: 2, resource: this.viewMaze },
          { binding: 3, resource: this.sampler },
          { binding: 4, resource: { buffer: this.bufCompositeParams } },
        ],
      });
      pass.setBindGroup(0, bg);
      pass.draw(6);
      pass.end();
    }
  }

  reset() {
    const numParticles = this.config.numParticles;
    this.device.queue.writeBuffer(this.bufAlive, 0, new Uint32Array(numParticles));
    const posData = new Float32Array(numParticles * 2);
    for (let i = 0; i < numParticles; i++) {
      posData[i * 2] = -1000;
      posData[i * 2 + 1] = -1000;
    }
    this.device.queue.writeBuffer(this.bufPositions, 0, posData);
    this.device.queue.writeBuffer(this.bufPredicted, 0, posData);
    this.device.queue.writeBuffer(this.bufVelocities, 0, new Float32Array(numParticles * 2));
    this.device.queue.writeBuffer(this.bufEmitState, 0, new Uint32Array([0]));
    this.time = 0;
    this.frame = 0;
    this.emitCount = 0;
  }

  getActiveCount() {
    return this.emitCount;
  }
}
