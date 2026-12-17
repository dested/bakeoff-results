// What the game does → what you hear.
import type { AudioEngine, SfxName, Surface } from '../audio/engine';
import type { Fx, Game } from '../sim/game';
import { MAT_IDS } from '../sim/layout';
import { BallState, Ev } from '../sim/world';

const clamp = (v: number) => Math.max(0, Math.min(1, v));

export class SoundMap {
  heat = 0.2; private em = false; private last = new Map<string, number>();
  constructor(private a: AudioEngine) {}
  table(kit?: string) { this.em = kit === 'electromech'; this.heat = 0.2; }
  private once(k: string, ms: number) { const n = performance.now(), l = this.last.get(k) ?? -1e9; if (n - l < ms) return false; this.last.set(k, n); return true; }

  fx(f: Fx, g: Game) {
    const a = this.a, W = g.L.W;
    switch (f.k) {
      case 'hit': {
        const e = g.L.els[f.el], at = (e as any).at ?? [f.x, f.y], pan = ((at[0] / W) * 2 - 1) * 0.6, s = clamp(f.v / 2200);
        this.heat = Math.min(1, this.heat + 0.012);
        if (f.ev === Ev.Drop) { a.play('dropDown', { pan, strength: 0.7 }); return; }
        if (f.ev === Ev.Complete) { a.play('dropReset', { pan, strength: 0.8, delay: 0.8 }); return; }
        switch (e.type) {
          case 'bumper': a.play('bumper', { pan, strength: 0.6 + s * 0.4 }); break;
          case 'sling': a.play('sling', { pan, strength: 0.6 + s * 0.4 }); break;
          case 'target': case 'drops': a.play('target', { pan, strength: 0.35 + s * 0.6 }); break;
          case 'rollover': a.play('rollover', { pan, strength: 0.4 }); break;
          case 'spinner': if (f.main) a.play('spinner', { pan, strength: clamp(f.v / 2400) }); break;
          case 'kicker': if (f.ev === Ev.Out) a.play('kickerOut', { pan, strength: 0.9 }); else a.play('kickerIn', { pan, strength: 0.7 }); break;
          case 'ramp': if (f.ev === Ev.Enter) a.play('rampEnter', { pan, strength: 0.6 }); else if (f.main) { a.play('rampMade', { pan, strength: 0.6 }); this.heat = Math.min(1, this.heat + 0.14); } break;
        }
        return;
      }
      case 'bounce': {
        const pan = ((f.x / W) * 2 - 1) * 0.6, s = clamp(f.v / 2000); if (!this.once('b' + f.el + (f.col | 0), 45)) return;
        if (f.el === -2) a.play('ballBall', { pan, strength: s }); else if (f.el === -1) { if (f.col === -1) a.play('ballDrop', { pan, strength: clamp(f.v / 900) }); else if (f.col === -2) a.play('plastic', { pan, strength: s }); }
        else { const c = g.L.colliders[f.col]; if (!c) return; if (c.kind === 5) a.play('rubber', { pan, strength: s * 0.5 }); else a.play(MAT_IDS[c.mat] as SfxName, { pan, strength: s }); }
        return;
      }
      case 'flip': a.play(f.down ? 'flipperUp' : 'flipperDown', { pan: f.side === 'left' ? -0.35 : 0.35, strength: f.down ? 0.85 : 0.5 }); return;
      case 'launch': a.play(f.auto ? 'autoLaunch' : 'plungerRelease', { pan: 0.5, strength: 0.4 + 0.6 * f.power }); return;
      case 'serve': a.play('kickerOut', { pan: 0.4, strength: 0.35 }); return;
      case 'drain': a.play('drain', { strength: 0.8 }); this.heat = 0.2; return;
      case 'saved': a.play('ballSaved'); return;
      case 'ballStart': this.heat = 0.2; return;
      case 'gameStart': a.play('gameStart'); return;
      case 'gameOver': a.play('gameOver'); a.music.play('attract'); return;
      case 'bonus': if (f.total > 0) { for (let i = 0; i < 9; i++) a.play('bonusTick', { delay: i * 0.15, pitch: i, strength: 0.6 }); a.play('bonusTotal', { delay: 1.55 }); } return;
      case 'sound': a.play(f.name as SfxName); if (/jackpot|multiball|mode/i.test(f.name)) this.heat = Math.min(1, this.heat + 0.3); return;
      case 'music': a.music.play(f.track); return;
      case 'multiball': a.music.play(f.on ? 'multiball' : 'main'); if (f.on) this.heat = 1; return;
      case 'score': if (this.em) { const n = f.n, name: SfxName = n >= 1000 ? 'chime4' : n >= 500 ? 'chime3' : n >= 100 ? 'chime2' : 'chime1'; if (this.once(name, 60)) a.play(name, { strength: 0.7 }); } return;
      case 'magnet': a.play('magnet'); return;
      case 'nudge': a.play('nudge', { strength: 0.8 }); return;
      case 'tiltWarning': a.play('tiltWarning'); return;
      case 'tilt': a.play('tilt'); a.music.duck(0.9, 2.5); return;
    }
  }

  frame(g: Game | null, dt: number) {
    if (!g || g.phase === 'over') { this.a.suspendRolling(); return; }
    this.heat = Math.max(g.multiball ? 0.85 : 0.22, this.heat - dt * 0.02); this.a.music.setIntensity(this.heat);
    const list: { id: number; speed: number; pan: number; surface: Surface }[] = [];
    for (const b of g.world.balls) if (b.state === BallState.Free) {
      const r = b.ramp >= 0 ? g.L.ramps[b.ramp] : null, sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      list.push({ id: b.id, speed: sp, pan: ((b.x / g.L.W) * 2 - 1) * 0.6, surface: r ? (r.style as Surface) : b.z > 20 ? 'air' : 'wood' });
    }
    this.a.rolling(list);
  }
}
