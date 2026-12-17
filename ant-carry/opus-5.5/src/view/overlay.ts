/** What goes on inside, drawn over the picture: wants as arrows, the scent, the trace of the load, rings and brush. */
import * as THREE from 'three';
import { NEST, ROOM } from '../sim/arena.ts';
import { BODY, Mode } from '../sim/ant.ts';
import type { Ant } from '../sim/ant.ts';
import { MAX_ANTS } from '../sim/world.ts';
import type { AntView } from './ants.ts';

function arrowShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w = 0.07;
  s.moveTo(0, -w * 0.5);
  s.lineTo(0.62, -w);
  s.lineTo(0.58, -0.2);
  s.lineTo(1, 0);
  s.lineTo(0.58, 0.2);
  s.lineTo(0.62, w);
  s.lineTo(0, w * 0.5);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

export class Overlay {
  private readonly arrows: THREE.InstancedMesh;
  private readonly scent: THREE.Mesh;
  private readonly scentMat: THREE.ShaderMaterial;
  private readonly ring: THREE.Mesh;
  private readonly brush: THREE.Mesh;
  private readonly trace: THREE.Line;
  private readonly tracePos = new Float32Array(6000 * 3);
  private traceCount = 0;
  private readonly colors: THREE.Color[] = [];
  showWants = false;
  showScent = false;
  showTrace = false;
  /** 0..1, eased toward the switches so things fade rather than pop. */
  wants = 0;
  private scentAmount = 0;
  private traceAmount = 0;

  constructor(scene: THREE.Scene) {
    this.colors[Mode.Pull] = new THREE.Color(0xff5a3c);
    this.colors[Mode.Lift] = new THREE.Color(0x4aa3ff);
    this.colors[Mode.Search] = new THREE.Color(0xf4efe4);
    this.colors[Mode.Climb] = new THREE.Color(0xc08bff);

    this.arrows = new THREE.InstancedMesh(
      arrowShape(),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      MAX_ANTS,
    );
    this.arrows.setColorAt(0, new THREE.Color(1, 1, 1));
    this.arrows.frustumCulled = false;
    this.arrows.renderOrder = 5;

    this.scentMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uN: { value: new THREE.Vector2(NEST.x, NEST.y) } },
      vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `varying vec2 vP; uniform float uT, uA; uniform vec2 uN;
        void main(){
          float d = length(vP-uN);
          float s = 1.0/(1.0+0.12*d);
          float f = fract(d*0.8 + uT*0.35);
          float w = fwidth(d*0.8)*1.2;
          float line = smoothstep(0.16+w, 0.16-w, abs(f-0.5));
          gl_FragColor = vec4(0.16, 0.55, 0.36, uA*(0.10*s + line*(0.04 + 0.62*s*s)));
        }`,
    });
    this.scent = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0, ROOM.y1 - ROOM.y0), this.scentMat);
    this.scent.position.set((ROOM.x0 + ROOM.x1) / 2, 0, 0.02);
    this.scent.renderOrder = 1;

    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tracePos, 3).setUsage(THREE.DynamicDrawUsage));
    this.trace = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xb5480f, transparent: true, depthTest: false, toneMapped: false }));
    this.trace.frustumCulled = false;
    this.trace.renderOrder = 2;

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.41, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false }),
    );
    this.ring.renderOrder = 6;
    this.ring.visible = false;
    this.brush = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false }),
    );
    this.brush.renderOrder = 7;
    this.brush.visible = false;
    scene.add(this.scent, this.trace, this.arrows, this.ring, this.brush);
  }

  resetTrace() {
    this.traceCount = 0;
  }

  /** Called with the load's centre every so often. */
  addTrace(x: number, y: number) {
    const i = this.traceCount * 3;
    if (this.traceCount > 0) {
      const dx = x - this.tracePos[i - 3];
      const dy = y - this.tracePos[i - 2];
      if (dx * dx + dy * dy < 0.0025) return;
    }
    if (this.traceCount >= 6000) return;
    this.tracePos[i] = x;
    this.tracePos[i + 1] = y;
    this.tracePos[i + 2] = 0.03;
    this.traceCount++;
    this.trace.geometry.getAttribute('position').needsUpdate = true;
  }

  setBrush(x: number, y: number, r: number, color: number) {
    this.brush.visible = r > 0;
    this.brush.position.set(x, y, 0.1);
    this.brush.scale.setScalar(Math.max(r, 0.01));
    (this.brush.material as THREE.MeshBasicMaterial).color.set(color);
  }

  update(ants: Ant[], view: AntView, selected: number, dt: number, clock: number, span: number) {
    // Arrows shrink with the view, so a close-up is not buried under them.
    const size = Math.max(0.3, Math.min(1, Math.pow(span / 13, 0.75)));
    const ease = (v: number, on: boolean) => v + ((on ? 1 : 0) - v) * (1 - Math.exp(-dt * 7));
    this.wants = ease(this.wants, this.showWants);
    this.scentAmount = ease(this.scentAmount, this.showScent);
    this.traceAmount = ease(this.traceAmount, this.showTrace);
    this.scentMat.uniforms.uT.value = clock;
    this.scentMat.uniforms.uA.value = this.scentAmount;
    this.scent.visible = this.scentAmount > 0.01;
    this.trace.visible = this.traceAmount > 0.01;
    this.trace.geometry.setDrawRange(0, this.traceCount);
    (this.trace.material as THREE.LineBasicMaterial).opacity = 0.75 * this.traceAmount;

    this.arrows.visible = this.wants > 0.01 || selected >= 0;
    (this.arrows.material as THREE.MeshBasicMaterial).opacity = this.wants > 0.01 ? 0.95 * this.wants : 1;
    let n = 0;
    if (this.arrows.visible) {
      const m = this.arrows.instanceMatrix.array;
      for (const ant of ants) {
        if (this.wants <= 0.01 && ant.id !== selected) continue;
        const b = view.drawn(ant.id);
        if (!b || n >= MAX_ANTS) continue;
        const holding = ant.mode === Mode.Pull || ant.mode === Mode.Lift;
        const len = size * BODY * (ant.mode === Mode.Pull ? 2.7 : holding ? 1.9 : 0.9);
        const wide = size * BODY * (holding ? 1.7 : 0.8);
        const o = n * 16;
        m.fill(0, o, o + 16);
        m[o] = ant.wantX * len;
        m[o + 1] = ant.wantY * len;
        m[o + 4] = -ant.wantY * wide;
        m[o + 5] = ant.wantX * wide;
        m[o + 10] = 1;
        m[o + 12] = b.x;
        m[o + 13] = b.y;
        m[o + 14] = b.z + 0.14;
        m[o + 15] = 1;
        this.arrows.setColorAt(n, this.colors[ant.mode]);
        n++;
      }
      this.arrows.instanceMatrix.needsUpdate = true;
      if (this.arrows.instanceColor) this.arrows.instanceColor.needsUpdate = true;
    }
    this.arrows.count = n;

    const s = selected >= 0 ? view.drawn(selected) : undefined;
    this.ring.visible = !!s;
    if (s) this.ring.position.set(s.x, s.y, s.z + 0.1);
  }
}
