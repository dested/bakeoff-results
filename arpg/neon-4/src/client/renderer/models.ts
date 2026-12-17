import * as THREE from 'three';
import { MONSTERS } from '../../shared/monsters';
import type {
  ArmorVisual,
  ClassId,
  ElementType,
  HelmVisual,
  MonsterArchetypeId,
  OffhandVisual,
  Rarity,
  VisualGear,
  WeaponVisual,
} from '../../shared/types';
import type { ProceduralTextureSet } from './textures';

const RARITY_HEX: Record<Rarity, number> = {
  common: 0x9c988e,
  magic: 0x529dff,
  rare: 0xf5c542,
  epic: 0xc266ff,
  legendary: 0xff7b24,
};

const ELEMENT_HEX: Record<ElementType, number> = {
  physical: 0xd8dce0,
  fire: 0xff6e1f,
  frost: 0x6be0ff,
  lightning: 0x6ba6ff,
  venom: 0x54e84f,
  shadow: 0xb85cff,
};

function matStandard(color: number, roughness = 0.55, metalness = 0.35, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

// ==================== ARTICULATED HERO MODEL WITH DYNAMIC VISIBLE GEAR ====================

export class HeroModel {
  public root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private capeMesh: THREE.Mesh;
  private helmMount = new THREE.Group();
  private weaponMount = new THREE.Group();
  private offhandMount = new THREE.Group();
  private armorMount = new THREE.Group();
  private aegisSphere: THREE.Mesh;
  private legendHalo: THREE.Mesh;
  private bannerGlow: THREE.Mesh;
  private selectionRing: THREE.Mesh;
  private walkPhase = 0;
  private hitFlashUntil = 0;

  constructor(
    public classId: ClassId,
    gear: VisualGear,
    textures: ProceduralTextureSet,
    isSelf: boolean
  ) {
    this.root.add(this.bodyPivot);

    // Contact shadow + class/party ground ring
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    this.root.add(shadow);

    this.selectionRing = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 1.85),
      new THREE.MeshBasicMaterial({
        map: textures.ringDecal,
        color: isSelf ? 0xffd269 : 0x6cb8ff,
        transparent: true,
        opacity: isSelf ? 0.58 : 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.position.y = 0.06;
    this.root.add(this.selectionRing);

    // Legendary prestige runic halo under feet!
    this.legendHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3),
      new THREE.MeshBasicMaterial({
        map: textures.runeCircle,
        color: 0xff8a2b,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.legendHalo.rotation.x = -Math.PI / 2;
    this.legendHalo.position.y = 0.07;
    this.legendHalo.visible = false;
    this.root.add(this.legendHalo);

    // Warlord's Banner buff aura ring
    this.bannerGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 2.0),
      new THREE.MeshBasicMaterial({
        map: textures.ringDecal,
        color: 0xffc847,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.bannerGlow.rotation.x = -Math.PI / 2;
    this.bannerGlow.position.y = 0.08;
    this.bannerGlow.visible = false;
    this.root.add(this.bannerGlow);

    // Legs
    const bootMat = matStandard(0x28211c, 0.78, 0.2);
    const makeLeg = (x: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.68, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.45, 7), bootMat);
      thigh.position.y = -0.2;
      thigh.castShadow = true;
      g.add(thigh);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.28), bootMat);
      shin.position.set(0, -0.5, 0.04);
      shin.castShadow = true;
      g.add(shin);
      return g;
    };
    this.leftLeg = makeLeg(-0.19);
    this.rightLeg = makeLeg(0.19);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Torso & Armor Mount
    this.torsoGroup.position.set(0, 1.05, 0);
    this.bodyPivot.add(this.torsoGroup);
    this.torsoGroup.add(this.armorMount);

    // Flowing Cape
    const capeGeo = new THREE.PlaneGeometry(0.76, 1.15, 2, 4);
    capeGeo.translate(0, -0.55, 0);
    this.capeMesh = new THREE.Mesh(
      capeGeo,
      new THREE.MeshStandardMaterial({
        color: classId === 'ironbound' ? 0x8a1e1e : classId === 'weaver' ? 0x26356b : 0x1e382b,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
    );
    this.capeMesh.position.set(0, 0.34, -0.26);
    this.capeMesh.rotation.x = 0.18;
    this.capeMesh.castShadow = true;
    this.torsoGroup.add(this.capeMesh);

    // Head + Helm mount
    this.headGroup.position.set(0, 0.56, 0);
    const skinMat = matStandard(0xd6ae8c, 0.75, 0.05);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), skinMat);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);
    this.headGroup.add(this.helmMount);
    this.torsoGroup.add(this.headGroup);

    // Arms + Weapon/Offhand mounts
    const armMat = matStandard(0x3a3735, 0.6, 0.45);
    const buildArm = (x: number, mount: THREE.Group) => {
      const g = new THREE.Group();
      g.position.set(x, 0.34, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.56, 7), armMat);
      upper.position.y = -0.25;
      upper.castShadow = true;
      g.add(upper);
      mount.position.set(0, -0.52, 0.14);
      g.add(mount);
      return g;
    };
    this.leftArm = buildArm(-0.44, this.offhandMount);
    this.rightArm = buildArm(0.44, this.weaponMount);
    this.torsoGroup.add(this.leftArm, this.rightArm);

    // Aegis of Embers molten sphere
    this.aegisSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 1),
      new THREE.MeshBasicMaterial({
        color: 0xff8b26,
        wireframe: true,
        transparent: true,
        opacity: 0.52,
      })
    );
    this.aegisSphere.position.y = 1.1;
    this.aegisSphere.visible = false;
    this.root.add(this.aegisSphere);

    this.applyGear(gear);
  }

  public setRingColor(hex: number, opacity: number): void {
    const m = this.selectionRing.material as THREE.MeshBasicMaterial;
    m.color.setHex(hex);
    m.opacity = opacity;
  }

  public triggerHitFlash(): void {
    this.hitFlashUntil = performance.now() + 120;
  }

  public applyGear(gear: VisualGear): void {
    this.clearGroup(this.armorMount);
    this.clearGroup(this.helmMount);
    this.clearGroup(this.weaponMount);
    this.clearGroup(this.offhandMount);

    this.buildArmor(gear.armor, gear.armorRarity);
    this.buildHelm(gear.helm, gear.helmRarity);
    this.buildWeapon(gear.weapon, gear.weaponRarity, gear.weaponElement, gear.weaponTemper);
    this.buildOffhand(gear.offhand, gear.offhandRarity);

    this.legendHalo.visible = gear.hasLegendary;

    // Grounded dark-fantasy gothic cape palette (deep crimson, midnight indigo, forest obsidian) with subtle trim prestige!
    const capeMat = this.capeMesh.material as THREE.MeshStandardMaterial;
    if (gear.armorRarity === 'legendary') {
      capeMat.color.setHex(0x6e1810);
      capeMat.emissive.setHex(0x380c04);
      capeMat.emissiveIntensity = 0.45;
    } else if (gear.armorRarity === 'epic') {
      capeMat.color.setHex(this.classId === 'ironbound' ? 0x5c1820 : this.classId === 'weaver' ? 0x1e2554 : 0x183028);
      capeMat.emissive.setHex(0x140b21);
      capeMat.emissiveIntensity = 0.25;
    } else if (gear.armorRarity === 'rare') {
      capeMat.color.setHex(this.classId === 'ironbound' ? 0x6b201b : this.classId === 'weaver' ? 0x202d59 : 0x1c3626);
      capeMat.emissive.setHex(0x000000);
    } else {
      capeMat.color.setHex(this.classId === 'ironbound' ? 0x591c1c : this.classId === 'weaver' ? 0x1e284a : 0x1b2e24);
      capeMat.emissive.setHex(0x000000);
    }
  }

  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  }

  private buildArmor(visual: ArmorVisual, rarity: Rarity): void {
    const trimHex = rarity === 'common' ? 0x7d766b : rarity === 'magic' ? 0x5d9be6 : rarity === 'rare' ? 0xd9a841 : rarity === 'epic' ? 0xb87be8 : 0xff8a2b;
    const isLeg = rarity === 'legendary';
    const isEpic = rarity === 'epic';
    // Realistic weathered steel, gunmetal, dark leather, midnight cloth
    const baseColors: Record<ArmorVisual, number> = {
      tunic: 0x383f33,
      hauberk: 0x58606b,
      plate: 0x3b424d,
      vestments: 0x23294a,
      demonhide: 0x2a2026,
    };
    const metal = visual === 'plate' ? 0.84 : visual === 'hauberk' ? 0.64 : 0.16;
    const bodyMat = matStandard(
      baseColors[visual],
      visual === 'plate' ? 0.28 : 0.68,
      metal,
      isLeg ? 0x3b1606 : 0x000000,
      isLeg ? 0.35 : 0
    );
    const steelMat = matStandard(visual === 'plate' ? 0x545d6b : 0x454a52, 0.32, 0.82);
    const trimMat = matStandard(trimHex, 0.28, 0.82, isLeg || isEpic ? trimHex : 0x000000, isLeg ? 0.7 : isEpic ? 0.32 : 0);

    // Sculpted beveled chest cuirass
    const chestW = visual === 'plate' ? 0.74 : visual === 'vestments' ? 0.58 : 0.64;
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(chestW * 0.58, chestW * 0.45, 0.74, 8), bodyMat);
    chest.castShadow = true;
    this.armorMount.add(chest);

    // Ornate chest filigree strap / heraldic plate
    const plastron = new THREE.Mesh(new THREE.BoxGeometry(chestW * 0.44, 0.42, 0.08), trimMat);
    plastron.position.set(0, 0.06, chestW * 0.48);
    this.armorMount.add(plastron);

    // Waist belt & buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(chestW * 0.49, chestW * 0.49, 0.13, 8), matStandard(0x2a1d15, 0.8, 0.15));
    belt.position.y = -0.3;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.1), trimMat);
    buckle.position.set(0, -0.3, chestW * 0.47);
    this.armorMount.add(belt, buckle);

    // Skirt / Robe lower coat for vestments & demonhide
    if (visual === 'vestments' || visual === 'demonhide') {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.58, 8, 1, true), bodyMat);
      skirt.material.side = THREE.DoubleSide;
      skirt.position.y = -0.58;
      this.armorMount.add(skirt);
    }

    // Layered metallic shoulder pauldrons with subtle rarity trim rim (never solid neon!)
    const pSize = visual === 'plate' ? 0.28 : visual === 'hauberk' ? 0.23 : 0.19;
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(pSize, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62),
        visual === 'plate' || visual === 'hauberk' ? steelMat : bodyMat
      );
      pauldron.position.set(side * 0.44, 0.34, 0);
      pauldron.rotation.z = -side * 0.35;
      pauldron.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(pSize * 0.92, 0.032, 5, 10), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.04;
      pauldron.add(rim);
      this.armorMount.add(pauldron);
    }
  }

  private buildHelm(visual: HelmVisual, rarity: Rarity): void {
    if (visual === 'none') return;
    const accent = RARITY_HEX[rarity];
    const em = rarity === 'legendary' || rarity === 'epic' ? accent : 0x000000;
    const emI = rarity === 'legendary' ? 0.65 : rarity === 'epic' ? 0.35 : 0;
    const steelMat = matStandard(rarity === 'common' ? 0x697078 : 0x4b525c, 0.36, 0.78, em, emI * 0.3);
    const trimMat = matStandard(accent, 0.3, 0.8, em, emI);

    if (visual === 'hood') {
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.56, 8), matStandard(0x282b4f, 0.82, 0.1, em, emI * 0.4));
      hood.position.set(0, 0.15, -0.04);
      hood.rotation.x = -0.22;
      this.helmMount.add(hood);
    } else if (visual === 'witch_hat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.05, 14), matStandard(0x221d24, 0.8, 0.12));
      brim.position.y = 0.15;
      this.helmMount.add(brim);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 10), matStandard(0x26202b, 0.78, 0.12));
      cone.position.y = 0.44;
      cone.rotation.x = -0.15;
      this.helmMount.add(cone);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.08, 10), trimMat);
      band.position.y = 0.21;
      this.helmMount.add(band);
    } else if (visual === 'crown') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.15, 8, 1, true), trimMat);
      ring.material.side = THREE.DoubleSide;
      ring.position.y = 0.18;
      this.helmMount.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), trimMat);
        spike.position.set(Math.cos(a) * 0.25, 0.32, Math.sin(a) * 0.25);
        this.helmMount.add(spike);
      }
    } else if (visual === 'skull_mask') {
      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), matStandard(0xd6cfc2, 0.65, 0.15));
      mask.scale.set(0.95, 1.05, 1.05);
      this.helmMount.add(mask);
      for (const ex of [-0.08, 0.08]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), new THREE.MeshBasicMaterial({ color: 0x52ff91 }));
        eye.position.set(ex, 0.03, 0.23);
        this.helmMount.add(eye);
      }
    } else {
      // Iron helm, horned helm, or crested greathelm
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.42, 8), steelMat);
      dome.position.y = 0.06;
      this.helmMount.add(dome);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.12), new THREE.MeshBasicMaterial({ color: rarity === 'legendary' ? 0xff9d2b : 0x111114 }));
      visor.position.set(0, 0.05, 0.24);
      this.helmMount.add(visor);
      if (visual === 'horned_helm' || visual === 'greathelm') {
        for (const s of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42, 6), trimMat);
          horn.position.set(s * 0.28, 0.24, 0.02);
          horn.rotation.z = -s * 0.72;
          this.helmMount.add(horn);
        }
      }
      if (visual === 'greathelm') {
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.48), trimMat);
        crest.position.set(0, 0.34, -0.02);
        this.helmMount.add(crest);
      }
    }
  }

  private buildWeapon(visual: WeaponVisual, rarity: Rarity, element: ElementType | undefined, temper: number): void {
    const elemHex = element ? ELEMENT_HEX[element] : RARITY_HEX[rarity];
    const hasGlow = !!element || rarity === 'epic' || rarity === 'legendary' || temper > 0;
    const glowInt = (rarity === 'legendary' ? 1.55 : rarity === 'epic' ? 0.95 : temper > 0 ? 0.55 : 0.45) + temper * 0.15;

    const bladeMat = matStandard(
      rarity === 'legendary' ? elemHex : 0xcbd3dc,
      0.24,
      0.88,
      hasGlow ? elemHex : 0x000000,
      hasGlow ? glowInt : 0
    );
    const hiltMat = matStandard(RARITY_HEX[rarity], 0.38, 0.72);
    const woodMat = matStandard(0x4a311f, 0.85, 0.08);

    const g = new THREE.Group();
    if (visual === 'sword' || visual === 'greatsword') {
      const len = visual === 'greatsword' ? 1.75 : 1.18;
      const w = visual === 'greatsword' ? 0.17 : 0.11;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, len), bladeMat);
      blade.position.z = len * 0.5 + 0.12;
      blade.castShadow = true;
      g.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.09), hiltMat);
      guard.position.z = 0.12;
      g.add(guard);
    } else if (visual === 'axe') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 6), woodMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.65;
      g.add(shaft);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.46), bladeMat);
      head.position.z = 1.18;
      head.castShadow = true;
      g.add(head);
    } else if (visual === 'mace') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 6), woodMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.55;
      g.add(shaft);
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), bladeMat);
      head.position.z = 1.15;
      g.add(head);
    } else if (visual === 'staff' || visual === 'wand') {
      const len = visual === 'staff' ? 1.95 : 0.85;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, len, 7), woodMat);
      shaft.position.y = len * 0.35 - 0.15;
      shaft.rotation.x = 0.35;
      g.add(shaft);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(visual === 'staff' ? 0.22 : 0.14, 0),
        new THREE.MeshStandardMaterial({
          color: elemHex,
          emissive: elemHex,
          emissiveIntensity: 1.9,
          roughness: 0.15,
        })
      );
      orb.position.set(0, len * 0.8 - 0.1, 0.35);
      g.add(orb);
    } else if (visual === 'crossbow') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.95), woodMat);
      stock.position.z = 0.42;
      g.add(stock);
      const limbs = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.1), bladeMat);
      limbs.position.z = 0.72;
      g.add(limbs);
    } else if (visual === 'daggers') {
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.78), bladeMat);
      d1.position.z = 0.42;
      g.add(d1);
    }

    this.weaponMount.add(g);
  }

  private buildOffhand(visual: OffhandVisual, rarity: Rarity): void {
    if (visual === 'none') return;
    const accent = RARITY_HEX[rarity];
    const isHigh = rarity === 'epic' || rarity === 'legendary';
    const trimMat = matStandard(accent, 0.32, 0.8, isHigh ? accent : 0x000000, isHigh ? 0.75 : 0);

    if (visual === 'kite_shield' || visual === 'tower_shield') {
      const w = visual === 'tower_shield' ? 0.68 : 0.52;
      const h = visual === 'tower_shield' ? 0.96 : 0.72;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), matStandard(0x363b45, 0.42, 0.72));
      body.position.set(-0.08, 0.05, 0.18);
      body.castShadow = true;
      const boss = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, h * 0.55, 0.13), trimMat);
      boss.position.set(-0.08, 0.05, 0.19);
      this.offhandMount.add(body, boss);
    } else if (visual === 'grimoire' || visual === 'orb') {
      const mesh =
        visual === 'orb'
          ? new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.6 }))
          : new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.12), trimMat);
      mesh.position.set(-0.1, 0.15, 0.25);
      this.offhandMount.add(mesh);
    } else if (visual === 'dirk') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.65), trimMat);
      blade.position.z = 0.35;
      this.offhandMount.add(blade);
    } else if (visual === 'quiver') {
      const qv = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.62, 7), matStandard(0x4a311e, 0.85, 0.1));
      qv.position.set(0.35, 0.65, -0.45);
      qv.rotation.z = 0.4;
      this.offhandMount.add(qv);
    }
  }

  public updateAnim(dt: number, t: number, anim: number, flags: number): void {
    // Cloak invisibility alpha
    const cloaked = (flags & 1) !== 0;
    const aegis = (flags & 2) !== 0;
    const bannerBuff = (flags & 4) !== 0;
    this.aegisSphere.visible = aegis;
    this.bannerGlow.visible = bannerBuff;
    if (aegis) this.aegisSphere.rotation.y += dt * 2.2;
    if (this.legendHalo.visible) this.legendHalo.rotation.z += dt * 0.55;

    // Reset default transforms smoothly
    this.bodyPivot.position.y = 0;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.torsoGroup.rotation.set(0, 0, 0);

    if (anim === 6) {
      // Dead collapse
      this.bodyPivot.rotation.x = -Math.PI * 0.48;
      this.bodyPivot.position.y = 0.22;
      return;
    }

    if (anim === 4) {
      // Whirlwind cyclone!
      this.walkPhase += dt * 22;
      this.bodyPivot.rotation.y = this.walkPhase;
      this.rightArm.rotation.x = -1.45;
      this.rightArm.rotation.z = -1.1;
      this.leftArm.rotation.x = -1.2;
      this.capeMesh.rotation.x = 0.9;
      return;
    }

    if (anim === 5) {
      // Earthshatter Leap slam pose
      this.bodyPivot.position.y = 0.45 + Math.abs(Math.sin(t * 16)) * 0.7;
      this.rightArm.rotation.x = -2.2;
      return;
    }

    if (anim === 1) {
      // Energetic ARPG run stride
      this.walkPhase += dt * 13.5;
      const s = Math.sin(this.walkPhase);
      this.leftLeg.rotation.x = s * 0.78;
      this.rightLeg.rotation.x = -s * 0.78;
      this.leftArm.rotation.x = -s * 0.55;
      this.rightArm.rotation.x = s * 0.45 - 0.35;
      this.bodyPivot.position.y = Math.abs(Math.cos(this.walkPhase)) * 0.1;
      this.torsoGroup.rotation.x = 0.14;
      this.capeMesh.rotation.x = 0.5 + Math.abs(s) * 0.25;
    } else if (anim === 2 || anim === 3 || anim === 7) {
      // Crisp weapon swing / cast / barrage
      const swing = Math.sin(t * 24);
      this.torsoGroup.rotation.y = swing * 0.55;
      this.rightArm.rotation.x = -1.25 + swing * 0.85;
      this.leftArm.rotation.x = anim === 3 ? -1.1 : -0.4;
      this.leftLeg.rotation.x = 0.2;
      this.rightLeg.rotation.x = -0.2;
      this.capeMesh.rotation.x = 0.35;
    } else {
      // Alive breathing idle
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.x = Math.sin(t * 2.2) * 0.06;
      this.rightArm.rotation.x = -0.25 + Math.sin(t * 2.2 + 1) * 0.06;
      this.bodyPivot.position.y = Math.sin(t * 2.5) * 0.03;
      this.capeMesh.rotation.x = 0.18 + Math.sin(t * 3.0) * 0.06;
    }

    // Brief Shadow Cloak visual scale pulse
    this.bodyPivot.scale.setScalar(cloaked ? 0.92 : 1.0);
    const flashing = performance.now() < this.hitFlashUntil;
    this.torsoGroup.scale.setScalar(flashing ? 1.08 : 1.0);
  }
}

// ==================== DISTINCT MONSTER & BOSS 3D MODELS ====================

export class MonsterModel {
  public root = new THREE.Group();
  private body = new THREE.Group();
  private leftWing?: THREE.Mesh;
  private rightWing?: THREE.Mesh;
  private shieldMesh?: THREE.Mesh;
  private crownMesh?: THREE.Mesh;
  private iceBlock: THREE.Mesh;
  private markSigil: THREE.Mesh;
  private immuneSphere: THREE.Mesh;
  private baseScale: number;
  private hitFlashUntil = 0;
  private phase = Math.random() * Math.PI * 2;

  constructor(
    public archetype: MonsterArchetypeId,
    public isLeader: boolean,
    public isBoss: boolean,
    textures: ProceduralTextureSet
  ) {
    const def = MONSTERS[archetype];
    this.baseScale = def.scale * (isLeader ? 1.24 : 1.0);
    this.body.scale.setScalar(this.baseScale);
    this.root.add(this.body);

    // Contact shadow
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(def.radius * (isLeader ? 1.25 : 1.0), 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.44, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    this.root.add(sh);

    // Leader / Boss aura ring
    if (isLeader || isBoss) {
      const aura = new THREE.Mesh(
        new THREE.PlaneGeometry(def.radius * 3.1, def.radius * 3.1),
        new THREE.MeshBasicMaterial({
          map: textures.runeCircle,
          color: isBoss ? 0xff2b2b : 0xffbe3b,
          transparent: true,
          opacity: isBoss ? 0.65 : 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.06;
      this.root.add(aura);
    }

    this.buildArchetypeMesh(archetype, def.colorPrimary, def.colorAccent);

    if (isLeader) {
      this.crownMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.06, 6, 12),
        new THREE.MeshBasicMaterial({ color: 0xffd247 })
      );
      this.crownMesh.rotation.x = Math.PI / 2;
      this.crownMesh.position.y = 2.45 * this.baseScale;
      this.root.add(this.crownMesh);
    }

    // Status FX overlays
    this.iceBlock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(def.radius * 1.35, 0),
      new THREE.MeshStandardMaterial({
        color: 0x8ae8ff,
        emissive: 0x2caeff,
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.55,
        roughness: 0.1,
      })
    );
    this.iceBlock.position.y = 1.0 * this.baseScale;
    this.iceBlock.visible = false;
    this.root.add(this.iceBlock);

    this.markSigil = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.055, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xff3b5c })
    );
    this.markSigil.rotation.x = Math.PI / 2;
    this.markSigil.position.y = 2.65 * this.baseScale;
    this.markSigil.visible = false;
    this.root.add(this.markSigil);

    this.immuneSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(def.radius * 1.55, 1),
      new THREE.MeshBasicMaterial({ color: 0xc25cff, wireframe: true, transparent: true, opacity: 0.65 })
    );
    this.immuneSphere.position.y = 1.3 * this.baseScale;
    this.immuneSphere.visible = false;
    this.root.add(this.immuneSphere);
  }

  private buildArchetypeMesh(arch: MonsterArchetypeId, primary: number, accent: number): void {
    const pMat = matStandard(primary, 0.72, 0.22);
    const aMat = matStandard(accent, 0.35, 0.5, accent, 0.9);
    const darkMetal = matStandard(0x282b33, 0.35, 0.85);

    if (arch === 'training_dummy') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 8), matStandard(0x523820, 0.9, 0.05));
      post.position.y = 0.95;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.14), matStandard(0x523820, 0.9, 0.05));
      cross.position.y = 1.4;
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.82, 8), pMat);
      sack.position.y = 1.25;
      sack.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), pMat);
      head.position.y = 1.85;
      this.body.add(post, cross, sack, head);
      return;
    }

    if (arch === 'eclipse_pylon') {
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), matStandard(0x28183b, 0.25, 0.75, accent, 1.2));
      spire.scale.set(0.75, 2.2, 0.75);
      spire.position.y = 1.8;
      spire.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 6, 18), aMat);
      ring.position.y = 1.8;
      this.body.add(spire, ring);
      return;
    }

    if (arch === 'blight_hound') {
      // Quadruped gaunt beast
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 1.15), pMat);
      torso.position.y = 0.65;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.52, 6), pMat);
      head.rotation.x = Math.PI / 2;
      head.position.set(0, 0.78, 0.72);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.85), aMat);
      spine.position.set(0, 0.94, 0.0);
      for (const lx of [-0.22, 0.22]) {
        for (const lz of [-0.38, 0.38]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.55, 5), pMat);
          leg.position.set(lx, 0.28, lz);
          this.body.add(leg);
        }
      }
      this.body.add(torso, head, spine);
      return;
    }

    if (arch === 'hollow_wraith') {
      // Floating tattered shroud + glowing cyan core
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.65, 8, 1, true), matStandard(primary, 0.6, 0.1, accent, 0.45));
      robe.material.side = THREE.DoubleSide;
      robe.position.y = 1.25;
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), pMat);
      hood.position.y = 2.05;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), aMat);
      core.position.set(0, 1.65, 0.22);
      this.body.add(robe, hood, core);
      return;
    }

    if (arch === 'plague_bloater') {
      // Swollen grotesque green-pustule abomination
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 10), pMat);
      belly.scale.set(1.05, 1.15, 0.98);
      belly.position.y = 1.05;
      belly.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), pMat);
      head.position.set(0, 1.78, 0.18);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const boil = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), aMat);
        boil.position.set(Math.cos(a) * 0.58, 1.0 + (i % 2) * 0.3, Math.sin(a) * 0.58);
        this.body.add(boil);
      }
      this.body.add(belly, head);
      return;
    }

    if (arch === 'obsidian_colossus') {
      // Massive basalt golem with molten core seams
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), aMat);
      core.position.y = 1.25;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 0.85), pMat);
      torso.position.y = 1.3;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.45, 0.48), pMat);
      head.position.y = 2.02;
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.18, 0.44), pMat);
        arm.position.set(s * 0.85, 1.15, 0.15);
        arm.castShadow = true;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.78, 0.42), pMat);
        leg.position.set(s * 0.34, 0.4, 0);
        this.body.add(arm, leg);
      }
      this.body.add(core, torso, head);
      return;
    }

    if (arch === 'malakor_boss') {
      // MALAKOR, THE ECLIPSE SOVEREIGN — Towering dark-plate warlord with burning crown, eclipse halo, greatsword & Phase 3 wings!
      const plate = matStandard(0x1b1524, 0.32, 0.86, 0x3b0b18, 0.55);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.42, 1.15, 8), plate);
      torso.position.y = 1.38;
      torso.castShadow = true;
      const cape = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 1.65),
        new THREE.MeshStandardMaterial({ color: 0x520d16, emissive: 0x38050a, side: THREE.DoubleSide })
      );
      cape.position.set(0, 1.1, -0.45);
      cape.rotation.x = 0.2;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.45, 8), plate);
      head.position.y = 2.18;
      // Glowing crimson eclipse halo behind head!
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 20), aMat);
      halo.position.set(0, 2.35, -0.18);
      // Giant burning greatsword
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 2.35), aMat);
      sword.position.set(0.65, 1.15, 0.95);
      sword.rotation.x = 0.25;
      // Giant pauldrons
      for (const s of [-1, 1]) {
        const paul = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 6), plate);
        paul.position.set(s * 0.68, 1.85, 0);
        paul.rotation.z = -s * 0.65;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.82, 7), plate);
        leg.position.set(s * 0.26, 0.42, 0);
        this.body.add(paul, leg);
      }
      // Phase 3 Spectral Fiery Wings (hidden until Phase 3!)
      const wingMat = new THREE.MeshBasicMaterial({
        color: 0xff3b24,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      });
      const wingGeo = new THREE.PlaneGeometry(1.9, 1.5);
      wingGeo.translate(0.95, 0.2, 0);
      this.rightWing = new THREE.Mesh(wingGeo, wingMat);
      this.rightWing.position.set(0.25, 1.75, -0.35);
      this.rightWing.rotation.y = -0.35;
      this.rightWing.visible = false;

      const lWingGeo = new THREE.PlaneGeometry(1.9, 1.5);
      lWingGeo.translate(-0.95, 0.2, 0);
      this.leftWing = new THREE.Mesh(lWingGeo, wingMat);
      this.leftWing.position.set(-0.25, 1.75, -0.35);
      this.leftWing.rotation.y = 0.35;
      this.leftWing.visible = false;

      this.body.add(torso, cape, head, halo, sword, this.rightWing, this.leftWing);
      return;
    }

    // Humanoid archetypes (thrall, bone_archer, barrow_brute, gravewarden, necrolyte, cinderblade, pyre_acolyte)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.85, 8), pMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), arch === 'bone_archer' ? matStandard(0xe0d9c8, 0.6, 0.1) : pMat);
    head.position.y = 1.66;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), aMat);
    eyes.position.set(0, 1.68, 0.22);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.62, 6), pMat);
      leg.position.set(s * 0.16, 0.32, 0);
      this.body.add(leg);
    }

    if (arch === 'gravewarden') {
      this.shieldMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.96, 0.12), darkMetal);
      this.shieldMesh.position.set(-0.46, 1.02, 0.36);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.15), aMat);
      this.shieldMesh.add(trim);
      const halberd = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 1.45), darkMetal);
      halberd.position.set(0.44, 1.0, 0.6);
      this.body.add(this.shieldMesh, halberd);
    } else if (arch === 'cinderblade') {
      for (const s of [-1, 1]) {
        const scim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.15), aMat);
        scim.position.set(s * 0.44, 0.96, 0.56);
        this.body.add(scim);
      }
    } else if (arch === 'bone_archer') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 5, 10, Math.PI), matStandard(0x5c3e24, 0.8, 0.1));
      bow.rotation.y = Math.PI / 2;
      bow.position.set(0.32, 1.15, 0.45);
      const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.85), aMat);
      arrow.position.set(0.32, 1.15, 0.58);
      this.body.add(bow, arrow);
    } else if (arch === 'barrow_brute') {
      const maul = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 1.35), matStandard(0x63665c, 0.9, 0.1));
      maul.position.set(0.54, 1.1, 0.65);
      this.body.add(maul);
    } else if (arch === 'necrolyte' || arch === 'pyre_acolyte') {
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 7), pMat);
      hood.position.y = 1.9;
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.85, 6), darkMetal);
      staff.position.set(0.42, 1.05, 0.25);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), aMat);
      orb.position.set(0.42, 2.02, 0.25);
      this.body.add(hood, staff, orb);
    } else {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.85), darkMetal);
      blade.position.set(0.4, 0.95, 0.48);
      this.body.add(blade);
    }

    this.body.add(torso, head, eyes);
  }

  public triggerHitFlash(): void {
    this.hitFlashUntil = performance.now() + 115;
  }

  public updateAnim(dt: number, t: number, anim: number, status: number, bossPhase?: number): void {
    const frozen = (status & 1) !== 0;
    const marked = (status & 16) !== 0;
    const immune = (status & 128) !== 0;

    this.iceBlock.visible = frozen;
    this.markSigil.visible = marked;
    this.immuneSphere.visible = immune;
    if (marked) this.markSigil.rotation.z += dt * 3.5;
    if (immune) this.immuneSphere.rotation.y += dt * 1.8;
    if (this.crownMesh) this.crownMesh.rotation.z += dt * 1.4;

    if (this.isBoss && this.leftWing && this.rightWing) {
      const showWings = (bossPhase || 1) >= 3;
      this.leftWing.visible = showWings;
      this.rightWing.visible = showWings;
      if (showWings) {
        const flap = Math.sin(t * 5.2) * 0.28;
        this.rightWing.rotation.y = -0.35 + flap;
        this.leftWing.rotation.y = 0.35 - flap;
      }
    }

    if (this.shieldMesh) {
      // Raise tower shield visibly in front during shieldUp (anim=5)!
      this.shieldMesh.position.x = anim === 5 ? 0 : -0.46;
      this.shieldMesh.position.z = anim === 5 ? 0.56 : 0.36;
    }

    if (anim === 4) {
      // Dead collapse
      this.body.rotation.x = -Math.PI * 0.48;
      this.body.position.y = 0.15;
      return;
    }

    this.body.rotation.x = 0;
    if (this.archetype === 'hollow_wraith' || this.archetype === 'eclipse_pylon') {
      this.body.position.y = 0.2 + Math.sin(t * 3.5 + this.phase) * 0.2;
      if (this.archetype === 'eclipse_pylon') this.body.rotation.y += dt * 1.2;
    } else if (anim === 1) {
      // Walk bob
      this.body.position.y = Math.abs(Math.sin(t * 10 + this.phase)) * 0.14;
      this.body.rotation.z = Math.sin(t * 10 + this.phase) * 0.08;
    } else if (anim === 2) {
      // Attack lunge
      this.body.rotation.x = 0.28;
      this.body.position.y = 0.08;
    } else if (anim === 3) {
      // Heavy windup pulse!
      const pulse = 1 + Math.sin(t * 22) * 0.07;
      this.body.scale.setScalar(this.baseScale * pulse);
      this.body.position.y = 0.12;
      return;
    } else {
      this.body.position.y = Math.sin(t * 2.5 + this.phase) * 0.04;
      this.body.rotation.z = 0;
    }

    const hitPulse = performance.now() < this.hitFlashUntil ? 1.13 : 1.0;
    this.body.scale.setScalar(this.baseScale * hitPulse);
  }
}
