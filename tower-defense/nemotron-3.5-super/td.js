// Globals set by sim.js: Sim, TOWERS, SPOTS, PATH, TILE, TPS, ENEMIES, mkTower, towerDef

const COLS = 24;
const ROWS = 18;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;

const film = location.search.includes('film=1');

const canvas = document.createElement('canvas');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
document.body.appendChild(canvas);
const ctx = canvas.getContext('2d');

const ui = document.createElement('div');
ui.style.position = 'absolute';
ui.style.top = '10px';
ui.style.left = '10px';
ui.style.right = '10px';
ui.style.bottom = '10px';
ui.style.pointerEvents = 'none';
ui.style.fontFamily = 'monospace';
ui.style.color = '#fff';
ui.style.textShadow = '1px 1px 2px #000';
document.body.appendChild(ui);

const sim = new Sim(1);

let selectedTowerId = 'zip';
let hoveredTower = null;
let paused = false;
let speed = 1;
let gameOver = false;
let won = false;
let filmOrders = [];
let filmIdx = 0;
let filmDone = false;

const towerKeyMap = {'1':'zip','2':'harpoon','3':'depth','4':'ink','5':'eel','6':'glow'};

function getSpotAt(mx, my) {
  const x = Math.floor(mx / TILE);
  const y = Math.floor(my / TILE);
  return SPOTS.find(s => s.x === x && s.y === y) || null;
}

function getTowerAt(mx, my) {
  const x = Math.floor(mx / TILE);
  const y = Math.floor(my / TILE);
  return sim.towers.find(t => t.x === x && t.y === y) || null;
}

function buildTower(towerId, spot) {
  const def = towerDef(towerId);
  if (!def || sim.money < def.cost) return false;
  const existing = sim.towers.find(t => t.x === spot.x && t.y === spot.y);
  if (existing) return false;
  sim.money -= def.cost;
  sim.towers.push(mkTower(towerId, spot.x, spot.y));
  return true;
}

function upgradeTower(t) {
  const def = towerDef(t.id);
  const next = t.level === 0 ? def.up1 : t.level === 1 ? def.up2 : null;
  if (!next || sim.money < next.cost) return false;
  sim.money -= next.cost;
  if (t.id === 'zip' && t.level === 0) t.armorPierce = true;
  if (t.id === 'harpoon' && t.level === 0) t.pierce = 3;
  if (t.id === 'harpoon' && t.level === 1) t.spotter = true;
  if (t.id === 'depth' && t.level === 0) t.cluster = true;
  if (t.id === 'depth' && t.level === 1) t.napalm = true;
  if (t.id === 'ink' && t.level === 1) t.flashFreeze = true;
  if (t.id === 'eel' && t.level === 0) t.chains = 4;
  if (t.id === 'eel' && t.level === 1) t.surge = true;
  if (t.id === 'glow' && t.level === 0) t.overclock = true;
  if (t.id === 'glow' && t.level === 1) t.focus = true;
  t.level++;
  t.spent += next.cost;
  return true;
}

function sellTower(t) {
  sim.money += Math.floor(t.spent * 0.75);
  sim.towers = sim.towers.filter(tt => tt !== t);
}

function loadFilmOrders() {
  fetch('win.json').then(r => r.json()).then(orders => {
    filmOrders = [...orders].sort((a, b) => a.wave - b.wave);
    filmIdx = 0;
  });
}

function processFilmOrders() {
  while (filmIdx < filmOrders.length && filmOrders[filmIdx].wave <= sim.wave) {
    const o = filmOrders[filmIdx];
    if (o.action === 'build') {
      const spot = SPOTS.find(s => s.x === o.x && s.y === o.y);
      if (spot) buildTower(o.tower, spot);
    } else if (o.action === 'upgrade') {
      const t = sim.towers.find(tt => tt.x === o.x && tt.y === o.y && tt.id === o.tower);
      if (t) upgradeTower(t);
    }
    filmIdx++;
  }
}

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let audioReady = false;

function initAudio() {
  if (!audioReady) { audioCtx.resume(); audioReady = true; }
}

function playShoot(towerId) {
  if (!audioReady) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  let freq1, freq2, type, dur, gainV;
  if (towerId === 'zip') { type = 'square'; freq1 = 400; freq2 = 100; dur = 0.05; gainV = 0.05; }
  else if (towerId === 'harpoon') { type = 'sawtooth'; freq1 = 150; freq2 = 50; dur = 0.1; gainV = 0.1; }
  else if (towerId === 'depth') { type = 'sine'; freq1 = 60; freq2 = 30; dur = 0.2; gainV = 0.15; }
  else if (towerId === 'ink') { type = 'triangle'; freq1 = 200; freq2 = 100; dur = 0.08; gainV = 0.05; }
  else if (towerId === 'eel') { type = 'sine'; freq1 = 800; freq2 = 400; dur = 0.05; gainV = 0.08; }
  else { type = 'sine'; freq1 = 300; freq2 = 600; dur = 0.05; gainV = 0.05; }
  osc.type = type;
  osc.frequency.setValueAtTime(freq1, now);
  if (freq2 > freq1) osc.frequency.linearRampToValueAtTime(freq2, now + dur);
  else osc.frequency.exponentialRampToValueAtTime(freq2, now + dur);
  gain.gain.setValueAtTime(gainV, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.start(now);
  osc.stop(now + dur);
}

function playKill() {
  if (!audioReady) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(800, now);
  osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.start(now);
  osc.stop(now + 0.1);
}

function playLeak() {
  if (!audioReady) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(100, now);
  osc.frequency.linearRampToValueAtTime(50, now + 0.3);
  gain.gain.setValueAtTime(0.2, now);
  gain.gain.linearRampToValueAtTime(0.001, now + 0.3);
  osc.start(now);
  osc.stop(now + 0.3);
}

function playWaveStart() {
  if (!audioReady) return;
  const now = audioCtx.currentTime;
  [440, 554, 659, 880].forEach((f, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  });
}

function draw() {
  ctx.fillStyle = '#050a0d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.strokeStyle = '#1a3a4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < PATH.length - 1; i++) {
    ctx.lineTo(PATH[i].x * TILE + TILE / 2, PATH[i].y * TILE + TILE / 2);
  }
  ctx.lineTo(PATH[PATH.length - 1].x * TILE + TILE / 2, PATH[PATH.length - 1].y * TILE + TILE / 2);
  ctx.stroke();

  for (const s of SPOTS) {
    const t = sim.towers.find(t => t.x === s.x && t.y === s.y);
    if (t) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(s.x * TILE + TILE / 2, s.y * TILE + TILE / 2, TILE * 0.35, 0, Math.PI * 2);
      ctx.fill();
      if (t.level > 0) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.level, s.x * TILE + TILE / 2, s.y * TILE + TILE / 2 + 2);
      }
    } else if (hoveredTower && hoveredTower.x === s.x && hoveredTower.y === s.y) {
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(s.x * TILE, s.y * TILE, TILE, TILE);
    } else if (selectedTowerId) {
      const def = towerDef(selectedTowerId);
      if (sim.money >= def.cost) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(s.x * TILE, s.y * TILE, TILE, TILE);
      }
    }
  }

  for (const p of sim.patches) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  for (const p of sim.projectiles) {
    ctx.fillStyle = p.kind === 'depth' ? '#ff9f1c' : p.kind === 'ink' ? '#7209b7' : '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const e of sim.enemies) {
    if (e.dead || e.leaked) continue;
    if (e.phase && e.phaseOn) ctx.globalAlpha = 0.4;
    const hpPct = e.hp / e.maxHp;
    const color = e.kind === 'fry' ? '#4cc9f0' : e.kind === 'dart' ? '#00f2ff' : e.kind === 'goliath' ? '#f72585' : e.kind === 'shoe' ? '#ff9f1c' : e.kind === 'oyster' ? '#7209b7' : e.kind === 'leech' ? '#ccff00' : e.kind === 'nest' ? '#ff00ff' : e.kind === 'ghost' ? '#ffffff' : e.kind === 'jelly' ? '#00ffff' : '#ff9f1c';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.fillRect(e.x - 8, e.y - 12, 16, 4);
    ctx.fillStyle = '#0f0';
    ctx.fillRect(e.x - 8, e.y - 12, 16 * hpPct, 4);
    if (e.shield > 0) {
      ctx.strokeStyle = '#bfdbfe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (e.stealth) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  for (const f of sim.floats) {
    ctx.fillStyle = f.color;
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
}

function drawUI() {
  const waveName = sim.waveDef ? sim.waveDef.name : `Wave ${sim.wave}`;
  let html = `<div style="background:rgba(0,0,0,0.7);padding:10px;border-radius:8px;display:inline-block;min-width:300px;">`;
  html += `<strong>Wave ${sim.wave}</strong> - ${waveName} | Lives: <span style="color:${sim.lives <= 5 ? '#f72585' : '#fff'}">${sim.lives}</span> | Money: $${sim.money}`;
  html += ` | Speed: <span id="speed">${speed}x</span> | ${paused ? 'PAUSED' : ''}`;
  html += ` | Selected: ${selectedTowerId} (${towerDef(selectedTowerId).name}, $${towerDef(selectedTowerId).cost})`;
  html += ` | Towers: ${sim.towers.length}`;
  if (hoveredTower) {
    const def = towerDef(hoveredTower.id);
    const next = hoveredTower.level === 0 ? def.up1 : hoveredTower.level === 1 ? def.up2 : null;
    html += ` | Tower: ${def.name} L${hoveredTower.level} | Upgrade: ${next ? `$${next.cost}` : 'max'}`;
  }
  html += ` | ${film ? 'FILM MODE' : ''}`;
  html += `</div>`;
  html += `<div style="margin-top:8px;background:rgba(0,0,0,0.5);padding:8px;border-radius:6px;font-size:12px;">`;
  html += 'Keys: 1-6 tower | Click spot to build | Click tower to upgrade/sell | P pause | 1-3 speed | R reset';
  html += '</div>';
  ui.innerHTML = html;
}

let lastTime = performance.now();
function loop(t) {
  const dt = t - lastTime;
  lastTime = t;

  if (!gameOver && !paused) {
    const steps = Math.round(speed * 60 * (dt / 1000));
    for (let i = 0; i < steps; i++) {
      if (film && !filmDone) {
        processFilmOrders();
      }
      sim.step();
      if (sim.won || sim.over) {
        gameOver = true;
        won = sim.won;
        break;
      }
    }
  }

  draw();
  drawUI();

  if (!gameOver) {
    requestAnimationFrame(loop);
  } else {
    drawUI();
  }
}

canvas.addEventListener('mousedown', e => {
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const spot = getSpotAt(mx, my);
  const tower = getTowerAt(mx, my);
  if (tower) {
    hoveredTower = tower;
    upgradeTower(tower);
  } else if (spot) {
    buildTower(selectedTowerId, spot);
  }
});

canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  hoveredTower = getTowerAt(mx, my);
});

window.addEventListener('keydown', e => {
  initAudio();
  if (e.key >= '1' && e.key <= '6') {
    selectedTowerId = towerKeyMap[e.key];
  } else if (e.key === 'p' || e.key === 'P') {
    paused = !paused;
  } else if (e.key === '1' || e.key === '2' || e.key === '3') {
    speed = parseInt(e.key);
  } else if (e.key === 'r' || e.key === 'R') {
    location.reload();
  } else if (e.key === 'u' || e.key === 'U') {
    if (hoveredTower) upgradeTower(hoveredTower);
  } else if (e.key === 's' || e.key === 'S') {
    if (hoveredTower) sellTower(hoveredTower);
  }
});

if (film) {
  loadFilmOrders();
  document.body.style.background = '#000';
  canvas.style.position = 'absolute';
  canvas.style.top = '0';
  canvas.style.left = '0';
  ui.style.display = 'none';
}

window.__td = {
  play: Sim.play,
  towers: TOWERS.map(t => ({id: t.id, name: t.name, cost: t.cost})),
  spots: SPOTS
};

requestAnimationFrame(loop);
