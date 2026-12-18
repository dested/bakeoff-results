import { makeAttrs } from './attrs.js';

export function newInput() {
  return { mx: 0, mz: 0, turbo: false, shoot: false, shootP: false, pass: false, shove: false };
}

export function newStats() {
  return { pts: 0, fgm: 0, fga: 0, threes: 0, threeAtt: 0, dunks: 0, reb: 0, stl: 0, blk: 0, shv: 0, ast: 0, to: 0, oop: 0 };
}

export class Player {
  constructor(idx, team, slot, pd) {
    this.idx = idx; this.team = team; this.slot = slot; this.pd = pd;
    this.a = makeAttrs(pd); this.H = pd.look.height;
    this.name = pd.name; this.short = pd.short;
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.yaw = 0;
    this.st = 'free'; this.stT = 0;
    this.turbo = 100; this.turboLock = false; this.turboCd = 0; this.usingTurbo = false;
    this.hasBall = false; this.holdT = 0;
    this.input = newInput();
    this.buf = { shoot: -9, pass: -9, shove: -9 };
    this.human = -1;
    this.aiLevel = 1;
    this.fire = false; this.streak = 0; this.fireT = 0;
    this.hit = 0;
    this.stats = newStats();
    // cooldown timers
    this.swipeCd = 0; this.shoveCd = 0; this.noCatch = 0; this.immune = 0; this.landT = 0; this.protectT = 0;
    this.celebT = 0; this.celeb = 0;
    // dribble
    this.dribPh = 0; this.dribHand = 1;
    // action scratch
    this.air = null; this.sh = null; this.dk = null; this.ps = null; this.sw = null; this.shv = null; this.dash = null; this.oop = null;
    this.fallT = 0; this.fallDur = 1.15; this.fallDir = -1;
    this.lastDunk = null;
    this.defender = -1;
    this.hx = new Float32Array(48); this.hz = new Float32Array(48); this.hvx = new Float32Array(48); this.hvz = new Float32Array(48); this.hi = 0;
    // render-facing fields
    this.anim = 'loco'; this.animT = 0; this.animDur = 1; this.phase = 0; this.dunkId = null; this.relT = -1;
    this.stance = 'neutral'; this.ballMode = 0; this.bx = 0; this.by = 0; this.bz = 0;
    this.grip = 0; this.gx = 0; this.gy = 0; this.gz = 0;
    this.lean = 0; this.speed = 0;
    this.ai = { t: 0, noPassT: 0, intentPoss: -1, intent: 'attack', intentT: 0, dunkMood: false, onBall: false, plan: null, planT: 0, stealCd: 0, shoveCd: 0, blockT: -1, releaseAt: 0, react: 0, spot: null, spotT: 0, jumpT: -1, tgt: null };
  }
}
