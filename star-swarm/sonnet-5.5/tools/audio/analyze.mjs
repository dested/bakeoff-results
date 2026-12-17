// Usage: node analyze.mjs file.wav [segName:start-end ...]
// Prints per-segment loudness (ffmpeg ebur128), peak/RMS/DC/NaN checks and a coarse spectrum split.
import fs from 'node:fs';
import cp from 'node:child_process';

const file = process.argv[2];
const segArgs = process.argv.slice(3);
const buf = fs.readFileSync(file);
// Minimal RIFF parser: float32 stereo
let off = 12, fmt = null, dataOff = 0, dataLen = 0;
while (off < buf.length - 8) {
  const id = buf.toString('ascii', off, off + 4), len = buf.readUInt32LE(off + 4);
  if (id === 'fmt ') fmt = { tag: buf.readUInt16LE(off + 8), ch: buf.readUInt16LE(off + 10), sr: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
  if (id === 'data') { dataOff = off + 8; dataLen = len; break; }
  off += 8 + len + (len & 1);
}
if (!fmt || fmt.tag !== 3 || fmt.bits !== 32) throw new Error('expected float32 wav');
const n = dataLen / 4 / fmt.ch, sr = fmt.sr;
const f = new Float32Array(buf.buffer, buf.byteOffset + dataOff, n * fmt.ch);
const L = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; }
const dur = n / sr;
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

function fft(re, im) { // in-place radix-2
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
function spectrum(a, b) { // averaged power spectrum of mid channel, band fractions
  const N = 8192, win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  const P = new Float64Array(N / 2); let frames = 0;
  for (let s = a; s + N <= b; s += N / 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = 0.5 * (L[s + i] + R[s + i]) * win[i];
    fft(re, im); for (let k = 0; k < N / 2; k++) P[k] += re[k] * re[k] + im[k] * im[k]; frames++;
  }
  const edges = [0, 60, 150, 400, 1000, 2000, 4000, 8000, 12000, 24000], out = [];
  let tot = 0; for (let k = 1; k < N / 2; k++) tot += P[k];
  let cent = 0; for (let k = 1; k < N / 2; k++) cent += P[k] * (k * sr / N);
  for (let e = 0; e < edges.length - 1; e++) {
    let s = 0; for (let k = 1; k < N / 2; k++) { const fr = k * sr / N; if (fr >= edges[e] && fr < edges[e + 1]) s += P[k]; }
    out.push(`${edges[e]}-${edges[e + 1]}:${(100 * s / tot).toFixed(1)}%`);
  }
  return { bands: out.join(' '), centroid: Math.round(cent / tot) };
}
function ffloud(start, len) {
  const args = ['-hide_banner', '-nostats', '-ss', String(start), '-t', String(len), '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'];
  const res = cp.spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  const t = res.stderr;
  const I = /I:\s+(-?[\d.]+|-inf) LUFS/.exec(t.slice(t.lastIndexOf('Integrated loudness')));
  const LRA = /LRA:\s+([\d.]+) LU/.exec(t.slice(t.lastIndexOf('Loudness range')));
  const TP = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(t.slice(t.lastIndexOf('True peak')));
  return { I: I ? I[1] : '?', LRA: LRA ? LRA[1] : '?', TP: TP ? TP[1] : '?' };
}

// Click/pop detector: per-sample |second difference| (a high-pass) against its local RMS over +-25 ms.
// Intentional crackle ticks are flagged too, so judge calm/finale segments (or any segment without a battle).
const CK_RATIO = +(process.env.CK_RATIO || 14), CK_MIN = +(process.env.CK_MIN || 4e-3);
function clicks(a, b) {
  const hits = [], W = Math.floor(sr * 0.025);
  for (const X of [L, R]) {
    const d2 = new Float32Array(b - a);
    for (let i = a + 2; i < b; i++) d2[i - a] = X[i] - 2 * X[i - 1] + X[i - 2];
    const cs = new Float64Array(d2.length + 1); for (let i = 0; i < d2.length; i++) cs[i + 1] = cs[i] + d2[i] * d2[i];
    let last = -1e9;
    for (let i = W; i < d2.length - W; i++) {
      const v = Math.abs(d2[i]); if (v < CK_MIN) continue;
      const rms = Math.sqrt((cs[i + W] - cs[i - W]) / (2 * W)) + 1e-9;
      if (v > CK_RATIO * rms && i - last > sr * 0.02) { hits.push(((a + i) / sr).toFixed(2) + 's(x' + (v / rms).toFixed(0) + ')'); last = i; }
    }
  }
  return hits;
}
const segs = segArgs.length ? segArgs.map((s) => { const [nm, r] = s.split(':'); const [a, b] = r.split('-').map(Number); return { nm, a, b }; })
  : [{ nm: 'all', a: 0, b: dur }];
if (segArgs.length) segs.unshift({ nm: 'all', a: 0, b: dur });
let nan = 0, clip = 0, pk = 0, sumL = 0, sumR = 0;
for (let i = 0; i < n; i++) { const l = L[i], r = R[i]; if (l !== l || r !== r) { nan++; continue; } pk = Math.max(pk, Math.abs(l), Math.abs(r)); if (Math.abs(l) >= 0.999 || Math.abs(r) >= 0.999) clip++; sumL += l; sumR += r; }
{ const r = []; for (let k = 0; k < 8; k++) { let ss = 0; const a = Math.floor(k * 0.5 * sr), b = Math.floor((k + 1) * 0.5 * sr); for (let i = a; i < b; i++) ss += L[i] * L[i] + R[i] * R[i]; r.push(db(Math.sqrt(ss / (2 * (b - a)))).toFixed(1)); } console.log('first 4 s RMS per 0.5 s (dBFS): ' + r.join(' ')); }
console.log(`${file}: ${dur.toFixed(1)} s @ ${sr} Hz  NaN=${nan} clipped=${clip} samplePeak=${db(pk).toFixed(2)} dBFS  DC L=${(sumL / n).toExponential(1)} R=${(sumR / n).toExponential(1)}`);
for (const s of segs) {
  const a = Math.floor(s.a * sr), b = Math.min(n, Math.floor(s.b * sr));
  let ss = 0, p = 0; for (let i = a; i < b; i++) { ss += L[i] * L[i] + R[i] * R[i]; p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); }
  const rms = Math.sqrt(ss / (2 * (b - a)));
  let sl = 0, sr2 = 0; for (let i = a; i < b; i++) { sl += L[i] * L[i]; sr2 += R[i] * R[i]; }
  const lu = ffloud(s.a, s.b - s.a), sp = spectrum(a, b);
  const ck = clicks(a, b);
  console.log(`  [${s.nm.padEnd(8)} ${String(s.a).padStart(4)}-${String(s.b).padEnd(4)}] LUFS=${lu.I} LRA=${lu.LRA} TP=${lu.TP} dBTP  rms=${db(rms).toFixed(1)} L-R=${(10 * Math.log10(sl / sr2)).toFixed(1)}dB peak=${db(p).toFixed(1)} centroid=${sp.centroid} Hz\n      ${sp.bands}\n      clicks: ${ck.length}${ck.length ? ' ' + ck.slice(0, 8).join(' ') : ''}`);
}
