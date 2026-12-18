// Hand-authored phoneme table for the formant announcer (ARPAbet symbols as used in the line table).
// Formant values are adult-male targets in Hz (Peterson & Barney / Klatt style); the synth scales them by a vocal-tract factor.
// cls: V vowel, D diphthong, G glide/liquid, N nasal, F fricative, S stop, A affricate, H aspirated /h/.
// dur = nominal duration in ms before stress/position rules (see speak.js).

const V = (f1, f2, f3, dur) => ({ cls: 'V', f: [f1, f2, f3], dur });
const D = (a, b, dur) => ({ cls: 'D', f: a, f2: b, dur });
const G = (f1, f2, f3, dur, av = 0.85) => ({ cls: 'G', f: [f1, f2, f3], dur, av });
const N = (f2, f3, nz, dur) => ({ cls: 'N', f: [260, f2, f3], dur, nz, av: 0.75 });
// fricative: fc/fbw = noise resonator, af = noise amplitude, av = voicing amplitude (voiced ones)
const F = (fc, fbw, af, dur, av = 0) => ({ cls: 'F', fc, fbw, af, dur, av });
// stop: place = 'lab' | 'alv' | 'vel'; voiced; burst (fc/fbw/amp/ms); closure ms; vot (aspiration ms)
const S = (place, voiced, closure, burst, asp) => ({ cls: 'S', place, voiced, closure, burst, asp });

export const PH = {
  // monophthongs
  IY: V(285, 2250, 2950, 115), IH: V(400, 1950, 2550, 80), EH: V(540, 1820, 2500, 100), AE: V(690, 1660, 2450, 135),
  AA: V(740, 1100, 2450, 135), AO: V(590, 880, 2450, 135), AH: V(650, 1250, 2450, 85), UH: V(450, 1050, 2300, 85),
  UW: V(320, 900, 2250, 125), ER: V(490, 1350, 1680, 125), AX: V(500, 1450, 2450, 55),
  // diphthongs: start -> end targets
  EY: D([540, 1820, 2500], [380, 2150, 2800], 150), AY: D([730, 1250, 2450], [400, 1950, 2550], 165),
  OW: D([530, 950, 2400], [370, 800, 2300], 145), AW: D([730, 1200, 2450], [450, 950, 2300], 165),
  OY: D([590, 900, 2400], [400, 1950, 2550], 175),
  // glides / liquids
  W: G(300, 700, 2200, 65), Y: G(280, 2250, 2950, 60), R: G(360, 1250, 1600, 80), L: G(400, 1100, 2900, 70, 0.8),
  // nasals (nz = anti-resonance Hz)
  M: N(1100, 2200, 1000, 70), N: N(1500, 2500, 1650, 65), NG: N(1800, 2500, 2200, 80),
  // fricatives
  S: F(6200, 3000, 1.0, 110), SH: F(3200, 2200, 1.0, 120), F: F(4800, 6000, 0.42, 95), TH: F(5200, 6000, 0.32, 85),
  Z: F(6200, 3000, 0.6, 80, 0.5), ZH: F(3200, 2200, 0.6, 85, 0.5), V: F(4800, 6000, 0.7, 75, 0.3), DH: F(5200, 6000, 0.4, 55, 0.4),
  HH: { cls: 'H', dur: 70 },
  // stops: closure / burst / aspiration in ms
  P: S('lab', false, 62, 10, 42), T: S('alv', false, 55, 13, 46), K: S('vel', false, 62, 17, 55),
  B: S('lab', true, 48, 9, 8), D: S('alv', true, 42, 10, 8), G: S('vel', true, 46, 13, 10),
  // affricates: closure ms, then frication ms (uses SH noise)
  CH: { cls: 'A', voiced: false, closure: 48, fric: 85 }, JH: { cls: 'A', voiced: true, closure: 42, fric: 70 },
};

// burst noise: centre / bandwidth / amplitude by place of articulation (voiced stops are weaker)
export const BURST = {
  lab: { fc: 1500, fbw: 2600, amp: 0.5 },
  alv: { fc: 4800, fbw: 3200, amp: 0.95 },
  vel: { fc: 2300, fbw: 1500, amp: 0.85 },
};
// formant "locus" each place of articulation pulls F1/F2/F3 toward during closure (velar F2 follows the vowel, see speak.js)
export const LOCUS = {
  lab: { f: [200, 800, 2100] },
  alv: { f: [220, 1750, 2750] },
  vel: { f: [220, 1900, 2350] },
};
