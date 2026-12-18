'use strict';

const { clamp, mulberry32 } = require('./dsp.js');

const BPM = 110;
const BEAT = 60 / BPM;
const BAR = 4 * BEAT;
const S16 = BEAT / 4;
const TOTAL_BARS = 65; // bar 65 is the final chord hit, with ring-out afterwards
const T = (bar, beat = 0) => ((bar - 1) * 4 + beat) * BEAT;
const T16 = (bar, step = 0) => T(bar) + step * S16;

const CHORDS = {
  'F#m': { root: 30, fifth: 37, tones: [54, 61, 66, 69, 73, 78], pad: [54, 57, 61, 64, 68], name: 'F#m9' },
  'D':   { root: 38, fifth: 33, tones: [50, 57, 62, 66, 69, 74], pad: [50, 57, 61, 64, 66], name: 'Dmaj9' },
  'A':   { root: 33, fifth: 40, tones: [57, 64, 69, 73, 76, 81], pad: [57, 61, 64, 68, 71], name: 'Amaj9' },
  'E':   { root: 28, fifth: 35, tones: [52, 59, 64, 68, 71, 76], pad: [52, 59, 66, 68, 71], name: 'Eadd9' },
  'Bm':  { root: 35, fifth: 42, tones: [47, 54, 59, 62, 66, 71], pad: [47, 54, 59, 62, 69], name: 'Bm7' },
};

// chord phrases: [startBar, endBarExclusive, chordName]
const CHORD_PHRASES = [
  [1, 3, 'F#m'], [3, 5, 'D'], [5, 7, 'A'], [7, 9, 'E'],
  [9, 11, 'F#m'], [11, 13, 'D'], [13, 15, 'A'], [15, 17, 'E'],
  [17, 19, 'F#m'], [19, 21, 'D'], [21, 23, 'Bm'], [23, 25, 'E'],
  [25, 27, 'D'], [27, 29, 'E'], [29, 31, 'F#m'], [31, 33, 'E'],
  [33, 35, 'F#m'], [35, 37, 'D'], [37, 39, 'A'], [39, 41, 'E'],
  [41, 43, 'F#m'], [43, 45, 'D'], [45, 47, 'A'], [47, 49, 'E'],
  [49, 51, 'F#m'], [51, 53, 'D'], [53, 55, 'Bm'], [55, 57, 'E'],
  [57, 59, 'F#m'], [59, 61, 'D'], [61, 63, 'A'], [63, 65, 'E'],
  [65, 66, 'F#m'],
];

function chordAtBar(bar) {
  for (const [a, b, name] of CHORD_PHRASES) if (bar >= a && bar < b) return name;
  return 'F#m';
}

function sectionAtBar(bar) {
  if (bar <= 8) return 'Intro';
  if (bar <= 16) return 'Verse 1';
  if (bar <= 24) return 'Verse 2';
  if (bar <= 32) return 'Pre-chorus';
  if (bar <= 40) return 'Chorus 1a';
  if (bar <= 48) return 'Chorus 1b';
  if (bar <= 56) return 'Breakdown / Build';
  if (bar <= 64) return 'Final Chorus';
  return 'Finale';
}

const F_MINOR_SCALE = [18, 20, 21, 23, 25, 26, 28, 30, 32, 33, 35, 37, 38, 40, 42, 44, 45, 47, 49, 50, 52, 54, 56, 57, 59, 61, 62, 64, 66, 68, 69, 71, 73, 74, 76, 78, 80, 81, 83, 85, 86, 88, 90, 92, 93, 95, 97, 98, 100, 102, 104, 105];
function thirdAbove(m) {
  const i = F_MINOR_SCALE.indexOf(m);
  if (i >= 0 && i + 2 < F_MINOR_SCALE.length) return F_MINOR_SCALE[i + 2];
  return m + 3;
}

// --- section-level timbre automation ---------------------------------------
function bassCutAt(bar) {
  if (bar <= 4) return 260;
  if (bar <= 6) return 290;
  if (bar <= 8) return 350;
  if (bar <= 16) return 360;
  if (bar <= 24) return 410;
  if (bar <= 28) return 450;
  if (bar <= 30) return 520;
  if (bar <= 32) return 600;
  if (bar <= 40) return 660;
  if (bar <= 48) return 700;
  if (bar <= 52) return 280;
  if (bar <= 54) return 360;
  if (bar <= 55) return 430;
  if (bar <= 56) return 520;
  if (bar <= 64) return 800;
  return 600;
}

function padCutAt(bar) {
  if (bar <= 2) return 1000;
  if (bar <= 4) return 1100;
  if (bar <= 6) return 1200;
  if (bar <= 8) return 1350;
  if (bar <= 16) return 1500;
  if (bar <= 24) return 1750;
  if (bar <= 26) return 1850;
  if (bar <= 28) return 2200;
  if (bar <= 30) return 2600;
  if (bar <= 32) return 2950;
  if (bar <= 40) return 3100;
  if (bar <= 48) return 3350;
  if (bar <= 52) return 1250;
  if (bar <= 54) return 1700;
  if (bar <= 55) return 2200;
  if (bar <= 56) return 2750;
  if (bar <= 64) return 3600;
  return 3100;
}

function padStringsAt(bar) {
  if (bar <= 4) return 0.04;
  if (bar <= 8) return 0.10;
  if (bar <= 16) return 0.13;
  if (bar <= 24) return 0.19;
  if (bar <= 28) return 0.20;
  if (bar <= 32) return 0.28;
  if (bar <= 40) return 0.32;
  if (bar <= 48) return 0.36;
  if (bar <= 54) return 0.12;
  if (bar <= 56) return 0.22;
  if (bar <= 64) return 0.42;
  return 0.30;
}

function padAttackAt(bar) {
  if (bar <= 2) return 0.45;
  if (bar <= 4) return 0.6;
  if (bar <= 8) return 0.45;
  if (bar <= 16) return 0.42;
  if (bar <= 24) return 0.36;
  if (bar <= 28) return 0.32;
  if (bar <= 32) return 0.26;
  if (bar <= 40) return 0.25;
  if (bar <= 48) return 0.22;
  if (bar <= 54) return 0.55;
  if (bar <= 56) return 0.3;
  if (bar <= 64) return 0.22;
  return 0.045;
}

function arpCutAt(bar) {
  if (bar <= 4) return 650;
  if (bar <= 8) return 900;
  if (bar <= 16) return 1200;
  if (bar <= 24) return 1450;
  if (bar <= 28) return 1550;
  if (bar <= 30) return 2000;
  if (bar <= 32) return 2500;
  if (bar <= 40) return 2700;
  if (bar <= 48) return 2950;
  if (bar <= 52) return 900;
  if (bar <= 54) return 1200;
  if (bar <= 55) return 1800;
  if (bar <= 56) return 2600;
  if (bar <= 64) return 3200;
  return 2500;
}

// ---------------------------------------------------------------------------
// Drum score
// ---------------------------------------------------------------------------
function buildDrums() {
  const kicks = [], snares = [], claps = [], hatsC = [], hatsO = [], tamb = [], toms = [], crashes = [];
  const rk = mulberry32(0x1111a);
  const rsn = mulberry32(0x2222b);
  const rc = mulberry32(0x3333c);
  const rh = mulberry32(0x4444d);
  const rt = mulberry32(0x5555e);
  const rtom = mulberry32(0x6666f);
  const rcr = mulberry32(0x77770);

  const hv = (rng, v, amt) => clamp(v * (1 + (rng() * 2 - 1) * amt), 0.02, 1.15);

  const K = (bar, step, vel) => {
    const t = T16(bar, step) + (rk() - 0.5) * 0.0012;
    kicks.push({ t, vel: clamp(vel * (1 + (rk() - 0.5) * 0.04), 0.2, 1.08) });
  };
  const S = (bar, step, vel) => {
    const t = T16(bar, step) + 0.003 + (rsn() - 0.5) * 0.004;
    snares.push({ t, vel: hv(rsn, vel, 0.07) });
  };
  const C = (bar, step, vel) => {
    const t = T16(bar, step) + 0.021 + (rc() - 0.5) * 0.007; // clap flam, a touch behind the snare
    claps.push({ t, vel: hv(rc, vel, 0.08) });
  };
  const HC = (bar, step, vel) => {
    const t = T16(bar, step) + (rh() - 0.5) * 0.005;
    hatsC.push({ t, vel: hv(rh, vel, 0.11), pan: (step % 2 === 0 ? 0.2 : -0.12) + (rh() - 0.5) * 0.08 });
  };
  const HO = (bar, step, vel) => {
    const t = T16(bar, step) + (rh() - 0.5) * 0.005;
    hatsO.push({ t, vel: hv(rh, vel, 0.1), pan: -0.2 + (rh() - 0.5) * 0.07 });
  };
  const TM = (bar, step, vel) => {
    const t = T16(bar, step) + (rt() - 0.5) * 0.006;
    tamb.push({ t, vel: hv(rt, vel, 0.12), pan: 0.32 + (rt() - 0.5) * 0.2 });
  };
  const TOM = (bar, step, tom, vel) => {
    const t = T16(bar, step) + (rtom() - 0.5) * 0.005;
    toms.push({ t, tom, vel: hv(rtom, vel, 0.06) });
  };
  const CR = (bar, step, vel, long) => {
    const t = T16(bar, step) + (rcr() - 0.5) * 0.006;
    crashes.push({ t, vel, long: !!long });
  };

  // ---------------- kick ----------------
  for (let bar = 5; bar <= 7; bar++) for (const s of [0, 4, 8, 12]) K(bar, s, 0.8);
  for (const s of [0, 4, 8]) K(8, s, 0.84);

  for (let bar = 9; bar <= 16; bar++) {
    for (const s of [0, 4, 8, 12]) K(bar, s, 0.9);
    if (bar === 10 || bar === 14) K(bar, 14, 0.58);
  }
  for (let bar = 17; bar <= 23; bar++) {
    for (const s of [0, 4, 8, 12]) K(bar, s, 0.92);
    if (bar === 18 || bar === 22) K(bar, 14, 0.6);
  }
  for (const s of [0, 4, 8]) K(24, s, 0.92);

  for (let bar = 25; bar <= 31; bar++) {
    for (const s of [0, 4, 8, 12]) K(bar, s, 0.9);
    if (bar === 31) K(bar, 14, 0.62);
  }
  for (const s of [0, 4, 8]) K(32, s, 0.92);

  for (let bar = 33; bar <= 40; bar++) {
    for (const s of [0, 4, 8, 12]) K(bar, s, 0.95);
    if (bar === 34 || bar === 36 || bar === 38) K(bar, 14, 0.62);
  }
  for (let bar = 41; bar <= 48; bar++) {
    for (const s of [0, 4, 8, 12]) K(bar, s, 0.97);
    if (bar === 42 || bar === 44 || bar === 46) K(bar, 14, 0.64);
  }

  // breakdown
  for (let bar = 49; bar <= 52; bar++) K(bar, 0, 0.5);
  for (let bar = 53; bar <= 54; bar++) for (const s of [0, 4, 8, 12]) K(bar, s, 0.76);
  for (const s of [0, 4, 8, 12]) K(55, s, 0.86);
  for (const s of [0, 4, 8]) K(56, s, 0.92);

  for (let bar = 57; bar <= 64; bar++) {
    for (const s of [0, 4, 8, 12]) K(bar, s, 1.0);
    if (bar === 58 || bar === 60 || bar === 62) K(bar, 14, 0.66);
    if (bar === 59 || bar === 63) K(bar, 7, 0.55);
  }
  K(65, 0, 1.0); K(65, 8, 0.85);

  // ---------------- snare ----------------
  for (let bar = 9; bar <= 15; bar++) {
    S(bar, 4, 0.8); S(bar, 12, 0.85);
    if (bar % 2 === 0) S(bar, 7, 0.16); else S(bar, 15, 0.19);
  }
  S(16, 4, 0.8); S(16, 12, 0.86);
  S(16, 13, 0.3); S(16, 14, 0.42); S(16, 15, 0.56);

  for (let bar = 17; bar <= 23; bar++) {
    S(bar, 4, 0.84); S(bar, 12, 0.88);
    S(bar, 7, 0.2); if (bar % 2 === 1) S(bar, 15, 0.24);
  }
  S(24, 4, 0.84); S(24, 12, 0.88);
  S(24, 13, 0.36); S(24, 14, 0.5); S(24, 15, 0.64); S(24, 15.5, 0.72);

  // pre-chorus
  for (let bar = 25; bar <= 30; bar++) {
    S(bar, 4, 0.86); S(bar, 12, 0.9);
    if (bar >= 26 && bar % 2 === 0) S(bar, 15, 0.22);
    if (bar >= 29) { S(bar, 7, 0.24); S(bar, 11, 0.2); S(bar, 15, 0.26); }
  }
  for (let k = 0; k < 8; k++) S(31, k * 2, 0.42 + k * 0.055);
  for (let k = 0; k < 12; k++) S(32, k, 0.44 + k * 0.03);
  for (let k = 0; k < 8; k++) S(32, 12 + k * 0.5, 0.78 + k * 0.03);

  // chorus 1a
  for (let bar = 33; bar <= 39; bar++) {
    S(bar, 4, 0.95); S(bar, 12, 0.98);
    if (bar % 2 === 1) S(bar, 7, 0.19); else S(bar, 15, 0.23);
  }
  S(40, 4, 0.95); S(40, 12, 0.98);
  for (let k = 0; k < 4; k++) S(40, 8 + k, 0.34 + k * 0.09);

  // chorus 1b
  for (let bar = 41; bar <= 47; bar++) {
    S(bar, 4, 0.97); S(bar, 12, 1.0);
    S(bar, 7, 0.2); if (bar % 2 === 0) S(bar, 15, 0.24);
  }
  S(48, 4, 0.97);
  S(48, 8, 0.6); S(48, 9, 0.66); S(48, 10, 0.72); S(48, 11, 0.78);
  S(48, 13, 0.7); S(48, 13.5, 0.76);
  for (let k = 0; k < 4; k++) S(48, 14 + k * 0.5, 0.8 + k * 0.04);

  // breakdown
  for (let bar = 53; bar <= 54; bar++) { S(bar, 4, 0.56); S(bar, 12, 0.6); }
  for (let k = 0; k < 8; k++) S(55, k * 2, 0.25 + k * 0.04);
  for (let k = 0; k < 12; k++) S(56, k, 0.27 + k * 0.027);
  for (let k = 0; k < 8; k++) S(56, 12 + k * 0.5, 0.58 + k * 0.032);

  // final chorus
  for (let bar = 57; bar <= 63; bar++) {
    S(bar, 4, 1.0); S(bar, 12, 1.0);
    if (bar !== 60) {
      S(bar, 7, 0.21); if (bar % 2 === 0) S(bar, 15, 0.25);
    }
  }
  S(60, 13, 0.32); S(60, 14, 0.42); S(60, 15, 0.52); S(60, 15.5, 0.6);
  S(64, 4, 1.0); S(64, 12, 1.0);
  S(64, 8, 0.55); S(64, 9, 0.62); S(64, 10, 0.7); S(64, 11, 0.78);
  for (let k = 0; k < 8; k++) S(64, 12.5 + k * 0.5, 0.78 + k * 0.032);
  // finale
  S(65, 0, 1.0); S(65, 8, 0.82);

  // ---------------- clap ----------------
  for (let bar = 17; bar <= 24; bar++) { C(bar, 4, 0.4); C(bar, 12, 0.44); }
  for (let bar = 29; bar <= 31; bar++) { C(bar, 4, 0.5); C(bar, 12, 0.54); }
  for (let bar = 33; bar <= 40; bar++) { C(bar, 4, 0.7); C(bar, 12, 0.74); }
  for (let bar = 41; bar <= 48; bar++) { C(bar, 4, 0.76); C(bar, 12, 0.8); }
  for (let bar = 57; bar <= 64; bar++) { C(bar, 4, 0.86); C(bar, 12, 0.9); }
  C(65, 0, 0.92); C(65, 8, 0.6);

  // ---------------- closed hats ----------------
  for (let bar = 5; bar <= 6; bar++) for (let s = 0; s < 16; s += 2) HC(bar, s, s % 4 === 0 ? 0.46 : 0.4);
  for (let bar = 7; bar <= 8; bar++) for (let s = 0; s < 16; s++) HC(bar, s, s % 4 === 0 ? 0.56 : s % 2 === 0 ? 0.42 : 0.25);

  for (let bar = 9; bar <= 16; bar++) for (let s = 0; s < 16; s++) HC(bar, s, s === 0 ? 0.64 : s % 2 === 0 ? (s % 4 === 0 ? 0.56 : 0.5) : 0.28);
  for (let bar = 17; bar <= 23; bar++) for (let s = 0; s < 16; s++) HC(bar, s, s === 0 ? 0.68 : s % 2 === 0 ? (s % 4 === 0 ? 0.6 : 0.52) : 0.32);
  for (let s = 0; s < 12; s++) HC(24, s, s % 2 === 0 ? 0.6 : 0.32);

  for (let bar = 25; bar <= 30; bar++) for (let s = 0; s < 16; s++) HC(bar, s, s % 2 === 0 ? (s % 4 === 0 ? 0.58 : 0.5) : 0.33);
  for (let bar = 31; bar <= 32; bar++) for (let s = 0; s < 16; s++) {
    if (bar === 32 && s >= 12) continue;
    HC(bar, s, s % 2 === 0 ? 0.56 : 0.36);
  }

  for (let bar = 33; bar <= 40; bar++) {
    for (let s = 0; s < 16; s++) {
      if (bar === 40 && s >= 12) continue;
      HC(bar, s, s % 2 === 0 ? (s % 4 === 0 ? 0.52 : 0.48) : 0.33);
    }
  }
  for (let bar = 41; bar <= 48; bar++) {
    for (let s = 0; s < 16; s++) {
      if (bar === 48 && s >= 12) continue;
      HC(bar, s, s % 2 === 0 ? (s % 4 === 0 ? 0.55 : 0.5) : 0.36);
    }
  }

  for (let bar = 53; bar <= 54; bar++) for (let s = 0; s < 16; s += 2) HC(bar, s, s % 4 === 0 ? 0.48 : 0.42);
  for (let bar = 55; bar <= 56; bar++) for (let s = 0; s < 16; s++) {
    if (bar === 56 && s >= 12) continue;
    HC(bar, s, s % 2 === 0 ? 0.43 : 0.25);
  }

  for (let bar = 57; bar <= 64; bar++) {
    for (let s = 0; s < 16; s++) {
      if (bar === 64 && s >= 12) continue;
      HC(bar, s, s % 2 === 0 ? (s % 4 === 0 ? 0.58 : 0.52) : 0.38);
    }
  }

  // ---------------- open hats ----------------
  for (const [bar, step, v] of [[10, 14, 0.4], [12, 6, 0.38], [14, 14, 0.42], [15, 6, 0.36]]) HO(bar, step, v);
  for (let bar = 17; bar <= 23; bar++) for (const s of [2, 6, 10, 14]) HO(bar, s, s === 14 ? 0.54 : 0.48);
  for (let bar = 25; bar <= 30; bar++) for (const s of [2, 6, 10, 14]) HO(bar, s, s === 14 ? 0.52 : 0.46);
  for (const s of [2, 6, 10, 14]) HO(31, s, 0.46);
  for (const s of [2, 6, 10]) HO(32, s, 0.48);

  for (let bar = 33; bar <= 40; bar++) {
    for (const s of [2, 6, 10, 14]) {
      if (bar === 40 && s === 14) continue;
      HO(bar, s, s === 14 ? 0.64 : 0.58);
    }
  }
  for (let bar = 41; bar <= 48; bar++) {
    for (const s of [2, 6, 10, 14]) {
      if (bar === 48 && s === 14) continue;
      HO(bar, s, s === 14 ? 0.68 : 0.62);
    }
  }
  for (let bar = 53; bar <= 54; bar++) for (const s of [2, 6, 10, 14]) HO(bar, s, 0.38);
  for (const s of [2, 6, 10, 14]) HO(55, s, 0.4);
  for (const s of [2, 6, 10]) HO(56, s, 0.4);

  for (let bar = 57; bar <= 64; bar++) {
    for (const s of [2, 6, 10, 14]) {
      if (bar === 64 && s === 14) continue;
      HO(bar, s, s === 14 ? 0.72 : 0.66);
    }
  }

  // ---------------- tambourine ----------------
  for (let bar = 17; bar <= 24; bar++) for (let s = 0; s < 16; s += 2) TM(bar, s, s % 4 === 0 ? 0.36 : 0.3);
  for (let bar = 33; bar <= 40; bar++) for (let s = 0; s < 16; s += 2) TM(bar, s, s % 4 === 0 ? 0.38 : 0.32);
  for (let bar = 41; bar <= 48; bar++) for (let s = 0; s < 16; s++) TM(bar, s, s % 2 === 0 ? (s % 4 === 0 ? 0.44 : 0.38) : 0.22);
  for (let bar = 57; bar <= 64; bar++) for (let s = 0; s < 16; s++) TM(bar, s, s % 2 === 0 ? (s % 4 === 0 ? 0.5 : 0.43) : 0.26);

  // ---------------- toms (fills) ----------------
  const fill4 = (bar, vels, tomsSeq = [0, 1, 2, 3], step0 = 12, stepInc = 1) => {
    for (let k = 0; k < 4; k++) TOM(bar, step0 + k * stepInc, tomsSeq[k], vels[k]);
  };
  fill4(8, [0.5, 0.62, 0.74, 0.86]);
  TOM(16, 14, 1, 0.5); TOM(16, 15, 3, 0.66);
  fill4(24, [0.5, 0.62, 0.74, 0.88]);
  TOM(32, 14, 1, 0.56); TOM(32, 15, 3, 0.74); TOM(32, 15.5, 3, 0.82);
  fill4(40, [0.55, 0.68, 0.8, 0.92]);
  fill4(48, [0.64, 0.76, 0.86, 0.96]);
  TOM(56, 13, 1, 0.46); TOM(56, 14, 2, 0.56); TOM(56, 15, 3, 0.67); TOM(56, 15.5, 3, 0.72);
  TOM(60, 13, 1, 0.55); TOM(60, 14, 2, 0.68); TOM(60, 15, 3, 0.8);
  fill4(64, [0.68, 0.8, 0.9, 1.0]);
  TOM(64, 15.5, 3, 0.95);
  TOM(65, 8, 3, 0.62);

  // ---------------- crashes ----------------
  CR(9, 0, 0.3);
  CR(17, 0, 0.27);
  CR(33, 0, 0.72);
  CR(41, 0, 0.54);
  CR(49, 0, 0.42, true);
  CR(57, 0, 0.82, true);
  CR(61, 0, 0.5);
  CR(65, 0, 0.88, true);
  CR(65, 8, 0.5);

  return { kicks, snares, claps, hatsC, hatsO, tamb, toms, crashes };
}

// ---------------------------------------------------------------------------
// Bass score
// ---------------------------------------------------------------------------
function buildBass() {
  const events = [];
  const rng = mulberry32(0xabcd01);
  const jit = () => (rng() - 0.5) * 0.0024;

  const add = (bar, step, midi, durSteps, vel, cut, extra = {}) => {
    const t = T16(bar, step) + jit();
    const dur = durSteps * S16 * 0.9;
    events.push({ t, dur, midi, vel: clamp(vel * (1 + (rng() - 0.5) * 0.07), 0.3, 1.05), cut, ...extra });
  };
  const nextRootFor = (bar) => {
    // next phrase root after the phrase containing bar
    for (let i = 0; i < CHORD_PHRASES.length; i++) {
      const [a, b] = CHORD_PHRASES[i];
      if (bar >= a && bar < b) {
        const nxt = CHORD_PHRASES[i + 1];
        return nxt ? CHORDS[nxt[2]].root : CHORDS['F#m'].root;
      }
    }
    return 30;
  };

  const eighth = (bar, withOct, cut, velBase, approachOnLast = false, extraOct = false) => {
    const ch = CHORDS[chordAtBar(bar)];
    const r = ch.root;
    const o = r + 12;
    const nextRoot = nextRootFor(bar);
    const app = nextRoot + 2;
    const isSecond = ((bar - 1) % 2) === 1; // second bar of a 2-bar chord phrase
    const vels8 = [1.0, 0.84, 0.92, 0.84, 0.98, 0.84, 0.9, 0.86];
    // 8th positions 0,2,4,...14
    for (let k = 0; k < 8; k++) {
      const step = k * 2;
      let midi = r;
      let vel = vels8[k] * velBase;
      if (k === 3 && withOct) { midi = o; vel *= 0.85; }
      if (k === 7 && approachOnLast && isSecond) { midi = app; vel *= 0.95; }
      add(bar, step, midi, 2, vel, cut);
    }
    if (extraOct) {
      add(bar, 3, r + 12, 1, 0.64 * velBase, cut + 60);
      add(bar, 11, r + 12, 1, 0.66 * velBase, cut + 60);
    }
  };

  // Intro: bass enters at bar 5
  eighth(5, false, bassCutAt(5), 0.78);
  eighth(6, false, bassCutAt(6), 0.8, false);
  eighth(7, false, bassCutAt(7), 0.82);
  eighth(8, false, bassCutAt(8), 0.84, false);

  // Verse 1
  for (let bar = 9; bar <= 16; bar++) {
    eighth(bar, false, bassCutAt(bar), 0.86, true, false);
  }
  // Verse 2 (octave pushes)
  for (let bar = 17; bar <= 24; bar++) eighth(bar, true, bassCutAt(bar), 0.9, true, true);

  // Pre-chorus: builds
  for (let bar = 25; bar <= 32; bar++) {
    const v = bar <= 28 ? 0.9 : 0.94;
    eighth(bar, true, bassCutAt(bar), v, true, true);
  }

  // Chorus 1a / 1b
  for (let bar = 33; bar <= 48; bar++) {
    eighth(bar, true, bassCutAt(bar), bar <= 40 ? 0.96 : 0.98, true, true);
  }

  // Breakdown: long breathing roots, bars 49-52
  for (let pair = 0; pair < 2; pair++) {
    const bar = 49 + pair * 2;
    const ch = CHORDS[chordAtBar(bar)];
    const cut = bassCutAt(bar);
    // one sustained note per bar, gentle re-attack
    for (let b = 0; b < 2; b++) {
      const bb = bar + b;
      events.push({
        t: T(bb) + jit(), dur: BAR * 0.94, midi: ch.root, vel: 0.74 + b * 0.03,
        cut, envAmt: 700, res: 1.1,
      });
    }
  }
  // Build 53-54 8ths, 55 8ths+oct, 56 16th drive
  for (let bar = 53; bar <= 54; bar++) eighth(bar, false, bassCutAt(bar), 0.84, false, false);
  eighth(55, true, bassCutAt(55), 0.86, true, true);
  eighth(56, true, bassCutAt(56), 0.88, false, true);

  // Final chorus
  for (let bar = 57; bar <= 64; bar++) eighth(bar, true, bassCutAt(bar), 1.0, true, true);

  // Finale: sustained F#1 with an octave push
  events.push({ t: T(65) + jit(), dur: 3.8 * BEAT, midi: 30, vel: 0.98, cut: 500, envAmt: 1500, res: 1.5 });
  events.push({ t: T(65, 2) + jit(), dur: 1.8 * BEAT, midi: 42, vel: 0.7, cut: 480, envAmt: 1000, res: 1.4, glideFrom: 30 });

  // sort by time for clean rendering
  events.sort((a, b) => a.t - b.t);
  return events;
}

// ---------------------------------------------------------------------------
// Pad score
// ---------------------------------------------------------------------------
function buildPad() {
  const events = [];
  for (const [a, b, name] of CHORD_PHRASES) {
    const ch = CHORDS[name];
    const cut = padCutAt(a);
    const strings = padStringsAt(a);
    const att = padAttackAt(a);
    let vel;
    if (a <= 2) vel = 0.7;
    else if (a <= 4) vel = 0.76;
    else if (a <= 8) vel = 0.8;
    else if (a <= 16) vel = 0.86;
    else if (a <= 24) vel = 0.9;
    else if (a <= 28) vel = 0.9;
    else if (a <= 32) vel = 0.94 + (a - 29) * 0.02;
    else if (a <= 48) vel = 1.0;
    else if (a <= 54) vel = 0.82;
    else if (a <= 56) vel = 0.84;
    else if (a <= 64) vel = 1.04;
    else vel = 1.02;
    let rel = 0.42;
    if (a <= 4) rel = 0.6;
    else if (a <= 8) rel = 0.5;
    else if (a >= 49 && a <= 54) rel = 0.55;
    else if (a === 65) rel = 0.72;
    if (a === 65) rel = 0.72;
    events.push({
      t: T(a) - 0.004, dur: (b - a) * BAR - 0.05,
      midis: ch.pad.slice(), vel, cut, strings, att, rel,
    });
  }
  return events;
}

// ---------------------------------------------------------------------------
// Arp score
// ---------------------------------------------------------------------------
const ARP_PAT_A = [
  0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 2, 1, 3, 5, 3,
  0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 2, 1, 3, 5, 4,
];
const ARP_PAT_8 = [0, 2, 4, 2, 1, 3, 5, 3];
const ARP_ACC = [1.0, 0.6, 0.8, 0.6, 0.95, 0.6, 0.82, 0.65];
const ARP_ACC_SOFT = [0.95, 0.62, 0.78, 0.62, 0.88, 0.62, 0.76, 0.66];

function buildArp() {
  const events = [];
  const rng = mulberry32(0xabcd02);
  const add16 = (bar, step, midi, vel, pan, cut, bright = 1) => {
    const t = T16(bar, step) + (rng() - 0.5) * 0.0045;
    events.push({
      t, midi, vel: clamp(vel * (1 + (rng() - 0.5) * 0.12), 0.05, 1.1),
      pan, cut: cut + (rng() - 0.5) * 90, bright,
    });
  };

  for (const [a, b, name] of CHORD_PHRASES) {
    if (a === 65) continue; // finale handled separately
    const tones = CHORDS[name].tones;
    const isIntroSoft = a <= 4;
    const isIntro = a >= 5 && a <= 8;
    const isBreakSoft = a >= 49 && a <= 54;
    const isBreakBuild = a >= 55 && a <= 56;

    let baseVel;
    if (isIntroSoft) baseVel = 0.66;
    else if (isIntro) baseVel = 0.74;
    else if (a <= 16) baseVel = 0.8;
    else if (a <= 24) baseVel = 0.85;
    else if (a <= 32) baseVel = 0.86 + (a - 25) * 0.01;
    else if (a <= 40) baseVel = 0.93;
    else if (a <= 48) baseVel = 0.97;
    else if (isBreakSoft) baseVel = 0.76;
    else if (isBreakBuild) baseVel = 0.88;
    else baseVel = 1.0;

    if (isIntroSoft || isBreakSoft) {
      // 8th-note arpeggio, breathing (bar 1 opens with pad alone, arp enters in bar 2)
      const firstBar = a === 1 ? 2 : a;
      for (let bar = firstBar; bar < b; bar++) {
        const cut = arpCutAt(bar);
        for (let k = 0; k < 8; k++) {
          const step = k * 2;
          const idx = ARP_PAT_8[k];
          const acc = ARP_ACC_SOFT[k];
          const pan = (k % 2 === 0 ? -0.36 : 0.36) * (isIntroSoft ? 0.7 : 1);
          add16(bar, step, tones[idx], baseVel * acc, pan, cut, 0.85);
        }
      }
    } else {
      for (let bar = a; bar < b; bar++) {
        const cut = arpCutAt(bar);
        const pat = ARP_PAT_A.slice((bar - a) * 16, (bar - a) * 16 + 16);
        for (let s = 0; s < 16; s++) {
          const idx = pat[s];
          const acc = ARP_ACC[s % 8];
          const pan = (s % 2 === 0 ? -0.42 : 0.42) + ((s * 7) % 5 - 2) * 0.025;
          const bright = isIntro ? 0.8 : (isBreakBuild ? 1.0 : 1.0);
          add16(bar, s, tones[idx], baseVel * acc, pan, cut, bright);
        }
      }
    }
  }

  // Finale flourish: rising arpeggio under the final chord
  const tones = CHORDS['F#m'].tones;
  const flourish = [[2, 0], [3, 1], [4, 2], [5, 3], [6, 4], [7, 5], [8, 4], [10, 3], [12, 2]];
  for (const [step, idx] of flourish) {
    add16(65, step, tones[idx], 0.8 - step * 0.025, (step % 2 === 0 ? -0.36 : 0.36), 2500, 1.0);
  }
  events.sort((a, b) => a.t - b.t);
  return events;
}

// ---------------------------------------------------------------------------
// Lead score (pre-chorus, hook x3, finale)
// ---------------------------------------------------------------------------
const PRE_MELODY = [
  [0.0, 1.35, 69, 0.82], [1.5, 1.35, 74, 0.86], [3.0, 0.9, 78, 0.9],
  [4.0, 1.85, 81, 0.95], [6.0, 0.45, 78, 0.82], [6.5, 0.45, 76, 0.8], [7.0, 0.9, 74, 0.84],
  [8.0, 1.35, 71, 0.82], [9.5, 1.35, 76, 0.86], [11.0, 0.9, 80, 0.9],
  [12.0, 1.85, 83, 0.95], [14.0, 0.45, 80, 0.82], [14.5, 0.45, 78, 0.8], [15.0, 0.9, 76, 0.84],
  [16.0, 1.35, 73, 0.84], [17.5, 1.35, 78, 0.88], [19.0, 0.9, 81, 0.92],
  [20.0, 1.85, 85, 0.97], [22.0, 0.45, 81, 0.84], [22.5, 0.45, 80, 0.82], [23.0, 0.9, 78, 0.86],
  [24.0, 1.35, 83, 0.9], [25.5, 0.45, 80, 0.82], [26.0, 0.45, 78, 0.8], [26.5, 0.45, 80, 0.84], [27.0, 0.9, 83, 0.9],
  [28.0, 0.9, 83, 0.9], [29.0, 0.45, 81, 0.82], [29.5, 0.45, 80, 0.82], [30.0, 0.45, 78, 0.8], [30.5, 0.45, 80, 0.82], [31.0, 0.9, 83, 0.88],
];

const HOOK_MELODY = [
  [0.5, 0.45, 73, 0.84], [1.0, 0.95, 78, 0.9], [2.0, 0.45, 76, 0.82], [2.5, 0.45, 73, 0.8], [3.0, 0.95, 76, 0.85],
  [4.0, 0.45, 78, 0.9], [4.5, 0.45, 76, 0.82], [5.0, 0.45, 78, 0.86], [5.5, 0.45, 80, 0.88], [6.0, 0.95, 81, 0.92], [7.0, 0.95, 76, 0.82],
  [8.5, 0.45, 74, 0.84], [9.0, 0.95, 78, 0.9], [10.0, 1.4, 81, 0.95], [11.5, 0.45, 78, 0.85],
  [12.0, 0.45, 81, 0.9], [12.5, 0.45, 83, 0.93], [13.0, 0.95, 81, 0.9], [14.0, 0.45, 78, 0.84],
  [14.5, 0.45, 76, 0.82], [15.0, 0.45, 74, 0.84], [15.5, 0.45, 76, 0.86],
  [16.5, 0.45, 76, 0.84], [17.0, 1.4, 81, 0.94], [18.5, 0.45, 80, 0.88], [19.0, 0.95, 76, 0.86],
  [20.0, 0.45, 73, 0.82], [20.5, 0.45, 76, 0.84], [21.0, 0.95, 81, 0.92], [22.0, 0.45, 80, 0.86],
  [22.5, 0.45, 76, 0.82], [23.0, 0.95, 73, 0.84],
  [24.5, 0.45, 80, 0.86], [25.0, 1.4, 83, 0.97], [26.5, 0.45, 81, 0.88], [27.0, 0.45, 80, 0.86], [27.5, 0.45, 78, 0.84],
  [28.0, 0.95, 76, 0.82], [29.0, 0.45, 78, 0.84], [29.5, 0.45, 80, 0.87], [30.0, 1.85, 83, 0.95],
];

// NOTE: I refined the hook slightly from the initial sketch: bar 2 has a rising
// pickup (F#-E-F#-G#-A) and bar 8 resolves to F#m's 9th/7th via E, which makes
// the 8-bar loop feel like it answers itself.

function buildLead() {
  const events = [];
  const rng = mulberry32(0xabcd03);
  const addNote = (startBar, beat, durBeats, midi, vel, gain, pan, cut, vib = 15, glideFrom) => {
    // expressive micro-timing: quick pickups lean forward, long notes sit back slightly
    let offset = (rng() - 0.5) * 0.005;
    if (durBeats <= 0.5) offset -= 0.004;
    else if (durBeats >= 1.2) offset += 0.003;
    const t = T(startBar) + beat * BEAT + offset;
    const dur = Math.max(0.06, durBeats * BEAT * 0.93);
    events.push({ t, dur, midi, vel: clamp(vel * (1 + (rng() - 0.5) * 0.04), 0.1, 1.1), gain, pan, cut, vib, glideFrom });
  };

  // Pre-chorus: lead enters softly, octave below joins in second half
  for (const [beat, dur, midi, vel] of PRE_MELODY) {
    const phraseBar = 25 + Math.floor(beat / 4);
    const cut = 3100 + (beat / 32) * 750;
    addNote(25, beat, dur, midi, vel * 0.92, 0.84, 0, cut, 14);
    if (beat >= 16) addNote(25, beat, dur, midi - 12, vel * 0.8, 0.26, 0.15, cut * 0.85, 12);
  }

  // Chorus 1a: hook, single lead
  for (const [beat, dur, midi, vel] of HOOK_MELODY) {
    addNote(33, beat, dur, midi, vel * 0.93, 0.95, 0, 3600, 15);
  }
  // Chorus 1b: hook + diatonic third above + octave below
  for (const [beat, dur, midi, vel] of HOOK_MELODY) {
    addNote(41, beat, dur, midi, vel * 0.96, 1.0, 0, 3800, 16);
    addNote(41, beat, dur, thirdAbove(midi), vel * 0.86, 0.38, -0.28, 3400, 12);
    addNote(41, beat, dur, midi - 12, vel * 0.82, 0.26, 0.2, 3150, 12);
  }
  // Final chorus: hook, bigger stack + brighter filter
  for (const [beat, dur, midi, vel] of HOOK_MELODY) {
    addNote(57, beat, dur, midi, vel * 1.0, 1.06, 0, 4100, 17);
    addNote(57, beat, dur, thirdAbove(midi), vel * 0.88, 0.42, -0.28, 3600, 13);
    addNote(57, beat, dur, midi - 12, vel * 0.84, 0.32, 0.2, 3300, 12);
    if (dur >= 1.2) addNote(57, beat, dur, midi + 12, vel * 0.62, 0.14, 0.1, 3800, 10);
  }

  // Finale: C#6 + A5 held over the final F#m(add9)
  addNote(65, 0.0, 2.6, 85, 0.95, 1.0, 0, 3550, 22);
  addNote(65, 0.0, 2.6, 81, 0.8, 0.42, -0.22, 3350, 18);
  addNote(65, 0.0, 2.6, 73, 0.8, 0.26, 0.2, 3150, 15);

  events.sort((a, b) => a.t - b.t);
  return events;
}

// ---------------------------------------------------------------------------
// Bell score
// ---------------------------------------------------------------------------
const VERSE_BELL_A = [
  // F#m (bars 1-2)
  [0.5, 0.5, 78], [1.0, 0.5, 81], [1.5, 1.0, 85], [3.0, 0.5, 81], [3.5, 0.5, 78],
  [4.0, 1.5, 76], [5.5, 0.5, 73], [6.0, 1.0, 78], [7.0, 0.5, 76], [7.5, 0.5, 73],
  // D (bars 3-4)
  [8.5, 0.5, 78], [9.0, 0.5, 81], [9.5, 1.0, 86], [11.0, 0.5, 81], [11.5, 0.5, 78],
  [12.0, 1.5, 76], [13.5, 0.5, 74], [14.0, 1.0, 78], [15.0, 0.5, 81], [15.5, 0.5, 78],
  // A (bars 5-6)
  [16.5, 0.5, 76], [17.0, 0.5, 81], [17.5, 1.0, 85], [19.0, 0.5, 83], [19.5, 0.5, 81],
  [20.0, 1.5, 80], [21.5, 0.5, 76], [22.0, 1.0, 81], [23.0, 0.5, 80], [23.5, 0.5, 76],
  // E (bars 7-8)
  [24.5, 0.5, 80], [25.0, 0.5, 83], [25.5, 1.0, 88], [27.0, 0.5, 83], [27.5, 0.5, 80],
  [28.0, 1.5, 78], [29.5, 0.5, 76], [30.0, 1.0, 83], [31.0, 0.5, 80], [31.5, 0.5, 83],
];
const VERSE_BELL_B = [
  // F#m (bars 1-2)
  [0.5, 0.5, 78], [1.0, 0.5, 81], [1.5, 1.0, 85], [3.0, 0.5, 81], [3.5, 0.5, 78],
  [4.0, 1.5, 76], [5.5, 0.5, 73], [6.0, 1.0, 78], [7.0, 0.5, 76], [7.5, 0.5, 73],
  // D (bars 3-4)
  [8.5, 0.5, 78], [9.0, 0.5, 81], [9.5, 1.0, 86], [11.0, 0.5, 81], [11.5, 0.5, 78],
  [12.0, 1.5, 76], [13.5, 0.5, 74], [14.0, 1.0, 78], [15.0, 0.5, 81], [15.5, 0.5, 78],
  // Bm (bars 5-6)
  [16.5, 0.5, 78], [17.0, 0.5, 83], [17.5, 1.0, 86], [19.0, 0.5, 83], [19.5, 0.5, 78],
  [20.0, 1.5, 81], [21.5, 0.5, 76], [22.0, 1.0, 83], [23.0, 0.5, 81], [23.5, 0.5, 76],
  // E (bars 7-8)
  [24.5, 0.5, 80], [25.0, 0.5, 83], [25.5, 1.0, 88], [27.0, 0.5, 83], [27.5, 0.5, 80],
  [28.0, 1.5, 78], [29.5, 0.5, 76], [30.0, 1.0, 83], [31.0, 0.5, 80], [31.5, 0.5, 83],
];
const BREAK_BELL = [
  // F#m
  [0.5, 0.75, 78], [1.25, 0.75, 81], [2.0, 1.5, 85], [3.5, 0.5, 81],
  [4.0, 1.5, 80], [5.5, 0.5, 78], [6.0, 1.0, 76], [7.0, 1.0, 73],
  // D
  [8.5, 0.75, 81], [9.25, 0.75, 78], [10.0, 1.5, 74], [11.5, 0.5, 76],
  [12.0, 1.5, 78], [13.5, 0.5, 81], [14.0, 1.0, 85], [15.0, 1.0, 81],
  // Bm
  [16.5, 0.75, 83], [17.25, 0.75, 81], [18.0, 1.5, 78], [19.5, 0.5, 74],
  [20.0, 1.5, 76], [21.5, 0.5, 78], [22.0, 1.0, 83], [23.0, 1.0, 81],
  // E
  [24.5, 0.75, 80], [25.25, 0.75, 83], [26.0, 1.5, 88], [27.5, 0.5, 83],
  [28.0, 1.5, 80], [29.5, 0.5, 78], [30.0, 2.0, 76],
];

function buildBell() {
  const events = [];
  const rng = mulberry32(0xabcd04);
  const addPhrase = (startBar, melody, velScale, gain, decay, pan = 0) => {
    for (const [beat, dur, midi] of melody) {
      const t = T(startBar) + beat * BEAT + (rng() - 0.5) * 0.009;
      const durSec = Math.max(0.08, dur * BEAT * 0.95);
      // high notes a little softer to keep the top sweet
      const high = clamp(1.0 - (midi - 78) * 0.035, 0.55, 1.0);
      events.push({
        t, dur: durSec, midi, vel: clamp(velScale * high * (1 + (rng() - 0.5) * 0.09), 0.1, 1.05),
        gain, decay, pan: pan + (rng() - 0.5) * 0.1,
      });
    }
  };
  // Intro: foreshadow the verse motif from bar 3 (D, A, E)
  // Take bars 3-8 of VERSE_BELL_A (beat offsets 8..32)
  const introMotif = VERSE_BELL_A.filter(([b]) => b >= 8).map(([b, d, m]) => [b - 8, d, m]);
  addPhrase(3, introMotif, 0.6, 0.8, 1.0, -0.08);

  // Verse 1 & 2
  addPhrase(9, VERSE_BELL_A, 0.72, 0.85, 1.0, -0.08);
  addPhrase(17, VERSE_BELL_B, 0.84, 0.9, 1.0, -0.08);

  // Breakdown melody (bars 49-56)
  addPhrase(49, BREAK_BELL, 0.95, 1.0, 1.18, 0.0);

  // Finale flourish
  const fin = [[0.5, 78, 0.74], [0.75, 81, 0.7], [1.0, 85, 0.68], [1.25, 88, 0.62], [1.5, 85, 0.56], [2.0, 81, 0.5], [2.5, 78, 0.45]];
  for (const [beat, midi, v] of fin) {
    const t = T(65) + beat * BEAT + (rng() - 0.5) * 0.008;
    events.push({ t, dur: BEAT * 0.7, midi, vel: v, gain: 1.0, decay: 1.3, pan: (rng() - 0.5) * 0.2 });
  }
  events.sort((a, b) => a.t - b.t);
  return events;
}

// ---------------------------------------------------------------------------
// FX score
// ---------------------------------------------------------------------------
function buildFX() {
  const fx = [];
  // risers into Verse 1, Verse 2 (short), Chorus 1, Final Chorus
  fx.push({ type: 'riser', t: T(7), dur: 2 * BAR, gain: 0.62, fc0: 220, fc1: 5200, toneMidi0: 52, toneMidi1: 64, noiseGain: 0.72, toneGain: 0.42 });
  fx.push({ type: 'riser', t: T(24), dur: BAR, gain: 0.34, fc0: 380, fc1: 3600, toneMidi0: 52, toneMidi1: 59, noiseGain: 0.7, toneGain: 0.25 });
  fx.push({ type: 'riser', t: T(31), dur: 2 * BAR, gain: 0.82, fc0: 200, fc1: 7000, toneMidi0: 52, toneMidi1: 64, noiseGain: 0.82, toneGain: 0.52 });
  fx.push({ type: 'riser', t: T(55), dur: 2 * BAR, gain: 0.7, fc0: 180, fc1: 7600, toneMidi0: 52, toneMidi1: 64, noiseGain: 0.8, toneGain: 0.58 });

  fx.push({ type: 'downlifter', t: T(49), dur: 2.6, gain: 0.36, fc0: 5600, fc1: 200 });

  fx.push({ type: 'impact', t: T(33), gain: 0.46 });
  fx.push({ type: 'impact', t: T(41), gain: 0.3 });
  fx.push({ type: 'impact', t: T(57), gain: 0.54 });
  fx.push({ type: 'impact', t: T(65), gain: 0.75 });
  return fx;
}

function buildScore() {
  const drums = buildDrums();
  return {
    kicks: drums.kicks,
    snares: drums.snares,
    claps: drums.claps,
    hatsC: drums.hatsC,
    hatsO: drums.hatsO,
    tamb: drums.tamb,
    toms: drums.toms,
    crashes: drums.crashes,
    bass: buildBass(),
    pad: buildPad(),
    arp: buildArp(),
    lead: buildLead(),
    bell: buildBell(),
    fx: buildFX(),
  };
}

module.exports = {
  BPM, BEAT, BAR, S16, TOTAL_BARS, T, T16, CHORDS, CHORD_PHRASES,
  chordAtBar, sectionAtBar, buildScore, thirdAbove,
  bassCutAt, padCutAt, padStringsAt, padAttackAt, arpCutAt,
};
