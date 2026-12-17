// Emit win.json and lazy.json
import fs from 'node:fs';
import { play, SPOTS, PATH_META, FLIGHT_META, pointAt } from '../src/sim.js';
import { runBot } from './playbot.mjs';

const SAMPLES = [];
for (let t = 0; t < PATH_META.total; t += 10) SAMPLES.push(pointAt(PATH_META, t));
for (let t = 0; t < FLIGHT_META.total; t += 10) SAMPLES.push(pointAt(FLIGHT_META, t));

const SPOT_RANK = SPOTS.map((s) => {
  let c = 0;
  for (const p of SAMPLES) if (Math.hypot(p.x - s.x, p.y - s.y) <= 155) c++;
  return { ...s, c };
}).sort((a, b) => b.c - a.c);

// lazy: cheapest tower (vent) only, as often as it can afford — dump all
// builds up-front; the engine executes them whenever credits allow.
function lazyOrders() {
  const orders = [];
  // Wave 1: enough orders to fill the whole map; they trickle in as we afford.
  for (let i = 0; i < SPOT_RANK.length; i++) {
    const s = SPOT_RANK[i];
    orders.push({ wave: 1, action: 'build', tower: 'vent', x: s.x, y: s.y });
  }
  return orders;
}

const lazy = lazyOrders();
const lazyRes = play(1, lazy);
console.log('lazy seed1:', lazyRes);

const { orders: winOrders, result: winRes } = runBot(1);
console.log('win seed1:', winRes);

// verify via play() API exactly as a judge would
const winCheck = play(1, winOrders);
console.log('win via play():', winCheck);

fs.writeFileSync(new URL('../win.json', import.meta.url), JSON.stringify({ seed: 1, orders: winOrders }, null, 1));
fs.writeFileSync(new URL('../lazy.json', import.meta.url), JSON.stringify({ seed: 1, orders: lazy }, null, 1));
console.log('wrote win.json and lazy.json');

// sanity: lazy must lose
if (lazyRes.won) {
  console.error('LAZY SHOULD LOSE');
  process.exit(1);
}
if (!winCheck.won) {
  console.error('WIN SCRIPT DOES NOT WIN');
  process.exit(1);
}
console.log('OK');
