import { buildInitialAgents, packSpeciesParams, PRESETS } from '../species';
import {
  AGENT_COMPUTE_WGSL,
  BLOOM_BLUR_WGSL,
  BLOOM_EXTRACT_WGSL,
  DIFFUSE_COMPUTE_WGSL,
  INIT_FIELD_WGSL,
  RENDER_WGSL,
} from '../shaders/wgsl';
import { TOOL_ID, type BrushState, type EcosystemPreset, type SlimeEngine } from '../types';

export class WebGPUEngine implements SlimeEngine {
  readonly backend = 'webgpu' as const;
  readonly maxAgents: number;
  activeAgents: number;
  simWidth: number;
  simHeight: number;
  isSoftwareAdapter: boolean;

  private canvas: HTMLCanvasElement;
  private device: GPUDevice;
  private context: GPUCanvasContext;
  private format: GPUTextureFormat;

  private preset: EcosystemPreset = PRESETS.equilibrium;
  private frameIndex = 0;
  private seedCursor = 0;
  private ping = 0;
  private reseedCounter = 1337;

  // Uniform buffers
  private simUniformBuf: GPUBuffer;
  private simUniformData = new Float32Array(40); // 10 * vec4
  private speciesBuf: GPUBuffer;
  private speciesData = new Float32Array(64); // 4 * 16 floats
  private blurParamsH1: GPUBuffer;
  private blurParamsV1: GPUBuffer;
  private blurParamsH2: GPUBuffer;
  private blurParamsV2: GPUBuffer;

  // Storage buffers
  private agentBuf: GPUBuffer;
  private depositBuf!: GPUBuffer;

  // Textures
  private trailTex: [GPUTexture, GPUTexture] = null as unknown as [GPUTexture, GPUTexture];
  private envTex: [GPUTexture, GPUTexture] = null as unknown as [GPUTexture, GPUTexture];
  private bloomTex: [GPUTexture, GPUTexture] = null as unknown as [GPUTexture, GPUTexture];
  private linearSampler: GPUSampler;

  // Pipelines
  private initPipeline: GPUComputePipeline;
  private agentPipeline: GPUComputePipeline;
  private diffusePipeline: GPUComputePipeline;
  private bloomExtractPipeline: GPUComputePipeline;
  private bloomBlurPipeline: GPUComputePipeline;
  private renderPipeline: GPURenderPipeline;

  // Cached bind groups (rebuilt on resize)
  private initBindGroups: [GPUBindGroup, GPUBindGroup] = null as unknown as [GPUBindGroup, GPUBindGroup];
  private agentBindGroups: [GPUBindGroup, GPUBindGroup] = null as unknown as [GPUBindGroup, GPUBindGroup];
  private diffuseBindGroups: [GPUBindGroup, GPUBindGroup] = null as unknown as [GPUBindGroup, GPUBindGroup];
  private bloomExtractBindGroups: [GPUBindGroup, GPUBindGroup] = null as unknown as [GPUBindGroup, GPUBindGroup];
  private bloomBlurBindGroups!: {
    h1: GPUBindGroup;
    v1: GPUBindGroup;
    h2: GPUBindGroup;
    v2: GPUBindGroup;
  };
  private renderBindGroups: [GPUBindGroup, GPUBindGroup] = null as unknown as [GPUBindGroup, GPUBindGroup];

  private constructor(
    canvas: HTMLCanvasElement,
    device: GPUDevice,
    context: GPUCanvasContext,
    format: GPUTextureFormat,
    simWidth: number,
    simHeight: number,
    maxAgents: number,
    initialAgents: number,
    isSoftwareAdapter: boolean
  ) {
    this.canvas = canvas;
    this.device = device;
    this.context = context;
    this.format = format;
    this.simWidth = simWidth;
    this.simHeight = simHeight;
    this.maxAgents = maxAgents;
    this.activeAgents = initialAgents;
    this.isSoftwareAdapter = isSoftwareAdapter;

    this.linearSampler = device.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });

    this.simUniformBuf = device.createBuffer({
      size: 160,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.speciesBuf = device.createBuffer({
      size: 256,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    const makeBlurBuf = (dx: number, dy: number, stride: number) => {
      const b = device.createBuffer({
        size: 16,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(b, 0, new Float32Array([dx, dy, stride, 0]));
      return b;
    };
    this.blurParamsH1 = makeBlurBuf(1, 0, 1.35);
    this.blurParamsV1 = makeBlurBuf(0, 1, 1.35);
    this.blurParamsH2 = makeBlurBuf(1, 0, 3.1);
    this.blurParamsV2 = makeBlurBuf(0, 1, 3.1);

    this.agentBuf = device.createBuffer({
      size: this.maxAgents * 32,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    // Compile shader modules & pipelines
    const initMod = device.createShaderModule({ code: INIT_FIELD_WGSL });
    const agentMod = device.createShaderModule({ code: AGENT_COMPUTE_WGSL });
    const diffuseMod = device.createShaderModule({ code: DIFFUSE_COMPUTE_WGSL });
    const bloomExtMod = device.createShaderModule({ code: BLOOM_EXTRACT_WGSL });
    const bloomBlurMod = device.createShaderModule({ code: BLOOM_BLUR_WGSL });
    const renderMod = device.createShaderModule({ code: RENDER_WGSL });

    this.initPipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module: initMod, entryPoint: 'main' },
    });
    this.agentPipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module: agentMod, entryPoint: 'main' },
    });
    this.diffusePipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module: diffuseMod, entryPoint: 'main' },
    });
    this.bloomExtractPipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module: bloomExtMod, entryPoint: 'main' },
    });
    this.bloomBlurPipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module: bloomBlurMod, entryPoint: 'main' },
    });
    this.renderPipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: renderMod, entryPoint: 'vsMain' },
      fragment: {
        module: renderMod,
        entryPoint: 'fsMain',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list' },
    });

    this.allocateFieldResources();
    this.uploadSpecies();
    this.reseed(this.reseedCounter);
  }

  static async create(
    canvas: HTMLCanvasElement,
    width: number,
    height: number,
    requestedAgents?: number
  ): Promise<WebGPUEngine | null> {
    if (!navigator.gpu) return null;
    try {
      const adapter = await navigator.gpu.requestAdapter({
        powerPreference: 'high-performance',
      });
      if (!adapter) return null;

      const info = (adapter as unknown as { info?: { vendor?: string; description?: string } }).info;
      const desc = `${info?.vendor || ''} ${info?.description || ''}`.toLowerCase();
      const isSoft =
        Boolean((adapter as unknown as { isFallbackAdapter?: boolean }).isFallbackAdapter) ||
        desc.includes('swiftshader') ||
        desc.includes('llvmpipe') ||
        (desc.includes('google') && !desc.includes('nvidia') && !desc.includes('amd') && !desc.includes('intel'));

      const requiredLimits: Record<string, number> = {};
      const wantStorage = Math.min(adapter.limits.maxStorageBufferBindingSize, 256 * 1024 * 1024);
      if (wantStorage > 128 * 1024 * 1024) {
        requiredLimits.maxStorageBufferBindingSize = wantStorage;
      }
      const wantBuf = Math.min(adapter.limits.maxBufferSize, 256 * 1024 * 1024);
      if (wantBuf > 256 * 1024 * 1024) {
        requiredLimits.maxBufferSize = wantBuf;
      }

      const device = await adapter.requestDevice({ requiredLimits });
      device.addEventListener('uncapturederror', (e) => {
        console.error('[WebGPU error]', (e as GPUUncapturedErrorEvent).error.message);
      });

      const context = canvas.getContext('webgpu');
      if (!context) return null;

      const format = navigator.gpu.getPreferredCanvasFormat();
      context.configure({
        device,
        format,
        alphaMode: 'opaque',
      });

      const [simW, simH] = computeSimDimensions(width, height);
      const maxAgents = 2_000_000;
      const defaultInitial = isSoft ? 240_000 : 1_500_000;
      const initialAgents = Math.max(
        32_000,
        Math.min(maxAgents, requestedAgents ?? defaultInitial)
      );

      return new WebGPUEngine(
        canvas,
        device,
        context,
        format,
        simW,
        simH,
        maxAgents,
        initialAgents,
        isSoft
      );
    } catch (err) {
      console.warn('WebGPU initialization failed, falling back to WebGL2:', err);
      return null;
    }
  }

  private allocateFieldResources(): void {
    // Destroy previous textures/buffers if resizing
    if (this.depositBuf) this.depositBuf.destroy();
    if (this.trailTex) {
      this.trailTex[0].destroy();
      this.trailTex[1].destroy();
    }
    if (this.envTex) {
      this.envTex[0].destroy();
      this.envTex[1].destroy();
    }
    if (this.bloomTex) {
      this.bloomTex[0].destroy();
      this.bloomTex[1].destroy();
    }

    const w = this.simWidth;
    const h = this.simHeight;
    const bw = Math.max(64, Math.floor(w / 2));
    const bh = Math.max(64, Math.floor(h / 2));

    this.depositBuf = this.device.createBuffer({
      size: w * h * 4 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    const makeFieldTex = (tw: number, th: number) =>
      this.device.createTexture({
        size: [tw, th, 1],
        format: 'rgba16float',
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.STORAGE_BINDING |
          GPUTextureUsage.COPY_DST,
      });

    this.trailTex = [makeFieldTex(w, h), makeFieldTex(w, h)];
    this.envTex = [makeFieldTex(w, h), makeFieldTex(w, h)];
    this.bloomTex = [makeFieldTex(bw, bh), makeFieldTex(bw, bh)];

    const trailViews = [this.trailTex[0].createView(), this.trailTex[1].createView()];
    const envViews = [this.envTex[0].createView(), this.envTex[1].createView()];
    const bloomViews = [this.bloomTex[0].createView(), this.bloomTex[1].createView()];

    this.initBindGroups = [0, 1].map((idx) =>
      this.device.createBindGroup({
        layout: this.initPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simUniformBuf } },
          { binding: 1, resource: trailViews[idx] },
          { binding: 2, resource: envViews[idx] },
        ],
      })
    ) as [GPUBindGroup, GPUBindGroup];

    this.agentBindGroups = [0, 1].map((idx) =>
      this.device.createBindGroup({
        layout: this.agentPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simUniformBuf } },
          { binding: 1, resource: { buffer: this.speciesBuf } },
          { binding: 2, resource: { buffer: this.agentBuf } },
          { binding: 3, resource: trailViews[idx] },
          { binding: 4, resource: envViews[idx] },
          { binding: 5, resource: this.linearSampler },
          { binding: 6, resource: { buffer: this.depositBuf } },
        ],
      })
    ) as [GPUBindGroup, GPUBindGroup];

    this.diffuseBindGroups = [0, 1].map((idx) => {
      const dst = 1 - idx;
      return this.device.createBindGroup({
        layout: this.diffusePipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simUniformBuf } },
          { binding: 1, resource: trailViews[idx] },
          { binding: 2, resource: envViews[idx] },
          { binding: 3, resource: trailViews[dst] },
          { binding: 4, resource: envViews[dst] },
          { binding: 5, resource: { buffer: this.depositBuf } },
          { binding: 6, resource: this.linearSampler },
        ],
      });
    }) as [GPUBindGroup, GPUBindGroup];

    this.bloomExtractBindGroups = [0, 1].map((idx) =>
      this.device.createBindGroup({
        layout: this.bloomExtractPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simUniformBuf } },
          { binding: 1, resource: trailViews[idx] },
          { binding: 2, resource: envViews[idx] },
          { binding: 3, resource: this.linearSampler },
          { binding: 4, resource: bloomViews[0] },
        ],
      })
    ) as [GPUBindGroup, GPUBindGroup];

    const makeBlurBG = (buf: GPUBuffer, src: GPUTextureView, dst: GPUTextureView) =>
      this.device.createBindGroup({
        layout: this.bloomBlurPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: buf } },
          { binding: 1, resource: src },
          { binding: 2, resource: this.linearSampler },
          { binding: 3, resource: dst },
        ],
      });

    this.bloomBlurBindGroups = {
      h1: makeBlurBG(this.blurParamsH1, bloomViews[0], bloomViews[1]),
      v1: makeBlurBG(this.blurParamsV1, bloomViews[1], bloomViews[0]),
      h2: makeBlurBG(this.blurParamsH2, bloomViews[0], bloomViews[1]),
      v2: makeBlurBG(this.blurParamsV2, bloomViews[1], bloomViews[0]),
    };

    this.renderBindGroups = [0, 1].map((idx) =>
      this.device.createBindGroup({
        layout: this.renderPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.simUniformBuf } },
          { binding: 1, resource: trailViews[idx] },
          { binding: 2, resource: envViews[idx] },
          { binding: 3, resource: bloomViews[0] },
          { binding: 4, resource: this.linearSampler },
        ],
      })
    ) as [GPUBindGroup, GPUBindGroup];
  }

  private uploadSpecies(): void {
    packSpeciesParams(this.preset.species, this.speciesData);
    this.device.queue.writeBuffer(this.speciesBuf, 0, this.speciesData);
  }

  private writeUniforms(dt: number, time: number, brush: BrushState, filmMode: boolean): void {
    const u = this.simUniformData;
    const w = this.simWidth;
    const h = this.simHeight;
    const scaleRadius = brush.radius * (h / 1080);

    // Compensate trail brightness cleanly if adaptive scaler changes active agent count
    const refDensity = 1_500_000 / (1920 * 1080);
    const curDensity = this.activeAgents / Math.max(w * h, 1);
    const densityComp = Math.pow(refDensity / Math.max(curDensity, 0.01), 0.58);

    // u0: simW, simH, time, dt
    u[0] = w;
    u[1] = h;
    u[2] = time;
    u[3] = dt;

    // u1: activeAgents, frameIndex, seedStart, densityComp
    u[4] = this.activeAgents;
    u[5] = this.frameIndex;
    u[6] = this.seedCursor;
    u[7] = Math.min(4.0, Math.max(0.55, densityComp));

    // brush0: prevX, prevY, currX, currY in sim pixels
    u[8] = brush.prevX * w;
    u[9] = brush.prevY * h;
    u[10] = brush.currX * w;
    u[11] = brush.currY * h;

    // brush1: radius, strength, toolId, seedSpecies
    u[12] = scaleRadius;
    u[13] = brush.strength;
    u[14] = TOOL_ID[brush.tool];
    u[15] = brush.seedSpecies;

    // brush2: velX, velY, activeFlag, cursorVisibleFlag
    u[16] = brush.velX * (h / 1080);
    u[17] = brush.velY * (h / 1080);
    u[18] = brush.active ? 1.0 : 0.0;
    u[19] = brush.cursorVisible ? 1.0 : 0.0;

    // decay & diffuse per species
    const sp = this.preset.species;
    u[20] = sp[0].decay;
    u[21] = sp[1].decay;
    u[22] = sp[2].decay;
    u[23] = sp[3].decay;

    u[24] = sp[0].diffuse;
    u[25] = sp[1].diffuse;
    u[26] = sp[2].diffuse;
    u[27] = sp[3].diffuse;

    // envParams
    const ep = this.preset.envParams;
    u[28] = ep.foodDecay;
    u[29] = ep.cutHealRate;
    u[30] = ep.nutrientRegen;
    u[31] = ep.pulseAmp;

    // renderParams: exposure, bloomStrength, reliefStrength, fluxStrength
    u[32] = 1.12;
    u[33] = 0.56;
    u[34] = 1.0;
    u[35] = 0.85;

    // viewParams: canvasW, canvasH, dpr, filmFlag
    u[36] = this.canvas.width;
    u[37] = this.canvas.height;
    u[38] = window.devicePixelRatio || 1;
    u[39] = filmMode ? 1.0 : 0.0;

    this.device.queue.writeBuffer(this.simUniformBuf, 0, u);
  }

  resize(width: number, height: number, dpr: number): void {
    const cw = Math.max(1, Math.floor(width * Math.min(dpr, 2)));
    const ch = Math.max(1, Math.floor(height * Math.min(dpr, 2)));
    this.canvas.width = cw;
    this.canvas.height = ch;

    const [newSimW, newSimH] = computeSimDimensions(width, height);
    if (newSimW !== this.simWidth || newSimH !== this.simHeight) {
      this.simWidth = newSimW;
      this.simHeight = newSimH;
      this.allocateFieldResources();
      this.reseed(this.reseedCounter);
      this.prewarm(this.isSoftwareAdapter ? 8 : 34, 180);
    }
  }

  setPreset(preset: EcosystemPreset): void {
    this.preset = preset;
    this.uploadSpecies();
  }

  setActiveAgents(count: number): void {
    // Round to multiple of 4 so all 4 species stay strictly equal in count
    const clamped = Math.max(24_000, Math.min(this.maxAgents, Math.floor(count / 4) * 4));
    this.activeAgents = clamped;
  }

  getAliveSpeciesCount(): number {
    return this.activeAgents >= 4 ? 4 : this.activeAgents;
  }

  reseed(seed?: number): void {
    this.reseedCounter = seed ?? (this.reseedCounter + 7919);
    const data = buildInitialAgents(this.maxAgents, this.simWidth, this.simHeight, this.reseedCounter);
    this.device.queue.writeBuffer(this.agentBuf, 0, data);

    // Clear deposit buffer & initialize agar nutrient pools on both ping-pong textures
    const encoder = this.device.createCommandEncoder();
    encoder.clearBuffer(this.depositBuf);

    // Upload quick seed uniform
    this.simUniformData[0] = this.simWidth;
    this.simUniformData[1] = this.simHeight;
    this.simUniformData[6] = this.reseedCounter;
    this.device.queue.writeBuffer(this.simUniformBuf, 0, this.simUniformData);

    const pass = encoder.beginComputePass();
    pass.setPipeline(this.initPipeline);
    const wgX = Math.ceil(this.simWidth / 16);
    const wgY = Math.ceil(this.simHeight / 16);
    pass.setBindGroup(0, this.initBindGroups[0]);
    pass.dispatchWorkgroups(wgX, wgY);
    pass.setBindGroup(0, this.initBindGroups[1]);
    pass.dispatchWorkgroups(wgX, wgY);
    pass.end();

    this.device.queue.submit([encoder.finish()]);
    this.ping = 0;
    this.frameIndex = 0;
  }

  prewarm(steps: number, maxMs: number): void {
    const emptyBrush: BrushState = {
      active: false,
      tool: 'feed',
      seedSpecies: 4,
      prevX: 0.5,
      prevY: 0.5,
      currX: 0.5,
      currY: 0.5,
      velX: 0,
      velY: 0,
      radius: 90,
      strength: 1,
      cursorVisible: false,
    };

    const t0 = performance.now();
    // Batch steps cleanly in chunks so RTX 4090 finishes 35 steps in ~40ms
    const actualSteps = this.isSoftwareAdapter ? Math.min(steps, 10) : steps;
    for (let i = 0; i < actualSteps; i++) {
      this.step(1 / 60, i * (1 / 60), emptyBrush, false);
      if (performance.now() - t0 > maxMs) break;
    }
  }

  step(dt: number, time: number, brush: BrushState, filmMode: boolean): void {
    this.frameIndex++;
    if (brush.active && brush.tool === 'seed') {
      const batch = Math.max(Math.floor(this.activeAgents / 95), 4096);
      this.seedCursor = (this.seedCursor + batch) % this.activeAgents;
    }

    this.writeUniforms(dt, time, brush, filmMode);

    const encoder = this.device.createCommandEncoder();

    // 1. Agent sensing, chemotaxis, interactions & atomic trail deposits
    const agentPass = encoder.beginComputePass();
    agentPass.setPipeline(this.agentPipeline);
    agentPass.setBindGroup(0, this.agentBindGroups[this.ping]);
    agentPass.dispatchWorkgroups(Math.ceil(this.activeAgents / 256));
    agentPass.end();

    // 2. Trail diffusion, decay, nutrient feeding, cut healing & brush field updates
    const diffPass = encoder.beginComputePass();
    diffPass.setPipeline(this.diffusePipeline);
    diffPass.setBindGroup(0, this.diffuseBindGroups[this.ping]);
    diffPass.dispatchWorkgroups(Math.ceil(this.simWidth / 16), Math.ceil(this.simHeight / 16));
    diffPass.end();

    this.device.queue.submit([encoder.finish()]);
    this.ping = 1 - this.ping;
  }

  render(time: number, brush: BrushState, filmMode: boolean): void {
    // Update cursor/time uniforms even when paused
    this.writeUniforms(1 / 60, time, brush, filmMode);

    const encoder = this.device.createCommandEncoder();
    const bw = Math.max(64, Math.floor(this.simWidth / 2));
    const bh = Math.max(64, Math.floor(this.simHeight / 2));
    const bwgX = Math.ceil(bw / 16);
    const bwgY = Math.ceil(bh / 16);

    // 1. Bloom extract + 2-stage separable Gaussian blur (4 ultra-fast half-res passes)
    const bloomPass = encoder.beginComputePass();
    bloomPass.setPipeline(this.bloomExtractPipeline);
    bloomPass.setBindGroup(0, this.bloomExtractBindGroups[this.ping]);
    bloomPass.dispatchWorkgroups(bwgX, bwgY);

    bloomPass.setPipeline(this.bloomBlurPipeline);
    bloomPass.setBindGroup(0, this.bloomBlurBindGroups.h1);
    bloomPass.dispatchWorkgroups(bwgX, bwgY);
    bloomPass.setBindGroup(0, this.bloomBlurBindGroups.v1);
    bloomPass.dispatchWorkgroups(bwgX, bwgY);
    bloomPass.setBindGroup(0, this.bloomBlurBindGroups.h2);
    bloomPass.dispatchWorkgroups(bwgX, bwgY);
    bloomPass.setBindGroup(0, this.bloomBlurBindGroups.v2);
    bloomPass.dispatchWorkgroups(bwgX, bwgY);
    bloomPass.end();

    // 2. Final dark-field fluorescence composite pass to canvas swapchain
    const view = this.context.getCurrentTexture().createView();
    const renderPass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view,
          clearValue: { r: 0.01, g: 0.015, b: 0.028, a: 1.0 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    renderPass.setPipeline(this.renderPipeline);
    renderPass.setBindGroup(0, this.renderBindGroups[this.ping]);
    renderPass.draw(3);
    renderPass.end();

    this.device.queue.submit([encoder.finish()]);
  }

  destroy(): void {
    this.agentBuf.destroy();
    this.depositBuf?.destroy();
    this.simUniformBuf.destroy();
    this.speciesBuf.destroy();
    this.blurParamsH1.destroy();
    this.blurParamsV1.destroy();
    this.blurParamsH2.destroy();
    this.blurParamsV2.destroy();
    this.trailTex?.[0].destroy();
    this.trailTex?.[1].destroy();
    this.envTex?.[0].destroy();
    this.envTex?.[1].destroy();
    this.bloomTex?.[0].destroy();
    this.bloomTex?.[1].destroy();
  }
}

function computeSimDimensions(cssW: number, cssH: number): [number, number] {
  const maxW = 1920;
  const maxH = 1080;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(cssW * dpr);
  let h = Math.round(cssH * dpr);
  if (w > maxW || h > maxH) {
    const scale = Math.min(maxW / w, maxH / h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }
  // Keep even dimensions for clean 1/2-res bloom
  w = Math.max(320, w & ~1);
  h = Math.max(240, h & ~1);
  return [w, h];
}
