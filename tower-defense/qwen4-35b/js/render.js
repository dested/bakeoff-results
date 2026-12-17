// Canvas renderer. Pure drawing: reads game state, never mutates it.
// Decorative randomness uses its own PRNG so the sim stays deterministic.

import { WORLD, PATH, SPOTS, HEART, TOWERS, ENEMIES, START_LIVES, FIRST_SEEN, mulberry32 } from './data.js';
import { waveComp } from './sim.js';

export const TOWER_COLOR = {
  thorn: '#7ecf5a', frost: '#8fd0f2', acid: '#b8e04c', arc: '#b06cf5',
  hive: '#f2b544', snare: '#d8e8e0', lantern: '#f5a54c', mortar: '#e8734c',
};

const rrng = mulberry32(987654321);

function rangeOf(def) {
  return def.range || def.zone || def.reveal || def.buffR || 0;
}

// ---------------------------------------------------------------- icons (palette + chips)
export function drawTowerIcon(cv, typeId) {
  const s = 2; // supersample
  cv.width = 44 * s; cv.height = 44 * s;
  const c = cv.getContext('2d');
  c.scale(s, s);
  c.translate(22, 22);
  drawTowerArt(c, typeId, { owned: [], angle: -Math.PI / 2, stunned: false }, 1.05, 0);
}

export function drawEnemyIcon(cv, type) {
  const s = 2;
  cv.width = 22 * s; cv.height = 22 * s;
  const c = cv.getContext('2d');
  c.scale(s, s);
  c.translate(11, 11);
  const def = ENEMIES[type];
  const r = Math.min(9, def.r * 0.62);
  c.fillStyle = def.color;
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.lineWidth = 1;
  if (type === 'moth') {
    c.globalAlpha = 0.75;
    c.beginPath(); c.ellipse(-4, 0, 5, 3.4, -0.5, 0, 7); c.fill();
    c.beginPath(); c.ellipse(4, 0, 5, 3.4, 0.5, 0, 7); c.fill();
    c.globalAlpha = 1;
    c.beginPath(); c.arc(0, 0, 2.6, 0, 7); c.fill();
  } else if (type === 'husk') {
    hexPath(c, 0, 0, r); c.fill(); c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.5, 0, 7); c.stroke();
  } else if (type === 'burrower') {
    c.beginPath(); c.arc(0, 2, r, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.beginPath(); c.arc(-3, 0, 1.4, 0, 7); c.arc(3, 0, 1.4, 0, 7); c.fill();
  } else if (type === 'blightlord') {
    c.beginPath(); c.arc(0, 1, r, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-r * 0.7, -r * 0.5); c.lineTo(-r * 1.1, -r * 1.3); c.lineTo(-r * 0.2, -r * 0.8); c.fill();
    c.beginPath(); c.moveTo(r * 0.7, -r * 0.5); c.lineTo(r * 1.1, -r * 1.3); c.lineTo(r * 0.2, -r * 0.8); c.fill();
    c.fillStyle = '#ffe9a8';
    c.beginPath(); c.arc(-2.4, 0, 1.3, 0, 7); c.arc(2.4, 0, 1.3, 0, 7); c.fill();
  } else if (type === 'wraith') {
    c.globalAlpha = 0.75;
    c.beginPath(); c.arc(0, -1, r * 0.85, Math.PI, 0); c.fill();
    c.beginPath(); c.moveTo(-r * 0.85, -1);
    c.quadraticCurveTo(-r * 0.4, r * 0.9, 0, r * 0.2);
    c.quadraticCurveTo(r * 0.4, r * 0.9, r * 0.85, -1);
    c.fill(); c.globalAlpha = 1;
  } else if (type === 'splitter' || type === 'spite') {
    c.globalAlpha = 0.85;
    c.beginPath(); c.arc(-2, 1, r * 0.75, 0, 7); c.arc(3, -1, r * 0.6, 0, 7); c.fill();
    c.globalAlpha = 1;
  } else if (type === 'sporeling') {
    c.beginPath(); c.arc(0, 0, r * 0.8, 0, 7); c.fill();
    c.strokeStyle = def.color;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      c.beginPath(); c.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      c.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); c.stroke();
    }
  } else if (type === 'leech') {
    c.beginPath(); c.ellipse(0, 0, r, r * 0.72, 0.3, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath(); c.arc(r * 0.3, -r * 0.2, 1.2, 0, 7); c.fill();
  } else {
    c.beginPath(); c.ellipse(0, 0, r, r * 0.78, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath(); c.arc(r * 0.4, -1, 1.1, 0, 7); c.arc(r * 0.4, 1.6, 1.1, 0, 7); c.fill();
  }
}

function hexPath(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath();
}

// ---------------------------------------------------------------- tower art (world + icons)
function drawTowerArt(c, type, t, k, time) {
  const col = TOWER_COLOR[type];
  // platform
  c.fillStyle = '#0c1d17';
  c.strokeStyle = 'rgba(89,242,200,0.28)';
  c.lineWidth = 1.4;
  c.beginPath(); c.arc(0, 0, 15 * k, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(89,242,200,0.12)';
  hexPath(c, 0, 0, 12 * k); c.stroke();

  const owned = t.owned || [];
  if (type === 'thorn') {
    c.save(); c.rotate(t.angle || 0);
    c.strokeStyle = col; c.lineWidth = 2.4 * k; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.arc(0, 0, (4.5 + i * 3.2) * k, -0.6 + i, 2.2 + i); c.stroke();
    }
    c.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = -0.4 + i * 1.1;
      const rr = (6 + (i % 3) * 3.2) * k;
      c.beginPath();
      c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      c.lineTo(Math.cos(a + 0.25) * (rr + 3.4 * k), Math.sin(a + 0.25) * (rr + 3.4 * k));
      c.lineTo(Math.cos(a + 0.5) * rr, Math.sin(a + 0.5) * rr);
      c.fill();
    }
    c.restore();
    if (owned.includes('volley')) {
      c.fillStyle = 'rgba(126,207,90,0.5)';
      c.beginPath(); c.arc(9 * k, -9 * k, 2.4 * k, 0, 7); c.fill();
    }
  } else if (type === 'frost') {
    c.save(); c.rotate(time * 0.4);
    c.fillStyle = col;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * 11 * k, Math.sin(a) * 11 * k);
      c.lineTo(Math.cos(a + 2.4) * 4.5 * k, Math.sin(a + 2.4) * 4.5 * k);
      c.lineTo(Math.cos(a - 2.4) * 4.5 * k, Math.sin(a - 2.4) * 4.5 * k);
      c.fill();
    }
    c.restore();
    c.fillStyle = '#e8f6ff';
    c.beginPath(); c.arc(0, 0, 3.4 * k, 0, 7); c.fill();
    if (owned.includes('whiteout')) {
      c.strokeStyle = 'rgba(143,208,242,0.35)'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(0, 0, 17 * k, 0, 7); c.stroke();
    }
  } else if (type === 'acid') {
    c.fillStyle = '#5a7a2a';
    c.fillRect(-2.2 * k, 0, 4.4 * k, 9 * k);
    c.fillStyle = owned.includes('corrosive') ? '#8aa832' : col;
    c.beginPath(); c.arc(0, -1 * k, 9.5 * k, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath(); c.arc(-3.5 * k, -4 * k, 1.6 * k, 0, 7); c.arc(3 * k, -5.5 * k, 1.3 * k, 0, 7); c.fill();
    const drip = (time * 1.4) % 1;
    c.fillStyle = 'rgba(184,224,76,0.8)';
    c.beginPath(); c.arc(6 * k, (-1 + drip * 8) * k, 1.5 * k, 0, 7); c.fill();
    if (owned.includes('sky')) {
      c.strokeStyle = 'rgba(184,224,76,0.5)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-12 * k, -10 * k); c.quadraticCurveTo(0, -15 * k, 12 * k, -10 * k); c.stroke();
    }
  } else if (type === 'arc') {
    c.fillStyle = '#2a1a4a';
    c.beginPath(); c.arc(0, 0, 9 * k, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 2 * k;
    c.beginPath(); c.moveTo(-6 * k, -6 * k); c.lineTo(-9 * k, -12 * k); c.moveTo(6 * k, -6 * k); c.lineTo(9 * k, -12 * k); c.stroke();
    c.strokeStyle = '#e3c8ff'; c.lineWidth = 1.3 * k;
    c.beginPath();
    c.moveTo(-4 * k, 2 * k);
    c.lineTo(-1 * k, -2 * k); c.lineTo(1 * k, 2 * k); c.lineTo(4 * k, -2 * k);
    c.stroke();
    if (Math.sin(time * 7 + (t.id || 0) * 2.1) > 0.86) {
      c.strokeStyle = 'rgba(227,200,255,0.9)'; c.lineWidth = 1;
      const a = rrng() * 7;
      c.beginPath();
      c.moveTo(Math.cos(a) * 9 * k, Math.sin(a) * 9 * k);
      c.lineTo(Math.cos(a) * 14 * k + 2, Math.sin(a) * 14 * k - 2);
      c.stroke();
    }
    if (owned.includes('static')) {
      c.strokeStyle = 'rgba(176,108,245,0.3)'; c.lineWidth = 1;
      c.beginPath(); c.arc(0, 0, 16 * k, 0, 7); c.stroke();
    }
  } else if (type === 'hive') {
    c.fillStyle = col;
    hexPath(c, -4 * k, -2 * k, 5.5 * k); c.fill();
    hexPath(c, 4.5 * k, -3 * k, 5 * k); c.fill();
    hexPath(c, 0.5 * k, 5 * k, 5.5 * k); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.35)';
    hexPath(c, -4 * k, -2 * k, 2.6 * k); c.fill();
    hexPath(c, 4.5 * k, -3 * k, 2.2 * k); c.fill();
    hexPath(c, 0.5 * k, 5 * k, 2.6 * k); c.fill();
    if (owned.includes('twin')) {
      c.fillStyle = 'rgba(242,181,68,0.65)';
      hexPath(c, 8 * k, 6 * k, 3.4 * k); c.fill();
    }
    if (owned.includes('jelly')) {
      c.fillStyle = 'rgba(242,181,68,0.3)';
      c.beginPath(); c.arc(0, 0, 13 * k, 0, 7); c.fill();
    }
  } else if (type === 'snare') {
    c.strokeStyle = 'rgba(216,232,224,0.75)'; c.lineWidth = 1.1 * k;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 12 * k, Math.sin(a) * 12 * k); c.stroke();
    }
    c.beginPath(); c.arc(0, 0, 5 * k, 0, 7); c.stroke();
    c.beginPath(); c.arc(0, 0, 9.5 * k, 0, 7); c.stroke();
    if (owned.includes('mines')) {
      c.fillStyle = '#f5a54c';
      c.beginPath(); c.arc(7 * k, 7 * k, 2 * k, 0, 7); c.fill();
    }
  } else if (type === 'lantern') {
    c.fillStyle = '#3a2a1a';
    c.fillRect(-1.8 * k, 2 * k, 3.6 * k, 9 * k);
    const glow = c.createRadialGradient(0, -3 * k, 1, 0, -3 * k, 12 * k);
    glow.addColorStop(0, '#ffe9a8'); glow.addColorStop(0.5, col); glow.addColorStop(1, 'rgba(245,165,76,0.15)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(0, -3 * k, 10 * k, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(255,233,168,0.9)';
    c.beginPath(); c.arc(0, -3 * k, 3 * k, 0, 7); c.fill();
    if (owned.includes('sunwell')) {
      const p = (time % 1.1) / 1.1;
      c.strokeStyle = `rgba(255,233,168,${0.5 * (1 - p)})`;
      c.lineWidth = 1.6;
      c.beginPath(); c.arc(0, 0, (10 + p * 14) * k, 0, 7); c.stroke();
    }
  } else if (type === 'mortar') {
    c.fillStyle = '#241a12';
    c.beginPath(); c.arc(0, 0, 11 * k, 0, 7); c.fill();
    c.strokeStyle = 'rgba(232,115,76,0.6)'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, 11 * k, 0, 7); c.stroke();
    c.save(); c.rotate(t.angle || 0);
    c.fillStyle = '#3a2c22';
    c.fillRect(0, -3.4 * k, (owned.includes('siege') ? 16 : 12) * k, 6.8 * k);
    c.fillStyle = '#e8734c';
    c.fillRect((owned.includes('siege') ? 13 : 9.5) * k, -2.4 * k, 3 * k, 4.8 * k);
    c.restore();
    if (owned.includes('cluster')) {
      c.fillStyle = 'rgba(232,115,76,0.7)';
      c.beginPath(); c.arc(-6 * k, 6 * k, 1.8 * k, 0, 7); c.arc(6 * k, 6 * k, 1.8 * k, 0, 7); c.fill();
    }
  }

  // stun overlay
  if (t.stunned > 0) {
    c.fillStyle = 'rgba(90,90,90,0.45)';
    c.beginPath(); c.arc(0, 0, 15 * k, 0, 7); c.fill();
    c.fillStyle = '#f5e05a';
    for (let i = 0; i < 2; i++) {
      const a = time * 6 + i * Math.PI;
      c.beginPath(); c.arc(Math.cos(a) * 10 * k, -14 * k + Math.sin(a) * 3 * k, 1.6 * k, 0, 7); c.fill();
    }
  }
}

// ---------------------------------------------------------------- renderer
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let cw = 0, ch = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
  let time = 0, lastT = 0;
  const effects = [];
  const spores = [];
  let shakeT = 0, shakeMag = 0;
  let banner = null;
  let leakPulse = 0;
  let bg = null;

  for (let i = 0; i < 40; i++) {
    spores.push({
      x: rrng() * WORLD.w, y: rrng() * WORLD.h,
      vy: 6 + rrng() * 14, ph: rrng() * 7, sz: 0.8 + rrng() * 1.8,
      a: 0.08 + rrng() * 0.22, hue: rrng() < 0.75 ? '89,242,200' : '176,108,245',
    });
  }

  function buildBg() {
    bg = document.createElement('canvas');
    bg.width = WORLD.w; bg.height = WORLD.h;
    const b = bg.getContext('2d');
    const gr = b.createLinearGradient(0, 0, 0, WORLD.h);
    gr.addColorStop(0, '#07131a'); gr.addColorStop(0.55, '#081613'); gr.addColorStop(1, '#050d0c');
    b.fillStyle = gr;
    b.fillRect(0, 0, WORLD.w, WORLD.h);
    // faint mottling
    for (let i = 0; i < 260; i++) {
      const x = rrng() * WORLD.w, y = rrng() * WORLD.h, r = 8 + rrng() * 46;
      b.fillStyle = rrng() < 0.5 ? 'rgba(20,50,40,0.05)' : 'rgba(10,25,35,0.06)';
      b.beginPath(); b.arc(x, y, r, 0, 7); b.fill();
    }
    // vignette
    const vg = b.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.42, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    b.fillStyle = vg;
    b.fillRect(0, 0, WORLD.w, WORLD.h);
  }
  buildBg();

  function resize(w, h, d) {
    cw = w; ch = h; dpr = d;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    scale = Math.min(w / WORLD.w, ch / WORLD.h);
    ox = (w - WORLD.w * scale) / 2;
    oy = (h - WORLD.h * scale) / 2;
  }

  function toWorld(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { x: (clientX - r.left - ox) / scale, y: (clientY - r.top - oy) / scale };
  }

  function addEffect(e) {
    if (effects.length > 300) effects.splice(0, 60);
    effects.push(e);
  }

  function sparkBurst(x, y, color, n, spd, size) {
    for (let i = 0; i < n; i++) {
      const a = rrng() * Math.PI * 2;
      const v = spd * (0.4 + rrng() * 0.8);
      addEffect({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.3 + rrng() * 0.3, color, size: size * (0.6 + rrng() * 0.8) });
    }
  }

  function feed(events) {
    for (const e of events) {
      switch (e.kind) {
        case 'boom': {
          const col = e.type === 'acid' ? '#b8e04c' : e.type === 'mortar' ? '#f5a54c' : '#f2b544';
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: e.r * 0.3, r1: e.r * 1.25, t: 0, life: 0.32, color: col, w: 2.5 });
          sparkBurst(e.x, e.y, col, 7, 90, 2);
          break;
        }
        case 'hit':
          if (effects.length < 220) sparkBurst(e.x, e.y, TOWER_COLOR[e.type] || '#cfeee4', 2, 60, 1.4);
          break;
        case 'chain':
          addEffect({ kind: 'bolt', pts: e.pts, t: 0, life: 0.16, seed: Math.floor(rrng() * 1e9) });
          break;
        case 'frost':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 4, r1: 20, t: 0, life: 0.28, color: '#8fd0f2', w: 1.6 });
          sparkBurst(e.x, e.y, '#c8ecff', 3, 50, 1.6);
          break;
        case 'stun':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 8, r1: e.r || 30, t: 0, life: 0.4, color: '#f5e05a', w: 2 });
          break;
        case 'mine':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 3, r1: 26, t: 0, life: 0.3, color: '#f5a54c', w: 2.4 });
          sparkBurst(e.x, e.y, '#f5c86c', 6, 110, 2);
          break;
        case 'sunwell':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 20, r1: 120, t: 0, life: 0.5, color: 'rgba(255,233,168,0.8)', w: 2 });
          break;
        case 'entangle':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: e.r * 0.5, r1: e.r, t: 0, life: 0.45, color: 'rgba(216,232,224,0.9)', w: 2 });
          break;
        case 'enrage':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 10, r1: 55, t: 0, life: 0.45, color: '#f25a5a', w: 3 });
          sparkBurst(e.x, e.y, '#f25a8a', 10, 130, 2.4);
          shakeT = 0.3; shakeMag = 4;
          break;
        case 'leak':
          leakPulse = 1;
          shakeT = 0.4; shakeMag = 7;
          addEffect({ kind: 'ring', x: HEART.x, y: HEART.y, r0: 20, r1: 90, t: 0, life: 0.55, color: '#f2635c', w: 3 });
          break;
        case 'death': {
          const def = ENEMIES[e.type];
          const col = def ? def.color : '#cfeee4';
          if (e.boss) {
            addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 10, r1: 130, t: 0, life: 0.7, color: '#f25a8a', w: 4 });
            sparkBurst(e.x, e.y, col, 26, 170, 3);
            shakeT = 0.55; shakeMag = 9;
          } else {
            sparkBurst(e.x, e.y, col, 7, 80, 2);
            addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 2, r1: def ? def.r * 2 : 16, t: 0, life: 0.25, color: col, w: 1.4 });
          }
          break;
        }
        case 'wavestart': {
          let sub = '';
          if (e.boss) sub = 'THE BLIGHTLORD APPROACHES';
          else {
            for (const [type, w] of Object.entries(FIRST_SEEN)) {
              if (w === e.n) sub = 'New: ' + ENEMIES[type].name;
            }
          }
          banner = { text: 'WAVE ' + e.n, sub, t: 0, life: 2.4 };
          break;
        }
        case 'wavewon':
          addEffect({ kind: 'text', x: HEART.x, y: HEART.y - 60, str: '+' + e.bonus + ' gold', color: '#f5c86c', t: 0, life: 1.2 });
          break;
        case 'build':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 4, r1: 26, t: 0, life: 0.35, color: TOWER_COLOR[e.type], w: 2.4 });
          sparkBurst(e.x, e.y, TOWER_COLOR[e.type], 6, 70, 1.8);
          break;
        case 'upgrade':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 18, r1: 5, t: 0, life: 0.35, color: '#e3c8ff', w: 2 });
          for (let i = 0; i < 5; i++) {
            addEffect({ kind: 'spark', x: e.x + (rrng() - 0.5) * 20, y: e.y + 8, vx: (rrng() - 0.5) * 20, vy: -60 - rrng() * 50, t: 0, life: 0.5, color: '#e3c8ff', size: 1.8 });
          }
          break;
        case 'sell':
          addEffect({ kind: 'ring', x: e.x, y: e.y, r0: 22, r1: 4, t: 0, life: 0.3, color: 'rgba(160,160,160,0.8)', w: 2 });
          break;
      }
    }
  }

  // ---------------------------------------------------------------- draw pieces
  function drawPath() {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(PATH[0].x, PATH[0].y);
    for (let i = 1; i < PATH.length; i++) ctx.lineTo(PATH[i].x, PATH[i].y);
    ctx.strokeStyle = '#081410'; ctx.lineWidth = 46; ctx.setLineDash([]); ctx.stroke();
    ctx.strokeStyle = '#12291e'; ctx.lineWidth = 37; ctx.stroke();
    ctx.strokeStyle = 'rgba(89,242,200,0.16)'; ctx.lineWidth = 2;
    ctx.setLineDash([9, 15]); ctx.lineDashOffset = -time * 22; ctx.stroke();
    ctx.setLineDash([]);
    // spawn gate
    const gx = 4, gy = PATH[1].y;
    ctx.fillStyle = '#1a0f2a';
    ctx.beginPath(); ctx.ellipse(gx, gy, 16, 30, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(176,108,245,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(gx, gy, 16, 30, 0, 0, 7); ctx.stroke();
  }

  function drawHeart(g) {
    const bright = 0.3 + 0.7 * Math.max(0, g.lives) / START_LIVES;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    // glow
    const gr = ctx.createRadialGradient(HEART.x, HEART.y, 4, HEART.x, HEART.y, 70);
    gr.addColorStop(0, `rgba(89,242,200,${0.30 * bright + 0.08 * pulse})`);
    gr.addColorStop(1, 'rgba(89,242,200,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(HEART.x, HEART.y, 70, 0, 7); ctx.fill();
    // trunk
    ctx.strokeStyle = '#3a2c1e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(HEART.x, HEART.y + 26); ctx.quadraticCurveTo(HEART.x - 4, HEART.y + 6, HEART.x, HEART.y - 8); ctx.stroke();
    // canopy
    const leaf = `rgba(${Math.round(40 + 60 * bright)},${Math.round(150 + 90 * bright)},${Math.round(110 + 60 * bright)},0.95)`;
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(HEART.x - 14, HEART.y - 14, 15, 0, 7);
    ctx.arc(HEART.x + 13, HEART.y - 12, 13, 0, 7);
    ctx.arc(HEART.x, HEART.y - 28, 16, 0, 7);
    ctx.fill();
    // heart ring
    ctx.strokeStyle = `rgba(89,242,200,${0.25 + 0.25 * pulse * bright})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(HEART.x, HEART.y - 6, 34 + pulse * 3, 0, 7); ctx.stroke();
    if (leakPulse > 0.01) {
      ctx.strokeStyle = `rgba(242,99,92,${leakPulse * 0.8})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(HEART.x, HEART.y - 6, 40 + (1 - leakPulse) * 40, 0, 7); ctx.stroke();
    }
  }

  function drawSpots(g, opts) {
    const taken = new Set(g.towers.map(t => t.spot));
    for (let i = 0; i < SPOTS.length; i++) {
      if (taken.has(i)) continue;
      const s = SPOTS[i];
      const hovered = opts.armed && opts.hoverSpot === i;
      ctx.strokeStyle = hovered ? 'rgba(89,242,200,0.85)' : 'rgba(89,242,200,0.28)';
      ctx.lineWidth = hovered ? 2 : 1.2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.arc(s.x, s.y, 17, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = hovered ? 'rgba(89,242,200,0.7)' : 'rgba(89,242,200,0.35)';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 4); ctx.lineTo(s.x + 4, s.y); ctx.lineTo(s.x, s.y + 4); ctx.lineTo(s.x - 4, s.y);
      ctx.fill();
    }
  }

  function drawTower(g, t, opts) {
    const selected = opts.selected === t;
    if (selected) {
      const r = rangeOf(t.def);
      if (r > 0) {
        ctx.fillStyle = 'rgba(89,242,200,0.05)';
        ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(89,242,200,0.45)'; ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]); ctx.lineDashOffset = -time * 10;
        ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    // aura/zone footprints
    if (t.type === 'snare') {
      ctx.fillStyle = 'rgba(216,232,224,0.05)';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.def.zone, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(216,232,224,0.16)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.def.zone, 0, 7); ctx.stroke();
    }
    if (t.type === 'lantern') {
      const gr = ctx.createRadialGradient(t.x, t.y, 6, t.x, t.y, t.def.reveal);
      gr.addColorStop(0, 'rgba(245,165,76,0.10)'); gr.addColorStop(1, 'rgba(245,165,76,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.def.reveal, 0, 7); ctx.fill();
    }
    ctx.save();
    ctx.translate(t.x, t.y);
    drawTowerArt(ctx, t.type, t, 1, time);
    ctx.restore();
    // upgrade pips
    if (t.owned.length) {
      ctx.fillStyle = '#f5c86c';
      for (let i = 0; i < t.owned.length; i++) {
        ctx.beginPath(); ctx.arc(t.x - 8 + i * 8, t.y + 21, 2.2, 0, 7); ctx.fill();
      }
    }
  }

  function drawGhost(opts) {
    if (!opts.armed || opts.hoverSpot == null) return;
    const s = SPOTS[opts.hoverSpot];
    const def = TOWERS[opts.armed];
    const okBuild = opts.hoverValid;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(s.x, s.y);
    drawTowerArt(ctx, opts.armed, { owned: [], angle: -Math.PI / 2, stunned: false }, 1, time);
    ctx.restore();
    const r = rangeOf(def);
    ctx.strokeStyle = okBuild ? 'rgba(89,242,200,0.55)' : 'rgba(242,99,92,0.7)';
    ctx.fillStyle = okBuild ? 'rgba(89,242,200,0.06)' : 'rgba(242,99,92,0.07)';
    ctx.lineWidth = 1.5;
    if (r > 0) { ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill(); ctx.stroke(); }
    if (!okBuild) {
      ctx.strokeStyle = 'rgba(242,99,92,0.9)'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x - 9, s.y - 9); ctx.lineTo(s.x + 9, s.y + 9);
      ctx.moveTo(s.x + 9, s.y - 9); ctx.lineTo(s.x - 9, s.y + 9);
      ctx.stroke();
    }
  }

  function travelAngle(e) {
    const tgt = PATH[Math.min(e.wp, PATH.length - 1)];
    return Math.atan2(tgt.y - e.y, tgt.x - e.x);
  }

  function drawEnemy(e) {
    const d = e.def, x = e.x, y = e.y, r = d.r;
    ctx.save();
    if (d.flying) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x + 5, y + 13, r * 0.8, r * 0.34, 0, 0, 7); ctx.fill();
    }
    // burrowed: dirt mound only (unless revealed)
    if (d.burrow && !e.surfaced && !e.revealed) {
      ctx.fillStyle = '#241a10';
      ctx.beginPath(); ctx.ellipse(x, y + 3, r * 1.15, r * 0.62, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(216,164,90,0.5)';
      for (let i = 0; i < 3; i++) {
        const px = x + Math.sin(time * 5 + i * 2.1 + e.id) * r * 0.7;
        ctx.beginPath(); ctx.arc(px, y - 2 - (i % 2) * 3, 1.3, 0, 7); ctx.fill();
      }
      ctx.restore();
      return;
    }
    let alpha = 1;
    if (d.phase && e.phasing) alpha = 0.2;
    else if (d.phase) alpha = 0.6 + 0.4 * Math.sin(time * 3 + e.id);
    ctx.globalAlpha = alpha;
    if (e.revealed && d.burrow) {
      ctx.strokeStyle = 'rgba(245,165,76,0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.stroke();
    }
    const ang = travelAngle(e);
    const col = d.color;

    if (e.type === 'crawler') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.4;
      for (let i = -1; i <= 1; i++) {
        const wig = Math.sin(time * 12 + e.id + i) * 2;
        ctx.beginPath(); ctx.moveTo(i * 5, -r * 0.6); ctx.lineTo(i * 5 + wig, -r * 0.6 - 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i * 5, r * 0.6); ctx.lineTo(i * 5 - wig, r * 0.6 + 5); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(r * 0.55, -2, 1.6, 0, 7); ctx.arc(r * 0.55, 2, 1.6, 0, 7); ctx.fill();
      ctx.restore();
    } else if (e.type === 'skitter') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(216,232,106,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-r - 6, -2); ctx.lineTo(-r - 1, -2); ctx.moveTo(-r - 8, 2); ctx.lineTo(-r - 1, 2); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(r * 1.3, 0); ctx.lineTo(-r * 0.7, -r * 0.62); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.7, r * 0.62);
      ctx.fill();
      ctx.restore();
    } else if (e.type === 'husk') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = col;
      hexPath(ctx, 0, 0, r); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, -1.2, 1.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.4, 1.8, 0, 7); ctx.fill();
      if (e.shredT > 0) {
        ctx.strokeStyle = 'rgba(242,163,92,0.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.3); ctx.lineTo(0, r * 0.2); ctx.lineTo(r * 0.4, -r * 0.4); ctx.stroke();
      }
      ctx.restore();
    } else if (e.type === 'moth') {
      const flap = Math.sin(time * 16 + e.id) * 0.55;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = 'rgba(126,200,242,0.65)';
      ctx.save(); ctx.rotate(-flap);
      ctx.beginPath(); ctx.ellipse(-r * 0.9, 0, r * 1.05, r * 0.55, -0.4, 0, 7); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.rotate(flap);
      ctx.beginPath(); ctx.ellipse(r * 0.9, 0, r * 1.05, r * 0.55, 0.4, 0, 7); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#4a6a8a';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.32, r * 0.75, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a6a8a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-1, -r * 0.7); ctx.lineTo(-3, -r * 1.15); ctx.moveTo(1, -r * 0.7); ctx.lineTo(3, -r * 1.15); ctx.stroke();
      ctx.restore();
    } else if (e.type === 'leech') {
      const wob = 1 + Math.sin(time * 6 + e.id) * 0.09;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(x, y, r * wob, r * 0.74 * (2 - wob), 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.25, 1.7, 0, 7); ctx.fill();
      const hp2 = (time * 1.2 + e.id * 0.3) % 1;
      ctx.strokeStyle = `rgba(242,126,157,${0.4 * (1 - hp2)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, r + 4 + hp2 * 10, 0, 7); ctx.stroke();
    } else if (e.type === 'burrower') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(r * 0.5, 0, r * 0.55, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-r * 0.15, 0, r * 0.72, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-r * 0.85, Math.sin(time * 8 + e.id) * 1.5, r * 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.arc(r * 0.7, -1.5, 1.3, 0, 7); ctx.arc(r * 0.7, 1.5, 1.3, 0, 7); ctx.fill();
      ctx.restore();
    } else if (e.type === 'splitter' || e.type === 'spite') {
      const wob = 1 + Math.sin(time * 7 + e.id) * 0.12;
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y + r * 0.15, r * 0.72 * wob, 0, 7);
      ctx.arc(x + r * 0.35, y - r * 0.2, r * 0.6 / wob, 0, 7);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.arc(x - r * 0.2, y, 1.6, 0, 7); ctx.arc(x + r * 0.3, y - r * 0.1, 1.4, 0, 7); ctx.fill();
    } else if (e.type === 'sporeling') {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, 7); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.3;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + time * 0.8;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
        ctx.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25);
        ctx.stroke();
      }
      if (Math.sin(time * 9 + e.id) > 0.3) {
        ctx.fillStyle = '#fff2b0';
        ctx.beginPath(); ctx.arc(x, y - r - 2, 1.6, 0, 7); ctx.fill();
      }
    } else if (e.type === 'wraith') {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 0.85, Math.PI, 0); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - r * 0.85, y - r * 0.25);
      for (let i = 0; i < 3; i++) {
        const px = x - r * 0.85 + (i + 0.5) * (r * 1.7 / 3);
        const py = y + r * 0.75 + Math.sin(time * 6 + i * 2 + e.id) * 2.5;
        ctx.quadraticCurveTo(px, py, x - r * 0.85 + (i + 1) * (r * 1.7 / 3), y - r * 0.25 + (i === 2 ? 0 : r * 0.3));
      }
      ctx.fill();
      ctx.fillStyle = 'rgba(20,10,40,0.8)';
      ctx.beginPath(); ctx.arc(x - 3, y - r * 0.35, 1.5, 0, 7); ctx.arc(x + 3, y - r * 0.35, 1.5, 0, 7); ctx.fill();
      if (e.phasing) {
        ctx.strokeStyle = 'rgba(200,180,242,0.5)'; ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (e.type === 'blightlord') {
      const jit = e.enraged ? Math.sin(time * 30) * 1.6 : 0;
      ctx.save(); ctx.translate(x + jit, y); ctx.rotate(ang);
      if (e.enraged) {
        const gr = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.1);
        gr.addColorStop(0, 'rgba(242,90,90,0.35)'); gr.addColorStop(1, 'rgba(242,90,90,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, 7); ctx.fill();
      }
      ctx.fillStyle = e.enraged ? '#c83a62' : col;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.68, -1.3, 1.3); ctx.stroke();
      // horns
      ctx.fillStyle = '#2a1020';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.75); ctx.lineTo(-r * 1.05, -r * 1.5); ctx.lineTo(-r * 0.1, -r * 0.95);
      ctx.moveTo(r * 0.5, -r * 0.75); ctx.lineTo(r * 1.05, -r * 1.5); ctx.lineTo(r * 0.1, -r * 0.95);
      ctx.fill();
      // eyes
      ctx.fillStyle = e.enraged ? '#ffd2d2' : '#ffe9a8';
      ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.22, 2.6, 0, 7); ctx.arc(r * 0.45, r * 0.22, 2.6, 0, 7); ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }

    // status overlays
    ctx.globalAlpha = 1;
    if (e.slowT > 0 && e.slowMul < 1) {
      ctx.fillStyle = 'rgba(143,208,242,0.22)';
      ctx.beginPath(); ctx.arc(x, y, r + 2, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(200,236,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.8, y - r - 3); ctx.lineTo(x - r * 0.8 + 2.4, y - r - 7); ctx.lineTo(x - r * 0.8 + 4.8, y - r - 3);
      ctx.fill();
    }
    if (e.rootT > 0) {
      ctx.strokeStyle = 'rgba(126,207,90,0.8)'; ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (e.venomT > 0) {
      ctx.fillStyle = '#9be85a';
      for (let i = 0; i < 3; i++) {
        const a = time * 4 + (i / 3) * Math.PI * 2 + e.id;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), 1.6, 0, 7); ctx.fill();
      }
    }
    if (e.overchargeT > 0) {
      ctx.strokeStyle = 'rgba(227,200,255,0.9)'; ctx.lineWidth = 1.2;
      const a = time * 8 + e.id;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
      ctx.lineTo(x + Math.cos(a) * (r + 7) + 2, y + Math.sin(a) * (r + 7) - 2);
      ctx.stroke();
    }
    if (e.burns && e.burns.length) {
      ctx.fillStyle = `rgba(242,126,61,${0.6 + 0.4 * Math.sin(time * 14 + e.id)})`;
      ctx.beginPath();
      ctx.arc(x - 3 + Math.sin(time * 11 + e.id) * 2, y - r - 4, 2, 0, 7);
      ctx.arc(x + 3, y - r - 6 + Math.cos(time * 13) * 2, 1.6, 0, 7);
      ctx.fill();
    }
    if (e.flashT > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.65, e.flashT * 4)})`;
      ctx.beginPath(); ctx.arc(x, y, r + 1, 0, 7); ctx.fill();
    }
    // hp bar (not for the boss — it gets the top bar)
    if (!d.boss && e.hp < e.maxHp) {
      const pct = Math.max(0, e.hp / e.maxHp);
      const bw = r * 2.2;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - bw / 2, y - r - 10, bw, 3.6);
      ctx.fillStyle = pct > 0.5 ? '#7ecf5a' : pct > 0.25 ? '#f5c86c' : '#f2635c';
      ctx.fillRect(x - bw / 2, y - r - 10, bw * pct, 3.6);
    }
    ctx.restore();
  }

  function drawProjectiles(g) {
    for (const p of g.projectiles) {
      if (p.kind === 'shot') {
        const col = TOWER_COLOR[p.tower.type] || '#cfeee4';
        const d = Math.hypot(p.dx, p.dy) || 1;
        const ux = p.dx / d, uy = p.dy / d;
        ctx.strokeStyle = col; ctx.lineWidth = p.pierce > 1 ? 2.6 : 1.8; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - ux * 5, p.y - uy * 5);
        ctx.lineTo(p.x + ux * 5, p.y + uy * 5);
        ctx.stroke();
      } else {
        const dd = Math.hypot(p.tx - p.x, p.ty - p.y);
        const h = Math.min(34, dd * 0.32);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 3.4, 1.6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = p.tower.type === 'acid' ? '#b8e04c' : '#f5a54c';
        ctx.beginPath(); ctx.arc(p.x, p.y - h - 4, p.tower.type === 'acid' ? 4 : 5, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath(); ctx.arc(p.x - 1.4, p.y - h - 5.4, 1.3, 0, 7); ctx.fill();
      }
    }
  }

  function drawPuddles(g) {
    for (const pd of g.puddles) {
      const a = Math.min(1, pd.t / 0.6) * 0.4;
      const col = pd.kind === 'fire' ? '242,126,61' : '184,224,76';
      ctx.fillStyle = `rgba(${col},${a * 0.5})`;
      ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, 7); ctx.fill();
      ctx.strokeStyle = `rgba(${col},${a})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, 7); ctx.stroke();
      ctx.fillStyle = `rgba(${col},${a * 0.8})`;
      for (let i = 0; i < 3; i++) {
        const ang = time * 1.5 + (i / 3) * Math.PI * 2 + pd.x;
        ctx.beginPath();
        ctx.arc(pd.x + Math.cos(ang) * pd.r * 0.5, pd.y + Math.sin(ang) * pd.r * 0.5, 1.6, 0, 7);
        ctx.fill();
      }
    }
  }

  function drawEffects(dt) {
    const keep = [];
    for (const e of effects) {
      e.t += dt;
      if (e.t >= e.life) continue;
      const k = e.t / e.life;
      if (e.kind === 'ring') {
        ctx.strokeStyle = e.color;
        ctx.globalAlpha = 1 - k;
        ctx.lineWidth = e.w * (1 - k * 0.5);
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r0 + (e.r1 - e.r0) * k, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (e.kind === 'spark') {
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.vy += 60 * dt;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (1 - k * 0.6), 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (e.kind === 'bolt') {
        const jr = mulberry32(e.seed);
        ctx.globalAlpha = 1 - k;
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass === 0 ? 'rgba(176,108,245,0.5)' : '#e3c8ff';
          ctx.lineWidth = pass === 0 ? 4 : 1.4;
          ctx.beginPath();
          for (let i = 0; i < e.pts.length - 1; i++) {
            const a = e.pts[i], b = e.pts[i + 1];
            if (pass === 0) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); continue; }
            const segs = 4;
            ctx.moveTo(a.x, a.y);
            for (let s = 1; s <= segs; s++) {
              const f = s / segs;
              const jx = s < segs ? (jr() - 0.5) * 10 : 0;
              const jy = s < segs ? (jr() - 0.5) * 10 : 0;
              ctx.lineTo(a.x + (b.x - a.x) * f + jx, a.y + (b.y - a.y) * f + jy);
            }
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (e.kind === 'text') {
        ctx.globalAlpha = 1 - k * k;
        ctx.fillStyle = e.color;
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(e.str, e.x, e.y - k * 34);
        ctx.globalAlpha = 1;
      }
      keep.push(e);
    }
    effects.length = 0;
    effects.push(...keep);
  }

  function drawBanner() {
    if (!banner) return;
    banner.t += 1 / 60;
    if (banner.t >= banner.life) { banner = null; return; }
    const t = banner.t;
    const a = t < 0.25 ? t / 0.25 : t > banner.life - 0.5 ? (banner.life - t) / 0.5 : 1;
    const pop = t < 0.25 ? 1.12 - 0.12 * (t / 0.25) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(WORLD.w / 2, 190);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillStyle = '#cfeee4';
    ctx.shadowColor = 'rgba(89,242,200,0.6)'; ctx.shadowBlur = 24;
    ctx.fillText(banner.text, 0, 0);
    ctx.shadowBlur = 0;
    if (banner.sub) {
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillStyle = banner.sub.startsWith('THE BLIGHTLORD') ? '#f25a8a' : '#f5c86c';
      ctx.fillText(banner.sub, 0, 34);
    }
    ctx.restore();
  }

  function drawBossBar(g) {
    const boss = g.enemies.find(e => !e.dead && e.def.boss);
    if (!boss) return;
    const bw = 460, bx = WORLD.w / 2 - bw / 2, by = 30;
    const pct = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = 'rgba(4,10,12,0.75)';
    ctx.fillRect(bx - 4, by - 4, bw + 8, 22);
    ctx.strokeStyle = boss.enraged
      ? `rgba(242,90,90,${0.6 + 0.4 * Math.sin(time * 10)})`
      : 'rgba(242,90,138,0.7)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(bx - 4, by - 4, bw + 8, 22);
    const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    gr.addColorStop(0, boss.enraged ? '#f25a5a' : '#f25a8a');
    gr.addColorStop(1, '#b06cf5');
    ctx.fillStyle = gr;
    ctx.fillRect(bx, by, bw * pct, 14);
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfeee4';
    ctx.fillText(boss.enraged ? 'BLIGHTLORD — ENRAGED' : 'BLIGHTLORD', WORLD.w / 2, by - 9);
  }

  function drawSpores(dt) {
    for (const s of spores) {
      s.y -= s.vy * dt;
      s.x += Math.sin(time * 0.8 + s.ph) * 8 * dt;
      if (s.y < -6) { s.y = WORLD.h + 6; s.x = rrng() * WORLD.w; }
      ctx.fillStyle = `rgba(${s.hue},${s.a * (0.6 + 0.4 * Math.sin(time * 2 + s.ph))})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.sz, 0, 7); ctx.fill();
    }
  }

  // ---------------------------------------------------------------- main draw
  function draw(g, opts = {}) {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, now - (lastT || now));
    lastT = now;
    time += dt;
    if (shakeT > 0) shakeT -= dt;
    if (leakPulse > 0) leakPulse = Math.max(0, leakPulse - dt * 1.6);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04080b';
    ctx.fillRect(0, 0, cw, ch);

    let sx = 0, sy = 0;
    if (shakeT > 0) {
      const m = shakeMag * (shakeT / 0.4);
      sx = (rrng() - 0.5) * m * 2;
      sy = (rrng() - 0.5) * m * 2;
    }
    ctx.save();
    ctx.translate(ox + sx * scale, oy + sy * scale);
    ctx.scale(scale, scale);
    ctx.beginPath(); ctx.rect(0, 0, WORLD.w, WORLD.h); ctx.clip();

    ctx.drawImage(bg, 0, 0);
    drawSpores(dt);
    drawPath();
    drawPuddles(g);
    drawSpots(g, opts);
    drawHeart(g);
    for (const t of g.towers) drawTower(g, t, opts);
    drawGhost(opts);
    for (const e of g.enemies) if (!e.dead) drawEnemy(e);
    drawProjectiles(g);
    drawEffects(dt);
    drawBanner();
    drawBossBar(g);

    if (leakPulse > 0.01) {
      const vg = ctx.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.3, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.65);
      vg.addColorStop(0, 'rgba(242,99,92,0)');
      vg.addColorStop(1, `rgba(242,99,92,${leakPulse * 0.4})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    }
    if (opts.paused && g.phase !== 'won' && g.phase !== 'lost') {
      ctx.fillStyle = 'rgba(4,8,11,0.35)';
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
      ctx.font = '800 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(207,238,228,0.8)';
      ctx.fillText('PAUSED', WORLD.w / 2, WORLD.h / 2);
    }
    ctx.restore();
  }

  return { resize, draw, feed, toWorld, get time() { return time; } };
}