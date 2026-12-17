import { PinballGame, FIXED_DT } from '../src/engine/game';
import { neonNights } from '../src/engine/tables/neon';
import * as fs from 'fs';

const seed = Number(process.argv[2] ?? 1);
const seconds = Number(process.argv[3] ?? 25);
const cfg = neonNights;

const game = new PinballGame(cfg, { seed, autoPlay: true, balls: 3, emitEvents: false });
const maxSteps = Math.ceil(seconds / FIXED_DT);
const traj: [number, number][] = [];
let steps = 0;
while (steps < maxSteps && !game.gameOver) {
  game.step(FIXED_DT);
  game.drainEvents();
  steps++;
  if (game.ball && game.ballState === 'play' && steps % 3 === 0) {
    traj.push([game.ball.p.x, game.ball.p.y]);
  }
}

const W = cfg.width;
const H = cfg.height;
const scale = 0.55;
const svg: string[] = [];
svg.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}">`);
svg.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#0a0118"/>`);

// walls
for (const w of cfg.walls) {
  const pts = w.points.map((p) => p.join(',')).join(' ');
  svg.push(`<polyline points="${pts}" fill="none" stroke="#7a5cae" stroke-width="${(w.thickness ?? 5) * 2}" stroke-linecap="round"/>`);
}
// slings
for (const s of cfg.slings ?? []) {
  svg.push(`<line x1="${s.points[0][0]}" y1="${s.points[0][1]}" x2="${s.points[1][0]}" y2="${s.points[1][1]}" stroke="#ff2d95" stroke-width="12" stroke-linecap="round"/>`);
}
// bumpers
for (const b of cfg.bumpers) {
  svg.push(`<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="none" stroke="#ff2d95" stroke-width="6"/>`);
  svg.push(`<circle cx="${b.x}" cy="${b.y}" r="${b.r * 0.5}" fill="#ff2d95" opacity="0.5"/>`);
}
// posts
for (const p of cfg.posts ?? []) {
  svg.push(`<circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#00e5ff"/>`);
}
// targets
for (const t of cfg.targets ?? []) {
  svg.push(`<circle cx="${t.x}" cy="${t.y}" r="${t.r}" fill="none" stroke="#ffd23d" stroke-width="5"/>`);
}
// lanes
for (const l of cfg.lanes ?? []) {
  svg.push(`<rect x="${l.x - l.w / 2}" y="${l.y - l.h / 2}" width="${l.w}" height="${l.h}" fill="none" stroke="#3dff8f" stroke-width="3" stroke-dasharray="6 4"/>`);
}
// flippers (rest + tip)
for (const f of cfg.flippers) {
  const tip = {
    x: f.pivot[0] + Math.cos(f.restAngle) * f.length,
    y: f.pivot[1] + Math.sin(f.restAngle) * f.length,
  };
  svg.push(`<line x1="${f.pivot[0]}" y1="${f.pivot[1]}" x2="${tip.x}" y2="${tip.y}" stroke="#00e5ff" stroke-width="26" stroke-linecap="round"/>`);
}
// drain line
svg.push(`<line x1="0" y1="${cfg.drainY}" x2="${W}" y2="${cfg.drainY}" stroke="#ff0000" stroke-width="3" stroke-dasharray="10 8"/>`);
// trajectory
if (traj.length > 1) {
  const pts = traj.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  svg.push(`<polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.55"/>`);
  svg.push(`<circle cx="${traj[traj.length - 1][0]}" cy="${traj[traj.length - 1][1]}" r="14" fill="#ffffff"/>`);
}
svg.push(`<text x="20" y="40" fill="#fff" font-size="30">seed ${seed}  score ${game.score}  drained ${game.drained}  t=${game.time.toFixed(1)}s</text>`);
svg.push(`</svg>`);

fs.writeFileSync('/tmp/table.svg', svg.join('\n'));
console.log(`wrote /tmp/table.svg  (score=${game.score} drained=${game.drained} trajPoints=${traj.length})`);