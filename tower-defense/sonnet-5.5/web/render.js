// LAST REEF — Canvas 2D renderer. Public API per SPEC: constructor(canvas), resize(), setGame(game), onEvents(evs, game, view),
// draw(game, view, alpha, dtReal, nowSec), toWorld(clientX, clientY), spotAt(wx, wy). Extras: layout, dpr, addShake(), towerByUid().
import { computeLayout } from './layout.js';
import { MAP, TOWERS, ENEMIES } from './data.js';
import { computeStats, ROUTES } from './sim.js';
import { HEART_C, HEART_SCALE, TAU, rgba, ell, circ, fs, line, text, drawGlow, drawDisc, glowSprite, lerpAngle, clamp, mkCanvas, setTextRes } from './gfx.js';
import { Background } from './bg.js';
import { drawTowerSprite, drawTowerBaked, enemyAtlas, LOOP, TW_W0, setBakeScale, prewarmTasks } from './sprites.js';
import { FX, muzzleOf } from './fx.js';

const AIMED = { shrimp: 1, cone: 1, eel: 1, archer: 1 };
const RECOIL = { shrimp: 0.16, urchin: 0.3, cone: 0.42, jelly: 0.35, eel: 0.28, archer: 0.2, lantern: 0.5, clam: 0.35 };
const BRANCH_COL = { a: '#5ee7ff', b: '#ff8bd0' };
const HEART = HEART_C;
const LEAK_FRAC = 0.78;
const AIR_LIFT = 15;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.layout = computeLayout(innerWidth, innerHeight);
    this.bg = new Background();
    this.fx = new FX(this);
    this.enemyById = new Map();
    this.shakeAmp = 0;
    this.flashAmt = 0; this.heartFlash = 0; this.waveFlash = 0; this.leakFlashT = 0; this.winFlash = 0; this.loseT = 0;
    this._S = { time: 0, aim: 0, recoil: 0, income: 0, pop: 1 };
    this._game = null; this._dirty = true; this._lastErr = 0;
    this._ghost = { uid: 0, type: 'shrimp', x: 0, y: 0, level: 0, branch: null };
    this._grounds = []; this._airs = []; this._tsort = []; this._flashList = [];
    this.resize();
    addEventListener('resize', () => this.resize());
    this._prewarm = null; this._schedulePrewarm();
  }

  // Bake all sprite atlases in the background (small time slices between frames) so nothing hitches during play.
  _schedulePrewarm() {
    if (this._pwT) return;
    this._prewarm = prewarmTasks();
    const step = () => {
      this._pwT = 0;
      const t0 = performance.now();
      try { while (this._prewarm.length && performance.now() - t0 < 5) this._prewarm.shift()(); } catch (err) { this._err(err); this._prewarm.length = 0; }
      if (this._prewarm.length) this._pwT = setTimeout(step, 24);
    };
    this._pwT = setTimeout(step, 60);
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(innerHeight * dpr));
    this.layout = computeLayout(innerWidth, innerHeight);
    this._dirty = true; this._rings = null;
    setTextRes(dpr * this.layout.scale);
    if (setBakeScale(dpr * this.layout.scale) && this._prewarm !== undefined) { clearTimeout(this._pwT); this._pwT = 0; this._schedulePrewarm(); }
  }

  setGame(game) {
    this._game = game;
    this.fx.reset();
    this.enemyById.clear();
    this.shakeAmp = 0; this.flashAmt = 0; this.heartFlash = 0; this.waveFlash = 0; this.loseT = 0; this.winFlash = 0; this.leakFlashT = 0;
  }

  addShake(a) { this.shakeAmp = Math.min(18, this.shakeAmp + a); }
  towerByUid(uid, game) { const T = (game || this._game).towers; for (let i = 0; i < T.length; i++) if (T[i].uid === uid) return T[i]; return null; }

  toWorld(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(), L = this.layout;
    return [(clientX - r.left - L.ox) / L.scale, (clientY - r.top - L.oy) / L.scale];
  }
  spotAt(wx, wy, maxD = 34) {
    let best = -1, bd = maxD * maxD;
    for (const s of MAP.spots) { const d = (s.x - wx) ** 2 + (s.y - wy) ** 2; if (d <= bd) { bd = d; best = s.id; } }
    return best;
  }

  onEvents(evs, game, view) {
    try { if (game !== this._game) this.setGame(game); this.fx.onEvents(evs, game, view); } catch (err) { this._err(err); }
  }

  _err(err) { const n = performance.now(); if (n - this._lastErr > 3000) { this._lastErr = n; console.error('[render]', err); } }

  draw(game, view, alpha, dtReal, now) {
    try { this._draw(game, view || {}, alpha || 0, dtReal, now); } catch (err) { this._err(err); try { this.ctx.setTransform(1, 0, 0, 1, 0, 0); } catch (e2) { /* ignore */ } }
  }

  // ====================================================================================== frame
  _draw(game, view, alpha, dtReal, now) {
    const c = this.ctx, L = this.layout, dpr = this.dpr;
    if (game !== this._game) this.setGame(game);
    const dt = Math.min(0.05, Math.max(0.0005, dtReal || 0.016));
    // adaptive LOD: if real frames get slow (weak GPU / huge battles) drop the purely decorative layers
    this._ft = this._ft === undefined ? dt : this._ft + (Math.min(0.1, dtReal || 0.016) - this._ft) * 0.05;
    if (this._lodForce === undefined) { const q = new URLSearchParams(location.search).get('lod'); this._lodForce = q === null ? -1 : +q; }
    this.lod = this._lodForce >= 0 ? this._lodForce : this._ft > 0.03 ? 2 : this._ft > 0.021 ? 1 : 0;
    this.fx.lod = this.lod;
    if (this._dirty || !this.bg.static) { this.bg.build(L, dpr); this._dirty = false; }
    const time = now || performance.now() / 1000;
    const a = view.paused || game.phase !== 'play' ? 1 : alpha;
    const fx = this.fx;

    // decays
    this.shakeAmp = this.shakeAmp > 0.15 ? this.shakeAmp * Math.exp(-dt * 6.5) : 0;
    this.flashAmt = Math.max(0, this.flashAmt - dt * 0.5);
    this.heartFlash = Math.max(0, this.heartFlash - dt * 1.5);
    this.waveFlash = Math.max(0, this.waveFlash - dt * 0.9);
    this.leakFlashT = Math.max(0, this.leakFlashT - dt);
    this.winFlash = Math.max(0, this.winFlash - dt * 0.4);
    if (this.loseT > 0) this.loseT += dt;
    const sx = this.shakeAmp ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0, sy = this.shakeAmp ? (Math.random() - 0.5) * 2 * this.shakeAmp : 0;

    // ---- prepare per-frame data
    const E = game.enemies, byId = this.enemyById;
    byId.clear();
    let maxFrac = 0, bossAlive = false;
    const grounds = this._grounds, airs = this._airs;
    grounds.length = 0; airs.length = 0;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead) continue;
      byId.set(e.id, e);
      e._ix = e.px + (e.x - e.px) * a; e._iy = e.py + (e.y - e.py) * a;
      if (e._ra === undefined) { e._ra = e.ang; e._hp = e.hp; e._fl = 0; }
      e._ra = lerpAngle(e._ra, e.ang, 1 - Math.exp(-dt * 9));
      if (e.hp < e._hp - 0.01) e._fl = 0.12;
      e._hp = e.hp; if (e._fl > 0) e._fl -= dt;
      const fr = e.d / e.route.len; e._fr = fr;
      e._k = e.def.boss ? 1.05 : e.type === 'bead' ? 1.5 : 1.25; e._vr = e.r * e._k;
      if (fr > maxFrac) maxFrac = fr;
      if (e.def.boss) {
        bossAlive = true;
        if (!e._seen) { e._seen = true; if (e.age < 2) { this.fx.ring(e.x, e.y, 20, 300, '#ff5a5a', 1.1, 7, 0, 1); this.fx.ring(e.x, e.y, 10, 190, '#ffd8c0', 0.8, 3, 0, 1); this.addShake(5); this.flashAmt = Math.max(this.flashAmt, 0.08); } }
      }
      (e.air ? airs : grounds).push(e);
    }
    grounds.sort((p, q) => p._iy - q._iy);
    fx.update(dt, game);

    // ---- background (screen space)
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (sx || sy) { c.fillStyle = '#052a45'; c.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    c.drawImage(this.bg.static, Math.round(sx * dpr), Math.round(sy * dpr));
    c.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    this.bg.drawAnim(c, L, time, dt, dpr, this.lod);

    // ---- world
    const k = dpr * L.scale;
    c.setTransform(k, 0, 0, k, (L.ox + sx) * dpr, (L.oy + sy) * dpr);
    this._bk = k; this._btx = (L.ox + sx) * dpr; this._bty = (L.oy + sy) * dpr;
    this.bg.drawKelp(c, time, k, this._btx, this._bty);
    this.bg.drawLanes(c, time, game);
    this.bg.drawGates(c, time, this.waveFlash);

    this.drawZones(c, game, time);
    this.drawUnderlays(c, game, view, time, dt);
    fx.drawUnder(c, time);
    this.drawPadHighlights(c, game, view, time);
    this.drawHeart(c, game, time, maxFrac, dt);

    // enemy shadows + net ropes (under towers)
    if (this.lod < 2) this.drawShadows(c, grounds, airs);
    this.drawNetRopes(c, game, time);

    // towers
    this.drawTowers(c, game, view, time, dt);

    // ground enemies, then air enemies
    for (let i = 0; i < grounds.length; i++) this.drawEnemy(c, grounds[i], time, view);
    for (let i = 0; i < airs.length; i++) this.drawEnemy(c, airs[i], time, view);
    c.setTransform(k, 0, 0, k, this._btx, this._bty);
    const FL = this._flashList;
    if (FL.length) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < FL.length; i++) {
        const e = FL[i];
        if (e._fl > 0) { const r = e._vr * 1.5; c.globalAlpha = Math.min(1, e._fl / 0.12) * 0.55; c.drawImage(glowSprite('#ffffff'), e._dx - r, e._dy - r, r * 2, r * 2); }
        if (e.flash > 0) { const r = e._vr * 2.2; c.globalAlpha = clamp(e.flash / 0.3, 0, 1); c.drawImage(glowSprite('#fff7b0'), e._dx - r, e._dy - r, r * 2, r * 2); }
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; FL.length = 0;
    }

    this.drawTargetLines(c, game, view, time);
    this.drawRanges(c, game, view, time);
    fx.drawOver(c, time);
    this.drawEnemyOverlays(c, grounds, airs, game, view, time);
    this.drawTowerOverlays(c, game, view, time, dt);
    this.drawPlacementGhost(c, game, view, time);
    this.drawFocus(c, view, time);
    this.drawBossBars(c, game, E, time);
    fx.drawTexts(c);

    // ---- screen-space finish
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.bg.vig) c.drawImage(this.bg.vig, 0, 0, L.W, L.H);
    if (this.flashAmt > 0.002) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba('#d8f0ff', this.flashAmt); c.fillRect(0, 0, L.W, L.H); c.globalCompositeOperation = 'source-over'; }
    if (bossAlive && game.phase === 'play' && this.leakFlashT <= 0) this.redVignette(c, L, 0.05 + 0.03 * Math.sin(time * 2.2));
    if (this.leakFlashT > 0) { const q = this.leakFlashT / 0.6; this.redVignette(c, L, q * 0.32); }
    else if (maxFrac > LEAK_FRAC) this.redVignette(c, L, clamp((maxFrac - LEAK_FRAC) / (1 - LEAK_FRAC), 0, 1) * (0.1 + 0.08 * Math.sin(time * 8)));
    if (game.phase === 'lost') { const q = clamp(this.loseT / 2, 0, 1); c.fillStyle = rgba('#14060c', 0.5 * q); c.fillRect(0, 0, L.W, L.H); }
    if (game.phase === 'won' && this.winFlash > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba('#ffe9a0', this.winFlash * 0.3); c.fillRect(0, 0, L.W, L.H); c.globalCompositeOperation = 'source-over'; }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  redVignette(c, L, a) {
    if (a <= 0.01) return;
    c.save();
    const g = this._rv || (this._rv = c.createRadialGradient(0, 0, 0, 0, 0, 1));
    const gr = c.createRadialGradient(L.W / 2, L.H / 2, Math.min(L.W, L.H) * 0.35, L.W / 2, L.H / 2, Math.hypot(L.W, L.H) * 0.55);
    gr.addColorStop(0, 'rgba(255,30,30,0)'); gr.addColorStop(1, 'rgba(255,30,30,' + a.toFixed(3) + ')');
    c.fillStyle = gr; c.fillRect(0, 0, L.W, L.H); c.restore();
    void g;
  }

  // ====================================================================================== world pieces
  mineSprite() {
    if (this._mine) return this._mine;
    const RES = 3, N = 40, cv = mkCanvas(N * RES, N * RES), c = cv.getContext('2d');
    c.scale(RES, RES); c.translate(N / 2, N / 2);
    circ(c, 0, 0, 9); fs(c, '#262033', 2);
    c.strokeStyle = '#8a74b8'; c.lineWidth = 2; c.beginPath();
    for (let k = 0; k < 8; k++) { const an = (k / 8) * TAU; c.moveTo(Math.cos(an) * 9, Math.sin(an) * 9); c.lineTo(Math.cos(an) * 14, Math.sin(an) * 14); }
    c.stroke();
    circ(c, -2, -2, 3); c.fillStyle = rgba('#ffffff', 0.18); c.fill();
    return (this._mine = cv);
  }

  drawZones(c, game, time) {
    const Z = game.zones;
    if (!Z.length) return;
    const ms = this.mineSprite();
    for (let i = 0; i < Z.length; i++) {
      const z = Z[i];
      if (z.kind === 'mine') { const sc = z.r > 80 ? 1.35 : 1; c.drawImage(ms, z.x - 20 * sc, z.y - 20 * sc, 40 * sc, 40 * sc); }
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < Z.length; i++) {
      const z = Z[i];
      if (z.kind === 'mine') {
        const armed = !(z.arm > 0), pul = 0.5 + 0.5 * Math.sin(time * 6 + i);
        const sc = z.r > 80 ? 1.35 : 1;
        if (armed) drawGlow(c, '#ff3a3a', z.x, z.y, (9 + pul * 4) * sc, 0.6 + pul * 0.4);
        else { c.strokeStyle = rgba('#ffd45a', 0.5 + 0.4 * pul); c.lineWidth = 1.6; c.setLineDash([3, 3]); circ(c, z.x, z.y, 16 * sc); c.stroke(); c.setLineDash([]); }
      } else if (z.kind === 'pool') {
        const f = clamp(z.ttl / 3.5, 0, 1);
        drawDisc(c, '#3ad8ff', z.x, z.y, z.r * 1.05, 0.28 * Math.min(1, f * 2.5));
        c.strokeStyle = rgba('#aef4ff', 0.5 * Math.min(1, f * 3)); c.lineWidth = 2; c.setLineDash([6, 5]); c.lineDashOffset = -time * 20; circ(c, z.x, z.y, z.r * 0.92); c.stroke(); c.setLineDash([]);
        const sd = Math.floor(time * 12) + i * 7;
        c.strokeStyle = rgba('#e8ffff', 0.8 * Math.min(1, f * 3)); c.lineWidth = 1.5; c.beginPath();
        for (let k = 0; k < 3; k++) { let px = z.x + Math.sin(sd * 12.9 + k * 4.1) * z.r * 0.5, py = z.y + Math.cos(sd * 7.7 + k * 2.3) * z.r * 0.5; c.moveTo(px, py); for (let j = 0; j < 4; j++) { px += Math.sin(sd * 3.3 + j + k) * 12; py += Math.cos(sd * 5.1 + j * 2 + k) * 12; c.lineTo(px, py); } }
        c.stroke();
      }
    }
    c.restore();
  }

  drawUnderlays(c, game, view, time, dt) {
    // lantern light pools + healer auras
    const T = game.towers;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.type !== 'lantern' || t.disabledT > 0) continue;
      const col = t.branch === 'b' ? '#ff9af0' : '#fff08a', r = t.range;
      drawDisc(c, col, t.x, t.y, r, 0.075 + 0.02 * Math.sin(time * 2 + t.uid));
      c.strokeStyle = rgba(col, 0.18); c.lineWidth = 1.5; c.setLineDash([2, 8]); c.lineDashOffset = -time * 8; circ(c, t.x, t.y, r); c.stroke(); c.setLineDash([]);
    }
    const E = game.enemies;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead || !e.def.heal) continue;
      const x = e._ix === undefined ? e.x : e._ix, y = e._iy === undefined ? e.y : e._iy;
      drawDisc(c, '#ff4a7a', x, y, 125, 0.05 + 0.02 * Math.sin(time * 3));
      c.strokeStyle = rgba('#ff7a9a', 0.3); c.lineWidth = 1.6; c.setLineDash([7, 7]); c.lineDashOffset = -time * 14; circ(c, x, y, 125); c.stroke(); c.setLineDash([]);
    }
    c.restore();
  }

  drawPadHighlights(c, game, view, time) {
    const placing = view.placing, def = placing && TOWERS[placing];
    const hs = view.hoverSpot;
    if (def) {
      const afford = game.gold + 1e-9 >= def.cost;
      const col = afford ? '#5dff9a' : '#ffb13a';
      c.save();
      for (const s of MAP.spots) {
        if (game.spotTower[s.id]) continue;
        const hov = s.id === hs, pul = 0.5 + 0.5 * Math.sin(time * 4 + s.id);
        c.globalCompositeOperation = 'lighter';
        drawDisc(c, col, s.x, s.y, hov ? 42 : 34, (hov ? 0.4 : 0.14) + pul * 0.08);
        c.globalCompositeOperation = 'source-over';
        c.strokeStyle = rgba(col, hov ? 1 : 0.7 + pul * 0.2); c.lineWidth = hov ? 3.4 : 2.4;
        if (!afford) c.setLineDash([5, 4]);
        circ(c, s.x, s.y, hov ? 31 : 29 + pul * 1.2); c.stroke(); c.setLineDash([]);
      }
      c.restore();
    } else if (hs >= 0 && !game.spotTower[hs]) {
      const s = MAP.spots[hs];
      if (s) { c.strokeStyle = rgba('#ffffff', 0.4); c.lineWidth = 2; circ(c, s.x, s.y, 30); c.stroke(); }
    }
  }

  drawHeart(c, game, time, maxFrac, dt) {
    const [hx, hy] = HEART;
    const f = clamp(game.lives / game.maxLives, 0, 1);
    const sp = this.bg.heartSprite(f);
    const rate = 1.1 + (1 - f) * 1.6;
    const beat = Math.pow(Math.max(0, Math.sin(time * rate * TAU * 0.5)), 8);
    const sc = 1 + 0.045 * beat * (0.4 + f * 0.6) + this.heartFlash * 0.06;
    const danger = clamp((maxFrac - LEAK_FRAC) / (1 - LEAK_FRAC), 0, 1);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const gcol = f > 0.5 ? '#ff5a9a' : f > 0.25 ? '#ff7a4a' : '#ff4a3a';
    drawGlow(c, gcol, hx - 14, hy, 112 * (1 + beat * 0.08), (0.28 + 0.5 * f) * (0.8 + 0.2 * beat));
    if (this.heartFlash > 0) drawGlow(c, '#ff2020', hx - 14, hy, 140, this.heartFlash * 0.9);
    c.restore();
    c.save(); c.translate(hx, hy - 4 + Math.sin(time * 1.5) * 1.2); c.scale(sc * HEART_SCALE, sc * HEART_SCALE);
    c.drawImage(sp, -110, -110, 220, 220);
    c.restore();
    // danger rim
    if (danger > 0 || this.heartFlash > 0) {
      const pul = 0.5 + 0.5 * Math.sin(time * 9);
      c.save(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = rgba('#ff3030', clamp(danger * (0.35 + 0.55 * pul) + this.heartFlash, 0, 1)); c.lineWidth = 5 + pul * 3;
      c.setLineDash([14, 8]); c.lineDashOffset = -time * 30; circ(c, hx, hy, 84); c.stroke(); c.setLineDash([]);
      drawGlow(c, '#ff2a2a', hx - 10, hy, 120, danger * 0.3 * (0.4 + pul));
      c.restore();
    }
    // lives pips arc under the heart? (HUD owns numbers) — small ring of health
    c.save();
    c.lineWidth = 4; c.lineCap = 'round';
    c.strokeStyle = rgba('#02121e', 0.6); c.beginPath(); c.arc(hx, hy, 90, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
    if (f > 0) { c.strokeStyle = f > 0.5 ? '#ff7aa8' : f > 0.25 ? '#ffa04a' : '#ff4a3a'; c.beginPath(); c.arc(hx, hy, 90, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * f)); c.stroke(); }
    c.restore();
  }

  drawShadows(c, grounds, airs) {
    const sp = this._shadowSprite || (this._shadowSprite = (() => {
      const cv = mkCanvas(64, 64), x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 31);
      g.addColorStop(0, 'rgba(0,12,24,0.34)'); g.addColorStop(0.7, 'rgba(0,12,24,0.3)'); g.addColorStop(1, 'rgba(0,12,24,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return cv;
    })());
    for (let i = 0; i < grounds.length; i++) { const e = grounds[i]; if (e.def.camo && e.revealT <= 0) continue; const w = e._vr * 1.1; c.drawImage(sp, e._ix + 3 - w, e._iy + 5 - w * 0.72, w * 2, w * 1.44); }
    for (let i = 0; i < airs.length; i++) { const e = airs[i], w = e._vr * 1.05; c.drawImage(sp, e._ix + 8 - w, e._iy + 14 - w * 0.55, w * 2, w * 1.1); }
  }

  drawNetRopes(c, game, time) {
    const E = game.enemies;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead || !e.netTo || e.netTo.dead || e.netTo.disabledT <= 0) continue;
      const t = e.netTo, x1 = e._ix, y1 = e._iy;
      const mx = (x1 + t.x) / 2, my = (y1 + t.y) / 2 + 12 + Math.sin(time * 2 + i) * 3;
      c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(mx, my, t.x, t.y);
      c.strokeStyle = '#0c1c22'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke();
      c.strokeStyle = '#a9bcc0'; c.lineWidth = 2.4; c.stroke();
      c.setLineDash([2, 9]); c.strokeStyle = '#e8f6f8'; c.lineWidth = 3.4; c.stroke(); c.setLineDash([]);
    }
  }

  // ====================================================================================== towers
  drawTowers(c, game, view, time, dt) {
    const T = game.towers, S = this._S, ts = this._tsort;
    ts.length = 0; for (let i = 0; i < T.length; i++) ts.push(T[i]);
    ts.sort((p, q) => p.y - q.y);
    const byId = this.enemyById;
    const cullR = 40;
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      // aim
      if (t._ra === undefined) t._ra = t.angle || -0.6 + (t.uid % 3) * 0.3;
      let aim = t._ra;
      if (AIMED[t.type]) {
        const tg = t.target && t.state === 'active' ? byId.get(t.target) : null;
        if (tg) aim = lerpAngle(t._ra, Math.atan2(tg._iy - t.y, tg._ix - t.x), 1 - Math.exp(-dt * 16));
        else aim = t._ra + Math.sin(time * 0.7 + t.uid) * 0.12 * dt;
        t._ra = aim;
      } else if (t.type === 'lantern') aim = Math.sin(time * 0.5 + t.uid) * 0.18;
      else aim = 0;
      // recoil
      let rc = 0;
      if (t.type === 'lantern') rc = clamp(t.flash / 0.4, 0, 1);
      else { const since = game.t - t.lastShot, dur = RECOIL[t.type] || 0.2; rc = since >= 0 && since < dur ? 1 - since / dur : 0; if (t.type !== 'jelly' && t.type !== 'urchin' && t.type !== 'clam') rc = rc * rc; }
      if (t._incomeT > 0) t._incomeT -= dt;
      if (t._born === undefined) t._born = game.t - t.builtT < 1 ? time : -10;
      const age = time - t._born;
      let pop = 1;
      if (age >= 0 && age < 0.45) { const u = age / 0.45; pop = u < 0.6 ? 0.3 + 0.85 * (u / 0.6) : 1.15 - 0.15 * ((u - 0.6) / 0.4); }
      if (t._upT > 0) t._upT -= dt;
      // level-up marker
      if (t._lvl !== undefined && t._lvl !== t.level && t.level > t._lvl) t._upT = 0.6;
      t._lvl = t.level;
      S.time = time; S.aim = aim; S.recoil = rc; S.income = t._incomeT > 0 ? clamp(t._incomeT, 0, 1) : 0; S.pop = pop;
      // pad ring (branch / level)
      if (i) c.setTransform(this._bk, 0, 0, this._bk, this._btx, this._bty);
      this.drawBase(c, t, time);
      // buff glow
      if (t.bRate > 1.001) { c.globalCompositeOperation = 'lighter'; drawGlow(c, '#ffe27a', t.x, t.y, 46, 0.28 + 0.08 * Math.sin(time * 4 + t.uid)); c.globalCompositeOperation = 'source-over'; }
      if (t._upT > 0) { c.globalCompositeOperation = 'lighter'; drawGlow(c, '#fff0b0', t.x, t.y, 56, t._upT / 0.6); c.globalCompositeOperation = 'source-over'; }
      const dis = t.disabledT > 0;
      if (dis) c.globalAlpha = 0.72;
      drawTowerBaked(c, t, S, this._bk, this._btx, this._bty);
      c.globalAlpha = 1;
      if (dis) { c.setTransform(this._bk, 0, 0, this._bk, this._btx, this._bty); this.drawNetOnTower(c, t, time); }
    }
    c.setTransform(this._bk, 0, 0, this._bk, this._btx, this._bty);
    void cullR;
  }

  // pad ring: pre-rendered per (level, branch) ring sprite; the tier-3 shimmer is one additive glow
  drawBase(c, t, time) {
    const lvl = t.level, br = t.branch;
    const rs = this.ringSprite(lvl, br, TOWERS[t.type].color);
    c.drawImage(rs, t.x - 36, t.y - 36, 72, 72);
    if (lvl >= 3) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18 + 0.12 * Math.sin(time * 3 + t.uid);
      c.drawImage(this.ringSprite(9, br, '#ffd45a'), t.x - 36, t.y - 36, 72, 72);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  }
  ringSprite(lvl, br, tcol) {
    const key = lvl + '|' + (br || '') + '|' + tcol, m = this._rings || (this._rings = new Map());
    let cv = m.get(key);
    if (cv) return cv;
    const RES = Math.max(2, Math.ceil(this.dpr * this.layout.scale * 1.5));
    cv = mkCanvas(72 * RES, 72 * RES);
    const c = cv.getContext('2d'); c.scale(RES, RES); c.translate(36, 36);
    if (lvl === 9) { c.strokeStyle = '#ffd45a'; c.lineWidth = 6; circ(c, 0, 0, 29); c.stroke(); m.set(key, cv); return cv; }
    const col = lvl === 0 ? rgba('#ffffff', 0.28) : lvl >= 3 ? '#ffd45a' : (BRANCH_COL[br] || tcol);
    c.lineWidth = lvl >= 3 ? 3.4 : lvl >= 1 ? 2.8 : 2;
    c.strokeStyle = col;
    circ(c, 0, 0, 27); c.stroke();
    if (lvl >= 2) { c.lineWidth = 1.4; c.strokeStyle = rgba(BRANCH_COL[br] || '#ffffff', 0.7); circ(c, 0, 0, 31); c.stroke(); }
    m.set(key, cv);
    return cv;
  }

  drawNetOnTower(c, t, time) {
    // tangled net web over the tower + shrinking timer ring
    const max = t._maxDis = Math.max(t._maxDis || 0, t.disabledT);
    if (t.disabledT <= 0.05) t._maxDis = 0;
    c.save(); c.translate(t.x, t.y);
    c.strokeStyle = rgba('#d6e6ea', 0.9); c.lineWidth = 1.4;
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + 0.3; line(c, 0, 0, Math.cos(a) * 30, Math.sin(a) * 30); c.stroke(); }
    for (const r of [10, 19, 28]) { c.beginPath(); for (let k = 0; k <= 7; k++) { const a = (k / 7) * TAU + 0.3, rr = r * (1 + Math.sin(k * 3 + t.uid) * 0.08); if (k) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke(); }
    c.strokeStyle = rgba('#0a1c24', 0.6); c.lineWidth = 3; circ(c, 0, 0, 33); c.stroke();
    c.strokeStyle = '#ff9a4a'; c.lineWidth = 3.4; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, 33, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(t.disabledT / (max || 4.5), 0, 1)); c.stroke();
    c.restore();
  }

  pipSprite(lvl, br) {
    const key = lvl + '|' + (br || ''), m = this._pips || (this._pips = new Map());
    let cv = m.get(key);
    if (cv) return cv;
    const RES = 4; cv = mkCanvas(28 * RES, 12 * RES);
    const c = cv.getContext('2d'); c.scale(RES, RES); c.translate(14, 6);
    for (let k = 0; k < 3; k++) {
      circ(c, (k - 1) * 8, 0, 3.2);
      if (k < lvl) fs(c, k === 2 ? '#ffd45a' : k === 1 ? (BRANCH_COL[br] || '#fff') : '#ffffff', 1.4);
      else fs(c, 'rgba(5,18,32,0.7)', 1.2, 'rgba(255,255,255,0.5)');
    }
    m.set(key, cv);
    return cv;
  }

  badge(c, x, y, kind, time) {
    c.save(); c.translate(x, y);
    const pul = 0.5 + 0.5 * Math.sin(time * 5);
    const ring = kind === 'blind' ? '#ffb13a' : kind === 'unreach' ? '#ff5a5a' : kind === 'net' ? '#ff9a4a' : '#ffe27a';
    circ(c, 0, 0, 10.5); c.fillStyle = 'rgba(5,18,32,0.92)'; c.fill();
    c.lineWidth = 2.2; c.strokeStyle = ring; c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (kind === 'blind') {
      c.strokeStyle = '#ffe0a0'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, 6, 3.6, 0, 0, TAU); c.stroke();
      circ(c, 0, 0, 1.9); c.fillStyle = '#ffe0a0'; c.fill();
      c.strokeStyle = '#ff5a5a'; c.lineWidth = 2.2; line(c, -6, 6, 6, -6); c.stroke();
    } else if (kind === 'unreach') {
      c.strokeStyle = '#ff7a7a'; c.lineWidth = 2.8; line(c, -4.4, -4.4, 4.4, 4.4); c.stroke(); line(c, 4.4, -4.4, -4.4, 4.4); c.stroke();
    } else if (kind === 'net') {
      c.strokeStyle = '#ffd0a0'; c.lineWidth = 1.4; circ(c, 0, 0, 5.8); c.stroke();
      line(c, -2, -6, -2, 6); c.stroke(); line(c, 2, -6, 2, 6); c.stroke(); line(c, -6, -2, 6, -2); c.stroke(); line(c, -6, 2, 6, 2); c.stroke();
    } else if (kind === 'buff') {
      c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(0, -6); c.lineTo(5.5, 1); c.lineTo(2, 1); c.lineTo(2, 5.5); c.lineTo(-2, 5.5); c.lineTo(-2, 1); c.lineTo(-5.5, 1); c.closePath(); c.fill();
    }
    if (kind === 'blind' || kind === 'unreach') { c.globalCompositeOperation = 'lighter'; drawGlow(c, ring, 0, 0, 16, 0.25 + 0.2 * pul); }
    c.restore();
  }

  drawTowerOverlays(c, game, view, time, dt) {
    const T = game.towers;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      // pips (pre-rendered)
      const lvl = t.level;
      if (lvl > 0 || view.selected === t || view.hoverTower === t) c.drawImage(this.pipSprite(lvl, t.branch), t.x - 14, t.y + 27, 28, 12);
      // state badges
      if (t.disabledT > 0) this.badge(c, t.x + 21, t.y - 21, 'net', time);
      else if (t.state === 'blind') this.badge(c, t.x + 21, t.y - 21, 'blind', time);
      else if (t.state === 'unreach') this.badge(c, t.x + 21, t.y - 21, 'unreach', time);
      if (t.bRate > 1.001 && t.disabledT <= 0) { this.badge(c, t.x - 21, t.y - 21, 'buff', time); }
      // selection
      if (view.selected === t) {
        c.save();
        const pul = 0.5 + 0.5 * Math.sin(time * 5);
        c.lineWidth = 3; c.strokeStyle = rgba('#ffffff', 0.7 + 0.3 * pul);
        c.setLineDash([8, 6]); c.lineDashOffset = -time * 24; circ(c, t.x, t.y, 38); c.stroke(); c.setLineDash([]);
        // cooldown ring
        const s = t.s;
        let frac = -1;
        if (t.disabledT > 0) frac = -1;
        else if (t.type === 'jelly') frac = 1 - clamp(t.pulseT / s.cd, 0, 1);
        else if (t.type === 'clam') frac = s.snapCd ? 1 - clamp(t.snapT / s.snapCd, 0, 1) : -1;
        else if (t.type === 'lantern') frac = s.flashEvery ? 1 - clamp(t.flashT / s.flashEvery, 0, 1) : -1;
        else frac = 1 - clamp(t.cd / (s.cd / (t.bRate || 1)), 0, 1);
        if (frac >= 0) {
          c.lineWidth = 5; c.strokeStyle = rgba('#02121e', 0.7); circ(c, t.x, t.y, 44); c.stroke();
          c.lineCap = 'round'; c.strokeStyle = frac >= 0.999 ? '#7dffb0' : TOWERS[t.type].color;
          c.beginPath(); c.arc(t.x, t.y, 44, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.005, frac)); c.stroke();
        }
        c.restore();
      }
    }
  }

  drawTargetLines(c, game, view, time) {
    const T = game.towers, byId = this.enemyById;
    const G = this._tlg || (this._tlg = new Map());
    G.clear();
    c.save(); c.lineCap = 'round';
    c.setLineDash([5, 6]); c.lineDashOffset = -time * 26;
    const rp = 5 + Math.sin(time * 8) * 0.8;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (!t.target || t.disabledT > 0 || t.type === 'urchin' || t.type === 'clam' || t.type === 'lantern') continue;
      const sel = view.selected === t || view.hoverTower === t;
      const hot = t.state === 'active' && game.t - t.lastShot < Math.max(0.45, (t.s.cd || 1) * 1.05);
      if (!hot && !sel) continue;
      const e = byId.get(t.target);
      if (!e) continue;
      const col = TOWERS[t.type].color;
      if (sel) {
        c.strokeStyle = rgba(col, 0.85); c.lineWidth = 2;
        line(c, t.x, t.y, e._ix, e._iy); c.stroke();
        c.setLineDash([]); c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1.4; circ(c, e._ix, e._iy, e._vr + rp); c.stroke();
        c.setLineDash([5, 6]);
      } else { let g = G.get(col); if (!g) G.set(col, (g = [])); g.push(t.x, t.y, e._ix, e._iy, e._vr + rp); }
    }
    G.forEach((g, col) => {
      c.strokeStyle = rgba(col, 0.34); c.lineWidth = 1.2; c.beginPath();
      for (let i = 0; i < g.length; i += 5) { c.moveTo(g[i], g[i + 1]); c.lineTo(g[i + 2], g[i + 3]); }
      c.stroke();
      c.setLineDash([]); c.strokeStyle = rgba(col, 0.4); c.beginPath();
      for (let i = 0; i < g.length; i += 5) { c.moveTo(g[i + 2] + g[i + 4], g[i + 3]); c.arc(g[i + 2], g[i + 3], g[i + 4], 0, TAU); }
      c.stroke(); c.setLineDash([5, 6]);
    });
    c.restore();
  }

  drawRanges(c, game, view, time) {
    const T = game.towers;
    c.save();
    if (view.showRanges) {
      for (let i = 0; i < T.length; i++) {
        const t = T[i]; if (t === view.selected) continue;
        const col = TOWERS[t.type].color;
        c.strokeStyle = rgba(col, 0.3); c.lineWidth = 1.4; c.setLineDash([6, 6]); circ(c, t.x, t.y, t.range); c.stroke(); c.setLineDash([]);
        drawDisc(c, col, t.x, t.y, t.range, 0.025);
      }
    }
    const ring = (t, a, fill, w) => {
      const col = TOWERS[t.type].color;
      drawDisc(c, col, t.x, t.y, t.range, fill);
      c.strokeStyle = rgba(col, a); c.lineWidth = w; circ(c, t.x, t.y, t.range); c.stroke();
    };
    const ht = view.hoverTower;
    if (ht && ht !== view.selected && game.towers.includes(ht)) ring(ht, 0.6, 0.06, 2);
    const st = view.selected;
    if (st && !st.dead && game.towers.includes(st)) {
      ring(st, 0.9, 0.09, 2.6);
      // upgraded-range preview
      const sig = st.ups.join();
      if (st._upSig !== sig) {
        st._upSig = sig; st._upR = [];
        try { for (const u of game.upgradeInfo(st)) { const r = computeStats(st.type, st.ups.concat(u.code)).range; if (Math.abs(r - st.s.range) > 1) st._upR.push([r, u.code]); } } catch (e) { /* ignore */ }
      }
      for (const [r] of st._upR) {
        c.strokeStyle = rgba('#ffffff', 0.4); c.lineWidth = 1.6; c.setLineDash([3, 7]); c.lineDashOffset = time * 6;
        circ(c, st.x, st.y, r * (st.bRange || 1)); c.stroke(); c.setLineDash([]);
      }
      if (st.type === 'urchin' && st.s.volley) { c.strokeStyle = rgba(TOWERS.urchin.color, 0.3); c.lineWidth = 1.4; c.setLineDash([4, 6]); circ(c, st.x, st.y, st.s.volleyRange * (st.bRange || 1)); c.stroke(); c.setLineDash([]); }
    }
    c.restore();
  }

  drawPlacementGhost(c, game, view, time) {
    const pl = view.placing, hs = view.hoverSpot;
    if (!pl || !TOWERS[pl] || hs < 0 || hs >= MAP.spots.length) return;
    const sp = MAP.spots[hs];
    const free = !game.spotTower[hs];
    const def = TOWERS[pl];
    const range = computeStats(pl, []).range;
    const afford = game.gold + 1e-9 >= def.cost;
    const col = free ? (afford ? '#5dff9a' : '#ffb13a') : '#ff5a5a';
    c.save();
    drawDisc(c, def.color, sp.x, sp.y, range, 0.08);
    c.strokeStyle = rgba(col, 0.85); c.lineWidth = 2.4; c.setLineDash([10, 6]); c.lineDashOffset = -time * 20; circ(c, sp.x, sp.y, range); c.stroke(); c.setLineDash([]);
    const g = this._ghost; g.type = pl; g.x = sp.x; g.y = sp.y; g.uid = 99;
    const S = this._S; S.time = time * TW_W0; S.aim = time * 0.9; S.recoil = 0; S.income = 0; S.pop = 1;
    c.globalAlpha = free ? 0.7 : 0.3;
    drawTowerSprite(c, g, S);
    c.globalAlpha = 1;
    if (!free) { c.strokeStyle = '#ff5a5a'; c.lineWidth = 4; line(c, sp.x - 14, sp.y - 14, sp.x + 14, sp.y + 14); c.stroke(); line(c, sp.x + 14, sp.y - 14, sp.x - 14, sp.y + 14); c.stroke(); }
    c.restore();
  }

  drawFocus(c, view, time) {
    const e = view.focusEnemy;
    if (!e || e.dead || e._ix === undefined) return;
    c.save();
    const r = (e._vr || e.r) + 10 + Math.sin(time * 6) * 2;
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.4; c.setLineDash([8, 6]); c.lineDashOffset = -time * 30; circ(c, e._ix, e._iy - (e.air ? AIR_LIFT : 0), r); c.stroke(); c.setLineDash([]);
    c.restore();
  }

  // ====================================================================================== enemies
  drawEnemy(c, e, time, view) {
    let x = e._ix, y = e._iy;
    if (e.air) y -= AIR_LIFT + Math.sin(time * 2.4 + e.id) * 3;
    let variant = 0, alpha = 1;
    if (e.type === 'bead') variant = e.id & 3;
    else if (e.def.camo) {
      if (e.revealT > 0) { variant = 1; alpha = e.revealT < 0.3 ? 0.55 + 0.4 * (e.revealT / 0.3) : 0.95; }
      else alpha = 0.55 + 0.15 * Math.sin(time * 4 + e.id);
    }
    const at = enemyAtlas(e.def, variant);
    const fi = (((time / LOOP + e.id * 0.618034) % 1) * at.nF) | 0;
    if (e.stunT > 0) x += Math.sin(time * 40) * 1.2;
    const k = this._bk, tx = this._btx, ty = this._bty;
    if (e.slowT > 0 || e.dazzleT > 0 || e.venomT > 0) {
      c.setTransform(k, 0, 0, k, tx + x * k, ty + y * k);
      c.globalCompositeOperation = 'lighter';
      if (e.slowT > 0) drawDisc(c, '#4aa8ff', 0, 0, e._vr * 1.7, 0.4);
      if (e.venomT > 0) drawDisc(c, '#7dff3a', 0, 0, e._vr * 1.5, 0.28);
      if (e.dazzleT > 0) drawDisc(c, '#ffe05a', 0, 0, e._vr * 1.6, 0.3);
      c.globalCompositeOperation = 'source-over';
    }
    let ca = k, sa = 0;
    if (at.meta.orient) { const r = e._ra; ca = Math.cos(r) * k; sa = Math.sin(r) * k; }
    else if (at.meta.spin) { const r = time * at.meta.spin + e.id; ca = Math.cos(r) * k; sa = Math.sin(r) * k; }
    c.setTransform(ca, sa, -sa, ca, tx + x * k, ty + y * k);
    if (alpha < 1) c.globalAlpha = alpha;
    c.drawImage(at.cv, (fi % at.cols) * at.cp, ((fi / at.cols) | 0) * at.cp, at.cp, at.cp, -at.half, -at.half, at.cl, at.cl);
    if (alpha < 1) c.globalAlpha = 1;
    if (e._fl > 0 || e.flash > 0) { e._dx = x; e._dy = y; this._flashList.push(e); }
  }

  statusIcon(c, kind, x, y, e, time) {
    c.save(); c.translate(x, y);
    circ(c, 0, 0, 5.6); c.fillStyle = 'rgba(4,16,30,0.82)'; c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 1.3;
    switch (kind) {
      case 'slow': c.strokeStyle = '#7fd0ff'; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; line(c, Math.cos(a) * 3.6, Math.sin(a) * 3.6, -Math.cos(a) * 3.6, -Math.sin(a) * 3.6); c.stroke(); } break;
      case 'stun': star(c, 0, 0, 4, 1.8, 5, time * 2); c.fillStyle = '#ffe85a'; c.fill(); break;
      case 'mark': c.strokeStyle = '#ff4a4a'; circ(c, 0, 0, 2.6); c.stroke(); line(c, 0, -5, 0, -3); c.stroke(); line(c, 0, 5, 0, 3); c.stroke(); line(c, -5, 0, -3, 0); c.stroke(); line(c, 5, 0, 3, 0); c.stroke(); break;
      case 'venom': c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(3.8, 0.5, 0, 3.6); c.quadraticCurveTo(-3.8, 0.5, 0, -4); c.fillStyle = '#8dff4a'; c.fill(); break;
      case 'wet': c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(3.8, 0.5, 0, 3.6); c.quadraticCurveTo(-3.8, 0.5, 0, -4); c.fillStyle = '#5ad8ff'; c.fill(); break;
      case 'dazzle': circ(c, 0, 0, 1.9); c.fillStyle = '#ffe05a'; c.fill(); c.strokeStyle = '#ffe05a'; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; line(c, Math.cos(a) * 2.8, Math.sin(a) * 2.8, Math.cos(a) * 4.6, Math.sin(a) * 4.6); c.stroke(); } break;
      case 'shred': c.beginPath(); c.moveTo(-3.6, -3.6); c.lineTo(3.6, -3.6); c.lineTo(3.2, 1); c.lineTo(0, 4.4); c.lineTo(-3.2, 1); c.closePath(); c.fillStyle = '#9aa6b2'; c.fill(); c.strokeStyle = '#ff6a3a'; c.beginPath(); c.moveTo(0, -3.6); c.lineTo(-1.4, -0.5); c.lineTo(1.2, 1); c.lineTo(0, 4); c.stroke(); break;
      case 'reveal': c.strokeStyle = '#e8ffff'; c.beginPath(); c.ellipse(0, 0, 4.4, 2.6, 0, 0, TAU); c.stroke(); circ(c, 0, 0, 1.3); c.fillStyle = '#e8ffff'; c.fill(); break;
    }
    c.restore();
  }

  buildIcons() {
    const IC = {}, RES = 3;
    const mk = (w, h, f) => { const cv = mkCanvas(w * RES, h * RES), x = cv.getContext('2d'); x.scale(RES, RES); x.translate(w / 2, h / 2); f(x); return cv; };
    for (const k of ['slow', 'stun', 'mark', 'venom', 'wet', 'dazzle', 'shred', 'reveal']) IC[k] = mk(14, 14, (x) => this.statusIcon(x, k, 0, 0, null, 0.5));
    IC.star = mk(12, 12, (x) => { star(x, 0, 0, 5, 2.2, 5, -Math.PI / 2); x.fillStyle = '#ffe85a'; x.fill(); x.lineWidth = 1; x.strokeStyle = '#7a5a00'; x.stroke(); });
    IC.drip = mk(8, 10, (x) => { x.beginPath(); x.moveTo(0, -4); x.quadraticCurveTo(3, 1, 0, 3.6); x.quadraticCurveTo(-3, 1, 0, -4); x.fillStyle = '#8dff4a'; x.fill(); });
    IC.drop = mk(8, 10, (x) => { x.beginPath(); x.moveTo(0, -4); x.quadraticCurveTo(3, 1, 0, 3.6); x.quadraticCurveTo(-3, 1, 0, -4); x.fillStyle = '#7fe0ff'; x.fill(); });
    IC.reticle = mk(64, 64, (x) => { x.strokeStyle = 'rgba(255,58,58,0.95)'; x.lineWidth = 3.2; x.lineCap = 'round'; circ(x, 0, 0, 22); x.stroke(); for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); line(x, 18, 0, 30, 0); x.stroke(); } });
    IC.chev = mk(30, 30, (x) => { x.lineCap = 'round'; x.lineJoin = 'round'; for (let k = 0; k < 2; k++) { x.beginPath(); x.moveTo(-9, -8 + k * 9); x.lineTo(0, 1 + k * 9); x.lineTo(9, -8 + k * 9); x.strokeStyle = '#2a0000'; x.lineWidth = 7; x.stroke(); x.strokeStyle = k ? '#ff8a8a' : '#ff3a3a'; x.lineWidth = 3.6; x.stroke(); } });
    IC.armor = {};
    IC.shield = (n, broken) => {
      const key = n + (broken ? 'b' : '');
      if (IC.armor[key]) return IC.armor[key];
      return (IC.armor[key] = mk(18, 20, (x) => { x.beginPath(); x.moveTo(-7, -8); x.lineTo(7, -8); x.lineTo(6.2, 1); x.lineTo(0, 9); x.lineTo(-6.2, 1); x.closePath(); fs(x, broken ? '#5a6672' : '#aebdcb', 1.6); text(x, String(n), 0, -0.5, 10, '#06121e', 1, 'rgba(0,0,0,0)', 'bold'); }));
    };
    return IC;
  }

  drawEnemyOverlays(c, grounds, airs, game, view, time) {
    const IC = this.icons || (this.icons = this.buildIcons());
    const icons = this._icons || (this._icons = []);
    const bars = this._bars || (this._bars = []);
    bars.length = 0;
    const crowd = grounds.length + airs.length > 36;   // LOD: with many enemies keep only the icons that carry information
    const draw = (e) => {
      const x = e._ix, lift = e.air ? AIR_LIFT + 3 : 0, y = e._iy - lift;
      const bobY = e.air ? Math.sin(time * 2.4 + e.id) * 3 : 0;
      const vr = e._vr, top = y - vr - bobY;
      const damaged = e.hp < e.maxHp - 0.5;
      const boss = !!e.def.boss;
      if (e.stunT > 0) {
        const ns = crowd ? 2 : 3;
        for (let k = 0; k < ns; k++) { const a = time * 5 + (k / ns) * TAU; c.drawImage(IC.star, x + Math.cos(a) * (vr * 0.8 + 3) - 6, top + 2 + Math.sin(a) * 3 - 6, 12, 12); }
      }
      if (e.markT > 0) {
        { const kk = this._bk, ra = time * 2, ca = Math.cos(ra) * kk, sa = Math.sin(ra) * kk, s = vr + 9; c.setTransform(ca, sa, -sa, ca, this._btx + x * kk, this._bty + (e._iy - lift * 0.6) * kk); c.drawImage(IC.reticle, -s, -s, s * 2, s * 2); c.setTransform(kk, 0, 0, kk, this._btx, this._bty); }
      }
      if (e.venomT > 0) {
        const nk = crowd ? 1 : 3;
        for (let k = 0; k < nk; k++) { const ph = (time * 1.5 + k / 3 + e.id * 0.13) % 1; c.globalAlpha = 1 - ph; c.drawImage(IC.drip, x + (k - 1) * vr * 0.5 - 4, e._iy + vr * 0.2 + ph * 14 - 5, 8, 10); }
        c.globalAlpha = 1;
      }
      if (e.wetT > 0) {
        const nk = crowd ? 2 : 4;
        for (let k = 0; k < nk; k++) { const a = time * 1.2 + k * (crowd ? 3.14 : 1.57) + e.id; c.drawImage(IC.drop, x + Math.cos(a) * (vr + 3) - 3, e._iy - lift * 0.5 + Math.sin(a) * (vr + 3) * 0.7 - 4, 6, 8); }
      }
      if (e.def.camo && e.revealT > 0) { c.strokeStyle = rgba('#e8ffff', 0.55); c.lineWidth = 1.4; c.setLineDash([3, 4]); circ(c, x, e._iy - lift * 0.6, vr + 5); c.stroke(); c.setLineDash([]); }
      // leak danger marker
      if (e._fr > LEAK_FRAC) {
        const pul = 0.5 + 0.5 * Math.sin(time * 9 + e.id);
        const my = top - 20 - (damaged || boss ? 10 : 0) + Math.sin(time * 9) * 2;
        c.globalAlpha = 0.6 + 0.4 * pul; c.drawImage(IC.chev, x - 15, my - 15, 30, 30); c.globalAlpha = 1;
      }
      // HP bar (batched below) + status icons
      icons.length = 0;
      if (e.stunT > 0) icons.push('stun'); if (e.markT > 0) icons.push('mark'); if (e.shredT > 0) icons.push('shred'); if (e.def.camo && e.revealT > 0) icons.push('reveal');
      if (!crowd) { if (e.slowT > 0) icons.push('slow'); if (e.venomT > 0) icons.push('venom'); if (e.wetT > 0) icons.push('wet'); if (e.dazzleT > 0) icons.push('dazzle'); }
      if (icons.length > 3) icons.length = 3;
      const n = icons.length;
      if ((damaged && !(crowd && e.type === 'bead')) || boss || view.focusEnemy === e) {
        const w = clamp(vr * 2.3, 24, boss ? 84 : 56), h = boss ? 6.5 : 4.4;
        const bx = x - w / 2, by = top - 9;
        const f = clamp(e.hp / e.maxHp, 0, 1);
        bars.push(bx, by, w, h, f);
        if (e.def.armor >= 3) {
          const sh = Math.max(0, Math.round(e.def.armor - (e.shredT > 0 ? e.shred : 0)));
          c.drawImage(IC.shield(sh, sh <= 0), bx - 15, by + h / 2 - 9, 13, 14.4);
        }
        for (let k = 0; k < n; k++) c.drawImage(IC[icons[k]], x + (k - (n - 1) / 2) * 12.5 - 7, by + h + 2, 14, 14);
      } else if (n) {
        for (let k = 0; k < n; k++) c.drawImage(IC[icons[k]], x + (k - (n - 1) / 2) * 12.5 - 7, top - 11, 14, 14);
      }
    };
    for (let i = 0; i < grounds.length; i++) draw(grounds[i]);
    for (let i = 0; i < airs.length; i++) draw(airs[i]);
    // batched HP bars: 1 path per colour
    const nb = bars.length;
    if (nb) {
      c.fillStyle = 'rgba(3,12,22,0.85)'; c.beginPath();
      for (let i = 0; i < nb; i += 5) c.rect(bars[i] - 1.5, bars[i + 1] - 1.5, bars[i + 2] + 3, bars[i + 3] + 3);
      c.fill();
      const cols = ['#5be37d', '#ffd24a', '#ff4a4a'];
      for (let ci = 0; ci < 3; ci++) {
        c.fillStyle = cols[ci]; c.beginPath(); let any = false;
        for (let i = 0; i < nb; i += 5) { const f = bars[i + 4], cc = f > 0.6 ? 0 : f > 0.3 ? 1 : 2; if (cc !== ci) continue; c.rect(bars[i], bars[i + 1], Math.max(1.5, bars[i + 2] * f), bars[i + 3]); any = true; }
        if (any) c.fill();
      }
      if (!crowd) {
        c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath();
        for (let i = 0; i < nb; i += 5) c.rect(bars[i], bars[i + 1], bars[i + 2] * bars[i + 4], bars[i + 3] * 0.38);
        c.fill();
      }
    }
  }

  drawBossBars(c, game, E, time) {
    let n = 0;
    const W = 620, x0 = MAP.w / 2 - W / 2;
    for (let i = 0; i < E.length && n < 3; i++) {
      const e = E[i];
      if (e.dead || !e.def.boss) continue;
      const y = 12 + n * 38, f = clamp(e.hp / e.maxHp, 0, 1), h = n ? 11 : 15;
      c.save();
      c.fillStyle = 'rgba(3,12,24,0.72)'; c.beginPath(); c.roundRect(x0 - 8, y - 4, W + 16, h + 22, 9); c.fill();
      c.strokeStyle = rgba('#ff5a5a', 0.5 + 0.2 * Math.sin(time * 4)); c.lineWidth = 1.6; c.stroke();
      c.fillStyle = 'rgba(40,10,20,0.9)'; c.beginPath(); c.roundRect(x0, y + 15, W, h, 5); c.fill();
      const gr = c.createLinearGradient(x0, 0, x0 + W, 0); gr.addColorStop(0, '#ff3a4a'); gr.addColorStop(1, '#ff8a4a');
      c.fillStyle = gr; c.beginPath(); c.roundRect(x0, y + 15, Math.max(4, W * f), h, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x0 + 2, y + 16, Math.max(0, W * f - 4), h * 0.35);
      if (e._hurtBar === undefined) e._hurtBar = f;
      e._hurtBar = Math.max(f, e._hurtBar - 0.02);
      if (e._hurtBar > f) { c.fillStyle = 'rgba(255,230,160,0.6)'; c.fillRect(x0 + W * f, y + 15, W * (e._hurtBar - f), h); }
      c.restore();
      text(c, e.def.name.toUpperCase(), x0 + 10, y + 7, 13, '#ffd8d8', 1, '#2a0008', 'bold', 'left');
      text(c, Math.ceil(e.hp) + ' / ' + Math.ceil(e.maxHp), x0 + W - 10, y + 7, 12, '#ffffff', 0.9, '#2a0008', 'bold', 'right');
      const sh = Math.max(0, e.def.armor - (e.shredT > 0 ? e.shred : 0));
      text(c, 'ARMOR ' + Math.round(sh), x0 + W / 2, y + 7, 11, '#c8d6e4', 0.9, '#2a0008', 'bold', 'center');
      n++;
    }
  }
}

// local star path (kept here to avoid importing name clash)
function star(c, x, y, ro, ri, n, rot = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i & 1 ? ri : ro, a = rot + (i * Math.PI) / n; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
  c.closePath();
}
