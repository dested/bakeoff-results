import * as THREE from 'three';
import type {
  DunkId,
  PlayerAction,
  PlayerProfile,
  PlayerState,
  ReplayPlayerSnapshot,
  TeamProfile,
} from '../core/types';
import { createJerseyTexture } from './textures';

export interface PlayerAnimInput {
  x: number;
  y: number;
  z: number;
  facing: number;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  dunkId: DunkId | null;
  runCycle: number;
  onFire: boolean;
  heatingUp: boolean;
  knockdownTimer: number;
  hasBall: boolean;
  dribblePhase: number;
  shotCharge: number;
  turbo: number;
  turboUsing: boolean;
  isHuman: boolean;
  humanSlot: 0 | 1 | null;
}

export class PlayerRig {
  public root = new THREE.Group();
  public bodyGroup = new THREE.Group();
  private hips = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private headGroup = new THREE.Group();

  private leftShoulder = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightElbow = new THREE.Group();

  private leftHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightKnee = new THREE.Group();

  private shadowMesh: THREE.Mesh;
  private ringMesh: THREE.Mesh;
  private arrowMesh: THREE.Mesh;
  private fireAuraMesh: THREE.Mesh;
  private stunStarsGroup = new THREE.Group();

  private profile: PlayerProfile;
  private team: TeamProfile;
  private baseHipY: number;

  constructor(profile: PlayerProfile, team: TeamProfile) {
    this.profile = profile;
    this.team = team;

    const app = profile.appearance;
    const hScale = app.height / 1.96; // 0.92 (5'11") to 1.09 (6'11")
    const wScale = app.bulk;          // 0.78 (wiry) to 1.28 (hulking)
    const armScale = app.armReach;

    this.baseHipY = 0.92 * hScale;

    const skinMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(app.skinColor), roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(app.hairColor), roughness: 0.85 });
    const jerseyTex = createJerseyTexture(profile, team);
    const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.55 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(team.secondaryColor), roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(team.primaryColor), roughness: 0.45 });
    const accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(team.accentColor), roughness: 0.4 });
    const sockMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(app.shoeAccent), roughness: 0.45 });
    const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(team.primaryColor), roughness: 0.5 });

    // --- Ground Shadow (stays on hardwood y=0.015 even when soaring!) ---
    const shadowGeo = new THREE.CircleGeometry(0.46 * Math.sqrt(wScale), 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x05070e,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.016;
    this.root.add(this.shadowMesh);

    // --- Floor Indicator Ring (P1 Cyan / P2 Orange / CPU Team Color) ---
    const ringGeo = new THREE.RingGeometry(0.48, 0.62, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(team.primaryColor),
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.022;
    this.root.add(this.ringMesh);

    // Directional chevron arrow on ring
    const arrowShape = new THREE.BufferGeometry();
    arrowShape.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0.85, 0, 0, 0.58, 0, -0.18, 0.58, 0, 0.18]), 3)
    );
    this.arrowMesh = new THREE.Mesh(
      arrowShape,
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthWrite: false })
    );
    this.arrowMesh.position.y = 0.026;
    this.root.add(this.arrowMesh);

    // --- ON FIRE Glowing Ground Aura ---
    const fireAuraMat = new THREE.MeshBasicMaterial({
      color: 0xff5722,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.fireAuraMesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.92, 24), fireAuraMat);
    this.fireAuraMesh.rotation.x = -Math.PI / 2;
    this.fireAuraMesh.position.y = 0.03;
    this.root.add(this.fireAuraMesh);

    // --- Articulated Body Hierarchy ---
    this.root.add(this.bodyGroup);
    this.hips.position.y = this.baseHipY;
    this.bodyGroup.add(this.hips);

    // Pelvis / Shorts waist
    const shortsW = 0.36 * wScale;
    const shortsD = 0.24 * wScale;
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(shortsD, 0.26 * hScale, shortsW), shortsMat);
    pelvis.position.y = -0.04 * hScale;
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    // Side stripes on shorts
    const shortStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.25 * hScale, shortsW + 0.015),
      trimMat
    );
    shortStripe.position.y = -0.04 * hScale;
    this.hips.add(shortStripe);

    // Torso (Jersey Cylinder/Box mapped so front faces +X, back faces -X!)
    this.torsoGroup.position.y = 0.08 * hScale;
    this.hips.add(this.torsoGroup);

    const torsoH = 0.56 * hScale;
    const torsoRTop = 0.2 * wScale;
    const torsoRBot = 0.165 * wScale;
    const torsoGeo = new THREE.CylinderGeometry(torsoRTop, torsoRBot, torsoH, 12);
    // Rotate so Front (U=0.25) faces directly forward (+X) and Back (U=0.75) faces -X!
    torsoGeo.scale(0.86, 1, 1.18);
    const torsoMesh = new THREE.Mesh(torsoGeo, jerseyMat);
    torsoMesh.position.y = torsoH * 0.5;
    torsoMesh.rotation.y = 0;
    torsoMesh.castShadow = true;
    this.torsoGroup.add(torsoMesh);

    // Broad athletic shoulders
    const shoulderOffsetZ = 0.24 * wScale;
    const shoulderY = torsoH - 0.05 * hScale;

    // Neck + Head
    this.headGroup.position.set(0, torsoH + 0.05 * hScale, 0);
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1 * hScale, 8), skinMat);
    neck.position.y = 0.03 * hScale;
    this.headGroup.add(neck);

    const headR = 0.145 * (0.94 + (hScale - 1) * 0.35);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(headR, 14, 12), skinMat);
    headMesh.scale.set(0.95, 1.1, 0.92);
    headMesh.position.y = headR + 0.04 * hScale;
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Eyes (facing +X!)
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111116 });
    const whiteEyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const ez of [-0.045, 0.045]) {
      const ew = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.038), whiteEyeMat);
      ew.position.set(headR * 0.88, headR + 0.055 * hScale, ez);
      this.headGroup.add(ew);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.02, 0.02), eyeMat);
      ep.position.set(headR * 0.9, headR + 0.055 * hScale, ez);
      this.headGroup.add(ep);
    }

    // Distinct Hair & Headgear per player!
    this.buildHairAndGear(headR, hScale, hairMat, accentMat, team);

    // Knockdown spinning stars!
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd800 });
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), starMat);
      star.position.set(Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28);
      this.stunStarsGroup.add(star);
    }
    this.stunStarsGroup.position.set(0, headR * 2.5, 0);
    this.stunStarsGroup.visible = false;
    this.headGroup.add(this.stunStarsGroup);

    // --- ARMS ---
    const upperArmLen = 0.29 * hScale * armScale;
    const foreArmLen = 0.27 * hScale * armScale;
    const armThick = 0.064 * Math.sqrt(wScale);

    const buildArm = (
      shoulderGroup: THREE.Group,
      elbowGroup: THREE.Group,
      zSide: -1 | 1,
      hasSleeve: boolean
    ) => {
      shoulderGroup.position.set(0, shoulderY, zSide * shoulderOffsetZ);
      this.torsoGroup.add(shoulderGroup);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(armThick * 1.28, 8, 8), skinMat);
      shoulderGroup.add(deltoid);

      const uArm = new THREE.Mesh(
        new THREE.CylinderGeometry(armThick, armThick * 0.88, upperArmLen, 8),
        hasSleeve ? sleeveMat : skinMat
      );
      uArm.position.y = -upperArmLen * 0.5;
      uArm.castShadow = true;
      shoulderGroup.add(uArm);

      elbowGroup.position.set(0, -upperArmLen, 0);
      shoulderGroup.add(elbowGroup);

      const elbowCap = new THREE.Mesh(
        new THREE.SphereGeometry(armThick * 0.92, 8, 8),
        hasSleeve ? sleeveMat : skinMat
      );
      elbowGroup.add(elbowCap);

      const fArm = new THREE.Mesh(
        new THREE.CylinderGeometry(armThick * 0.86, armThick * 0.72, foreArmLen, 8),
        hasSleeve ? sleeveMat : skinMat
      );
      fArm.position.y = -foreArmLen * 0.5;
      fArm.castShadow = true;
      elbowGroup.add(fArm);

      // Wristband accent
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(armThick * 0.84, armThick * 0.84, 0.055, 8),
        accentMat
      );
      band.position.y = -foreArmLen + 0.04;
      elbowGroup.add(band);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(armThick * 0.95, 8, 8), skinMat);
      hand.position.y = -foreArmLen - 0.02;
      elbowGroup.add(hand);
    };

    buildArm(this.leftShoulder, this.leftElbow, -1, false);
    buildArm(this.rightShoulder, this.rightElbow, 1, Boolean(app.hasArmSleeve));

    // --- LEGS ---
    const thighLen = 0.42 * hScale;
    const shinLen = 0.41 * hScale;
    const legThick = 0.075 * Math.sqrt(wScale);

    const buildLeg = (hipGroup: THREE.Group, kneeGroup: THREE.Group, zSide: -1 | 1) => {
      hipGroup.position.set(0, -0.06 * hScale, zSide * 0.11 * wScale);
      this.hips.add(hipGroup);

      // Shorts leg cuff
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(legThick * 1.38, legThick * 1.24, thighLen * 0.65, 8),
        shortsMat
      );
      cuff.position.y = -thighLen * 0.32;
      cuff.castShadow = true;
      hipGroup.add(cuff);

      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(legThick * 1.0, legThick * 0.84, thighLen, 8),
        skinMat
      );
      thigh.position.y = -thighLen * 0.5;
      hipGroup.add(thigh);

      kneeGroup.position.set(0, -thighLen, 0);
      hipGroup.add(kneeGroup);

      if (app.hasKneePads) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(legThick * 1.9, 0.11, legThick * 1.9), trimMat);
        kneeGroup.add(pad);
      }

      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(legThick * 0.82, legThick * 0.64, shinLen, 8),
        skinMat
      );
      shin.position.y = -shinLen * 0.5;
      shin.castShadow = true;
      kneeGroup.add(shin);

      // Socks (high or mid)
      const sockH = app.hasHighSocks ? shinLen * 0.68 : shinLen * 0.34;
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(legThick * 0.78, legThick * 0.68, sockH, 8),
        sockMat
      );
      sock.position.y = -shinLen + sockH * 0.5 + 0.04;
      kneeGroup.add(sock);

      // Chunky 90s High-Top Sneaker!
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.11, 0.14), shoeMat);
      shoe.position.set(0.055, -shinLen - 0.01, 0);
      shoe.castShadow = true;
      kneeGroup.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.148), shoeSoleMat);
      sole.position.set(0.055, -shinLen - 0.058, 0);
      kneeGroup.add(sole);
    };

    buildLeg(this.leftHip, this.leftKnee, -1);
    buildLeg(this.rightHip, this.rightKnee, 1);
  }

  private buildHairAndGear(
    headR: number,
    hScale: number,
    hairMat: THREE.Material,
    accentMat: THREE.Material,
    team: TeamProfile
  ): void {
    const app = this.profile.appearance;
    const headCenterY = headR + 0.04 * hScale;

    switch (app.hairStyle) {
      case 'flattop': {
        const top = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.65, headR * 0.95, headR * 1.65), hairMat);
        top.position.set(-0.01, headCenterY + headR * 0.92, 0);
        this.headGroup.add(top);
        break;
      }
      case 'tall_afro': {
        const afro = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.48, 12, 10), hairMat);
        afro.scale.set(1.0, 1.15, 1.05);
        afro.position.set(-0.02, headCenterY + headR * 0.62, 0);
        this.headGroup.add(afro);
        break;
      }
      case 'mohawk':
      case 'spiked_mohawk': {
        const spikes = app.hairStyle === 'spiked_mohawk' ? 5 : 1;
        if (spikes === 1) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.85, headR * 0.82, headR * 0.42), hairMat);
          fin.position.set(-0.02, headCenterY + headR * 0.95, 0);
          this.headGroup.add(fin);
        } else {
          for (let i = 0; i < 5; i++) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.17, 5), hairMat);
            const ang = -0.7 + i * 0.36;
            cone.position.set(
              Math.sin(ang) * headR * 1.05,
              headCenterY + Math.cos(ang) * headR * 1.15 + 0.04,
              0
            );
            cone.rotation.z = -ang;
            this.headGroup.add(cone);
          }
        }
        break;
      }
      case 'ponytail': {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.06, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
        cap.position.y = headCenterY + 0.01;
        this.headGroup.add(cap);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 8), hairMat);
        tail.position.set(-headR * 1.25, headCenterY + 0.03, 0);
        tail.rotation.z = 1.95;
        this.headGroup.add(tail);
        break;
      }
      case 'locs': {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.08, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
        cap.position.y = headCenterY + 0.02;
        this.headGroup.add(cap);
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * 0.55 + (i / 6) * Math.PI * 0.9;
          const loc = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.26, 6), hairMat);
          loc.position.set(Math.cos(a) * headR * 1.02, headCenterY - 0.04, Math.sin(a) * headR * 1.02);
          this.headGroup.add(loc);
        }
        break;
      }
      case 'spiky': {
        for (let i = 0; i < 7; i++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 5), hairMat);
          const a = (i / 7) * Math.PI * 2;
          sp.position.set(Math.cos(a) * 0.07, headCenterY + headR * 1.08, Math.sin(a) * 0.07);
          sp.rotation.z = -Math.cos(a) * 0.45;
          sp.rotation.x = Math.sin(a) * 0.45;
          this.headGroup.add(sp);
        }
        break;
      }
      case 'bleached_crop':
      case 'goggles_fade': {
        const crop = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.06, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
        crop.position.y = headCenterY + 0.018;
        this.headGroup.add(crop);
        break;
      }
      case 'beard_buzz': {
        const crop = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.04, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
        crop.position.y = headCenterY + 0.01;
        this.headGroup.add(crop);
        const beard = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.9, headR * 0.65, headR * 1.45), hairMat);
        beard.position.set(headR * 0.52, headCenterY - headR * 0.52, 0);
        this.headGroup.add(beard);
        break;
      }
      case 'shaved_goatee': {
        const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.085), hairMat);
        goatee.position.set(headR * 0.85, headCenterY - headR * 0.56, 0);
        this.headGroup.add(goatee);
        break;
      }
      case 'mustache_band': {
        const stache = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.13), hairMat);
        stache.position.set(headR * 0.9, headCenterY - headR * 0.28, 0);
        this.headGroup.add(stache);
        break;
      }
    }

    if (app.hasHeadband) {
      const bandMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(app.headbandColor || team.accentColor),
        roughness: 0.5,
      });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.04, headR * 1.04, 0.052, 14, 1, true), bandMat);
      band.position.y = headCenterY + headR * 0.42;
      this.headGroup.add(band);
    }

    if (app.hasGoggles) {
      const gogGlass = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.65 });
      const gogBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.058, 0.21), accentMat);
      gogBar.position.set(headR * 0.88, headCenterY + 0.015, 0);
      this.headGroup.add(gogBar);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.042, 0.18), gogGlass);
      lens.position.set(headR * 0.89, headCenterY + 0.015, 0);
      this.headGroup.add(lens);
    }
  }

  public applyState(p: PlayerState, ballHolder: number, time: number): void {
    this.animate(
      {
        x: p.x,
        y: p.y,
        z: p.z,
        facing: p.facing,
        action: p.action,
        actionTimer: p.actionTimer,
        actionDuration: p.actionDuration,
        dunkId: p.dunkId,
        runCycle: p.runCycle,
        onFire: p.onFire,
        heatingUp: p.heatingUp,
        knockdownTimer: p.knockdownTimer,
        hasBall: ballHolder === p.index,
        dribblePhase: p.dribblePhase,
        shotCharge: p.shotCharge,
        turbo: p.turbo,
        turboUsing: p.turboUsing,
        isHuman: p.isHuman,
        humanSlot: p.humanSlot,
      },
      time
    );
  }

  public applyReplayFrame(snap: ReplayPlayerSnapshot, hasBall: boolean, time: number): void {
    this.animate(
      {
        ...snap,
        hasBall,
        dribblePhase: time * 2,
        shotCharge: 0,
        turbo: 100,
        turboUsing: true,
        isHuman: false,
        humanSlot: null,
      },
      time
    );
  }

  private animate(inp: PlayerAnimInput, time: number): void {
    this.root.position.set(inp.x, 0, inp.z);

    // Shadow shrinks softly with jump height
    const airFactor = Math.max(0.38, 1 - inp.y * 0.22);
    this.shadowMesh.scale.set(airFactor, airFactor, 1);

    // Floor indicator ring color & pulse
    const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
    if (inp.isHuman && inp.humanSlot === 0) {
      ringMat.color.set('#00E5FF');
      ringMat.opacity = 0.92;
      this.ringMesh.scale.setScalar(1.06 + Math.sin(time * 7) * 0.05);
      this.arrowMesh.visible = true;
      this.arrowMesh.rotation.y = -inp.facing;
    } else if (inp.isHuman && inp.humanSlot === 1) {
      ringMat.color.set('#FF6D00');
      ringMat.opacity = 0.92;
      this.ringMesh.scale.setScalar(1.06 + Math.sin(time * 7) * 0.05);
      this.arrowMesh.visible = true;
      this.arrowMesh.rotation.y = -inp.facing;
    } else {
      ringMat.color.set(this.team.primaryColor);
      ringMat.opacity = inp.hasBall ? 0.65 : 0.28;
      this.ringMesh.scale.setScalar(inp.hasBall ? 1.0 : 0.88);
      this.arrowMesh.visible = false;
    }

    // ON FIRE / HEATING UP ring glow!
    const fireMat = this.fireAuraMesh.material as THREE.MeshBasicMaterial;
    if (inp.onFire) {
      fireMat.color.set('#FF5722');
      fireMat.opacity = 0.55 + Math.sin(time * 18) * 0.22;
      this.fireAuraMesh.scale.setScalar(1.0 + Math.sin(time * 14) * 0.14);
      this.fireAuraMesh.rotation.z = time * 4;
    } else if (inp.heatingUp) {
      fireMat.color.set('#FFD800');
      fireMat.opacity = 0.3 + Math.sin(time * 10) * 0.12;
      this.fireAuraMesh.scale.setScalar(0.86);
    } else {
      fireMat.opacity = 0;
    }

    // Reset body transforms before pose
    this.bodyGroup.position.set(0, inp.y, 0);
    this.bodyGroup.rotation.set(0, -inp.facing, 0);
    this.hips.position.y = this.baseHipY;
    this.hips.rotation.set(0, 0, 0);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    this.leftShoulder.rotation.set(0, 0, 0);
    this.leftElbow.rotation.set(0, 0, 0);
    this.rightShoulder.rotation.set(0, 0, 0);
    this.rightElbow.rotation.set(0, 0, 0);
    this.leftHip.rotation.set(0, 0, 0);
    this.leftKnee.rotation.set(0, 0, 0);
    this.rightHip.rotation.set(0, 0, 0);
    this.rightKnee.rotation.set(0, 0, 0);
    this.stunStarsGroup.visible = false;

    const t = inp.actionDuration > 0 ? Math.min(1, inp.actionTimer / inp.actionDuration) : 0;

    // --- POSE STATE MACHINE ---
    if (inp.action === 'knockdown') {
      // Sprawled flat on hardwood + dizzy spinning stars!
      const rise = inp.knockdownTimer < 0.22 ? 1 - inp.knockdownTimer / 0.22 : 0;
      this.hips.position.y = 0.22 + rise * (this.baseHipY - 0.22);
      this.hips.rotation.z = (Math.PI * 0.48) * (1 - rise);
      this.leftShoulder.rotation.z = 1.2;
      this.rightShoulder.rotation.z = -1.2;
      this.leftHip.rotation.z = 0.35;
      this.rightHip.rotation.z = -0.35;
      this.stunStarsGroup.visible = true;
      this.stunStarsGroup.rotation.y = time * 8;
      return;
    }

    if (inp.action === 'dunk' && inp.dunkId) {
      this.poseDunk(inp.dunkId, t);
      return;
    }

    if (inp.action === 'layup') {
      this.torsoGroup.rotation.z = -0.25;
      this.rightShoulder.rotation.z = 2.75; // High finger roll extension!
      this.rightElbow.rotation.z = 0.2;
      this.leftShoulder.rotation.z = 0.7;
      this.rightHip.rotation.z = 0.95; // Classic driving knee up!
      this.rightKnee.rotation.z = -1.25;
      this.leftHip.rotation.z = -0.3;
      return;
    }

    if (inp.action === 'alley_oop_jump') {
      // Soaring catch-ready pose!
      this.torsoGroup.rotation.z = 0.15;
      this.leftShoulder.rotation.z = 2.85;
      this.rightShoulder.rotation.z = 2.85;
      this.leftHip.rotation.z = 0.45;
      this.leftKnee.rotation.z = -0.75;
      this.rightHip.rotation.z = 0.35;
      this.rightKnee.rotation.z = -0.65;
      return;
    }

    if (inp.action === 'shoot_charge') {
      const c = inp.shotCharge;
      this.hips.position.y = this.baseHipY - (c < 0.2 ? 0.14 : 0);
      this.torsoGroup.rotation.z = -0.08 + c * 0.16;
      // Bring ball smoothly up overhead!
      this.rightShoulder.rotation.z = 1.1 + c * 1.65;
      this.rightElbow.rotation.z = 1.2 - c * 0.65;
      this.leftShoulder.rotation.z = 1.0 + c * 1.35;
      this.leftElbow.rotation.z = 1.1 - c * 0.45;
      this.leftHip.rotation.z = c < 0.2 ? 0.45 : -0.15;
      this.leftKnee.rotation.z = c < 0.2 ? -0.75 : -0.25;
      this.rightHip.rotation.z = c < 0.2 ? 0.45 : -0.15;
      this.rightKnee.rotation.z = c < 0.2 ? -0.75 : -0.25;
      return;
    }

    if (inp.action === 'shoot_release') {
      // Goose-neck follow-through hold!
      this.rightShoulder.rotation.z = 2.65;
      this.rightElbow.rotation.z = 0.12;
      this.leftShoulder.rotation.z = 1.85;
      this.leftHip.rotation.z = -0.1;
      this.rightHip.rotation.z = -0.1;
      return;
    }

    if (inp.action === 'pump_fake') {
      this.hips.position.y = this.baseHipY - 0.1;
      this.rightShoulder.rotation.z = 2.1;
      this.leftShoulder.rotation.z = 2.0;
      this.leftHip.rotation.z = 0.35;
      this.leftKnee.rotation.z = -0.6;
      this.rightHip.rotation.z = 0.35;
      this.rightKnee.rotation.z = -0.6;
      return;
    }

    if (inp.action === 'block' || inp.action === 'rebound') {
      // Explosive outstretched swat / two-hand board grab!
      this.torsoGroup.rotation.z = 0.12;
      this.rightShoulder.rotation.z = 2.95;
      this.leftShoulder.rotation.z = inp.action === 'rebound' ? 2.9 : 1.1;
      this.leftHip.rotation.z = 0.32;
      this.leftKnee.rotation.z = -0.6;
      this.rightHip.rotation.z = 0.22;
      this.rightKnee.rotation.z = -0.45;
      return;
    }

    if (inp.action === 'shove') {
      // Heavy two-handed forearm smash forward!
      this.torsoGroup.rotation.z = -0.42;
      this.leftShoulder.rotation.z = 1.65;
      this.rightShoulder.rotation.z = 1.65;
      this.leftElbow.rotation.z = 0.15;
      this.rightElbow.rotation.z = 0.15;
      this.leftHip.rotation.z = 0.45;
      this.rightHip.rotation.z = -0.5;
      return;
    }

    if (inp.action === 'steal') {
      // Low quick reach swipe!
      this.hips.position.y = this.baseHipY - 0.14;
      this.torsoGroup.rotation.z = -0.38;
      this.rightShoulder.rotation.z = 1.55;
      this.rightShoulder.rotation.y = 0.45 * Math.sin(t * Math.PI);
      this.leftShoulder.rotation.z = -0.45;
      this.leftHip.rotation.z = 0.55;
      this.leftKnee.rotation.z = -0.8;
      this.rightHip.rotation.z = -0.45;
      return;
    }

    if (inp.action === 'pass') {
      this.torsoGroup.rotation.z = -0.18;
      this.leftShoulder.rotation.z = 1.55;
      this.rightShoulder.rotation.z = 1.55;
      return;
    }

    if (inp.action === 'celebrate') {
      const hop = Math.abs(Math.sin(time * 7.5)) * 0.45;
      this.bodyGroup.position.y = hop;
      this.rightShoulder.rotation.z = 2.75 + Math.sin(time * 12) * 0.25;
      this.leftShoulder.rotation.z = 2.55 - Math.sin(time * 12) * 0.25;
      return;
    }

    if (inp.action === 'run') {
      const c = inp.runCycle;
      const stride = Math.sin(c);
      const sprintLean = inp.turboUsing ? -0.32 : -0.18;
      this.hips.position.y = this.baseHipY - Math.abs(Math.cos(c)) * 0.08;
      this.torsoGroup.rotation.z = sprintLean;
      this.torsoGroup.rotation.y = stride * 0.14;

      // Pumping legs
      this.leftHip.rotation.z = stride * 0.85;
      this.leftKnee.rotation.z = Math.min(0, -Math.max(0, -Math.cos(c)) * 1.15 - 0.15);
      this.rightHip.rotation.z = -stride * 0.85;
      this.rightKnee.rotation.z = Math.min(0, -Math.max(0, Math.cos(c)) * 1.15 - 0.15);

      // Pumping arms (or dribbling arm!)
      this.leftShoulder.rotation.z = -stride * 0.78;
      this.leftElbow.rotation.z = 0.85;
      if (inp.hasBall) {
        const drib = Math.sin(inp.dribblePhase * Math.PI * 2);
        this.rightShoulder.rotation.z = 0.72 + drib * 0.35;
        this.rightElbow.rotation.z = 0.65 - drib * 0.35;
      } else {
        this.rightShoulder.rotation.z = stride * 0.78;
        this.rightElbow.rotation.z = 0.85;
      }
      return;
    }

    // --- IDLE ATHLETIC STANCE ---
    const bob = Math.sin(time * 4.5 + inp.x) * 0.03;
    this.hips.position.y = this.baseHipY - 0.06 + bob;
    this.torsoGroup.rotation.z = -0.1;
    this.leftHip.rotation.z = 0.22;
    this.leftKnee.rotation.z = -0.4;
    this.rightHip.rotation.z = 0.18;
    this.rightKnee.rotation.z = -0.35;
    this.leftShoulder.rotation.z = 0.45;
    this.leftElbow.rotation.z = 0.75;
    if (inp.hasBall) {
      const drib = Math.sin(inp.dribblePhase * Math.PI * 2);
      this.rightShoulder.rotation.z = 0.68 + drib * 0.38;
      this.rightElbow.rotation.z = 0.65 - drib * 0.4;
    } else {
      // Defensive ready hands!
      this.rightShoulder.rotation.z = 0.52;
      this.rightElbow.rotation.z = 0.85;
    }
  }

  /** All 8 distinct signature dunk poses! */
  private poseDunk(id: DunkId, t: number): void {
    const preSlam = Math.min(1, t / 0.76);
    const slammed = t >= 0.76;

    switch (id) {
      case 'tomahawk': {
        // Cock right arm way back behind head -> violent chop at rim!
        this.torsoGroup.rotation.z = slammed ? -0.35 : 0.38 * Math.sin(preSlam * Math.PI);
        this.rightShoulder.rotation.z = slammed ? 1.8 : 2.1 + preSlam * 1.45;
        this.rightElbow.rotation.z = slammed ? 0.1 : 0.65;
        this.leftShoulder.rotation.z = -0.65;
        this.leftHip.rotation.z = 0.65;
        this.leftKnee.rotation.z = -1.1;
        this.rightHip.rotation.z = -0.45;
        this.rightKnee.rotation.z = -0.65;
        break;
      }
      case 'two_hand_slam': {
        // Both hands cocked high behind head, tucked knees, double-arm hammer!
        this.torsoGroup.rotation.z = slammed ? -0.25 : 0.28;
        this.leftShoulder.rotation.z = slammed ? 2.1 : 3.25;
        this.rightShoulder.rotation.z = slammed ? 2.1 : 3.25;
        this.leftElbow.rotation.z = slammed ? 0.15 : 0.85;
        this.rightElbow.rotation.z = slammed ? 0.15 : 0.85;
        this.leftHip.rotation.z = 0.95;
        this.leftKnee.rotation.z = -1.55;
        this.rightHip.rotation.z = 0.95;
        this.rightKnee.rotation.z = -1.55;
        break;
      }
      case 'windmill_360': {
        // Full 360 body spin + giant windmill arm circle!
        this.bodyGroup.rotation.y += preSlam * Math.PI * 2;
        this.rightShoulder.rotation.z = 0.6 + preSlam * Math.PI * 2.1;
        this.leftShoulder.rotation.z = 0.5;
        this.leftHip.rotation.z = 0.5;
        this.leftKnee.rotation.z = -0.85;
        this.rightHip.rotation.z = -0.35;
        break;
      }
      case 'between_legs': {
        // Dramatic mid-air scissor stride passing ball underneath thigh!
        this.torsoGroup.rotation.z = -0.22;
        const passPhase = Math.sin(preSlam * Math.PI);
        this.rightHip.rotation.z = 1.35 * passPhase + 0.3;
        this.rightKnee.rotation.z = -0.85;
        this.leftHip.rotation.z = -0.85 * passPhase;
        this.leftKnee.rotation.z = -0.5;
        this.rightShoulder.rotation.z = preSlam < 0.5 ? 0.45 : 2.9;
        this.leftShoulder.rotation.z = preSlam < 0.5 ? 0.85 : -0.4;
        break;
      }
      case 'reverse_double': {
        // Facing away / sideways, double-clutch low dip then reverse overhead jam!
        this.bodyGroup.rotation.y += Math.PI * (0.2 + preSlam * 0.8);
        const dip = preSlam < 0.55 ? 0.65 : 2.95;
        this.torsoGroup.rotation.z = preSlam < 0.55 ? -0.35 : 0.42;
        this.leftShoulder.rotation.z = dip;
        this.rightShoulder.rotation.z = dip;
        this.leftHip.rotation.z = 0.7;
        this.leftKnee.rotation.z = -1.2;
        this.rightHip.rotation.z = 0.7;
        this.rightKnee.rotation.z = -1.2;
        break;
      }
      case 'superman_meteor': {
        // Iconic horizontal Superman dive soaring from the free-throw line!
        this.hips.rotation.z = slammed ? -0.25 : -0.88 * Math.sin(preSlam * Math.PI * 0.8);
        this.rightShoulder.rotation.z = 2.95;
        this.leftShoulder.rotation.z = -0.5;
        this.leftHip.rotation.z = -0.45;
        this.leftKnee.rotation.z = -0.3;
        this.rightHip.rotation.z = 0.35;
        this.rightKnee.rotation.z = -0.6;
        break;
      }
      case 'helicopter_720': {
        // Wild 720 double-spin vortex tornado!
        this.bodyGroup.rotation.y += preSlam * Math.PI * 4;
        this.torsoGroup.rotation.z = -0.18;
        this.rightShoulder.rotation.z = 2.8;
        this.leftShoulder.rotation.z = 2.4;
        this.leftHip.rotation.z = 1.05;
        this.leftKnee.rotation.z = -1.6;
        this.rightHip.rotation.z = 1.05;
        this.rightKnee.rotation.z = -1.6;
        break;
      }
      case 'shatter_monster': {
        // Rim-shaking giant two-hand power hang!
        this.torsoGroup.rotation.z = slammed ? 0.35 : 0.48 * Math.sin(preSlam * Math.PI);
        this.leftShoulder.rotation.z = slammed ? 3.05 : 3.35;
        this.rightShoulder.rotation.z = slammed ? 3.05 : 3.35;
        // Swing legs forward while hanging on rim after slam!
        const hangSwing = slammed ? 1.15 : 0.55;
        this.leftHip.rotation.z = hangSwing;
        this.rightHip.rotation.z = hangSwing;
        this.leftKnee.rotation.z = -0.8;
        this.rightKnee.rotation.z = -0.8;
        break;
      }
    }
  }
}
