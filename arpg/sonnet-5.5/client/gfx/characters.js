// Candlewick player character models (procedural). See docs/ART_CONTRACT.md.
//   createCharacterModel(cls, {skin,hair,seed}) -> actor { root,height,radius,attach,update,flash,setScale,dispose, setEquipment, cls }
//   createItemModel(slot,type,tier,rarity)      -> THREE.Group (ground item)
// Rig: root > rig > hips > { legR, legL, cloth?, torso > { body, shoulderR>elbowR, shoulderL>elbowL, cloth? } }
// 9 meshes per character (body, head, 2 upper arms, 2 forearms(+held items), 2 legs, cloth; +1 THREE.Line for bow strings); each mesh has a lit group + glow group.
import * as THREE from 'three';
import { GB, acquire, release } from './char/geo.js';
import { DIM, HEAD_Y, NECK_Y, buildBody, buildHead, buildUpperArm, buildForearm, buildLeg, buildCloth } from './char/body.js';
import { WINFO, OINFO, S_1H, S_2H, S_BOW, S_XBOW, S_STAFF, S_WAND } from './char/weapons.js';
import { CH, NCH, computePose, makeStance } from './char/anim.js';
import { createItemModel } from './char/items.js';
import { LIT, GLOW } from './char/mats.js';

export const CLASS_IDS = ['warden', 'stalker', 'emberist'];
export { createItemModel };

const LEG = 0.9;
const STRING_MAT = new THREE.LineBasicMaterial({ color: 0xf0e6c8 });
const EMPTY = new THREE.BufferGeometry();
EMPTY.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));

const SLOTS = ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet'];
const VALID = {
  weapon: new Set(Object.keys(WINFO)), offhand: new Set(['shield', 'buckler', 'quiver', 'orb', 'tome']),
  head: new Set(['cap', 'hood', 'helm', 'crown']), chest: new Set(['robe', 'leather', 'plate']),
  hands: new Set(['gloves', 'gauntlets']), feet: new Set(['boots', 'greaves']),
};
const RADIUS = { warden: 0.42, stalker: 0.36, emberist: 0.38 };
const TWO_HAND_STYLES = new Set([S_2H, S_BOW, S_XBOW, S_STAFF]);

// scratch
const _d = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _pole = new THREE.Vector3(),
  _g = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _m4 = new THREE.Matrix4(), _m4b = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);

function makeArm(side, D) {
  const sh = new THREE.Group(), el = new THREE.Group();
  sh.position.set(side * D.sx, D.sy, 0);
  el.position.set(0, -D.a, 0);
  sh.add(el);
  return { sh, el, S: sh.position, a: D.a, b: D.b, side, E: new THREE.Vector3(), qF: new THREE.Quaternion(), H: new THREE.Vector3() };
}

const _a0 = new THREE.Vector3(), _ap = new THREE.Vector3(), _cr = new THREE.Vector3();
function solveArm(A, tx, ty, tz, roll, ax, wx, wy, wz, pd) {
  const S = A.S, a = A.a, b = A.b;
  _d.set(tx - S.x, ty - S.y, tz - S.z);
  let L = _d.length();
  if (L < 1e-5) { _d.set(0, -1, 0); L = 1e-3; }
  _d.multiplyScalar(1 / L);
  const maxL = (a + b) * 0.992, minL = Math.abs(a - b) + 0.05;
  if (L > maxL) L = maxL; else if (L < minL) L = minL;
  const x = (a * a - b * b + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  _pole.set(A.side * 0.55, -0.75 * pd, -0.45);
  const pdd = _pole.dot(_d);
  _n.copy(_pole).addScaledVector(_d, -pdd);
  const nl = _n.length();
  if (nl < 1e-4) _n.set(A.side, 0, 0); else _n.multiplyScalar(1 / nl);
  // elbow offset from shoulder
  _u.copy(_d).multiplyScalar(x).addScaledVector(_n, h);
  A.E.set(S.x + _u.x, S.y + _u.y, S.z + _u.z);
  A.H.set(S.x + _d.x * L, S.y + _d.y * L, S.z + _d.z * L);
  _u.multiplyScalar(1 / a);
  _f.copy(_d).multiplyScalar(L - x).addScaledVector(_n, -h).multiplyScalar(1 / b);
  _q1.setFromUnitVectors(DOWN, _u);
  _qf.setFromUnitVectors(DOWN, _f);
  if (ax) {
    // roll the forearm about its axis so that the held item's Y axis points as close as possible to (wx,wy,wz)
    _a0.copy(ax).applyQuaternion(_qf);
    const af = _a0.dot(_f);
    _ap.copy(_a0).addScaledVector(_f, -af);
    _cr.crossVectors(_f, _a0);
    roll = Math.atan2(wx * _cr.x + wy * _cr.y + wz * _cr.z, wx * _ap.x + wy * _ap.y + wz * _ap.z);
  }
  if (roll !== 0) { _qr.setFromAxisAngle(_f, roll); _qf.premultiply(_qr); }
  A.sh.quaternion.copy(_q1);
  A.qF.copy(_qf);
  _qi.copy(_q1).invert().multiply(_qf);
  A.el.quaternion.copy(_qi);
}

function dk(d) { return d ? d.type + ':' + d.tier + ':' + d.rarity : '-'; }
const clampi = (v, a, b) => (v < a ? a : v > b ? b : v | 0);

class Character {
  constructor(cls, opts) {
    if (!DIM[cls]) cls = 'warden';
    opts = opts || {};
    this.cls = cls;
    this.D = DIM[cls];
    this.skin = (opts.skin | 0) & 3;
    this.hair = (opts.hair | 0) % 5;
    this.seed = opts.seed | 0;
    const D = this.D;
    this.radius = RADIUS[cls];
    this.height = D.top;

    this.mat = LIT.clone();
    this.matsGlow = [this.mat, GLOW];

    this.root = new THREE.Group();
    this.root.name = 'char_' + cls;
    this.root.userData.model = this;
    this.rig = new THREE.Group();
    this.hips = new THREE.Group();
    this.hips.position.y = LEG;
    this.torso = new THREE.Group();
    this.root.add(this.rig); this.rig.add(this.hips); this.hips.add(this.torso);
    this.rig.rotation.order = 'YXZ';
    this.torso.rotation.order = 'YXZ';

    this.legR = new THREE.Group(); this.legL = new THREE.Group();
    this.legR.position.x = -D.hipx; this.legL.position.x = D.hipx;
    this.legR.rotation.order = 'XZY'; this.legL.rotation.order = 'XZY';
    this.hips.add(this.legR, this.legL);
    this.clothG = new THREE.Group();
    this.hips.add(this.clothG);

    this.R = makeArm(-1, D); this.L = makeArm(1, D);
    this.torso.add(this.R.sh, this.L.sh);
    this.headG = new THREE.Group(); this.headG.position.y = NECK_Y; this.headG.rotation.order = 'YXZ';
    this.torso.add(this.headG);
    // bow string (dynamic polyline tip - nock - tip, torso space)
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    this.strGeo = sg;
    this.str = new THREE.Line(sg, STRING_MAT);
    this.str.frustumCulled = false; this.str.visible = false;
    this.torso.add(this.str);

    // meshes
    this.mBody = this._mk(this.torso);
    this.mHead = this._mk(this.headG);
    this.mUaR = this._mk(this.R.sh); this.mFaR = this._mk(this.R.el);
    this.mUaL = this._mk(this.L.sh); this.mFaL = this._mk(this.L.el);
    this.mLegR = this._mk(this.legR); this.mLegL = this._mk(this.legL);
    this.mCloth = this._mk(this.clothG);
    this.parts = { body: null, head: null, uaR: null, uaL: null, faR: null, faL: null, legR: null, legL: null, cloth: null };
    this.pkeys = { body: '', head: '', ua: '', faR: '', faL: '', leg: '', cloth: '' };

    // anchors
    const mkA = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x || 0, y || 0, z || 0); parent.add(o); return o; };
    this.attach = {
      root: this.root,
      feet: mkA(this.root, 0, 0, 0),
      head: mkA(this.headG, 0, HEAD_Y - NECK_Y, 0),
      chest: mkA(this.torso, 0, 0.32, 0.12),
      hand_r: mkA(this.R.el, 0, -D.b, 0),
      hand_l: mkA(this.L.el, 0, -D.b, 0),
      weapon_tip: mkA(this.R.el, 0, -D.b - 0.8, 0),
    };

    // equipment state (no allocation on setEquipment)
    this.e = {};
    for (const s of SLOTS) this.e[s] = { on: false, type: '', tier: 0, rarity: 0 };
    this.stance = new Float32Array(NCH);
    this.pose = new Float32Array(NCH);
    this.from = new Float32Array(NCH);
    this.tgt = new Float32Array(NCH);
    this.ctx = { style: S_1H, stance: this.stance, anim: 'idle', p: 0, t: 0, dur: 1, id: 0, time: 0, dead: false };
    this.style = S_1H; this.holdHand = 'r'; this.shieldOn = false; this.visOff = null;
    this.grip2F = new THREE.Vector3(); this.nockF = new THREE.Vector3(); this.pullF = new THREE.Vector3();
    this.hasGrip2 = false; this.hasNock = false;
    this.axR = new THREE.Vector3(); this.axL = new THREE.Vector3(); this.useAxR = false; this.useAxL = false;
    this.curAnim = ''; this.bt = 1; this.bd = 0.1; this.first = true;
    this.phase = 0; this.runW = 0; this.runAmp = 0.3; this.runOmega = 8; this.cl = 0; this.cl2 = 0;
    this.clothKind = 'hips';
    this.scale = 1;

    this._rebuild(true);
    this.makeStanceNow();
    this.pose.set(this.stance);
  }

  _mk(parent) {
    const m = new THREE.Mesh(EMPTY, this.mat);
    m.castShadow = true;
    m.frustumCulled = true;
    parent.add(m);
    return m;
  }

  _setPart(mesh, slot, key, build, keyField) {
    if (this.pkeys[keyField] === key && this.parts[slot]) return false;
    const old = this.parts[slot];
    const ent = acquire(key, build);
    this.parts[slot] = ent;
    this.pkeys[keyField] = key;
    release(old);
    mesh.geometry = ent.geo;
    mesh.material = ent.hasGlow ? this.matsGlow : this.mat;
    return true;
  }

  setEquipment(eq) {
    eq = eq || {};
    let dirty = false;
    for (const s of SLOTS) {
      const d = eq[s], c = this.e[s];
      if (!d || !VALID[s].has(d.type)) { if (c.on) { c.on = false; c.type = ''; dirty = true; } continue; }
      const tier = clampi(d.tier | 0, 0, 4), rar = clampi(d.rarity | 0, 0, 3);
      if (!c.on || c.type !== d.type || c.tier !== tier || c.rarity !== rar) { c.on = true; c.type = d.type; c.tier = tier; c.rarity = rar; dirty = true; }
    }
    if (dirty) { this._rebuild(false); this.makeStanceNow(); }
  }

  makeStanceNow() {
    makeStance(this.stance, this.style, this.visOff ? this.visOff.type : '');
  }

  _rebuild() {
    const cls = this.cls, D = this.D, e = this.e;
    const W = e.weapon.on && WINFO[e.weapon.type] ? e.weapon : null;
    const winfo = W ? WINFO[W.type] : null;
    const twoH = !!(winfo && TWO_HAND_STYLES.has(winfo.style));
    const O = e.offhand.on ? e.offhand : null;
    const quiv = O && O.type === 'quiver' ? O : null;
    const visOff = O && !quiv && !twoH && OINFO[O.type] ? O : null;
    this.visOff = visOff;
    this.shieldOn = !!(visOff && (visOff.type === 'shield' || visOff.type === 'buckler'));
    this.style = winfo ? winfo.style : S_1H;
    this.holdHand = winfo ? winfo.hand : 'r';
    const chest = e.chest.on ? e.chest : null, head = e.head.on ? e.head : null, hands = e.hands.on ? e.hands : null, feet = e.feet.on ? e.feet : null;
    const skin = this.skin, hair = this.hair, seed = this.seed & 3;

    // ---- body
    const kb = ['B', cls, dk(chest), quiv ? dk(quiv) : '-'].join('|');
    this._setPart(this.mBody, 'body', kb, () => {
      const b = new GB();
      const meta = buildBody(b, cls, { chest, quiver: quiv });
      const r = b.build(); r.meta = meta; return r;
    }, 'body');
    const kh = ['H', cls, skin, hair, seed, dk(head)].join('|');
    this._setPart(this.mHead, 'head', kh, () => {
      const b = new GB();
      const meta = buildHead(b, cls, { skin, hair, seed }, head);
      const r = b.build(); r.meta = meta; return r;
    }, 'head');
    this.height = this.parts.head.meta.top;

    // ---- upper arms (shared geometry)
    const ku = ['U', cls, dk(chest)].join('|');
    if (this.pkeys.ua !== ku) {
      const bu = () => { const b = new GB(); buildUpperArm(b, cls, chest); return b.build(); };
      const old1 = this.parts.uaR, old2 = this.parts.uaL;
      const e1 = acquire(ku, bu), e2 = acquire(ku, bu);
      this.parts.uaR = e1; this.parts.uaL = e2; this.pkeys.ua = ku;
      release(old1); release(old2);
      this.mUaR.geometry = e1.geo; this.mUaL.geometry = e2.geo;
      this.mUaR.material = this.mUaL.material = e1.hasGlow ? this.matsGlow : this.mat;
    }

    // ---- forearms + held items
    let heldR = null, heldL = null;
    if (W) { if (winfo.hand === 'r') heldR = { type: W.type, tier: W.tier, rarity: W.rarity, off: false }; else heldL = { type: W.type, tier: W.tier, rarity: W.rarity, off: false }; }
    if (visOff) heldL = { type: visOff.type, tier: visOff.tier, rarity: visOff.rarity, off: true };
    const kfR = ['FR', cls, skin, dk(chest), dk(hands), heldR ? heldR.type + heldR.tier + heldR.rarity : '-'].join('|');
    const kfL = ['FL', cls, skin, dk(chest), dk(hands), heldL ? (heldL.off ? 'o' : 'w') + heldL.type + heldL.tier + heldL.rarity : '-'].join('|');
    this._setPart(this.mFaR, 'faR', kfR, () => { const b = new GB(); b.skin = skin; buildForearm(b, cls, chest, hands, heldR, 'r'); return b.build(); }, 'faR');
    this._setPart(this.mFaL, 'faL', kfL, () => { const b = new GB(); b.skin = skin; buildForearm(b, cls, chest, hands, heldL, 'l'); return b.build(); }, 'faL');

    // ---- legs
    const kl = ['L', cls, dk(feet)].join('|');
    if (this.pkeys.leg !== kl) {
      const bl = () => { const b = new GB(); buildLeg(b, cls, feet, chest); return b.build(); };
      const o1 = this.parts.legR, o2 = this.parts.legL;
      const e1 = acquire(kl, bl), e2 = acquire(kl, bl);
      this.parts.legR = e1; this.parts.legL = e2; this.pkeys.leg = kl;
      release(o1); release(o2);
      this.mLegR.geometry = e1.geo; this.mLegL.geometry = e2.geo;
      this.mLegR.material = this.mLegL.material = e1.hasGlow ? this.matsGlow : this.mat;
    }

    // ---- cloth
    const kc = ['C', cls, dk(chest)].join('|');
    this._setPart(this.mCloth, 'cloth', kc, () => { const b = new GB(); const m = buildCloth(b, cls, chest); const r = b.build(); r.meta = m; return r; }, 'cloth');
    const cm = this.parts.cloth.meta;
    const wantParent = cm.parent === 'torso' ? this.torso : this.hips;
    if (this.clothG.parent !== wantParent) { this.clothG.removeFromParent(); wantParent.add(this.clothG); }
    this.clothG.position.set(cm.pivot[0], cm.pivot[1], cm.pivot[2]);
    this.clothKind = cm.parent === 'torso' ? (cm.long ? 'skirt' : 'cloak') : (cm.long || cls === 'emberist' ? 'skirt' : 'tabard');
    if (cls === 'stalker' && cm.parent === 'torso') this.clothKind = 'cloak';

    this.str.visible = !!(winfo && winfo.nock);
    // ---- held-item axes (forearm-local) used to auto-roll the forearms
    this.useAxR = !!heldR; this.useAxL = !!heldL;
    if (heldR) { const gp = WINFO[heldR.type].gp; this.axR.set(0, Math.cos(gp), Math.sin(gp)); }
    if (heldL) { const gp = (heldL.off ? OINFO[heldL.type] : WINFO[heldL.type]).gp; this.axL.set(0, Math.cos(gp), Math.sin(gp)); }
    // ---- grips (forearm-local) for 2H following & anchors
    this.hasGrip2 = false; this.hasNock = false;
    const tipA = this.attach.weapon_tip;
    const holdArm = (winfo && winfo.hand === 'l') ? this.L : this.R;
    if (W) {
      const gp = winfo.gp, bl = D.b;
      _m4.makeTranslation(0, -bl, 0); _m4b.makeRotationX(gp); _m4.multiply(_m4b);
      if (winfo.grip2) { this.grip2F.set(winfo.grip2[0], winfo.grip2[1], winfo.grip2[2]).applyMatrix4(_m4); this.hasGrip2 = true; }
      if (winfo.tipTop) {
        this.tipTopF = (this.tipTopF || new THREE.Vector3()).set(winfo.tipTop[0], winfo.tipTop[1], winfo.tipTop[2]).applyMatrix4(_m4);
        this.tipBotF = (this.tipBotF || new THREE.Vector3()).set(winfo.tipBot[0], winfo.tipBot[1], winfo.tipBot[2]).applyMatrix4(_m4);
      }
      if (winfo.nock) {
        this.nockF.set(winfo.nock[0], winfo.nock[1], winfo.nock[2]).applyMatrix4(_m4);
        this.pullF.set(winfo.pull[0], winfo.pull[1], winfo.pull[2]).applyMatrix4(_m4b);
        this.hasNock = true;
      }
      tipA.removeFromParent(); holdArm.el.add(tipA);
      tipA.position.set(winfo.tip[0], winfo.tip[1], winfo.tip[2]).applyMatrix4(_m4);
    } else {
      tipA.removeFromParent(); this.R.el.add(tipA);
      tipA.position.set(0, -D.b - 0.1, 0.05);
    }
  }

  // ------------------------------------------------------------------ per-frame
  update(dt, st) {
    if (dt > 0.1) dt = 0.1;
    const gt = st.time || 0;
    GLOW.color.setScalar(0.93 + 0.07 * Math.sin(gt * 7.3) + 0.04 * Math.sin(gt * 17.9 + 1.3));
    const speed = st.speed > 0 ? st.speed : 0;
    let anim = st.anim || 'idle';
    if (anim === 'walk') anim = 'run';
    if (st.dead) anim = 'die';
    const id = st.id | 0, time = st.time || 0;
    const isAction = anim !== 'idle' && anim !== 'run';
    const ctx = this.ctx;

    // ---- anim change -> blend
    if (anim !== this.curAnim) {
      this.curAnim = anim;
      if (this.first) { this.bt = 1; } else {
        this.from.set(this.pose); this.bt = 0;
        let ya = this.from[CH.ay] % 6.283185307; if (ya > 3.14159265) ya -= 6.283185307; else if (ya < -3.14159265) ya += 6.283185307;
        this.from[CH.ay] = ya;
        this.bd = anim === 'idle' || anim === 'run' ? 0.16 : anim === 'die' ? 0.06 : anim === 'hit' ? 0.04 : anim === 'emote_sit' ? 0.05 : 0.08;
      }
    }
    // ---- target pose
    const dur = st.animDur > 0.01 ? st.animDur : 0.6;
    const at = st.animT > 0 ? st.animT : 0;
    ctx.style = this.style; ctx.anim = anim; ctx.t = at; ctx.dur = dur; ctx.p = Math.min(1, at / dur); ctx.id = id; ctx.time = time; ctx.dead = !!st.dead; ctx.shield = this.shieldOn;
    if (st.dead && this.first) ctx.p = 1;
    const T = this.tgt;
    computePose(T, ctx);
    if (isAction) T[CH.sw] = 0;
    const P = this.pose;
    if (this.bt < 1) {
      this.bt += dt / this.bd;
      let u = this.bt >= 1 ? 1 : this.bt * this.bt * (3 - 2 * this.bt);
      const F = this.from;
      for (let i = 0; i < NCH; i++) P[i] = F[i] + (T[i] - F[i]) * u;
    } else {
      for (let i = 0; i < NCH; i++) P[i] = T[i];
    }
    this.first = false;

    // ---- locomotion state
    const moving = speed > 0.15 && anim !== 'emote_sit' && anim !== 'die';
    const tr = moving ? 1 : 0;
    this.runW += (tr - this.runW) * Math.min(1, dt * 12);
    if (moving) {
      const A = Math.min(0.62, 0.2 + 0.07 * speed);
      this.runAmp = A;
      this.runOmega = speed / (LEG * A);
    }
    this.phase += dt * this.runOmega * (this.runW > 0.02 ? 1 : 0);
    if (this.phase > 6283) this.phase -= 6283.185;
    const ph = this.phase, runW = this.runW;
    const sph = Math.sin(ph), cph = Math.cos(ph);
    const spf = Math.min(1, speed / 6) * runW;

    // ---- rig
    const bob = 0.03 * Math.cos(2 * ph) * runW * Math.min(1, 0.4 + speed / 6);
    const breath = Math.sin(time * 2.1 + id * 1.7);
    const idleW = 1 - runW;
    this.rig.rotation.set(P[CH.ap], P[CH.ay], P[CH.ar]);
    this.rig.position.set(0, P[CH.oy], P[CH.oz]);
    const hy = P[CH.hy] + bob + 0.007 * breath * idleW * (isAction ? 0 : 1);
    this.hips.position.set(0, LEG + hy, P[CH.hz]);
    this.hips.rotation.y = P[CH.hw];
    this.torso.rotation.set(P[CH.tp] + 0.12 * spf + 0.012 * breath * idleW, P[CH.ty], P[CH.tr] + 0.025 * sph * runW);

    // ---- head: look forward despite torso twist/lean
    const tyT = P[CH.ty], twT = P[CH.hw];
    let hdy = P[CH.hdy] - 0.85 * (tyT + twT); hdy = hdy > 0.9 ? 0.9 : hdy < -0.9 ? -0.9 : hdy;
    const hdp = P[CH.hdp] - 0.45 * (P[CH.tp] + 0.12 * spf);
    this.headG.rotation.set(hdp, hdy, P[CH.hdr] - 0.5 * P[CH.tr]);

    // ---- legs
    const gc = P[CH.gc];
    const amp = this.runAmp * runW;
    const th0 = amp * sph + P[CH.l0], th1 = -amp * sph + P[CH.l1];
    const lift = 0.1 * runW * Math.min(1, 0.5 + speed / 8);
    const lf0 = lift * Math.max(0, -cph), lf1 = lift * Math.max(0, cph);
    this.legR.rotation.set(th0, 0, P[CH.z0]);
    this.legL.rotation.set(th1, 0, P[CH.z1]);
    this.legR.position.y = (LEG * (Math.cos(th0) - 1) - hy) * gc + lf0;
    this.legL.position.y = (LEG * (Math.cos(th1) - 1) - hy) * gc + lf1;

    // ---- arms
    const swing = 0.22 * runW * P[CH.sw] * Math.min(1, 0.5 + speed / 8);
    const st_ = this.style;
    const swR = st_ === S_2H || st_ === S_XBOW ? 0.1 : st_ === S_STAFF ? 0.3 : st_ === S_BOW ? 0.4 : 0.8;
    const swL = st_ === S_2H || st_ === S_XBOW ? 0.0 : st_ === S_BOW ? 0.2 : this.visOff && this.visOff.type !== 'orb' ? 0.35 : 0.8;
    const by = 0.008 * breath * idleW;
    const rx = P[CH.rx], ry = P[CH.ry] + by, rz = P[CH.rz] + swing * swR * sph;
    const lx = P[CH.lx], ly = P[CH.ly] + by, lz = P[CH.lz] - swing * swL * sph;
    const R = this.R, L = this.L;
    if (this.holdHand === 'l') {
      solveArm(L, lx, ly, lz, P[CH.lr], this.useAxL ? this.axL : null, P[CH.lwx], P[CH.lwy], P[CH.lwz], P[CH.lpd]);
      let tx = rx, ty = ry, tz = rz;
      const gr = this.hasNock ? P[CH.gr] : 0;
      if (gr > 0.001) {
        _g.copy(this.nockF).applyQuaternion(L.qF).add(L.E);
        const dr = P[CH.dr];
        // full draw: right hand to the cheek (cheek sits on the turned head)
        const sy = Math.sin(hdy), cy = Math.cos(hdy);
        const cxx = -0.1 * cy + 0.12 * sy, czz = 0.1 * sy + 0.12 * cy;
        _g.x += (cxx - _g.x) * dr; _g.y += (0.68 - _g.y) * dr; _g.z += (czz - _g.z) * dr;
        tx += (_g.x - tx) * gr; ty += (_g.y - ty) * gr; tz += (_g.z - tz) * gr;
      }
      solveArm(R, tx, ty, tz, P[CH.rr], null, 0, 0, 0, P[CH.rpd]);
    } else {
      solveArm(R, rx, ry, rz, P[CH.rr], this.useAxR ? this.axR : null, P[CH.rwx], P[CH.rwy], P[CH.rwz], P[CH.rpd]);
      let tx = lx, ty = ly, tz = lz;
      const gl = this.hasGrip2 ? P[CH.gl] : 0;
      if (gl > 0.001) {
        _g.copy(this.grip2F).applyQuaternion(R.qF).add(R.E);
        tx += (_g.x - tx) * gl; ty += (_g.y - ty) * gl; tz += (_g.z - tz) * gl;
      }
      solveArm(L, tx, ty, tz, P[CH.lr], this.useAxL ? this.axL : null, P[CH.lwx], P[CH.lwy], P[CH.lwz], P[CH.lpd]);
    }

    // ---- bow string
    if (this.str.visible) {
      const pa = this.strGeo.attributes.position.array;
      _g.copy(this.tipTopF).applyQuaternion(L.qF).add(L.E); pa[0] = _g.x; pa[1] = _g.y; pa[2] = _g.z;
      _g.copy(this.tipBotF).applyQuaternion(L.qF).add(L.E); pa[6] = _g.x; pa[7] = _g.y; pa[8] = _g.z;
      _g.copy(this.nockF).applyQuaternion(L.qF).add(L.E);
      const gr = P[CH.gr];
      pa[3] = _g.x + (R.H.x - _g.x) * gr; pa[4] = _g.y + (R.H.y - _g.y) * gr; pa[5] = _g.z + (R.H.z - _g.z) * gr;
      this.strGeo.attributes.position.needsUpdate = true;
    }

    // ---- cloth secondary motion
    const kind = this.clothKind;
    const target = kind === 'cloak' ? 0.06 + 0.4 * spf + 0.06 * Math.sin(2 * ph) * spf - 0.4 * P[CH.tp] : kind === 'skirt' ? 0.02 + 0.2 * spf + 0.07 * Math.sin(2 * ph + 1) * spf : 0.03 + 0.26 * spf + 0.05 * Math.sin(2 * ph) * spf;
    this.cl += (target - this.cl) * Math.min(1, dt * 9);
    this.clothG.rotation.x = this.cl + 0.015 * breath;
    this.clothG.rotation.z = (kind === 'cloak' ? 0.08 : 0.04) * sph * spf + 0.012 * Math.sin(time * 1.3 + id);
  }

  flash(a) {
    if (a <= 0) this.mat.emissive.setRGB(0, 0, 0);
    else this.mat.emissive.setHex(0xff5533).multiplyScalar(a > 1 ? 1 : a);
  }

  setScale(s) { this.scale = s; this.root.scale.setScalar(s); }

  dispose() {
    for (const k in this.parts) { release(this.parts[k]); this.parts[k] = null; }
    this.mat.dispose(); this.strGeo.dispose();
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}

export function createCharacterModel(cls, opts = {}) {
  return new Character(cls, opts);
}
