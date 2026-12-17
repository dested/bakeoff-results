// All tunable numbers for the simulation live here.
// Units are "world units"; the room is about 18 x 10 units across.
// One ant body is about 0.10 units long, so a "few body lengths" is ~0.3-0.8.

export const CFG = {
  dt: 1 / 120,

  room: { minX: -9.0, maxX: 9.0, minY: -5.0, maxY: 5.0 },

  // The two walls, each with exactly one narrow slit.
  wallA: { x: -2.20, th: 0.44, gapY: 0.20, gapW: 0.80 },
  wallB: { x: 2.40, th: 0.44, gapY: -1.18, gapW: 0.86 },

  // The nest. The scent field is defined relative to this point.
  nest: { x: 6.40, y: -2.38 },

  // The load: a T. Crossbar along local +x, stem hanging along local -y.
  load: { barL: 1.10, barT: 0.15, stemDrop: 0.26, stemW: 0.15 },
  loadStart: { x: -4.85, y: 1.00, ang: Math.PI / 2 },

  ant: {
    radius: 0.048,
    bodyLen: 0.10,
    vWalk: 1.15,
    maxTurn: 8.0,          // rad/s
    force: 0.055,          // max walking force (units of force)
    mass: 0.02,
    kWalk: 1.1,
    kTether: 90,
    cTether: 9,
    standoff: 0.075,       // how far off the surface the ant stands
    senseRadius: 0.80,     // a few body lengths
    gripReach: 0.16,
    stuckSpeed: 0.075,     // load speed below which "nothing is happening"
    stuckTime: 0.80,       // seconds of that before the ant gives up
    backoffTime: 1.15,
    surfaceHaul: 0.75,      // how much of a fresh haul runs along the surface
    surfaceHaulTime: 1.6,   // seconds an ant keeps hauling along the surface
    replacArcMin: 0.35,
    replacArcMax: 0.95,
    wanderTurn: 3.2,
    gripFatigue: 16.0,     // ants let go and re-grip after this long
    openPull: 0.9,         // how hard an ant that feels an opening pulls towards it
    blockDist: 0.17,       // a wall this close pins an ant against the load
    blockStrength: 0.92,   // how much of its pull a pinned ant loses
  },

  scent: { lambda: 2.4, turn: 0.60, pull: 0.90 },

  body: { damping: 1.7, angDamping: 3.5, friction: 0.45, restitution: 0.02 },

  defaults: { seed: 1, ants: 26 },
};

// A fresh copy so callers can mutate freely.
export function cloneCfg(base = CFG) {
  return JSON.parse(JSON.stringify(base));
}
