// RIMSHAKERS arena: court, hoops, crowd, dressing and lights, all procedurally generated.
import * as THREE from 'three';
import type { TeamDef } from '../sim/types';
import { COURT_HALF_L, COURT_HALF_W } from '../sim/constants';
import { Court } from './arena/court';
import { Hoop, type HoopMaterials } from './arena/hoop';
import { Crowd, Flashes } from './arena/crowd';
import { buildBowl } from './arena/bowl';
import {
  paintAds, paintSigns, paintPad, paintShotClock, paintScoreboard, paintHype, paintBanners, apronColors, type BoardInfo,
} from './arena/textures';
import { makeCanvas } from './arena/util';

export interface ArenaOptions { home: TeamDef; away: TeamDef; }

export interface ScoreboardInfo {
  homeAbbr: string; awayAbbr: string; homeScore: number; awayScore: number; period: string; clock: string;
}

function envelope(t: number) { return t <= 0 ? 0 : Math.min(1, t / 0.6); }

function canvasTex(c: HTMLCanvasElement, aniso = 4): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** Builds a small dark "arena" environment map so glossy things (rim, glass, players) get believable highlights. */
function buildEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(60, 48, 24);
  const col = new Float32Array(geo.getAttribute('position').count * 3);
  const P = geo.getAttribute('position');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const crowd = [[0.9, 0.85, 0.1], [0.1, 0.4, 0.9], [0.9, 0.1, 0.1], [0.9, 0.9, 0.9], [0.1, 0.1, 0.12], [0.0, 0.7, 0.8]];
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) / 60;
    let r = 0.012, g = 0.014, b = 0.022;                   // dark roof
    if (y < 0.35 && y > -0.05) {                           // stands: speckled crowd colours
      const c = crowd[Math.floor(rnd() * crowd.length)];
      const k = 0.12 * (1 - Math.abs(y - 0.15) / 0.25);
      r = c[0] * k; g = c[1] * k; b = c[2] * k;
    } else if (y <= -0.05) {                               // lit hardwood below
      const k = 0.55 * Math.min(1, (-y - 0.05) * 3);
      r = 0.95 * k + 0.02; g = 0.62 * k + 0.02; b = 0.32 * k + 0.02;
    }
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // ceiling light banks
  const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(18, 17, 15) });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 2), lm);
    m.position.set(Math.cos(a) * 14, 40, Math.sin(a) * 10);
    m.lookAt(0, 0, 0);
    s.add(m);
  }
  const big = new THREE.Mesh(new THREE.BoxGeometry(20, 0.5, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.15, 1.1) }));
  big.position.set(0, 45, 0);
  s.add(big);
  // a couple of coloured LED ribbons
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(55, 55, 3, 48, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.5, 0.3), side: THREE.BackSide }));
  ribbon.position.y = 14;
  s.add(ribbon);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02, 0.1, 200);
  pm.dispose();
  s.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return rt;
}

export class Arena {
  /** Everything the arena adds to the scene lives under this group. */
  readonly root = new THREE.Group();
  readonly keyLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly courtSpots: THREE.SpotLight[] = [];
  readonly court: Court;
  readonly crowd: Crowd;
  readonly hoops: [Hoop, Hoop];   // [+x, -x]

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private home: TeamDef;
  private away: TeamDef;
  private fx: Flashes;
  private env: THREE.WebGLRenderTarget;
  private envOwned = false;
  private photogCams: THREE.Vector3[];

  // canvases + textures
  private adCanvas = makeCanvas(2048, 512);
  private adTex: THREE.CanvasTexture;
  private signCanvas = makeCanvas(512, 320);
  private padCanvas = makeCanvas(512, 256);
  private padTex: THREE.CanvasTexture;
  private shotCanvas = makeCanvas(256, 128);
  private shotTex: THREE.CanvasTexture;
  private boardCanvas = makeCanvas(1024, 576);
  private boardTex: THREE.CanvasTexture;
  private hypeCanvas = [makeCanvas(1024, 576), makeCanvas(1024, 576)];
  private hypeTex: THREE.CanvasTexture[];
  private bannerCanvas = makeCanvas(1024, 256);
  private bannerTex: THREE.CanvasTexture;

  private screenMat: THREE.MeshBasicMaterial;
  private ledMat: THREE.MeshBasicMaterial;
  private padMat: THREE.MeshStandardMaterial;
  private materials: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];

  // state
  private time = 0;
  private exS = 0;
  private boost = 0; private boostT = 0;
  private sideLvl = [0, 0]; private sideT = [0, 0];
  private hype = false;
  private hypeFrame = -1;
  private shotKey = -2;
  private board: BoardInfo = { homeAbbr: '', awayAbbr: '', homeScore: -1, awayScore: -1, period: '', clock: '' };
  private boardDirty = true;
  private seed = 777;
  private focus = new THREE.Vector3(0, 1, 0);
  private _v = new THREE.Vector3();
  private _d = new THREE.Vector3();
  private _size = new THREE.Vector2();
  private pickFlash: (r: number, out: THREE.Vector3) => THREE.Vector3;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, opts: ArenaOptions) {
    this.renderer = renderer;
    this.scene = scene;
    this.home = opts.home;
    this.away = opts.away;
    this.root.name = 'arena';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // ---- environment
    this.env = buildEnvironment(renderer);
    if (!scene.environment) { scene.environment = this.env.texture; this.envOwned = true; }

    // ---- court
    this.court = new Court(renderer, this.home, this.away);
    this.root.add(this.court.mesh, this.court.outer);

    // ---- textures
    paintAds(this.adCanvas, this.home, this.away);
    this.adTex = canvasTex(this.adCanvas, 8);
    this.adTex.wrapS = THREE.RepeatWrapping;
    this.adTex.wrapT = THREE.RepeatWrapping;
    paintSigns(this.signCanvas, this.home, this.away);
    paintPad(this.padCanvas, this.home);
    this.padTex = canvasTex(this.padCanvas);
    paintShotClock(this.shotCanvas, '24');
    this.shotTex = canvasTex(this.shotCanvas);
    paintScoreboard(this.boardCanvas, { homeAbbr: this.home.abbr, awayAbbr: this.away.abbr, homeScore: 0, awayScore: 0, period: 'Q1', clock: '2:00' }, this.home, this.away);
    this.boardTex = canvasTex(this.boardCanvas, 8);
    paintHype(this.hypeCanvas[0], this.home, 0);
    paintHype(this.hypeCanvas[1], this.home, 1);
    this.hypeTex = this.hypeCanvas.map(c => canvasTex(c, 8));
    paintBanners(this.bannerCanvas, this.home);
    this.bannerTex = canvasTex(this.bannerCanvas);

    // ---- crowd
    this.crowd = new Crowd(this.signCanvas);
    this.crowd.paint(this.home, this.away);
    this.root.add(this.crowd.near, this.crowd.far);
    this.court.reflectionHidden.push(this.crowd.far);

    // ---- bowl / dressing
    const bowl = buildBowl(this.crowd.seats);
    this.photogCams = bowl.photographerCams;
    const structure = new THREE.Mesh(bowl.structure, this.mat(new THREE.MeshBasicMaterial({ vertexColors: true })));
    structure.name = 'arena-structure';
    const fixtures = new THREE.Mesh(bowl.fixtures, this.mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.6, 6) })));
    fixtures.name = 'arena-light-fixtures';
    this.ledMat = this.mat(new THREE.MeshBasicMaterial({ map: this.adTex, color: new THREE.Color(1.75, 1.75, 1.75) }));
    const led = new THREE.Mesh(bowl.led, this.ledMat);
    led.name = 'arena-led-boards';
    const props = new THREE.Mesh(bowl.props, this.mat(new THREE.MeshLambertMaterial({ vertexColors: true })));
    props.name = 'arena-courtside-props';
    props.receiveShadow = true;
    this.screenMat = this.mat(new THREE.MeshBasicMaterial({ map: this.boardTex, color: new THREE.Color(1.45, 1.45, 1.45) }));
    const screens = new THREE.Mesh(bowl.screens, this.screenMat);
    screens.name = 'arena-jumbotron';
    const banners = new THREE.Mesh(bowl.banners, this.mat(new THREE.MeshBasicMaterial({ map: this.bannerTex, color: new THREE.Color(0.6, 0.6, 0.6), side: THREE.DoubleSide })));
    banners.name = 'arena-banners';
    for (const m of [structure, fixtures, led, props, screens, banners]) { this.geometries.push(m.geometry); this.root.add(m); }
    this.court.reflectionHidden.push(banners);

    // ---- hoops
    const apron = apronColors(this.home).apron;
    this.padMat = this.mat(new THREE.MeshStandardMaterial({ color: new THREE.Color().setStyle(apron), roughness: 0.8 }));
    const hm: HoopMaterials = {
      rim: this.mat(new THREE.MeshStandardMaterial({ color: 0xff5512, metalness: 0.55, roughness: 0.32, emissive: 0x3a0c00 })),
      metal: this.mat(new THREE.MeshStandardMaterial({ color: 0x6b717c, metalness: 0.25, roughness: 0.5 })),
      pad: this.padMat,
      padLogo: this.mat(new THREE.MeshStandardMaterial({ map: this.padTex, roughness: 0.75 })),
      glass: this.mat(new THREE.MeshStandardMaterial({
        color: 0xd8ecff, transparent: true, opacity: 0.2, roughness: 0.03, metalness: 0.2, envMapIntensity: 3.0, depthWrite: false,
      })),
      lines: this.mat(new THREE.MeshBasicMaterial({ color: 0xf2f2f2 })),
      net: this.mat(new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: 0.85, emissive: 0x2a2a2a })),
      shotClock: this.mat(new THREE.MeshBasicMaterial({ map: this.shotTex, color: new THREE.Color(1.6, 1.6, 1.6) })),
    };
    this.hoops = [new Hoop(1, hm), new Hoop(-1, hm)];
    this.root.add(this.hoops[0].group, this.hoops[1].group);

    // ---- flashes
    this.fx = new Flashes();
    this.root.add(this.fx.points);
    this.pickFlash = (r: number, out: THREE.Vector3) => this.crowd.randomHead(r, out);

    // ---- lights
    this.hemiLight = new THREE.HemisphereLight(0xb4c2ff, 0x3a2412, 0.4);
    this.root.add(this.hemiLight);
    const key = new THREE.DirectionalLight(0xfff2de, 2.7);
    key.position.set(0, 30, 9.5);
    key.target.position.set(0, 0, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    const sc = key.shadow.camera;
    sc.left = -18.5; sc.right = 18.5; sc.top = 11.5; sc.bottom = -11.5; sc.near = 12; sc.far = 48;
    sc.updateProjectionMatrix();
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 2.5;
    this.keyLight = key;
    this.root.add(key, key.target);
    for (const [x, z] of [[-8, -4], [8, -4], [-8, 4], [8, 4], [0, 0]]) {
      const sp = new THREE.SpotLight(0xfff0dc, x === 0 ? 500 : 380, 0, 0.58, 0.85, 2);
      sp.position.set(x, 22, z);
      sp.target.position.set(x * 0.85, 0, z * 0.6);
      this.courtSpots.push(sp);
      this.root.add(sp, sp.target);
    }

    scene.add(this.root);
    this.setScoreboard({ homeAbbr: this.home.abbr, awayAbbr: this.away.abbr, homeScore: 0, awayScore: 0, period: 'Q1', clock: '2:00' });
  }

  private mat<T extends THREE.Material>(m: T): T { this.materials.push(m); return m; }

  private rand() { this.seed = (this.seed * 9301 + 49297) % 233280; return this.seed / 233280; }

  // -------------------------------------------------------------------------------------------
  update(dt: number, time: number, excitement: number, camera: THREE.Camera): void {
    this.time = time;
    const d = Math.min(Math.max(dt, 0), 0.1);
    // excitement smoothing (rises faster than it falls)
    const target = Math.min(1, Math.max(0, excitement));
    const rate = target > this.exS ? 2.5 : 0.9;
    this.exS += (target - this.exS) * (1 - Math.exp(-d * rate));
    // eruptions
    if (this.boostT > 0) this.boostT -= d;
    if (this.sideT[0] > 0) this.sideT[0] -= d;
    if (this.sideT[1] > 0) this.sideT[1] -= d;
    const boost = this.boost * envelope(this.boostT);
    const ex = Math.max(this.exS, boost);
    const u = this.crowd.uniforms;
    u.uTime.value = time;
    u.uEx.value = ex;
    u.uSide.value.set(this.sideLvl[0] * envelope(this.sideT[0]), this.sideLvl[1] * envelope(this.sideT[1]));
    u.uSweep.value = Math.min(1, Math.max(0, (ex - 0.72) / 0.25));
    u.uLight.value = 0.9 + 0.15 * ex;

    // crowd heads follow what the camera is looking at
    camera.getWorldPosition(this._v);
    u.uCam.value.copy(this._v);
    const cx = this._v.x, cy = this._v.y, cz = this._v.z;
    camera.getWorldDirection(this._d);
    let fx = 0, fz = 0;
    if (this._d.y < -0.02) {
      const t = (1 - this._v.y) / this._d.y;
      fx = this._v.x + this._d.x * t; fz = this._v.z + this._d.z * t;
    } else { fx = this._v.x; fz = 0; }
    fx = Math.max(-COURT_HALF_L, Math.min(COURT_HALF_L, fx));
    fz = Math.max(-COURT_HALF_W, Math.min(COURT_HALF_W, fz));
    const fk = 1 - Math.exp(-d * 3);
    this.focus.x += (fx - this.focus.x) * fk;
    this.focus.z += (fz - this.focus.z) * fk;
    u.uFocus.value.copy(this.focus);

    // LED boards: scroll; switch to hype content when the place is rocking
    if (!this.hype && ex > 0.8) this.hype = true;
    else if (this.hype && ex < 0.65) this.hype = false;
    this.adTex.offset.x = (time * 0.03) % 1;
    this.adTex.offset.y = this.hype ? -0.5 : 0;
    const hf = ex > 0.85 ? (Math.floor(time * 1.6) & 1) : -1;
    if (hf !== this.hypeFrame) {
      this.hypeFrame = hf;
      this.screenMat.map = hf < 0 ? this.boardTex : this.hypeTex[hf];
    }

    // sporadic flashes scale with excitement
    if (this.rand() < d * (0.6 + ex * 9)) {
      this.crowd.randomHead(this.rand(), this._v);
      this.fx.add(this._v.x, this._v.y, this._v.z, time);
    }
    this.renderer.getDrawingBufferSize(this._size);
    const pc = camera as THREE.PerspectiveCamera;
    const scale = pc.isPerspectiveCamera ? this._size.y * pc.projectionMatrix.elements[5] * 0.5 : this._size.y * 0.02;
    this.fx.update(time, scale);

    this.hoops[0].update(d, time, cx, cy, cz);
    this.hoops[1].update(d, time, cx, cy, cz);
  }

  netImpulse(side: 1 | -1, strength: number): void {
    this.hoops[side > 0 ? 0 : 1].netImpulse(strength);
  }

  rimShake(side: 1 | -1, strength: number): void {
    this.hoops[side > 0 ? 0 : 1].shake(strength);
  }

  flashes(intensity: number): void {
    this.fx.burst(intensity, this.time, this.pickFlash, this._v);
    // photographers on the baselines fire too
    for (let i = 0; i < this.photogCams.length; i++) {
      if (this.rand() > 0.35 + intensity * 0.5) continue;
      const p = this.photogCams[i];
      const n = 1 + Math.floor(this.rand() * 3);
      for (let k = 0; k < n; k++) this.fx.add(p.x, p.y, p.z, this.time + this.rand() * 1.2);
    }
  }

  crowdJump(side: 1 | -1 | 0, intensity: number): void {
    const v = Math.min(1, Math.max(0, intensity));
    if (side === 0) {
      this.boost = Math.max(v, this.boostT > 0 ? this.boost : 0);
      this.boostT = 1.9;
    } else {
      const i = side > 0 ? 0 : 1;
      this.sideLvl[i] = Math.max(v, this.sideT[i] > 0 ? this.sideLvl[i] : 0);
      this.sideT[i] = 1.9;
    }
  }

  setShotClock(seconds: number | null): void {
    let key: number;
    if (seconds === null || !isFinite(seconds)) key = -1;
    else if (seconds >= 5) key = Math.min(99, Math.ceil(seconds - 1e-6));
    else key = 1000 + Math.max(0, Math.floor(seconds * 10));
    if (key === this.shotKey) return;
    this.shotKey = key;
    const txt = key === -1 ? '' : key >= 1000 ? ((key - 1000) / 10).toFixed(1) : String(key);
    paintShotClock(this.shotCanvas, txt);
    this.shotTex.needsUpdate = true;
  }

  setScoreboard(info: ScoreboardInfo): void {
    const b = this.board;
    if (!this.boardDirty && b.homeAbbr === info.homeAbbr && b.awayAbbr === info.awayAbbr && b.homeScore === info.homeScore &&
      b.awayScore === info.awayScore && b.period === info.period && b.clock === info.clock) return;
    b.homeAbbr = info.homeAbbr; b.awayAbbr = info.awayAbbr; b.homeScore = info.homeScore;
    b.awayScore = info.awayScore; b.period = info.period; b.clock = info.clock;
    this.boardDirty = false;
    paintScoreboard(this.boardCanvas, b, this.home, this.away);
    this.boardTex.needsUpdate = true;
  }

  setTeams(home: TeamDef, away: TeamDef): void {
    this.home = home; this.away = away;
    this.court.repaint(home, away);
    this.crowd.paint(home, away);
    paintSigns(this.signCanvas, home, away);
    this.crowd.signTex.needsUpdate = true;
    paintAds(this.adCanvas, home, away); this.adTex.needsUpdate = true;
    paintPad(this.padCanvas, home); this.padTex.needsUpdate = true;
    paintHype(this.hypeCanvas[0], home, 0); paintHype(this.hypeCanvas[1], home, 1);
    this.hypeTex[0].needsUpdate = true; this.hypeTex[1].needsUpdate = true;
    paintBanners(this.bannerCanvas, home); this.bannerTex.needsUpdate = true;
    this.padMat.color.setStyle(apronColors(home).apron);
    this.boardDirty = true;
    this.setScoreboard({ ...this.board, homeAbbr: home.abbr, awayAbbr: away.abbr });
  }

  /** Overall floor reflection strength (default 1). */
  setReflection(strength: number, resolutionScale = 0.5) {
    this.court.setReflectionStrength(strength);
    this.court.reflectionEnabled = strength > 0.001;
    this.court.reflectionScale = resolutionScale;
  }

  dispose(): void {
    this.scene.remove(this.root);
    if (this.envOwned && this.scene.environment === this.env.texture) this.scene.environment = null;
    this.env.dispose();
    this.court.dispose();
    this.crowd.dispose();
    this.fx.dispose();
    this.hoops[0].dispose(); this.hoops[1].dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of [this.adTex, this.padTex, this.shotTex, this.boardTex, this.bannerTex, ...this.hypeTex]) t.dispose();
    this.keyLight.shadow.map?.dispose();
    this.keyLight.dispose();
  }
}
