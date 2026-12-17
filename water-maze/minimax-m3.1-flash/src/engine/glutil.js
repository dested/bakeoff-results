// Minimal WebGL2 helpers: programs, float textures, framebuffers.

export function getContext(canvas) {
  const opts = {
    alpha: false,
    depth: false,
    stencil: false,
    antialias: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
    desynchronized: false,
  }
  const gl = canvas.getContext('webgl2', opts)
  if (!gl) throw new Error('WebGL2 is required')
  const cbf = gl.getExtension('EXT_color_buffer_float')
  if (!cbf) {
    const hf = gl.getExtension('EXT_color_buffer_half_float')
    if (!hf) throw new Error('EXT_color_buffer_float is required')
  }
  gl.getExtension('OES_texture_float_linear')
  return gl
}

function shader(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s)
    const numbered = src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n')
    throw new Error(`Shader compile failed:\n${log}\n${numbered}`)
  }
  return s
}

export function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram()
  const vs = shader(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = shader(gl, gl.FRAGMENT_SHADER, fsSrc)
  gl.attachShader(p, vs)
  gl.attachShader(p, fs)
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Program link failed: ' + gl.getProgramInfoLog(p))
  }
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  const uniforms = {}
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i)
    const name = info.name.replace(/\[0\]$/, '')
    uniforms[name] = gl.getUniformLocation(p, name)
  }
  return { program: p, u: uniforms }
}

export function createTexture(gl, w, h, opts = {}) {
  const {
    internalFormat = gl.RGBA32F,
    format = gl.RGBA,
    type = gl.FLOAT,
    filter = gl.LINEAR,
    wrap = gl.CLAMP_TO_EDGE,
    data = null,
  } = opts
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, data)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  gl.bindTexture(gl.TEXTURE_2D, null)
  return tex
}

export function createFBO(gl, tex) {
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('Framebuffer incomplete: 0x' + status.toString(16))
  }
  return fb
}

export function createDoubleFBO(gl, w, h, opts) {
  let a = createTexture(gl, w, h, opts)
  let b = createTexture(gl, w, h, opts)
  let fa = createFBO(gl, a)
  let fb = createFBO(gl, b)
  return {
    width: w, height: h, opts,
    get read() { return a },
    get write() { return b },
    get readFbo() { return fa },
    get writeFbo() { return fb },
    swap() { const t = a; a = b; b = t; const tf = fa; fa = fb; fb = tf },
  }
}

export function bindTextures(gl, prog, list) {
  let unit = 0
  for (const [name, tex] of list) {
    if (!tex) continue
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    const loc = prog.u[name]
    if (loc != null) gl.uniform1i(loc, unit)
    unit++
  }
}
