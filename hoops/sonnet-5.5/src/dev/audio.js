// Audition page for the audio module: buttons for every sfx / announcer line / music track / crowd reaction / loop,
// volume sliders, a live level meter + spectrum, a scripted fake-match scenario, and headless offline-render hooks
// (window.__render / window.__calibrate) used by src/audio/tools/render.mjs.
import { createAudio, SFX_NAMES, LINE_KEYS, TRACK_NAMES, CROWD_KINDS, LOOP_NAMES } from '../audio/index.js';
import { createNoiseBank } from '../audio/core/noise.js';
import { createSfx } from '../audio/sfx/index.js';
import { TARGET_DB, DEFAULT_TARGET_DB } from '../audio/sfx/levels.js';
import { LINE_TEXT, renderLineSamples } from '../audio/voice/index.js';
import { drums, synths } from '../audio/music/instruments.js';

const t0Create = performance.now();
const audio = createAudio();
window.__createMs = performance.now() - t0Create;   // synchronous cost of createAudio() (must stay < 50 ms)
window.__createAudio = createAudio;
window.audio = audio;

// ---- DOM ------------------------------------------------------------------------------------------------------------------
const css = `
:root { color-scheme: dark; }
#adev { position: fixed; inset: 0; overflow: auto; background: #0d0f14; color: #dfe6f2; font: 13px/1.35 ui-monospace, Menlo, Consolas, monospace; padding: 12px 16px 40px; z-index: 5; pointer-events: auto; }
#adev h1 { font-size: 16px; margin: 0 0 6px; color: #ffd24a; letter-spacing: 1px; }
#adev h2 { font-size: 12px; margin: 16px 0 6px; color: #7fd4ff; text-transform: uppercase; letter-spacing: 1.5px; border-bottom: 1px solid #263044; padding-bottom: 3px; }
#adev button { background: #1b2434; color: #e8eefc; border: 1px solid #36445f; border-radius: 4px; padding: 4px 9px; margin: 2px; font: inherit; cursor: pointer; }
#adev button:hover { background: #2b3b59; }
#adev button.on { background: #b3401f; border-color: #ff8a1f; }
#adev .row { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; }
#adev label { display: inline-flex; align-items: center; gap: 6px; margin-right: 10px; }
#adev input[type=range] { width: 120px; }
#adev canvas { background: #06080c; border: 1px solid #263044; border-radius: 4px; }
#adev .st { color: #8fa; } #adev .bad { color: #f77; }
#adev .small { color: #8a96ad; font-size: 11px; }
`;
const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
const root = document.createElement('div'); root.id = 'adev'; document.body.appendChild(root);
const el = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) e.append(k); return e; };
const section = (title) => { const h = el('h2', { textContent: title }); const box = el('div', { className: 'row' }); root.append(h, box); return box; };
const button = (label, fn, box) => { const b = el('button', { textContent: label }); b.onclick = fn; box.append(b); return b; };
const slider = (label, min, max, val, step, fn, box) => {
  const out = el('span', { textContent: String(val) });
  const input = el('input', { type: 'range', min, max, step, value: val });
  input.oninput = () => { out.textContent = (+input.value).toFixed(2); fn(+input.value); };
  box.append(el('label', {}, [label, input, out]));
  return input;
};

root.append(el('h1', { textContent: 'RIM RIOT - audio audition' }));
const status = el('div', { className: 'row' });
root.append(status);
const stText = el('span'); status.append(stText);
button('unlock()', () => audio.unlock(), status);
const meter = el('canvas', { width: 520, height: 90 });
root.append(meter);
const mctx = meter.getContext('2d');

// ---- parameters used by every trigger button
const P = { vol: 1, pitch: 1, pan: 0 };
let box = section('Trigger parameters');
slider('vol', 0, 1.5, 1, 0.05, (v) => (P.vol = v), box);
slider('pitch', 0.5, 2, 1, 0.01, (v) => (P.pitch = v), box);
slider('pan', -1, 1, 0, 0.1, (v) => (P.pan = v), box);

box = section('Volumes');
for (const k of ['master', 'music', 'sfx', 'crowd', 'voice']) slider(k, 0, 1.2, audio.volumes[k], 0.01, (v) => audio.setVolumes({ [k]: v }), box);

box = section('SFX (' + SFX_NAMES.length + ')');
for (const n of SFX_NAMES) button(n, () => audio.sfx(n, { ...P, force: true }), box);

box = section('Announcer (' + LINE_KEYS.length + ')');
for (const k of LINE_KEYS) button(`${k}: ${LINE_TEXT[k] || ''}`, () => audio.say(k, { vol: P.vol, pitch: P.pitch, interrupt: true }), box);

box = section('Music');
for (const t of TRACK_NAMES) button(t, () => audio.music.start(t), box);
button('stop', () => audio.music.stop(1), box);
slider('intensity', 0, 1, 0.5, 0.01, (v) => audio.music.setIntensity(v), box);

box = section('Crowd');
slider('level', 0, 1, 0.2, 0.01, (v) => audio.crowd.setLevel(v), box);
for (const k of CROWD_KINDS) button(k, () => audio.crowd.react(k, P.vol), box);

box = section('Loops');
for (const n of LOOP_NAMES) {
  const b = button(n, () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); audio.loop(n, on, { vol: P.vol, rate: n === 'tick' ? 2 : 1 }); }, box);
}

// ---- scripted fake match: exercises the public API like the game will -------------------------------------------------------
const scenario = [
  [0.0, 'music', 'menu'], [0.5, 'crowd.level', 0.15], [2.0, 'sfx', 'uiok'], [3.0, 'music', 'game'], [3.2, 'say', 'tipoff'], [3.4, 'sfx', 'whistle'],
  [4.3, 'sfx', 'tip'], [5.0, 'sfx', 'dribble'], [5.4, 'sfx', 'dribble'], [5.8, 'sfx', 'squeak'], [6.0, 'sfx', 'pass'], [6.3, 'sfx', 'catch'],
  [7.0, 'sfx', 'jump'], [7.6, 'sfx', 'tick'], [8.0, 'sfx', 'perfect'], [8.4, 'sfx', 'swish'], [8.5, 'crowd', 'cheer'], [8.6, 'sfx', 'coin'],
  [9.5, 'say', 'swish'], [10.5, 'sfx', 'bounce'], [11, 'crowd.level', 0.5], [12, 'sfx', 'lob'], [12.6, 'sfx', 'dunk'], [12.7, 'crowd', 'roar'],
  [13.4, 'say', 'dunk2'], [14.5, 'sfx', 'cheerStab'], [16, 'sfx', 'rim'], [16.2, 'sfx', 'rim'], [16.4, 'sfx', 'board'], [16.5, 'crowd', 'groan'],
  [17, 'sfx', 'rebound'], [18, 'sfx', 'shove'], [18.3, 'sfx', 'body'], [18.6, 'say', 'shove'], [19.5, 'sfx', 'fireOn'], [19.6, 'loop', 'fireLoop'],
  [19.8, 'music', 'fire'], [20, 'music.intensity', 0.9], [20.2, 'say', 'fire3'], [21.5, 'sfx', 'swishFire'], [21.7, 'crowd', 'roar'],
  [23, 'sfx', 'dunkBig'], [23.2, 'sfx', 'shatter'], [23.6, 'say', 'dunk4'], [26, 'sfx', 'fireOut'], [26.0, 'loopoff', 'fireLoop'], [26.1, 'say', 'fireOut'],
  [27, 'music', 'game'], [28, 'sfx', 'shotclock'], [29.5, 'sfx', 'beep'], [30, 'sfx', 'beep'], [30.5, 'sfx', 'buzzer'], [31.5, 'say', 'q2end'],
  [32, 'music', 'break'], [36, 'say', 'final'], [37, 'music', 'final'], [37.2, 'sfx', 'buzzerBeater'],
];
let scenarioTimers = [];
function playScenario() {
  for (const t of scenarioTimers) clearTimeout(t);
  scenarioTimers = scenario.map(([t, kind, a, b]) => setTimeout(() => {
    if (kind === 'sfx') audio.sfx(a, { force: true });
    else if (kind === 'say') audio.say(a, { interrupt: true });
    else if (kind === 'crowd') audio.crowd.react(a);
    else if (kind === 'crowd.level') audio.crowd.setLevel(a);
    else if (kind === 'music') audio.music.start(a);
    else if (kind === 'music.intensity') audio.music.setIntensity(a);
    else if (kind === 'loop') audio.loop(a, true);
    else if (kind === 'loopoff') audio.loop(a, false);
  }, t * 1000));
}
box = section('Scenario');
button('play fake match (40 s)', playScenario, box);
button('stop all', () => { scenarioTimers.forEach(clearTimeout); audio.music.stop(0.3); for (const n of LOOP_NAMES) audio.loop(n, false); audio.crowd.setLevel(0.1); }, box);

// ---- meter -----------------------------------------------------------------------------------------------------------------
let analyser = null, fft = null, wave = null;
if (audio.ctx && !audio.ctx.isOffline) {
  analyser = audio.ctx.createAnalyser();
  analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.7;
  audio.master.connect(analyser);
  fft = new Uint8Array(analyser.frequencyBinCount); wave = new Float32Array(analyser.fftSize);
}
let peakHold = 0, lastT = performance.now();
function frame() {
  if (window.__noFrame) { requestAnimationFrame(frame); return; }
  const now = performance.now(), dt = (now - lastT) / 1000; lastT = now;
  audio.update(dt);
  stText.innerHTML = audio.ctx ? `ctx <span class="${audio.running ? 'st' : 'bad'}">${audio.ctx.state}</span> ${audio.ctx.sampleRate} Hz  running=${audio.running}  music=${audio.music.current}  speaking=${audio.isSpeaking}` : 'no WebAudio';
  if (analyser) {
    analyser.getByteFrequencyData(fft); analyser.getFloatTimeDomainData(wave);
    let pk = 0; for (let i = 0; i < wave.length; i++) pk = Math.max(pk, Math.abs(wave[i]));
    peakHold = Math.max(pk, peakHold - dt * 0.5);
    mctx.clearRect(0, 0, meter.width, meter.height);
    const bins = 130;
    for (let i = 0; i < bins; i++) {
      const v = fft[Math.floor(Math.pow(i / bins, 2.0) * 700)] / 255;
      mctx.fillStyle = `hsl(${200 - v * 160},90%,${30 + v * 35}%)`;
      mctx.fillRect(i * 3, meter.height - v * meter.height, 2, v * meter.height);
    }
    mctx.fillStyle = peakHold > 0.97 ? '#f33' : '#6f6'; mctx.fillRect(400, 0, peakHold * 110, 8);
    mctx.fillStyle = '#9ab'; mctx.fillText('peak ' + (20 * Math.log10(peakHold + 1e-6)).toFixed(1) + ' dBFS', 400, 22);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- headless offline rendering ----------------------------------------------------------------------------------------------
function toWavBase64(chans, sr) {
  const n = chans[0].length, nc = chans.length;
  const buf = new ArrayBuffer(44 + n * nc * 2), dv = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * nc * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
  dv.setUint16(22, nc, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true);
  w(36, 'data'); dv.setUint32(40, n * nc * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = Math.max(-1, Math.min(1, chans[c][i])); dv.setInt16(o, s < 0 ? s * 32768 : s * 32767, true); o += 2; }
  const bytes = new Uint8Array(buf);
  let bin = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}
const peakOf = (chans) => { let p = 0; for (const c of chans) for (let i = 0; i < c.length; i++) p = Math.max(p, Math.abs(c[i])); return p; };

/**
 * Renders a scripted scene through the *real* public API into an OfflineAudioContext.
 * spec: { seconds, sampleRate=44100, tickEvery=0.05, volumes?, script:[[t, 'sfx'|'say'|'crowd'|'level'|'music'|'intensity'|'loop'|'loopoff'|'stopmusic', arg, opts]] }
 * Returns { wav (base64, stereo 16-bit), peak, rms }.
 */
window.__render = async (spec) => {
  const sr = spec.sampleRate || 44100, secs = spec.seconds;
  const off = new OfflineAudioContext(2, Math.ceil(sr * secs), sr);
  window.__solo(spec.solo || null);
  if (spec.seed) { // reproducible renders (same random sfx/crowd variation in every stem)
    let a = spec.seed >>> 0;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const a = createAudio({ ctx: off });
  if (spec.volumes) a.setVolumes(spec.volumes);
  const events = (spec.script || []).slice().sort((x, y) => x[0] - y[0]);
  const step = spec.tickEvery || 0.05;
  const times = new Set();
  for (let t = step; t < secs; t += step) times.add(Math.round(t / step) * step);
  const run = (t, ev) => {
    const [, kind, arg, o] = ev;
    if (kind === 'sfx') a.sfx(arg, { ...(o || {}), force: true });
    else if (kind === 'say') a.say(arg, o);
    else if (kind === 'crowd') a.crowd.react(arg, o?.intensity ?? 1);
    else if (kind === 'level') a.crowd.setLevel(arg);
    else if (kind === 'music') a.music.start(arg, o);
    else if (kind === 'intensity') a.music.setIntensity(arg);
    else if (kind === 'stopmusic') a.music.stop(arg ?? 1);
    else if (kind === 'loop') a.loop(arg, true, o);
    else if (kind === 'loopoff') a.loop(arg, false);
  };
  // events that fall on t=0 run immediately; others via suspend points quantised to render quanta
  let ei = 0;
  while (ei < events.length && events[ei][0] <= 0) run(0, events[ei++]);
  const sched = [];
  for (const t of [...times].sort((x, y) => x - y)) sched.push(t);
  const q = 128 / sr;
  for (const t of sched) {
    off.suspend(Math.max(q, Math.floor(t / q) * q)).then(() => {
      while (ei < events.length && events[ei][0] <= t + 1e-9) run(t, events[ei++]);
      a.update(step);
      off.resume();
    }).catch(() => {});
  }
  const buf = await off.startRendering();
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  let sum = 0; for (const c of ch) for (let i = 0; i < c.length; i++) sum += c[i] * c[i];
  return { wav: spec.noWav ? null : toWavBase64(ch, sr), peak: peakOf(ch), rms: Math.sqrt(sum / (ch[0].length * 2)), sr };
};

/** Renders one recipe straight from the builder (no mixer, no master chain) `n` times and returns peak stats (for calibration). */
window.__calibrate = async (name, n = 8, secs = 3) => {
  const sr = 44100;
  const peaks = [];
  let wav = null;
  for (let i = 0; i < n; i++) {
    const off = new OfflineAudioContext(1, Math.ceil(sr * secs), sr);
    const sfx = createSfx({ ctx: off, noise: createNoiseBank(off), running: true });
    sfx.build(name, off.destination, 0.01, { vol: 1, pitch: 1, pan: 0 });
    const b = await off.startRendering();
    const d = b.getChannelData(0);
    peaks.push(peakOf([d]));
    if (i === 0) wav = toWavBase64([d], sr);
  }
  return { name, peaks, wav };
};

/** Renders voice line samples (pure JS) so they can be inspected without the browser mixer. */
window.__voice = (key) => { const r = renderLineSamples(key); return { sr: r.sr, wav: toWavBase64([r.samples], r.sr) }; };
/** Main-thread cost of rendering every announcer line (ms). */
window.__voiceTiming = () => { const t0 = performance.now(); const per = {}; for (const k of LINE_KEYS) { const t = performance.now(); renderLineSamples(k); per[k] = +(performance.now() - t).toFixed(1); } return { total: +(performance.now() - t0).toFixed(0), per }; };
/** Dev: only let the named music instruments sound (null = all). Used to measure the instrument balance of a track. */
const instSolo = { set: null };
for (const [group, name] of [[drums, 'drum'], [synths, 'synth']]) {
  for (const k of Object.keys(group)) {
    const fn = group[k];
    group[k] = (...a) => { if (!instSolo.set || instSolo.set.has(k)) return fn(...a); };
  }
}
window.__solo = (list) => { instSolo.set = list ? new Set(list) : null; };
window.__levels = { TARGET_DB, DEFAULT_TARGET_DB };
window.__ready = true;
