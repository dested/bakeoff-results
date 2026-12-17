// Every number in the simulation. Lengths are ant body lengths, times are seconds,
// forces are in units of one ant's pull.

export const CONFIG = {
  dt: 1 / 60,
  timeLimit: 1800, // a run gives up after half an hour of ant time

  arena: {
    W: 64, H: 32,
    wall1X: 23, wall2X: 40.5, wallT: 2,
    gap1: 8.2, gap2: 8.2,
    slit1Y: 13, slit2Y: 19,
  },
  load: { bar: 12, stem: 10, thick: 2.2, siteSpacing: 1.0, mass: 3 },
  nest: { x: 55, y: 16 },

  physics: {
    drag: 5,          // viscous drag on the floor
    friction: 7,      // dry friction with nobody lifting
    lift: 0.25,       // friction removed by each lifting ant
    frictionMin: 2.5,
    wallFriction: 0.12,
    maxSpeed: 6,
  },

  colony: { ants: 100, atStart: 30 },

  sense: {
    feeler: 0.6,      // how far apart its sense organs are
    wallRange: 3,     // how far it can feel or see a wall
    seeRange: 6,      // how far it can see the load
    feelNoise: 0.08,  // noise in felt movement
  },

  scent: { reach: 45, noise: 0.014 },

  ant: {
    strength: 1, strengthSpread: 0.2,
    walkSpeed: 4.5, turnRate: 6, wander: 1.4, walkSmell: 0.25,
    grabReach: 0.75, memory: 8, homing: 2, walkWall: 1.1,
    swivel: 1.0, pullCone: 1.5, bodyTurn: 5,
    freshMin: 2, freshMax: 7, freshGain: 4, freshFlow: 0.25,
    flowMin: 0.25, flowFull: 1.5, flowGain: 3,
    fidget: 0.5,
    wallSense: 1.8, wallGain: 3,
    stallSpeed: 0.35, patienceMin: 1.5, patienceMax: 5,
    quitChance: 0.3, swingMin: 1.3, swingMax: 3.14,
    reactMin: 0.1, reactMax: 0.6,
    stay: 25, restMin: 0.4, restMax: 2,
    homeSmell: 0.89,  // this strong, about 5 from the nest, and it stops pulling
  },
};

// A fresh copy of CONFIG with some values replaced, e.g. { 'arena.gap1': 8 }.
export function makeConfig(overrides = {}) {
  const cfg = JSON.parse(JSON.stringify(CONFIG));
  for (const [path, value] of Object.entries(overrides)) {
    const keys = path.split('.');
    let at = cfg;
    for (let i = 0; i < keys.length - 1; i++) at = at[keys[i]];
    at[keys[keys.length - 1]] = value;
  }
  return cfg;
}
