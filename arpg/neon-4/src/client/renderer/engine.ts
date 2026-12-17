import * as THREE from 'three';
import type {
  CombatEvent,
  GroundLootSnap,
  HazardSnap,
  MonsterSnap,
  PlayerDynamicSnap,
  PlayerPublicMeta,
  ProjectileSnap,
  ZoneId,
} from '../../shared/types';
import { TOWN_SPAWN } from '../../shared/world';
import { HeroModel, MonsterModel } from './models';
import { generateProceduralTextures, type ProceduralTextureSet } from './textures';
import { VfxManager } from './vfx';
import { buildWorldMesh, type WorldVisualHandles } from './worldMesh';

interface ZoneMood {
  bg: THREE.Color;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  dirColor: THREE.Color;
  dirIntensity: number;
  ambientPartColor: THREE.Color;
}

const ZONE_MOODS: Record<ZoneId, ZoneMood> = {
  town: {
    bg: new THREE.Color(0x161210),
    fog: new THREE.Color(0x1f1814),
    fogNear: 36,
    fogFar: 92,
    hemiSky: new THREE.Color(0x9b8266),
    hemiGround: new THREE.Color(0x3a2a1d),
    dirColor: new THREE.Color(0xffcfa0),
    dirIntensity: 1.55,
    ambientPartColor: new THREE.Color(0xffc66b),
  },
  barrow: {
    bg: new THREE.Color(0x0f151b),
    fog: new THREE.Color(0x162029),
    fogNear: 28,
    fogFar: 82,
    hemiSky: new THREE.Color(0x6684a3),
    hemiGround: new THREE.Color(0x1d261e),
    dirColor: new THREE.Color(0xaecbff),
    dirIntensity: 1.35,
    ambientPartColor: new THREE.Color(0x9fd9ff),
  },
  ossuary: {
    bg: new THREE.Color(0x0d1419),
    fog: new THREE.Color(0x132029),
    fogNear: 28,
    fogFar: 82,
    hemiSky: new THREE.Color(0x52918e),
    hemiGround: new THREE.Color(0x1d1c2b),
    dirColor: new THREE.Color(0x88e0d8),
    dirIntensity: 1.28,
    ambientPartColor: new THREE.Color(0x52f2d2),
  },
  bastion: {
    bg: new THREE.Color(0x1f1010),
    fog: new THREE.Color(0x301612),
    fogNear: 30,
    fogFar: 88,
    hemiSky: new THREE.Color(0xd67752),
    hemiGround: new THREE.Color(0x451f19),
    dirColor: new THREE.Color(0xffb585),
    dirIntensity: 1.65,
    ambientPartColor: new THREE.Color(0xff7930),
  },
  sanctum: {
    bg: new THREE.Color(0x1b0c18),
    fog: new THREE.Color(0x2e1120),
    fogNear: 30,
    fogFar: 88,
    hemiSky: new THREE.Color(0xc96282),
    hemiGround: new THREE.Color(0x3b1726),
    dirColor: new THREE.Color(0xff9c8e),
    dirIntensity: 1.7,
    ambientPartColor: new THREE.Color(0xff4f5e),
  },
};

export class IsometricEngine {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.OrthographicCamera;
  public textures: ProceduralTextureSet;
  public world: WorldVisualHandles;
  public vfx: VfxManager;

  public heroes = new Map<string, HeroModel>();
  public monsters = new Map<string, MonsterModel>();

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private playerLantern: THREE.PointLight;
  private brazierLights: THREE.PointLight[] = [];

  private camTarget = new THREE.Vector3(TOWN_SPAWN.x, 0, TOWN_SPAWN.z - 5);
  private zoom = 13.0;
  private targetZoom = 13.0;
  private shakeMag = 0;
  private orbitAngle = Math.PI * 0.25;
  private curBg = ZONE_MOODS.town.bg.clone();
  private curFog = ZONE_MOODS.town.fog.clone();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private raycaster = new THREE.Raycaster();
  private elapsed = 0;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.curBg;
    this.scene.fog = new THREE.Fog(this.curFog.getHex(), 34, 88);

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.OrthographicCamera(-this.zoom * aspect, this.zoom * aspect, this.zoom, -this.zoom, 1, 180);

    this.textures = generateProceduralTextures();
    this.world = buildWorldMesh(this.textures);
    this.scene.add(this.world.group);

    this.vfx = new VfxManager(this.textures);
    this.scene.add(this.vfx.group);

    // Core gothic lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x9b8266, 0x3a2a1d, 0.92);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffcfa0, 1.55);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 95;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Classic Diablo-II style warm hero light radius!
    this.playerLantern = new THREE.PointLight(0xffb463, 2.2, 16, 1.5);
    this.playerLantern.position.set(0, 3.2, 68);
    this.scene.add(this.playerLantern);

    // Pool of 6 nearest dynamic brazier lights
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(0xff842b, 2.5, 16, 1.6);
      this.scene.add(pl);
      this.brazierLights.push(pl);
    }

    window.addEventListener('resize', this.onResize);
  }

  public onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.updateCameraProjection();
  };

  private updateCameraProjection(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.left = -this.zoom * aspect;
    this.camera.right = this.zoom * aspect;
    this.camera.top = this.zoom;
    this.camera.bottom = -this.zoom;
    this.camera.updateProjectionMatrix();
  }

  public adjustZoom(delta: number): void {
    this.targetZoom = Math.max(9.5, Math.min(20.5, this.targetZoom + delta));
  }

  public addShake(amount: number): void {
    this.shakeMag = Math.min(1.1, Math.max(this.shakeMag, amount));
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, out)) {
      return { x: out.x, z: out.z };
    }
    return null;
  }

  public worldToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height,
      visible: v.z < 1 && v.x >= -1.2 && v.x <= 1.2 && v.y >= -1.2 && v.y <= 1.2,
    };
  }

  public syncEntities(
    players: Map<string, { snap: PlayerDynamicSnap; meta?: PlayerPublicMeta; renderX: number; renderZ: number; renderDir: number }>,
    selfId: string | null,
    selfPartyId: string | null,
    monsters: Map<string, { snap: MonsterSnap; renderX: number; renderZ: number; renderDir: number }>,
    projs: ProjectileSnap[],
    hazards: HazardSnap[],
    loots: GroundLootSnap[],
    dt: number
  ): void {
    // Sync heroes
    const seenPlayers = new Set<string>();
    for (const [id, ent] of players) {
      if (!ent.meta) continue;
      seenPlayers.add(id);
      let model = this.heroes.get(id);
      if (!model || model.classId !== ent.meta.classId) {
        if (model) this.scene.remove(model.root);
        model = new HeroModel(ent.meta.classId, ent.meta.gear, this.textures, id === selfId);
        this.scene.add(model.root);
        this.heroes.set(id, model);
      } else {
        // Check if gear object identity changed
        if ((model as any)._lastGearRef !== ent.meta.gear) {
          model.applyGear(ent.meta.gear);
        }
      }
      (model as any)._lastGearRef = ent.meta.gear;

      if (id === selfId) {
        model.setRingColor(0xffd269, 0.62);
      } else if (selfPartyId && ent.meta.partyId === selfPartyId) {
        model.setRingColor(0x4cf098, 0.55);
      } else {
        model.setRingColor(0x63afff, 0.28);
      }

      model.root.position.set(ent.renderX, 0, ent.renderZ);
      model.root.rotation.y = ent.renderDir;
      model.updateAnim(dt, this.elapsed, ent.snap.anim, ent.snap.flags);
    }
    for (const [id, model] of this.heroes) {
      if (!seenPlayers.has(id)) {
        this.scene.remove(model.root);
        this.heroes.delete(id);
      }
    }

    // Sync monsters
    const seenMobs = new Set<string>();
    for (const [id, ent] of monsters) {
      seenMobs.add(id);
      let model = this.monsters.get(id);
      if (!model) {
        model = new MonsterModel(ent.snap.archetype, ent.snap.isLeader, ent.snap.isBoss, this.textures);
        this.scene.add(model.root);
        this.monsters.set(id, model);
      }
      model.root.position.set(ent.renderX, 0, ent.renderZ);
      model.root.rotation.y = ent.renderDir;
      model.updateAnim(dt, this.elapsed, ent.snap.anim, ent.snap.status, ent.snap.bossPhase);
    }
    for (const [id, model] of this.monsters) {
      if (!seenMobs.has(id)) {
        this.scene.remove(model.root);
        this.monsters.delete(id);
      }
    }

    this.vfx.syncProjectiles(projs, dt);
    this.vfx.syncHazards(hazards, dt);
    this.vfx.syncLoot(loots, this.elapsed);
  }

  public onCombatEvent(ev: CombatEvent, selfId: string | null): void {
    this.vfx.handleCombatEvent(ev);
    if (ev.type === 'damage') {
      if (ev.targetId) {
        const hm = this.heroes.get(ev.targetId);
        if (hm) hm.triggerHitFlash();
        const mm = this.monsters.get(ev.targetId);
        if (mm) mm.triggerHitFlash();
      }
      if (ev.crit && ev.entityId === selfId) this.addShake(0.26);
      if (ev.targetId === selfId) this.addShake(0.22);
    } else if (ev.type === 'boss_phase') {
      this.addShake(0.75);
    } else if (ev.type === 'skill_fx' && (ev.skill === 'earthshatter_leap' || ev.skill === 'telegraph_boom')) {
      this.addShake(0.38);
    }
  }

  public renderFrame(
    dt: number,
    focusX: number,
    focusZ: number,
    zone: ZoneId,
    isTitleOrbit: boolean = false,
    cameraOrbitDelta: number = 0
  ): void {
    this.elapsed += dt;

    // Smooth zoom
    if (Math.abs(this.zoom - this.targetZoom) > 0.01) {
      this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 10);
      this.updateCameraProjection();
    }

    // Smooth camera follow
    this.camTarget.x += (focusX - this.camTarget.x) * Math.min(1, dt * 8.5);
    this.camTarget.z += (focusZ - this.camTarget.z) * Math.min(1, dt * 8.5);

    if (isTitleOrbit) {
      this.orbitAngle = Math.PI * 0.25 + Math.sin(this.elapsed * 0.22) * 0.35;
    } else {
      this.orbitAngle = Math.PI * 0.25 + cameraOrbitDelta;
    }

    // Screen shake decay
    let sx = 0;
    let sz = 0;
    if (this.shakeMag > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeMag;
      sz = (Math.random() - 0.5) * this.shakeMag;
      this.shakeMag *= Math.exp(-10 * dt);
    } else {
      this.shakeMag = 0;
    }

    const camDist = 36;
    const camHeight = 31;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.orbitAngle) * camDist + sx,
      camHeight,
      this.camTarget.z + Math.cos(this.orbitAngle) * camDist + sz
    );
    this.camera.lookAt(this.camTarget.x + sx * 0.5, 0.5, this.camTarget.z + sz * 0.5);

    // Texel-snapped directional shadow light following focus smoothly
    const snapX = Math.round(this.camTarget.x * 2) / 2;
    const snapZ = Math.round(this.camTarget.z * 2) / 2;
    this.dirLight.position.set(snapX + 18, 34, snapZ + 22);
    this.dirLight.target.position.set(snapX, 0, snapZ);

    // Hero lantern light
    this.playerLantern.position.set(focusX, 3.0, focusZ);
    this.playerLantern.intensity = 2.2 + Math.sin(this.elapsed * 7.5) * 0.16;

    // Crossfade Zone Mood lighting & fog!
    const mood = ZONE_MOODS[zone] || ZONE_MOODS.town;
    const blend = Math.min(1, dt * 2.2);
    this.curBg.lerp(mood.bg, blend);
    this.curFog.lerp(mood.fog, blend);
    this.scene.background = this.curBg;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.curFog);
    fog.near += (mood.fogNear - fog.near) * blend;
    fog.far += (mood.fogFar - fog.far) * blend;
    this.hemiLight.color.lerp(mood.hemiSky, blend);
    this.hemiLight.groundColor.lerp(mood.hemiGround, blend);
    this.dirLight.color.lerp(mood.dirColor, blend);
    this.dirLight.intensity += (mood.dirIntensity - this.dirLight.intensity) * blend;
    (this.world.ambientParticles.material as THREE.PointsMaterial).color.lerp(mood.ambientPartColor, blend);

    // Animate world elements (braziers, waystone crystals, lava scroll, boss rune, ambient motes)
    const sortedBraziers = this.world.braziers
      .map((b) => ({ b, d2: (b.pos.x - focusX) ** 2 + (b.pos.z - focusZ) ** 2 }))
      .sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < this.brazierLights.length; i++) {
      const entry = sortedBraziers[i];
      if (entry && entry.d2 < 38 * 38) {
        this.brazierLights[i].position.copy(entry.b.pos);
        this.brazierLights[i].color.setHex(entry.b.color);
        this.brazierLights[i].intensity = 2.6 + Math.sin(this.elapsed * 9.5 + i * 1.7) * 0.45;
      } else {
        this.brazierLights[i].intensity = 0;
      }
    }
    for (let i = 0; i < this.world.braziers.length; i++) {
      const f = this.world.braziers[i].flame;
      const flick = 0.88 + Math.sin(this.elapsed * 12 + i * 2.3) * 0.18;
      f.scale.set(flick, 0.9 + Math.cos(this.elapsed * 14 + i) * 0.22, flick);
    }
    for (const c of this.world.waystoneCrystals) {
      c.rotation.y = this.elapsed * 0.9;
      c.position.y = 2.85 + Math.sin(this.elapsed * 2.2) * 0.22;
    }
    for (const lm of this.world.lavaMaterials) {
      if (lm.map) lm.map.offset.x = (this.elapsed * 0.04) % 1;
    }
    this.world.bossDaisRune.rotation.z = this.elapsed * 0.08;
    (this.world.wardLine.material as THREE.MeshBasicMaterial).opacity = 0.34 + Math.sin(this.elapsed * 3.5) * 0.14;

    // Ambient floating dust/ash/embers centered around player
    this.world.ambientParticles.position.set(focusX, 0, focusZ);
    const posAttr = this.world.ambientGeo.getAttribute('position') as THREE.BufferAttribute;
    const rise = zone === 'bastion' || zone === 'sanctum' ? 1.45 : zone === 'town' ? 0.55 : 0.28;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + rise * dt;
      if (y > 9.0) y = 0.4;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;

    this.vfx.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
