// THE ANT. This file is everything an ant decides. Its only import is arithmetic.
//
// think() is given two things: the ant's own memory (`mind`) and what it senses
// this instant (`sense`). Every direction in both is a bearing relative to the
// ant's own body (0 = straight ahead, positive = clockwise). No ant is ever told
// a position, the load's angle, where a wall or the nest is on any map, or
// anything about another part of the room. See RULES.md for the rules by number.
//
//   sense.dt      seconds since it last thought
//   sense.turned  how far its own body has turned since then (it feels itself turn)
//   sense.smell   { front, back, left, right }  scent strength at four points on its body
//   sense.wall    { bearing, dist } of the nearest wall within a few body lengths, or null
//   sense.spot    walking only: { bearing, dist } of a free place to take hold, or null
//   sense.grip    holding only:
//                   square  bearing that points straight out from the surface it holds
//                   moved   { bearing, speed } of the spot it holds (its own movement)

import { atan2 } from './dmath.js';

const TAU = 6.283185307179586;
const PI = 3.141592653589793;

export function wrap(a) {
  while (a > PI) a -= TAU;
  while (a < -PI) a += TAU;
  return a;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Which way the scent gets stronger, judged from four samples on the body.
function uphill(smell) {
  return atan2(smell.right - smell.left, smell.front - smell.back);
}

export function newMind(p, rng) {
  return {
    want: rng.range(-PI, PI), // bearing it would like the load to go
    fresh: 0,                 // seconds it still trusts its own nose over the crowd
    stall: 0,                 // how long it has been holding something that won't budge
    patience: rng.range(p.patienceMin, p.patienceMax),
    hand: rng.sign(),         // which way it tends to turn at a wall
    pulling: false,
    doubt: 0,                 // time spent wishing it were in the other role
    reaction: rng.range(p.reactMin, p.reactMax),
    rest: 0,                  // walking: time before it will take hold again
    lastSpot: 0,              // walking: bearing to where it last saw the load
    lostFor: 1e9,             // walking: time since it saw it
  };
}

// W0 / G0: what changes in an ant's head when it takes hold.
export function onGrab(mind, sense, p, rng) {
  mind.fresh = rng.range(p.freshMin, p.freshMax);
  mind.want = uphill(sense.smell);
  mind.stall = 0;
  mind.pulling = false;
  mind.doubt = 0;
}

// ... and when it lets go.
export function onRelease(mind, p, rng) {
  mind.rest = rng.range(p.restMin, p.restMax);
  mind.pulling = false;
  mind.stall = 0;
  mind.fresh = 0;
  mind.lostFor = 1e9;
}

export function think(mind, sense, p, rng) {
  return sense.grip ? carry(mind, sense, p, rng) : walk(mind, sense, p, rng);
}

// ---------------------------------------------------------------- walking ants
function walk(mind, sense, p, rng) {
  const dt = sense.dt;
  mind.rest = Math.max(0, mind.rest - dt);
  mind.lostFor += dt;
  mind.lastSpot = wrap(mind.lastSpot - sense.turned);
  mind.stall = 0;

  // W1: meander.
  let turn = rng.gauss() * p.wander * Math.sqrt(dt);
  let speed = p.walkSpeed;
  let grab = false;

  // W2: drift up the scent.
  turn += clamp(uphill(sense.smell), -1.5, 1.5) * p.walkSmell * dt;

  if (sense.spot && mind.rest === 0) {
    // W3: it can see the load: head for a free place and take hold.
    turn = clamp(sense.spot.bearing, -p.turnRate * dt, p.turnRate * dt);
    speed = p.walkSpeed * (sense.spot.dist < 1.5 ? 0.6 : 1);
    grab = sense.spot.dist < p.grabReach;
    mind.lastSpot = sense.spot.bearing;
    mind.lostFor = 0;
  } else if (mind.rest === 0 && mind.lostFor < p.memory) {
    // W4: lost sight of it: go back the way it remembers.
    turn += clamp(mind.lastSpot, -1.5, 1.5) * p.homing * dt;
  }

  // W5: feelers touch a wall ahead: turn aside, and run along it.
  if (sense.wall && sense.wall.dist < p.walkWall && Math.abs(sense.wall.bearing) < 1.7) {
    const away = sense.wall.bearing > 0.15 ? -1 : sense.wall.bearing < -0.15 ? 1 : mind.hand;
    turn = away * p.turnRate * dt;
  }

  return { turn, speed, grab };
}

// ---------------------------------------------------------------- holding ants
function carry(mind, sense, p, rng) {
  const dt = sense.dt;
  const { square, moved } = sense.grip;

  // G1: keep hold of the direction it meant, however its own body turns.
  mind.want = wrap(mind.want - sense.turned);
  mind.fresh = Math.max(0, mind.fresh - dt);

  // G2: newly arrived, it still trusts its nose.
  if (mind.fresh > 0) {
    mind.want = wrap(mind.want + wrap(uphill(sense.smell) - mind.want) * Math.min(1, p.freshGain * dt));
  }

  // G3: go with the flow: lean towards the way its own spot is being carried.
  if (moved.speed > p.flowMin) {
    const gain = p.flowGain * Math.min(1, moved.speed / p.flowFull) * (mind.fresh > 0 ? p.freshFlow : 1);
    mind.want = wrap(mind.want + wrap(moved.bearing - mind.want) * Math.min(1, gain * dt));
  }

  // G4: ants are not precise.
  mind.want = wrap(mind.want + rng.gauss() * p.fidget * Math.sqrt(dt));

  // G5: no point pulling into a wall it can feel: swing to run along it instead.
  if (sense.wall && sense.wall.dist < p.wallSense) {
    const into = wrap(mind.want - sense.wall.bearing);
    if (Math.abs(into) < 1.45) {
      const side = Math.abs(into) > 0.25 ? Math.sign(into) : mind.hand;
      const along = wrap(sense.wall.bearing + side * 1.65);
      mind.want = wrap(mind.want + wrap(along - mind.want) * Math.min(1, p.wallGain * dt));
    }
  }

  // G6: holding on and getting nowhere wears its patience out.
  if (moved.speed < p.stallSpeed) mind.stall += dt;
  else mind.stall = Math.max(0, mind.stall - 2 * dt);

  let release = false;
  if (mind.stall > mind.patience) {
    mind.stall = 0;
    mind.patience = rng.range(p.patienceMin, p.patienceMax);
    mind.fresh = 0;
    if (rng.chance(p.quitChance)) {
      release = true; // go and try somewhere else on the load
    } else {
      mind.hand = rng.chance(0.5) ? -mind.hand : mind.hand;
      mind.want = wrap(mind.want + mind.hand * rng.range(p.swingMin, p.swingMax));
    }
  }

  // G9: the smell of home is overpowering here. Stop pulling and just hold.
  const smell = sense.smell;
  if ((smell.front + smell.back + smell.left + smell.right) / 4 > p.homeSmell) {
    mind.pulling = false;
    mind.stall = 0;
    return { aim: square, pull: false, release: false };
  }

  // G7: pull if the direction it wants is one it can pull from here, otherwise lift.
  const off = wrap(mind.want - square);
  const canPull = Math.abs(off) < p.pullCone;
  if (canPull !== mind.pulling) {
    mind.doubt += dt;
    if (mind.doubt > mind.reaction) {
      mind.pulling = canPull;
      mind.doubt = 0;
      mind.reaction = rng.range(p.reactMin, p.reactMax);
    }
  } else {
    mind.doubt = 0;
  }
  const aim = mind.pulling ? wrap(square + clamp(off, -p.swivel, p.swivel)) : square;

  // G8: now and then it just lets go.
  if (rng.chance(dt / p.stay)) release = true;

  return { aim, pull: mind.pulling, release };
}
