// Per-sound output trim, calibrated with src/audio/tools/render.mjs --calibrate: the tool renders each recipe several times at
// vol=1, takes the 85th-percentile peak and scales it to TARGET_DB (dBFS, measured before the master compressor/limiter), then
// rewrites the TRIM line below. Re-run it after changing a recipe or a target.
export const DEFAULT_TARGET_DB = -9;
export const TARGET_DB = {
  // UI / HUD blips (tonal sounds read much louder than their peak suggests, so they sit low)
  ui: -19, uiok: -22, uiback: -20, coin: -23, tick: -13, beep: -19, perfect: -17,
  // ball + hoop
  bounce: -8, dribble: -11, swish: -7, net: -8, rim: -5, board: -6, swishFire: -6,
  // players
  squeak: -13, jump: -12, land: -9, pass: -11, catch: -8, lob: -17, swipe: -11, steal: -5, shove: -5, body: -5, block: -4,
  rebound: -9, tip: -8,
  // big moments
  dunk: -3, dunkBig: -2, shatter: -4, buzzer: -7, shotclock: -9, whistle: -12, fireOn: -6, fireOut: -9, cheerStab: -10, buzzerBeater: -7,
  turboOn: -12, turboEmpty: -13,
};
// <generated:TRIM>
export const TRIM = { bounce: 0.302, dribble: 0.312, swish: 0.468, net: 0.545, rim: 0.226, board: 0.386, dunk: 0.296, dunkBig: 0.299, shatter: 0.227, swishFire: 0.454, squeak: 0.858, jump: 0.341, land: 0.323, pass: 0.788, catch: 0.421, lob: 0.237, swipe: 0.831, steal: 0.492, shove: 0.458, body: 0.495, block: 0.361, rebound: 0.469, tip: 0.474, buzzer: 0.259, shotclock: 0.347, beep: 0.204, whistle: 0.277, ui: 0.374, uiok: 0.224, uiback: 0.377, coin: 0.186, tick: 0.376, perfect: 0.187, turboOn: 0.627, turboEmpty: 0.671, fireOn: 0.379, fireOut: 0.385, cheerStab: 0.141, buzzerBeater: 0.12 };
