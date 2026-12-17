import * as THREE from 'three';
import {
  BOSS_ARENA_RADIUS,
  BOSS_CENTER,
  BOX_OBSTACLES,
  CIRCLE_OBSTACLES,
  NPCS,
  ROADS,
  TOWN_BOUNDS,
  WAYSTONES,
} from '../../shared/world';
import type { ProceduralTextureSet } from './textures';

export interface WorldVisualHandles {
  group: THREE.Group;
  braziers: Array<{ pos: THREE.Vector3; flame: THREE.Mesh; color: number }>;
  waystoneCrystals: THREE.Mesh[];
  lavaMaterials: THREE.MeshStandardMaterial[];
  bossDaisRune: THREE.Mesh;
  wardLine: THREE.Mesh;
  npcMeshes: Array<{ id: string; role: string; name: string; title: string; x: number; z: number; mesh: THREE.Group }>;
  ambientParticles: THREE.Points;
  ambientGeo: THREE.BufferGeometry;
}

export function buildWorldMesh(textures: ProceduralTextureSet): WorldVisualHandles {
  const group = new THREE.Group();
  const braziers: WorldVisualHandles['braziers'] = [];
  const waystoneCrystals: THREE.Mesh[] = [];
  const lavaMaterials: THREE.MeshStandardMaterial[] = [];
  const npcMeshes: WorldVisualHandles['npcMeshes'] = [];

  // ==================== ZONE TERRAIN PLANES ====================
  const addGroundPlane = (
    x: number,
    z: number,
    w: number,
    d: number,
    mat: THREE.MeshStandardMaterial,
    y = 0
  ) => {
    const geo = new THREE.PlaneGeometry(w, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Base Weeping Barrow moorland (z: -14..98)
  const barrowMat = new THREE.MeshStandardMaterial({
    map: textures.barrow.map,
    bumpMap: textures.barrow.bump,
    bumpScale: 0.35,
    roughness: 0.92,
    metalness: 0.04,
  });
  addGroundPlane(0, 42, 220, 114, barrowMat, -0.02);

  // Lanternhold Cobblestone Sanctuary Plaza (slightly elevated crisp flagstones!)
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobble.map,
    bumpMap: textures.cobble.bump,
    bumpScale: 0.28,
    roughness: 0.68,
    metalness: 0.08,
  });
  addGroundPlane(
    0,
    (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5,
    TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX + 2,
    TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ + 2,
    cobbleMat,
    0.01
  );

  // Sunken Ossuary Granite Courtyard (z: -76..-14)
  const ossuaryMat = new THREE.MeshStandardMaterial({
    map: textures.ossuary.map,
    bumpMap: textures.ossuary.bump,
    bumpScale: 0.3,
    roughness: 0.78,
    metalness: 0.12,
  });
  addGroundPlane(0, -45, 220, 62, ossuaryMat, 0.0);

  // Cinder Bastion & Obsidian Sanctum Volcanic Basalt (z: -182..-76)
  const bastionMat = new THREE.MeshStandardMaterial({
    map: textures.bastion.map,
    bumpMap: textures.bastion.bump,
    bumpScale: 0.45,
    emissive: new THREE.Color(0xff5a18),
    emissiveMap: textures.bastion.emissive,
    emissiveIntensity: 1.15,
    roughness: 0.82,
    metalness: 0.18,
  });
  addGroundPlane(0, -129, 220, 108, bastionMat, 0.0);

  // Roads (properly UV-tiled weathered stone pathways leading through every zone!)
  for (const r of ROADS) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const tex = textures.cobble.map.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, r.width / 4.2), Math.max(1, len / 4.2));
    const rMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.08,
      color: r.zone === 'town' ? 0xbda98c : r.zone === 'bastion' || r.zone === 'sanctum' ? 0x6b5c5c : 0x8f8c82,
    });
    const geo = new THREE.PlaneGeometry(r.width, len);
    const m = new THREE.Mesh(geo, rMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -angle;
    m.position.set((r.x1 + r.x2) * 0.5, 0.03, (r.z1 + r.z2) * 0.5);
    m.receiveShadow = true;
    group.add(m);
  }

  // Sanctuary Ward Line across Northern Gate (glowing golden protective rune bar)
  const wardMat = new THREE.MeshBasicMaterial({
    color: 0xffc65c,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const wardLine = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 0.55), wardMat);
  wardLine.rotation.x = -Math.PI / 2;
  wardLine.position.set(0, 0.06, 46.0);
  group.add(wardLine);

  // Grand Obsidian Sanctum Eclipse Dais (Boss Arena Floor)
  const daisGeo = new THREE.CylinderGeometry(BOSS_ARENA_RADIUS - 0.5, BOSS_ARENA_RADIUS + 0.6, 0.22, 48);
  const daisMat = new THREE.MeshStandardMaterial({
    color: 0x1e1824,
    roughness: 0.58,
    metalness: 0.32,
  });
  const dais = new THREE.Mesh(daisGeo, daisMat);
  dais.position.set(BOSS_CENTER.x, 0.04, BOSS_CENTER.z);
  dais.receiveShadow = true;
  group.add(dais);

  const bossRuneMat = new THREE.MeshBasicMaterial({
    map: textures.runeCircle,
    color: 0xff3b2f,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossDaisRune = new THREE.Mesh(new THREE.PlaneGeometry(BOSS_ARENA_RADIUS * 1.75, BOSS_ARENA_RADIUS * 1.75), bossRuneMat);
  bossDaisRune.rotation.x = -Math.PI / 2;
  bossDaisRune.position.set(BOSS_CENTER.x, 0.17, BOSS_CENTER.z);
  group.add(bossDaisRune);

  // ==================== SHARED ARCHITECTURAL MATERIALS ====================
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall.map,
    bumpMap: textures.stoneWall.bump,
    bumpScale: 0.35,
    roughness: 0.85,
    metalness: 0.08,
  });
  const basaltWallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall.map,
    bumpMap: textures.stoneWall.bump,
    bumpScale: 0.45,
    color: 0x453b44,
    roughness: 0.78,
    metalness: 0.25,
  });
  const ruinMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall.map,
    color: 0x707874,
    roughness: 0.9,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timberWall,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofSlate,
    roughness: 0.74,
    metalness: 0.15,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26282d,
    roughness: 0.42,
    metalness: 0.85,
  });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffc66b });
  const lavaMat = new THREE.MeshStandardMaterial({
    map: textures.lava,
    emissive: new THREE.Color(0xff4a12),
    emissiveMap: textures.lava,
    emissiveIntensity: 1.9,
    roughness: 0.3,
  });
  lavaMaterials.push(lavaMat);

  // ==================== BUILD ALL BOX OBSTACLES ====================
  for (const b of BOX_OBSTACLES) {
    const w = b.hw * 2;
    const d = b.hd * 2;
    const h = b.height;

    if (b.kind === 'lava_chasm') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), lavaMat);
      m.position.set(b.x, 0.02, b.z);
      group.add(m);
      // Craggy basalt rim banks
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x1d171c, roughness: 0.9 });
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, 0.7), rimMat);
        rim.position.set(b.x, 0.25, b.z + side * (b.hd + 0.1));
        rim.castShadow = true;
        group.add(rim);
      }
      continue;
    }

    if (b.kind === 'house' || b.kind === 'forge' || b.kind === 'apothecary') {
      const hg = new THREE.Group();
      hg.position.set(b.x, 0, b.z);

      // Stone foundation plinth
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.1, d + 0.3), wallMat);
      base.position.y = 0.55;
      base.castShadow = true;
      base.receiveShadow = true;
      hg.add(base);

      // Timber plaster walls
      const bodyH = h - 1.4;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, bodyH, d - 0.1), timberMat);
      body.position.y = 1.1 + bodyH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      hg.add(body);

      // Pitched gothic roof
      const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.1, 4);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      roof.position.y = h + 0.9;
      roof.castShadow = true;
      hg.add(roof);

      // Glowing warm windows!
      for (const wx of [-w * 0.24, w * 0.24]) {
        const winF = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.25), warmWinMat);
        winF.position.set(wx, 2.4, d * 0.5 + 0.02);
        hg.add(winF);
        const winB = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.25), warmWinMat);
        winB.rotation.y = Math.PI;
        winB.position.set(wx, 2.4, -d * 0.5 - 0.02);
        hg.add(winB);
      }

      // Special forge hearth with dark stone surround + glowing ember bed + anvil
      if (b.kind === 'forge') {
        const surround = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 1.7), wallMat);
        surround.position.set(b.hw + 0.85, 0.45, -0.5);
        surround.castShadow = true;
        hg.add(surround);
        const coals = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.25, 1.1),
          new THREE.MeshStandardMaterial({ color: 0xff5a18, emissive: 0xff3b08, emissiveIntensity: 2.2 })
        );
        coals.position.set(b.hw + 0.85, 0.92, -0.5);
        hg.add(coals);
        const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.6), ironMat);
        anvil.position.set(b.hw + 2.3, 0.42, 1.5);
        anvil.castShadow = true;
        hg.add(anvil);
      } else if (b.kind === 'apothecary') {
        const signOrb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.65, 1),
          new THREE.MeshStandardMaterial({ color: 0x52b8ff, emissive: 0x2c8dff, emissiveIntensity: 1.8 })
        );
        signOrb.position.set(-b.hw - 1.2, 3.4, 0.8);
        hg.add(signOrb);
      }

      group.add(hg);
      continue;
    }

    if (b.kind === 'crypt') {
      const cg = new THREE.Group();
      cg.position.set(b.x, 0, b.z);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.72, d), ruinMat);
      body.position.y = h * 0.36;
      body.castShadow = true;
      body.receiveShadow = true;
      cg.add(body);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5), wallMat);
      cap.position.y = h * 0.76;
      cap.castShadow = true;
      cg.add(cap);
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.8, w * 0.85, 3), roofMat);
      ridge.rotation.z = Math.PI / 2;
      ridge.position.y = h * 0.95;
      cg.add(ridge);
      group.add(cg);
      continue;
    }

    // Walls, gate towers, pillars, cliffs
    const mat = b.zone === 'bastion' || b.zone === 'sanctum' ? basaltWallMat : b.kind === 'ruin_wall' ? ruinMat : wallMat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(b.x, h * 0.5, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Battlement crenellations on town walls & gate towers
    if (b.kind === 'town_wall' || b.kind === 'gate_tower') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.45, d + 0.35), wallMat);
      cap.position.set(b.x, h + 0.15, b.z);
      cap.castShadow = true;
      group.add(cap);
    }
    if (b.kind === 'gate_tower') {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.5, 3.2, 4), roofMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(b.x, h + 1.9, b.z);
      spire.castShadow = true;
      group.add(spire);
    }
  }

  // Grand Northern Iron Gate overhead arch & portcullis teeth framing the town exit!
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.35, 2.1), wallMat);
  gateArch.position.set(0, 6.2, 46);
  gateArch.castShadow = true;
  group.add(gateArch);
  for (let gx = -5.2; gx <= 5.2; gx += 1.3) {
    const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.2, 6), ironMat);
    spike.position.set(gx, 5.1, 46);
    group.add(spike);
  }
  // Crimson banners flanking the Northern Gate
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0x8f1d1d, roughness: 0.75, side: THREE.DoubleSide });
  for (const bx of [-6.0, 6.0]) {
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.2), bannerMat);
    ban.position.set(bx, 4.1, 47.25);
    group.add(ban);
  }

  // Iron bridges spanning the lava chasm at z = -76
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x3b3539, roughness: 0.65, metalness: 0.5 });
  for (const bx of [0, -43, 43]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.45, 7.6), bridgeMat);
    br.position.set(bx, 0.18, -76);
    br.receiveShadow = true;
    group.add(br);
  }

  // ==================== BUILD ALL CIRCLE OBSTACLES ====================
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x362a21, roughness: 0.95 });
  const leafColors = [0x3d4b2d, 0x5c4222, 0x2c3b29];
  const flameGeo = new THREE.ConeGeometry(0.45, 1.15, 7);

  for (const c of CIRCLE_OBSTACLES) {
    if (c.kind === 'brazier') {
      const bg = new THREE.Group();
      bg.position.set(c.x, 0, c.z);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.4, 8), ironMat);
      stand.position.y = 0.7;
      stand.castShadow = true;
      bg.add(stand);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.42, 0.48, 8), ironMat);
      bowl.position.y = 1.55;
      bg.add(bowl);
      const isSpectral = c.zone === 'ossuary';
      const flameColor = isSpectral ? 0x42f5d4 : 0xff7b24;
      const coreColor = isSpectral ? 0xd9fff8 : 0xfff0a8;
      const flame = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({ color: flameColor, transparent: true, opacity: 0.88 })
      );
      flame.position.y = 2.1;
      const innerCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.72, 6),
        new THREE.MeshBasicMaterial({ color: coreColor })
      );
      innerCore.position.y = -0.15;
      flame.add(innerCore);
      const glowSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowSoft,
          color: flameColor,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glowSprite.scale.set(2.9, 2.9, 1);
      glowSprite.position.y = 2.25;
      bg.add(flame, glowSprite);
      group.add(bg);
      braziers.push({ pos: new THREE.Vector3(c.x, 2.5, c.z), flame, color: flameColor });
      continue;
    }

    if (c.kind === 'waystone') {
      const wg = new THREE.Group();
      wg.position.set(c.x, 0, c.z);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.55, 1.0, 8), wallMat);
      plinth.position.y = 0.5;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      wg.add(plinth);

      // Glowing runic ring at base
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 5.2),
        new THREE.MeshBasicMaterial({
          map: textures.runeCircle,
          color: c.zone === 'town' ? 0xffbf47 : 0x57b8ff,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      wg.add(ring);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({
          color: c.zone === 'town' ? 0xffd269 : 0x69caff,
          emissive: c.zone === 'town' ? 0xff9d24 : 0x2a88ff,
          emissiveIntensity: 1.9,
          roughness: 0.2,
          metalness: 0.3,
        })
      );
      crystal.scale.set(0.75, 1.65, 0.75);
      crystal.position.y = 2.85;
      crystal.castShadow = true;
      const wsGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glowSoft,
          color: c.zone === 'town' ? 0xffbf47 : 0x57b8ff,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      wsGlow.scale.set(4.2, 4.2, 1);
      wsGlow.position.y = 2.85;
      wg.add(crystal, wsGlow);
      waystoneCrystals.push(crystal);
      group.add(wg);
      continue;
    }

    if (c.kind === 'tree') {
      const tg = new THREE.Group();
      tg.position.set(c.x, 0, c.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, c.height * 0.65, 7), barkMat);
      trunk.position.y = c.height * 0.32;
      trunk.rotation.z = ((c.x * 7) % 10 - 5) * 0.025;
      trunk.castShadow = true;
      tg.add(trunk);

      // Gnarled spreading boughs + mossy/autumn dark foliage clusters
      const leafMat = new THREE.MeshStandardMaterial({
        color: leafColors[Math.abs(Math.floor(c.x + c.z)) % leafColors.length],
        roughness: 0.92,
      });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + c.x;
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 2.6, 5), barkMat);
        limb.position.set(Math.cos(a) * 0.9, c.height * 0.56, Math.sin(a) * 0.9);
        limb.rotation.z = -Math.cos(a) * 0.65;
        limb.rotation.x = Math.sin(a) * 0.65;
        tg.add(limb);

        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 + (i % 2) * 0.4, 0), leafMat);
        bush.position.set(Math.cos(a) * 1.45, c.height * 0.72 + (i % 2) * 0.6, Math.sin(a) * 1.45);
        bush.scale.set(1.2, 0.72, 1.2);
        bush.castShadow = true;
        tg.add(bush);
      }
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), leafMat);
      crown.position.y = c.height * 0.85;
      crown.scale.set(1.25, 0.75, 1.25);
      crown.castShadow = true;
      tg.add(crown);
      group.add(tg);
      continue;
    }

    // Obelisks, statues, rocks
    const mat = c.zone === 'bastion' || c.zone === 'sanctum' ? basaltWallMat : ruinMat;
    if (c.kind === 'obelisk') {
      const ob = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.45, c.r * 0.85, c.height, 4), mat);
      ob.position.set(c.x, c.height * 0.5, c.z);
      ob.castShadow = true;
      ob.receiveShadow = true;
      group.add(ob);
      // Glowing rune strip on bastion/sanctum obelisks
      if (c.zone === 'bastion' || c.zone === 'sanctum') {
        const strip = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45, 0),
          new THREE.MeshBasicMaterial({ color: 0xff4e24 })
        );
        strip.position.set(c.x, c.height + 0.5, c.z);
        group.add(strip);
      }
    } else if (c.kind === 'statue') {
      const sg = new THREE.Group();
      sg.position.set(c.x, 0, c.z);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 2.0), wallMat);
      ped.position.y = 0.7;
      ped.castShadow = true;
      sg.add(ped);
      const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 2.6, 8), ruinMat);
      fig.position.y = 2.6;
      fig.castShadow = true;
      sg.add(fig);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), ruinMat);
      head.position.y = 4.1;
      sg.add(head);
      group.add(sg);
    } else {
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 0), mat);
      rk.position.set(c.x, c.r * 0.65, c.z);
      rk.scale.set(1.15, 0.85, 1.0);
      rk.castShadow = true;
      rk.receiveShadow = true;
      group.add(rk);
    }
  }

  // ==================== TOWN NPCS (Garrick, Mirella, Stash Chest) ====================
  for (const npc of NPCS) {
    const ng = new THREE.Group();
    ng.position.set(npc.x, 0, npc.z);
    ng.rotation.y = npc.dir;

    if (npc.role === 'stash') {
      const chestMat = new THREE.MeshStandardMaterial({ color: 0x5c391e, roughness: 0.72 });
      const goldTrim = new THREE.MeshStandardMaterial({ color: 0xdfb14c, roughness: 0.35, metalness: 0.8 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 1.15), chestMat);
      box.position.y = 0.52;
      box.castShadow = true;
      ng.add(box);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.72, 10, 1, false, 0, Math.PI), chestMat);
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 1.0;
      ng.add(lid);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.24), goldTrim);
      clasp.position.y = 0.82;
      ng.add(clasp);
    } else {
      const bodyCol = npc.role === 'blacksmith' ? 0x523124 : 0x263b5c;
      const capeCol = npc.role === 'blacksmith' ? 0x8c3a1f : 0x59307a;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.58, 1.35, 10),
        new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.78 })
      );
      body.position.y = 0.95;
      body.castShadow = true;
      ng.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xd9b391, roughness: 0.8 })
      );
      head.position.y = 1.88;
      ng.add(head);
      const mantle = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 0.55, 8),
        new THREE.MeshStandardMaterial({ color: capeCol, roughness: 0.7 })
      );
      mantle.position.y = 1.5;
      ng.add(mantle);
      // Floating glowing icon ring above NPC head
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.05, 6, 16),
        new THREE.MeshBasicMaterial({ color: npc.role === 'blacksmith' ? 0xffae3b : 0x59c2ff })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 2.65;
      ng.add(halo);
    }

    group.add(ng);
    npcMeshes.push({ id: npc.id, role: npc.role, name: npc.name, title: npc.title, x: npc.x, z: npc.z, mesh: ng });
  }

  // ==================== AMBIENT FLOATING ATMOSPHERE PARTICLES ====================
  const count = 240;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 46;
    positions[i * 3 + 1] = 0.5 + Math.random() * 8.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 46;
  }
  const ambientGeo = new THREE.BufferGeometry();
  ambientGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ambientMat = new THREE.PointsMaterial({
    map: textures.glowSoft,
    color: 0xffd080,
    size: 0.42,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ambientParticles = new THREE.Points(ambientGeo, ambientMat);
  group.add(ambientParticles);

  return {
    group,
    braziers,
    waystoneCrystals,
    lavaMaterials,
    bossDaisRune,
    wardLine,
    npcMeshes,
    ambientParticles,
    ambientGeo,
  };
}
