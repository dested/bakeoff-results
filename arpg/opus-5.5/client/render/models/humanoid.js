// Procedural humanoid rig: skeleton of pivot groups + channel-based pose blending.
import { Rig, grp, M, G, PI, TAU, clamp01, lerp, smooth, seg, sseg, easeOut, easeOut3, easeIn, bump } from './core.js';

const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;

let n = 0;
export const BY = n++, BZ = n++, BX = n++, BRX = n++, BRY = n++, BRZ = n++, MRX = n++,
  HY = n++, HRX = n++, HRY = n++, HRZ = n++,
  SRX = n++, SRY = n++, SRZ = n++,
  NRX = n++, NRY = n++, NRZ = n++,
  LSX = n++, LSY = n++, LSZ = n++, LEX = n++, LWX = n++, LWZ = n++,
  RSX = n++, RSY = n++, RSZ = n++, REX = n++, RWX = n++, RWZ = n++,
  LLX = n++, LLZ = n++, LKX = n++, LFX = n++,
  RLX = n++, RLZ = n++, RKX = n++, RFX = n++,
  XA = n++, XB = n++, XC = n++;
export const NCH = n;

export const DEF_P = {
  thigh: 0.4, shin: 0.38, ankle: 0.07, legX: 0.12,
  spineLen: 0.56, shX: 0.29, shDrop: 0.08, upper: 0.3, fore: 0.28,
  neck: 0.07, headR: 0.2, headZ: 0, hand: 1,
  chestW: 0.5, waistW: 0.38, hipW: 0.36, depth: 0.28,
  limb: 1, lean: 0, headLean: 0,
};

function lerpArr(b, a, w) {
  if (w <= 0) return;
  if (w >= 1) { b.set(a); return; }
  for (let i = 0; i < NCH; i++) b[i] += (a[i] - b[i]) * w;
}

export class Humanoid extends Rig {
  constructor(kind, P, opt = {}) {
    super(kind);
    P = this.P = Object.assign({}, DEF_P, P);
    P.hipY = P.thigh + P.shin + P.ankle;
    this.style = opt.style || 'normal';
    this.wtype = opt.wtype || 'none';
    this.shield = !!opt.shield;
    this.fallDir = opt.fallDir || -1;
    this.legAmp = opt.legAmp || 1;
    this.b = new Float32Array(NCH);
    this.a = new Float32Array(NCH);
    this.w = new Float32Array(NCH);
    this.dirY = 0; this.dirRX = 0; this.dirRY = 0;
    this.stabL = 0; this.stabR = 0;
    this.hooks = [];
    this.specials = null; // optional (a, p, t) => void overriding 'special'
    this.ph0 = opt.ph0 || 0;
    const sk = (this.sk = {});
    const midY = P.hipY * 0.75;
    sk.mid = grp(this.body, 0, midY, 0);
    sk.content = grp(sk.mid, 0, -midY, 0);
    sk.hips = grp(sk.content, 0, P.hipY, 0);
    sk.spine = grp(sk.hips, 0, 0.04, 0);
    sk.head = grp(sk.spine, 0, P.spineLen + P.neck, P.headZ);
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      const sh = (sk['sh' + s] = grp(sk.spine, sx * P.shX, P.spineLen - P.shDrop, 0));
      sh.rotation.order = 'YXZ';
      sk['el' + s] = grp(sh, 0, -P.upper, 0);
      sk['ha' + s] = grp(sk['el' + s], 0, -P.fore, 0);
      const lg = (sk['lg' + s] = grp(sk.hips, sx * P.legX, 0, 0));
      sk['kn' + s] = grp(lg, 0, -P.thigh, 0);
      sk['ft' + s] = grp(sk['kn' + s], 0, -P.shin, 0);
    }
    for (const k in sk) sk[k].userData.bone = true;
    this.body.userData.bone = true;
    this.height = P.hipY + 0.04 + P.spineLen + P.neck + P.headR * 1.9;
    this.radius = max(0.35, P.chestW * 0.75);
    this.size = P.hipY / 0.85;
  }

  // ---------------------------------------------------------------- frame
  pose(dt, st) {
    const b = this.b, t = this.time;
    b.fill(0);
    this.dirY = this.dirRX = this.dirRY = 0;
    this.idlePose(b, t);
    if (this.moveW > 0.002) {
      const w = this.w;
      w.set(b);
      this.walkPose(w, this.phase + this.ph0, t);
      lerpArr(b, w, this.moveW);
    }
    if (this.act && !this.dead) {
      const a = this.a;
      a.set(b);
      const ww = this.actionPose(a, this.act, this.actP, t);
      lerpArr(b, a, ww == null ? this.actW() : ww);
    }
    const hw = this.hitW;
    if (hw > 0) this.hitPose(b, hw);
    if (this.dead) {
      const a = this.a;
      a.set(b);
      const dp = this.deathP;
      this.deathPose(a, dp);
      lerpArr(b, a, min(1, dp * 6));
    }
    this.apply(b);
    for (let i = 0; i < this.hooks.length; i++) this.hooks[i](dt, this, st);
  }

  apply(b) {
    const sk = this.sk, P = this.P;
    this.body.position.set(b[BX], b[BY] + this.dirY, b[BZ]);
    this.body.rotation.set(b[BRX], b[BRY] + this.dirRY, b[BRZ]);
    sk.mid.rotation.x = b[MRX] + this.dirRX;
    sk.hips.position.y = P.hipY + b[HY];
    sk.hips.rotation.set(b[HRX], b[HRY], b[HRZ]);
    sk.spine.rotation.set(b[SRX] + P.lean, b[SRY], b[SRZ]);
    sk.head.rotation.set(b[NRX] + P.headLean, b[NRY], b[NRZ]);
    const pitch = b[HRX] + b[SRX] + P.lean;
    sk.shL.rotation.set(b[LSX], b[LSY], b[LSZ]);
    sk.elL.rotation.x = b[LEX];
    sk.haL.rotation.set(b[LWX] - this.stabL * (pitch + b[LSX] + b[LEX]), 0, b[LWZ]);
    sk.shR.rotation.set(b[RSX], b[RSY], b[RSZ]);
    sk.elR.rotation.x = b[REX];
    sk.haR.rotation.set(b[RWX] - this.stabR * (pitch + b[RSX] + b[REX]), 0, b[RWZ]);
    sk.lgL.rotation.set(b[LLX], 0, b[LLZ]);
    sk.knL.rotation.x = b[LKX];
    sk.ftL.rotation.x = b[LFX];
    sk.lgR.rotation.set(b[RLX], 0, b[RLZ]);
    sk.knR.rotation.x = b[RKX];
    sk.ftR.rotation.x = b[RFX];
  }

  // ---------------------------------------------------------------- base poses
  holdPose(b) {
    const wt = this.wtype;
    this.stabR = 0; this.stabL = 0;
    if (wt === 'melee' || wt === 'wand' || wt === 'hammer') { b[RSX] = -0.25; b[REX] = -0.6; b[RWX] = wt === 'hammer' ? -0.3 : 0.1; }
    else if (wt === 'staff' || wt === 'spear' || wt === 'scythe') { this.stabR = 1; b[RSX] = -0.12; b[REX] = -0.7; b[RSZ] = -0.22; b[RWX] = 0.08; }
    else if (wt === 'bow') { this.stabL = 1; b[LSX] = -0.15; b[LEX] = -0.45; b[LWX] = 0.35; b[LSZ] = 0.2; }
    else if (wt === 'crossbow') { this.stabR = 1; b[RSX] = -0.35; b[REX] = -1.15; b[RSZ] = -0.05; b[LSX] = -0.5; b[LEX] = -1.2; b[LSY] = -0.25; b[RWX] = 0.05; }
    else if (wt === 'claw') { b[RSX] = -0.15; b[LSX] = -0.15; b[REX] = -0.35; b[LEX] = -0.35; }
    if (this.shield) { b[LSX] = -0.3; b[LEX] = -1.2; b[LSZ] = 0.28; b[LSY] = 0.1; }
    if (this.lanternL) { this.stabL = 1; b[LSX] = -0.35; b[LEX] = -0.75; b[LSZ] = 0.2; }
  }

  idlePose(b, t) {
    const br = sin(t * 1.7 + this.ph0 * 3);
    const st = this.style;
    b[SRX] = 0.025 * br;
    b[NRX] = -0.03 * br;
    b[LSZ] = 0.13 + 0.025 * br;
    b[RSZ] = -0.13 - 0.025 * br;
    b[LSX] = 0.04; b[RSX] = 0.04;
    b[LEX] = -0.2; b[REX] = -0.2;
    b[LLZ] = 0.05; b[RLZ] = -0.05;
    this.holdPose(b);
    if (st === 'shamble') {
      b[NRX] = -0.45 + 0.05 * br;
      b[NRZ] = 0.15 * sin(t * 0.7 + this.ph0);
      b[LSX] = -0.3 + 0.08 * sin(t * 1.3); b[RSX] = -0.25 + 0.08 * sin(t * 1.1 + 1);
      b[LEX] = -0.3; b[REX] = -0.25;
      b[SRZ] = 0.08 * sin(t * 0.9);
      b[LKX] = 0.25; b[RKX] = 0.25; b[LLX] = -0.15; b[RLX] = -0.15; b[HY] = -0.03;
    } else if (st === 'heavy') {
      b[SRX] += 0.04 * br; b[HY] = -0.02 * (1 + br);
      b[LKX] = 0.15; b[RKX] = 0.15; b[LLX] = -0.08; b[RLX] = -0.08; b[LLZ] = 0.12; b[RLZ] = -0.12;
      b[LSZ] += 0.12; b[RSZ] -= 0.12;
    } else if (st === 'jerky') {
      const tq = Math.floor(t * 6) / 6;
      b[LSZ] = 1.35 + 0.05 * sin(tq * 2.1); b[RSZ] = -1.35 + 0.05 * sin(tq * 1.7);
      b[LEX] = -0.15; b[REX] = -0.25; b[LSX] = 0; b[RSX] = 0;
      b[NRZ] = 0.32 + 0.08 * sin(tq * 1.3);
      b[NRX] = 0.15;
      b[LLZ] = 0.02; b[RLZ] = -0.02;
      const tw = (t * 0.6 + this.ph0) % 3;
      if (tw < 0.18) { b[NRY] = 0.5 * sin(tw * 60); b[RSX] = -0.3 * sin(tw * 50); }
    } else if (st === 'stoop') {
      b[NRX] = -0.4; b[LKX] = 0.18; b[RKX] = 0.18; b[LLX] = -0.1; b[RLX] = -0.1;
    } else if (st === 'hop') {
      b[HY] = -0.06 + 0.015 * br; b[LKX] = 0.45; b[RKX] = 0.45; b[LLX] = -0.25; b[RLX] = -0.25; b[LFX] = -0.2; b[RFX] = -0.2;
      b[NRX] = -0.2; b[LSZ] = 0.4; b[RSZ] = -0.4; b[LEX] = -0.8; b[REX] = -0.8;
      b[LSX] = -0.2; b[RSX] = -0.2;
    }
  }

  walkPose(w, ph, t) {
    const v = this.spd / this.size;
    const run = this.style === 'normal' || this.style === 'robe' ? clamp01((v - 3.2) / 2.3) : 0;
    this.strideLen = lerp(1.55, 2.5, run) * this.size * (this.style === 'heavy' ? 1.15 : this.style === 'shamble' ? 0.75 : 1);
    const s = sin(ph), c = cos(ph);
    const st = this.style;
    let A = lerp(0.5, 0.82, run) * this.legAmp, K = lerp(0.75, 1.4, run);
    if (st === 'robe') A *= 0.65;
    if (st === 'stoop') { A *= 0.55; K *= 0.7; }
    if (st === 'jerky') {
      const q = Math.floor(ph / (PI / 4)) * (PI / 4);
      const sq = sin(q);
      w[LLX] = -0.35 * sq; w[RLX] = 0.35 * sq; w[LKX] = 0.05; w[RKX] = 0.05;
      w[BY] = 0.12 * abs(sin(q * 1)) ;
      w[SRZ] = 0.15 * sq; w[NRZ] += 0.2 * sin(q * 0.5);
      w[LSX] = 0.2 * sq; w[RSX] = -0.2 * sq;
      return;
    }
    if (st === 'shamble') {
      const ph2 = ph + 0.45 * sin(ph);
      const s2 = sin(ph2), c2 = cos(ph2);
      w[LLX] = -0.42 * s2 - 0.1; w[RLX] = 0.25 * s2 - 0.1;
      w[LKX] = 0.25 + 0.6 * max(0, c2); w[RKX] = 0.3 + 0.15 * max(0, -c2);
      w[RFX] = 0.3;
      w[HRZ] = 0.1 * s2; w[SRZ] = -0.14 * s2; w[HRY] = 0.1 * s2;
      w[BY] = 0.035 * c2 * c2 - 0.04;
      w[LSX] = -0.35 + 0.3 * sin(ph2 - 1.2); w[RSX] = -0.3 - 0.3 * sin(ph2 - 1.2);
      w[LEX] = -0.3 - 0.15 * max(0, sin(ph2)); w[REX] = -0.3;
      w[NRX] = -0.5; w[NRZ] = 0.12 * s2;
      return;
    }
    w[LLX] = -A * s; w[RLX] = A * s;
    w[LKX] = 0.1 + K * max(0, c); w[RKX] = 0.1 + K * max(0, -c);
    w[LFX] = -(w[LLX] + w[LKX]) * 0.75; w[RFX] = -(w[RLX] + w[RKX]) * 0.75;
    w[HRY] = 0.12 * s; w[SRY] = -0.15 * s; w[HRZ] = 0.035 * c;
    w[BY] = lerp(0.035, 0.07, run) * c * c - 0.015 - run * 0.05;
    w[SRX] += lerp(0.05, 0.28, run);
    w[NRX] -= lerp(0.0, 0.18, run);
    let Aa = lerp(0.45, 0.85, run);
    if (st === 'heavy') {
      w[BY] = -0.09 * (s * s) * (s * s) - 0.02;
      w[HRZ] = 0.1 * s; w[SRZ] = -0.06 * s; w[SRX] += 0.08;
      Aa = 0.35;
    }
    if (st === 'hop') {
      w[BY] = 0.1 * abs(s) - 0.04; w[SRX] += 0.15; Aa = 0.5;
      w[LKX] += 0.3; w[RKX] += 0.3;
    }
    if (st === 'stoop') { Aa *= 0.5; w[BY] *= 0.5; }
    const wt = this.wtype;
    const busyR = wt === 'staff' || wt === 'crossbow' || wt === 'spear' || wt === 'scythe';
    const busyL = this.shield || wt === 'crossbow' || this.lanternL;
    if (!busyR) { w[RSX] = -Aa * s + (wt === 'melee' || wt === 'wand' ? -0.25 : 0); w[REX] = lerp(-0.35, -1.35, run) - 0.25 * max(0, -s) + (wt === 'melee' ? -0.3 : 0); }
    else w[RSX] += -0.12 * s;
    if (!busyL) { w[LSX] = Aa * s; w[LEX] = lerp(-0.35, -1.35, run) - 0.25 * max(0, s); }
    else w[LSX] += 0.12 * s;
    if (wt === 'bow') { w[LSX] = Aa * s * 0.6 - 0.1; }
  }

  hitPose(b, h) {
    b[SRX] -= 0.32 * h; b[NRX] -= 0.35 * h; b[BZ] -= 0.07 * h;
    b[LSZ] += 0.3 * h; b[RSZ] -= 0.3 * h; b[LSX] -= 0.25 * h; b[RSX] -= 0.2 * h;
    b[SRZ] += 0.12 * h; b[HY] -= 0.04 * h; b[LKX] += 0.15 * h; b[RKX] += 0.15 * h;
  }

  deathPose(a, dp) {
    const d = this.fallDir;
    const fall = easeIn(seg(dp, 0.15, 0.78));
    const buckle = bump(dp, 0, 0.8);
    const settle = bump(dp, 0.78, 1) * 0.12;
    a[BRX] = d * (PI / 2) * (fall - settle);
    a[BRY] = 0; a[BRZ] = 0.15 * fall * d;
    a[BY] = 0.14 * fall + 0.02;
    a[BZ] = 0; a[BX] = 0;
    a[MRX] = 0;
    a[HY] = -0.18 * buckle; a[HRX] = 0; a[HRY] = 0;
    a[LLX] = -0.5 * buckle - 0.1 * fall; a[RLX] = -0.3 * buckle + 0.1 * fall;
    const kf = d > 0 ? 0.05 : 0.35;
    a[LKX] = 0.9 * buckle + kf * fall; a[RKX] = 0.7 * buckle + kf * 0.3 * fall;
    a[LLZ] = 0.12 * fall; a[RLZ] = -0.18 * fall;
    a[SRX] = d * 0.25 * buckle - d * 0.1 * fall; a[SRY] = 0.2 * fall; a[SRZ] = 0;
    a[NRX] = -d * 0.4 * buckle + d * 0.1 * fall; a[NRY] = 0.6 * fall; a[NRZ] = 0;
    a[LSX] = lerp(-0.6 * buckle, -0.4, fall); a[LSY] = 0; a[LSZ] = lerp(0.3, 1.25, fall); a[LEX] = -0.4;
    a[RSX] = lerp(-0.8 * buckle, -0.2, fall); a[RSY] = 0; a[RSZ] = lerp(-0.3, -1.1, fall); a[REX] = -0.6;
  }

  crouch(a, amt) {
    a[LLX] -= amt; a[RLX] -= amt; a[LKX] += amt * 2; a[RKX] += amt * 2;
    a[LFX] -= amt; a[RFX] -= amt;
    const P = this.P;
    a[HY] -= (P.thigh + P.shin) * (1 - cos(amt)) * 0.95;
    a[SRX] += amt * 0.5;
  }

  // ---------------------------------------------------------------- actions
  actionPose(a, act, p, t) {
    const wt = this.wtype;
    switch (act) {
      case 'attack':
        if (wt === 'bow' || wt === 'crossbow') return this.shootPose(a, p, t);
        if (wt === 'claw') return this.clawPose(a, p, false);
        if (wt === 'staff' || wt === 'spear') return this.thrustPose(a, p);
        if (wt === 'scythe') return this.sweepPose(a, p, 1);
        return this.slashPose(a, p);
      case 'attack2':
        if (this.shield) return this.bashPose(a, p);
        if (wt === 'claw') return this.clawPose(a, p, true);
        if (wt === 'bow' || wt === 'crossbow') return this.shootPose(a, p, t);
        if (wt === 'scythe' || wt === 'staff' || wt === 'spear') return this.thrustPose(a, p);
        return this.chopPose(a, p);
      case 'shoot': return this.shootPose(a, p, t);
      case 'cast': return this.castPose(a, p, t);
      case 'channel': return this.channelPose(a, p, t);
      case 'slam': return this.slamPose(a, p);
      case 'spin': return this.spinPose(a, p);
      case 'roll': return this.rollPose(a, p);
      case 'leap': return this.leapPose(a, p);
      case 'special': if (this.specials) return this.specials(a, p, t, this); return this.roarPose(a, p, t);
      case 'spawn': return this.spawnPose(a, p, t);
      case 'emote': return this.emotePose(a, p, t);
      default: return this.slashPose(a, p);
    }
  }

  slashPose(a, p) {
    const sw = easeOut3(seg(p, 0.3, 0.58));
    const fol = sseg(p, 0.58, 1);
    a[RSX] = -1.35 + 0.15 * fol; a[RSZ] = -0.2;
    a[RSY] = lerp(-1.45, 1.15, sw);
    a[REX] = lerp(-1.0, -0.12, sw);
    a[RWX] = lerp(0.5, 1.35, sw); a[RWZ] = 0;
    this.stabR = 0;
    a[SRY] = lerp(-0.6, 0.55, sw); a[HRY] = lerp(-0.2, 0.25, sw);
    a[SRX] += 0.12 * sw;
    a[BZ] = 0.12 * sw;
    a[RLX] = -0.35 * sw; a[LLX] = 0.25 * sw; a[RKX] = 0.2; a[LKX] = 0.25 * sw;
    if (!this.shield && this.wtype !== 'crossbow') { a[LSZ] = 0.5; a[LSX] = -0.4 * sw; a[LEX] = -0.6; }
  }

  chopPose(a, p) {
    const up = sseg(p, 0, 0.3), dn = easeOut3(seg(p, 0.32, 0.55));
    a[RSX] = lerp(lerp(a[RSX], -2.8, up), -0.55, dn); a[RSY] = 0.15; a[RSZ] = -0.15;
    a[REX] = lerp(-0.9, -0.1, dn);
    a[RWX] = lerp(0.3, 0.9, dn);
    this.stabR = 0;
    a[SRX] += lerp(-0.2 * up, 0.35, dn); a[SRY] = -0.15;
    a[BZ] = 0.15 * dn;
    this.crouch(a, 0.25 * dn);
    a[RLX] -= 0.2 * dn;
  }

  bashPose(a, p) {
    const pre = sseg(p, 0, 0.25), hit = easeOut3(seg(p, 0.25, 0.45));
    a[LSX] = lerp(-0.4, -1.45, hit); a[LSY] = lerp(0.3, -0.1, hit); a[LSZ] = 0.2;
    a[LEX] = lerp(-1.4, -0.35, hit);
    a[SRY] = lerp(0.35 * pre, -0.5, hit);
    a[SRX] += 0.2 * hit - 0.1 * pre;
    a[BZ] = 0.35 * hit - 0.08 * pre;
    a[LLX] = -0.5 * hit; a[RLX] = 0.35 * hit; a[LKX] = 0.3;
    a[RSX] = 0.3 * hit; a[REX] = -0.8;
  }

  thrustPose(a, p) {
    const pre = sseg(p, 0, 0.3), hit = easeOut3(seg(p, 0.3, 0.5));
    a[RSX] = lerp(-0.4, -1.45, hit) + 0.3 * pre * (1 - hit); a[RSY] = 0.2; a[RSZ] = -0.1;
    a[REX] = lerp(-1.4, -0.15, hit);
    a[RWX] = lerp(-0.2, 1.1, hit);
    a[LSX] = lerp(-0.5, -1.3, hit); a[LSY] = -0.5; a[LEX] = -0.7;
    a[SRY] = lerp(-0.3 * pre, 0.35, hit);
    a[SRX] += 0.2 * hit;
    a[BZ] = 0.25 * hit;
    a[RLX] = -0.45 * hit; a[LLX] = 0.3 * hit; a[RKX] = 0.3;
  }

  sweepPose(a, p, dir) {
    // big two-handed horizontal sweep (scythe)
    const wind = sseg(p, 0, 0.4), sw = easeOut3(seg(p, 0.42, 0.7));
    this.stabR = 0;
    a[RSX] = -1.25; a[RSY] = lerp(-1.6 * wind, 1.3, sw); a[RSZ] = -0.1;
    a[REX] = -0.2; a[RWX] = 1.55; a[RWZ] = 0;
    a[LSX] = -1.1; a[LSY] = lerp(-1.3 * wind, 1.0, sw); a[LEX] = -0.5;
    a[SRY] = lerp(-0.8 * wind, 0.8, sw); a[HRY] = lerp(-0.3 * wind, 0.3, sw);
    a[SRX] += 0.2;
    this.crouch(a, 0.18 + 0.1 * sw);
    a[BZ] = 0.15 * sw;
  }

  clawPose(a, p, both) {
    const up = sseg(p, 0, 0.32), dn = easeOut3(seg(p, 0.34, 0.6));
    a[RSX] = lerp(lerp(a[RSX], -2.6, up), -0.5, dn); a[RSY] = lerp(-0.3, 0.4, dn); a[RSZ] = -0.25;
    a[REX] = lerp(-0.6, -0.2, dn);
    if (both) {
      a[LSX] = lerp(lerp(a[LSX], -2.6, up), -0.5, dn); a[LSY] = lerp(0.3, -0.4, dn); a[LSZ] = 0.25; a[LEX] = a[REX];
    } else {
      a[SRY] = lerp(-0.4 * up, 0.35, dn);
    }
    a[SRX] += lerp(-0.25 * up, 0.45, dn);
    a[NRX] -= 0.2 * dn;
    a[BZ] = 0.22 * dn;
    a[RLX] -= 0.3 * dn; a[LLX] += 0.25 * dn;
  }

  shootPose(a, p, t) {
    const wt = this.wtype;
    if (wt === 'bow') {
      const raise = sseg(p, 0, 0.25), draw = sseg(p, 0.12, 0.58), rel = seg(p, 0.62, 0.7);
      this.stabL = 1;
      a[LSX] = lerp(a[LSX], -1.5, raise); a[LSY] = 0.12 * raise; a[LSZ] = 0.1; a[LEX] = -0.08; a[LWX] = lerp(a[LWX], 0.15, raise); a[LWZ] = -0.25 * raise;
      a[RSX] = lerp(-1.1, -1.45, draw); a[RSY] = lerp(0.6, 0.9, draw) - 0.6 * rel;
      a[REX] = lerp(-1.0, -2.2, draw) + 1.1 * rel; a[RSZ] = -0.2 - 0.5 * rel;
      a[SRY] = 0.35 * raise; a[NRY] = -0.3 * raise;
      a[LLX] = -0.25 * raise; a[RLX] = 0.2 * raise;
      this.bowDraw = rel > 0 ? 0 : draw;
      return;
    }
    if (wt === 'crossbow') {
      const aim = sseg(p, 0, 0.3), kick = bump(p, 0.45, 0.75);
      this.stabR = 1;
      a[RSX] = -1.2 + 0.25 * kick; a[REX] = -0.45; a[RSY] = 0.25; a[RSZ] = 0;
      a[LSX] = -1.3 + 0.25 * kick; a[LSY] = -0.45; a[LEX] = -0.5;
      a[RWX] = 0.0 - 0.25 * kick;
      a[SRX] -= 0.15 * kick; a[BZ] = -0.06 * kick; a[NRX] = 0.1 * aim;
      return;
    }
    // throw / fling
    const back = sseg(p, 0, 0.4), fling = easeOut3(seg(p, 0.42, 0.65));
    this.stabR = 0;
    a[RSX] = lerp(lerp(a[RSX], -2.5, back), -1.25, fling); a[RSY] = lerp(-0.4, 0.25, fling); a[RSZ] = -0.3;
    a[REX] = lerp(-1.4, -0.1, fling);
    a[LSX] = -0.9 * (1 - fling) - 0.3; a[LSZ] = 0.4;
    a[SRY] = lerp(-0.5 * back, 0.4, fling);
    a[SRX] += lerp(-0.15 * back, 0.25, fling);
    a[RLX] = 0.2 * back - 0.4 * fling; a[LLX] = -0.3 * back + 0.2 * fling;
  }

  castPose(a, p, t) {
    const wt = this.wtype;
    const up = sseg(p, 0, 0.35), fw = easeOut3(seg(p, 0.35, 0.6));
    if (wt === 'staff') {
      this.stabR = 1;
      a[RSX] = lerp(lerp(a[RSX], -1.9, up), -1.35, fw); a[RSZ] = -0.15; a[REX] = lerp(-0.6, -0.15, fw);
      a[RWX] = lerp(-0.25 * up, 1.0, fw);
      a[LSX] = lerp(-0.6 * up, -1.45, fw); a[LSY] = -0.25; a[LEX] = -0.25; a[LSZ] = 0.15;
    } else if (wt === 'wand') {
      this.stabR = 0;
      a[RSX] = lerp(lerp(a[RSX], -2.4, up), -1.5, fw); a[REX] = lerp(-1.0, -0.05, fw); a[RSY] = 0.1;
      a[RWX] = lerp(0.2, 1.5, fw);
      a[LSX] = -0.9 * up - 0.3 * fw; a[LSZ] = 0.5; a[LEX] = -0.8;
    } else {
      a[RSX] = lerp(lerp(a[RSX], -2.6, up), -1.45, fw); a[RSY] = 0.2; a[REX] = -0.2;
      a[LSX] = lerp(lerp(a[LSX], -2.6, up), -1.45, fw); a[LSY] = -0.2; a[LEX] = -0.2;
    }
    a[SRX] += lerp(-0.2 * up, 0.2, fw);
    a[NRX] += -0.15 * up;
    a[BZ] = 0.08 * fw;
    a[LLX] = -0.25 * fw; a[RLX] = 0.15 * fw;
  }

  channelPose(a, p, t) {
    const tr = sin(t * 37) * 0.025 + sin(t * 23) * 0.02;
    const wt = this.wtype;
    if (wt === 'staff') {
      this.stabR = 1;
      a[RSX] = -1.6 + tr; a[RSZ] = -0.1; a[REX] = -0.35; a[RWX] = 0.35;
    } else {
      a[RSX] = -1.4 + tr; a[RSY] = 0.35; a[REX] = -0.25; a[RWX] = wt === 'wand' ? 1.2 : a[RWX];
    }
    a[LSX] = -1.4 - tr; a[LSY] = -0.35; a[LEX] = -0.25; a[LSZ] = 0.1;
    a[SRX] -= 0.12; a[NRX] -= 0.1;
    a[LLX] = -0.25; a[RLX] = 0.2; a[LKX] = 0.2; a[RKX] = 0.15;
    a[HY] -= 0.03;
  }

  slamPose(a, p) {
    const up = sseg(p, 0, 0.42), dn = easeIn(seg(p, 0.42, 0.56));
    const imp = bump(p, 0.54, 0.75);
    this.stabR = 0;
    const arm = lerp(lerp(a[RSX], -2.9, up), -0.75, dn);
    a[RSX] = arm; a[RSY] = 0.35; a[RSZ] = 0; a[REX] = lerp(-0.7, -0.15, dn);
    if (!this.shield) { a[LSX] = arm; a[LSY] = -0.35; a[LSZ] = 0; a[LEX] = a[REX]; }
    else { a[LSX] = lerp(-0.5, -1.0, dn); }
    a[RWX] = lerp(0.5, 1.0, dn);
    a[SRX] += lerp(-0.35 * up, 0.55, dn);
    a[NRX] -= 0.25 * up;
    a[BY] += 0.06 * up * (1 - dn);
    this.crouch(a, 0.45 * dn - 0.1 * up * (1 - dn) + 0.1 * imp);
    a[BZ] = 0.15 * dn;
    a[LLX] -= 0.25 * dn; a[RLX] += 0.25 * dn;
  }

  spinPose(a, p) {
    const n = max(1, Math.round(this.actDur / 0.4));
    const e = smooth(p);
    this.dirRY = TAU * n * (0.35 * e + 0.65 * p);
    this.stabR = 0;
    a[RSX] = -1.4; a[RSZ] = -0.25; a[RSY] = -1.0; a[REX] = -0.1; a[RWX] = 1.4;
    if (!this.shield) { a[LSX] = -0.2; a[LSZ] = 1.3; a[LEX] = -0.2; }
    a[SRX] += 0.2; a[SRY] = 0.3;
    this.crouch(a, 0.25);
    a[LLZ] = 0.2; a[RLZ] = -0.2;
  }

  rollPose(a, p) {
    const tuck = bump(p, 0, 1);
    const tk = min(1, tuck * 1.6);
    this.dirRX = TAU * sseg(p, 0.08, 0.88);
    a[BY] = -0.22 * tk;
    this.crouch(a, 0.9 * tk);
    a[SRX] += 0.5 * tk; a[NRX] = 0.5 * tk;
    a[RSX] = lerp(a[RSX], -1.0, tk); a[REX] = lerp(a[REX], -1.8, tk); a[RSY] = 0.3 * tk;
    if (!this.shield) { a[LSX] = lerp(a[LSX], -1.0, tk); a[LEX] = lerp(a[LEX], -1.8, tk); }
    return min(1, tuck * 3);
  }

  leapPose(a, p) {
    const c1 = bump(p, 0, 0.22), air = seg(p, 0.18, 0.84), land = bump(p, 0.8, 1.0);
    const H = 1.5 * min(1.2, this.actDur / 0.6) * this.size;
    this.dirY = air > 0 && air < 1 ? H * sin(PI * air) : 0;
    const inAir = bump(p, 0.16, 0.86);
    this.crouch(a, 0.5 * c1 + 0.55 * land);
    a[LKX] += 0.8 * inAir; a[RKX] += 0.5 * inAir; a[LLX] -= 0.6 * inAir; a[RLX] += 0.2 * inAir;
    const raise = sseg(p, 0.1, 0.45), smash = easeIn(seg(p, 0.7, 0.84));
    this.stabR = 0;
    a[RSX] = lerp(lerp(a[RSX], -2.8, raise), -0.6, smash); a[REX] = lerp(-0.8, -0.1, smash); a[RSY] = 0.2;
    a[RWX] = lerp(0.4, 1.0, smash);
    if (!this.shield) { a[LSX] = lerp(lerp(a[LSX], -2.6, raise), -0.8, smash); a[LEX] = -0.4; }
    a[SRX] += lerp(-0.3 * raise, 0.5, smash);
    return min(1, this.actW(0.08, 0.12) + inAir);
  }

  roarPose(a, p, t) {
    const c = bump(p, 0, 0.25), r = sseg(p, 0.15, 0.35) * (1 - sseg(p, 0.85, 1));
    const sh = sin(t * 40) * 0.03 * r;
    this.crouch(a, 0.3 * c + 0.12 * r);
    a[LSX] = -0.5 * r; a[LSZ] = 0.25 + 0.95 * r; a[LEX] = -1.2 * r - 0.3;
    a[RSX] = -0.5 * r; a[RSZ] = -0.25 - 0.95 * r; a[REX] = -1.2 * r - 0.3;
    a[SRX] += -0.35 * r + 0.3 * c + sh; a[NRX] = -0.5 * r + sh;
    this.stabR = this.stabR * (1 - r);
  }

  spawnPose(a, p, t) {
    const rise = easeOut(seg(p, 0, 0.8));
    a[BY] = -(this.height + 0.2) * (1 - rise);
    const claw = 1 - sseg(p, 0.6, 1);
    a[RSX] = lerp(a[RSX], -2.6 + 0.3 * sin(t * 14), claw); a[REX] = -0.5 * claw;
    a[LSX] = lerp(a[LSX], -2.5 + 0.3 * sin(t * 14 + 2), claw); a[LEX] = -0.5 * claw;
    a[SRX] += 0.3 * claw; a[NRX] -= 0.3 * claw;
    a[SRZ] = 0.08 * sin(t * 9) * claw;
    return 1;
  }

  emotePose(a, p, t) {
    const up = sseg(p, 0, 0.18) * (1 - sseg(p, 0.85, 1));
    this.stabR *= 1 - up;
    a[RSX] = lerp(a[RSX], -2.75, up); a[RSZ] = lerp(a[RSZ], -0.35, up);
    a[REX] = lerp(a[REX], -0.5 + 0.5 * sin(p * PI * 7), up);
    a[NRZ] = 0.15 * up; a[NRX] -= 0.15 * up;
    a[SRZ] = -0.08 * up; a[SRX] -= 0.08 * up;
    a[LSZ] = 0.25;
  }
}

/**
 * Standard body meshes. o: { skin, torso, legs, shins, feet, sleeves, fore, hands, noHead, noNeck, headScale }
 */
export function fleshOut(h, o) {
  const P = h.P, sk = h.sk, L = P.limb;
  const parts = (h.parts = h.parts || {});
  parts.pelvis = M(sk.hips, G.tbox(P.hipW, P.hipW * 0.92, 0.24, P.depth * 0.95, P.depth * 0.85), o.legs, 0, 0.0, 0);
  parts.torso = M(sk.spine, G.tbox(P.chestW, P.waistW, P.spineLen, P.depth, P.depth * 0.9), o.torso, 0, P.spineLen / 2, 0);
  if (!o.noNeck) parts.neck = M(sk.spine, G.cyl(0.065, 0.075, P.neck + 0.08, 6), o.skin, 0, P.spineLen + P.neck / 2, 0);
  if (!o.noHead) {
    const hs = o.headScale || [1, 1.05, 1];
    parts.head = M(sk.head, G.ico(P.headR, 1), o.skin, 0, P.headR * 0.92, 0, 0, 0, 0, hs[0], hs[1], hs[2]);
  }
  for (const s of ['L', 'R']) {
    parts['thigh' + s] = M(sk['lg' + s], G.cyl(0.085 * L, 0.068 * L, P.thigh, 6), o.legs, 0, -P.thigh / 2, 0);
    parts['shin' + s] = M(sk['kn' + s], G.cyl(0.068 * L, 0.052 * L, P.shin, 6), o.shins || o.legs, 0, -P.shin / 2, 0);
    parts['foot' + s] = M(sk['ft' + s], G.box(0.13 * L, 0.09, 0.25), o.feet, 0, -P.ankle + 0.045, 0.045);
    parts['shoulder' + s] = M(sk['sh' + s], G.sph(0.088 * L, 6, 5), o.sleeves, 0, -0.01, 0);
    parts['upper' + s] = M(sk['sh' + s], G.cyl(0.075 * L, 0.063 * L, P.upper, 6), o.sleeves, 0, -P.upper / 2, 0);
    parts['fore' + s] = M(sk['el' + s], G.cyl(0.063 * L, 0.052 * L, P.fore, 6), o.fore || o.sleeves, 0, -P.fore / 2, 0);
    parts['hand' + s] = M(sk['ha' + s], G.box(0.11, 0.12, 0.11), o.hands || o.skin, 0, -0.035, 0, 0, 0, 0, P.hand);
  }
  return parts;
}
