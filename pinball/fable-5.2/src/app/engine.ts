// Ties it together: tables, simulation clock, input, autopilot, cameras, sound. React only reads a snapshot.
import * as THREE from 'three';
import { AudioEngine } from '../audio/engine';
import hadalMusic from '../audio/presets/hadal.json';
import kaijuMusic from '../audio/presets/kaiju.json';
import rodeoMusic from '../audio/presets/rodeo.json';
import { SceneView, SPACING, type Machine } from '../render/scene';
import { Game, Program, type Fx } from '../sim/game';
import { play as playHeadless, type PlayResult } from '../sim/headless';
import { compileLayout } from '../sim/layout';
import type { TableSpec } from '../sim/spec';
import { validateTable } from '../sim/validate';
import { CameraRig, PLAY_VIEWS, SHOTS } from './camera';
import { Film } from './film';
import type { FromPilot, Press, ToPilot } from './pilot.worker';
import { SoundMap } from './sounds';

const PRESETS: Record<string, unknown> = { hadal: hadalMusic, kaiju: kaijuMusic, rodeo: rodeoMusic };
export type Mode = 'loading' | 'menu' | 'play' | 'watch' | 'film';
export interface TableInfo { spec: TableSpec; P: Program | null; problems: string[] }
export interface Snap {
  mode: Mode; focus: number; tables: TableInfo[]; paused: boolean; phase: string; ball: number; ballsTotal: number; score: number; goal: { text: string; progress: number | null } | null;
  multiball: boolean; over: boolean; toast: { text: string; bad?: boolean; id: number } | null; volume: number; muted: boolean; view: string; noGl: string | null; soundOn: boolean; workshop: boolean;
}

const KEYS: Record<string, 'left' | 'right' | 'plunge'> = { ArrowLeft: 'left', KeyZ: 'left', ShiftLeft: 'left', ArrowRight: 'right', Slash: 'right', ShiftRight: 'right', KeyM: 'right', Space: 'plunge', ArrowDown: 'plunge', Enter: 'plunge' };

export class Engine {
  view: SceneView | null = null; audio = new AudioEngine(); sounds = new SoundMap(this.audio); rig: CameraRig | null = null; film: Film | null = null;
  snap: Snap = { mode: 'loading', focus: 0, tables: [], paused: false, phase: 'ready', ball: 1, ballsTotal: 3, score: 0, goal: null, multiball: false, over: false, toast: null, volume: 0.9, muted: false, view: 'player', noGl: null, soundOn: false, workshop: false };
  private subs = new Set<() => void>(); private held = new Set<string>(); private last = 0; private acc = 0; private uiT = 0; private menuT = 0;
  private worker: Worker | null = null; private pilot: { id: number; upTo: number; presses: Press[]; i: number; said: number } | null = null; private pid = 0;
  private lastSeed: number | string = 1; private overT = 0; private toastId = 0; private raw = new Map<string, string>(); private building: Promise<void> = Promise.resolve();
  onReady: (() => void)[] = []; private marks = 0;

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  getSnap = () => this.snap;
  set(p: Partial<Snap>) { this.snap = { ...this.snap, ...p }; for (const f of this.subs) f(); }
  toast(text: string, bad = false) { const id = ++this.toastId; this.set({ toast: { text, bad, id } }); setTimeout(() => { if (this.snap.toast?.id === id) this.set({ toast: null }); }, bad ? 9000 : 3200); }

  get info(): TableInfo | undefined { return this.snap.tables[this.snap.focus]; }
  get machine(): Machine | undefined { return this.view?.machines[this.snap.focus]; }
  get game(): Game | null { return this.machine?.game ?? null; }

  // ------------------------------------------------------------ tables
  private compile(spec: TableSpec): TableInfo {
    const problems = validateTable(spec);
    try { const P = new Program(compileLayout(spec)); return { spec, P, problems: [...problems, ...P.errors] }; } catch (e) { return { spec, P: null, problems: [...problems, String((e as Error).message)] }; }
  }
  private async fetchTables(): Promise<{ tables: TableSpec[]; errors: { file: string; error: string }[] }> { const r = await fetch('/tables/index.json', { cache: 'no-store' }); return r.json(); }

  async boot(canvas: HTMLCanvasElement, film: boolean) {
    this.audio.unlock();
    const saved = (() => { try { return JSON.parse(localStorage.getItem('tilt') ?? '{}'); } catch { return {}; } })(); if (saved.volume !== undefined && !film) this.set({ volume: saved.volume, muted: !!saved.muted }); this.applyVolume();
    const { tables, errors } = await this.fetchTables(); for (const e of errors) this.toast(`${e.file}: ${e.error}`, true);
    const infos = tables.map((t) => this.compile(t)).filter((t) => t.P || (this.toast(`${t.spec.id}: ${t.problems[0]}`, true), false)); tables.forEach((t) => this.raw.set(t.id, JSON.stringify(t)));
    const want = new URLSearchParams(location.search).get('table'); const focus = Math.max(0, infos.findIndex((t) => t.spec.id === want));
    this.set({ tables: infos, focus });
    this.api();
    try { this.view = new SceneView(canvas); } catch (e) { this.set({ noGl: 'This browser has no WebGL2, so there is nothing to draw on. The table logic still works through window.__pinball.', mode: 'menu' }); console.warn(e); return; }
    const mark = (n: string) => { if (location.search.includes('marks')) console.log(`# ${performance.now().toFixed(0)} ms ${n}`); }; mark('gl');
    const v = this.view; const q = new URLSearchParams(location.search).get('q'); v.quality = q ? (Math.min(2, Math.max(0, +q)) as 0 | 1 | 2) : v.software ? 0 : 2; v.autoQuality = !q;
    this.rig = new CameraRig(v); v.setRoom(Math.max(1, infos.length)); v.setQuality(v.quality); this.resize(); window.addEventListener('resize', () => this.resize());
    mark('room'); if (film) { this.film = new Film(this); v.patience = 55; }
    const order = infos.map((_, i) => i).sort((a, b) => Math.abs(a - focus) - Math.abs(b - focus));
    v.focus = focus; await v.build(infos[order[0]].P!, order[0], infos.length); v.room.setFocus(v.machines[focus].group.position.x); mark('table 1');
    for (const i of order.slice(1)) { await new Promise((r) => setTimeout(r, 0)); await v.build(infos[i].P!, i, infos.length); mark('table ' + (i + 1)); }
    this.frameMenu(0, true); mark('built');
    this.focusTable(focus, true); this.input(); this.events();
    if (film) { this.set({ mode: 'film' }); this.film!.start(); } else this.set({ mode: 'menu' });
    this.last = performance.now(); if (!location.search.includes('noloop')) requestAnimationFrame(this.loop);
    for (const f of this.onReady.splice(0)) f();
  }

  /** Table files changed on disk: rebuild what changed while the arcade keeps running. */
  async reload() {
    this.building = this.building.then(async () => {
      const { tables, errors } = await this.fetchTables(); for (const e of errors) this.toast(`${e.file}: ${e.error}`, true);
      const changed = tables.filter((t) => this.raw.get(t.id) !== JSON.stringify(t)), same = tables.length === this.snap.tables.length && tables.every((t, i) => t.id === this.snap.tables[i].spec.id);
      const art = !changed.length && same; const infos = tables.map((t) => this.compile(t)).filter((t) => t.P || (this.toast(`${t.spec.id}: ${t.problems[0]}`, true), false)); tables.forEach((t) => this.raw.set(t.id, JSON.stringify(t)));
      if (!this.view || !infos.length) { this.set({ tables: infos }); return; }
      const cur = this.info?.spec.id; let focus = infos.findIndex((t) => t.spec.id === (changed.length === 1 && !same ? changed[0].id : cur)); if (focus < 0) focus = 0; const was = this.snap.mode; if (was === 'play' || was === 'watch') this.stop();
      const v = this.view, redo = same && !art ? infos.map((_, i) => i).filter((i) => changed.some((c) => c.id === infos[i].spec.id)) : infos.map((_, i) => i);
      if (!same) { for (const m of v.machines) m?.dispose(); v.machines = []; v.setRoom(infos.length); }
      this.set({ tables: infos, focus }); for (const i of redo) { const old = v.machines[i]; await v.build(infos[i].P!, i, infos.length); if (old) old.dispose(); }
      this.focusTable(focus, true); const bad = infos[focus].problems[0]; this.toast(bad ? `${infos[focus].spec.name}: ${bad}` : `${(changed[0] ?? infos[focus].spec).name} updated`, !!bad); if (was === 'play') this.start();
    }).catch((e) => { console.error(e); this.toast('Could not rebuild: ' + (e as Error).message, true); });
    return this.building;
  }
  private events() { try { const es = new EventSource('/tables/events'); es.onmessage = () => { if (this.snap.mode !== 'film') void this.reload(); }; } catch { /* live reload is optional */ } }

  focusTable(i: number, quiet = false) {
    const n = this.snap.tables.length; i = ((i % n) + n) % n; if (this.snap.mode === 'play' || this.snap.mode === 'watch') this.stop();
    this.set({ focus: i }); const t = this.snap.tables[i].spec; if (this.view) { this.view.focus = i; this.view.room.setFocus(this.view.machines[i]?.group.position.x ?? 0); }
    this.loadSound(t); if (!this.film) this.audio.music.play('attract'); if (!quiet) this.audio.play('uiMove');
  }
  loadSoundInto(a: AudioEngine, t: TableSpec) { const s = t.theme.sound, m = s?.music as unknown; a.load(s ? { ...s, music: typeof m === 'string' ? (PRESETS[m.replace('@', '')] as any) : (m as any) } : undefined, t.id); }
  loadSound(t: TableSpec) { this.loadSoundInto(this.audio, t); this.sounds.table(t.theme.sound?.kit); }

  // ------------------------------------------------------------ playing
  start(seed: number | string = Math.floor(Math.random() * 1e9), watch = false) {
    const m = this.machine, P = this.info?.P; if (!P) return; this.audio.unlock(); this.lastSeed = seed; this.pilot = null; this.worker?.postMessage({ k: 'stop' } satisfies ToPilot);
    if (!m) return;
    m.game = new Game(P, seed); this.acc = 0; this.overT = 0; this.held.clear(); this.audio.music.play('main');
    if (watch) {
      this.worker ??= (() => { const w = new Worker(new URL('./pilot.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<FromPilot>) => { const p = this.pilot; if (p && e.data.id === p.id) { p.upTo = e.data.over ? Infinity : e.data.upTo; p.presses.push(...e.data.presses); } }; return w; })();
      const id = ++this.pid; this.pilot = { id, upTo: 0, presses: [], i: 0, said: 0 }; this.worker.postMessage({ k: 'start', id, spec: this.info!.spec, seed } satisfies ToPilot);
    }
    this.set({ mode: watch ? 'watch' : 'play', paused: false, over: false, score: 0, ball: 1, phase: 'ready', ballsTotal: m.game.ballsTotal });
  }
  stop() { const m = this.machine; if (m) m.game = null; this.pilot = null; this.worker?.postMessage({ k: 'stop' } satisfies ToPilot); this.audio.suspendRolling(); this.audio.music.play('attract'); this.set({ mode: 'menu', paused: false, over: false, goal: null }); }
  pause(v = !this.snap.paused) { if (this.snap.mode !== 'play' && this.snap.mode !== 'watch') return; this.set({ paused: v }); if (v) { this.audio.suspendRolling(); this.audio.music.setIntensity(0); } }
  cycleView() { const i = (PLAY_VIEWS.indexOf(this.snap.view) + 1) % PLAY_VIEWS.length; this.set({ view: PLAY_VIEWS[i] }); }
  setVolume(volume: number, muted = this.snap.muted) { this.set({ volume, muted }); this.applyVolume(); try { localStorage.setItem('tilt', JSON.stringify({ volume, muted })); } catch { /* private mode */ } }
  private applyVolume() { this.audio.setVolume({ master: this.snap.volume }); this.audio.setMuted(this.snap.muted); }

  press(b: 'left' | 'right' | 'plunge', down: boolean) {
    const g = this.game; if (!g || this.snap.paused || this.snap.mode !== 'play') return;
    if (b === 'plunge') { if (down && !g.inPlunge && g.phase === 'ready') this.audio.play('plungerPull', { pan: 0.5 }); g.plunge(down); } else g.flip(b, down); this.drain(g);
  }
  nudge(x: number, y: number) { const g = this.game; if (g && this.snap.mode === 'play' && !this.snap.paused) { g.nudge(x, y); if (this.rig) this.rig.shake = Math.max(this.rig.shake, 0.55); } }

  private input() {
    const gesture = () => this.audio.unlock(); for (const e of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(e, gesture, { passive: true });
    window.addEventListener('keydown', (e) => {
      const el = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(el?.tagName ?? '') || e.metaKey || e.altKey || (e.ctrlKey && !KEYS[e.code])) return; const s = this.snap;
      if (s.mode === 'menu') {
        if (e.repeat || s.workshop) return; if (e.code === 'ArrowLeft') this.focusTable(s.focus - 1); else if (e.code === 'ArrowRight') this.focusTable(s.focus + 1); else if ((e.code === 'Enter' || e.code === 'Space') && el?.tagName !== 'BUTTON') { e.preventDefault(); this.start(); } else if (e.code === 'KeyW') this.start(undefined, true); return;
      }
      if (s.mode !== 'play' && s.mode !== 'watch') return;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (s.mode === 'watch') this.stop(); else this.pause(); return; } if (e.code === 'KeyC') { this.cycleView(); return; } if (e.code === 'KeyR' && !e.repeat) { this.start(undefined, s.mode === 'watch'); return; }
      if (s.over && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); this.start(); return; }
      const k = KEYS[e.code]; if (k) { e.preventDefault(); if (!e.repeat && !this.held.has(e.code)) { this.held.add(e.code); this.press(k, true); } return; }
      if (e.repeat) return; if (e.code === 'KeyA') this.nudge(1, -0.3); if (e.code === 'KeyD') this.nudge(-1, -0.3); if (e.code === 'KeyW' || e.code === 'ArrowUp') { e.preventDefault(); this.nudge(0, -1); }
    });
    window.addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (!k || !this.held.delete(e.code)) return; for (const h of this.held) if (KEYS[h] === k) return; this.press(k, false); });
    const letGo = () => { this.held.clear(); for (const b of ['left', 'right', 'plunge'] as const) this.press(b, false); }; window.addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.snap.mode === 'play') { letGo(); this.pause(true); } });
  }

  // ------------------------------------------------------------ frame
  private resize = () => { this.view?.resize(innerWidth, innerHeight); };
  onFx(f: Fx, g: Game) {
    this.machine?.onFx(f); this.sounds.fx(f, g); const r = this.rig; if (!r) return;
    if (f.k === 'shake') r.shake = Math.max(r.shake, f.amount); if (f.k === 'tilt') r.shake = 1; if (f.k === 'escaped') console.warn('a ball left the table');
  }
  drain(g: Game) { const l = g.fx!; for (let i = 0; i < l.length; i++) this.onFx(l[i], g); l.length = 0; }
  /** Apply recorded button presses that belong to this tick. */
  static press(g: Game, list: Press[], i: number) { while (i < list.length && list[i].t <= g.world.tick) { const b = list[i++].b; if (b === 'L' || b === 'l') g.flip('left', b === 'L'); else if (b === 'R' || b === 'r') g.flip('right', b === 'R'); else g.plunge(b === 'P'); } return i; }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop); const ms = now - this.last; if (ms < 3) return; this.last = now;
    if (!document.hidden) this.view!.watch(ms);
    this.frame(Math.max(0, Math.min(0.05, ms / 1000)), ms);
  };
  /** One frame of everything. */
  frame(dt: number, ms = dt * 1000) {
    const v = this.view!, s = this.snap;
    if (s.mode === 'film') this.film!.frame(dt, ms / 1000);
    else {
      const g = this.game;
      if (g && !s.paused) {
        this.acc += dt * 1000; const p = this.pilot;
        while (this.acc >= 1) { if (p) { if (g.world.tick >= p.upTo - 2) { this.acc = 0; break; } p.i = Engine.press(g, p.presses, p.i); } this.acc -= 1; g.step(); if (g.fx!.length) this.drain(g); }
        if (p && g.world.tick > p.said + 500) { p.said = g.world.tick; this.worker?.postMessage({ k: 'at', id: p.id, t: p.said } satisfies ToPilot); }
        if (g.phase === 'over') { this.overT += dt; if (!s.over && this.overT > 0.6) this.set({ over: true }); if (s.mode === 'watch' && this.overT > 6) this.start(undefined, true); }
      }
      this.sounds.frame(s.paused ? null : g, dt);
      if (g) this.rig!.table(this.machine!, SHOTS[s.view], s.paused ? 0.0001 : dt, 5); else this.frameMenu(dt);
    }
    v.render(s.paused ? 0 : dt); if (this.marks < 5) { this.marks++; if (location.search.includes('marks')) console.log(`# ${performance.now().toFixed(0)} ms frame ${this.marks}`); }
    this.uiT += dt; if (this.uiT > 0.1) { this.uiT = 0; this.publish(); }
  }
  private publish() { const g = this.game, s = this.snap, on = this.audio.running; if (!g) { if (s.soundOn !== on) this.set({ soundOn: on }); return; } const goal = g.goal(); if (s.score !== g.score || s.ball !== g.ballNo || s.phase !== g.phase || s.multiball !== g.multiball || s.soundOn !== on || goal?.text !== s.goal?.text || Math.abs((goal?.progress ?? 0) - (s.goal?.progress ?? 0)) > 0.004) this.set({ score: g.score, ball: g.ballNo, ballsTotal: g.ballsTotal, phase: g.phase, multiball: g.multiball, goal, soundOn: on }); }
  private p = new THREE.Vector3(); private l = new THREE.Vector3();
  /** The menu: standing in front of a machine, its neighbours either side. */
  frameMenu(dt: number, snap = false) {
    if (!this.rig || !this.view) return; this.menuT += dt; const x = ((this.snap.focus - (this.snap.tables.length - 1) / 2) * SPACING), t = this.menuT; if (snap) this.rig.cut();
    const asp = this.view.camera.aspect, back = asp < 1 ? 14 : 0;
    this.p.set(x + 3.4 + Math.sin(t * 0.13) * 1.6, 14.6 + Math.sin(t * 0.17) * 0.4, 23.5 + back); this.l.set(x + 0.4, 10.1, -1.5); this.rig.world(this.p, this.l, 33, dt, 2.6);
  }

  // ------------------------------------------------------------ window.__pinball
  private api() {
    const prog = (id?: string | number) => (id === undefined ? this.info : this.snap.tables.find((t, i) => t.spec.id === id || i === id)) ?? this.info;
    (window as any).__pinball = {
      /** Start a fresh, visible game. Same seed + same button presses = same game. */
      newGame: (seed: number | string = 1) => { const go = () => { if (this.snap.mode === 'film') { this.film?.stop(); this.film = null; this.view!.patience = 25; this.applyVolume(); } this.start(seed); }; if (this.snap.mode === 'loading') this.onReady.push(go); else go(); return { seed, table: this.info?.spec.id }; },
      /** A whole game, flat out, flippers flapping at random. */
      play: (seed: number | string = 1, balls = 3, table?: string | number): PlayResult => { const t = prog(table); if (!t?.P) throw new Error('no such table'); return playHeadless(t.P, seed, balls); },
      tables: () => this.snap.tables.map((t) => t.spec.id),
      select: (id: string | number) => { const i = this.snap.tables.findIndex((t, k) => t.spec.id === id || k === id); if (i >= 0) this.focusTable(i, true); return this.info?.spec.id; },
      state: () => { const g = this.game; return g ? { table: this.info!.spec.id, score: g.score, ball: g.ballNo, phase: g.phase, seconds: g.seconds, escaped: g.world.escaped, balls: g.world.balls.filter((b) => b.state).map((b) => ({ x: b.x, y: b.y, z: b.z })) } : null; },
    };
  }
}
