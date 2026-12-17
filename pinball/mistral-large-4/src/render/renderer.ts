import type { CompiledTable } from '../game/compile'
import type { Sim } from '../game/sim'
import type { FX } from './fx'

export interface View {
  scale: number
  ox: number
  oy: number
}

export class Renderer {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  table: CompiledTable | null = null
  view: View = { scale: 1, ox: 0, oy: 0 }
  private staticLayer: HTMLCanvasElement | null = null
  private ballTrail: { x: number; y: number }[] = []
  private spin = 0
  private stars: { x: number; y: number; r: number; a: number }[] = []
  private bgStars: { x: number; y: number; r: number; tw: number }[] = []
  private seed = 777

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    this.ctx = ctx
    for (let i = 0; i < 90; i++) {
      this.bgStars.push({ x: this.rnd(), y: this.rnd(), r: 0.5 + this.rnd() * 1.6, tw: this.rnd() * 6.28 })
    }
  }

  private rnd() {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff
    return this.seed / 0x7fffffff
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (w === 0 || h === 0) return
    this.canvas.width = Math.floor(w * dpr)
    this.canvas.height = Math.floor(h * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (this.table) this.layout()
  }

  setTable(t: CompiledTable) {
    this.table = t
    this.layout()
  }

  layout() {
    const T = this.table
    if (!T) return
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const pad = 16
    const scale = Math.min((w - pad * 2) / T.w, (h - pad * 2) / T.h)
    this.view = { scale, ox: (w - T.w * scale) / 2, oy: (h - T.h * scale) / 2 }
    this.buildStatic()
  }

  private buildStatic() {
    const T = this.table!
    const v = this.view
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const c = document.createElement('canvas')
    c.width = Math.max(2, Math.floor(T.w * v.scale * dpr))
    c.height = Math.max(2, Math.floor(T.h * v.scale * dpr))
    const g = c.getContext('2d')!
    g.setTransform(v.scale * dpr, 0, 0, v.scale * dpr, 0, 0)
    const th = T.def.theme

    // playfield background
    const grad = g.createLinearGradient(0, 0, 0, T.h)
    grad.addColorStop(0, th.bg1)
    grad.addColorStop(1, th.bg0)
    g.fillStyle = grad
    roundRect(g, 0, 0, T.w, T.h, 26)
    g.fill()

    // faint grid
    g.save()
    g.globalAlpha = 0.05
    g.strokeStyle = th.wall
    g.lineWidth = 1
    for (let x = 30; x < T.w; x += 30) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, T.h); g.stroke()
    }
    for (let y = 30; y < T.h; y += 30) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(T.w, y); g.stroke()
    }
    g.restore()

    // decorative rings
    g.save()
    g.globalAlpha = 0.08
    g.strokeStyle = th.accent
    for (const r of [70, 110, 150]) {
      g.beginPath(); g.arc(T.w / 2, T.h * 0.32, r, 0, Math.PI * 2); g.stroke()
    }
    g.restore()

    // table name
    g.save()
    g.fillStyle = th.text
    g.globalAlpha = 0.5
    g.font = `700 15px ui-monospace, monospace`
    g.textAlign = 'center'
    g.letterSpacing = '6px'
    g.fillText(T.def.name, T.w / 2, 44)
    g.restore()

    // star specks on playfield
    this.seed = 4242
    g.save()
    for (let i = 0; i < 60; i++) {
      const x = this.rnd() * T.w
      const y = this.rnd() * T.h
      g.globalAlpha = 0.05 + this.rnd() * 0.1
      g.fillStyle = '#ffffff'
      g.beginPath(); g.arc(x, y, this.rnd() * 1.4 + 0.4, 0, Math.PI * 2); g.fill()
    }
    g.restore()

    // walls
    for (const wp of T.wallPolys) {
      this.strokePoly(g, wp.points, wp.r * 2, th.wall, 12, wp.color ?? th.wall)
      this.strokePoly(g, wp.points, wp.r, 'rgba(255,255,255,0.9)', 0)
    }
    // arcs
    for (const a of T.arcDefs) {
      g.save()
      g.shadowColor = a.color ?? th.wall
      g.shadowBlur = 12
      g.strokeStyle = a.color ?? th.wall
      g.lineWidth = 6
      g.beginPath(); g.arc(a.cx, a.cy, a.r, a.a0, a.a0 + a.span - 0.02, false); g.stroke()
      g.shadowBlur = 0
      g.strokeStyle = 'rgba(255,255,255,0.9)'
      g.lineWidth = 3
      g.beginPath(); g.arc(a.cx, a.cy, a.r, a.a0, a.a0 + a.span - 0.02, false); g.stroke()
      g.restore()
    }

    // sling triangles (base)
    for (const s of T.slingPolys) {
      g.save()
      g.globalAlpha = 0.16
      g.fillStyle = th.accent
      g.beginPath()
      g.moveTo(s.points[0][0], s.points[0][1])
      for (let i = 1; i < s.points.length; i++) g.lineTo(s.points[i][0], s.points[i][1])
      g.closePath(); g.fill()
      g.globalAlpha = 0.8
      g.strokeStyle = th.accent
      g.lineWidth = 2
      g.stroke()
      g.restore()
    }

    // target slots
    for (const t of T.targetPolys) {
      g.save()
      g.strokeStyle = 'rgba(255,255,255,0.25)'
      g.lineWidth = t.r * 2 + 3
      g.lineCap = 'round'
      g.beginPath(); g.moveTo(t.ax, t.ay); g.lineTo(t.bx, t.by); g.stroke()
      g.restore()
    }

    // sensor lanes (dim base)
    for (const s of T.sensorPolys) {
      g.save()
      g.globalAlpha = 0.35
      g.strokeStyle = s.color ?? th.accent2
      g.lineWidth = 3
      g.lineCap = 'round'
      g.beginPath(); g.moveTo(s.ax, s.ay); g.lineTo(s.bx, s.by); g.stroke()
      g.restore()
    }

    // drain glow at bottom
    const dg = g.createLinearGradient(0, T.h - 90, 0, T.h)
    dg.addColorStop(0, 'rgba(255,40,60,0)')
    dg.addColorStop(1, 'rgba(255,40,60,0.22)')
    g.fillStyle = dg
    g.fillRect(0, T.h - 90, T.w, 90)

    // frame
    g.save()
    g.strokeStyle = th.frame
    g.lineWidth = 10
    roundRect(g, 5, 5, T.w - 10, T.h - 10, 24)
    g.stroke()
    g.shadowColor = th.wall
    g.shadowBlur = 18
    g.strokeStyle = th.wall
    g.globalAlpha = 0.55
    g.lineWidth = 2.5
    roundRect(g, 5, 5, T.w - 10, T.h - 10, 24)
    g.stroke()
    g.restore()

    this.staticLayer = c
    this.dpr = dpr
  }

  private dpr = 1

  private strokePoly(g: CanvasRenderingContext2D, pts: [number, number][], width: number, color: string, blur: number, shadow?: string) {
    g.save()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    if (blur > 0) {
      g.shadowColor = shadow ?? color
      g.shadowBlur = blur
    }
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    g.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1])
    g.stroke()
    g.restore()
  }

  draw(sim: Sim, fx: FX, timeMs: number) {
    const T = this.table
    if (!T) return
    const g = this.ctx
    const v = this.view
    const th = T.def.theme
    const cw = this.canvas.clientWidth
    const ch = this.canvas.clientHeight

    // background
    const bg = g.createLinearGradient(0, 0, 0, ch)
    bg.addColorStop(0, '#020308')
    bg.addColorStop(0.5, th.bg0)
    bg.addColorStop(1, '#010204')
    g.fillStyle = bg
    g.fillRect(0, 0, cw, ch)

    // twinkling bg stars
    for (const s of this.bgStars) {
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(timeMs / 700 + s.tw))
      g.globalAlpha = a
      g.fillStyle = th.wall
      g.beginPath(); g.arc(s.x * cw, s.y * ch, s.r, 0, Math.PI * 2); g.fill()
    }
    g.globalAlpha = 1

    // ambient glow behind table
    const rg = g.createRadialGradient(cw / 2, ch / 2, 40, cw / 2, ch / 2, Math.max(cw, ch) * 0.55)
    rg.addColorStop(0, hexA(th.accent, 0.10))
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rg
    g.fillRect(0, 0, cw, ch)

    // side marquee text on wide screens
    if (cw > 900) {
      g.save()
      g.globalAlpha = 0.14
      g.fillStyle = th.wall
      g.shadowColor = th.wall
      g.shadowBlur = 12
      g.font = '700 30px ui-monospace, monospace'
      g.textAlign = 'center'
      g.save()
      g.translate(58, ch / 2)
      g.rotate(-Math.PI / 2)
      g.fillText(T.def.name, 0, 0)
      g.restore()
      g.save()
      g.translate(cw - 58, ch / 2)
      g.rotate(Math.PI / 2)
      g.fillText('NEON PINBALL', 0, 0)
      g.restore()
      g.restore()
    }

    // screen shake
    const sh = fx.shake
    const shx = sh > 0 ? Math.sin(timeMs / 17) * sh : 0
    const shy = sh > 0 ? Math.cos(timeMs / 13) * sh : 0

    g.save()
    g.translate(v.ox + shx * v.scale, v.oy + shy * v.scale)
    if (this.staticLayer) {
      g.drawImage(this.staticLayer, 0, 0, T.w * v.scale, T.h * v.scale)
    }
    g.scale(v.scale, v.scale)

    // sensors lit
    for (const s of T.sensorPolys) {
      const st = sim.sensors[s.idx]
      if (st && sim.t < st.litUntil) {
        g.save()
        g.shadowColor = s.color ?? th.accent2
        g.shadowBlur = 16
        g.strokeStyle = s.color ?? th.accent2
        g.lineWidth = 4
        g.lineCap = 'round'
        g.beginPath(); g.moveTo(s.ax, s.ay); g.lineTo(s.bx, s.by); g.stroke()
        g.restore()
      }
    }

    // targets
    for (const t of T.targetPolys) {
      const st = sim.targets[t.idx]
      g.save()
      g.lineCap = 'round'
      if (st.down) {
        g.strokeStyle = 'rgba(120,120,140,0.5)'
        g.lineWidth = t.r * 2
      } else {
        g.shadowColor = th.accent2
        g.shadowBlur = 12
        g.strokeStyle = th.accent2
        g.lineWidth = t.r * 2 + 1
      }
      g.beginPath(); g.moveTo(t.ax, t.ay); g.lineTo(t.bx, t.by); g.stroke()
      g.restore()
    }

    // sling flash
    for (const s of T.slingPolys) {
      const f = sim.slings[s.idx]?.flash ?? 0
      if (f > 0.02) {
        g.save()
        g.globalAlpha = f * 0.7
        g.fillStyle = th.accent
        g.shadowColor = th.accent
        g.shadowBlur = 18
        g.beginPath()
        g.moveTo(s.points[0][0], s.points[0][1])
        for (let i = 1; i < s.points.length; i++) g.lineTo(s.points[i][0], s.points[i][1])
        g.closePath(); g.fill()
        g.restore()
      }
    }

    // bumpers
    for (const c of T.circles) {
      if (c.kind !== 'bumper') continue
      const f = sim.bumpers[c.idx]?.flash ?? 0
      const r = c.r * (1 + f * 0.3)
      g.save()
      g.shadowColor = c.color ?? th.accent
      g.shadowBlur = 14 + f * 26
      const bg2 = g.createRadialGradient(c.cx - r * 0.3, c.cy - r * 0.3, r * 0.1, c.cx, c.cy, r)
      bg2.addColorStop(0, '#ffffff')
      bg2.addColorStop(0.55, c.color ?? th.accent)
      bg2.addColorStop(1, shade(c.color ?? th.accent, -60))
      g.fillStyle = bg2
      g.beginPath(); g.arc(c.cx, c.cy, r, 0, Math.PI * 2); g.fill()
      g.shadowBlur = 0
      g.strokeStyle = 'rgba(255,255,255,0.85)'
      g.lineWidth = 2
      g.beginPath(); g.arc(c.cx, c.cy, r * 0.62, 0, Math.PI * 2); g.stroke()
      g.restore()
    }

    // posts
    for (const c of T.circles) {
      if (c.kind !== 'post') continue
      g.save()
      g.shadowColor = th.wall
      g.shadowBlur = 8
      g.fillStyle = th.wall
      g.beginPath(); g.arc(c.cx, c.cy, c.r, 0, Math.PI * 2); g.fill()
      g.shadowBlur = 0
      g.fillStyle = 'rgba(255,255,255,0.9)'
      g.beginPath(); g.arc(c.cx - 1, c.cy - 1, c.r * 0.45, 0, Math.PI * 2); g.fill()
      g.restore()
    }

    // plunger lane + rod
    const pl = T.plunger
    g.save()
    g.strokeStyle = 'rgba(255,255,255,0.25)'
    g.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      const y = T.h - 14 + i * 4
      g.beginPath(); g.moveTo(pl.x - 12, y); g.lineTo(pl.x + 12, y); g.stroke()
    }
    if (sim.state === 'ready') {
      const ry = sim.ball.y + sim.ball.r
      g.fillStyle = th.accent2
      g.shadowColor = th.accent2
      g.shadowBlur = 10
      g.fillRect(pl.x - 5, ry, 10, T.h - 6 - ry)
      // power meter
      const mh = 90
      g.shadowBlur = 0
      g.fillStyle = 'rgba(255,255,255,0.12)'
      g.fillRect(pl.x + 14, T.h - 20 - mh, 6, mh)
      g.fillStyle = th.accent2
      g.fillRect(pl.x + 14, T.h - 20 - mh * sim.charge, 6, mh * sim.charge)
    }
    g.restore()

    // flippers
    for (let i = 0; i < T.flippers.length; i++) {
      const f = T.flippers[i]
      const st = sim.flippers[i]
      const tx = f.px + Math.cos(st.angle) * f.len
      const ty = f.py + Math.sin(st.angle) * f.len
      const grad = g.createLinearGradient(f.px, f.py, tx, ty)
      grad.addColorStop(0, shade(th.flipper, -35))
      grad.addColorStop(0.5, th.flipper)
      grad.addColorStop(1, shade(th.flipper, -50))
      g.save()
      g.lineCap = 'round'
      g.shadowColor = st.pressed ? th.accent : th.wall
      g.shadowBlur = st.pressed ? 20 : 9
      g.strokeStyle = grad
      g.lineWidth = f.r * 2
      g.beginPath(); g.moveTo(f.px, f.py); g.lineTo(tx, ty); g.stroke()
      g.shadowBlur = 0
      g.strokeStyle = 'rgba(255,255,255,0.75)'
      g.lineWidth = 2
      g.beginPath(); g.moveTo(f.px, f.py - f.r * 0.3); g.lineTo(tx, ty - f.r * 0.3); g.stroke()
      g.fillStyle = th.flipper
      g.beginPath(); g.arc(f.px, f.py, f.r * 0.8, 0, Math.PI * 2); g.fill()
      g.restore()
    }

    // ball + trail
    const b = sim.ball
    if (sim.state !== 'over' || sim.ballsLeft > 0) {
      this.ballTrail.push({ x: b.x, y: b.y })
      if (this.ballTrail.length > 14) this.ballTrail.shift()
      g.save()
      for (let i = 0; i < this.ballTrail.length; i++) {
        const p = this.ballTrail[i]
        const a = (i / this.ballTrail.length) * 0.25
        g.globalAlpha = a
        g.fillStyle = th.ball
        g.beginPath(); g.arc(p.x, p.y, b.r * (0.4 + 0.6 * (i / this.ballTrail.length)), 0, Math.PI * 2); g.fill()
      }
      g.globalAlpha = 1
      this.spin += (b.vx * 0.02 + b.vy * 0.01)
      const sp = this.spin % (Math.PI * 2)
      g.shadowColor = th.ball
      g.shadowBlur = 18
      const ballG = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.15, b.x, b.y, b.r)
      ballG.addColorStop(0, '#ffffff')
      ballG.addColorStop(0.6, th.ball)
      ballG.addColorStop(1, shade(th.ball, -70))
      g.fillStyle = ballG
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill()
      g.shadowBlur = 0
      g.fillStyle = 'rgba(0,0,0,0.35)'
      g.beginPath(); g.arc(b.x + Math.cos(sp) * b.r * 0.45, b.y + Math.sin(sp) * b.r * 0.45, b.r * 0.28, 0, Math.PI * 2); g.fill()
      g.restore()
    } else {
      this.ballTrail.length = 0
    }

    // particles (additive)
    g.save()
    g.globalCompositeOperation = 'lighter'
    for (const p of fx.particles) {
      g.globalAlpha = Math.max(0, p.life / p.maxLife)
      g.fillStyle = p.color
      g.beginPath(); g.arc(p.x, p.y, p.size, 0, Math.PI * 2); g.fill()
    }
    g.restore()
    g.globalAlpha = 1

    // popups
    g.save()
    g.textAlign = 'center'
    g.font = '700 15px ui-monospace, monospace'
    for (const p of fx.popups) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife * 1.6))
      g.fillStyle = p.color
      g.shadowColor = p.color
      g.shadowBlur = 8
      g.fillText(p.text, p.x, p.y)
    }
    g.restore()
    g.globalAlpha = 1

    g.restore() // end table transform

    // vignette
    const vg = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.42, cw / 2, ch / 2, Math.max(cw, ch) * 0.75)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.5)')
    g.fillStyle = vg
    g.fillRect(0, 0, cw, ch)
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

function hexA(hex: string, a: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255
  return `rgba(${r},${gg},${b},${a})`
}

export function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const clamp = (v: number) => Math.max(0, Math.min(255, v))
  const r = clamp((n >> 16) + amt)
  const g = clamp(((n >> 8) & 255) + amt)
  const b = clamp((n & 255) + amt)
  return `rgb(${r},${g},${b})`
}
