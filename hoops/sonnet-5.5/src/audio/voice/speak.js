// Text-free speech planner: turns an ARPAbet string ("L EH1 T S | R AY1 AH0 T") into parameter tracks for formant.js.
// Handles segment durations (stress, clusters, phrase-final lengthening), formant transitions with consonant loci,
// stop closure/burst/aspiration timing, fricative noise, nasal zeros, and an excited announcer pitch contour.
import { Track, synthesizeIter, SR } from './formant.js';
import { PH, BURST, LOCUS } from './phonemes.js';

export const STYLE = {
  base: 112,        // Hz, baseline pitch (deep announcer)
  vt: 0.96,         // vocal tract scale (formants x vt): lower = bigger voice
  tempo: 0.9,       // < 1 = faster
  accent: 1.0,      // pitch accent strength
  av: 1.0,
  fg: 0.15,          // frication / burst noise gain
  pre: 0,           // output pre-emphasis (0..0.9): brighter voice
  bw: 1,            // formant bandwidth multiplier
  bg: 1,            // plosive burst gain (on top of fg)
  rs: 1,            // formant transition duration scale
  vot: 1,           // aspiration (voice onset time) scale
  clos: 1,          // stop closure duration scale
  dv: 1.15,            // vowel duration scale
  dc: 1,            // consonant duration scale
  lpv: 0.95,        // vowel source tilt (1 = bright)
  ahv: 0.025,       // aspiration noise in vowels (breathiness)
  asp: 0.55,        // aspiration noise level after voiceless stops
  unst: 0.72,       // loudness of unstressed vowels
  red: 0.32,        // vowel reduction (centralisation) of unstressed vowels
  jaw: 1.0,        // F1 raise on stressed vowels
  fall: 0.34,       // final pitch fall (log units)
  bareAmp: 0.85,    // burst level of word-initial voiced stops (b d g)
  bareVot: 16,      // their aspiration length (ms)
  finAsp: 35,       // minimum release length of a line-final stop (ms)
  finAmp: 5,        // burst gain of line-final stops
  loc: 1,           // strength of the place-of-articulation formant locus (0 = none)
  f1loc: 220,       // F1 at stop release (Hz)
  vfric: 2.5,         // noise gain of voiced fricatives (v z dh zh)
  vfdur: 1,         // duration scale of voiced fricatives
  nasd: 1.4,          // duration scale of nasals
  finV: 1.0,        // lengthening of a vowel that ends the line
  uwF1: 320,        // F1 of /u:/
  uwF2: 1150,        // F2 of /u:/ (american speech fronts it: 1000-1300)
  owF2: 950,        // F2 at the start of /ow/
  wF2: 600,         // F2 of /w/
  bar: 0.6,        // brightness (0..1) of the voice bar in voiced closures
  vcn: 0.7,         // how far vowels lean toward the place of a following nasal
  alvFc: 3800,      // centre of the alveolar (t d) burst noise
  alvDark: 0,       // lower that centre before rounded/back vowels (0..1)
  finAspV: 50,      // minimum release length of a line-final VOICED stop (ms)
  ahF1: 640,        // /uh/ (strut) formants
  ahF2: 1500,
};

const CENTRAL = [500, 1450, 2450];
const lerp = (a, b, t) => a + (b - a) * t;

function parse(src, table = PH) {
  const items = [];
  let word = 0;
  for (const tok of src.trim().split(/\s+/)) {
    if (tok === '|') { word++; continue; }
    if (tok === ',') { items.push({ pause: 0.16, word }); continue; }
    const m = /^([A-Z]+)([012])?$/.exec(tok);
    if (!m || !table[m[1]]) throw new Error('bad phoneme token "' + tok + '" in: ' + src);
    items.push({ ph: m[1], stress: m[2] === undefined ? -1 : +m[2], p: table[m[1]], word });
  }
  return items;
}

const isVowelish = (it) => it && it.p && (it.p.cls === 'V' || it.p.cls === 'D');
// is this segment voiced (so a following voiced stop gets a voice bar)?
const isVoicedSeg = (it) => !!(it && it.p && (isVowelish(it) || it.p.cls === 'G' || it.p.cls === 'N' || (it.p.cls === 'F' && it.p.av > 0) ||
  (it.p.cls === 'S' && it.p.voiced) || (it.p.cls === 'A' && it.p.voiced)));

/** Plan -> { track, dur }. `style` overrides STYLE fields. */
export function planLine(src, style = {}) {
  const st = { ...STYLE, ...style };
  // per-call copy of the phoneme table with the style's vowel/glide tweaks
  const table = { ...PH, UW: { ...PH.UW, f: [st.uwF1, st.uwF2, PH.UW.f[2]] }, W: { ...PH.W, f: [PH.W.f[0], st.wF2, PH.W.f[2]] },
    OW: { ...PH.OW, f: [PH.OW.f[0], st.owF2, PH.OW.f[2]] }, AH: { ...PH.AH, f: [st.ahF1, st.ahF2, PH.AH.f[2]] } };
  const items = parse(src, table);
  const n = items.length;
  const vt = st.vt;

  // index of the final phoneme item (skip pauses)
  let lastIdx = n - 1;
  while (lastIdx > 0 && items[lastIdx].pause) lastIdx--;
  let lastVowel = -1, nuclear = -1;
  items.forEach((it, i) => { if (it.p && isVowelish(it)) { lastVowel = i; if (it.stress === 1) nuclear = i; } });
  if (nuclear < 0) nuclear = lastVowel;

  // ---- durations (seconds) -----------------------------------------------------------------------------------------------
  const tempo = st.tempo;
  for (let i = 0; i < n; i++) {
    const it = items[i];
    if (it.pause) { it.d = it.pause; continue; }
    const p = it.p, prev = items[i - 1], next = items[i + 1];
    const cls = p.cls;
    let d;
    if (cls === 'V' || cls === 'D') {
      d = p.dur;
      d *= (it.stress === 1 ? 1.28 : it.stress === 2 ? 1.0 : 0.66) * st.dv;
      if (next && next.p) {
        const nc = next.p.cls;
        if ((nc === 'S' && next.p.voiced === false) || (nc === 'F' && !next.p.av) || nc === 'A' && !next.p.voiced) d *= 0.86; // clipping before voiceless
        else if ((nc === 'S' && next.p.voiced) || (nc === 'F' && next.p.av)) d *= 1.08;
      }
      if (i === lastVowel) d *= i === lastIdx ? st.finV : 1.35;
      if (it.stress === 1 && i === nuclear) d *= 1.1;
      if (it.stress === 0) d = Math.max(d, 48);
    } else if (cls === 'S') {
      d = p.closure + p.burst + p.asp;
    } else if (cls === 'A') {
      d = p.closure + p.fric;
    } else {
      d = p.dur;
    }
    // clusters get shorter
    const cl = (prev && prev.p && !isVowelish(prev)) + (next && next.p && !isVowelish(next));
    if (!isVowelish(it) && cl) d *= 0.88;
    if (!isVowelish(it)) d *= st.dc;
    if (cls === 'F' && p.av > 0) d *= st.vfdur;
    if (cls === 'N') d *= st.nasd;
    if (i >= lastIdx - 1 && !isVowelish(it)) d *= 1.12;
    it.d = (d / 1000) * tempo;
  }

  // stop sub-timing + start times
  let t = 0.03;
  for (let i = 0; i < n; i++) {
    const it = items[i];
    it.t0 = t;
    if (it.pause) { t += it.d; continue; }
    const p = it.p;
    if (p.cls === 'S') {
      const prev = items[i - 1], next = items[i + 1];
      const afterS = prev && prev.ph === 'S';
      let clos = p.closure / 1000 * tempo * st.clos, burst = p.burst / 1000, asp = p.asp / 1000 * tempo * st.vot;
      if (afterS && !p.voiced) asp *= 0.25;                                  // "st", "sk": unaspirated
      if (!(next && next.p && (isVowelish(next) || next.p.cls === 'G'))) asp *= p.voiced ? 0.5 : 0.55; // not before a vowel: weak release
      if (i === lastIdx) asp = Math.max(asp, (p.voiced ? st.finAspV : st.finAsp) / 1000);                           // final stop: audible release
      if (next && next.stress === 1 && !afterS && !p.voiced) asp *= 1.2;
      if (items[i - 1] && items[i - 1].p && !isVowelish(items[i - 1]) && items[i - 1].p.cls !== 'G') clos *= 0.8;
      // word/utterance-initial voiced stops are really "short-lag": silent closure, clear burst, brief aspiration, no voice bar
      it.bare = p.voiced && !isVoicedSeg(prev);
      if (it.bare) { clos *= 0.75; asp = Math.max(asp, st.bareVot / 1000); }
      it.clos = clos; it.burstD = burst; it.aspD = asp;
      it.d = clos + burst + asp;
    }
    t += it.d;
  }
  const total = t + 0.1;

  // ---- parameter tracks ------------------------------------------------------------------------------------------------------
  const tr = new Track();
  // initial/ending silence
  for (const c of ['AV', 'AH', 'AF']) tr.go(c, 0, 0.001, 0);

  const scale = (f) => [f[0] * vt, f[1] * vt, f[2] * vt];
  const stressTarget = (f, stress) => {
    let g = f;
    if (stress === 1) g = [f[0] * st.jaw, f[1], f[2]];                          // open jaw when shouting
    else if (stress === 0) g = [lerp(f[0], CENTRAL[0], st.red), lerp(f[1], CENTRAL[1], st.red), lerp(f[2], CENTRAL[2], st.red * 0.78)];
    return scale(g);
  };
  const setF = (ts, ramp, f, bw) => {
    tr.go('F1', ts, ramp, f[0]); tr.go('F2', ts, ramp, f[1]); tr.go('F3', ts, ramp, f[2]);
    const b = bw || [70, 110, 170];
    tr.go('B1', ts, ramp, b[0] * st.bw); tr.go('B2', ts, ramp, b[1] * st.bw); tr.go('B3', ts, ramp, b[2] * st.bw);
  };
  const amp = (ts, ra, av, ah, af, nas = 0) => {
    tr.go('AV', ts, ra, av); tr.go('AH', ts, ra, ah); tr.go('AF', ts, ra, af); tr.go('NAS', ts, ra, nas);
  };
  // formant target of the next vowel-like item (for stop/HH look-ahead)
  const nextTarget = (i) => {
    for (let j = i + 1; j < Math.min(n, i + 3); j++) {
      const q = items[j];
      if (q.pause) break;
      if (q.p.cls === 'V' || q.p.cls === 'D' || q.p.cls === 'G') return { f: stressTarget(q.p.f, q.stress), stress: q.stress, it: q };
      if (q.p.cls === 'S' || q.p.cls === 'F' || q.p.cls === 'A') break;
    }
    return null;
  };

  for (let i = 0; i < n; i++) {
    const it = items[i];
    if (it.pause) { amp(it.t0, 0.015, 0, 0, 0); continue; }
    const p = it.p, ts = it.t0, d = it.d, prev = items[i - 1], next = items[i + 1];
    const prevCls = prev && prev.p ? prev.p.cls : null;
    // formant transition time into this segment
    const rf = (prevCls === 'G' || prevCls === 'N' ? 0.05 : prevCls === 'V' || prevCls === 'D' ? 0.06 : 0.04) * st.rs;
    const stressAv = it.stress === 1 ? 1.0 : it.stress === 2 ? 0.88 : st.unst;

    if (p.cls === 'V' || p.cls === 'D') {
      const f = stressTarget(p.f, it.stress);
      const ramp = Math.min(rf, d * 0.55);
      setF(ts, ramp, f);
      tr.go('LP', ts, 0.01, st.lpv);
      amp(ts, Math.min(0.02, d * 0.3), st.av * stressAv, st.ahv, 0);
      if (p.cls === 'D') {
        const f2 = stressTarget(p.f2, it.stress);
        tr.go('F1', ts + d * 0.35, d * 0.55, f2[0]); tr.go('F2', ts + d * 0.35, d * 0.55, f2[1]); tr.go('F3', ts + d * 0.35, d * 0.55, f2[2]);
      } else if (next && next.p && next.p.cls === 'S') {
        // vowel -> stop: formants start moving to the stop's locus in the last 35 ms
        const loc = locusFor(next.p.place, f, st.loc, st.f1loc, vt);
        const tm = Math.max(ts + ramp, ts + d - 0.035);
        tr.go('F2', tm, ts + d - tm, lerp(f[1], loc[1], 0.45)); tr.go('F3', tm, ts + d - tm, lerp(f[2], loc[2], 0.35));
        tr.go('F1', tm, ts + d - tm, lerp(f[0], loc[0], 0.35));
      }
      if (next && next.p && next.p.cls === 'N') {
        tr.go('NAS', ts + d * 0.55, d * 0.35, 0.45);
        // formants lean toward the nasal's place (lips / tongue tip / back) over the last third of the vowel
        const npl = next.ph === 'M' ? 'lab' : next.ph === 'N' ? 'alv' : 'vel';
        const loc = locusFor(npl, f, 1, 300, vt), tm = ts + d * 0.62;
        tr.go('F2', tm, ts + d - tm, lerp(f[1], loc[1], st.vcn)); tr.go('F3', tm, ts + d - tm, lerp(f[2], loc[2], st.vcn));
      }
      if (i === lastIdx) tr.go('AV', ts + d * 0.7, d * 0.3, 0);
    } else if (p.cls === 'G') {
      const f = scale(p.f);
      setF(ts, Math.min(0.025, d * 0.5), f);
      tr.go('LP', ts, 0.01, 0.9);
      amp(ts, 0.012, st.av * p.av * 0.9, 0.02, 0);
    } else if (p.cls === 'N') {
      setF(ts, 0.025, scale(p.f), [100, 200, 260]);
      tr.go('NZ', ts, 0.01, p.nz * vt);
      tr.go('LP', ts, 0.01, 0.5);
      amp(ts, 0.012, st.av * p.av, 0, 0, 1);
      if (i === lastIdx) tr.go('AV', ts + d * 0.75, d * 0.25, 0);
    } else if (p.cls === 'F') {
      const af = p.af, voiced = p.av > 0;
      tr.go('FC', ts, 0.005, p.fc); tr.go('FBW', ts, 0.005, p.fbw);
      tr.go('LP', ts, 0.01, voiced ? 0.3 : 0.95);
      if (voiced) {
        // voiced fricatives: voice bar with a low F1 (like the other voiced obstruents), F2/F3 toward the next vowel if there is one
        const nt = nextTarget(i);
        setF(ts, 0.03, nt ? [Math.min(nt.f[0], 300 * vt), nt.f[1], nt.f[2]] : scale([280, 1400, 2400]));
      }
      amp(ts, 0.01, voiced ? p.av * 0.8 : 0, 0, af * 1.2 * (voiced ? st.vfric : 1));
      // fade the noise just before the next segment so edges don't click
      tr.go('AF', ts + d - 0.012, 0.012, 0);
    } else if (p.cls === 'H') {
      const nt = nextTarget(i);
      const f = nt ? nt.f : scale(CENTRAL);
      setF(ts, 0.01, f);
      tr.go('LP', ts, 0.01, 0.95);
      amp(ts, 0.01, 0, 0.8, 0);
    } else if (p.cls === 'S') {
      const nt = nextTarget(i);
      const vF = nt ? nt.f : scale(CENTRAL);
      const loc = locusFor(p.place, vF, st.loc, st.f1loc, vt);
      const b = BURST[p.place];
      const tb = ts + it.clos;
      // closure: voice bar (voiced) or silence; formants head for the locus
      setF(ts, 0.03, loc);
      const bar = p.voiced && !it.bare;     // voice bar only when the stop is between voiced sounds
      amp(ts, 0.008, bar ? 0.34 : 0, 0, 0);
      tr.go('LP', ts, 0.01, bar ? st.bar : 0.9);
      // burst
      let fc = b.fc;
      if (p.place === 'alv') fc = st.alvFc * (1 - st.alvDark * Math.max(0, Math.min(1, (1500 - (nt ? nt.f[1] : 1500)) / 900)) * 0.45);
      if (p.place === 'vel') fc = Math.min(3200, Math.max(1700, (nt ? nt.f[1] : 1500) + 350));
      tr.go('FC', tb - 0.002, 0.001, fc); tr.go('FBW', tb - 0.002, 0.001, b.fbw);
      const bAmp = b.amp * (p.voiced ? (it.bare ? st.bareAmp : 0.55) : 1) * 2.4 * (st.bg ?? 1) * (i === lastIdx ? st.finAmp : 1);
      tr.go('AF', tb, 0.0015, bAmp);
      tr.go('AF', tb + it.burstD, it.burstD * 0.5, 0);
      // aspiration: noise through the (moving) vocal tract; formants glide to the vowel
      if (!p.voiced && it.aspD > 0.004) {
        tr.go('AH', tb, 0.002, st.asp);
        tr.go('AH', tb + it.burstD + it.aspD * 0.7, it.aspD * 0.3, 0.0);
        tr.go('LP', tb, 0.01, 0.95);
      } else if (it.bare) {
        tr.go('AH', tb, 0.002, 0.45);
        tr.go('AH', tb + it.burstD + it.aspD * 0.6, it.aspD * 0.4, 0);
        tr.go('LP', tb, 0.01, 0.95);
      } else if (p.voiced) {
        tr.go('AV', tb, 0.006, 0.5);   // voicing resumes through the release ...
        tr.go('LP', tb, 0.01, 0.9);
        // ... but only into a voiced sound: before silence/a voiceless sound it dies right after the burst (no "-uh" tail)
        if (!isVoicedSeg(next)) tr.go('AV', tb + it.burstD + 0.006, 0.02, 0);
      }
      if (nt) {
        const t1 = tb + it.burstD;
        setF(t1, it.aspD + 0.02, nt.f);
      }
    } else if (p.cls === 'A') {
      const clos = p.closure / 1000 * tempo, fric = p.fric / 1000 * tempo;
      const tb = ts + clos;
      setF(ts, 0.02, scale([220, 1700, 2600]));
      amp(ts, 0.006, p.voiced ? 0.3 : 0, 0, 0);
      tr.go('FC', tb - 0.002, 0.001, 3400); tr.go('FBW', tb - 0.002, 0.001, 2400);
      tr.go('AF', tb, 0.002, 1.1 * (p.voiced ? 0.8 : 1) * 1.3);
      if (p.voiced) tr.go('AV', tb, 0.01, 0.3);
      tr.go('AF', ts + d - 0.015, 0.015, 0);
    }
  }
  // pitch
  planPitch(tr, items, st, nuclear, total);
  // fade out the end
  tr.go('AV', total - 0.09, 0.05, 0); tr.go('AH', total - 0.09, 0.05, 0); tr.go('AF', total - 0.09, 0.05, 0);
  return { track: tr, dur: total, items };
}

/** Formants (already scaled by the vocal-tract factor) a stop pulls the neighbouring vowel toward; vF = the vowel's scaled formants. */
function locusFor(place, vF, amt, f1, vt) {
  const L = LOCUS[place].f;
  const loc = place === 'vel' ? [f1, (vF[1] / vt) * 0.55 + 1900 * 0.45, 2300] : [f1, L[1], L[2]];   // velar pinch follows the vowel's F2
  return [loc[0] * vt, lerp(vF[1], loc[1] * vt, amt), lerp(vF[2], loc[2] * vt, amt)];
}

// Excited announcer intonation: baseline + gentle declination + pitch accents on stressed vowels (largest on the last one,
// followed by a sharp fall) + a scoop up from the start.
function planPitch(tr, items, st, nuclear, total) {
  const accents = [];
  items.forEach((it, i) => {
    if (it.pause || !it.p || !(it.p.cls === 'V' || it.p.cls === 'D')) return;
    if (it.stress === 1 || it.stress === 2) {
      const nuc = i === nuclear;
      const amp = (nuc ? 0.46 : it.stress === 1 ? 0.3 : 0.13) * st.accent;
      accents.push({ tc: it.t0 + it.d * (nuc ? 0.22 : 0.3), amp, sig: 0.04 + it.d * 0.32 });
    }
  });
  const nucA = accents.length ? accents[accents.length - 1] : null;
  const step = 0.006;
  const base = Math.log(st.base);
  for (let tt = 0; tt <= total + step; tt += step) {
    let lf = base + 0.1 - 0.16 * (tt / total);
    lf -= 0.14 * Math.exp(-tt / 0.07);                       // start slightly low, scoop up
    for (const a of accents) lf += a.amp * Math.exp(-0.5 * Math.pow((tt - a.tc) / a.sig, 2));
    if (nucA && tt > nucA.tc) lf -= st.fall * (1 - Math.exp(-(tt - nucA.tc) / 0.16));  // final fall
    tr.key('F0', tt, Math.min(240, Math.max(85, Math.exp(lf))));
  }
}

/** Generator: ARPAbet string -> { samples, dur, plan } (yields while synthesising). */
export function* renderPhonemesIter(src, style = {}, seed = 1) {
  const plan = planLine(src, style);
  const samples = yield* synthesizeIter(plan.track, plan.dur, { vt: style.vt ?? STYLE.vt, seed, gv: 1, fg: style.fg ?? STYLE.fg, pre: style.pre ?? STYLE.pre });
  return { samples, dur: plan.dur, plan };
}
export { SR };
