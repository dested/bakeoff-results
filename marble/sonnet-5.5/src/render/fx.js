// Dust, wood chips, sparkles, ripples and the ribbon behind a marble on a good run.
import * as THREE from 'three';

const N = 900;

export class Sparks {
  constructor(scene) {
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.size = new Float32Array(N);
    this.alpha = new Float32Array(N);
    this.kind = new Float32Array(N);
    this.list = [];
    for (let i = 0; i < N; i++) this.list.push({ life: 0 });
    this.head = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSize, aAlpha, aKind; uniform float uScale;
        varying vec3 vColor; varying float vAlpha, vKind;
        void main() {
          vColor = aColor; vAlpha = aAlpha; vKind = aKind;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = min(64.0, aSize * uScale / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha, vKind;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float a;
          if (vKind > 0.5) {
            float star = max(0.0, 1.0 - (abs(p.x) * 7.0 + abs(p.y))) + max(0.0, 1.0 - (abs(p.y) * 7.0 + abs(p.x)));
            a = clamp(star + smoothstep(0.45, 0.0, length(p)), 0.0, 1.0);
          } else a = smoothstep(1.0, 0.2, length(p));
          if (a * vAlpha < 0.01) discard;
          gl_FragColor = vec4(vColor * (1.0 + vKind * 1.6), a * vAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(x, y, z, o) {
    const i = this.head;
    this.head = (this.head + 1) % N;
    const p = this.list[i];
    Object.assign(p, {
      life: o.life, max: o.life, x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      g: o.g ?? 0, drag: o.drag ?? 1.5, size: o.size || 0.1, grow: o.grow || 0, a: o.alpha ?? 1,
    });
    this.col.set([o.color.r, o.color.g, o.color.b], i * 3);
    this.kind[i] = o.star ? 1 : 0;
  }

  update(dt) {
    for (let i = 0; i < N; i++) {
      const p = this.list[i];
      if (p.life <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      p.life -= dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.size += p.grow * dt;
      this.pos[i * 3] = p.x;
      this.pos[i * 3 + 1] = p.y;
      this.pos[i * 3 + 2] = p.z;
      this.size[i] = p.size;
      const u = Math.max(0, p.life / p.max);
      this.alpha[i] = p.a * Math.min(1, u * 2.2);
    }
    const g = this.points.geometry;
    for (const n of ['position', 'aColor', 'aSize', 'aAlpha', 'aKind']) g.attributes[n].needsUpdate = true;
  }

  clear() {
    for (const p of this.list) p.life = 0;
  }
}

// little tumbling pieces: splinters and confetti
const M = 260;
export class Chips {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.35, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), M);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.items = [];
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < M; i++) {
      this.items.push({ life: 0 });
      this.mesh.setMatrixAt(i, hidden);
      this.mesh.setColorAt(i, white);
    }
    this.head = 0;
    this.hidden = hidden;
    this.o = new THREE.Object3D();
    scene.add(this.mesh);
  }

  emit(x, y, z, o) {
    const i = this.head;
    this.head = (this.head + 1) % M;
    Object.assign(this.items[i], {
      life: o.life || 1, x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      rx: Math.random() * 6, ry: Math.random() * 6, wx: (Math.random() - 0.5) * 16, wy: (Math.random() - 0.5) * 16,
      size: o.size || 0.1, g: o.g ?? 14, drag: o.drag || 0.4,
    });
    this.mesh.setColorAt(i, o.color);
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    for (let i = 0; i < M; i++) {
      const p = this.items[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.mesh.setMatrixAt(i, this.hidden);
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.wx * dt;
      p.ry += p.wy * dt;
      this.o.position.set(p.x, p.y, p.z);
      this.o.rotation.set(p.rx, p.ry, 0);
      this.o.scale.setScalar(p.size * Math.min(1, p.life * 3));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    for (let i = 0; i < M; i++) {
      this.items[i].life = 0;
      this.mesh.setMatrixAt(i, this.hidden);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// expanding rings lying flat on the block that was struck
export class Ripples {
  constructor(scene) {
    const geo = new THREE.RingGeometry(0.86, 1, 48);
    geo.rotateX(-Math.PI / 2);
    this.items = [];
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.items.push({ mesh, life: 0 });
    }
    this.head = 0;
  }

  emit(x, y, z, color, from, to, life = 0.45) {
    const r = this.items[this.head];
    this.head = (this.head + 1) % this.items.length;
    r.mesh.position.set(x, y, z);
    r.mesh.material.color.copy(color);
    r.life = r.max = life;
    r.from = from;
    r.to = to;
    r.mesh.visible = true;
  }

  update(dt) {
    for (const r of this.items) {
      if (!r.mesh.visible) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const u = 1 - r.life / r.max;
      const s = r.from + (r.to - r.from) * (1 - (1 - u) * (1 - u));
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = (1 - u) * 0.9;
    }
  }

  clear() {
    for (const r of this.items) r.mesh.visible = false;
  }
}

export class Trail {
  constructor(scene) {
    this.n = 28;
    this.pts = [];
    this.pos = new Float32Array(this.n * 6);
    this.alpha = new Float32Array(this.n * 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    const idx = [];
    for (let i = 0; i < this.n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#ffd36b') } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor * 1.5, vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.strength = 0;
  }

  update(dt, pos, want) {
    this.strength += (want - this.strength) * Math.min(1, dt * 5);
    this.pts.unshift({ x: pos.x, y: pos.y, z: pos.z });
    if (this.pts.length > this.n) this.pts.length = this.n;
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)];
      const u = i / (this.n - 1);
      const w = 0.2 * (1 - u);
      this.pos.set([p.x - w, p.y, p.z, p.x + w, p.y, p.z], i * 6);
      this.alpha[i * 2] = this.alpha[i * 2 + 1] = (1 - u) * (1 - u) * 0.75 * this.strength;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.aAlpha.needsUpdate = true;
  }

  clear() {
    this.pts.length = 0;
    this.strength = 0;
    this.alpha.fill(0);
    this.mesh.geometry.attributes.aAlpha.needsUpdate = true;
  }
}
