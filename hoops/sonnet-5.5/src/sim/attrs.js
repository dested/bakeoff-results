// Derived gameplay attributes from the 1..10 ratings and the look.
export function makeAttrs(pd) {
  const s = pd.stats, H = pd.look.height, b = pd.look.build;
  return {
    H,
    run: 4.7 + 0.27 * s.speed,              // m/s base run speed (7.4 for a 10)
    accel: 20 + 2.6 * s.accel,              // m/s^2
    jumpH: 0.60 + 0.065 * s.jump,           // plain jump apex (m)
    dunkPref: 0.95 + 0.07 * s.jump + 0.02 * s.dunk, // preferred apex for dunk flights
    dunkRange: 1.7 + 0.24 * s.dunk,         // metres from rim centre (x1.25 with turbo)
    reach: H * 1.38,                        // standing hand reach (m above feet)
    radius: 0.34 + 0.07 * b,                // body radius
    mass: 70 + 25 * b + (H - 1.8) * 40,
    str: s.strength,
    stealR: 1.0 + 0.04 * s.steal,           // reach for swipes
    blockR: 0.62 + 0.045 * s.block,         // block sphere radius
  };
}
