// Lockstep bot: plays a Sim, records orders, dumps JSON.
import {
  Sim, SPOTS, TOWER_TYPES, PURCHASES, WAVES, ENEMY_TYPES,
  PATH_META, FLIGHT_META, pointAt, play, nextUpgradeIds,
} from '../src/sim.js';

const SAMPLES = [];
for (let t = 0; t < PATH_META.total; t += 10) SAMPLES.push(pointAt(PATH_META, t));

function coverageOf(x, y, range) {
  let c = 0;
  for (const p of SAMPLES) {
    if (Math.hypot(p.x - x, p.y - y) <= range) c += 10;
  }
  // also cover flight path
  for (let t = 0; t < FLIGHT_META.total; t += 10) {
    const p = pointAt(FLIGHT_META, t);
    if (Math.hypot(p.x - x, p.y - y) <= range) c += 4;
  }
  return c;
}

const SPOT_INFO = SPOTS.map((s, i) => ({
  ...s, i,
  cov150: coverageOf(s.x, s.y, 150),
  cov220: coverageOf(s.x, s.y, 220),
}));

function threat(waveNum) {
  const t = { swarm: 0, armor: 0, stealth: 0, fast: 0, tank: 0, shield: 0, air: 0, boss: 0, slowImmune: 0, totalHp: 0, count: 0 };
  if (waveNum < 1 || waveNum > WAVES.length) return t;
  const w = WAVES[waveNum - 1];
  for (const g of w.groups) {
    const d = ENEMY_TYPES[g.enemy];
    t.count += g.count;
    t.totalHp += d.hp * g.count;
    if (d.boss) t.boss += g.count;
    if (d.stealth) t.stealth += g.count;
    if (d.armor >= 4) t.armor += g.count;
    if (d.speed >= 100) t.fast += g.count;
    if (d.hp >= 150) t.tank += g.count;
    if (d.shield || d.shieldPulse) t.shield += g.count;
    if (d.flying) t.air += g.count;
    if (d.slowImmune) t.slowImmune += g.count;
    if (d.hp <= 30 && g.count >= 8) t.swarm += g.count;
  }
  return t;
}

const FILL_ORDER = [
  'vent', 'vent', 'anemone', 'vent', 'kelp', 'harpoon', 'jelly',
  'vent', 'anemone', 'sonar', 'jelly', 'harpoon', 'lure', 'sonar',
  'vent', 'jelly', 'anemone', 'harpoon', 'kelp', 'jelly', 'sonar',
  'vent', 'anemone', 'lure', 'harpoon', 'jelly', 'sonar', 'vent',
];

function wantBuild(sim, upcoming) {
  const th = threat(upcoming);
  const th2 = threat(upcoming + 1);
  const has = (role) => sim.towers.some((t) => TOWER_TYPES[t.type].role === role);
  const countType = (id) => sim.towers.filter((t) => t.type === id).length;

  // Priority by upcoming threat
  if (th.stealth > 0 && countType('sonar') < Math.ceil(th.stealth / 4)) return 'sonar';
  if (th.armor >= 4 && countType('harpoon') < Math.ceil(th.armor / 5)) return 'harpoon';
  if (th.swarm >= 12 && countType('jelly') < Math.ceil(th.swarm / 14)) return 'jelly';
  if (th.shield >= 2 && countType('sonar') < 1) return 'sonar';
  if (th.boss > 0 && countType('harpoon') < 3) return 'harpoon';
  if (th.fast >= 4 && countType('anemone') < Math.ceil(th.fast / 5)) return 'anemone';

  const totals = {
    vent: countType('vent'), anemone: countType('anemone'), sonar: countType('sonar'),
    jelly: countType('jelly'), harpoon: countType('harpoon'), lure: countType('lure'), kelp: countType('kelp'),
  };
  const idealMix = (w) => {
    // grow the mix with the game
    const n = Math.min(28, 4 + Math.floor(w * 1.15));
    return {
      vent: Math.ceil(n * 0.22),
      anemone: Math.ceil(n * 0.14),
      sonar: Math.ceil(n * 0.13),
      jelly: Math.ceil(n * 0.16),
      harpoon: Math.ceil(n * 0.16),
      lure: Math.ceil(n * 0.09),
      kelp: Math.ceil(n * 0.10),
    };
  };
  const ideal = idealMix(upcoming);
  // pick the most under-represented affordable
  let best = null, bestScore = -1e9;
  for (const [type, want] of Object.entries(ideal)) {
    const def = TOWER_TYPES[type];
    const deficit = want - totals[type];
    if (deficit <= 0) continue;
    const score = deficit * 10 - def.cost * 0.01;
    if (score > bestScore) { bestScore = score; best = type; }
  }
  return best || 'vent';
}

function pickSpot(sim, range, reserved = new Set()) {
  const taken = new Set(sim.towers.map((t) => `${t.x},${t.y}`));
  for (const r of reserved) if (r.startsWith('spot:')) taken.add(r.slice(5));
  const candidates = SPOT_INFO.filter((s) => !taken.has(`${s.x},${s.y}`));
  if (!candidates.length) return null;
  // score: coverage + synergy with existing towers (adjacent kelp etc.)
  let best = null, bestScore = -1e9;
  for (const s of candidates) {
    let score = s.cov150;
    // reward spots near existing kelp
    for (const t of sim.towers) {
      const d = Math.hypot(t.x - s.x, t.y - s.y);
      if (t.type === 'kelp' && d <= 160) score += 20;
      if (d < 200) score += 4; // clustering around corners
    }
    if (score > bestScore) { bestScore = score; best = s; }
  }
  return best;
}

function bestUpgrade(sim, credits = sim.credits, reserved = new Set()) {
  // Upgrade the tower that most needs it, preferring impactful ids
  let best = null, bestScore = -1e9;
  const urgency = {
    'sonar.resonance': 8, 'sonar.disruption': 9, 'sonar.cascade': 7, 'sonar.nullfield': 8,
    'jelly.storm': 8, 'jelly.stasis': 7, 'jelly.tempest': 6, 'jelly.absolute': 7,
    'harpoon.barbed': 8, 'harpoon.rail': 7, 'harpoon.harvest': 6, 'harpoon.gauss': 6,
    'anemone.nematocyst': 6, 'anemone.hypothermia': 7, 'anemone.glacial': 8, 'anemone.colony': 5,
    'vent.superheated': 5, 'vent.geyser': 6, 'vent.inferno': 5, 'vent.eruption': 6,
    'kelp.canopy': 7, 'kelp.grove': 7, 'kelp.spore': 5, 'kelp.bloom': 5,
    'lure.whirlpool': 6, 'lure.terror': 5, 'lure.maelstrom': 5, 'lure.abyss': 4,
  };
  for (const t of sim.towers) {
    const opts = nextUpgradeIds(t);
    for (const id of opts) {
      const pur = PURCHASES.find((p) => p.id === id);
      if (!pur) continue;
      if (pur.cost > credits) continue;
      if (reserved.has(`upgrade:${id}:${t.x},${t.y}`)) continue;
      if (reserved.has(`tower:${t.x},${t.y}`)) continue;
      const score = (urgency[id] || 5) * 12 - pur.cost * 0.04 + (t.damage > 200 ? 8 : 0);
      if (score > bestScore) { bestScore = score; best = { t, id, cost: pur.cost }; }
    }
  }
  return best;
}

export function runBot(seed = 1) {
  const sim = new Sim(seed, {});
  const orders = [];

  // Record with an exact delay from wave start so play() replays identically.
  const buy = (s, p) => {
    const r = s.applyOrder(p);
    if (!r.ok) return false;
    orders.push({
      wave: Math.max(1, s.wave),
      at: Math.round(s.time * 60) / 60,
      action: p.action,
      tower: p.tower,
      x: p.x,
      y: p.y,
    });
    return true;
  };

  sim.beforeOrders = (s) => {
    for (let k = 0; k < 12; k++) {
      if (!spendOnce(s, s.wave, buy)) break;
    }
  };

  for (let i = 0; i < 60 * 60 * 55; i++) {
    if (i % 15 === 0 && sim.status === 'playing' && sim.wave > 0) {
      for (let k = 0; k < 4; k++) {
        if (!spendOnce(sim, sim.wave, buy)) break;
      }
    }
    sim.step(1 / 60);
    if (sim.status !== 'playing') break;
  }
  return { orders, result: sim.result(), sim };
}

function spendOnce(sim, wave, buy) {
  const up = bestUpgrade(sim);
  const buildType = wantBuild(sim, wave + 1);
  const buildDef = TOWER_TYPES[buildType];
  const spot = pickSpot(sim, 150);
  const wantNew = sim.towers.length < Math.min(SPOTS.length, 5 + wave * 1.1);

  if (wantNew && spot && sim.credits >= buildDef.cost) {
    return buy(sim, { wave, action: 'build', tower: buildType, x: spot.x, y: spot.y });
  }
  if (up && sim.credits >= up.cost) {
    return buy(sim, { wave, action: 'upgrade', tower: up.id, x: up.t.x, y: up.t.y });
  }
  if (spot && sim.credits >= buildDef.cost) {
    return buy(sim, { wave, action: 'build', tower: buildType, x: spot.x, y: spot.y });
  }
  return false;
}

// CLI
const isMain = process.argv[1] && process.argv[1].includes('playbot');
const mode = isMain ? (process.argv[2] || 'bot') : 'none';
if (isMain) {
if (mode === 'bot' || mode === 'scan' || mode === 'win') {
  const seeds = mode === 'scan' ? [1, 2, 3, 4, 5, 7, 11, 13, 17, 23, 31, 41] : [1];
  for (const seed of seeds) {
    const { orders, result } = runBot(seed);
    console.log(`seed ${seed}: wave=${result.wave} lives=${result.lives} won=${result.won} kills=${result.kills} leaks=${result.leaks} credits=${result.credits} orders=${orders.length}`);
    if (mode === 'win' && seed === 1) {
      console.log('---ORDERS---');
      console.log(JSON.stringify(orders, null, 0));
    }
  }
}
}
