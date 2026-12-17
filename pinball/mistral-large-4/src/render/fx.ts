export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  grav: number
}

export interface Popup {
  x: number
  y: number
  text: string
  life: number
  maxLife: number
  color: string
}

export class FX {
  particles: Particle[] = []
  popups: Popup[] = []
  shake = 0
  flash = 0
  private seed = 12345
  private rnd() {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff
    return this.seed / 0x7fffffff
  }

  burst(x: number, y: number, color: string, n: number, speed: number, grav = 900) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * Math.PI * 2
      const s = speed * (0.3 + this.rnd() * 0.9)
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.3,
        life: 0.35 + this.rnd() * 0.45,
        maxLife: 0.8,
        size: 1.5 + this.rnd() * 2.5,
        color,
        grav,
      })
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900)
  }

  popup(x: number, y: number, text: string, color: string) {
    this.popups.push({ x, y, text, life: 1, maxLife: 1, color })
    if (this.popups.length > 24) this.popups.shift()
  }

  addShake(v: number) {
    this.shake = Math.min(14, this.shake + v)
  }

  update(dt: number) {
    for (const p of this.particles) {
      p.life -= dt
      p.vy += p.grav * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
    for (const p of this.popups) {
      p.life -= dt * 0.9
      p.y -= 34 * dt
    }
    this.popups = this.popups.filter((p) => p.life > 0)
    this.shake = Math.max(0, this.shake - dt * 30)
    this.flash = Math.max(0, this.flash - dt * 3)
  }
}
