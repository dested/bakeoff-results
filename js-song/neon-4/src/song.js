'use strict';

const { clamp } = require('./dsp');

// ============================================================================
// SONG: "Neon Horizon" — Melodic Synthwave in D Minor, 118 BPM
// Structure (61 bars + natural chord & reverb decay -> ~2:11):
//   Bars  0- 7 (0:00 - 0:16.3): Intro (Atmospheric pad, arp bloom, FM EP motif, filtered kick)
//   Bars  8-15 (0:16.3 - 0:32.5): Verse 1 (Tight synthwave pocket, syncopated bass, FM EP melody)
//   Bars 16-19 (0:32.5 - 0:40.7): Pre-Chorus (Harmonic lift, brass swell, riser & tom build)
//   Bars 20-27 (0:40.7 - 0:57.0): Chorus 1 — The Hook (Soaring lead, poly-brass stabs, full drums)
//   Bars 28-35 (0:57.0 - 1:13.2): Verse 2 (Developed groove + shaker, busier bass, call-and-response)
//   Bars 36-43 (1:13.2 - 1:29.5): Bridge / Breakdown & Epic Build (Solo FM EP -> heartbeat kick -> tom cascade)
//   Bars 44-55 (1:29.5 - 1:53.9): Final Chorus & Climax Tag (Elevated hook + harmony lead + full brass)
//   Bars 56-60 (1:53.9 - 2:11.0): Outro & Resolved Cadence (Half-time wind-down, ritardando, rolled Dm9 natural decay)
// ============================================================================

const BPM = 118.0;
const BEAT_SEC = 60.0 / BPM; // ~0.50847458 s
const RIT_START_BEAT = 232.0; // Bar 58 beat 0 (gentle musical ritardando into final chord at beat 240)

// Exact continuous monotonic beat -> seconds map with graceful quadratic ritardando in bars 58-60
function beatToTime(beat) {
  if (beat <= RIT_START_BEAT) {
    return beat * BEAT_SEC;
  }
  const u = beat - RIT_START_BEAT; // 0 .. 12+
  // Instantaneous beat duration increases smoothly from BEAT_SEC up to ~1.42 * BEAT_SEC over 8 beats
  // d(t)/d(u) = BEAT_SEC * (1 + 0.052 * u) -> integral = BEAT_SEC * (u + 0.026 * u^2)
  const uClamped = Math.min(u, 10.0);
  const extra = Math.max(0.0, u - 10.0);
  return RIT_START_BEAT * BEAT_SEC + BEAT_SEC * (uClamped + 0.026 * uClamped * uClamped + extra * 1.52);
}

// Duration between two beats
function beatsDur(startBeat, lenBeats) {
  return beatToTime(startBeat + lenBeats) - beatToTime(startBeat);
}

// Voice-led lush D-minor chord library (smooth top-voice motion, clean low-mid separation)
const CHORDS = {
  Dm9:    { root: 38, pad: [53, 57, 60, 64], ep: [50, 57, 60, 64, 65], arp: [62, 65, 69, 72, 76, 72, 69, 65], brass: [57, 62, 65, 69] },
  Bbmaj7: { root: 34, pad: [53, 57, 58, 62], ep: [46, 53, 57, 62, 65], arp: [58, 62, 65, 69, 74, 69, 65, 62], brass: [58, 62, 65, 69] },
  Fmaj9:  { root: 29, pad: [52, 57, 60, 67], ep: [53, 57, 60, 64, 67], arp: [60, 65, 69, 72, 76, 72, 69, 65], brass: [57, 60, 65, 69] },
  Cadd9:  { root: 36, pad: [52, 55, 60, 62], ep: [48, 55, 60, 62, 64], arp: [60, 64, 67, 72, 74, 72, 67, 64], brass: [55, 60, 64, 67] },
  Gm9:    { root: 31, pad: [53, 57, 58, 62], ep: [50, 55, 58, 62, 65], arp: [58, 62, 67, 69, 74, 69, 67, 62], brass: [55, 58, 62, 65] },
  A7sus4: { root: 33, pad: [52, 55, 57, 62], ep: [45, 52, 55, 62, 64], arp: [57, 62, 64, 67, 69, 67, 64, 62], brass: [55, 57, 62, 64] },
  A7:     { root: 33, pad: [52, 55, 61, 64], ep: [45, 52, 55, 61, 64], arp: [57, 61, 64, 67, 69, 67, 64, 61], brass: [55, 61, 64, 69] },
  Csus4:  { root: 36, pad: [53, 55, 60, 65], ep: [48, 53, 55, 60, 65], arp: [60, 65, 67, 72, 74, 72, 67, 65], brass: [55, 60, 65, 67] },
  C:      { root: 36, pad: [52, 55, 60, 64], ep: [48, 52, 55, 60, 64], arp: [60, 64, 67, 72, 76, 72, 67, 64], brass: [55, 60, 64, 67] },
  F_A:    { root: 33, pad: [53, 57, 60, 65], ep: [53, 57, 60, 65, 69], arp: [60, 65, 69, 72, 77, 72, 69, 65], brass: [57, 60, 65, 69] },
};

// Chord chart per bar: either a single chord string or [{ beat: 0, chord }, { beat: 2, chord }]
const BAR_CHORDS = [
  // Intro (0-7)
  'Dm9', 'Dm9', 'Bbmaj7', 'Cadd9',
  'Dm9', 'Bbmaj7', 'Gm9', 'Cadd9',
  // Verse 1 (8-15)
  'Dm9', 'Bbmaj7', 'Gm9', [{ beat: 0, chord: 'A7sus4' }, { beat: 2, chord: 'A7' }],
  'Dm9', 'Bbmaj7', 'Gm9', 'Cadd9',
  // Pre-Chorus (16-19)
  'Bbmaj7', 'Cadd9', 'Dm9', [{ beat: 0, chord: 'Csus4' }, { beat: 2, chord: 'C' }],
  // Chorus 1 (20-27)
  'Dm9', 'Bbmaj7', 'Fmaj9', 'Cadd9',
  'Dm9', 'Bbmaj7', 'Gm9', [{ beat: 0, chord: 'Csus4' }, { beat: 2, chord: 'C' }],
  // Verse 2 (28-35)
  'Dm9', 'Bbmaj7', 'Gm9', [{ beat: 0, chord: 'A7sus4' }, { beat: 2, chord: 'A7' }],
  'Dm9', 'Bbmaj7', 'Gm9', 'Cadd9',
  // Bridge Breakdown (36-39) & Epic Build (40-43)
  'Gm9', 'Dm9', 'Bbmaj7', [{ beat: 0, chord: 'A7sus4' }, { beat: 2, chord: 'A7' }],
  'Gm9', 'F_A', 'Bbmaj7', [{ beat: 0, chord: 'Csus4' }, { beat: 2, chord: 'C' }],
  // Final Chorus (44-51) + Soaring Tag (52-55)
  'Dm9', 'Bbmaj7', 'Fmaj9', 'Cadd9',
  'Dm9', 'Bbmaj7', 'Gm9', 'Cadd9',
  'Dm9', 'Bbmaj7', 'Fmaj9', 'Cadd9',
  // Outro (56-59) + Final Cadence (60)
  'Bbmaj7', 'Cadd9', 'Gm9', 'Cadd9',
  'Dm9',
];

function getBarSegments(bar) {
  const entry = BAR_CHORDS[bar];
  if (typeof entry === 'string') {
    return [{ beat: 0, len: 4, chord: entry }];
  }
  const segs = [];
  for (let i = 0; i < entry.length; i++) {
    const start = entry[i].beat;
    const end = i + 1 < entry.length ? entry[i + 1].beat : 4;
    segs.push({ beat: start, len: end - start, chord: entry[i].chord });
  }
  return segs;
}

// Human timing helper: subtle 16th swing (~53%) + micro-jitter + pocket offset
function humanTime(beat, rng, opts = {}) {
  const swingAmt = opts.swing ?? 0.028; // subtle 16th-note groove
  const sub16 = (beat * 4) % 2;
  let b = beat;
  // Delay odd 16ths slightly for warm human pocket
  if (Math.abs(sub16 - 1.0) < 0.08) {
    b += swingAmt * 0.25;
  }
  const jitterMs = opts.jitterMs ?? 3.2;
  const pocketMs = opts.pocketMs ?? 0.0;
  return Math.max(0.0, beatToTime(b) + (pocketMs + rng.gauss() * jitterMs) * 0.001);
}

// Piecewise linear macro automation evaluator
function makeCurve(points) {
  // points: [[beat, value], ...]
  const tPts = points.map(([b, v]) => [beatToTime(b), v]);
  return (t) => {
    if (t <= tPts[0][0]) return tPts[0][1];
    const last = tPts[tPts.length - 1];
    if (t >= last[0]) return last[1];
    for (let i = 0; i < tPts.length - 1; i++) {
      const [t0, v0] = tPts[i];
      const [t1, v1] = tPts[i + 1];
      if (t >= t0 && t <= t1) {
        if (t1 <= t0) return v1;
        const u = (t - t0) / (t1 - t0);
        return v0 + (v1 - v0) * u;
      }
    }
    return last[1];
  };
}

function buildSong(prng) {
  const rng = prng.fork('compose');
  const drums = [];
  const bass = [];
  const pad = [];
  const fmep = [];
  const arp = [];
  const lead = [];
  const leadHarm = [];
  const brass = [];
  const kickTimes = []; // exact timestamps for smooth musical sidechain ducking!

  const addDrum = (beat, type, vel, extra = {}) => {
    const pocket = type === 'snare' || type === 'clap' ? 4.5 : type === 'hatClosed' ? -1.0 : 0.0;
    const jitter = type === 'kick' ? 1.8 : 3.2;
    const t = humanTime(beat, rng, {
      swing: (type === 'hatClosed' || type === 'shaker' || (type === 'snare' && vel < 0.45)) ? 0.032 : 0.0,
      jitterMs: extra.exact ? 0.5 : jitter,
      pocketMs: extra.pocketMs ?? pocket,
    });
    const ev = { time: t, type, vel: clamp(vel * rng.range(0.95, 1.05), 0.05, 1.15), ...extra };
    drums.push(ev);
    if (type === 'kick' && (extra.toneHz == null || extra.toneHz > 700)) {
      kickTimes.push({ time: t, strength: clamp(vel, 0.25, 1.0) });
    }
  };

  // ==========================================================================
  // 1. DRUMS & PERCUSSION (Dynamic groove, ghost notes, unique fills!)
  // ==========================================================================
  for (let bar = 0; bar <= 60; bar++) {
    const b0 = bar * 4;

    // --- INTRO (Bars 0-7) ---
    if (bar >= 4 && bar <= 7) {
      // Filtered heartbeat kick gently opening up across bars 4-7
      const tone = 380 + (bar - 4) * 950;
      const v = 0.62 + (bar - 4) * 0.08;
      addDrum(b0 + 0, 'kick', v, { toneHz: tone });
      addDrum(b0 + 1, 'kick', v * 0.88, { toneHz: tone });
      addDrum(b0 + 2, 'kick', v * 0.94, { toneHz: tone });
      addDrum(b0 + 3, 'kick', v * 0.86, { toneHz: tone });

      if (bar >= 6) {
        // Soft 8th hi-hats tiptoeing in
        for (let s = 0; s < 8; s++) {
          const acc = s % 2 === 0 ? 0.55 : 0.36;
          addDrum(b0 + s * 0.5, 'hatClosed', acc * (bar === 6 ? 0.72 : 0.92), { openness: 0.22 });
        }
      }
      if (bar === 7) {
        // Fill #1 (Intro -> Verse 1): Crisp snare pickup + stereo tom turn!
        addDrum(b0 + 2.0, 'snare', 0.62);
        addDrum(b0 + 2.75, 'snare', 0.34); // ghost drag
        addDrum(b0 + 3.0, 'tomHi', 0.76);
        addDrum(b0 + 3.25, 'tomMid', 0.80);
        addDrum(b0 + 3.5, 'snare', 0.88);
        addDrum(b0 + 3.75, 'tomLo', 0.84);
      }
    }

    // --- VERSE 1 (Bars 8-15) ---
    if (bar >= 8 && bar <= 15) {
      if (bar === 8) addDrum(b0, 'crash', 0.72);
      const isFillBar = (bar === 11 || bar === 15);
      // Driving 4-on-the-floor / synthwave groove kick (with occasional syncopated pickup)
      addDrum(b0 + 0.0, 'kick', 0.95);
      addDrum(b0 + 1.0, 'kick', 0.86);
      addDrum(b0 + 2.0, 'kick', 0.92);
      if (bar % 2 === 1 && !isFillBar) {
        addDrum(b0 + 2.75, 'kick', 0.62);
      }
      addDrum(b0 + 3.0, 'kick', 0.88);

      // Authoritative gated snare on 2 & 4 + delicate ghost notes!
      addDrum(b0 + 1.0, 'snare', 0.92);
      addDrum(b0 + 1.75, 'snare', 0.28); // subtle ghost note (stays dry below gate!)
      if (bar !== 15) {
        addDrum(b0 + 3.0, 'snare', 0.95);
        if (bar % 2 === 0) addDrum(b0 + 3.75, 'snare', 0.30);
      }

      // Expressive 16th/8th hi-hat groove with dynamics & offbeat open hats
      for (let s = 0; s < 16; s++) {
        if (bar === 15 && s >= 12) continue;
        const beat = b0 + s * 0.25;
        if (s === 14 && (bar % 2 === 1) && !isFillBar) {
          addDrum(beat, 'hatOpen', 0.62, { dur: 0.28 });
        } else if (s % 2 === 0) {
          const v = (s % 4 === 0) ? 0.74 : 0.58;
          addDrum(beat, 'hatClosed', v, { openness: s % 4 === 2 ? 0.42 : 0.24 });
        } else if (s === 3 || s === 7 || s === 11 || s === 15) {
          // Subtle ghost 16th hats that make it breathe
          addDrum(beat, 'hatClosed', 0.30, { openness: 0.14 });
        }
      }

      if (bar === 11) {
        // Fill #2 (Mid-Verse 1 turnaround): quick syncopated snare + tom nudge
        addDrum(b0 + 3.5, 'tomHi', 0.72);
        addDrum(b0 + 3.75, 'tomMid', 0.78);
      }
      if (bar === 15) {
        // Fill #3 (Verse 1 -> Pre-Chorus): energetic 80s snare & tom fill
        addDrum(b0 + 2.5, 'snare', 0.76);
        addDrum(b0 + 3.0, 'snare', 0.92);
        addDrum(b0 + 3.25, 'tomHi', 0.78);
        addDrum(b0 + 3.5, 'tomMid', 0.84);
        addDrum(b0 + 3.75, 'tomLo', 0.92);
      }
    }

    // --- PRE-CHORUS (Bars 16-19) ---
    if (bar >= 16 && bar <= 19) {
      if (bar === 16) addDrum(b0, 'crash', 0.65);
      // Riser swells across bars 18-19 directly into Chorus 1!
      if (bar === 18) {
        drums.push({ time: beatToTime(b0), type: 'riser', vel: 0.85, dur: beatsDur(b0, 7.85) });
      }
      if (bar < 19) {
        addDrum(b0 + 0.0, 'kick', 0.94);
        addDrum(b0 + 1.0, 'kick', 0.90);
        addDrum(b0 + 2.0, 'kick', 0.94);
        addDrum(b0 + 3.0, 'kick', 0.90);
        addDrum(b0 + 1.0, 'snare', 0.92);
        addDrum(b0 + 3.0, 'snare', 0.95);
        for (let s = 0; s < 8; s++) {
          const isOpen = (s === 6 && bar === 17);
          addDrum(b0 + s * 0.5, isOpen ? 'hatOpen' : 'hatClosed', s % 2 === 0 ? 0.74 : 0.60);
        }
        // Subtle shaker joins in Pre-Chorus for rising lift
        for (let s = 0; s < 16; s++) {
          addDrum(b0 + s * 0.25, 'shaker', (s % 4 === 2 ? 0.62 : 0.34) * (0.65 + (bar - 16) * 0.15));
        }
      } else {
        // Bar 19: Iconic Synthwave Pre-Chorus Snare Build + Tom Cascade into Chorus 1!
        addDrum(b0 + 0.0, 'kick', 0.96);
        addDrum(b0 + 1.0, 'kick', 0.94);
        addDrum(b0 + 2.0, 'kick', 0.96);
        addDrum(b0 + 0.0, 'snare', 0.72);
        addDrum(b0 + 0.5, 'snare', 0.76);
        addDrum(b0 + 1.0, 'snare', 0.82);
        addDrum(b0 + 1.5, 'snare', 0.88);
        addDrum(b0 + 2.0, 'snare', 0.94);
        addDrum(b0 + 2.25, 'snare', 0.62);
        addDrum(b0 + 2.5, 'snare', 0.96);
        addDrum(b0 + 2.75, 'snare', 0.72);
        // Classic 80s L -> C -> R tom drop on beat 3!
        addDrum(b0 + 3.0, 'tomHi', 0.94);
        addDrum(b0 + 3.25, 'tomMid', 0.96);
        addDrum(b0 + 3.5, 'tomLo', 1.02);
        // Brief breathless 16th-note air pocket on 3.75 before CRASH!
      }
    }

    // --- CHORUS 1 (Bars 20-27) ---
    if (bar >= 20 && bar <= 27) {
      if (bar === 20 || bar === 24) addDrum(b0, 'crash', bar === 20 ? 0.98 : 0.82);
      const isLast = (bar === 27);
      // Full anthemic 4-on-the-floor kick with energy!
      addDrum(b0 + 0.0, 'kick', 1.02);
      addDrum(b0 + 1.0, 'kick', 0.94);
      addDrum(b0 + 2.0, 'kick', 0.98);
      if (!isLast && (bar % 2 === 1)) addDrum(b0 + 2.5, 'kick', 0.72);
      addDrum(b0 + 3.0, 'kick', 0.95);

      // Massive gated snare + layered 80s stereo clap on 2 & 4!
      addDrum(b0 + 1.0, 'snare', 1.00);
      addDrum(b0 + 1.0, 'clap', 0.74, { pocketMs: 2.0 });
      addDrum(b0 + 1.75, 'snare', 0.30);
      if (!isLast) {
        addDrum(b0 + 3.0, 'snare', 1.02);
        addDrum(b0 + 3.0, 'clap', 0.78, { pocketMs: 2.5 });
      }

      // Driving offbeat open hats + crisp 16ths + shimmering shaker
      for (let s = 0; s < 16; s++) {
        if (isLast && s >= 12) continue;
        const bt = b0 + s * 0.25;
        if (s === 6 || s === 14) {
          addDrum(bt, 'hatOpen', 0.70, { dur: 0.24 });
        } else if (s % 2 === 0) {
          addDrum(bt, 'hatClosed', s % 4 === 0 ? 0.80 : 0.62, { openness: 0.30 });
        } else {
          addDrum(bt, 'hatClosed', 0.34, { openness: 0.16 });
        }
        addDrum(bt, 'shaker', s % 4 === 2 ? 0.68 : (s % 2 === 0 ? 0.42 : 0.28));
      }

      if (bar === 23) {
        // Mid-chorus micro-fill into phrase 2
        addDrum(b0 + 3.5, 'tomHi', 0.76);
        addDrum(b0 + 3.75, 'tomLo', 0.84);
      }
      if (isLast) {
        // Fill #4 (Chorus 1 -> Verse 2): crisp turnaround fill
        addDrum(b0 + 3.0, 'snare', 0.96);
        addDrum(b0 + 3.0, 'clap', 0.65);
        addDrum(b0 + 3.375, 'tomHi', 0.78);
        addDrum(b0 + 3.625, 'tomMid', 0.82);
        addDrum(b0 + 3.8125, 'tomLo', 0.86);
      }
    }

    // --- VERSE 2 (Bars 28-35) ---
    if (bar >= 28 && bar <= 35) {
      if (bar === 28) addDrum(b0, 'crash', 0.80);
      const isLast = (bar === 35);
      // Funkier syncopated kick pattern for momentum
      addDrum(b0 + 0.0, 'kick', 0.96);
      addDrum(b0 + 1.0, 'kick', 0.86);
      if (bar % 2 === 0) addDrum(b0 + 1.75, 'kick', 0.64);
      addDrum(b0 + 2.0, 'kick', 0.92);
      if (!isLast) addDrum(b0 + 3.0, 'kick', 0.88);

      addDrum(b0 + 1.0, 'snare', 0.94);
      addDrum(b0 + 1.75, 'snare', 0.32);
      if (!isLast) {
        addDrum(b0 + 3.0, 'snare', 0.96);
        if (bar >= 32) addDrum(b0 + 3.0, 'clap', 0.48); // subtle energy lift in 2nd half
        addDrum(b0 + 3.75, 'snare', 0.30);
      } else {
        // Bar 35: Gentle pullback fill dropping smoothly into atmospheric Bridge!
        addDrum(b0 + 2.5, 'snare', 0.68);
        addDrum(b0 + 3.0, 'tomHi', 0.72);
        addDrum(b0 + 3.5, 'tomMid', 0.66);
      }

      for (let s = 0; s < 16; s++) {
        if (isLast && s >= 10) continue;
        const bt = b0 + s * 0.25;
        if (s === 14 && !isLast) {
          addDrum(bt, 'hatOpen', 0.62, { dur: 0.24 });
        } else if (s % 2 === 0) {
          addDrum(bt, 'hatClosed', s % 4 === 0 ? 0.74 : 0.56, { openness: 0.28 });
        } else if (s % 4 === 3) {
          addDrum(bt, 'hatClosed', 0.32, { openness: 0.14 });
        }
        // Signature Verse 2 driving 16th shaker groove
        addDrum(bt, 'shaker', s % 4 === 2 ? 0.66 : (s % 2 === 0 ? 0.40 : 0.26));
      }

      if (bar === 31) {
        addDrum(b0 + 3.5, 'snare', 0.72);
        addDrum(b0 + 3.75, 'tomLo', 0.80);
      }
    }

    // --- BRIDGE BREAKDOWN (36-39: DRUMS OUT!) & EPIC BUILD (40-43) ---
    if (bar === 36) {
      // Soft atmospheric crash wash as drums drop out completely!
      addDrum(b0, 'crash', 0.68, { dur: 3.4 });
    }
    if (bar >= 40 && bar <= 43) {
      if (bar === 41) {
        // Huge 3-bar rising noise sweep into the Final Climax!
        drums.push({ time: beatToTime(b0), type: 'riser', vel: 1.0, dur: beatsDur(b0, 11.85) });
      }
      const tone = bar === 40 ? 480 : bar === 41 ? 1400 : 9500;
      const kv = 0.72 + (bar - 40) * 0.09;
      addDrum(b0 + 0.0, 'kick', kv, { toneHz: tone });
      addDrum(b0 + 1.0, 'kick', kv * 0.94, { toneHz: tone });
      addDrum(b0 + 2.0, 'kick', kv * 0.98, { toneHz: tone });
      if (bar < 43) addDrum(b0 + 3.0, 'kick', kv * 0.94, { toneHz: tone });

      if (bar === 41) {
        // Shimmering hats return softly
        for (let s = 0; s < 8; s++) addDrum(b0 + s * 0.5, 'hatClosed', 0.42 + s * 0.03);
      }
      if (bar === 42) {
        // Rising 4-on-the-floor snare drive
        for (let q = 0; q < 4; q++) {
          addDrum(b0 + q, 'snare', 0.62 + q * 0.08);
          addDrum(b0 + q, 'clap', 0.35 + q * 0.07);
        }
        for (let s = 0; s < 16; s++) addDrum(b0 + s * 0.25, 'shaker', 0.38 + s * 0.02);
      }
      if (bar === 43) {
        // THE EPIC CLIMAX BUILD FILL: 8ths -> 16ths -> huge 80s L->C->R stereo tom cascade!
        addDrum(b0 + 0.0, 'snare', 0.78);
        addDrum(b0 + 0.5, 'snare', 0.82);
        addDrum(b0 + 1.0, 'snare', 0.88);
        addDrum(b0 + 1.5, 'snare', 0.92);
        addDrum(b0 + 2.0, 'snare', 0.96);
        addDrum(b0 + 2.25, 'snare', 0.72);
        addDrum(b0 + 2.5, 'snare', 1.00);
        addDrum(b0 + 2.5, 'clap', 0.82);
        addDrum(b0 + 2.75, 'tomHi', 0.96);
        addDrum(b0 + 3.0, 'tomHi', 1.02);
        addDrum(b0 + 3.25, 'tomMid', 1.06);
        addDrum(b0 + 3.5, 'tomLo', 1.12);
        // Breathless 16th-note air gap on 3.75 -> EXPLOSION at bar 44!
      }
    }

    // --- FINAL CHORUS & CLIMAX TAG (Bars 44-55) ---
    if (bar >= 44 && bar <= 55) {
      if (bar === 44 || bar === 48 || bar === 52) {
        addDrum(b0, 'crash', bar === 44 ? 1.06 : 0.88, { dur: 3.2 });
      }
      const isLast = (bar === 55);
      addDrum(b0 + 0.0, 'kick', 1.05);
      addDrum(b0 + 1.0, 'kick', 0.96);
      addDrum(b0 + 2.0, 'kick', 1.00);
      if (!isLast && (bar % 2 === 1)) addDrum(b0 + 2.5, 'kick', 0.76);
      if (!isLast) addDrum(b0 + 3.0, 'kick', 0.98);

      addDrum(b0 + 1.0, 'snare', 1.04);
      addDrum(b0 + 1.0, 'clap', 0.82, { pocketMs: 2.0 });
      addDrum(b0 + 1.75, 'snare', 0.32);
      if (!isLast) {
        addDrum(b0 + 3.0, 'snare', 1.05);
        addDrum(b0 + 3.0, 'clap', 0.86, { pocketMs: 2.5 });
      }

      for (let s = 0; s < 16; s++) {
        if (isLast && s >= 10) continue;
        const bt = b0 + s * 0.25;
        if (s === 6 || s === 14) {
          addDrum(bt, 'hatOpen', 0.74, { dur: 0.25 });
        } else if (s % 2 === 0) {
          addDrum(bt, 'hatClosed', s % 4 === 0 ? 0.84 : 0.66, { openness: 0.34 });
        } else {
          addDrum(bt, 'hatClosed', 0.38, { openness: 0.18 });
        }
        addDrum(bt, 'shaker', s % 4 === 2 ? 0.72 : (s % 2 === 0 ? 0.46 : 0.30));
      }

      if (bar === 47) {
        addDrum(b0 + 3.5, 'tomHi', 0.86);
        addDrum(b0 + 3.75, 'tomLo', 0.94);
      }
      if (bar === 51) {
        // Lift into soaring Post-Chorus Tag!
        addDrum(b0 + 3.25, 'tomHi', 0.84);
        addDrum(b0 + 3.5, 'tomMid', 0.90);
        addDrum(b0 + 3.75, 'tomLo', 0.96);
      }
      if (isLast) {
        // Warm decompressing fill easing out of climax into Outro
        addDrum(b0 + 2.5, 'snare', 0.82);
        addDrum(b0 + 3.0, 'tomHi', 0.80);
        addDrum(b0 + 3.375, 'tomMid', 0.74);
        addDrum(b0 + 3.75, 'tomLo', 0.68);
      }
    }

    // --- OUTRO (Bars 56-60): Clean wind-down -> drums exit naturally! ---
    if (bar === 56) {
      addDrum(b0, 'crash', 0.76, { dur: 3.0 });
      addDrum(b0 + 0.0, 'kick', 0.82, { toneHz: 2400 });
      addDrum(b0 + 2.5, 'kick', 0.68, { toneHz: 1800 });
      addDrum(b0 + 2.0, 'snare', 0.64); // spacious half-time backbeat
      for (let s = 0; s < 8; s++) addDrum(b0 + s * 0.5, 'hatClosed', (0.50 - s * 0.03), { openness: 0.24 });
    }
    if (bar === 57) {
      addDrum(b0 + 0.0, 'kick', 0.70, { toneHz: 1200 });
      addDrum(b0 + 2.0, 'snare', 0.46); // soft farewell snare tap
      for (let s = 0; s < 4; s++) addDrum(b0 + s * 0.5, 'hatClosed', 0.38 - s * 0.06);
    }
    if (bar === 60) {
      // Velvety soft-mallet sunset cymbal shimmer right on the final resolved Dm9 chord!
      addDrum(b0, 'crash', 0.28, { dur: 4.8, lpHz: 5200, attackSec: 0.085, exact: true });
    }
  }

  // ==========================================================================
  // 2. ANALOG MOOG/PROPHET BASS (Driving synthwave 8ths/16ths + slides + sub)
  // ==========================================================================
  const addBass = (beat, midi, lenBeats, vel, extra = {}) => {
    const t = humanTime(beat, rng, { swing: 0.022, jitterMs: 2.2 });
    const d = Math.max(0.05, beatsDur(beat, lenBeats));
    bass.push({ time: t, midi, dur: d, vel: clamp(vel * rng.range(0.95, 1.05), 0.25, 1.15), ...extra });
  };

  for (let bar = 0; bar <= 60; bar++) {
    const b0 = bar * 4;
    const segs = getBarSegments(bar);

    // Intro bars 0-3: warm sustained deep bass swells entering gently on bar 2
    if (bar >= 2 && bar <= 3) {
      const ch = CHORDS[segs[0].chord];
      addBass(b0, ch.root, 3.85, 0.58, { decay: 0.45, envAmt: 350, res: 0.14 });
    } else if (bar >= 4 && bar <= 7) {
      // Intro bars 4-7: 8th-note analog bass pulse waking up
      const ch = CHORDS[segs[0].chord];
      for (let e = 0; e < 8; e++) {
        const oct = (e === 3 || e === 7) ? 12 : 0;
        const v = (e % 2 === 0 ? 0.72 : 0.58) * (0.72 + (bar - 4) * 0.09);
        addBass(b0 + e * 0.5, ch.root + oct, 0.36, v, { decay: 0.14, envAmt: 750 + (bar - 4) * 160 });
      }
    } else if (bar >= 8 && bar <= 15) {
      // Verse 1: Tight funky syncopated 8th/16th synthwave bassline!
      for (const seg of segs) {
        const ch = CHORDS[seg.chord];
        const r = ch.root;
        const steps = seg.len === 4
          ? [
              { b: 0.0, m: r, l: 0.42, v: 0.92 },
              { b: 0.5, m: r, l: 0.34, v: 0.68 },
              { b: 1.0, m: r, l: 0.40, v: 0.84 },
              { b: 1.5, m: r + 12, l: 0.30, v: 0.74 },
              { b: 1.75, m: r + 10, l: 0.22, v: 0.60, glide: true, glideMs: 35 },
              { b: 2.0, m: r, l: 0.42, v: 0.90 },
              { b: 2.5, m: r, l: 0.32, v: 0.70 },
              { b: 3.0, m: r, l: 0.36, v: 0.84 },
              { b: 3.5, m: (bar % 2 === 1 ? r + 7 : r + 12), l: 0.38, v: 0.78 },
            ]
          : [
              { b: 0.0, m: r, l: 0.42, v: 0.90 },
              { b: 0.5, m: r, l: 0.34, v: 0.70 },
              { b: 1.0, m: r, l: 0.42, v: 0.86 },
              { b: 1.5, m: r + 12, l: 0.38, v: 0.76 },
            ];
        for (const st of steps) {
          addBass(b0 + seg.beat + st.b, st.m, st.l, st.v, {
            glide: st.glide, glideMs: st.glideMs, decay: 0.13, envAmt: 880, res: 0.17,
          });
        }
      }
    } else if (bar >= 16 && bar <= 19) {
      // Pre-Chorus: Driving propulsive 8ths climbing intensity
      for (const seg of segs) {
        const ch = CHORDS[seg.chord];
        const count = Math.round(seg.len * 2);
        for (let k = 0; k < count; k++) {
          const isLastBarBuild = (bar === 19 && seg.beat === 2);
          if (isLastBarBuild && k >= 2) {
            // 16th-note octave drive right into the Chorus!
            addBass(b0 + seg.beat + k * 0.5, ch.root, 0.20, 0.95, { decay: 0.11, envAmt: 1650 });
            if (k < 3) addBass(b0 + seg.beat + k * 0.5 + 0.25, ch.root + 12, 0.20, 0.88, { decay: 0.11, envAmt: 1750 });
          } else {
            const oct = (k % 2 === 1) ? 12 : 0;
            addBass(b0 + seg.beat + k * 0.5, ch.root + oct, 0.38, k % 2 === 0 ? 0.94 : 0.76, {
              decay: 0.16, envAmt: 1350 + (bar - 16) * 140,
            });
          }
        }
      }
    } else if ((bar >= 20 && bar <= 27) || (bar >= 44 && bar <= 55)) {
      // Chorus 1 & Final Chorus: Iconic pumping Outrun/Synthwave octave-driving bass!
      const isFinal = bar >= 44;
      for (const seg of segs) {
        const ch = CHORDS[seg.chord];
        const r = ch.root;
        // 8th-note alternating root / octave / 5th drive with juicy 16th anticipations
        const steps8 = Math.round(seg.len * 2);
        for (let k = 0; k < steps8; k++) {
          const b = b0 + seg.beat + k * 0.5;
          let note = r;
          let len = 0.39;
          let vel = 0.94;
          if (k % 2 === 1) {
            note = (k === 7 && seg.len === 4) ? r + 7 : r + 12;
            vel = 0.78;
            len = 0.34;
          }
          // Add extra syncopated 16th push on beat 2.75 every second bar
          if (k === 5 && bar % 2 === 0 && seg.len === 4) {
            addBass(b, r + 12, 0.21, 0.76, { decay: 0.11, envAmt: isFinal ? 1240 : 1080, res: 0.18 });
            addBass(b + 0.25, r + 10, 0.20, 0.70, { glide: true, glideMs: 32, decay: 0.11, envAmt: 1120, res: 0.18 });
          } else {
            addBass(b, note, len, vel * (isFinal ? 1.04 : 0.98), {
              decay: 0.13, envAmt: isFinal ? 1220 : 1060, res: 0.19,
            });
          }
        }
      }
    } else if (bar >= 28 && bar <= 35) {
      // Verse 2: Busier, funkier synth-disco bassline with slides & melodic passing tones
      for (const seg of segs) {
        const ch = CHORDS[seg.chord];
        const r = ch.root;
        if (seg.len === 4) {
          const pat = [
            { b: 0.0, m: r, l: 0.38, v: 0.94 },
            { b: 0.5, m: r + 12, l: 0.28, v: 0.74 },
            { b: 0.75, m: r, l: 0.22, v: 0.64 },
            { b: 1.0, m: r, l: 0.36, v: 0.88 },
            { b: 1.5, m: r + 12, l: 0.30, v: 0.80 },
            { b: 1.75, m: r + 10, l: 0.22, v: 0.68, glide: true, glideMs: 36 },
            { b: 2.0, m: r, l: 0.40, v: 0.92 },
            { b: 2.5, m: r + 7, l: 0.28, v: 0.76 },
            { b: 2.75, m: r + 10, l: 0.22, v: 0.68, glide: true, glideMs: 30 },
            { b: 3.0, m: r + 12, l: 0.34, v: 0.84 },
            { b: 3.5, m: r, l: 0.38, v: 0.82 },
          ];
          for (const p of pat) {
            if (bar === 35 && p.b >= 3.0) continue; // breathe before breakdown!
            addBass(b0 + p.b, p.m, p.l, p.v, { glide: p.glide, glideMs: p.glideMs, decay: 0.13, envAmt: 960, res: 0.17 });
          }
        } else {
          for (let k = 0; k < 4; k++) {
            addBass(b0 + seg.beat + k * 0.5, ch.root + (k % 2 ? 12 : 0), 0.36, 0.85, { decay: 0.13, envAmt: 940, res: 0.17 });
          }
        }
      }
    } else if (bar >= 36 && bar <= 39) {
      // Bridge Breakdown: Deep warm sustained sub pedal!
      for (const seg of segs) {
        const ch = CHORDS[seg.chord];
        addBass(b0 + seg.beat, ch.root, seg.len - 0.12, 0.74, { decay: 0.8, envAmt: 260, res: 0.12 });
      }
    } else if (bar >= 40 && bar <= 43) {
      // Bridge Epic Build: Driving ascending bassline waking back up!
      for (const seg of segs) {
        const ch = CHORDS[seg.chord];
        const steps = Math.round(seg.len * 2);
        for (let k = 0; k < steps; k++) {
          if (bar === 43 && seg.beat === 2 && k === 3) continue; // brief air gap before drop!
          const oct = (bar >= 42 && k % 2 === 1) ? 12 : 0;
          addBass(b0 + seg.beat + k * 0.5, ch.root + oct, 0.38, 0.76 + (bar - 40) * 0.06, {
            decay: 0.14, envAmt: 600 + (bar - 40) * 340,
          });
        }
      }
    } else if (bar >= 56 && bar <= 59) {
      // Outro: Warm spacious sustained bass notes easing down with ritardando
      const ch = CHORDS[segs[0].chord];
      addBass(b0, ch.root, 3.8, 0.76 - (bar - 56) * 0.06, { decay: 0.55, envAmt: 420 - (bar - 56) * 50, res: 0.14 });
    } else if (bar === 60) {
      // Final resolved D2 tonic sub-bass ringing naturally!
      addBass(b0, CHORDS.Dm9.root, 4.6, 0.78, { decay: 1.4, envAmt: 280, res: 0.10 });
    }
  }

  // ==========================================================================
  // 3. JUNO-60 WARM STEREO CHORUSED PAD (Evolving lush chords)
  // ==========================================================================
  const addPadChord = (beat, notesArr, lenBeats, vel, opts = {}) => {
    const t = beatToTime(beat);
    const d = beatsDur(beat, lenBeats);
    for (let i = 0; i < notesArr.length; i++) {
      const pan = notesArr.length > 1
        ? -0.45 + (0.9 * i) / (notesArr.length - 1) + rng.range(-0.06, 0.06)
        : 0.0;
      pad.push({
        time: t + rng.range(0, 0.012), // gentle analog voice spread
        midi: notesArr[i],
        dur: d,
        vel: vel * rng.range(0.94, 1.04),
        pan,
        attack: opts.attack ?? 0.24,
        release: opts.release ?? 0.95,
      });
    }
  };

  for (let bar = 0; bar <= 60; bar++) {
    const b0 = bar * 4;
    const segs = getBarSegments(bar);
    // Keep Verse 1 bars 8-9 tight & dry for crisp drop-in, then warm pad gently blooms from bar 10!
    if (bar === 8 || bar === 9) continue;

    let vel = 0.62;
    let attack = 0.22;
    let release = 0.90;

    if (bar < 4) { vel = 0.44 + bar * 0.05; attack = 0.58; release = 1.25; }
    else if (bar < 8) { vel = 0.60; attack = 0.26; }
    else if (bar < 12) { vel = 0.34; attack = 0.42; } // whisper-warm cushion in Verse 1
    else if (bar < 16) { vel = 0.48; attack = 0.32; } // subtle warm glue in 2nd half of Verse 1
    else if (bar < 20) { vel = 0.68 + (bar - 16) * 0.05; attack = 0.18; }
    else if (bar < 28) { vel = 0.80; attack = 0.15; }
    else if (bar < 36) { vel = 0.52; attack = 0.28; }
    else if (bar < 40) { vel = 0.58; attack = 0.46; release = 1.35; } // intimate fragile Bridge bed!
    else if (bar < 44) { vel = 0.72 + (bar - 40) * 0.05; attack = 0.18; }
    else if (bar < 56) { vel = 0.86; attack = 0.14; }
    else if (bar < 60) { vel = 0.74 - (bar - 56) * 0.04; attack = 0.36; release = 1.35; }
    else if (bar === 60) {
      // Final resolved lush wide Dm9 chord letting its natural envelope & reverb ring out!
      addPadChord(b0, [50, 53, 57, 60, 64, 69], 4.2, 0.74, { attack: 0.32, release: 2.2 });
      continue;
    }

    for (const seg of segs) {
      addPadChord(b0 + seg.beat, CHORDS[seg.chord].pad, seg.len - 0.08, vel, { attack, release });
    }
  }

  // ==========================================================================
  // 4. DX7-STYLE FM ELECTRIC PIANO (Rolled chords, Verse melody, Bridge solo, Outro!)
  // ==========================================================================
  const addEPNote = (beat, midi, lenBeats, vel, extra = {}) => {
    const t = humanTime(beat, rng, { swing: 0.015, jitterMs: 3.8, pocketMs: extra.pocketMs ?? 0 });
    fmep.push({
      time: t,
      midi,
      dur: Math.max(0.08, beatsDur(beat, lenBeats)),
      vel: clamp(vel * rng.range(0.93, 1.07), 0.18, 1.12),
      release: extra.release ?? 0.65,
    });
  };

  const addEPRolledChord = (beat, notesArr, lenBeats, vel, rollMs = 16, release = 0.75) => {
    const baseT = humanTime(beat, rng, { jitterMs: 3.0 });
    const d = Math.max(0.12, beatsDur(beat, lenBeats));
    for (let i = 0; i < notesArr.length; i++) {
      // Expressive upward pianist roll (lower notes slightly softer, top voice sings slightly brighter!)
      const fingerScale = 0.84 + 0.22 * (i / Math.max(1, notesArr.length - 1));
      fmep.push({
        time: baseT + i * (rollMs * 0.001) + rng.range(-0.002, 0.002),
        midi: notesArr[i],
        dur: d,
        vel: clamp(vel * fingerScale * rng.range(0.95, 1.05), 0.18, 1.1),
        release,
      });
    }
  };

  // --- Intro (Bars 0-7): Nostalgic intimate glistening DX7 Electric Piano motif! ---
  addEPRolledChord(0, [50, 57, 60, 64], 3.8, 0.52, 24, 1.1);
  addEPNote(2.5, 69, 0.6, 0.58); // A4
  addEPNote(3.0, 65, 0.8, 0.52); // F4
  addEPNote(4.0, 64, 1.8, 0.56); // E4
  addEPNote(6.0, 62, 1.0, 0.50); // D4
  addEPNote(7.0, 65, 0.9, 0.56); // F4
  addEPRolledChord(8, [46, 53, 57, 62], 3.6, 0.55, 22, 1.0); // Bar 2 Bbmaj7
  addEPNote(10.5, 69, 0.75, 0.58);
  addEPNote(11.25, 67, 0.7, 0.54);
  addEPRolledChord(12, [48, 55, 60, 64], 3.6, 0.58, 20, 1.0); // Bar 3 Cadd9
  addEPNote(14.0, 67, 1.0, 0.58);
  addEPNote(15.0, 64, 0.9, 0.54);
  // Bars 4-7 gentle rhythmic comping chords
  for (let bar = 4; bar <= 7; bar++) {
    const ch = CHORDS[BAR_CHORDS[bar]];
    addEPRolledChord(bar * 4 + 0.0, ch.ep.slice(0, 4), 1.4, 0.64, 14, 0.7);
    addEPRolledChord(bar * 4 + 1.5, ch.ep.slice(1, 5), 1.1, 0.56, 12, 0.65);
    addEPRolledChord(bar * 4 + 3.0, ch.ep.slice(1, 4), 0.85, 0.60, 12, 0.65);
  }

  // --- Verse 1 (Bars 8-15): Syncopated groovy comping + intimate crystalline bell melody! ---
  for (let bar = 8; bar <= 15; bar++) {
    const b0 = bar * 4;
    const segs = getBarSegments(bar);
    for (const seg of segs) {
      const ch = CHORDS[seg.chord];
      if (seg.len === 4) {
        addEPRolledChord(b0 + 0.0, ch.ep.slice(0, 4), 1.1, 0.70, 13, 0.6);
        addEPRolledChord(b0 + 1.5, ch.ep.slice(1, 4), 0.75, 0.58, 11, 0.5);
        addEPRolledChord(b0 + 2.5, ch.ep.slice(1, 5), 1.1, 0.64, 13, 0.6);
      } else {
        addEPRolledChord(b0 + seg.beat, ch.ep.slice(0, 4), 1.4, 0.68, 14, 0.6);
      }
    }
  }
  // Intimate Verse 1 melodic top-line on FM EP (gives Verse 1 a real voice before Lead arrives!)
  const verse1Mel = [
    [32.0, 69, 0.75, 0.76], [32.75, 67, 0.75, 0.70], [33.5, 65, 1.25, 0.74], [35.0, 64, 0.8, 0.66],
    [36.0, 65, 0.75, 0.74], [36.75, 69, 1.5, 0.80],  [39.0, 67, 0.75, 0.68],
    [40.0, 65, 0.75, 0.74], [40.75, 62, 1.25, 0.70], [42.5, 65, 0.5, 0.68],  [43.0, 67, 0.85, 0.74],
    [44.0, 69, 1.5, 0.78],  [46.0, 67, 0.75, 0.72],  [46.75, 64, 1.1, 0.70],
    // Bars 12-15 (beats 48-63): climbs slightly warmer toward Pre-Chorus
    [48.0, 69, 0.75, 0.80], [48.75, 72, 0.75, 0.84], [49.5, 69, 1.25, 0.76], [51.0, 65, 0.8, 0.70],
    [52.0, 67, 0.75, 0.76], [52.75, 69, 1.5, 0.82],  [55.0, 65, 0.75, 0.70],
    [56.0, 67, 0.75, 0.76], [56.75, 69, 0.75, 0.80], [57.5, 70, 1.25, 0.82], [59.0, 69, 0.8, 0.74],
    [60.0, 67, 1.75, 0.80], [62.0, 64, 1.25, 0.72],
  ];
  for (const [bt, m, l, v] of verse1Mel) addEPNote(bt, m, l, clamp(v + 0.12, 0.2, 1.08), { release: 0.72 });

  // --- Pre-Chorus (Bars 16-19): Rhythmic syncopated sparkling chords ---
  for (let bar = 16; bar <= 19; bar++) {
    const b0 = bar * 4;
    for (const seg of getBarSegments(bar)) {
      const ch = CHORDS[seg.chord];
      addEPRolledChord(b0 + seg.beat, ch.ep, 1.2, 0.72, 12, 0.55);
      if (seg.len === 4) addEPRolledChord(b0 + seg.beat + 2.0, ch.ep.slice(1), 1.4, 0.68, 11, 0.55);
    }
  }

  // --- Chorus 1 & Final Chorus: Light rhythmic chordal shimmer tucked under Lead & Brass ---
  for (let bar = 20; bar <= 55; bar++) {
    if ((bar >= 20 && bar <= 27) || (bar >= 44 && bar <= 55)) {
      const b0 = bar * 4;
      for (const seg of getBarSegments(bar)) {
        const ch = CHORDS[seg.chord];
        addEPRolledChord(b0 + seg.beat + 0.0, ch.ep.slice(1, 5), 0.9, 0.54, 10, 0.55);
        if (seg.len === 4) addEPRolledChord(b0 + seg.beat + 2.5, ch.ep.slice(1, 5), 1.0, 0.48, 10, 0.55);
      }
    }
  }

  // --- Verse 2 (Bars 28-35): Syncopated call-and-response jazzy EP riffs ---
  for (let bar = 28; bar <= 35; bar++) {
    const b0 = bar * 4;
    for (const seg of getBarSegments(bar)) {
      const ch = CHORDS[seg.chord];
      addEPRolledChord(b0 + seg.beat + 0.0, ch.ep.slice(0, 4), 0.85, 0.72, 11, 0.55);
      if (seg.len === 4) {
        addEPRolledChord(b0 + 1.25, ch.ep.slice(1, 5), 0.65, 0.60, 10, 0.45);
        addEPRolledChord(b0 + 2.5, ch.ep.slice(1, 5), 1.1, 0.68, 12, 0.55);
      }
    }
  }
  const verse2Riffs = [
    // Bar 28 (Dm9, beats 112-115): bouncy syncopated glass-bell call-and-response!
    [112.5, 69, 0.5, 0.82], [113.0, 72, 0.75, 0.86], [114.25, 74, 0.5, 0.88], [114.75, 72, 0.5, 0.80], [115.25, 69, 0.6, 0.76],
    // Bar 29 (Bbmaj7, beats 116-119)
    [116.5, 65, 0.5, 0.80], [117.0, 69, 0.85, 0.84], [118.25, 70, 0.5, 0.84], [118.75, 69, 0.5, 0.80], [119.25, 65, 0.6, 0.74],
    // Bar 30 (Gm9, beats 120-123)
    [120.5, 67, 0.5, 0.80], [121.0, 70, 0.75, 0.84], [122.25, 69, 0.5, 0.84], [122.75, 67, 0.5, 0.78], [123.25, 65, 0.6, 0.76],
    // Bar 31 (A7sus4 -> A7, beats 124-127): leads cleanly into Lead Synth tease!
    [124.5, 67, 0.75, 0.82], [125.5, 69, 0.75, 0.86], [126.5, 67, 0.5, 0.80], [127.0, 64, 0.85, 0.78],
  ];
  for (const [bt, m, l, v] of verse2Riffs) addEPNote(bt, m, l, v, { release: 0.62 });

  // --- Bridge Breakdown (Bars 36-39): POIGNANT INTIMATE SOLO DX7 FM ELECTRIC PIANO! ---
  for (let bar = 36; bar <= 39; bar++) {
    const b0 = bar * 4;
    for (const seg of getBarSegments(bar)) {
      addEPRolledChord(b0 + seg.beat, CHORDS[seg.chord].ep.slice(0, 4), seg.len - 0.15, 0.56, 28, 1.15);
    }
  }
  const bridgeSolo = [
    // Bar 36 (Gm9, beats 144-147): intimate crystalline solo line
    [144.5, 74, 1.0, 0.72], [145.5, 72, 0.5, 0.64], [146.0, 70, 1.0, 0.68], [147.0, 69, 0.9, 0.62],
    // Bar 37 (Dm9, beats 148-151)
    [148.0, 69, 1.5, 0.70], [149.5, 65, 0.5, 0.62], [150.0, 64, 1.5, 0.65], [151.5, 65, 0.5, 0.62],
    // Bar 38 (Bbmaj7, beats 152-155)
    [152.0, 69, 1.25, 0.72], [153.25, 74, 1.25, 0.76], [154.5, 72, 0.75, 0.68], [155.25, 69, 0.75, 0.64],
    // Bar 39 (A7sus4 -> A7, beats 156-159)
    [156.0, 67, 1.75, 0.68], [158.0, 64, 1.0, 0.64], [159.0, 67, 0.9, 0.68],
  ];
  for (const [bt, m, l, v] of bridgeSolo) addEPNote(bt, m, l, v, { release: 1.1 });

  // Bridge Build (Bars 40-43): Rising warm arpeggiated EP chords
  for (let bar = 40; bar <= 43; bar++) {
    const b0 = bar * 4;
    for (const seg of getBarSegments(bar)) {
      addEPRolledChord(b0 + seg.beat, CHORDS[seg.chord].ep, seg.len * 0.75, 0.66 + (bar - 40) * 0.04, 16, 0.75);
    }
  }

  // --- Outro (Bars 56-60): Nostalgic bookend motif + RITARDANDO + Final Rolled Dm9 Cadence! ---
  addEPRolledChord(224, CHORDS.Bbmaj7.ep, 3.6, 0.66, 22, 1.0); // Bar 56
  addEPNote(226.5, 69, 0.75, 0.72); addEPNote(227.25, 67, 0.75, 0.66);
  addEPRolledChord(228, CHORDS.Cadd9.ep, 3.6, 0.64, 24, 1.0); // Bar 57
  addEPNote(230.0, 67, 1.0, 0.68); addEPNote(231.0, 64, 0.9, 0.62);
  // Bar 58 (Gm9, ritardando starts!)
  addEPRolledChord(232, CHORDS.Gm9.ep, 3.7, 0.64, 30, 1.2);
  addEPNote(234.0, 69, 1.0, 0.70, { release: 1.0 });
  addEPNote(235.0, 65, 1.0, 0.64, { release: 1.0 });
  // Bar 59 (Cadd9, slowing gracefully into home cadence!)
  addEPRolledChord(236, CHORDS.Cadd9.ep.slice(0, 4), 3.7, 0.62, 34, 1.25);
  addEPNote(237.25, 67, 0.85, 0.68, { release: 1.0 }); // G4
  addEPNote(238.00, 69, 0.85, 0.72, { release: 1.0 }); // A4
  addEPNote(238.75, 72, 0.85, 0.76, { release: 1.1 }); // C5
  addEPNote(239.35, 76, 0.75, 0.72, { release: 1.0 }); // E5 -> gentle breath before resolving home!
  // Bar 60 (Beat 240): THE FINAL RESOLVED Dm9 CHORD — slow luxurious pianist roll + crystal top bell!
  addEPRolledChord(240, [50, 57, 60, 64, 65, 69, 74], 5.0, 0.78, 28, 2.7);
  addEPNote(240.55, 74, 4.4, 0.64, { release: 2.9 }); // final crystalline D5 sigh ringing cleanly to silence!

  // ==========================================================================
  // 5. SPARKLING ANALOG 16TH-NOTE ARPEGGIATOR / PLUCK
  // ==========================================================================
  const addArpNote = (beat, midi, lenBeats, vel, extra = {}) => {
    const t = humanTime(beat, rng, { swing: 0.026, jitterMs: 2.0 });
    arp.push({
      time: t,
      midi,
      dur: Math.max(0.04, beatsDur(beat, lenBeats)),
      vel: clamp(vel * rng.range(0.92, 1.08), 0.18, 1.12),
      ...extra,
    });
  };

  for (let bar = 0; bar <= 59; bar++) {
    const b0 = bar * 4;
    const segs = getBarSegments(bar);

    // Rests in Verse 1 bars 8-11 & Bridge Breakdown bars 36-37 so texture breathes!
    if ((bar >= 8 && bar <= 11) || (bar >= 36 && bar <= 37)) continue;

    // Determine arp energy and density per section
    let density = 16; // 16ths
    let baseVel = 0.66;
    if (bar < 4) { density = 8; baseVel = 0.42 + bar * 0.06; }
    else if (bar < 8) { density = 16; baseVel = 0.52 + (bar - 4) * 0.04; }
    else if (bar < 16) { density = 8; baseVel = 0.50; } // gentle sparkle in 2nd half of Verse 1
    else if (bar < 20) { density = 16; baseVel = 0.62 + (bar - 16) * 0.04; }
    else if (bar < 28) { density = 16; baseVel = 0.72; }
    else if (bar < 36) { density = 16; baseVel = 0.60; } // crisp Verse 2 sparkle
    else if (bar < 40) { density = 8; baseVel = 0.40 + (bar - 38) * 0.08; } // dreamy re-entry
    else if (bar < 44) { density = 16; baseVel = 0.56 + (bar - 40) * 0.06; } // rising build!
    else if (bar < 56) { density = 16; baseVel = 0.76; }
    else if (bar < 58) { density = 8; baseVel = 0.56 - (bar - 56) * 0.08; }
    else { density = 4; baseVel = 0.46 - (bar - 58) * 0.06; } // decelerates gracefully in Outro!

    const stepBeats = 4.0 / density;
    for (const seg of segs) {
      const pattern = CHORDS[seg.chord].arp;
      const stepsInSeg = Math.round(seg.len / stepBeats);
      for (let s = 0; s < stepsInSeg; s++) {
        // Leave brief breath before giant drop at bar 43 beat 3.75
        if (bar === 43 && seg.beat + s * stepBeats >= 3.7) continue;
        const bt = b0 + seg.beat + s * stepBeats;
        const note = pattern[(s + (bar % 2) * 2) % pattern.length];
        // Organic rhythmic accent pattern (3-3-2 feel inside 16ths!)
        const acc = (s % 3 === 0) ? 1.08 : (s % 4 === 0 ? 1.0 : 0.78);
        addArpNote(bt, note, stepBeats * 0.62, baseVel * acc, { release: density === 4 ? 0.38 : 0.13 });
      }
    }
  }

  // ==========================================================================
  // 6. EXPRESSIVE SOARING ANALOG LEAD SYNTH (THE HOOK!) + HARMONY VOICE
  // ==========================================================================
  const addLead = (targetArr, beat, midi, lenBeats, vel, opts = {}) => {
    const t = humanTime(beat, rng, { swing: 0.0, jitterMs: 4.5, pocketMs: opts.pocketMs ?? 2.0 });
    targetArr.push({
      time: t,
      midi,
      dur: Math.max(0.08, beatsDur(beat, lenBeats)),
      vel: clamp(vel * rng.range(0.95, 1.05), 0.3, 1.15),
      glide: opts.glide ?? false,
      glideMs: opts.glideMs ?? 58,
      bend: opts.bend ?? 0.0,
      bendTau: opts.bendTau ?? 0.055,
      vib: opts.vib ?? 16.0,
      staccato: opts.staccato ?? false,
    });
  };

  // --- Helper: The Iconic 8-Bar Synthwave Hook (clean laser-locked glides & tasteful vocal vibrato) ---
  function placeHookMelody(startBar, elevate = false) {
    const b = startBar * 4;
    const vBoost = elevate ? 1.05 : 0.96;

    // Bar +0 (Dm9): Signature 3-3-2 soaring motif: A4 -> C5 -> D5 -> C5 -> A4
    addLead(lead, b + 0.00, 69, 0.72, 0.88 * vBoost, { staccato: true, bend: -0.35, bendTau: 0.032 });
    addLead(lead, b + 0.75, 72, 0.72, 0.92 * vBoost, { glide: true, glideMs: 36 });
    addLead(lead, b + 1.50, 74, 1.48, 1.02 * vBoost, { glide: true, glideMs: 46, vib: 13 });
    addLead(lead, b + 3.00, 72, 0.48, 0.86 * vBoost, { glide: true, glideMs: 36 });
    addLead(lead, b + 3.50, 69, 0.48, 0.84 * vBoost, { glide: true, glideMs: 36 });

    // Bar +1 (Bbmaj7): F4 -> G4 -> A4 (singing maj7 with warm vibrato!) -> breath -> G4 pickup
    addLead(lead, b + 4.00, 65, 0.48, 0.82 * vBoost, { glide: true, glideMs: 34 });
    addLead(lead, b + 4.50, 67, 0.48, 0.86 * vBoost, { glide: true, glideMs: 34 });
    addLead(lead, b + 5.00, 69, 1.95, 0.96 * vBoost, { glide: true, glideMs: 48, vib: 14 });
    addLead(lead, b + 7.50, 67, 0.48, 0.84 * vBoost, { staccato: true });

    // Bar +2 (Fmaj9): High Emotional Peak! A4 -> C5 -> SOAR TO F5! -> E5 -> C5
    addLead(lead, b + 8.00, 69, 0.72, 0.90 * vBoost, { glide: true, glideMs: 36 });
    addLead(lead, b + 8.75, 72, 0.72, 0.95 * vBoost, { glide: true, glideMs: 38 });
    addLead(lead, b + 9.50, 77, 1.02, 1.06 * vBoost, { glide: true, glideMs: 52, vib: 14 });
    addLead(lead, b + 10.50, 76, 0.50, 0.94 * vBoost, { glide: true, glideMs: 38 });
    addLead(lead, b + 11.00, 72, 0.95, 0.92 * vBoost, { glide: true, glideMs: 44, vib: 12 });

    // Bar +3 (Cadd9): Singing 9th resolution D5 -> C5 -> G4 (breath before phrase 2)
    addLead(lead, b + 12.00, 74, 1.45, 0.98 * vBoost, { glide: true, glideMs: 48, vib: 14 });
    addLead(lead, b + 13.50, 72, 0.92, 0.88 * vBoost, { glide: true, glideMs: 42 });
    addLead(lead, b + 14.50, 67, 0.85, 0.80 * vBoost, { glide: true, glideMs: 46, vib: 11 });

    // Bar +4 (Dm9): Phrase A' returns!
    addLead(lead, b + 16.00, 69, 0.72, 0.90 * vBoost, { staccato: true, bend: -0.35, bendTau: 0.032 });
    addLead(lead, b + 16.75, 72, 0.72, 0.94 * vBoost, { glide: true, glideMs: 36 });
    addLead(lead, b + 17.50, 74, 1.48, 1.04 * vBoost, { glide: true, glideMs: 46, vib: 14 });
    addLead(lead, b + 19.00, 72, 0.48, 0.88 * vBoost, { glide: true, glideMs: 36 });
    addLead(lead, b + 19.50, 69, 0.48, 0.84 * vBoost, { glide: true, glideMs: 36 });

    // Bar +5 (Bbmaj7): Melodic twist up to aching Bb4 -> A4 -> G4!
    addLead(lead, b + 20.00, 65, 0.48, 0.84 * vBoost, { glide: true, glideMs: 34 });
    addLead(lead, b + 20.50, 67, 0.48, 0.88 * vBoost, { glide: true, glideMs: 34 });
    addLead(lead, b + 21.00, 69, 1.45, 0.96 * vBoost, { glide: true, glideMs: 48, vib: 14 });
    addLead(lead, b + 22.50, 70, 0.50, 0.94 * vBoost, { glide: true, glideMs: 36 });
    addLead(lead, b + 23.00, 69, 0.48, 0.88 * vBoost, { glide: true, glideMs: 34 });
    addLead(lead, b + 23.50, 67, 0.48, 0.84 * vBoost, { glide: true, glideMs: 34 });

    // Bar +6 (Gm9): Warm minor 9th turn! F4 -> G4 -> A4 (or in Final Chorus: soars to D5 -> C5 -> Bb4!)
    if (!elevate) {
      addLead(lead, b + 24.00, 65, 0.72, 0.88 * vBoost, { glide: true, glideMs: 38 });
      addLead(lead, b + 24.75, 67, 0.72, 0.92 * vBoost, { glide: true, glideMs: 38 });
      addLead(lead, b + 25.50, 69, 1.45, 0.98 * vBoost, { glide: true, glideMs: 48, vib: 14 });
      addLead(lead, b + 27.00, 67, 0.48, 0.86 * vBoost, { glide: true, glideMs: 38 });
      addLead(lead, b + 27.50, 65, 0.48, 0.82 * vBoost, { glide: true, glideMs: 38 });
      // Bar +7 (Csus4 -> C): Smooth suspended resolution
      addLead(lead, b + 28.00, 67, 1.45, 0.94 * vBoost, { glide: true, glideMs: 46, vib: 13 });
      addLead(lead, b + 29.50, 64, 1.35, 0.84 * vBoost, { glide: true, glideMs: 50, vib: 11 });
    } else {
      // Final Chorus elevation: climbs triumphantly into the Post-Chorus Tag!
      addLead(lead, b + 24.00, 69, 0.72, 0.94 * vBoost, { glide: true, glideMs: 38 });
      addLead(lead, b + 24.75, 70, 0.72, 0.98 * vBoost, { glide: true, glideMs: 38 });
      addLead(lead, b + 25.50, 74, 1.48, 1.04 * vBoost, { glide: true, glideMs: 50, vib: 14 });
      addLead(lead, b + 27.00, 72, 0.50, 0.94 * vBoost, { glide: true, glideMs: 38 });
      addLead(lead, b + 27.50, 70, 0.48, 0.90 * vBoost, { glide: true, glideMs: 38 });
      // Bar +7 (Cadd9): Soars up C5 -> D5 -> E5 -> C5 launching into Tag!
      addLead(lead, b + 28.00, 72, 1.00, 0.98 * vBoost, { glide: true, glideMs: 44, vib: 13 });
      addLead(lead, b + 29.00, 74, 0.50, 1.00 * vBoost, { glide: true, glideMs: 36 });
      addLead(lead, b + 29.50, 76, 1.45, 1.04 * vBoost, { glide: true, glideMs: 48, vib: 14 });
      addLead(lead, b + 31.00, 72, 0.85, 0.92 * vBoost, { glide: true, glideMs: 42 });

      // Lush Harmony Lead Synth (diatonic 3rds/6ths tucked warmly behind in Final Chorus bars +4..+7!)
      addLead(leadHarm, b + 16.00, 65, 0.72, 0.78, { staccato: true });
      addLead(leadHarm, b + 16.75, 69, 0.72, 0.80, { glide: true, glideMs: 36 });
      addLead(leadHarm, b + 17.50, 69, 1.48, 0.86, { glide: true, glideMs: 46, vib: 12 });
      addLead(leadHarm, b + 19.00, 67, 0.48, 0.74, { glide: true, glideMs: 36 });
      addLead(leadHarm, b + 19.50, 65, 0.48, 0.72, { glide: true, glideMs: 36 });
      addLead(leadHarm, b + 20.00, 62, 0.48, 0.72, { glide: true, glideMs: 34 });
      addLead(leadHarm, b + 20.50, 64, 0.48, 0.74, { glide: true, glideMs: 34 });
      addLead(leadHarm, b + 21.00, 65, 1.45, 0.82, { glide: true, glideMs: 48, vib: 13 });
      addLead(leadHarm, b + 22.50, 67, 0.50, 0.80, { glide: true, glideMs: 36 });
      addLead(leadHarm, b + 23.00, 65, 0.48, 0.76, { glide: true, glideMs: 34 });
      addLead(leadHarm, b + 23.50, 62, 0.48, 0.72, { glide: true, glideMs: 34 });
      addLead(leadHarm, b + 24.00, 65, 0.72, 0.80, { glide: true, glideMs: 38 });
      addLead(leadHarm, b + 24.75, 67, 0.72, 0.82, { glide: true, glideMs: 38 });
      addLead(leadHarm, b + 25.50, 70, 1.48, 0.88, { glide: true, glideMs: 50, vib: 13 });
      addLead(leadHarm, b + 27.00, 69, 0.50, 0.80, { glide: true, glideMs: 38 });
      addLead(leadHarm, b + 27.50, 67, 0.48, 0.76, { glide: true, glideMs: 38 });
      addLead(leadHarm, b + 28.00, 67, 1.00, 0.84, { glide: true, glideMs: 44, vib: 12 });
      addLead(leadHarm, b + 29.00, 69, 0.50, 0.86, { glide: true, glideMs: 36 });
      addLead(leadHarm, b + 29.50, 72, 1.45, 0.90, { glide: true, glideMs: 48, vib: 13 });
      addLead(leadHarm, b + 31.00, 67, 0.85, 0.80, { glide: true, glideMs: 42 });
    }
  }

  // Chorus 1 (Bars 20-27)
  placeHookMelody(20, false);

  // Verse 2 (Bars 32-35): Subtle warm lower counter-tease hinting back at the Hook!
  const v2Tease = [
    [128.0, 62, 0.72, 0.64, {}], [128.75, 65, 0.72, 0.68, { glide: true }], [129.5, 69, 1.4, 0.74, { glide: true, vib: 15 }],
    [132.0, 65, 0.72, 0.66, { glide: true }], [132.75, 67, 0.72, 0.70, { glide: true }], [133.5, 69, 1.5, 0.74, { glide: true, vib: 16 }],
    [136.0, 67, 1.0, 0.68, { glide: true }], [137.0, 65, 1.0, 0.66, { glide: true }], [138.0, 62, 1.5, 0.64, { glide: true, vib: 14 }],
    [140.0, 64, 1.8, 0.68, { glide: true, vib: 15 }],
  ];
  for (const [bt, m, l, v, o] of v2Tease) addLead(lead, bt, m, l, v, o);

  // Final Chorus (Bars 44-51) — Elevated with Harmony Voice!
  placeHookMelody(44, true);

  // Post-Chorus Soaring Emotional Climax Tag (Bars 52-55, beats 208-223)
  const tagB = 52 * 4;
  // Bar 52 (Dm9): Triumphant soaring high answer!
  addLead(lead, tagB + 0.00, 74, 0.95, 1.04, { glide: true, glideMs: 48, vib: 14 }); // D5
  addLead(lead, tagB + 1.00, 77, 0.50, 1.06, { glide: true, glideMs: 38 }); // F5
  addLead(lead, tagB + 1.50, 76, 0.50, 0.98, { glide: true, glideMs: 36 }); // E5
  addLead(lead, tagB + 2.00, 74, 0.95, 0.96, { glide: true, glideMs: 44, vib: 13 }); // D5
  addLead(lead, tagB + 3.00, 72, 0.92, 0.90, { glide: true, glideMs: 40 }); // C5
  // Bar 53 (Bbmaj7)
  addLead(lead, tagB + 4.00, 74, 1.45, 1.00, { glide: true, glideMs: 46, vib: 14 }); // D5
  addLead(lead, tagB + 5.50, 72, 0.48, 0.90, { glide: true, glideMs: 36 }); // C5
  addLead(lead, tagB + 6.00, 69, 1.85, 0.92, { glide: true, glideMs: 50, vib: 14 }); // A4
  // Bar 54 (Fmaj9): Final glorious peak up to G5 -> F5 -> E5! (Clean, heroic, laser-locked pitch!)
  addLead(lead, tagB + 8.00, 72, 0.72, 0.96, { staccato: true }); // C5
  addLead(lead, tagB + 8.75, 74, 0.72, 1.00, { glide: true, glideMs: 38 }); // D5
  addLead(lead, tagB + 9.50, 79, 1.00, 1.06, { glide: true, glideMs: 52, vib: 14 }); // G5!!
  addLead(lead, tagB + 10.50, 77, 0.50, 0.98, { glide: true, glideMs: 38 }); // F5
  addLead(lead, tagB + 11.00, 76, 0.95, 0.94, { glide: true, glideMs: 44, vib: 12 }); // E5
  // Bar 55 (Cadd9): Warm euphoric glide down into Outro
  addLead(lead, tagB + 12.00, 74, 1.45, 0.96, { glide: true, glideMs: 48, vib: 14 }); // D5
  addLead(lead, tagB + 13.50, 72, 1.45, 0.88, { glide: true, glideMs: 50, vib: 12 }); // C5
  addLead(lead, tagB + 15.00, 69, 0.92, 0.78, { glide: true, glideMs: 52 }); // A4

  // Harmony voice on the Tag too (warm lower 3rds!)
  addLead(leadHarm, tagB + 0.00, 69, 0.95, 0.86, { glide: true, glideMs: 48, vib: 12 });
  addLead(leadHarm, tagB + 1.00, 72, 0.50, 0.88, { glide: true, glideMs: 38 });
  addLead(leadHarm, tagB + 1.50, 72, 0.50, 0.82, { glide: true, glideMs: 36 });
  addLead(leadHarm, tagB + 2.00, 69, 0.95, 0.82, { glide: true, glideMs: 44, vib: 11 });
  addLead(leadHarm, tagB + 3.00, 67, 0.92, 0.78, { glide: true, glideMs: 40 });
  addLead(leadHarm, tagB + 4.00, 69, 1.45, 0.84, { glide: true, glideMs: 46, vib: 12 });
  addLead(leadHarm, tagB + 5.50, 67, 0.48, 0.78, { glide: true, glideMs: 36 });
  addLead(leadHarm, tagB + 6.00, 65, 1.85, 0.80, { glide: true, glideMs: 50, vib: 12 });
  addLead(leadHarm, tagB + 8.00, 69, 0.72, 0.80, { staccato: true });
  addLead(leadHarm, tagB + 8.75, 69, 0.72, 0.84, { glide: true, glideMs: 38 });
  addLead(leadHarm, tagB + 9.50, 76, 1.00, 0.88, { glide: true, glideMs: 52, vib: 12 });
  addLead(leadHarm, tagB + 10.50, 72, 0.50, 0.84, { glide: true, glideMs: 38 });
  addLead(leadHarm, tagB + 11.00, 72, 0.95, 0.82, { glide: true, glideMs: 44, vib: 11 });
  addLead(leadHarm, tagB + 12.00, 69, 1.45, 0.82, { glide: true, glideMs: 48, vib: 12 });
  addLead(leadHarm, tagB + 13.50, 67, 1.45, 0.76, { glide: true, glideMs: 50, vib: 11 });

  // Outro Bar 56-57 (beats 224-231): Soft nostalgic final whisper of the hook before solo EP takes us home!
  addLead(lead, 224.0, 69, 0.95, 0.72, { glide: true, glideMs: 52, vib: 11 }); // A4
  addLead(lead, 225.0, 72, 0.95, 0.74, { glide: true, glideMs: 52, vib: 11 }); // C5
  addLead(lead, 226.0, 74, 1.60, 0.76, { glide: true, glideMs: 58, vib: 13 }); // D5
  addLead(lead, 228.0, 72, 1.40, 0.68, { glide: true, glideMs: 56, vib: 12 }); // C5
  addLead(lead, 229.5, 69, 1.90, 0.62, { glide: true, glideMs: 64, vib: 11 }); // A4 (drifts away into delay!)

  // ==========================================================================
  // 7. HEROIC 80s ANALOG POLY-BRASS (Pre-Chorus swells, Chorus stabs, Climax!)
  // ==========================================================================
  const addBrassChord = (beat, chordName, lenBeats, vel, opts = {}) => {
    const ch = CHORDS[chordName].brass;
    const t = humanTime(beat, rng, { jitterMs: 3.0 });
    const d = Math.max(0.12, beatsDur(beat, lenBeats));
    for (let i = 0; i < ch.length; i++) {
      const pan = -0.52 + (1.04 * i) / Math.max(1, ch.length - 1);
      brass.push({
        time: t + rng.range(0, 0.008),
        midi: ch[i],
        dur: d,
        vel: clamp(vel * rng.range(0.95, 1.05), 0.25, 1.15),
        pan,
        attack: opts.attack ?? 0.062,
        release: opts.release ?? 0.34,
      });
    }
  };

  // Pre-Chorus dramatic rising swells (Bars 18-19)
  addBrassChord(18 * 4, 'Dm9', 3.6, 0.68, { attack: 0.28, release: 0.45 });
  addBrassChord(19 * 4, 'Csus4', 1.9, 0.78, { attack: 0.14, release: 0.35 });
  addBrassChord(19 * 4 + 2, 'C', 1.6, 0.88, { attack: 0.08, release: 0.30 });

  // Chorus 1 (Bars 20-27): Bold punchy 80s OB-Xa stabs & call-and-response answers in Lead's breathing gaps!
  for (let bar = 20; bar <= 27; bar++) {
    const b0 = bar * 4;
    const segs = getBarSegments(bar);
    for (const seg of segs) {
      // Big heroic chord stab on bar downbeat
      addBrassChord(b0 + seg.beat, seg.chord, seg.len === 4 ? 1.35 : 1.5, 0.78, { attack: 0.055, release: 0.35 });
      // Syncopated 80s answer stabs in the breathing gaps (bars 21, 23, 25, 27)!
      if (seg.len === 4 && (bar === 21 || bar === 23 || bar === 25)) {
        addBrassChord(b0 + 2.5, seg.chord, 0.55, 0.72, { attack: 0.045, release: 0.24 });
        addBrassChord(b0 + 3.25, seg.chord, 0.55, 0.68, { attack: 0.045, release: 0.24 });
      }
    }
  }

  // Bridge Build (Bars 41-43): Cinematic rising brass fanfare!
  addBrassChord(41 * 4, 'F_A', 3.7, 0.64, { attack: 0.35, release: 0.45 });
  addBrassChord(42 * 4, 'Bbmaj7', 3.7, 0.76, { attack: 0.22, release: 0.40 });
  addBrassChord(43 * 4, 'Csus4', 1.9, 0.84, { attack: 0.12, release: 0.30 });
  addBrassChord(43 * 4 + 2, 'C', 1.6, 0.94, { attack: 0.07, release: 0.28 });

  // Final Chorus & Climax Tag (Bars 44-55): Full heroic synthwave brass ensemble!
  for (let bar = 44; bar <= 55; bar++) {
    const b0 = bar * 4;
    const chName = BAR_CHORDS[bar];
    addBrassChord(b0, chName, 1.65, 0.86, { attack: 0.052, release: 0.38 });
    if (bar % 2 === 1) {
      addBrassChord(b0 + 2.5, chName, 0.62, 0.78, { attack: 0.045, release: 0.26 });
      addBrassChord(b0 + 3.25, chName, 0.60, 0.74, { attack: 0.045, release: 0.26 });
    } else if (bar >= 52) {
      // Extra euphoric punch on beat 2.5 in the Climax Tag
      addBrassChord(b0 + 2.5, chName, 1.1, 0.76, { attack: 0.055, release: 0.34 });
    }
  }

  // ==========================================================================
  // 8. MACRO AUTOMATION CURVES (Continuous breathing across the full 2:11 arc!)
  // ==========================================================================
  const bassCutoff = makeCurve([
    [0, 320], [16, 420], [32, 620],     // Intro wake-up
    [32, 640], [64, 720],               // Verse 1 tight warm groove
    [64, 760], [80, 1180],              // Pre-Chorus opens bright
    [80, 1120], [112, 1160],            // Chorus 1 punchy growl
    [112, 740], [144, 860],             // Verse 2 warm & funky
    [144, 280], [160, 320],             // Bridge Breakdown deep sub
    [160, 420], [176, 1280],            // Bridge Epic Build filter sweep!
    [176, 1240], [224, 1300],           // Final Chorus maximum authority
    [224, 620], [236, 380], [244, 280], // Outro gentle closing down
  ]);

  const padCutoff = makeCurve([
    [0, 620], [16, 1280], [32, 1750],   // Intro shimmering bloom
    [48, 1250], [64, 1550],             // Verse 1 gentle return
    [64, 1650], [80, 3100],             // Pre-Chorus sweep up!
    [80, 2950], [112, 2750],            // Chorus 1 lush wide glow
    [112, 1400], [144, 1850],           // Verse 2 warm pocket
    [144, 1550], [160, 1900],           // Bridge Breakdown intimate warmth
    [160, 1900], [176, 3600],           // Bridge Build soaring open!
    [176, 3450], [224, 3300],           // Final Chorus bright shimmer
    [224, 2100], [236, 1450], [244, 1150], // Outro warm sunset glow
  ]);

  const arpCutoff = makeCurve([
    [0, 560], [16, 1250], [32, 2050],   // Intro opening bloom
    [48, 1500], [64, 1950],             // Verse 1 sparkle
    [64, 2000], [80, 3600],             // Pre-Chorus build
    [80, 3150], [112, 3000],            // Chorus 1 crisp neon sparkle
    [112, 1950], [144, 2400],           // Verse 2 dancing
    [152, 620], [160, 950], [176, 4100],// Bridge dreamy re-entry -> huge sweep!
    [176, 3500], [224, 3600],           // Final Chorus full sparkle
    [224, 1800], [236, 1050], [240, 820], // Outro gently dimming
  ]);

  // Final chord strikes at beat 240 (~122.8s); add ~8.2s for 4.5s chord sustain + 3.7s clean reverb decay!
  const finalChordTime = beatToTime(240.0);
  const totalSec = finalChordTime + 8.4;

  return {
    bpm: BPM,
    totalSec,
    finalChordTime,
    beatToTime,
    drums,
    kickTimes,
    bass,
    pad,
    fmep,
    arp,
    lead,
    leadHarm,
    brass,
    curves: { bassCutoff, padCutoff, arpCutoff },
  };
}

module.exports = { buildSong, beatToTime, BPM };
