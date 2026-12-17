import { createMatch, step, issueOrder, DT } from "./sim.js";
import { createAI, think } from "./ai.js";
import { generateMap, HANDMADE, WORLD_W, WORLD_H, RADIUS_BY_SIZE } from "./maps.js";
import { makeRng } from "./rng.js";
import { Renderer } from "./render.js";
import { Renderer2D } from "./render2d.js";
import { Particles } from "./particles.js";
import { Fx } from "./fx.js";

export const COLORS = [
  { hex: "#6ee7ff", name: "cyan" },
  { hex: "#ffb454", name: "amber" },
  { hex: "#ff6ea8", name: "rose" },
  { hex: "#7dffb2", name: "mint" },
  { hex: "#b7a4ff", name: "periwinkle" },
  { hex: "#f2ead8", name: "ivory" },
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function makePalette(n) {
  const palette = [];
  const cssPalette = [];
  for (let i = 0; i < Math.max(n, 1); i++) {
    const c = COLORS[i % COLORS.length];
    palette.push(hexToRgb(c.hex));
    cssPalette.push(c.hex);
  }
  return { palette, cssPalette };
}

const FIT_MARGIN = 70;

export class Game {
  constructor({ glCanvas, fxCanvas, sound, mode = "play" }) {
    this.glCanvas = glCanvas;
    this.fxCanvas = fxCanvas;
    this.sound = sound;
    this.mode = mode;
    try {
      this.renderer = new Renderer(glCanvas);
      this.isGL = true;
    } catch {
      this.renderer = new Renderer2D(glCanvas);
      this.isGL = false;
    }
    this.fx = new Fx(fxCanvas);
    this.particles = new Particles();
    this.state = null;
    this.ais = [];
    this.humanSide = 0;
    this.running = false;
    this.paused = false;
    this.over = false;
    this.time = 0;
    this.simAcc = 0;
    this.lastNow = 0;
    this.fleetMap = new Map();
    this.drags = new Map();
    this.cam = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
    this.camTarget = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
    this.fitZoom = 1;
    this.onOver = null;
    this.hudTimer = 0;
    this.prevFlashCount = 0;
    this.hintEl = document.getElementById("hint");
    this.chipsEl = document.getElementById("chips");
    this._bindInput();
    this._resize();
    window.addEventListener("resize", () => this._resize());
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vw = w;
    this.vh = h;
    this.dpr = dpr;
    this.renderer.resize(w, h, dpr);
    this.fx.resize(w, h, dpr);
    if (this.state) this._fitCamera(true);
  }

  _fitCamera(snap) {
    const m = this.state.map;
    const z = Math.min((this.vw - FIT_MARGIN * 2) / m.w, (this.vh - FIT_MARGIN * 2) / m.h);
    this.fitZoom = z;
    this.camTarget.zoom = z;
    this.camTarget.x = m.w / 2;
    this.camTarget.y = m.h / 2;
    if (snap) {
      this.cam.x = m.w / 2;
      this.cam.y = m.h / 2;
      this.cam.zoom = z;
    }
  }

  newMatch({ map, sides, humanSide = 0, seed = 1 }) {
    this.humanSide = humanSide;
    const ais = sides.map((s, i) => (s ? createAI(s, i, makeRng("ai:" + seed + ":" + i)) : null));
    const rng = makeRng("match:" + seed);
    this.state = createMatch({ map, ais, seed });
    const pal = makePalette(sides.length);
    this.state.palette = pal.palette;
    this.state.cssPalette = pal.cssPalette;
    this.particles = new Particles();
    this.fleetMap.clear();
    this.starParts = this.state.stars.map(() => ({ parts: [], owner: -2 }));
    this.drags.clear();
    this.over = false;
    this.paused = false;
    this.simAcc = 0;
    this.prevFlashCount = 0;
    this._fitCamera(true);
    this._buildChips();
    this._updateChips();
  }

  _buildChips() {
    this.chipsEl.innerHTML = "";
    this.chipEls = [];
    const n = this.state.players.length;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("div");
      el.className = "chip" + (i === this.humanSide && this.mode === "play" ? " you" : "");
      const c = COLORS[i % COLORS.length];
      el.innerHTML = `<span class="dot" style="background:${c.hex};box-shadow:0 0 8px ${c.hex}"></span><span class="nums"></span>`;
      this.chipsEl.appendChild(el);
      this.chipEls.push(el.querySelector(".nums"));
    }
  }

  _updateChips() {
    if (!this.state) return;
    const st = this.state;
    for (let i = 0; i < st.players.length; i++) {
      let stars = 0;
      let units = 0;
      for (const s of st.stars) if (s.owner === i) { stars++; units += s.g; }
      for (const f of st.fleets) if (f.owner === i) units += f.n;
      this.chipEls[i].textContent = `${stars}★ ${Math.floor(units)}`;
      this.chipEls[i].parentElement.classList.toggle("dead", !st.players[i].alive);
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastNow = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      this._frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  _frame(now) {
    let dtReal = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (dtReal > 0.05) dtReal = 0.05;
    this.time += dtReal;

    const st = this.state;
    if (st && !this.paused && !this.over) {
      this.simAcc += dtReal;
      let steps = 0;
      while (this.simAcc >= DT && steps < 6) {
        for (const p of st.players) if (p.ai) think(st, p.ai, DT);
        step(st);
        this.simAcc -= DT;
        steps++;
        if (st.over) break;
      }
      if (st.battleAmt > 0.4) this.sound.battle(st.battleAmt);
      if (st.captureFlash.length > this.prevFlashCount) {
        const nf = st.captureFlash[st.captureFlash.length - 1];
        this.sound.capture(nf.size);
      }
      this.prevFlashCount = st.captureFlash.length;
      if (st.over) this._handleOver();
    }

    if (st) {
      this._syncFleets();
      this._syncStars(st);
      this.particles.update(dtReal, st);
      this._updateCamera(dtReal);
      const ptScale = Math.max(0.75, Math.min(1.5, this.cam.zoom / this.fitZoom));
      this.renderer.render(st, this.particles, this.time, this.cam, ptScale);
      this.fx.draw(st, this.cam, this.drags.size ? [...this.drags.values()] : null, this.time);
      this.hudTimer -= dtReal;
      if (this.hudTimer <= 0) {
        this.hudTimer = 0.25;
        this._updateChips();
      }
    }
  }

  _syncStars(st) {
    for (let i = 0; i < st.stars.length; i++) {
      const s = st.stars[i];
      const e = this.starParts[i];
      const target = s.owner >= 0 ? Math.min(150, Math.floor(s.g)) : 0;
      if (e.owner !== s.owner) {
        if (s.owner < 0) {
          for (const p of e.parts) {
            p.mode = 2;
            p.life = 0.35;
            const a = Math.random() * Math.PI * 2;
            p.vx = Math.cos(a) * 30;
            p.vy = Math.sin(a) * 30;
          }
        } else {
          for (const p of e.parts) p.owner = s.owner;
        }
        e.owner = s.owner;
      }
      if (s.owner >= 0 && e.parts.length < target) {
        const budget = Math.min(target - e.parts.length, 5);
        for (let k = 0; k < budget; k++) {
          const a = Math.random() * Math.PI * 2;
          const r = RADIUS_BY_SIZE[s.size] * (1.5 + Math.random() * 1.3);
          const p = this.particles.spawn(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, s.owner, 0.55 + Math.random() * 0.5);
          if (!p) break;
          p.mode = 3;
          p.star = s;
          p.orbitA = a;
          p.orbitR = r;
          p.orbitW = (Math.random() < 0.75 ? 1 : -1) * (0.5 + Math.random() * 0.9);
          e.parts.push(p);
        }
      } else if (e.parts.length > target) {
        let excess = e.parts.length - target;
        for (let k = e.parts.length - 1; k >= 0 && excess > 0; k--) {
          const p = e.parts[k];
          e.parts.splice(k, 1);
          this.particles.kill(p);
          excess--;
        }
      }
    }
  }

  _syncFleets() {
    const st = this.state;
    const seen = new Set();
    for (const f of st.fleets) {
      seen.add(f.id);
      let e = this.fleetMap.get(f.id);
      if (!e) {
        e = { fleet: f, parts: [], emit: f.n, prevN: f.n, star: st.stars[f.to], lastProgress: 0 };
        this.fleetMap.set(f.id, e);
      }
      e.fleet = f;
      e.lastProgress = f.progress;
      if (e.prevN > f.n) {
        let diff = e.prevN - f.n;
        const take = Math.min(diff, e.emit);
        e.emit -= take;
        diff -= take;
        while (diff > 0 && e.parts.length) {
          const p = e.parts.pop();
          this.particles.kill(p);
          diff--;
        }
        e.prevN = f.n;
      }
      if (e.emit > 0) {
        const budget = Math.min(e.emit, Math.max(1, Math.ceil(f.n * 0.09)));
        const from = st.stars[f.from];
        for (let i = 0; i < budget; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * RADIUS_BY_SIZE[from.size] * 0.7;
          const p = this.particles.spawn(from.x + Math.cos(a) * r, from.y + Math.sin(a) * r, f.owner, 0.7 + Math.random() * 0.6);
          if (!p) break;
          p.fleet = f;
          e.parts.push(p);
          e.emit--;
        }
      }
    }
    for (const [id, e] of this.fleetMap) {
      if (seen.has(id)) continue;
      const f = e.fleet;
      f.gone = true;
      const diving = e.lastProgress >= 0.985;
      for (const p of e.parts) {
        if (diving) {
          p.mode = 1;
          p.star = e.star;
          p.life = 0.85 + Math.random() * 0.3;
        } else {
          p.mode = 2;
          p.life = 0.35 + Math.random() * 0.3;
          const a = Math.random() * Math.PI * 2;
          const sp = 20 + Math.random() * 55;
          p.vx = Math.cos(a) * sp;
          p.vy = Math.sin(a) * sp;
        }
      }
      this.fleetMap.delete(id);
    }
  }

  _updateCamera(dt) {
    if (this.mode === "film" || this.mode === "spectate") {
      const st = this.state;
      let cx = st.map.w / 2;
      let cy = st.map.h / 2;
      let wsum = 0.0001;
      let ax = 0;
      let ay = 0;
      for (const f of st.fleets) {
        ax += f.x * f.n;
        ay += f.y * f.n;
        wsum += f.n;
      }
      for (const s of st.stars) {
        if (s.owner >= 0) {
          ax += s.x * 2;
          ay += s.y * 2;
          wsum += 2;
        }
      }
      cx = ax / wsum;
      cy = ay / wsum;
      let ox = (cx - st.map.w / 2) * 0.14;
      let oy = (cy - st.map.h / 2) * 0.14;
      ox = Math.max(-90, Math.min(90, ox));
      oy = Math.max(-60, Math.min(60, oy));
      this.camTarget.x = st.map.w / 2 + ox;
      this.camTarget.y = st.map.h / 2 + oy;
      const pulse = 1.03 + 0.035 * Math.sin(this.time * 0.07);
      this.camTarget.zoom = this.fitZoom * pulse;
    }
    const k = Math.min(1, dt * 1.4);
    this.cam.x += (this.camTarget.x - this.cam.x) * k;
    this.cam.y += (this.camTarget.y - this.cam.y) * k;
    this.cam.zoom += (this.camTarget.zoom - this.cam.zoom) * k;
  }

  _handleOver() {
    this.over = true;
    const w = this.state.winner;
    if (w >= 0) this.sound.win();
    if (this.onOver) this.onOver(w);
  }

  _bindInput() {
    const toWorld = (clientX, clientY) => ({
      x: (clientX - this.vw / 2) / this.cam.zoom + this.cam.x,
      y: (clientY - this.vh / 2) / this.cam.zoom + this.cam.y,
    });

    const starAt = (wx, wy, ownerOnly) => {
      const st = this.state;
      let best = -1;
      let bd = Infinity;
      const grab = Math.max(30 / this.cam.zoom, 14);
      for (let i = 0; i < st.stars.length; i++) {
        const s = st.stars[i];
        if (ownerOnly && s.owner !== this.humanSide) continue;
        const d = Math.hypot(s.x - wx, s.y - wy);
        const rr = Math.max(grab, RADIUS_BY_SIZE[s.size] + 10);
        if (d < rr && d < bd) { bd = d; best = i; }
      }
      return best;
    };

    window.addEventListener("pointerdown", (ev) => {
      if (this.mode !== "play" || !this.state || this.over || this.paused) return;
      this.sound.ensure();
      const w = toWorld(ev.clientX, ev.clientY);
      const s = starAt(w.x, w.y, true);
      if (s >= 0) {
        this.drags.set(ev.pointerId, { from: s, owner: this.humanSide, x: w.x, y: w.y, frac: 0.08, target: -1 });
      }
    });

    window.addEventListener("pointermove", (ev) => {
      const d = this.drags.get(ev.pointerId);
      if (!d || !this.state) return;
      const w = toWorld(ev.clientX, ev.clientY);
      d.x = w.x;
      d.y = w.y;
      const from = this.state.stars[d.from];
      const dist = Math.hypot(w.x - from.x, w.y - from.y);
      d.frac = Math.max(0.08, Math.min(1, dist / 300));
      d.target = starAt(w.x, w.y, false);
      if (d.target === d.from) d.target = -1;
    });

    const endDrag = (ev) => {
      const d = this.drags.get(ev.pointerId);
      if (!d) return;
      this.drags.delete(ev.pointerId);
      if (!this.state || this.over || this.paused) return;
      if (d.target >= 0 && d.target !== d.from) {
        const from = this.state.stars[d.from];
        if (issueOrder(this.state, d.owner, d.from, d.target, d.frac)) {
          this.sound.send(from.size, Math.floor(from.g * d.frac));
          if (this.hintEl) this.hintEl.classList.add("gone");
        }
      }
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }
}