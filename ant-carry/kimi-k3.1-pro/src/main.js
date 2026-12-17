import { AntSimulation, WORLD, LOAD, ANT_STATES, FIXED_DT, makeRng } from './sim.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#world');
const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';
if (film) document.body.classList.add('film');

const COLORS = {
  pull: '#7bd9c4', sidle: '#c2a2df', search: '#eab267', yield: '#89928f',
};
const TAU = Math.PI * 2;
let showVectors = true;
let paused = false;
let speed = 1;
let currentSeed = parseSeed(params.get('seed') || '9');
let sim;
let view = { scale: 1, ox: 0, oy: 0, width: 1, height: 1, dpr: 1 };
let ground;
let trail = [];
let particles = [];
let ripples = [];
let lastTrailTime = 0;
let toastTimer;
let accumulator = 0;
let previousFrame = performance.now();
let uiTimer = 0;

function parseSeed(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && raw.trim() !== '' ? Math.trunc(n) : String(raw || 9);
}

function pathPolygon(context, points) {
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) context.lineTo(points[i].x, points[i].y);
  context.closePath();
}

function makeGround() {
  const c = document.createElement('canvas');
  c.width = WORLD.width;
  c.height = WORLD.height;
  const g = c.getContext('2d');
  const gradient = g.createRadialGradient(560, 330, 40, 560, 330, 750);
  gradient.addColorStop(0, '#1b2a23');
  gradient.addColorStop(0.55, '#15221c');
  gradient.addColorStop(1, '#0e1814');
  g.fillStyle = gradient;
  g.fillRect(0, 0, c.width, c.height);

  const rng = makeRng(481516);
  for (let i = 0; i < 3200; i++) {
    const x = rng() * c.width;
    const y = rng() * c.height;
    const a = rng() * 0.065;
    g.fillStyle = rng() > 0.45 ? `rgba(210,221,184,${a})` : `rgba(0,0,0,${a * 1.8})`;
    const r = 0.25 + rng() * 0.85;
    g.fillRect(x, y, r, r);
  }
  g.strokeStyle = 'rgba(181,204,175,.035)';
  g.lineWidth = 1;
  for (let x = 50; x < WORLD.width; x += 40) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, WORLD.height); g.stroke();
  }
  for (let y = 60; y < WORLD.height; y += 40) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(WORLD.width, y); g.stroke();
  }
  for (let x = 50; x < WORLD.width; x += 40) {
    for (let y = 60; y < WORLD.height; y += 40) {
      g.fillStyle = 'rgba(183,204,178,.11)';
      g.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
    }
  }
  return c;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const marginX = 28;
  const marginY = 42;
  const scale = Math.min((rect.width - marginX * 2) / WORLD.width, (rect.height - marginY * 2) / WORLD.height);
  view = {
    scale,
    ox: (rect.width - WORLD.width * scale) / 2,
    oy: (rect.height - WORLD.height * scale) / 2,
    width: rect.width,
    height: rect.height,
    dpr,
  };
}

class ColonyAudio {
  constructor() {
    this.enabled = true;
    this.context = null;
    this.master = null;
    this.started = false;
    this.lastClear = 0;
    this.start();
  }

  start() {
    if (this.started) { this.context?.resume(); return; }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    const ac = this.context;
    this.master = ac.createGain();
    this.master.gain.value = this.enabled ? 0.42 : 0;
    this.master.connect(ac.destination);

    const lowpass = ac.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 240;
    lowpass.Q.value = 0.6;
    lowpass.connect(this.master);
    [[55, 0.032], [82.41, 0.017], [110.2, 0.007]].forEach(([frequency, volume], i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = frequency;
      gain.gain.value = volume;
      osc.connect(gain).connect(lowpass);
      osc.start();
    });

    const buffer = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      brown = brown * 0.985 + (Math.random() * 2 - 1) * 0.06;
      data[i] = brown;
    }
    const noise = ac.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.noiseFilter = ac.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 480;
    this.noiseFilter.Q.value = 0.7;
    this.noiseGain = ac.createGain();
    this.noiseGain.gain.value = 0.025;
    noise.connect(this.noiseFilter).connect(this.noiseGain).connect(this.master);
    noise.start();
    this.started = true;
    ac.resume().catch(() => {});
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.start();
    if (this.master && this.context) this.master.gain.setTargetAtTime(enabled ? 0.42 : 0, this.context.currentTime, 0.06);
  }

  update(stats) {
    if (!this.context || !this.started) return;
    const now = this.context.currentTime;
    this.noiseFilter.frequency.setTargetAtTime(360 + Math.min(900, stats.force * 170 + stats.speed * 2), now, 0.15);
    this.noiseGain.gain.setTargetAtTime(0.012 + Math.min(0.022, stats.force * 0.003), now, 0.18);
  }

  cleared(index) {
    if (!this.context || !this.enabled) return;
    const ac = this.context;
    const now = ac.currentTime;
    [0, 4, 7].forEach((semitones, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = 220 * 2 ** ((semitones + index * 2) / 12);
      gain.gain.setValueAtTime(0, now + i * 0.1);
      gain.gain.linearRampToValueAtTime(0.055, now + i * 0.1 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.1 + 1.6);
      osc.connect(gain).connect(this.master);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 1.7);
    });
  }
}

const audio = new ColonyAudio();

function antPosition(ant) {
  if (ant.free) return ant.position;
  return ant.position || sim._gripWorld(ant).point;
}

function drawNest(context) {
  const { x, y } = WORLD.nest;
  const glow = context.createRadialGradient(x, y, 0, x, y, 125);
  glow.addColorStop(0, 'rgba(220,230,143,.19)');
  glow.addColorStop(0.35, 'rgba(197,215,127,.07)');
  glow.addColorStop(1, 'rgba(197,215,127,0)');
  context.fillStyle = glow;
  context.fillRect(x - 130, y - 130, 260, 260);
  context.save();
  context.translate(x, y);
  context.rotate(sim.time * 0.055);
  for (let i = 0; i < 3; i++) {
    context.beginPath();
    context.setLineDash([3 + i * 2, 8 + i * 3]);
    context.lineWidth = 1;
    context.strokeStyle = `rgba(215,231,124,${0.32 - i * 0.07})`;
    context.arc(0, 0, 31 + i * 13, 0, TAU);
    context.stroke();
  }
  context.setLineDash([]);
  context.rotate(-sim.time * 0.055);
  context.fillStyle = '#253226';
  context.strokeStyle = '#b9ca77';
  context.lineWidth = 1.5;
  context.beginPath(); context.arc(0, 0, 23, 0, TAU); context.fill(); context.stroke();
  context.fillStyle = '#0e1712';
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const r = 3 + (i % 3) * 5;
    context.beginPath(); context.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2 + (i % 2), 0, TAU); context.fill();
  }
  context.restore();
  context.textAlign = 'center';
  context.fillStyle = '#b8c790';
  context.font = '9px ui-monospace, monospace';
  context.fillText('N E S T', x, y - 75);
  context.fillStyle = '#677b64';
  context.font = '7px ui-monospace, monospace';
  context.fillText('SCENT SOURCE', x, y - 63);
}

function drawScent(context) {
  const { x, y } = WORLD.nest;
  const scent = context.createLinearGradient(100, 0, x, 0);
  scent.addColorStop(0, 'rgba(199,215,124,0)');
  scent.addColorStop(1, 'rgba(199,215,124,.035)');
  context.fillStyle = scent;
  context.fillRect(0, 0, WORLD.width, WORLD.height);
  context.save();
  context.strokeStyle = 'rgba(201,217,141,.065)';
  context.lineWidth = 0.7;
  context.setLineDash([2, 11]);
  for (let i = -3; i <= 3; i++) {
    context.beginPath();
    context.moveTo(95, y + i * 65);
    context.bezierCurveTo(390, y + i * 42, 780, y + i * 36, x - 65, y + i * 7);
    context.stroke();
  }
  context.restore();
}

function drawRoom(context) {
  const b = WORLD.bounds;
  context.strokeStyle = '#43534a';
  context.lineWidth = 2;
  context.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
  context.strokeStyle = 'rgba(174,194,174,.08)';
  context.lineWidth = 8;
  context.strokeRect(b.left - 6, b.top - 6, b.right - b.left + 12, b.bottom - b.top + 12);
  context.fillStyle = '#63756a';
  context.font = '7px ui-monospace, monospace';
  context.textAlign = 'left';
  context.fillText('RELEASE ZONE', 115, 608);
  context.setLineDash([2, 7]);
  context.strokeStyle = 'rgba(162,183,159,.16)';
  context.lineWidth = 1;
  context.beginPath(); context.arc(220, 350, 92, 0, TAU); context.stroke();
  context.setLineDash([]);
}

function drawWalls(context) {
  WORLD.walls.forEach((spec, index) => {
    const gapTop = spec.gapY - spec.gap / 2;
    const gapBottom = spec.gapY + spec.gap / 2;
    context.save();
    context.strokeStyle = sim.through > index ? 'rgba(215,231,124,.6)' : 'rgba(211,221,193,.28)';
    context.lineWidth = 1;
    context.setLineDash([3, 4]);
    context.beginPath();
    context.moveTo(spec.x - 30, gapTop); context.lineTo(spec.x + 30, gapTop);
    context.moveTo(spec.x - 30, gapBottom); context.lineTo(spec.x + 30, gapBottom);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = sim.through > index ? '#d7e77c' : '#a2b09c';
    context.textAlign = 'center';
    context.font = '8px ui-monospace, monospace';
    context.fillText(`0${index + 1}`, spec.x, spec.gapY + 3);
    context.restore();
  });

  for (const body of sim.walls) {
    context.save();
    context.translate(5, 7);
    pathPolygon(context, body.vertices);
    context.fillStyle = 'rgba(0,0,0,.28)';
    context.fill();
    context.restore();

    pathPolygon(context, body.vertices);
    const gradient = context.createLinearGradient(body.bounds.min.x, 0, body.bounds.max.x, 0);
    gradient.addColorStop(0, '#a8ad9f');
    gradient.addColorStop(0.45, '#dadacc');
    gradient.addColorStop(1, '#b9bdaf');
    context.fillStyle = gradient;
    context.fill();
    context.strokeStyle = '#eceddf';
    context.lineWidth = 1.2;
    context.stroke();

    context.save();
    pathPolygon(context, body.vertices);
    context.clip();
    context.strokeStyle = 'rgba(66,75,65,.09)';
    context.lineWidth = 1;
    for (let y = body.bounds.min.y + 12; y < body.bounds.max.y; y += 18) {
      context.beginPath(); context.moveTo(body.bounds.min.x, y); context.lineTo(body.bounds.max.x, y); context.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const yy = body.bounds.min.y + ((i * 47 + body.plugin.wallIndex * 23) % Math.max(20, body.bounds.max.y - body.bounds.min.y));
      context.fillStyle = 'rgba(48,58,49,.09)';
      context.fillRect(body.position.x - 7 + (i % 3) * 5, yy, 1, 1);
    }
    context.restore();
  }
}

function drawTrail(context) {
  if (trail.length < 2) return;
  context.save();
  context.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    context.strokeStyle = `rgba(221,177,93,${(i / trail.length) * 0.16})`;
    context.lineWidth = 1 + (i / trail.length) * 1.5;
    context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke();
  }
  context.restore();
}

function drawLoad(context) {
  const shape = sim.loadShape;
  context.save();
  context.translate(5, 8);
  pathPolygon(context, shape);
  context.fillStyle = 'rgba(0,0,0,.38)';
  context.fill();
  context.restore();

  pathPolygon(context, shape);
  const bounds = sim.load.bounds;
  const gold = context.createLinearGradient(bounds.min.x, bounds.min.y, bounds.max.x, bounds.max.y);
  gold.addColorStop(0, '#e5b965');
  gold.addColorStop(0.5, '#c99545');
  gold.addColorStop(1, '#aa7436');
  context.fillStyle = gold;
  context.fill();
  context.strokeStyle = '#f1d28e';
  context.lineWidth = 1.4;
  context.stroke();
  context.save();
  pathPolygon(context, shape);
  context.clip();
  const origin = sim._perimeterWorld(0).origin;
  context.translate(origin.x, origin.y);
  context.rotate(sim.load.angle);
  context.strokeStyle = 'rgba(83,48,21,.17)';
  context.lineWidth = 0.8;
  for (let y = -45; y < 72; y += 7) {
    context.beginPath();
    context.moveTo(-58, y);
    context.bezierCurveTo(-22, y + 2, 19, y - 2, 58, y + 1);
    context.stroke();
  }
  context.strokeStyle = 'rgba(255,239,190,.16)';
  for (let y = -41; y < 70; y += 14) {
    context.beginPath(); context.moveTo(-54, y); context.lineTo(54, y); context.stroke();
  }
  context.restore();

  context.save();
  context.translate(sim.load.position.x, sim.load.position.y);
  context.rotate(sim.load.angle);
  context.fillStyle = 'rgba(60,39,20,.48)';
  context.beginPath(); context.arc(0, 0, 3, 0, TAU); context.fill();
  context.strokeStyle = 'rgba(255,232,176,.4)';
  context.lineWidth = 0.7;
  context.beginPath(); context.arc(0, 0, 5, 0, TAU); context.stroke();
  context.restore();
}

function drawArrow(context, p, direction, color, size = 18) {
  const mag = Math.hypot(direction.x, direction.y);
  if (mag < 0.01) return;
  const dx = direction.x / mag;
  const dy = direction.y / mag;
  const start = { x: p.x + dx * 7, y: p.y + dy * 7 };
  const end = { x: p.x + dx * (7 + size), y: p.y + dy * (7 + size) };
  context.strokeStyle = color;
  context.fillStyle = color;
  context.globalAlpha = 0.48;
  context.lineWidth = 0.8;
  context.beginPath(); context.moveTo(start.x, start.y); context.lineTo(end.x, end.y); context.stroke();
  context.beginPath();
  context.moveTo(end.x, end.y);
  context.lineTo(end.x - dx * 4 - dy * 2.2, end.y - dy * 4 + dx * 2.2);
  context.lineTo(end.x - dx * 4 + dy * 2.2, end.y - dy * 4 - dx * 2.2);
  context.closePath(); context.fill();
  context.globalAlpha = 1;
}

function drawAnt(context, ant) {
  const p = antPosition(ant);
  const color = COLORS[ant.state];
  if (!ant.free && ant.state !== ANT_STATES.SEARCH) {
    const grip = sim._gripWorld(ant);
    context.strokeStyle = color;
    context.globalAlpha = ant.state === ANT_STATES.YIELD ? 0.15 : 0.32;
    context.lineWidth = 0.7;
    context.beginPath(); context.moveTo(p.x, p.y); context.lineTo(grip.contact.x, grip.contact.y); context.stroke();
    context.globalAlpha = 1;
  }
  if (showVectors) drawArrow(context, p, ant.desired, color, ant.state === ANT_STATES.PULL ? 18 : 13);

  context.save();
  context.translate(p.x, p.y);
  context.rotate(ant.heading);
  if (ant.state === ANT_STATES.PULL || ant.state === ANT_STATES.SIDLE) {
    context.shadowColor = color;
    context.shadowBlur = 4;
  }
  const stride = Math.sin(sim.time * 15 + ant.phase) * (ant.state === ANT_STATES.YIELD ? 0.2 : 1);
  context.strokeStyle = color;
  context.globalAlpha = 0.75;
  context.lineWidth = 0.75;
  context.lineCap = 'round';
  for (let side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = -2.4 + i * 2.4;
      const phase = stride * (i % 2 ? -1 : 1) * side;
      context.beginPath();
      context.moveTo(x, side * 1.2);
      context.lineTo(x - 1 + phase, side * 3.7);
      context.lineTo(x + 0.7 + phase, side * 5.1);
      context.stroke();
    }
  }
  context.globalAlpha = 1;
  context.fillStyle = color;
  context.beginPath(); context.ellipse(-3.5, 0, 2.8, 2.25, 0, 0, TAU); context.fill();
  context.beginPath(); context.ellipse(0.2, 0, 2.1, 1.7, 0, 0, TAU); context.fill();
  context.beginPath(); context.ellipse(3.3, 0, 1.9, 1.65, 0, 0, TAU); context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = color;
  context.lineWidth = 0.6;
  context.beginPath();
  context.moveTo(4.2, -0.8); context.quadraticCurveTo(6.1, -3.2, 7, -2.5);
  context.moveTo(4.2, 0.8); context.quadraticCurveTo(6.1, 3.2, 7, 2.5);
  context.stroke();
  if (ant.state === ANT_STATES.SEARCH) {
    context.fillStyle = '#101915';
    context.beginPath(); context.arc(-3.6, 0, 1.15, 0, TAU); context.fill();
  }
  context.restore();
}

function drawEffects(context, dt) {
  for (const ripple of ripples) {
    const t = ripple.life / ripple.duration;
    context.strokeStyle = `rgba(215,231,124,${(1 - t) * 0.65})`;
    context.lineWidth = 2 * (1 - t) + 0.5;
    context.beginPath(); context.arc(ripple.x, ripple.y, 10 + t * 70, 0, TAU); context.stroke();
    ripple.life += dt;
  }
  ripples = ripples.filter(r => r.life < r.duration);
  for (const p of particles) {
    context.fillStyle = `rgba(224,210,137,${Math.max(0, 1 - p.life / p.duration) * 0.7})`;
    context.fillRect(p.x, p.y, p.size, p.size);
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.985; p.vy *= 0.985;
    p.life += dt;
  }
  particles = particles.filter(p => p.life < p.duration);
}

function render(dt = 0) {
  resize();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#0d1612';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.scale, view.scale);
  ctx.drawImage(ground, 0, 0);
  drawScent(ctx);
  drawRoom(ctx);
  drawNest(ctx);
  drawTrail(ctx);
  drawWalls(ctx);
  drawLoad(ctx);
  for (const ant of sim.ants) drawAnt(ctx, ant);
  drawEffects(ctx, dt);

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

function onEvents(events) {
  for (const event of events) {
    const spec = WORLD.walls[event.count - 1];
    if (!spec) continue;
    ripples.push({ x: spec.x, y: spec.gapY, life: 0, duration: 2.2 });
    const rng = makeRng(sim.seed + event.count * 99);
    for (let i = 0; i < 55; i++) {
      const a = rng() * TAU;
      const velocity = 10 + rng() * 40;
      particles.push({
        x: spec.x + (rng() - 0.5) * 25, y: spec.gapY + (rng() - 0.5) * spec.gap,
        vx: Math.cos(a) * velocity, vy: Math.sin(a) * velocity,
        size: 0.7 + rng() * 1.6, life: 0, duration: 1.3 + rng() * 2,
      });
    }
    audio.cleared(event.count);
  }
}

function formatTime(time) {
  const minutes = Math.floor(time / 60).toString().padStart(2, '0');
  const seconds = Math.floor(time % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}<span>.${Math.floor((time % 1) * 10)}</span>`;
}

function updateUI() {
  const stats = sim.getStats();
  window.__ants.seed = currentSeed;
  window.__ants.time = stats.time;
  window.__ants.through = stats.through;
  window.__ants.done = stats.done;
  $('#clock').innerHTML = formatTime(stats.time);
  $('#header-seed').textContent = `SEED ${String(currentSeed).padStart(3, '0')}`;
  $('#speed-readout').textContent = paused ? 'PAUSED' : speed === Infinity ? 'MAX' : `${speed}×`;
  $('#ant-total').textContent = stats.ants;
  $('#population-value').textContent = stats.ants.toString().padStart(2, '0');
  if (document.activeElement !== $('#population')) $('#population').value = stats.ants;
  $('#passage-count').textContent = `${stats.through} / 2`;
  for (const state of ['pull', 'sidle', 'search', 'yield']) {
    $(`#count-${state}`).textContent = stats.counts[state].toString().padStart(2, '0');
    const bar = $(`#state-bar .${state}`);
    bar.style.width = `${(stats.counts[state] / Math.max(1, stats.ants)) * 100}%`;
  }
  $('#force-value').textContent = stats.force.toFixed(1);
  $('#force-fill').style.width = `${Math.min(100, stats.force * 14)}%`;
  const journey = Math.max(0, Math.min(1, (stats.x - 220) / (WORLD.nest.x - 220)));
  $('#journey-fill').style.width = `${journey * 100}%`;
  $('#load-marker').style.left = `calc(${journey * 100}% - 3px)`;
  for (let i = 0; i < 2; i++) {
    const row = $(`#slit-${i + 1}`);
    const cleared = stats.through > i;
    const near = !cleared && Math.abs(stats.x - WORLD.walls[i].x) < 115;
    row.classList.toggle('cleared', cleared);
    row.classList.toggle('near', near);
    row.querySelector('.slit-state').textContent = cleared ? '✓' : near ? '◌' : '○';
    $(`#slit-${i + 1}-state`).textContent = cleared ? `CLEARED · ${formatStamp(eventTime(i + 1))}` : near ? 'NEGOTIATING' : i === 0 ? 'APPROACHING' : 'WAITING';
  }
  $('#live-label').textContent = paused ? 'SIMULATION PAUSED' : sim.through === 2 ? 'PASSAGE COMPLETE' : sim.done ? 'TRIAL ENDED · 1 SLIT' : 'LIVE SIMULATION';
  audio.update(stats);
}

const clearTimes = [null, null, null];
function eventTime(index) { return clearTimes[index] || sim.time; }
function formatStamp(time) {
  return `${Math.floor(time / 60).toString().padStart(2, '0')}:${Math.floor(time % 60).toString().padStart(2, '0')}`;
}

function reset(seed = currentSeed) {
  currentSeed = seed;
  sim = new AntSimulation(currentSeed, Number($('#population').value || 44));
  trail = [];
  particles = [];
  ripples = [];
  clearTimes.fill(null);
  lastTrailTime = 0;
  accumulator = 0;
  paused = false;
  document.body.classList.remove('paused');
  $('#pause-icon').textContent = 'Ⅱ';
  $('#pause-label').textContent = 'PAUSE';
  const url = new URL(location.href);
  url.searchParams.set('seed', String(currentSeed));
  history.replaceState(null, '', url);
  updateUI();
  render();
}

function setSpeed(value) {
  speed = value === 'max' || value === Infinity ? Infinity : Number(value);
  document.querySelectorAll('[data-speed]').forEach(button => {
    const selected = button.dataset.speed === 'max' ? speed === Infinity : Number(button.dataset.speed) === speed;
    button.classList.toggle('selected', selected);
  });
  accumulator = 0;
  updateUI();
}

function togglePause() {
  paused = !paused;
  document.body.classList.toggle('paused', paused);
  $('#pause-icon').textContent = paused ? '▶' : 'Ⅱ';
  $('#pause-label').textContent = paused ? 'RESUME' : 'PAUSE';
  previousFrame = performance.now();
  updateUI();
}

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('visible'), 1300);
}

function pointerToWorld(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - view.ox) / view.scale,
    y: (event.clientY - rect.top - view.oy) / view.scale,
  };
}

function simulationSteps(count) {
  for (let i = 0; i < count; i++) {
    const events = sim.step();
    if (events.length) {
      for (const event of events) clearTimes[event.count] = event.time;
      onEvents(events);
    }
    if (sim.time - lastTrailTime > 0.12) {
      trail.push({ x: sim.load.position.x, y: sim.load.position.y });
      if (trail.length > 150) trail.shift();
      lastTrailTime = sim.time;
    }
    if ((speed === Infinity && sim.done) || sim.time >= 180) break;
  }
}

function frame(now) {
  const realDt = Math.min(0.1, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;
  if (!paused) {
    if (speed === Infinity) {
      // Large batches keep the physics thread busy; rendering happens only between batches.
      if (!sim.done) simulationSteps(600);
    } else if (sim.time < 180) {
      accumulator += realDt * speed;
      const steps = Math.min(600, Math.floor(accumulator / FIXED_DT));
      if (steps) {
        simulationSteps(steps);
        accumulator -= steps * FIXED_DT;
      }
    }
  }
  uiTimer += realDt;
  if (uiTimer > 0.08 || speed === Infinity) { updateUI(); uiTimer = 0; }
  render(realDt);
  requestAnimationFrame(frame);
}

$('#pause-btn').addEventListener('click', togglePause);
document.querySelectorAll('[data-speed]').forEach(button => button.addEventListener('click', () => setSpeed(button.dataset.speed)));
$('#vectors-btn').addEventListener('click', () => {
  showVectors = !showVectors;
  $('#vectors-btn').classList.toggle('active', showVectors);
});
$('#sound-btn').addEventListener('click', () => {
  audio.setEnabled(!audio.enabled);
  $('#sound-btn').classList.toggle('active', audio.enabled);
  $('#sound-label').textContent = audio.enabled ? 'SOUND ON' : 'MUTED';
});
$('#population').addEventListener('input', (event) => {
  sim.setAntCount(Number(event.target.value));
  updateUI();
});
$('#restart-btn').addEventListener('click', () => { reset(currentSeed); toast('SEED RESTARTED'); });
$('#new-seed-btn').addEventListener('click', () => {
  const next = ((Number(currentSeed) || sim.seed) + 1 + Math.floor(Math.random() * 998)) % 1000000;
  reset(next);
  toast(`NEW SEED · ${currentSeed}`);
});
canvas.addEventListener('pointerdown', (event) => {
  audio.start();
  const p = pointerToWorld(event);
  if (p.x < 0 || p.x > WORLD.width || p.y < 0 || p.y > WORLD.height) return;
  if (sim.removeAntAt(p.x, p.y, event.shiftKey ? 0 : 13)) {
    toast('ANT REMOVED');
  } else {
    const count = event.shiftKey ? 5 : 1;
    for (let i = 0; i < count; i++) sim.addAnt(p.x + (Math.random() - 0.5) * 9, p.y + (Math.random() - 0.5) * 9);
    toast(`${count} ANT${count > 1 ? 'S' : ''} ADDED · SEARCHING LOCALLY`);
  }
  updateUI();
});
canvas.addEventListener('contextmenu', event => event.preventDefault());
window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement) return;
  if (event.code === 'Space') { event.preventDefault(); togglePause(); }
  if (event.key.toLowerCase() === 'v') $('#vectors-btn').click();
  if (event.key.toLowerCase() === 'r') reset(currentSeed);
});
window.addEventListener('pointerdown', () => audio.start(), { once: true });
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { previousFrame = performance.now(); accumulator = 0; });

window.__ants = { seed: currentSeed, time: 0, through: 0, done: false };
ground = makeGround();
reset(currentSeed);
setSpeed(params.get('speed') === 'max' ? 'max' : Number(params.get('speed')) || 1);
$('#sound-btn').classList.toggle('active', audio.enabled);
$('#sound-label').textContent = audio.enabled ? 'SOUND ON' : 'MUTED';
requestAnimationFrame(frame);
