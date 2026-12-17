import * as THREE from 'three';
import type {
  CombatEvent,
  ElementType,
  GroundLootSnap,
  HazardSnap,
  ProjectileSnap,
  Rarity,
} from '../../shared/types';
import type { ProceduralTextureSet } from './textures';

const ELEM_COLOR: Record<ElementType, number> = {
  physical: 0xffd79e,
  fire: 0xff6a1a,
  frost: 0x6be6ff,
  lightning: 0x6ea8ff,
  venom: 0x63f24b,
  shadow: 0xc261ff,
};

const RARITY_COLOR: Record<Rarity, number> = {
  common: 0xb8b4aa,
  magic: 0x529dff,
  rare: 0xf5c542,
  epic: 0xc461ff,
  legendary: 0xff7b24,
};

interface ActiveParticle {
  mesh: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  gravity: number;
}

interface TempEffect {
  obj: THREE.Object3D;
  createdAt: number;
  maxLife: number;
  update: (p: number, dt: number) => void;
}

export class VfxManager {
  public group = new THREE.Group();
  private particles: ActiveParticle[] = [];
  private tempEffects: TempEffect[] = [];
  private projMeshes = new Map<string, THREE.Group>();
  private hazardMeshes = new Map<string, { root: THREE.Group; kind: string; fill?: THREE.Mesh; spinner?: THREE.Object3D }>();
  private lootMeshes = new Map<string, { root: THREE.Group; beam?: THREE.Mesh; orb: THREE.Object3D }>();
  private textures: ProceduralTextureSet;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    color: number,
    count: number,
    speed: number,
    scale = 0.6,
    life = 0.45,
    gravity = 4.5
  ): void {
    const cap = Math.min(count, Math.max(0, 260 - this.particles.length));
    for (let i = 0; i < cap; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.glowSoft,
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(x, y, z);
      sp.scale.setScalar(scale);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.group.add(sp);
      this.particles.push({
        mesh: sp,
        vx: Math.cos(a) * spd,
        vy: 1.4 + Math.random() * speed * 0.75,
        vz: Math.sin(a) * spd,
        life: 0,
        maxLife: life * (0.65 + Math.random() * 0.5),
        startScale: scale,
        endScale: 0.05,
        gravity,
      });
    }
  }

  public handleCombatEvent(ev: CombatEvent): void {
    const col = ev.element ? ELEM_COLOR[ev.element] : 0xffd27a;

    if (ev.type === 'damage') {
      this.spawnBurst(ev.x, 1.15, ev.z, ev.crit ? 0xffe46b : col, ev.crit ? 10 : 5, ev.crit ? 5.2 : 3.2, ev.crit ? 0.65 : 0.42, 0.34);
      return;
    }

    if (ev.type === 'heal') {
      this.spawnBurst(ev.x, 0.8, ev.z, 0x52ff91, 8, 2.2, 0.5, 0.55, -2.5);
      return;
    }

    if (ev.type === 'death') {
      this.spawnBurst(ev.x, 1.0, ev.z, 0xff6b3b, 18, 5.5, 0.75, 0.55, 5.0);
      return;
    }

    if (ev.type === 'level_up') {
      this.spawnPillar(ev.x, ev.z, 0xffd252, 1.8, 1.4);
      this.spawnExpandingRing(ev.x, ev.z, 0xffd252, 5.5, 0.9);
      this.spawnBurst(ev.x, 1.5, ev.z, 0xffe88a, 28, 6.2, 0.8, 0.85, -1.5);
      return;
    }

    if (ev.type === 'boss_phase') {
      this.spawnExpandingRing(ev.x, ev.z, 0xff2b38, 18.0, 1.2);
      this.spawnPillar(ev.x, ev.z, 0xff2b38, 3.2, 1.5);
      this.spawnBurst(ev.x, 2.0, ev.z, 0xff3b2f, 36, 9.0, 1.1, 0.95, 2.0);
      return;
    }

    if (ev.type === 'loot_drop' && ev.rarity) {
      const rcol = RARITY_COLOR[ev.rarity];
      this.spawnExpandingRing(ev.x, ev.z, rcol, ev.rarity === 'legendary' ? 4.8 : 2.6, 0.75);
      this.spawnBurst(ev.x, 0.5, ev.z, rcol, ev.rarity === 'legendary' ? 24 : 10, 4.5, 0.65, 0.7, -2.2);
      return;
    }

    if (ev.type === 'ward_flash') {
      this.spawnExpandingRing(ev.x, ev.z, 0xffc852, 3.2, 0.45);
      return;
    }

    if (ev.type === 'skill_fx') {
      switch (ev.skill) {
        case 'cleave':
        case 'cleave_heavy': {
          const ang = ev.tx !== undefined && ev.tz !== undefined ? Math.atan2(ev.tx - ev.x, ev.tz - ev.z) : 0;
          this.spawnSlashArc(ev.x, ev.z, ang, col, ev.skill === 'cleave_heavy' ? 3.4 : 2.6);
          break;
        }
        case 'shield_bash': {
          const ang = ev.tx !== undefined && ev.tz !== undefined ? Math.atan2(ev.tx - ev.x, ev.tz - ev.z) : 0;
          this.spawnSlashArc(ev.x, ev.z, ang, 0xffd25c, 3.8);
          this.spawnBurst(ev.tx ?? ev.x, 1.0, ev.tz ?? ev.z, 0xffd25c, 14, 5.2, 0.6, 0.4);
          break;
        }
        case 'whirlwind_tick':
          this.spawnExpandingRing(ev.x, ev.z, col, 3.6, 0.26);
          break;
        case 'earthshatter_leap':
          this.spawnExpandingRing(ev.tx ?? ev.x, ev.tz ?? ev.z, 0xff7b24, 4.8, 0.65);
          this.spawnBurst(ev.tx ?? ev.x, 0.4, ev.tz ?? ev.z, 0xff7b24, 24, 7.2, 0.85, 0.6, 8.0);
          break;
        case 'frost_nova':
          this.spawnExpandingRing(ev.x, ev.z, 0x7ceaff, ev.value || 5.4, 0.55);
          this.spawnBurst(ev.x, 0.7, ev.z, 0x99f1ff, 24, 7.0, 0.72, 0.5, 1.5);
          break;
        case 'chain_lightning':
          if (ev.tx !== undefined && ev.tz !== undefined) {
            this.spawnLightningBolt(ev.x, ev.z, ev.tx, ev.tz, 0x7ac3ff);
          }
          break;
        case 'necro_heal':
          if (ev.tx !== undefined && ev.tz !== undefined) {
            this.spawnLightningBolt(ev.x, ev.z, ev.tx, ev.tz, 0xc96eff);
          }
          break;
        case 'phase_blink':
        case 'shadowstep':
          this.spawnExpandingRing(ev.x, ev.z, 0xb866ff, 2.5, 0.42);
          if (ev.tx !== undefined && ev.tz !== undefined) {
            this.spawnExpandingRing(ev.tx, ev.tz, 0xb866ff, 2.8, 0.45);
            this.spawnBurst(ev.tx, 1.0, ev.tz, 0xc270ff, 14, 4.2, 0.6, 0.4);
          }
          break;
        case 'fire_explosion':
        case 'telegraph_boom':
          this.spawnExpandingRing(ev.x, ev.z, col, ev.value || 3.8, 0.5);
          this.spawnBurst(ev.x, 0.6, ev.z, col, 22, 6.8, 0.85, 0.55, 4.5);
          break;
        case 'aegis_embers':
        case 'aegis_pulse':
          this.spawnExpandingRing(ev.x, ev.z, 0xff8b24, 4.6, 0.48);
          break;
        case 'town_portal':
          this.spawnPillar(ev.x, ev.z, 0x52b8ff, 1.6, 0.9);
          this.spawnExpandingRing(ev.x, ev.z, 0x69cbff, 3.6, 0.7);
          break;
        default:
          this.spawnBurst(ev.x, 1.0, ev.z, col, 8, 3.6, 0.5, 0.35);
      }
    }
  }

  private spawnSlashArc(x: number, z: number, angle: number, color: number, radius: number): void {
    const geo = new THREE.RingGeometry(radius * 0.45, radius, 16, 1, -1.0, 2.0);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = angle - Math.PI / 2;
    m.position.set(x, 1.05, z);
    this.group.add(m);
    this.tempEffects.push({
      obj: m,
      createdAt: performance.now(),
      maxLife: 0.22,
      update: (p) => {
        mat.opacity = 0.85 * (1 - p);
        m.scale.setScalar(0.8 + p * 0.4);
      },
    });
  }

  private spawnExpandingRing(x: number, z: number, color: number, maxR: number, duration: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.ringDecal,
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.14, z);
    this.group.add(m);
    this.tempEffects.push({
      obj: m,
      createdAt: performance.now(),
      maxLife: duration,
      update: (p) => {
        const s = 0.25 + p * maxR;
        m.scale.set(s, s, 1);
        mat.opacity = 0.9 * (1 - p);
      },
    });
  }

  private spawnPillar(x: number, z: number, color: number, radius: number, duration: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.4, radius * 0.85, 10.5, 12, 1, true), mat);
    m.position.set(x, 5.25, z);
    this.group.add(m);
    this.tempEffects.push({
      obj: m,
      createdAt: performance.now(),
      maxLife: duration,
      update: (p, dt) => {
        m.rotation.y += dt * 3;
        mat.opacity = 0.34 * (1 - p);
      },
    });
  }

  private spawnLightningBolt(x1: number, z1: number, x2: number, z2: number, color: number): void {
    const pts: THREE.Vector3[] = [];
    const segs = 7;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.65;
      pts.push(
        new THREE.Vector3(
          x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
          1.2 + Math.sin(t * Math.PI) * 0.5 + (Math.random() - 0.5) * 0.3,
          z1 + (z2 - z1) * t + (Math.random() - 0.5) * jitter
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.tempEffects.push({
      obj: line,
      createdAt: performance.now(),
      maxLife: 0.24,
      update: (p) => {
        mat.opacity = 1 - p;
      },
    });
  }

  public syncProjectiles(projs: ProjectileSnap[], dt: number): void {
    const active = new Set<string>();
    for (const pr of projs) {
      active.add(pr.id);
      let g = this.projMeshes.get(pr.id);
      if (!g) {
        g = new THREE.Group();
        const col = ELEM_COLOR[pr.element] ?? 0xffffff;
        const core = new THREE.Mesh(
          pr.kind === 'dagger' || pr.kind === 'silver_bolt' || pr.kind === 'bone_arrow' || pr.kind === 'shadow_arrow'
            ? new THREE.BoxGeometry(0.14, 0.08, 0.78)
            : new THREE.SphereGeometry(Math.max(0.24, pr.radius * 0.52), 8, 8),
          new THREE.MeshBasicMaterial({ color: col })
        );
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.glowSoft,
            color: col,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.scale.setScalar(Math.max(0.85, pr.radius * 1.9));
        g.add(core, halo);
        g.position.set(pr.x, 1.1, pr.z);
        this.group.add(g);
        this.projMeshes.set(pr.id, g);
      }
      // Smoothly interpolate toward snapshot + velocity lead
      g.position.x += (pr.x - g.position.x) * Math.min(1, dt * 22);
      g.position.z += (pr.z - g.position.z) * Math.min(1, dt * 22);
      g.rotation.y = Math.atan2(pr.vx, pr.vz);
    }

    for (const [id, g] of this.projMeshes) {
      if (!active.has(id)) {
        this.group.remove(g);
        this.projMeshes.delete(id);
      }
    }
  }

  public syncHazards(hazards: HazardSnap[], dt: number): void {
    const active = new Set<string>();
    for (const hz of hazards) {
      active.add(hz.id);
      let entry = this.hazardMeshes.get(hz.id);
      if (!entry) {
        const root = new THREE.Group();
        let fill: THREE.Mesh | undefined;
        let spinner: THREE.Object3D | undefined;

        if (hz.kind === 'telegraph_circle') {
          const outer = new THREE.Mesh(
            new THREE.PlaneGeometry(hz.radius * 2, hz.radius * 2),
            new THREE.MeshBasicMaterial({
              map: this.textures.ringDecal,
              color: 0xff2b38,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
            })
          );
          outer.rotation.x = -Math.PI / 2;
          outer.position.y = 0.12;
          fill = new THREE.Mesh(
            new THREE.CircleGeometry(hz.radius, 24),
            new THREE.MeshBasicMaterial({
              color: 0xff2b38,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
            })
          );
          fill.rotation.x = -Math.PI / 2;
          fill.position.y = 0.1;
          root.add(outer, fill);
        } else if (hz.kind === 'telegraph_cone') {
          const cone = new THREE.Mesh(
            new THREE.CircleGeometry(hz.radius, 20, -0.95, 1.9),
            new THREE.MeshBasicMaterial({ color: 0xff3b2b, transparent: true, opacity: 0.34, depthWrite: false })
          );
          cone.rotation.x = -Math.PI / 2;
          cone.position.y = 0.11;
          fill = cone;
          root.add(cone);
        } else if (hz.kind === 'telegraph_line' && hz.tx !== undefined && hz.tz !== undefined) {
          const len = Math.hypot(hz.tx - hz.x, hz.tz - hz.z);
          const bar = new THREE.Mesh(
            new THREE.PlaneGeometry(hz.radius * 2, len),
            new THREE.MeshBasicMaterial({ color: 0xff3626, transparent: true, opacity: 0.38, depthWrite: false })
          );
          bar.rotation.x = -Math.PI / 2;
          bar.position.set(0, 0.11, len * 0.5);
          fill = bar;
          root.add(bar);
        } else if (hz.kind === 'fire_pool' || hz.kind === 'poison_cloud') {
          const col = hz.kind === 'fire_pool' ? 0xff5a14 : 0x4de83c;
          const disc = new THREE.Mesh(
            new THREE.PlaneGeometry(hz.radius * 2, hz.radius * 2),
            new THREE.MeshBasicMaterial({
              map: this.textures.glowSoft,
              color: col,
              transparent: true,
              opacity: 0.58,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          disc.rotation.x = -Math.PI / 2;
          disc.position.y = 0.1;
          spinner = disc;
          root.add(disc);
        } else if (hz.kind === 'singularity') {
          const ring = new THREE.Mesh(
            new THREE.PlaneGeometry(hz.radius * 2, hz.radius * 2),
            new THREE.MeshBasicMaterial({
              map: this.textures.runeCircle,
              color: 0xb452ff,
              transparent: true,
              opacity: 0.78,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.14;
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 12), new THREE.MeshBasicMaterial({ color: 0x160426 }));
          core.position.y = 1.05;
          spinner = ring;
          root.add(ring, core);
        } else if (hz.kind === 'war_banner') {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0xd4b26a, metalness: 0.7 }));
          pole.position.y = 1.6;
          const cloth = new THREE.Mesh(
            new THREE.PlaneGeometry(1.1, 1.5),
            new THREE.MeshStandardMaterial({ color: 0xd98e2b, emissive: 0x6b3b0a, side: THREE.DoubleSide })
          );
          cloth.position.set(0.55, 2.3, 0);
          const ring = new THREE.Mesh(
            new THREE.PlaneGeometry(hz.radius * 2, hz.radius * 2),
            new THREE.MeshBasicMaterial({
              map: this.textures.ringDecal,
              color: 0xffcb4d,
              transparent: true,
              opacity: 0.35,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.09;
          root.add(pole, cloth, ring);
        } else if (hz.kind === 'town_portal' || hz.kind === 'safe_rune') {
          const col = hz.kind === 'safe_rune' ? 0xffd247 : 0x52c2ff;
          const ring = new THREE.Mesh(
            new THREE.PlaneGeometry(hz.radius * 2.1, hz.radius * 2.1),
            new THREE.MeshBasicMaterial({
              map: this.textures.runeCircle,
              color: col,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.16;
          spinner = ring;
          root.add(ring);
        } else if (hz.kind === 'eclipse_beam' || hz.kind === 'arcane_orb') {
          const col = hz.kind === 'eclipse_beam' ? 0xff2e58 : 0xc25cff;
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshBasicMaterial({ color: col }));
          orb.position.y = 1.2;
          const beam = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.35, hz.radius),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 })
          );
          beam.position.set(0, 1.1, hz.radius * 0.5);
          root.add(orb, beam);
        } else if (hz.kind === 'pylon_tether' && hz.tx !== undefined && hz.tz !== undefined) {
          const pts = [new THREE.Vector3(0, 1.9, 0), new THREE.Vector3(hz.tx - hz.x, 2.2, hz.tz - hz.z)];
          const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: 0xff3b6e })
          );
          root.add(line);
        }

        root.position.set(hz.x, 0, hz.z);
        this.group.add(root);
        entry = { root, kind: hz.kind, fill, spinner };
        this.hazardMeshes.set(hz.id, entry);
      }

      entry.root.position.set(hz.x, 0, hz.z);
      if (hz.angle !== undefined && (hz.kind === 'eclipse_beam' || hz.kind === 'arcane_orb' || hz.kind === 'telegraph_line' || hz.kind === 'telegraph_cone')) {
        entry.root.rotation.y = hz.kind === 'telegraph_cone' ? hz.angle - Math.PI / 2 : hz.angle;
      }
      if (entry.fill && hz.kind === 'telegraph_circle') {
        const s = 0.15 + hz.progress * 0.85;
        entry.fill.scale.set(s, s, 1);
      }
      if (entry.spinner) {
        entry.spinner.rotation.z += dt * 2.2;
      }
    }

    for (const [id, entry] of this.hazardMeshes) {
      if (!active.has(id)) {
        this.group.remove(entry.root);
        this.hazardMeshes.delete(id);
      }
    }
  }

  public syncLoot(loots: GroundLootSnap[], t: number): void {
    const active = new Set<string>();
    for (const lt of loots) {
      active.add(lt.id);
      let entry = this.lootMeshes.get(lt.id);
      if (!entry) {
        const root = new THREE.Group();
        const rarity: Rarity = lt.item?.rarity ?? 'common';
        const col =
          lt.kind === 'gold'
            ? 0xffcf40
            : lt.kind === 'potion'
              ? lt.potionKind === 'mp'
                ? 0x459bff
                : 0xff3b4d
              : RARITY_COLOR[rarity];

        const orb = new THREE.Mesh(
          lt.kind === 'gold'
            ? new THREE.CylinderGeometry(0.28, 0.34, 0.16, 8)
            : lt.kind === 'potion'
              ? new THREE.ConeGeometry(0.2, 0.42, 7)
              : new THREE.OctahedronGeometry(0.32, 0),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: lt.kind === 'item' && rarity === 'legendary' ? 2.2 : 1.0,
            roughness: 0.25,
            metalness: 0.6,
          })
        );
        orb.position.y = 0.36;
        root.add(orb);

        // Dramatic vertical Diablo-style loot pillar for Rare / Epic / Legendary!
        let beam: THREE.Mesh | undefined;
        if (lt.kind === 'item' && (rarity === 'rare' || rarity === 'epic' || rarity === 'legendary')) {
          const h = rarity === 'legendary' ? 11.5 : rarity === 'epic' ? 7.5 : 5.0;
          const r = rarity === 'legendary' ? 0.34 : 0.22;
          beam = new THREE.Mesh(
            new THREE.CylinderGeometry(r * 0.45, r, h, 8, 1, true),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: rarity === 'legendary' ? 0.56 : 0.36,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          beam.position.y = h * 0.5;
          root.add(beam);

          const baseRing = new THREE.Mesh(
            new THREE.PlaneGeometry(rarity === 'legendary' ? 2.4 : 1.5, rarity === 'legendary' ? 2.4 : 1.5),
            new THREE.MeshBasicMaterial({
              map: this.textures.ringDecal,
              color: col,
              transparent: true,
              opacity: 0.72,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          baseRing.rotation.x = -Math.PI / 2;
          baseRing.position.y = 0.08;
          root.add(baseRing);
        }

        root.position.set(lt.x, 0, lt.z);
        this.group.add(root);
        entry = { root, beam, orb };
        this.lootMeshes.set(lt.id, entry);
      }

      entry.orb.rotation.y = t * 2.4;
      entry.orb.position.y = 0.34 + Math.sin(t * 4 + lt.x) * 0.08;
      if (entry.beam) {
        entry.beam.rotation.y = t * 1.1;
      }
    }

    for (const [id, entry] of this.lootMeshes) {
      if (!active.has(id)) {
        this.group.remove(entry.root);
        this.lootMeshes.delete(id);
      }
    }
  }

  public update(dt: number): void {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.SpriteMaterial).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const frac = p.life / p.maxLife;
      const sc = p.startScale + (p.endScale - p.startScale) * frac;
      p.mesh.scale.setScalar(sc);
      (p.mesh.material as THREE.SpriteMaterial).opacity = 0.92 * (1 - frac);
    }

    // Update temp effects using real wall-clock seconds so animations never stall at low FPS
    const now = performance.now();
    for (let i = this.tempEffects.length - 1; i >= 0; i--) {
      const e = this.tempEffects[i];
      const elapsedSec = (now - e.createdAt) / 1000;
      if (elapsedSec >= e.maxLife) {
        this.group.remove(e.obj);
        this.tempEffects.splice(i, 1);
        continue;
      }
      e.update(Math.min(1, elapsedSec / e.maxLife), dt);
    }
  }
}
