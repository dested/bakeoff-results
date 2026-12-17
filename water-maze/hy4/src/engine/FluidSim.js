import {
  W, H, FIELD_W, FIELD_H, GRID_W, GRID_H, COV_W, COV_H, MAX_PARTICLES, SCALE,
} from './config.js'
import { makeProgram, makeTexture, makeFBO, bindTex } from './glutil.js'
import * as S from './shaders.js'

const PARAMS = {
  k: 34.0,
  knear: 16.0,
  cohesion: 7.0,
  rho0: 110.0,
  visc: 0.13,
  gravity: 860.0,
  damp: 0.994,
  maxSpeed: 1050.0,
  radius: 1.15,
  inletSpeed: 160.0,
  inletWidth: 26.0,
  birthJitter: 5.0,
  velScale: 0.045,
  speedScale: 0.0012,
  massScale: 1.0,
  threshold: 22.0,
  gridKernel: 3.0,
  gridPoint: 7.0,
  covKernel: 3.2,
  covPoint: 7.0,
  bloomAmt: 0.85,
}

export class FluidSim {
  constructor(canvas, opts = {}) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: false, preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('WebGL2 required')
    this.gl = gl
    gl.getExtension('EXT_color_buffer_float')
    gl.getExtension('EXT_float_blend')
    gl.getExtension('OES_texture_float_linear')

    this.params = { ...PARAMS, ...(opts.params || {}) }
    if (SCALE !== 1) {
      this.params.k /= SCALE
      this.params.knear /= SCALE
      this.params.cohesion /= SCALE
      this.params.radius /= SCALE
    }
    this.bloomW = Math.max(64, Math.round(400 * SCALE))
    this.bloomH = Math.max(64, Math.round(225 * SCALE))
    this.maxActive = opts.maxActive || MAX_PARTICLES
    this.fixedActive = opts.fixedActive || 0
    this.cap = this.fixedActive || Math.min(524288, this.maxActive)
    this.birth0 = 0.5
    this.rate = opts.rate || 44000
    this.time = 0
    this.frames = 0
    this.ema = 16
    this.stats = { progress: 0, solved: 0, density: 0, active: 0, fps: 60, cap: this.cap }
    this.sensorBuf = new Uint8Array(4)
    this.parked = new Float32Array(MAX_PARTICLES * 4)
    for (let i = 0; i < MAX_PARTICLES; i++) this.parked[i * 4 + 1] = -1000
    this.pour = [0, 0, 0, 0]
    this.fade = 1
    this.intro = 1
    this.solvedPulse = 0
    this.progressSmooth = 0
    this.lastSensor = 0
    this.emptyVao = gl.createVertexArray()
    this.tf = gl.createTransformFeedback()
    this.checkpoints = []
    this.inlet = [W * 0.05, 8]
    this.exitPoint = [W * 0.95, H - 6]
    this.pitch = 39

    this.buildPrograms()
    this.buildTargets()
    this.buildParticles()
  }

  buildPrograms() {
    const gl = this.gl
    this.pUpdate = makeProgram(gl, S.UPDATE_VS, S.UPDATE_FS, ['vState'])
    this.pGrid = makeProgram(gl, S.SPLAT_VS(), S.GRID_FS)
    this.pCov = makeProgram(gl, S.SPLAT_VS(), S.COV_FS)
    this.pSensor = makeProgram(gl, S.FULL_VS, S.SENSOR_FS)
    this.pComp = makeProgram(gl, S.FULL_VS, S.COMPOSITE_FS)
    this.pBright = makeProgram(gl, S.FULL_VS, S.BRIGHT_FS)
    this.pBlur = makeProgram(gl, S.FULL_VS, S.BLUR_FS)
    this.pPresent = makeProgram(gl, S.FULL_VS, S.PRESENT_FS)
  }

  buildTargets() {
    const gl = this.gl
    this.grid = makeFBO(gl, GRID_W, GRID_H)
    this.cov = makeFBO(gl, COV_W, COV_H)
    this.scene = makeFBO(gl, COV_W, COV_H)
    this.bright = makeFBO(gl, this.bloomW, this.bloomH)
    this.blur = makeFBO(gl, this.bloomW, this.bloomH)
    this.sensor = makeFBO(gl, 1, 1, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.NEAREST })
    this.fieldTex = makeTexture(gl, FIELD_W, FIELD_H, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE })
    this.pathTex = makeTexture(gl, FIELD_W, FIELD_H, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE })
  }

  buildParticles() {
    const gl = this.gl
    const init = this.parked
    this.buffers = [gl.createBuffer(), gl.createBuffer()]
    this.vaos = []
    for (let i = 0; i < 2; i++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i])
      gl.bufferData(gl.ARRAY_BUFFER, init, gl.DYNAMIC_COPY)
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
      this.vaos.push(vao)
    }
    gl.bindVertexArray(null)
    this.src = 0
  }

  setMaze(field) {
    const gl = this.gl
    this.checkpoints = field.checkpoints
    this.inlet = field.inlet
    this.exitPoint = field.exitPoint
    this.pitch = field.pitch || this.pitch
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FIELD_W, FIELD_H, gl.RGBA, gl.UNSIGNED_BYTE, field.fieldData)
    gl.bindTexture(gl.TEXTURE_2D, this.pathTex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FIELD_W, FIELD_H, gl.RGBA, gl.UNSIGNED_BYTE, field.pathData)
    this.progressSmooth = 0
    this.solvedPulse = 0
    this.stats.progress = 0
    this.stats.solved = 0
  }

  resetPour(t) {
    this.birth0 = t + 0.15
    this.time = 0
    this.frames = 0
    const gl = this.gl
    const init = this.parked
    for (let i = 0; i < 2; i++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, init)
    }
    this.src = 0
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cov.fbo)
    gl.viewport(0, 0, COV_W, COV_H)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.grid.fbo)
    gl.viewport(0, 0, GRID_W, GRID_H)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  activeCount() {
    if (this.fixedActive) return this.fixedActive
    const born = Math.floor((this.time - this.birth0) * this.rate)
    return Math.min(this.maxActive, this.cap, Math.max(0, born))
  }

  resize() {
    const c = this.canvas
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.max(2, Math.round(c.clientWidth * dpr))
    const h = Math.max(2, Math.round(c.clientHeight * dpr))
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  }

  frame(dtReal, opts = {}) {
    const gl = this.gl
    const p = this.params
    const dt = Math.min(0.033, Math.max(0.008, dtReal))
    this.time += dt
    this.frames++
    this.ema = this.ema * 0.92 + dtReal * 1000 * 0.08
    this.stats.fps = 1000 / Math.max(1, this.ema)
    if (!this.fixedActive && this.frames % 24 === 0 && this.frames > 30) {
      if (this.ema < 12.5) this.cap = Math.min(this.maxActive, Math.ceil(this.cap * 1.55))
      else if (this.ema > 23) this.cap = Math.max(65536, Math.floor(this.cap * 0.82))
    }
    const count = this.activeCount()
    this.stats.active = count
    this.stats.cap = this.cap
    this.resize()

    const birthStep = 1 / this.rate

    if (count > 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.grid.fbo)
      gl.viewport(0, 0, GRID_W, GRID_H)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      const pg = this.pGrid
      gl.useProgram(pg.prog)
      gl.uniform2f(pg.u.uWorld, W, H)
      gl.uniform1f(pg.u.uTime, this.time)
      gl.uniform1f(pg.u.uBirth0, this.birth0)
      gl.uniform1f(pg.u.uBirthStep, birthStep)
      gl.uniform1f(pg.u.uPointSize, p.gridPoint)
      gl.uniform1f(pg.u.uKernel, p.gridKernel)
      gl.uniform1f(pg.u.uVelScale, p.velScale)
      gl.bindVertexArray(this.vaos[this.src])
      gl.drawArrays(gl.POINTS, 0, count)
      gl.bindVertexArray(null)
      gl.disable(gl.BLEND)

      const pu = this.pUpdate
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.useProgram(pu.prog)
      bindTex(gl, 0, this.grid.tex, pu.u.uGrid)
      bindTex(gl, 1, this.fieldTex, pu.u.uField)
      gl.uniform2f(pu.u.uWorld, W, H)
      gl.uniform2f(pu.u.uCell, W / GRID_W, H / GRID_H)
      gl.uniform2f(pu.u.uGridTexel, 1 / GRID_W, 1 / GRID_H)
      gl.uniform2f(pu.u.uInlet, this.inlet[0], this.inlet[1])
      gl.uniform1f(pu.u.uTime, this.time)
      gl.uniform1f(pu.u.uDt, dt)
      gl.uniform1f(pu.u.uBirth0, this.birth0)
      gl.uniform1f(pu.u.uBirthStep, birthStep)
      for (const key of ['k','knear','cohesion','rho0','visc','gravity','damp','maxSpeed','radius','inletSpeed','inletWidth','velScale','birthJitter']) {
        gl.uniform1f(pu.u['u' + key[0].toUpperCase() + key.slice(1)], p[key])
      }
      gl.uniform1f(pu.u.uRhoScale, MAX_PARTICLES / Math.max(1, count))
      gl.uniform4f(pu.u.uPour, this.pour[0], this.pour[1], this.pour[2], this.pour[3])
      gl.bindVertexArray(this.vaos[this.src])
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.tf)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.buffers[1 - this.src])
      gl.enable(gl.RASTERIZER_DISCARD)
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS, 0, count)
      gl.endTransformFeedback()
      gl.disable(gl.RASTERIZER_DISCARD)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
      gl.bindVertexArray(null)
      this.src = 1 - this.src
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cov.fbo)
    gl.viewport(0, 0, COV_W, COV_H)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (count > 0) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      const pc = this.pCov
      gl.useProgram(pc.prog)
      gl.uniform2f(pc.u.uWorld, W, H)
      gl.uniform1f(pc.u.uTime, this.time)
      gl.uniform1f(pc.u.uBirth0, this.birth0)
      gl.uniform1f(pc.u.uBirthStep, birthStep)
      gl.uniform1f(pc.u.uPointSize, p.covPoint)
      gl.uniform1f(pc.u.uKernel, p.covKernel)
      gl.uniform1f(pc.u.uSpeedScale, p.speedScale)
      gl.bindVertexArray(this.vaos[this.src])
      gl.drawArrays(gl.POINTS, 0, count)
      gl.bindVertexArray(null)
      gl.disable(gl.BLEND)
    }

    if (this.frames - this.lastSensor >= 3 && count > 0) {
      this.lastSensor = this.frames
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sensor.fbo)
      gl.viewport(0, 0, 1, 1)
      const ps = this.pSensor
      gl.useProgram(ps.prog)
      bindTex(gl, 0, this.grid.tex, ps.u.uGrid)
      gl.uniform2f(ps.u.uWorld, W, H)
      gl.uniform2f(ps.u.uExit, this.exitPoint[0], this.exitPoint[1])
      gl.uniform1f(ps.u.uThreshold, p.threshold * count / MAX_PARTICLES)
      const arr = new Float32Array(56)
      for (let i = 0; i < 28; i++) {
        const c = this.checkpoints[i] || [0, 0]
        arr[i * 2] = c[0]; arr[i * 2 + 1] = c[1]
      }
      gl.uniform2fv(ps.u.uCheck, arr)
      gl.bindVertexArray(this.emptyVao)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.sensorBuf)
      this.stats.progress = this.sensorBuf[0] / 255
      this.stats.density = this.sensorBuf[2] / 255
      this.stats.exit = this.sensorBuf[1] / 255
    }
    this.progressSmooth += (this.stats.progress - this.progressSmooth) * 0.08
    const solvedTarget = (this.stats.progress > 0.93 || this.stats.exit > 0.5) ? 1 : 0
    this.solvedPulse += (solvedTarget - this.solvedPulse) * 0.05

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo)
    gl.viewport(0, 0, COV_W, COV_H)
    const pcmp = this.pComp
    gl.useProgram(pcmp.prog)
    bindTex(gl, 0, this.cov.tex, pcmp.u.uCov)
    bindTex(gl, 1, this.fieldTex, pcmp.u.uField)
    bindTex(gl, 2, this.pathTex, pcmp.u.uPath)
    gl.uniform2f(pcmp.u.uCovTexel, 1 / COV_W, 1 / COV_H)
    gl.uniform2f(pcmp.u.uWorld, W, H)
    gl.uniform2f(pcmp.u.uInlet, this.inlet[0], this.inlet[1])
    gl.uniform2f(pcmp.u.uExit, this.exitPoint[0], this.exitPoint[1])
    gl.uniform1f(pcmp.u.uTime, this.time)
    gl.uniform1f(pcmp.u.uProgress, this.progressSmooth)
    gl.uniform1f(pcmp.u.uSolved, this.solvedPulse)
    gl.uniform1f(pcmp.u.uMassScale, 0.3 * MAX_PARTICLES / Math.max(1, count))
    gl.uniform1f(pcmp.u.uPitch, this.pitch)
    gl.uniform1f(pcmp.u.uIntro, this.intro)
    gl.bindVertexArray(this.emptyVao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bright.fbo)
    gl.viewport(0, 0, this.bloomW, this.bloomH)
    gl.useProgram(this.pBright.prog)
    bindTex(gl, 0, this.scene.tex, this.pBright.u.uScene)
    gl.bindVertexArray(this.emptyVao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    const pb = this.pBlur
    gl.useProgram(pb.prog)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blur.fbo)
    bindTex(gl, 0, this.bright.tex, pb.u.uTex)
    gl.uniform2f(pb.u.uDir, 1 / this.bloomW, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bright.fbo)
    bindTex(gl, 0, this.blur.tex, pb.u.uTex)
    gl.uniform2f(pb.u.uDir, 0, 1 / this.bloomH)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    const pp = this.pPresent
    gl.useProgram(pp.prog)
    bindTex(gl, 0, this.scene.tex, pp.u.uScene)
    bindTex(gl, 1, this.bright.tex, pp.u.uBloom)
    gl.uniform1f(pp.u.uTime, this.time)
    gl.uniform1f(pp.u.uBloomAmt, p.bloomAmt)
    gl.uniform1f(pp.u.uFade, this.fade)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)
  }
}
