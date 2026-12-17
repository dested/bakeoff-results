/**
 * The hands-off showreel behind ?film=1. Nothing here is faked: every scene is the real game, played live by
 * the autoplayer from a fixed seed. This file only decides which table is on, and where the camera stands.
 */
import type { AudioEngine } from '../audio';
import { Game, Table } from '../engine/game';
import { AutoPlayer, SKILL } from '../engine/player';
import type { View } from '../render/view';

interface Scene { table: string; seed: string; skill: string; /** seconds on screen */ len: number; /** seconds already played when the scene opens */ from: number; /** [second, camera] */ shots: [number, string][] }
/** Seeds picked by letting the autoplayer play a few dozen games per table and choosing eventful stretches. */
export const SCENES: Scene[] = [
  { table: 'maelstrom', seed: '125', skill: 'single', from: 0, len: 35.7, shots: [[0, 'sweep'], [5, 'play'], [9.75, 'chase'], [12.2, 'play'], [16.15, 'left'], [18.9, 'play'], [25.0, 'lair'], [26.9, 'play']] },
  { table: 'vacancy', seed: '33', skill: 'sharp', from: 36.1, len: 12, shots: [[0, 'left'], [2.9, 'play']] },
  { table: 'nightshade', seed: '30', skill: 'sharp', from: 28.3, len: 18, shots: [[0, 'play'], [1.5, 'right'], [3.9, 'play']] },
];

export interface Act { view: View; game: Game; ai: AutoPlayer; table: Table }
interface Slot { act: Act | null; ready: boolean }

export class Film {
  t = 0; n = 0; private at = 0; private slots: Slot[] = []; private frameEnd = 0; private cut = -1; private scenes: Scene[];
  constructor(private first: View, private audio: AudioEngine, private newView: () => View, private table: (id: string) => Table | null, private show: (a: Act) => void) { this.scenes = SCENES.filter((s) => table(s.table)); }

  /** true once every scene is waiting in the wings */
  get ready() { return this.slots.length > 0 && this.slots.every((s) => s.ready); }

  async begin() {
    const s = this.scenes[0], T = this.table(s.table)!; this.audio.setMusic(T.def.music); this.audio.setMusicState('plunge'); await this.first.load(T); const act = this.make(this.first, T, s); this.slots = this.scenes.map(() => ({ act: null, ready: false })); this.slots[0] = { act, ready: true }; this.enter(0); void this.prepare();
  }
  private make(view: View, table: Table, s: Scene): Act { const game = new Game(table, s.seed); const ai = new AutoPlayer(game, s.seed, SKILL[s.skill]); game.start(); return { view, game, ai, table }; }
  private enter(i: number) { this.n = i; this.at = this.t; this.cut = -1; const a = this.slots[i].act!; a.view.director.mode = 'follow'; if (i) { this.audio.setMusic(a.table.def.music); } this.show(a); this.angle(); }

  /** Builds the next tables and plays them up to their opening moment, a few milliseconds per frame, behind the running scene. */
  private async prepare() {
    const breathe = async () => { if (performance.now() > this.frameEnd) await new Promise<void>((r) => requestAnimationFrame(() => { this.frameEnd = performance.now() + 3.2; r(); })); };
    for (let i = 1; i < this.scenes.length; i++) {
      const s = this.scenes[i], T = this.table(s.table)!; this.audio.preload(T.def.music); const view = this.newView(); view.shakeOn = this.first.shakeOn; await view.load(T, breathe); const act = this.make(view, T, s); act.game.quiet = true;
      while (act.game.world.time < s.from) { for (let k = 0; k < 10; k++) { act.ai.tick(); act.game.step(); } await breathe(); }
      act.game.fxq.length = 0; act.game.quiet = false; act.view.dmd.clear(); for (let k = 0; k < 60; k++) act.view.render(act.game, 1 / 30, 0, false); this.slots[i] = { act, ready: true };
    }
  }
  private angle() { const s = this.scenes[this.n], t = this.t - this.at, v = this.slots[this.n].act!.view; let k = 0; while (k + 1 < s.shots.length && s.shots[k + 1][0] <= t) k++; if (k === this.cut) return; const smooth = this.cut >= 0 && s.shots[this.cut][1] === 'sweep'; this.cut = k; v.director.shot = s.shots[k][1]; v.director.t = 0; if (!smooth) v.director.cut(); }

  /** Called every frame with the time that passed on the table. */
  update(dt: number) {
    if (!this.slots.length) return; this.t += dt; const s = this.scenes[this.n], t = this.t - this.at, next = (this.n + 1) % this.scenes.length, v = this.slots[this.n].act!.view; this.angle();
    const out = t - (s.len - 0.16); if (t >= s.len && this.slots[next].ready && next !== 0) { this.enter(next); return; }
    v.director.fade = out > 0 && next !== 0 && this.slots[next].ready ? Math.max(0, 1 - out / 0.16) : Math.min(1, t / (this.n === 0 ? 0.9 : 0.22));
  }
}
