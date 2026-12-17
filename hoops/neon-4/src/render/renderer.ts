import * as THREE from 'three';
import { BALL_RADIUS } from '../core/constants';
import type { GameEvent, GameState } from '../core/types';
import { ArcadeCameraRig } from './cameraRig';
import { CourtArena } from './courtScene';
import { ArenaCrowd } from './crowdMesh';
import { ArenaVFX } from './effects';
import { PlayerRig } from './playerRig';
import { createBasketballTexture } from './textures';

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
}

export class GameRenderer {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public cameraRig: ArcadeCameraRig;

  private arena: CourtArena;
  private crowd: ArenaCrowd;
  private vfx: ArenaVFX;
  private playerRigs: PlayerRig[] = [];
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private ballFireLight: THREE.PointLight;
  private time = 0;
  private rosterSig = '';

  constructor(canvas: HTMLCanvasElement, initialState: GameState) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a14);
    this.scene.fog = new THREE.FogExp2(0x070a14, 0.017);

    this.cameraRig = new ArcadeCameraRig(window.innerWidth / Math.max(1, window.innerHeight));

    // --- STADIUM LIGHTING ---
    const hemi = new THREE.HemisphereLight(0xdceaff, 0x2a1b12, 0.92);
    this.scene.add(hemi);

    const mainKey = new THREE.DirectionalLight(0xfff6e8, 1.55);
    mainKey.position.set(2, 16, 8);
    mainKey.castShadow = true;
    mainKey.shadow.mapSize.set(1024, 1024);
    mainKey.shadow.camera.left = -15;
    mainKey.shadow.camera.right = 15;
    mainKey.shadow.camera.top = 12;
    mainKey.shadow.camera.bottom = -12;
    mainKey.shadow.camera.near = 2;
    mainKey.shadow.camera.far = 36;
    mainKey.shadow.bias = -0.0008;
    this.scene.add(mainKey);

    // Subtle cool rim backlight from rafters for arcade pop!
    const rimLight = new THREE.DirectionalLight(0x4fc3f7, 0.55);
    rimLight.position.set(-4, 10, -14);
    this.scene.add(rimLight);

    // Dynamic fire point light attached to flaming basketball!
    this.ballFireLight = new THREE.PointLight(0xff6d00, 0, 9);
    this.scene.add(this.ballFireLight);

    // --- COURT & CROWD & VFX ---
    this.arena = new CourtArena(initialState.teams[0], initialState.teams[1]);
    this.scene.add(this.arena.group);

    this.crowd = new ArenaCrowd(initialState.teams[0], initialState.teams[1]);
    this.scene.add(this.crowd.group);

    this.vfx = new ArenaVFX();
    this.scene.add(this.vfx.group);

    // --- BASKETBALL + CONTACT SHADOW ---
    const ballTex = createBasketballTexture();
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.42,
      metalness: 0.08,
      emissive: new THREE.Color(0x000000),
    });
    // Heroic arcade basketball visual scale (1.3x) so ball & fire spin pop at 1080p!
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS * 1.32, 20, 16), ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 14),
      new THREE.MeshBasicMaterial({ color: 0x05070e, transparent: true, opacity: 0.5, depthWrite: false })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.018;
    this.scene.add(this.ballShadow);

    this.syncRoster(initialState);

    window.addEventListener('resize', () => this.onResize());
  }

  public onResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h);
    this.cameraRig.resize(w / h);
  }

  public syncRoster(state: GameState): void {
    const sig = `${state.teams[0].key}:${state.teams[1].key}:${state.players.map((p) => p.profile.id).join(',')}`;
    if (sig === this.rosterSig) return;
    this.rosterSig = sig;

    // Remove old rigs
    for (const r of this.playerRigs) {
      this.scene.remove(r.root);
    }
    this.playerRigs = [];

    for (const p of state.players) {
      const rig = new PlayerRig(p.profile, state.teams[p.team]);
      this.scene.add(rig.root);
      this.playerRigs.push(rig);
    }

    this.arena.rebuildCourtForTeams(state.teams[0], state.teams[1]);
    this.crowd.applyTeamColors(state.teams[0], state.teams[1]);
  }

  public handleEvents(events: GameEvent[], state: GameState): void {
    for (const ev of events) {
      if (ev.type === 'dunk' || ev.type === 'alley_oop') {
        const p = ev.playerIndex !== undefined ? state.players[ev.playerIndex] : null;
        const col = ev.team !== undefined ? state.teams[ev.team].primaryColor : '#FFD800';
        this.vfx.spawnDunkExplosion(ev.x ?? 0, ev.y ?? 3.05, ev.z ?? 0, col, Boolean(p?.onFire));
      } else if (ev.type === 'swish') {
        const col = ev.playerIndex !== undefined ? state.teams[state.players[ev.playerIndex].team].primaryColor : '#00E5FF';
        this.vfx.spawnSwishBurst(ev.x ?? 0, ev.y ?? 3.05, ev.z ?? 0, col);
      } else if (ev.type === 'block' || ev.type === 'shove' || ev.type === 'steal') {
        const col = ev.team !== undefined ? state.teams[ev.team].primaryColor : '#FF5722';
        this.vfx.spawnImpactBurst(ev.x ?? 0, ev.y ?? 1.5, ev.z ?? 0, col);
      } else if (ev.type === 'match_end' && ev.team !== undefined) {
        const t = state.teams[ev.team];
        this.vfx.triggerVictoryConfetti(t.primaryColor, t.accentColor);
      }
    }
  }

  public render(state: GameState, dt: number, isMenuAttract: boolean): void {
    this.time += dt;
    this.syncRoster(state);

    const isReplay = state.phase === 'replay' && state.replayActive && state.replayFrames.length > 0;
    const ballMat = this.ballMesh.material as THREE.MeshStandardMaterial;

    if (isReplay) {
      const f = state.replayFrames[state.replayCursor];
      for (let i = 0; i < 4; i++) {
        this.playerRigs[i].applyReplayFrame(f.players[i], f.ballHolder === i, this.time);
        if (f.players[i].onFire && Math.random() < 0.5) {
          this.vfx.spawnFireTrail(f.players[i].x, f.players[i].y + 0.25, f.players[i].z, 1);
        }
      }
      this.ballMesh.position.set(f.ballX, f.ballY, f.ballZ);
      this.ballShadow.position.set(f.ballX, 0.018, f.ballZ);
      this.ballMesh.rotation.x += dt * 4;
      ballMat.emissive.set(f.ballOnFire ? 0xff4500 : 0x000000);
      this.ballFireLight.position.set(f.ballX, f.ballY, f.ballZ);
      this.ballFireLight.intensity = f.ballOnFire ? 5.5 : 0;
      if (f.ballOnFire) {
        this.vfx.spawnFireTrail(f.ballX, f.ballY, f.ballZ, 2);
      }
      this.arena.update(state, dt, [f.rimFlexLeft, f.rimFlexRight], [f.netWhipLeft, f.netWhipRight]);
    } else {
      for (let i = 0; i < 4; i++) {
        const p = state.players[i];
        this.playerRigs[i].applyState(p, state.ball.holder, this.time);
        if (p.onFire) {
          this.vfx.spawnFireTrail(p.x, p.y + 0.16, p.z, 2);
          if (Math.random() < 0.55) {
            this.vfx.spawnFireTrail(p.x, p.y + p.profile.appearance.height * 0.72, p.z, 1);
          }
        } else if (p.turboUsing && p.action === 'run' && Math.random() < 0.45) {
          this.vfx.spawnTurboSparks(p.x, p.z, state.teams[p.team].primaryColor);
        }
      }

      const b = state.ball;
      this.ballMesh.position.set(b.x, b.y, b.z);
      this.ballMesh.rotation.x += (b.spinX || 3) * dt;
      this.ballMesh.rotation.z += (b.vx * 0.5) * dt;
      this.ballShadow.position.set(b.x, 0.018, b.z);
      const bAir = Math.max(0.32, 1 - b.y * 0.18);
      this.ballShadow.scale.set(bAir, bAir, 1);

      ballMat.emissive.set(b.onFireVisual ? 0xff4500 : 0x000000);
      this.ballFireLight.position.set(b.x, b.y, b.z);
      this.ballFireLight.intensity = b.onFireVisual ? 6.0 : 0;
      if (b.onFireVisual) {
        this.vfx.spawnFireTrail(b.x, b.y, b.z, 3);
      }

      this.arena.update(state, dt);
    }

    this.crowd.update(dt, state.crowdExcitement);

    const winColors: [string, string] | undefined =
      state.done && state.winner !== -1
        ? [state.teams[state.winner].primaryColor, state.teams[state.winner].accentColor]
        : undefined;
    this.vfx.update(dt, winColors);

    this.cameraRig.update(state, dt, isMenuAttract);
    this.renderer.render(this.scene, this.cameraRig.camera);
  }

  public projectWorld(x: number, y: number, z: number): ProjectedPoint {
    return this.cameraRig.projectToScreen(x, y, z, window.innerWidth, window.innerHeight);
  }
}
