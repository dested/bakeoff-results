const PAL = {
  bg0: '#06181a', bg1: '#0b2a29', glass: '#1b4a45', line: '#2b605a',
  ink: '#dff3e7', dim: '#88b7ab', gold: '#f4c861', amber: '#ffd98a',
  danger: '#ff7189', moss: '#79c46a', water: '#6fd6e8', violet: '#c58ce0',
};

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function fillRR(c, x, y, w, h, r, col) { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); }
function strokeRR(c, x, y, w, h, r, col, lw) { rr(c, x, y, w, h, r); c.strokeStyle = col; c.lineWidth = lw || 1; c.stroke(); }
function txt(c, s, x, y, size, col, align, weight) {
  c.font = (weight || 600) + ' ' + size + 'px "Trebuchet MS", "Segoe UI", sans-serif';
  c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillStyle = col; c.fillText(s, x, y);
}
function mono(c, s, x, y, size, col, align) {
  c.font = '600 ' + size + 'px "Consolas", "SF Mono", monospace';
  c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillStyle = col; c.fillText(s, x, y);
}
function glow(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = a === undefined ? 1 : a;
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.globalAlpha = 1;
}

const FX = {
  shots: [], rings: [], parts: [], texts: [], flash: 0, leakFlash: 0, waveBanner: 0, bannerText: '',
  cap: 260,
  handle(evs, game, ui) {
    for (const e of evs) {
      if (e.type === 'shot') {
        if (this.shots.length < 120) this.shots.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, kind: e.kind, tower: e.tower, life: e.kind === 'mortar' ? 0.5 : 0.18, max: e.kind === 'mortar' ? 0.5 : 0.18 });
        Sound.cue(e.kind === 'beam' ? 'beam' : 'shot', TD[e.tower] ? TOWERS.indexOf(TD[e.tower]) : 0);
      } else if (e.type === 'hit') {
        if (e.crit && Math.random() < 0.28) this.parts.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50, life: 0.4, max: 0.4, col: PAL.amber, sz: 2 });
      } else if (e.type === 'boom') {
        this.rings.push({ x: e.x, y: e.y, r: 8, max: e.r, life: 0.5, col: PAL.violet });
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + Math.random();
          this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, life: 0.5, max: 0.5, col: PAL.violet, sz: 2.5 });
        }
        Sound.cue('boom');
      } else if (e.type === 'kill') {
        if (this.parts.length < this.cap) for (let i = 0; i < (e.boss ? 22 : 3); i++) {
          const a = Math.random() * 6.28, s = 30 + Math.random() * 90;
          this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.55, max: 0.55, col: e.boss ? PAL.danger : (ENEMIES[e.t] ? ENEMIES[e.t].color : PAL.moss), sz: e.boss ? 3 : 2 });
        }
        if (e.boss) { this.rings.push({ x: e.x, y: e.y, r: 10, max: 140, life: 0.9, col: PAL.gold }); this.texts.push({ x: e.x, y: e.y - 30, s: 'MONARCH DOWN', life: 1.6, col: PAL.gold, sz: 16 }); }
        Sound.cue('kill');
      } else if (e.type === 'leak') {
        this.leakFlash = 1;
        this.rings.push({ x: FIELD_X + FIELD_W - 10, y: e.y, r: 10, max: 90, life: 0.7, col: PAL.danger });
        this.texts.push({ x: FIELD_X + FIELD_W - 40, y: e.y - 24, s: 'LEAK -' + e.loss, life: 1.4, col: PAL.danger, sz: 15 });
        Sound.cue('leak');
      } else if (e.type === 'build') {
        this.rings.push({ x: e.x, y: e.y, r: 6, max: 46, life: 0.45, col: TD[e.tower] ? TD[e.tower].color : PAL.moss });
        this.parts.push({ x: e.x, y: e.y, vx: 0, vy: -30, life: 0.5, max: 0.5, col: PAL.moss, sz: 3 });
        Sound.cue('build');
      } else if (e.type === 'upgrade') {
        this.rings.push({ x: e.x, y: e.y, r: 8, max: 62, life: 0.6, col: PAL.gold });
        if (this.texts.length > 7) this.texts.shift();
        this.texts.push({ x: e.x, y: e.y - 44, s: UPG[e.up] ? UPG[e.up].name.toUpperCase() : 'UPGRADE', life: 0.9, col: PAL.gold, sz: 9 });
        Sound.cue('upgrade');
      } else if (e.type === 'sell') {
        this.rings.push({ x: e.x, y: e.y, r: 30, max: 8, life: 0.35, col: PAL.dim });
        Sound.cue('sell');
      } else if (e.type === 'snare') {
        this.rings.push({ x: e.x, y: e.y, r: 10, max: e.r, life: 0.45, col: PAL.moss });
      } else if (e.type === 'sporeburst') {
        this.rings.push({ x: e.x, y: e.y, r: 8, max: 105, life: 0.7, col: '#d98ce0' });
      } else if (e.type === 'wave') {
        if (e.wave % 5 === 0 || e.wave === 30) { this.waveBanner = 1.5; this.bannerText = e.wave === 30 ? 'FINAL WAVE' : 'WAVE ' + e.wave; }
        else this.waveBanner = Math.max(this.waveBanner, 0);
        Sound.cue('wave');
      } else if (e.type === 'clear') {
        this.texts.push({ x: VW / 2, y: 90, s: 'WAVE ' + e.wave + ' CLEARED  +' + e.bonus, life: 1.8, col: PAL.moss, sz: 18 });
        Sound.cue('clear');
      } else if (e.type === 'win') { Sound.cue('win'); }
      else if (e.type === 'lose') { Sound.cue('lose'); }
    }
  },
  update(dt) {
    this.flash *= 0.9; this.leakFlash *= 0.94; this.waveBanner = Math.max(0, this.waveBanner - dt);
    for (const a of [this.shots, this.rings, this.parts, this.texts]) {
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        p.life -= dt;
        if (p.life <= 0) { a.splice(i, 1); continue; }
        if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; }
        if (p.max !== undefined && p.r !== undefined && a === this.rings) p.r += (p.max - p.r) * Math.min(1, dt * 7);
        if (a === this.texts) p.y -= 16 * dt;
      }
    }
  },
  draw(c) {
    c.save();
    for (const s of this.shots) {
      const a = Math.min(1, s.life / s.max);
      c.globalAlpha = a * 0.9;
      c.lineWidth = s.kind === 'beam' ? 3 : s.kind === 'chain' ? 2 : 1.6;
      c.strokeStyle = s.kind === 'beam' ? PAL.amber : s.kind === 'chain' ? '#f4c04a' : s.kind === 'mortar' ? PAL.violet : PAL.water;
      if (s.kind === 'beam') { c.shadowBlur = 18; c.shadowColor = PAL.amber; }
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.tx, s.ty); c.stroke();
      c.shadowBlur = 0;
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      c.globalAlpha = Math.min(1, r.life) * 0.65;
      c.strokeStyle = r.col; c.lineWidth = 2;
      c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.stroke();
    }
    c.globalAlpha = 1;
    for (const p of this.parts) {
      c.globalAlpha = Math.min(1, p.life / p.max);
      c.fillStyle = p.col;
      c.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz);
    }
    c.globalAlpha = 1;
    for (const t of this.texts) {
      c.globalAlpha = Math.min(1, t.life);
      txt(c, t.s, t.x, t.y, t.sz, t.col, 'center', 700);
    }
    c.globalAlpha = 1;
    c.restore();
  },
};

const Render = {
  time: 0,
  motes: null,
  initMotes() {
    this.motes = [];
    let s = 424242;
    const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < 90; i++) this.motes.push({ x: r() * VW, y: r() * VH, r: 0.6 + r() * 1.8, s: 4 + r() * 16, p: r() * 6.28 });
  },
  background(c) {
    const g = c.createLinearGradient(0, 0, VW, VH);
    g.addColorStop(0, '#05191c'); g.addColorStop(0.55, PAL.bg1); g.addColorStop(1, '#08201f');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    glow(c, 800, -120, 900, 'rgba(36,110,91,0.30)', 1);
    glow(c, 1500, 900, 700, 'rgba(20,80,95,0.22)', 1);
    c.save();
    c.strokeStyle = 'rgba(90,170,150,0.075)'; c.lineWidth = 1.5;
    for (let x = 0; x <= VW; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, VH); c.stroke(); }
    for (let y = 0; y <= VH; y += 100) { c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke(); }
    c.strokeStyle = 'rgba(120,200,170,0.045)';
    for (let x = -900; x < VW; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + VH, VH); c.stroke(); }
    c.restore();
    if (!this.motes) this.initMotes();
    for (const m of this.motes) {
      const y = (m.y + this.time * m.s * 0.35) % VH;
      const x = m.x + Math.sin(this.time * 0.4 + m.p) * 12;
      c.globalAlpha = 0.16 + 0.16 * Math.sin(this.time * 1.1 + m.p);
      c.fillStyle = PAL.amber;
      c.beginPath(); c.arc(x, y, m.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    c.save();
    c.strokeStyle = 'rgba(70,140,105,0.16)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const x = 90 + i * 230;
      c.beginPath(); c.moveTo(x, 0);
      c.bezierCurveTo(x + 30, 70, x - 24, 110, x + 10, 170 + (i % 3) * 34);
      c.stroke();
      for (let k = 1; k < 4; k++) {
        const yy = 45 + k * 40;
        c.fillStyle = 'rgba(90,170,120,0.13)';
        c.beginPath(); c.ellipse(x + 8 + (k % 2 ? 12 : -12), yy, 12, 5, k % 2 ? 0.4 : -0.4, 0, 7); c.fill();
      }
    }
    c.restore();
  },
  field(c, game, ui) {
    fillRR(c, FIELD_X - 8, FIELD_Y - 8, FIELD_W + 16, FIELD_H + 16, 16, 'rgba(6,26,26,0.72)');
    strokeRR(c, FIELD_X - 8, FIELD_Y - 8, FIELD_W + 16, FIELD_H + 16, 16, 'rgba(120,200,160,0.22)', 2);
    c.save();
    c.beginPath(); c.rect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H); c.clip();
    const g = c.createLinearGradient(0, FIELD_Y, 0, FIELD_Y + FIELD_H);
    g.addColorStop(0, 'rgba(10,38,36,0.9)'); g.addColorStop(1, 'rgba(7,28,30,0.95)');
    c.fillStyle = g; c.fillRect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H);
    c.strokeStyle = 'rgba(100,175,150,0.045)'; c.lineWidth = 1;
    for (let x = FIELD_X; x <= FIELD_X + FIELD_W; x += CELL) { c.beginPath(); c.moveTo(x, FIELD_Y); c.lineTo(x, FIELD_Y + FIELD_H); c.stroke(); }
    for (let y = FIELD_Y; y <= FIELD_Y + FIELD_H; y += CELL) { c.beginPath(); c.moveTo(FIELD_X, y); c.lineTo(FIELD_X + FIELD_W, y); c.stroke(); }
    this.decor(c);
    this.path(c, game);
    this.pads(c, game, ui);
    c.restore();
  },
  decor(c) {
    for (const [cc, r] of DECOR) {
      const x = cx(cc), y = cy(r);
      glow(c, x, y, 34, 'rgba(60,150,170,0.16)', 1);
      c.fillStyle = 'rgba(24,76,86,0.62)';
      c.beginPath(); c.ellipse(x, y, 21, 14, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(120,210,200,0.20)'; c.lineWidth = 1;
      for (let k = 1; k <= 2; k++) { c.beginPath(); c.ellipse(x, y, 21 - k * 5, 14 - k * 3.4, 0, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(105,195,115,0.55)';
      c.beginPath(); c.moveTo(x - 3, y + 1); c.arc(x - 3, y + 1, 8, -0.5, 1.9); c.closePath(); c.fill();
      c.fillStyle = 'rgba(240,190,220,0.7)';
      c.beginPath(); c.arc(x + 4, y - 3, 2, 0, 7); c.fill();
    }
  },
  path(c, game) {
    const pts = PATH_PTS;
    const draw = (w, col, dash) => {
      c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.lineWidth = w; c.strokeStyle = col;
      if (dash) c.setLineDash(dash); else c.setLineDash([]);
      c.stroke(); c.setLineDash([]);
    };
    draw(44, 'rgba(50,90,60,0.30)');
    draw(38, '#1a332c');
    draw(38, 'rgba(90,160,90,0.10)');
    c.save();
    c.setLineDash([7, 15]); c.lineDashOffset = -this.time * 16;
    draw(2, 'rgba(150,215,140,0.28)'); c.restore();
    c.setLineDash([]);
    for (let d = 60; d < PATH_LENGTH; d += 130) {
      const p = posAt(d);
      c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.uy, p.ux));
      c.strokeStyle = 'rgba(160,220,150,0.22)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-5, -6); c.lineTo(2, 0); c.lineTo(-5, 6); c.stroke();
      c.restore();
    }
    const a = PATH_PTS[0], b = PATH_PTS[PATH_PTS.length - 1];
    glow(c, a.x + 8, a.y, 52, 'rgba(110,220,150,0.30)', 1);
    glow(c, b.x - 8, b.y, 62 + Math.sin(this.time * 2) * 8, 'rgba(255,90,110,0.34)', 1);
    c.strokeStyle = PAL.danger; c.lineWidth = 2; c.globalAlpha = 0.75;
    c.beginPath(); c.moveTo(b.x - 6, b.y - 24); c.lineTo(b.x - 6, b.y + 24); c.stroke();
    c.globalAlpha = 1;
  },
  pads(c, game, ui) {
    const sel = ui.shop;
    for (const s of SPOTS) {
      const x = cx(s.x), y = cy(s.y);
      if (game.bySpot.has(s.x + ',' + s.y)) continue;
      const ok = sel && SPOT_SET.has(s.x + ',' + s.y);
      c.fillStyle = ok ? 'rgba(140,225,150,0.30)' : 'rgba(110,180,150,0.13)';
      c.beginPath(); c.arc(x, y, ok ? 2.6 : 1.5, 0, 7); c.fill();
      if (ok) {
        c.strokeStyle = 'rgba(140,225,150,0.14)'; c.lineWidth = 1;
        strokeRR(c, x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 6, 'rgba(140,225,150,0.15)', 1);
      }
    }
  },
  range(c, x, y, r, col, alpha, dash) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.globalAlpha = Math.min(1, alpha * 2.4);
    c.strokeStyle = col; c.lineWidth = 1.4;
    if (dash) c.setLineDash([6, 7]);
    c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    c.restore();
  },
  networkLinks(c, game) {
    for (const net of game.nets || []) {
      for (const t of net.linked) {
        c.save();
        c.globalAlpha = 0.35 + 0.12 * Math.sin(this.time * 3 + t.x);
        c.strokeStyle = '#a7a0e8'; c.lineWidth = 1.4; c.setLineDash([4, 6]); c.lineDashOffset = -this.time * 14;
        c.beginPath(); c.moveTo(net.m.px, net.m.py); c.lineTo(t.px, t.py); c.stroke();
        c.restore();
      }
    }
  },
  towerGlyph(c, id, x, y, col) {
    c.save(); c.translate(x, y);
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.8; c.lineCap = 'round';
    if (id === 'sprinkler') {
      c.beginPath(); c.arc(0, 3, 6, Math.PI, 0); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 5, 0); c.lineTo(i * 7, -9); c.stroke(); }
      c.beginPath(); c.arc(0, 8, 2, 0, 7); c.fill();
    } else if (id === 'trellis') {
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-9, i * 7); c.lineTo(9, -i * 7); c.stroke(); }
      c.beginPath(); c.moveTo(-9, -8); c.lineTo(-9, 9); c.moveTo(9, -8); c.lineTo(9, 9); c.stroke();
    } else if (id === 'beehive') {
      c.beginPath(); c.moveTo(-8, -5); c.lineTo(0, -10); c.lineTo(8, -5); c.lineTo(8, 6); c.lineTo(0, 11); c.lineTo(-8, 6); c.closePath(); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-6, i * 4); c.lineTo(6, i * 4); c.stroke(); }
    } else if (id === 'scarecrow') {
      c.beginPath(); c.moveTo(-9, 1); c.lineTo(9, 1); c.moveTo(0, -8); c.lineTo(0, 10); c.stroke();
      c.beginPath(); c.arc(0, -7, 4, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-6, -9); c.lineTo(6, -9); c.stroke();
    } else if (id === 'compost') {
      c.beginPath(); c.arc(0, 4, 8, Math.PI, 0); c.stroke();
      c.beginPath(); c.moveTo(-8, 4); c.lineTo(8, 4); c.stroke();
      for (const [dx, dy] of [[-5, -5], [1, -8], [6, -3]]) { c.beginPath(); c.arc(dx, dy, 1.6, 0, 7); c.fill(); }
    } else if (id === 'lantern') {
      c.beginPath(); c.moveTo(-6, -8); c.lineTo(6, -8); c.lineTo(8, 8); c.lineTo(-8, 8); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(-6, -8); c.lineTo(0, -12); c.lineTo(6, -8); c.stroke();
      c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; c.beginPath(); c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); c.stroke(); }
    } else if (id === 'mycelium') {
      c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256 + 0.3;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); c.stroke();
        c.beginPath(); c.arc(Math.cos(a) * 10, Math.sin(a) * 10, 1.8, 0, 7); c.fill();
      }
    }
    c.restore();
  },
  modeBadge(t) {
    if (t.id === 'lantern') return t.ups.has('prism') ? 'P3' : t.ups.has('lens') ? 'PI' : 'LT';
    if (t.id === 'mycelium') return t.ups.has('relay') ? 'RL' : 'NT';
    if (t.id === 'scarecrow') return t.ups.has('tithe') ? 'TT' : 'PN';
    if (t.id === 'trellis') return t.ups.has('graft') ? 'GV' : t.ups.has('bramble') ? 'RS' : 'TH';
    if (t.id === 'beehive') return t.ups.has('swarm') ? 'SW' : t.ups.has('mark') ? 'MK' : 'CH';
    if (t.id === 'compost') return t.ups.has('bloom') ? 'BL' : t.ups.has('loam') ? 'ST' : 'SP';
    return t.ups.has('pressure') ? 'PJ' : t.ups.has('chill') ? 'CH' : 'WJ';
  },
  statusLabel(t, game) {
    if (t.id === 'lantern') return t.ups.has('prism') ? 'PRISM x3' : t.ups.has('lens') ? 'PIERCE' : 'LIGHT';
    if (t.id === 'mycelium') return (t.ups.has('relay') ? 'RELAY ' : 'NET ') + (game.nets ? game.nets.reduce((n, z) => z.m === t ? z.linked.length : n, 0) : 0) + ' LINK';
    if (t.id === 'scarecrow') return t.ups.has('tithe') ? 'PANIC+TITHE' : 'PANIC AURA';
    if (t.id === 'trellis') return t.ups.has('graft') ? 'GROVE x' + (1 + t.grove) : t.ups.has('bramble') ? 'ROOT SNARE' : 'THORN AURA';
    if (t.id === 'beehive') return t.ups.has('swarm') ? 'SWARM CLOUD' : t.ups.has('mark') ? 'MARK+CHAIN' : 'CHAIN x3';
    if (t.id === 'compost') return t.ups.has('bloom') ? 'BLOOM SHELL' : t.ups.has('loam') ? 'STUN SHELL' : 'SPLASH';
    return t.ups.has('pressure') ? 'JET+CHILL' : t.ups.has('chill') ? 'CHILL JET' : 'WATER JET';
  },
  towers(c, game, ui) {
    this.networkLinks(c, game);
    for (const t of game.towers) {
      const d = t.def, col = d.color;
      const rad = d.range * t.rangeMul;
      const auraKind = d.kind === 'aura' || d.kind === 'support' || t.id === 'lantern';
      if (auraKind) {
        const cc = t.id === 'lantern' ? PAL.amber : t.id === 'mycelium' ? '#a7a0e8' : t.id === 'scarecrow' ? '#e89a63' : PAL.moss;
        this.range(c, t.px, t.py, rad, cc, 0.016, true);
      }
      const active = ui.selectedTower === t || (ui.hover && ui.hover.x === t.x && ui.hover.y === t.y);
      if (active) this.range(c, t.px, t.py, rad, col, 0.075, true);
      if (t.flash > 0.05) glow(c, t.px, t.py, 30, col, t.flash * 0.35);
      if (t.id === 'lantern') glow(c, t.px, t.py, rad * 0.78, 'rgba(255,220,140,0.032)', 1);
      fillRR(c, t.px - 19, t.py - 19, 38, 38, 9, 'rgba(8,28,28,0.94)');
      strokeRR(c, t.px - 19, t.py - 19, 38, 38, 9, col, active ? 2 : 1.2);
      c.save(); c.globalAlpha = 0.16; c.fillStyle = col; rr(c, t.px - 19, t.py - 19, 38, 38, 9); c.fill(); c.restore();
      this.towerGlyph(c, t.id, t.px, t.py, col);
      const ups = UPG_FOR(t.id);
      for (let i = 0; i < ups.length; i++) {
        c.fillStyle = t.ups.has(ups[i].id) ? PAL.gold : 'rgba(120,160,140,0.28)';
        c.fillRect(t.px - 8 + i * 9, t.py + 15, 6, 3);
      }
      const mode = this.modeBadge(t);
      fillRR(c, t.px + 11, t.py - 24, 16, 12, 3, 'rgba(4,20,20,0.9)');
      txt(c, mode, t.px + 19, t.py - 18, 8, col, 'center', 700);
      if (active) {
        const label = this.statusLabel(t, game);
        c.font = '600 9px "Consolas", monospace';
        const w = c.measureText(label).width + 10;
        fillRR(c, t.px - w / 2, t.py + 21, w, 13, 3, 'rgba(4,20,20,0.95)');
        txt(c, label, t.px, t.py + 27, 9, col, 'center', 700);
      }
      if (active && t.target && t.target.hp > 0) {
        c.save(); c.globalAlpha = 0.6; c.setLineDash([3, 4]); c.strokeStyle = col;
        c.beginPath(); c.moveTo(t.px, t.py); c.lineTo(t.target.x, t.target.y); c.stroke(); c.restore();
      }
      if (t.suppressed) {
        txt(c, '!', t.px + 17, t.py - 17, 13, PAL.danger, 'center', 700);
      }
    }
  },
  enemyShape(c, e, x, y, r) {
    const col = e.def.color, t = e.type;
    c.save(); c.translate(x, y);
    const ang = Math.atan2(e.uy, e.ux);
    c.rotate(ang);
    c.fillStyle = col; c.strokeStyle = 'rgba(6,24,22,0.85)'; c.lineWidth = 1.4;
    c.shadowBlur = e.def.boss ? 22 : 0; c.shadowColor = col;
    if (t === 'moth' || t === 'monarch') {
      const s = t === 'monarch' ? 1.5 : 1;
      c.beginPath(); c.ellipse(-2 * s, -7 * s, 9 * s, 6 * s, -0.5, 0, 7); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(-2 * s, 7 * s, 9 * s, 6 * s, 0.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#2a2036'; c.beginPath(); c.ellipse(0, 0, 5 * s, 8 * s, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(4 * s, -3 * s); c.lineTo(11 * s, -8 * s); c.moveTo(4 * s, 3 * s); c.lineTo(11 * s, 8 * s); c.stroke();
      if (t === 'monarch') {
        c.strokeStyle = PAL.gold; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-2, -14); c.lineTo(-2, -22); c.moveTo(3, -14); c.lineTo(6, -21); c.stroke();
      }
    } else if (t === 'slug') {
      c.beginPath(); c.ellipse(-2, 0, r * 1.35, r * 0.75, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-3, -3, 12, 4, -0.3, 3.4, 6); c.stroke();
      c.fillStyle = '#eafff5'; c.beginPath(); c.arc(9, -5, 2, 0, 7); c.fill();
    } else if (t === 'beetle' || t === 'scarab') {
      c.beginPath(); c.ellipse(0, 0, r, r * 0.85, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = t === 'scarab' ? '#e6f4ff' : '#3b4552'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-r * 0.8, 0); c.lineTo(r * 0.8, 0); c.stroke();
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 5, -r * 0.7); c.lineTo(i * 5, r * 0.7); c.stroke(); }
      c.strokeStyle = 'rgba(10,30,28,0.6)';
      for (let i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(-2, i * r * 0.8); c.lineTo(-6, i * (r + 4)); c.stroke(); }
    } else if (t === 'wasp' || t === 'locust' || t === 'locustling') {
      c.fillStyle = 'rgba(230,255,240,0.35)';
      c.beginPath(); c.ellipse(-2, -r * 0.8, r * 0.9, r * 0.45, -0.5, 0, 7); c.fill();
      c.beginPath(); c.ellipse(-2, r * 0.8, r * 0.9, r * 0.45, 0.5, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, r, r * 0.62, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = '#3a2a18'; c.beginPath(); c.moveTo(-2, -r * 0.5); c.lineTo(-2, r * 0.5); c.moveTo(3, -r * 0.4); c.lineTo(3, r * 0.4); c.stroke();
    } else if (t === 'borer') {
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.ellipse(i * r * 0.65, 0, r * 0.45, r * 0.7, 0, 0, 7); c.fill(); c.stroke(); }
      c.strokeStyle = '#5a3320'; c.beginPath(); c.moveTo(r * 0.9, 0); c.lineTo(r * 1.5, 0); c.stroke();
    } else if (t === 'spore') {
      c.beginPath();
      for (let i = 0; i < 12; i++) { const a = i * 0.5236, rr2 = i % 2 ? r * 0.8 : r * 1.15; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#f0d0ff'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
    } else if (t === 'creeper') {
      c.strokeStyle = col; c.lineWidth = r * 0.8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r, r, 0); c.stroke();
      c.strokeStyle = '#1c4a2a'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r, r, 0); c.stroke();
      c.fillStyle = '#d8ff9a'; c.beginPath(); c.arc(r * 0.7, -2, 2.5, 0, 7); c.fill();
    } else {
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(10,40,25,0.5)';
      c.beginPath(); c.arc(0, 0, r * 0.55, 0.2, 2.8); c.stroke();
      c.fillStyle = '#f4ffd8'; c.beginPath(); c.arc(r * 0.4, -r * 0.3, 1.8, 0, 7); c.fill();
    }
    c.restore();
  },
  enemies(c, game) {
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      const r = e.def.r;
      if (e.cloaked && !e.lit) {
        c.save(); c.globalAlpha = 0.42;
        glow(c, e.x, e.y, r * 2.2, 'rgba(180,140,220,0.20)', 1);
        c.restore();
      }
      if (e.burrowed) {
        c.save(); c.globalAlpha = 0.55;
        c.strokeStyle = '#d59a72'; c.setLineDash([3, 4]); c.lineWidth = 1.6;
        c.beginPath(); c.arc(e.x, e.y, r + 4, 0, 7); c.stroke(); c.restore();
      }
      if (e.dist / PATH_LENGTH > 0.82) glow(c, e.x, e.y, r * 3, 'rgba(255,90,110,0.20)', 1);
      c.save();
      if (e.cloaked && !e.lit) c.globalAlpha = 0.55;
      if (e.burrowed) c.globalAlpha = 0.35;
      this.enemyShape(c, e, e.x, e.y, r);
      c.restore();
      if (e.flashes > 0.03) { c.save(); c.globalAlpha = e.flashes * 0.42; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, r * 0.92, 0, 7); c.stroke(); c.restore(); }
      const hp = Math.max(0, e.hp / e.maxHp);
      const w = Math.max(18, r * 2 + 8), yy = e.y - r - 9;
      c.fillStyle = 'rgba(4,20,18,0.85)'; c.fillRect(e.x - w / 2, yy, w, 3.5);
      c.fillStyle = hp > 0.6 ? '#8fe07a' : hp > 0.3 ? PAL.gold : PAL.danger;
      c.fillRect(e.x - w / 2, yy, w * hp, 3.5);
      let px = e.x - 10;
      const pip = (col, sym) => { txt(c, sym, px, yy - 7, 9, col, 'center', 700); px += 9; };
      if (e.def.flat) pip('#b9d9ef', '▣');
      if (e.def.resist) pip('#aeb9c9', '◆');
      if (e.cloaked) pip(e.lit ? PAL.amber : '#c9a7e8', '◐');
      if (e.def.evade) pip('#f2a86a', '≈');
      if (e.def.regen) pip('#7fcf8e', '+');
      if (e.def.deathHeal) pip('#d98ce0', '✿');
      if (e.def.burrow && e.burrowed) pip('#d59a72', '⋯');
      if (game.t < e.markUntil) pip(PAL.gold, '•');
      if (game.t < e.panicUntil) pip('#e89a63', '!');
      if (game.t < e.stunUntil) pip('#9ad8ff', '✳');
      else if (game.t < e.slowUntil) pip('#8fd8ff', '❄');
      if (e.def.suppress) {
        c.save(); c.globalAlpha = 0.16; c.setLineDash([4, 6]); c.strokeStyle = PAL.danger; c.lineWidth = 2;
        c.beginPath(); c.arc(e.x, e.y, e.def.suppress, 0, 7); c.stroke(); c.restore();
      }
    }
  },
  clouds(c, game) {
    for (const cl of game.clouds) {
      const a = Math.min(1, (cl.until - game.t) / 0.5);
      const col = cl.kind === 'swarm' ? '#f4c04a' : PAL.violet;
      c.save(); c.globalAlpha = 0.10 * a; c.fillStyle = col;
      c.beginPath(); c.arc(cl.x, cl.y, cl.r, 0, 7); c.fill();
      c.globalAlpha = 0.5 * a; c.setLineDash([5, 6]); c.strokeStyle = col; c.lineWidth = 1.6;
      c.beginPath(); c.arc(cl.x, cl.y, cl.r, 0, 7); c.stroke();
      c.restore();
      for (let i = 0; i < 5; i++) {
        const ang = this.time * 1.7 + i * 1.26;
        c.globalAlpha = 0.55 * a; c.fillStyle = col;
        c.beginPath(); c.arc(cl.x + Math.cos(ang) * cl.r * 0.6, cl.y + Math.sin(ang) * cl.r * 0.6, 2.2, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
    for (const p of game.projectiles) {
      glow(c, p.x, p.y, 14, 'rgba(197,140,224,0.5)', 1);
      c.fillStyle = '#e3c2f2'; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
      c.save(); c.globalAlpha = 0.3; c.setLineDash([2, 4]); c.strokeStyle = PAL.violet;
      c.beginPath(); c.arc(p.tx, p.ty, p.ups.has('loam') ? 78 : 62, 0, 7); c.stroke(); c.restore();
    }
  },
  danger(c, game) {
    const f = game.forecast(4);
    const near = game.enemies.filter((e) => e.hp > 0 && e.dist / PATH_LENGTH > 0.8).length;
    if (near > 0) {
      const y = PATH_PTS[PATH_PTS.length - 1].y;
      const a = 0.4 + 0.3 * Math.sin(this.time * 6);
      c.save(); c.globalAlpha = a;
      txt(c, '◄ ' + near + ' AT THE GATE', FIELD_X + FIELD_W - 12, y - 42, 12, PAL.danger, 'right', 700);
      c.restore();
    }
    return f;
  },
  hoverGhost(c, game, ui) {
    if (!ui.hover) return;
    const h = ui.hover;
    if (!SPOT_SET.has(h.x + ',' + h.y)) return;
    const x = cx(h.x), y = cy(h.y);
    const t = game.bySpot.get(h.x + ',' + h.y);
    if (ui.shop && !t) {
      const d = TD[ui.shop];
      const afford = game.credits >= d.cost;
      c.save(); c.globalAlpha = 0.8;
      strokeRR(c, x - 19, y - 19, 38, 38, 9, afford ? d.color : PAL.danger, 2);
      this.towerGlyph(c, d.id, x, y, afford ? d.color : PAL.danger);
      c.restore();
      this.range(c, x, y, d.range, afford ? d.color : PAL.danger, 0.07, true);
      mono(c, afford ? d.cost + 'c' : 'NEED ' + (d.cost - game.credits), x, y - 30, 10, afford ? PAL.gold : PAL.danger, 'center');
    } else if (!t) {
      strokeRR(c, x - CELL / 2 + 2, y - CELL / 2 + 2, CELL - 4, CELL - 4, 6, 'rgba(160,230,180,0.5)', 1.4);
    }
  },
  wrap(c, s, x, y, maxW, lh, size, col, maxLines) {
    c.font = '500 ' + size + 'px "Trebuchet MS", sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    const words = s.split(' ');
    let line = '', n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (c.measureText(t).width > maxW && line) {
        c.fillStyle = col; c.fillText(line, x, y + n * lh);
        n++; line = w;
        if (maxLines && n >= maxLines) return n;
      } else line = t;
    }
    if (line) { c.fillStyle = col; c.fillText(line, x, y + n * lh); n++; }
    return n;
  },
  button(c, b, ui) {
    const hov = ui.hoverBtn === b.id;
    fillRR(c, b.x, b.y, b.w, b.h, 6, b.active ? 'rgba(120,215,150,0.20)' : hov ? 'rgba(120,200,170,0.14)' : 'rgba(8,30,30,0.72)');
    strokeRR(c, b.x, b.y, b.w, b.h, 6, b.active ? 'rgba(150,235,170,0.75)' : 'rgba(110,180,155,0.3)', 1.2);
    txt(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, b.size || 12, b.active ? PAL.moss : b.danger ? PAL.danger : hov ? PAL.ink : PAL.dim, 'center', 700);
  },
  hud(c, game, ui, buttons) {
    fillRR(c, 0, 0, VW, 112, 0, 'rgba(5,20,21,0.92)');
    c.strokeStyle = 'rgba(120,200,160,0.22)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, 111); c.lineTo(VW, 111); c.stroke();
    glow(c, 140, 0, 260, 'rgba(80,190,140,0.16)', 1);
    txt(c, 'HOTHOUSE', 40, 38, 30, PAL.ink, 'left', 700);
    txt(c, 'N I G H T   B L O O M', 42, 66, 11, PAL.moss, 'left', 700);
    txt(c, 'GLASS ARK 07  ·  KEEP THE LAST BLOOM ALIVE', 42, 88, 10, PAL.dim, 'left', 500);

    const chips = [
      { l: 'WAVE', v: String(game.wave).padStart(2, '0') + ' / 30', col: PAL.ink, x: 340 },
      { l: 'BLOOM INTEGRITY', v: String(game.lives) + ' / 22', col: game.lives <= 6 ? PAL.danger : PAL.moss, x: 480 },
      { l: 'CREDITS', v: String(game.credits), col: PAL.gold, x: 660 },
    ];
    for (const ch of chips) {
      fillRR(c, ch.x, 24, ch.w || 150, 64, 8, 'rgba(10,38,36,0.8)');
      strokeRR(c, ch.x, 24, ch.w || 150, 64, 8, 'rgba(110,185,155,0.22)', 1);
      txt(c, ch.l, ch.x + 12, 42, 9, PAL.dim, 'left', 700);
      txt(c, ch.v, ch.x + 12, 66, 22, ch.col, 'left', 700);
    }
    for (const b of buttons) if (b.zone === 'hud' || !b.zone) this.button(c, b, ui);
    const pct = game.phase === 'wave' ? Math.min(1, game.qi / Math.max(1, game.spawnQueue.length)) : 1;
    c.fillStyle = 'rgba(120,200,160,0.15)'; c.fillRect(340, 98, 480, 3);
    c.fillStyle = PAL.moss; c.fillRect(340, 98, 480 * pct, 3);
    txt(c, game.phase === 'wave' ? 'SPAWNING ' + game.qi + '/' + game.spawnQueue.length : 'BUILD PHASE', 830, 99, 9, PAL.dim, 'left', 600);
    if (ui.film) {
      txt(c, 'AUTOPLAY · SEED 1 · WIN SCRIPT', 1256, 99, 9, PAL.gold, 'right', 700);
    } else {
      txt(c, 'SEED 1', 1256, 99, 9, PAL.dim, 'right', 600);
    }
  },
  panel(c, game, ui, forecast) {
    const X = 1250, W = 342;
    fillRR(c, X, 120, W, 720, 12, 'rgba(6,26,26,0.88)');
    strokeRR(c, X, 120, W, 720, 12, 'rgba(120,200,160,0.24)', 1.5);
    txt(c, "GARDENER'S DESK", X + 14, 138, 12, PAL.ink, 'left', 700);
    txt(c, ui.film ? 'WATCHING' : (ui.paused ? 'PAUSED' : 'RUNNING'), X + W - 14, 138, 10, ui.paused && !ui.film ? PAL.gold : PAL.moss, 'right', 700);

    const def = WAVES[Math.min(WAVES.length - 1, game.wave - 1)];
    const next = game.phase === 'ready' || game.phase === 'inter' ? WAVES[Math.min(WAVES.length - 1, game.wave)] : def;
    const agg = {};
    for (const g of (next ? next.groups : [])) agg[g.t] = (agg[g.t] || 0) + g.n;
    txt(c, (game.phase === 'wave' ? 'IN THIS WAVE' : 'NEXT WAVE  ' + (Math.min(30, game.wave + 1))), X + 14, 162, 10, PAL.dim, 'left', 700);
    let px = X + 14, py = 182;
    for (const [k, n] of Object.entries(agg)) {
      const d = ENEMIES[k];
      const s = n + ' ' + (d.name.length > 12 ? d.name.slice(0, 11) : d.name);
      c.font = '600 10px "Trebuchet MS", sans-serif';
      const w = c.measureText(s).width + 22;
      if (px + w > X + W - 10) { px = X + 14; py += 20; }
      fillRR(c, px, py - 9, w, 17, 4, 'rgba(20,54,48,0.8)');
      c.fillStyle = d.color; c.beginPath(); c.arc(px + 8, py - 0.5, 3.4, 0, 7); c.fill();
      txt(c, s, px + 15, py, 10, PAL.ink, 'left', 600);
      px += w + 5;
    }
    const sep = (y) => { c.strokeStyle = 'rgba(110,180,155,0.16)'; c.beginPath(); c.moveTo(X + 12, y); c.lineTo(X + W - 12, y); c.stroke(); };
    sep(210);
    txt(c, 'BUILD   ·   KEYS 1 - 7', X + 14, 226, 10, PAL.dim, 'left', 700);
    for (let i = 0; i < TOWERS.length; i++) {
      const d = TOWERS[i], y = 242 + i * 32;
      const sel = ui.shop === d.id;
      const aff = game.credits >= d.cost;
      fillRR(c, X + 12, y, W - 24, 29, 5, sel ? 'rgba(120,215,150,0.16)' : 'rgba(12,42,39,0.7)');
      if (sel) strokeRR(c, X + 12, y, W - 24, 29, 5, 'rgba(150,235,170,0.7)', 1.5);
      fillRR(c, X + 18, y + 5, 19, 19, 4, 'rgba(6,26,26,0.9)');
      txt(c, String(i + 1), X + 27.5, y + 14.5, 11, PAL.dim, 'center', 700);
      c.fillStyle = d.color; c.beginPath(); c.arc(X + 47, y + 14, 4.5, 0, 7); c.fill();
      txt(c, d.name, X + 58, y + 14, 12, sel ? PAL.ink : '#c3e2d3', 'left', 600);
      txt(c, d.cost + 'c', X + W - 22, y + 14, 12, aff ? PAL.gold : PAL.danger, 'right', 700);
      if (!aff) txt(c, 'short ' + (d.cost - game.credits), X + W - 58, y + 14, 9, PAL.danger, 'right', 600);
    }
    sep(474);
    txt(c, ui.selectedTower ? 'SELECTED TOWER' : ui.shop ? 'ABOUT TO PLACE' : 'INSPECTOR', X + 14, 490, 10, PAL.dim, 'left', 700);
    const t = ui.selectedTower;
    if (t) {
      const d = t.def;
      txt(c, d.name.toUpperCase(), X + 14, 511, 14, d.color, 'left', 700);
      txt(c, d.role + '  ·  ' + Render.statusLabel(t, game), X + 14, 529, 9, PAL.dim, 'left', 600);
      const ups = UPG_FOR(t.id);
      for (let i = 0; i < ups.length; i++) {
        const u = ups[i], y = 542 + i * 26;
        const has = t.ups.has(u.id), aff = game.credits >= u.cost;
        fillRR(c, X + 12, y, W - 24, 23, 4, has ? 'rgba(244,200,97,0.13)' : 'rgba(12,42,39,0.75)');
        txt(c, (has ? '✓ ' : '') + u.name, X + 18, y + 11.5, 11, has ? PAL.gold : PAL.ink, 'left', 600);
        txt(c, has ? 'OWNED' : u.cost + 'c', X + W - 20, y + 11.5, 11, has ? PAL.gold : aff ? PAL.gold : PAL.danger, 'right', 700);
        ui.upgradeRows.push({ x: X + 12, y, w: W - 24, h: 23, id: u.id, tower: t });
      }
      txt(c, 'U upgrade   ·   S sell   ·   ' + Math.round(t.damage) + ' dmg dealt', X + 14, 596, 9, PAL.dim, 'left', 600);
    } else if (ui.shop) {
      const d = TD[ui.shop];
      txt(c, d.name.toUpperCase(), X + 14, 511, 14, d.color, 'left', 700);
      txt(c, 'COST ' + d.cost + ' · RANGE ' + d.range + ' · ' + d.kind.toUpperCase(), X + 14, 529, 9, PAL.gold, 'left', 600);
      this.wrap(c, d.blurb, X + 14, 548, W - 30, 14, 10, '#b9d9c9', 3);
      txt(c, 'CLICK A PAD TO PLACE  ·  ESC TO CANCEL', X + 14, 596, 9, PAL.moss, 'left', 700);
    } else {
      this.wrap(c, 'Click a tower to inspect it and buy the upgrade that changes how it works.', X + 14, 516, W - 30, 13, 10, '#b9d9c9', 2);
      txt(c, 'TILE MODE BADGES', X + 14, 550, 9, PAL.gold, 'left', 700);
      this.wrap(c, 'LT light · PI pierce · P3 prism · NT network · RL relay · PN panic · TT tithe · TH thorns · RS roots · GV grove · CH chain · MK mark · SW swarm · SP shell · ST stun · BL bloom · WJ water · PJ jet', X + 14, 566, W - 30, 11, 9, PAL.dim, 3);
    }
    sep(604);
    txt(c, 'LEAK WATCH', X + 14, 620, 10, PAL.dim, 'left', 700);
    txt(c, 'ETA TO GATE', X + W - 14, 620, 9, PAL.dim, 'right', 600);
    for (let i = 0; i < 4; i++) {
      const f = forecast[i], y = 638 + i * 17;
      if (!f) { txt(c, '— clear —', X + 14, y, 9, 'rgba(140,190,165,0.5)', 'left', 500); continue; }
      const d = ENEMIES[f.type];
      c.fillStyle = d.color; c.beginPath(); c.arc(X + 18, y, 3, 0, 7); c.fill();
      txt(c, f.name, X + 26, y, 10, f.pct > 0.85 ? PAL.danger : PAL.ink, 'left', 600);
      const bw = 86, bx = X + 160;
      c.fillStyle = 'rgba(120,180,150,0.2)'; c.fillRect(bx, y - 2, bw, 4);
      c.fillStyle = f.hp / f.maxHp > 0.5 ? PAL.moss : PAL.danger; c.fillRect(bx, y - 2, bw * (f.hp / f.maxHp), 4);
      txt(c, (f.eta < 1 ? '<1' : Math.round(f.eta)) + 's', X + W - 16, y, 10, f.pct > 0.85 ? PAL.danger : PAL.dim, 'right', 700);
    }
    const last = game.leaks[game.leaks.length - 1];
    if (last) {
      txt(c, 'LAST LEAK', X + 14, 714, 9, PAL.danger, 'left', 700);
      txt(c, last.name + ': ' + last.reason.slice(0, 42), X + 14, 730, 9, '#e2a9ae', 'left', 500);
    } else { txt(c, 'NO LEAKS YET — the glass holds', X + 14, 722, 9, PAL.moss, 'left', 600); }
    sep(742);
    txt(c, 'FIELD NOTES', X + 14, 756, 10, PAL.dim, 'left', 700);
    const notes = game.log.slice(-5);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i], leak = n.s.startsWith('LEAK'), build = n.s.startsWith('Built'), clr = n.s.startsWith('Wave');
      txt(c, '› ' + n.s.slice(0, 46), X + 14, 776 + i * 14, 9, leak ? PAL.danger : build ? PAL.moss : clr ? PAL.gold : '#9dc4b4', 'left', 500);
    }
  },
  bottom(c, game, ui) {
    fillRR(c, 0, 848, VW, 52, 0, 'rgba(5,20,21,0.9)');
    c.strokeStyle = 'rgba(120,200,160,0.2)'; c.beginPath(); c.moveTo(0, 848); c.lineTo(VW, 848); c.stroke();
    txt(c, 'SPACE pause  ·  1-7 build  ·  U upgrade  ·  S sell  ·  CTRL+Z undo  ·  N next wave  ·  1/2/4 speeds: [ ]  ·  M mute  ·  H help', 40, 866, 10, PAL.dim, 'left', 600);
    const status = ui.film ? 'AUTOPLAY: a good gardener plays the winning line'
      : ui.paused ? 'PAUSED · build and undo freely · ' + (ui.undoStack.length ? ui.undoStack.length + ' action(s) undoable' : 'nothing to undo')
      : game.phase === 'ready' ? 'WAVE CLEARED · press N to send the next wave'
      : 'DEFENDING · ' + game.enemies.length + ' pests on the glass';
    txt(c, status, 40, 886, 11, ui.paused && !ui.film ? PAL.gold : PAL.moss, 'left', 700);
    const bars = 22, bx = VW - 250;
    for (let i = 0; i < bars; i++) {
      const h = 5 + Math.abs(Math.sin(this.time * 2.2 + i * 0.7)) * (Sound.muted ? 3 : 14 + Sound.pulse * 10);
      c.fillStyle = Sound.muted ? 'rgba(140,180,160,0.25)' : 'rgba(140,220,170,' + (0.3 + h / 40) + ')';
      c.fillRect(bx + i * 10, 884 - h / 2, 5, h);
    }
    txt(c, Sound.muted ? 'SOUND OFF' : 'SOUND ON', VW - 40, 866, 10, Sound.muted ? PAL.dim : PAL.moss, 'right', 700);
  },
  codex(c) {
    c.fillStyle = 'rgba(3,14,15,0.94)'; c.fillRect(0, 0, VW, VH);
    glow(c, VW / 2, 400, 900, 'rgba(70,180,130,0.14)', 1);
    txt(c, 'THE GARDENER’S CODEX', VW / 2, 46, 30, PAL.ink, 'center', 700);
    txt(c, 'every pest answers to something  ·  press H or ESC to close', VW / 2, 76, 12, PAL.dim, 'center', 500);
    const cols = [60, 560, 1060];
    txt(c, 'THE SEVEN GARDENERS', cols[0], 112, 15, PAL.moss, 'left', 700);
    for (let i = 0; i < TOWERS.length; i++) {
      const d = TOWERS[i], y = 140 + i * 96;
      fillRR(c, cols[0] - 10, y - 14, 480, 88, 8, 'rgba(10,38,36,0.72)');
      c.fillStyle = d.color; c.beginPath(); c.arc(cols[0] + 10, y + 6, 6, 0, 7); c.fill();
      txt(c, (i + 1) + '  ' + d.name.toUpperCase(), cols[0] + 26, y + 4, 14, d.color, 'left', 700);
      txt(c, d.cost + 'c  ·  ' + d.role + '  ·  range ' + d.range, cols[0] + 300, y + 4, 10, PAL.gold, 'left', 600);
      this.wrap(c, d.blurb, cols[0] + 26, y + 26, 440, 14, 10, '#b9d9c9', 2);
      const ups = UPG_FOR(d.id);
      txt(c, ups.map((u) => u.name + ' ' + u.cost + 'c').join('   /   '), cols[0] + 26, y + 62, 10, PAL.amber, 'left', 600);
    }
    txt(c, 'THE ELEVEN PESTS', cols[1], 112, 15, PAL.danger, 'left', 700);
    const pests = ['aphid', 'scarab', 'beetle', 'moth', 'slug', 'locust', 'borer', 'spore', 'creeper', 'wasp', 'monarch'];
    const ans = [
      'Swarm. Cheap rapid fire clears them.',
      'Plating soaks small hits. Big hits, auras, or a Scarecrow stripping armour.',
      '45% resistance. Ground Lens ignores it; Scarecrow cuts it to a quarter.',
      'Shaded: 80% damage lost until a Lantern lights it. Prism / Light Relay spread the light.',
      'Huge HP, slow-immune, half damage from water. Needs burst, not chip damage.',
      'Splits into two fast broodlings. Chain, splash and clouds answer crowds.',
      'Burrows for 1.4s of every 3.4s. Auras and clouds hit it underground.',
      'Death heals and armours everything nearby. Kill it early or far from the crowd.',
      'Regenerates, accelerates, immune to splash. Needs sustained direct fire.',
      'Dodges half of all projectiles. Beams and auras never miss.',
      'Boss: resist, suppression aura, cloak bursts, spawns aphids, costs 4 lives.',
    ];
    for (let i = 0; i < pests.length; i++) {
      const d = ENEMIES[pests[i]], y = 140 + i * 62;
      fillRR(c, cols[1] - 10, y - 14, 480, 56, 8, 'rgba(10,38,36,0.72)');
      c.fillStyle = d.color; c.beginPath(); c.arc(cols[1] + 10, y + 4, 6, 0, 7); c.fill();
      txt(c, d.name.toUpperCase(), cols[1] + 26, y + 2, 13, d.color, 'left', 700);
      this.wrap(c, ans[i], cols[1] + 26, y + 22, 440, 13, 10, '#b9d9c9', 2);
    }
    txt(c, 'COMBOS THAT WIN ARGUMENTS', cols[2], 112, 15, PAL.gold, 'left', 700);
    const combos = [
      ['LIGHT + NETWORK', 'Storm Lantern reveals shade moths. Mycelium Light Relay conducts that light to every linked tower — suddenly the whole kill-box can see.'],
      ['PANIC + BURST', 'Scarecrow cuts armour to a quarter and adds +35% damage taken. A Lens Lantern or a Bloom shell inside that aura does the rest.'],
      ['GROVES', 'Grafted Thorn Trellises fuse when within two pads. Aura radius +40% and +18% damage per neighbour — and thorns hit burrowed pests.'],
      ['MARK + SWARM', 'Pollen Mark adds +25% damage from every source. Lingering Swarm and Fungal Bloom clouds then tick that bonus on a whole crowd.'],
      ['ROOTS + SHELLS', 'Root Snare holds pests inside theSpore Mortar blast. Heavy Loam stuns again on impact; Fungal Bloom clouds finish what crawls out.'],
      ['THE TRAP', 'Only cheapest towers is a wall of wet paper: plating, shade, regen and dodge all answer it at once. Build wide early, then specialise.'],
    ];
    let y = 140;
    for (const [title, body] of combos) {
      const n = this.wrap(c, body, cols[2], y + 26, 470, 15, 11, '#b9d9c9', 3);
      fillRR(c, cols[2] - 10, y - 14, 490, 30 + n * 15 + 14, 8, 'rgba(10,38,36,0.72)');
      txt(c, title, cols[2], y + 4, 13, PAL.gold, 'left', 700);
      this.wrap(c, body, cols[2], y + 28, 470, 15, 11, '#b9d9c9', 3);
      y += 44 + n * 15;
    }
    txt(c, 'ECONOMY', cols[2], 700, 13, PAL.gold, 'left', 700);
    this.wrap(c, 'Credits come from a wave stipend, kill bounties and a clear bonus. Harvest Tithe pays +60% for kills inside a Scarecrow aura. Selling refunds 65% of everything spent.', cols[2], 722, 470, 15, 11, '#b9d9c9', 5);
  },
  overlay(c, game, ui) {
    if (ui.help) return;
    if (ui.mode === 'title') {
      c.fillStyle = 'rgba(3,14,15,0.86)'; c.fillRect(0, 0, VW, VH);
      glow(c, VW / 2, 430, 620, 'rgba(70,180,130,0.24)', 1);
      txt(c, 'HOTHOUSE', VW / 2, 330, 78, PAL.ink, 'center', 700);
      txt(c, 'N I G H T   B L O O M', VW / 2, 390, 20, PAL.moss, 'center', 700);
      txt(c, 'The last garden on earth is inside a glass ark. Something is eating its way in.', VW / 2, 450, 17, '#bfe2d0', 'center', 500);
      this.wrap(c, 'Seven kinds of gardener. Eleven kinds of pest. Thirty waves. Cheap guns will not save you — learn which towers answer which pests, then combine them. Build while paused, undo your mistakes, and keep the Bloom alive.', VW / 2 - 380, 500, 760, 26, 14, PAL.dim, 3);
      const p = 0.6 + 0.4 * Math.sin(this.time * 3);
      c.globalAlpha = p;
      fillRR(c, VW / 2 - 160, 600, 320, 54, 10, 'rgba(120,220,150,0.14)');
      strokeRR(c, VW / 2 - 160, 600, 320, 54, 10, 'rgba(150,235,170,0.8)', 2);
      c.globalAlpha = 1;
      txt(c, ui.film ? 'A GOOD GARDENER PLAYS ITSELF' : 'ENTER THE GLASS  ·  CLICK / ENTER', VW / 2, 627, 15, PAL.ink, 'center', 700);
      txt(c, ui.film ? 'SEED 1  ·  30 WAVES  ·  WIN SCRIPT  ·  SOUND ON' : 'SPACE pause   ·   1-7 pick a gardener   ·   click a pad to build', VW / 2, 690, 12, PAL.dim, 'center', 600);
      return;
    }
    if (ui.mode === 'over') {
      c.fillStyle = game.won ? 'rgba(6,30,22,0.82)' : 'rgba(30,8,14,0.84)'; c.fillRect(0, 0, VW, VH);
      glow(c, VW / 2, 420, 560, game.won ? 'rgba(120,230,150,0.25)' : 'rgba(255,90,110,0.22)', 1);
      txt(c, game.won ? 'THE BLOOM SURVIVES' : 'THE GLASS BREAKS', VW / 2, 360, 58, game.won ? PAL.moss : PAL.danger, 'center', 700);
      txt(c, game.won ? '30 waves held · ' + game.lives + ' integrity left' : 'fell on wave ' + game.wave + ' of 30', VW / 2, 420, 20, PAL.ink, 'center', 600);
      txt(c, game.kills + ' pests stopped  ·  ' + game.towers.length + ' gardeners planted  ·  ' + game.spent + 'c spent', VW / 2, 462, 14, PAL.dim, 'center', 500);
      if (game.leaks.length) txt(c, 'last leak: ' + game.leaks[game.leaks.length - 1].name + ' — ' + game.leaks[game.leaks.length - 1].reason, VW / 2, 496, 13, '#e2a9ae', 'center', 500);
      txt(c, 'press R to plant again', VW / 2, 560, 14, PAL.gold, 'center', 700);
      return;
    }
    if (ui.paused && !ui.film && game.phase !== 'ready') {
      fillRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(8,30,28,0.85)');
      strokeRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(244,200,97,0.5)', 1.2);
      txt(c, '⏸  PAUSED  ·  BUILD PHASE  ·  UNDO AVAILABLE', FIELD_X + 600, FIELD_Y + 32, 13, PAL.gold, 'center', 700);
    } else if (game.phase === 'ready' && !ui.film) {
      fillRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(8,30,28,0.85)');
      strokeRR(c, FIELD_X + 380, FIELD_Y + 12, 440, 40, 8, 'rgba(140,225,150,0.6)', 1.2);
      txt(c, 'WAVE CLEARED  ·  PRESS N OR CLICK TO SEND NEXT', FIELD_X + 600, FIELD_Y + 32, 13, PAL.moss, 'center', 700);
    }
    if (FX.waveBanner > 0) {
      const a = Math.min(1, FX.waveBanner, (2.4 - FX.waveBanner) * 3);
      c.save(); c.globalAlpha = a;
      glow(c, VW / 2, 200, 260, 'rgba(120,220,150,0.16)', 1);
      txt(c, FX.bannerText, VW / 2, 190, 38, PAL.ink, 'center', 700);
      c.restore();
    }
    if (FX.leakFlash > 0.02) {
      c.save(); c.globalAlpha = FX.leakFlash * 0.25; c.fillStyle = PAL.danger; c.fillRect(0, 0, VW, VH); c.restore();
    }
  },
};
