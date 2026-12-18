// ARPAbet-style phoneme targets for an adult male "arena announcer" voice.
// Formants in Hz, durations in ms ([inherent, minimum], after Klatt 1979),
// amplitudes in dB (60 = nominal full level, 0 = off).

export type Cls =
  | 'V'   // monophthong
  | 'D'   // diphthong (two targets)
  | 'G'   // glide (W, Y)
  | 'L'   // liquid (L, R)
  | 'N'   // nasal
  | 'S'   // stop
  | 'F'   // fricative
  | 'A'   // affricate
  | 'H';  // aspirate (HH)

export type Place = 'lab' | 'labden' | 'den' | 'alv' | 'pal' | 'vel' | 'glot';

/** Parallel-branch spectrum for frication / bursts (dB, 0 = off). */
export interface FricSpec {
  af: number;
  a2?: number; a3?: number; a4?: number; a5?: number; a6?: number; ab?: number;
  f6?: number; bp6?: number;
}

export interface PhonDef {
  cls: Cls;
  voiced: boolean;
  place?: Place;
  /** F1, F2, F3 target (sonorants). */
  f: [number, number, number];
  /** B1, B2, B3. */
  b?: [number, number, number];
  /** Diphthong end target. */
  f2?: [number, number, number];
  f4?: number;
  dur: [number, number];
  /** Voicing amplitude (dB). */
  av?: number;
  /** Frication (fricatives, affricate release). */
  fr?: FricSpec;
  /** Stop burst spectrum. */
  bu?: FricSpec;
  /** Nasal antiformant during murmur. */
  nz?: number;
  /** Nasal murmur F1..F3. */
  mm?: [number, number, number];
}

const VB: [number, number, number] = [80, 100, 150];

export const PHONES: Record<string, PhonDef> = {
  // ---- vowels ----
  IY: { cls: 'V', voiced: true, f: [300, 2280, 3000], b: [60, 100, 160], dur: [155, 55], av: 60 },
  IH: { cls: 'V', voiced: true, f: [420, 1980, 2620], b: VB, dur: [135, 40], av: 60 },
  EH: { cls: 'V', voiced: true, f: [580, 1800, 2550], b: VB, dur: [150, 70], av: 60 },
  AE: { cls: 'V', voiced: true, f: [700, 1720, 2450], b: [90, 110, 160], dur: [230, 80], av: 60 },
  AA: { cls: 'V', voiced: true, f: [760, 1160, 2480], b: [90, 110, 160], dur: [240, 100], av: 60 },
  AO: { cls: 'V', voiced: true, f: [620, 940, 2450], b: [90, 100, 160], dur: [240, 100], av: 60 },
  UH: { cls: 'V', voiced: true, f: [460, 1120, 2350], b: VB, dur: [160, 60], av: 60 },
  UW: { cls: 'V', voiced: true, f: [330, 1050, 2250], b: [70, 100, 150], dur: [210, 70], av: 60 },
  AH: { cls: 'V', voiced: true, f: [630, 1220, 2550], b: VB, dur: [140, 60], av: 60 },
  AX: { cls: 'V', voiced: true, f: [520, 1420, 2500], b: VB, dur: [110, 50], av: 58 },
  ER: { cls: 'V', voiced: true, f: [470, 1330, 1620], b: [80, 100, 110], dur: [180, 80], av: 60, f4: 3100 },
  AXR: { cls: 'V', voiced: true, f: [470, 1350, 1680], b: [80, 100, 120], dur: [130, 60], av: 58, f4: 3100 },
  EY: { cls: 'D', voiced: true, f: [500, 1980, 2600], f2: [340, 2250, 2900], b: VB, dur: [190, 100], av: 60 },
  OW: { cls: 'D', voiced: true, f: [560, 960, 2420], f2: [420, 800, 2350], b: VB, dur: [220, 80], av: 60 },
  AY: { cls: 'D', voiced: true, f: [740, 1180, 2480], f2: [430, 1950, 2600], b: [90, 110, 160], dur: [250, 150], av: 60 },
  AW: { cls: 'D', voiced: true, f: [740, 1250, 2480], f2: [470, 920, 2350], b: [90, 110, 160], dur: [260, 100], av: 60 },
  OY: { cls: 'D', voiced: true, f: [560, 900, 2420], f2: [420, 1950, 2600], b: VB, dur: [280, 150], av: 60 },

  // ---- glides & liquids ----
  W: { cls: 'G', voiced: true, place: 'lab', f: [300, 650, 2200], b: [70, 80, 150], dur: [80, 60], av: 57 },
  Y: { cls: 'G', voiced: true, place: 'pal', f: [270, 2150, 2950], b: [60, 100, 160], dur: [80, 40], av: 57 },
  R: { cls: 'L', voiced: true, place: 'alv', f: [340, 1080, 1400], b: [70, 90, 100], dur: [80, 30], av: 58, f4: 3000 },
  L: { cls: 'L', voiced: true, place: 'alv', f: [360, 1050, 2800], b: [70, 110, 180], dur: [80, 40], av: 56 },

  // ---- nasals ----
  M: { cls: 'N', voiced: true, place: 'lab', f: [300, 1050, 2200], mm: [480, 1270, 2130], dur: [70, 60], av: 57, nz: 450 },
  N: { cls: 'N', voiced: true, place: 'alv', f: [300, 1650, 2650], mm: [480, 1500, 2550], dur: [60, 50], av: 57, nz: 450 },
  NG: { cls: 'N', voiced: true, place: 'vel', f: [300, 2000, 2600], mm: [480, 1900, 2650], dur: [95, 60], av: 57, nz: 450 },

  // ---- stops (dur = closure) ----
  P: { cls: 'S', voiced: false, place: 'lab', f: [0, 0, 0], dur: [90, 50], bu: { af: 64, ab: 52, a2: 56, a3: 48 } },
  B: { cls: 'S', voiced: true, place: 'lab', f: [0, 0, 0], dur: [85, 60], bu: { af: 66, ab: 52, a2: 56, a3: 46 } },
  T: { cls: 'S', voiced: false, place: 'alv', f: [0, 0, 0], dur: [75, 50], bu: { af: 69, a4: 44, a5: 50, a6: 62, f6: 5000, bp6: 2000 } },
  D: { cls: 'S', voiced: true, place: 'alv', f: [0, 0, 0], dur: [75, 50], bu: { af: 68, a4: 46, a5: 52, a6: 58, f6: 4800, bp6: 2000 } },
  K: { cls: 'S', voiced: false, place: 'vel', f: [0, 0, 0], dur: [80, 60], bu: { af: 74, a2: 64, a3: 57, a4: 48 } },
  G: { cls: 'S', voiced: true, place: 'vel', f: [0, 0, 0], dur: [80, 60], bu: { af: 72, a2: 62, a3: 55, a4: 44 } },

  // ---- fricatives ----
  S: { cls: 'F', voiced: false, place: 'alv', f: [0, 0, 0], dur: [105, 60], fr: { af: 60, a4: 40, a5: 50, a6: 60, f6: 5600, bp6: 1600 } },
  Z: { cls: 'F', voiced: true, place: 'alv', f: [0, 0, 0], dur: [75, 40], av: 48, fr: { af: 58, a5: 46, a6: 56, f6: 5400, bp6: 1600 } },
  SH: { cls: 'F', voiced: false, place: 'pal', f: [0, 0, 0], dur: [105, 80], fr: { af: 72, a3: 56, a4: 60, a5: 54, a6: 46, f6: 5000, bp6: 1500 } },
  ZH: { cls: 'F', voiced: true, place: 'pal', f: [0, 0, 0], dur: [70, 40], av: 48, fr: { af: 64, a3: 52, a4: 56, a5: 50 } },
  F: { cls: 'F', voiced: false, place: 'labden', f: [0, 0, 0], dur: [100, 80], fr: { af: 54, ab: 52, a2: 40, a3: 40 } },
  V: { cls: 'F', voiced: true, place: 'labden', f: [0, 0, 0], dur: [70, 45], av: 53, fr: { af: 54, ab: 48, a4: 38 } },
  TH: { cls: 'F', voiced: false, place: 'den', f: [0, 0, 0], dur: [75, 50], fr: { af: 47, ab: 50, a5: 38, a6: 40, f6: 7000, bp6: 3000 } },
  DH: { cls: 'F', voiced: true, place: 'den', f: [0, 0, 0], dur: [50, 30], av: 52, fr: { af: 44, ab: 44, a6: 38, f6: 6500, bp6: 3000 } },
  HH: { cls: 'H', voiced: false, place: 'glot', f: [0, 0, 0], dur: [80, 20] },

  // ---- affricates (dur = closure) ----
  CH: { cls: 'A', voiced: false, place: 'pal', f: [0, 0, 0], dur: [70, 50], bu: { af: 62, a4: 54, a5: 56, a6: 54 }, fr: { af: 72, a3: 56, a4: 60, a5: 54, a6: 46, f6: 5000, bp6: 1500 } },
  JH: { cls: 'A', voiced: true, place: 'pal', f: [0, 0, 0], dur: [70, 50], av: 48, bu: { af: 62, a4: 52, a5: 54 }, fr: { af: 72, a3: 56, a4: 60, a5: 52 } },
};

export function isVowel(p: string): boolean {
  const d = PHONES[p];
  return !!d && (d.cls === 'V' || d.cls === 'D');
}

export function isSonorant(cls: Cls): boolean {
  return cls === 'V' || cls === 'D' || cls === 'G' || cls === 'L' || cls === 'N' || cls === 'H';
}

/**
 * Locus model per place of articulation: consonant-edge formant value is
 * L + (V - L) * k  (a locus equation), and `tr` is the transition time (ms)
 * inside the adjacent vowel.
 */
export interface LocusDef { l1: number; k1: number; l2: number; k2: number; l3: number; k3: number; tr: number }

export function locusFor(place: Place, vf2: number): LocusDef {
  switch (place) {
    case 'lab': return { l1: 200, k1: 0.3, l2: 800, k2: 0.65, l3: 2100, k3: 0.65, tr: 45 };
    case 'labden': return { l1: 220, k1: 0.35, l2: 950, k2: 0.7, l3: 2200, k3: 0.6, tr: 45 };
    case 'den': return { l1: 220, k1: 0.35, l2: 1450, k2: 0.55, l3: 2600, k3: 0.5, tr: 45 };
    case 'alv': return { l1: 200, k1: 0.3, l2: 1950, k2: 0.43, l3: 2750, k3: 0.45, tr: 50 };
    case 'pal': return { l1: 220, k1: 0.3, l2: 2150, k2: 0.35, l3: 2500, k3: 0.45, tr: 55 };
    case 'vel':
      return vf2 > 1550
        ? { l1: 200, k1: 0.3, l2: 2400, k2: 0.45, l3: 2700, k3: 0.4, tr: 60 }
        : { l1: 200, k1: 0.3, l2: 1700, k2: 0.6, l3: 2200, k3: 0.5, tr: 60 };
    case 'glot': return { l1: 0, k1: 1, l2: 0, k2: 1, l3: 0, k3: 1, tr: 20 };
  }
}
