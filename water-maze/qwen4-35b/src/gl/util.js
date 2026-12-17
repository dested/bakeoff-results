// Minimal WebGL2 helpers: programs, render targets, fullscreen blits.

export function createContext(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
    premultipliedAlpha: false,
    desynchronized: false,
    failIfMajorPerformanceCaveat: false,
  });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  gl.getExtension('EXT_float_blend');
  gl.getExtension('WEBGL_debug_renderer_info');
  return gl;
}

function compile(gl, type, src, name) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) || '';
    const lines = src.split('\n');
    const numbered = lines
      .map((l, i) => `${String(i + 1).padStart(3, ' ')}| ${l}`)
      .join('\n');
    console.error(`[shader:${name}] ${log}\n${numbered}`);
    throw new Error(`Shader compile failed (${name}): ${log}`);
  }
  return s;
}

export class Program {
  constructor(gl, vsSrc, fsSrc, name = 'prog') {
    this.gl = gl;
    this.name = name;
    const p = gl.createProgram();
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc, name + '.vs');
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc, name + '.fs');
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p) || '';
      console.error(`[link:${name}] ${log}`);
      throw new Error(`Program link failed (${name}): ${log}`);
    }
    this.p = p;
    this._loc = Object.create(null);
  }
  loc(n) {
    let l = this._loc[n];
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.p, n);
      this._loc[n] = l;
    }
    return l;
  }
  use() {
    this.gl.useProgram(this.p);
    return this;
  }
  /** Set uniforms from a plain object. Numbers -> 1f, arrays -> Nfv, {tex,unit} -> textures. */
  set(vals) {
    const gl = this.gl;
    for (const k in vals) {
      const v = vals[k];
      if (v === undefined || v === null) continue;
      const l = this.loc(k);
      if (!l) continue;
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (Array.isArray(v)) {
        if (v.length === 2) gl.uniform2fv(l, v);
        else if (v.length === 3) gl.uniform3fv(l, v);
        else if (v.length === 4) gl.uniform4fv(l, v);
      } else if (v.tex) {
        gl.activeTexture(gl.TEXTURE0 + v.unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(l, v.unit);
      }
    }
    return this;
  }
}

export class Target {
  constructor(gl, w, h, { internal, format, type, filter = 'linear', wrap = 'clamp' } = {}) {
    this.gl = gl;
    this.internal = internal || gl.RGBA16F;
    this.format = format || gl.RGBA;
    this.type = type || gl.HALF_FLOAT;
    this.filter = filter;
    this.wrap = wrap;
    this.w = 0;
    this.h = 0;
    this.tex = gl.createTexture();
    this.fbo = gl.createFramebuffer();
    this.resize(w, h);
  }
  resize(w, h) {
    w = Math.max(1, Math.floor(w));
    h = Math.max(1, Math.floor(h));
    if (w === this.w && h === this.h && this.tex) return;
    const gl = this.gl;
    this.w = w;
    this.h = h;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    const wrapMode = this.wrap === 'clamp' ? gl.CLAMP_TO_EDGE : gl.REPEAT;
    const filterMode =
      this.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterMode);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.internal, w, h, 0, this.format, this.type, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`Framebuffer incomplete: 0x${st.toString(16)} for ${w}x${h} ${this.internal}`);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  bind() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
  }
  dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.tex);
    gl.deleteFramebuffer(this.fbo);
  }
}

/** A ping-pong pair of identical targets. */
export class PingPong {
  constructor(gl, w, h, opts) {
    this.a = new Target(gl, w, h, opts);
    this.b = new Target(gl, w, h, opts);
    this.read = this.a;
    this.write = this.b;
    this.w = w;
    this.h = h;
  }
  swap() {
    const t = this.read;
    this.read = this.write;
    this.write = t;
  }
  resize(w, h) {
    this.w = w;
    this.h = h;
    this.a.resize(w, h);
    this.b.resize(w, h);
  }
  dispose() {
    this.a.dispose();
    this.b.dispose();
  }
}

let quadVAO = null;
export function getQuadVAO(gl) {
  if (quadVAO) return quadVAO;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  quadVAO = vao;
  return vao;
}

let emptyVAO = null;
export function getEmptyVAO(gl) {
  if (emptyVAO) return emptyVAO;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindVertexArray(null);
  emptyVAO = vao;
  return vao;
}

/** Draw a fullscreen triangle into `target` (or the default framebuffer if null). */
export function blit(gl, program, target, clear = false, clearColor = [0, 0, 0, 1]) {
  if (target) target.bind();
  else {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }
  if (clear) {
    gl.clearColor(clearColor[0], clearColor[1], clearColor[2], clearColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindVertexArray(getQuadVAO(gl));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(null);
}

export function clearTarget(gl, target, r = 0, g = 0, b = 0, a = 0) {
  target.bind();
  gl.clearColor(r, g, b, a);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

export function setBlend(gl, mode) {
  if (mode === 'off') gl.disable(gl.BLEND);
  else if (mode === 'alpha') {
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  } else if (mode === 'add') {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  } else if (mode === 'premul') {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
}