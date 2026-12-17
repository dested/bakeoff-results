// Runs a private copy of the game with the autoplayer, a few seconds ahead of the screen,
// and streams its button presses back. Determinism makes the two copies identical.
import { Bot, type BotInput } from '../engine/bot.ts';
import { Game } from '../engine/game.ts';
import { compileTable } from '../engine/table.ts';
import type { TableDef } from '../engine/types.ts';

export type ToWorker = { t: 'start'; def: TableDef; seed: number; balls?: number; run: number } | { t: 'at'; tick: number };
export type FromWorker = { t: 'chunk'; upTo: number; inputs: BotInput[]; run: number };

const LEAD = 20000; // ticks ahead of the screen, to ride out busy moments
let game: Game | null = null;
let bot = new Bot();
let screen = 0;
let run = 0;
let pending: BotInput[] = [];

function work() {
  if (!game) return;
  const until = performance.now() + 30;
  let moved = false;
  while ((game.phase as string) !== 'over' && game.world.ticks < screen + LEAD && performance.now() < until) {
    for (let i = 0; i < 100 && (game.phase as string) !== 'over'; i++) {
      bot.drive(game);
      game.step();
    }
    game.fx.length = 0;
    moved = true;
  }
  if (moved) {
    const upTo = (game.phase as string) === 'over' ? Number.MAX_SAFE_INTEGER : game.world.ticks;
    postMessage({ t: 'chunk', upTo, inputs: pending, run } satisfies FromWorker);
    pending = [];
  }
  setTimeout(work, moved ? 0 : 20);
}

let looping = false;
onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.t === 'start') {
    game = new Game(compileTable(m.def), m.seed, { balls: m.balls });
    bot = new Bot();
    bot.out = (i) => pending.push(i);
    pending = [];
    screen = 0;
    run = m.run;
    if (!looping) {
      looping = true;
      work();
    }
  } else screen = m.tick;
};
