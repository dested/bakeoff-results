// Dev page for the audio engine: a button per sound, crowd / burst / music / mix controls,
// plus an offline-render test harness (window.__audioTest) used by headless verification scripts.
import { AudioEngine, type SfxName, type CrowdBurstKind, type MusicTrack } from '../src/audio/audio';

const SFX: SfxName[] = ['bounce', 'bounceLoose', 'swish', 'rim', 'rimHard', 'backboard', 'dunkSlam', 'netRustle', 'squeak', 'jump', 'land', 'pass', 'catch', 'steal', 'shove', 'fall', 'block', 'buzzer', 'shotClockBeep', 'whistle', 'fireIgnite', 'fireShot', 'turbo', 'flash', 'airhorn', 'organ', 'menuMove', 'menuSelect', 'menuBack', 'scoreTick', 'whoosh', 'stinger'];
const BURSTS: CrowdBurstKind[] = ['cheer', 'roar', 'ooh', 'aww', 'gasp', 'boo', 'clap', 'chant'];
const TRACKS: MusicTrack[] = ['menu', 'intro', 'break', 'final'];

const $ = (id: string) => document.getElementById(id)!;
const status = $('status');

// long-task observer: how much main-thread blocking happens while loading
let longTasks = 0, longTaskMs = 0;
const longList: Array<[number, number]> = [];
try {
  new PerformanceObserver(list => { for (const e of list.getEntries()) { longTasks++; longTaskMs += e.duration; longList.push([Math.round(e.startTime), Math.round(e.duration)]); } }).observe({ type: 'longtask', buffered: true });
} catch { /* unsupported */ }

const t0 = performance.now();
const engine = new AudioEngine();
const tCtor = performance.now() - t0;
let initMs = 0;
const initP = engine.init();
const tInitSync = performance.now() - t0 - tCtor;
initP.then(() => {
  initMs = performance.now() - t0;
  refresh();
});
(window as unknown as { engine: AudioEngine }).engine = engine;

function refresh() {
  status.textContent = `context: ${engine.ctx.state} @ ${engine.ctx.sampleRate} Hz · ` +
    (initMs ? `ready in ${initMs.toFixed(0)} ms (long tasks: ${longTasks}, ${longTaskMs.toFixed(0)} ms)` : 'rendering sounds…') +
    (engine.unlocked ? '' : ' · click anywhere to enable audio');
}
setInterval(refresh, 500);

function btn(parent: HTMLElement, label: string, fn: (b: HTMLButtonElement) => void) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => fn(b);
  parent.appendChild(b);
  return b;
}
function slider(parent: HTMLElement, label: string, min: number, max: number, step: number, val: number, fn: (v: number) => void) {
  const l = document.createElement('label');
  l.textContent = label;
  const i = document.createElement('input');
  i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(val);
  const o = document.createElement('output');
  o.textContent = String(val);
  i.oninput = () => { o.textContent = i.value; fn(+i.value); };
  l.append(i, o);
  parent.appendChild(l);
  return i;
}

const opt = { vol: 1, pan: 0, rate: 1, delay: 0 };
const optEl = $('opts');
slider(optEl, 'vol', 0, 1.5, 0.05, 1, v => (opt.vol = v));
slider(optEl, 'pan', -1, 1, 0.1, 0, v => (opt.pan = v));
slider(optEl, 'rate', 0.5, 2, 0.05, 1, v => (opt.rate = v));
slider(optEl, 'delay', 0, 1, 0.05, 0, v => (opt.delay = v));

const sfxEl = $('sfx');
for (const n of SFX) btn(sfxEl, n, () => engine.play(n, { ...opt }));
btn(sfxEl, '▶ dribble ×8', () => { for (let i = 0; i < 8; i++) engine.play('bounce', { vol: 0.6 + Math.random() * 0.4, delay: i * 0.42 }); });
btn(sfxEl, '▶ dunk sequence', () => {
  engine.play('jump'); engine.play('dunkSlam', { delay: 0.55 }); engine.play('netRustle', { delay: 0.6 });
  engine.crowdBurst('gasp', 0.6);
  setTimeout(() => engine.crowdBurst('roar', 1), 600);
  engine.play('land', { delay: 1.3 });
});
btn(sfxEl, '▶ stress 60/s', () => {
  const names: SfxName[] = ['bounce', 'squeak', 'pass', 'catch', 'land', 'flash'];
  for (let i = 0; i < 120; i++) engine.play(names[i % names.length], { delay: i / 60, pan: Math.random() * 2 - 1, vol: Math.random() });
});

const crowdEl = $('crowd');
slider(crowdEl, 'crowd level', 0, 1, 0.01, 0.25, v => engine.setCrowd(v));
let burstI = 0.8;
slider(crowdEl, 'burst intensity', 0, 1, 0.05, 0.8, v => (burstI = v));
btn(crowdEl, 'fire', b => { b.classList.toggle('on'); engine.setFire(b.classList.contains('on')); });
slider(crowdEl, 'squeak density', 0, 1, 0.05, 0, v => engine.setSqueakDensity(v));
const burstEl = $('bursts');
for (const k of BURSTS) btn(burstEl, k, () => engine.crowdBurst(k, burstI));

const musEl = $('music');
for (const t of TRACKS) btn(musEl, t, () => engine.music(t));
btn(musEl, 'stop (fade)', () => engine.music(null));

const mixEl = $('mix');
slider(mixEl, 'master', 0, 1, 0.01, 1, v => engine.setMasterVolume(v));
btn(mixEl, 'duck 2s', () => engine.duck(2));
btn(mixEl, 'pause', b => { b.classList.toggle('on'); engine.setPaused(b.classList.contains('on')); });
engine.setCrowd(0.25);

// ------------------------------------------------------------------ offline test harness

interface Action { at: number; fn: 'play' | 'crowd' | 'burst' | 'music' | 'fire' | 'duck' | 'squeaks' | 'volumes'; args: unknown[] }

function wavB64(buf: AudioBuffer): string {
  const nc = buf.numberOfChannels, n = buf.length;
  const out = new DataView(new ArrayBuffer(44 + n * nc * 4));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * nc * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 3, true); out.setUint16(22, nc, true); out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * nc * 4, true); out.setUint16(32, nc * 4, true); out.setUint16(34, 32, true);
  w(36, 'data'); out.setUint32(40, n * nc * 4, true);
  const ch = Array.from({ length: nc }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { out.setFloat32(o, ch[c][i], true); o += 4; }
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function renderTimeline(dur: number, actions: Action[], sr = 48000): Promise<{ wav: string; initMs: number }> {
  const off = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
  const eng = new AudioEngine({ context: off });
  const ti = performance.now();
  await eng.init();
  const initMs = performance.now() - ti;
  const q = (t: number) => Math.round(t * sr / 128) * 128 / sr;
  const byTime = new Map<number, Action[]>();
  for (const a of actions) { const t = q(a.at); if (!byTime.has(t)) byTime.set(t, []); byTime.get(t)!.push(a); }
  for (let t = 0; t < dur; t += 0.2) { const k = q(t); if (!byTime.has(k)) byTime.set(k, []); }
  const run = (a: Action) => {
    const A = a.args as never[];
    switch (a.fn) {
      case 'play': eng.play(A[0], A[1]); break;
      case 'crowd': eng.setCrowd(A[0]); break;
      case 'burst': eng.crowdBurst(A[0], A[1]); break;
      case 'music': eng.music(A[0], A[1]); break;
      case 'fire': eng.setFire(A[0]); break;
      case 'duck': eng.duck(A[0]); break;
      case 'squeaks': eng.setSqueakDensity(A[0]); break;
      case 'volumes': eng.setVolumes(A[0]); break;
    }
  };
  for (const [t, list] of byTime) {
    if (t >= dur) continue;
    off.suspend(t).then(() => {
      for (const a of list) run(a);
      eng.pumpMusic(t + 0.5);
      void off.resume();
    });
  }
  const buf = await off.startRendering();
  return { wav: wavB64(buf), initMs };
}

(window as unknown as { __audioTest: unknown }).__audioTest = {
  renderTimeline,
  timing: () => ({ initMs, t0: Math.round(t0), tCtor, tInitSync, longTasks, longTaskMs, longList, load: engine.loadStats, state: engine.ctx.state, sr: engine.ctx.sampleRate }),
};
