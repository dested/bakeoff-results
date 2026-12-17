// How the unicorn behaves: eating, holding it in, letting it out.

import { UNI, uniToStage } from '../art/unicorn.js';
import { FOOD_FX } from './data.js';
import { RAINBOW } from '../art/common.js';
import { TAU, clamp, lerp, easeInOut, approach } from '../util.js';

export class UnicornCtl {
  constructor(world) {
    this.w = world;
    this.reset();
  }

  reset() {
    Object.assign(this, {
      x: 0, y: 0, rot: 0, scale: 1, face: 1, sx: 1, sy: 1,
      mood: 'happy', moodT: 0, mouth: 0, mouthT: 0, chewT: 0, blink: 0, blinkWait: 2,
      fill: 0, shownFill: 0, cheeks: 0, lookX: 0, lookY: 0, lookAt: null, lookT: 0,
      hornGlow: 0, earWiggle: 0, tailFlick: 0, legs: 0, legAmp: 0, tint: null, tintT: 0,
      mane: this.w.save.mane || 'rainbow', lying: 0, headDrop: 0, headTilt: 0, hatHop: 0, wind: [0, 0],
      state: 'idle', stateT: 0, belly: [], magic: 1, magicT: 0, magicStep: 0,
      sq: 0, sqv: 0, hop: 0, hopv: 0, idleT: 3, dance: 0, homeX: 0, homeY: 0,
      flight: null, slide: 0, px: 0, py: 0, extraRot: 0, sneezing: false,
    });
  }

  place(x, y) {
    this.homeX = x;
    this.homeY = y;
    if (this.state !== 'fly') { this.x = x; this.y = y; }
  }

  // ---- helpers
  at(part) {
    const p = UNI[part] || UNI.centre;
    return uniToStage(this, p.x, p.y);
  }

  pitch() {
    return this.scale < 0.8 ? 1.6 : this.scale > 1.15 ? 0.68 : 1;
  }

  setMood(mood, dur = 1) {
    this.mood = mood;
    this.moodT = dur;
  }

  openMouth(open, dur) {
    this.mouth = open;
    this.mouthT = dur;
  }

  squash(v) {
    this.sqv += v;
  }

  jump(v = 320) {
    if (this.hop <= 2) this.hopv = v;
  }

  go(state) {
    this.state = state;
    this.stateT = 0;
  }

  lookToward(x, y, dur = 1.2) {
    this.lookAt = [x, y];
    this.lookT = dur;
  }

  // ---- food
  eat(type) {
    const w = this.w;
    if (type === 'sock') return this.spit();
    this.belly.push(type);
    // now and then: pardon me
    if (this.lying < 0.5 && w.time - (this.lastBurp ?? 0) > 25 && w.rng.chance(0.14)) {
      this.lastBurp = w.time;
      w.later(0.6, () => this.burp(type));
    }
    this.openMouth(0.9, 0.22);
    this.chewT = 0.55;
    this.fill = Math.min(3, this.belly.length);
    this.squash(1.6);
    w.snd('munch', { pitch: this.pitch() });
    if (this.lying > 0.5) return;
    if (type === 'lemon') this.setMood('stinky', 0.9);
    else this.setMood('love', 0.8);
    const [mx, my] = this.at('mouth');
    w.fx.burst(mx, my, 6, { kind: 'drop', color: FOOD_FX[type]?.color || '#fff', size: 9, g: 600, life: 0.6 }, 160);
    // Room for more restarts the wait. Once she is stuffed it does not, so
    // mashing the food buttons can never stop it coming out.
    if (this.belly.length < 3) {
      if (this.state === 'idle' || this.state === 'full' || this.state === 'chew') this.go('chew');
    } else if (this.state === 'idle' || this.state === 'chew') this.go('full');
  }

  burp(food) {
    const w = this.w;
    if (w.travel || w.story.phase !== 'day' || this.state === 'fly') return;
    this.openMouth(1, 0.6);
    this.setMood('surprised', 0.9);
    this.squash(2);
    w.snd('burp', { pitch: this.pitch() });
    w.snd('giggle', { delay: 0.8, pitch: this.pitch() });
    const [x, y] = this.at('mouth');
    // and what she ate comes floating out in a bubble, to be had again
    w.addBubble(x - 30 * this.face, y - 10, { content: 'food', r: 56, vx: -120 * this.face, vy: -70 }).food = food;
    w.friendsReact('laugh', 1.2, true);
    w.stats.sig++;
  }

  spit() {
    const w = this.w;
    this.openMouth(1, 0.7);
    this.setMood('stinky', 1.4);
    this.squash(2.5);
    this.earWiggle = 1;
    w.snd('bleh', { pitch: this.pitch() });
    const [mx, my] = this.at('mouth');
    w.later(0.45, () => {
      const target = w.friendList()[0];
      const tx = target ? target.x : mx - 380;
      const ty = target ? target.y - 120 : my + 100;
      w.throwItem('sock', mx, my, tx, ty, 0.7, () => {
        w.fx.burst(tx, ty, 10, { kind: 'puff', color: '#d8c9e8', edge: 'rgba(90,70,120,0.6)', size: 26 }, 150);
        w.snd('giggle', { delay: 0.1 });
        if (target) { target.react('stinky', 1.6); }
      });
      w.snd('whoosh');
      this.setMood('laugh', 1.2);
      w.addProgress(0.6);
    });
  }

  // tapping the business end
  toot(small = true) {
    const w = this.w;
    if (this.state === 'full') return this.release();
    if (this.state === 'carried') this.legs += 2;
    const [bx, by] = this.at('butt');
    const dir = this.face;
    const col = w.rng.pick([['#ffc4e1', 'rgba(170,50,120,0.55)'], ['#c4f0ff', 'rgba(40,120,170,0.55)'], ['#e6ffb0', 'rgba(90,130,30,0.55)'], ['#ffe6a8', 'rgba(170,110,20,0.55)']]);
    for (let i = 0; i < 4; i++) {
      w.fx.puff(bx, by, dir * w.rng.range(90, 300), w.rng.range(-110, 40), col[0], col[1], w.rng.range(26, 46) * this.scale, 1.1);
    }
    w.fx.sparkles(bx + dir * 30, by, 4, 200);
    w.snd(w.rng.pick(['fart_small', 'fart_small', 'fart_squeak', 'fart_wet', 'fart_med']), { pitch: this.pitch() * w.rng.range(0.9, 1.15) });
    this.squash(-2.2);
    this.tailFlick = 1;
    this.extraRot = -0.1;
    this.jump(150);
    this.setMood(w.rng.pick(['surprised', 'laugh', 'laugh', 'proud']), 0.9);
    if (w.rng.chance(0.35)) w.snd('giggle', { delay: 0.35, pitch: this.pitch() });
    w.afterFart(0.2, null);
    return true;
  }

  // the big one: wind up, then whatever she was fed
  release() {
    if (!this.belly.length) {
      if (this.state === 'full') this.go('idle');
      return this.toot();
    }
    if (this.state === 'windup' || this.state === 'fly' || this.state === 'drift' || this.state === 'roll') return false;
    if (this.state === 'carried') { this.blast(); return true; }
    this.go('windup');
    const w = this.w;
    w.snd('grow', { pitch: this.pitch() });
    this.setMood('stinky', 0.7);
    return true;
  }

  blast() {
    const w = this.w;
    const foods = this.belly.splice(0);
    this.fill = 0;
    if (!foods.length) { this.go('idle'); return; }
    const last = foods[foods.length - 1];
    const n = foods.length;
    const held = this.state === 'carried';
    const flyer = foods.find((f) => FOOD_FX[f]?.mega);
    const mega = !!flyer && !held;
    const fx = FOOD_FX[flyer || last] || FOOD_FX.apple;
    const giant = n >= 3;
    if (fx.tint) { this.tint = fx.tint; this.tintT = 6; }
    const p = this.pitch();
    if (mega) {
      w.snd('fart_mega', { pitch: p });
      if (fx.sound !== 'fart_mega') w.snd(fx.sound, { delay: 0.3, pitch: p });
    } else {
      w.snd(n >= 2 ? 'fart_big' : fx.sound, { pitch: p * (giant ? 0.85 : 1) });
      if (n >= 2 && fx.sound !== 'fart_big') w.snd(fx.sound, { delay: 0.18, pitch: p });
    }
    w.audio.duck(0.5, mega ? 3 : 1.4);

    const distinct = [...new Set(foods)];
    this.puffs(mega ? 1.5 : 0.8 + n * 0.3, distinct);
    for (const f of distinct) this.extra(FOOD_FX[f]?.extra, n, mega);
    // a tummy stuffed with one thing does that thing twice over
    if (giant) w.later(0.55, () => { this.extra(FOOD_FX[last]?.extra, n, mega); w.fx.shake = Math.max(w.fx.shake, 0.7); });

    this.tailFlick = 1;
    w.later(0.5, () => {
      const [x, y] = this.at('butt');
      for (let i = 0; i < (mega ? 2 : 1); i++) w.addTootling(x + this.face * 40, y - i * 30, fx.color, fx.edge, { vx: this.face * w.rng.range(60, 230) });
    });
    w.afterFart(mega ? 1.6 : 1, flyer || last);
    if (held) {
      this.squash(-3);
      this.setMood('laugh', 1.6);
      w.snd('giggle', { delay: 0.6, pitch: p });
    } else if (mega) this.launch(last);
    else {
      this.go('toot');
      this.squash(-3.5);
      this.jump(n > 1 ? 440 : 260);
      this.setMood('laugh', 1.8);
      w.snd('giggle', { delay: 0.7, pitch: p });
      w.fx.shake = Math.max(w.fx.shake, 0.25 + n * 0.15);
    }
  }

  puffs(power, foods) {
    const w = this.w;
    this.spray = { t: 0, dur: 0.35 + power * 0.45, foods, power, acc: 0, i: 0 };
  }

  emit(dt) {
    const s = this.spray;
    if (!s) return;
    const w = this.w;
    s.t += dt;
    s.acc += dt * (16 + s.power * 12);
    const [bx, by] = this.at('butt');
    const dir = this.face * (this.flight ? 1 : 1);
    while (s.acc >= 1) {
      s.acc -= 1;
      const f = FOOD_FX[s.foods[s.i++ % s.foods.length]] || FOOD_FX.apple;
      const spd = w.rng.range(120, 520) * (this.flight ? 0.35 : 1);
      const ang = w.rng.range(-0.5, 0.35);
      w.fx.puff(bx, by, Math.cos(ang) * spd * dir, Math.sin(ang) * spd, f.color, f.edge, w.rng.range(34, 74) * Math.min(1.3, 0.6 + s.power * 0.4) * this.scale, w.rng.range(1, 2));
      if (w.rng.chance(0.3)) w.fx.sparkles(bx + dir * 40, by, 1, 320);
    }
    if (s.t >= s.dur) this.spray = null;
  }

  extra(kind, n, mega, from) {
    const w = this.w;
    const r = w.rng;
    // where it comes out of: her, unless a friend is doing the honours
    const src = from || (() => [...this.at('butt'), this.face]);
    const [bx, by, dir] = src();
    const vw = w.view.W;
    const out = () => ({ x: bx, y: by, vx: dir * r.range(80, 420), vy: r.range(-420, 80) });
    switch (kind) {
      case 'hearts':
        for (let i = 0; i < 12 * n; i++) w.fx.add({ kind: 'heart', ...out(), drag: 1.6, g: -50, color: r.pick(['#ff4f93', '#ff86b8', '#ff2e6e']), size: r.range(12, 30), rot: r.range(0, 6), life: r.range(1.6, 3) });
        w.later(0.3, () => { for (let i = 0; i < 3; i++) w.addBubble(bx + dir * r.range(30, 200), by - r.range(0, 120), { content: 'heart', r: r.range(42, 60) }); });
        break;
      case 'confetti':
        w.fx.confetti(bx, by - 20, 70, 760);
        w.later(0.35, () => { w.fx.confetti(vw * r.range(0.2, 0.8), w.view.H * 0.35, 40, 420); w.snd('pop', { pitch: 0.7 }); });
        break;
      case 'apples':
        for (let i = 0; i < 6 * n; i++) w.fx.add({ kind: 'sprite', ...out(), g: 900, vr: r.range(-8, 8), draw: (ctx) => w.drawFoodIcon(ctx, 'apple', 0.55), life: 1.8 });
        break;
      case 'bubbles':
        for (let i = 0; i < 9 + n * 3; i++) {
          w.later(i * 0.07, () => {
            const [x, y, d] = src();
            w.addBubble(x + d * r.range(10, 60), y + r.range(-30, 30), { vx: d * r.range(40, 320), vy: r.range(-190, 10), r: r.range(26, 60), content: r.chance(0.2) ? 'star' : null });
          });
        }
        break;
      case 'snow':
        w.snd('freeze', { delay: 0.3 });
        for (let i = 0; i < 80; i++) w.fx.add({ kind: 'snow', x: r.range(0, vw), y: r.range(-300, 0), vx: r.range(-30, 30), vy: r.range(90, 220), size: r.range(6, 15), vr: r.range(-2, 2), life: r.range(3, 5) });
        w.friendsReact('surprised', 2, true);
        break;
      case 'fire': {
        w.snd('fire', { delay: 0.1 });
        let k = 0;
        if (!this.flight && !from && this.state !== 'carried') this.slide = 2.2;
        const flame = () => {
          const [x, y, d] = src();
          for (let i = 0; i < 6; i++) w.fx.add({ kind: 'flame', x, y, vx: d * r.range(200, 620), vy: r.range(-130, 90), drag: 2.4, size: r.range(18, 40), life: r.range(0.35, 0.7) });
          if (++k < 22) w.later(0.05, flame);
        };
        flame();
        w.later(1.1, () => { this.setMood('surprised', 1); this.openMouth(1, 0.8); const [x, y] = this.at('mouth'); w.fx.burst(x, y, 10, { kind: 'flame', size: 20, life: 0.5 }, 240); w.snd('fire', { pitch: 1.4 }); });
        break;
      }
      case 'stink':
        w.fx.add({ kind: 'stink', x: bx + dir * 40, y: by - 20, vx: dir * 150, vy: -70, drag: 0.8, size: 34, grow: 46, life: 3.6 });
        w.later(0.35, () => w.friendsReact('stinky', 2.4));
        w.later(0.35, () => w.propsStink(2.4));
        w.later(1.4, () => w.snd('giggle'));
        break;
      case 'popcorn': {
        let k = 0;
        const pop = () => {
          const [x, y, d] = src();
          for (let i = 0; i < 4; i++) w.fx.add({ kind: 'kernel', x, y, vx: d * r.range(40, 420), vy: r.range(-640, -100), g: 1100, rot: r.range(0, 6), vr: r.range(-9, 9), size: r.range(14, 23), life: r.range(1.2, 1.9) });
          if (k % 3 === 0) { w.snd('fart_squeak', { pitch: r.range(0.9, 1.5), vol: 0.5 }); this.squash(-0.8); }
          if (++k < 16) w.later(0.09, pop);
        };
        pop();
        break;
      }
      case 'rings':
        for (let i = 0; i < 6; i++) {
          w.later(i * 0.16, () => {
            const [x, y, d] = src();
            w.fx.add({ kind: 'ring', x, y, vx: d * r.range(260, 420), vy: r.range(-130, 0), drag: 1.1, g: -30, color: r.pick(['#ffb37a', '#ff8fc7', '#c9a2ff', '#8ee8ff']), size: 14, grow: 52, rot: r.range(-0.3, 0.3), life: 1.9 });
            w.snd('boing', { pitch: 0.8 + i * 0.12, vol: 0.5 });
          });
        }
        break;
      case 'slide':
        this.slide = 2.2;
        w.snd('wheee', { delay: 0.2, pitch: this.pitch() });
        break;
      case 'squeaks':
        for (let i = 0; i < 5; i++) w.later(0.35 + i * 0.3, () => { this.toot(); this.setMood('stinky', 0.25); });
        break;
      case 'seeds':
        for (let i = 0; i < 26; i++) w.later(i * 0.035, () => {
          const [x, y, d] = src();
          w.fx.add({ kind: 'drop', x, y, vx: d * r.range(350, 800), vy: r.range(-330, 120), g: 800, color: '#3a1c28', size: 9, life: 1.1 });
          if (i % 4 === 0) w.snd('click', { pitch: r.range(0.8, 1.4) });
        });
        break;
      case 'rainbow':
        w.fx.sparkles(bx, by, 16, 520);
        break;
      case 'superrainbow': {
        const H = w.view.H;
        const tr = w.fx.trail('arc' + w.time, 190, 3.5);
        let k = 0;
        const step = () => {
          const a = Math.PI + (k / 34) * Math.PI;
          tr.pts.push({ x: vw / 2 + Math.cos(a) * vw * 0.45, y: H * 0.9 + Math.sin(a) * H * 0.72, age: 0 });
          w.fx.sparkles(tr.pts[tr.pts.length - 1].x, tr.pts[tr.pts.length - 1].y, 2, 140);
          if (++k <= 34) w.later(0.025, step); else tr.done = true;
        };
        step();
        w.snd('magic', { delay: 0.2 });
        w.fx.confetti(vw / 2, H * 0.5, 80, 800);
        break;
      }
    }
  }

  // she rockets around the screen, propelled by you-know-what
  launch(food) {
    const w = this.w;
    const { W, H, ground } = w.view;
    const hx = this.homeX, hy = this.homeY;
    const top = Math.max(330, H * 0.4);
    // off to the left, once and a half around the sky, and home again
    const cx = W * 0.5, cy = (top + ground) / 2 - 10;
    const rx = W * 0.31, ry = (ground - top) * 0.62 + 40;
    const at = (deg) => [cx + Math.cos((deg * Math.PI) / 180) * rx, cy + Math.sin((deg * Math.PI) / 180) * ry];
    const pts = [[hx, hy], [hx - W * 0.14, hy - 90]];
    for (let deg = 180; deg <= 630; deg += 45) pts.push(at(deg));
    pts.push([hx + W * 0.12, hy - 150], [hx, hy]);
    this.flight = { pts, t: 0, dur: 4.4, trail: w.fx.trail('fly' + w.time, 84, 1.7, true), wob: w.rng.range(0, 6) };
    this.go('fly');
    this.setMood('surprised', 0.8);
    w.snd('launch', { delay: 0.05 });
    w.snd('wheee', { delay: 0.55, pitch: this.pitch() });
    w.fx.shake = 1;
    w.friendsReact('surprised', 1.2, true, true);
  }

  flyPos(f) {
    const n = f.pts.length - 1;
    const u = clamp(f.t / f.dur, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(u));
    const t = u - i;
    const p0 = f.pts[Math.max(0, i - 1)], p1 = f.pts[i], p2 = f.pts[i + 1], p3 = f.pts[Math.min(n, i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
  }

  pickUp(p) {
    if (this.state === 'fly' || this.state === 'windup' || this.state === 'travel' || this.state === 'carried' || this.state === 'drift') return false;
    const w = this.w;
    this.go('carried');
    this.slide = 0;
    this.grab = [this.x - p.x, this.y - p.y];
    this.target = [this.x, this.y];
    this.hop = this.hopv = 0;
    w.snd('wheee', { pitch: this.pitch() });
    w.stats.sig++;
    return true;
  }

  carryTo(x, y) {
    if (this.state !== 'carried') return;
    const { W, H } = this.w.view;
    this.target = [clamp(x + this.grab[0], 120, W - 120), clamp(y + this.grab[1], 300, H - 60)];
  }

  letGo() {
    if (this.state !== 'carried') return;
    const w = this.w;
    this.go('drift');
    this.from = [this.x, this.y];
    w.snd('fart_med', { pitch: this.pitch() * 1.1 });
    this.setMood('laugh', 1.4);
    w.afterFart(0.2, null);
  }

  tickle() {
    const w = this.w;
    // keep tickling and she falls over laughing
    this.tickles = (this.tickles || []).filter((t) => w.time - t < 2.6);
    this.tickles.push(w.time);
    if (this.tickles.length >= 4 && (this.state === 'idle' || this.state === 'toot') && !w.story.done.blanket) return this.giggleFit();
    if (this.state === 'roll') {
      w.snd('giggle', { pitch: this.pitch() * w.rng.range(1, 1.3) });
      this.legs += 2;
      this.squash(2);
      return true;
    }
    this.setMood('laugh', 1.1);
    this.squash(2.4);
    this.earWiggle = 1;
    this.legs = 0;
    this.dance = Math.max(this.dance, 0.9);
    w.snd('giggle', { pitch: this.pitch() });
    const [x, y] = this.at('tummy');
    w.fx.sparkles(x, y, 7, 240);
    return true;
  }

  sneeze() {
    const w = this.w;
    if (this.sneezing) return this.nuzzle();
    this.sneezing = true;
    this.setMood('surprised', 0.75);
    this.openMouth(0.5, 0.75);
    this.headTilt = 0.25;
    w.snd('sneeze', { pitch: this.pitch() });
    w.later(0.72, () => {
      this.sneezing = false;
      this.headTilt = -0.2;
      this.setMood('stinky', 0.5);
      this.openMouth(1, 0.35);
      this.squash(-3);
      const [x, y] = this.at('nose');
      w.fx.confetti(x, y, 34, 620);
      w.fx.burst(x, y, 8, { kind: 'drop', color: '#bfe9ff', size: 10, g: 400, life: 0.7 }, 330);
      w.friendsReact('surprised', 0.9, true);
      w.afterFart(0.12, null);
    });
    return true;
  }

  giggleFit() {
    const w = this.w;
    this.tickles = [];
    this.go('roll');
    this.setMood('laugh', 2.8);
    w.stats.sig++;
    w.snd('laugh', { pitch: this.pitch() * 1.2 });
    w.snd('boing', { delay: 0.15 });
    w.friendsReact('laugh', 2.5, true);
    for (let i = 0; i < 5; i++) {
      w.later(0.35 + i * 0.4, () => {
        if (this.state !== 'roll') return;
        w.snd(i % 2 ? 'giggle' : 'fart_squeak', { pitch: this.pitch() * w.rng.range(1, 1.5) });
        const [x, y] = this.at('butt');
        w.fx.puff(x, y, w.rng.range(-120, 160), w.rng.range(-260, -80), '#ffd0ea', 'rgba(170,50,120,0.5)', 30, 0.9);
      });
    }
    return true;
  }

  nuzzle() {
    this.earWiggle = 1;
    this.squash(1);
    const [x, y] = this.at('nose');
    this.w.fx.add({ kind: 'heart', x, y: y - 20, vy: -90, size: 18, color: '#ff4f93', life: 1.2 });
    this.w.snd('hum', { pitch: this.pitch() * this.w.rng.range(0.9, 1.2) });
    return true;
  }

  pat() {
    const w = this.w;
    const names = ['rainbow', 'candy', 'sea', 'sunset', 'galaxy'];
    this.mane = names[(names.indexOf(this.mane) + 1) % names.length];
    w.save.mane = this.mane;
    w.persist();
    this.setMood('love', 1);
    this.earWiggle = 1;
    this.tailFlick = 0.7;
    const [x, y] = this.at('head');
    w.fx.sparkles(x, y - 30, 12, 260);
    w.snd('sparkle');
    w.snd(w.rng.chance(0.5) ? 'neigh' : 'hum', { delay: 0.12, pitch: this.pitch() });
    return true;
  }

  // the horn: giant, tiny, and back again
  wand() {
    const w = this.w;
    this.hornGlow = 1;
    const [x, y] = this.at('horn');
    w.fx.sparkles(x, y, 22, 420);
    if (this.magicCool > 0) { w.snd('chime', { note: w.rng.int(8) }); return true; }
    this.magicCool = 0.9;
    this.magicStep = (this.magicStep + 1) % 3;
    this.magic = [1, 1.3, 0.56][this.magicStep];
    this.magicT = this.magic === 1 ? 0 : w.filming ? 3.4 : 14;
    w.snd('magic');
    w.snd(this.magic > 1 ? 'grow' : this.magic < 1 ? 'shrink' : 'boing', { delay: 0.15 });
    w.later(0.6, () => w.snd('giggle', { pitch: this.pitch() }));
    this.setMood('surprised', 0.8);
    this.squash(3);
    w.friendsReact('surprised', 1, true);
    return true;
  }

  footTap() {
    const w = this.w;
    this.dance = 2.2;
    this.jump(330);
    this.setMood('laugh', 1.4);
    w.snd('boing', { pitch: this.pitch() });
    for (let i = 0; i < 6; i++) w.later(0.18 * i + 0.3, () => { w.snd('drum', { vol: 0.5, pitch: i % 2 ? 1.3 : 1 }); });
    w.fx.sparkles(this.x, this.y - 20, 10, 250);
    return true;
  }

  update(dt) {
    const w = this.w;
    this.stateT += dt;
    this.magicCool = Math.max(0, (this.magicCool || 0) - dt);
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = 'happy'; }
    if (this.mouthT > 0) { this.mouthT -= dt; if (this.mouthT <= 0) this.mouth = 0; }
    if (this.chewT > 0) {
      this.chewT -= dt;
      if (this.mouthT <= 0) this.mouth = this.chewT > 0 ? Math.abs(Math.sin(this.chewT * 17)) * 0.45 : 0;
    }
    if (this.magicT > 0) {
      this.magicT -= dt;
      if (this.magicT <= 0) { this.magic = 1; this.magicStep = 0; w.snd('boing'); this.squash(2.5); }
    }
    if (this.tintT > 0) { this.tintT -= dt; if (this.tintT <= 0) this.tint = null; }
    this.scale = approach(this.scale, this.magic * w.baseScale, 9, dt);
    this.hornGlow = Math.max(0, this.hornGlow - dt * 0.8);
    this.earWiggle = Math.max(0, this.earWiggle - dt * 1.8);
    this.tailFlick = Math.max(0, this.tailFlick - dt * 1.4);
    this.extraRot = approach(this.extraRot, 0, 5, dt);
    this.headTilt = approach(this.headTilt, this.lying > 0.5 ? 0.1 : 0, 3, dt);

    // blinking
    this.blinkWait -= dt;
    if (this.blinkWait <= 0) { this.blink = 1; if (this.blinkWait < -0.12) { this.blinkWait = w.rng.range(1.5, 4.5); this.blink = 0; } }

    // springy squash and a little hop
    this.sqv += (-this.sq * 190 - this.sqv * 11) * dt;
    this.sq += this.sqv * dt;
    this.sq = clamp(this.sq, -0.6, 0.6);
    if (this.hop > 0 || this.hopv > 0) {
      this.hopv -= 1400 * dt;
      this.hop += this.hopv * dt;
      if (this.hop <= 0) {
        if (this.hopv < -240) { this.squash(-this.hopv / 300); }
        this.hop = 0; this.hopv = 0;
      }
    }
    if (this.dance > 0) { this.dance -= dt; this.legs += dt * 13; this.legAmp = approach(this.legAmp, 0.65, 10, dt); }
    else if (this.state !== 'fly') this.legAmp = approach(this.legAmp, 0, 8, dt);

    // eyes follow the last thing she touched
    let lx = 0, ly = 0;
    if (this.lookT > 0 && this.lookAt) {
      this.lookT -= dt;
      const [hx, hy] = this.at('head');
      lx = clamp((this.lookAt[0] - hx) / 300, -1, 1) * this.face;
      ly = clamp((this.lookAt[1] - hy) / 300, -1, 1);
    }
    this.lookX = approach(this.lookX, lx, 10, dt);
    this.lookY = approach(this.lookY, ly, 10, dt);
    this.shownFill = approach(this.shownFill, this.fill, 7, dt);
    this.cheeks = approach(this.cheeks, this.state === 'full' || this.state === 'windup' ? clamp(0.35 + this.belly.length * 0.25, 0, 1) : 0, 8, dt);

    this.emit(dt);

    let ox = 0, oy = 0, rot = this.extraRot, face = 1;
    switch (this.state) {
      case 'idle':
        this.idleT -= dt;
        if (this.idleT <= 0 && this.lying < 0.1) {
          this.idleT = w.rng.range(2.5, 5.5);
          const k = w.rng.int(5);
          if (k === 0) this.earWiggle = 0.7;
          else if (k === 1) this.tailFlick = 0.6;
          else if (k === 2) this.jump(170);
          else if (k === 3) this.lookToward(w.rng.range(0, w.view.W), w.rng.range(0, w.view.H), 1.2);
          else { this.setMood('proud', 0.8); }
        }
        if (this.belly.length && this.chewT <= 0) this.go('full');
        break;
      case 'chew':
        if (this.stateT > 0.45) this.go(this.belly.length ? 'full' : 'idle');
        break;
      case 'full': {
        ox = Math.sin(this.stateT * 33) * 2.5 * Math.min(3, this.belly.length);
        if (this.moodT <= 0) { this.mood = 'surprised'; this.moodT = 0.1; }
                // a short, gurgling pause: long enough to squeeze in more, short enough to stay funny
        const wait = this.belly.length >= 3 ? 0.45 : w.filming ? 0.7 : 0.9;
        if (this.stateT <= dt) w.snd('grow', { pitch: 0.7 + this.belly.length * 0.15, vol: 0.45 });
        if (this.stateT > wait) this.release();
        break;
      }
      case 'windup': {
        const k = clamp(this.stateT / 0.42, 0, 1);
        this.sq = 0.16 * k + Math.sin(this.stateT * 60) * 0.02;
        this.sqv = 0;
        this.mood = 'stinky'; this.moodT = 0.1;
        this.extraRot = 0.07 * k;
        if (this.stateT >= 0.42) this.blast();
        break;
      }
      case 'toot':
        rot += -Math.sin(Math.min(1, this.stateT / 0.8) * Math.PI) * 0.13;
        ox = -Math.sin(Math.min(1, this.stateT / 1.0) * Math.PI) * 50;
        if (this.stateT > 1.1) this.go(this.belly.length ? 'full' : 'idle');
        break;
      case 'fly': {
        const f = this.flight;
        f.t += dt;
        const [x, y] = this.flyPos(f);
        const vx = x - this.x, vy = y - this.y;
        this.x = x;
        this.y = y;
        const sp = Math.hypot(vx, vy) / Math.max(dt, 0.001);
        this.face = vx > 0.6 ? -1 : vx < -0.6 ? 1 : this.face;
        const tilt = clamp(Math.atan2(vy, Math.abs(vx) + 0.001), -0.7, 0.7);
        this.rot = approach(this.rot, tilt + Math.sin(f.t * 9 + f.wob) * 0.06, 9, dt);
        this.wind = [clamp(Math.abs(vx) / Math.max(dt, 0.001) * 0.07, 0, 60), clamp(-vy / Math.max(dt, 0.001) * 0.05, -40, 40)];
        this.legAmp = 0.5;
        this.legs += dt * 14;
        const [bx, by] = this.at('butt');
        f.trail.pts.push({ x: bx, y: by, age: 0 });
        if (f.t < f.dur - 0.9 && Math.floor((f.t - dt) * 13) !== Math.floor(f.t * 13)) {
          const col = w.rng.pick([['#ffc4e1', 'rgba(170,50,120,0.55)'], ['#c4f0ff', 'rgba(40,120,170,0.55)'], ['#e6ffb0', 'rgba(90,130,30,0.55)'], ['#ffe6a8', 'rgba(170,110,20,0.55)']]);
          w.fx.puff(bx, by, w.rng.range(-60, 60), w.rng.range(-30, 90), col[0], col[1], w.rng.range(30, 52) * this.scale, 1.3);
        }
        if (Math.floor((f.t - dt) / 0.9) !== Math.floor(f.t / 0.9) && f.t < 3.4) w.snd('fart_small', { pitch: w.rng.range(0.8, 1.6), vol: 0.6 });
        if (this.mood === 'happy') { this.mood = 'laugh'; this.moodT = 0.5; }
        if (sp > 500 && w.rng.chance(dt * 30)) w.fx.sparkles(x, y - 160 * this.scale, 1, 90);
        if (f.t >= f.dur) {
          f.trail.done = true;
          this.flight = null;
          this.face = 1;
          this.rot = 0;
          this.wind = [0, 0];
          this.x = this.homeX;
          this.y = this.homeY;
          this.squash(5);
          this.setMood('dizzy', 1.1);
          w.snd('thud');
          w.snd('giggle', { delay: 1.0, pitch: this.pitch() });
          w.fx.shake = 0.6;
          for (let i = 0; i < 8; i++) w.fx.puff(this.x + w.rng.range(-90, 90), this.y - 6, w.rng.range(-200, 200), w.rng.range(-60, 0), '#fff4e0', 'rgba(150,110,120,0.4)', w.rng.range(24, 46), 0.9);
          w.fx.burst(...this.at('horn'), 6, { kind: 'star', color: '#ffe14d', size: 16, life: 1.2 }, 170);
          this.go(this.belly.length ? 'full' : 'idle');
        }
        return;
      }
      case 'roll': {
        const k = clamp(this.stateT / 0.35, 0, 1) * clamp((2.6 - this.stateT) / 0.35, 0, 1);
        rot += (2.55 + Math.sin(this.stateT * 9) * 0.22) * easeInOut(k);
        oy = 12 * k;
        this.legs += dt * 20;
        this.legAmp = 0.8;
        this.mood = 'laugh';
        this.moodT = Math.max(this.moodT, 0.1);
        if (this.stateT > 2.6) { this.squash(3); this.go(this.belly.length ? 'full' : 'idle'); }
        break;
      }
      case 'carried': {
        const px = this.x;
        this.x = approach(this.x, this.target[0], 16, dt);
        this.y = approach(this.y, this.target[1], 16, dt);
        const vx = (this.x - px) / Math.max(dt, 0.001);
        this.rot = approach(this.rot, clamp(vx / 2600, -0.35, 0.35), 9, dt);
        this.wind = [clamp(-vx * 0.05, -40, 40), 10];
        this.legs += dt * 11;
        this.legAmp = 0.55;
        // full up and dangling in the air: it comes out right there
        if (this.belly.length && this.chewT <= 0) {
          this.handT = (this.handT || 0) + dt;
          if (this.handT > 0.7) { this.handT = 0; this.blast(); }
        } else this.handT = 0;
        if (this.mood === 'happy') { this.mood = this.stateT < 0.6 ? 'surprised' : 'laugh'; this.moodT = 0.3; }
        if (this.stateT > 30) this.letGo();
        return;
      }
      case 'drift': {
        // floats home on a few small ones
        const k = easeInOut(clamp(this.stateT / 1.1, 0, 1));
        this.x = lerp(this.from[0], this.homeX, k);
        this.y = lerp(this.from[1], this.homeY, k) - Math.sin(k * Math.PI) * 60;
        this.rot = approach(this.rot, 0, 6, dt);
        this.wind = [0, -26];
        this.face = 1;
        if (Math.floor((this.stateT - dt) / 0.22) !== Math.floor(this.stateT / 0.22) && k < 0.9) {
          const [bx, by] = this.at('butt');
          w.fx.puff(bx - 40, by + 60, w.rng.range(-40, 90), w.rng.range(120, 260), '#ffc4e1', 'rgba(170,50,120,0.55)', 30, 0.9);
          w.snd('fart_squeak', { pitch: w.rng.range(1, 1.5), vol: 0.5 });
        }
        if (this.stateT >= 1.1) {
          this.wind = [0, 0];
          this.squash(4);
          w.snd('thud', { vol: 0.7 });
          this.go(this.belly.length ? 'full' : 'idle');
        }
        return;
      }
      case 'travel':
      case 'sleep':
        break;
    }

    if (this.state === 'travel') return; // the world moves us
    let sl = 0;
    if (this.slide > 0) {
      this.slide -= dt;
      const k = 1 - clamp(this.slide / 2.2, 0, 1);
      sl = -Math.sin(k * TAU) * w.view.W * 0.3;
      face = Math.cos(k * TAU) > 0 ? 1 : -1;
      const [bx, by] = this.at('butt');
      if (w.rng.chance(dt * 30)) w.fx.puff(bx, this.homeY - 10, w.rng.range(-50, 50), w.rng.range(-40, 0), '#ffe96b', 'rgba(170,120,10,0.55)', 30, 1);
      rot += Math.sin(k * 30) * 0.05;
    }
    this.face = face;
    this.rot = approach(this.rot, rot, this.state === 'roll' ? 24 : 14, dt);
    this.x = this.homeX + ox + sl;
    this.y = this.homeY - this.hop + oy;
    this.wind = [sl ? 26 : 0, 0];
  }

  drawState(t) {
    return {
      t, mood: this.mood, blink: this.blink, mouth: this.mouth, lookX: this.lookX, lookY: this.lookY,
      fill: this.shownFill, cheeks: this.cheeks, tailFlick: this.tailFlick, legs: this.legs, legAmp: this.legAmp,
      tint: this.tint, mane: this.mane, strain: (this.state === 'full' || this.state === 'windup') && this.lying < 0.1, lying: this.lying, headDrop: this.headDrop, headTilt: this.headTilt,
      earWiggle: this.earWiggle, hornGlow: this.hornGlow, hat: this.w.save.hat, hatHop: this.hatHop, wind: this.wind,
    };
  }
}
