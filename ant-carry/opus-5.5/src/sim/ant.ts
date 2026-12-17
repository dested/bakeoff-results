/**
 * One ant. This file is the whole of its mind.
 *
 * `think` gets exactly two things: the ant's own state, and a `Senses` record with what it can
 * smell, touch and feel right now. It has no access to the load, the walls, the map, the other
 * ants or the clock. There is no import from the world here, only numbers and dice.
 *
 * Directions are kept in the ant's own sense of heading (a real ant keeps one too).
 */
import * as M from './math.ts';
import type { Rng } from './rng.ts';

/** Body length, cm. */
export const BODY = 0.34;
/** Nothing farther away than this is ever sensed. */
export const REACH = 2.2 * BODY;

export const Mode = {
  Search: 0, // loose, on the floor
  Pull: 1, // holding the load and hauling
  Lift: 2, // holding the load and taking weight off it
  Climb: 3, // loose, walking over the load
} as const;
export type Mode = (typeof Mode)[keyof typeof Mode];

/** Everything an ant can perceive. Filled in by senses.ts, which is the only place that looks at the world. */
export interface Senses {
  /** Direction in which the nest scent gets stronger, as the two antennae judge it: noisy, unit length. */
  scentX: number;
  scentY: number;

  /** Nearest wall, if within reach: unit vector toward it, and how far. */
  wallNear: boolean;
  wallX: number;
  wallY: number;
  wallDist: number;

  /** Nearest edge of the load, if within reach and not holding it: unit vector toward it, and how far. */
  loadNear: boolean;
  loadX: number;
  loadY: number;
  loadDist: number;
  /** There is an unoccupied bit of edge right at the mandibles. */
  holdHere: boolean;

  /** Push from ants closer than a body width or so. */
  crowdX: number;
  crowdY: number;

  /** Holding only. Own movement over the floor, as felt through the legs while held to the load. */
  moveX: number;
  moveY: number;
  /** Holding only. Direction from the load's edge out through the ant's body. */
  outX: number;
  outY: number;
  /** Holding only. No room left for the body between the load and a wall. */
  squeezed: boolean;
}

export interface Ant {
  id: number;
  mode: Mode;
  /** Position. Own position is never read by `think`; it is here so the world can move the body. */
  x: number;
  y: number;
  /** Which way the body points (head forward). */
  heading: number;
  /** Holding: index of the place on the load's edge. Climbing: position in the load's frame is in lx, ly. */
  spot: number;
  lx: number;
  ly: number;

  // ---- what the ant remembers about itself ----
  /** Which way it wants to go, unit vector. */
  wantX: number;
  wantY: number;
  /** How fresh its knowledge of the scent is: 1 when it has just taken hold, fading to 0. */
  fresh: number;
  /** Builds up while it strains and nothing moves. At 1 it has had enough. */
  fed: number;
  /** Seconds of straining this ant puts up with. Drawn anew each time. */
  patience: number;
  /** Seconds left of doing something other than following the scent, after it has had enough. */
  stubborn: number;
  /** Side it prefers when a wall is in the way: -1 or 1. */
  side: number;
  /** Seconds until it would let go anyway. */
  shift: number;
  /** Seconds it will not take hold again after letting go. */
  rest: number;
  /** Loose only. Where it last touched the load, as counted in its own steps since (vector from itself). */
  backX: number;
  backY: number;
  /** How much it still trusts that memory: 1 to 0. */
  trust: number;
  /** Loose only. Seconds left of walking away from the nest, after coming out of it. */
  outbound: number;
  /** Walking speed right now, cm/s. */
  speed: number;
  /** Seconds in the current mode. */
  since: number;
}

/** What the ant decides to do with its body for this moment. */
export interface Act {
  release: boolean;
  grab: boolean;
  climb: boolean;
  /** Walking direction and speed if loose. */
  turnX: number;
  turnY: number;
}

export const RULES = {
  // holding
  scentBase: 0.23, // pull of the scent on the want of an ant that has held on for long
  scentFresh: 0.56, // extra while the knowledge is fresh
  freshTime: 18, // s, how long freshness lasts
  follow: 1.75, // how strongly the ant goes along with the movement it feels
  followSpeed: 0.5, // cm/s at which that is fully felt
  own: 0.5, // how strongly it sticks to what it already wanted
  inertia: 1.5, // s, how slowly its mind changes
  noise: 0.36, // rad / sqrt(s)
  wallTurn: 0.75, // how strongly a wall in the way turns the want along the wall
  pullCone: 0.21, // pulls if the want points at least this much outward (cosine)
  stall: 0.04, // cm/s in the wanted direction below which it counts as stuck
  patience: 7.6, // s, mean
  recover: 3, // s of good movement to forget the frustration
  giveUp: 0.1, // chance to let go instead of trying another way
  turnBack: 2.4, // rad, spread around straight back; this wide, it is nearly any direction
  stubborn: 9.7, // s, mean time of trying another way
  shift: 120, // s, mean time before letting go for no reason
  rest: 2.5, // s, mean pause after letting go
  // loose
  walk: 2.1, // cm/s
  wander: 1.7, // rad / sqrt(s)
  scentOut: 1.2, // 1/s, how firmly a newcomer from the nest walks down the scent
  back: 1.6, // 1/s, how firmly it turns back to where it last touched the load
  backTime: 25, // s, how long it trusts that memory
  climb: 0.3, // 1/s, chance to climb over the load when the edge is taken
};

const unit = { x: 0, y: 0 };
function norm(x: number, y: number) {
  const l = Math.sqrt(x * x + y * y);
  if (l > 1e-9) {
    unit.x = x / l;
    unit.y = y / l;
  } else {
    unit.x = 1;
    unit.y = 0;
  }
  return unit;
}

export function think(me: Ant, s: Senses, act: Act, rng: Rng, dt: number): void {
  me.since += dt;
  act.release = false;
  act.grab = false;
  act.climb = false;
  if (me.mode === Mode.Pull || me.mode === Mode.Lift) hold(me, s, act, rng, dt);
  else roam(me, s, act, rng, dt);
}

/** Rules for an ant that has the load in its mandibles. */
function hold(me: Ant, s: Senses, act: Act, rng: Rng, dt: number) {
  const R = RULES;
  me.fresh *= 1 - dt / R.freshTime;
  me.stubborn = Math.max(0, me.stubborn - dt);
  me.shift -= dt;

  const speed = Math.sqrt(s.moveX * s.moveX + s.moveY * s.moveY);

  // H1. Keep wanting what you wanted.
  let tx = R.own * me.wantX;
  let ty = R.own * me.wantY;

  // H2. The scent pulls, strongly on newcomers, weakly on old hands, not at all while trying another way.
  if (me.stubborn <= 0) {
    const w = R.scentBase + R.scentFresh * me.fresh;
    tx += w * s.scentX;
    ty += w * s.scentY;
  }

  // H3. Go along with the way you are already being moved.
  if (speed > 1e-4) {
    const w = (R.follow * Math.min(1, speed / R.followSpeed)) / speed;
    tx += w * s.moveX;
    ty += w * s.moveY;
  }

  // H4. A wall in the way: turn along it, to the side you are leaning to, else to your favourite side.
  if (s.wallNear) {
    const into = me.wantX * s.wallX + me.wantY * s.wallY;
    if (into > 0.2) {
      const along = -me.wantX * s.wallY + me.wantY * s.wallX;
      const side = Math.abs(along) > 0.25 ? Math.sign(along) : me.side;
      const w = R.wallTurn * into;
      tx += w * (-s.wallY * side - s.wallX * into);
      ty += w * (s.wallX * side - s.wallY * into);
    }
  }

  let u = norm(tx, ty);
  const k = dt / R.inertia;
  u = norm(me.wantX + (u.x - me.wantX) * k, me.wantY + (u.y - me.wantY) * k);
  const jitter = R.noise * Math.sqrt(dt) * rng.normal();
  me.wantX = u.x - u.y * jitter;
  me.wantY = u.y + u.x * jitter;
  u = norm(me.wantX, me.wantY);
  me.wantX = u.x;
  me.wantY = u.y;

  // H5. Straining without getting anywhere wears the patience down. Then try some other way, or let go.
  const progress = s.moveX * me.wantX + s.moveY * me.wantY;
  if (progress < R.stall) me.fed += dt / me.patience;
  else me.fed = Math.max(0, me.fed - dt / R.recover);
  if (me.fed >= 1) {
    me.fed = 0;
    me.patience = R.patience * rng.range(0.4, 1.6);
    if (rng.next() < R.giveUp) act.release = true;
    else {
      const turn = Math.PI + R.turnBack * rng.normal();
      const c = M.cos(turn);
      const n = M.sin(turn);
      const wx = me.wantX;
      me.wantX = c * wx - n * me.wantY;
      me.wantY = n * wx + c * me.wantY;
      me.stubborn = R.stubborn * rng.range(0.5, 1.5);
      me.side = rng.next() < 0.5 ? -1 : 1;
    }
  }

  // H6. If the way you want to go is out through your own body, pull. If it is through the load, lift.
  const outward = me.wantX * s.outX + me.wantY * s.outY;
  const edge = R.pullCone + (me.mode === Mode.Pull ? -0.12 : 0.12);
  const mode = outward > edge ? Mode.Pull : Mode.Lift;
  if (mode !== me.mode) {
    me.mode = mode;
    me.since = 0;
  }

  // H7. Let go when squeezed against a wall, and now and then for no reason.
  if (s.squeezed || me.shift <= 0) act.release = true;
}

/** Rules for an ant that is loose. */
function roam(me: Ant, s: Senses, act: Act, rng: Rng, dt: number) {
  const R = RULES;
  me.rest = Math.max(0, me.rest - dt);
  me.fresh = 1;

  // S1. Keep walking, with a wobble.
  const j = R.wander * Math.sqrt(dt) * rng.normal();
  let tx = me.wantX - me.wantY * j;
  let ty = me.wantY + me.wantX * j;

  // S2. Just out of the nest: walk away from its scent. Later: no interest in the scent at all.
  if (me.outbound > 0) {
    me.outbound -= dt;
    tx -= R.scentOut * s.scentX * dt;
    ty -= R.scentOut * s.scentY * dt;
  }

  // S3. Lost the load a moment ago: turn back to where it was, by the count of your own steps.
  me.trust *= 1 - dt / R.backTime;
  if (me.rest <= 0 && me.trust > 0.05 && !s.loadNear) {
    const d = Math.sqrt(me.backX * me.backX + me.backY * me.backY);
    if (d > BODY) {
      tx += (R.back * me.trust * me.backX * dt) / d;
      ty += (R.back * me.trust * me.backY * dt) / d;
    }
  }

  // S4. Walls: turn along them. Other ants: give way.
  if (s.wallNear && s.wallDist < BODY) {
    const into = tx * s.wallX + ty * s.wallY;
    if (into > 0) {
      const w = into * 6 * dt * (1 + (BODY - s.wallDist) / BODY);
      tx -= s.wallX * w + s.wallY * me.side * w * 0.5;
      ty -= s.wallY * w - s.wallX * me.side * w * 0.5;
    }
  }
  tx += s.crowdX * 5 * dt;
  ty += s.crowdY * 5 * dt;

  // S5. The load is close: go to it, walk along its edge, take the first free hold. No luck: climb over.
  if (s.loadNear && me.mode === Mode.Search) {
    me.backX = s.loadX * s.loadDist;
    me.backY = s.loadY * s.loadDist;
    me.trust = 1;
    me.outbound = 0;
    if (me.rest <= 0) {
      const pull = s.loadDist > 0.1 ? 7 : 0;
      tx += s.loadX * pull * dt;
      ty += s.loadY * pull * dt;
      if (s.loadDist < 0.12) {
        // follow the edge
        const along = -tx * s.loadY + ty * s.loadX;
        const side = along >= 0 ? 1 : -1;
        tx += -s.loadY * side * 4 * dt - s.loadX * 1.5 * dt;
        ty += s.loadX * side * 4 * dt - s.loadY * 1.5 * dt;
      }
      if (s.holdHere) act.grab = true;
      else if (s.loadDist < 0.16 && rng.next() < R.climb * dt) act.climb = true;
    } else {
      tx -= s.loadX * 2 * dt;
      ty -= s.loadY * 2 * dt;
    }
  }

  const u = norm(tx, ty);
  me.wantX = u.x;
  me.wantY = u.y;
  act.turnX = u.x;
  act.turnY = u.y;
}

/** Fresh state for an ant that has just taken hold. */
export function takeHold(me: Ant, rng: Rng, scentX: number, scentY: number) {
  me.mode = Mode.Lift;
  me.since = 0;
  me.fed = 0;
  me.stubborn = 0;
  me.fresh = 1;
  me.patience = RULES.patience * rng.range(0.4, 1.6);
  me.shift = rng.wait(RULES.shift) + 3;
  me.wantX = scentX;
  me.wantY = scentY;
}

export function letGo(me: Ant, rng: Rng) {
  me.mode = Mode.Search;
  me.since = 0;
  me.stubborn = 0;
  me.fed = 0;
  me.rest = rng.wait(RULES.rest) + 0.4;
  me.backX = me.backY = 0;
  me.trust = 1;
  me.side = rng.next() < 0.5 ? -1 : 1;
}
