// Shared by the game, the generator and the bot. World units; time in beats or seconds.
export const BEAT_Z = 2.4;      // distance travelled forward per beat
export const R = 0.3;           // marble radius
export const XMAX = 3.4;        // the steering target is clamped to this
export const VMAX = 10;         // lateral speed limit (units/s)
export const AMAX = 110;        // lateral acceleration limit (units/s^2)
export const KP = 22;           // how eagerly the marble chases the pointer
export const DT = 1 / 120;      // fixed simulation step (s)
export const GRACE = 0.1;       // the marble may hang this far over a tile edge and still land
export const HOP = 1.3;         // apex of a one-beat bounce
export const HIT_PAD = R * 0.72; // lateral forgiveness for hazards (less than the full radius)
export const TILE_DEPTH = 1.35; // size of a block along the direction of travel

export function hopHeight(len) {
  if (len >= 2) return HOP * 2.1;
  if (len <= 0.5) return HOP * 0.5;
  return HOP;
}
