// ?film=1 — the game plays itself: a party of four real network clients (one is us) goes out and fights.
import { BotBrain } from '../shared/botbrain.js';
import { audio } from './audio.js';
import { SKILLS } from '../shared/data/classes.js';
import { FilmDirector, FILM_T } from '../shared/filmdirector.js';

function companionSocket(name, cls, onBrain) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const brain = new BotBrain(send, { acceptParty: true, noRecall: true, targetZone: 'town', useReturn: false });
  ws.onopen = () => send({ t: 'hello', name, cls, film: 1 });
  ws.onmessage = (ev) => { try { brain.onMessage(JSON.parse(ev.data)); } catch (e) { console.error(e); } };
  brain.ws = ws;
  onBrain(brain);
  return brain;
}

export async function startFilm(game, ui, s3d, views) {
  const main = { name: 'Rowan', cls: 'warden' };
  const comps = [['Isolde', 'lampwright'], ['Wren', 'stalker'], ['Bram', 'lampwright']];
  const brains = [];
  // our own character, driven by a brain through our real connection
  const welcome = await game.connect({ name: main.name, cls: main.cls, film: 1 });
  const me = new BotBrain((m) => game.send(m), { noRecall: true, targetZone: 'town', useReturn: false });
  me.id = welcome.id;
  // replay the messages we already received to the brain
  me.onMessage({ t: 'welcome', id: welcome.id });
  if (game.char) me.onMessage(game.char);
  for (const z of Object.values(game.zones)) me.onMessage({ ...z, t: 'zone', tiles: z.tiles });
  if (game.zone) me.onMessage({ t: 'enter', zone: game.zone.id, x: game.me.x, y: game.me.y });
  game.autopilot = me;
  me.onCast = (id, tx, ty, ct) => {
    const v = views.views.get(game.me.id);
    const sk = SKILLS[id];
    const cd = sk ? sk.cd * (1 - ((game.char && game.char.stats.cdr) || 0) / 100) : 0;
    game.cds[id] = game.clock + cd; game.cdDur = game.cdDur || {}; game.cdDur[id] = cd || 1;
    if (v) game.playSkillVisual(v, id, tx, ty, Math.atan2(ty - me.y, tx - me.x), ct, true);
  };
  brains.push(me);
  for (const [n, c] of comps) companionSocket(n, c, (b) => brains.push(b));
  // two other "players" idling in the square, so the town feels inhabited
  const idlers = [];
  for (const [n, c] of [['Ysmay', 'stalker'], ['Corvin', 'warden'], ['Maudlin', 'lampwright']]) companionSocket(n, c, (b) => { b.opts.acceptParty = false; idlers.push(b); });
  const IDLE_SPOTS = [[31, 37.5], [40.5, 38], [33, 42.5]];
  const IDLE_LINES = [[2.2, 0, 'Anyone seen a Wickforged drop tonight?'], [4.0, 1, 'Only ash and crows out there.'], [33, 2, 'Back already? Did she bleed?']];
  let idleSaid = 0;

  let t = 0;
  const director = new FilmDirector(brains, (id) => game.send({ t: 'party', op: 'invite', id }));
  const skip = { vaults: FILM_T.vaults + 0.1, boss: FILM_T.cathedral + 0.1 }[new URLSearchParams(location.search).get('fs')] || 0;
  const t0 = performance.now() - skip * 1000;
  return {
    get stage() { return director.stage; },
    update(dt) {
      t = (performance.now() - t0) / 1000;
      for (const b of brains.slice(1)) { try { b.update(dt); } catch (e) { console.error(e); } }
      try { me.update(dt); } catch (e) { console.error(e); }
      director.update(t);
      for (const [i, b] of idlers.entries()) {
        try {
          if (b.state === 'town') b.state = 'film_hold';
          const sp = IDLE_SPOTS[i];
          if (b.grid && b.zone && b.zone.safe && !b.path) {
            const wob = Math.sin(t * 0.4 + i * 2) * 1.5;
            if (Math.hypot(b.x - sp[0] - wob, b.y - sp[1]) > 1.2) b.goTo(sp[0] + wob, sp[1]);
          }
          b.update(dt);
        } catch (e) { console.error(e); }
      }
      while (idleSaid < IDLE_LINES.length && t >= IDLE_LINES[idleSaid][0]) { const [, w, text] = IDLE_LINES[idleSaid++]; if (idlers[w]) idlers[w].send({ t: 'chat', text }); }
    },
    camera(dt) {
      if (director.stage === 'intro' || t < 5.5) {
        // establishing shot: the Great Wick's flame, then down to the party in the square
        const k0 = Math.min(1, t / 5.5);
        const k = k0 * k0 * (3 - 2 * k0);
        return { yawOffset: -0.7 + k * 0.7, distMul: 1.25 - 0.25 * k, pitchOffset: -0.42 * (1 - k), lookY: 9 * (1 - k) + 0.8 * k, fx: 36 + (game.me.x - 36) * k, fy: 34.5 + (game.me.y - 34.5) * k, snap: true };
      }
      const boss = game.zone && game.zone.id === 'cathedral';
      if (director.cheered) {
        // victory: pull back slowly over the loot and the party
        this.vt = (this.vt || 0) + dt;
        const k = Math.min(1, this.vt / 4);
        return { yawOffset: Math.sin(t * 0.05) * 0.18 + k * 0.5, distMul: 1.12 + 0.3 * k, pitchOffset: -0.1 * k };
      }
      return { yawOffset: Math.sin(t * 0.05) * 0.18, distMul: boss ? 1.12 : 0.9 };
    },
  };
}
