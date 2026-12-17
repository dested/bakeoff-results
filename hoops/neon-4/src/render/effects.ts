import * as THREE from 'three';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  color: THREE.Color;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

const MAX_PARTICLES = 360;

export class ArenaVFX {
  public group = new THREE.Group();
  private particles: Particle[] = [];
  private instMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private cursor = 0;
  private rings: ShockRing[] = [];
  private confettiTimer = 0;

  constructor() {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.instMesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: 0,
        color: new THREE.Color(0xffffff),
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.instMesh.setMatrixAt(i, this.dummy.matrix);
      this.instMesh.setColorAt(i, new THREE.Color(0xffffff));
    }

    this.group.add(this.instMesh);
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: string | number,
    size: number,
    life: number,
    gravity: number
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.gravity = gravity;
    p.color.set(colorHex);
  }

  public spawnFireTrail(x: number, y: number, z: number, count = 3): void {
    const colors = [0xfff176, 0xffab00, 0xff5722, 0xff1744];
    for (let i = 0; i < count; i++) {
      const col = colors[Math.floor(Math.random() * colors.length)];
      this.spawn(
        x + (Math.random() - 0.5) * 0.24,
        y + (Math.random() - 0.5) * 0.2,
        z + (Math.random() - 0.5) * 0.24,
        (Math.random() - 0.5) * 1.1,
        1.5 + Math.random() * 2.2,
        (Math.random() - 0.5) * 1.1,
        col,
        0.95 + Math.random() * 0.9,
        0.26 + Math.random() * 0.24,
        -1.5
      );
    }
  }

  public spawnTurboSparks(x: number, z: number, colorHex: string): void {
    this.spawn(
      x + (Math.random() - 0.5) * 0.3,
      0.08,
      z + (Math.random() - 0.5) * 0.3,
      (Math.random() - 0.5) * 2.0,
      0.8 + Math.random() * 1.2,
      (Math.random() - 0.5) * 2.0,
      colorHex,
      0.55,
      0.24,
      3.5
    );
  }

  public spawnDunkExplosion(x: number, y: number, z: number, colorHex: string, onFire: boolean): void {
    const count = onFire ? 42 : 28;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 6.5;
      const col = onFire
        ? i % 2 === 0
          ? 0xff5722
          : 0xffd800
        : i % 3 === 0
          ? 0xffffff
          : i % 3 === 1
            ? 0xffd800
            : colorHex;
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * spd,
        (Math.random() - 0.2) * 5.8,
        Math.sin(a) * spd,
        col,
        0.9 + Math.random() * 0.85,
        0.48 + Math.random() * 0.38,
        9.5
      );
    }

    // Expanding rim shockwave ring + floor impact ring!
    this.spawnRing(x, y, z, onFire ? '#FF5722' : colorHex, 2.6, 0.45);
    this.spawnRing(x, 0.05, z, '#FFD800', 3.4, 0.55);
  }

  public spawnSwishBurst(x: number, y: number, z: number, colorHex: string): void {
    this.spawnRing(x, y - 0.1, z, colorHex, 1.5, 0.38);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.spawn(
        x + Math.cos(a) * 0.24,
        y - 0.15,
        z + Math.sin(a) * 0.24,
        Math.cos(a) * 2.0,
        -1.2 + Math.random() * 1.4,
        Math.sin(a) * 2.0,
        i % 2 === 0 ? '#FFFFFF' : colorHex,
        0.65,
        0.35,
        2.5
      );
    }
  }

  public spawnImpactBurst(x: number, y: number, z: number, colorHex: string): void {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * spd,
        1.2 + Math.random() * 3.4,
        Math.sin(a) * spd,
        i % 2 === 0 ? '#FFD800' : colorHex,
        0.75,
        0.38,
        8.0
      );
    }
    this.spawnRing(x, y, z, colorHex, 1.4, 0.28);
  }

  public triggerVictoryConfetti(primary: string, accent: string): void {
    this.confettiTimer = 5.0;
    this.spawnConfettiWave(primary, accent, 45);
  }

  private spawnConfettiWave(primary: string, accent: string, count: number): void {
    const palette = [primary, accent, '#FFFFFF', '#FFD800'];
    for (let i = 0; i < count; i++) {
      this.spawn(
        (Math.random() - 0.5) * 18,
        7.5 + Math.random() * 3.5,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 1.8,
        -1.5 - Math.random() * 1.5,
        (Math.random() - 0.5) * 1.8,
        palette[i % palette.length],
        1.1,
        2.4 + Math.random() * 1.2,
        1.2
      );
    }
  }

  private spawnRing(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    maxScale: number,
    duration: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.44, 24), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.rings.push({ mesh, life: duration, maxLife: duration, maxScale });
  }

  public update(dt: number, confettiColors?: [string, string]): void {
    if (this.confettiTimer > 0 && confettiColors) {
      this.confettiTimer -= dt;
      if (Math.random() < 0.35) {
        this.spawnConfettiWave(confettiColors[0], confettiColors[1], 4);
      }
    }

    const dummy = this.dummy;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        dummy.position.set(0, -100, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        this.instMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04) {
        p.y = 0.04;
        p.vy = Math.abs(p.vy) * 0.4;
      }

      const ratio = p.life / p.maxLife;
      const sc = p.size * ratio;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.life * 8, p.life * 6, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      this.instMesh.setMatrixAt(i, dummy.matrix);
      this.instMesh.setColorAt(i, p.color);
    }

    this.instMesh.instanceMatrix.needsUpdate = true;
    if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;

    // Update shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      } else {
        const prog = 1 - r.life / r.maxLife;
        const sc = 0.4 + prog * r.maxScale;
        r.mesh.scale.set(sc, sc, 1);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;
      }
    }
  }
}
