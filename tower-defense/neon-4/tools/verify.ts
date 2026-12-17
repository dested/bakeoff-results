import { BUILD_SPOTS, nearestPointOnPath, PATH_LENGTH } from '../src/game/map';
import { GameEngine, FIXED_DT, runHeadlessGame } from '../src/game/engine';
import { TOWER_LIST } from '../src/game/towers';
import type { Order, TowerId } from '../src/game/types';
import { TOTAL_WAVES } from '../src/game/waves';

console.log(`Path length: ${PATH_LENGTH.toFixed(1)} px | Spots: ${BUILD_SPOTS.length}`);

// 1. Verify spot clearances
let clearanceIssues = 0;
for (const s of BUILD_SPOTS) {
  const np = nearestPointOnPath(s.x, s.y);
  if (np.distance < 52) {
    console.log(`  WARN spot ${s.id} (${s.label}) too close to canal: ${np.distance.toFixed(1)}px`);
    clearanceIssues++;
  }
  for (const other of BUILD_SPOTS) {
    if (other.id <= s.id) continue;
    const d = Math.hypot(s.x - other.x, s.y - other.y);
    if (d < 68) {
      console.log(`  WARN spots ${s.id} & ${other.id} too close: ${d.toFixed(1)}px`);
      clearanceIssues++;
    }
  }
}
console.log(`Clearance issues: ${clearanceIssues}`);

// Helper: generate mono-tower spam orders (as often as affordable across prime spots)
const PRIME_SPOT_ORDER = [4, 3, 2, 1, 14, 15, 10, 11, 8, 9, 12, 19, 5, 6, 0, 16, 20, 13, 7, 17, 18, 21, 22, 23];

function makeMonoSpamOrders(tower: TowerId, upgradeMode: 'none' | 'a' | 'b'): Order[] {
  const orders: Order[] = [];
  // Spam builds early and often across wave 1..30
  for (let i = 0; i < PRIME_SPOT_ORDER.length; i++) {
    const sp = BUILD_SPOTS[PRIME_SPOT_ORDER[i]];
    orders.push({ wave: 1, action: 'build', tower, x: sp.x, y: sp.y });
    if (upgradeMode !== 'none') {
      orders.push({ wave: Math.min(30, 3 + Math.floor(i / 2)), action: 'upgrade', tower: `${tower}:${upgradeMode}`, x: sp.x, y: sp.y });
      orders.push({ wave: Math.min(30, 8 + Math.floor(i / 2)), action: 'upgrade', tower: `${tower}:${upgradeMode}`, x: sp.x, y: sp.y });
    }
  }
  return orders;
}

// Also test interleaved build-then-upgrade mono spam (the strongest possible mono-tower play!)
function makeMonoSmartOrders(tower: TowerId, branch: 'a' | 'b'): Order[] {
  const orders: Order[] = [];
  for (let i = 0; i < 12; i++) {
    const sp = BUILD_SPOTS[PRIME_SPOT_ORDER[i]];
    const w = 1 + i;
    orders.push({ wave: w, action: 'build', tower, x: sp.x, y: sp.y });
    orders.push({ wave: w, action: 'upgrade', tower: `${tower}:${branch}`, x: sp.x, y: sp.y });
    if (i < 6) {
      orders.push({ wave: w + 1, action: 'upgrade', tower: `${tower}:${branch}`, x: sp.x, y: sp.y });
    }
  }
  return orders;
}

console.log('\n=== MONO-TOWER BALANCE TESTS (ALL MUST LOSE <= WAVE 15) ===');
let monoFail = 0;
for (const def of TOWER_LIST) {
  const rNone = runHeadlessGame(1, makeMonoSpamOrders(def.id, 'none'));
  const rA = runHeadlessGame(1, makeMonoSmartOrders(def.id, 'a'));
  const rB = runHeadlessGame(1, makeMonoSmartOrders(def.id, 'b'));
  const maxW = Math.max(rNone.wave, rA.wave, rB.wave);
  const ok = !rNone.won && !rA.won && !rB.won && maxW <= 15;
  if (!ok) monoFail++;
  console.log(
    `  ${def.id.padEnd(8)} (cost ${def.cost}): base-spam=W${rNone.wave} | smart-A=W${rA.wave} | smart-B=W${rB.wave} -> ${ok ? 'PASS' : 'FAIL (>W15!)'}`
  );
}

// 3. Test "thoughtful first-time player" (builds varied towers without deep synergy/counter mastery)
function makeFirstTimerOrders(): Order[] {
  const S = (id: number) => BUILD_SPOTS[id];
  // A thoughtful first-time player builds variety, reads the wave preview for Cloaked Moths (builds Mist),
  // upgrades a few towers, but doesn't optimize Sun-Plinth synergies, Sovereign anti-heal, or Apex boss counters!
  return [
    { wave: 1, action: 'build', tower: 'sundew', x: S(3).x, y: S(3).y },
    { wave: 1, action: 'build', tower: 'bramble', x: S(4).x, y: S(4).y },
    { wave: 3, action: 'build', tower: 'needle', x: S(1).x, y: S(1).y },
    { wave: 5, action: 'build', tower: 'voltaic', x: S(14).x, y: S(14).y },
    { wave: 6, action: 'build', tower: 'sundew', x: S(8).x, y: S(8).y },
    { wave: 8, action: 'build', tower: 'mist', x: S(2).x, y: S(2).y },
    { wave: 9, action: 'build', tower: 'mist', x: S(15).x, y: S(15).y },
    { wave: 10, action: 'upgrade', tower: 'bramble:a', x: S(4).x, y: S(4).y },
    { wave: 11, action: 'upgrade', tower: 'sundew:a', x: S(3).x, y: S(3).y },
    { wave: 12, action: 'build', tower: 'kiln', x: S(10).x, y: S(10).y },
    { wave: 13, action: 'upgrade', tower: 'needle:a', x: S(1).x, y: S(1).y },
    { wave: 14, action: 'upgrade', tower: 'voltaic:a', x: S(14).x, y: S(14).y },
    { wave: 15, action: 'build', tower: 'bramble', x: S(11).x, y: S(11).y },
    { wave: 16, action: 'upgrade', tower: 'kiln:a', x: S(10).x, y: S(10).y },
    { wave: 17, action: 'build', tower: 'needle', x: S(19).x, y: S(19).y },
    { wave: 18, action: 'upgrade', tower: 'mist:a', x: S(2).x, y: S(2).y },
    { wave: 19, action: 'build', tower: 'voltaic', x: S(20).x, y: S(20).y },
    { wave: 20, action: 'upgrade', tower: 'bramble:a', x: S(11).x, y: S(11).y },
    { wave: 21, action: 'upgrade', tower: 'needle:a', x: S(19).x, y: S(19).y },
    { wave: 22, action: 'upgrade', tower: 'voltaic:a', x: S(20).x, y: S(20).y },
  ];
}

function runWithTelemetry(label: string, orders: Order[], seed = 1) {
  const t0 = performance.now();
  const engine = new GameEngine(seed, true);
  const queue = orders.map((o, idx) => ({ order: o, idx, done: false }));
  queue.sort((a, b) => a.order.wave - b.order.wave || a.idx - b.idx);

  const process = (w: number) => {
    let prog = true;
    while (prog) {
      prog = false;
      let blocked = false;
      for (const it of queue) {
        if (it.done || it.order.wave > w) continue;
        if (blocked && it.order.action !== 'sell') continue;
        const r = engine.executeSingleOrder(it.order, false);
        if (r === 'done' || r === 'invalid') {
          it.done = true;
          prog = true;
        } else {
          blocked = true;
        }
      }
    }
  };

  let livesAtWave: string[] = [];
  for (let w = 1; w <= TOTAL_WAVES; w++) {
    process(w);
    engine.startNextWave(false);
    let ticks = 0;
    let lastDew = engine.dew;
    while (engine.waveActive && !engine.lost && !engine.won && ticks < 60 * 240) {
      engine.step(FIXED_DT, false);
      ticks++;
      if (engine.dew !== lastDew) {
        lastDew = engine.dew;
        process(w);
      }
    }
    if (w % 5 === 0 || engine.lost || engine.won) {
      livesAtWave.push(`W${w}:${engine.lives}♥/${engine.dew}d`);
    }
    if (engine.lost || engine.won) break;
  }

  const ms = (performance.now() - t0).toFixed(1);
  const unexecuted = queue.filter((q) => !q.done).length;
  console.log(`\n[${label}] -> wave=${engine.wave} lives=${engine.lives} won=${engine.won} (${ms}ms) | unexec=${unexecuted}`);
  console.log(`  Progress: ${livesAtWave.join(' | ')}`);
  console.log(`  Synergies: ${JSON.stringify(engine.reactionCounts)} (total=${engine.totalSynergies})`);
  if (engine.leaks.length > 0) {
    console.log(`  Recent leaks: ${engine.leaks.slice(0, 4).map((l) => `W${l.wave} ${l.enemyName} (${l.reason})`).join('; ')}`);
  }
}

runWithTelemetry('Thoughtful First-Timer', makeFirstTimerOrders(), 1);

// 4. Grandmaster Strategy A: "Galvanic Frost-Prism"
// Core philosophy: Early Nectar Lure economy -> Sovereign anti-heal + Rime Freeze + Storm Belljar + Fulminators + Crown Spectrum down North Sluice!
const S = (id: number) => BUILD_SPOTS[id];
const stratA: Order[] = [
  // W1: Sundew + Bramble at Hairpin terrace
  { wave: 1, action: 'build', tower: 'sundew', x: S(4).x, y: S(4).y },
  { wave: 1, action: 'build', tower: 'bramble', x: S(3).x, y: S(3).y },
  // W3: Mist at #2 covering upper & lower channels -> Nectar Lure greed!
  { wave: 3, action: 'build', tower: 'mist', x: S(2).x, y: S(2).y },
  { wave: 5, action: 'build', tower: 'voltaic', x: S(6).x, y: S(6).y },
  { wave: 6, action: 'upgrade', tower: 'mist:lure', x: S(2).x, y: S(2).y },
  // W7: Glass Needle on Sluice Overlook Sun-Plinth (#5) firing straight down the 985px straightaway!
  { wave: 7, action: 'build', tower: 'needle', x: S(5).x, y: S(5).y },
  // W8: Second Mist at Hairpin Sun-Plinth (#15) + Resonance Spire for W9 Veil-Moths!
  { wave: 8, action: 'build', tower: 'mist', x: S(15).x, y: S(15).y },
  { wave: 9, action: 'upgrade', tower: 'voltaic:spire', x: S(6).x, y: S(6).y },
  { wave: 10, action: 'upgrade', tower: 'bramble:roots', x: S(3).x, y: S(3).y },
  { wave: 11, action: 'upgrade', tower: 'needle:prism', x: S(5).x, y: S(5).y },
  { wave: 12, action: 'upgrade', tower: 'mist:frost', x: S(15).x, y: S(15).y },
  // W13: Capacitor at Cloister Hearth (#14) for Mirror Cicadas & Spore-Menders
  { wave: 13, action: 'build', tower: 'voltaic', x: S(14).x, y: S(14).y },
  { wave: 14, action: 'upgrade', tower: 'voltaic:capacitor', x: S(14).x, y: S(14).y },
  // W15: Sovereign Perfume on #2 (kills Mender heals + melts shields + 50% Dew!)
  { wave: 15, action: 'upgrade', tower: 'mist:sovereign', x: S(2).x, y: S(2).y },
  // W16: Second Resonance Spire at #10 + Hollow Syringe at #11 for airborne Menders/Moths/Matriarchs!
  { wave: 16, action: 'build', tower: 'voltaic', x: S(10).x, y: S(10).y },
  { wave: 16, action: 'upgrade', tower: 'voltaic:spire', x: S(10).x, y: S(10).y },
  { wave: 17, action: 'build', tower: 'needle', x: S(11).x, y: S(11).y },
  { wave: 17, action: 'upgrade', tower: 'needle:syringe', x: S(11).x, y: S(11).y },
  // W18: Fulminator Tier 3 on #14 + Ironwood Snare on #3 (Armor Shred + %HP boss killer for W20!)
  { wave: 18, action: 'upgrade', tower: 'voltaic:fulminator', x: S(14).x, y: S(14).y },
  { wave: 19, action: 'upgrade', tower: 'bramble:ironwood', x: S(3).x, y: S(3).y },
  { wave: 20, action: 'build', tower: 'kiln', x: S(12).x, y: S(12).y },
  { wave: 20, action: 'upgrade', tower: 'kiln:overdrive', x: S(12).x, y: S(12).y },
  // W20-21: Upgrade Cloister Rime & Storm Belljar + Crown Spectrum!
  { wave: 20, action: 'upgrade', tower: 'mist:rime', x: S(15).x, y: S(15).y },
  { wave: 21, action: 'upgrade', tower: 'voltaic:storm', x: S(6).x, y: S(6).y },
  { wave: 21, action: 'upgrade', tower: 'needle:crown', x: S(5).x, y: S(5).y },
  // W22: Repurpose early Sundew #4 -> sell and place a Fulminator on the Hairpin Sun-Plinth (#4)!
  { wave: 22, action: 'sell', tower: 'sundew', x: S(4).x, y: S(4).y },
  { wave: 22, action: 'build', tower: 'voltaic', x: S(4).x, y: S(4).y },
  { wave: 22, action: 'upgrade', tower: 'voltaic:capacitor', x: S(4).x, y: S(4).y },
  { wave: 22, action: 'upgrade', tower: 'voltaic:fulminator', x: S(4).x, y: S(4).y },
  // W23: Plague Orchid on #11 + Storm Belljar on #10 + Sun-Forge on #12!
  { wave: 23, action: 'upgrade', tower: 'needle:plague', x: S(11).x, y: S(11).y },
  { wave: 23, action: 'upgrade', tower: 'voltaic:storm', x: S(10).x, y: S(10).y },
  { wave: 24, action: 'upgrade', tower: 'kiln:sunforge', x: S(12).x, y: S(12).y },
  // W24-26: Second Ironwood Snare at #16 (Cloister bottom) + Canopy Barrage at #9 (airborne blitz W26!)
  { wave: 24, action: 'build', tower: 'bramble', x: S(16).x, y: S(16).y },
  { wave: 24, action: 'upgrade', tower: 'bramble:roots', x: S(16).x, y: S(16).y },
  { wave: 25, action: 'upgrade', tower: 'bramble:ironwood', x: S(16).x, y: S(16).y },
  { wave: 25, action: 'build', tower: 'bramble', x: S(9).x, y: S(9).y },
  { wave: 25, action: 'upgrade', tower: 'bramble:cluster', x: S(9).x, y: S(9).y },
  { wave: 26, action: 'upgrade', tower: 'bramble:canopy', x: S(9).x, y: S(9).y },
  // W26: Sovereign Mist at Orchid Gate (#19) so late Menders & Goliath can NEVER heal/shield at the end!
  { wave: 26, action: 'build', tower: 'mist', x: S(19).x, y: S(19).y },
  { wave: 26, action: 'upgrade', tower: 'mist:lure', x: S(19).x, y: S(19).y },
  { wave: 27, action: 'upgrade', tower: 'mist:sovereign', x: S(19).x, y: S(19).y },
  // W27-29: Final Approach Kill-Box (#20 Fulminator, #13 Crown Spectrum, #8 Sun-Forge Hearth, #1 Amber Mire!)
  { wave: 27, action: 'build', tower: 'voltaic', x: S(20).x, y: S(20).y },
  { wave: 27, action: 'upgrade', tower: 'voltaic:capacitor', x: S(20).x, y: S(20).y },
  { wave: 27, action: 'upgrade', tower: 'voltaic:fulminator', x: S(20).x, y: S(20).y },
  { wave: 28, action: 'build', tower: 'needle', x: S(13).x, y: S(13).y },
  { wave: 28, action: 'upgrade', tower: 'needle:prism', x: S(13).x, y: S(13).y },
  { wave: 28, action: 'upgrade', tower: 'needle:crown', x: S(13).x, y: S(13).y },
  { wave: 28, action: 'build', tower: 'kiln', x: S(8).x, y: S(8).y },
  { wave: 28, action: 'upgrade', tower: 'kiln:overdrive', x: S(8).x, y: S(8).y },
  { wave: 29, action: 'upgrade', tower: 'kiln:sunforge', x: S(8).x, y: S(8).y },
  { wave: 29, action: 'build', tower: 'voltaic', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'upgrade', tower: 'voltaic:capacitor', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'upgrade', tower: 'voltaic:fulminator', x: S(21).x, y: S(21).y },
  { wave: 30, action: 'build', tower: 'needle', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'needle:syringe', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'needle:plague', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'build', tower: 'bramble', x: S(17).x, y: S(17).y },
  { wave: 30, action: 'upgrade', tower: 'bramble:cluster', x: S(17).x, y: S(17).y },
  { wave: 30, action: 'upgrade', tower: 'bramble:canopy', x: S(17).x, y: S(17).y },
];

runWithTelemetry('Grandmaster Strat A (Galvanic Frost-Prism)', stratA, 1);

// 5. Grandmaster Strategy B: "Amber Hearth-Pyromancer"
// Core philosophy: Pitch Lobber -> Amber Mire + Zenith Crucible + Sun-Forge Hearth + Helios Beams + Ironwood Shred + Plague Orchid!
const stratB: Order[] = [
  { wave: 1, action: 'build', tower: 'sundew', x: S(3).x, y: S(3).y },
  { wave: 1, action: 'build', tower: 'bramble', x: S(4).x, y: S(4).y },
  { wave: 3, action: 'upgrade', tower: 'sundew:pitch', x: S(3).x, y: S(3).y },
  { wave: 5, action: 'build', tower: 'voltaic', x: S(6).x, y: S(6).y },
  { wave: 6, action: 'build', tower: 'kiln', x: S(2).x, y: S(2).y },
  // W8: Mist right between S(2) Kiln and S(6) Voltaic -> reveals Veil-Moths right in the kill-box!
  { wave: 8, action: 'build', tower: 'mist', x: S(12).x, y: S(12).y },
  { wave: 8, action: 'build', tower: 'mist', x: S(1).x, y: S(1).y },
  { wave: 9, action: 'upgrade', tower: 'voltaic:spire', x: S(6).x, y: S(6).y },
  { wave: 10, action: 'upgrade', tower: 'kiln:flare', x: S(2).x, y: S(2).y },
  { wave: 11, action: 'upgrade', tower: 'bramble:roots', x: S(4).x, y: S(4).y },
  { wave: 11, action: 'upgrade', tower: 'sundew:mire', x: S(3).x, y: S(3).y },
  { wave: 13, action: 'build', tower: 'sundew', x: S(15).x, y: S(15).y },
  { wave: 13, action: 'upgrade', tower: 'sundew:lens', x: S(15).x, y: S(15).y },
  { wave: 14, action: 'upgrade', tower: 'mist:lure', x: S(1).x, y: S(1).y },
  { wave: 15, action: 'upgrade', tower: 'mist:sovereign', x: S(1).x, y: S(1).y },
  { wave: 15, action: 'build', tower: 'needle', x: S(10).x, y: S(10).y },
  { wave: 16, action: 'upgrade', tower: 'needle:syringe', x: S(10).x, y: S(10).y },
  { wave: 16, action: 'build', tower: 'kiln', x: S(14).x, y: S(14).y },
  { wave: 17, action: 'upgrade', tower: 'kiln:overdrive', x: S(14).x, y: S(14).y },
  { wave: 18, action: 'upgrade', tower: 'bramble:ironwood', x: S(4).x, y: S(4).y },
  { wave: 19, action: 'upgrade', tower: 'sundew:helios', x: S(15).x, y: S(15).y },
  { wave: 19, action: 'upgrade', tower: 'kiln:zenith', x: S(2).x, y: S(2).y },
  { wave: 20, action: 'build', tower: 'voltaic', x: S(11).x, y: S(11).y },
  { wave: 20, action: 'upgrade', tower: 'voltaic:capacitor', x: S(11).x, y: S(11).y },
  { wave: 20, action: 'upgrade', tower: 'voltaic:fulminator', x: S(11).x, y: S(11).y },
  { wave: 21, action: 'upgrade', tower: 'kiln:sunforge', x: S(14).x, y: S(14).y },
  { wave: 21, action: 'upgrade', tower: 'needle:plague', x: S(10).x, y: S(10).y },
  { wave: 22, action: 'build', tower: 'sundew', x: S(9).x, y: S(9).y },
  { wave: 22, action: 'upgrade', tower: 'sundew:pitch', x: S(9).x, y: S(9).y },
  { wave: 23, action: 'upgrade', tower: 'sundew:mire', x: S(9).x, y: S(9).y },
  { wave: 23, action: 'upgrade', tower: 'voltaic:storm', x: S(6).x, y: S(6).y },
  { wave: 24, action: 'build', tower: 'sundew', x: S(19).x, y: S(19).y },
  { wave: 24, action: 'upgrade', tower: 'sundew:lens', x: S(19).x, y: S(19).y },
  { wave: 24, action: 'upgrade', tower: 'sundew:helios', x: S(19).x, y: S(19).y },
  { wave: 25, action: 'build', tower: 'kiln', x: S(20).x, y: S(20).y },
  { wave: 25, action: 'upgrade', tower: 'kiln:flare', x: S(20).x, y: S(20).y },
  { wave: 25, action: 'upgrade', tower: 'kiln:zenith', x: S(20).x, y: S(20).y },
  { wave: 26, action: 'build', tower: 'bramble', x: S(8).x, y: S(8).y },
  { wave: 26, action: 'upgrade', tower: 'bramble:cluster', x: S(8).x, y: S(8).y },
  { wave: 26, action: 'upgrade', tower: 'bramble:canopy', x: S(8).x, y: S(8).y },
  { wave: 26, action: 'upgrade', tower: 'mist:lure', x: S(12).x, y: S(12).y },
  { wave: 26, action: 'upgrade', tower: 'mist:sovereign', x: S(12).x, y: S(12).y },
  { wave: 27, action: 'build', tower: 'bramble', x: S(16).x, y: S(16).y },
  { wave: 27, action: 'upgrade', tower: 'bramble:roots', x: S(16).x, y: S(16).y },
  { wave: 27, action: 'upgrade', tower: 'bramble:ironwood', x: S(16).x, y: S(16).y },
  { wave: 28, action: 'build', tower: 'voltaic', x: S(21).x, y: S(21).y },
  { wave: 28, action: 'upgrade', tower: 'voltaic:capacitor', x: S(21).x, y: S(21).y },
  { wave: 28, action: 'upgrade', tower: 'voltaic:fulminator', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'build', tower: 'needle', x: S(5).x, y: S(5).y },
  { wave: 29, action: 'upgrade', tower: 'needle:prism', x: S(5).x, y: S(5).y },
  { wave: 29, action: 'upgrade', tower: 'needle:crown', x: S(5).x, y: S(5).y },
  { wave: 29, action: 'build', tower: 'sundew', x: S(13).x, y: S(13).y },
  { wave: 29, action: 'upgrade', tower: 'sundew:lens', x: S(13).x, y: S(13).y },
  { wave: 30, action: 'upgrade', tower: 'sundew:helios', x: S(13).x, y: S(13).y },
  { wave: 30, action: 'build', tower: 'kiln', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'kiln:flare', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'kiln:zenith', x: S(18).x, y: S(18).y },
];

runWithTelemetry('Grandmaster Strat B (Amber Hearth-Pyromancer)', stratB, 1);

// 6. Grandmaster Strategy C: "Pure Frost-Shatter Prism" (NO Plague Orchid! Wins via Rime Freeze + Crown Spectrum + Canopy Shatter + Storm/Fulminator!)
const stratC: Order[] = [
  { wave: 1, action: 'build', tower: 'sundew', x: S(4).x, y: S(4).y },
  { wave: 1, action: 'build', tower: 'bramble', x: S(3).x, y: S(3).y },
  { wave: 3, action: 'build', tower: 'mist', x: S(2).x, y: S(2).y },
  { wave: 5, action: 'build', tower: 'voltaic', x: S(6).x, y: S(6).y },
  { wave: 6, action: 'upgrade', tower: 'mist:lure', x: S(2).x, y: S(2).y },
  { wave: 7, action: 'build', tower: 'needle', x: S(5).x, y: S(5).y },
  { wave: 8, action: 'build', tower: 'mist', x: S(15).x, y: S(15).y },
  { wave: 9, action: 'upgrade', tower: 'voltaic:spire', x: S(6).x, y: S(6).y },
  { wave: 10, action: 'upgrade', tower: 'bramble:roots', x: S(3).x, y: S(3).y },
  { wave: 11, action: 'upgrade', tower: 'needle:prism', x: S(5).x, y: S(5).y },
  { wave: 12, action: 'upgrade', tower: 'mist:frost', x: S(15).x, y: S(15).y },
  { wave: 13, action: 'build', tower: 'voltaic', x: S(14).x, y: S(14).y },
  { wave: 13, action: 'upgrade', tower: 'voltaic:spire', x: S(14).x, y: S(14).y },
  { wave: 14, action: 'upgrade', tower: 'mist:sovereign', x: S(2).x, y: S(2).y },
  { wave: 15, action: 'build', tower: 'voltaic', x: S(10).x, y: S(10).y },
  { wave: 15, action: 'upgrade', tower: 'voltaic:capacitor', x: S(10).x, y: S(10).y },
  { wave: 16, action: 'upgrade', tower: 'needle:crown', x: S(5).x, y: S(5).y },
  { wave: 17, action: 'upgrade', tower: 'mist:rime', x: S(15).x, y: S(15).y },
  { wave: 17, action: 'build', tower: 'needle', x: S(12).x, y: S(12).y },
  { wave: 18, action: 'upgrade', tower: 'needle:prism', x: S(12).x, y: S(12).y },
  { wave: 18, action: 'upgrade', tower: 'voltaic:fulminator', x: S(10).x, y: S(10).y },
  { wave: 19, action: 'upgrade', tower: 'bramble:ironwood', x: S(3).x, y: S(3).y },
  { wave: 19, action: 'build', tower: 'kiln', x: S(11).x, y: S(11).y },
  { wave: 19, action: 'upgrade', tower: 'kiln:overdrive', x: S(11).x, y: S(11).y },
  { wave: 20, action: 'upgrade', tower: 'voltaic:storm', x: S(6).x, y: S(6).y },
  { wave: 20, action: 'upgrade', tower: 'needle:crown', x: S(12).x, y: S(12).y },
  { wave: 21, action: 'upgrade', tower: 'voltaic:storm', x: S(14).x, y: S(14).y },
  { wave: 21, action: 'build', tower: 'bramble', x: S(1).x, y: S(1).y },
  { wave: 21, action: 'upgrade', tower: 'bramble:cluster', x: S(1).x, y: S(1).y },
  { wave: 22, action: 'upgrade', tower: 'bramble:canopy', x: S(1).x, y: S(1).y },
  { wave: 22, action: 'upgrade', tower: 'kiln:sunforge', x: S(11).x, y: S(11).y },
  { wave: 22, action: 'upgrade', tower: 'sundew:pitch', x: S(4).x, y: S(4).y },
  { wave: 23, action: 'upgrade', tower: 'sundew:mire', x: S(4).x, y: S(4).y },
  { wave: 23, action: 'build', tower: 'mist', x: S(19).x, y: S(19).y },
  { wave: 23, action: 'upgrade', tower: 'mist:frost', x: S(19).x, y: S(19).y },
  { wave: 24, action: 'upgrade', tower: 'mist:rime', x: S(19).x, y: S(19).y },
  { wave: 24, action: 'build', tower: 'voltaic', x: S(20).x, y: S(20).y },
  { wave: 24, action: 'upgrade', tower: 'voltaic:capacitor', x: S(20).x, y: S(20).y },
  { wave: 25, action: 'upgrade', tower: 'voltaic:fulminator', x: S(20).x, y: S(20).y },
  { wave: 25, action: 'build', tower: 'bramble', x: S(16).x, y: S(16).y },
  { wave: 25, action: 'upgrade', tower: 'bramble:roots', x: S(16).x, y: S(16).y },
  { wave: 26, action: 'upgrade', tower: 'bramble:ironwood', x: S(16).x, y: S(16).y },
  { wave: 26, action: 'build', tower: 'bramble', x: S(9).x, y: S(9).y },
  { wave: 26, action: 'upgrade', tower: 'bramble:cluster', x: S(9).x, y: S(9).y },
  { wave: 27, action: 'upgrade', tower: 'bramble:canopy', x: S(9).x, y: S(9).y },
  { wave: 27, action: 'build', tower: 'kiln', x: S(8).x, y: S(8).y },
  { wave: 27, action: 'upgrade', tower: 'kiln:flare', x: S(8).x, y: S(8).y },
  { wave: 28, action: 'upgrade', tower: 'kiln:zenith', x: S(8).x, y: S(8).y },
  { wave: 28, action: 'build', tower: 'voltaic', x: S(21).x, y: S(21).y },
  { wave: 28, action: 'upgrade', tower: 'voltaic:capacitor', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'upgrade', tower: 'voltaic:fulminator', x: S(21).x, y: S(21).y },
  { wave: 29, action: 'build', tower: 'needle', x: S(13).x, y: S(13).y },
  { wave: 29, action: 'upgrade', tower: 'needle:prism', x: S(13).x, y: S(13).y },
  { wave: 30, action: 'upgrade', tower: 'needle:crown', x: S(13).x, y: S(13).y },
  { wave: 30, action: 'build', tower: 'voltaic', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'voltaic:capacitor', x: S(18).x, y: S(18).y },
  { wave: 30, action: 'upgrade', tower: 'voltaic:fulminator', x: S(18).x, y: S(18).y },
];

runWithTelemetry('Grandmaster Strat C (Frost-Shatter Prism — Zero Plague)', stratC, 1);

// Determinism check across repeated runs
const d1 = runHeadlessGame(1, stratC);
const d2 = runHeadlessGame(1, stratC);
const d3 = runHeadlessGame(1, stratA);
const d4 = runHeadlessGame(1, stratB);
console.log('\n=== DETERMINISM & MULTI-SEED CHECK ===');
console.log('Strat C repeat 1 vs 2:', JSON.stringify(d1), '===', JSON.stringify(d2), '->', JSON.stringify(d1) === JSON.stringify(d2));
console.log('Strat A seed 1:', JSON.stringify(d3), '| Strat B seed 1:', JSON.stringify(d4));
for (const seed of [1, 2, 3, 7, 42]) {
  console.log(`  Seed ${seed}: StratC=${JSON.stringify(runHeadlessGame(seed, stratC))} | Lazy=${JSON.stringify(runHeadlessGame(seed, makeMonoSpamOrders('sundew', 'none')))}`);
}

if (monoFail > 0) {
  console.log(`\nNOTE: ${monoFail} mono-tower strategies survived past wave 15 — tighten balance!`);
}
