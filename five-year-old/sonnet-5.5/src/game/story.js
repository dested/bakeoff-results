// The shape of a sitting: the rainbow fills, a present floats down, new things
// arrive; and in the end the sun sets and everyone goes to bed.

import { RAINBOW, circle, ellipse, fillStroke, lin, ball, star, heart, roundRect, shine, softShadow, eye, mouth, INK } from '../art/common.js';
import { FRIENDS } from '../art/friends.js';
import { HATS } from '../art/hats.js';
import { paintPlaceIcon } from '../art/scenes.js';
import { bubbleSprite } from './fx.js';
import { GIFTS, PARTIES, FRIEND_INFO } from './data.js';
import { TAU, clamp, backOut, approach, easeInOut, smooth } from '../util.js';

const NEED = [3, 4, 5, 5, 6];
const SPAN = 0.8; // how far round the arch the sleeping present waits
const GIFT_GAP = 34; // at least this long between presents, so finding everything takes a while
const BED_ITEMS = ['milk', 'teddy', 'blanket', 'moon'];

export class Story {
  constructor(world) {
    this.w = world;
    this.reset();
  }

  reset() {
    this.rb = this.w.save.rb || 0; // how full the rainbow is, 0..1
    this.rbShown = this.rb;
    this.pulse = 0;
    this.stripeHit = [0, 0, 0, 0, 0, 0];
    this.gift = null;
    this.reveal = null;
    this.lastGift = -GIFT_GAP + 8;
    this.lastFart = -10;
    this.active = 0;
    this.phase = 'day'; // day, sunset, bed, night
    this.phaseT = 0;
    this.dusk = 0;
    this.hand = 0; // how far she has pulled the sun down
    this.handTo = 0;
    this.asleepByHer = false;
    this.party = null;
    this.partyK = 0;
    this.done = {};
    this.lastTouch = -100;
    this.drops = {};
    this.stars = [];
    this.fireflies = [];
  }

  // how dark it looks: the real evening, or the one she is making
  get light() {
    return Math.max(this.dusk, this.hand);
  }

  // she has the sun in her hand
  pullSun(k) {
    if (this.phase !== 'day') return;
    this.handTo = clamp(k, 0, 1);
  }

  touched() {
    this.lastTouch = this.w.time;
  }

  musicName() {
    if (this.phase === 'night' || this.phase === 'bed') return 'lullaby';
    return this.w.place;
  }

  canDrop(key, gap) {
    if (this.w.time - (this.drops[key] ?? -99) < gap) return false;
    this.drops[key] = this.w.time;
    return true;
  }

  // ------------------------------------------------------------ rainbow
  geom() {
    const { W, H, ground: g, portrait } = this.w.view;
    const R = portrait ? W * 0.485 : Math.min(W * 0.43, (g - 70) * 0.92);
    const cy = portrait ? g - 170 : g - 30;
    const bw = portrait ? 19 : R * 0.04;
    return { cx: W / 2, cy, R, bw };
  }

  need() {
    return NEED[Math.min(NEED.length - 1, this.w.save.gifts)];
  }

  start() {
    return Math.PI * (this.w.view.portrait ? 1.05 : 1.16);
  }

  presentPos() {
    const { cx, cy, R, bw } = this.geom();
    const a = Math.PI + Math.PI * SPAN;
    return [cx + Math.cos(a) * (R - bw * 3), cy + Math.sin(a) * (R - bw * 3)];
  }

  // shown while the rainbow is still on its way
  waiting() {
    return !this.gift && !this.reveal && this.phase !== 'bed' && this.phase !== 'night' && !this.w.introBubble.on;
  }

  progress(v, x, y) {
    if (this.phase === 'night' || this.phase === 'bed') return;
    if (this.gift || this.reveal) return;
    const before = this.rb;
    // soon after a present the next one comes more slowly, so there is always more to find
    const gated = this.w.time - this.lastGift < GIFT_GAP;
    this.rb = Math.min(gated ? Math.max(0.9, this.rb) : 1, this.rb + (v * (gated ? 0.45 : 1)) / this.need());
    this.w.save.rb = this.rb;
    if (v >= 0.2 && x !== undefined) this.sendSparks(x, y, v >= 1 ? 12 : 6);
    if (Math.floor(before * 6 + 1e-6) !== Math.floor(this.rb * 6 + 1e-6)) {
      const i = Math.floor(this.rb * 6 + 1e-6) - 1;
      this.w.later(0.5, () => { this.stripeHit[clamp(i, 0, 5)] = 1; this.w.snd('rainbow', { note: clamp(i, 0, 6) }); });
    }
    if (this.rb >= 1 && !gated) this.complete();
  }

  sendSparks(x, y, n) {
    const { cx, cy, R } = this.geom();
    const from = this.start();
    const a = from + clamp(this.rb, 0.04, 1) * (Math.PI * (1 + SPAN) - from);
    const tx = cx + Math.cos(a) * (R - 40), ty = cy + Math.sin(a) * (R - 40);
    const r = this.w.rng;
    for (let i = 0; i < n; i++) {
      const life = r.range(0.55, 0.85);
      const sx = x + r.range(-30, 30), sy = y + r.range(-30, 30);
      this.w.fx.add({
        kind: 'sprite', x: sx, y: sy, life,
        draw: (ctx, q) => {
          const k = easeInOut(q.age / q.life);
          ctx.translate((tx - sx) * k, (ty - sy) * k - Math.sin(k * Math.PI) * (60 + i * 8));
          star(ctx, 0, 0, 13 * (1 - k * 0.4), 4, 0.34);
          ctx.fillStyle = RAINBOW[i % 7];
          ctx.fill();
          star(ctx, 0, 0, 6, 4, 0.34);
          ctx.fillStyle = '#fff';
          ctx.fill();
        },
      });
    }
  }

  complete() {
    const w = this.w;
    this.lastGift = w.time;
    this.rb = 1;
    this.pulse = 1;
    w.snd('fanfare', { delay: 0.55 });
    w.audio.duck(0.4, 3);
    w.later(0.7, () => {
      const { cx, cy, R } = this.geom();
      const from = this.start();
      for (let i = 0; i < 26; i++) {
        const a = from + (i / 25) * (Math.PI * (1 + SPAN) - from);
        w.fx.sparkles(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 2, 200);
      }
      this.stripeHit.fill(1);
      w.friendsReact('laugh', 1.5);
      w.uni.setMood('love', 2);
      w.uni.jump(380);
    });
    const { W, H, ground, portrait } = w.view;
    const [px, py] = this.presentPos();
    this.gift = {
      t: 0, fromX: px, fromY: py,
      x: W / 2, y: portrait ? Math.max(232, ground - 660) : Math.max(210, H * 0.29), r: portrait ? 104 : 112,
      item: GIFTS[w.save.gifts] || { kind: 'party', id: PARTIES[w.save.gifts % PARTIES.length] },
    };
  }

  openGift() {
    const g = this.gift;
    if (!g || g.t < 0.9) return false;
    const w = this.w;
    this.gift = null;
    w.stats.sig++;
    w.save.gifts++;
    w.snd('pop', { pitch: 0.6 });
    w.snd('gift', { delay: 0.1 });
    w.fx.confetti(g.x, g.y, 80, 760);
    w.fx.sparkles(g.x, g.y, 20, 600);
    w.fx.shake = 0.4;
    this.rb = 0;
    this.rbShown = 0;
    w.save.rb = 0;
    this.lastGift = w.time;
    const item = g.item;
    if (item.kind === 'party') {
      this.startParty(item.id);
    } else {
      // written down straight away, in case the app closes mid-unwrapping
      w.save.pending = item;
      this.reveal = { t: 0, item, x: g.x + (w.view.portrait ? 0 : 250), y: g.y + (w.view.portrait ? -40 : 92), from: null, applied: false };
    }
    w.persist();
    return true;
  }

  apply(item) {
    const s = this.w.save;
    const add = (list, id) => { if (!list.includes(id)) list.push(id); };
    add(s[item.kind], item.id);
    for (const extra of item.also || []) add(s.friends, extra);
    if (item.kind === 'hats') {
      s.hat = item.id;
      this.w.uni.hatHop = 0;
    }
  }

  applyReveal() {
    const v = this.reveal;
    if (!v || v.applied) return;
    v.applied = true;
    const w = this.w;
    const { item } = v;
    this.apply(item);
    w.save.pending = null;
    w.persist();
    if (item.kind === 'friends') {
      w.buildPlace(true);
      const f = w.friends.find((q) => q.id === item.id);
      if (f) {
        f.appear = 0;
        f.hopv = 500;
        f.react('laugh', 1.5);
        w.later(0.3, () => { w.snd(f.info.sound); f.trick = 0.001; });
      }
    } else if (item.kind === 'foods') {
      w.ui.showFood(item.id);
    } else if (item.kind === 'places') {
      w.ui.newPlace = item.id;
      w.buildPlace(true);
    } else if (item.kind === 'hats') {
      w.uni.squash(3);
      w.uni.setMood('love', 2);
      w.later(0.4, () => w.snd('giggle'));
    }
    w.ui.layout();
    w.snd('sparkle');
  }

  // where the unwrapped present flies off to
  dest(item) {
    const w = this.w;
    if (item.kind === 'foods') return w.ui.foodPos(item.id);
    if (item.kind === 'places') return w.ui.placePos(item.id);
    if (item.kind === 'hats') return w.uni.at('horn');
    const info = FRIEND_INFO[item.id];
    if (info.place === w.place || info.place === '*') {
      const [x, y] = w.spot(info.spot);
      return [x, y - 60];
    }
    return w.ui.placePos(info.place);
  }

  // ------------------------------------------------------------ parties
  startParty(id) {
    const w = this.w;
    const { W, H } = w.view;
    const r = w.rng;
    this.party = { id, t: 0, dur: 9 };
    w.snd('fanfare');
    if (id === 'bubbles') {
      for (let i = 0; i < 26; i++) w.later(i * 0.16, () => w.addBubble(r.range(60, W - 60), H + 50, { vy: r.range(-240, -130) }));
    } else if (id === 'song') {
      // a little tune, played entirely from behind
      const tune = [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0];
      tune.forEach((n, i) => w.later(0.3 + i * 0.36 + (i > 6 ? 0.3 : 0), () => {
        w.snd('fartnote', { note: n });
        const all = [w.uni, ...w.friends];
        const who = all[i % all.length];
        if (who === w.uni) { w.uni.squash(-2); w.uni.jump(200); const [x, y] = w.uni.at('butt'); w.fx.puff(x, y, 180, -30, '#ffd6f2', 'rgba(150,60,150,0.5)', 36, 1); }
        else { who.hopv = 340; who.mood = 'laugh'; who.moodT = 0.4; w.fx.puff(who.x + 40, who.y - 40, 150, -30, '#d8ffa0', 'rgba(90,130,30,0.5)', 26, 0.9); }
        w.fx.add({ kind: 'note', x: w.uni.x + r.range(-200, 200), y: w.uni.y - 420, vy: -90, size: 30, color: RAINBOW[n % 7], life: 1.6 });
      }));
    } else if (id === 'disco') {
      w.uni.dance = 9;
      for (let i = 0; i < 26; i++) w.later(i * 0.34, () => {
        w.snd('drum', { pitch: i % 4 === 0 ? 0.7 : 1.3, vol: 0.7 });
        if (i % 2 === 0) { w.uni.jump(240); w.friendsReact('laugh', 0.5); }
        if (i % 4 === 0) w.fx.confetti(r.range(W * 0.15, W * 0.85), H * 0.35, 26, 420);
        if (i % 3 === 0) w.snd('fartnote', { note: r.int(8) });
      });
    } else if (id === 'snow') {
      w.snd('freeze');
      for (let i = 0; i < 50; i++) w.later(i * 0.12, () => { for (let k = 0; k < 3; k++) w.fx.add({ kind: 'snow', x: r.range(0, W), y: -20, vx: r.range(-30, 30), vy: r.range(90, 200), size: r.range(7, 17), vr: r.range(-2, 2), life: 5 }); });
      w.later(2.5, () => { w.uni.sneeze(); });
      w.later(5.5, () => { w.uni.sneeze(); });
    } else {
      for (let i = 0; i < 60; i++) w.later(i * 0.09, () => w.fx.add({ kind: 'heart', x: r.range(0, W), y: H + 30, vx: r.range(-30, 30), vy: r.range(-280, -150), size: r.range(16, 40), color: r.pick(RAINBOW), life: 5 }));
      w.later(0.5, () => w.snd('kiss'));
      w.later(1.5, () => w.friendsReact('love', 3));
      w.later(1.5, () => w.uni.setMood('love', 3));
    }
  }

  // ------------------------------------------------------------ bedtime
  setPhase(p) {
    this.phase = p;
    this.phaseT = 0;
    const w = this.w;
    if (p === 'sunset') {
      w.snd('yawn', { delay: 1.5, pitch: w.uni.pitch() });
      w.audio.setEnergy(0.7);
    } else if (p === 'bed') {
      this.party = null;
      this.done = {};
      this.applyReveal(); // whatever was being unwrapped is hers
      this.gift = null;
      this.reveal = null;
      w.uni.belly = [];
      w.uni.fill = 0;
      w.uni.magic = 1;
      w.uni.magicStep = 0;
      w.uni.magicT = 0;
      if (w.place !== 'meadow' && !w.introBubble.on) w.startTravel('meadow');
      w.audio.music('lullaby');
      w.audio.setEnergy(0.55);
      w.snd('yawn', { delay: 0.5 });
      w.ui.layout();
      w.ui.showT = 0.001;
    } else if (p === 'night') {
      w.ui.layout();
      w.audio.music('lullaby');
      w.audio.setEnergy(0.35);
      w.save.night = Date.now();
      w.persist();
      w.bubbles = [];
      w.uni.setMood('sleep', 99999);
      w.snd('yawn', { pitch: 0.9 });
      w.later(2.5, () => { w.snd('fart_squeak', { pitch: 0.7, vol: 0.45 }); const [x, y] = w.uni.at('butt'); w.fx.puff(x, y, 80, -10, '#d9c8ff', 'rgba(80,60,140,0.45)', 26, 1.6); });
      w.later(3.5, () => w.snd('giggle', { vol: 0.35 }));
      w.later(100, () => { if (this.phase === 'night') w.audio.music(null); });
    } else if (p === 'day') {
      this.active = 0;
      this.dusk = 0;
      this.done = {};
      this.stars = [];
      this.fireflies = [];
      w.save.night = 0;
      w.uni.lying = 0;
      w.uni.mood = 'happy';
      w.uni.moodT = 0;
      w.uni.go('idle');
      w.audio.setEnergy(1);
      w.audio.music(w.place);
      w.ui.layout();
      w.persist();
    }
  }

  bedTap(id) {
    const w = this.w;
    if (this.done[id]) {
      w.snd('chime', { note: BED_ITEMS.indexOf(id) * 2 });
      w.uni.nuzzle();
      return;
    }
    this.done[id] = true;
    w.stats.sig++;
    const [mx, my] = w.uni.at('mouth');
    const [bx, by] = w.uni.at('butt');
    if (id === 'milk') {
      w.snd('slurp');
      w.uni.openMouth(0.6, 1);
      w.uni.setMood('proud', 2);
      w.fx.burst(mx, my, 6, { kind: 'drop', color: '#fff', size: 9, g: 300, life: 0.8 }, 120);
      w.later(1.4, () => { w.snd('fart_squeak', { pitch: 0.75, vol: 0.6 }); w.fx.puff(bx, by, 90, -20, '#f2ecff', 'rgba(100,80,160,0.45)', 30, 1.6); w.uni.setMood('surprised', 0.8); });
      w.later(2.3, () => w.snd('giggle', { vol: 0.6 }));
    } else if (id === 'teddy') {
      w.snd('squeak');
      w.uni.setMood('love', 2.5);
      for (let i = 0; i < 6; i++) w.fx.add({ kind: 'heart', x: mx + w.rng.range(-80, 60), y: my - 60, vy: w.rng.range(-110, -50), size: w.rng.range(11, 22), color: '#ff6fae', life: 2 });
    } else if (id === 'blanket') {
      w.snd('whoosh', { pitch: 0.6 });
      w.uni.setMood('proud', 2);
      w.uni.squash(2);
      w.fx.sparkles(w.uni.x + 30, w.uni.y - 120, 12, 200);
      w.later(0.5, () => w.snd('hum'));
    } else if (id === 'moon') {
      w.snd('twinkle');
      w.snd('yawn', { delay: 0.6 });
      const { W, H } = w.view;
      for (let i = 0; i < 18; i++) w.fx.sparkles(w.rng.range(0, W), w.rng.range(0, H * 0.5), 1, 40, '#fff6c0');
    }
    this.phaseT = Math.min(this.phaseT, 20);
  }

  sleepTouch(z) {
    const w = this.w;
    const [hx, hy] = w.uni.at('head');
    const [bx, by] = w.uni.at('butt');
    w.uni.squash(0.7);
    w.uni.earWiggle = 0.6;
    if (z === 'butt' || z === 'tummy') {
      w.snd('fart_squeak', { pitch: w.rng.range(0.6, 0.9), vol: 0.4 });
      w.fx.puff(bx, by, w.rng.range(40, 110), w.rng.range(-40, 0), '#d9c8ff', 'rgba(80,60,140,0.45)', 24, 1.6);
    } else {
      w.snd(w.rng.pick(['snore', 'hum', 'snore']), { vol: 0.55 });
      w.addBubble(hx - 40, hy - 70, { content: w.rng.pick(['star', 'heart', 'butterfly', null]), r: w.rng.range(30, 46), vy: -50, vx: -30 });
    }
  }

  nightStar(x, y) {
    const w = this.w;
    const low = y > w.view.ground - 70;
    if (low) {
      this.fireflies.push({ x, y, p: w.rng.range(0, 6) });
      if (this.fireflies.length > 8) this.fireflies.shift();
    } else if (this.stars.length < 14) {
      this.stars.push({ x, y, r: w.rng.range(11, 20), born: w.time });
    } else {
      // the sky is full: now touches only make the old ones blink
      this.stars[w.rng.int(this.stars.length)].born = w.time - 0.15;
    }
    w.snd('chime', { note: Math.floor(clamp(1 - y / w.view.H, 0, 0.99) * 8), vol: 0.45 });
    w.fx.sparkles(x, y, 3, 70, '#fff6c0');
  }

  // ------------------------------------------------------------ touch
  tap(x, y) {
    if (this.waiting()) {
      const [px, py] = this.presentPos();
      if (Math.hypot(x - px, y - py) < 62) {
        // not yet! it grumbles, and the colours so far light up
        this.poke = 1;
        this.stripeHit.fill(1);
        this.w.snd('squeak', { pitch: 0.8 });
        this.w.snd('rainbow', { note: Math.round(this.rb * 6), delay: 0.12 });
        this.w.fx.sparkles(px, py, 8, 200);
        this.w.stats.sig++;
        return true;
      }
    }
    const g = this.gift;
    if (g && g.t > 0.9 && Math.hypot(x - g.x, y - g.y) < g.r + 40) return this.openGift();
    if (this.reveal && this.reveal.t > 0.4 && Math.hypot(x - this.reveal.x, y - this.reveal.y) < 150) {
      this.w.fx.sparkles(x, y, 10, 320);
      this.w.snd('chime', { note: this.w.rng.int(8) });
      this.reveal.t = Math.max(this.reveal.t, 2.0);
      return true;
    }
    return false;
  }

  stripeAt(x, y) {
    const { cx, cy, R, bw } = this.geom();
    if (y > cy - 20) return -1;
    const d = Math.hypot(x - cx, y - cy);
    const inner = R - bw * 6;
    if (d > R + 18 || d < inner - 18) return -1;
    return clamp(Math.floor((R - d) / bw), 0, 5);
  }

  playStripe(i, x, y) {
    this.stripeHit[i] = 1;
    this.w.snd('rainbow', { note: 5 - i });
    this.w.fx.sparkles(x, y, 6, 200, RAINBOW[i]);
    this.w.fx.add({ kind: 'note', x, y: y - 20, vy: -120, drag: 1, size: 22, color: '#fff', life: 1 });
  }

  // ------------------------------------------------------------ clock
  update(dt) {
    const w = this.w;
    this.rbShown = approach(this.rbShown, this.rb, 3, dt);
    this.pulse = Math.max(0, this.pulse - dt * 0.35);
    // the sky follows the sun in her hand, and springs back when she lets go
    let held = false;
    for (const p of w.pointers.values()) if (p.sun && w.props.includes(p.sun)) held = true;
    if (!held || this.phase !== 'day') this.handTo = 0;
    this.hand = approach(this.hand, this.handTo, 6, dt);
    if (!this.asleepByHer && this.hand > 0.75) {
      this.asleepByHer = true;
      w.snd('yawn', { pitch: 1.3 });
      w.snd('twinkle', { delay: 0.3 });
      w.later(0.9, () => { if (this.asleepByHer) w.snd('snore'); });
      w.uni.setMood('sleep', 30);
      for (const f of w.friends) f.react('sleep', 30);
      w.stats.sig++;
    } else if (this.asleepByHer && this.hand < 0.4) {
      this.asleepByHer = false;
      w.snd('neigh', { pitch: w.uni.pitch() });
      w.snd('giggle', { delay: 0.5 });
      w.uni.setMood('surprised', 0.8);
      w.uni.jump(330);
      w.friendsReact('laugh', 1.4);
      w.stats.sig++;
    }
    this.poke = Math.max(0, (this.poke || 0) - dt * 2);
    for (let i = 0; i < 6; i++) this.stripeHit[i] = Math.max(0, this.stripeHit[i] - dt * 1.7);
    if (this.rb >= 0.999 && !this.gift && !this.reveal && !w.introBubble.on && this.phase !== 'night' && this.phase !== 'bed' && w.time - this.lastGift >= GIFT_GAP && !w.travel) {
      this.rb = 1;
      this.complete();
    }
    if (this.gift) {
      const busy = w.uni.state === 'windup' || w.uni.state === 'fly';
      if (busy && this.gift.t === 0 && (this.gift.waited = (this.gift.waited || 0) + dt) < 7) {
        // not yet: nothing gets in front of the best joke
      } else this.gift.t += dt;
      if (Math.floor((this.gift.t - dt) / 1.6) !== Math.floor(this.gift.t / 1.6) && this.gift.t > 1) w.snd('twinkle', { vol: 0.5 });
      // never leave her waiting: it opens itself in the end
      if (this.gift.t > 11) this.openGift();
    }
    if (this.reveal) {
      const v = this.reveal;
      v.t += dt;
      if (v.t > 2.2 && !v.from) v.from = [v.x, v.y];
      if (v.t > 2.85) {
        this.applyReveal();
        this.reveal = null;
      }
    }
    if (this.party) {
      this.party.t += dt;
      if (this.party.t > this.party.dur) this.party = null;
    }
    this.partyK = approach(this.partyK, this.party?.id === 'disco' ? 1 : 0, 3, dt);

    // the day only passes while somebody is playing
    if (!w.introBubble.on && w.time - this.lastTouch < 25 && this.phase === 'day') this.active += dt;
    this.phaseT += dt;
    if (this.phase === 'day' && this.active >= w.settings.minutes * 60 && !w.travel && !this.gift && !this.reveal) this.setPhase('sunset');
    else if (this.phase === 'sunset' && this.phaseT > 75 && !w.travel && w.uni.state !== 'fly' && w.uni.state !== 'windup' && (w.uni.state === 'idle' || this.phaseT > 90)) {
      // wait for a quiet moment, but not for ever: a busy child must still get a bedtime
      this.setPhase('bed');
    }
    else if (this.phase === 'bed') {
      const left = BED_ITEMS.filter((i) => !this.done[i]);
      if (!left.length) {
        this.doneT = (this.doneT || 0) + dt;
        if (this.doneT > (w.filming ? 0.8 : 3) && !w.travel) { this.doneT = 0; this.setPhase('night'); }
      } else if (this.phaseT > 34 && !w.travel) {
        // nobody is putting her to bed, so she does it herself, one thing at a time
        this.bedTap(left[0]);
        this.phaseT = 29;
      }
    }
    if (this.phase === 'sunset' && Math.floor((this.phaseT - dt) / 19) !== Math.floor(this.phaseT / 19)) {
      w.snd('yawn', { pitch: w.uni.pitch() });
      w.uni.openMouth(0.9, 1.4);
      w.uni.setMood('sleep', 1.4);
    }
    const target = { day: 0, sunset: 0.5, bed: this.done.moon ? 0.93 : 0.72, night: 1 }[this.phase];
    // the film has seconds for what takes minutes
    const rate = w.filming ? (this.phase === 'sunset' ? 0.17 : 0.16) : this.phase === 'sunset' ? 0.018 : 0.09;
    this.dusk = this.dusk + clamp(target - this.dusk, -dt * 0.12, dt * rate);
    const u = w.uni;
    if (this.phase === 'night') {
      u.lying = approach(u.lying, 1, 1.4, dt);
      if (u.state !== 'travel') { u.state = 'sleep'; }
      u.mood = 'sleep';
      u.moodT = 1;
      if (Math.floor((this.phaseT - dt) / 7) !== Math.floor(this.phaseT / 7) && this.phaseT < 90) w.snd('snore', { vol: 0.5 });
      if (Math.floor((this.phaseT - dt) / 2.4) !== Math.floor(this.phaseT / 2.4)) {
        const [x, y] = u.at('nose');
        w.fx.add({ kind: 'heart', x: x - 20, y: y - 50, vx: -14, vy: -34, size: 12, grow: 6, color: '#c9b4ff', life: 3 });
      }
      // gone quiet for good: stop the clock noises altogether
      if (w.time - this.lastTouch > 120) w.audio.music(null);
    }
  }

  // ------------------------------------------------------------ paint
  drawRainbow(ctx, t) {
    const { cx, cy, R, bw } = this.geom();
    const night = smooth((this.light - 0.6) / 0.4);
    if (night > 0.95) return;
    ctx.save();
    ctx.globalAlpha = 1 - night;
    ctx.lineCap = 'butt';
    const from = this.start();
    const end = Math.PI + Math.PI * SPAN;
    const f = clamp(this.rbShown, 0, 1);
    const tip = from + (end - from) * f;
    for (let i = 0; i < 6; i++) {
      const r = R - bw * (i + 0.5);
      const hit = this.stripeHit[i];
      const col = RAINBOW[[0, 1, 2, 3, 4, 6][i]];
      // the ghost of the way still to go
      ctx.beginPath();
      ctx.arc(cx, cy, r, from, end);
      ctx.strokeStyle = col;
      ctx.globalAlpha = (1 - night) * (0.2 + hit * 0.5);
      ctx.lineWidth = bw - 1.5;
      ctx.stroke();
      if (f > 0.005) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, from, tip);
        ctx.globalAlpha = (1 - night) * 0.96;
        ctx.lineWidth = bw + 0.6 + hit * 9 + this.pulse * 6 * Math.sin(t * 10 - i);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = (1 - night) * 0.6;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 15]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R + 7, from, end);
    ctx.stroke();
    ctx.setLineDash([]);
    if (f > 0.005 && f < 0.999) {
      // a bright twinkle leads the way
      ctx.globalAlpha = (1 - night) * (0.8 + 0.2 * Math.sin(t * 7));
      for (let i = 0; i < 3; i++) {
        const rr = R - bw * (1 + i * 2);
        star(ctx, cx + Math.cos(tip) * rr, cy + Math.sin(tip) * rr, bw * (0.8 + 0.25 * Math.sin(t * 9 + i * 2)), 4, 0.34);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
    }
    // it rises out of a little cloud, so it never just hangs in mid-air
    const mr = R - bw * 3;
    const bx = cx + Math.cos(from) * mr, by = cy + Math.sin(from) * mr;
    ctx.globalAlpha = 1 - night;
    const puffs = [[-2.3, 0.7, 1.7], [-0.7, -0.1, 2.3], [1.3, 0.2, 2.0], [2.6, 0.9, 1.4], [0.1, 1.1, 2.2]];
    ctx.fillStyle = 'rgba(140,110,190,0.55)';
    for (const [x, y, r] of puffs) { circle(ctx, bx + x * bw, by + y * bw, r * bw + 3); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    for (const [x, y, r] of puffs) { circle(ctx, bx + x * bw, by + y * bw, r * bw); ctx.fill(); }
    ctx.restore();
  }

  // the sleeping present at the end of the arch, waking as the colours get near
  drawWaiting(ctx, t) {
    if (!this.waiting() || this.light > 0.6) return;
    const [x, y] = this.presentPos();
    const k = clamp(this.rbShown, 0, 1);
    const wake = smooth((k - 0.55) / 0.4);
    const poke = this.poke || 0;
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 1.8) * 4);
    ctx.rotate(Math.sin(t * (3 + wake * 9)) * (0.03 + wake * 0.09 + poke * 0.25));
    const s = 0.46 + k * 0.08 + poke * 0.1;
    ctx.scale(s, s);
    const gl = ctx.createRadialGradient(0, 0, 30, 0, 0, 130);
    gl.addColorStop(0, `rgba(255,250,200,${0.45 + wake * 0.5})`);
    gl.addColorStop(1, 'rgba(255,250,200,0)');
    ctx.fillStyle = gl;
    circle(ctx, 0, 0, 130);
    ctx.fill();
    drawPresent(ctx, t, 100, wake < 0.35 && poke < 0.1);
    ctx.drawImage(bubbleSprite(), -88, -88, 176, 176);
    ctx.restore();
  }

  drawBehind() {}

  drawFront(ctx, t) {
    const w = this.w;
    const u = w.uni;
    if (w.travel) return;
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.scale(u.scale, u.scale);
    const l = u.lying;
    if (this.done.blanket) {
      const b = Math.sin(t * 2.2) * 3;
      const top = -156 + l * 40 - b; // over her back
      const hem = 8 + l * 16;
      const shape = () => {
        ctx.beginPath();
        ctx.moveTo(-58 + l * 20, -102 + l * 34);
        // up over the shoulder, along the back, down the rump
        ctx.bezierCurveTo(-30, top - 2, 16, top + 6, 48, top + 10);
        ctx.bezierCurveTo(84, top - 4, 150, top + 2, 162, top + 66);
        ctx.quadraticCurveTo(178, hem - 22, 176, hem);
        // a wavy hem resting on the ground
        ctx.quadraticCurveTo(150, hem + 20, 122, hem);
        ctx.quadraticCurveTo(92, hem - 16, 62, hem + 4);
        ctx.quadraticCurveTo(32, hem + 22, 2, hem + 2);
        ctx.quadraticCurveTo(-30, hem - 14, -68, hem + 6);
        ctx.quadraticCurveTo(-74, -50 + l * 20, -58 + l * 20, -102 + l * 34);
        ctx.closePath();
      };
      shape();
      ctx.fillStyle = lin(ctx, 0, top, 0, hem, '#a9b6ff', '#6a5fd0');
      ctx.fill();
      ctx.save();
      shape();
      ctx.clip();
      // folds and a scatter of stars
      ctx.strokeStyle = 'rgba(60,40,140,0.28)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(24, top + 34); ctx.quadraticCurveTo(52, top + 90, 36, hem);
      ctx.moveTo(112, top + 30); ctx.quadraticCurveTo(100, top + 92, 132, hem);
      ctx.moveTo(-28, top + 52); ctx.quadraticCurveTo(-8, top + 100, -30, hem);
      ctx.stroke();
      for (const [x, y, r] of [[-34, -52, 10], [8, -92, 9], [62, -42, 12], [86, -104, 9], [146, -54, 10], [30, -8, 8], [112, -12, 9], [-44, -6, 8]]) {
        star(ctx, x, y + l * 24, r, 5, 0.5, -Math.PI / 2 + x);
        ctx.fillStyle = '#ffe98a';
        ctx.fill();
      }
      ctx.restore();
      shape();
      fillStroke(ctx, null, 5, '#3b2a72');
      // turned-down edge
      ctx.beginPath();
      ctx.moveTo(-58 + l * 20, -102 + l * 34);
      ctx.bezierCurveTo(-30, top - 2, 16, top + 6, 48, top + 10);
      ctx.bezierCurveTo(78, top - 2, 128, top, 150, top + 32);
      ctx.strokeStyle = '#3b2a72';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 12;
      ctx.stroke();
      // two little hooves poking out
      for (const x of [-42, 6]) {
        ellipse(ctx, x, hem + 8, 24, 13, x < 0 ? 0.12 : -0.08);
        fillStroke(ctx, '#ff9fd2', 4.5, '#6d4591');
        ellipse(ctx, x - 6, hem + 3, 7, 4, -0.3);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fill();
      }
    }
    ctx.restore();
    // teddy is cuddled in under her chin
    if (this.done.teddy) drawTeddy(ctx, u.x - 190 * u.scale, u.y + (16 + l * 10) * u.scale, 0.95 * u.scale, this.phase === 'night', t);
  }

  drawDark(ctx, t, layer) {
    const w = this.w;
    const { W, H } = w.view;
    const dark = this.light;
    const d = smooth((dark - 0.3) / 0.7);
    if (d <= 0.001) return;
    const night = smooth((dark - 0.5) / 0.45);
    const alpha = layer === 'world' ? 0.36 : 0.19;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    // warm in the evening, deep blue once it is night
    ctx.fillStyle = `rgba(${Math.round(150 - 130 * night)},${Math.round(50 - 40 * night)},${Math.round(90 + 26 * night)},${d * (alpha - 0.06 * (1 - night) + (layer === 'world' ? 0.1 * night : 0))})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.restore();
    if (layer === 'world' || this.phase !== 'night' && this.phase !== 'bed') return;
    ctx.save();
    for (const s of this.stars) {
      const k = backOut(clamp((w.time - s.born) * 2.5, 0, 1));
      const tw = 0.85 + 0.15 * Math.sin(t * 3 + s.x);
      ctx.globalAlpha = tw;
      star(ctx, s.x, s.y, s.r * k, 5, 0.48);
      ctx.fillStyle = '#fff3a8';
      ctx.fill();
    }
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#fff3a8';
    ctx.lineWidth = 2;
    for (let i = 1; i < this.stars.length; i++) {
      const a = this.stars[i - 1], b = this.stars[i];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 260) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    for (const f of this.fireflies) {
      const x = f.x + Math.sin(t * 0.8 + f.p) * 30, y = f.y - 30 + Math.cos(t * 1.1 + f.p) * 22;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 22);
      const a = 0.6 + 0.4 * Math.sin(t * 3 + f.p * 3);
      gr.addColorStop(0, `rgba(255,250,150,${a})`);
      gr.addColorStop(1, 'rgba(255,220,80,0)');
      ctx.fillStyle = gr;
      circle(ctx, x, y, 22);
      ctx.fill();
    }
    // a warm night-light over the sleepers
    const u = w.uni;
    const gr = ctx.createRadialGradient(u.x - 20, u.y - 100, 20, u.x - 20, u.y - 100, 420);
    gr.addColorStop(0, `rgba(255,170,90,${0.34 * d})`);
    gr.addColorStop(0.5, `rgba(255,140,110,${0.13 * d})`);
    gr.addColorStop(1, 'rgba(255,120,120,0)');
    ctx.fillStyle = gr;
    circle(ctx, u.x - 20, u.y - 100, 420);
    ctx.fill();
    ctx.restore();
  }

  drawItem(ctx, item, t) {
    const w = this.w;
    if (item.kind === 'foods') w.drawFoodIcon(ctx, item.id, 1.5);
    else if (item.kind === 'friends') {
      const a = FRIENDS[item.id];
      const s = 170 / Math.max(a.w, a.h);
      ctx.save();
      ctx.scale(s, s);
      ctx.translate(0, a.h / 2);
      a.draw(ctx, { t, blink: 0, mood: 'laugh', mouth: 0.6, trick: (t * 0.8) % 1, fart: 0, lookX: 0, lookY: 0 });
      ctx.restore();
    } else if (item.kind === 'hats') {
      ctx.save();
      ctx.scale(1.25, 1.25);
      ctx.translate(item.id === 'starglasses' ? 5 : 0, item.id === 'starglasses' ? -75 : 34);
      HATS[item.id].draw(ctx, t);
      ctx.restore();
    } else if (item.kind === 'places') {
      circle(ctx, 0, 0, 96);
      fillStroke(ctx, '#fff', 6, INK);
      paintPlaceIcon(ctx, item.id, 88);
    }
  }

  drawReveal(ctx, t) {
    const g = this.gift;
    if (g) {
      const k = clamp(g.t / 1.3, 0, 1);
      // it wakes, lifts off the end of the rainbow and floats to the middle
      const e = 1 - Math.pow(1 - k, 2);
      const x = g.fromX + (g.x - g.fromX) * e;
      const y = g.fromY + (g.y - g.fromY) * e - Math.sin(k * Math.PI) * 60 + Math.sin(g.t * 2) * 10 * k;
      ctx.save();
      ctx.translate(x, y);
      const grow = 0.45 + 0.55 * e;
      ctx.scale(grow, grow);
      rays(ctx, t, g.r * 2.1, 0.35 * k);
      const pulse = 1 + Math.sin(g.t * 5) * 0.045;
      ctx.scale(pulse, pulse);
      drawPresent(ctx, t, g.r);
      ctx.drawImage(bubbleSprite(), -g.r * 1.13, -g.r * 1.13, g.r * 2.26, g.r * 2.26);
      ctx.restore();
    }
    const v = this.reveal;
    if (v) {
      let x = v.x, y = v.y, s = backOut(clamp(v.t * 2.2, 0, 1)) * 1.55;
      if (v.from) {
        const k = easeInOut((v.t - 2.2) / 0.65);
        const [dx, dy] = this.dest(v.item);
        x = v.from[0] + (dx - v.from[0]) * k;
        y = v.from[1] + (dy - v.from[1]) * k - Math.sin(k * Math.PI) * 100;
        s = 1.55 - k * 1.05;
      }
      ctx.save();
      ctx.translate(x, y);
      if (!v.from) {
        rays(ctx, t, 330, 0.6);
        const glow = ctx.createRadialGradient(0, 0, 40, 0, 0, 190);
        glow.addColorStop(0, 'rgba(255,255,255,0.95)');
        glow.addColorStop(0.65, 'rgba(255,240,200,0.75)');
        glow.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = glow;
        circle(ctx, 0, 0, 190);
        ctx.fill();
      }
      ctx.scale(s, s);
      ctx.rotate(Math.sin(v.t * 6) * 0.06);
      this.drawItem(ctx, v.item, t);
      ctx.restore();
    }
  }
}

function rays(ctx, t, r, alpha) {
  ctx.save();
  ctx.rotate(t * 0.5);
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  g.addColorStop(0, `rgba(255,255,220,${alpha * 1.6})`);
  g.addColorStop(1, 'rgba(255,250,200,0)');
  ctx.fillStyle = g;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, (i / 12) * TAU, ((i + 0.5) / 12) * TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawPresent(ctx, t, R, asleep = false) {
  const s = R / 100;
  ctx.save();
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 3) * 0.07);
  roundRect(ctx, -48, -18, 96, 70, 10);
  fillStroke(ctx, lin(ctx, -48, 0, 48, 0, '#ff8fc7', '#e0529d'), 5);
  roundRect(ctx, -56, -38, 112, 26, 8);
  fillStroke(ctx, lin(ctx, -56, 0, 56, 0, '#ffa9d4', '#f066ac'), 5);
  ctx.fillStyle = '#ffe14d';
  ctx.fillRect(-11, -36, 22, 86);
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -38);
    ctx.bezierCurveTo(sd * 16, -74, sd * 58, -66, sd * 40, -44);
    ctx.quadraticCurveTo(sd * 24, -34, 0, -38);
    fillStroke(ctx, '#ffe14d', 4.5);
  }
  circle(ctx, 0, -40, 10);
  fillStroke(ctx, '#ffc933', 4.5);
  eye(ctx, -24, 14, 9, { mood: asleep ? 'sleep' : 'happy' });
  eye(ctx, 24, 14, 9, { mood: asleep ? 'sleep' : 'happy' });
  mouth(ctx, 0, 30, 11, { open: asleep ? 0 : 0.5 + 0.3 * Math.sin(t * 5) });
  ctx.restore();
}

export function drawTeddy(ctx, x, y, s, asleep, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 0, 0, 56, 12);
  const fur = '#d99a63', light = '#ffd9ac';
  const blob = (bx, by, rx, ry, c) => { ellipse(ctx, bx, by, rx, ry); fillStroke(ctx, c, 4.5); };
  blob(-32, -12, 19, 14, fur); blob(32, -12, 19, 14, fur);
  blob(0, -40, 34, 38, fur);
  blob(0, -34, 20, 23, light);
  blob(-36, -48, 12, 20, fur); blob(36, -48, 12, 20, fur);
  blob(-27, -116, 14, 14, fur); blob(27, -116, 14, 14, fur);
  blob(0, -90, 36, 32, fur);
  blob(0, -80, 18, 14, light);
  eye(ctx, -13, -96, 6, { mood: asleep ? 'sleep' : 'happy' });
  eye(ctx, 13, -96, 6, { mood: asleep ? 'sleep' : 'happy' });
  ellipse(ctx, 0, -85, 6, 4.5);
  ctx.fillStyle = INK;
  ctx.fill();
  mouth(ctx, 0, -77, 7, {});
  ctx.restore();
}
