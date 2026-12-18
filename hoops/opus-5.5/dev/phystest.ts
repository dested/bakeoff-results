import { Game } from '../src/sim/game';
import { demoConfig } from '../src/sim/sim';
import { HOOP_X, RIM_Y } from '../src/sim/constants';
const g: any = new Game(demoConfig(1));
// force live phase
g.phase = 'live';
const res: Record<string, [number, number]> = {};
for (const make of [true, false]) for (const d of [1.5, 3, 5, 7.5, 9]) for (let k = 0; k < 200; k++) {
  const p = g.players[0];
  const side = g.attackSide(0);
  const ang = (k / 200 - 0.5) * 2.4;
  p.x = side * HOOP_X - side * Math.cos(ang) * d; p.z = Math.sin(ang) * d; p.y = 0.7;
  g.ball.state = 'held'; g.ball.holder = 0; p.hasBall = true; g.ball.netT = 0;
  g.score = [0, 0]; g.phase = 'live'; g.clock = 100;
  const shot = { id: 1000 + k, shooter: 0, team: 0, pts: 2, kind: 'jumper', side, make, fire: false, buzzer: false, airball: false, assist: -1, oop: false };
  for (const q of g.players) { if (q !== p) { q.x = 0; q.z = -7; } }
  g.launchShot(p, p.x, p.y + p.h * 1.2, p.z, shot, make ? 'perfect' : 'good', 0);
  let n = 0;
  while (n < 300 && g.ball.state === 'shot' && g.phase === 'live') { g.updateBall(); n++; }
  const key = `${make ? 'MAKE' : 'miss'} d=${d}`;
  res[key] ??= [0, 0];
  res[key][0]++; if (g.score[0] + g.score[1] > 0) res[key][1]++;
  g.events.length = 0;
}
for (const [k, [n, m]] of Object.entries(res)) console.log(k.padEnd(14), `${m}/${n}`);
