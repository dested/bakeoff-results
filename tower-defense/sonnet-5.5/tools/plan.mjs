// Plan genome: ordered list of items executed at wave starts, as gold allows.
import { Game, upgradeChoices } from '../web/sim.js';
import { MAP, TOWERS, CFG, TOWER_ORDER } from '../web/data.js';
import { runPolicy } from './lib.mjs';

export function planPolicy(plan) {
  let ptr = 0;
  const refSpot = new Map(); // id -> spot
  return (g, w, act) => {
    for (let guard = 0; guard < 500 && ptr < plan.length; guard++) {
      const it = plan[ptr];
      if (it.k === 'w') { if (w < it.wave) break; ptr++; continue; }
      if (it.k === 'b') {
        if (!g.spotFree(it.spot)) { ptr++; continue; }
        if (g.gold < TOWERS[it.type].cost) break;
        act.build(it.type, it.spot); refSpot.set(it.id, it.spot); ptr++; continue;
      }
      const spot = refSpot.get(it.ref);
      const t = spot === undefined ? null : g.spotTower[spot];
      if (!t) { ptr++; continue; }
      if (it.k === 'u') {
        const ch = upgradeChoices(t.type, t.ups);
        if (!ch.length) { ptr++; continue; }
        let c = ch.length === 1 ? ch[0] : ch.find((u) => u.code === '2' + (it.br === 'b' ? 'b' : 'a'));
        if (g.gold < c.cost) break;
        act.upgrade(spot, it.br); ptr++; continue;
      }
      if (it.k === 's') { act.sell(spot); ptr++; continue; }
      ptr++;
    }
    if (ptr >= plan.length && !plan.some((x) => x.k === 'w' && x.wave > w)) tail(g, w, act);
  };
}

// when the plan is exhausted: keep reinvesting in what works
import { rankSpots } from './lib.mjs';
const _ranks = {};
function tail(g, w, act) {
  for (let guard = 0; guard < 30; guard++) {
    let did = false;
    const ts = g.towers.filter((t) => t.type !== 'clam' && upgradeChoices(t.type, t.ups).length).sort((a, b) => b.dmgTotal / b.invested - a.dmgTotal / a.invested);
    for (const t of ts) {
      const br = t.branch || 'a';
      const ch = upgradeChoices(t.type, t.ups); const c = ch.length === 1 ? ch[0] : ch.find((u) => u.code === '2' + br);
      if (g.gold >= c.cost && act.upgrade(t.spot, br)) { did = true; break; }
    }
    if (did) continue;
    // build more of the best earner type if there is room
    const eff = {}; for (const t of g.towers) { if (t.type === 'lantern' || t.type === 'clam' || t.type === 'jelly') continue; const e = eff[t.type] || (eff[t.type] = { d: 0, c: 0 }); e.d += t.dmgTotal; e.c += t.invested; }
    const types = Object.keys(eff).sort((a, b) => eff[b].d / eff[b].c - eff[a].d / eff[a].c);
    const type = types[0] || 'shrimp';
    if (g.gold >= TOWERS[type].cost) {
      const R = _ranks[type] || (_ranks[type] = rankSpots(type)); const sp = R.find((x) => g.spotFree(x));
      if (sp !== undefined && act.build(type, sp)) { did = true; }
    }
    if (!did) break;
  }
}

export function evalPlan(plan, seed = 1) {
  const r = runPolicy(seed, planPolicy(plan));
  const res = r.result;
  let td = 0; for (const t of r.g.towers) td += t.dmgTotal;
  let bossBonus = 0;
  if (res.wave >= 30 && !res.won) { const lv = r.g.enemies.find((x) => x.type === 'leviathan'); bossBonus = lv ? (1 - lv.hp / lv.maxHp) * 600 : 600; }
  const score = res.won ? 100000 + res.lives * 100 : res.wave * 1000 + Math.min(999, td / 30000 + r.g.stats.kills * 0.02 + bossBonus);
  return { score, res, orders: r.orders, g: r.g };
}

// ---- mutation
let _id = 1000;
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
export function mutate(plan, rnd, opts = {}) {
  const p = plan.map((x) => ({ ...x }));
  const n = 1 + (rnd() < 0.5 ? 0 : rnd() < 0.5 ? 1 : 2);
  for (let m = 0; m < n; m++) {
    const r = rnd();
    const builds = p.filter((x) => x.k === 'b');
    if (r < 0.2 || !builds.length) { // insert build
      const type = pick(rnd, opts.types || TOWER_ORDER);
      const spot = Math.floor(rnd() * MAP.spots.length);
      const it = { k: 'b', id: _id++, type, spot };
      p.splice(Math.floor(rnd() * (p.length + 1)), 0, it);
    } else if (r < 0.45) { // insert upgrade
      const b = pick(rnd, builds);
      const it = { k: 'u', ref: b.id, br: rnd() < 0.5 ? 'a' : 'b' };
      const bi = p.indexOf(b);
      p.splice(bi + 1 + Math.floor(rnd() * (p.length - bi)), 0, it);
    } else if (r < 0.58) { // delete
      const i = Math.floor(rnd() * p.length);
      const it = p[i];
      p.splice(i, 1);
      if (it.k === 'b') for (let j = p.length - 1; j >= 0; j--) if (p[j].ref === it.id) p.splice(j, 1);
    } else if (r < 0.72) { // swap
      if (p.length > 1) { const i = Math.floor(rnd() * (p.length - 1)); const j = Math.min(p.length - 1, i + 1 + Math.floor(rnd() * 3)); [p[i], p[j]] = [p[j], p[i]]; }
    } else if (r < 0.84) { // move spot
      const b = pick(rnd, builds);
      if (rnd() < 0.5) b.spot = Math.floor(rnd() * MAP.spots.length);
      else { const c = pick(rnd, builds); const t = b.spot; b.spot = c.spot; c.spot = t; }
    } else if (r < 0.9) { // change type
      const b = pick(rnd, builds); b.type = pick(rnd, opts.types || TOWER_ORDER);
    } else if (r < 0.93) { // replace a tower by another type (sell + rebuild)
      const b = pick(rnd, builds); const bi = p.indexOf(b);
      const type = pick(rnd, opts.types || TOWER_ORDER);
      const at = Math.min(p.length, bi + 1 + Math.floor(rnd() * (p.length - bi)));
      const nb = { k: 'b', id: _id++, type, spot: b.spot };
      p.splice(at, 0, { k: 's', ref: b.id }, nb);
      if (rnd() < 0.7) p.splice(at + 2, 0, { k: 'u', ref: nb.id, br: rnd() < 0.5 ? 'a' : 'b' });
    } else if (r < 0.96) { // flip branch
      const us = p.filter((x) => x.k === 'u'); if (us.length) { const u = pick(rnd, us); u.br = u.br === 'a' ? 'b' : 'a'; }
    } else { // wait item
      const it = { k: 'w', wave: 2 + Math.floor(rnd() * 25) };
      p.splice(Math.floor(rnd() * (p.length + 1)), 0, it);
    }
  }
  return p;
}

export function ordersToPlan(orders) {
  const plan = []; const refs = new Map();
  for (const o of orders) {
    if (o.action === 'build') { const id = _id++; refs.set(o.x + ',' + o.y, id); plan.push({ k: 'b', id, type: o.tower, spot: MAP.spots.find((s) => s.x === o.x && s.y === o.y).id }); }
    else if (o.action === 'upgrade') plan.push({ k: 'u', ref: refs.get(o.x + ',' + o.y), br: o.path || 'a' });
    else if (o.action === 'sell') plan.push({ k: 's', ref: refs.get(o.x + ',' + o.y) });
  }
  return plan;
}
