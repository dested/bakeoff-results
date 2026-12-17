// Ties a Sim to a person: time, input, choices.
import { Sim, Script, play, runGame, type Order, type Tower, type Enemy, type Ev } from './sim/sim';
import { TICK, NIGHT, NIGHTS, TOWER, TOWERS, SPOTS, ENEMY, rangeOf } from './sim/data';
import type { TowerKind } from './sim/kinds';
import { View } from './render/view';
import type { JarView } from './render/jars';
import { Hud } from './ui/hud';
import { Sound, type Sfx, type SfxOpts } from './audio/index';

const store = { get(k: string) { try { return localStorage.getItem('cellar.' + k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem('cellar.' + k, v); } catch { /* private window */ } } };

export class Game {
  sim = new Sim(1, true); view: View; hud: Hud; sound = new Sound(); speed = 1; paused = false; picked: TowerKind | null = null; chosen: Tower | null = null; hoverBug: Enemy | null = null; started = false; auto = false; autoT = 0; muted = false; private acc = 0; private last = 0; private mx = -1; private my = -1; private musicT = 0; private over = false; private helpPaused = false; checkpoint: { seed: number; log: Order[] } | null = null; script: Script | null = null; onFrame: ((dt: number) => void) | null = null; watch: (() => void) | null = null; endT = 0; film = false; watching = false; spotLock = -1; zoom = 0; private zoomAt = { x: 11, z: 6.15 };
  constructor(el: HTMLElement, q: 'high' | 'low') {
    this.view = new View(el, q); this.hud = new Hud(this); this.view.setSim(this.sim); this.view.sound = (n, o) => this.sound.play(n, o); this.view.onEvent = e => this.event(e);
  }
  sfx(n: Sfx, o?: SfxOpts) { this.sound.play(n, o); }

  // ─────────────── running
  showTitle() { document.body.classList.add('title'); this.view.scouts = true; const c = this.view.cam; c.pos.set(15.4, 6.2, 14.2); c.at.set(19.2, 0.7, 4.9); c.fov = 30; c.ap = 0.75; const n = this.view.camNow; n.pos.set(13.5, 6.8, 15.4); n.at.copy(c.at); this.hud.title(this.best, this.saved()?.night || 0); }
  private leaveTitle() { this.onFrame = null; this.watching = false; this.script = null; this.auto = false; document.body.classList.remove('title'); this.view.scouts = false; this.zoom = 0; this.frameCam(); }
  begin(seed = 1) { this.leaveTitle(); this.load(new Sim(seed, true)); this.hud.close(); this.started = true; this.over = false; this.sound.start(); this.hud.banner('Night 1 is coming', 'Pick a jar, put it by the flour, then start the night.', 5); }
  private load(s: Sim) { this.sim = s; this.view.setSim(s); this.picked = null; this.chosen = null; this.paused = false; this.acc = 0; this.over = false; this.endT = 0; this.hud.clearLeaks(); this.syncHover(); }
  /** swap in another running sim (film and replays) */
  take(s: Sim, jars: Map<number, JarView>) { if (!this.film) this.leaveTitle(); this.sim = s; this.view.setSim(s, jars); this.picked = null; this.chosen = null; this.spotLock = -1; this.paused = false; this.acc = 0; this.over = false; this.endT = 0; this.started = true; this.hud.clearLeaks(); this.hud.close(); }
  /** replay a saved log up to the start of its last night */
  rebuild(seed: number, log: Order[], night: number): Sim { const s = new Sim(seed, false), sc = new Script(log); for (let g = 0; g < 4e6; g++) { sc.pump(s); if (s.phase === 'won' || s.phase === 'lost') break; if (s.phase === 'build') { if (s.night + 1 >= night) break; s.startNight(); } else s.step(); } s.record = true; s.undoStack.length = 0; s.undoLog.length = 0; s.leaks.length = 0; return s; }
  retryNight() { const c = this.checkpoint; if (!c) return; const n = this.sim.night; this.load(this.rebuild(c.seed, c.log.filter(o => o.wave < n || (o.wave === n && o.t === undefined)), n)); this.hud.close(); this.started = true; }
  saved(): { seed: number; log: Order[]; night: number } | null { try { const v = JSON.parse(store.get('run') || 'null'); return v && Array.isArray(v.log) && v.night > 1 ? v : null; } catch { return null; } }
  resume() { const v = this.saved(); if (!v) return this.begin(); this.sound.start(); this.leaveTitle(); this.load(this.rebuild(v.seed, v.log, v.night)); this.checkpoint = v; this.hud.close(); this.started = true; }
  get best() { return Number(store.get('best')) || 0; }

  space() { if (!this.started || this.over) return; if (this.hud.open) return; if (this.sim.phase === 'build') { if (this.watching) this.paused = !this.paused; else this.startNight(); } else this.togglePause(); }
  startNight() { if (this.sim.phase !== 'build') return; this.checkpoint = { seed: this.sim.seed, log: [...this.sim.log] }; if (this.sim.night > 0) store.set('run', JSON.stringify({ seed: this.sim.seed, log: this.sim.log, night: this.sim.night + 1 })); this.paused = false; this.autoT = 0; this.hud.clearLeaks(); this.sim.startNight(); const n = NIGHT[this.sim.night - 1]; this.hud.banner(`Night ${this.sim.night}`, n.name, 2.2); this.sfx('wave_start'); if (n.g.some(g => ENEMY[g[0]].boss)) this.sfx('boss'); }
  togglePause(on = !this.paused) { if (this.sim.phase !== 'wave') return; this.paused = on; this.sfx(on ? 'pause' : 'resume'); this.sound.setPaused(on); }
  setSpeed(v: number) { this.speed = v; this.sound.setSpeed(v); this.sfx('speed'); if (this.paused) this.togglePause(false); }
  toggleAuto() { this.auto = !this.auto; this.autoT = this.auto && this.sim.phase === 'build' && this.sim.night > 0 ? 5 : 0; this.sfx('select'); }
  mute(m = !this.muted) { this.muted = m; this.sound.mute(m); const b = document.querySelector('#ctl [data-a=mute]'); if (b) { b.classList.toggle('on', m); } }
  help() { this.helpPaused = this.sim.phase === 'wave' && !this.paused; if (this.helpPaused) this.togglePause(true); this.hud.help(); }
  closeHelp() { this.hud.close(); if (!this.started) this.showTitle(); else if (this.over) this.hud.end(this.sim.phase === 'won'); else if (this.helpPaused) this.togglePause(false); }

  // ─────────────── choices
  pick(k: TowerKind | null) { if (!this.started || this.over) return; this.picked = k; this.chosen = null; if (k) this.sfx('select'); this.hud.tip(k); this.syncHover(); }
  cancel() { this.picked = null; this.chosen = null; this.hud.tip(null); this.syncHover(); }
  choose(t: Tower | null) { this.chosen = t; this.picked = null; this.hud.tip(null); if (t) this.sfx('select'); this.syncHover(); }
  private deny(id = 'sugar') { this.sfx('deny'); if (id === 'sugar') this.hud.bump('sugar', 'no'); }
  clickSpot(i: number, keep: boolean) {
    const s = this.sim; if (!this.started || this.over) return; if (i < 0) { if (!keep) this.cancel(); return; } const t = s.at[i]; if (t) { this.choose(this.chosen === t ? null : t); return; } if (!this.picked) { this.chosen = null; this.syncHover(); return; }
    const p = SPOTS[i], no = s.build(this.picked, p.x, p.y); if (no) { this.deny(); return; } if (!keep) { this.picked = null; this.hud.tip(null); } this.flush(); this.syncHover();
  }
  upgrade(p: 'a' | 'b') { const t = this.chosen; if (!t) return; const no = this.sim.upgrade(t.x, t.y, p); if (no) { this.deny(no === 'poor' ? 'sugar' : ''); return; } this.flush(); }
  sell() { const t = this.chosen; if (!t) return; this.sim.sell(t.x, t.y); this.chosen = null; this.flush(); this.syncHover(); }
  cycleAim() { const t = this.chosen; if (!t) return; const a = ['first', 'strong', 'last'] as const; this.sim.setAim(t.x, t.y, a[(a.indexOf(t.aim) + 1) % 3]); this.sfx('select'); }
  undo() { const w = this.sim.undo(); if (!w) { this.deny(''); return; } this.sfx('undo'); if (this.chosen && !this.sim.towers.includes(this.chosen)) this.chosen = null; this.syncHover(); }
  private flush() { this.view.consume(); }
  private syncHover() { const h = this.view.hover; h.kind = this.picked; h.tower = this.chosen; h.ok = !this.picked || this.sim.sugar >= TOWER[this.picked].cost; h.spot = this.spotLock >= 0 ? this.spotLock : this.mx < 0 || this.film ? -1 : this.view.spotAt(this.mx, this.my); if (!this.picked && h.spot >= 0 && !this.sim.at[h.spot]) h.spot = -1; }

  private event(e: Ev) {
    if (e.e === 'leak') { if (!this.film) this.hud.leak(e.leak); this.hud.bump('lives'); }
    else if (e.e === 'dawn') { this.sfx('wave_clear'); if (!this.film) this.hud.banner(e.leaks ? `Night ${e.night} is over` : `Night ${e.night}: nothing got in`, e.night === 11 ? 'Something is scratching behind the back wall.' : `${e.bonus} sugar for the morning.`, 3); if (this.auto) this.autoT = 6; store.set('best', String(Math.max(this.best, e.night + 1))); if (this.sim.night > 0 && !this.film) store.set('run', JSON.stringify({ seed: this.sim.seed, log: this.sim.log, night: this.sim.night + 1 })); }
    else if (e.e === 'spawn' && (e.kind === 'mouse' || e.kind === 'rat')) this.sfx('boss');
    else if (e.e === 'won') { this.sfx('win'); store.set('best', '31'); store.set('run', ''); this.endT = 3.2; this.over = true; } else if (e.e === 'lost') { this.sfx('lose'); this.endT = 2.4; this.over = true; } if (this.over) { this.picked = null; this.chosen = null; }
  }

  // ─────────────── input
  bind(el: HTMLElement) {
    el.addEventListener('pointermove', e => { this.mx = e.clientX; this.my = e.clientY; this.view.mouse.x = e.clientX / innerWidth * 2 - 1; this.view.mouse.y = e.clientY / innerHeight * 2 - 1; this.syncHover(); el.style.cursor = this.view.hover.spot >= 0 ? 'pointer' : 'default'; }); el.addEventListener('pointerleave', () => { this.mx = -1; this.syncHover(); });
    el.addEventListener('pointerdown', e => { this.sound.start(); if (e.button === 2) { this.cancel(); return; } this.mx = e.clientX; this.my = e.clientY; this.clickSpot(this.view.spotAt(e.clientX, e.clientY), e.shiftKey); }); el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); } return; } const k = e.key.toLowerCase(); if (e.repeat && k !== 'z') return; this.sound.start();
      if (k === ' ') { e.preventDefault(); (document.activeElement as HTMLElement)?.blur?.(); if (this.hud.open && !this.started) this.begin(); else this.space(); return; } if (k === 'u') { document.body.classList.toggle('close'); return; } if (k === 'h' || k === '?') { if (document.getElementById('help')) this.closeHelp(); else if (!this.over) this.help(); return; } if (k === 'escape') { if (this.hud.open) { if (this.started || document.getElementById('help')) this.closeHelp(); } else this.cancel(); return; } if (k === 'm') return this.mute(); if (!this.started || this.hud.open) return;
      const t = TOWERS.find(t => t.key === k); if (t) return this.pick(this.picked === t.id ? null : t.id); if (k === 'f') return this.setSpeed(this.speed === 1 ? 2 : this.speed === 2 ? 4 : 1); if (k === 'p') return this.togglePause(); if (k === 'q' || k === 'e') return this.upgrade(k === 'q' ? 'a' : 'b'); if (k === 'x' || k === 'delete') return this.sell(); if (k === 't') return this.cycleAim(); if (k === 'z') return this.undo(); if (k === 'a') return this.toggleAuto();
      if (k === 'tab') { e.preventDefault(); const q = this.sim.towers; if (q.length) this.choose(q[((this.chosen ? q.indexOf(this.chosen) : -1) + (e.shiftKey ? q.length - 1 : 1) + q.length) % q.length]); }
    });
    el.addEventListener('wheel', e => { e.preventDefault(); if (this.film || !this.started) return; const z0 = this.zoom; this.zoom = Math.max(0, Math.min(1, this.zoom - e.deltaY * 0.0012)); const p = this.view.table(e.clientX, e.clientY); if (p && this.zoom > z0) { const k = 0.45; this.zoomAt.x += (Math.max(1, Math.min(22, p.x)) - this.zoomAt.x) * k; this.zoomAt.z += (Math.max(0.5, Math.min(11.5, p.z)) - this.zoomAt.z) * k; } this.frameCam(); }, { passive: false });
    addEventListener('resize', () => { if (this.started) this.frameCam(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.started && !this.film && this.sim.phase === 'wave' && !this.paused) this.togglePause(true); });
  }

  private frameCam() { const z = this.zoom, c = this.view.cam; if (z < 0.01) { this.zoomAt.x = 11; this.zoomAt.z = 6.15; } const k = Math.min(1, z * 1.6); c.at.set(11 + (this.zoomAt.x - 11) * k, 0, 6.15 + (this.zoomAt.z - 6.15) * k); const d = (1 - 0.68 * z) * Math.max(1, 1.74 / (innerWidth / innerHeight)); c.pos.set(c.at.x, 24.6 * d * (1 - 0.22 * z), c.at.z + 15.75 * d * (1 + 0.12 * z)); c.ap = z > 0.25 ? (z - 0.25) * 0.6 : 0; }

  // ─────────────── the loop
  run() { this.last = performance.now(); const f = (t: number) => { requestAnimationFrame(f); const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)); this.last = t; this.tick(dt); }; requestAnimationFrame(f); }
  tick(dt: number) {
    this.onFrame?.(dt); const s = this.sim; let running = s.phase === 'wave' && !this.paused && (!this.hud.open || this.film);
    if (this.auto && this.autoT > 0 && s.phase === 'build' && !this.hud.open) { this.autoT -= dt; if (this.autoT <= 0) this.startNight(); }
    if (running) { this.acc += dt * this.speed; let n = 0; const cap = Math.max(8, Math.ceil(this.speed * 4)); while (this.acc >= TICK && n++ < cap && s.phase === 'wave') { this.view.remember(); if (this.script) this.script.pump(s); s.step(); this.acc -= TICK; } if (this.acc > TICK) this.acc = 0; }
    this.view.speed = this.speed; this.view.consume(); if (this.picked || this.mx >= 0 || this.film || this.watching) this.syncHover(); this.hoverBug = this.mx >= 0 && !this.picked && this.view.hover.spot < 0 ? this.view.enemyAt(this.mx, this.my) : null; if (this.chosen && !s.towers.includes(this.chosen)) this.chosen = null;
    this.view.frame(dt, Math.min(1, this.acc / TICK), running); this.hud.frame(dt);
    if (this.endT > 0 && !this.film) { this.endT -= dt; if (this.endT <= 0) { this.hud.end(s.phase === 'won'); store.set('run', ''); } }
    this.musicT -= dt; if (this.musicT <= 0) { this.musicT = 0.12; let d = 0; for (const e of s.enemies) if (!e.gone) d += e.def.bite * Math.max(0.15, 1 - e.rem / 40) * (e.hp / e.maxHp); const boss = s.enemies.some(e => e.def.boss); this.sound.music({ phase: !this.started ? 'title' : s.phase === 'won' ? 'won' : s.phase === 'lost' ? 'lost' : s.phase === 'build' ? 'build' : boss ? 'boss' : 'wave', intensity: Math.min(1, d / 30 + s.night / 60 + (1 - s.lives / 20) * 0.25), night: Math.max(1, s.night) }); }
  }
}

export const api = { play: (seed: number, orders: Order[]) => play(seed, orders), towers: TOWERS.map(t => ({ id: t.id, cost: t.cost, name: t.name, upgrades: (['a', 'b'] as const).flatMap(p => t[p].map((u, i) => ({ id: u.id, path: p, level: i + 2, cost: u.cost, name: u.name, text: u.text }))) })), spots: SPOTS.map(s => ({ x: s.x, y: s.y })), enemies: Object.values(ENEMY).map(e => ({ ...e })), nights: NIGHT.map((n, i) => ({ wave: i + 1, name: n.name, groups: n.g.map(g => ({ kind: g[0], count: g[1], gap: g[2], at: g[3], route: ENEMY[g[0]].air ? 'air' : g[4] ? 'crack' : 'door' })) })), trace(seed: number, orders: Order[]) { const sk: any = {}; const s = runGame(seed, orders); const by: any = {}; for (const l of s.leaks) { const k = `night ${l.night}: ${l.why}`; by[k] = (by[k] || 0) + 1; } return { wave: s.night, lives: s.lives, won: s.phase === 'won', leaks: by, towers: s.towers.map(t => ({ tower: t.kind, branch: t.branch, level: t.level, x: t.x, y: t.y, damage: Math.round(t.dealt), helped: Math.round(t.assist), kills: t.kills, sugar: Math.round(t.earned) })), orders: s.log, sk: undefined }; } };
void rangeOf; void NIGHTS;
