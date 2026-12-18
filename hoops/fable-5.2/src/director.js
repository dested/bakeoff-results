// The show: turns simulation events into sound, crowd, camera moves, on-screen calls and replays.
import { COURT, hoopX } from './sim/constants.js';
import { LINES } from './audio/lines.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = (a) => a[(Math.random() * a.length) | 0];

// Calls that have no voice line (or are used when the announcer is busy).
const TEXT = {
  dunk: ['SLAMMED HOME!', 'THROWN DOWN!', 'HAMMERED!'],
  dunkBig: ['BENT THE RIM!', 'SKY HIGH!', 'RIM WRECKER!'],
  poster: ['OVER THE TOP!', 'PUT ON A POSTER!'],
  oop: ['SPECIAL DELIVERY!', 'AIR MAIL!'],
  three: ['FROM WAY OUT!', 'LONG RANGE!', 'THREE BALL!'],
  threeDeep: ['FROM THE PARKING LOT!', 'FROM ANOTHER ZIP CODE!'],
  swish: ['NOTHING BUT STRING!', 'CLEAN THROUGH!'],
  block: ['DENIED!', 'NOT IN HERE!', 'SENT BACK!'],
  steal: ['PICKED CLEAN!', 'SWIPED!', 'STOLEN!'],
  shove: ['FLATTENED!', 'BULLDOZED!'],
  buzzer: ['AT THE HORN!', 'BEAT THE HORN!'],
  lucky: ['LUCKY ROLL!', 'FRIENDLY BOUNCE!'],
  airball: ['AIR BALL!', 'ALL AIR!'],
};

export function createDirector({ view, audio, ui }) {
  const d = {
    ex: 0.3, base: 0.3, replayReq: null, quiet: false, lastCall: 0, now: 0, burning: 0,
    chantT: 12, chantOn: 0, lightT: [0, 0], lastHorn: -1, squeakT: 0, dribT: 0, lastVel: [[0, 0], [0, 0], [0, 0], [0, 0]],
    slowReq: 0, freezeReq: 0, musicWant: null, ctx: null, finalAt: 0, dribPhase: 0,
  };
  const scr = { x: 0, y: 0, on: false };
  const hoopOf = (team) => view.arena.hoops[team === 0 ? 1 : 0];
  const sfx = (name, o) => { if (!d.muted) audio.sfx(name, o); };

  function bump(v) { d.ex = clamp(Math.max(d.ex, d.ex * 0.5 + v), 0, 1); }

  // Announcer line + matching on-screen text.
  function call(key, tier, opts = {}) {
    if (d.quiet) { return; }
    const now = d.now;
    if (tier <= 1 && now - d.lastCall < 0.9) return;
    d.lastCall = now;
    let text = null;
    if (LINES[key] && !opts.noVoice) text = audio.say(key, { priority: opts.priority || tier });
    if (!text) text = opts.text || (TEXT[key] ? pick(TEXT[key]) : (LINES[key] ? pick(LINES[key]).text : key));
    if (opts.text) text = opts.text;
    ui.callout(String(text).toUpperCase(), { tier, color: opts.color, sub: opts.sub });
    if (tier >= 2) sfx('stinger', { vol: tier >= 3 ? 1 : 0.7 });
  }

  function tagAt(pos, text, sub, tone) {
    if (d.quiet) return;
    view.project(pos, scr);
    if (scr.behind) return;
    ui.tag({ sx: scr.x, sy: scr.y, text, sub, tone });
  }

  function name(g, i) { return g.players[i].def.short; }
  function teamColor(g, i) { return g.teams[g.players[i].team].colors.primary; }

  d.handle = (e, g, ctx) => {
    const P = e.p !== undefined && e.p >= 0 ? g.players[e.p] : null;
    switch (e.type) {
      case 'tip_setup': view.camRig.setMode('tip', { snap: true, force: true }); break;
      case 'tip_toss': sfx('whistle'); call('tipoff', 2, { priority: 2 }); bump(0.55); break;
      case 'tip': view.camRig.setMode(ctx.attract ? 'attract' : 'broadcast'); sfx('catch', { vol: 0.8 }); audio.cheer(0.35); break;
      case 'bounce': sfx('bounce', { vol: clamp(e.v / 7, 0.15, 1), x: e.x }); break;
      case 'jump': sfx('jump', { vol: 0.5, x: P ? P.x : 0 }); break;
      case 'land': if (P) { sfx('land', { vol: e.hard ? 0.9 : 0.45, x: P.x }); view.fx.dust(P.x, P.z, e.hard ? 10 : 4, e.hard ? 2.2 : 1.2); if (e.hard) view.camRig.shake(0.25); } break;
      case 'shot': {
        sfx('whoosh', { vol: 0.25, x: P.x, pitch: 1.3 });
        const pct = Math.round(e.pct * 100) + '%';
        let text, tone = 'good', sub = pct;
        if (e.kind === 'layup') { text = 'LAY-UP'; tone = e.contest > 0.5 ? 'bad' : 'good'; if (e.contest > 0.5) sub = 'CONTESTED ' + pct; }
        else {
          if (e.quality === 'perfect') { text = 'PERFECT'; tone = 'perfect'; }
          else if (e.quality === 'early') { text = 'EARLY'; tone = 'bad'; }
          else if (e.quality === 'late') { text = 'LATE'; tone = 'bad'; }
          else text = e.contest < 0.12 ? 'OPEN LOOK' : 'GOOD';
          if (e.contest > 0.5) { sub = 'SMOTHERED ' + pct; if (tone !== 'perfect') tone = 'bad'; }
          else if (e.contest > 0.25) sub = 'CONTESTED ' + pct;
          else if (e.three && e.dist > COURT.threeR + 1.6) sub = 'DEEP ' + pct;
          if (e.fire) sub = 'ABLAZE ' + pct;
        }
        const rig = view.rigs[e.p];
        if (rig) tagAt(rig.headPos, text, sub, tone);
        if (e.clutch) bump(0.5);
        break;
      }
      case 'dunk_start': {
        sfx('jump', { vol: 0.9, x: P.x }); sfx('whoosh', { vol: 0.5, x: P.x, pitch: 0.7 });
        bump(0.55);
        const si = P.shotInfo;
        if (si && si.contest > 0.3) { const rig = view.rigs[e.p]; if (rig) tagAt(rig.headPos, 'IN TRAFFIC', Math.round(si.pct * 100) + '%', 'bad'); }
        break;
      }
      case 'oop_start': sfx('jump', { vol: 0.9, x: P.x }); bump(0.5); break;
      case 'oop_catch': sfx('catch', { vol: 1, x: P.x }); break;
      case 'swish': {
        const h = hoopOf(e.hoop);
        h.swish(e.clean ? 0.8 : 1, -4);
        if (e.fire) { sfx('swishFire', { x: e.x }); view.fx.burst(e.x, COURT.rimY - 0.2, 0, 26, [6, 2.6, 0.5], 2.5, 0.5, 0.5); }
        else if (e.clean) sfx('swish', { x: e.x });
        else { sfx('rimRattle', { x: e.x, vol: 0.7 }); sfx('swish', { x: e.x, vol: 0.8 }); h.shake(0.3); }
        break;
      }
      case 'score': {
        const big = e.kind === 'dunk' || e.kind === 'oop';
        d.cheerTeam = e.team;
        if (!big) {
          const three = e.pts === 3;
          audio.cheer(three ? 0.85 : 0.5); bump(three ? 0.85 : 0.6);
          view.arena.flash(three ? 26 : 8);
          if (e.buzzer) { call('buzzer', 3, { priority: 3, sub: name(g, e.p) + ' · ' + e.pts + ' PTS' }); view.flash(0xffffff, 0.5); audio.cheer(1); bump(1); }
          else if (e.kind === 'tip' && e.lucky) call('lucky', 1, { noVoice: true });
          else if (three && e.dist > COURT.threeR + 1.7) call('threeDeep', 2, { sub: name(g, e.p) + ' FOR THREE' });
          else if (three) call('three', 2, { sub: name(g, e.p) + ' FOR THREE' });
          else if (e.quality === 'perfect' && Math.random() < 0.6) call('swish', 1);
          if (three) view.flash(teamColor(g, e.p), 0.16);
        }
        if (e.leadChange || e.tookLead) { if (!d.quiet) ui.ticker(g.teams[e.team].name.toUpperCase() + ' TAKE THE LEAD'); if (e.clutch) audio.say('lead', { priority: 1 }); }
        else if (e.tie && (g.score[0] > 6)) { if (!d.quiet) ui.ticker('ALL SQUARE AT ' + g.score[0]); }
        break;
      }
      case 'dunk': {
        const h = hoopOf(e.hoop);
        const big = e.power >= 2;
        h.shake(clamp(0.55 + e.power * 0.16, 0, 1)); h.swish(1, -9);
        sfx(big ? 'dunkBig' : 'dunk', { x: e.x });
        view.camRig.shake(0.5 + e.power * 0.28); view.camRig.punch(big ? 1 : 0.5);
        const col = e.fire ? [6, 2.6, 0.5] : [3, 3, 3];
        view.fx.sparks(e.x, COURT.rimY, 0, big ? 46 : 22, col, big ? 8 : 5.5);
        view.fx.ring(e.x, COURT.rimY, 0, e.fire ? 0xff7a18 : teamColor(g, e.p), 0.25, big ? 3.2 : 2.2, 0.5, true, 3);
        if (big) view.fx.ring(e.x, 0.03, 0, 0xffffff, 0.4, 4.5, 0.65, true, 1.2);
        view.arena.flash(big ? 60 : 24);
        audio.cheer(big ? 1 : 0.75); bump(big ? 1 : 0.8);
        if (big) view.flash(0xffffff, 0.22);
        d.freezeReq = Math.max(d.freezeReq, big ? 0.085 : 0.05);
        if (big) d.slowReq = Math.max(d.slowReq, 0.4);
        const sub = name(g, e.p) + ' · ' + e.name;
        if (e.poster >= 0) call('poster', 3, { priority: 3, sub: sub + ' OVER ' + name(g, e.poster) });
        else if (e.oop) call('oop', 3, { priority: 3, sub });
        else if (big) call('dunkBig', e.power >= 2.6 ? 3 : 2, { priority: 2, sub });
        else call('dunk', 2, { priority: 2, sub });
        // worth a second look?
        const worth = e.power >= 1.6 || e.poster >= 0 || e.oop;
        if (worth && !ctx.attract) d.replayReq = { at: g.time, who: e.p, rimX: e.x, power: e.power, name: e.name };
        break;
      }
      case 'rim': hoopOf(e.hoop).shake(e.strength * 0.5); sfx('rim', { x: e.x, vol: clamp(e.strength, 0.3, 1) }); break;
      case 'board': sfx('board', { x: e.x, vol: clamp(e.v / 6, 0.3, 1) }); break;
      case 'miss': {
        const R = { early: 'EARLY RELEASE', late: 'LATE RELEASE', contested: 'SMOTHERED', deep: 'TOO DEEP', rim: 'OFF THE IRON', short: 'SHORT', far: 'TOO FAR OUT', traffic: 'TOO MUCH TRAFFIC' };
        const hp = hoopOf(P.team).rimCenter;
        tagAt(hp, R[e.reason] || 'NO GOOD', null, 'bad');
        if (e.pct > 0.55 || e.kind === 'dunk' || e.kind === 'oop') { audio.groan(0.6); if (e.kind === 'dunk') call('miss', 1); }
        else audio.groan(0.25);
        break;
      }
      case 'airball': call('airball', 1, { noVoice: true }); audio.groan(0.8); break;
      case 'pass': sfx(e.lob ? 'lob' : 'whoosh', { vol: 0.6, x: g.players[e.from] ? g.players[e.from].x : 0 }); break;
      case 'catch': sfx('catch', { vol: 0.55, x: P.x }); break;
      case 'rebound': sfx('catch', { vol: 0.8, x: P.x }); bump(0.4); break;
      case 'pickup': sfx('catch', { vol: 0.6, x: P.x }); break;
      case 'steal': {
        sfx('steal', { x: e.x }); bump(0.6); audio.cheer(0.3);
        view.fx.burst(e.x, 1.0, e.z, 8, [2.5, 2.5, 2.5], 2, 0.3, 0.2);
        call('steal', 1, { sub: name(g, e.p) });
        break;
      }
      case 'swipe': sfx('whoosh', { vol: 0.22, x: P.x, pitch: 1.7 }); break;
      case 'block': {
        sfx('block', { x: e.x }); view.camRig.shake(0.55); bump(0.8); audio.cheer(0.55);
        view.fx.sparks(e.x, e.y, e.z, 18, [3, 3, 3], 5);
        view.fx.ring(e.x, e.y, e.z, 0xffffff, 0.15, 1.3, 0.3, false, 2);
        d.freezeReq = Math.max(d.freezeReq, 0.07);
        call('block', 2, { priority: 2, sub: name(g, e.p) + (e.kind === 'dunk' ? ' STUFFS THE DUNK' : '') });
        break;
      }
      case 'goaltend': sfx('whistle'); call('goaltend', 2, { priority: 2, sub: 'BASKET COUNTS' }); break;
      case 'shove': {
        sfx('shove', { x: e.x }); view.camRig.shake(e.down ? 0.42 : 0.2);
        view.fx.burst(e.x, 1.15, e.z, 10, [3, 2.6, 1.6], 2.6, 0.36, 0.2);
        d.freezeReq = Math.max(d.freezeReq, 0.045);
        if (e.down) { bump(0.5); if (e.strip || Math.random() < 0.4) call('shove', 1, { sub: name(g, e.victim) + ' IS DOWN' }); }
        break;
      }
      case 'fall': sfx('fall', { x: e.x, vol: 0.9 }); view.fx.dust(e.x, e.z, 12, 2.4); audio.groan(0.2); break;
      case 'spark': sfx('sparkle'); call('spark', 1, { text: name(g, e.p) + ' IS SPARKING!', sub: 'ONE MORE TO CATCH FIRE', color: '#ffb020' }); break;
      case 'fire_on': {
        d.burning++;
        sfx('fireOn'); audio.setFire(true); audio.cheer(1); bump(1);
        view.flash(0xff7a18, 0.45); view.camRig.punch(1); view.arena.flash(50);
        hoopOf(P.team).setFire(true);
        call('fire', 3, { priority: 3, text: name(g, e.p) + ' IS ABLAZE!', sub: 'UNLIMITED TURBO · HOT HAND', color: '#ff6a00' });
        break;
      }
      case 'fire_off': {
        d.burning = Math.max(0, d.burning - 1);
        if (d.burning === 0) audio.setFire(false);
        hoopOf(P.team).setFire(false);
        call('fireOut', 1, { sub: name(g, e.p) + (e.reason === 'burnout' ? ' BURNED OUT' : ' COOLS OFF') });
        break;
      }
      case 'shotclock_tick': sfx('tick', { vol: 0.8, pitch: e.n <= 2 ? 1.25 : 1 }); break;
      case 'clock_tick': if (e.n <= 5) sfx('tick', { vol: 0.9, pitch: 1.5 }); break;
      case 'shotclock': sfx('shotclock'); call('shotclock', 2, { priority: 2, sub: g.teams[e.team].name.toUpperCase() + ' TURN IT OVER' }); audio.groan(0.5); break;
      case 'horn': sfx('buzzer'); d.lastHorn = g.quarter; lights(1.6); break;
      case 'buzzer': if (d.lastHorn !== g.quarter) sfx('buzzer'); d.lastHorn = -1; lights(1.6); break;
      case 'period_end': bump(0.5); break;
      case 'period_start': {
        if (e.overtime) { call('overtime', 3, { priority: 3, sub: e.sudden ? 'NEXT BASKET WINS' : 'ONE MORE MINUTE' }); }
        else if (e.quarter > 1 && !d.quiet) { audio.say('q' + e.quarter, { priority: 1 }); ui.ticker(['', '', 'SECOND QUARTER', 'THIRD QUARTER', 'FOURTH QUARTER'][e.quarter] || ''); }
        view.camRig.setMode(ctx.attract ? 'attract' : 'broadcast', { snap: true });
        break;
      }
      case 'final': {
        d.finalAt = d.now;
        const w = g.teams[e.winner];
        call('final', 3, { priority: 3, sub: (w.city + ' ' + w.name).toUpperCase() + ' WIN ' + Math.max(e.score[0], e.score[1]) + '–' + Math.min(e.score[0], e.score[1]) });
        audio.cheer(1); bump(1); view.arena.flash(80);
        const cols = [w.colors.primary, w.colors.secondary, w.colors.trim].map((c) => { const k = new (view.scene.background.constructor)(c); return [k.r * 1.2, k.g * 1.2, k.b * 1.2]; });
        view.fx.confetti(700, cols, 0, 13);
        break;
      }
      default: break;
    }
  };

  function lights(sec) { d.lightT[0] = d.lightT[1] = sec; for (const h of view.arena.hoops) h.setLight(true); }

  // Per-frame: crowd level, sneaker squeaks, dribble thumps, music mood.
  d.update = (rdt, dt, g, S, ctx) => {
    d.now += rdt; d.ctx = ctx;
    if (d.lightT[0] > 0) { d.lightT[0] -= rdt; if (d.lightT[0] <= 0) for (const h of view.arena.hoops) h.setLight(false); }
    if (!g) { d.ex += (0.25 - d.ex) * rdt; audio.crowd(d.ex); view.setExcitement(d.ex); return; }
    const diff = Math.abs(g.score[0] - g.score[1]);
    let base = 0.3;
    if (g.phase === 'live') base += 0.06;
    if (g.quarter >= 4 && diff <= 6) base += 0.12 + (g.clock < 30 ? 0.14 : 0);
    if (d.burning > 0) base += 0.14;
    if (g.phase === 'final') base = 0.75;
    if (g.phase === 'break') base = 0.22;
    d.base = base;
    if (!d.tense && g.phase === 'live' && g.quarter >= 4 && g.clock < 40 && diff <= 8 && !ctx.attract) { d.tense = true; audio.music('tense'); }
    d.ex += (base - d.ex) * (1 - Math.exp(-rdt * 0.45));
    audio.crowd(d.muted ? 0.12 : d.ex);
    view.setExcitement(d.ex);
    // crowd chants when it has been quiet for a while
    d.chantT -= rdt;
    if (d.chantOn > 0) { d.chantOn -= rdt; if (d.chantOn <= 0 && audio.chant) audio.chant(null); }
    else if (d.chantT <= 0 && g.phase === 'live' && !d.muted && audio.chant) { audio.chant(Math.random() < 0.5 ? 'clap' : 'stomp'); d.chantOn = 5 + Math.random() * 3; d.chantT = 22 + Math.random() * 25; }
    if (dt <= 0 || !S) return;
    // squeaks: hard cuts on the hardwood
    d.squeakT -= dt;
    for (let i = 0; i < 4; i++) {
      const v = S.players[i], lv = d.lastVel[i];
      const dv = Math.hypot(v.vx - lv[0], v.vz - lv[1]);
      if (d.squeakT <= 0 && v.y < 0.02 && v.anim === 'move' && dv > 0.55 && Math.hypot(v.vx, v.vz) > 1.5) { sfx('squeak', { vol: clamp(dv * 0.5, 0.2, 0.7), x: v.x, pitch: 0.85 + Math.random() * 0.4 }); d.squeakT = 0.16 + Math.random() * 0.25; }
      lv[0] = v.vx; lv[1] = v.vz;
    }
    // dribble thumps follow the rig's bounce when it reports one, otherwise a tempo from the handler's speed
    const b = S.ball;
    if (b.state === 'held' && b.holder >= 0) {
      const v = S.players[b.holder], rig = view.rigs[b.holder];
      if (v.anim === 'move' && g.phase !== 'pregame') {
        if (rig && rig.dribbleBounce !== undefined) { if (rig.dribbleBounce) sfx('dribble', { vol: 0.75, x: v.x }); }
        else if (rig) {
          // watch the drawn ball: a thump each time it reverses at the floor
          const y = rig.ballPos.y;
          if (d.dribLastY !== undefined && d.dribDir < 0 && y > d.dribLastY && d.dribLastY < 0.45) sfx('dribble', { vol: 0.75, x: v.x });
          if (d.dribLastY !== undefined) d.dribDir = y > d.dribLastY ? 1 : y < d.dribLastY ? -1 : d.dribDir;
          d.dribLastY = y;
        }
      } else d.dribLastY = undefined;
    } else d.dribLastY = undefined;
  };

  d.reset = () => { d.tense = false; d.ex = 0.35; d.replayReq = null; d.burning = 0; d.lastHorn = -1; d.slowReq = 0; d.freezeReq = 0; audio.setFire(false); for (const h of view.arena.hoops) { h.setFire(false); h.setLight(false); } };
  return d;
}
