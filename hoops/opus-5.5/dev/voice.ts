import { Announcer, VOICE_LINES } from '../src/audio/voice';

const ctx = new AudioContext();
const analyser = ctx.createAnalyser();
analyser.fftSize = 2048;
analyser.connect(ctx.destination);
const ann = new Announcer(ctx, analyser);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $('status');
const prog = $<HTMLProgressElement>('prog');
const grid = $('grid');
const buttons = new Map<string, HTMLButtonElement>();

function log(s: string): void { status.textContent = s; }

let playingId = '';
ann.onSpeak = (id, dur) => {
  log(`speaking ${id} (${dur.toFixed(2)} s)`);
  for (const b of buttons.values()) b.classList.remove('playing');
  for (const part of id.split('+')) buttons.get(part)?.classList.add('playing');
  playingId = id;
  const mine = id;
  setTimeout(() => {
    if (playingId !== mine) return;
    for (const b of buttons.values()) b.classList.remove('playing');
  }, dur * 1000 + 50);
};

// group by prefix for readability
const groups = new Map<string, string[]>();
const groupOf = (id: string): string => {
  if (id.startsWith('team_')) return 'teams';
  if (id.startsWith('name_')) return 'players';
  const m = /^([a-z]+)_\d+$/.exec(id);
  return m ? m[1] : 'game flow';
};
for (const id of Object.keys(VOICE_LINES)) {
  const g = groupOf(id);
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g)!.push(id);
}
for (const [g, ids] of groups) {
  const h = document.createElement('h2');
  h.textContent = g;
  h.style.gridColumn = '1 / -1';
  grid.appendChild(h);
  for (const id of ids) {
    const b = document.createElement('button');
    b.innerHTML = `${VOICE_LINES[id]}<small>${id}</small>`;
    b.onclick = async () => {
      await ctx.resume();
      const t0 = performance.now();
      const d = ann.say(id, { priority: 100 + Math.random() });
      const ms = performance.now() - t0;
      b.classList.add('ready');
      log(`${id}: ${d.toFixed(2)} s${ms > 2 ? ` (rendered on demand in ${ms.toFixed(1)} ms)` : ''}`);
    };
    buttons.set(id, b);
    grid.appendChild(b);
  }
}

// long-task monitor during prerender
let maxGap = 0;
let monitoring = false;
function monitor(): void {
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    maxGap = Math.max(maxGap, now - last);
    last = now;
    if (monitoring) setTimeout(tick, 0);
  };
  setTimeout(tick, 0);
}

async function prerender(): Promise<void> {
  maxGap = 0; monitoring = true; monitor();
  const t0 = performance.now();
  await ann.prerender(f => { prog.value = f; });
  monitoring = false;
  const t = performance.now() - t0;
  for (const [id, b] of buttons) if (ann.isReady(id)) b.classList.add('ready');
  const st = ann.prerenderStats;
  log(`prerendered ${st.lines} lines in ${t.toFixed(0)} ms; ${st.slices} slices, ${st.slicesOver8ms} over 8 ms, longest ${st.maxSliceMs.toFixed(1)} ms`);
  (window as unknown as { __voiceStats: unknown }).__voiceStats = { ms: t, maxGap, ...st };
}

$('prerender').onclick = () => { void ctx.resume(); void prerender(); };

let playAllToken = 0;
$('playall').onclick = async () => {
  await ctx.resume();
  const token = ++playAllToken;
  for (const id of Object.keys(VOICE_LINES)) {
    if (token !== playAllToken) return;
    const d = ann.say(id, { priority: 50 });
    await new Promise(r => setTimeout(r, (d + 0.35) * 1000));
  }
};
$('stop').onclick = () => { playAllToken++; ann.stop(); };
$('matchup').onclick = async () => {
  await ctx.resume();
  const teams = Object.keys(VOICE_LINES).filter(k => k.startsWith('team_'));
  const a = teams[Math.floor(Math.random() * teams.length)];
  let b = a;
  while (b === a) b = teams[Math.floor(Math.random() * teams.length)];
  ann.sequence([a, 'versus', b], 0.12, { priority: 100 });
};
$('prio').onclick = async () => {
  await ctx.resume();
  ann.stop();
  const r1 = ann.say('three_2', { priority: 1 });
  const r2 = ann.say('miss_1', { priority: 1 });          // dropped (equal priority)
  const r3 = ann.say('block_1', { priority: 5, delay: 0.4 }); // interrupts
  log(`low=${r1.toFixed(2)} dropped=${r2} interrupt=${r3.toFixed(2)}`);
};
$('rnd').onclick = async () => { await ctx.resume(); ann.sayRandom('dunk_', Math.random, { priority: 100 }); };
$<HTMLInputElement>('rev').oninput = e => { ann.reverb = +(e.target as HTMLInputElement).value; };
$<HTMLInputElement>('vol').oninput = e => { ann.volume = +(e.target as HTMLInputElement).value; };

// scope
const cv = $<HTMLCanvasElement>('scope');
const g2 = cv.getContext('2d')!;
const data = new Float32Array(analyser.fftSize);
function draw(): void {
  analyser.getFloatTimeDomainData(data);
  g2.fillStyle = '#0a0b0e'; g2.fillRect(0, 0, cv.width, cv.height);
  g2.strokeStyle = ann.speaking ? '#f5a300' : '#3a404c';
  g2.beginPath();
  for (let i = 0; i < data.length; i++) {
    const x = i / data.length * cv.width, y = (0.5 - data[i] * 0.5) * cv.height;
    if (i) g2.lineTo(x, y); else g2.moveTo(x, y);
  }
  g2.stroke();
  requestAnimationFrame(draw);
}
draw();

(window as unknown as { __ann: Announcer; __prerender: () => Promise<void> }).__ann = ann;
(window as unknown as { __prerender: () => Promise<void> }).__prerender = prerender;
