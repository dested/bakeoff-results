import type { GameEngine } from './engine';
import { PRNG } from '../prng';

export interface MonkeyResult {
  actions: number;
  reactions: number;
  longestQuiet: number;
  stuck: boolean;
}

/**
 * Deterministic, ultra-fast random tapping & dragging simulator for testing
 * hours of wild five-year-old touch input (`window.__kid.monkey(seed, seconds)`).
 */
export function runMonkey(
  engine: GameEngine,
  seed: number = 1,
  seconds: number = 60
): MonkeyResult {
  const duration = Math.max(0.1, Number(seconds) || 60);
  const fuzzer = new PRNG(Math.floor(Number(seed) || 1));

  // Preserve real-time engine preferences while running headless simulation fast
  const prevPersist = engine.persistEnabled;
  const prevParentCb = engine.onOpenParentGate;
  engine.persistEnabled = false;
  engine.sound.setMuted(true);
  engine.parentModalOpen = false;
  engine.parentHoldPointerId = null;
  engine.parentHoldProgress = 0;
  engine.onOpenParentGate = null;

  // Use deterministic RNG inside engine too
  engine.rng.seed((Math.floor(Number(seed) || 1) ^ 0x517cc1b7) >>> 0);

  const dt = 0.05; // 20Hz simulation step -> 72,000 steps per hour (~180ms total!)
  let elapsed = 0;
  let actions = 0;
  let reactions = 0;
  let longestQuiet = 0;
  let quietStreakStart: number | null = null;
  let consecutiveNoEffect = 0;
  let stuck = false;

  let nextActionAt = 0.1;
  let nextPointerId = 9000;

  interface ActiveDrag {
    pointerId: number;
    endTime: number;
    vx: number;
    vy: number;
    x: number;
    y: number;
  }
  const activeDrags: ActiveDrag[] = [];

  try {
    while (elapsed < duration) {
      const stepDt = Math.min(dt, duration - elapsed);
      engine.step(stepDt);
      elapsed += stepDt;

      const { width, height } = engine.layout;

      // Update any in-flight simulated multi-finger drags
      for (let i = activeDrags.length - 1; i >= 0; i--) {
        const d = activeDrags[i];
        d.x = Math.max(6, Math.min(width - 6, d.x + d.vx * stepDt));
        d.y = Math.max(6, Math.min(height - 6, d.y + d.vy * stepDt));
        engine.handlePointerMove(d.pointerId, d.x, d.y);
        if (elapsed >= d.endTime) {
          engine.handlePointerUp(d.pointerId);
          activeDrags.splice(i, 1);
        }
      }

      // Perform wild random taps & multi-finger drags!
      if (elapsed >= nextActionAt) {
        const fingerBurst = fuzzer.chance(0.22) ? fuzzer.int(2, 3) : 1;
        for (let f = 0; f < fingerBurst; f++) {
          const pid = nextPointerId++;
          const x = fuzzer.range(10, width - 10);
          const y = fuzzer.range(10, height - 10);

          const beforeReactions = engine.reactionCount;
          actions++;

          engine.handlePointerDown(pid, x, y);

          const isDrag = fuzzer.chance(0.32);
          if (isDrag) {
            const dragDur = fuzzer.range(0.15, 0.55);
            const tx = fuzzer.range(14, width - 14);
            const ty = fuzzer.range(14, height - 14);
            const drag: ActiveDrag = {
              pointerId: pid,
              endTime: Math.min(duration, elapsed + dragDur),
              vx: (tx - x) / dragDur,
              vy: (ty - y) / dragDur,
              x,
              y,
            };
            activeDrags.push(drag);
            // Immediate tiny move to register drag responsiveness
            engine.handlePointerMove(pid, x + drag.vx * 0.03, y + drag.vy * 0.03);
          } else {
            engine.handlePointerUp(pid);
          }

          if (engine.reactionCount > beforeReactions) {
            reactions++;
            consecutiveNoEffect = 0;
            if (quietStreakStart !== null) {
              longestQuiet = Math.max(longestQuiet, elapsed - quietStreakStart);
              quietStreakStart = null;
            }
          } else {
            consecutiveNoEffect++;
            if (quietStreakStart === null) {
              quietStreakStart = elapsed;
            } else {
              longestQuiet = Math.max(longestQuiet, elapsed - quietStreakStart);
            }
            if (consecutiveNoEffect >= 12) {
              stuck = true;
            }
          }
        }

        // Next tap between 0.18s and 0.72s later (wild kid rhythm!)
        nextActionAt = elapsed + fuzzer.range(0.18, 0.72);
      }

      // Periodic health & anti-NaN / anti-leak check
      if ((actions & 63) === 0) {
        if (!checkWorldHealthy(engine)) {
          stuck = true;
          break;
        }
      }
    }

    // Release any lingering drags cleanly
    for (const d of activeDrags) {
      engine.handlePointerUp(d.pointerId);
    }

    if (quietStreakStart !== null) {
      longestQuiet = Math.max(longestQuiet, elapsed - quietStreakStart);
    }

    if (longestQuiet > 5.0 || !checkWorldHealthy(engine)) {
      stuck = true;
    }
  } catch {
    stuck = true;
  } finally {
    engine.persistEnabled = prevPersist;
    engine.onOpenParentGate = prevParentCb;
    engine.sound.setMuted(false);
    engine.parentModalOpen = false;
  }

  return {
    actions,
    reactions,
    longestQuiet: Number(longestQuiet.toFixed(3)),
    stuck,
  };
}

function checkWorldHealthy(engine: GameEngine): boolean {
  if (!Number.isFinite(engine.simTime) || !Number.isFinite(engine.dayProgress)) {
    return false;
  }
  for (const u of engine.unicorns) {
    if (!Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.scale)) {
      return false;
    }
  }
  if (engine.particles.length > 500 || engine.bubbles.length > 100 || engine.rainbows.length > 20) {
    return false;
  }
  if (engine.parentModalOpen) {
    return false;
  }
  return true;
}
