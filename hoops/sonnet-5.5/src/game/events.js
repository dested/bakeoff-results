// Maps simulation events onto presentation: sound, announcer, call banners, crowd, arena, camera, replays.
import { TEAMS } from '../shared/teams.js';
import { DUNKS } from '../shared/dunks.js';
import { headScreen } from './hud.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = (g, arr) => arr[g.prng.int(arr.length)];
const _hs = { x: 0, y: 0, visible: false };

function say(g, key, opts) {
  if (g.replayMute) return;
  if (g.sayCd > 0 && !(opts && opts.force)) return;
  g.audio.say(key, opts);
  g.sayCd = (opts && opts.cd) || 3.2;
}

export function handleEvent(g, e, inReplay = false) {
  if (g.mode === 'menu' && !inReplay) return;   // the attract-mode game behind the menus stays silent and banner-free
  const w = g.world, audio = g.audio, ui = g.ui, arena = g.arena;
  const P = w.players;
  const vol = inReplay ? 0.55 : 1;
  const pan = (idx) => { const p = P[idx]; return p ? clamp(p.x / 10, -1, 1) * 0.6 : 0; };
  const panX = (x) => clamp(x / 10, -1, 1) * 0.6;
  // events recorded inside a replay clip only drive sound/arena at reduced volume, never UI or state
  if (inReplay) {
    switch (e.type) {
      case 'dunk': audio.sfx(e.show >= 4 ? 'dunkBig' : 'dunk', { vol: 0.8 }); arena.dunkShake(e.hoop, 0.5 + 0.5 * (e.power || 0.5)); if (e.shatter) { arena.shatter(e.hoop); audio.sfx('shatter', { vol: 0.8 }); g.pending.push({ at: g.time + 2.4, fn: () => arena.restore(e.hoop) }); } break;
      case 'rim': audio.sfx('rim', { vol: vol * e.strength }); arena.rimHit(e.hoop, e.strength); break;
      case 'board': audio.sfx('board', { vol: vol * e.strength }); arena.board(e.hoop, e.strength); break;
      case 'swishNet': audio.sfx(e.swish ? 'swish' : 'net', { vol: vol }); arena.swish(e.hoop, e.strength); break;
      case 'shatter': audio.sfx('shatter', { vol: 0.8 }); arena.shatter(e.hoop); break;
      case 'shove': if (e.hit) audio.sfx('shove', { vol: 0.8 }); break;
      case 'steal': audio.sfx('steal', { vol }); break;
      case 'block': audio.sfx('block', { vol: 0.9 }); break;
      case 'land': if (e.big) audio.sfx('land', { vol: 0.6 }); break;
      case 'jump': audio.sfx('jump', { vol: 0.5 }); break;
    }
    return;
  }

  switch (e.type) {
    case 'periodSetup': {
      if (e.period > 1) { audio.music.start(w.players.some((q) => q.fire) ? 'fire' : 'game'); }
      break;
    }
    case 'countdown': {
      if (e.n > 0) {
        audio.sfx('beep', { vol: 0.45, pitch: 0.9 + (3 - e.n) * 0.08 });
        ui.call('readygo', { text: String(e.n) });
        audio.say('c' + e.n, { force: true, vol: 0.9 });
      } else {
        audio.sfx('whistle', { vol: 0.8 });
        ui.call('readygo', { text: 'GO!' });
        audio.music.start(w.players.some((q) => q.fire) ? 'fire' : 'game');
        audio.say('go', { force: true });
      }
      break;
    }
    case 'tipoff': audio.sfx('tip'); ui.call('tipoff', {}); break;
    case 'tip': audio.sfx('tip', { vol: 0.8 }); break;
    case 'jump': audio.sfx('jump', { vol: e.big ? 0.9 : 0.6, pan: pan(e.p) }); break;
    case 'land': {
      const v = clamp(e.power / 11, 0.15, 1);
      audio.sfx('land', { vol: v * 0.8, pan: pan(e.p) });
      if (e.big && !e.fall) g.director.shake(0.15);
      break;
    }
    case 'squeak': audio.sfx('squeak', { vol: 0.28 * e.vol, pan: pan(e.p), pitch: 0.9 + Math.random() * 0.3 }); break;
    case 'dribble': if (g.state !== 'replay') audio.sfx('dribble', { vol: 0.55 * e.vol, pan: pan(e.p) }); break;
    case 'bounce': audio.sfx('bounce', { vol: clamp(e.strength * 1.2, 0.1, 1), pan: panX(g.world.ball.x) }); break;
    case 'pass': audio.sfx('pass', { vol: 0.8, pan: pan(e.p), pitch: e.hard ? 1.2 : 1 }); break;
    case 'lob': audio.sfx('lob', { pan: pan(e.p) }); break;
    case 'catch': audio.sfx('catch', { vol: 0.7, pan: pan(e.p) }); break;
    case 'swipe': audio.sfx('swipe', { vol: 0.6, pan: pan(e.p) }); break;
    case 'shove': {
      if (e.hit) {
        audio.sfx('shove', { vol: e.big ? 1 : 0.8, pan: pan(e.p) });
        g.director.shake(e.big ? 0.5 : 0.25); if (e.big) g.director.punch(0.6);
        if (e.big) g.slows.push({ from: w.t, until: w.t + 0.06, scale: 0.05 });
        arena.crowd.react('cheer', e.big ? 0.8 : 0.4);
        if (e.big) { ui.call(e.air ? 'bigshove' : 'shove', { player: e.p, team: P[e.p].team, text: e.air ? 'FLATTENED!' : null }); say(g, 'shove', { cd: 3 }); g.exciteSpike(0.8); }
        else if (g.prng.chance(0.3)) ui.call('shove', { player: e.p, team: P[e.p].team });
      } else audio.sfx('swipe', { vol: 0.5, pitch: 0.8, pan: pan(e.p) });
      break;
    }
    case 'fall': audio.sfx('body', { vol: e.hard ? 1 : 0.7, pan: pan(e.p) }); break;
    case 'steal': {
      audio.sfx('steal', { pan: pan(e.p) });
      ui.call('steal', { player: e.p, team: P[e.p].team });
      if (g.prng.chance(0.6)) say(g, pick(g, ['steal1', 'steal2']));
      audio.crowd.react('oooh', 0.6); arena.crowd.react('cheer', 0.5); g.exciteSpike(0.7);
      break;
    }
    case 'block': {
      audio.sfx('block', { pan: panX(e.x) });
      ui.call('block', { player: e.p, team: P[e.p].team });
      say(g, pick(g, ['block1', 'block2']), { force: true });
      audio.crowd.react('oooh', 0.8); arena.crowd.react('cheer', 0.7); g.director.shake(0.35); g.slows.push({ from: w.t, until: w.t + 0.05, scale: 0.05 }); g.exciteSpike(0.8);
      break;
    }
    case 'shot': {
      const p = P[e.p];
      if (p.human >= 0 && e.kind === 'jump') {
        g.lastShotInfo[e.p] = { quality: e.quality, until: g.time + 1.2 };
        headScreen(g, e.p, _hs);
        // the HUD's shot meter shows the release quality itself; add what the meter cannot say
        if (e.contest > 0.55) ui.feedback(_hs.x, _hs.y - 70, 'CONTESTED', 'bad');
        else if (e.contest < 0.12) ui.feedback(_hs.x, _hs.y - 70, 'WIDE OPEN', 'good');
        else if (e.dist > 7.4) ui.feedback(_hs.x, _hs.y - 70, 'DEEP', 'info');
        if (e.quality === 'PERFECT') audio.sfx('perfect', { vol: 0.8 });
      } else if (p.human >= 0 && e.kind === 'layup') {
        headScreen(g, e.p, _hs);
        ui.feedback(_hs.x, _hs.y - 36, e.contest > 0.55 ? 'LAYUP - CONTESTED' : 'LAYUP', 'info');
      }
      if (e.three && !e.made && false) { /* reserved */ }
      break;
    }
    case 'rim': audio.sfx('rim', { vol: clamp(e.strength * 1.2, 0.2, 1), pan: panX(w.ball.x) }); arena.rimHit(e.hoop, e.strength); break;
    case 'board': audio.sfx('board', { vol: clamp(e.strength * 1.2, 0.2, 1), pan: panX(w.ball.x) }); arena.board(e.hoop, e.strength); break;
    case 'swishNet': {
      const onFire = w.ball.lastShot && P[w.ball.lastShot.p] && P[w.ball.lastShot.p].fire;
      audio.sfx(e.swish ? (onFire ? 'swishFire' : 'swish') : 'net', { vol: 0.9, pan: panX(w.ball.x) });
      arena.swish(e.hoop, e.strength);
      break;
    }
    case 'dunk': {
      const big = e.show >= 4 || e.power > 0.75;
      audio.sfx(big ? 'dunkBig' : 'dunk', { pan: panX(P[e.p].x) });
      if (big) audio.sfx('cheerStab', { vol: 0.7 });
      arena.dunkShake(e.hoop, 0.45 + 0.5 * (e.power || 0.5));
      g.director.shake(big ? 0.9 : 0.5); g.director.punch(big ? 1 : 0.5);
      if (e.show >= 2) g.slows.push({ from: w.t, until: w.t + (big ? 0.085 : 0.055), scale: 0.04 });
      g.flash = Math.max(g.flash, big ? 0.35 : 0.15);
      const shatter = e.shatter;
      if (shatter) {
        arena.shatter(e.hoop); audio.sfx('shatter');
        g.pending.push({ at: g.time + 3.2, fn: () => arena.restore(e.hoop) });
        ui.call('shatter', { player: e.p, team: P[e.p].team }); g.exciteSpike(1);
      }
      const def = DUNKS[e.dunkId];
      ui.call(e.oop ? 'oop' : 'slam', { player: e.p, team: P[e.p].team, text: def ? def.call : 'SLAM' });
      if (e.show >= 3) arena.ticker(def ? def.call + '!' : 'SLAM DUNK!');
      g.aberr = Math.max(g.aberr, big ? 0.9 : 0.4);
      say(g, e.oop ? 'oop' : pick(g, ['dunk1', 'dunk2', 'dunk3', 'dunk4', 'dunk5']), { force: e.show >= 4 || e.oop });
      g.exciteSpike(0.6 + 0.12 * e.show);
      if (e.show >= 4 || e.oop || shatter) g.scheduleClip({ p: e.p, label: def ? def.name : 'SLAM', dunkId: e.dunkId, double: e.show >= 5 || !!e.shatter });
      break;
    }
    case 'score': {
      const p = e.p >= 0 ? P[e.p] : null;
      audio.crowd.react(e.pts === 3 || e.kind === 'dunk' ? 'roar' : 'cheer', e.kind === 'dunk' ? 1 : 0.75);
      arena.crowd.react(e.kind === 'dunk' ? 'jump' : 'cheer', 0.8);
      audio.sfx('coin', { vol: 0.4 });
      if (e.kind !== 'dunk') {
        if (e.pts === 3) { ui.call('three', { player: e.p, team: e.team }); arena.ticker('THREE POINTER!'); say(g, pick(g, ['three1', 'three2']), { force: true }); g.exciteSpike(0.8); }
        else if (e.swish) { if ((p && p.human >= 0) || g.prng.chance(0.4)) ui.call('swish', { player: e.p, team: e.team }); if (g.prng.chance(0.25)) say(g, 'swish'); g.exciteSpike(0.45); }
        else g.exciteSpike(0.4);
      }
      if (e.buzzer) { ui.call('buzzerBeater', { player: e.p, team: e.team }); say(g, 'buzzerbeater', { force: true }); audio.sfx('buzzerBeater'); g.exciteSpike(1); g.scheduleClip({ p: e.p, label: 'BUZZER BEATER', force: true }); }
      if (e.streak >= 2 && !e.fire && e.streak < 3) ui.call('streak', { player: e.p, team: e.team, text: `${e.streak} IN A ROW` });
      if (p && p.human >= 0 && e.kind !== 'dunk') {
        headScreen(g, e.p, _hs);
        ui.feedback(_hs.x, _hs.y - 20, `+${e.pts}`, 'good');
      }
      g.lastScoreAt = g.time;
      // comeback call
      break;
    }
    case 'miss': {
      const p = P[e.p];
      if (e.blocked) break;
      if (p && p.human >= 0 && e.kind !== 'dunk') {
        headScreen(g, e.p, _hs);
        const why = e.quality === 'EARLY' ? 'EARLY' : e.quality === 'LATE' ? 'LATE' : e.contest > 0.5 ? 'CONTESTED' : e.dist > 7.2 ? 'TOO DEEP' : 'OFF THE IRON';
        ui.feedback(_hs.x, _hs.y - 20, why, 'bad');
      }
      if (e.dist > 5 && g.prng.chance(0.5)) { audio.crowd.react('groan', 0.6); }
      break;
    }
    case 'goaltend': {
      audio.sfx('whistle'); ui.call('goaltend', { player: e.p, team: P[e.p].team, text: e.offense ? 'OFFENSIVE GOALTENDING' : null });
      say(g, 'goaltend', { force: true }); audio.crowd.react('oooh', 0.7); break;
    }
    case 'shotclock': audio.sfx('shotclock'); ui.call('shotclock', {}); say(g, 'shotclock', { force: true }); audio.crowd.react('groan', 0.5); break;
    case 'turnover': break;
    case 'fire': {
      const p = P[e.p];
      audio.sfx('fireOn'); ui.call('fire', { player: e.p, team: p.team, text: 'HEATING UP' });
      say(g, pick(g, ['fire1', 'fire2', 'fire3']), { force: true });
      audio.crowd.react('roar', 1); arena.crowd.react('jump', 1); g.exciteSpike(1);
      ui.setOverlayFlash && ui.setOverlayFlash('#ff8a1f', 0.45); g.flash = Math.max(g.flash, 0.6);
      audio.music.start('fire');
      break;
    }
    case 'fireOut': {
      audio.sfx('fireOut'); ui.call('fireOut', { player: e.p, team: P[e.p].team });
      if (!w.players.some((p) => p.fire)) audio.music.start('game');
      break;
    }
    case 'buzzer': audio.sfx('buzzer'); ui.call('quarterEnd', { text: w.periodLabel() }); arena.crowd.react('cheer', 0.7); break;
    case 'periodEnd': {
      const key = e.period === 1 ? 'q1end' : e.period === 2 ? 'q2end' : e.period === 3 ? 'q3end' : null;
      if (key) say(g, key, { force: true });
      break;
    }
    case 'overtimeNext': say(g, 'overtime', { force: true }); ui.call('overtime', {}); break;
    case 'periodStart': {
      if (e.period > 1) ui.call('quarterStart', { text: e.period <= 4 ? `QUARTER ${e.period}` : (e.period === 5 ? 'OVERTIME' : `OVERTIME ${e.period - 4}`) });
      break;
    }
    case 'goLive': break;
    case 'final': {
      audio.sfx('buzzer'); say(g, 'final', { force: true }); ui.call('final', { team: e.winner });
      audio.say('team' + g.config.teams[e.winner], { queue: true }); audio.say('wins', { queue: true });
      arena.crowd.react('cheer', 1); audio.crowd.react('roar', 1); g.exciteSpike(1);
      break;
    }
    case 'rebound': audio.sfx('rebound', { vol: 0.5, pan: pan(e.p) }); break;
    case 'slowmo': g.slows.push({ from: w.t + (e.delay || 0), until: w.t + (e.delay || 0) + (e.dur || 0.4), scale: e.scale }); break;
    case 'hang': arena.hang(e.hoop, 1); g.pending.push({ at: g.time + e.dur * 0.85, fn: () => arena.hang(e.hoop, 0) }); break;
    case 'inbound': break;
    case 'loose': break;
    default: break;
  }
}
