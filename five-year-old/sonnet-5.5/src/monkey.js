// Random taps and drags against a private copy of the game, with no sound, as
// fast as the machine will go.
//
// What counts as a reaction is deliberately strict. Every touch draws a ripple
// and most play a blip, so neither counts: something else has to move, appear,
// change or make a noise of its own.

import { World } from './game/world.js';
import { Rng } from './util.js';

const DT = 1 / 30;
const LIMITS = { travelling: 6, fly: 9, windup: 2, toot: 4, chew: 3, full: 6, carried: 32, drift: 3, roll: 4 };

export function monkey(seed, seconds, { view, freshSave, settings }) {
  const audio = {
    n: 0,
    play(name) { if (name !== 'tap') this.n++; return 0; },
    music() {}, duck() {}, setEnergy() {},
  };
  const hand = new Rng((seed >>> 0) ^ 0xa5a5a5a5);
  const world = new World({ audio, rng: new Rng(seed), settings: { ...settings }, save: freshSave(), persist: () => {} });
  world.resize({ ...view });
  // paint now and then, small, so that a drawing crash is caught too
  let ctx = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = Math.max(1, Math.round((400 * view.H) / view.W));
    ctx = c.getContext('2d');
    world.pixelRatio = c.width / (view.W * view.s);
    world.backDirty = true;
  }

  let actions = 0, reactions = 0, longestQuiet = 0, quietFrom = null, stuck = false;
  let lastSig = 0, lastSigAt = 0, nightFor = 0;
  let nextAct = 0.3, pauseUntil = 0, nextPause = 25, nextBed = 240, nextId = 1;
  const fingers = [];
  const state = { key: '', t: 0 };

  const fail = (why) => {
    if (!stuck) console.warn(`monkey: stuck (${why}) at ${world.time.toFixed(1)}s of play`);
    stuck = true;
  };

  // everything a touch could change, apart from its own ripple and blip
  const look = () => {
    const u = world.uni, st = world.story;
    let friends = 0, props = 0, held = 0;
    for (const f of world.friends) friends += f.sqv + f.hopv + f.trick;
    for (const q of world.props) props += q.hit;
    for (const f of world.flowers) props += f.spinv;
    for (const p of world.pointers.values()) if (p.food) held++;
    return [
      audio.n, world.fx.added, world.stats.sig, world.bubbles.length, world.flowers.length, world.flying.length,
      st.stars.length, st.fireflies.length, Object.keys(world.ui.pressed).join(), u.sq + u.sqv + u.hopv,
      st.poke, st.stripeHit.join(), friends, props, held,
    ].join('|');
  };

  const act = () => {
    const { W, H } = world.view;
    let x = hand.range(0, W), y = hand.range(0, H);
    // some of the time, go for something in particular, as a child would
    const r = hand.next();
    const ui = world.ui;
    if (r < 0.17 && ui.food.length) { const b = hand.pick(ui.food); x = b.x; y = b.y; }
    else if (r < 0.27) { [x, y] = world.uni.at(hand.pick(['butt', 'tummy', 'nose', 'head', 'horn', 'feet'])); }
    else if (r < 0.30 && ui.places.length) { const b = hand.pick(ui.places); x = b.x; y = b.y; }
    else if (r < 0.34 && world.story.gift) { x = world.story.gift.x; y = world.story.gift.y; }
    else if (r < 0.42 && world.friends.length) { [x, y] = hand.pick(world.friends).centre(); }
    const kind = hand.next();
    const id = nextId++;
    const before = look();
    world.down(id, x, y);
    actions++;
    if (look() !== before) {
      reactions++;
      quietFrom = null;
    } else if (quietFrom === null) quietFrom = world.time;
    const dur = kind < 0.68 ? DT : kind < 0.9 ? hand.range(0.2, 1.4) : hand.range(1, 4);
    const drag = kind >= 0.68 && kind < 0.9;
    fingers.push({ id, x, y, vx: drag ? hand.range(-700, 700) : hand.range(-6, 6), vy: drag ? hand.range(-500, 500) : hand.range(-6, 6), t: dur });
  };

  try {
    const steps = Math.ceil(seconds / DT);
    for (let i = 0; i < steps; i++) {
      const t = world.time;
      if (t >= nextPause) {
        pauseUntil = t + hand.range(4, 11);
        nextPause = pauseUntil + hand.range(40, 90);
      }
      if (t >= pauseUntil && t >= nextAct && fingers.length < 6) {
        const burst = hand.next() < 0.06 ? 4 : hand.next() < 0.18 ? 2 : 1;
        for (let k = 0; k < burst; k++) act();
        nextAct = t + hand.range(0.08, 0.55);
      }
      for (let k = fingers.length - 1; k >= 0; k--) {
        const f = fingers[k];
        f.t -= DT;
        f.x = Math.max(0, Math.min(world.view.W, f.x + f.vx * DT));
        f.y = Math.max(0, Math.min(world.view.H, f.y + f.vy * DT));
        world.move(f.id, f.x, f.y);
        if (f.t <= 0) { world.up(f.id); fingers.splice(k, 1); }
      }
      world.update(DT);
      if (ctx && i % 300 === 0) {
        ctx.setTransform(400 / world.view.W, 0, 0, 400 / world.view.W, 0, 0);
        ctx.clearRect(0, 0, world.view.W, world.view.H);
        world.draw(ctx);
      }

      if (quietFrom !== null) longestQuiet = Math.max(longestQuiet, world.time - quietFrom);

      // ---- what grown-ups do: call bedtime at any moment, and bring a new day
      if (t >= nextBed && !world.introBubble.on) {
        nextBed = t + hand.range(500, 900);
        if (world.story.phase === 'day') world.story.setPhase('bed');
      }
      nightFor = world.story.phase === 'night' ? nightFor + DT : 0;
      if (nightFor > 150) {
        nightFor = 0;
        for (const f of fingers.splice(0)) world.up(f.id);
        world.newMorning();
        lastSigAt = world.time;
      }

      // ---- watchdogs: anything that should finish, finishes
      const u = world.uni;
      const key = world.travel ? 'travelling' : u.state;
      if (key === state.key) state.t += DT;
      else { state.key = key; state.t = 0; }
      if (LIMITS[key] && state.t > LIMITS[key]) fail('unicorn ' + key);
      if (world.story.gift && world.story.gift.t > 14) fail('present never opened');
      if (world.story.reveal && world.story.reveal.t > 5) fail('reveal never ended');
      if (!Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.scale)) fail('bad position');
      for (const f of world.friends) if (f.flight && f.flight.t > 5) fail('a friend never landed');
      if (world.flying.length > 8) fail('snacks piling up');
      // ---- and something worth noticing keeps happening while she plays
      if (world.stats.sig !== lastSig) { lastSig = world.stats.sig; lastSigAt = world.time; }
      else if (t < pauseUntil) lastSigAt = world.time;
      else if (world.time - lastSigAt > 25) { fail('nothing happened for 25s'); lastSigAt = world.time; }
    }
  } catch (err) {
    console.error('monkey found an error', err);
    fail('exception');
  }

  return { actions, reactions, longestQuiet: Math.round(longestQuiet * 1000) / 1000, stuck };
}
