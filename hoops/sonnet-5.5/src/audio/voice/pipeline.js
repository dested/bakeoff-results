// Line key -> final stylised samples. Pure JS (works in node for analysis and in the browser).
import { LINES } from './lines.js';
import { renderPhonemesIter, STYLE } from './speak.js';
import { stylizeIter } from './stylize.js';
import { SR } from './formant.js';
import { trimSilence } from './trim.js';

const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };

/** Generator version (yields every fraction of a millisecond of work) used by the background renderer. */
export function* renderLineIter(key, o = {}) {
  const def = LINES[key];
  if (!def) throw new Error('unknown line ' + key);
  // per-line style overrides (lines.js `style`) sit under explicit options
  return yield* renderPhonemeLineIter(def.ph, { ...o, style: { ...(def.style || {}), ...(o.style || {}) } }, hash(key));
}

export function* renderPhonemeLineIter(ph, o = {}, seed = 7) {
  const r = yield* renderPhonemesIter(ph, { ...(o.style || {}) }, seed);
  yield;
  let s = trimSilence(r.samples, SR);
  if (!o.raw) { s = yield* stylizeIter(s, SR, o.grit); matchLoudness(s); }
  else { let m = 0; for (const v of s) m = Math.max(m, Math.abs(v)); const k = 0.9 / (m || 1); for (let i = 0; i < s.length; i++) s[i] *= k; }
  return { sr: SR, samples: s, plan: r.plan, rawDur: r.dur };
}

/** @param {string} key  @param {{raw?:boolean, style?:object, grit?:object}} [o] */
export function renderLine(key, o = {}) { return run(renderLineIter(key, o)); }
export function renderPhonemeLine(ph, o = {}, seed = 7) { return run(renderPhonemeLineIter(ph, o, seed)); }

/** Scale to a common loudness (RMS over the active part) so all lines sit at the same level; peak-limited. */
function matchLoudness(x, target = 0.19, peakMax = 0.95) {
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  let sum = 0, n = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > peak * 0.05) { sum += x[i] * x[i]; n++; }
  const rms = Math.sqrt(sum / Math.max(1, n));
  const g = Math.min(target / (rms || 1), peakMax / (peak || 1));
  for (let i = 0; i < x.length; i++) x[i] *= g;
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
export { STYLE };
export { LINE_KEYS } from './lines.js';
