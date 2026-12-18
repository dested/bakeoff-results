const cache = new Map();

function mk(w = 64, h = 64) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  return [c, x];
}

function roundRect(x, X, Y, W, H, R) {
  x.beginPath();
  x.moveTo(X + R, Y);
  x.arcTo(X + W, Y, X + W, Y + H, R);
  x.arcTo(X + W, Y + H, X, Y + H, R);
  x.arcTo(X, Y + H, X, Y, R);
  x.arcTo(X, Y, X + W, Y, R);
  x.closePath();
}

function iconBg(x, tintA = '#2b3148', tintB = '#0c0f18', glow = null) {
  const g = x.createLinearGradient(0, 0, 64, 64);
  g.addColorStop(0, tintA); g.addColorStop(1, tintB);
  roundRect(x, 1.5, 1.5, 61, 61, 12); x.fillStyle = g; x.fill();
  if (glow) {
    const rg = x.createRadialGradient(32, 34, 2, 32, 34, 34);
    rg.addColorStop(0, glow); rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.save(); roundRect(x, 1.5, 1.5, 61, 61, 12); x.clip(); x.fillStyle = rg; x.fillRect(0, 0, 64, 64); x.restore();
  }
  // inner border
  roundRect(x, 2.5, 2.5, 59, 59, 11);
  x.strokeStyle = 'rgba(255,225,160,0.28)'; x.lineWidth = 1.2; x.stroke();
  roundRect(x, 5, 5, 54, 54, 9);
  x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 1.5; x.stroke();
}

function glowStroke(x, color, blur, width, fn) {
  x.save();
  x.strokeStyle = color; x.shadowColor = color; x.shadowBlur = blur; x.lineWidth = width; x.lineCap = 'round'; x.lineJoin = 'round';
  fn(); x.restore();
}
function glowFill(x, color, blur, fn) {
  x.save();
  x.fillStyle = color; x.shadowColor = color; x.shadowBlur = blur;
  fn(); x.restore();
}
function star(x, cx, cy, r, spikes = 4, inner = 0.42) {
  x.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (Math.PI / spikes) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath();
}

function drawSword(x, col = '#f4e6c4', gem = '#ffd27a', style = 0) {
  x.save();
  x.translate(32, 32); x.rotate(-Math.PI / 4);
  if (style === 1) { // greatsword
    glowFill(x, col, 8, () => { x.beginPath(); x.moveTo(0, -26); x.lineTo(5, -16); x.lineTo(4, 8); x.lineTo(-4, 8); x.lineTo(-5, -16); x.closePath(); x.fill(); });
    x.fillStyle = '#6b5a48'; x.fillRect(-5, 8, 10, 3);
    x.fillStyle = '#3a2c22'; x.fillRect(-1.8, 11, 3.6, 10);
    glowFill(x, gem, 6, () => { x.beginPath(); x.arc(0, 18, 3, 0, 7); x.fill(); });
  } else {
    glowFill(x, col, 7, () => { x.beginPath(); x.moveTo(0, -25); x.lineTo(4.2, -18); x.lineTo(3.2, 7); x.lineTo(-3.2, 7); x.lineTo(-4.2, -18); x.closePath(); x.fill(); });
    x.fillStyle = '#d7a54a'; x.fillRect(-8, 6, 16, 3.4);
    x.fillStyle = '#4a3624'; x.fillRect(-1.7, 9, 3.4, 9);
    glowFill(x, gem, 6, () => { x.beginPath(); x.arc(0, 18.5, 2.6, 0, 7); x.fill(); });
  }
  x.restore();
}

function drawShield(x, cx, cy, s, col = '#e9c069', inner = '#3a2a22', glow = 9) {
  x.save();
  x.translate(cx, cy); x.scale(s, s);
  const path = () => { x.beginPath(); x.moveTo(0, -15); x.lineTo(12, -10); x.lineTo(11, 3); x.quadraticCurveTo(6, 12, 0, 16); x.quadraticCurveTo(-6, 12, -11, 3); x.lineTo(-12, -10); x.closePath(); };
  glowFill(x, col, glow, () => { path(); x.fill(); });
  path(); x.fillStyle = inner; x.save(); x.scale(0.8, 0.8); x.fill(); x.restore();
  x.strokeStyle = col; x.lineWidth = 1.6; x.save(); x.scale(0.6, 0.6); path(); x.stroke(); x.restore();
  x.restore();
}

function drawFlame(x, cx, cy, s, c1, c2) {
  x.save(); x.translate(cx, cy); x.scale(s, s);
  const g = x.createLinearGradient(0, -18, 0, 16);
  g.addColorStop(0, c1); g.addColorStop(0.55, c2); g.addColorStop(1, 'rgba(255,255,255,0.25)');
  x.fillStyle = g; x.shadowColor = c2; x.shadowBlur = 12;
  x.beginPath();
  x.moveTo(0, -18); x.bezierCurveTo(3, -11, 11, -7, 9, 4); x.bezierCurveTo(8, 11, 4, 15, 0, 15);
  x.bezierCurveTo(-4, 15, -8, 11, -9, 4); x.bezierCurveTo(-10, -3, -4, -7, -2, -12); x.bezierCurveTo(-1, -9, -0.5, -14, 0, -18); x.closePath(); x.fill();
  x.shadowBlur = 0; x.fillStyle = 'rgba(255,250,220,0.9)';
  x.beginPath(); x.moveTo(0, -4); x.bezierCurveTo(2, 1, 5, 3, 4, 8); x.bezierCurveTo(2, 12, -2, 12, -4, 8); x.bezierCurveTo(-5, 4, -1, 1, 0, -4); x.fill();
  x.restore();
}

function drawStaff(x, col = '#e8c074', orb = '#ffb347', style = 0) {
  x.save();
  x.translate(32, 32); x.rotate(Math.PI / 5);
  const g = x.createLinearGradient(-2, 0, 2, 0); g.addColorStop(0, '#3b2a1e'); g.addColorStop(0.5, '#9a7a52'); g.addColorStop(1, '#3b2a1e');
  x.fillStyle = g; x.fillRect(-2, -14, 4, 42);
  glowFill(x, col, 5, () => { x.beginPath(); x.arc(0, -17, 7, 0.3, Math.PI * 2 - 0.3); x.lineWidth = 2.5; x.strokeStyle = col; x.stroke(); });
  glowFill(x, orb, 14, () => { x.beginPath(); x.arc(0, -17, style === 1 ? 5.5 : 4.4, 0, 7); x.fillStyle = orb; x.fill(); });
  if (style === 1) {
    x.strokeStyle = orb; x.lineWidth = 1.4; x.shadowColor = orb; x.shadowBlur = 8;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(Math.cos(a) * 8, -17 + Math.sin(a) * 8); x.lineTo(Math.cos(a) * 11, -17 + Math.sin(a) * 11); x.stroke(); }
  }
  x.restore();
}

function drawDaggers(x, col = '#d9f4ee', glow = '#63e3bb') {
  const one = (dx, rot) => {
    x.save(); x.translate(32 + dx, 32); x.rotate(rot);
    glowFill(x, col, 7, () => { x.beginPath(); x.moveTo(0, -22); x.lineTo(4, -12); x.lineTo(2.4, 6); x.lineTo(-2.4, 6); x.lineTo(-4, -12); x.closePath(); x.fill(); });
    x.fillStyle = '#3f7a70'; x.fillRect(-6, 6, 12, 2.6);
    x.fillStyle = '#2c2a38'; x.fillRect(-1.6, 8.6, 3.2, 9);
    x.restore();
  };
  one(-7, -0.5); one(7, 0.5);
}

function itemGlowColor(rar) {
  return ['#b9c2cc', '#62d47c', '#56a8ff', '#bd7dff', '#ff9a3c'][Math.max(0, Math.min(4, rar || 0))];
}

function drawArt(x, art, rar = 0) {
  const col = itemGlowColor(rar);
  x.save();
  // decorative base glow
  const rg = x.createRadialGradient(32, 33, 2, 32, 33, 30);
  rg.addColorStop(0, col + '55'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
  x.restore();
  switch (art) {
    case 'sword': drawSword(x, '#efe3c9', col); break;
    case 'glaive':
      x.save(); x.translate(32, 32); x.rotate(0.6);
      x.fillStyle = '#5b4631'; x.fillRect(-2, -26, 4, 54);
      glowFill(x, '#f1e6cd', 8, () => { x.beginPath(); x.moveTo(2, -26); x.quadraticCurveTo(18, -22, 14, -6); x.quadraticCurveTo(8, -12, 2, -10); x.closePath(); x.fill(); });
      x.restore(); break;
    case 'maul':
      x.save(); x.translate(32, 32); x.rotate(0.7);
      x.fillStyle = '#6a5038'; x.fillRect(-2.5, -8, 5, 38);
      const mg = x.createLinearGradient(-14, 0, 14, 0); mg.addColorStop(0, '#6f7784'); mg.addColorStop(0.5, '#d7dee6'); mg.addColorStop(1, '#5c6370');
      x.fillStyle = mg; x.fillRect(-15, -25, 30, 19);
      x.strokeStyle = '#2a2e36'; x.lineWidth = 1.5; x.strokeRect(-15, -25, 30, 19);
      glowFill(x, col, 6, () => { x.fillRect(-3, -19, 6, 7); });
      x.restore(); break;
    case 'greatsword': drawSword(x, '#f4ead2', col, 1); break;
    case 'staff': drawStaff(x, '#c9a15c', col, 0); break;
    case 'scepter':
      x.save(); x.translate(32, 32); x.rotate(0.6);
      x.fillStyle = '#7c5a2c'; x.fillRect(-2.5, -10, 5, 38);
      glowFill(x, col, 8, () => { x.beginPath(); x.moveTo(-9, -12); x.lineTo(0, -25); x.lineTo(9, -12); x.lineTo(0, -3); x.closePath(); x.fill(); });
      x.fillStyle = '#fff3cf'; x.beginPath(); x.arc(0, -14, 3.2, 0, 7); x.fill();
      x.restore(); break;
    case 'rod': drawStaff(x, '#e4d4a8', col, 0); break;
    case 'sunstaff': drawStaff(x, '#ffe19a', col, 1); break;
    case 'daggers': drawDaggers(x, '#e3f7f0', col); break;
    case 'kris':
      drawDaggers(x, '#e0fff3', col);
      glowFill(x, '#78f07a', 8, () => { x.beginPath(); x.arc(40, 44, 3, 0, 7); x.fill(); }); break;
    case 'cleavers':
      x.save(); x.translate(32, 32); x.rotate(-0.5);
      x.fillStyle = '#473a33'; x.fillRect(-2, -6, 4, 28);
      glowFill(x, '#e8d9c4', 6, () => { x.beginPath(); x.moveTo(2, -24); x.lineTo(17, -18); x.lineTo(17, -2); x.lineTo(2, -8); x.closePath(); x.fill(); });
      x.restore();
      x.save(); x.translate(32, 32); x.rotate(2.3);
      x.fillStyle = '#473a33'; x.fillRect(-2, -6, 4, 28);
      glowFill(x, '#e8d9c4', 6, () => { x.beginPath(); x.moveTo(2, -24); x.lineTo(17, -18); x.lineTo(17, -2); x.lineTo(2, -8); x.closePath(); x.fill(); });
      x.restore(); break;
    case 'nightfang': drawDaggers(x, '#b6ffe4', '#9b7bff'); star(x, 46, 16, 5, 4); x.fillStyle = '#c8fff0'; x.fill(); break;
    case 'light': case 'medium': case 'robe': case 'heavy': case 'plate':
      x.save(); x.translate(32, 32);
      const arm = art === 'robe' ? '#5b3f8a' : art === 'plate' ? '#8a939f' : art === 'heavy' ? '#6b4a3d' : art === 'medium' ? '#6d5a48' : '#4c6448';
      const arm2 = art === 'robe' ? '#2e2348' : '#2b2f38';
      glowFill(x, arm, 5, () => {
        x.beginPath(); x.moveTo(-13, -18); x.lineTo(-22, -10); x.lineTo(-17, 2); x.lineTo(-12, 0); x.lineTo(-11, 13);
        x.lineTo(0, art === 'robe' ? 25 : 20); x.lineTo(11, 13); x.lineTo(12, 0); x.lineTo(17, 2); x.lineTo(22, -10); x.lineTo(13, -18);
        x.lineTo(7, -21); x.lineTo(0, -14); x.lineTo(-7, -21); x.closePath(); x.fill();
      });
      x.fillStyle = arm2; x.beginPath(); x.moveTo(-11, 2); x.lineTo(11, 2); x.lineTo(11, 14); x.lineTo(0, art === 'robe' ? 25 : 20); x.lineTo(-11, 14); x.closePath(); x.fill();
      x.strokeStyle = col; x.lineWidth = 2; x.shadowColor = col; x.shadowBlur = 6;
      if (art === 'plate' || art === 'heavy') { x.beginPath(); x.moveTo(0, -13); x.lineTo(0, 10); x.moveTo(-9, -6); x.lineTo(9, -6); x.stroke(); }
      else if (art === 'robe') { x.beginPath(); x.moveTo(0, -13); x.lineTo(0, 20); x.stroke(); }
      else { x.beginPath(); x.moveTo(-11, 5); x.lineTo(11, 5); x.stroke(); }
      x.restore(); break;
    case 'hood': case 'helm': case 'circlet': case 'crown': case 'visor': case 'diadem':
      x.save(); x.translate(32, 32);
      if (art === 'hood') {
        glowFill(x, '#4c5a44', 4, () => { x.beginPath(); x.moveTo(0, -20); x.quadraticCurveTo(19, -16, 16, 10); x.lineTo(9, 17); x.lineTo(-9, 17); x.lineTo(-16, 10); x.quadraticCurveTo(-19, -16, 0, -20); x.fill(); });
        x.fillStyle = '#181a20'; x.beginPath(); x.ellipse(0, 0, 8, 10, 0, 0, 7); x.fill();
      } else {
        const mc = art === 'circlet' || art === 'diadem' ? col : '#c2c9d2';
        glowFill(x, mc, 6, () => { x.beginPath(); x.moveTo(-15, 8); x.quadraticCurveTo(-14, -12, 0, -17); x.quadraticCurveTo(14, -12, 15, 8); x.lineTo(11, 15); x.lineTo(-11, 15); x.closePath(); x.fill(); });
        x.fillStyle = '#1a1d26'; x.beginPath(); x.moveTo(-10, 2); x.lineTo(10, 2); x.lineTo(8, 12); x.lineTo(-8, 12); x.closePath(); x.fill();
        x.fillStyle = col;
        if (art === 'helm') { x.fillRect(-1.5, -15, 3, 16); x.fillRect(-8, 6, 16, 2); }
        if (art === 'crown') { for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(i * 9 - 4, -10); x.lineTo(i * 9, -22); x.lineTo(i * 9 + 4, -10); x.fill(); } }
        if (art === 'visor') { x.fillRect(-9, 0, 18, 3); x.fillStyle = '#ffb04d'; x.fillRect(-8, 4, 16, 2); }
        if (art === 'circlet' || art === 'diadem') { x.beginPath(); x.arc(0, -9, 3, 0, 7); x.fill(); if (art === 'diadem') { x.beginPath(); x.moveTo(0, -20); x.lineTo(3, -12); x.lineTo(-3, -12); x.fill(); } }
      }
      x.restore(); break;
    case 'boots':
      x.save(); x.translate(32, 32);
      glowFill(x, '#6b543f', 5, () => {
        x.beginPath(); x.moveTo(-9, -18); x.lineTo(3, -18); x.lineTo(4, 2); x.lineTo(16, 6); x.quadraticCurveTo(20, 8, 19, 14); x.lineTo(17, 17); x.lineTo(-8, 17); x.closePath(); x.fill();
      });
      x.fillStyle = col; x.fillRect(-8, 14, 26, 3);
      x.fillStyle = '#2c2420'; x.fillRect(-9, 8, 8, 3);
      x.restore(); break;
    case 'totem': case 'charm': case 'eye': case 'band': case 'reliquary':
      x.save(); x.translate(32, 32);
      if (art === 'charm' || art === 'band') {
        glowStroke(x, '#c9a15c', 4, 2.4, () => { x.beginPath(); x.arc(0, -6, 12, 0.2, Math.PI - 0.2); x.stroke(); });
        glowFill(x, col, 9, () => { x.beginPath(); x.arc(0, 6, 8, 0, 7); x.fill(); });
        x.fillStyle = '#fff1c9'; star(x, 0, 6, 4.5, 4); x.fill();
      } else if (art === 'eye') {
        x.fillStyle = '#2a1f2e'; x.beginPath(); x.ellipse(0, 0, 20, 13, 0, 0, 7); x.fill();
        glowFill(x, col, 10, () => { x.beginPath(); x.ellipse(0, 0, 12, 8, 0, 0, 7); x.fill(); });
        x.fillStyle = '#1a1014'; x.beginPath(); x.ellipse(0, 0, 4.5, 8, 0, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(-4, -3, 1.6, 0, 7); x.fill();
      } else if (art === 'reliquary') {
        glowFill(x, '#c9a15c', 6, () => { x.beginPath(); x.moveTo(-8, -12); x.lineTo(8, -12); x.lineTo(11, 4); x.lineTo(0, 19); x.lineTo(-11, 4); x.closePath(); x.fill(); });
        x.fillStyle = '#1c1626'; x.beginPath(); x.moveTo(-5, -9); x.lineTo(5, -9); x.lineTo(7, 2); x.lineTo(0, 13); x.lineTo(-7, 2); x.closePath(); x.fill();
        glowFill(x, col, 8, () => star(x, 0, 0, 6, 4)); 
      } else {
        glowFill(x, '#8a6a48', 4, () => { x.fillRect(-4, -4, 8, 24); x.beginPath(); x.moveTo(-12, -8); x.lineTo(12, -8); x.lineTo(7, -20); x.lineTo(-7, -20); x.closePath(); x.fill(); });
        x.fillStyle = col; x.beginPath(); x.arc(0, 6, 2.6, 0, 7); x.fill(); x.beginPath(); x.arc(0, -12, 2.6, 0, 7); x.fill();
      }
      x.restore(); break;
    default:
      glowFill(x, col, 8, () => star(x, 32, 32, 16, 5)); break;
  }
}

const SKILL_TINTS = {
  warden: ['#4a2f1b', '#120d0b', 'rgba(255,180,80,0.35)'],
  embercaller: ['#4b1f1a', '#130b10', 'rgba(255,120,50,0.38)'],
  nightblade: ['#163332', '#0a1014', 'rgba(90,230,190,0.30)']
};

function drawSkill(x, id, cls) {
  const t = SKILL_TINTS[cls] || SKILL_TINTS.warden;
  iconBg(x, t[0], t[1], t[2]);
  const W = '#ffe2a6', F = '#ffb347', O = '#ff7b3a', G = '#7df0c8', P = '#b18cff';
  switch (id) {
    case 'cleave':
      glowStroke(x, W, 10, 5, () => { x.beginPath(); x.arc(14, 40, 34, -1.45, -0.15); x.stroke(); });
      glowStroke(x, '#fff6dd', 4, 1.8, () => { x.beginPath(); x.arc(14, 40, 28, -1.35, -0.25); x.stroke(); });
      glowFill(x, '#e8c074', 5, () => { x.beginPath(); x.moveTo(12, 30); x.lineTo(48, 10); x.lineTo(50, 14); x.lineTo(16, 34); x.closePath(); x.fill(); }); break;
    case 'shield_bash':
      drawShield(x, 27, 34, 1.25, '#f0c873', '#3a2a22', 8);
      glowStroke(x, W, 8, 2.4, () => { x.beginPath(); x.moveTo(42, 18); x.lineTo(54, 12); x.moveTo(44, 25); x.lineTo(57, 24); x.moveTo(44, 32); x.lineTo(55, 37); x.stroke(); });
      star(x, 44, 25, 8, 4); x.fillStyle = 'rgba(255,240,200,0.8)'; x.fill(); break;
    case 'whirlwind':
      glowStroke(x, F, 9, 4.5, () => { x.beginPath(); x.arc(32, 32, 19, 0.2, 4.4); x.stroke(); });
      glowStroke(x, W, 7, 3, () => { x.beginPath(); x.arc(32, 32, 12, 2.8, 6.7); x.stroke(); });
      glowFill(x, '#fff0c0', 8, () => { x.beginPath(); x.arc(32, 32, 5, 0, 7); x.fill(); });
      drawFlame(x, 44, 18, 0.42, '#fff0b8', O); break;
    case 'iron_skin':
      drawShield(x, 32, 32, 1.35, '#ffd784', '#4a3524', 10);
      glowStroke(x, '#fff1c9', 6, 2, () => { x.beginPath(); x.moveTo(32, 18); x.lineTo(32, 46); x.moveTo(20, 30); x.lineTo(44, 30); x.stroke(); });
      star(x, 49, 16, 6, 4); x.fillStyle = W; x.fill(); break;
    case 'warhorn':
      glowFill(x, '#e9c06c', 8, () => {
        x.beginPath(); x.moveTo(14, 38); x.quadraticCurveTo(26, 44, 43, 24); x.lineTo(50, 17); x.quadraticCurveTo(53, 24, 48, 31); x.lineTo(51, 41); x.quadraticCurveTo(35, 38, 20, 45); x.closePath(); x.fill();
      });
      x.fillStyle = '#6b4a2b'; x.beginPath(); x.arc(48, 37, 7, 0, 7); x.fill();
      glowStroke(x, F, 7, 2.4, () => { x.beginPath(); x.arc(48, 37, 12, -1.2, 1.2); x.stroke(); x.beginPath(); x.arc(48, 37, 18, -1.0, 1.0); x.stroke(); }); break;
    case 'dawnbreaker':
      glowFill(x, '#ffe9b5', 10, () => { star(x, 32, 44, 15, 8); });
      glowFill(x, '#fff5da', 8, () => { x.beginPath(); x.moveTo(32, 8); x.lineTo(37, 30); x.lineTo(34, 46); x.lineTo(30, 46); x.lineTo(27, 30); x.closePath(); x.fill(); });
      x.strokeStyle = '#d59a45'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(24, 44); x.lineTo(40, 44); x.stroke(); break;
    case 'ember_bolt':
      glowFill(x, O, 12, () => { x.beginPath(); x.arc(40, 26, 11, 0, 7); x.fill(); });
      glowFill(x, '#ffe8a3', 8, () => { x.beginPath(); x.arc(41, 25, 6, 0, 7); x.fill(); });
      glowStroke(x, O, 8, 4, () => { x.beginPath(); x.moveTo(33, 33); x.quadraticCurveTo(22, 44, 12, 50); x.stroke(); });
      glowStroke(x, '#ffd27a', 5, 1.6, () => { x.beginPath(); x.moveTo(30, 28); x.quadraticCurveTo(20, 34, 10, 40); x.stroke(); x.moveTo(35, 35); x.lineTo(24, 54); x.stroke(); });
      star(x, 20, 20, 4, 4); x.fillStyle = F; x.fill(); break;
    case 'cinder_lance':
      glowStroke(x, O, 12, 9, () => { x.beginPath(); x.moveTo(9, 55); x.lineTo(56, 8); x.stroke(); });
      glowStroke(x, '#fff3cf', 8, 3.4, () => { x.beginPath(); x.moveTo(10, 54); x.lineTo(54, 10); x.stroke(); });
      glowFill(x, W, 8, () => { x.beginPath(); x.moveTo(54, 10); x.lineTo(40, 14); x.lineTo(50, 24); x.closePath(); x.fill(); }); break;
    case 'flame_nova':
      glowStroke(x, O, 10, 4, () => { x.beginPath(); x.arc(32, 34, 19, 0, 7); x.stroke(); });
      glowStroke(x, W, 7, 2.4, () => { x.beginPath(); x.arc(32, 34, 12, 0.6, 5.6); x.stroke(); });
      drawFlame(x, 32, 32, 0.7, '#fff3c4', O);
      drawFlame(x, 14, 44, 0.3, '#fff3c4', O); drawFlame(x, 50, 44, 0.3, '#fff3c4', O); break;
    case 'blink':
      x.save(); x.globalAlpha = 0.4; glowFill(x, F, 8, () => { x.beginPath(); x.ellipse(18, 42, 8, 14, 0.3, 0, 7); x.fill(); }); x.restore();
      glowFill(x, '#ffe8b0', 10, () => { x.beginPath(); x.moveTo(42, 14); x.lineTo(47, 30); x.lineTo(42, 48); x.lineTo(36, 46); x.lineTo(38, 30); x.lineTo(34, 20); x.closePath(); x.fill(); });
      for (const [sx, sy, r] of [[16, 22, 3.5], [24, 14, 2.5], [50, 22, 2.5], [48, 48, 3], [20, 52, 2], [12, 34, 2]]) { glowFill(x, '#ffd684', 6, () => star(x, sx, sy, r, 4)); } break;
    case 'meteor':
      glowStroke(x, O, 10, 6, () => { x.beginPath(); x.moveTo(14, 12); x.quadraticCurveTo(28, 28, 40, 42); x.stroke(); });
      glowStroke(x, '#ffe2a0', 7, 2.2, () => { x.beginPath(); x.moveTo(15, 13); x.quadraticCurveTo(28, 28, 39, 41); x.stroke(); });
      glowFill(x, '#ff8a3d', 12, () => { x.beginPath(); x.arc(43, 43, 9, 0, 7); x.fill(); });
      glowFill(x, '#fff1c2', 8, () => { x.beginPath(); x.arc(43, 42, 5, 0, 7); x.fill(); });
      glowStroke(x, F, 6, 2.2, () => { x.beginPath(); x.arc(43, 43, 15, 0.2, 1.4); x.stroke(); x.beginPath(); x.arc(43, 43, 15, 2.2, 3.0); x.stroke(); }); break;
    case 'dawnfall':
      glowFill(x, '#ffe9a8', 12, () => { star(x, 32, 30, 17, 8, 0.36); });
      x.fillStyle = '#fffbe8'; star(x, 32, 30, 8, 8, 0.4); x.fill();
      for (const [sx, sy, r] of [[13, 15, 3], [52, 18, 2.5], [16, 48, 2.5], [50, 49, 3.5], [32, 56, 2]]) { glowFill(x, F, 6, () => star(x, sx, sy, r, 4)); } break;
    case 'quick_cut':
      glowStroke(x, G, 10, 5, () => { x.beginPath(); x.moveTo(10, 20); x.quadraticCurveTo(34, 10, 56, 26); x.stroke(); });
      glowStroke(x, '#eafff8', 6, 2.2, () => { x.beginPath(); x.moveTo(12, 22); x.quadraticCurveTo(34, 13, 54, 26); x.stroke(); });
      glowStroke(x, G, 8, 4, () => { x.beginPath(); x.moveTo(12, 46); x.quadraticCurveTo(30, 54, 54, 40); x.stroke(); });
      glowFill(x, '#fff', 6, () => star(x, 20, 18, 3, 4)); break;
    case 'venom_edge':
      x.save(); x.translate(32, 32); x.rotate(0.8);
      glowFill(x, '#d9ffef', 8, () => { x.beginPath(); x.moveTo(0, -25); x.lineTo(5, -12); x.lineTo(3, 8); x.lineTo(-3, 8); x.lineTo(-5, -12); x.closePath(); x.fill(); });
      x.fillStyle = '#3b8a5a'; x.fillRect(-7, 8, 14, 3); x.fillStyle = '#243038'; x.fillRect(-1.7, 11, 3.4, 10);
      x.restore();
      glowFill(x, '#78f07a', 10, () => { x.beginPath(); x.arc(45, 46, 6, 0, 7); x.fill(); }); 
      glowFill(x, '#c8ffb0', 4, () => { x.beginPath(); x.arc(44, 45, 2.4, 0, 7); x.fill(); });
      glowFill(x, '#78f07a', 6, () => { x.beginPath(); x.arc(15, 50, 3.4, 0, 7); x.fill(); x.beginPath(); x.arc(50, 16, 2.6, 0, 7); x.fill(); }); break;
    case 'fan_of_knives':
      for (const [ang, len] of [[-0.75, 1], [-0.38, 1.08], [0, 1.15], [0.38, 1.08], [0.75, 1]]) {
        x.save(); x.translate(18, 46); x.rotate(ang - 0.65);
        glowFill(x, '#d6fff3', 6, () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(-3.4, 5); x.lineTo(-2.6, 12); x.lineTo(-1.4, 12 + 26 * len); x.lineTo(0, 16 + 28 * len); x.lineTo(1.4, 12 + 26 * len); x.lineTo(2.6, 12); x.lineTo(3.4, 5); x.closePath(); x.fill(); });
        x.restore();
      }
      glowStroke(x, G, 8, 2, () => { x.beginPath(); x.arc(18, 46, 33, -1.25, 0.05); x.stroke(); }); break;
    case 'shadowstep':
      glowStroke(x, P, 10, 7, () => { x.beginPath(); x.moveTo(12, 48); x.quadraticCurveTo(28, 34, 48, 14); x.stroke(); });
      glowStroke(x, '#e6dcff', 6, 2.2, () => { x.beginPath(); x.moveTo(16, 46); x.quadraticCurveTo(30, 33, 46, 16); x.stroke(); });
      x.save(); x.globalAlpha = 0.45; glowFill(x, P, 8, () => { x.beginPath(); x.arc(18, 44, 8, 0, Math.PI * 1.3); x.lineTo(18, 44); x.fill(); }); x.restore();
      glowFill(x, '#cdb8ff', 8, () => { x.beginPath(); x.moveTo(48, 10); x.lineTo(53, 18); x.lineTo(46, 22); x.lineTo(43, 16); x.closePath(); x.fill(); }); break;
    case 'smoke_veil':
      glowFill(x, '#7b6bb5', 8, () => { for (const [cx, cy, r] of [[22, 38, 12], [36, 30, 15], [48, 40, 10], [30, 46, 11], [42, 48, 9]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } });
      glowStroke(x, '#d6c8ff', 6, 2, () => { x.beginPath(); x.arc(32, 38, 9, 0.4, 2.4); x.stroke(); x.beginPath(); x.arc(44, 34, 7, 2.9, 5.1); x.stroke(); });
      glowFill(x, '#d6c8ff', 6, () => { x.beginPath(); x.arc(24, 20, 2.2, 0, 7); x.fill(); x.beginPath(); x.arc(50, 22, 1.8, 0, 7); x.fill(); }); break;
    case 'nightfall':
      glowFill(x, '#0c1a24', 0, () => { x.beginPath(); x.arc(36, 28, 15, 0.5, 5.6); x.fill(); });
      glowStroke(x, G, 8, 4, () => { x.beginPath(); x.moveTo(12, 50); x.lineTo(50, 12); x.stroke(); });
      glowStroke(x, '#e6fff8', 6, 1.8, () => { x.beginPath(); x.moveTo(14, 49); x.lineTo(49, 14); x.stroke(); });
      glowStroke(x, P, 8, 3, () => { x.beginPath(); x.arc(40, 30, 12, -0.9, 0.6); x.stroke(); });
      glowFill(x, G, 6, () => { star(x, 18, 18, 4, 4); star(x, 52, 46, 3, 4); }); break;
    default:
      glowFill(x, W, 8, () => star(x, 32, 32, 15, 5));
  }
}

export function skillIconURL(id, cls) {
  const key = 'sk:' + id + ':' + cls;
  if (cache.has(key)) return cache.get(key);
  const [c, x] = mk(64, 64);
  drawSkill(x, id, cls);
  const u = c.toDataURL('image/png');
  cache.set(key, u);
  return u;
}

export function emblemURL(cls) {
  const key = 'em:' + cls;
  if (cache.has(key)) return cache.get(key);
  const [c, x] = mk(128, 128);
  const info = { warden: ['#5a3a1c', '#170f0c', '#ffc76b', 'warden'], embercaller: ['#5a241c', '#160b11', '#ff9a4d', 'embercaller'], nightblade: ['#163c3a', '#091014', '#6ff0c8', 'nightblade'] }[cls] || ['#333', '#111', '#ccc', 'warden'];
  x.fillStyle = '#0a0c12'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  const g = x.createRadialGradient(48, 40, 4, 64, 64, 62);
  g.addColorStop(0, info[0]); g.addColorStop(1, info[1]);
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
  x.save(); x.translate(32, 32); x.scale(1.0, 1.0);
  // draw in 64 space using mini icons
  const [mc, mx] = mk(64, 64);
  if (cls === 'warden') {
    // shield + lantern flame
    mx.save(); mx.translate(0, 0);
    drawShield(mx, 32, 34, 1.75, info[2], '#3b2415', 12);
    drawFlame(mx, 32, 34, 0.75, '#fff1bf', '#ff9d3c');
    mx.restore();
  } else if (cls === 'embercaller') {
    drawFlame(mx, 32, 36, 1.6, '#fff0b0', '#ff7b3a');
    mx.strokeStyle = info[2]; mx.lineWidth = 2.6; mx.shadowColor = info[2]; mx.shadowBlur = 8;
    mx.beginPath(); mx.arc(32, 34, 24, 0.2, Math.PI * 1.35); mx.stroke();
  } else {
    // crescent + daggers
    mx.save(); mx.translate(32, 32); mx.rotate(-0.7);
    glowFill(mx, info[2], 10, () => { mx.beginPath(); mx.moveTo(0, -24); mx.lineTo(5, -12); mx.lineTo(3, 6); mx.lineTo(-3, 6); mx.lineTo(-5, -12); mx.closePath(); mx.fill(); });
    mx.fillStyle = '#27313e'; mx.fillRect(-7, 6, 14, 3); mx.fillRect(-1.8, 9, 3.6, 11);
    mx.restore();
    mx.strokeStyle = '#b18cff'; mx.lineWidth = 3; mx.shadowColor = '#b18cff'; mx.shadowBlur = 8;
    mx.beginPath(); mx.arc(32, 32, 20, -0.6, 3.2); mx.stroke();
  }
  x.drawImage(mc, 0, 0);
  x.restore();
  // ring frame
  x.strokeStyle = 'rgba(240,200,120,0.8)'; x.lineWidth = 2.5; x.shadowColor = info[2]; x.shadowBlur = 8;
  x.beginPath(); x.arc(64, 64, 59, 0, 7); x.stroke();
  x.shadowBlur = 0; x.strokeStyle = 'rgba(255,240,200,0.35)'; x.lineWidth = 1;
  x.beginPath(); x.arc(64, 64, 53, 0, 7); x.stroke();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.arc(64 + Math.cos(a) * 59, 64 + Math.sin(a) * 59, 1.8, 0, 7); x.fillStyle = '#ffe2a0'; x.fill(); }
  const u = c.toDataURL('image/png');
  cache.set(key, u);
  return u;
}

export function itemIconURL(item, size = 64) {
  const rar = typeof item === 'string' ? 0 : (['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(item.rarity));
  const art = typeof item === 'string' ? item : item.art;
  const key = 'it:' + art + ':' + rar;
  if (cache.has(key)) return cache.get(key);
  const [c, x] = mk(64, 64);
  const cols = [['#2b313c', '#11141b'], ['#1d3a2a', '#0c1410'], ['#1a2f4e', '#0b111c'], ['#2f1f4c', '#100b1a'], ['#4c2a13', '#180d08']];
  const col = cols[Math.max(0, Math.min(4, rar))] || cols[0];
  iconBg(x, col[0], col[1], null);
  drawArt(x, art, rar);
  const u = c.toDataURL('image/png');
  cache.set(key, u);
  return u;
}

export function potionIconURL() {
  const key = 'potion';
  if (cache.has(key)) return cache.get(key);
  const [c, x] = mk(64, 64);
  iconBg(x, '#3a1a1e', '#140b0e', 'rgba(255,90,80,0.35)');
  const g = x.createRadialGradient(28, 36, 2, 32, 38, 18);
  g.addColorStop(0, '#ffd9b0'); g.addColorStop(0.4, '#ff6a4d'); g.addColorStop(1, '#8a1f2a');
  x.fillStyle = g; x.shadowColor = '#ff5a3c'; x.shadowBlur = 12;
  x.beginPath(); x.arc(32, 38, 15, 0, 7); x.fill(); x.shadowBlur = 0;
  x.fillStyle = '#d9d2c0'; x.fillRect(27, 15, 10, 9);
  roundRect(x, 25, 11, 14, 6, 2); x.fillStyle = '#9a7444'; x.fill();
  x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.ellipse(26, 34, 3.4, 5.5, 0.5, 0, 7); x.fill();
  glowFill(x, '#fff1c0', 6, () => star(x, 46, 20, 4, 4));
  const u = c.toDataURL('image/png');
  cache.set(key, u);
  return u;
}

export function glyphURL(name, color = '#ffe2a0') {
  const key = 'g:' + name + color;
  if (cache.has(key)) return cache.get(key);
  const [c, x] = mk(48, 48);
  x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 2.6; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = color; x.shadowBlur = 5;
  switch (name) {
    case 'bag': x.beginPath(); x.moveTo(12, 18); x.lineTo(36, 18); x.lineTo(40, 38); x.lineTo(8, 38); x.closePath(); x.stroke(); x.beginPath(); x.arc(24, 18, 8, Math.PI, 0); x.stroke(); break;
    case 'person': x.beginPath(); x.arc(24, 16, 7, 0, 7); x.stroke(); x.beginPath(); x.moveTo(10, 40); x.quadraticCurveTo(10, 26, 24, 26); x.quadraticCurveTo(38, 26, 38, 40); x.stroke(); break;
    case 'social': x.beginPath(); x.arc(17, 18, 6, 0, 7); x.stroke(); x.beginPath(); x.arc(32, 20, 5, 0, 7); x.stroke(); x.beginPath(); x.moveTo(6, 38); x.quadraticCurveTo(7, 27, 17, 27); x.quadraticCurveTo(25, 27, 26, 34); x.moveTo(29, 30); x.quadraticCurveTo(33, 27, 37, 29); x.quadraticCurveTo(42, 31, 42, 38); x.stroke(); break;
    case 'sound': x.beginPath(); x.moveTo(8, 19); x.lineTo(16, 19); x.lineTo(26, 11); x.lineTo(26, 37); x.lineTo(16, 29); x.lineTo(8, 29); x.closePath(); x.stroke(); x.beginPath(); x.arc(26, 24, 8, -0.8, 0.8); x.stroke(); x.beginPath(); x.arc(26, 24, 14, -0.8, 0.8); x.stroke(); break;
    case 'mute': x.beginPath(); x.moveTo(8, 19); x.lineTo(16, 19); x.lineTo(26, 11); x.lineTo(26, 37); x.lineTo(16, 29); x.lineTo(8, 29); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(32, 17); x.lineTo(42, 31); x.moveTo(42, 17); x.lineTo(32, 31); x.stroke(); break;
    case 'help': x.beginPath(); x.arc(24, 24, 16, 0, 7); x.stroke(); x.beginPath(); x.moveTo(19, 18); x.quadraticCurveTo(20, 11, 26, 12); x.quadraticCurveTo(33, 13, 30, 20); x.quadraticCurveTo(28, 24, 24, 25); x.lineTo(24, 30); x.stroke(); x.beginPath(); x.arc(24, 36, 1.6, 0, 7); x.fill(); break;
    case 'bag2': x.beginPath(); x.arc(24, 24, 15, 0, 7); x.stroke(); x.beginPath(); x.moveTo(24, 12); x.lineTo(24, 30); x.moveTo(17, 24); x.lineTo(24, 32); x.lineTo(31, 24); x.stroke(); break;
    case 'coin': x.beginPath(); x.arc(24, 24, 15, 0, 7); x.stroke(); x.beginPath(); x.arc(24, 24, 10, 0, 7); x.stroke(); x.fillRect(22, 17, 4, 14); break;
    case 'close': x.beginPath(); x.moveTo(14, 14); x.lineTo(34, 34); x.moveTo(34, 14); x.lineTo(14, 34); x.stroke(); break;
    case 'crown': x.beginPath(); x.moveTo(10, 34); x.lineTo(8, 16); x.lineTo(18, 25); x.lineTo(24, 11); x.lineTo(30, 25); x.lineTo(40, 16); x.lineTo(38, 34); x.closePath(); x.stroke(); break;
    case 'skull': x.beginPath(); x.arc(24, 20, 11, 0.2, Math.PI - 0.2 + Math.PI); x.closePath(); x.stroke(); x.beginPath(); x.arc(19, 20, 2.6, 0, 7); x.arc(29, 20, 2.6, 0, 7); x.fill(); x.fillRect(20, 29, 8, 7); break;
    default: x.beginPath(); x.arc(24, 24, 8, 0, 7); x.fill();
  }
  const u = c.toDataURL('image/png');
  cache.set(key, u);
  return u;
}
