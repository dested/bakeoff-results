// For a plan: scan LATE and report result + how far the Leviathan got when it died / game ended.
import fs from 'node:fs';
import { evalPlan } from './plan.mjs';
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const e = evalPlan(plan, 1);
const g = e.g;
const lv = g.enemies.find((x) => x.type === 'leviathan');
console.log(process.env.LATE, JSON.stringify(e.res), 'leaks', g.stats.leaks, lv ? `boss alive ${(lv.d / lv.route.len * 100).toFixed(0)}% hp ${(lv.hp / lv.maxHp * 100).toFixed(0)}%` : 'boss dead', 'gold', Math.floor(g.gold));
