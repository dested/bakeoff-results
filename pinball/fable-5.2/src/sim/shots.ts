// Where do the shots go? Roll a ball down each inlane, flip at every possible moment, and write down what it hits.
import { Game, type Program } from './game';
import { BALL_R } from './layout';
import { Ev } from './world';

export interface Shot { delay: number; hits: string[]; first: string | null; drained: boolean }
export interface ShotSet { flipper: string; step: number; shots: Shot[]; traces: { delay: number; pts: number[] }[] }

export function shotMap(P: Program, step = 4, trace = false): ShotSet[] {
  const L = P.L, out: ShotSet[] = [];
  L.flippers.forEach((f) => {
    const id = L.els[f.el].id ?? f.button; const shots: Shot[] = []; const traces: ShotSet['traces'] = [];
    let missed = 0;
    for (let delay = 0; delay < 1300; delay += step) {
      const g = new Game(P, 1, { fx: false, balls: 1 });
      g.pending = 0; g.phase = 'play'; const w = g.world; for (const b of w.balls) w.removeBall(b);
      // resting on the raised flipper near its base, then let go
      const fi = L.flippers.indexOf(f);
      g.flip(f.button, true); for (let i = 0; i < 120; i++) w.step();
      const a = w.fa[fi], d = 30;
      const b = w.addBall(f.x + Math.cos(a) * d + Math.sin(a) * f.side * (BALL_R + 11), f.y + Math.sin(a) * d - Math.cos(a) * f.side * (BALL_R + 11))!;
      for (let i = 0; i < 900; i++) w.step();
      const hits: string[] = []; let drained = false, rec = false; const pts: number[] = [];
      const old = w.listen; w.listen = (ev, el, part, bb, v) => {
        if (rec && (ev === Ev.Hit) && el >= 0) { const t = L.els[el].type, n = L.els[el].id ?? t; if (!(t === 'spinner' && hits.includes(n))) hits.push(t === 'drops' ? `${n}.${part + 1}` : n); }
        if (ev === Ev.Drain) drained = true;
        old(ev, el, part, bb, v);
      };
      g.flip(f.button, false);
      for (let i = 0; i < delay; i++) w.step();
      const near = Math.sqrt((b.x - f.x) ** 2 + (b.y - f.y) ** 2) < f.L + 24 && b.y < f.y + 60 && b.state === 1;
      if (!near) { missed++; if (missed > 3) break; continue; }
      rec = true; g.flip(f.button, true);
      for (let i = 0; i < 1500 && !drained; i++) { w.step(); if (i === 260) g.flip(f.button, false); if (trace && i % 6 === 0) pts.push(Math.round(b.x), Math.round(b.y)); if (i > 60 && b.vy > 0 && b.y > 760) break; }
      const main = hits.filter((h) => !/Sling|Inlane|Outlane/.test(h));
      shots.push({ delay, hits, first: main[0]?.replace(/\.\d+$/, '') ?? null, drained });
      if (trace) traces.push({ delay, pts });
    }
    out.push({ flipper: id, step, shots, traces });
  });
  return out;
}
