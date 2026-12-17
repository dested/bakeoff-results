// Plays the winning script by itself and points a camera at it.
//   ?film=1   sixty seconds, cut together from the one real game
//   ?watch=1  the same game from start to finish at the normal view
// The game is never faked: every shot is a Sim fed the orders in win.json, run forward to the moment it shows.
import * as THREE from 'three';
import type { Game } from './game';
import { Sim, Script, type Order, type Ev, type Enemy } from './sim/sim';
import { NIGHTS, SPOTS, TOWER, MOTHER, PATHS, STEP } from './sim/data';
import { JarView } from './render/jars';
import { View } from './render/view';
import type { EnemyKind } from './sim/kinds';

type Cam = { pos: THREE.Vector3; at: THREE.Vector3; fov: number; ap: number };
interface Cue { night: number; tick: number /* -1: the build phase before that night */ }
interface Shot { name: string; cue: Cue; dur: number; speed: number; hud: boolean; pace?: number; keep?: boolean /* no cut: the same sim runs on, the camera glides */; cam: (u: number, t: number, d: Director) => Cam; cut?: boolean }
interface Rec { e: Ev; night: number; tick: number }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ease = (u: number) => u * u * (3 - 2 * u);
const WIDE = (): Cam => ({ pos: V(11, 24.6, 21.9), at: V(11, 0, 6.15), fov: 30, ap: 0 });
const mix = (a: Cam, b: Cam, k: number): Cam => ({ pos: a.pos.clone().lerp(b.pos, k), at: a.at.clone().lerp(b.at, k), fov: a.fov + (b.fov - a.fov) * k, ap: a.ap + (b.ap - a.ap) * k });

/** let the script carry out just its next order; false if it has to wait */
function one(sc: Script, s: Sim): boolean { const all = sc.q, i = sc.i; sc.q = all.slice(0, i + 1); sc.pump(s); sc.q = all; return sc.i > i; }

/** feeds a script to a sim the way a person would: shows the choice, then makes it */
export class AutoPlayer {
  script: Script; private wait = 0; private shown = false; pace = 0.42;
  constructor(public g: Game, orders: Order[], script?: Script) { this.script = script ?? new Script(orders); }
  /** build phase; true when there is nothing left to do before the night */
  build(dt: number): boolean {
    const g = this.g, s = g.sim, q = this.script.q; this.wait -= dt; if (this.wait > 0) return false; const o = q[this.script.i]; const ready = o && o.wave <= s.night + 1 && o.t === undefined; const i = ready ? SPOTS.findIndex(p => p.x === o.x && p.y === o.y) : -1;
    if (ready && !this.shown) { const cost = o.action === 'build' ? TOWER[o.tower as 'pepper'].cost : o.action === 'upgrade' && s.at[i] ? s.upgradeCost(s.at[i]!, o.path) : 0; if (cost <= s.sugar) { if (o.action === 'build') { g.picked = o.tower as any; g.chosen = null; } else { g.picked = null; g.chosen = s.at[i]; } g.spotLock = i; this.shown = true; this.wait = this.pace; return false; } }
    const at = this.script.i; if (ready && one(this.script, s)) { this.shown = false; this.wait = this.pace * 0.55; g.picked = null; if (o.action !== 'upgrade') g.chosen = null; g.spotLock = -1; g.view.consume(); return false; } void at;
    g.picked = null; g.chosen = null; g.spotLock = -1; this.shown = false; return true;
  }
}

/** run a sim forward in slices until it reaches a cue */
function* forward(orders: Order[], seed: number, cue: Cue): Generator<void, { sim: Sim; script: Script }> {
  const sim = new Sim(seed, false), script = new Script(orders); let n = 0;
  while (sim.phase !== 'won' && sim.phase !== 'lost') {
    if (sim.phase === 'build' && sim.night + 1 === cue.night && cue.tick < 0) break; if (sim.night === cue.night && sim.phase === 'wave' && sim.waveTick >= cue.tick) break;
    script.pump(sim); if (sim.phase === 'build') sim.startNight(); else sim.step(); if (++n % 60 === 0) yield;
  }
  sim.record = true; sim.ev.length = 0; return { sim, script };
}

export class Director {
  shots: Shot[] = []; private i = -1; private t = 0; private next: { gen: Generator<void, { sim: Sim; script: Script }>; got: { sim: Sim; script: Script } | null; jars: Map<number, JarView> } | null = null; private player!: AutoPlayer; rec: Rec[] = []; total = 0; private follow: THREE.Vector3 | null = null; private last: Cam | null = null; tagged: Enemy | null = null; nightLen: number[] = [];
  constructor(private g: Game, private orders: Order[], private seed = 1) { this.scout(); this.plan(); }

  /** one silent run of the whole game, taking notes */
  private scout() {
    const s = new Sim(this.seed, true), sc = new Script(this.orders); while (s.phase !== 'won' && s.phase !== 'lost') { sc.pump(s); if (s.phase === 'build') s.startNight(); else s.step(); for (const e of s.ev) if (e.e !== 'shell' && e.e !== 'tink' && e.e !== 'pepper') this.rec.push({ e, night: s.night, tick: s.waveTick }); s.ev.length = 0; if (s.phase !== 'wave') this.nightLen[s.night] = s.waveTick; }
  }
  /** the busiest window for a kind of event: {night, tick, where} */
  private best(kinds: string[], n0: number, n1: number, win = 120, near?: (r: Rec) => boolean) {
    const r = this.rec.filter(q => q.night >= n0 && q.night <= n1 && kinds.includes(q.e.e) && q.e.x > 0.5 && q.e.x < 21 && (!near || near(q))); let b: { night: number; tick: number; x: number; y: number; n: number } | null = null;
    for (const a of r) { let n = 0, x = 0, y = 0; for (const q of r) if (q.night === a.night && q.tick >= a.tick && q.tick < a.tick + win && (q.e.x - a.e.x) ** 2 + (q.e.y - a.e.y) ** 2 < 7) { n++; x += q.e.x; y += q.e.y; } if (!b || n > b.n) b = { night: a.night, tick: a.tick, x: x / n, y: y / n, n }; } return b;
  }
  private first(kind: string, pred: (r: Rec) => boolean = () => true) { return this.rec.find(q => q.e.e === kind && pred(q)) ?? null; }

  /** nearest angle to the wanted one with no jar between the lens and the subject */
  private clear(x: number, z: number, want: number, dist: number, run = 0): number {
    let best = want, bs = 1e9; for (let k = -9; k <= 9; k++) { const a = want + k * 0.14; if (a < -1.25 || a > 1.25) continue; let s = Math.abs(k) * 0.12; for (const dx of run ? [0, run / 2, run] : [0]) { const ox = x + dx, cx = ox + Math.sin(a) * dist, cz = z + Math.cos(a) * dist; for (const t of this.g.sim.towers) { const ux = cx - ox, uz = cz - z, l2 = ux * ux + uz * uz; const f = ((t.x - ox) * ux + (t.y - z) * uz) / l2; if (f < 0.12 || f > 1.15) continue; const px = ox + ux * f - t.x, pz = z + uz * f - t.y; const d = Math.sqrt(px * px + pz * pz), room = 0.6 + 0.5 * f; if (d < room) s += (room - d) * (1 + 3 * f); } } if (s < bs) { bs = s; best = a; } } return best;
  }
  private turn: number | null = null; from: Cam | null = null;
  /** low and close, drifting round a point */
  private around(x: number, z: number, a0: number, a1: number, dist: number, h: number, fov = 30, ap = 1.1): Shot['cam'] { return u => { const mid = (a0 + a1) / 2; if (this.turn === null) this.turn = this.clear(x, z, mid, dist) - mid; const a = this.turn + a0 + (a1 - a0) * ease(u), d = dist * (1 - 0.12 * u); return { pos: V(x + Math.sin(a) * d, h * (1 - 0.06 * u), z + Math.cos(a) * d), at: V(x, 0.3, z), fov, ap }; }; }
  private chase(kind: EnemyKind[], dx: number, dy: number, dz: number, fov: number, ap: number): Shot['cam'] {
    return (u, t, d) => { const es = d.g.sim.enemies.filter(e => !e.gone && kind.includes(e.kind)); if (!d.tagged || d.tagged.gone) { const n = es.sort((a, b) => a.rem - b.rem)[0]; if (n) d.tagged = n; } const e = d.tagged; const p = e ? V(e.x, e.def.air ? 0.8 : 0.25, e.y) : d.follow ?? V(3, 0.2, 2); if (!d.follow) d.follow = p.clone(); d.follow.lerp(p, 0.06); const f = d.follow; return { pos: V(f.x + dx * (1 - 0.2 * u), dy, f.z + dz * (1 - 0.12 * u)), at: V(f.x + 0.1, 0.3, f.z), fov, ap }; };
  }

  private plan() {
    const S = this.shots, wide: Shot['cam'] = () => WIDE(); const push = (x: number, z: number, k: number): Shot['cam'] => u => mix(WIDE(), { pos: V(x, 13, z + 11.5), at: V(x, 0, z), fov: 30, ap: 0.25 }, k * ease(u));
    const combo = this.best(['caramel', 'pickle', 'froth'], 6, 14) ?? { night: 8, tick: 400, x: 12, y: 6, n: 0 }; const lick = this.first('lick'); const web = this.first('webbed'), big = this.best(['die', 'caramel', 'pickle', 'froth', 'land', 'pop', 'cork', 'brine'], 15, 19, 150) ?? combo; const storm = this.best(['die', 'caramel', 'froth', 'pickle', 'scorpion', 'pop', 'land'], 24, 28, 150) ?? big; const rat = this.first('spawn', q => q.e.kind === 'rat'); const ratDie = this.first('die', q => q.e.kind === 'rat'); const sq = this.first('squeal'); const end = this.nightLen[NIGHTS] ?? 1800; const at = (n: number, t: number): Cue => ({ night: n, tick: Math.max(1, Math.round(t)) });
    S.push({ name: 'the door', cue: at(2, 112), dur: 4.4, speed: 1, hud: false, cam: (u) => { const k = ease(u); return { pos: V(-0.3 + 3.2 * k, 0.75 + 1.5 * k, 4.4 + 1.1 * k), at: V(0.2 + 3.1 * k, 0.25, 2.0 + 0.15 * k), fov: 30, ap: 1.2 - 0.6 * k }; } });
    S.push({ name: 'first jars', cue: at(3, -1), dur: 6.2, speed: 4, hud: true, pace: 0.42, cam: wide }); S[1].cue.tick = -1;
    if (lick && lick.night < 21) { const t = lick.e.tower; S.push({ name: 'the mouse at the honey', cue: at(lick.night, lick.tick - 62), dur: 4.8, speed: 1, hud: false, cam: this.around(t.x * 0.5 + lick.e.x * 0.5, t.y, -0.5, 0.25, 5.6, 3.0, 30, 0.9) }); } else S.push({ name: 'flavours', cue: at(combo.night, combo.tick - 20), dur: 4.8, speed: 1, hud: false, cam: this.around(combo.x, combo.y, -0.5, 0.3, 6.2, 4.2) });
    S.push({ name: 'the crack', cue: at(11, (this.nightLen[11] ?? 900) - 40), dur: 6.2, speed: 1.5, hud: true, pace: 0.4, cam: u => mix({ pos: V(9.2, 5.2, 7.6), at: V(10, 0.5, -0.4), fov: 30, ap: 0.7 }, WIDE(), ease(Math.min(1, Math.max(0, u * 2.2 - 0.75)))) });
    S.push({ name: 'flavours meet', cue: at(combo.night, combo.tick - 24), dur: 4.8, speed: 1, hud: false, cam: this.around(combo.x, combo.y, 0.6, -0.15, 6.4, 4.6, 30, 0.8) });
    S.push({ name: 'a full table', cue: { night: big.night, tick: -1 }, dur: 6.4, speed: 4, hud: true, pace: 0.36, cam: push(big.x, big.y, 0.35) });
    if (web) S.push({ name: 'the spider', cue: at(web.night, web.tick - 56), dur: 4.2, speed: 1, hud: false, cam: this.chase(['spider'], -2.6, 2.7, 4.6, 30, 0.9) });
    S.push({ name: 'storm', cue: at(storm.night, storm.tick - 40), dur: 5.2, speed: 1.5, hud: false, cam: this.around(storm.x, storm.y, -0.35, 0.35, 10.5, 8.2, 30, 0.5) });
    if (rat) S.push({ name: 'the rat', cue: at(NIGHTS, rat.tick + 48), dur: 4.4, speed: 1, hud: false, cam: (u, t, d) => { const e = d.g.sim.enemies.find(q => q.kind === 'rat'); const x = e ? e.x : 1, z = e ? e.y : 2; const k = ease(u); if (d.turn === null) d.turn = d.clear(x + 0.3, z, 0.6, 4.6, 2.2); const a = d.turn - 0.12 + 0.24 * k, r = 4.5 - 0.3 * k; return { pos: V(x + 0.4 + Math.sin(a) * r, 1.25 + 0.8 * k, z + Math.cos(a) * r), at: V(x + 0.3, 0.6, z), fov: 32, ap: 1.0 }; } });
    if (sq && sq.tick < (ratDie?.tick ?? 1e9) - 120) void 0;
    if (ratDie) S.push({ name: 'the kill', cue: at(NIGHTS, ratDie.tick - 96), dur: 4.8, speed: 1, hud: false, cam: this.around(ratDie.e.x, ratDie.e.y, 0.5, -0.1, 7.4, 4.4, 30, 0.7) });
    S.sort((a, b) => a.cue.night - b.cue.night || a.cue.tick - b.cue.tick); const oneTake = !!ratDie && end - ratDie.tick < 170;
    // the recording starts when the page opens, so loading time comes out of the shots: the win has to land before the minute is up
    const sum = S.reduce((a, s) => a + s.dur, 0), room = 60 - performance.now() / 1000 - 8.5, k = Math.max(0.72, Math.min(1, room / sum)); for (const s of S) s.dur *= k;
    S.push({ name: 'morning', keep: oneTake, cue: at(NIGHTS, end - 2.2 * 30), dur: 70, speed: 1, hud: true, cam: (u, t, d) => { const k = ease(Math.min(1, t / 6)); return mix(oneTake && d.from ? d.from : WIDE(), { pos: V(MOTHER.x - 4.2, 5.4, MOTHER.y + 7.6), at: V(MOTHER.x - 0.6, 0.9, MOTHER.y), fov: 30, ap: 0.6 }, k); } });
    this.total = S.reduce((a, s) => a + s.dur, 0);
  }

  private prepare(i: number) { const s = this.shots[i]; this.next = s ? { gen: forward(this.orders, this.seed, s.cue), got: null, jars: new Map() } : null; }
  /** work ahead a little every frame so the cut is clean */
  private ahead(ms: number) { const n = this.next; if (!n) return; const t0 = performance.now(); while (performance.now() - t0 < ms) { if (!n.got) { const r = n.gen.next(); if (r.done) n.got = r.value; } else { const t = n.got.sim.towers.find(t => !n.jars.has(t.id)); if (!t) return; n.jars.set(t.id, new JarView(t)); n.jars.get(t.id)!.born = 9; } } }
  start() { this.prepare(0); this.ahead(1e9); this.cut(); }
  private cut() {
    const g = this.g; this.i++; const s = this.shots[this.i]; if (!s) return; this.t = 0; this.from = this.last; this.follow = null; this.tagged = null; this.turn = null; if (s.keep) { g.speed = s.speed; document.body.classList.toggle('close', !s.hud); this.next = null; return; } if (this.next) { while (!this.next.got || this.next.jars.size < this.next.got.sim.towers.length) { const before = this.next.jars.size, had = this.next.got; this.ahead(20); if (had && this.next.jars.size === before) break; } const { sim, script } = this.next.got!; g.take(sim, this.next.jars); this.player = new AutoPlayer(g, [], script); this.player.pace = s.pace ?? 0.4; g.script = script; }
    g.speed = s.speed; g.sound.setSpeed(s.speed); document.body.classList.toggle('close', !s.hud); g.view.free = true; g.view.barsOn = true; const c = s.cam(0, 0, this), n = g.view.camNow; n.pos.copy(c.pos); n.at.copy(c.at); n.fov = c.fov; n.ap = c.ap; this.last = c; if (!this.shots[this.i + 1]?.keep) this.prepare(this.i + 1); else this.next = null;
  }
  /** for checking: go straight to one shot */
  jump(i: number) { this.i = i - 1; this.prepare(i); this.cut(); }
  frame(dt: number) {
    const g = this.g, s = this.shots[this.i]; if (!s) return; this.t += dt; this.ahead(4); const u = Math.min(1, this.t / s.dur); const c = this.last = s.cam(u, this.t, this), n = g.view.camNow; n.pos.copy(c.pos); n.at.copy(c.at); n.fov = c.fov; n.ap = c.ap; n.focus = c.pos.distanceTo(c.at); g.view.post.vignette = s.hud ? 1 : 1.35;
    if (g.sim.phase === 'build' && this.player.build(dt)) g.startNight(); g.view.gaugesOn = s.hud;
    if (this.t >= s.dur) this.cut();
  }
}

/** the whole game, start to finish, at the player's view */
export class Watch {
  private p: AutoPlayer; constructor(private g: Game, orders: Order[], seed = 1) { g.take(new Sim(seed, true), new Map()); g.watching = true; this.p = new AutoPlayer(g, orders); g.script = this.p.script; g.speed = 2; }
  frame(dt: number) { if (this.g.sim.phase === 'build' && !this.g.paused && this.p.build(dt * Math.max(1, this.g.speed / 2))) this.g.startNight(); }
}
void View; void PATHS; void STEP;
