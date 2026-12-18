import * as THREE from 'three';
import './ui/hud.css';
import { DT, HOOP_X, JS_AIR, JS_APEX, JS_GATHER, RIM_Y } from './sim/constants';
import { Game, GameEvent, MatchConfig, HumanSlot } from './sim/game';
import type { Difficulty } from './sim/ai';
import { TEAMS, GAME_TITLE } from './sim/teams';
import type { TeamDef } from './sim/types';
import { DUNK_NAMES } from './sim/types';
import { demoConfig, simulate } from './sim/sim';
import { hashSeed } from './sim/rng';
import { GameView } from './render/view';
import { Snap, SnapRing, capture, emptySnap, lerpSnap, copySnap } from './render/snap';
import { Hud, fmtClock } from './ui/hud';
import { InputManager } from './input/input';
import { AudioEngine } from './audio/audio';
import { Announcer } from './audio/voice';
import { Menus } from './ui/menus';

// ------------------------------------------------------------------ boot
const params = new URLSearchParams(location.search);
const FILM = params.has('film');
const DEMO = params.get('demo');
const SPEED = Math.max(0.1, Math.min(64, Number(params.get('speed') || 1)));
const FREEZE = params.has('freeze');
const DEBUG_AUDIO = params.has('debugaudio'); // testing aid: hold the frame after ?skip=
const FILM_SEED = 'film-' + (params.get('film') && params.get('film') !== '1' ? params.get('film') : '3601');

const app = document.getElementById('app')!;
const view = new GameView(app);
const hud = new Hud(document.body);
view.onDribble = (x) => audio.play('bounce', { vol: (match ? 0.42 : 0.2), pan: x / 16 });
const input = new InputManager();
const audio = new AudioEngine();
const voice = new Announcer(audio.ctx, audio.voiceBus);
voice.onSpeak = (_id, d) => audio.duck(d);
audio.setVoiceReverb(0.04);
audio.init().then(() => voice.prerender()).catch(e => console.warn('audio init', e));

// ------------------------------------------------------------------ match state
interface Match {
  game: Game;
  kind: 'play' | 'demo' | 'film' | 'attract';
  humans: number[];          // [p1 player index, p2 player index] (-1 if none)
  cfg: MatchConfig;
}
let match: Match | null = null;
let attract: Match | null = null;
const ring = new SnapRing(60 * 9);
let prevSnap = emptySnap(), curSnap = emptySnap();
const disp = emptySnap();
let acc = 0;
let paused = false;
let excitement = 0.3;
let lastReplayAt = -999;
let finalShownAt = -1;
let realTime = 0;
let hintUntil = 0;
let ambientT = 6;
let hitStop = 0;
let splashGone = false;
let lastScore: { tick: number; kind: string } | null = null;
let hp = { x: 0, y: 0, vis: false };
const tmpV = new THREE.Vector3();

interface Replay { frames: Snap[]; t: number; slamIdx: number; name: string; side: number; shot: number; after: number; endT: number; firedTo: number; }
let replay: Replay | null = null;
let pendingReplay: { tick: number; name: string; side: number; prio: number; player: number } | null = null;

function newMatch(kind: Match['kind'], cfg: MatchConfig, humans: number[]): Match {
  const g = new Game(cfg);
  const m: Match = { game: g, kind, humans, cfg };
  return m;
}

function bindView(m: Match) {
  view.director.cinematic = m.kind === 'film' || m.kind === 'demo' || m.kind === 'attract';
  view.setMatch(m.cfg.home, m.cfg.away, m.humans);
  hud.setMatch(m.cfg.home, m.cfg.away, m.humans);
  ring.count = 0;
  capture(m.game, prevSnap); capture(m.game, curSnap); copySnap(curSnap, disp);
  acc = 0; replay = null; pendingReplay = null; lastReplayAt = -999; finalShownAt = -1;
  excitement = 0.35; hitStop = 0; lastScore = null;
  audio.setFire(false);
  hud.replay(false);
}

function startMatch(kind: Match['kind'], cfg: MatchConfig, humans: number[]) {
  attract = null;
  match = newMatch(kind, cfg, humans);
  bindView(match);
  hud.show(true);
  hud.showScoreboard(false);
  hud.hideCard();
  menus.hideAll();
  paused = false;
  input.setSolo(humans[1] < 0);
  input.clearEdges();
  view.director.setMode('intro', true);
  hud.introCard(cfg.home, cfg.away);
  audio.music('intro');
  if (kind === 'play') {
    const p1 = humans[0] >= 0 ? `<b>1P</b> WASD · <b>V</b>/Space shoot (release at the top) · <b>B</b> pass/steal · <b>C</b>/Shift turbo · <b>turbo+shoot</b> dunk · <b>turbo+pass</b> shove` : '';
    const p2 = humans[1] >= 0 ? ` &nbsp;|&nbsp; <b>2P</b> arrows · <b>K</b> shoot · <b>L</b> pass · <b>J</b> turbo` : '';
    hud.hint(p1 + p2);
    hintUntil = realTime + 22;
  } else hud.hint(null);
  // the welcome + matchup call; if audio is still starting up, wait (briefly) until it runs
  const startedAt = realTime;
  const intro = () => {
    if (match?.cfg !== cfg) return;
    const late = realTime - startedAt;
    if (audio.ctx.state !== 'running') { if (DEBUG_AUDIO) console.log('[intro] waiting, state', audio.ctx.state); if (late < 3) setTimeout(intro, 100); return; }
    const g = match.game;
    if (g.phase !== 'pregame' && g.phase !== 'tipoff') return;
    const dur = voice.sequence(late < 1.2 ? ['intro', `team_${cfg.home.id}`, 'versus', `team_${cfg.away.id}`] : [`team_${cfg.home.id}`, 'versus', `team_${cfg.away.id}`], 0.16, { priority: 5, delay: Math.max(0.05, 0.45 - late) });
    if (DEBUG_AUDIO) console.log('[intro] state', audio.ctx.state, 'late', late.toFixed(2), 'dur', dur, 'ctxT', audio.ctx.currentTime.toFixed(2));
  };
  intro();
}

function startAttract() {
  const seed = (Math.random() * 1e9) | 0;
  const cfg = demoConfig(seed);
  cfg.pregameSeconds = 0.5;
  attract = newMatch('attract', cfg, [-1, -1]);
  match = null;
  bindView(attract);
  hud.show(false);
  view.director.setMode('broadcast', true);
}

// ------------------------------------------------------------------ menus
const menus = new Menus(document.body, input, {
  onStart: (opts) => {
    const humans: HumanSlot[] = [];
    const hidx = [-1, -1];
    if (opts.p1 >= 0) { humans.push({ player: opts.p1, pad: input.pads[0] }); hidx[0] = opts.p1; }
    if (opts.p2 >= 0) { humans.push({ player: opts.p2, pad: input.pads[1] }); hidx[1] = opts.p2; }
    // the CPU opponents play at the chosen skill; a human's CPU team-mate is never worse than medium
    const mate = (d: Difficulty): Difficulty => (d === 'easy' ? 'medium' : d);
    const homeHuman = humans.some(h => h.player < 2), awayHuman = humans.some(h => h.player >= 2);
    const cfg: MatchConfig = { seed: (Math.random() * 1e9) | 0, home: opts.home, away: opts.away, humans,
      difficulty: [homeHuman ? mate(opts.diff) : opts.diff, awayHuman ? mate(opts.diff) : opts.diff] };
    startMatch(opts.watch ? 'demo' : 'play', cfg, hidx);
  },
  onSound: (n) => audio.play(n as never),
  onResume: () => { paused = false; audio.setPaused(false); input.clearEdges(); },
  onQuit: () => { paused = false; audio.setPaused(false); toMenu(); },
  onRestart: () => { paused = false; audio.setPaused(false); if (match) rematch(); },
});

function toMenu() {
  match = null;
  hud.hideCard(); hud.replay(false);
  startAttract();
  menus.showTitle();
  audio.music('menu');
}

function rematch() {
  if (!match) return;
  const c = match.cfg;
  const cfg: MatchConfig = { ...c, seed: (Math.random() * 1e9) | 0 };
  startMatch(match.kind, cfg, match.humans);
}

// ------------------------------------------------------------------ __hoops API
const api = {
  get quarter() { return match ? match.game.quarter : 1; },
  get clock() { return match ? Math.round(match.game.clock * 100) / 100 : 120; },
  get score() { return match ? [match.game.score[0], match.game.score[1]] : [0, 0]; },
  get phase() { return match ? match.game.phase : 'menu'; },
  get done() { return match ? match.game.done : false; },
  get teams() { return match ? [match.cfg.home.name, match.cfg.away.name] : []; },
  sim: (seed: string | number) => simulate(seed),
  /** debugging/test hook: the live Game object */
  get _game() { return match ? match.game : null; },
  get _voice() { return voice; },
  get _audio() { return audio; },
  /** testing aid: RMS/peak meter on the final audio mix */
  _audioMeter() {
    const an = audio.ctx.createAnalyser(); an.fftSize = 2048; audio.tap(an);
    const buf = new Float32Array(an.fftSize);
    return () => { an.getFloatTimeDomainData(buf); let s2 = 0, pk = 0; for (const v of buf) { s2 += v * v; pk = Math.max(pk, Math.abs(v)); } return { state: audio.ctx.state, rms: Math.sqrt(s2 / buf.length), peak: pk, speaking: voice.speaking }; };
  },
  /** testing aid (?manual=1): advance one frame of dt seconds and render it */
  _advance(dtSec: number) { manualNow += dtSec * 1000; lastT = manualNow - dtSec * 1000; frame(manualNow); return this.phase; },
};
(window as unknown as { __hoops: typeof api }).__hoops = api;

// ------------------------------------------------------------------ event director (sound, calls, crowd, replays)
const R = Math.random;
const pick = <T,>(a: T[]) => a[(R() * a.length) | 0];
const DUNK_CALLS: Record<string, string[]> = {
  twohand: ['SLAM CITY!', 'FLUSHED!', 'THROWN DOWN!'],
  tomahawk: ['TOMAHAWK!', 'SKY HAMMER!', 'RIM RATTLER!'],
  windmill: ['WINDMILL!', 'SKY HAMMER!', 'WHAT A SLAM!'],
  spin360: ['THREE-SIXTY!', 'SPIN CYCLE!', 'OH MY!'],
  reverse: ['REVERSE JAM!', 'BACKWARDS BOMB!', 'SLAM CITY!'],
  doublepump: ['DOUBLE PUMP!', 'HANG TIME!', 'OH MY!'],
  betweenlegs: ['THROUGH THE LEGS!', 'WHAT A SLAM!', 'OH MY!'],
  flip: ['SOMERSAULT SLAM!', 'FLIPPED OUT!', 'OH MY!'],
  rocket: ['ROCKET LAUNCH!', 'LIFT-OFF!', 'SKY HAMMER!'],
  oop: ['AIR MAIL!', 'SPECIAL DELIVERY!'],
};
const PERIOD_VOICE = ['end_q1', 'half', 'end_q3'];

function sideOf(g: Game, team: number) { return g.attackSide(team); }
function pName(g: Game, i: number) { return g.players[i].def.short; }

function playerScreen(g: Game, i: number) {
  const m = view.models[i];
  if (!m) return null;
  m.headPos(tmpV);
  tmpV.y += 0.35;
  return view.project(tmpV, hp);
}

// announcer lines triggered in the same tick are played as one sequence so they don't cut each other off
const vq: string[] = [];
const vtail: string[] = [];
let vqPrio = -1;
function qv(id: string, prio: number) { vq.push(id); vqPrio = Math.max(vqPrio, prio); }
function rv(prefix: string) { const v = voice.variants(prefix); return v.length ? pick(v) : prefix + '1'; }
function flushVoice() {
  if (vq.length || vtail.length) {
    const ids = vq.concat(vtail);
    voice.sequence(ids, 0.08, { priority: Math.max(vqPrio, 1) });
  }
  vq.length = 0; vtail.length = 0; vqPrio = -1;
}

function handleEvents(m: Match, events: GameEvent[]) {
  handleEventsInner(m, events);
  flushVoice();
}

function handleEventsInner(m: Match, events: GameEvent[]) {
  const g = m.game;
  const visible = m.kind !== 'attract';
  const volScale = m.kind === 'attract' ? 0.5 : 1;
  for (const e of events) {
    switch (e.t) {
      case 'floor': audio.play(e.strength > 0.5 ? 'bounceLoose' : 'bounce', { vol: Math.min(1, 0.3 + e.strength) * volScale, pan: e.x / 16 }); break;
      case 'rim': audio.play(e.strength > 0.45 ? 'rimHard' : 'rim', { vol: 0.5 + e.strength * 0.5, pan: e.side * 0.6 }); view.arena?.rimShake(e.side as 1 | -1, e.strength * 0.35); break;
      case 'board': audio.play('backboard', { vol: 0.5 + e.strength * 0.5, pan: e.side * 0.7 }); break;
      case 'net': audio.play('swish', { vol: 0.6 + e.strength * 0.4, pan: e.side * 0.6 }); view.arena?.netImpulse(e.side as 1 | -1, e.strength); break;
      case 'pass': audio.play('pass', { vol: 0.5 * volScale, pan: g.players[e.player].x / 16 }); if (e.oop) { audio.crowdBurst('ooh', 0.6); } break;
      case 'catch': audio.play('catch', { vol: 0.5 * volScale }); break;
      case 'jump': audio.play('jump', { vol: 0.35 * volScale, pan: g.players[e.player].x / 16 }); break;
      case 'land': if (e.hard) audio.play('land', { vol: 0.5 * volScale, pan: g.players[e.player].x / 16 }); break;
      case 'squeak': audio.play('squeak', { vol: 0.55 * volScale, pan: g.players[e.player].x / 16 }); break;
      case 'swipe': audio.play('pass', { vol: 0.28 * volScale, rate: 1.3, pan: g.players[e.player].x / 16 }); break;
      case 'turbo': audio.play('fireShot', { vol: 0.7 }); break;
      case 'steal': {
        audio.play('steal', { pan: g.players[e.player].x / 16 });
        excitement = Math.max(excitement, 0.6);
        audio.crowdBurst('cheer', 0.4);
        if (visible) {
          if (R() < 0.5) voice.sayRandom('steal_', R, { priority: 1 });
          hud.call(pick(['PICKPOCKET!', 'STOLEN!', 'SWIPED!']), `${pName(g, e.player)} STRIPS ${pName(g, e.victim)}`, 'small cool', 1.2);
        }
        break;
      }
      case 'intercept': audio.play('catch'); audio.crowdBurst('cheer', 0.35); if (visible) hud.call('PICKED OFF!', `${pName(g, e.player)} JUMPS THE LANE`, 'small cool', 1.1); break;
      case 'shove': {
        audio.play('shove', { pan: g.players[e.victim].x / 16 });
        if (e.knockdown) { audio.play('fall', { delay: 0.25, pan: g.players[e.victim].x / 16 }); }
        view.director.shake(e.knockdown ? 0.35 : 0.15);
        if (visible && e.knockdown && (e.hadBall || R() < 0.4)) {
          audio.crowdBurst(R() < 0.5 ? 'ooh' : 'gasp', 0.6);
          if (R() < 0.5) voice.sayRandom('shove_', R, { priority: 1 });
          hud.call(pick(['FLATTENED!', 'TIMBER!', 'BULLDOZED!']), `${pName(g, e.player)} ON ${pName(g, e.victim)}`, 'small', 1.1);
        }
        break;
      }
      case 'block': {
        audio.play('block', { vol: 1 });
        if (visible && SPEED <= 1) hitStop = e.dunk ? 0.12 : 0.07;
        excitement = Math.max(excitement, e.dunk ? 1 : 0.8);
        audio.crowdBurst('roar', e.dunk ? 1 : 0.7);
        view.director.shake(0.4);
        if (visible) {
          voice.sayRandom('block_', R, { priority: 3 });
          hud.call(e.dunk ? 'STUFFED!' : pick(['REJECTED!', 'DENIED!', 'SWATTED!']), `${pName(g, e.player)} ON ${pName(g, e.victim)}`, 'cool', 1.5, true);
          view.arena?.flashes(0.5);
        }
        break;
      }
      case 'goaltend': audio.play('whistle'); if (visible) { voice.say('goaltend', { priority: 3 }); hud.call('GOALTENDING!', `${pName(g, e.player)} TOUCHED IT ON THE WAY DOWN`, 'small danger', 1.6, true); } break;
      case 'shot': {
        const p = g.players[e.player];
        if (p.fire) audio.play('fireShot');
        if ((e.kind === 'three') && visible) audio.crowdBurst('ooh', 0.45);
        if (visible) {
          const s = playerScreen(g, e.player);
          if (s && s.vis) {
            const pct = Math.round(e.pct * 100);
            const grade = e.grade ? (e.grade === 'perfect' ? 'PERFECT' : e.grade === 'good' ? 'GOOD' : e.grade.toUpperCase().replace('WAY-', 'WAY ')) : '';
            const cont = e.contested > 0.6 ? 'SMOTHERED' : e.contested > 0.3 ? 'CONTESTED' : 'OPEN';
            const cls = e.pct >= 0.5 ? 'good' : e.pct < 0.3 ? 'bad' : '';
            const human = m.humans.includes(e.player);
            const kind = e.kind === 'layup' ? 'LAYUP' : e.kind === 'three' ? '3PT' : 'JUMPER';
            hud.tag(s.x, s.y, `${grade ? `<b>${grade}</b> · ` : ''}${kind} · ${cont} · ${pct}%`, cls + (human ? ' big' : ''), 1.6);
          }
        }
        break;
      }
      case 'miss': {
        if (visible) {
          audio.crowdBurst('aww', 0.35);
          if (e.airball) {
            voice.say('miss_3', { priority: 1 });
            hud.call('AIR BALL!', pName(g, e.player), 'small cool', 1.2);
            audio.crowdBurst('boo', 0.5);
          } else if (R() < 0.12) voice.say(pick(['miss_1', 'miss_2']), { priority: 0 });
          if (!e.airball && e.why !== 'BLOCKED') {
            const sp = view.project(tmpV.set(e.side * HOOP_X - e.side * 0.6, RIM_Y + 0.9, 0), hp);
            if (sp.vis) hud.tag(sp.x, sp.y, `<b>${e.why}</b>`, 'bad', 1.3);
          }
        }
        break;
      }
      case 'rebound': break;
      case 'dunkStart': {
        audio.play('turbo', { vol: 0.6 });
        if (visible && e.dunk !== 'twohand') {
          view.director.pushIn(sideOf(g, g.players[e.player].team), 1);
          audio.crowdBurst('ooh', 0.7);
        }
        break;
      }
      case 'slam': {
        audio.play('dunkSlam', { vol: 1, pan: e.side * 0.6 });
        view.slamFx(e.side);
        if (visible && SPEED <= 1) hitStop = 0.1;
        excitement = 1;
        audio.crowdBurst('roar', 1);
        view.arena?.crowdJump(e.side as 1 | -1, 1);
        if (visible && R() < 0.3) audio.play('airhorn', { delay: 0.7, vol: 0.6 });
        break;
      }
      case 'score': {
        const p = g.players[e.player];
        lastScore = { tick: g.tick, kind: e.kind };
        excitement = Math.max(excitement, e.kind === 'dunk' ? 1 : e.pts === 3 ? 0.85 : 0.6);
        if (e.kind !== 'dunk') audio.crowdBurst(e.pts === 3 ? 'roar' : 'cheer', e.pts === 3 ? 0.85 : 0.55);
        audio.play('scoreTick', { vol: 0.5 });
        setTimeout(() => view.director.releasePush(), 900);
        if (!visible) break;
        if (e.pts === 3) view.arena?.crowdJump(sideOf(g, e.team) as 1 | -1, 0.8);
        let prio = 0, name = '';
        if (e.buzzer) {
          qv(rv('buzzer_'), 5);
          hud.call('AT THE HORN!', `${p.def.short} · ${e.pts} POINTS`, 'fire', 2.0, true);
          prio = 5; name = `${p.def.short} · BUZZER BEATER`;
          view.arena?.flashes(1);
        } else if (e.kind === 'dunk') {
          const d = e.dunk ?? 'twohand';
          const word = pick(DUNK_CALLS[d] ?? DUNK_CALLS.twohand);
          const sub = e.oop && e.assist >= 0 ? `${pName(g, e.assist)} ➜ ${p.def.short}` : `${p.def.short} · ${DUNK_NAMES[d].toUpperCase()}`;
          hud.call(word, sub, e.fire ? 'fire' : '', 1.7, true);
          if (e.oop) qv(rv('oop_'), 4);
          else if (R() < 0.35) { qv(`name_${p.def.id}`, 4); qv(rv('dunk_'), 4); }
          else qv(rv('dunk_'), 4);
          prio = d === 'twohand' ? 1 : d === 'tomahawk' || d === 'reverse' ? 2 : 3;
          if (e.oop) prio = 4;
          name = e.oop && e.assist >= 0 ? `${pName(g, e.assist)} TO ${p.def.short} · ALLEY-OOP` : `${p.def.short} · ${DUNK_NAMES[d].toUpperCase()}`;
        } else if (e.pts === 3) {
          qv(rv('three_'), 3);
          hud.call(pick(['SPLASH!', 'LONG RANGE!', 'BANG!', 'FROM WAY OUT!']), `${p.def.short} · 3 POINTS`, e.fire ? 'fire' : '', 1.5);
        } else if (e.kind === 'layup') {
          if (R() < 0.3) qv('layup_1', 1);
        } else if (e.swish && R() < 0.35) {
          qv(rv('swish_'), 1);
        }
        if (e.lucky && !e.buzzer) { const s = playerScreen(g, e.player); if (s) hud.tag(s.x, s.y - 30, '<b>ROLLED IN!</b>', 'good', 1.3); }
        if (e.fire && !e.buzzer) qv('firescore_1', 2);
        // replay?
        const gap = m.kind === 'film' ? 7.5 : m.kind === 'play' ? 30 : 22;
        if (prio >= 2 && g.time - lastReplayAt > gap && (g.clock > 3 || e.buzzer) && SPEED <= 1) {
          pendingReplay = { tick: g.tick, name, side: sideOf(g, e.team), prio, player: e.player };
        }
        break;
      }
      case 'warm': if (visible) { qv('warm_1', 2); hud.call('GETTING WARM', `${pName(g, e.player)} · 2 STRAIGHT`, 'fire small', 1.4); } break;
      case 'fireOn': {
        const p = g.players[e.player];
        audio.play('fireIgnite'); audio.setFire(true);
        if (visible) audio.play('organ', { delay: 1.6, vol: 0.7 });
        excitement = 1;
        if (visible) {
          qv(rv('fire_'), 5);
          hud.call('IGNITION!', `${p.def.short} IS RED HOT`, 'fire', 2.2, true);
          view.fireBurst(p.x, p.y, p.z);
          if (pendingReplay) pendingReplay.prio += 2;
          else if (lastScore && lastScore.tick === g.tick && g.time - lastReplayAt > 5 && g.clock > 3 && SPEED <= 1 && (m.kind !== 'play' || lastScore.kind === 'dunk')) {
            pendingReplay = { tick: g.tick, name: `${p.def.short} CATCHES FIRE`, side: sideOf(g, p.team), prio: 5, player: e.player };
          }
        }
        break;
      }
      case 'fireOff': {
        const any = g.players.some(q => q.fire);
        if (!any) audio.setFire(false);
        if (visible) { vtail.push('fireout_1'); hud.call("FIRE'S OUT", pName(g, e.player), 'cool small', 1.2); }
        break;
      }
      case 'shotClock': audio.play('shotClockBeep'); if (visible) { voice.say('shotclock', { priority: 3 }); hud.call('SHOT CLOCK!', `${g.teams[e.team].name.toUpperCase()} TURN IT OVER`, 'danger small', 1.5, true); } break;
      case 'buzzer': audio.play('buzzer'); break;
      case 'tipoff': {
        audio.play('whistle', { vol: 0.6 });
        if (visible) {
          hud.hideCard(); hud.showScoreboard(true); voice.say('tipoff', { priority: 2 });
          const hj = m.humans.find(h => h >= 0 && (g.jumperOf(0).i === h || g.jumperOf(1).i === h));
          if (hj !== undefined) hud.call('JUMP BALL', `${hj === m.humans[0] ? '1P' : '2P'}: PRESS SHOOT AS THE BALL PEAKS`, 'small', 1.4);
        }
        break;
      }
      case 'tipWon': break;
      case 'periodEnd': {
        if (!visible) break;
        const q = e.period;
        const tied = g.score[0] === g.score[1];
        if (q >= 4 && tied) { voice.say('overtime', { priority: 5, delay: 1.2 }); hud.call('OVERTIME!', 'ALL TIED UP', 'fire', 2.2, true); }
        else if (q < 4) { voice.say(PERIOD_VOICE[q - 1], { priority: 5, delay: 1.0 }); hud.call(q === 2 ? 'HALFTIME' : `END OF ${g.periodLabel}`, '', 'small', 1.8); }
        break;
      }
      case 'phase': {
        if (e.phase === 'break' && visible) { hud.breakCard(g); audio.music('break'); view.director.orbitCenter.set(0, 0, 0); view.director.setMode('orbit'); }
        if ((e.phase === 'inbound' || e.phase === 'tipoff') && visible) {
          if (view.director.mode === 'orbit') { hud.hideCard(); audio.music(null); view.director.setMode('broadcast'); }
          if (view.director.mode === 'intro') { view.director.setMode('broadcast'); }
        }
        if (e.phase === 'tipoff' && visible) { hud.hideCard(); audio.music(null, { fade: 1.5 }); if (view.director.mode !== 'broadcast') view.director.setMode('broadcast'); }
        break;
      }
      case 'final': {
        if (!visible) { if (m.kind === 'attract') setTimeout(() => { if (attract === m) startAttract(); }, 3000); break; }
        voice.say('final', { priority: 6, delay: 0.8 });
        audio.crowdBurst('roar', 1);
        hud.call('FINAL!', `${g.teams[e.winner].city.toUpperCase()} ${g.teams[e.winner].name.toUpperCase()} WIN`, 'fire', 2.6, true);
        finalShownAt = realTime;
        break;
      }
      case 'leadChange': if (visible && g.quarter >= 4 && g.clock < 40) voice.say('comeback', { priority: 1 }); break;
    }
  }
}

// ------------------------------------------------------------------ main loop
let lastT = performance.now();
let menuTick = 0;
const PERF = params.has('perf');
let perfEl: HTMLElement | null = null, perfAcc = 0, perfN = 0, perfMax = 0, perfFrames = 0, perfT0 = performance.now();
if (PERF) { perfEl = document.createElement('div'); perfEl.style.cssText = 'position:fixed;left:8px;top:80px;z-index:99;font:12px monospace;background:rgba(0,0,0,.6);padding:4px 8px;color:#0f0'; document.body.appendChild(perfEl); }
const MANUAL = params.has('manual'); // testing aid: frames are advanced by __hoops._advance(dt)
let manualNow = 0;
function frame(now: number) {
  if (!MANUAL) requestAnimationFrame(frame);
  const c0 = performance.now();
  if (!MANUAL) view.noteFrame(Math.min(0.25, (now - lastT) / 1000));
  frameInner(now);
  if (PERF && perfEl) {
    const c = performance.now() - c0; perfAcc += c; perfN++; perfMax = Math.max(perfMax, c); perfFrames++;
    if (now - perfT0 > 1000) {
      const info = view.renderer.info.render;
      perfEl.textContent = `fps ${(perfFrames * 1000 / (now - perfT0)).toFixed(0)}  cpu avg ${(perfAcc / perfN).toFixed(2)}ms max ${perfMax.toFixed(1)}ms  calls ${info.calls} tris ${(info.triangles / 1e6).toFixed(2)}M`;
      perfAcc = 0; perfN = 0; perfMax = 0; perfFrames = 0; perfT0 = now;
    }
  }
}
function frameInner(now: number) {
  let dt = (now - lastT) / 1000; lastT = now;
  if (!(dt > 0)) dt = 0; if (dt > 0.1) dt = 0.1;
  realTime += dt;
  input.poll();
  menus.update(dt);
  const m = match ?? attract;
  if (!m) return;
  const g = m.game;

  if (replay) { runReplay(m, paused ? 0 : dt); return; }

  if (hitStop > 0) { hitStop -= dt; }
  else if (!paused && !FREEZE) {
    acc += dt * (m.kind === 'demo' || m.kind === 'attract' ? SPEED : 1);
    let steps = 0;
    while (acc >= DT && steps < 64 * SPEED) {
      copySnap(curSnap, prevSnap);
      g.step();
      const evs = g.events.slice();
      g.events.length = 0;
      handleEvents(m, evs);
      ring.push(g, evs);
      capture(g, curSnap);
      acc -= DT; steps++;
      // start a pending replay once the celebration has played a moment
      if (pendingReplay && ((g.phase === 'scored' || g.phase === 'periodEnd') && g.phaseT >= 0.95 || g.phase === 'inbound' || g.phase === 'final') && m.kind !== 'attract') {
        startReplay(m);
        if (replay) break;
      }
    }
    if (steps >= 64 * SPEED) acc = 0;
  }
  lerpSnap(prevSnap, curSnap, Math.min(1, acc / DT), disp);
  if (g.phase === 'final') celebrateOverride(g, disp);
  excitement += ((0.36 + closeness(g)) - excitement) * Math.min(1, dt * 0.35);
  if (m.kind !== 'attract' && !paused) {
    ambientT -= dt;
    if (ambientT <= 0) {
      ambientT = 9 + Math.random() * 8;
      if (g.phase === 'live' && g.possession === 1 && Math.random() < 0.5) audio.crowdBurst('chant', 0.5 + closeness(g));
      else if (g.phase === 'inbound' || g.phase === 'scored') audio.crowdBurst('clap', 0.4);
    }
  }
  audio.setCrowd(m.kind === 'attract' ? excitement * 0.55 : excitement);
  {
    let mv = 0;
    if (g.phase === 'live') for (const p of g.players) mv += Math.min(1, Math.hypot(p.vx, p.vz) / 8);
    audio.setSqueakDensity(m.kind === 'attract' ? mv * 0.05 : mv * 0.12);
  }

  // camera mode bookkeeping
  const d = view.director;
  if (m.kind !== 'attract') {
    if (g.phase === 'pregame' && d.mode !== 'intro') d.setMode('intro');
    if (g.phase === 'final' && finalShownAt >= 0 && realTime - finalShownAt > 2.2 && d.mode !== 'final') {
      const w = g.winner;
      const a = g.players[w * 2], b2 = g.players[w * 2 + 1];
      d.orbitCenter.set((a.x + b2.x) / 2, 0, (a.z + b2.z) / 2);
      d.setMode('final');
      view.confetti(d.orbitCenter.x);
      audio.music('final');
      showFinal(m);
    }
  } else {
    if (d.mode !== 'broadcast') d.setMode('broadcast');
  }

  if (view.arena) {
    view.arena.setScoreboard({ homeAbbr: m.cfg.home.abbr, awayAbbr: m.cfg.away.abbr, homeScore: g.score[0], awayScore: g.score[1], period: g.phase === 'final' ? 'FINAL' : g.periodLabel, clock: fmtClock(g.clock) });
    view.arena.setShotClock((g.phase === 'live' || g.phase === 'inbound') && g.possession >= 0 ? Math.ceil(Math.max(0, g.shotClock)) : null);
  }
  view.render(disp, dt, paused && !FREEZE ? 0 : dt, excitement);
  if (!splashGone) { splashGone = true; requestAnimationFrame(() => { document.getElementById('splash')?.classList.add('gone'); setTimeout(() => document.getElementById('splash')?.remove(), 800); }); }
  if (m.kind !== 'attract') {
    hud.update(g, realTime);
    updateMeter(m);
    for (let k = 0; k < 2; k++) {
      const hi = m.humans[k];
      if (hi < 0 || g.phase === 'final') { hud.edgeMarker(k, 0, 0, true, '', '#fff'); continue; }
      const pl = disp.players[hi];
      view.project(tmpV.set(pl.x, pl.y + 1.2, pl.z), hp);
      hud.edgeMarker(k, hp.x, hp.y, hp.vis, k === 0 ? '1P' : '2P', k === 0 ? '#ff3b30' : '#2f80ff');
    }
    if (hintUntil > 0 && realTime > hintUntil) { hintUntil = 0; hud.hint(null); }
  }
  void menuTick;
}

function closeness(g: Game) {
  if (g.quarter < 4) return 0;
  const diff = Math.abs(g.score[0] - g.score[1]);
  const late = g.quarter > 4 ? 1 : Math.max(0, 1 - g.clock / 120);
  return Math.max(0, (1 - diff / 10)) * late * 0.35;
}

function celebrateOverride(g: Game, s: Snap) {
  for (let i = 0; i < 4; i++) {
    const ps = s.players[i];
    if ((i >> 1) === g.winner && ps.act === 'none' && ps.y <= 0) {
      ps.act = 'celebrate'; ps.actDur = 1.2; ps.actT = (realTime + i * 0.37) % 1.2;
    }
  }
}

function updateMeter(m: Match) {
  const g = m.game;
  let shown = false;
  for (const hi of m.humans) {
    if (hi < 0) continue;
    const p = g.players[hi];
    if (p.act === 'jumpshot' && (!p.released || p.actT - p.releaseT < 0.45)) {
      const s = playerScreen(g, hi);
      if (s && s.vis) {
        const tot = JS_GATHER + JS_AIR;
        const f = p.released ? p.releaseT / tot : p.actT / tot;
        hud.setMeter(s.x + 46, s.y + 60, f, JS_APEX / tot, p.released ? (p.shotGrade ?? '') : '');
        shown = true;
      }
    }
  }
  if (!shown) hud.setMeter(0, 0, null);
}

function showFinal(m: Match) {
  const isPlay = m.kind === 'play';
  hud.finalCard(m.game, isPlay || m.kind === 'demo'
    ? `<button class="mbtn sel" data-act="rematch">REMATCH<small>Space / A</small></button><button class="mbtn" data-act="menu">MAIN MENU<small>Esc / B</small></button>`
    : '');
  menus.finalButtons((act) => { if (act === 'rematch') rematch(); else toMenu(); });
}

// ------------------------------------------------------------------ replays
function startReplay(m: Match) {
  const pr = pendingReplay!;
  pendingReplay = null;
  const g = m.game;
  const since = g.tick - pr.tick;
  const pre = 120, post = Math.min(since, 40);
  const frames = ring.extract(pre + since);
  if (frames.length < 60) return;
  const slamIdx = frames.length - 1 - since;
  const endIdx = Math.min(frames.length - 1, slamIdx + post);
  frames.length = endIdx + 1;
  lastReplayAt = g.time;
  const shot = (R() * 3) | 0;
  replay = { frames, t: Math.max(0, slamIdx - 84), slamIdx, name: pr.name, side: pr.side, shot, after: 0, endT: endIdx, firedTo: Math.max(0, slamIdx - 84) };
  const p = g.players[pr.player];
  view.director.replaySide = pr.side;
  view.director.replayShot = shot;
  view.director.replayFocus.set(p.x, p.y, p.z);
  view.director.setMode('replay', true);
  hud.replay(true, pr.name);
  hud.showScoreboard(false);
  audio.crowdBurst('cheer', 0.5);
}

function runReplay(m: Match, dt: number) {
  const r = replay!;
  const dist = (r.t - r.slamIdx) / 60;
  const speed = dist < -0.55 ? 0.62 : dist < 0.2 ? 0.33 : 0.62;
  const prevT = r.t;
  r.t += dt * 60 * speed;
  const i0 = Math.min(r.frames.length - 1, Math.floor(r.t));
  const i1 = Math.min(r.frames.length - 1, i0 + 1);
  lerpSnap(r.frames[i0], r.frames[i1], r.t - i0, disp);
  // replay sounds of the big moments
  for (let k = Math.floor(prevT) + 1; k <= i0; k++) {
    for (const e of r.frames[k].events) {
      if (e.t === 'slam') { audio.play('dunkSlam', { rate: 0.75, vol: 0.9 }); view.slamFx(e.side); }
      else if (e.t === 'net') audio.play('swish', { rate: 0.8, vol: 0.7 });
      else if (e.t === 'rim') audio.play('rim', { rate: 0.8, vol: 0.6 });
      else if (e.t === 'block') audio.play('block', { rate: 0.8 });
    }
  }
  const p = disp.players;
  // follow the most active player near the hoop
  let fi = 0, best = 1e9;
  for (let i = 0; i < 4; i++) { const dd = Math.abs(p[i].x - r.side * HOOP_X) + Math.abs(p[i].z) - p[i].y * 2; if (dd < best) { best = dd; fi = i; } }
  view.director.replayFocus.lerp(tmpV.set(p[fi].x, p[fi].y, p[fi].z), Math.min(1, dt * 3));
  view.render(disp, dt, dt * speed, Math.max(0.7, excitement));
  if (r.t >= r.endT || skipReplay) {
    skipReplay = false;
    replay = null;
    hud.replay(false);
    hud.showScoreboard(true);
    view.director.setMode('broadcast', true);
    view.director.releasePush();
  }
  hud.update(m.game, realTime);
}
let skipReplay = false;
let titleSaid = false;
input.onAnyPress = (code) => {
  audio.ctx.resume().catch(() => {});
  if (!titleSaid && !match) { titleSaid = true; setTimeout(() => { if (!match) voice.say('title', { priority: 1 }); }, 150); }
  if (replay && match && match.kind === 'play') skipReplay = true;
  if (match && match.kind === 'play' && !paused && code !== 'Escape' && code !== 'KeyP' && !code.endsWith('Start')) {
    if (match.game.skipDeadTime()) input.clearEdges();
  }
  if ((code === 'Escape' || code === 'KeyP' || code.endsWith('Start')) && match && match.kind !== 'film' && !match.game.done) {
    paused = !paused;
    audio.setPaused(paused);
    input.clearEdges();
    if (paused) menus.showPause(); else menus.hidePause();
  }
};

// ------------------------------------------------------------------ UI scale (designed for 1080p)
function uiScale() {
  const z = Math.max(0.55, Math.min(1.6, Math.min(innerHeight / 1080, innerWidth / 1920)));
  for (const sel of ['.hud', '.menu', '.pause']) document.querySelectorAll<HTMLElement>(sel).forEach(e => { e.style.zoom = String(z); });
  hud.zoom = z;
}
addEventListener('resize', uiScale);
uiScale();

// ------------------------------------------------------------------ go
if (FILM) {
  document.body.style.cursor = 'none';
  const cfg = demoConfig(FILM_SEED);
  cfg.pregameSeconds = 4.6;
  startMatch('film', cfg, [-1, -1]);
  match!.kind = 'film';
} else if (DEMO !== null) {
  const cfg = demoConfig(DEMO || '1');
  startMatch('demo', cfg, [-1, -1]);
  const skip = Number(params.get('skip') || 0);
  const mm = match as Match | null;
  if (skip > 0 && mm) {
    // testing aid: fast-forward the simulation silently
    const g = mm.game;
    while (g.time < skip && !g.done) { copySnap(curSnap, prevSnap); g.step(); ring.push(g, g.events); capture(g, curSnap); g.events.length = 0; }
    hud.hideCard(); hud.showScoreboard(true); audio.music(null);
    view.director.setMode('broadcast', true);
    const pushSide = params.get('push');
    if (pushSide) view.director.pushIn(+pushSide, 1);
    const cam = params.get('cam');
    if (cam === 'replay') { view.director.replaySide = +(params.get('side') || 1); view.director.replayShot = +(params.get('shot') || 0); view.director.setMode('replay', true); }
  }
} else {
  startAttract();
  menus.showTitle();
  audio.music('menu');
}
if (!MANUAL) requestAnimationFrame(frame);

export { GAME_TITLE, TEAMS, hashSeed, RIM_Y };
export type { Difficulty, TeamDef };
