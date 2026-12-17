// The whole game state. Runs on its own clock so it can be played by a finger,
// by the film script or by the monkey test equally well.

import { drawUnicorn, applyUniTransform, stageToUni, UNI } from '../art/unicorn.js';
import { FRIENDS } from '../art/friends.js';
import { FOODS } from '../art/foods.js';
import { paintBack, drawLive, makeProps, flower, PLACE_INDEX } from '../art/scenes.js';
import { RAINBOW, circle, ellipse, fillStroke, softShadow, star, heart, eye, mouth, sprite, INK } from '../art/common.js';
import { TAU, clamp, lerp, easeOut, approach, backOut, Rng, Timers } from '../util.js';
import { Fx, bubbleSprite, puffSprite } from './fx.js';
import { UnicornCtl } from './unicorn-ctl.js';
import { FRIEND_INFO, FOOD_FX } from './data.js';
import { Story } from './story.js';
import { Ui } from './ui.js';

const MAX_BUBBLES = 34;
const easeInOutQ = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export class Friend {
  constructor(world, id) {
    this.w = world;
    this.id = id;
    this.info = FRIEND_INFO[id];
    this.x = 0; this.y = 0; this.hop = 0; this.hopv = 0; this.spin = 0;
    this.trick = 0; this.mood = 'happy'; this.moodT = 0; this.fart = 0;
    this.seed = world.rng.range(0, 10);
    this.rot = 0;
    this.taps = 0; this.blink = 0; this.blinkWait = 2; this.sq = 0; this.sqv = 0;
    this.appear = 1;
    this.swell = 0; this.chew = 0; this.snack = null; this.flight = null; this.held = false;
    this.ox = 0; this.oy = 0; this.moved = false;
  }

  get scale() { return this.info.scale * this.w.baseScale * (1 + this.swell * 0.32); }

  // she dragged a snack onto a friend
  eat(type) {
    const w = this.w;
    this.snack = type;
    this.chew = 0.75;
    this.mood = type === 'sock' || type === 'lemon' ? 'stinky' : 'love';
    this.moodT = 1;
    this.sqv += 3;
    this.taps++;
    w.stats.sig++;
    w.snd('munch', { pitch: 1.35 });
    if (type === 'sock') w.later(0.5, () => { this.snack = null; this.chew = 0; this.react('dizzy', 1.6); w.snd('bleh', { pitch: 1.4 }); w.snd('giggle', { delay: 0.5 }); });
  }

  rocket() {
    const w = this.w;
    const type = this.snack;
    const fx = FOOD_FX[type] || FOOD_FX.apple;
    this.snack = null;
    const mega = !!fx.mega || type === 'chili';
    const side = this.x < w.view.W / 2 ? 1 : -1;
    this.flight = { t: 0, dur: mega ? 2.8 : 1.5, up: mega ? w.view.H * 0.56 : w.view.H * 0.22, side: side * (mega ? w.view.W * 0.3 : w.view.W * 0.05), turns: mega ? 3 : 1, puff: 0, fx };
    this.mood = 'surprised';
    this.moodT = 2;
    w.snd(mega ? 'fart_mega' : fx.sound === 'bleh' ? 'fart_small' : fx.sound, { pitch: 1.45 });
    w.snd('wheee', { delay: 0.25, pitch: 1.6 });
    const [x, y] = this.centre();
    w.uni.extra(fx.extra === 'slide' || fx.extra === 'squeaks' || fx.extra === 'superrainbow' || fx.extra === 'rainbow' ? 'confetti' : fx.extra, 1, false, () => [...this.centre(), side]);
    for (let i = 0; i < 8; i++) w.fx.puff(x, y + 30, w.rng.range(-260, 260), w.rng.range(-40, 200), fx.color, fx.edge, w.rng.range(28, 48), 1.2);
    w.uni.setMood('laugh', 1.6);
    w.later(0.6, () => w.snd('giggle'));
    w.story.progress(0.7, x, y);
  }

  get art() { return FRIENDS[this.id]; }

  centre() {
    return [this.x + this.ox, this.y - this.oy - this.hop - (this.art.h / 2) * this.scale];
  }

  hit(px, py) {
    const [cx, cy] = this.centre();
    const rx = Math.max(62, (this.art.w / 2) * this.scale + 14);
    const ry = Math.max(62, (this.art.h / 2) * this.scale + 14);
    const dx = (px - cx) / rx, dy = (py - cy) / ry;
    return dx * dx + dy * dy <= 1;
  }

  react(mood, dur) {
    this.mood = mood;
    this.moodT = dur;
    if (mood !== 'sleep') this.hopv = Math.max(this.hopv, 180);
  }

  tap() {
    const w = this.w;
    this.taps++;
    this.sqv += 2.4;
    const [cx, cy] = this.centre();
    if (w.story.phase === 'night') {
      w.snd('snore', { vol: 0.5, pitch: 1.2 });
      w.fx.add({ kind: 'heart', x: cx, y: cy - 60, vy: -40, size: 13, color: '#ffb3d6', life: 1.6 });
      return true;
    }
    if (this.flight || this.chew > 0) {
      w.snd(this.info.sound, { pitch: 1.3 });
      w.fx.sparkles(cx, cy, 6, 220);
      return true;
    }
    this.trick = 0.001;
    this.mood = w.rng.pick(['laugh', 'happy', 'proud', 'love']);
    this.moodT = 1.3;
    if (this.hop < 1) this.hopv = 420;
    w.snd(this.info.sound, { pitch: w.rng.range(0.94, 1.08) });
    w.fx.sparkles(cx, cy - 40, 5, 200);
    // every third go, a little something slips out
    if (this.taps % 3 === 2) {
      w.later(0.45, () => {
        this.fart = 1;
        this.mood = 'surprised';
        this.moodT = 0.9;
        w.snd('fart_squeak', { pitch: w.rng.range(1, 1.6) });
        const [x, y] = this.centre();
        for (let i = 0; i < 3; i++) w.fx.puff(x + 40, y + 30, w.rng.range(60, 200), w.rng.range(-70, 20), '#e6d4ff', 'rgba(100,70,170,0.5)', 24, 0.9);
        w.story.progress(0.25, x, y);
      });
    }
    return true;
  }

  update(dt) {
    const w = this.w;
    if (this.slideHome) {
      this.ox = approach(this.ox, 0, 9, dt);
      if (Math.abs(this.ox) < 1) { this.ox = 0; this.slideHome = false; }
    }
    // somebody is holding a snack: open wide
    this.wants = w.holdingFood && !this.held && !this.flight && this.chew <= 0;
    if (this.chew > 0) {
      this.chew -= dt;
      this.swell = Math.min(1, this.swell + dt * 1.6);
      if (this.chew <= 0 && this.snack) this.rocket();
    } else this.swell = Math.max(0, this.swell - dt * 2.4);
    if (this.flight) {
      const f = this.flight;
      f.t += dt;
      const k = clamp(f.t / f.dur, 0, 1);
      this.oy = Math.sin(k * Math.PI) * f.up;
      this.ox = Math.sin(k * TAU) * f.side;
      this.rot = easeInOutQ(k) * TAU * f.turns * (f.side > 0 ? 1 : -1);
      f.puff += dt;
      if (f.puff > 0.07 && k < 0.85) {
        f.puff = 0;
        const [x, y] = this.centre();
        w.fx.puff(x, y + 20, w.rng.range(-50, 50), w.rng.range(20, 140), f.fx.color, f.fx.edge, w.rng.range(18, 32), 0.9);
      }
      if (k >= 1) {
        this.flight = null;
        this.ox = this.oy = this.rot = 0;
        this.sqv += 4;
        this.react('dizzy', 1.2);
        w.snd('thud', { pitch: 1.4, vol: 0.7 });
      }
    }
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = 'happy'; }
    if (this.trick > 0) { this.trick += dt / 1.25; if (this.trick >= 1) this.trick = 0; }
    if (this.fart > 0) this.fart = Math.max(0, this.fart - dt * 1.6);
    this.appear = Math.min(1, this.appear + dt * 1.5);
    this.blinkWait -= dt;
    this.blink = this.blinkWait < 0 ? 1 : 0;
    if (this.blinkWait < -0.12) this.blinkWait = this.w.rng.range(1.6, 5);
    this.sqv += (-this.sq * 200 - this.sqv * 10) * dt;
    this.sq += this.sqv * dt;
    this.sq = clamp(this.sq, -0.5, 0.5);
    if (this.hop > 0 || this.hopv > 0) {
      this.hopv -= 1300 * dt;
      this.hop += this.hopv * dt;
      if (this.hop <= 0) {
        if (this.hopv < -200) this.sqv += 1.6;
        this.hop = 0; this.hopv = 0; this.spin = 0;
      } else if (this.spin) this.spin += dt * 11;
    }
  }

  draw(ctx, t) {
    const w = this.w;
    const floating = this.info.floats;
    const night = w.story.phase === 'night';
    const fy = floating && !night ? Math.sin(t * 1.3 + this.seed) * 12 : 0;
    const drift = this.info.floats && this.id === 'fish' && !night && !this.held && !this.flight ? Math.sin(t * 0.45 + this.seed) * 70 : 0;
    const x = this.x + drift + this.ox;
    if (!floating && !this.held) softShadow(ctx, x, this.y + 2, this.art.w * 0.42 * this.scale * (1 - clamp((this.hop + this.oy) / 500, 0, 0.8)), 12 * this.scale);
    const a = backOut(this.appear);
    ctx.save();
    ctx.translate(x, this.y - this.hop + fy - this.oy);
    if (this.rot) {
      ctx.translate(0, -this.art.h * this.scale / 2);
      ctx.rotate(this.rot);
      ctx.translate(0, this.art.h * this.scale / 2);
    }
    const sq = this.sq * 0.6 + (this.wants ? Math.sin(t * 11 + this.seed) * 0.05 : 0);
    ctx.scale(this.scale * a * (1 + sq), this.scale * a * (1 - sq));
    if (this.spin) {
      ctx.translate(0, -this.art.h / 2);
      ctx.rotate(Math.sin(this.spin) * 0.5);
      ctx.translate(0, this.art.h / 2);
    }
    this.art.draw(ctx, {
      t: t + this.seed, blink: this.blink, mood: night ? 'sleep' : this.mood, mouth: this.chew > 0 ? Math.abs(Math.sin(this.chew * 16)) : this.wants ? 0.9 : this.mood === 'laugh' ? 0.8 : this.trick > 0 ? 0.6 : 0,
      trick: this.trick, fart: this.fart, lookX: 0, lookY: 0,
    });
    ctx.restore();
  }
}

export class World {
  constructor({ audio, rng, settings, save, persist }) {
    this.audio = audio;
    this.rng = rng;
    this.settings = settings;
    this.save = save;
    this.persist = persist || (() => {});
    this.time = 0;
    this.timers = new Timers();
    this.fx = new Fx(rng);
    this.bubbles = [];
    this.flowers = [];
    this.flying = [];
    this.pointers = new Map();
    this.props = [];
    this.friends = [];
    this.view = { W: 1180, H: 820, ground: 640, s: 1, portrait: false };
    this.baseScale = 1;
    this.filming = false;
    this.stats = { effects: 0, sig: 0, lastSig: 0, taps: 0 };
    this.lastInput = 0;
    this.backCanvas = null;
    this.backDirty = true;
    this.introBubble = { on: true, x: 0, y: 0, r: 250, t: 0 };
    this.travel = null;
    this.placeSeen = new Set([save.place]);
    this.ui = new Ui(this);
    this.uni = new UnicornCtl(this);
    this.story = new Story(this);
    this.uni.x = 0;
    this.pixelRatio = 1;
  }

  // ------------------------------------------------------------ plumbing
  later(sec, fn) { this.timers.after(sec, fn); }
  snd(name, opts) { return this.audio.play(name, opts); }
  addProgress(v) { this.story.progress(v); }

  get place() { return this.save.place; }

  friendList() { return this.friends; }

  resize(view) {
    this.view = view;
    const { W, H, portrait } = view;
    view.ground = (portrait ? H - 472 : H - 176) - (view.safe?.b || 0);
    this.baseScale = portrait ? 1 : clamp(H / 820, 0.9, 1.15);
    this.backDirty = true;
    this.buildPlace(true);
    this.ui.layout();
    this.introBubble.x = W / 2;
    this.introBubble.y = portrait ? view.ground - 220 : H * 0.48;
    this.introBubble.r = Math.min(280, W * 0.4, H * 0.36);
    if (this.introBubble.on) this.uni.place(W / 2 - 8, this.introBubble.y + 180 * 0.88);
  }

  spot(name) {
    const { W, H, ground: g, portrait } = this.view;
    if (portrait) {
      return ({
        nearL: [W * 0.17, g + 170], farL: [W * 0.12, g - 190], farR: [W * 0.87, g - 232],
        nearR: [W * 0.83, g + 170], airL: [W * 0.22, H * 0.3], airR: [W * 0.63, H * 0.27],
        follow: [W * 0.5, g + 182],
      })[name];
    }
    return ({
      nearL: [W * 0.135, g + 14], farL: [W * 0.285, g - 118], farR: [W * 0.745, g - 128],
      nearR: [W * 0.875, g - 14], airL: [W * 0.2, H * 0.47], airR: [W * 0.835, H * 0.39],
      follow: [W / 2 - 258 * this.baseScale, g + 28],
    })[name];
  }

  buildPlace(keep = false) {
    const { W, H, ground: g, portrait } = this.view;
    const place = this.place;
    this.props = makeProps(place, W, H, g, portrait);
    const want = this.save.friends.filter((id) => FRIEND_INFO[id] && (FRIEND_INFO[id].place === place || FRIEND_INFO[id].place === '*'));
    const old = new Map(this.friends.map((f) => [f.id, f]));
    this.friends = want.map((id) => {
      let f = keep && old.get(id);
      if (!f) f = new Friend(this, id);
      if (keep && f.moved) {
        f.x = clamp(f.x, 60, W - 60);
        f.y = clamp(f.y, 150, g + 40);
      } else [f.x, f.y] = this.spot(f.info.spot);
      return f;
    });
    this.friends.sort((a, b) => a.y - b.y);
    if (!keep) { this.flowers = []; this.bubbles = []; this.fx.trails = []; }
    if (!this.introBubble.on) this.uni.place(W / 2 - 8, g + 8);
    this.backDirty = true;
  }

  // ------------------------------------------------------------ things
  addBubble(x, y, o = {}) {
    if (this.bubbles.length >= MAX_BUBBLES) this.bubbles.shift();
    const r = this.rng;
    const content = o.content !== undefined ? o.content : (r.chance(0.34) ? r.pick(['star', 'heart', 'butterfly', 'fart', 'fart', 'food']) : null);
    const b = {
      x, y, r: o.r || r.range(40, 66), vx: o.vx ?? r.range(-35, 35), vy: o.vy ?? r.range(-70, -30),
      age: 0, phase: r.range(0, TAU), content, food: content === 'food' ? r.pick(this.save.foods.filter((f) => f !== 'sock')) : null,
    };
    this.bubbles.push(b);
    return b;
  }

  // a tootling: a little cloud with a face that the big ones leave behind.
  // Poke it and there are two. Poke those and they squeak off.
  addTootling(x, y, color, edge, o = {}) {
    const r = this.rng;
    if (this.bubbles.filter((b) => b.cloud).length >= 6) return;
    this.addBubble(x, y, { content: null, r: o.r || r.range(44, 56), vx: o.vx ?? r.range(-90, 90), vy: o.vy ?? r.range(-150, -70) }).cloud = { color, edge, gen: o.gen || 0 };
  }

  popTootling(b) {
    const r = this.rng;
    const { color, edge, gen } = b.cloud;
    this.stats.sig++;
    this.snd(gen ? 'fart_squeak' : r.pick(['fart_small', 'fart_wet']), { pitch: gen ? r.range(1.5, 2.1) : r.range(1, 1.35) });
    for (let k = 0; k < 5; k++) this.fx.puff(b.x, b.y, r.range(-220, 220), r.range(-220, 160), color, edge, b.r * 0.45, 0.8);
    if (!gen) {
      for (const side of [-1, 1]) this.addTootling(b.x + side * 30, b.y, color, edge, { gen: 1, r: 34, vx: side * r.range(150, 260), vy: r.range(-130, -40) });
      this.snd('giggle', { delay: 0.25, pitch: 1.5 });
    }
    this.story.progress(0.06, b.x, b.y);
  }

  popBubble(b) {
    const i = this.bubbles.indexOf(b);
    if (i < 0) return;
    this.bubbles.splice(i, 1);
    if (b.cloud) return this.popTootling(b);
    const r = this.rng;
    this.snd('pop', { pitch: clamp(55 / b.r, 0.7, 1.7) * r.range(0.9, 1.1), pan: clamp(b.x / this.view.W * 2 - 1, -1, 1) });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      this.fx.add({ kind: 'drop', x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, g: 500, size: r.range(4, 9), color: r.pick(['#ffffff', '#bfeaff', '#ffd0f0']), life: 0.55 });
    }
    this.stats.sig++;
    this.story.progress(0.12, b.x, b.y);
    switch (b.content) {
      case 'star':
        this.fx.burst(b.x, b.y, 7, { kind: 'star', color: '#ffe14d', size: 15, life: 1 }, 260);
        this.snd('sparkle', { delay: 0.05 });
        break;
      case 'heart':
        for (let k = 0; k < 4; k++) this.fx.add({ kind: 'heart', x: b.x + r.range(-30, 30), y: b.y, vx: r.range(-60, 60), vy: r.range(-160, -60), size: r.range(14, 24), color: '#ff4f93', life: 1.6 });
        this.snd('kiss');
        break;
      case 'butterfly': this.addButterfly(b.x, b.y); this.snd('bird', { pitch: 1.4, vol: 0.6 }); break;
      case 'fart':
        this.snd(r.pick(['fart_squeak', 'fart_small', 'fart_wet']), { pitch: r.range(1.1, 1.8) });
        for (let k = 0; k < 4; k++) this.fx.puff(b.x, b.y, r.range(-180, 180), r.range(-180, 120), '#d5f29a', 'rgba(90,130,30,0.55)', 30, 1.2);
        if (r.chance(0.5)) this.snd('giggle', { delay: 0.3 });
        break;
      case 'food': this.feed(b.food, b.x, b.y); break;
      case 'golden': {
        this.snd('magic');
        this.snd('giggle', { delay: 0.4 });
        this.fx.confetti(b.x, b.y, 70, 700);
        this.fx.burst(b.x, b.y, 18, { kind: 'star', color: '#ffe14d', size: 20, life: 1.5 }, 520);
        this.friendsReact('love', 1.5);
        this.uni.setMood('love', 1.8);
        this.uni.jump(380);
        for (let k = 0; k < 9; k++) this.later(0.15 + k * 0.08, () => this.addBubble(b.x + r.range(-60, 60), b.y + r.range(-60, 60), { r: r.range(22, 36), vx: r.range(-260, 260), vy: r.range(-160, 20) }));
        this.story.progress(0.8, b.x, b.y);
        break;
      }
    }
  }

  addButterfly(x, y) {
    const col = this.rng.pick(RAINBOW);
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const phase = this.rng.range(0, 6);
    this.fx.add({
      kind: 'sprite', x, y, vx: dir * 90, vy: -70, life: 4,
      draw: (ctx, q) => {
        const f = Math.abs(Math.sin(q.age * 13 + phase));
        ctx.translate(Math.sin(q.age * 3 + phase) * 24, Math.sin(q.age * 5) * 14);
        for (const s of [-1, 1]) {
          ctx.save();
          ctx.scale(s * (0.3 + 0.7 * f), 1);
          ellipse(ctx, 15, -8, 17, 13, -0.5); fillStroke(ctx, col, 3);
          ellipse(ctx, 11, 10, 11, 9, 0.5); fillStroke(ctx, col, 3);
          ctx.restore();
        }
        ellipse(ctx, 0, 0, 4, 15); fillStroke(ctx, INK, 0);
      },
    });
  }

  drawFoodIcon(ctx, id, s = 1) {
    ctx.save();
    ctx.scale(s, s);
    FOODS[id].draw(ctx);
    ctx.restore();
  }

  // a food hops from somewhere into her mouth
  feed(type, x, y) {
    if (this.flying.length > 6) return false;
    this.flying.push({ type, sx: x, sy: y, x, y, t: 0, dur: 0.42, mouth: true });
    this.snd('whoosh', { vol: 0.35, pitch: 1.5 });
    return true;
  }

  // a snack lifts off its button and waits under her finger
  pickUp(p, type, b) {
    p.food = { type, bx: b.x, by: b.y, t: 0 };
  }

  dropFood(p) {
    const f = p.food;
    if (!f) return;
    p.food = null;
    const dragged = p.far > 60;
    const x = dragged ? p.x : f.bx, y = dragged ? p.y - 40 : f.by - 20;
    if (dragged) {
      const friend = this.friendAt(p.x, p.y - 40, 30) || this.friendAt(p.x, p.y, 20);
      if (friend && !friend.flight && friend.chew <= 0 && !this.uniZone(p.x, p.y)) {
        const [tx, ty] = friend.centre();
        this.throwItem(f.type, x, y, tx, ty, 0.2, () => friend.eat(f.type));
        return;
      }
    }
    if (!this.feed(f.type, x, y)) this.snd('boing');
  }

  friendAt(x, y, pad = 0) {
    for (let i = this.friends.length - 1; i >= 0; i--) {
      const f = this.friends[i];
      const [cx, cy] = f.centre();
      if (Math.hypot(x - cx, y - cy) < Math.max(70, (f.art.w / 2) * f.scale) + pad) return f;
    }
    return null;
  }

  throwItem(type, sx, sy, tx, ty, dur, done) {
    this.flying.push({ type, sx, sy, x: sx, y: sy, tx, ty, t: 0, dur, done });
  }

  friendsReact(mood, dur, quiet = false, blow = false) {
    for (const f of this.friends) {
      f.react(mood, dur);
      if (blow) { f.hopv = 620; f.spin = 0.01; f.hop = Math.max(f.hop, 1); }
    }
  }

  propsStink(dur) {
    for (const p of this.props) if (p.stink !== undefined) p.stink = dur;
  }

  afterFart(progress, food) {
    this.stats.sig++;
    const last = this.story.lastFart;
    this.story.lastFart = this.time;
    if (food !== null) {
      this.later(0.55, () => {
        const mood = this.rng.pick(['laugh', 'laugh', 'surprised', 'stinky']);
        if (food !== 'broccoli' && food !== 'cheese') this.friendsReact(mood, 1.6, true);
        if (this.friends.length && this.rng.chance(0.6)) this.snd('laugh', { delay: 0.25, pitch: 1.2 });
      });
    } else if (this.time - last > 0.4) {
      for (const f of this.friends) if (this.rng.chance(0.4)) f.react('laugh', 0.8);
    }
    const [x, y] = this.uni.at('butt');
    this.story.progress(progress, x, y);
  }

  addFlower(x, y) {
    if (this.flowers.length > 30) this.flowers.shift();
    const colors = ['#ff5a9e', '#ff9a3d', '#ffffff', '#c271ff', '#43c6f5', '#ff6b6b'];
    const f = { x, y, s: 0, size: this.rng.range(1.1, 1.7), color: this.rng.pick(colors), spin: this.rng.range(0, 1), spinv: 0, h: this.rng.range(16, 40) };
    this.flowers.push(f);
    this.snd('boing', { pitch: this.rng.range(1.1, 1.7), vol: 0.7 });
    this.fx.sparkles(x, y - f.h, 4, 150);
    return f;
  }

  startTravel(place) {
    if (this.travel) return false;
    if (place === this.place) {
      this.uni.footTap();
      return true;
    }
    this.travel = { to: place, t: 0, swapped: false };
    const u = this.uni;
    u.go('travel');
    u.flight = null;
    u.slide = 0;
    u.setMood('surprised', 1);
    this.snd('grow');
    return true;
  }

  updateTravel(dt) {
    const tr = this.travel;
    const u = this.uni;
    const prev = tr.t;
    tr.t += dt;
    const { H } = this.view;
    if (prev < 0.45 && tr.t >= 0.45) {
      this.snd('fart_big', { pitch: u.pitch() });
      this.snd('wheee', { delay: 0.3 });
      const [bx, by] = u.at('butt');
      for (let i = 0; i < 22; i++) this.fx.puff(bx, by, this.rng.range(-260, 420), this.rng.range(-60, 420), this.rng.pick(['#ffc4e1', '#c4f0ff', '#e6ffb0', '#ffe6a8']), 'rgba(130,70,150,0.45)', this.rng.range(40, 80), 1.5);
      this.fx.shake = 0.7;
      tr.trail = this.fx.trail('travel' + this.time, 100, 1.1, true);
    }
    if (tr.t < 0.45) {
      u.sq = 0.2 * (tr.t / 0.45);
      u.sqv = 0;
      u.x = u.homeX;
      u.y = u.homeY;
    } else if (tr.t < 1.32) {
      const k = (tr.t - 0.45) / 0.8;
      u.y = u.homeY - k * k * (H + 300);
      u.x = u.homeX - k * 120;
      u.rot = approach(u.rot, -0.5, 8, dt);
      u.wind = [20, 50];
      if (!tr.swapped && tr.trail) { const [bx, by] = u.at('butt'); tr.trail.pts.push({ x: bx, y: by, age: 0 }); }
    } else {
      if (!tr.swapped) {
        tr.swapped = true;
        this.save.place = tr.to;
        this.placeSeen.add(tr.to);
        this.buildPlace(false);
        this.audio.music(this.story.musicName());
        this.persist();
        if (tr.to === 'sea') this.snd('splash');
        else this.snd('magic', { vol: 0.6 });
      }
      const k = clamp((tr.t - 1.35) / 0.55, 0, 1);
      u.x = u.homeX;
      u.y = u.homeY - (1 - k * k) * (H + 200);
      u.rot = (1 - k) * 0.4;
      u.wind = [0, -40 * (1 - k)];
      if (k >= 1) {
        this.travel = null;
        u.rot = 0;
        u.wind = [0, 0];
        u.go(u.belly.length ? 'full' : 'idle');
        u.squash(6);
        u.setMood('laugh', 1.2);
        this.snd('thud');
        this.fx.shake = 0.5;
        for (let i = 0; i < 10; i++) this.fx.puff(u.x + this.rng.range(-100, 120), u.y - 8, this.rng.range(-260, 260), this.rng.range(-80, 0), '#fff4e8', 'rgba(150,110,140,0.4)', this.rng.range(26, 50), 1);
        this.friendsReact('happy', 0.6, true);
      }
    }
  }

  // every so often the world does something she did not ask for
  surprises(dt) {
    if (this.introBubble.on || this.travel || this.entering || this.filming || this.story.phase !== 'day' || this.story.gift || this.story.reveal) return;
    this.nextSurprise = (this.nextSurprise ?? 22) - dt;
    if (this.nextSurprise > 0) return;
    const r = this.rng;
    this.nextSurprise = r.range(24, 45);
    const { W, H } = this.view;
    const kind = r.int(4);
    if (kind === 0 && this.uni.state === 'idle') {
      // a butterfly lands on her nose. you know what happens next
      const [nx, ny] = this.uni.at('nose');
      const sx = r.chance(0.5) ? -40 : W + 40, sy = H * 0.25;
      const col = r.pick(RAINBOW);
      this.fx.add({
        kind: 'sprite', x: sx, y: sy, life: 2.6,
        draw: (ctx, q) => {
          const k = Math.min(1, q.age / 1.8);
          ctx.translate((nx - sx) * k, (ny - 20 - sy) * k + Math.sin(q.age * 7) * 30 * (1 - k));
          const flap = 0.35 + 0.65 * Math.abs(Math.sin(q.age * (k < 1 ? 14 : 4)));
          for (const s of [-1, 1]) {
            ctx.save();
            ctx.scale(s * flap, 1);
            ellipse(ctx, 18, -10, 20, 16, -0.5); fillStroke(ctx, col, 3.5);
            ellipse(ctx, 13, 11, 12, 10, 0.5); fillStroke(ctx, col, 3.5);
            ctx.restore();
          }
          ellipse(ctx, 0, 0, 4.5, 17); fillStroke(ctx, INK, 0);
        },
      });
      this.later(1.9, () => this.uni.setMood('surprised', 0.6));
      this.later(2.4, () => { if (!this.travel && this.uni.state !== 'fly') this.uni.sneeze(); });
    } else if (kind === 1 && this.friends.length) {
      const f = r.pick(this.friends);
      if (!f.held && !f.flight) { f.taps = 2; f.tap(); }
    } else if (kind === 2) {
      // a golden bubble: always worth popping
      this.addBubble(r.range(W * 0.15, W * 0.85), H + 70, { content: 'golden', r: 82, vx: r.range(-30, 30), vy: -120 });
      this.snd('twinkle');
    } else {
      this.addBubble(r.range(W * 0.2, W * 0.8), H + 60, { content: 'food', r: 64, vy: -110 });
      this.snd('bubble', { pitch: 0.7 });
    }
  }

  // the next day, without reloading: asleep in the bubble until she pops it
  newMorning() {
    this.cancelAll();
    this.timers.clear();
    this.flying = [];
    this.bubbles = [];
    this.travel = null;
    this.entering = null;
    this.save.place = 'meadow';
    this.story.setPhase('day');
    this.uni.reset();
    this.uni.mood = 'sleep';
    this.uni.moodT = 1e9;
    this.morning = true;
    this.introBubble.on = true;
    this.introBubble.t = 0;
    this.ui.showT = 0;
    this.audio.music(null);
    this.resize(this.view);
  }

  popIntro() {
    const b = this.introBubble;
    if (!b.on) return;
    b.on = false;
    this.snd('pop', { pitch: 0.55, vol: 1 });
    this.snd('magic', { delay: 0.1 });
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU;
      this.fx.add({ kind: 'drop', x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, g: 500, size: this.rng.range(6, 14), color: this.rng.pick(['#ffffff', '#bfeaff', '#ffd0f0']), life: 0.8 });
    }
    this.fx.sparkles(b.x, b.y, 24, 700);
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      this.addBubble(clamp(b.x + side * this.rng.range(250, 390), 50, this.view.W - 50), b.y + this.rng.range(-100, 140), { r: this.rng.range(26, 50), vx: side * this.rng.range(30, 110), vy: this.rng.range(-130, -50) });
    }
    this.stats.sig++;
    const u = this.uni;
    u.homeY = this.view.ground + 8;
    u.go('travel');
    u.setMood('surprised', 0.6);
    this.entering = { t: 0, from: u.y };
    this.audio.music(this.story.musicName());
    this.ui.showT = 0.001;
    if (this.morning) {
      // yesterday she was put to bed; today she has to be woken
      this.morning = false;
      u.mood = 'sleep';
      u.moodT = 0.9;
      this.snd('yawn', { delay: 0.3 });
      this.later(0.9, () => { u.setMood('surprised', 0.7); u.openMouth(1, 0.5); });
      for (let i = 0; i < 3; i++) this.later(1.5 + i * 0.3, () => u.toot());
      this.later(1.6, () => this.friendsReact('laugh', 1.5));
    }
  }

  updateEntering(dt) {
    const e = this.entering;
    const u = this.uni;
    e.t += dt;
    const k = clamp(e.t / 0.45, 0, 1);
    u.y = lerp(e.from, u.homeY, k * k) - Math.sin(k * Math.PI) * 90;
    u.x = u.homeX;
    if (k >= 1) {
      this.entering = null;
      u.go('idle');
      u.squash(5);
      u.setMood('laugh', 1.3);
      this.snd('thud');
      for (let i = 0; i < 10; i++) this.fx.puff(u.x + this.rng.range(-100, 120), u.y - 8, this.rng.range(-260, 260), this.rng.range(-80, 0), '#fff4e8', 'rgba(150,110,140,0.4)', this.rng.range(26, 50), 1);
      this.later(0.35, () => u.toot());
      this.later(1.0, () => this.snd('neigh'));
      this.later(0.3, () => this.friendsReact('laugh', 1.2));
    }
  }

  // ------------------------------------------------------------ input
  // Every touch must do something: these return true when it did.
  down(id, x, y) {
    this.stats.taps++;
    this.lastInput = this.time;
    this.story.touched();
    this.ui.stopHint();
    const p = { id, x, y, sx: x, sy: y, trail: null, far: 0, moved: this.time, kind: 'none', note: 0, held: 0, over: new Set() };
    this.pointers.set(id, p);
    this.uni.lookToward(x, y, 2);
    this.fx.ripple(x, y);
    this.stats.effects++;
    p.kind = this.hitTest(x, y, p);
    return true;
  }

  hitTest(x, y, p) {
    if (this.introBubble.on) {
      const b = this.introBubble;
      if (Math.hypot(x - b.x, y - b.y) < b.r * 1.15) { this.popIntro(); return 'intro'; }
      this.addBubble(x, y, { content: 'star' });
      this.snd('bubble');
      return 'sky';
    }
    const ui = this.ui.tap(x, y, p.id);
    if (ui) return ui;
    if (this.story.tap(x, y)) return 'story';
    // bubbles sit on top of everything in the world
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (Math.hypot(x - b.x, y - b.y) < b.r + 16) { this.popBubble(b); return 'bubble'; }
    }
    const z = this.uniZone(x, y);
    if (z) { this.touchUni(z); return 'uni'; }
    for (let i = this.friends.length - 1; i >= 0; i--) {
      const f = this.friends[i];
      if (f.hit(x, y)) { f.tap(); this.stats.sig++; p.friend = f; return 'friend'; }
    }
    for (let i = this.props.length - 1; i >= 0; i--) {
      const q = this.props[i];
      if (q.kind === 'cloud' && this.story.dusk > 0.85) continue;
      if (Math.hypot(x - q.x, y - (q.y + (q.cy || 0))) < q.r) {
        this.tapProp(q);
        if (q.kind === 'sun' && this.story.phase === 'day') p.sun = q;
        return 'prop';
      }
    }
    for (let i = this.flowers.length - 1; i >= 0; i--) {
      const f = this.flowers[i];
      if (Math.hypot(x - f.x, y - (f.y - f.h)) < 40) {
        f.spinv = 14;
        this.fx.burst(f.x, f.y - f.h, 7, { kind: 'drop', color: f.color, size: 9, g: 250, life: 0.8 }, 190);
        this.snd('chime', { note: this.rng.int(8) });
        return 'flower';
      }
    }
    const stripe = this.story.phase === 'night' ? -1 : this.story.stripeAt(x, y);
    if (stripe >= 0) { this.story.playStripe(stripe, x, y); return 'rainbow'; }
    const night = this.story.phase === 'night';
    if (night) { this.story.nightStar(x, y); return 'sky'; }
    if (y > this.view.ground - 70) {
      this.addFlower(x, Math.min(this.view.H - 12, y + 24));
      return 'ground';
    }
    this.addBubble(x, y);
    if (this.rng.chance(0.35)) this.addBubble(x + this.rng.range(-80, 80), y + this.rng.range(-50, 50), { r: this.rng.range(24, 36) });
    this.snd('bubble', { pitch: this.rng.range(0.8, 1.4), pan: clamp(x / this.view.W * 2 - 1, -1, 1) });
    return 'sky';
  }

  uniZone(x, y) {
    if (this.travel || this.entering) return null;
    const u = this.uni;
    const [lx, ly0] = stageToUni(u, x, y);
    const ly = ly0 - u.lying * 62;
    const near = (z, pad = 0) => Math.hypot(lx - z.x, ly - z.y) < z.r + pad;
    if (near(UNI.horn, 6)) return 'horn';
    if (near(UNI.nose, -4)) return 'nose';
    if (near(UNI.head, 8)) return 'head';
    if (near(UNI.butt, 14)) return 'butt';
    if (Math.hypot(lx - 180, ly + 120) < 72) return 'butt'; // tail
    if (lx > -80 && lx < 130 && ly > -72 && ly < 24) return 'feet';
    if (near(UNI.tummy, 24)) return 'tummy';
    if (lx > -110 && lx < 20 && ly > -200 && ly < -130) return 'head';
    return null;
  }

  touchUni(z) {
    const u = this.uni;
    this.stats.sig++;
    if (this.story.phase === 'night') return this.story.sleepTouch(z);
    if (u.state === 'fly') { u.toot(); return; }
    if (u.state === 'full' && z !== 'horn') { u.release(); return; }
    switch (z) {
      case 'horn': u.wand(); break;
      case 'nose': u.sneeze(); break;
      case 'head': u.pat(); break;
      case 'butt': u.toot(); break;
      case 'feet': u.footTap(); break;
      default: u.tickle();
    }
  }

  tapProp(q) {
    const r = this.rng;
    q.hit = q.kind === 'rocket' || q.kind === 'clam' || q.kind === 'chest' ? (q.hit > 0.3 ? q.hit : 1) : 1;
    this.stats.sig++;
    const cy = q.y + (q.cy || 0);
    const night = this.story.phase === 'night';
    if (night) {
      this.snd('chime', { note: r.int(5), vol: 0.5 });
      this.fx.sparkles(q.x, cy, 4, 90);
      return;
    }
    switch (q.kind) {
      case 'sun':
        this.snd('giggle', { pitch: 0.8 });
        this.snd('sparkle', { delay: 0.1 });
        this.fx.sparkles(q.x, cy, 12, 400, '#ffe14d');
        break;
      case 'cloud':
        q.rain = 2.6;
        this.snd('rain');
        break;
      case 'tree': {
        this.snd('boing', { pitch: 0.8 });
        const idx = r.int(4);
        if (q.picked <= 0) {
          q.picked = 2.5;
          q.pickedIdx = idx;
          const ax = q.x + [-55, 20, 55, -10][idx], ay = q.y + [-165, -225, -140, -165][idx];
          this.feed('apple', ax, ay);
        }
        this.fx.burst(q.x, q.y - 180, 8, { kind: 'drop', color: '#7edc6b', size: 11, g: 300, life: 1 }, 220);
        break;
      }
      case 'note': {
        const fart = this.place !== 'sea';
        if (fart) this.snd('fartnote', { note: q.note });
        else this.snd('chime', { note: q.note });
        this.fx.add({ kind: 'note', x: q.x, y: cy - 46, vx: r.range(-40, 40), vy: -150, drag: 1, size: 26, color: r.pick(RAINBOW), life: 1.3, rot: r.range(0, 6) });
        if (fart) for (let i = 0; i < 2; i++) this.fx.puff(q.x + 34, cy + 24, r.range(40, 150), r.range(-50, 10), '#f4e1ff', 'rgba(110,70,160,0.45)', 22, 0.7);
        this.story.progress(0.06, q.x, cy);
        break;
      }
      case 'clam':
        this.snd('bubble', { pitch: 0.6 });
        this.snd('sparkle', { delay: 0.2 });
        for (let i = 0; i < 4; i++) this.addBubble(q.x + r.range(-30, 30), cy - 30, { r: r.range(22, 40), vy: r.range(-120, -60) });
        break;
      case 'chest':
        this.snd('gift', { vol: 0.6 });
        this.fx.burst(q.x, cy - 30, 14, { kind: 'star', color: '#ffd83d', size: 15, g: 500, life: 1.3 }, 420);
        this.addBubble(q.x, cy - 60, { content: 'food', r: 58, vy: -60, vx: 30 });
        break;
      case 'balloon':
        this.snd('squeak');
        if (this.story.canDrop('balloon', 3)) this.later(0.3, () => this.addBubble(q.x + 40, q.y + 80, { content: 'food', r: 60, vx: 50, vy: -20 }));
        break;
      case 'planet':
        this.snd('chime', { note: q.note });
        this.snd(r.pick(['boing', 'squeak']), { delay: 0.1, pitch: r.range(0.7, 1.3) });
        this.fx.add({ kind: 'note', x: q.x, y: cy - 40, vx: r.range(-30, 30), vy: -130, drag: 1, size: 24, color: '#fff', life: 1.2 });
        break;
      case 'rocket':
        if (q.hit >= 1) {
          this.snd('launch', { pitch: 1.3 });
          this.snd('fart_big', { pitch: 0.8 });
          for (let i = 0; i < 8; i++) this.fx.puff(q.x, q.y - 10, r.range(-260, 260), r.range(-40, 80), '#e8e0ff', 'rgba(90,70,160,0.45)', 36, 1.2);
          this.later(2, () => this.snd('thud'));
        } else this.snd('click');
        break;
      case 'lolly':
        q.spin += 2;
        this.snd('magic', { vol: 0.5, pitch: 1.3 });
        this.fx.sparkles(q.x, cy, 14, 320);
        break;
    }
  }

  // once a finger travels, whatever it landed on comes with it
  carry(p) {
    const u = this.uni;
    if (p.kind === 'uni' && !p.carrying && p.far > 70 && !this.travel && !this.entering && this.story.phase === 'day' && u.pickUp(p)) p.carrying = 'uni';
    if (p.kind === 'friend' && p.friend && !p.carrying && p.far > 55 && !p.friend.flight && this.story.phase !== 'night' && this.friends.includes(p.friend) && !p.friend.held) {
      p.carrying = 'friend';
      p.friend.held = true;
      p.friend.hop = 0;
      p.friend.hopv = 0;
      p.friend.react('surprised', 9);
      this.snd('squeak', { pitch: 1.3 });
      this.stats.sig++;
    }
    if (p.carrying === 'uni') { u.carryTo(p.x, p.y); return true; }
    if (p.carrying === 'friend') {
      const f = p.friend;
      f.x = clamp(p.x, 60, this.view.W - 60);
      f.y = clamp(p.y + (f.art.h / 2) * f.scale, 150, this.view.ground + 40);
      return true;
    }
    return false;
  }

  putDown(p) {
    if (p.carrying === 'uni') this.uni.letGo();
    if (p.carrying === 'friend') {
      const f = p.friend;
      f.held = false;
      // she decides where everyone stands
      if (!f.info.floats) {
        const floor = this.view.ground - 130;
        if (f.y < floor) { f.hop = floor + 90 - f.y; f.y = floor + 90; f.hopv = 0.01; }
      }
      f.moodT = 0;
      f.moved = true;
      f.react('laugh', 1.2);
      // never leave anyone hidden behind the unicorn
      const u = this.uni;
      const [, cy] = f.centre();
      if (f.x > u.homeX - 215 * u.scale && f.x < u.homeX + 250 * u.scale && cy > u.homeY - 420 * u.scale) {
        const left = u.homeX - 265 * u.scale, right = u.homeX + 300 * u.scale;
        const to = (f.x < u.homeX + 20 && left > 60) || right > this.view.W - 60 ? Math.max(60, left) : right;
        f.ox = f.x - to;
        f.x = to;
        f.slideHome = true;
        f.hopv = 480;
      }
      this.snd(f.info.sound);
      this.friends.sort((a, b) => a.y - b.y);
    }
    p.carrying = null;
  }

  move(id, x, y) {
    const p = this.pointers.get(id);
    if (!p) return false;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < 1) return false;
    const px = p.x, py = p.y;
    p.x = x; p.y = y;
    p.moved = this.time;
    // how far from where the finger landed: a resting finger that jitters is not a drag
    p.far = Math.max(p.far, Math.hypot(x - p.sx, y - p.sy));
    this.lastInput = this.time;
    this.story.touched();
    this.uni.lookToward(x, y, 1);
    if (p.food) return true;
    if (p.sun && this.props.includes(p.sun)) {
      const sun = p.sun;
      if (p.far > 40) {
        sun.homeX ??= sun.x;
        sun.homeY ??= sun.y;
        sun.held = true;
        sun.x = clamp(x, 60, this.view.W - 60);
        sun.y = clamp(y, sun.homeY - 60, this.view.ground - 60);
        this.story.pullSun((sun.y - sun.homeY - 40) / (this.view.ground - sun.homeY - 150));
      }
      return true;
    }
    if (this.carry(p)) return true;
    if (p.kind === 'ui' || p.kind === 'intro') return false;
    let did = false;
    // drag across things to set them off
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (b.age > 0.25 && Math.hypot(x - b.x, y - b.y) < b.r + 10) { this.popBubble(b); did = true; }
    }
    for (const f of this.friends) {
      if (p.kind !== 'friend' && f.hit(x, y) && !p.over.has(f.id)) { p.over.add(f.id); f.tap(); did = true; }
    }
    for (const q of this.props) {
      if (q.kind === 'note' && Math.hypot(x - q.x, y - q.y) < q.r && !p.over.has(q.id)) { p.over.add(q.id); this.tapProp(q); did = true; }
      else if (q.kind === 'note' && Math.hypot(x - q.x, y - q.y) > q.r) p.over.delete(q.id);
    }
    const z = this.uniZone(x, y);
    if (z && p.kind !== 'uni' && p.kind !== 'friend' && !p.over.has('uni')) { p.over.add('uni'); this.touchUni(z === 'horn' || z === 'butt' ? z : 'tummy'); did = true; }
    // finger painting: a rainbow comes out of the fingertip
    if (p.far > 34 && p.kind !== 'uni') {
      if (!p.trail) {
        p.trail = this.fx.trail('p' + id + '-' + this.time, 54, 3);
        p.trail.pts.push({ x: px, y: py, age: 0 });
      }
      const last = p.trail.pts[p.trail.pts.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 9) {
        p.trail.pts.push({ x, y, age: 0 });
        if (p.trail.pts.length > 90) p.trail.pts.shift();
        p.note += last ? Math.hypot(x - last.x, y - last.y) : 0;
        if (p.note > 70) {
          p.note = 0;
          this.paintStep = ((this.paintStep || 0) + 1) % 12;
          const n = this.paintStep < 7 ? this.paintStep : 12 - this.paintStep;
          this.snd('rainbow', { note: n, vol: 0.7 });
          this.fx.sparkles(x, y, 2, 130);
          if (this.story.phase !== 'night') this.story.progress(0.025, x, y);
        }
        did = true;
      }
    }
    if (did) this.stats.effects++;
    return did;
  }

  up(id) {
    const p = this.pointers.get(id);
    if (!p) return;
    this.dropFood(p);
    this.putDown(p);
    if (p.sun) p.sun.held = false;
    p.sun = null;
    if (p.trail) p.trail.done = true;
    this.pointers.delete(id);
  }

  cancelAll() {
    for (const id of [...this.pointers.keys()]) this.up(id);
  }

  // ------------------------------------------------------------ clock
  update(dt) {
    this.time += dt;
    this.timers.update(dt);
    const { W, H } = this.view;
    const t = this.time;
    this.holdingFood = false;
    for (const p of this.pointers.values()) if (p.food) this.holdingFood = true;
    this.uni.update(dt);
    if (this.travel) this.updateTravel(dt);
    if (this.entering) this.updateEntering(dt);
    if (this.introBubble.on) {
      const b = this.introBubble;
      b.t += dt;
      this.uni.x = b.x - 8;
      this.uni.y = b.y + 160 + Math.sin(b.t * 1.5) * 14;
      this.uni.rot = Math.sin(b.t * 0.9) * 0.08;
      this.uni.wind = [0, -12];
    }
    for (const f of this.friends) f.update(dt);
    for (const q of this.props) {
      // let go, and the sun bobs back up where it belongs
      if (q.homeY !== undefined && !q.held) {
        q.x = approach(q.x, q.homeX, 4, dt);
        q.y = approach(q.y, q.homeY, 4, dt);
      }
      if (q.hit > 0) q.hit = Math.max(0, q.hit - dt / (q.kind === 'rocket' ? 2.1 : q.kind === 'clam' || q.kind === 'chest' ? 2.4 : 0.9));
      if (q.picked > 0) q.picked -= dt;
      if (q.stink > 0) q.stink -= dt;
      if (q.drift) {
        q.x += q.drift * dt;
        if (q.x > W + 100) q.x = -100;
        if (q.x < -100) q.x = W + 100;
      }
      if (q.rain > 0) {
        q.rain -= dt;
        if (this.rng.chance(dt * 45)) this.fx.add({ kind: 'drop', x: q.x + this.rng.range(-60, 60), y: q.y + 24, vy: 140, g: 700, size: 8, color: '#8fd6ff', life: 1.1 });
        if (this.rng.chance(dt * 3) && this.flowers.length < 30) {
          const fx = q.x + this.rng.range(-90, 90);
          this.addFlower(clamp(fx, 20, W - 20), this.view.ground + this.rng.range(10, 70));
        }
        if (q.rain <= 0) {
          this.snd('sparkle');
          this.fx.sparkles(q.x, q.y + 60, 14, 260);
        }
      }
    }
    for (const f of this.flowers) {
      f.s = Math.min(1, f.s + dt * 2.4);
      f.spin += f.spinv * dt;
      f.spinv *= Math.exp(-2 * dt);
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      b.x += (b.vx + Math.sin(t * 1.7 + b.phase) * 22) * dt;
      b.y += b.vy * dt;
      b.vx *= Math.exp(-0.7 * dt);
      b.vy = approach(b.vy, -34, 0.8, dt);
      if (b.x < b.r) b.vx = Math.abs(b.vx) + 6;
      if (b.x > W - b.r) b.vx = -Math.abs(b.vx) - 6;
      if (b.y < -b.r - 10) this.bubbles.splice(i, 1);
    }
    // places make their own bubbles
    if (!this.introBubble.on && this.story.phase !== 'night' && this.bubbles.length < (this.place === 'sea' ? 7 : 3) && this.rng.chance(dt * (this.place === 'sea' ? 0.9 : 0.22))) {
      this.addBubble(this.rng.range(80, W - 80), H + 40, { vy: this.rng.range(-90, -55), r: this.rng.range(30, 58) });
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt;
      const k = clamp(f.t / f.dur, 0, 1);
      let tx = f.tx, ty = f.ty;
      if (f.mouth) [tx, ty] = this.uni.at('mouth');
      f.x = lerp(f.sx, tx, k);
      f.y = lerp(f.sy, ty, k) - Math.sin(k * Math.PI) * 130;
      if (k >= 1) {
        this.flying.splice(i, 1);
        if (f.mouth) { this.stats.sig++; this.uni.eat(f.type); }
        else if (f.done) f.done();
      }
    }
    for (const p of this.pointers.values()) {
      p.held += dt;
      if (p.food) {
        p.food.t += dt;
        // a finger left resting still gets her the snack
        if (p.food.t > 3 && p.far < 40) this.dropFood(p);
        else if (p.food.t > 8) this.dropFood(p);
      }
      if (p.carrying && this.time - p.moved > 8) this.putDown(p);
      // a finger that was never seen to lift must not leave the sky dark
      if (p.sun && this.time - p.moved > 8) { p.sun.held = false; p.sun = null; }
    }
    this.surprises(dt);
    this.story.update(dt);
    this.ui.update(dt);
    this.fx.update(dt);
  }

  // ------------------------------------------------------------ paint
  paintBackCache() {
    const { W, H, ground, s } = this.view;
    const k = s * this.pixelRatio;
    if (!this.backCanvas) this.backCanvas = document.createElement('canvas');
    const c = this.backCanvas;
    c.width = Math.max(2, Math.ceil(W * k));
    c.height = Math.max(2, Math.ceil(H * k));
    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    paintBack(g, this.place, W, H, ground);
    this.backDirty = false;
  }

  draw(ctx) {
    const { W, H, ground, s } = this.view;
    const t = this.time;
    const u = this.uni;
    const story = this.story;
    if (this.backDirty) this.paintBackCache();
    ctx.save();
    if (this.fx.shake > 0) {
      const a = this.fx.shake * this.fx.shake * 14;
      ctx.translate(Math.sin(t * 61) * a, Math.cos(t * 47) * a);
    }
    story.drawRainbow(ctx, t);
    ctx.drawImage(this.backCanvas, 0, 0, W, H);
    drawLive(ctx, this.place, t, W, H, ground);
    story.drawWaiting(ctx, t);
    for (const q of this.props) {
      q.night = story.light > 0.68;
      const gone = q.kind === 'cloud' ? clamp((story.light - 0.75) / 0.2, 0, 1) : 0;
      if (gone >= 1 || q.held) continue;
      ctx.save();
      ctx.globalAlpha = 1 - gone;
      ctx.translate(q.x, q.y);
      q.draw(ctx, t, q);
      ctx.restore();
    }
    for (const f of this.friends) if (!f.held && f.y < ground - 40) f.draw(ctx, t);
    for (const f of this.flowers) {
      const gr = backOut(f.s);
      ctx.strokeStyle = '#3f9e50';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.quadraticCurveTo(f.x + Math.sin(t * 2 + f.x) * 5, f.y - f.h * 0.6, f.x, f.y - f.h * gr);
      ctx.stroke();
      flower(ctx, f.x, f.y - f.h * gr, f.size * gr, f.color, f.spin);
    }
    this.fx.drawTrails(ctx, true);
    story.drawDark(ctx, t, 'world');
    story.drawBehind(ctx, t);
    // shadow stays on the ground even when she doesn't
    if (!this.introBubble.on && !this.travel) {
      const lift = clamp((u.homeY - u.y) / 500, 0, 0.75);
      softShadow(ctx, u.x + 28 * u.scale, u.homeY + 2, 190 * u.scale * (1 - lift), 26 * u.scale * (1 - lift), 0.3);
    }
    ctx.save();
    applyUniTransform(ctx, u);
    const sq = u.sq;
    ctx.scale(1 + sq * 0.28, 1 - sq * 0.34);
    drawUnicorn(ctx, u.drawState(t));
    ctx.restore();
    story.drawFront(ctx, t);
    for (const f of this.friends) if (f.held || f.y >= ground - 40) f.draw(ctx, t);
    story.drawDark(ctx, t, 'all');
    // whatever she is holding up in the sky stays in front, and bright
    for (const q of this.props) {
      if (!q.held) continue;
      q.night = story.light > 0.68;
      ctx.save();
      ctx.translate(q.x, q.y);
      q.draw(ctx, t, q);
      ctx.restore();
    }
    this.fx.drawTrails(ctx);
    this.fx.draw(ctx, t, 'front');
    // bubbles
    const spr = bubbleSprite();
    for (const b of this.bubbles) {
      const wob = Math.sin(t * 5 + b.phase) * 0.04;
      const gr = backOut(Math.min(1, b.age * 3.5));
      const rx = b.r * (1 + wob) * gr, ry = b.r * (1 - wob) * gr;
      if (b.cloud) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.sin(t * 2.4 + b.phase) * 0.16);
        ctx.drawImage(puffSprite(b.cloud.color, b.cloud.edge), -rx * 1.25, -ry * 1.25, rx * 2.5, ry * 2.5);
        const laugh = Math.sin(t * 1.7 + b.phase) > 0.3;
        eye(ctx, -b.r * 0.24, -b.r * 0.08, b.r * 0.15, { mood: laugh ? 'laugh' : 'happy' });
        eye(ctx, b.r * 0.24, -b.r * 0.08, b.r * 0.15, { mood: laugh ? 'laugh' : 'happy' });
        mouth(ctx, 0, b.r * 0.22, b.r * 0.18, { open: laugh ? 0.8 : 0 });
        ctx.restore();
        continue;
      }
      if (b.content && gr > 0.5) {
        ctx.save();
        ctx.translate(b.x, b.y + Math.sin(t * 3 + b.phase) * 4);
        const k = b.r / 75;
        if (b.content === 'golden') {
          const gg = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r);
          gg.addColorStop(0, 'rgba(255,245,160,0.95)');
          gg.addColorStop(1, 'rgba(255,200,60,0.25)');
          ctx.fillStyle = gg;
          circle(ctx, 0, 0, b.r * 0.96);
          ctx.fill();
          star(ctx, 0, 0, b.r * 0.55, 5, 0.52, -Math.PI / 2 + Math.sin(t * 3) * 0.3);
          fillStroke(ctx, '#ffd83d', 4, '#b9781a');
          eye(ctx, -b.r * 0.13, -2, b.r * 0.08, { mood: 'laugh' });
          eye(ctx, b.r * 0.13, -2, b.r * 0.08, { mood: 'laugh' });
        } else if (b.content === 'star') { star(ctx, 0, 0, b.r * 0.45, 5, 0.5, -Math.PI / 2 + Math.sin(t * 2) * 0.3); fillStroke(ctx, '#ffe14d', 3); }
        else if (b.content === 'heart') { heart(ctx, 0, 0, b.r * 0.45); fillStroke(ctx, '#ff5a9e', 3); }
        else if (b.content === 'food') this.drawFoodIcon(ctx, b.food, k * 0.95);
        else if (b.content === 'fart') { circle(ctx, 0, 4, b.r * 0.3); fillStroke(ctx, '#c9ee7a', 3); circle(ctx, b.r * 0.2, -b.r * 0.1, b.r * 0.2); fillStroke(ctx, '#c9ee7a', 3); eye(ctx, -b.r * 0.1, 2, b.r * 0.08, { mood: 'laugh' }); eye(ctx, b.r * 0.14, 2, b.r * 0.08, { mood: 'laugh' }); }
        else if (b.content === 'butterfly') {
          for (const sd of [-1, 1]) { ellipse(ctx, sd * b.r * 0.22, -3, b.r * 0.22, b.r * 0.16, sd * -0.5); fillStroke(ctx, '#c271ff', 2.5); ellipse(ctx, sd * b.r * 0.16, b.r * 0.18, b.r * 0.14, b.r * 0.11, sd * 0.5); fillStroke(ctx, '#ff9a3d', 2.5); }
        }
        ctx.restore();
      }
      ctx.drawImage(spr, b.x - rx * 1.13, b.y - ry * 1.13, rx * 2.26, ry * 2.26);
    }
    if (this.introBubble.on) {
      const b = this.introBubble;
      const y = b.y + Math.sin(b.t * 1.5) * 14;
      const wob = Math.sin(b.t * 3.2) * 0.025;
      const rx = b.r * (1 + wob), ry = b.r * (1 - wob);
      ctx.drawImage(spr, b.x - rx * 1.13, y - ry * 1.13, rx * 2.26, ry * 2.26);
    }
    ctx.restore();

    this.ui.draw(ctx, t);
    for (const p of this.pointers.values()) {
      if (!p.food) continue;
      const dragged = p.far > 30;
      const k = Math.min(1, p.food.t * 7);
      ctx.save();
      ctx.translate(dragged ? p.x : p.food.bx, dragged ? p.y - 46 : p.food.by - 26 * k);
      ctx.rotate(Math.sin(t * 9) * 0.12);
      this.drawFoodIcon(ctx, p.food.type, 1 + 0.35 * k);
      ctx.restore();
    }
    for (const f of this.flying) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.t * 9);
      this.drawFoodIcon(ctx, f.type, f.mouth ? 0.95 - 0.5 * clamp(f.t / f.dur, 0, 1) : 0.85);
      ctx.restore();
    }
    story.drawReveal(ctx, t);
    this.ui.drawHint(ctx, t);
    if (this.travel && this.travel.t > 0.6 && this.travel.t < 1.95) this.drawCloudWipe(ctx);
  }

  // one enormous fart cloud billows over everything, then blows apart
  drawCloudWipe(ctx) {
    const { W, H } = this.view;
    const t = this.travel.t;
    const cols = [['#ffc4e1', '#c0508f'], ['#c4f0ff', '#3f89b5'], ['#e6ffb0', '#6f9a2a'], ['#ffe6a8', '#b8862a'], ['#dcc8ff', '#7a55b8'], ['#ffd0c0', '#c06a4a']];
    const nx = W > H ? 6 : 4, ny = W > H ? 4 : 7;
    const cw = W / nx, ch = H / ny;
    const R = Math.hypot(cw, ch) * 0.82;
    const ox = this.uni.homeX + 130, oy = this.view.ground - 130;
    const far = Math.hypot(W, H);
    const faces = [];
    for (let i = 0; i < nx * ny; i++) {
      const gx = (i % nx + 0.5) * cw + Math.sin(i * 7.7) * cw * 0.16;
      const gy = (Math.floor(i / nx) + 0.5) * ch + Math.cos(i * 4.3) * ch * 0.16;
      const d = Math.hypot(gx - ox, gy - oy) / far;
      const inK = clamp((t - 0.62 - d * 0.3) / 0.38, 0, 1);
      if (inK <= 0) continue;
      const out = clamp((t - 1.36 - ((i * 13) % 7) * 0.018) / 0.46, 0, 1);
      if (out >= 1) continue;
      const e = backOut(inK);
      let x = ox + (gx - ox) * Math.min(1, e), y = oy + (gy - oy) * Math.min(1, e);
      const away = Math.atan2(gy - H / 2, gx - W / 2);
      x += Math.cos(away) * out * out * far * 0.6;
      y += Math.sin(away) * out * out * far * 0.6;
      const r = R * e * (1 - out * 0.6) * (1 + 0.05 * Math.sin(t * 14 + i));
      const [c, edge] = cols[(i * 5) % cols.length];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(i * 3.1) * 0.5 + out * (i % 2 ? 3 : -3));
      ctx.drawImage(puffSprite(c, edge), -r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
      ctx.restore();
      if (i % 4 === 1 && r > 20) faces.push([x, y, r]);
    }
    // faces last, so no cloud sits on top of another's giggle
    for (const [x, y, r] of faces) {
      ctx.save();
      ctx.translate(x, y);
      eye(ctx, -r * 0.24, -r * 0.08, r * 0.14, { mood: 'laugh' });
      eye(ctx, r * 0.24, -r * 0.08, r * 0.14, { mood: 'laugh' });
      mouth(ctx, 0, r * 0.18, r * 0.19, { open: 0.9 });
      ctx.restore();
    }
  }
}
