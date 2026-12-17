// window.__kid.monkey(seed, seconds): a tireless toddler. Plays the real game, through the
// same finger functions as a real touch, as fast as the machine can simulate it. Nothing is
// drawn or heard meanwhile.
//
// What counts as a reaction: while a finger is being handled (put down, moved, held, lifted)
// the game starts a sound, makes or pops a bubble, or starts a scripted performance. The faint
// ring drawn under every finger does not count, and neither does anything the game does by
// itself. Each touch counts at most once, so reactions can never exceed actions.
import { Rng, clamp } from './core/util.js';

export function installMonkey(game) {
  window.__kid = {
    monkey(seed = 1, seconds = 60) {
      const G = game, R = new Rng(seed * 2654435761 + 7), keep = { rng: G.rng, off: G.sound.off }; G.upAll(); G.rng = new Rng(seed + 99); G.fast = true; G.sound.off = true; G.hideHint(); G.errors.length = 0;
      const undo = [], count = (o, k) => { const f = o[k], own = Object.prototype.hasOwnProperty.call(o, k); o[k] = function (...a) { if (!(k === 'play' && a[0] === 'tap')) G.effects++; return f.apply(this, a); }; undo.push(() => { if (own) o[k] = f; else delete o[k]; }); };
      for (const k of ['play', 'toot', 'note']) count(G.sound, k); for (const k of ['add', 'pop']) count(G.bubbles, k); count(G.scripts, 'run');
      const t0 = G.time, dt = 1 / 30, fingers = [], ignored = {}; let id = 1000, actions = 0, reactions = 0, lastGood = G.time, longest = 0, next = 0, errors = 0, firstError = null, sameFor = 0, longestPlace = 0, last = G.place, nights = 0; const visits = {};
      const nameOf = (q) => Object.keys(G.places).find((k) => G.places[k] === q);
      const good = (f) => { lastGood = G.time; if (!f.ok) { f.ok = true; reactions++; } };
      const hand = (f, fn) => { const e = G.effects; try { fn(); } catch (err) { errors++; firstError ||= String(err?.stack || err).slice(0, 600); console.error(err); } if (G.effects > e) good(f); };
      G.onEffect = (i) => { const f = fingers.find((q) => q.id === i); if (f) good(f); };
      const spot = () => { // mostly anywhere; often the thing that is right there, as a child would
        if (R.chance(.35)) { const l = []; for (const b of G.bubbles.list) if (b.tap) l.push(b.pos); for (const t of G.things()) if (!t.on || t.on()) l.push(t.zones ? t.zones()[0].p : typeof t.pos === 'function' ? t.pos() : t.pos); if (l.length) { const q = G.project(R.pick(l)); return [clamp(q.x + R.range(-40, 40), 1, G.w - 1), clamp(q.y + R.range(-40, 40), 1, G.h - 1)]; } } return [R.next() * G.w, R.next() * G.h]; };
      const n = Math.round(seconds / dt); for (let i = 0; i < n; i++) {
        const now = i * dt; if (now >= next && fingers.length < 6) { next = now + R.range(.02, .42); const [x, y] = spot(), k = R.next(), f = { id: id++, x, y, end: now + (k < .62 ? R.range(.03, .16) : k < .88 ? R.range(.2, 1.4) : R.range(.5, 2.6)), vx: 0, vy: 0, drag: k >= .62 && k < .88, ok: false }; if (f.drag) { f.vx = R.range(-900, 900); f.vy = R.range(-700, 700); } actions++; fingers.push(f); hand(f, () => { const p = G.down(f.id, x, y); f.on = nameOf(G.place) + '/' + (G.travelling ? 'travel' : p?.thing?.name || (p?.over ? 'bubble' : 'background')); }); }
        for (let j = fingers.length - 1; j >= 0; j--) { const f = fingers[j]; if (f.drag) { f.vx += R.range(-260, 260); f.vy += R.range(-260, 260); f.x += f.vx * dt; f.y += f.vy * dt; if (f.x < 2 || f.x > G.w - 2) { f.vx *= -1; f.x = clamp(f.x, 2, G.w - 2); } if (f.y < 2 || f.y > G.h - 2) { f.vy *= -1; f.y = clamp(f.y, 2, G.h - 2); } hand(f, () => G.move(f.id, f.x, f.y)); } if (now >= f.end) { hand(f, () => G.up(f.id)); fingers.splice(j, 1); if (!f.ok) ignored[f.on] = (ignored[f.on] || 0) + 1; } }
        try { G.step(dt); if (i % 8 === 0) G.place.draw?.(); } catch (err) { errors++; firstError ||= String(err?.stack || err).slice(0, 600); if (errors < 5) console.error(err); } longest = Math.max(longest, G.time - lastGood);
        if (G.place !== last) { if (last === G.places.bed) nights++; last = G.place; sameFor = 0; const k = nameOf(last); visits[k] = (visits[k] || 0) + 1; } else { sameFor += dt; longestPlace = Math.max(longestPlace, sameFor); }
      }
      for (const f of fingers) hand(f, () => G.up(f.id)); G.onEffect = null; for (const u of undo) u(); errors += G.errors.length; firstError ||= G.errors[0]; G.fast = false; G.sound.off = keep.off; G.rng = keep.rng; G.idle = 0; for (const u of G.actors) for (const l of u.locks) l.init = false;
      const round = (v) => Math.round(v * 100) / 100; return { actions, reactions, longestQuiet: round(longest), stuck: errors > 0 || longest > 5 || longestPlace > 15 * 60, seconds: round(G.time - t0), ignored, visits, nights, longestInOnePlace: Math.round(longestPlace), errors, ...(firstError ? { firstError } : {}) };
    },
  };
}
