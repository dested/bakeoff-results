import { buildInitialAgents, PRESETS } from '../species';
import {
  AGENT_DEPOSIT_FS,
  AGENT_TF_VS,
  BLOOM_BLUR_FS,
  BLOOM_EXTRACT_FS,
  DIFFUSE_FS,
  FULLSCREEN_VS,
  INIT_FIELD_FS,
  RENDER_FS,
} from '../shaders/glsl';
import { TOOL_ID, type BrushState, type EcosystemPreset, type SlimeEngine } from '../types';

export class WebGL2Engine implements SlimeEngine {
  readonly backend = 'webgl2' as const;
  readonly maxAgents: number;
  activeAgents: number;
  simWidth: number;
  simHeight: number;
  isSoftwareRenderer: boolean;

  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private preset: EcosystemPreset = PRESETS.equilibrium;
  private ping = 0;
  private agentPing = 0;
  private frameIndex = 0;
  private seedCursor = 0;
  private reseedCounter = 1337;

  // Programs
  private agentProg: WebGLProgram;
  private initProg: WebGLProgram;
  private diffuseProg: WebGLProgram;
  private bloomExtractProg: WebGLProgram;
  private bloomBlurProg: WebGLProgram;
  private renderProg: WebGLProgram;

  // Agent TF buffers & VAOs
  private agentBuffers: [WebGLBuffer, WebGLBuffer];
  private agentVaos: [WebGLVertexArrayObject, WebGLVertexArrayObject];
  private tf: WebGLTransformFeedback;
  private emptyVao: WebGLVertexArrayObject;

  // Field textures & FBOs
  private trailTex: [WebGLTexture, WebGLTexture] = null as unknown as [WebGLTexture, WebGLTexture];
  private envTex: [WebGLTexture, WebGLTexture] = null as unknown as [WebGLTexture, WebGLTexture];
  private depositTex!: WebGLTexture;
  private bloomTex: [WebGLTexture, WebGLTexture] = null as unknown as [WebGLTexture, WebGLTexture];

  private depositFbo!: WebGLFramebuffer;
  private fieldFbos: [WebGLFramebuffer, WebGLFramebuffer] = null as unknown as [WebGLFramebuffer, WebGLFramebuffer];
  private bloomFbos: [WebGLFramebuffer, WebGLFramebuffer] = null as unknown as [WebGLFramebuffer, WebGLFramebuffer];

  private kinData = new Float32Array(16);
  private behData = new Float32Array(16);
  private affData = new Float32Array(16);
  private ecoData = new Float32Array(16);

  private constructor(
    canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    simWidth: number,
    simHeight: number,
    maxAgents: number,
    initialAgents: number,
    isSoftwareRenderer: boolean
  ) {
    this.canvas = canvas;
    this.gl = gl;
    this.simWidth = simWidth;
    this.simHeight = simHeight;
    this.maxAgents = maxAgents;
    this.activeAgents = initialAgents;
    this.isSoftwareRenderer = isSoftwareRenderer;

    this.agentProg = compileProgram(gl, AGENT_TF_VS, AGENT_DEPOSIT_FS, ['vPosAngSp', 'vMeta']);
    this.initProg = compileProgram(gl, FULLSCREEN_VS, INIT_FIELD_FS);
    this.diffuseProg = compileProgram(gl, FULLSCREEN_VS, DIFFUSE_FS);
    this.bloomExtractProg = compileProgram(gl, FULLSCREEN_VS, BLOOM_EXTRACT_FS);
    this.bloomBlurProg = compileProgram(gl, FULLSCREEN_VS, BLOOM_BLUR_FS);
    this.renderProg = compileProgram(gl, FULLSCREEN_VS, RENDER_FS);

    this.emptyVao = gl.createVertexArray()!;
    this.tf = gl.createTransformFeedback()!;

    const b0 = gl.createBuffer()!;
    const b1 = gl.createBuffer()!;
    const byteSize = this.maxAgents * 32;
    gl.bindBuffer(gl.ARRAY_BUFFER, b0);
    gl.bufferData(gl.ARRAY_BUFFER, byteSize, gl.DYNAMIC_COPY);
    gl.bindBuffer(gl.ARRAY_BUFFER, b1);
    gl.bufferData(gl.ARRAY_BUFFER, byteSize, gl.DYNAMIC_COPY);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this.agentBuffers = [b0, b1];

    const makeVao = (buf: WebGLBuffer) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      return vao;
    };
    this.agentVaos = [makeVao(b0), makeVao(b1)];

    this.allocateFieldResources();
    this.updateSpeciesArrays();
    this.reseed(this.reseedCounter);
  }

  static create(
    canvas: HTMLCanvasElement,
    width: number,
    height: number,
    requestedAgents?: number
  ): WebGL2Engine | null {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) return null;

    const extFloat = gl.getExtension('EXT_color_buffer_float');
    const extHalf = gl.getExtension('EXT_color_buffer_half_float');
    if (!extFloat && !extHalf) {
      console.warn('WebGL2 missing float/half-float render targets');
      return null;
    }
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = (
      dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    )
      .toString()
      .toLowerCase();
    const isSoft = rendererStr.includes('swiftshader') || rendererStr.includes('llvmpipe');

    const [simW, simH] = computeSimDimensions(width, height);
    const maxAgents = 1_400_000;
    const defaultInitial = isSoft ? 160_000 : 1_100_000;
    const initialAgents = Math.max(
      24_000,
      Math.min(maxAgents, requestedAgents ?? defaultInitial)
    );

    return new WebGL2Engine(canvas, gl, simW, simH, maxAgents, initialAgents, isSoft);
  }

  private allocateFieldResources(): void {
    const gl = this.gl;
    const delTex = (t?: WebGLTexture) => t && gl.deleteTexture(t);
    const delFbo = (f?: WebGLFramebuffer) => f && gl.deleteFramebuffer(f);
    if (this.trailTex) { delTex(this.trailTex[0]); delTex(this.trailTex[1]); }
    if (this.envTex) { delTex(this.envTex[0]); delTex(this.envTex[1]); }
    if (this.bloomTex) { delTex(this.bloomTex[0]); delTex(this.bloomTex[1]); }
    delTex(this.depositTex);
    delFbo(this.depositFbo);
    if (this.fieldFbos) { delFbo(this.fieldFbos[0]); delFbo(this.fieldFbos[1]); }
    if (this.bloomFbos) { delFbo(this.bloomFbos[0]); delFbo(this.bloomFbos[1]); }

    const w = this.simWidth;
    const h = this.simHeight;
    const bw = Math.max(64, Math.floor(w / 2));
    const bh = Math.max(64, Math.floor(h / 2));

    const makeTex = (tw: number, th: number) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, tw, th, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };

    this.trailTex = [makeTex(w, h), makeTex(w, h)];
    this.envTex = [makeTex(w, h), makeTex(w, h)];
    this.depositTex = makeTex(w, h);
    this.bloomTex = [makeTex(bw, bh), makeTex(bw, bh)];

    this.depositFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.depositFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.depositTex, 0);

    const makeFieldFbo = (tr: WebGLTexture, ev: WebGLTexture) => {
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tr, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, ev, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      return fbo;
    };
    this.fieldFbos = [
      makeFieldFbo(this.trailTex[0], this.envTex[0]),
      makeFieldFbo(this.trailTex[1], this.envTex[1]),
    ];

    const makeSingleFbo = (tex: WebGLTexture) => {
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return fbo;
    };
    this.bloomFbos = [makeSingleFbo(this.bloomTex[0]), makeSingleFbo(this.bloomTex[1])];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private updateSpeciesArrays(): void {
    const DEG = Math.PI / 180;
    for (let i = 0; i < 4; i++) {
      const s = this.preset.species[i];
      const o = i * 4;
      this.kinData[o + 0] = s.sensorDist;
      this.kinData[o + 1] = s.sensorAngleDeg * DEG;
      this.kinData[o + 2] = s.turnAngleDeg * DEG;
      this.kinData[o + 3] = s.moveSpeed;
      this.behData[o + 0] = s.depositAmt;
      this.behData[o + 1] = s.chiralBias;
      this.behData[o + 2] = s.pulseFreq;
      this.behData[o + 3] = s.pulseDepth;
      this.affData[o + 0] = s.affinity[0];
      this.affData[o + 1] = s.affinity[1];
      this.affData[o + 2] = s.affinity[2];
      this.affData[o + 3] = s.affinity[3];
      this.ecoData[o + 0] = s.foodWeight;
      this.ecoData[o + 1] = s.crowdThreshold;
      this.ecoData[o + 2] = s.wanderJitter;
      this.ecoData[o + 3] = s.arterialBoost;
    }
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
      this.prewarm(this.isSoftwareRenderer ? 8 : 30, 180);
    }
  }

  setPreset(preset: EcosystemPreset): void {
    this.preset = preset;
    this.updateSpeciesArrays();
  }

  setActiveAgents(count: number): void {
    this.activeAgents = Math.max(24_000, Math.min(this.maxAgents, Math.floor(count / 4) * 4));
  }

  getAliveSpeciesCount(): number {
    return this.activeAgents >= 4 ? 4 : this.activeAgents;
  }

  reseed(seed?: number): void {
    const gl = this.gl;
    this.reseedCounter = seed ?? (this.reseedCounter + 7919);

    // Convert species u32 slot to float for GLSL vec4 attribute and flip Y to match GL coords
    const raw = buildInitialAgents(this.maxAgents, this.simWidth, this.simHeight, this.reseedCounter);
    const f32 = new Float32Array(raw);
    const u32 = new Uint32Array(raw);
    for (let i = 0; i < this.maxAgents; i++) {
      const b = i * 8;
      f32[b + 1] = this.simHeight - f32[b + 1];
      f32[b + 2] = -f32[b + 2];
      f32[b + 3] = u32[b + 3];
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.agentBuffers[0]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, f32);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.agentBuffers[1]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, f32);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    // Initialize both field ping-pong buffers with subtle agar nutrient pools
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, this.simWidth, this.simHeight);
    gl.useProgram(this.initProg);
    gl.uniform4f(gl.getUniformLocation(this.initProg, 'uSim'), this.simWidth, this.simHeight, this.reseedCounter, 0);
    gl.bindVertexArray(this.emptyVao);
    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fieldFbos[i]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);

    this.ping = 0;
    this.agentPing = 0;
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
    const n = this.isSoftwareRenderer ? Math.min(steps, 10) : steps;
    for (let i = 0; i < n; i++) {
      this.step(1 / 60, i * (1 / 60), emptyBrush, false);
      if (performance.now() - t0 > maxMs) break;
    }
  }

  step(dt: number, time: number, brush: BrushState, _filmMode: boolean): void {
    const gl = this.gl;
    this.frameIndex++;
    if (brush.active && brush.tool === 'seed') {
      const batch = Math.max(Math.floor(this.activeAgents / 95), 4096);
      this.seedCursor = (this.seedCursor + batch) % this.activeAgents;
    }

    const w = this.simWidth;
    const h = this.simHeight;
    const scaleRad = brush.radius * (h / 1080);

    // Convert top-left pointer normalized coords to GL bottom-left sim pixel coords
    const bx0 = brush.prevX * w;
    const by0 = (1 - brush.prevY) * h;
    const bx1 = brush.currX * w;
    const by1 = (1 - brush.currY) * h;
    const bvx = brush.velX * (h / 1080);
    const bvy = -brush.velY * (h / 1080);

    const refDensity = 1_500_000 / (1920 * 1080);
    const curDensity = this.activeAgents / Math.max(w * h, 1);
    const densityComp = Math.min(4.0, Math.max(0.55, Math.pow(refDensity / Math.max(curDensity, 0.01), 0.58)));

    // --- Pass 1: Transform Feedback Agent Update + Additive Deposit ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.depositFbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.useProgram(this.agentProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.trailTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.agentProg, 'uTrail'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.envTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.agentProg, 'uEnv'), 1);

    gl.uniform4f(gl.getUniformLocation(this.agentProg, 'uSim'), w, h, time, dt);
    gl.uniform4f(gl.getUniformLocation(this.agentProg, 'uCounts'), this.activeAgents, this.frameIndex, this.seedCursor, densityComp);
    gl.uniform4f(gl.getUniformLocation(this.agentProg, 'uBrush0'), bx0, by0, bx1, by1);
    gl.uniform4f(gl.getUniformLocation(this.agentProg, 'uBrush1'), scaleRad, brush.strength, TOOL_ID[brush.tool], brush.seedSpecies);
    gl.uniform4f(gl.getUniformLocation(this.agentProg, 'uBrush2'), bvx, bvy, brush.active ? 1 : 0, this.preset.envParams.pulseAmp);
    gl.uniform4fv(gl.getUniformLocation(this.agentProg, 'uKin'), this.kinData);
    gl.uniform4fv(gl.getUniformLocation(this.agentProg, 'uBeh'), this.behData);
    gl.uniform4fv(gl.getUniformLocation(this.agentProg, 'uAff'), this.affData);
    gl.uniform4fv(gl.getUniformLocation(this.agentProg, 'uEco'), this.ecoData);

    const srcAgent = this.agentPing;
    const dstAgent = 1 - srcAgent;

    gl.bindVertexArray(this.agentVaos[srcAgent]);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.tf);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.agentBuffers[dstAgent]);

    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, this.activeAgents);
    gl.endTransformFeedback();

    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    this.agentPing = dstAgent;

    // --- Pass 2: Diffusion, Decay, Nutrient Dynamics & Brush Field Paint ---
    const dstField = 1 - this.ping;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fieldFbos[dstField]);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.diffuseProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.trailTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.diffuseProg, 'uTrail'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.envTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.diffuseProg, 'uEnv'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.depositTex);
    gl.uniform1i(gl.getUniformLocation(this.diffuseProg, 'uDeposit'), 2);

    const sp = this.preset.species;
    const ep = this.preset.envParams;
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uSim'), w, h, time, dt);
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uDecay'), sp[0].decay, sp[1].decay, sp[2].decay, sp[3].decay);
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uDiffuse'), sp[0].diffuse, sp[1].diffuse, sp[2].diffuse, sp[3].diffuse);
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uEnvParams'), ep.foodDecay, ep.cutHealRate, ep.nutrientRegen, ep.pulseAmp);
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uBrush0'), bx0, by0, bx1, by1);
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uBrush1'), scaleRad, brush.strength, TOOL_ID[brush.tool], brush.seedSpecies);
    gl.uniform4f(gl.getUniformLocation(this.diffuseProg, 'uBrush2'), bvx, bvy, brush.active ? 1 : 0, 0);

    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.ping = dstField;
  }

  render(time: number, brush: BrushState, filmMode: boolean): void {
    const gl = this.gl;
    const w = this.simWidth;
    const h = this.simHeight;
    const bw = Math.max(64, Math.floor(w / 2));
    const bh = Math.max(64, Math.floor(h / 2));

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);

    // 1. Bloom extract
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbos[0]);
    gl.viewport(0, 0, bw, bh);
    gl.useProgram(this.bloomExtractProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.trailTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.bloomExtractProg, 'uTrail'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.envTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.bloomExtractProg, 'uEnv'), 1);
    gl.uniform2f(gl.getUniformLocation(this.bloomExtractProg, 'uTexel'), 1 / w, 1 / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Separable 2-stage bloom blur
    gl.useProgram(this.bloomBlurProg);
    gl.uniform1i(gl.getUniformLocation(this.bloomBlurProg, 'uSrc'), 0);
    const stepLoc = gl.getUniformLocation(this.bloomBlurProg, 'uStep');

    const blurPasses: [number, number, number, number][] = [
      [0, 1, 1.35 / bw, 0],
      [1, 0, 0, 1.35 / bh],
      [0, 1, 3.1 / bw, 0],
      [1, 0, 0, 3.1 / bh],
    ];
    for (const [src, dst, sx, sy] of blurPasses) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbos[dst]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[src]);
      gl.uniform2f(stepLoc, sx, sy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. Final composite to canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.renderProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.trailTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.renderProg, 'uTrail'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.envTex[this.ping]);
    gl.uniform1i(gl.getUniformLocation(this.renderProg, 'uEnv'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[0]);
    gl.uniform1i(gl.getUniformLocation(this.renderProg, 'uBloom'), 2);

    const scaleRad = brush.radius * (h / 1080);
    gl.uniform4f(gl.getUniformLocation(this.renderProg, 'uSim'), w, h, time, filmMode ? 1 : 0);
    gl.uniform4f(
      gl.getUniformLocation(this.renderProg, 'uBrush0'),
      brush.prevX * w,
      (1 - brush.prevY) * h,
      brush.currX * w,
      (1 - brush.currY) * h
    );
    gl.uniform4f(gl.getUniformLocation(this.renderProg, 'uBrush1'), scaleRad, brush.strength, TOOL_ID[brush.tool], brush.seedSpecies);
    gl.uniform4f(gl.getUniformLocation(this.renderProg, 'uBrush2'), 0, 0, brush.active ? 1 : 0, brush.cursorVisible ? 1 : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  destroy(): void {
    const gl = this.gl;
    gl.deleteProgram(this.agentProg);
    gl.deleteProgram(this.initProg);
    gl.deleteProgram(this.diffuseProg);
    gl.deleteProgram(this.bloomExtractProg);
    gl.deleteProgram(this.bloomBlurProg);
    gl.deleteProgram(this.renderProg);
    gl.deleteBuffer(this.agentBuffers[0]);
    gl.deleteBuffer(this.agentBuffers[1]);
    gl.deleteTransformFeedback(this.tf);
  }
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`GLSL compile failed: ${log}`);
  }
  return s;
}

function compileProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
  tfVaryings?: string[]
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  if (tfVaryings) {
    gl.transformFeedbackVaryings(prog, tfVaryings, gl.INTERLEAVED_ATTRIBS);
  }
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`GLSL link failed: ${log}`);
  }
  return prog;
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
  w = Math.max(320, w & ~1);
  h = Math.max(240, h & ~1);
  return [w, h];
}
