// The 3D view: renderer, post-processing, arena, players, ball, effects, camera.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Arena } from './arena';
import { PlayerModel } from './playerModel';
import { CameraDirector } from './cameraDirector';
import { Particles, makeBall } from './fx';
import type { Snap } from './snap';
import type { TeamDef } from '../sim/types';
import { HOOP_X, RIM_Y } from '../sim/constants';

export class GameView {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  director: CameraDirector;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  arena: Arena | null = null;
  models: PlayerModel[] = [];
  ball: THREE.Mesh;
  fxAdd = new Particles(2400, true);
  fxNorm = new Particles(1600, false);
  rings: THREE.Mesh[] = [];
  markers: THREE.Sprite[] = [];
  teams: TeamDef[] = [];
  humans: number[] = [-1, -1]; // player index controlled by P1/P2
  private ballOff = new THREE.Vector3();
  private lastHolder = -1;
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private prevBall = new THREE.Vector3();
  private spinAxis = new THREE.Vector3();
  private q = new THREE.Quaternion();
  time = 0;
  slowmo = 1;
  onDribble: ((x: number, z: number) => void) | null = null;
  low = false;

  constructor(container: HTMLElement) {
    const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    const low = new URLSearchParams(location.search).get('q') === 'low';
    this.low = low;
    r.setPixelRatio(low ? 0.5 : Math.min(devicePixelRatio || 1, 2));
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = !low;
    r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    r.domElement.style.display = 'block';
    this.renderer = r;
    this.scene.background = new THREE.Color('#05060a');
    this.director = new CameraDirector(innerWidth / innerHeight);

    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.director.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.4, 1.05);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.ball = makeBall();
    this.ball.scale.setScalar(1.15); // arcade readability at broadcast distance
    this.scene.add(this.ball);
    this.scene.add(this.fxAdd.points, this.fxNorm.points);
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.director.cam.aspect = w / h;
    this.director.cam.updateProjectionMatrix();
    const dpr = this.renderer.getPixelRatio();
    this.fxAdd.setViewport(h * dpr, 40); this.fxNorm.setViewport(h * dpr, 40);
  }

  setMatch(home: TeamDef, away: TeamDef, humans: number[]) {
    this.teams = [home, away];
    this.humans = humans;
    if (!this.arena) { this.arena = new Arena(this.renderer, this.scene, { home, away }); this.renderer.shadowMap.enabled = !this.low; }
    else this.arena.setTeams(home, away);
    for (const m of this.models) { this.scene.remove(m.root); m.dispose(); }
    for (const r of this.rings) { this.scene.remove(r); r.geometry.dispose(); (r.material as THREE.Material).dispose(); }
    for (const s of this.markers) { if (!s) continue; this.scene.remove(s); s.material.map?.dispose(); s.material.dispose(); }
    this.models = []; this.rings = []; this.markers = [];
    for (let t = 0; t < 2; t++) for (let k = 0; k < 2; k++) {
      const team = this.teams[t];
      const m = new PlayerModel(team.players[k], team);
      this.models.push(m);
      this.scene.add(m.root);
      const idx = t * 2 + k;
      const human = humans.indexOf(idx);
      const col = human === 0 ? '#ff3b30' : human === 1 ? '#2f80ff' : team.colors.primary;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(human >= 0 ? 0.5 : 0.46, human >= 0 ? 0.64 : 0.54, 40),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col), transparent: true, opacity: human >= 0 ? 0.9 : 0.45, depthWrite: false, toneMapped: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 2;
      this.scene.add(ring);
      this.rings.push(ring);
      if (human >= 0) {
        const sp = makeMarker(human === 0 ? '1P' : '2P', col);
        this.scene.add(sp);
        this.markers[idx] = sp;
      }
    }
  }

  // ---- adaptive quality: step down if the machine can't hold ~60 fps
  private qAcc = 0; private qN = 0; private qLevel = 0; private qWait = 3;
  noteFrame(dtReal: number) {
    if (this.low || dtReal <= 0) return;
    if (this.qWait > 0) { this.qWait -= dtReal; return; }   // ignore start-up hitches
    this.qAcc += dtReal; this.qN++;
    if (this.qAcc < 2) return;
    const avg = this.qAcc / this.qN;
    this.qAcc = 0; this.qN = 0;
    if (avg > 1 / 48 && this.qLevel < 3 && !document.hidden) {
      this.qLevel++;
      if (this.qLevel === 1) this.arena?.setReflection(0);
      else if (this.qLevel === 2) this.bloom.enabled = false;
      else { const pr = Math.max(0.6, this.renderer.getPixelRatio() * 0.75); this.renderer.setPixelRatio(pr); this.composer.setPixelRatio(pr); this.resize(); }
      console.info('[quality] stepped down to level', this.qLevel, 'avg frame', (avg * 1000).toFixed(1), 'ms');
      this.qWait = 1.5;
    }
  }

  /** Project a world point to CSS pixels. */
  project(v: THREE.Vector3, out: { x: number; y: number; vis: boolean }) {
    this.tmp2.copy(v).project(this.director.cam);
    out.x = (this.tmp2.x * 0.5 + 0.5) * innerWidth;
    out.y = (-this.tmp2.y * 0.5 + 0.5) * innerHeight;
    out.vis = this.tmp2.z < 1;
    return out;
  }

  /** Render one frame from a display snapshot. dt = real seconds; animDt = animation seconds (slow-mo aware). */
  render(s: Snap, dt: number, animDt: number, excitement: number, focusOverride?: THREE.Vector3) {
    this.time += dt;
    // players
    let px = 0;
    for (let i = 0; i < this.models.length; i++) {
      const ps = s.players[i];
      const m = this.models[i];
      m.update(ps, animDt);
      if (m.consumeDribbleBounce() && animDt > 0) this.onDribble?.(ps.x, ps.z);
      px += ps.x;
      const ring = this.rings[i];
      ring.position.set(ps.x, 0.012, ps.z);
      const sc = 1 + Math.min(0.3, ps.y * 0.1);
      ring.scale.setScalar(sc);
      (ring.material as THREE.MeshBasicMaterial).opacity = (this.humans.includes(i) ? 0.9 : 0.42) * (ps.y > 0.05 ? 0.6 : 1);
      if (ps.fire) {
        (ring.material as THREE.MeshBasicMaterial).color.setRGB(1.6, 0.6 + Math.sin(this.time * 20) * 0.2, 0.05);
        if (Math.random() < animDt * 40) {
          const a = Math.random() * Math.PI * 2;
          this.fxAdd.emit('fire', ps.x + Math.cos(a) * 0.45, ps.y + 0.05, ps.z + Math.sin(a) * 0.45, 0, 0.6, 0, 0.5, 0.35);
        }
      } else {
        const human = this.humans.indexOf(i);
        const col = human === 0 ? '#ff3b30' : human === 1 ? '#2f80ff' : this.teams[i >> 1].colors.primary;
        (ring.material as THREE.MeshBasicMaterial).color.set(col);
        // "getting warm": two straight baskets -> wisps of smoke and the odd ember
        if (ps.heat >= 2 && Math.random() < animDt * 10) {
          const a = Math.random() * Math.PI * 2;
          this.fxNorm.emit('smoke', ps.x + Math.cos(a) * 0.3, ps.y + 0.1, ps.z + Math.sin(a) * 0.3, 0, 0.5, 0, 0.9, 0.22, 0.35, 0.33, 0.32, 0.45);
          if (Math.random() < 0.3) this.fxAdd.emit('fire', ps.x + Math.cos(a) * 0.35, ps.y + 0.05, ps.z + Math.sin(a) * 0.35, 0, 0.4, 0, 0.35, 0.16);
        }
      }
      const mk = this.markers[i];
      if (mk) {
        m.headPos(this.tmp);
        mk.position.set(this.tmp.x, this.tmp.y + 0.55 + Math.sin(this.time * 5) * 0.05, this.tmp.z);
      }
      // dust when landing / turbo
      if (ps.turbo && ps.y < 0.01 && Math.random() < animDt * 12) {
        this.fxNorm.emit('smoke', ps.x, 0.05, ps.z, -ps.vx * 0.05, 0.2, -ps.vz * 0.05, 0.6, 0.25, 0.75, 0.62, 0.48, 0.35);
      }
    }
    px /= 4;

    // ball
    const b = s.ball;
    if (b.holder >= 0 && this.models[b.holder]) {
      this.models[b.holder].ballHoldPos(this.tmp);
      this.ball.position.copy(this.tmp);
      this.ballOff.set(0, 0, 0);
      this.lastHolder = b.holder;
    } else {
      if (this.lastHolder >= 0) {
        // just released: start from where the hand had it and converge to the simulated ball
        this.ballOff.copy(this.ball.position).sub(this.tmp.set(b.x, b.y, b.z));
        if (this.ballOff.length() > 1.5) this.ballOff.set(0, 0, 0);
        this.lastHolder = -1;
      }
      this.ballOff.multiplyScalar(Math.exp(-animDt * 14));
      this.ball.position.set(b.x, b.y, b.z).add(this.ballOff);
    }
    // ball spin from motion
    const bp = this.ball.position;
    const mv = this.tmp.copy(bp).sub(this.prevBall);
    const dist = mv.length();
    if (dist > 1e-5 && dist < 2) {
      this.spinAxis.set(mv.z, 0, -mv.x).normalize();
      if (this.spinAxis.lengthSq() > 0.5) {
        this.q.setFromAxisAngle(this.spinAxis, dist / 0.12 * (b.holder >= 0 ? 0.6 : 1));
        this.ball.quaternion.premultiply(this.q);
      }
    }
    this.prevBall.copy(bp);
    const bm = this.ball.material as THREE.MeshStandardMaterial;
    // faint streak behind shots in flight
    if (!b.fire && b.state === 'shot' && bp.y > 2.2 && animDt > 0 && Math.random() < 0.8) {
      this.fxAdd.emit('glow', bp.x, bp.y, bp.z, 0, 0, 0, 0.28, 0.2, 0.55, 0.65, 0.9, 0.35);
    }
    if (b.fire) {
      bm.emissiveIntensity = 0.9 + Math.sin(this.time * 30) * 0.3;
      const n = Math.ceil(animDt * 160);
      for (let k = 0; k < n; k++) {
        this.fxAdd.emit('fire', bp.x + (Math.random() - 0.5) * 0.18, bp.y + (Math.random() - 0.5) * 0.18, bp.z + (Math.random() - 0.5) * 0.18,
          (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6, 0.35 + Math.random() * 0.25, 0.32 + Math.random() * 0.2);
      }
    } else bm.emissiveIntensity = 0;

    this.fxAdd.update(animDt);
    this.fxNorm.update(animDt);
    this.director.update(dt, focusOverride ? focusOverride.x : bp.x, focusOverride ? focusOverride.y : bp.y, focusOverride ? focusOverride.z : bp.z, { playersX: px });
    this.arena?.update(dt, this.time, excitement, this.director.cam);
    if (this.low) this.renderer.render(this.scene, this.director.cam);
    else this.composer.render(dt);
  }

  // ---- effects hooks
  slamFx(side: number) {
    const hx = side * HOOP_X;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      this.fxAdd.emit('spark', hx - side * 0.2, RIM_Y, 0, Math.cos(a) * sp, Math.random() * 4, Math.sin(a) * sp, 0.5 + Math.random() * 0.5, 0.07);
    }
    this.fxAdd.emit('glow', hx - side * 0.2, RIM_Y + 0.1, 0, 0, 0, 0, 0.22, 1.6, 1.2, 0.9, 0.6, 0.55);
    this.director.shake(1);
    this.arena?.rimShake(side as 1 | -1, 1);
    this.arena?.netImpulse(side as 1 | -1, 1);
    this.arena?.flashes(1);
  }
  fireBurst(x: number, y: number, z: number) {
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3;
      this.fxAdd.emit('fire', x, y + Math.random() * 1.8, z, Math.cos(a) * sp, 1 + Math.random() * 2, Math.sin(a) * sp, 0.6 + Math.random() * 0.5, 0.5);
    }
  }
  confetti(cx: number) {
    const cols = [this.teams[0]?.colors.primary, this.teams[0]?.colors.secondary, '#ffffff', '#ffd700'];
    const c = new THREE.Color();
    for (let i = 0; i < 900; i++) {
      c.set(cols[i % cols.length] ?? '#ffffff');
      this.fxNorm.emit('confetti', cx + (Math.random() - 0.5) * 24, 9 + Math.random() * 4, (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 1, -Math.random() * 0.5, (Math.random() - 0.5) * 1, 6 + Math.random() * 4, 0.09, c.r, c.g, c.b, 1);
    }
  }
  setConfettiColors(t: TeamDef) { this.teams[0] = this.teams[0] ?? t; }
}

function makeMarker(text: string, col: string): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(64, 120); g.lineTo(34, 84); g.lineTo(94, 84); g.closePath(); g.fill(); g.stroke();
  g.font = '900 54px Impact, "Arial Black", "DejaVu Sans", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeText(text, 64, 46); g.fillStyle = '#fff'; g.fillText(text, 64, 46);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
  sp.scale.set(0.55, 0.55, 1);
  sp.renderOrder = 20;
  return sp;
}
