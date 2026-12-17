// Registry of every sound effect plus its mixing rules, and the pure renderer.
import { mulberry32, hashString, finalize } from './dsp.js';
import { FARTS } from './farts.js';
import { VOICES } from './voices.js';
import { FX } from './fx.js';

export const SFX_RATE = 32000;

// Loudness targets (RMS of the loudest 100 ms). Farts are the stars.
const LOUD = {
  fart_small: 0.23, fart_med: 0.25, fart_big: 0.27, fart_mega: 0.28, fart_squeak: 0.19, fart_wet: 0.25,
  fart_bubble: 0.23, fart_sparkle: 0.23, fart_trumpet: 0.21, fart_deep: 0.28, fartnote: 0.23,
  giggle: 0.17, laugh: 0.18, wheee: 0.16, ooh: 0.16, yum: 0.17, munch: 0.17, bleh: 0.17, sneeze: 0.18,
  burp: 0.19, hiccup: 0.17, yawn: 0.14, snore: 0.12, neigh: 0.16, hum: 0.13, gasp: 0.13, kiss: 0.15,
  frog: 0.17, duck: 0.16, pig: 0.17, elephant: 0.17, sheep: 0.16, whale: 0.14, dragon: 0.18, cat: 0.15,
  alien: 0.13, octopus: 0.17, fish: 0.18, bird: 0.12, penguin: 0.16, crab: 0.13,
  pop: 0.17, bubble: 0.15, tap: 0.075, boing: 0.17, sparkle: 0.11, magic: 0.16, chime: 0.15, rainbow: 0.17,
  fanfare: 0.19, gift: 0.19, splash: 0.15, whoosh: 0.11, launch: 0.17, thud: 0.17, rain: 0.08, crunch: 0.15,
  grow: 0.14, shrink: 0.14, slurp: 0.14, freeze: 0.11, fire: 0.14, popcorn: 0.16, click: 0.08, squeak: 0.13,
  drum: 0.19, twinkle: 0.11,
};

// Mixing rules: group shares a voice cap; gap = min seconds between starts; max = simultaneous.
const RULES = {
  fart_small: { max: 3 }, fart_med: { max: 3 }, fart_big: { max: 2, gap: 0.2 }, fart_mega: { max: 1, gap: 0.6 },
  fart_squeak: { max: 3 }, fart_wet: { max: 2 }, fart_bubble: { max: 2 }, fart_sparkle: { max: 2 },
  fart_trumpet: { max: 2, gap: 0.15 }, fart_deep: { max: 2 }, fartnote: { max: 2, gap: 0.05 },
  pop: { max: 7, gap: 0.035 }, chime: { max: 3 }, rainbow: { max: 3 }, tap: { max: 3, gap: 0.05 },
  fanfare: { max: 1, gap: 1 }, gift: { max: 1, gap: 0.6 }, magic: { max: 2, gap: 0.25 }, launch: { max: 1, gap: 0.5 },
  rain: { max: 1, gap: 1 }, popcorn: { max: 1, gap: 0.3 }, snore: { max: 1, gap: 0.8 }, yawn: { max: 1, gap: 0.5 },
  whale: { max: 2, gap: 0.4 }, sneeze: { max: 1, gap: 0.5 },
};

export const SOUNDS = {};
function add(table, group, defaults) {
  for (const [name, def] of Object.entries(table)) {
    SOUNDS[name] = {
      ...def,
      group,
      loud: LOUD[name] ?? 0.16,
      gap: defaults.gap,
      max: defaults.max,
      notes: def.notes || 0,
      ...RULES[name],
    };
  }
}
add(FARTS, 'fart', { gap: 0.08, max: 2 });
const voiceNames = ['giggle', 'laugh', 'wheee', 'ooh', 'yum', 'munch', 'bleh', 'sneeze', 'burp', 'hiccup', 'yawn', 'snore', 'neigh', 'hum', 'gasp', 'kiss'];
add(Object.fromEntries(voiceNames.map((n) => [n, VOICES[n]])), 'voice', { gap: 0.1, max: 2 });
add(Object.fromEntries(Object.entries(VOICES).filter(([n]) => !voiceNames.includes(n))), 'animal', { gap: 0.1, max: 2 });
add(FX, 'fx', { gap: 0.045, max: 4 });

/** Max simultaneous voices per group. */
export const GROUP_MAX = { fart: 4, voice: 3, animal: 3, fx: 14 };

export const SOUND_NAMES = Object.keys(SOUNDS);

export function variantCount(name) {
  const s = SOUNDS[name];
  return s ? (s.notes ? 1 : s.dur.length) : 0;
}

export function soundDuration(name, variant = 0) {
  const s = SOUNDS[name];
  return s ? s.dur[s.notes ? 0 : variant % s.dur.length] : 0;
}

/** Deterministically synthesise one sound into a Float32Array at `sr`. Pure. */
export function renderSound(name, { variant = 0, note = 0, sr = SFX_RATE } = {}) {
  const s = SOUNDS[name];
  if (!s) return null;
  const v = s.notes ? 0 : variant % s.dur.length;
  const n = s.notes ? Math.max(0, Math.min(s.notes - 1, note | 0)) : 0;
  const out = new Float32Array(Math.round(soundDuration(name, v) * sr));
  const rng = mulberry32(hashString(`${name}/${v}/${n}`));
  s.make(out, sr, rng, v, n);
  return finalize(out, sr, { target: s.loud });
}
