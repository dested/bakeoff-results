// The rules that the player, the bot and the generator all share.
export const MARBLE = 0.32;         // radius
export const VMAX = 15;             // fastest sideways speed, units/s
export const AMAX = 260;            // sideways acceleration limit, units/s^2
export const STIFF = 21;            // how eagerly the marble follows the thumb
export const XLIM = 3.6;            // the marble can't be steered further out than this
export const UNIT = 4.2;            // forward distance per beat
export const FORGIVE = 0.17;        // a landing this far over the rim still counts
export const OBS_FORGIVE = 0.07;    // obstacles are this much smaller than they look
export const DT = 1 / 240;

export const plateX = (p, beat) => (p.mv ? p.x + p.mv.amp * Math.sin(2 * Math.PI * (beat / p.mv.per + p.mv.ph)) : p.x);
export const plateS = (p, beat, s) => (p.mv && p.mv.orbit ? s + p.mv.amp * Math.cos(2 * Math.PI * (beat / p.mv.per + p.mv.ph)) : s);
export const obsX = (o, beat) => {
  if (!o.mv) return o.x;
  if (o.mv.type === 'swing') return o.x + o.mv.amp * Math.sin(2 * Math.PI * (beat / o.mv.per + o.mv.ph));
  return o.x + (beat - o.mv.beat) * o.mv.v; // run
};
export const hopHeight = (db) => (db <= 0.5 ? 0.72 : db <= 1 ? 1.5 : db <= 2 ? 3.1 : 6.4);
export const hopY = (a, b, u) => a.y + (b.y - a.y) * u + 4 * b.hop * u * (1 - u);
export const hopS = (a, b, u) => a.s + (b.s - a.s) * u;
