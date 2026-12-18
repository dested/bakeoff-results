// 2D overlay canvas: name plates, health bars, damage numbers, loot labels, chat bubbles.
import * as THREE from 'three';
import { ST, HF, MONSTERS, AFFIXES, NPCS, CLASSES, RARITY_COLOR } from '../../../shared/defs.js';

const FONT = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif";
const _v = new THREE.Vector3();

export function initOverlay(S) {
  const G = S.G;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  (S.canvas.parentNode || document.body).insertBefore(cv, S.canvas.nextSibling);
  const ctx = cv.getContext('2d');
  let W = 1, H = 1, dpr = 1;
  const nums = [];           // floating numbers
  const bubbles = new Map(); // id -> {text, t}
  const P = { x: 0, y: 0, on: false };
  const wcache = new Map();
  function widthOf(font, str) { const k = font + str; let w = wcache.get(k); if (w === undefined) { if (wcache.size > 600) wcache.clear(); ctx.font = font; w = ctx.measureText(str).width; wcache.set(k, w); } return w; }

  function proj(x, y, h) {
    _v.set(x, h, y).project(S.camera);
    P.x = (_v.x * 0.5 + 0.5) * W; P.y = (-_v.y * 0.5 + 0.5) * H;
    P.on = _v.z < 1 && _v.x > -1.05 && _v.x < 1.05 && _v.y > -1.1 && _v.y < 1.1;
    return P;
  }
  function text(str, x, y, color, size, bold) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function bar(x, y, w, h, frac, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  function onEvent(ev) {
    if (ev[0] === 'hit') {
      const e = G.entities.get(ev[1]); if (!e) return;
      const fl = ev[3] | 0, amt = ev[2];
      let str, color = '#f4efe2', size = 17;
      if (fl & HF.DODGE) { str = 'dodge'; color = '#b8c8d8'; size = 14; }
      else if (fl & HF.BLOCK) { str = 'block'; color = '#b8c8d8'; size = 14; }
      else {
        if (!amt) return;
        str = String(Math.round(amt));
        if (fl & HF.HEAL) { color = '#6fe07a'; str = '+' + str; size = 15; }
        else if (fl & HF.MANA) { color = '#6aa8ff'; str = '+' + str; size = 14; }
        else if (ev[1] === G.myId) { color = '#ff5040'; size = 19; }
        else if (fl & HF.CRIT) { color = '#ffd84a'; size = 26; str += '!'; }
        else if (fl & HF.DOT) { color = fl & HF.FIRE ? '#ff9a50' : '#d8c0a0'; size = 13; }
        else if (fl & HF.FIRE) color = '#ffc890'; else if (fl & HF.FROST) color = '#a8d8ff'; else if (fl & HF.GLOAM) color = '#c8a8ff';
      }
      if (nums.length > 90) nums.shift();
      const h = S.actors.heightOf(e);
      nums.push({ x: e.x + (Math.random() - 0.5) * 0.7, y: e.y + (Math.random() - 0.5) * 0.4, h: h + 0.2, str, color, size, t: 0, vx: (Math.random() - 0.5) * 40, crit: !!(fl & HF.CRIT) });
    } else if (ev[0] === 'say') {
      bubbles.set(ev[1], { text: String(ev[2] || '').slice(0, 80), t: 0 });
    } else if (ev[0] === 'lvl') {
      const e = G.entities.get(ev[1]); if (e) nums.push({ x: e.x, y: e.y, h: 2.6, str: 'LEVEL ' + ev[2], color: '#ffe08a', size: 24, t: -0.3, vx: 0, crit: true, slow: true });
    }
  }

  function draw(dt, time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const hover = G.mouse ? G.mouse.hover : 0;
    const party = G.party && G.party.members ? G.party.members : null;
    for (const e of G.entities.values()) {
      if (Math.abs(e.x - S.tx) + Math.abs(e.y - S.tz) > 60) continue;
      const dead = !!(e.dead || (e.st & ST.DEAD));
      if (e.k === 'p') {
        proj(e.x, e.y, dead ? 1.0 : 2.45); if (!P.on) continue;
        const inParty = party && e.id !== G.myId && party.some((m) => m.id === e.id);
        const cc = (CLASSES[e.c] || {}).color || '#ddd';
        const x = P.x, y = P.y;
        if (e.id !== G.myId || dead) {
          text((e.n || '?') + '  ' + (e.l || 1), x, y, dead ? '#a09888' : inParty ? '#8ff0a0' : cc, 13, true);
          if (!dead && e.mhp) bar(x, y + 4, 44, 4, e.hp / e.mhp, inParty ? '#58d070' : '#b83a30');
          if (dead) text('fallen', x, y + 14, '#d0a070', 11, false);
        }
        const b = bubbles.get(e.id);
        if (b) {
          b.t += dt; if (b.t > 4.5) bubbles.delete(e.id);
          else {
            ctx.globalAlpha = Math.min(1, (4.5 - b.t) * 2);
            const tw = Math.min(320, widthOf('14px ' + FONT, b.text)) + 16; ctx.font = '14px ' + FONT;
            ctx.fillStyle = 'rgba(18,14,12,0.86)'; ctx.strokeStyle = 'rgba(200,160,100,0.7)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.rect(x - tw / 2, y - 44, tw, 24); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f0e6d2'; ctx.fillText(b.text, x, y - 27, 304);
            ctx.globalAlpha = 1;
          }
        }
      } else if (e.k === 'm') {
        if (dead) continue;
        const el = e.el | 0, hurt = e.mhp && e.hp < e.mhp;
        if (!hurt && el < 2 && hover !== e.id) continue;
        proj(e.x, e.y, S.actors.heightOf(e) + 0.35); if (!P.on) continue;
        const def = MONSTERS[e.t] || {};
        if (el === 3) { text(e.n || def.name || '', P.x, P.y, '#ff9a50', 18, true); continue; }
        const w = el === 2 ? 76 : 44;
        if (e.mhp) bar(P.x, P.y, w, el === 2 ? 6 : 4, e.hp / e.mhp, el === 2 ? '#ffb030' : (e.st & ST.WARDED) ? '#6bd5ff' : '#c8342c');
        if (el === 2) {
          text(e.n || def.name || '', P.x, P.y - 6, '#ffd75a', 14, true);
          if (e.af && e.af.length) text(e.af.map((k) => (AFFIXES[k] || {}).name || k).join(' · '), P.x, P.y - 22, (AFFIXES[e.af[0]] || {}).color || '#ccc', 11, false);
        } else if (hover === e.id) text((def.name || e.t) + '  ' + (e.l || ''), P.x, P.y - 5, el === 1 ? '#a8c8ff' : '#e0d8c8', 12, false);
      } else if (e.k === 'l') {
        proj(e.x, e.y, 0.9); if (!P.on) continue;
        let str, color;
        if (e.g) { str = e.g + ' gold'; color = '#ffd75a'; } else if (e.fl) { str = 'Flask'; color = '#ff7a70'; } else { str = (e.it && e.it.name) || 'Item'; color = RARITY_COLOR[(e.it && e.it.rar) | 0] || '#ccc'; }
        const tw = widthOf('bold 12px ' + FONT, str) + 10; ctx.font = 'bold 12px ' + FONT;
        ctx.fillStyle = hover === e.id ? 'rgba(60,44,24,0.92)' : 'rgba(8,6,8,0.72)'; ctx.fillRect(P.x - tw / 2, P.y - 13, tw, 17);
        ctx.fillStyle = color; ctx.fillText(str, P.x, P.y);
      } else if (e.k === 'n') {
        proj(e.x, e.y, 2.6); if (!P.on) continue;
        const n = NPCS[e.t] || {};
        text(n.name || e.t, P.x, P.y - 12, '#ffe0a0', 14, true); text(n.title || '', P.x, P.y + 2, '#c0b090', 11, false);
      }
    }
    // floating numbers
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt;
      const life = n.slow ? 2.0 : 0.9;
      if (n.t > life) { nums.splice(i, 1); continue; }
      if (n.t < 0) continue;
      proj(n.x, n.y, n.h); if (!P.on) continue;
      const u = n.t / life, pop = n.crit ? 1 + Math.max(0, 0.18 - n.t) * 4 : 1;
      ctx.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1;
      text(n.str, P.x + n.vx * u, P.y - u * 46 - (n.crit ? 8 : 0), n.color, Math.round(n.size * pop), true);
    }
    ctx.globalAlpha = 1;
  }

  return {
    canvas: cv, onEvent, draw,
    resize(w, h) { W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); },
  };
}
