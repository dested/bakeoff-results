// The attract film: a wide look at the arcade, then each machine being played, then all of them at once.
// The button presses come from autopilot runs recorded with scripts/film.ts. Everything else is live: the page
// runs the real physics and rules and presses the buttons at the recorded ticks. If a table has been edited since,
// its recording no longer fits and the autopilot plays it live instead.
import * as THREE from 'three';
import { AudioEngine } from '../audio/engine';
import { Game, type Fx } from '../sim/game';
import { SPACING } from '../render/scene';
import { CameraRig, type Shot } from './camera';
import { Engine } from './engine';
import type { FromPilot, Press, ToPilot } from './pilot.worker';
import { SoundMap } from './sounds';
import cuts from './film.json';

type Cut = { table: string; seed: number | string; from: number; to: number; sum: number; presses: [number, Press['b']][] };
/** One camera set-up inside a segment: from this second on (from the start of the segment). */
interface Cue { at: number; shot: Shot; ease?: number }
interface Segment { table: string; len: number; move: number; cues: Cue[] }

const S = (from: [number, number, number], to: [number, number, number], fov: number, o: Partial<Shot> = {}): Shot => ({ from, to, fov, ...o });
const VIEW = {
  play: S([240, 1620, 690], [246, 486, 62], 33.5, { aim: 0.07, move: 0.05 }),
  near: S([240, 1300, 470], [242, 470, 30], 42, { aim: 0.22, move: 0.14, dof: 0.12 }),
  low: S([238, 1058, 150], [238, 540, 12], 48, { aim: 0.45, move: 0.08, dof: 0.4 }),
  lowLeft: S([24, 1060, 130], [300, 600, 12], 44, { aim: 0.4, move: 0.1, dof: 0.45 }),
  lowRight: S([452, 1060, 130], [170, 600, 12], 44, { aim: 0.4, move: 0.1, dof: 0.45 }),
  ramps: S([456, 680, 230], [225, 330, 25], 47, { aim: 0.28, move: 0.12, dof: 0.3 }),
  rampsL: S([30, 690, 240], [270, 330, 25], 47, { aim: 0.28, move: 0.12, dof: 0.3 }),
  toy: S([206, 455, 150], [238, 60, 70], 48, { dof: 0.2, drift: [16, -22, 2] }),
  maw: S([238, 760, 210], [238, 330, 30], 44, { aim: 0.1, dof: 0.25, drift: [0, -26, -6] }),
  top: S([246, 640, 1560], [246, 535, 0], 39, { aim: 0.04 }),
  glide: S([120, 1290, 360], [240, 480, 30], 42, { aim: 0.16, move: 0.1, dof: 0.2, drift: [30, -12, 6] }),
};
export const SEGMENTS: Segment[] = [
  { table: 'hadal', len: 31.8, move: 1.7, cues: [
    { at: 0, shot: VIEW.play }, { at: 0.95, shot: VIEW.toy }, { at: 2.9, shot: VIEW.ramps }, { at: 5.3, shot: VIEW.near }, { at: 9.4, shot: VIEW.low },
    { at: 13.6, shot: VIEW.glide }, { at: 18.3, shot: VIEW.rampsL }, { at: 22.1, shot: VIEW.maw }, { at: 24.6, shot: VIEW.play } ] },
  { table: 'kaiju', len: 9.8, move: 1.5, cues: [{ at: 0, shot: VIEW.play }, { at: 3.1, shot: VIEW.rampsL }, { at: 6.3, shot: VIEW.near }] },
  { table: 'rodeo', len: 10.4, move: 1.5, cues: [{ at: 0, shot: VIEW.play }, { at: 3.4, shot: VIEW.lowRight }, { at: 6.6, shot: VIEW.near }] },
];
const INTRO = 3.6, ROW = 30;

interface Player { i: number; g: Game; cut: Cut | null; presses: Press[]; k: number; upTo: number; acc: number; on: boolean; audio: AudioEngine; sounds: SoundMap; id: number; said: number; level: number }

export class Film {
  t = 0; private players: Player[] = []; private segs: (Segment & { p: Player; t0: number })[] = []; private worker: Worker | null = null; private cue: Cue | null = null; private total = 0; private cur: Player | null = null;
  constructor(readonly e: Engine) {}

  start() {
    const e = this.e, tables = e.snap.tables; let t = INTRO;
    for (const s of SEGMENTS) {
      const i = tables.findIndex((q) => q.spec.id === s.table); if (i < 0 || !e.view?.machines[i]) continue;
      const P = tables[i].P!, c = (cuts as unknown as Cut[]).find((q) => q.table === s.table && q.sum === hash(JSON.stringify(tables[i].spec))) ?? null;
      const g = new Game(P, c?.seed ?? 7, { balls: 3 }), audio = i === e.snap.focus ? e.audio : new AudioEngine();
      const p: Player = { i, g, cut: c, presses: c ? c.presses.map(([q, b]) => ({ t: q, b })) : [], k: 0, upTo: c ? Infinity : 0, acc: 0, on: false, audio, sounds: new SoundMap(audio), id: this.players.length + 1, said: 0, level: 0 };
      if (c) { while (g.world.tick < c.from) { p.k = Engine.press(g, p.presses, p.k); g.step(); g.fx!.length = 0; } }
      else { this.worker ??= this.spawn(); this.worker.postMessage({ k: 'start', id: p.id, spec: tables[i].spec, seed: 7 } satisfies ToPilot); }
      e.view.machines[i].game = g; this.players.push(p); this.segs.push({ ...s, p, t0: t }); t += s.len;
      const snd = tables[i].spec.theme.sound; void snd; if (audio !== e.audio) { audio.setVolume({ master: 0 }); setTimeout(() => { audio.unlock(); e.loadSoundInto(audio, tables[i].spec); audio.music.play('main'); }, 2500 + this.players.length * 2500); }
      p.sounds.table(snd?.kit);
    }
    this.total = t; const first = this.segs[0]?.p; if (first) { if (first.audio === e.audio) e.audio.music.play('main'); this.focus(first); }
    e.view!.post.settings.fade = 1; e.rig!.cut();
  }
  /** Someone started a real game. */
  stop() { for (const p of this.players) { if (p.audio !== this.e.audio) { p.audio.setVolume({ master: 0 }); p.audio.music.stop(0.2); } } this.worker?.terminate(); this.e.view!.post.settings.fade = 0; this.segs = []; for (const m of this.e.view!.machines) m.game = null; }
  private spawn() { const w = new Worker(new URL('./pilot.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (m: MessageEvent<FromPilot>) => { const p = this.players.find((q) => q.id === m.data.id); if (p) { p.upTo = m.data.over ? Infinity : m.data.upTo; p.presses.push(...m.data.presses); } }; return w; }
  private focus(p: Player) { if (this.cur === p) return; this.cur = p; const e = this.e; e.set({ focus: p.i }); e.view!.focus = p.i; e.view!.room.setFocus(e.view!.machines[p.i].group.position.x); }

  private x(i: number) { return (i - (this.e.snap.tables.length - 1) / 2) * SPACING; }
  private a = new THREE.Vector3(); private b = new THREE.Vector3();

  frame(dt: number, real: number) {
    const e = this.e, rig = e.rig!, v = e.view!; if (!this.segs.length) { e.frameMenu(dt); return; }
    void real; this.t += dt; const t = this.t, S = v.post.settings;
    S.fade = Math.max(0, 1 - t / 0.9);
    const seg = this.segs.findLast((s) => t >= s.t0 - s.move) ?? null, end = t >= this.total;
    if (seg && !end) this.focus(seg.p);
    // ------- which machines are running, and whose sound you hear
    for (const s of this.segs) { const p = s.p; p.on = end || (t >= s.t0 - 0.9 && t < s.t0 + s.len + 2.2) /* off camera, a machine waits */; const goal = end ? (p === this.segs[0].p ? 0.75 : 0.3) : seg?.p === p ? 1 : seg === null && p === this.segs[0].p ? 1 : 0; p.level += (goal - p.level) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(goal - p.level) > 0.004 || goal !== 1) p.audio.setVolume({ master: 0.95 * p.level }); this.run(p, dt, p === (end ? this.segs[0].p : seg?.p)); }
    // ------- camera
    const n = e.snap.tables.length;
    if (end) { const k = t - this.total, w = smooth(Math.min(1, k / 3)); this.a.set(2.5 - k * 0.35, 12.6 - w * 2.2, 25 + w * 12 + k * 0.25); this.b.set(0, 9.9 - w * 0.9, 0); rig.world(this.a, this.b, 35, dt, k < 0.1 ? 3 : 2.4); if (t > this.total + ROW) { this.t = INTRO; } return; }
    if (t < INTRO - this.segs[0].move) { // low along the row, machines glowing
      const k = t / (INTRO - this.segs[0].move); this.a.set(this.x(n - 1) + 6.5 - k * 5.5, 8.2 + k * 2.4, 30 - k * 4); this.b.set(this.x(n - 1) * (0.55 - 0.45 * k), 9.6, -1); rig.world(this.a, this.b, 36, dt, t < 0.1 ? 0 : 4); this.cue = null; return;
    }
    const s = seg!, m = v.machines[s.p.i], lt = t - s.t0;
    if (lt < 0) { // travelling to the next machine
      const k = smooth(1 + lt / s.move); m.toWorld(240, 1600 + (1 - k) * 260, 840 + (1 - k) * 260, this.a); m.toWorld(248, 560, -20, this.b); rig.world(this.a, this.b, 33 + (1 - k) * 4, dt, 3.4); this.cue = null; return;
    }
    const c = s.cues.findLast((q) => lt >= q.at) ?? s.cues[0]; if (c !== this.cue) { if (this.cue && !c.ease) rig.cut(); this.cue = c; }
    rig.table(m, c.shot, dt, c.ease ?? 7, CameraRig.lead(m));
  }

  private run(p: Player, dt: number, heard: boolean) {
    const e = this.e, m = e.view!.machines[p.i], g = p.g;
    if (p.on) {
      p.acc += dt * 1000;
      while (p.acc >= 1) {
        if (g.world.tick >= p.upTo - 2) { p.acc = 0; break; }
        p.k = Engine.press(g, p.presses, p.k); p.acc -= 1; g.step();
        if (g.fx!.length) { for (const f of g.fx!) this.fx(p, m, f, heard); g.fx!.length = 0; }
      }
      if (!p.cut && g.world.tick > p.said + 500) { p.said = g.world.tick; this.worker?.postMessage({ k: 'at', id: p.id, t: p.said } satisfies ToPilot); }
    }
    p.sounds.frame(p.on ? g : null, dt);
  }
  private fx(p: Player, m: { onFx(f: Fx): void }, f: Fx, heard: boolean) { m.onFx(f); p.sounds.fx(f, p.g); if (heard && f.k === 'shake') this.e.rig!.shake = Math.max(this.e.rig!.shake, f.amount * 0.8); }
}
const smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
