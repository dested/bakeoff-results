// RIM RIOT audio — the announcer: a small formant speech synthesizer written as plain sample-level DSP.
// Source: band-limited sawtooth glottal buzz (vibrato, jitter, excited pitch contour) + aspiration noise
// -> five formant resonators (targets interpolated between phonemes = coarticulation);
// consonant noise (fricatives, plosive bursts) runs through its own band-pass, in parallel.
// renderLine() returns a Float32Array at VOICE_SR; audio.js wraps it into an AudioBuffer lazily.
export const VOICE_SR = 22050;

const V = (f1, f2, f3, d) => ({ k: 'v', f: [f1, f2, f3], d });
const D2 = (a, b, d) => ({ k: 'v', f: a, f2: b, d });
const LAB = [300, 950, 2300], ALV = [300, 1700, 2700], PAL = [300, 2000, 2600], VEL = [300, 1900, 2350];
const PH = {
  IY: V(285, 2250, 2950, 105), IH: V(400, 1950, 2550, 85), EH: V(550, 1800, 2500, 100), AE: V(690, 1680, 2450, 125),
  AA: V(740, 1150, 2500, 125), AO: V(590, 880, 2450, 125), UH: V(450, 1050, 2300, 90), UW: V(320, 900, 2250, 110),
  AH: V(640, 1200, 2400, 95), AX: V(520, 1400, 2500, 60), ER: V(480, 1350, 1700, 115),
  EY: D2([510, 1900, 2550], [340, 2200, 2750], 160), AY: D2([750, 1200, 2500], [420, 2000, 2600], 185),
  OW: D2([570, 1000, 2400], [380, 850, 2300], 160), AW: D2([750, 1280, 2500], [450, 900, 2300], 185),
  OY: D2([560, 880, 2400], [380, 1950, 2550], 190),
  W: { k: 'g', f: [300, 650, 2200], d: 62, av: 0.6 }, Y: { k: 'g', f: [280, 2150, 2950], d: 58, av: 0.6 },
  R: { k: 'g', f: [340, 1100, 1450], d: 72, av: 0.7 }, L: { k: 'g', f: [360, 1050, 2800], d: 66, av: 0.62 },
  M: { k: 'n', f: [250, 1050, 2200], d: 72, av: 0.4 }, N: { k: 'n', f: [250, 1500, 2600], d: 66, av: 0.4 },
  NG: { k: 'n', f: [250, 2100, 2700], d: 78, av: 0.4 },
  S: { k: 'f', f: ALV, d: 92, af: 0.6, ff: 6600, fb: 2600 }, SH: { k: 'f', f: PAL, d: 96, af: 0.7, ff: 3000, fb: 1500 },
  F: { k: 'f', f: LAB, d: 85, af: 0.3, ff: 5200, fb: 6500 }, TH: { k: 'f', f: ALV, d: 80, af: 0.24, ff: 5800, fb: 5500 },
  Z: { k: 'f', f: ALV, d: 78, af: 0.36, ff: 6400, fb: 2600, av: 0.35 }, V: { k: 'f', f: LAB, d: 62, af: 0.14, ff: 4500, fb: 6000, av: 0.45 },
  DH: { k: 'f', f: ALV, d: 48, af: 0.07, ff: 5000, fb: 5000, av: 0.45 }, ZH: { k: 'f', f: PAL, d: 72, af: 0.35, ff: 2900, fb: 1500, av: 0.35 },
  HH: { k: 'h', d: 62, ah: 0.5 },
  P: { k: 'p', f: LAB, d: 62, ab: 0.4, bf: 1100, bb: 1800, asp: 26 }, T: { k: 'p', f: ALV, d: 50, ab: 0.7, bf: 5000, bb: 3000, asp: 36 },
  K: { k: 'p', f: VEL, d: 56, ab: 0.65, bf: 2300, bb: 1200, asp: 40 },
  B: { k: 'p', f: LAB, d: 52, ab: 0.22, bf: 800, bb: 1400, vb: 1 }, D: { k: 'p', f: ALV, d: 46, ab: 0.3, bf: 4400, bb: 3000, vb: 1 },
  G: { k: 'p', f: VEL, d: 50, ab: 0.32, bf: 2100, bb: 1200, vb: 1 },
  CH: { k: 'p', f: PAL, d: 46, ab: 0.6, bf: 3000, bb: 1600, fr: [72, 0.6] }, JH: { k: 'p', f: PAL, d: 38, ab: 0.4, bf: 2900, bb: 1600, vb: 1, fr: [55, 0.4] },
};

function parse(str) {
  const out = [];
  for (const tok of String(str).trim().split(/\s+/)) {
    if (tok === '|') { out.push({ pause: 28 }); continue; }
    if (tok === ',') { out.push({ pause: 150 }); continue; }
    if (tok === ':') { if (out.length) out[out.length - 1].long *= 1.35; continue; }
    const m = /^([A-Z]+)([012])?(:*)$/.exec(tok);
    if (!m || !PH[m[1]]) continue;
    out.push({ ph: PH[m[1]], name: m[1], stress: m[2] ? +m[2] : 0, long: m[3] ? Math.pow(1.45, m[3].length) : 1 });
  }
  return out;
}

function smooth(a, tauMs) { // zero-phase one-pole, 1 ms frames
  const c = 1 - Math.exp(-1 / tauMs);
  let y = a[0];
  for (let i = 0; i < a.length; i++) { y += c * (a[i] - y); a[i] = y; }
  y = a[a.length - 1];
  for (let i = a.length - 1; i >= 0; i--) { y += c * (a[i] - y); a[i] = y; }
}

// Render a phoneme string. opts: { pitch = 1, speed = 1, end = 'fall', base = 118, seed }
export function renderLine(phStr, opts = {}) {
  const { pitch = 1, speed = 1, end = 'fall', base = 120 } = opts;
  const toks = parse(phStr);
  let seed = 12345;
  for (let i = 0; i < phStr.length; i++) seed = (seed * 31 + phStr.charCodeAt(i)) | 0;
  const rand = () => { seed = (seed * 1664525 + 1013904223) | 0; return (seed >>> 8) / 16777216; };

  // ---- 1. expand phonemes into 1 ms control frames ---------------------------------------------------------------
  const segs = []; // { d, f, f2, av, ah, af, ab, ff, fb, nas, stress, vowel }
  let lastVowel = -1;
  for (let i = 0; i < toks.length; i++) if (toks[i].ph && toks[i].ph.k === 'v') lastVowel = i;
  const nextF = (i) => { for (let j = i + 1; j < toks.length; j++) if (toks[j].ph && toks[j].ph.k !== 'h') return toks[j].ph.f; return [500, 1500, 2500]; };
  const nextIsVoiced = (i) => { const n = toks[i + 1]; return !!(n && n.ph && (n.ph.k === 'v' || n.ph.k === 'g' || n.ph.k === 'n')); };
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.pause) { segs.push({ d: tk.pause / speed, f: null, av: 0 }); continue; }
    const p = tk.ph;
    let d = (p.d * tk.long) / speed;
    if (p.k === 'v') {
      if (tk.stress === 1) d *= 1.28; else if (tk.stress === 0) d *= 0.86;
      if (i === lastVowel) d *= 1.25;
      segs.push({ d, f: p.f, f2: p.f2, av: tk.stress === 1 ? 1 : tk.stress === 2 ? 0.9 : 0.78, stress: tk.stress, vowel: true, last: i === lastVowel });
    } else if (p.k === 'g' || p.k === 'n') {
      segs.push({ d, f: p.f, av: p.av, nas: p.k === 'n' ? 1 : 0 });
    } else if (p.k === 'f') {
      segs.push({ d, f: p.f, av: p.av || 0, af: p.af, ff: p.ff, fb: p.fb });
    } else if (p.k === 'h') {
      segs.push({ d, f: nextF(i), av: 0, ah: p.ah, snap: true });
    } else if (p.k === 'p') {
      const final = i === toks.length - 1 || toks[i + 1].pause === 150;
      segs.push({ d, f: p.f, av: p.vb ? 0.12 : 0, closure: true });
      segs.push({ d: p.vb ? 9 : 12, f: p.f, av: 0, ab: p.ab * (final ? 0.8 : 1), ff: p.bf, fb: p.bb });
      if (p.fr) segs.push({ d: p.fr[0] / speed, f: p.f, av: p.vb ? 0.3 : 0, af: p.fr[1], ff: p.bf, fb: p.bb });
      else if (p.asp && (nextIsVoiced(i) || final)) segs.push({ d: p.asp * (final ? 1.3 : 1), f: nextF(i), av: 0, ah: final ? 0.22 : 0.4, snap: true });
    }
  }
  segs.unshift({ d: 12, f: null, av: 0 });
  segs.push({ d: 40, f: null, av: 0 });
  let total = 0;
  for (const s of segs) { s.t0 = total; s.d = Math.max(4, Math.round(s.d)); total += s.d; }
  const n = total + 1;
  const F1 = new Float32Array(n), F2 = new Float32Array(n), F3 = new Float32Array(n);
  const AV = new Float32Array(n), AH = new Float32Array(n), AF = new Float32Array(n), AB = new Float32Array(n);
  const FF = new Float32Array(n), FB = new Float32Array(n), NAS = new Float32Array(n), F0 = new Float32Array(n);
  // formant targets: silent segments inherit from neighbours
  let prevF = null;
  for (const s of segs) if (s.f) { prevF = s.f; break; }
  let lastFF = 3000, lastFB = 2000;
  for (let si = 0; si < segs.length; si++) {
    const s = segs[si];
    const f = s.f || prevF || [500, 1500, 2500];
    if (s.ff) { lastFF = s.ff; lastFB = s.fb; }
    else { for (let j = si + 1; j < segs.length; j++) if (segs[j].ff) { if (!segs[si - 1] || !segs[si - 1].ff) { lastFF = segs[j].ff; lastFB = segs[j].fb; } break; } }
    for (let i = 0; i < s.d; i++) {
      const m = s.t0 + i, u = i / s.d;
      let a = f, w = 0;
      if (s.f2) { w = u < 0.2 ? 0 : u > 0.85 ? 1 : (u - 0.2) / 0.65; w = w * w * (3 - 2 * w); }
      F1[m] = s.f2 ? a[0] + (s.f2[0] - a[0]) * w : a[0];
      F2[m] = s.f2 ? a[1] + (s.f2[1] - a[1]) * w : a[1];
      F3[m] = s.f2 ? a[2] + (s.f2[2] - a[2]) * w : a[2];
      // vowels swell slightly then relax
      AV[m] = s.vowel ? s.av * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, u * 1.15))) : (s.av || 0);
      AH[m] = s.ah || 0; AF[m] = s.af || 0; AB[m] = s.ab || 0;
      FF[m] = lastFF; FB[m] = lastFB; NAS[m] = s.nas || 0;
    }
    if (s.f) prevF = s.f2 || s.f;
  }
  F1[n - 1] = F1[n - 2]; F2[n - 1] = F2[n - 2]; F3[n - 1] = F3[n - 2]; FF[n - 1] = FF[n - 2]; FB[n - 1] = FB[n - 2];
  smooth(F1, 16); smooth(F2, 20); smooth(F3, 20);
  smooth(AV, 7); smooth(AH, 5); smooth(AF, 6); smooth(AB, 1.2); smooth(NAS, 10); smooth(FF, 4); smooth(FB, 4);

  // ---- 2. pitch contour: declination + stress peaks + final gesture ------------------------------------------------
  const b0 = base * pitch;
  const vow = segs.filter((s) => s.vowel);
  for (let m = 0; m < n; m++) {
    const u = m / n;
    let f = b0 * (1.1 - 0.2 * u);
    for (const s of vow) {
      if (!s.stress) continue;
      const c = s.t0 + s.d * 0.38, wdt = Math.max(70, s.d * 0.8);
      const x = (m - c) / wdt;
      f += b0 * (s.stress === 1 ? (s.last ? 0.5 : 0.34) : 0.16) * Math.exp(-x * x * 2.2);
    }
    F0[m] = f;
  }
  // final gesture over the last voiced stretch
  const lastV = vow[vow.length - 1];
  if (lastV) {
    const t1 = lastV.t0 + lastV.d * 0.45;
    for (let m = Math.floor(t1); m < n; m++) {
      const u = Math.min(1, (m - t1) / Math.max(60, total - 40 - t1));
      F0[m] *= end === 'rise' ? 1 + 0.22 * u : end === 'flat' ? 1 : 1 - 0.3 * u * u;
    }
  }
  smooth(F0, 14);

  // ---- 3. sample loop ---------------------------------------------------------------------------------------------
  const sr = VOICE_SR, N = Math.floor((total / 1000) * sr);
  const out = new Float32Array(N);
  const res = [];
  for (let i = 0; i < 5; i++) res.push({ A: 1, B: 0, C: 0, y1: 0, y2: 0 });
  const setRes = (r, f, bw) => {
    const c = -Math.exp((-2 * Math.PI * bw) / sr), b = 2 * Math.exp((-Math.PI * bw) / sr) * Math.cos((2 * Math.PI * f) / sr);
    r.A = 1 - b - c; r.B = b; r.C = c;
  };
  let ph = rand(), gl = 0, vibPh = rand() * 6.28, drift = 0;
  // frication band-pass (RBJ) state
  let fb0 = 0, fb2 = 0, fa1 = 0, fa2 = 0, fx1 = 0, fx2 = 0, fy1 = 0, fy2 = 0, gx1 = 0, gx2 = 0, gy1 = 0, gy2 = 0, hp = 0, yPrev = 0;
  let av = 0, ah = 0, af = 0, ab = 0, f0 = b0;
  for (let i = 0; i < N; i++) {
    const tms = (i / sr) * 1000, m = Math.min(n - 2, Math.floor(tms)), fr = tms - m;
    if (i % 16 === 0) {
      const nas = NAS[m];
      setRes(res[0], F1[m] + (F1[m + 1] - F1[m]) * fr, 75 + 110 * nas);
      setRes(res[1], F2[m] + (F2[m + 1] - F2[m]) * fr, 95 + 220 * nas);
      setRes(res[2], F3[m] + (F3[m + 1] - F3[m]) * fr, 140 + 220 * nas);
      setRes(res[3], 3450, 230);
      setRes(res[4], 4350, 320);
      const ff = Math.min(sr * 0.45, FF[m]), q = Math.max(0.4, ff / FB[m]);
      const w0 = (2 * Math.PI * ff) / sr, al = Math.sin(w0) / (2 * q), a0 = 1 + al;
      fb0 = al / a0; fb2 = -al / a0; fa1 = (-2 * Math.cos(w0)) / a0; fa2 = (1 - al) / a0;
      av = AV[m] + (AV[m + 1] - AV[m]) * fr; ah = AH[m] + (AH[m + 1] - AH[m]) * fr;
      af = AF[m] + (AF[m + 1] - AF[m]) * fr; ab = AB[m] + (AB[m + 1] - AB[m]) * fr;
      drift += (rand() - 0.5) * 0.004; drift *= 0.98;
      f0 = (F0[m] + (F0[m + 1] - F0[m]) * fr) * (1 + 0.013 * Math.sin(vibPh) + drift);
      vibPh += (2 * Math.PI * 5.7 * 16) / sr;
    }
    const dt = f0 / sr;
    ph += dt; if (ph >= 1) ph -= 1;
    let saw = 2 * ph - 1;
    if (ph < dt) { const x = ph / dt; saw -= x + x - x * x - 1; } else if (ph > 1 - dt) { const x = (ph - 1) / dt; saw -= x * x + x + x + 1; }
    gl += 0.55 * (saw - gl); // soften the buzz a little
    const nz = rand() * 2 - 1;
    let y = av * gl * 0.5 + (ah * 0.22 + av * 0.012) * nz;
    for (let r = 0; r < 5; r++) { const R = res[r]; const o = R.A * y + R.B * R.y1 + R.C * R.y2; R.y2 = R.y1; R.y1 = o; y = o; }
    // consonant noise path (pulsed by the glottis when voiced)
    const nx = nz * (af * (av > 0.05 ? 0.55 + 0.45 * (1 - ph) : 1) + ab);
    const fy = fb0 * nx + fb2 * fx2 - fa1 * fy1 - fa2 * fy2;
    fx2 = fx1; fx1 = nx; fy2 = fy1; fy1 = fy;
    const gy = fb0 * fy + fb2 * gx2 - fa1 * gy1 - fa2 * gy2; // second pass: steeper skirts
    gx2 = gx1; gx1 = fy; gy2 = gy1; gy1 = gy;
    const ye = y - 0.62 * yPrev; yPrev = y; // pre-emphasis: a shouting voice has a flatter tilt
    const o = ye * 1.6 + gy * 2.6;
    hp += 0.02 * (o - hp); // dc / rumble blocker
    out[i] = o - hp;
  }

  // ---- 4. level: gentle leveller so close vowels are not swallowed, then normalise ----------------------------------
  let env = 0, ref = 0, cnt = 0;
  const e = new Float32Array(N);
  const ca = 1 - Math.exp(-1 / (0.004 * sr)), cr = 1 - Math.exp(-1 / (0.05 * sr));
  for (let i = 0; i < N; i++) { const a = Math.abs(out[i]); env += (a > env ? ca : cr) * (a - env); e[i] = env; if (env > 0.01) { ref += env; cnt++; } }
  ref = cnt ? ref / cnt : 1;
  let peak = 0;
  for (let i = 0; i < N; i++) {
    const g = Math.min(1.8, Math.max(0.5, Math.pow(ref / Math.max(e[i], ref * 0.27), 0.45)));
    out[i] *= g; const a = Math.abs(out[i]); if (a > peak) peak = a;
  }
  const g = peak > 0 ? 0.9 / peak : 1;
  const fadeN = Math.floor(sr * 0.004);
  for (let i = 0; i < N; i++) out[i] *= g * Math.min(1, i / fadeN, (N - 1 - i) / fadeN);
  return out;
}

export function lineToBuffer(line) {
  const data = renderLine(line.ph, line);
  const buf = new AudioBuffer({ numberOfChannels: 1, length: data.length, sampleRate: VOICE_SR });
  buf.getChannelData(0).set(data);
  return buf;
}
