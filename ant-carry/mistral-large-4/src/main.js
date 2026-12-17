import { createSim, W, LOAD, START, ANT, DT, scentAt } from './sim.js';

const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';
const hudOff = params.get('hud') === '0';
if (film) document.body.classList.add('film');
if (hudOff) document.body.classList.add('hud-off');

let seed = params.get('seed') !== null ? (parseInt(params.get('seed'), 10) >>> 0)
  : (film ? 8 : ((Math.random() * 0xffffffff) >>> 0));
let antCount = params.get('ants') ? Math.max(0, Math.min(400, +params.get('ants'))) : undefined;

let sim = createSim(seed, { ants: antCount });
let speed = params.get('speed') === 'max' ? 'max' : Math.max(0, parseFloat(params.get('speed') || '1') || 1);
let paused = false;
let showScent = true, showIntent = true, showForce = false, soundOn = !film ? true : true;

// ---------- canvas ----------
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
let VW = 1920, VH = 1080, scale = 1, ox = 0, oy = 0, dpr = 1;
let bgLayer = null, scentLayer = null;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  scale = Math.min(innerWidth / VW, innerHeight / VH);
  ox = (innerWidth - VW * scale) / 2;
  oy = (innerHeight - VH * scale) / 2;
  paintStatic();
}
function sx(x) { return (ox + x * scale) * dpr; }
function sy(y) { return (oy + y * scale) * dpr; }
function toWorld(mx, my) { return { x: (mx - ox) / scale, y: (my - oy) / scale }; }

function paintStatic() {
  bgLayer = document.createElement('canvas');
  bgLayer.width = canvas.width; bgLayer.height = canvas.height;
  const g = bgLayer.getContext('2d');
  g.fillStyle = '#0b0e13'; g.fillRect(0, 0, bgLayer.width, bgLayer.height);
  // floor tint + faint grid
  const grad = g.createRadialGradient(sx(VW * 0.55), sy(VH * 0.45), 100 * dpr, sx(VW * 0.55), sy(VH * 0.45), 1300 * dpr);
  grad.addColorStop(0, '#131926'); grad.addColorStop(1, '#0b0e13');
  g.fillStyle = grad; g.fillRect(0, 0, bgLayer.width, bgLayer.height);
  g.strokeStyle = 'rgba(120,140,180,0.05)'; g.lineWidth = 1;
  for (let x = 0; x <= VW; x += 120) { g.beginPath(); g.moveTo(sx(x), sy(0)); g.lineTo(sx(x), sy(VH)); g.stroke(); }
  for (let y = 0; y <= VH; y += 120) { g.beginPath(); g.moveTo(sx(0), sy(y)); g.lineTo(sx(VW), sy(y)); g.stroke(); }
  // walls
  for (const R of sim.walls) {
    const x0 = sx(R.x0), y0 = sy(R.y0), w = (R.x1 - R.x0) * scale * dpr, h = (R.y1 - R.y0) * scale * dpr;
    g.fillStyle = '#39415a'; g.fillRect(x0, y0, w, h);
    g.strokeStyle = '#5a6584'; g.lineWidth = 1.5 * dpr; g.strokeRect(x0, y0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(x0, y0, w, Math.max(1, 2 * scale * dpr));
  }
  // slit edge caps (highlight the slit mouths)
  for (const s of [W.slit1, W.slit2]) {
    g.fillStyle = '#8fa3c8';
    for (const ex of [s.x0, s.x1]) {
      g.beginPath(); g.arc(sx(ex), sy(s.y), 3.2 * scale * dpr, 0, 7); g.fill();
    }
  }
  // nest
  const ng = g.createRadialGradient(sx(W.nest.x), sy(W.nest.y), 4, sx(W.nest.x), sy(W.nest.y), W.nest.r * scale * dpr);
  ng.addColorStop(0, 'rgba(255,214,140,0.30)'); ng.addColorStop(0.75, 'rgba(255,190,110,0.10)'); ng.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = ng; g.beginPath(); g.arc(sx(W.nest.x), sy(W.nest.y), W.nest.r * scale * dpr, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,210,150,0.55)'; g.setLineDash([8 * dpr, 6 * dpr]); g.lineWidth = 2 * dpr;
  g.beginPath(); g.arc(sx(W.nest.x), sy(W.nest.y), W.nest.r * scale * dpr, 0, 7); g.stroke();
  g.setLineDash([]);
  g.fillStyle = 'rgba(255,226,170,0.9)'; g.font = `${13 * dpr}px ui-monospace, monospace`;
  g.textAlign = 'center'; g.fillText('NEST', sx(W.nest.x), sy(W.nest.y) + 4 * dpr);
  // start marker
  g.strokeStyle = 'rgba(160,180,220,0.25)'; g.lineWidth = 1.5 * dpr;
  g.beginPath(); g.arc(sx(START.x), sy(START.y), 90 * scale * dpr, 0, 7); g.stroke();

  // scent field layer (static, nest is fixed)
  scentLayer = document.createElement('canvas');
  const sw = 480, sh = 270;
  scentLayer.width = sw; scentLayer.height = sh;
  const sg = scentLayer.getContext('2d');
  const img = sg.createImageData(sw, sh);
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const s = scentAt((i + 0.5) / sw * VW, (j + 0.5) / sh * VH);
    const a = Math.pow(s, 1.6) * 150;
    const k = (j * sw + i) * 4;
    img.data[k] = 255; img.data[k + 1] = 196; img.data[k + 2] = 120; img.data[k + 3] = a;
  }
  sg.putImageData(img, 0, 0);
}

// ---------- audio (all synthesized) ----------
let AC = null, master = null, humGain = null, noiseSrc = null, evCursor = 0, audioOK = false, gestured = false;
function initAudio() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = soundOn ? 0.9 : 0;
    const comp = AC.createDynamicsCompressor();
    master.connect(comp); comp.connect(AC.destination);
    // room tone: looped brown noise, low-passed
    const len = 2 * AC.sampleRate;
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    noiseSrc = AC.createBufferSource(); noiseSrc.buffer = buf; noiseSrc.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    const ng = AC.createGain(); ng.gain.value = 0.05;
    noiseSrc.connect(lp); lp.connect(ng); ng.connect(master); noiseSrc.start();
    // load movement hum
    humGain = AC.createGain(); humGain.gain.value = 0;
    const o1 = AC.createOscillator(); o1.type = 'sine'; o1.frequency.value = 46;
    const o2 = AC.createOscillator(); o2.type = 'sine'; o2.frequency.value = 92.5;
    const hg = AC.createGain(); hg.gain.value = 0.5;
    o1.connect(hg); o2.connect(hg); hg.connect(humGain); humGain.connect(master);
    o1.start(); o2.start();
    audioOK = true;
  } catch (e) { audioOK = false; }
}
function tryResume() { if (AC && gestured && AC.state === 'suspended') AC.resume().catch(() => {}); }
function noteGesture() { gestured = true; initAudio(); tryResume(); }
function blip(freq, dur, gain, type = 'sine') {
  if (!audioOK || !soundOn) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = AC.createGain();
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function scurry() {
  if (!audioOK || !soundOn) return;
  const t = AC.currentTime;
  const len = 0.05 * AC.sampleRate;
  const buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.value = 2200 + Math.random() * 2600; bp.Q.value = 1.2;
  const g = AC.createGain(); g.gain.value = 0.05 + Math.random() * 0.07;
  src.connect(bp); bp.connect(g); g.connect(master); src.start(t);
}
let lastScurry = 0;
function drainEvents() {
  const evs = sim.events;
  const now = performance.now();
  for (; evCursor < evs.length; evCursor++) {
    const e = evs[evCursor];
    if (e.type === 'grip' || e.type === 'release') {
      if (now - lastScurry > 90) { scurry(); lastScurry = now; }
    } else if (e.type === 'slit') {
      blip(e.n === 1 ? 740 : 1108, 1.6, 0.14);
      blip((e.n === 1 ? 740 : 1108) * 1.5, 1.2, 0.08);
    }
  }
  if (sim.done && evCursor === evs.length && !sim.__chord) {
    sim.__chord = true;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => blip(f, 3.2, 0.09), i * 90));
  }
  const sp = Math.hypot(sim.load.vx, sim.load.vy);
  if (humGain) humGain.gain.setTargetAtTime(Math.min(0.09, sp / 140 * 0.09), AC.currentTime, 0.1);
}

// ---------- HUD ----------
const el = id => document.getElementById(id);
const hSeed = el('h-seed'), hTime = el('h-time'), hCarry = el('h-carry'), hTotal = el('h-total');
const hState = el('h-state'), d1 = el('d1'), d2 = el('d2'), inAnts = el('in-ants');
const hoverEl = el('hover');
hSeed.textContent = seed;
inAnts.value = sim.ants.length;
if (film) el('f-seed').textContent = seed;

function setSpeed(s) {
  speed = s;
  document.querySelectorAll('#speeds button').forEach(b =>
    b.classList.toggle('on', b.dataset.s === String(s)));
}
document.querySelectorAll('#speeds button').forEach(b =>
  b.addEventListener('click', () => setSpeed(b.dataset.s === 'max' ? 'max' : +b.dataset.s)));
setSpeed(params.get('speed') === 'max' ? 'max' : (parseFloat(params.get('speed')) || 1));

function newSeed() {
  seed = (Math.random() * 0xffffffff) >>> 0;
  sim = createSim(seed, { ants: antCount });
  evCursor = 0; sim.__chord = false;
  hSeed.textContent = seed; window.__sim = sim;
  if (film) el('f-seed').textContent = seed;
  const u = new URL(location.href); u.searchParams.set('seed', seed);
  history.replaceState(null, '', u);
}
el('b-seed').addEventListener('click', newSeed);
inAnts.addEventListener('change', () => {
  antCount = Math.max(0, Math.min(400, parseInt(inAnts.value, 10) || 0));
  sim.setAntCount(antCount);
});
for (const [id, fn] of [['t-scent', v => showScent = v], ['t-intent', v => showIntent = v],
  ['t-force', v => showForce = v], ['t-snd', v => { soundOn = v; if (master) master.gain.value = v ? 0.9 : 0; }]]) {
  const b = el(id);
  b.addEventListener('click', () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); fn(on); });
}

function updateHud() {
  hTime.textContent = sim.time.toFixed(1);
  let carry = 0;
  for (const a of sim.ants) if (a.state === 'carry') carry++;
  hCarry.textContent = carry; hTotal.textContent = sim.ants.length;
  d1.className = 'dot' + (sim.through >= 1 ? ' hit' : '');
  d2.className = 'dot' + (sim.through >= 2 ? ' hit2' : '');
  hState.textContent = sim.done ? (sim.gaveUp ? 'gave up (time cap)' : 'DELIVERED to nest ✓') :
    sim.through === 2 ? 'past slit 2 — homing…' : sim.through === 1 ? 'past slit 1 — middle chamber…' : 'pushing toward slit 1…';
  if (film) {
    const t = Math.floor(sim.time);
    el('f-time').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    el('f-dots').textContent = (sim.through >= 1 ? '●' : '○') + (sim.through >= 2 ? '●' : '○');
  }
}

// ---------- input ----------
let drag = null; // ant being dragged
let downAt = null, downAnt = null;
function pickAnt(mx, my) {
  const w = toWorld(mx, my);
  let best = null, bd = 14 / scale;
  for (const a of sim.ants) {
    const d = Math.hypot(a.x - w.x, a.y - w.y);
    if (d < bd + ANT.r) { bd = d; best = a; }
  }
  return best;
}
canvas.addEventListener('mousedown', e => {
  noteGesture();
  const a = pickAnt(e.clientX, e.clientY);
  downAt = { x: e.clientX, y: e.clientY }; downAnt = a;
  if (a) { drag = a; sim.detach(a); }
});
window.addEventListener('mousemove', e => {
  if (drag) {
    const w = toWorld(e.clientX, e.clientY);
    drag.x = Math.max(6, Math.min(VW - 6, w.x));
    drag.y = Math.max(6, Math.min(VH - 6, w.y));
    drag.vx = 0; drag.vy = 0;
  }
  // hover readout
  const a = drag || pickAnt(e.clientX, e.clientY);
  if (a && !hudOff) {
    hoverEl.style.display = 'block';
    hoverEl.style.left = (e.clientX + 14) + 'px';
    hoverEl.style.top = (e.clientY + 12) + 'px';
    const deg = Math.round(((a.d ? Math.atan2(a.d[1], a.d[0]) : Math.atan2(Math.sin(a.heading), Math.cos(a.heading))) * 180 / Math.PI + 360) % 360);
    let s = `ant #${a.id} · ${a.state}`;
    if (a.state === 'carry') s += ` · pull ${deg}° · grip (${a.grip ? a.grip.lx.toFixed(0) + ',' + a.grip.ly.toFixed(0) : '–'}) · jam ${a.jam.toFixed(1)}s`;
    else if (a.state === 'reposition') s += ` · walking around · ${Math.max(0, a.reTime - sim.time).toFixed(1)}s left`;
    else s += ` · heading ${deg}°`;
    hoverEl.textContent = s;
  } else hoverEl.style.display = 'none';
});
window.addEventListener('mouseup', e => {
  if (drag) {
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    if (moved < 6) sim.removeAnt(drag);      // click on ant = remove
    drag = null;
  } else if (downAnt === null && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) {
    const w = toWorld(e.clientX, e.clientY);   // click on floor = add ant
    sim.spawnAnt(w.x, w.y); inAnts.value = sim.ants.length;
  }
  downAt = null; downAnt = null;
});
window.addEventListener('keydown', e => {
  if (e.code === 'Space') { paused = !paused; e.preventDefault(); }
  else if (e.key === 'r' || e.key === 'R') newSeed();
  else if (e.key === '1') setSpeed(1); else if (e.key === '2') setSpeed(2);
  else if (e.key === '4') setSpeed(4); else if (e.key === '8') setSpeed(8);
  else if (e.key === '0') setSpeed('max');
  noteGesture();
});
window.addEventListener('pointerdown', noteGesture, { passive: true });

// ---------- render ----------
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgLayer, 0, 0);
  if (showScent) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(scentLayer, sx(0), sy(0), VW * scale * dpr, VH * scale * dpr);
    ctx.restore();
  }
  const L = sim.load;
  const c = Math.cos(L.theta), s = Math.sin(L.theta);
  // load polygon
  ctx.beginPath();
  for (let i = 0; i < LOAD.verts.length; i++) {
    const v = LOAD.verts[i];
    const wx = L.x + v[0] * c - v[1] * s, wy = L.y + v[0] * s + v[1] * c;
    i ? ctx.lineTo(sx(wx), sy(wy)) : ctx.moveTo(sx(wx), sy(wy));
  }
  ctx.closePath();
  const lg = ctx.createLinearGradient(sx(L.x), sy(L.y - 60), sx(L.x), sy(L.y + 90));
  lg.addColorStop(0, '#8a6b45'); lg.addColorStop(1, '#6b5233');
  ctx.fillStyle = lg; ctx.fill();
  ctx.strokeStyle = '#d9bd8f'; ctx.lineWidth = 1.6 * dpr; ctx.stroke();
  // seam between bar and stem
  ctx.beginPath();
  for (const [ax, ay, bx, by] of [[-100, -15.9, 100, -15.9]]) {
    ctx.moveTo(sx(L.x + ax * c - ay * s), sy(L.y + ax * s + ay * c));
    ctx.lineTo(sx(L.x + bx * c - by * s), sy(L.y + bx * s + by * c));
  }
  ctx.strokeStyle = 'rgba(40,28,16,0.6)'; ctx.lineWidth = 1.2 * dpr; ctx.stroke();
  // COM + heading tick
  ctx.fillStyle = '#f5e3c0';
  ctx.beginPath(); ctx.arc(sx(L.x), sy(L.y), 3 * dpr, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx(L.x), sy(L.y));
  ctx.lineTo(sx(L.x + 46 * c), sy(L.y + 46 * s));
  ctx.strokeStyle = '#f5e3c0'; ctx.lineWidth = 2 * dpr; ctx.stroke();
  // velocity vector
  const sp = Math.hypot(L.vx, L.vy);
  if (sp > 2) {
    ctx.beginPath(); ctx.moveTo(sx(L.x), sy(L.y));
    ctx.lineTo(sx(L.x + L.vx * 0.25), sy(L.y + L.vy * 0.25));
    ctx.strokeStyle = 'rgba(120,220,255,0.8)'; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
  }
  // ants
  for (const a of sim.ants) {
    const x = sx(a.x), y = sy(a.y), r = ANT.r * scale * dpr;
    let col;
    if (a === drag) col = '#ffffff';
    else if (a.state === 'carry') col = a.jam > 0.35 ? '#fbbf24' : '#4ade80';
    else if (a.state === 'reposition') col = '#c084fc';
    else col = '#7dd3fc';
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1 * dpr; ctx.stroke();
    const hd = a.state === 'carry' && a.d ? Math.atan2(a.d[1], a.d[0]) : a.heading;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(hd) * r * 1.9, y + Math.sin(hd) * r * 1.9);
    ctx.strokeStyle = 'rgba(10,12,18,0.9)'; ctx.lineWidth = 1.4 * dpr; ctx.stroke();
    if (a.state === 'carry' && a.grip) {
      const gx = L.x + a.grip.lx * c - a.grip.ly * s, gy = L.y + a.grip.lx * s + a.grip.ly * c;
      ctx.fillStyle = '#2c1f10';
      ctx.beginPath(); ctx.arc(sx(gx), sy(gy), 2.4 * dpr, 0, 7); ctx.fill();
    }
  }
  if (showIntent) {
    ctx.lineWidth = 1.1 * dpr;
    for (const a of sim.ants) {
      const hd = a.state === 'carry' && a.d ? Math.atan2(a.d[1], a.d[0]) : a.heading;
      const len = (a.state === 'carry' ? 16 : 11) * scale * dpr;
      ctx.strokeStyle = a.state === 'carry' ? 'rgba(190,255,190,0.55)' : 'rgba(170,205,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(sx(a.x), sy(a.y));
      ctx.lineTo(sx(a.x) + Math.cos(hd) * len, sy(a.y) + Math.sin(hd) * len);
      ctx.stroke();
    }
  }
  if (showForce) {
    ctx.lineWidth = 1.6 * dpr;
    for (const a of sim.ants) {
      if (a.state !== 'carry' || !a.grip) continue;
      const gx = L.x + a.grip.lx * c - a.grip.ly * s, gy = L.y + a.grip.lx * s + a.grip.ly * c;
      const f = Math.hypot(a.fx || 0, a.fy || 0);
      if (f < 0.15) continue;
      const len = Math.min(46, f * 9) * scale * dpr;
      const ang = Math.atan2(a.fy, a.fx);
      ctx.strokeStyle = 'rgba(255,120,120,0.75)';
      ctx.beginPath(); ctx.moveTo(sx(gx), sy(gy));
      ctx.lineTo(sx(gx) + Math.cos(ang) * len, sy(gy) + Math.sin(ang) * len);
      ctx.stroke();
    }
  }
}

// ---------- main loop ----------
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let el = (now - last) / 1000; last = now;
  if (el > 0.25) el = 0.25;
  if (!paused) {
    const filmT = (now - filmStart) / 1000;
    const wantMax = speed === 'max' || (film && filmT >= 46);
    if (wantMax) {
      const t0 = performance.now();
      let guard = 200000;
      while (performance.now() - t0 < 14 && guard-- > 0 && !sim.done) sim.step();
    } else {
      const budget = film ? (filmT < 7 ? el * 2 : el * 5) : el * speed;
      acc += budget;
      let n = Math.floor(acc / DT); acc -= n * DT;
      if (n > 60 * 30) n = 60 * 30;
      while (n-- > 0 && !sim.done) sim.step();
    }
  }
  drainEvents();
  render();
  updateHud();
  window.__ants = { seed, time: sim.time, through: sim.through, done: sim.done };
  window.__sim = sim;
}
const filmStart = performance.now();
// pump while tab hidden (or at low fps) so speed=max still advances
setInterval(() => {
  if (!paused && (document.hidden || speed === 'max' || (film && performance.now() - filmStart > 46000))) {
    const t0 = performance.now();
    let guard = 200000;
    while (performance.now() - t0 < 25 && guard-- > 0 && !sim.done) sim.step();
    drainEvents();
    window.__ants = { seed, time: sim.time, through: sim.through, done: sim.done };
  }
}, 60);

resize();
window.addEventListener('resize', resize);
if (film) setInterval(() => { if (AC && AC.state === 'suspended') { gestured = true; AC.resume().catch(() => {}); } }, 1000);
requestAnimationFrame(frame);
