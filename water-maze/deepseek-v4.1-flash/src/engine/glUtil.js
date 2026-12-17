export function compileShader(gl, type, source, name = '') {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile failed (${name}): ${log}`);
  }
  return sh;
}

export class Program {
  constructor(gl, vsSource, fsSource, name = '') {
    this.gl = gl;
    this.name = name;
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource, name + '.vs');
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource, name + '.fs');
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Program link failed (${name}): ${log}`);
    }
    this.program = prog;
    this.cache = new Map();
  }
  use() {
    this.gl.useProgram(this.program);
    return this;
  }
  loc(name) {
    if (!this.cache.has(name)) {
      this.cache.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.cache.get(name);
  }
  u1f(name, a) { const l = this.loc(name); if (l) this.gl.uniform1f(l, a); return this; }
  u1i(name, a) { const l = this.loc(name); if (l) this.gl.uniform1i(l, a); return this; }
  u2f(name, a, b) { const l = this.loc(name); if (l) this.gl.uniform2f(l, a, b); return this; }
  u2i(name, a, b) { const l = this.loc(name); if (l) this.gl.uniform2i(l, a, b); return this; }
  u3f(name, a, b, c) { const l = this.loc(name); if (l) this.gl.uniform3f(l, a, b, c); return this; }
  u4f(name, a, b, c, d) { const l = this.loc(name); if (l) this.gl.uniform4f(l, a, b, c, d); return this; }
  tex(name, unit, texture) {
    const gl = this.gl;
    const l = this.loc(name);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (l) gl.uniform1i(l, unit);
    return this;
  }
  dispose() {
    this.gl.deleteProgram(this.program);
  }
}

export class RenderTarget {
  constructor(gl, w, h, opts = {}) {
    const {
      internalFormat = gl.RGBA16F,
      format = gl.RGBA,
      type = gl.HALF_FLOAT,
      filter = gl.LINEAR,
      depth = false,
    } = opts;
    this.gl = gl;
    this.w = w;
    this.h = h;
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Framebuffer incomplete: 0x' + status.toString(16));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  bind() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
  }
  clear(r = 0, g = 0, b = 0, a = 0) {
    const gl = this.gl;
    this.bind();
    gl.clearColor(r, g, b, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  dispose() {
    this.gl.deleteFramebuffer(this.fbo);
    this.gl.deleteTexture(this.tex);
  }
}

export function createTexture2D(gl, w, h, opts = {}) {
  const {
    internalFormat = gl.RGBA16F,
    format = gl.RGBA,
    type = gl.FLOAT,
    filter = gl.LINEAR,
    data = null,
  } = opts;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, data);
  return tex;
}
