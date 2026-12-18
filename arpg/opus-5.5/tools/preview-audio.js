// Audio preview page + test hooks (window.__audioTest) used by the headless checks.
// Build: npx esbuild tools/preview-audio.js --bundle --format=esm --outfile=/tmp/audio-preview/app.js
import { audio } from '../client/audio.js';
import { Engine } from '../client/audio/engine.js';
import * as SYN from '../client/audio/synth.js';
import { SFX_NAMES } from '../client/audio/sfx.js';
import { TRACK_NAMES } from '../client/audio/music.js';
import { BED_NAMES } from '../client/audio/ambience.js';

const GROUPS = {
  UI: ['ui_click', 'ui_open', 'ui_close', 'error', 'equip', 'pickup_item', 'pickup_gold', 'gold_sell', 'trade_done', 'chat', 'party_join', 'levelup', 'death', 'potion', 'waypoint', 'revive', 'quest'],
  Loot: ['drop_0', 'drop_1', 'drop_2', 'drop_3', 'drop_4'],
  Combat: ['swing', 'hit_flesh', 'hit_metal', 'hit_fire', 'hit_frost', 'hit_poison', 'hit_gloom', 'crit', 'block', 'player_hurt', 'footstep'],
  Warden: ['strike', 'bash', 'leap', 'leap_land', 'warcry', 'whirl', 'quake'],
  Stalker: ['shot', 'multi', 'roll', 'trap', 'trap_trigger', 'pierce', 'rain'],
  Lampwright: ['ember', 'flare', 'mend', 'blink', 'pillar', 'sentinel'],
  Monsters: ['husk_aggro', 'husk_die', 'crow_caw', 'strawman_laugh', 'harvester_sweep', 'bloater_pop', 'wisp_whisper', 'hag_cackle', 'hex', 'lurker_burrow', 'lurker_emerge', 'imp_screech', 'firebolt', 'golem_charge', 'golem_smash', 'knight_clang', 'cocoon_pulse', 'moth_flutter', 'monster_die', 'telegraph'],
  Boss: ['boss_screech', 'boss_phase', 'boss_eclipse', 'boss_die', 'brazier_light'],
};

audio.init();
if (!/nomusic/.test(location.search)) audio.music('title');

const $ = (id) => document.getElementById(id);
const btn = (parent, label, fn) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = fn;
  parent.appendChild(b);
  return b;
};
const slider = (parent, label, val, fn) => {
  const l = document.createElement('label');
  l.textContent = label;
  const i = document.createElement('input');
  i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.01; i.value = val;
  i.oninput = () => fn(+i.value);
  l.appendChild(i);
  parent.appendChild(l);
};

// mix controls
let px = 0;
slider($('mix'), 'master', 1, (v) => audio.setMaster(v));
slider($('mix'), 'music', 1, (v) => audio.setMusicVolume(v));
slider($('mix'), 'sfx', 1, (v) => audio.setSfxVolume(v));
slider($('mix'), 'low health', 0, (v) => audio.setLowHealth(v));
slider($('mix'), 'sfx x (-30..30)', 0.5, (v) => { px = (v - 0.5) * 60; });
let muted = false;
btn($('mix'), 'mute', (e) => { muted = !muted; audio.setMuted(muted); e.target.classList.toggle('on', muted); });

const musicBtns = {};
for (const t of [...TRACK_NAMES, 'none']) {
  musicBtns[t] = btn($('music'), t, () => { audio.music(t); for (const k in musicBtns) musicBtns[k].classList.toggle('on', k === t); });
}
const ambBtns = {};
for (const t of [...BED_NAMES, 'none']) {
  ambBtns[t] = btn($('amb'), t, () => { audio.ambience(t); for (const k in ambBtns) ambBtns[k].classList.toggle('on', k === t); });
}
btn($('tests'), '40× hit_flesh in one frame', () => { for (let i = 0; i < 40; i++) audio.play('hit_flesh', { x: px, y: 0 }); });
btn($('tests'), 'pan sweep', () => { for (let i = 0; i < 9; i++) setTimeout(() => audio.play('ui_click', { x: -24 + i * 6, y: 0 }), i * 200); });
btn($('tests'), 'distance sweep', () => { for (let i = 0; i < 8; i++) setTimeout(() => audio.play('hit_metal', { x: 0, y: i * 4 }), i * 300); });
btn($('tests'), 'battle chaos', () => {
  const pool = ['swing', 'hit_flesh', 'hit_metal', 'crit', 'monster_die', 'husk_aggro', 'ember', 'hit_fire', 'shot', 'block'];
  for (let i = 0; i < 60; i++) setTimeout(() => audio.play(pool[i % pool.length], { x: Math.random() * 20 - 10, y: Math.random() * 20 - 10 }), i * 50);
});

const known = new Set(Object.values(GROUPS).flat());
const extra = SFX_NAMES.filter((n) => !known.has(n));
if (extra.length) GROUPS.Other = extra;
for (const [g, names] of Object.entries(GROUPS)) {
  const h = document.createElement('h2');
  h.textContent = g;
  $('sfx').appendChild(h);
  const row = document.createElement('div');
  row.className = 'row';
  $('sfx').appendChild(row);
  for (const n of names) btn(row, n, () => audio.play(n, px ? { x: px, y: 0 } : {}));
}

setInterval(() => {
  const e = audio.engine;
  $('status').textContent = e
    ? `ctx: ${audio.ctx.state}  unlocked: ${audio.unlocked}  t=${audio.ctx.currentTime.toFixed(1)}s  music: ${e.musicName}  amb: ${e.bedName}  ` +
      `voices: ${e.activeVoices()}  notes: ${e.activeNotes()}  nodes created: ${e.stats.nodes}  merged: ${e.stats.merged}  stolen: ${e.stats.stolen}`
    : 'no audio';
}, 250);

// ------------------------------------------------------------------ offline test hooks
function analyse(buf) {
  const sr = buf.sampleRate;
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const n = L.length;
  let peak = 0, nan = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(L[i]), b = Math.abs(R[i]);
    if (Number.isNaN(a) || Number.isNaN(b)) nan++;
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  // windowed RMS (50 ms)
  const W = Math.floor(sr * 0.05);
  let maxRms = 0, lastLoud = 0, firstLoud = -1, sumSq = 0, cnt = 0;
  for (let s = 0; s + W <= n; s += W) {
    let e = 0;
    for (let i = s; i < s + W; i++) e += (L[i] * L[i] + R[i] * R[i]) * 0.5;
    const rms = Math.sqrt(e / W);
    if (rms > maxRms) maxRms = rms;
    if (rms > 0.001) { lastLoud = (s + W) / sr; if (firstLoud < 0) firstLoud = s / sr; sumSq += e; cnt += W; }
  }
  // spectral centroid via naive DFT-free method: zero-crossing + energy-weighted FFT on a few frames
  const N = 2048;
  let cNum = 0, cDen = 0;
  const bandE = [0, 0, 0, 0, 0]; // <120, 120-500, 500-2k, 2k-8k, >8k
  const edges = [120, 500, 2000, 8000];
  const re = new Float32Array(N), im = new Float32Array(N);
  const frames = Math.min(24, Math.floor(n / N));
  for (let f = 0; f < frames; f++) {
    const off = Math.floor((f / frames) * (n - N));
    for (let i = 0; i < N; i++) { re[i] = (L[off + i] + R[off + i]) * 0.5 * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const m = re[k] * re[k] + im[k] * im[k];
      const hz = k * sr / N;
      cNum += m * hz;
      cDen += m;
      let b = 0; while (b < 4 && hz >= edges[b]) b++;
      bandE[b] += m;
    }
  }
  // stereo balance
  let el = 0, er = 0;
  for (let i = 0; i < n; i += 4) { el += L[i] * L[i]; er += R[i] * R[i]; }
  return {
    peak, peakDb: 20 * Math.log10(peak || 1e-9), maxRmsDb: 20 * Math.log10(maxRms || 1e-9),
    rmsDb: 10 * Math.log10((sumSq / (cnt || 1)) || 1e-18), dur: lastLoud, start: firstLoud,
    centroid: cDen ? cNum / cDen : 0, nan, bands: bandE.map((e) => Math.round(10 * Math.log10((e || 1e-12) / (cDen || 1e-12)))), balanceDb: 10 * Math.log10((er || 1e-12) / (el || 1e-12)),
  };
}

function fft(re, im) {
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
      for (let j = 0; j < len / 2; j++) {
        const ar = re[i + j], ai = im[i + j];
        const br = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci;
        const bi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ar + br; im[i + j] = ai + bi;
        re[i + j + len / 2] = ar - br; im[i + j + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

function wavB64(buf) {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true);
  out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data');
  out.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { out.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 32767, true); o += 2; }
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function renderSfx(name, { seconds = 6, limiter = false, wav = true, opts = {} } = {}) {
  const sr = 48000;
  const ctx = new OfflineAudioContext(2, Math.floor(sr * seconds), sr);
  const eng = new Engine(ctx, { offline: true, limiter });
  const t0 = performance.now();
  const names = Array.isArray(name) ? name : [name];
  for (const nm of names) eng.play(nm, { at: 0.02, pitch: 1, ...opts });
  const nodes = eng.stats.nodes;
  const buf = await ctx.startRendering();
  return { name: names.join('+'), nodes, ms: performance.now() - t0, ...analyse(buf), wav: wav ? wavB64(buf) : null };
}

async function renderMusic(track, { seconds = 40, amb = null, low = 0, limiter = true, wav = true } = {}) {
  const sr = 48000;
  const ctx = new OfflineAudioContext(2, Math.floor(sr * seconds), sr);
  const eng = new Engine(ctx, { offline: true, limiter });
  if (track) eng.music(track, 0);
  if (amb) eng.ambience(amb, 0);
  if (low) eng.setLowHealth(low);
  const samples = [];
  const dt = 0.5;
  eng.tick(0.3);
  for (let t = dt; t < seconds - 0.01; t += dt) {
    ctx.suspend(t).then(() => {
      eng.tick(ctx.currentTime + 0.6);
      samples.push({ t: +ctx.currentTime.toFixed(2), notes: eng.activeNotes(), nodes: eng.stats.nodes });
      ctx.resume();
    });
  }
  const t0 = performance.now();
  const buf = await ctx.startRendering();
  const a = analyse(buf);
  // per-10s loudness to detect level drift
  const seg = [];
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const S = sr * 10;
  for (let s = 0; s + S <= L.length; s += S) {
    let e = 0;
    for (let i = s; i < s + S; i++) e += (L[i] * L[i] + R[i] * R[i]) * 0.5;
    seg.push(+(10 * Math.log10(e / S + 1e-18)).toFixed(1));
  }
  return { track, amb, ms: performance.now() - t0, ...a, seg, samples, wav: wav ? wavB64(buf) : null };
}

/** Full-chain mix render (limiter on): music + ambience + a stream of sfx. events: [[t, name, opts], ...] */
async function renderMix({ seconds = 20, track = null, amb = null, low = 0, events = [], wav = true } = {}) {
  const sr = 48000;
  const ctx = new OfflineAudioContext(2, Math.floor(sr * seconds), sr);
  const eng = new Engine(ctx, { offline: true, limiter: true });
  if (track) eng.music(track, 0);
  if (amb) eng.ambience(amb, 0);
  if (low) eng.setLowHealth(low);
  eng.tick(0.4);
  const ev = events.slice().sort((a, b) => a[0] - b[0]);
  let k = 0;
  const fire = (until) => { while (k < ev.length && ev[k][0] < until) { const [t, n, o] = ev[k++]; eng.play(n, { ...(o || {}), at: Math.max(t, ctx.currentTime) }); } };
  fire(0.25);
  for (let t = 0.25; t < seconds - 0.01; t += 0.25) {
    ctx.suspend(t).then(() => { eng.tick(ctx.currentTime + 0.4); fire(ctx.currentTime + 0.25); ctx.resume(); });
  }
  const buf = await ctx.startRendering();
  return { ...analyse(buf), wav: wav ? wavB64(buf) : null, stats: { ...eng.stats } };
}

window.__audioTest = {
  renderMix,
  SFX_NAMES, TRACK_NAMES, BED_NAMES, renderSfx, renderMusic, audio, Engine, SYN,
  live: () => {
    const e = audio.engine;
    return e ? { state: audio.ctx.state, unlocked: audio.unlocked, t: audio.ctx.currentTime, voices: e.activeVoices(), notes: e.activeNotes(), nodes: e.stats.nodes, merged: e.stats.merged, stolen: e.stats.stolen, sfx: e.stats.sfx, music: e.musicName, amb: e.bedName } : null;
  },
};
