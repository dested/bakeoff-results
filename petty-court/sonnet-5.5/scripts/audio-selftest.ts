// @ts-nocheck
// bun run scripts/audio-selftest.ts [--only name] [--no-wav]
// Renders every sound to /tmp/audio-out/*.wav and checks them: NaN, clipping, silence, DC, edge clicks, determinism.
import { mkdirSync, writeFileSync } from 'node:fs';
import { SFX_NAMES, renderSfx, renderRoll, renderBlip, sfxVariants, blipPattern, blipStep } from '../src/audio/synth';
import { encodeWav } from '../src/audio/wav';

const OUT = '/tmp/audio-out';
mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const writeWavs = !args.includes('--no-wav');

const SR_SFX = 32000;

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/** spectral centroid (Hz) and 90% rolloff over the first ~0.5 s of the loudest window */
function spectrum(buf: Float32Array, sr: number) {
  const N = 2048;
  if (buf.length < N) return { centroid: 0, rolloff: 0, lowFrac: 0 };
  // loudest window
  let best = 0, bestE = -1;
  for (let s = 0; s + N <= buf.length; s += N / 2) {
    let e = 0;
    for (let i = 0; i < N; i++) e += buf[s + i] * buf[s + i];
    if (e > bestE) { bestE = e; best = s; }
  }
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = buf[best + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  fft(re, im);
  let tot = 0, wsum = 0, low = 0;
  const mags: number[] = [];
  for (let k = 1; k < N / 2; k++) {
    const m = re[k] * re[k] + im[k] * im[k];
    mags.push(m);
    tot += m; wsum += m * ((k * sr) / N);
    if ((k * sr) / N < 200) low += m;
  }
  let acc = 0, roll = 0;
  for (let k = 0; k < mags.length; k++) { acc += mags[k]; if (acc >= tot * 0.9) { roll = ((k + 1) * sr) / N; break; } }
  return { centroid: tot ? wsum / tot : 0, rolloff: roll, lowFrac: tot ? low / tot : 0 };
}

interface Report { name: string; sr: number; dur: number; peak: number; rms: number; dc: number; ms: number; cent: number; roll: number; loud: number; problems: string[] }
const reports: Report[] = [];

/** crude perceptual loudness: 2nd-order highpass at 180 Hz (phone-speaker-ish), then the loudest 300 ms RMS, in dBFS */
function loudness(buf: Float32Array, sr: number): number {
  const w = 2 * Math.PI * 180 / sr, cw = Math.cos(w), al = Math.sin(w) / 1.4142;
  const a0 = 1 + al, b0 = (1 + cw) / 2 / a0, b1 = -(1 + cw) / a0, b2 = b0, a1 = -2 * cw / a0, a2 = (1 - al) / a0;
  let z1 = 0, z2 = 0;
  const y = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) { const x = buf[i]; const o = b0 * x + z1; z1 = b1 * x - a1 * o + z2; z2 = b2 * x - a2 * o; y[i] = o; }
  const W = Math.min(y.length, Math.floor(sr * 0.3));
  let e = 0; for (let i = 0; i < W; i++) e += y[i] * y[i];
  let best = e;
  for (let i = W; i < y.length; i++) { e += y[i] * y[i] - y[i - W] * y[i - W]; if (e > best) best = e; }
  return 10 * Math.log10(Math.max(1e-12, best / W));
}

/** band energy over time, printed as a tiny spectrogram (dB relative to the max cell) */
function spec(name: string, buf: Float32Array, sr: number, step = 0.02, maxRows = 40) {
  const N = 1024;
  const edges = [0, 150, 400, 1000, 2500, 6000, 12000];
  console.log(`\n== ${name} (rows = ${step * 1000}ms; cols = ${edges.slice(0, -1).map((e, i) => e + '-' + edges[i + 1]).join(' | ')} Hz)`);
  const rows: number[][] = [];
  let mx = 1e-12;
  const hop = Math.floor(step * sr);
  for (let s = 0; s < buf.length && rows.length < maxRows; s += hop) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (buf[s + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    const row = edges.slice(0, -1).map(() => 0);
    for (let k = 1; k < N / 2; k++) {
      const f = (k * sr) / N;
      for (let b = 0; b < row.length; b++) if (f >= edges[b] && f < edges[b + 1]) row[b] += re[k] * re[k] + im[k] * im[k];
    }
    row.forEach((v) => (mx = Math.max(mx, v)));
    rows.push(row);
  }
  rows.forEach((row, r) => console.log(((r * step * 1000).toFixed(0) + 'ms').padStart(6), row.map((v) => { const d = 10 * Math.log10(Math.max(1e-12, v / mx)); return (d < -60 ? '  .  ' : d.toFixed(0).padStart(4) + ' '); }).join(' ')));
}

function check(name: string, sr: number, buf: Float32Array, ms: number, opts: { minRms?: number; maxDur?: number } = {}): Report {
  const problems: string[] = [];
  let peak = 0, sum = 0, sq = 0, nan = false;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    if (!Number.isFinite(x)) { nan = true; continue; }
    const a = Math.abs(x);
    if (a > peak) peak = a;
    sum += x; sq += x * x;
  }
  const rms = Math.sqrt(sq / buf.length), dc = sum / buf.length;
  if (nan) problems.push('NaN/Inf');
  if (peak > 1.0) problems.push(`CLIP peak ${peak.toFixed(3)}`);
  if (peak < 0.3) problems.push(`quiet peak ${peak.toFixed(3)}`);
  if (rms < (opts.minRms ?? 0.01)) problems.push(`silent-ish rms ${rms.toFixed(4)}`);
  if (Math.abs(dc) > 0.01) problems.push(`DC ${dc.toFixed(4)}`);
  const isLoop = name.startsWith('music:');
  if (!isLoop && Math.abs(buf[0]) > 0.02) problems.push(`start click ${buf[0].toFixed(3)}`);
  if (!isLoop && Math.abs(buf[buf.length - 1]) > 0.005) problems.push(`end click ${buf[buf.length - 1].toFixed(3)}`);
  // is the last 20ms essentially silent? (tail truncated while still loud => click)
  const tailN = Math.min(buf.length, Math.floor(sr * 0.02));
  let tail = 0;
  for (let i = buf.length - tailN; i < buf.length; i++) tail += buf[i] * buf[i];
  if (Math.sqrt(tail / tailN) > Math.max(0.05, rms * 0.6) && !name.startsWith('music:')) problems.push('tail still loud');
  const dur = buf.length / sr;
  if (opts.maxDur && dur > opts.maxDur) problems.push(`too long ${dur.toFixed(2)}s`);
  const sp = spectrum(buf, sr);
  const r: Report = { name, sr, dur, peak, rms, dc, ms, cent: sp.centroid, roll: sp.rolloff, loud: loudness(buf, sr), problems };
  if (args.includes('--spec') && (args[args.indexOf('--spec') + 1] === name || args[args.indexOf('--spec') + 1] === 'all')) spec(name, buf, sr, Number(process.env.STEP ?? 0.02));
  reports.push(r);
  if (writeWavs) writeFileSync(`${OUT}/${name.replace(/[:|]/g, '_')}.wav`, encodeWav(buf, sr));
  return r;
}

function hash(buf: Float32Array) { let h = 0; for (let i = 0; i < buf.length; i += 7) h = (Math.imul(h, 31) + Math.round(buf[i] * 1e6)) | 0; return h; }

for (const name of SFX_NAMES) {
  if (only && name !== only) continue;
  const nv = sfxVariants(name);
  for (let v = 0; v < nv; v++) {
    renderSfx(name, SR_SFX, v); // warm the JIT so the time below is steady-state (a rough lower bound for Hermes / ~10-30x)
    const t0 = performance.now();
    const buf = renderSfx(name, SR_SFX, v);
    const ms = performance.now() - t0;
    const r = check(nv > 1 ? `${name}#${v}` : name, SR_SFX, buf, ms, { minRms: name === 'tick' || name === 'wheelTick' || name === 'tap' ? 0.02 : 0.03, maxDur: 3.2 });
    if (hash(renderSfx(name, SR_SFX, v)) !== hash(buf)) r.problems.push('NOT DETERMINISTIC');
  }
}
if (!only || only === 'roll') {
  for (const ms of [1500, 5000, 10000]) {
    const t0 = performance.now();
    const buf = renderRoll(ms, SR_SFX);
    check(`roll-${ms}`, SR_SFX, buf, performance.now() - t0, { minRms: 0.05, maxDur: 11 });
  }
}
if (!only || only === 'blip') {
  const { CAST, JUDGE_VOICE, BAILIFF_VOICE, YOU_VOICE } = await import('../src/data/cast');
  const voices: Array<[string, any]> = [['judge', JUDGE_VOICE], ['bailiff', BAILIFF_VOICE], ['you', YOU_VOICE], ...Object.values(CAST).map((f: any) => [f.id, f.voice] as [string, any])];
  for (const [id, v] of voices) {
    const strip = new Float32Array(Math.ceil(SR_SFX * 0.5));
    let off = 0;
    for (let i = 0; i < 8; i++) {
      const t0 = performance.now();
      const b = renderBlip(v, blipStep(blipPattern(i)), SR_SFX);
      if (i === 0) check(`blip-${id}`, SR_SFX, b, performance.now() - t0, { minRms: 0.03, maxDur: 0.07 });
      for (let j = 0; j < b.length && off + j < strip.length; j++) strip[off + j] += b[j];
      off += Math.floor(SR_SFX * 0.06);
    }
    if (writeWavs) writeFileSync(`${OUT}/blipstrip-${id}.wav`, encodeWav(strip, SR_SFX));
  }
}
try {
  const m = await import('../src/audio/synth');
  const anyM = m as any;
  if (anyM.renderMusic && (!only || only.startsWith('music'))) {
    for (const track of ['lobby', 'trial', 'suspense', 'victory', 'defeat']) {
      for (const sr of [22050, 32000]) {
        const t0 = performance.now();
        const buf: Float32Array = anyM.renderMusic(track, sr);
        const ms = performance.now() - t0;
        const r = check(`music:${track}@${sr}`, sr, buf, ms, { minRms: 0.03, maxDur: 20 });
        // loop seam: the jump between last and first sample must be small relative to signal
        const seam = Math.abs(buf[0] - buf[buf.length - 1]);
        const diffs: number[] = [];
        for (let i = 1; i < buf.length; i++) diffs.push(Math.abs(buf[i] - buf[i - 1]));
        diffs.sort((a, b) => a - b);
        const p999 = diffs[Math.floor(diffs.length * 0.999)];
        if (seam > Math.max(0.02, p999 * 2)) r.problems.push(`loop seam jump ${seam.toFixed(3)} (p99.9 step ${p999.toFixed(3)})`);
        if (sr === 32000 && hash(anyM.renderMusic(track, sr)) !== hash(buf)) r.problems.push('NOT DETERMINISTIC');
      }
    }
  }
} catch (e) { console.log('music not available:', (e as Error).message); }

console.log('name'.padEnd(20), 'sr'.padStart(6), 'dur'.padStart(6), 'peak'.padStart(6), 'rms'.padStart(7), 'dc'.padStart(8), 'cent'.padStart(6), 'roll90'.padStart(7), 'loud'.padStart(6), 'ms'.padStart(6), ' problems');
let bad = 0;
for (const r of reports) {
  console.log(r.name.padEnd(20), String(r.sr).padStart(6), r.dur.toFixed(2).padStart(6), r.peak.toFixed(2).padStart(6), r.rms.toFixed(4).padStart(7), r.dc.toFixed(4).padStart(8), r.cent.toFixed(0).padStart(6), r.roll.toFixed(0).padStart(7), r.loud.toFixed(1).padStart(6), r.ms.toFixed(1).padStart(6), r.problems.length ? ' !! ' + r.problems.join('; ') : '');
  if (r.problems.length) bad++;
}
console.log(`\n${reports.length} sounds, ${bad} with problems. WAVs in ${OUT}`);
process.exit(bad ? 1 : 0);
