/**
 * The ant. Everything an ant decides is decided in this file.
 *
 * Look at the imports: arithmetic and the random generator, nothing else. An
 * ant is handed its own memory and a small packet of senses, all measured
 * relative to its own body (f = forward, l = to its left). It is never given a
 * position, a compass, the load's pose, the walls' layout or where the exit is.
 * If it is not in `GripSenses` or `WalkSenses`, an ant cannot know it.
 * RULES.md describes the same rules in words, with the same numbers.
 */
import { atan2, cos, exp, sin } from './exact.ts';
import type { Rng } from './rng.ts';

/** What an ant holding the load can feel. */
export interface GripSenses {
  /** Its own movement as the load carries it along, cm/s. */
  moveF: number; moveL: number;
  /** How fast it is being turned, rad/s (left positive). */
  turn: number;
  /** Scent at the left antenna, the right antenna and the head. */
  smellL: number; smellR: number; smellC: number;
  /** How far its tail is swung from straight out of the load, rad. */
  bend: number;
}

/** What a walking ant can feel, all within a few body lengths. */
export interface WalkSenses {
  /** Scent, as above. A walking ant only uses its strength, not its direction. */
  smellL: number; smellR: number; smellC: number;
  /** Distance to a wall along three feelers, capped at `FEELER`. */
  wallF: number; wallL: number; wallR: number;
  /** Is the load within `LOAD_SMELL`, and which way is its nearest edge. */
  load: boolean; loadF: number; loadL: number;
  /** Is there a free place to bite right here. */
  spot: boolean;
}

export const FEELER = 0.6;        // two body lengths
export const LOAD_SMELL = 0.9;    // three body lengths

/** Everything an ant remembers. */
export interface Mind {
  holding: boolean;
  /** Which way it wants to go, relative to its body. Length is 0 to 1. */
  wantF: number; wantL: number;
  /** How sure it is. A sure ant ignores how the load moves. */
  nerve: number;
  /** Builds while it strains and nothing gives. At 1 it changes its mind. */
  doubt: number;
  /** Seconds of straining it will put up with. Redrawn each time. */
  patience: number;
  /** Smoothed memory of its own movement, about half a second long. */
  feltF: number; feltL: number;
  /** Seconds until it next tests the scent. */
  sniffIn: number;
  /** Seconds until it tires and lets go; when walking, until it will bite again. */
  clock: number;
  /** Walking: current turn habit, rad/s. */
  veer: number;
}

export interface GripAct { pull: number; swing: number; letGo: boolean; changed: boolean }
export interface WalkAct { speed: number; turn: number; bite: boolean; goIn: boolean }

/** The numbers behind the rules. Same for every ant, every seed. */
export const NATURE = {
  gripTime: 26,        // mean seconds an ant holds on
  restTime: 4,         // mean seconds it ignores the load after letting go
  sniffEvery: 16,      // mean seconds between scent tests while holding
  nerveFade: 3,        // seconds for sureness to fade
  follow: 2.5,         // per second, how fast an unsure ant adopts the load's motion
  wander: 0.5,         // rad per root-second, drift of the wanted direction
  still: 0.07,         // cm/s along its want that counts as "something gives"
  patience: 3,         // mean seconds of straining before doubt wins
  turnBack: 0.9,       // rad, spread around straight-back when it changes its mind
  backNerve: 0.9,      // how sure it is after changing its mind
  quit: 0.12,          // chance it lets go instead of changing its mind
  reach: 1.35,         // rad, how far round it can swing its tail to pull
  swingRate: 5,        // rad/s
  walk: 2.6,           // cm/s
  bite: 2.2,           // per second, chance to bite at a free spot
  home: 0.68,          // scent this strong means home: no need to carry any further
  goIn: 0.6,           // per second, chance to walk in when at the door
};

export function newMind(rng: Rng): Mind {
  const a = rng.range(-Math.PI, Math.PI);
  return {
    holding: false, wantF: cos(a), wantL: sin(a), nerve: 0, doubt: 0,
    patience: NATURE.patience * rng.range(0.5, 1.5), feltF: 0, feltL: 0,
    sniffIn: rng.wait(NATURE.sniffEvery), clock: rng.range(0, 1), veer: 0,
  };
}

const unit = (f: number, l: number): [number, number] => {
  const n = Math.sqrt(f * f + l * l) || 1;
  return [f / n, l / n];
};

/** Turn the remembered direction by an angle (left positive). */
function turnWant(m: Mind, a: number): void {
  const c = cos(a), s = sin(a), f = m.wantF, l = m.wantL;
  m.wantF = c * f - s * l; m.wantL = s * f + c * l;
}

/** Rule 1. Which way does the scent climb? Three readings, one noisy guess. */
function sniff(m: Mind, s: { smellL: number; smellR: number; smellC: number }): void {
  const up = ((s.smellL + s.smellR) / 2 - s.smellC) / ANTENNA_F;
  const left = (s.smellL - s.smellR) / (2 * ANTENNA_L);
  [m.wantF, m.wantL] = unit(up, left);
}
/** Where the antenna tips sit relative to the head, cm. */
export const ANTENNA_F = 0.26, ANTENNA_L = 0.16;

/** The moment an ant bites on: test the scent, be sure of it, start fresh. */
export function onBite(m: Mind, s: GripSenses, rng: Rng): void {
  m.holding = true;
  sniff(m, s);
  m.nerve = 1; m.doubt = 0; m.feltF = m.feltL = 0;
  m.patience = NATURE.patience * rng.range(0.5, 1.5);
  m.sniffIn = rng.wait(NATURE.sniffEvery);
  m.clock = rng.wait(NATURE.gripTime);
}

/** The moment it lets go, by choice or because it was squeezed off. */
export function onLetGo(m: Mind, rng: Rng): void {
  m.holding = false;
  m.clock = 0.5 + rng.wait(NATURE.restTime);
  m.nerve = m.doubt = 0;
}

/** One decision of an ant that is holding the load. */
export function carry(m: Mind, s: GripSenses, dt: number, rng: Rng): GripAct {
  // It feels itself being turned, so it can keep wanting the same way. The
  // correction is only as good as its sense of turning; `wander` below adds drift.
  turnWant(m, -s.turn * dt);

  // Rule 2. Follow: an unsure ant comes to want the way it is being moved.
  const a = Math.min(1, dt / 0.5);
  m.feltF += (s.moveF - m.feltF) * a;
  m.feltL += (s.moveL - m.feltL) * a;
  const speed = Math.sqrt(m.feltF * m.feltF + m.feltL * m.feltL);
  if (speed > NATURE.still) {
    const k = Math.min(1, NATURE.follow * (1 - m.nerve) * dt);
    m.wantF += (m.feltF / speed - m.wantF) * k;
    m.wantL += (m.feltL / speed - m.wantL) * k;
    [m.wantF, m.wantL] = unit(m.wantF, m.wantL);
  }
  m.nerve *= exp(-dt / NATURE.nerveFade);
  turnWant(m, NATURE.wander * Math.sqrt(dt) * rng.gauss());

  // Rule 1. Now and then it tests the scent and is sure again for a while.
  m.sniffIn -= dt;
  if (m.sniffIn <= 0) {
    sniff(m, s);
    m.nerve = 1;
    m.sniffIn = rng.wait(NATURE.sniffEvery);
  }

  // Rule 3. Doubt: straining with nothing giving wears it down.
  let letGo = false, changed = false;
  const gives = m.feltF * m.wantF + m.feltL * m.wantL > NATURE.still;
  m.doubt = gives ? Math.max(0, m.doubt - dt / 1.5) : m.doubt + dt / m.patience;
  if (m.doubt >= 1) {
    m.doubt = 0;
    m.patience = NATURE.patience * rng.range(0.5, 1.5);
    if (rng.next() < NATURE.quit) letGo = true;
    else {
      turnWant(m, Math.PI + NATURE.turnBack * rng.gauss());
      m.nerve = NATURE.backNerve;
      changed = true;
      m.sniffIn = Math.max(m.sniffIn, rng.wait(NATURE.sniffEvery));
    }
  }

  // Rule 4. Tiring.
  m.clock -= dt;
  if (m.clock <= 0) letGo = true;

  // Rule 9. Home: a scent this strong is the nest itself. The job is done.
  if (s.smellC > NATURE.home) letGo = true;

  // Rule 5. Pull or lift. It can only pull tail-first, away from the load.
  // `off` is the angle between its want and straight out of the load.
  const off = atan2(-m.wantL, -m.wantF) + s.bend;
  const o = atan2(sin(off), cos(off));
  const canPull = Math.abs(o) < NATURE.reach + 0.2;
  const aim = canPull ? Math.max(-NATURE.reach, Math.min(NATURE.reach, o)) : 0;
  const swing = Math.max(-NATURE.swingRate, Math.min(NATURE.swingRate, (aim - s.bend) / 0.12));
  return { pull: canPull ? 1 : 0, swing, letGo, changed };
}

/** One decision of an ant that is walking. */
export function walk(m: Mind, s: WalkSenses, dt: number, rng: Rng): WalkAct {
  // Rule 6. Search: amble along, drifting a little left or right.
  m.veer += (-m.veer / 0.8) * dt + 2.6 * Math.sqrt(dt) * rng.gauss();
  let turn = m.veer, speed = NATURE.walk;

  // Rule 7. Feel along walls: turn away from whichever feeler touches.
  const ahead = Math.min(s.wallF, s.wallL, s.wallR);
  if (ahead < FEELER) {
    const side = s.wallL < s.wallR ? -1 : 1;
    turn += side * 9 * (1 - ahead / FEELER);
    if (s.wallF < 0.25) speed *= 0.5;
  }

  // Rule 8. Smell the load nearby: go to it and bite, unless it just let go.
  let bite = false;
  m.clock = Math.max(0, m.clock - dt);
  const home = s.smellC > NATURE.home;
  if (s.load && m.clock === 0 && !home) {
    const a = atan2(s.loadL, s.loadF);
    turn += 7 * a;
    speed *= 0.4 + 0.6 * Math.max(0, cos(a));
    bite = s.spot && rng.next() < NATURE.bite * dt;
  }
  m.wantF = 1; m.wantL = 0;
  return { speed, turn, bite, goIn: home && rng.next() < NATURE.goIn * dt };
}
