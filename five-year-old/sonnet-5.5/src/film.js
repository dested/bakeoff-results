// ?film=1 — the game plays itself for a minute, through the same touch calls a
// finger uses. A gloved hand shows where it is touching.

import { drawHand } from './game/ui.js';
import { clamp, easeInOut } from './util.js';
import { GIFTS } from './game/data.js';

export class Film {
  constructor(world) {
    this.w = world;
    world.filming = true;
    const s = world.save;
    // a few days into owning the game, so there is plenty to show
    s.places = ['meadow', 'sea', 'sky', 'moon', 'candy'];
    s.foods = ['strawberry', 'beans', 'apple', 'cupcake', 'blueberry', 'chili'];
    s.friends = ['frog', 'duck', 'pig', 'octopus', 'fish', 'whale', 'crab', 'sheep', 'alien', 'mooncat', 'bear', 'penguin'];
    s.hats = ['crown', 'wizard'];
    s.gifts = GIFTS.findIndex((g) => g.id === 'babycorn');
    s.rb = 0.62;
    s.place = 'meadow';
    world.story.reset();
    world.buildPlace(false);
    world.ui.layout();

    this.t = 0;
    this.next = 0;
    this.hand = { x: world.view.W * 0.72, y: world.view.H + 160, press: 0, id: 900 };
    this.move = null;
    this.queue = [];
    this.script();
    this.queue.sort((a, b) => a.at - b.at);
  }

  // ---- targets, found at the moment of touching
  food(id) { return () => { const b = this.w.ui.food.find((f) => f.food === id || f.bed === id); return b ? [b.x, b.y] : null; }; }
  uni(part) { return () => this.w.uni.at(part); }
  place(id) { return () => this.w.ui.placePos(id); }
  friend(id) { return () => { const f = this.w.friends.find((q) => q.id === id); return f ? f.centre() : null; }; }
  prop(id) { return () => { const p = this.w.props.find((q) => q.id === id); return p ? [p.x, p.y + (p.cy || 0)] : null; }; }
  xy(fx, fy) { return () => [this.w.view.W * fx, this.w.view.H * fy]; }

  tap(at, target, lead = 0.55) {
    this.queue.push({ at: at - lead, run: () => this.go(target, lead, () => this.press(0.16)) });
  }

  drag(at, dur, path) {
    this.queue.push({
      at: at - 0.45,
      run: () => this.go(() => path(0, this.w.view), 0.45, () => {
        const h = this.hand;
        const [x, y] = path(0, this.w.view);
        h.x = x; h.y = y;
        this.w.down(++h.id, x, y);
        this.dragging = { t: 0, dur, path, id: h.id };
      }),
    });
  }

  do(at, fn) { this.queue.push({ at, run: fn }); }

  go(target, dur, then) {
    this.rest = null;
    this.move = { fx: this.hand.x, fy: this.hand.y, t: 0, dur, target, then };
  }

  press(hold) {
    const h = this.hand;
    this.lastPress = this.t;
    this.rest = [h.x + 75, h.y + 95];
    this.w.down(++h.id, h.x, h.y);
    this.holding = { id: h.id, t: hold };
  }

  script() {
    const w = this.w;
    // hello
    this.tap(1.4, () => [w.introBubble.x + 70, w.introBubble.y + 40], 0.9);
    this.tap(3.5, this.uni('butt'));
    this.tap(4.7, this.uni('nose'));
    // feed her
    this.tap(6.2, this.food('strawberry'));
    // paint a rainbow loop down on the left
    this.drag(9.6, 0.9, (k, v) => [v.W * (0.34 - 0.2 * k + 0.05 * Math.sin(k * Math.PI * 2)), v.H * (0.36 - 0.13 * Math.sin(k * Math.PI) - 0.05 * (1 - Math.cos(k * Math.PI * 2)))]);
    this.tap(11.0, this.food('beans'));
    // she lands, the present floats up
    this.tap(19.2, () => (w.story.gift ? [w.story.gift.x, w.story.gift.y] : null), 0.6);
    this.tap(22.4, this.friend('babycorn'), 0.45);
    // beans for the frog
    this.drag(23.2, 0.75, (k) => {
      const a = this.food('beans')(), b = this.friend('frog')();
      if (!a || !b) return [0, 0];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] + 40 - a[1]) * k - Math.sin(k * Math.PI) * 60];
    });
    [0, 1, 2, 3, 2].forEach((i, n) => this.tap(24.7 + n * 0.26, this.prop('shroom' + i), n ? 0.21 : 0.45));
    this.tap(26.5, this.uni('horn'), 0.45);
    this.tap(27.5, this.uni('butt'), 0.4);
    // under the sea
    this.tap(28.4, this.place('sea'), 0.45);
    this.tap(31.0, this.prop('jelly0'), 0.45);
    this.tap(31.35, this.prop('jelly2'), 0.25);
    this.tap(31.9, this.food('blueberry'), 0.4);
    this.drag(34.7, 1.0, (k, v) => [v.W * (0.62 + 0.17 * k), v.H * (0.52 - 0.31 * k + Math.sin(k * 9) * 0.06)]);
    this.tap(36.5, this.friend('whale'), 0.45);
    // the moon
    this.tap(37.6, this.place('moon'), 0.4);
    this.tap(40.1, () => (w.ui.wardrobe ? [w.ui.wardrobe.x, w.ui.wardrobe.y] : null), 0.4);
    this.tap(40.8, this.food('chili'), 0.4);
    this.tap(45.0, this.prop('planetA'), 0.5);
    this.tap(45.7, this.prop('rocket'), 0.45);
    // home for the sunset, and so to bed
    this.tap(47.3, this.place('meadow'), 0.45);
    this.do(48.2, () => w.story.setPhase('sunset'));
    this.do(50.8, () => w.story.setPhase('bed'));
    this.tap(51.8, this.food('milk'), 0.45);
    this.tap(52.7, this.food('teddy'), 0.4);
    this.tap(53.6, this.food('blanket'), 0.4);
    this.tap(54.5, this.food('moon'), 0.4);
    this.tap(56.8, this.xy(0.37, 0.2), 0.6);
    this.tap(57.5, this.xy(0.47, 0.1), 0.4);
    this.tap(58.2, this.xy(0.58, 0.19), 0.4);
    this.do(58.8, () => { this.away = true; this.rest = null; });
  }

  update(dt) {
    this.t += dt;
    const h = this.hand;
    while (this.next < this.queue.length && this.queue[this.next].at <= this.t) this.queue[this.next++].run();
    if (this.move) {
      const m = this.move;
      m.t += dt;
      const k = easeInOut(clamp(m.t / m.dur, 0, 1));
      const to = m.target();
      if (to) {
        h.x = m.fx + (to[0] - m.fx) * k;
        h.y = m.fy + (to[1] - m.fy) * k - Math.sin(k * Math.PI) * 40;
      }
      if (m.t >= m.dur) {
        this.move = null;
        if (to) m.then();
      }
    }
    if (!this.move && !this.holding && !this.dragging && this.rest) {
      h.x += (this.rest[0] - h.x) * Math.min(1, dt * 5);
      h.y += (this.rest[1] - h.y) * Math.min(1, dt * 5);
    }
    if (this.holding) {
      this.holding.t -= dt;
      h.press = 1;
      if (this.holding.t <= 0) { this.w.up(this.holding.id); this.holding = null; }
    } else if (this.dragging) {
      const d = this.dragging;
      d.t += dt;
      const [x, y] = d.path(clamp(d.t / d.dur, 0, 1), this.w.view);
      h.x = x; h.y = y; h.press = 1;
      this.w.move(d.id, x, y);
      if (d.t >= d.dur) { this.w.up(d.id); this.dragging = null; }
    } else h.press = Math.max(0, h.press - dt * 6);
    if (this.away && !this.move) { h.y += 420 * dt; }
    // only show the hand when it is about to do something, never during a journey
    const next = this.queue[this.next];
    const busy = this.move || this.holding || this.dragging || (next && next.at - this.t < 0.3);
    const since = this.t - (this.lastPress ?? -9);
    const want = !this.w.travel && (busy || since < 0.45) ? 1 : 0;
    this.alpha = (this.alpha ?? 1) + (want - (this.alpha ?? 1)) * Math.min(1, dt * 9);
  }

  draw(ctx) {
    const h = this.hand;
    if (this.alpha < 0.02) return;
    ctx.save();
    ctx.globalAlpha = this.alpha ?? 1;
    ctx.translate(h.x + 3, h.y + 6);
    ctx.rotate(-0.42);
    const s = 0.9 - h.press * 0.1;
    ctx.scale(s, s);
    drawHand(ctx);
    ctx.restore();
  }
}
