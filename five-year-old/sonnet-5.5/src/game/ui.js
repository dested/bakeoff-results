// The few buttons, all big and all pictures, and the helpful hand.

import { INK, circle, ellipse, fillStroke, lin, ball, shine, star, roundRect, heart, eye, mouth, softShadow } from '../art/common.js';
import { paintPlaceIcon } from '../art/scenes.js';
import { HATS } from '../art/hats.js';
import { drawTeddy } from './story.js';
import { PLACES } from './data.js';
import { TAU, clamp, backOut, easeInOut, approach } from '../util.js';

const BED = ['milk', 'teddy', 'blanket', 'moon'];

export class Ui {
  constructor(world) {
    this.w = world;
    this.food = [];
    this.places = [];
    this.wardrobe = null;
    this.basket = null;
    this.parent = null;
    this.pressed = {};
    this.showT = 0;
    this.newPlace = null;
    this.page = 0;
    this.hint = null;
    this.hintWait = 4.2;
    this.hintCount = 0;
  }

  slots() {
    return this.w.view.portrait ? 7 : 6;
  }

  // which foods are on the tray right now
  trayFoods() {
    const all = this.w.save.foods;
    const n = this.slots();
    if (all.length <= n + 1) return all.slice(0, n + 1);
    // strawberries and beans are always there, in their places: everybody has favourites
    const fixed = ['strawberry', 'beans'];
    const rest = all.filter((f) => !fixed.includes(f));
    const per = n - fixed.length;
    const pages = Math.ceil(rest.length / per);
    const start = ((this.page % pages) + pages) % pages * per;
    const list = rest.slice(start, start + per);
    for (let i = 0; list.length < per; i++) list.push(rest[i]);
    return [...fixed, ...list];
  }

  showFood(id) {
    const all = this.w.save.foods;
    const n = this.slots();
    if (all.length <= n + 1) return;
    const rest = all.filter((f) => f !== 'beans' && f !== 'strawberry');
    this.page = Math.floor(rest.indexOf(id) / (n - 2));
    this.layout();
  }

  layout() {
    const w = this.w;
    const { W, H, portrait, s } = w.view;
    if (!W) return;
    const phase = w.story ? w.story.phase : 'day';
    this.food = [];
    this.places = [];
    this.basket = null;
    const R = portrait ? 66 : clamp(32 / s, 60, 68);
    let items;
    if (phase === 'night') items = [];
    else if (phase === 'bed') items = BED.map((id) => ({ bed: id }));
    else {
      items = this.trayFoods().map((id) => ({ food: id }));
      if (w.save.foods.length > this.slots() + 1) items.push({ basket: true });
    }
    const perRow = portrait ? 4 : items.length;
    const rows = Math.ceil(items.length / Math.max(1, perRow));
    const gap = portrait ? 150 : Math.min(R * 2 + 24, (W - 40) / Math.max(1, items.length));
    items.forEach((it, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, items.length - row * perRow);
      const x = W / 2 + ((i % perRow) - (inRow - 1) / 2) * gap;
      const y = H - (R + 14) - (w.view.safe?.b || 0) - (rows - 1 - row) * (R * 2 + 16);
      const b = { x, y, r: R, ...it };
      if (it.basket) this.basket = b;
      else this.food.push(b);
    });
    const unlocked = PLACES.filter((p) => w.save.places.includes(p));
    const pr = portrait ? 46 : clamp(26 / s, 48, 58);
    if (unlocked.length > 1 && phase !== 'night' && phase !== 'bed') {
      unlocked.forEach((p, i) => {
        const k = unlocked.length - 1 - i;
        const top = w.view.safe?.t || 0;
        this.places.push(portrait ? { id: p, x: W - pr - 12 - (w.view.safe?.r || 0), y: top + pr + 14 + i * (pr * 2 + 14), r: pr } : { id: p, x: W - pr - 18 - (w.view.safe?.r || 0) - k * (pr * 2 + 16), y: top + pr + 18, r: pr });
      });
    }
    this.wardrobe = w.save.hats.length && phase !== 'night' && phase !== 'bed' ? { x: (w.view.safe?.l || 0) + (portrait ? pr + 12 : Math.max(pr + 72, pr + 20 + 1.7 * Math.max(30, 28 / s))), y: (w.view.safe?.t || 0) + (portrait ? pr + Math.max(60, 56 / s) : pr + 18), r: pr } : null;
    const safe = w.view.safe || { t: 0, b: 0, l: 0, r: 0 };
    const pr2 = Math.max(24, 22 / s), inset = Math.max(30, 28 / s);
    this.parent = { x: inset + (safe.l || 0), y: inset + safe.t, r: pr2 };
    this.parent2 = { x: W - inset - (safe.r || 0), y: H - inset - safe.b, r: pr2 };
  }

  foodPos(id) {
    const b = this.food.find((f) => f.food === id) || this.basket || this.food[this.food.length - 1];
    if (b) return [b.x, b.y];
    // the tray hasn't got it yet: aim where it will be
    return [this.w.view.W / 2 + 200, this.w.view.H - 80];
  }

  placePos(id) {
    const b = this.places.find((p) => p.id === id);
    return b ? [b.x, b.y] : [this.w.view.W - 70, 70];
  }

  press(key) {
    this.pressed[key] = 1;
  }

  // returns 'ui' if a button was hit
  tap(x, y, pointer) {
    const w = this.w;
    const hit = (b, pad = 8) => b && Math.hypot(x - b.x, y - b.y) < b.r + pad;
    if (w.entering) return null;
    for (const b of this.food) {
      if (!hit(b)) continue;
      w.stats.effects++;
      if (b.bed) {
        this.press(b.bed);
        w.story.bedTap(b.bed);
      } else {
        this.press(b.food);
        w.snd('tap');
        const p = w.pointers.get(pointer);
        if (p) w.pickUp(p, b.food, b);
      }
      return 'ui';
    }
    if (hit(this.basket)) {
      this.press('basket');
      this.page++;
      this.layout();
      this.toss = 0;
      w.snd('popcorn', { pitch: 0.8 });
      for (const b of this.food) w.fx.sparkles(b.x, b.y, 4, 180);
      return 'ui';
    }
    for (const b of this.places) {
      if (!hit(b, 4)) continue;
      this.press(b.id);
      if (this.newPlace === b.id) this.newPlace = null;
      w.snd('click');
      if (!w.startTravel(b.id)) w.snd('boing');
      return 'ui';
    }
    if (hit(this.wardrobe, 6)) {
      this.press('hat');
      const hats = [null, ...w.save.hats];
      w.save.hat = hats[(hats.indexOf(w.save.hat) + 1) % hats.length];
      w.uni.squash(2.4);
      w.uni.setMood(w.rng.pick(['love', 'proud', 'laugh']), 1.2);
      w.snd('boing', { pitch: w.rng.range(1, 1.5) });
      w.snd('sparkle', { delay: 0.1 });
      const [hx, hy] = w.uni.at('horn');
      w.fx.sparkles(hx + 40, hy + 30, 12, 260);
      w.stats.sig++;
      w.persist();
      return 'ui';
    }
    return null;
  }

  stopHint() {
    this.hint = null;
    this.hintCount = 0;
  }

  // something she could do next, most interesting first
  targets() {
    const w = this.w;
    const st = w.story;
    const list = [];
    const add = (x, y, weight, extra = {}) => list.push({ x, y, weight, ...extra });
    if (w.introBubble.on) return [{ x: w.introBubble.x + 40, y: w.introBubble.y + 30, weight: 1 }];
    if (st.gift && st.gift.t > 1) return [{ x: st.gift.x + 20, y: st.gift.y + 30, weight: 1 }];
    if (st.phase === 'night') {
      add(w.view.W * w.rng.range(0.15, 0.85), w.view.H * w.rng.range(0.12, 0.3), 1);
      return list;
    }
    if (st.phase === 'bed') {
      for (const b of this.food) if (!st.done[b.bed]) add(b.x, b.y, 1);
      if (list.length) return [list[0]];
    }
    if (w.uni.state === 'full') { const [x, y] = w.uni.at('tummy'); return [{ x, y, weight: 1 }]; }
    if (this.newPlace) { const [x, y] = this.placePos(this.newPlace); return [{ x, y, weight: 1 }]; }
    for (const b of this.food) if (b.food) add(b.x, b.y, 5 / this.food.length);
    const [bx, by] = w.uni.at('butt');
    add(bx, by, 1.2);
    const [nx, ny] = w.uni.at('nose');
    add(nx, ny, 0.5);
    const [hx, hy] = w.uni.at('horn');
    add(hx, hy + 10, 0.5);
    for (const f of w.friends) { const [x, y] = f.centre(); add(x, y, 1.6 / Math.max(1, w.friends.length)); }
    for (const b of w.bubbles) if (b.y < w.view.H - 180 && b.y > 120) { add(b.x, b.y, 0.6, { bubble: b }); break; }
    if (w.props.length) { const q = w.rng.pick(w.props); add(q.x, q.y + (q.cy || 0), 0.9); }
    for (const b of this.places) if (b.id !== w.place) add(b.x, b.y, 0.25);
    if (this.wardrobe) add(this.wardrobe.x, this.wardrobe.y, 0.3);
    return list;
  }

  update(dt) {
    const w = this.w;
    for (const k of Object.keys(this.pressed)) {
      this.pressed[k] -= dt * 3.2;
      if (this.pressed[k] <= 0) delete this.pressed[k];
    }
    if (this.showT > 0) this.showT = Math.min(1, this.showT + dt * 1.8);
    if (this.toss !== undefined && this.toss < 2) this.toss += dt * 2.6;
    const idle = w.time - w.lastInput;
    const wait = w.introBubble.on ? 1.6 : 4.2;
    if (w.story.phase === 'night') {
      this.hint = null;
      // something she could touch, said very quietly, and not for long
      if (idle > 7 && idle < 45 && Math.floor((idle - dt) / 8) !== Math.floor(idle / 8)) {
        const moon = w.props.find((q) => q.kind === 'sun');
        const [x, y] = moon ? [moon.x, moon.y] : w.uni.at('head');
        w.fx.sparkles(x, y, 5, 70, '#fff3b0');
        w.snd('twinkle', { vol: 0.3 });
      }
      return;
    }
    if (w.travel || w.entering || w.filming) { this.hint = null; return; }
    if (this.hint?.to) {
      const h = this.hint;
      h.t += dt;
      if (h.t - dt < 0.7 && h.t >= 0.7) { w.fx.ripple(h.x, h.y); w.snd('tap', { vol: 0.5 }); }
      if (h.t - dt < 2.1 && h.t >= 2.1) { w.fx.ripple(h.to[0], h.to[1]); w.snd('tap', { vol: 0.5, pitch: 1.3 }); }
      if (h.t > 2.8) { this.hint = null; this.hintGap = 2; }
      return;
    }
    if (this.hint) {
      const h = this.hint;
      h.t += dt;
      if (h.bubble) { h.x = h.bubble.x; h.y = h.bubble.y; }
      for (const at of [0.85, 1.35]) {
        if (h.t - dt < at && h.t >= at) {
          w.fx.ripple(h.x, h.y);
          w.snd('tap', { vol: 0.5, pitch: at > 1 ? 1.25 : 1 });
        }
      }
      if (h.t > 2.6) { this.hint = null; this.hintGap = 1.6 + Math.min(6, this.hintCount); }
      return;
    }
    this.hintGap = Math.max(0, (this.hintGap || 0) - dt);
    if (idle > wait && this.hintGap <= 0) {
      const list = this.targets();
      if (!list.length) return;
      let sum = 0;
      for (const c of list) sum += c.weight;
      let r = w.rng.next() * sum;
      let pick = list[0];
      for (const c of list) { r -= c.weight; if (r <= 0) { pick = c; break; } }
      // now and then, demonstrate carrying a snack to a friend
      const beans = this.food.find((b) => b.food === 'beans');
      const friend = w.friends.find((f) => !f.flight && !f.held);
      if (this.hintCount % 3 === 2 && beans && friend && w.story.phase === 'day' && !w.story.gift && !this.newPlace && w.uni.state !== 'full') {
        const [fx, fy] = friend.centre();
        pick = { x: beans.x, y: beans.y, to: [fx, fy + 30], icon: 'beans' };
      }
      // and, less often, what happens when you take hold of the sun
      const sun = w.props.find((q) => q.kind === 'sun');
      if (this.hintCount % 5 === 4 && sun && w.story.phase === 'day' && !w.story.gift && !this.newPlace && w.uni.state !== 'full') {
        pick = { x: sun.x, y: sun.y, to: [sun.x + 40, sun.y + 250] };
      }
      this.hint = { ...pick, t: 0 };
      this.hintCount++;
      w.uni.lookToward(pick.x, pick.y, 2.4);
      if (this.hintCount % 2 === 1 && this.hintCount < 6 && w.story.phase !== 'night' && !w.introBubble.on) {
        w.snd('hum', { vol: 0.6, pitch: w.uni.pitch() });
        w.uni.earWiggle = 1;
      }
    }
  }

  button(ctx, b, key, fill = '#ffffff') {
    const p = this.pressed[key] || 0;
    const s = 1 - Math.sin(p * Math.PI) * 0.16 + p * 0.04;
    ctx.translate(b.x, b.y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(60,20,90,0.25)';
    circle(ctx, 0, 7, b.r);
    ctx.fill();
    circle(ctx, 0, 0, b.r);
    fillStroke(ctx, ball(ctx, 0, 0, b.r, '#ffffff', fill, '#e4d2fb'), 5, 'rgba(110,70,160,0.75)');
    shine(ctx, -b.r * 0.34, -b.r * 0.58, b.r * 0.32, b.r * 0.14, -0.5, 0.95);
  }

  draw(ctx, t) {
    const w = this.w;
    if (w.introBubble.on) { this.drawParent(ctx); return; }
    const k = this.showT > 0 ? backOut(this.showT) : 1;
    const slide = (1 - k) * 220;
    const bed = w.story.phase === 'bed';
    this.food.forEach((b, i) => {
      ctx.save();
      ctx.translate(0, slide + Math.sin(t * 2 + i * 0.8) * 3);
      const key = b.bed || b.food;
      this.button(ctx, b, key, bed ? '#efe8ff' : '#fff7ff');
      const s = b.r / 62;
      ctx.scale(s, s);
      // fresh from the basket, hopping into its place one after another
      const fresh = this.basket && b.food && i >= 2 && this.toss !== undefined ? clamp(this.toss - (i - 2) * 0.14, 0, 1) : 1;
      if (fresh < 1) {
        const k = easeInOut(fresh);
        ctx.translate(((this.basket.x - b.x) * (1 - k)) / s, (-Math.sin(k * Math.PI) * 150) / s);
        ctx.rotate((1 - k) * 4);
      }
      if (b.food) w.drawFoodIcon(ctx, b.food, 0.92);
      else drawBedIcon(ctx, b.bed, t);
      if (bed && w.story.done[b.bed]) {
        ctx.beginPath();
        ctx.arc(32, 32, 19, 0, TAU);
        fillStroke(ctx, '#63dd78', 4);
        heart(ctx, 32, 32, 11);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      ctx.restore();
    });
    if (this.basket) {
      const b = this.basket;
      ctx.save();
      ctx.translate(0, slide);
      this.button(ctx, b, 'basket', '#fff0c8');
      const s = b.r / 62;
      ctx.scale(s, s);
      drawBasket(ctx);
      ctx.restore();
    }
    for (const b of this.places) {
      ctx.save();
      const here = w.place === b.id;
      const fresh = this.newPlace === b.id;
      if (fresh) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(t * 1.4);
        for (let i = 0; i < 6; i++) {
          ctx.rotate(TAU / 6);
          star(ctx, b.r + 14, 0, 11 + Math.sin(t * 6 + i) * 3, 4, 0.34);
          ctx.fillStyle = '#fff6a0';
          ctx.fill();
        }
        ctx.restore();
      }
      const bounce = fresh ? 1 + Math.sin(t * 7) * 0.06 : 1;
      this.button(ctx, b, b.id, here ? '#ffe14d' : '#ffffff');
      ctx.scale(bounce, bounce);
      paintPlaceIcon(ctx, b.id, b.r - 8);
      circle(ctx, 0, 0, b.r - 8);
      fillStroke(ctx, null, 3.5, 'rgba(90,50,130,0.8)');
      if (here) {
        circle(ctx, 0, 0, b.r - 1);
        fillStroke(ctx, null, 7, '#ffd83d');
      }
      ctx.restore();
    }
    if (this.wardrobe) {
      const b = this.wardrobe;
      ctx.save();
      this.button(ctx, b, 'hat', '#ffe3f4');
      const s = b.r / 66;
      ctx.scale(s, s);
      const hats = [null, ...w.save.hats];
      const next = hats[(hats.indexOf(w.save.hat) + 1) % hats.length];
      if (next) {
        ctx.save();
        ctx.translate(0, next === 'starglasses' ? -74 : 30);
        ctx.translate(next === 'starglasses' ? 5 : 0, 0);
        ctx.scale(0.72, 0.72);
        HATS[next].draw(ctx, t);
        ctx.restore();
      } else drawBareHead(ctx);
      ctx.restore();
    }
    this.drawParent(ctx);
  }

  // Small and dim: nothing here for a child. It needs a long press.
  drawParent(ctx) {
    if (!this.parent || this.w.filming) return;
    ctx.save();
    ctx.globalAlpha = 0.28;
    for (const b of [this.parent, this.parent2]) {
      circle(ctx, b.x, b.y, 14);
      ctx.fillStyle = '#3b2064';
      ctx.fill();
      ctx.fillStyle = '#fff';
      for (const d of [-6, 0, 6]) { circle(ctx, b.x + d, b.y, 2.2); ctx.fill(); }
    }
    ctx.restore();
  }

  drawHint(ctx, t) {
    const h = this.hint;
    if (!h) return;
    const w = this.w;
    if (h.to) {
      const inK = easeInOut(clamp(h.t / 0.65, 0, 1));
      const drag = easeInOut(clamp((h.t - 0.85) / 1.2, 0, 1));
      const x = h.x + (h.to[0] - h.x) * drag + (1 - inK) * 160;
      const y = h.y + (h.to[1] - h.y) * drag - Math.sin(drag * Math.PI) * 90 - (1 - inK) * 130;
      ctx.save();
      ctx.globalAlpha = Math.min(1, h.t * 4) * clamp((2.8 - h.t) / 0.4, 0, 1);
      if (h.icon && h.t > 0.75) {
        ctx.save();
        ctx.translate(x, y - 30);
        w.drawFoodIcon(ctx, h.icon, 1);
        ctx.restore();
      } else if (!h.icon) {
        // a dotted trail shows which way to pull
        ctx.fillStyle = '#fff';
        for (let k = 0.08; k < drag; k += 0.09) {
          circle(ctx, h.x + (h.to[0] - h.x) * k, h.y + (h.to[1] - h.y) * k - Math.sin(k * Math.PI) * 90, 7);
          ctx.fill();
        }
      }
      ctx.translate(x + 4, y + 8);
      ctx.rotate(-0.42);
      drawHand(ctx);
      ctx.restore();
      return;
    }
    const inK = easeInOut(clamp(h.t / 0.75, 0, 1));
    const out = clamp((2.6 - h.t) / 0.45, 0, 1);
    const fromX = h.x + (h.x > w.view.W * 0.6 ? -170 : 170), fromY = h.y + (h.y > w.view.H * 0.55 ? -150 : 190);
    const x = fromX + (h.x - fromX) * inK, y = fromY + (h.y - fromY) * inK;
    const dab = (at) => Math.max(0, 1 - Math.abs(h.t - at) / 0.18);
    const press = dab(0.85) + dab(1.35);
    ctx.save();
    ctx.globalAlpha = Math.min(1, h.t * 4) * out;
    // a glow says "here"
    const gr = ctx.createRadialGradient(h.x, h.y, 8, h.x, h.y, 84);
    gr.addColorStop(0, `rgba(255,255,190,${0.75 * inK * (0.7 + 0.3 * Math.sin(t * 8))})`);
    gr.addColorStop(1, 'rgba(255,255,190,0)');
    ctx.fillStyle = gr;
    circle(ctx, h.x, h.y, 84);
    ctx.fill();
    ctx.translate(x + 4, y + 8 - press * 12 + Math.sin(t * 5) * 3);
    ctx.rotate(-0.42);
    ctx.scale(1 - press * 0.08, 1 - press * 0.08);
    drawHand(ctx);
    ctx.restore();
  }
}

// a white cartoon glove pointing up; the fingertip is at 0,0
export function drawHand(ctx) {
  ctx.beginPath();
  ctx.moveTo(-13, 14);
  ctx.bezierCurveTo(-15, -5, 15, -5, 13, 14);
  ctx.lineTo(13, 48);
  ctx.bezierCurveTo(20, 38, 36, 40, 35, 52);
  ctx.bezierCurveTo(44, 46, 58, 50, 55, 64);
  ctx.bezierCurveTo(66, 60, 76, 68, 71, 82);
  ctx.bezierCurveTo(68, 108, 56, 128, 36, 130);
  ctx.lineTo(8, 130);
  ctx.bezierCurveTo(-8, 126, -22, 100, -36, 84);
  ctx.bezierCurveTo(-48, 68, -30, 56, -16, 70);
  ctx.lineTo(-13, 72);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, -30, 0, 60, 130, '#ffffff', '#f1e4ff'), 5, INK);
  ctx.strokeStyle = 'rgba(100,60,140,0.6)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(13, 46); ctx.lineTo(13, 66);
  ctx.moveTo(35, 52); ctx.lineTo(34, 68);
  ctx.moveTo(55, 64); ctx.lineTo(53, 76);
  ctx.stroke();
  const cols = ['#ff5a7e', '#ffd83d', '#43c6f5'];
  cols.forEach((c, i) => {
    roundRect(ctx, 2, 128 + i * 9, 40, 10, 5);
    fillStroke(ctx, c, 3, INK);
  });
}

function drawBareHead(ctx) {
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(0, -46);
  ctx.lineTo(8, -14);
  ctx.closePath();
  fillStroke(ctx, '#ffd54a', 3.5, '#a86a2a');
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 10, -10);
    ctx.quadraticCurveTo(s * 30, -40, s * 30, -2);
    ctx.closePath();
    fillStroke(ctx, '#fbeefd', 3.5, INK);
  }
  circle(ctx, 0, 10, 28);
  fillStroke(ctx, '#fbeefd', 4, INK);
  eye(ctx, -10, 6, 6, { mood: 'laugh' });
  eye(ctx, 10, 6, 6, { mood: 'laugh' });
  mouth(ctx, 0, 20, 8, { open: 0.6 });
}

function drawBasket(ctx) {
  ctx.beginPath();
  ctx.arc(0, -4, 30, Math.PI, 0);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#a86a3a';
  ctx.stroke();
  for (const [x, y, c] of [[-18, -8, '#ff4d5e'], [2, -14, '#ffd83d'], [20, -7, '#63dd78']]) {
    circle(ctx, x, y, 13);
    fillStroke(ctx, c, 3.5);
  }
  ctx.beginPath();
  ctx.moveTo(-40, -6);
  ctx.lineTo(40, -6);
  ctx.lineTo(30, 34);
  ctx.lineTo(-30, 34);
  ctx.closePath();
  fillStroke(ctx, lin(ctx, 0, -6, 0, 34, '#e2a569', '#b8743f'), 4.5);
  ctx.strokeStyle = 'rgba(110,60,20,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const x of [-20, 0, 20]) { ctx.moveTo(x, -4); ctx.lineTo(x * 0.8, 32); }
  ctx.moveTo(-36, 12); ctx.lineTo(36, 12);
  ctx.stroke();
}

function drawBedIcon(ctx, id, t) {
  if (id === 'milk') {
    ctx.beginPath();
    ctx.moveTo(-23, -30);
    ctx.lineTo(23, -30);
    ctx.lineTo(18, 36);
    ctx.quadraticCurveTo(0, 42, -18, 36);
    ctx.closePath();
    fillStroke(ctx, 'rgba(190,230,255,0.75)', 4.5);
    ctx.beginPath();
    ctx.moveTo(-20, -14);
    ctx.quadraticCurveTo(0, -8, 20, -14);
    ctx.lineTo(16, 33);
    ctx.quadraticCurveTo(0, 38, -16, 33);
    ctx.closePath();
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    eye(ctx, -8, 8, 5);
    eye(ctx, 8, 8, 5);
    mouth(ctx, 0, 21, 6, {});
    ctx.strokeStyle = '#ff8fc7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(6, -12);
    ctx.lineTo(18, -44);
    ctx.stroke();
  } else if (id === 'teddy') {
    drawTeddy(ctx, 0, 44, 0.66, false, t);
  } else if (id === 'blanket') {
    roundRect(ctx, -38, -26, 76, 58, 12);
    fillStroke(ctx, lin(ctx, 0, -26, 0, 32, '#8fa0ff', '#5f55c9'), 4.5);
    roundRect(ctx, -38, -26, 76, 18, 9);
    fillStroke(ctx, '#fff', 4);
    for (const [x, y] of [[-18, 6], [10, 16], [20, -1]]) { star(ctx, x, y, 8); ctx.fillStyle = '#ffe98a'; ctx.fill(); }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0.55, Math.PI * 2 - 1.0);
    ctx.bezierCurveTo(-4, -26, -8, 14, 29, 18);
    ctx.closePath();
    fillStroke(ctx, lin(ctx, -30, -30, 20, 30, '#fff6b0', '#ffc93c'), 4.5, '#a8702a');
    eye(ctx, -16, -2, 6, { mood: 'sleep', color: '#7a4a12' });
    mouth(ctx, -12, 14, 6, { color: '#7a4a12' });
    for (const [x, y, s] of [[24, -20, 9], [30, 4, 6]]) { star(ctx, x, y, s, 4, 0.36); ctx.fillStyle = '#ffd83d'; ctx.fill(); }
  }
}
