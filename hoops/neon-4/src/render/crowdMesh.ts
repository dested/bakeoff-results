import * as THREE from 'three';
import { COURT_HALF_X, COURT_HALF_Z } from '../core/constants';
import type { TeamProfile } from '../core/types';
import { createFlashSpriteTexture } from './textures';

interface SpectatorData {
  x: number;
  y: number;
  z: number;
  rotY: number;
  phase: number;
  speed: number;
  scale: number;
}

export class ArenaCrowd {
  public group = new THREE.Group();
  private specs: SpectatorData[] = [];
  private torsoMesh: THREE.InstancedMesh;
  private headMesh: THREE.InstancedMesh;
  private leftArmMesh: THREE.InstancedMesh;
  private rightArmMesh: THREE.InstancedMesh;
  private flashes: THREE.Mesh[] = [];
  private flashTimers: number[] = [];
  private dummy = new THREE.Object3D();
  private time = 0;

  constructor(home: TeamProfile, away: TeamProfile) {
    // Build seats across far sideline (6 rows) + left & right endzones (5 rows each)
    let seed = 9091;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Far sideline stands (facing +Z toward court)
    for (let r = 0; r < 6; r++) {
      const y = 1.05 + r * 0.72;
      const z = -COURT_HALF_Z - 2.9 - r * 1.18;
      for (let x = -15.5; x <= 15.5; x += 0.88) {
        if (rand() < 0.08) continue; // occasional empty seat / aisle feel
        this.specs.push({
          x: x + (rand() - 0.5) * 0.16,
          y,
          z: z + (rand() - 0.5) * 0.12,
          rotY: (rand() - 0.5) * 0.22,
          phase: rand() * Math.PI * 2,
          speed: 3.2 + rand() * 2.2,
          scale: 0.88 + rand() * 0.24,
        });
      }
    }

    // Left & Right baseline stands
    for (const side of [-1, 1]) {
      for (let r = 0; r < 5; r++) {
        const y = 1.05 + r * 0.74;
        const x = side * (COURT_HALF_X + 3.4 + r * 1.18);
        for (let z = -9.5; z <= 6.2; z += 0.94) {
          if (rand() < 0.12) continue;
          this.specs.push({
            x: x + (rand() - 0.5) * 0.12,
            y,
            z: z + (rand() - 0.5) * 0.16,
            rotY: (side === -1 ? Math.PI / 2 : -Math.PI / 2) + (rand() - 0.5) * 0.22,
            phase: rand() * Math.PI * 2,
            speed: 3.2 + rand() * 2.2,
            scale: 0.88 + rand() * 0.24,
          });
        }
      }
    }

    const count = this.specs.length;

    const torsoGeo = new THREE.BoxGeometry(0.42, 0.54, 0.24);
    const headGeo = new THREE.SphereGeometry(0.16, 7, 6);
    const armGeo = new THREE.BoxGeometry(0.11, 0.42, 0.11);

    const torsoMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const headMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const armMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    this.torsoMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, count);
    this.headMesh = new THREE.InstancedMesh(headGeo, headMat, count);
    this.leftArmMesh = new THREE.InstancedMesh(armGeo, armMat, count);
    this.rightArmMesh = new THREE.InstancedMesh(armGeo, armMat, count);

    this.applyTeamColors(home, away);

    this.group.add(this.torsoMesh, this.headMesh, this.leftArmMesh, this.rightArmMesh);

    // Arena camera flashes in the upper bowl (starburst radial glow!)
    const flashGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const flashTex = createFlashSpriteTexture();
    for (let i = 0; i < 18; i++) {
      const fMat = new THREE.MeshBasicMaterial({
        map: flashTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fm = new THREE.Mesh(flashGeo, fMat);
      fm.position.set(
        (rand() - 0.5) * 30,
        2.5 + rand() * 3.6,
        -COURT_HALF_Z - 3.5 - rand() * 5.8
      );
      this.group.add(fm);
      this.flashes.push(fm);
      this.flashTimers.push(rand() * 2.5);
    }

    this.update(0.016, 0.25);
  }

  public applyTeamColors(home: TeamProfile, away: TeamProfile): void {
    const skins = ['#F1C29B', '#D9A072', '#B0744B', '#7B4A2A', '#56311B'];
    const neutralShirts = ['#26324A', '#3B4863', '#E8EEF5', '#212530', '#5A2D5C', '#1D4D5F'];
    const c = new THREE.Color();

    let seed = 4242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < this.specs.length; i++) {
      const s = this.specs[i];
      const r = rand();
      let shirt: string;
      if (r < 0.34) {
        shirt = s.x < 1 ? home.primaryColor : away.primaryColor;
      } else if (r < 0.52) {
        shirt = s.x < 1 ? home.accentColor : away.accentColor;
      } else if (r < 0.65) {
        shirt = s.x < 1 ? away.primaryColor : home.primaryColor;
      } else {
        shirt = neutralShirts[Math.floor(rand() * neutralShirts.length)];
      }
      // Slightly dim upper crowd so the brightly lit court pops!
      c.set(shirt).multiplyScalar(0.72);
      this.torsoMesh.setColorAt(i, c);
      this.leftArmMesh.setColorAt(i, c);
      this.rightArmMesh.setColorAt(i, c);

      c.set(skins[Math.floor(rand() * skins.length)]).multiplyScalar(0.8);
      this.headMesh.setColorAt(i, c);
    }

    if (this.torsoMesh.instanceColor) this.torsoMesh.instanceColor.needsUpdate = true;
    if (this.headMesh.instanceColor) this.headMesh.instanceColor.needsUpdate = true;
    if (this.leftArmMesh.instanceColor) this.leftArmMesh.instanceColor.needsUpdate = true;
    if (this.rightArmMesh.instanceColor) this.rightArmMesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number, excitement: number): void {
    this.time += dt;
    const cheer = Math.max(0, Math.min(1, excitement));
    const dummy = this.dummy;

    for (let i = 0; i < this.specs.length; i++) {
      const s = this.specs[i];
      const wave = Math.sin(this.time * (s.speed + cheer * 6.5) + s.phase);
      const jump = cheer > 0.35 ? Math.max(0, wave) * cheer * 0.42 : Math.max(0, wave) * 0.05;
      const baseY = s.y + jump;
      const sc = s.scale;

      // Torso
      dummy.position.set(s.x, baseY + 0.3 * sc, s.z);
      dummy.rotation.set(0, s.rotY, wave * 0.05 * (0.4 + cheer));
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      this.torsoMesh.setMatrixAt(i, dummy.matrix);

      // Head
      dummy.position.set(s.x, baseY + 0.72 * sc, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, dummy.matrix);

      // Arms hang naturally at sides when calm, shoot straight up waving when hyped!
      const cosY = Math.cos(s.rotY);
      const sinY = Math.sin(s.rotY);
      const cheering = cheer > 0.34;
      const armLift = cheering
        ? 2.72 + Math.sin(this.time * 13 + s.phase) * 0.35
        : 0.08 + wave * 0.05;

      // Left arm
      const lx = s.x - cosY * 0.27 * sc;
      const lz = s.z + sinY * 0.27 * sc;
      dummy.position.set(lx, baseY + (cheering ? 0.65 : 0.29) * sc, lz);
      dummy.rotation.set(0, s.rotY, armLift);
      dummy.updateMatrix();
      this.leftArmMesh.setMatrixAt(i, dummy.matrix);

      // Right arm
      const rx = s.x + cosY * 0.27 * sc;
      const rz = s.z - sinY * 0.27 * sc;
      dummy.position.set(rx, baseY + (cheering ? 0.65 : 0.29) * sc, rz);
      dummy.rotation.set(0, s.rotY, -armLift);
      dummy.updateMatrix();
      this.rightArmMesh.setMatrixAt(i, dummy.matrix);
    }

    this.torsoMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
    this.leftArmMesh.instanceMatrix.needsUpdate = true;
    this.rightArmMesh.instanceMatrix.needsUpdate = true;

    // Camera flashes twinkle rapidly on big dunks & high excitement!
    const flashFreq = 0.6 + cheer * 4.5;
    for (let i = 0; i < this.flashes.length; i++) {
      this.flashTimers[i] -= dt * flashFreq;
      const mat = this.flashes[i].material as THREE.MeshBasicMaterial;
      if (this.flashTimers[i] <= 0) {
        this.flashTimers[i] = 1.2 + ((i * 37) % 10) * 0.25;
        mat.opacity = 0.95;
      } else {
        mat.opacity = Math.max(0, mat.opacity - dt * 7.5);
      }
    }
  }
}
