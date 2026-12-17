const CAP = 15000;

export class Particles {
  constructor() {
    this.all = [];
    this.free = [];
    this.count = 0;
    this.time = 0;
  }

  spawn(x, y, owner, bright) {
    if (this.all.length >= CAP) return null;
    const p =
      this.free.length > 0
        ? this.free.pop()
        : { x: 0, y: 0, vx: 0, vy: 0, owner: 0, bright: 1, mode: 0, life: 1, orbitA: 0, orbitR: 0, orbitW: 0, phase: 0, fleet: null, star: null, dead: false };
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.owner = owner;
    p.bright = bright;
    p.mode = 0;
    p.life = 1;
    p.orbitA = Math.random() * Math.PI * 2;
    p.orbitR = 4 + Math.random() * 12;
    p.orbitW = (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 2.2);
    p.phase = Math.random() * 100;
    p.fleet = null;
    p.star = null;
    p.dead = false;
    this.all.push(p);
    this.count++;
    return p;
  }

  kill(p) {
    if (!p.dead) p.dead = true;
  }

  compact() {
    const arr = this.all;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (p.dead) {
        this.free.push(p);
      } else {
        arr[w++] = p;
      }
    }
    arr.length = w;
    this.count = w;
  }

  update(dt, state) {
    this.time += dt;
    this.compact();
    const t = this.time;
    const arr = this.all;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (p.mode === 0) {
        const f = p.fleet;
        if (!f || f.gone) {
          p.mode = 2;
          p.life = 0.5;
          p.vx *= 0.4;
          p.vy *= 0.4;
        } else {
          p.orbitA += p.orbitW * dt;
          const wob = Math.sin(t * 2.6 + p.phase) * 2.2;
          const tx = f.x + Math.cos(p.orbitA) * (p.orbitR + wob);
          const ty = f.y + Math.sin(p.orbitA) * (p.orbitR + wob) * 0.85;
          const k = 26;
          p.vx += (tx - p.x) * k * dt;
          p.vy += (ty - p.y) * k * dt;
          const damp = Math.exp(-7.5 * dt);
          p.vx *= damp;
          p.vy *= damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      } else if (p.mode === 1) {
        const s = p.star;
        if (!s) {
          p.mode = 2;
          p.life = 0.4;
        } else {
          p.orbitA += p.orbitW * 2.4 * dt;
          p.orbitR *= Math.exp(-2.6 * dt);
          const tx = s.x + Math.cos(p.orbitA) * p.orbitR;
          const ty = s.y + Math.sin(p.orbitA) * p.orbitR;
          const k = 42;
          p.vx += (tx - p.x) * k * dt;
          p.vy += (ty - p.y) * k * dt;
          const damp = Math.exp(-8.5 * dt);
          p.vx *= damp;
          p.vy *= damp;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt * 1.15;
          const dx = s.x - p.x;
          const dy = s.y - p.y;
          if (p.life <= 0 || dx * dx + dy * dy < 30) {
            p.dead = true;
          }
        }
      } else if (p.mode === 2) {
        p.life -= dt * 2.2;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-3 * dt);
        p.vy *= Math.exp(-3 * dt);
        if (p.life <= 0) p.dead = true;
      } else if (p.mode === 3) {
        const s = p.star;
        if (!s || s.owner < 0) {
          p.mode = 2;
          p.life = 0.3;
          p.vx = Math.cos(p.orbitA) * 25;
          p.vy = Math.sin(p.orbitA) * 25;
        } else {
          p.orbitA += p.orbitW * dt;
          const r = p.orbitR + Math.sin(t * 1.3 + p.phase) * 1.6;
          p.x = s.x + Math.cos(p.orbitA) * r;
          p.y = s.y + Math.sin(p.orbitA) * r * 0.92;
        }
      }
    }
  }

  fillGpu(d, palette) {
    let o = 0;
    for (let i = 0; i < this.all.length; i++) {
      const p = this.all[i];
      if (p.dead) continue;
      const c = palette[p.owner] || palette[0];
      let b = p.bright;
      if (p.mode === 2) b *= Math.max(0, p.life * 2);
      else if (p.mode === 1) b *= Math.max(0.25, Math.min(1, p.life));
      else if (p.mode === 3) b *= 0.85 + 0.15 * Math.sin(p.phase * 7.0 + this.time * 2.0);
      d[o] = p.x;
      d[o + 1] = p.y;
      d[o + 2] = c[0];
      d[o + 3] = c[1];
      d[o + 4] = c[2];
      d[o + 5] = b;
      o += 6;
    }
    return o / 6;
  }
}