'use strict';

export const BPM = 112;
export const BEATS_PER_BAR = 4;
export const TOTAL_BARS = 57;
export const TAIL_SEC = 6;
export const SONG_SEC = (TOTAL_BARS * BEATS_PER_BAR * 60) / BPM;

export const SECTIONS = [
  ['intro', 0, 4],
  ['verseA', 4, 8],
  ['pre1', 12, 4],
  ['chorus1', 16, 8],
  ['verseB', 24, 8],
  ['pre2', 32, 4],
  ['chorus2', 36, 8],
  ['bridge', 44, 4],
  ['chorus3', 48, 8],
  ['outro', 56, 1],
];

export const CHORDS = {
  Am: [57, 60, 64, 69],
  F: [53, 57, 60, 65],
  C: [48, 55, 60, 64],
  G: [55, 59, 62, 67],
  Dm: [50, 57, 62, 65],
  Em: [52, 59, 64, 67],
  E7: [52, 56, 59, 64],
  Fmaj7: [53, 57, 60, 64],
  Em7: [52, 55, 59, 62],
  Dm7: [50, 53, 57, 60],
};

export const BASS_ROOT = {
  Am: 33,
  F: 29,
  C: 36,
  G: 31,
  Dm: 38,
  Em: 40,
  E7: 40,
  Fmaj7: 29,
  Em7: 40,
  Dm7: 38,
};

export const ARP_SEQ = {
  Am: [57, 60, 64, 69, 72, 69, 64, 60],
  F: [53, 57, 60, 65, 69, 65, 60, 57],
  C: [52, 55, 60, 64, 67, 64, 60, 55],
  G: [55, 59, 62, 67, 71, 67, 62, 59],
  Dm: [50, 53, 57, 62, 65, 62, 57, 53],
  Em: [52, 55, 59, 64, 67, 64, 59, 55],
  E7: [52, 56, 59, 64, 68, 64, 59, 56],
  Fmaj7: [53, 57, 60, 64, 69, 64, 60, 57],
  Em7: [52, 55, 59, 62, 67, 62, 59, 55],
  Dm7: [50, 53, 57, 60, 65, 60, 57, 53],
};

const VERSE_PROG = ['Am', 'Am', 'G', 'G', 'F', 'F', 'E7', 'E7'];
const CHORUS_PROG = ['Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'G'];
const PRE_PROG = ['Dm', 'Em', 'F', 'G'];
const BRIDGE_PROG = ['Fmaj7', 'Em7', 'Dm7', 'E7'];

export function chordForBar(bar) {
  if (bar < 4) return bar < 2 ? 'Am' : 'F';
  if (bar < 12) return VERSE_PROG[bar - 4];
  if (bar < 16) return PRE_PROG[bar - 12];
  if (bar < 24) return CHORUS_PROG[bar - 16];
  if (bar < 32) return VERSE_PROG[bar - 24];
  if (bar < 36) return PRE_PROG[bar - 32];
  if (bar < 44) return CHORUS_PROG[bar - 36];
  if (bar < 48) return BRIDGE_PROG[bar - 44];
  if (bar < 56) return CHORUS_PROG[bar - 48];
  return 'Am';
}

export function sectionOf(bar) {
  for (const s of SECTIONS) {
    if (bar >= s[1] && bar < s[1] + s[2]) return s[0];
  }
  return 'outro';
}

const VERSE_LEAD = {
  Am: [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 76, 1],
    [2, 74, 0.5],
    [2.5, 76, 0.5],
    [3, 72, 1],
    [4, 69, 0.5],
    [4.5, 71, 0.5],
    [5, 72, 1],
    [6, 76, 2],
  ],
  G: [
    [0, 71, 0.5],
    [0.5, 74, 0.5],
    [1, 79, 1],
    [2, 77, 0.5],
    [2.5, 74, 0.5],
    [3, 71, 1],
    [4, 67, 0.5],
    [4.5, 69, 0.5],
    [5, 71, 1],
    [6, 74, 2],
  ],
  F: [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 77, 1],
    [2, 76, 0.5],
    [2.5, 72, 0.5],
    [3, 69, 1],
    [4, 72, 0.5],
    [4.5, 74, 0.5],
    [5, 76, 1],
    [6, 77, 2],
  ],
  E7: [
    [0, 76, 0.5],
    [0.5, 74, 0.5],
    [1, 71, 1],
    [2, 68, 0.5],
    [2.5, 71, 0.5],
    [3, 74, 1],
    [4, 76, 0.5],
    [4.5, 74, 0.5],
    [5, 71, 1],
    [6, 68, 2],
  ],
};

const HOOK = {
  Am: [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 76, 1],
    [2, 79, 0.5],
    [2.5, 81, 0.5],
    [3, 79, 1],
    [4, 76, 1],
    [5, 74, 0.5],
    [5.5, 72, 0.5],
    [6, 69, 2],
  ],
  F: [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 77, 1],
    [2, 81, 0.5],
    [2.5, 79, 0.5],
    [3, 77, 1],
    [4, 72, 1],
    [5, 74, 0.5],
    [5.5, 76, 0.5],
    [6, 77, 2],
  ],
  C: [
    [0, 67, 0.5],
    [0.5, 72, 0.5],
    [1, 76, 1],
    [2, 79, 0.5],
    [2.5, 81, 0.5],
    [3, 79, 1],
    [4, 76, 1],
    [5, 72, 0.5],
    [5.5, 74, 0.5],
    [6, 76, 2],
  ],
  G: [
    [0, 71, 0.5],
    [0.5, 74, 0.5],
    [1, 79, 1],
    [2, 81, 0.5],
    [2.5, 79, 0.5],
    [3, 74, 1],
    [4, 71, 1],
    [5, 74, 0.5],
    [5.5, 76, 0.5],
    [6, 79, 2],
  ],
};

const PRE_LEAD = {
  Dm: [
    [0, 65, 0.5],
    [0.5, 69, 0.5],
    [1, 72, 1],
    [2, 74, 1],
    [3, 77, 1],
  ],
  Em: [
    [0, 67, 0.5],
    [0.5, 71, 0.5],
    [1, 74, 1],
    [2, 76, 1],
    [3, 79, 1],
  ],
  F: [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 77, 1],
    [2, 79, 1],
    [3, 81, 1],
  ],
  G: [
    [0, 71, 0.5],
    [0.5, 74, 0.5],
    [1, 79, 1],
    [2, 81, 1],
    [3, 83, 1],
  ],
};

const BRIDGE_LEAD = {
  Fmaj7: [
    [0, 77, 2],
    [2, 76, 1],
    [3, 72, 1],
  ],
  Em7: [
    [0, 74, 2],
    [2, 71, 1],
    [3, 69, 1],
  ],
  Dm7: [
    [0, 72, 2],
    [2, 69, 1],
    [3, 65, 1],
  ],
  E7: [
    [0, 71, 3],
    [3, 74, 1],
  ],
};

function jitter(rng, amt) {
  return (rng() * 2 - 1) * amt;
}

export function buildEvents(rng) {
  const ev = [];
  const push = (inst, t, props) => {
    ev.push(Object.assign({ inst, t }, props));
  };

  const kickTimes = [];

  for (let bar = 0; bar < TOTAL_BARS; bar++) {
    const sec = sectionOf(bar);
    const chord = chordForBar(bar);
    const barStart = bar * BEATS_PER_BAR;
    const isOutro = bar === TOTAL_BARS - 1;
    if (isOutro) continue;

    const hasDrums = sec !== 'intro';
    const isChorus = sec === 'chorus1' || sec === 'chorus2' || sec === 'chorus3';
    const isBridge = sec === 'bridge';
    const isPre = sec === 'pre1' || sec === 'pre2';

    if (hasDrums) {
      const kickBeat = [];
      if (isBridge) {
        kickBeat.push(0, 2);
      } else if (isChorus) {
        kickBeat.push(0, 1, 2, 3);
        if (bar % 4 === 3) kickBeat.push(3.5);
      } else {
        kickBeat.push(0, 2);
        if (bar % 4 === 3) kickBeat.push(3.5);
      }
      for (const b of kickBeat) {
        const t = barStart + b + jitter(rng, 0.006);
        kickTimes.push(t);
        push('kick', t, { vel: 0.92 + jitter(rng, 0.06) });
      }

      if (!isBridge) {
        for (const b of [1, 3]) {
          const t = barStart + b + jitter(rng, 0.005);
          push('snare', t, { vel: 0.85 + jitter(rng, 0.07), bright: isChorus });
          if (isChorus) push('clap', t + jitter(rng, 0.004), { vel: 0.6 + jitter(rng, 0.08) });
        }
      } else {
        const t = barStart + 2 + jitter(rng, 0.008);
        push('snare', t, { vel: 0.8 + jitter(rng, 0.05), bright: false });
      }

      const hatDiv = isPre && bar % 4 === 3 ? 16 : 8;
      const hatStep = 4 / hatDiv;
      for (let s = 0; s < hatDiv; s++) {
        const accent = s % 4 === 0 ? 1 : s % 2 === 0 ? 0.78 : 0.6;
        const t = barStart + s * hatStep + jitter(rng, 0.012);
        const open = isChorus && s === hatDiv - 1 && bar % 2 === 1;
        push('hat', t, { vel: (0.5 + jitter(rng, 0.09)) * accent, open });
      }

      if (isChorus || sec === 'verseB') {
        for (const b of [0.5, 1.5, 2.5, 3.5]) {
          push('shaker', barStart + b + jitter(rng, 0.014), { vel: 0.32 + jitter(rng, 0.1) });
        }
      }
    }

    if (sec !== 'intro' || bar >= 2) {
      const arpDiv = isChorus || isPre ? 16 : 8;
      const arpStep = 4 / arpDiv;
      const seq = ARP_SEQ[chord];
      const base = isChorus ? 0.62 : sec === 'intro' ? 0.3 : 0.48;
      for (let s = 0; s < arpDiv; s++) {
        const accent = s % 4 === 0 ? 1 : s % 2 === 0 ? 0.82 : 0.66;
        const t = barStart + s * arpStep + jitter(rng, 0.008);
        push('arp', t, {
          dur: arpStep * 0.85,
          midi: seq[s % 8],
          vel: (base + jitter(rng, 0.07)) * accent,
        });
      }
    }

    if (sec !== 'intro' && !isBridge) {
      const root = BASS_ROOT[chord];
      for (let s = 0; s < 8; s++) {
        const off = s % 2 === 1 ? 12 : 0;
        const t = barStart + s * 0.5 + jitter(rng, 0.006);
        push('bass', t, {
          dur: 0.42,
          midi: root + off,
          vel: (s % 4 === 0 ? 0.9 : 0.74) + jitter(rng, 0.06),
        });
      }
      if (bar % 4 === 3) {
        push('bass', barStart + 3.5 + jitter(rng, 0.005), { dur: 0.2, midi: root + 7, vel: 0.7 });
        push('bass', barStart + 3.75 + jitter(rng, 0.005), { dur: 0.2, midi: root + 12, vel: 0.72 });
      }
    }

    if (isBridge) {
      const root = BASS_ROOT[chord];
      push('bass', barStart + jitter(rng, 0.01), { dur: 3.6, midi: root, vel: 0.8 });
      push('bass', barStart + 2 + jitter(rng, 0.01), { dur: 1.6, midi: root + 12, vel: 0.6 });
    }

    if (sec === 'intro') {
      push('pad', barStart, { dur: 3.6, notes: CHORDS[chord], vel: 0.5 + bar * 0.06 });
    } else if (!isOutro) {
      const padVel = isChorus ? 0.62 : isBridge ? 0.7 : 0.5;
      push('pad', barStart + jitter(rng, 0.01), { dur: 3.7, notes: CHORDS[chord], vel: padVel });
    }

    let leadTable = null;
    let leadUnitStart = 0;
    if (sec === 'verseA' || sec === 'verseB') {
      leadTable = VERSE_LEAD;
      leadUnitStart = (bar % 2 === 0 ? bar : bar - 1) * BEATS_PER_BAR;
    } else if (isChorus) {
      leadTable = HOOK;
      leadUnitStart = (bar % 2 === 0 ? bar : bar - 1) * BEATS_PER_BAR;
    } else if (isPre) {
      leadTable = PRE_LEAD;
      leadUnitStart = barStart;
    } else if (isBridge) {
      leadTable = BRIDGE_LEAD;
      leadUnitStart = barStart;
    }

    const emitLine = (table, unitBar, opts) => {
      const unitChord = chordForBar(unitBar);
      const line = table[unitChord];
      if (!line) return;
      const localBar = bar - unitBar;
      if (localBar !== 0 && localBar !== 1) return;
      for (const [b, midi, d] of line) {
        const inBar = localBar === 0 ? b < BEATS_PER_BAR : b >= BEATS_PER_BAR;
        if (!inBar) continue;
        const rel = localBar === 0 ? b : b - BEATS_PER_BAR;
        const t = barStart + rel + jitter(rng, opts.jit);
        const breath = 0.85 + 0.15 * Math.sin((Math.PI * (localBar + rel / 4)) / 2);
        push(opts.inst, t, {
          dur: d * opts.durScale,
          midi: midi + (opts.octave || 0),
          vel: (opts.vel + jitter(rng, 0.07)) * breath,
        });
      }
    };

    if (leadTable) {
      emitLine(leadTable, leadUnitStart / BEATS_PER_BAR, {
        inst: 'lead',
        jit: 0.014,
        durScale: 0.92,
        vel: 0.72,
      });
    }

    if (isChorus && (sec === 'chorus2' || sec === 'chorus3')) {
      emitLine(HOOK, bar % 2 === 0 ? bar : bar - 1, {
        inst: 'leadHi',
        jit: 0.016,
        durScale: 0.9,
        vel: 0.3,
        octave: 12,
      });
    }

    if (isPre && bar % 4 === 3) {
      const rollStart = barStart + 2;
      const steps = 8;
      for (let s = 0; s < steps; s++) {
        const t = rollStart + s * 0.25 + jitter(rng, 0.006);
        push('snare', t, {
          vel: 0.34 + (0.56 * s) / steps + jitter(rng, 0.05),
          bright: s > 4,
        });
      }
      push('tom', rollStart + jitter(rng, 0.01), { vel: 0.6, hz: 200 });
      push('tom', rollStart + 0.5 + jitter(rng, 0.01), { vel: 0.62, hz: 160 });
      push('tom', rollStart + 1 + jitter(rng, 0.01), { vel: 0.66, hz: 120 });
      push('riser', barStart, { durBeats: 4, vel: sec === 'pre2' ? 0.75 : 0.6 });
    }

    if (isBridge && bar === 47) {
      for (let s = 0; s < 12; s++) {
        const t = barStart + 2 + (s * 2) / 12 + jitter(rng, 0.007);
        push('tom', t, { vel: 0.45 + (0.4 * s) / 12, hz: 240 - s * 12 });
      }
      push('riser', barStart + 2, { durBeats: 2, vel: 0.7 });
    }
  }

  push('impact', 4 * BEATS_PER_BAR, { vel: 0.85 });
  push('subdrop', 4 * BEATS_PER_BAR, { vel: 0.6 });
  push('impact', 16 * BEATS_PER_BAR, { vel: 0.95 });
  push('crash', 16 * BEATS_PER_BAR, { vel: 0.8 });
  push('subdrop', 16 * BEATS_PER_BAR, { vel: 0.55 });
  push('impact', 36 * BEATS_PER_BAR, { vel: 0.95 });
  push('crash', 36 * BEATS_PER_BAR, { vel: 0.85 });
  push('subdrop', 36 * BEATS_PER_BAR, { vel: 0.55 });
  push('impact', 48 * BEATS_PER_BAR, { vel: 1 });
  push('crash', 48 * BEATS_PER_BAR, { vel: 0.9 });
  push('subdrop', 48 * BEATS_PER_BAR, { vel: 0.6 });
  push('impact', 24 * BEATS_PER_BAR, { vel: 0.6 });
  push('impact', 32 * BEATS_PER_BAR, { vel: 0.6 });
  push('impact', 44 * BEATS_PER_BAR, { vel: 0.7 });

  const finalT = TOTAL_BARS - 1;
  push('pad', finalT * BEATS_PER_BAR, {
    dur: 5.5,
    notes: [45, 57, 60, 64, 69, 71],
    vel: 0.85,
  });
  push('lead', finalT * BEATS_PER_BAR, { dur: 5.0, midi: 81, vel: 0.8 });
  push('lead', finalT * BEATS_PER_BAR, { dur: 5.0, midi: 76, vel: 0.55 });
  push('bass', finalT * BEATS_PER_BAR, { dur: 5.0, midi: 33, vel: 0.9 });
  push('kick', finalT * BEATS_PER_BAR, { vel: 1 });
  push('snare', finalT * BEATS_PER_BAR, { vel: 0.95, bright: true });
  push('crash', finalT * BEATS_PER_BAR, { vel: 0.95 });
  push('impact', finalT * BEATS_PER_BAR, { vel: 1 });
  kickTimes.push(finalT * BEATS_PER_BAR);

  ev.sort((a, b) => a.t - b.t);
  return { events: ev, kickTimes };
}