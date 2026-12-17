import { WAVE_W, WAVE_H, AETHER_PRESETS, buildChamber, editChamber } from "./presets.js";
import {
  FULLSCREEN_VS,
  WAVE_STEP_FS,
  ACOUSTIC_STATS_FS,
  PARTICLE_INIT_FS,
  PARTICLE_STEP_FS,
  AETHER_SPLAT_VS,
  AETHER_SPLAT_FS,
  BLOOM_EXTRACT_FS,
  BLOOM_BLUR_FS,
  AETHER_COMPOSITE_FS,
} from "./shaders.js";

export const AETHER_CAPACITIES = {
  "500k": { label: "524K", texW: 1024, texH: 512, count: 1024 * 512, pointSize: 2.2, exposure: 0.16 },
  "1m":   { label: "1.05M", texW: 1024, texH: 1024, count: 1024 * 1024, pointSize: 2.0, exposure: 0.095 },
  "2m":   { label: "2.10M", texW: 2048, texH: 1024, count: 2048 * 1024, pointSize: 1.85, exposure: 0.052 },
};

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`AetherWave shader compile error:\n${log}`);
  }
  return s;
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
    throw new Error(`AetherWave program link error:\n${log}`);
  }
  const uniforms = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (info) uniforms[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, uniforms };
}

function createTexture(gl, w, h, internalFormat, format, type, filter, data = null) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, data);
  return tex;
}

function createFBO(gl, tex) {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`AetherWave FBO incomplete: 0x${status.toString(16)}`);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return fbo;
}

export class AetherEngine {
  constructor(canvas, initialConfig = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 is required for AetherWave.");
    this.gl = gl;

    if (!gl.getExtension("EXT_color_buffer_float")) {
      throw new Error("EXT_color_buffer_float is required for AetherWave.");
    }
    gl.getExtension("EXT_float_blend");
    gl.getExtension("OES_texture_float_linear");

    this.gridW = WAVE_W;
    this.gridH = WAVE_H;
    this.hdrW = WAVE_W * 2;  // 1024
    this.hdrH = WAVE_H * 2;  // 800
    this.bloomW = WAVE_W / 2; // 256
    this.bloomH = WAVE_H / 2; // 200

    this.presetKey = initialConfig.presetKey || "chladni";
    const pCfg = AETHER_PRESETS[this.presetKey] || AETHER_PRESETS.chladni;

    this.capacityKey = initialConfig.capacityKey || "1m";
    this.freqNorm = initialConfig.freqNorm ?? pCfg.defaultFreq; // 0..1 mapped to crisp omega
    this.symmetry = pCfg.symmetry;
    this.vortexSpin = false;
    this.absorbing = pCfg.absorbing;
    this.gorkovSign = pCfg.gorkovSign;
    this.gorkovGain = 245.0;
    this.streaming = pCfg.streaming;
    this.amplitude = 1.0;
    this.waveVis = 0.36;
    this.palette = 0; // 0=Solar Gold, 1=Abyss, 2=Prism
    this.autoMorph = false;
    this.paused = false;

    this.time = 0;
    this.phase = 0;
    this.focusPos = { x: WAVE_W * 0.5, y: WAVE_H * 0.5 };
    this.focusUserControlled = false;
    this.pulse = { x: -100, y: -100, r: 16, strength: 0 };

    this.pointer = {
      active: false,
      hover: false,
      gx: -100,
      gy: -100,
      tool: "tractor", // 'tractor' | 'shockwave' | 'mirror' | 'lens' | 'erase'
      brushRadius: 11,
    };

    this._resources = { textures: [], fbos: [], programs: [] };
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this._initPrograms();
    this._initGridResources();
    this._initParticleResources(this.capacityKey);
    this.loadPreset(this.presetKey);
  }

  _trackProg(p) { this._resources.programs.push(p.prog); return p; }
  _trackTex(t) { this._resources.textures.push(t); return t; }
  _trackFbo(f) { this._resources.fbos.push(f); return f; }

  _initPrograms() {
    const gl = this.gl;
    this.progs = {
      waveStep: this._trackProg(createProgram(gl, FULLSCREEN_VS, WAVE_STEP_FS)),
      stats: this._trackProg(createProgram(gl, FULLSCREEN_VS, ACOUSTIC_STATS_FS)),
      partInit: this._trackProg(createProgram(gl, FULLSCREEN_VS, PARTICLE_INIT_FS)),
      partStep: this._trackProg(createProgram(gl, FULLSCREEN_VS, PARTICLE_STEP_FS)),
      splat: this._trackProg(createProgram(gl, AETHER_SPLAT_VS, AETHER_SPLAT_FS)),
      bloomExtract: this._trackProg(createProgram(gl, FULLSCREEN_VS, BLOOM_EXTRACT_FS)),
      bloomBlur: this._trackProg(createProgram(gl, FULLSCREEN_VS, BLOOM_BLUR_FS)),
      composite: this._trackProg(createProgram(gl, FULLSCREEN_VS, AETHER_COMPOSITE_FS)),
    };
  }

  _initGridResources() {
    const gl = this.gl;
    const { gridW, gridH, hdrW, hdrH, bloomW, bloomH } = this;

    // Material texture: RGBA32F (mirror, lens, sdf, 1)
    this.matTex = this._trackTex(
      createTexture(gl, gridW, gridH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)
    );

    // Wave ping-pong: RG32F (pCurr, pPrev)
    this.waveTex = [
      this._trackTex(createTexture(gl, gridW, gridH, gl.RG32F, gl.RG, gl.FLOAT, gl.NEAREST)),
      this._trackTex(createTexture(gl, gridW, gridH, gl.RG32F, gl.RG, gl.FLOAT, gl.NEAREST)),
    ];
    this.waveFbo = [
      this._trackFbo(createFBO(gl, this.waveTex[0])),
      this._trackFbo(createFBO(gl, this.waveTex[1])),
    ];
    this.waveIdx = 0;

    // Acoustic time-averaged stats ping-pong: RGBA32F (<p^2>, <|gradP|^2>, Ix, Iy)
    this.statsTex = [
      this._trackTex(createTexture(gl, gridW, gridH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)),
      this._trackTex(createTexture(gl, gridW, gridH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST)),
    ];
    this.statsFbo = [
      this._trackFbo(createFBO(gl, this.statsTex[0])),
      this._trackFbo(createFBO(gl, this.statsTex[1])),
    ];
    this.statsIdx = 0;

    // HDR particle accumulation target: RGBA16F LINEAR + additive blend
    this.hdrTex = this._trackTex(
      createTexture(gl, hdrW, hdrH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR)
    );
    this.hdrFbo = this._trackFbo(createFBO(gl, this.hdrTex));

    // Separable Bloom ping-pong: RGBA16F LINEAR (256x200)
    this.bloomTex = [
      this._trackTex(createTexture(gl, bloomW, bloomH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR)),
      this._trackTex(createTexture(gl, bloomW, bloomH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR)),
    ];
    this.bloomFbo = [
      this._trackFbo(createFBO(gl, this.bloomTex[0])),
      this._trackFbo(createFBO(gl, this.bloomTex[1])),
    ];
  }

  _initParticleResources(capacityKey) {
    const gl = this.gl;
    if (this.partTex) {
      for (const t of this.partTex) gl.deleteTexture(t);
      for (const f of this.partFbo) gl.deleteFramebuffer(f);
    }
    const cfg = AETHER_CAPACITIES[capacityKey] || AETHER_CAPACITIES["1m"];
    this.capacityKey = capacityKey;
    this.cap = cfg;
    this.partW = cfg.texW;
    this.partH = cfg.texH;
    this.particleCount = cfg.count;

    this.partTex = [
      createTexture(gl, this.partW, this.partH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST),
      createTexture(gl, this.partW, this.partH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST),
    ];
    this.partFbo = [
      createFBO(gl, this.partTex[0]),
      createFBO(gl, this.partTex[1]),
    ];
    this.partIdx = 0;
  }

  _bindTex(unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  uploadMaterial() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.matTex);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      this.gridW,
      this.gridH,
      gl.RGBA,
      gl.FLOAT,
      this.chamber.packed
    );
  }

  clearWaves() {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    const clear = (fbo) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, this.gridW, this.gridH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    };
    clear(this.waveFbo[0]);
    clear(this.waveFbo[1]);
    clear(this.statsFbo[0]);
    clear(this.statsFbo[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  scatterParticles(seed = Math.random() * 100) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    const p = this.progs.partInit;
    gl.useProgram(p.prog);
    this._bindTex(0, this.matTex);
    gl.uniform1i(p.uniforms.uMaterial, 0);
    gl.uniform2i(p.uniforms.uPartTexSize, this.partW, this.partH);
    gl.uniform2i(p.uniforms.uGridSize, this.gridW, this.gridH);
    gl.uniform1f(p.uniforms.uSeed, seed);

    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.partFbo[i]);
      gl.viewport(0, 0, this.partW, this.partH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  setCapacity(capacityKey) {
    if (capacityKey === this.capacityKey) return;
    this._initParticleResources(capacityKey);
    this.scatterParticles(Math.random() * 100);
  }

  loadPreset(presetKey) {
    const cfg = AETHER_PRESETS[presetKey] || AETHER_PRESETS.chladni;
    this.presetKey = presetKey;
    this.mode = cfg.defaultMode;
    this.freqNorm = cfg.defaultFreq;
    this.symmetry = cfg.symmetry;
    this.absorbing = cfg.absorbing;
    this.gorkovSign = cfg.gorkovSign;
    this.streaming = cfg.streaming;
    this.focusPos = { x: WAVE_W * 0.5, y: WAVE_H * 0.5 };
    this.focusUserControlled = false;

    this.chamber = buildChamber(presetKey);
    this.uploadMaterial();
    this.clearWaves();
    this.scatterParticles(42.17);

    // Pre-warm wavefield so waves traverse slits, lenses & parabolic dishes immediately on Frame 1!
    const preWarmCycles = presetKey === "doubleslit" || presetKey === "parabolic" || presetKey === "sonicmaze" ? 90 : 48;
    for (let i = 0; i < preWarmCycles; i++) {
      this._stepWaves(6);
      if (i > preWarmCycles - 22) {
        this._stepStats(0.16);
      }
    }
    // Pre-crystallize particles 26 quick steps so Frame 1 opens as a razor-sharp molten-gold sculpture!
    for (let i = 0; i < 26; i++) {
      this._stepParticles(1 / 60);
    }
  }

  triggerShockwave(gx = WAVE_W * 0.5, gy = WAVE_H * 0.5, strength = 2.8) {
    this.pulse = { x: gx, y: gy, r: 16.0, strength };
  }

  clientToGrid(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const u = (clientX - rect.left) / Math.max(rect.width, 1);
    const v = 1.0 - (clientY - rect.top) / Math.max(rect.height, 1);
    return {
      gx: Math.max(0, Math.min(this.gridW, u * this.gridW)),
      gy: Math.max(0, Math.min(this.gridH, v * this.gridH)),
    };
  }

  updatePointer(clientX, clientY, isDown, isClick = false) {
    const { gx, gy } = this.clientToGrid(clientX, clientY);
    const p = this.pointer;
    p.hover = true;
    p.gx = gx;
    p.gy = gy;
    p.active = isDown;

    if (p.tool === "tractor") {
      if (isDown || this.mode === 1) {
        this.focusPos.x = Math.max(44, Math.min(this.gridW - 44, gx));
        this.focusPos.y = Math.max(44, Math.min(this.gridH - 44, gy));
        this.focusUserControlled = true;
        if (isClick && this.mode !== 1) {
          // Even in non-tractor presets, clicking drops a lush harmonic pulse!
          this.triggerShockwave(gx, gy, 2.2);
        }
      }
    } else if (p.tool === "shockwave" && isDown) {
      this.triggerShockwave(gx, gy, isClick ? 3.2 : 1.4);
    } else if (isDown && (p.tool === "mirror" || p.tool === "lens" || p.tool === "erase")) {
      const changed = editChamber(this.chamber, gx, gy, p.brushRadius, p.tool);
      if (changed) this.uploadMaterial();
    }
  }

  endPointer() {
    this.pointer.active = false;
  }

  leavePointer() {
    this.pointer.hover = false;
    this.pointer.active = false;
  }

  // Maps UI normalized frequency [0..1] -> crisp alias-free FDTD omega [0.08 .. 0.28]
  getOmega() {
    return 0.08 + this.freqNorm * 0.20;
  }

  // Friendly musical/acoustic frequency display (110 Hz .. 660 Hz)
  getDisplayHz() {
    return Math.round(110 + this.freqNorm * 550);
  }

  _stepWaves(substeps = 6) {
    const gl = this.gl;
    const omega = this.getOmega();
    const wp = this.progs.waveStep;
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, this.gridW, this.gridH);
    gl.useProgram(wp.prog);

    this._bindTex(1, this.matTex);
    gl.uniform1i(wp.uniforms.uWave, 0);
    gl.uniform1i(wp.uniforms.uMaterial, 1);
    gl.uniform2i(wp.uniforms.uGridSize, this.gridW, this.gridH);
    gl.uniform1f(wp.uniforms.uOmega, omega);
    gl.uniform1i(wp.uniforms.uMode, this.mode);
    gl.uniform1i(wp.uniforms.uSymmetry, this.symmetry);
    gl.uniform1f(wp.uniforms.uAbsorbing, this.absorbing ? 1.0 : 0.0);
    gl.uniform1f(wp.uniforms.uVortexSpin, this.vortexSpin ? 1.0 : 0.0);
    gl.uniform2f(wp.uniforms.uFocusPos, this.focusPos.x, this.focusPos.y);
    gl.uniform1f(wp.uniforms.uAmplitude, this.amplitude);

    for (let s = 0; s < substeps; s++) {
      this.phase += omega;
      const dst = 1 - this.waveIdx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.waveFbo[dst]);
      this._bindTex(0, this.waveTex[this.waveIdx]);
      gl.uniform1f(wp.uniforms.uPhase, this.phase);
      // Apply shockwave pulse only on first substep, then decay
      gl.uniform4f(
        wp.uniforms.uPulse,
        this.pulse.x,
        this.pulse.y,
        this.pulse.r,
        s === 0 ? this.pulse.strength : 0.0
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.waveIdx = dst;
    }
  }

  _stepStats(alpha = 0.085) {
    const gl = this.gl;
    const dst = 1 - this.statsIdx;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.statsFbo[dst]);
    gl.viewport(0, 0, this.gridW, this.gridH);
    const sp = this.progs.stats;
    gl.useProgram(sp.prog);
    this._bindTex(0, this.waveTex[this.waveIdx]);
    this._bindTex(1, this.statsTex[this.statsIdx]);
    this._bindTex(2, this.matTex);
    gl.uniform1i(sp.uniforms.uWave, 0);
    gl.uniform1i(sp.uniforms.uStatsPrev, 1);
    gl.uniform1i(sp.uniforms.uMaterial, 2);
    gl.uniform2i(sp.uniforms.uGridSize, this.gridW, this.gridH);
    gl.uniform1f(sp.uniforms.uEmaAlpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.statsIdx = dst;
  }

  _stepParticles(dt) {
    const gl = this.gl;
    const dstP = 1 - this.partIdx;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.partFbo[dstP]);
    gl.viewport(0, 0, this.partW, this.partH);
    gl.disable(gl.BLEND);

    const pp = this.progs.partStep;
    gl.useProgram(pp.prog);
    this._bindTex(0, this.partTex[this.partIdx]);
    this._bindTex(1, this.statsTex[this.statsIdx]);
    this._bindTex(2, this.matTex);
    gl.uniform1i(pp.uniforms.uParticles, 0);
    gl.uniform1i(pp.uniforms.uStats, 1);
    gl.uniform1i(pp.uniforms.uMaterial, 2);
    gl.uniform2i(pp.uniforms.uPartTexSize, this.partW, this.partH);
    gl.uniform2i(pp.uniforms.uGridSize, this.gridW, this.gridH);
    gl.uniform1f(pp.uniforms.uDt, dt);
    gl.uniform1f(pp.uniforms.uTime, this.time);
    gl.uniform1f(pp.uniforms.uGorkovSign, this.gorkovSign);
    gl.uniform1f(pp.uniforms.uGorkovGain, this.gorkovGain);
    gl.uniform1f(pp.uniforms.uStreaming, this.streaming);
    gl.uniform1i(pp.uniforms.uMode, this.mode);
    gl.uniform2f(pp.uniforms.uFocusPos, this.focusPos.x, this.focusPos.y);
    gl.uniform4f(
      pp.uniforms.uPulse,
      this.pulse.x,
      this.pulse.y,
      this.pulse.r,
      this.pulse.strength
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.partIdx = dstP;
  }

  step(rawDt) {
    const gl = this.gl;
    const dt = Math.min(Math.max(rawDt, 0.004), 1 / 60);

    if (!this.paused) {
      this.time += dt;

      // Auto Harmonic Morph: smooth hypnotic frequency sweep through endless crystalline geometries!
      if (this.autoMorph) {
        this.freqNorm = 0.16 + 0.68 * (0.5 + 0.5 * Math.sin(this.time * 0.24 - 0.8));
      }

      // Autonomous graceful Lissajous tractor beam orbit until user grabs control
      if (this.mode === 1 && !this.focusUserControlled) {
        this.focusPos.x = WAVE_W * 0.5 + Math.cos(this.time * 0.72) * 115;
        this.focusPos.y = WAVE_H * 0.5 + Math.sin(this.time * 1.14) * 78;
      }

      // 1. Advance 2D FDTD Acoustic Wave Equation (6 substeps/frame) + silky smooth RMS stats
      this._stepWaves(3);
      this._stepStats(0.045);
      this._stepWaves(3);
      this._stepStats(0.045);

      // 2. Advect all 524K - 2.10M GPU particles under Gor'kov + Poynting Streaming forces!
      this._stepParticles(dt);

      // Decay shockwave pulse quickly after firing
      this.pulse.strength *= 0.45;
      if (this.pulse.strength < 0.02) this.pulse.strength = 0;
    }

    this.render();
  }

  render() {
    const gl = this.gl;

    // 1. Splat all 524K - 2.10M glowing particles into HDR RGBA16F buffer!
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdrFbo);
    gl.viewport(0, 0, this.hdrW, this.hdrH);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);

    const sp = this.progs.splat;
    gl.useProgram(sp.prog);
    this._bindTex(0, this.partTex[this.partIdx]);
    this._bindTex(1, this.statsTex[this.statsIdx]);
    gl.uniform1i(sp.uniforms.uParticles, 0);
    gl.uniform1i(sp.uniforms.uStats, 1);
    gl.uniform2i(sp.uniforms.uPartTexSize, this.partW, this.partH);
    gl.uniform2f(sp.uniforms.uGridSize, this.gridW, this.gridH);
    gl.uniform1f(sp.uniforms.uPointSize, this.cap.pointSize);
    gl.uniform1i(sp.uniforms.uPalette, this.palette);
    gl.uniform1f(sp.uniforms.uExposure, this.cap.exposure);
    gl.drawArrays(gl.POINTS, 0, this.particleCount);
    gl.disable(gl.BLEND);

    // 2. HDR Optical Bloom (Extract + 2x Separable 9-Tap Gaussian Blur!)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[0]);
    gl.viewport(0, 0, this.bloomW, this.bloomH);
    const bx = this.progs.bloomExtract;
    gl.useProgram(bx.prog);
    this._bindTex(0, this.hdrTex);
    gl.uniform1i(bx.uniforms.uHdrTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const bb = this.progs.bloomBlur;
    gl.useProgram(bb.prog);
    gl.uniform1i(bb.uniforms.uSrc, 0);
    for (let pass = 0; pass < 2; pass++) {
      const spread = pass === 0 ? 1.0 : 2.1;
      // Horizontal
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[1]);
      this._bindTex(0, this.bloomTex[0]);
      gl.uniform2f(bb.uniforms.uTexelDir, spread / this.bloomW, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Vertical
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[0]);
      this._bindTex(0, this.bloomTex[1]);
      gl.uniform2f(bb.uniforms.uTexelDir, 0.0, spread / this.bloomH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. Final ACES Filmic Composite -> Screen Canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const cp = this.progs.composite;
    gl.useProgram(cp.prog);
    this._bindTex(0, this.hdrTex);
    this._bindTex(1, this.bloomTex[0]);
    this._bindTex(2, this.waveTex[this.waveIdx]);
    this._bindTex(3, this.statsTex[this.statsIdx]);
    this._bindTex(4, this.matTex);
    gl.uniform1i(cp.uniforms.uHdrParticles, 0);
    gl.uniform1i(cp.uniforms.uBloom, 1);
    gl.uniform1i(cp.uniforms.uWave, 2);
    gl.uniform1i(cp.uniforms.uStats, 3);
    gl.uniform1i(cp.uniforms.uMaterial, 4);
    gl.uniform2i(cp.uniforms.uGridSize, this.gridW, this.gridH);
    gl.uniform1f(cp.uniforms.uTime, this.time);
    gl.uniform1f(cp.uniforms.uWaveVis, this.waveVis);
    gl.uniform1i(cp.uniforms.uMode, this.mode);
    gl.uniform1i(cp.uniforms.uPalette, this.palette);
    gl.uniform2f(cp.uniforms.uFocusPos, this.focusPos.x, this.focusPos.y);

    const toolMap = { tractor: 0, shockwave: 1, mirror: 2, lens: 3, erase: 4 };
    const showRing = this.pointer.hover && this.pointer.tool !== "tractor";
    gl.uniform3f(
      cp.uniforms.uBrushPreview,
      this.pointer.gx,
      this.pointer.gy,
      showRing ? (this.pointer.tool === "shockwave" ? 16.0 : this.pointer.brushRadius) : 0.0
    );
    gl.uniform1i(cp.uniforms.uBrushType, toolMap[this.pointer.tool] ?? 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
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
