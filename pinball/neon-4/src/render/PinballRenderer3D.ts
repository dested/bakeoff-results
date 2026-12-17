import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { TableConfig, FlipperDef, BumperDef } from '../schema/tableSchema';
import type { PinballEngine, BallState } from '../engine/PinballEngine';
import type { GameEvent } from '../engine/events';
import type { CompiledRamp } from '../engine/geometry';
import { createArcadeEnvMap } from './envMap';
import {
  createPlayfieldAlbedoCanvas,
  updatePlayfieldEmissiveCanvas,
  createBackglassCanvas,
} from './playfieldArt';

export type CameraMode = 'dynamic' | 'classic' | 'action' | 'overhead';

const SCALE = 0.01;

interface SparkParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface BallVisual {
  group: THREE.Group;
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  trailHistory: Array<[number, number, number]>;
  lastX: number;
  lastY: number;
}

const MAX_SPARKS = 320;
const TRAIL_POINTS = 18;

export class PinballRenderer3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tableGroup: THREE.Group;
  private dynamicGroup: THREE.Group;

  private config!: TableConfig;
  private envMapCache: Map<string, THREE.Texture> = new Map();
  private emissiveCanvas!: HTMLCanvasElement;
  private emissiveCtx!: CanvasRenderingContext2D;
  private emissiveTexture!: THREE.CanvasTexture;

  // Dynamic mesh bindings
  private flipperMeshes: Map<string, { pivot: THREE.Group; auraMat: THREE.MeshBasicMaterial }> = new Map();
  private bumperMeshes: Map<
    string,
    { skirt: THREE.Mesh; capMat: THREE.MeshStandardMaterial; lanternMat: THREE.MeshStandardMaterial }
  > = new Map();
  private slingshotMeshes: Map<
    string,
    { rubberMat: THREE.MeshStandardMaterial; topMat: THREE.MeshStandardMaterial; rubberMesh: THREE.Mesh }
  > = new Map();
  private targetMeshes: Map<string, { blade: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseY: number }> =
    new Map();
  private spinnerMeshes: Map<string, { blade: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = new Map();
  private saucerMeshes: Map<string, { ring: THREE.Mesh; ringMat: THREE.MeshBasicMaterial }> = new Map();
  private rampMeshes: Map<
    string,
    { railMat: THREE.MeshStandardMaterial; chaseOrb: THREE.Mesh; compiled: CompiledRamp }
  > = new Map();
  private cabinetTrimMats: THREE.MeshStandardMaterial[] = [];
  private plungerSpringMesh: THREE.Mesh | null = null;
  private plungerRodMesh: THREE.Mesh | null = null;

  // Ball pool
  private ballVisuals: Map<number, BallVisual> = new Map();
  private ballGeo!: THREE.SphereGeometry;
  private ballMat!: THREE.MeshStandardMaterial;
  private shadowGeo!: THREE.PlaneGeometry;
  private shadowTex!: THREE.CanvasTexture;

  // Dynamic lighting
  private giLights: THREE.Light[] = [];
  private hitLights: Array<{ light: THREE.PointLight; life: number }> = [];
  private ballGlowLight!: THREE.PointLight;
  private nextHitLightIdx = 0;

  // VFX: Sparks & Shockwaves
  private sparks: SparkParticle[] = [];
  private sparkGeo!: THREE.BufferGeometry;
  private sparkPosAttr!: THREE.BufferAttribute;
  private sparkColAttr!: THREE.BufferAttribute;
  private sparkPoints!: THREE.Points;
  private shockwaves: ShockwaveRing[] = [];

  // Camera state
  public cameraMode: CameraMode = 'dynamic';
  private camLookTarget = new THREE.Vector3(0, 0, 0.35);
  private camCurrentPos = new THREE.Vector3(0, 10.6, 10.4);
  private camPulseZoom = 0;
  private cameraShake = 0;
  private clockSec = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement, initialConfig: TableConfig) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04060d');
    this.scene.fog = new THREE.FogExp2('#04060d', 0.022);

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.28, 0.92);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.tableGroup = new THREE.Group();
    this.scene.add(this.tableGroup);
    this.dynamicGroup = new THREE.Group();
    this.tableGroup.add(this.dynamicGroup);

    this.initSharedAssets();
    this.setupLights();
    this.setupArcadeRoom();
    this.buildTable(initialConfig);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  private initSharedAssets(): void {
    this.ballGeo = new THREE.SphereGeometry(0.135, 28, 20);
    this.ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 1.0,
      roughness: 0.035,
      envMapIntensity: 2.35,
    });

    // Soft radial contact shadow texture
    const sc = document.createElement('canvas');
    sc.width = 64;
    sc.height = 64;
    const sctx = sc.getContext('2d')!;
    const g = sctx.createRadialGradient(32, 32, 3, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.72)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 64, 64);
    this.shadowTex = new THREE.CanvasTexture(sc);
    this.shadowGeo = new THREE.PlaneGeometry(0.38, 0.38);

    // Pooled sparks system
    const positions = new Float32Array(MAX_SPARKS * 3);
    const colors = new Float32Array(MAX_SPARKS * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkPosAttr = new THREE.BufferAttribute(positions, 3);
    this.sparkColAttr = new THREE.BufferAttribute(colors, 3);
    this.sparkGeo.setAttribute('position', this.sparkPosAttr);
    this.sparkGeo.setAttribute('color', this.sparkColAttr);

    const sparkMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.tableGroup.add(this.sparkPoints);
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xcce4ff, 0x161229, 0.65);
    this.scene.add(hemi);
    this.giLights.push(hemi);

    const key = new THREE.DirectionalLight(0xfff5e8, 1.35);
    key.position.set(2.5, 11.5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 25;
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0005;
    this.scene.add(key);
    this.giLights.push(key);

    const rim = new THREE.DirectionalLight(0x6ad4ff, 0.55);
    rim.position.set(-5, 6, -7);
    this.scene.add(rim);
    this.giLights.push(rim);

    // 5 dynamic hit point lights inside table space
    for (let i = 0; i < 5; i++) {
      const pt = new THREE.PointLight(0x00f0ff, 0, 3.6, 1.7);
      pt.position.set(0, 0.45, 0);
      this.tableGroup.add(pt);
      this.hitLights.push({ light: pt, life: 0 });
    }

    // Dynamic moving light tracking lead ball during high-speed / Multiball action!
    this.ballGlowLight = new THREE.PointLight(0x00f0ff, 0, 2.8, 1.8);
    this.ballGlowLight.position.set(0, 0.35, 0);
    this.tableGroup.add(this.ballGlowLight);
  }

  private setupArcadeRoom(): void {
    // Dark atmospheric reflective arcade floor beneath cabinet
    const floorGeo = new THREE.PlaneGeometry(46, 46);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x050812,
      roughness: 0.42,
      metalness: 0.35,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.6;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  private toTableXZ(x: number, y: number): [number, number] {
    const W = this.config.dimensions.width;
    const H = this.config.dimensions.height;
    return [(x - W * 0.5) * SCALE, (y - H * 0.5) * SCALE];
  }

  private getRailMaterial(metal: TableConfig['theme']['railMetal']): THREE.MeshStandardMaterial {
    if (metal === 'brass') {
      return new THREE.MeshStandardMaterial({
        color: 0xcfa246,
        metalness: 0.88,
        roughness: 0.28,
        envMapIntensity: 1.05,
      });
    }
    if (metal === 'obsidian') {
      return new THREE.MeshStandardMaterial({
        color: 0x242c44,
        metalness: 0.84,
        roughness: 0.24,
        envMapIntensity: 1.1,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: 0x9fb3cc,
      metalness: 0.9,
      roughness: 0.24,
      envMapIntensity: 1.0,
    });
  }

  public buildTable(config: TableConfig): void {
    this.config = config;

    // Clear previous dynamic table meshes cleanly
    this.clearDynamicGroup();
    this.clearBalls();
    this.clearShockwaves();

    // Cache environment reflections per theme palette for instant table switching
    const envKey = `${config.theme.primaryGlow}|${config.theme.secondaryGlow}|${config.theme.tertiaryGlow}`;
    let envTex = this.envMapCache.get(envKey);
    if (!envTex) {
      envTex = createArcadeEnvMap(this.renderer, config.theme);
      this.envMapCache.set(envKey, envTex);
    }
    this.scene.environment = envTex;

    // Update ball size for config
    const r = config.dimensions.ballRadius * SCALE;
    this.ballGeo.dispose();
    this.ballGeo = new THREE.SphereGeometry(r, 28, 20);

    // Apply physical pinball playfield tilt!
    this.tableGroup.rotation.set((config.dimensions.slopeDeg * Math.PI) / 180, 0, 0);

    const W = config.dimensions.width * SCALE;
    const H = config.dimensions.height * SCALE;
    const { theme } = config;
    const railMat = this.getRailMaterial(theme.railMetal);

    // 1. Playfield Slab with Procedural 2x Illustrated Albedo + Live Emissive Insert Map
    const albedoCanvas = createPlayfieldAlbedoCanvas(config);
    const albedoTex = new THREE.CanvasTexture(albedoCanvas);
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    if (this.emissiveTexture) this.emissiveTexture.dispose();
    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = config.dimensions.width;
    this.emissiveCanvas.height = config.dimensions.height;
    this.emissiveCtx = this.emissiveCanvas.getContext('2d')!;
    this.emissiveTexture = new THREE.CanvasTexture(this.emissiveCanvas);
    this.emissiveTexture.colorSpace = THREE.SRGBColorSpace;

    const pfMat = new THREE.MeshPhysicalMaterial({
      map: albedoTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.emissiveTexture,
      emissiveIntensity: 1.35,
      roughness: 0.24,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.35,
    });

    const pfGeo = new THREE.BoxGeometry(W, 0.24, H);
    const pfMesh = new THREE.Mesh(pfGeo, pfMat);
    pfMesh.position.set(0, -0.12, 0);
    pfMesh.receiveShadow = true;
    this.dynamicGroup.add(pfMesh);

    // 2. Sculpted Cabinet Frame, Brushed Side Rails, Lockdown Bar & Glowing Inner Neon Trim
    const cabMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.cabinetColor),
      roughness: 0.42,
      metalness: 0.25,
    });
    const wallH = 1.05;
    const wallT = 0.24;

    const leftCab = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, H + 0.4), cabMat);
    leftCab.position.set(-W * 0.5 - wallT * 0.5, 0.26, 0);
    this.dynamicGroup.add(leftCab);

    const rightCab = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, H + 0.4), cabMat);
    rightCab.position.set(W * 0.5 + wallT * 0.5, 0.26, 0);
    this.dynamicGroup.add(rightCab);

    const backCab = new THREE.Mesh(new THREE.BoxGeometry(W + wallT * 2, wallH + 0.2, 0.28), cabMat);
    backCab.position.set(0, 0.34, -H * 0.5 - 0.12);
    this.dynamicGroup.add(backCab);

    // Polished metallic side rails & front lockdown bar
    const railH = 0.08;
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, railH, H + 0.36), railMat);
    leftRail.position.set(-W * 0.5 - 0.12, 0.82, 0.02);
    this.dynamicGroup.add(leftRail);

    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, railH, H + 0.36), railMat);
    rightRail.position.set(W * 0.5 + 0.12, 0.82, 0.02);
    this.dynamicGroup.add(rightRail);

    const lockBarMat = new THREE.MeshStandardMaterial({
      color: theme.railMetal === 'brass' ? 0x8f6b24 : 0x252d42,
      metalness: 0.78,
      roughness: 0.34,
      envMapIntensity: 0.65,
    });
    const lockBar = new THREE.Mesh(new THREE.BoxGeometry(W + 0.54, 0.22, 0.42), lockBarMat);
    lockBar.position.set(0, 0.68, H * 0.5 + 0.18);
    this.dynamicGroup.add(lockBar);

    const frontCabinetBody = new THREE.Mesh(new THREE.BoxGeometry(W + 0.48, 1.35, 0.38), cabMat);
    frontCabinetBody.position.set(0, -0.05, H * 0.5 + 0.18);
    this.dynamicGroup.add(frontCabinetBody);

    // Glowing inner neon strips along left & right cabinet walls
    this.cabinetTrimMats = [];
    const leftTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.primaryGlow),
      emissive: new THREE.Color(theme.primaryGlow),
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const rightTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.secondaryGlow),
      emissive: new THREE.Color(theme.secondaryGlow),
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    this.cabinetTrimMats.push(leftTrimMat, rightTrimMat);

    const trimGeo = new THREE.BoxGeometry(0.032, 0.048, H - 0.5);
    const lTrim = new THREE.Mesh(trimGeo, leftTrimMat);
    lTrim.position.set(-W * 0.5 + 0.02, 0.55, 0);
    this.dynamicGroup.add(lTrim);

    const rTrim = new THREE.Mesh(trimGeo, rightTrimMat);
    rTrim.position.set(W * 0.5 - 0.02, 0.55, 0);
    this.dynamicGroup.add(rTrim);

    // Symmetric under-cabinet neon glow spill lights onto the arcade floor
    const underLightL = new THREE.PointLight(new THREE.Color(theme.primaryGlow), 4.5, 16, 1.4);
    underLightL.position.set(-4.2, -1.2, 0.2);
    this.dynamicGroup.add(underLightL);
    const underLightR = new THREE.PointLight(new THREE.Color(theme.secondaryGlow), 4.5, 16, 1.4);
    underLightR.position.set(4.2, -1.2, 0.2);
    this.dynamicGroup.add(underLightR);

    // 3. 3D Illuminated Backbox Marquee rising behind the upper arch!
    const backglassCanvas = createBackglassCanvas(config);
    const backglassTex = new THREE.CanvasTexture(backglassCanvas);
    backglassTex.colorSpace = THREE.SRGBColorSpace;
    const backboxGroup = new THREE.Group();
    backboxGroup.position.set(0, 1.52, -H * 0.5 - 0.3);
    backboxGroup.rotation.x = -0.14;

    const backboxCase = new THREE.Mesh(new THREE.BoxGeometry(W + 0.55, 2.2, 0.52), cabMat);
    backboxGroup.add(backboxCase);

    const backglassMat = new THREE.MeshStandardMaterial({
      map: backglassTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: backglassTex,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const backglassMesh = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, 1.88), backglassMat);
    backglassMesh.position.set(0, 0.02, 0.27);
    backboxGroup.add(backglassMesh);
    this.dynamicGroup.add(backboxGroup);

    // 4. Outer Arch & Shooter Divider Walls
    this.buildOuterArchVisuals(railMat);

    // 5. Interior Walls from JSON
    for (const wall of config.walls) {
      this.buildWallMesh(wall.points, wall.radius, wall.height, wall.material, wall.color, railMat, wall.closed);
    }

    // 6. Posts from JSON
    this.buildPosts(railMat);

    // 7. 3D Flippers from JSON
    for (const f of config.flippers) {
      this.buildFlipper(f, railMat);
    }

    // 8. 3D Pop Bumpers from JSON
    for (const b of config.bumpers) {
      this.buildBumper(b, railMat);
    }

    // 9. 3D Slingshots from JSON
    this.buildSlingshots(railMat);

    // 10. 3D Targets (Drop & Standup) from JSON
    this.buildTargets();

    // 11. 3D Spinners from JSON
    this.buildSpinners(railMat);

    // 12. 3D Saucers / Scoops from JSON
    this.buildSaucers(railMat);

    // 13. 3D Elevated Translucent Ramps from JSON
    this.buildRamps(railMat);

    // 14. 3D Helical Plunger Spring & Shooter Rod
    this.buildPlunger(railMat);
  }

  private buildOuterArchVisuals(railMat: THREE.MeshStandardMaterial): void {
    const W = this.config.dimensions.width;
    const leftX = 11;
    const rightX = W - 11;
    const archCenterX = (leftX + rightX) * 0.5;
    const archRx = (rightX - leftX) * 0.5;
    const archTopY = 16;
    const archBaseY = 216;
    const archRy = archBaseY - archTopY;

    const archPts: Array<[number, number]> = [];
    for (let i = 0; i <= 36; i++) {
      const a = Math.PI * (1 - i / 36);
      archPts.push([archCenterX + archRx * Math.cos(a), archBaseY - archRy * Math.sin(a)]);
    }
    this.buildWallMesh(archPts, 5, 36, 'metal', this.config.theme.primaryGlow, railMat, false);

    // Shooter divider wall
    const sx = this.config.dimensions.shooterWallX;
    this.buildWallMesh(
      [
        [sx, this.config.dimensions.height - 24],
        [sx, this.config.plunger.laneTopY],
      ],
      4.5,
      30,
      'metal',
      this.config.theme.primaryGlow,
      railMat,
      false,
    );

    // One-way wire gate visual at top of shooter lane
    const [gx1, gz1] = this.toTableXZ(this.config.plunger.gateBottom[0], this.config.plunger.gateBottom[1]);
    const [gx2, gz2] = this.toTableXZ(this.config.plunger.gateTop[0], this.config.plunger.gateTop[1]);
    const gCurve = new THREE.LineCurve3(new THREE.Vector3(gx1, 0.24, gz1), new THREE.Vector3(gx2, 0.24, gz2));
    const gateMesh = new THREE.Mesh(new THREE.TubeGeometry(gCurve, 4, 0.022, 8, false), railMat);
    this.dynamicGroup.add(gateMesh);
  }

  private buildWallMesh(
    points: Array<[number, number]>,
    radius: number,
    height: number,
    materialType: string,
    colorHex: string | undefined,
    railMat: THREE.MeshStandardMaterial,
    closed?: boolean,
  ): void {
    const pts = closed ? [...points, points[0]] : points;
    const h = height * SCALE;
    const r = Math.max(2.5, radius) * SCALE;

    let wallMat: THREE.Material;
    if (materialType === 'neon') {
      const c = new THREE.Color(colorHex ?? this.config.theme.primaryGlow);
      wallMat = new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 0.82,
        roughness: 0.26,
        metalness: 0.2,
      });
    } else if (materialType === 'acrylic') {
      const c = new THREE.Color(colorHex ?? this.config.theme.primaryGlow);
      wallMat = new THREE.MeshPhysicalMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.78,
        roughness: 0.12,
        metalness: 0.1,
      });
    } else if (materialType === 'wood') {
      wallMat = new THREE.MeshStandardMaterial({
        color: 0x4a2f1d,
        roughness: 0.55,
        metalness: 0.12,
      });
    } else {
      wallMat = railMat;
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = this.toTableXZ(pts[i][0], pts[i][1]);
      const [bx, bz] = this.toTableXZ(pts[i + 1][0], pts[i + 1][1]);
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;

      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, r * 2), wallMat);
      segMesh.position.set((ax + bx) * 0.5, h * 0.5, (az + bz) * 0.5);
      segMesh.rotation.y = -Math.atan2(dz, dx);
      segMesh.castShadow = true;
      segMesh.receiveShadow = true;
      this.dynamicGroup.add(segMesh);

      // Rounded post cap at each vertex
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), wallMat);
      cap.position.set(ax, h * 0.5, az);
      this.dynamicGroup.add(cap);
    }
    // End vertex cap
    const [lx, lz] = this.toTableXZ(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), wallMat);
    endCap.position.set(lx, h * 0.5, lz);
    this.dynamicGroup.add(endCap);

    // Chrome top accent wire along neon/acrylic walls
    if (materialType === 'neon' || materialType === 'acrylic') {
      const curvePts = pts.map(([px, py]) => {
        const [tx, tz] = this.toTableXZ(px, py);
        return new THREE.Vector3(tx, h + 0.015, tz);
      });
      if (curvePts.length >= 2) {
        const path = new THREE.CurvePath<THREE.Vector3>();
        for (let i = 0; i < curvePts.length - 1; i++) {
          path.add(new THREE.LineCurve3(curvePts[i], curvePts[i + 1]));
        }
        const topWire = new THREE.Mesh(new THREE.TubeGeometry(path, curvePts.length * 4, 0.018, 6, false), railMat);
        this.dynamicGroup.add(topWire);
      }
    }
  }

  private buildPosts(railMat: THREE.MeshStandardMaterial): void {
    for (const post of this.config.posts) {
      const [px, pz] = this.toTableXZ(post.x, post.y);
      const r = post.radius * SCALE;
      const color = new THREE.Color(post.color ?? this.config.theme.primaryGlow);

      const group = new THREE.Group();
      group.position.set(px, 0, pz);

      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.05, 0.22, 16),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: post.lightColor ? 0.9 : 0.2,
          roughness: 0.45,
        }),
      );
      sleeve.position.y = 0.11;
      sleeve.castShadow = true;
      group.add(sleeve);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.05, 16), railMat);
      cap.position.y = 0.24;
      group.add(cap);

      this.dynamicGroup.add(group);
    }
  }

  private buildFlipper(def: FlipperDef, railMat: THREE.MeshStandardMaterial): void {
    const [fx, fz] = this.toTableXZ(def.x, def.y);
    const L = def.length * SCALE;
    const r0 = def.baseRadius * SCALE;
    const r1 = def.tipRadius * SCALE;

    const pivot = new THREE.Group();
    pivot.position.set(fx, 0.02, fz);

    // Tapered rounded pinball bat shape in local XY -> rotated flat onto XZ!
    const makeBatShape = (rBase: number, rTip: number): THREE.Shape => {
      const sinAlpha = Math.max(-0.99, Math.min(0.99, (rBase - rTip) / L));
      const alpha = Math.asin(sinAlpha);
      const shape = new THREE.Shape();
      shape.absarc(0, 0, rBase, Math.PI / 2 - alpha, Math.PI * 1.5 + alpha, false);
      shape.absarc(L, 0, rTip, -Math.PI / 2 + alpha, Math.PI / 2 - alpha, false);
      shape.closePath();
      return shape;
    };

    // Outer colored rubber ring
    const rubberShape = makeBatShape(r0, r1);
    const rubberGeo = new THREE.ExtrudeGeometry(rubberShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    rubberGeo.rotateX(Math.PI / 2); // Maps shape +Y to +Z, matching engine screen coords!
    const rubberColor = new THREE.Color(def.rubberColor ?? this.config.theme.primaryGlow);
    const rubberMat = new THREE.MeshStandardMaterial({
      color: rubberColor,
      emissive: rubberColor,
      emissiveIntensity: 0.58,
      roughness: 0.42,
      metalness: 0.1,
    });
    const rubberMesh = new THREE.Mesh(rubberGeo, rubberMat);
    rubberMesh.position.y = 0.21;
    rubberMesh.castShadow = true;
    pivot.add(rubberMesh);

    // Inner bright bat body
    const coreShape = makeBatShape(r0 * 0.76, r1 * 0.72);
    const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
      depth: 0.21,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    coreGeo.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#182138'),
      roughness: 0.25,
      metalness: 0.55,
      envMapIntensity: 1.1,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = 0.245;
    coreMesh.castShadow = true;
    pivot.add(coreMesh);

    // Chrome pivot bolt
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.35, r0 * 0.35, 0.05, 16), railMat);
    bolt.position.y = 0.26;
    pivot.add(bolt);

    // Dynamic under-glow swing aura
    const auraMat = new THREE.MeshBasicMaterial({
      color: rubberColor,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auraMesh = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.15, r0 * 2.8), auraMat);
    auraMesh.rotation.x = -Math.PI / 2;
    auraMesh.position.set(L * 0.5, 0.015, 0);
    pivot.add(auraMesh);

    this.dynamicGroup.add(pivot);
    this.flipperMeshes.set(def.id, { pivot, auraMat });
  }

  private createBumperCapTexture(def: BumperDef): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const cx = 128;
    const cy = 128;

    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, def.color);
    grad.addColorStop(0.82, def.accentColor ?? '#111827');
    grad.addColorStop(1, '#090d16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Starburst ring
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 94, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = def.color;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (def.label) {
      ctx.fillStyle = '#090d16';
      ctx.font = '900 44px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.label, cx, cy + 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildBumper(def: BumperDef, railMat: THREE.MeshStandardMaterial): void {
    const [bx, bz] = this.toTableXZ(def.x, def.y);
    const r = def.radius * SCALE;
    const color = new THREE.Color(def.color);

    const group = new THREE.Group();
    group.position.set(bx, 0, bz);

    // Chrome mounting base wafer
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.16, 0.04, 24), railMat);
    base.position.y = 0.02;
    group.add(base);

    // Animated mechanical kicker ring skirt
    const skirt = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.96, 0.038, 12, 24),
      railMat,
    );
    skirt.rotation.x = Math.PI / 2;
    skirt.position.y = 0.12;
    group.add(skirt);

    // Translucent glowing acrylic lantern body
    const lanternMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.1,
      roughness: 0.18,
      metalness: 0.1,
    });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.72, 0.24, 24), lanternMat);
    lantern.position.y = 0.16;
    lantern.castShadow = true;
    group.add(lantern);

    // Painted sculpted dome cap
    const capTex = this.createBumperCapTexture(def);
    const capMat = new THREE.MeshStandardMaterial({
      map: capTex,
      emissive: color,
      emissiveMap: capTex,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.18,
    });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 1.04, 0.1, 24), capMat);
    cap.position.y = 0.31;
    cap.castShadow = true;
    group.add(cap);

    this.dynamicGroup.add(group);
    this.bumperMeshes.set(def.id, { skirt, capMat, lanternMat });
  }

  private buildSlingshots(railMat: THREE.MeshStandardMaterial): void {
    for (const s of this.config.slingshots) {
      const ptsXZ = s.points.map(([x, y]) => this.toTableXZ(x, y));
      const color = new THREE.Color(s.color);
      const accent = new THREE.Color(s.accentColor ?? this.config.theme.secondaryGlow);

      // 3 corner metallic posts
      for (const [px, pz] of ptsXZ) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.32, 12), railMat);
        post.position.set(px, 0.16, pz);
        post.castShadow = true;
        this.dynamicGroup.add(post);
      }

      // Glowing rubber triangle perimeter loop
      const curvePath = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i < 3; i++) {
        const a = ptsXZ[i];
        const b = ptsXZ[(i + 1) % 3];
        curvePath.add(new THREE.LineCurve3(new THREE.Vector3(a[0], 0.13, a[1]), new THREE.Vector3(b[0], 0.13, b[1])));
      }
      const rubberMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.85,
        roughness: 0.4,
      });
      const rubberMesh = new THREE.Mesh(new THREE.TubeGeometry(curvePath, 24, 0.042, 8, true), rubberMat);
      this.dynamicGroup.add(rubberMesh);

      // Elevated beveled translucent slingshot top shield!
      const shape = new THREE.Shape();
      shape.moveTo(ptsXZ[0][0], ptsXZ[0][1]);
      shape.lineTo(ptsXZ[1][0], ptsXZ[1][1]);
      shape.lineTo(ptsXZ[2][0], ptsXZ[2][1]);
      shape.closePath();

      const topGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.025,
        bevelSegments: 2,
      });
      topGeo.rotateX(Math.PI / 2);

      const topMat = new THREE.MeshPhysicalMaterial({
        color: accent,
        emissive: color,
        emissiveIntensity: 0.26,
        transparent: true,
        opacity: 0.86,
        roughness: 0.18,
        metalness: 0.22,
      });
      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.position.y = 0.33;
      topMesh.castShadow = true;
      this.dynamicGroup.add(topMesh);

      this.slingshotMeshes.set(s.id, { rubberMat, topMat, rubberMesh });
    }
  }

  private buildTargets(): void {
    for (const t of this.config.targets) {
      const [tx, tz] = this.toTableXZ(t.x, t.y);
      const w = t.width * SCALE;
      const thick = Math.max(5, t.thickness) * SCALE;
      const h = t.kind === 'drop' ? 0.28 : 0.26;
      const color = new THREE.Color(t.color);

      // Recessed dark slot plate on playfield
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.04, 0.02, thick + 0.04),
        new THREE.MeshStandardMaterial({ color: 0x070a14, roughness: 0.6 }),
      );
      slot.position.set(tx, 0.01, tz);
      slot.rotation.y = -(t.angleDeg * Math.PI) / 180;
      this.dynamicGroup.add(slot);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.18,
      });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), mat);
      blade.position.set(tx, h * 0.5, tz);
      blade.rotation.y = -(t.angleDeg * Math.PI) / 180;
      blade.castShadow = true;
      this.dynamicGroup.add(blade);

      this.targetMeshes.set(t.id, { blade, mat, baseY: h * 0.5 });
    }
  }

  private buildSpinners(railMat: THREE.MeshStandardMaterial): void {
    for (const sp of this.config.spinners) {
      const [sx, sz] = this.toTableXZ(sp.x, sp.y);
      const w = sp.width * SCALE;
      const color = new THREE.Color(sp.color);

      const holder = new THREE.Group();
      holder.position.set(sx, 0, sz);
      holder.rotation.y = -(sp.angleDeg * Math.PI) / 180;

      // Overhead metal wire arch frame
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), railMat);
      postL.position.set(-w * 0.5, 0.17, 0);
      holder.add(postL);
      const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), railMat);
      postR.position.set(w * 0.5, 0.17, 0);
      holder.add(postR);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, w, 8), railMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.32, 0);
      holder.add(bar);

      // Rotating metallic spinner flag plate
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.75,
        metalness: 0.72,
        roughness: 0.18,
      });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.24, 0.025), mat);
      blade.position.set(0, 0.24, 0);
      holder.add(blade);

      this.dynamicGroup.add(holder);
      this.spinnerMeshes.set(sp.id, { blade, mat });
    }
  }

  private buildSaucers(railMat: THREE.MeshStandardMaterial): void {
    for (const sc of this.config.saucers) {
      const [sx, sz] = this.toTableXZ(sc.x, sc.y);
      const r = sc.radius * SCALE;
      const color = new THREE.Color(sc.color);

      // Machined chrome rim around recessed well
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.06, 0.032, 10, 24), railMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sx, 0.04, sz);
      this.dynamicGroup.add(rim);

      // Rotating glowing energy vortex ring
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.55, r * 1.25, 6), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, 0.025, sz);
      this.dynamicGroup.add(ring);

      this.saucerMeshes.set(sc.id, { ring, ringMat });
    }
  }

  private buildRamps(railMat: THREE.MeshStandardMaterial): void {
    // Compile splines directly via same geometry math so visual == exact physics!
    for (const rampDef of this.config.ramps) {
      const compiled = this.compileRampForVisuals(rampDef);
      const samples = compiled.samples;
      const color = new THREE.Color(rampDef.color);
      const railCol = new THREE.Color(rampDef.railColor ?? rampDef.color);

      // 1. Smoked translucent curved acrylic floor ribbon
      const positions: number[] = [];
      const indices: number[] = [];
      const leftRailPts: THREE.Vector3[] = [];
      const rightRailPts: THREE.Vector3[] = [];

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const hw = s.halfWidth;
        const [lx, lz] = this.toTableXZ(s.x - s.nx * hw, s.y - s.ny * hw);
        const [rx, rz] = this.toTableXZ(s.x + s.nx * hw, s.y + s.ny * hw);
        const y = s.z * SCALE + 0.02;

        positions.push(lx, y, lz, rx, y, rz);
        leftRailPts.push(new THREE.Vector3(lx, y + 0.11, lz));
        rightRailPts.push(new THREE.Vector3(rx, y + 0.11, rz));

        if (i < samples.length - 1) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2);
          indices.push(base + 1, base + 3, base + 2);
        }
      }

      const floorGeo = new THREE.BufferGeometry();
      floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      floorGeo.setIndex(indices);
      floorGeo.computeVertexNormals();

      const floorMat = new THREE.MeshPhysicalMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.14,
        transparent: true,
        opacity: 0.26,
        roughness: 0.14,
        metalness: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      this.dynamicGroup.add(floorMesh);

      // 2. Dual glowing curved neon rails along left & right edges!
      const railMatGlow = new THREE.MeshStandardMaterial({
        color: railCol,
        emissive: color,
        emissiveIntensity: 0.85,
        roughness: 0.24,
        metalness: 0.25,
      });

      const leftCurve = new THREE.CatmullRomCurve3(leftRailPts);
      const rightCurve = new THREE.CatmullRomCurve3(rightRailPts);
      const leftTube = new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 80, 0.032, 8, false), railMatGlow);
      const rightTube = new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 80, 0.032, 8, false), railMatGlow);
      this.dynamicGroup.add(leftTube, rightTube);

      // Lower secondary structural wire rail for authentic pinball wireform craftsmanship!
      const leftWirePts = leftRailPts.map((p) => new THREE.Vector3(p.x, Math.max(0.03, p.y - 0.08), p.z));
      const rightWirePts = rightRailPts.map((p) => new THREE.Vector3(p.x, Math.max(0.03, p.y - 0.08), p.z));
      const lWire = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftWirePts), 64, 0.016, 6, false),
        railMat,
      );
      const rWire = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightWirePts), 64, 0.016, 6, false),
        railMat,
      );
      this.dynamicGroup.add(lWire, rWire);

      // 3. Structural chrome stanchion pillars supporting elevated sections down to playfield
      const pillarStride = Math.max(12, Math.floor(samples.length / 7));
      for (let i = pillarStride; i < samples.length - pillarStride; i += pillarStride) {
        const s = samples[i];
        if (s.z < 12) continue;
        const h = s.z * SCALE;
        const [lx, lz] = this.toTableXZ(s.x - s.nx * (s.halfWidth + 2), s.y - s.ny * (s.halfWidth + 2));
        const [rx, rz] = this.toTableXZ(s.x + s.nx * (s.halfWidth + 2), s.y + s.ny * (s.halfWidth + 2));

        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, h, 8), railMat);
        pL.position.set(lx, h * 0.5, lz);
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, h, 8), railMat);
        pR.position.set(rx, h * 0.5, rz);
        this.dynamicGroup.add(pL, pR);
      }

      // 4. Glowing ramp entrance arch sign!
      const start = samples[0];
      const [eLx, eLz] = this.toTableXZ(start.x - start.nx * start.halfWidth, start.y - start.ny * start.halfWidth);
      const [eRx, eRz] = this.toTableXZ(start.x + start.nx * start.halfWidth, start.y + start.ny * start.halfWidth);
      const archCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(eLx, 0.04, eLz),
        new THREE.Vector3((eLx + eRx) * 0.5, 0.55, (eLz + eRz) * 0.5),
        new THREE.Vector3(eRx, 0.04, eRz),
      );
      const entranceArch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 16, 0.028, 8, false), railMatGlow);
      this.dynamicGroup.add(entranceArch);

      // 5. Chase orb that streaks along the ramp when a ball climbs!
      const chaseOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
      );
      chaseOrb.visible = false;
      this.dynamicGroup.add(chaseOrb);

      this.rampMeshes.set(rampDef.id, { railMat: railMatGlow, chaseOrb, compiled });
    }
  }

  private compileRampForVisuals(rampDef: TableConfig['ramps'][number]): CompiledRamp {
    // Reuse exact same Catmull-Rom math as engine/geometry.ts
    const pts = rampDef.points;
    const raw: Array<{ x: number; y: number; z: number; halfWidth: number }> = [];
    const subPerSeg = 16;
    const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        0.5 *
        (2 * p1 +
          (-p0 + p2) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
          (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
      );
    };
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const w1 = (p1.width ?? rampDef.defaultWidth) * 0.5;
      const w2 = (p2.width ?? rampDef.defaultWidth) * 0.5;
      for (let j = 0; j < subPerSeg; j++) {
        const t = j / subPerSeg;
        raw.push({
          x: cr(p0.x, p1.x, p2.x, p3.x, t),
          y: cr(p0.y, p1.y, p2.y, p3.y, t),
          z: Math.max(0, cr(p0.z, p1.z, p2.z, p3.z, t)),
          halfWidth: w1 + (w2 - w1) * t,
        });
      }
    }
    const last = pts[pts.length - 1];
    raw.push({ x: last.x, y: last.y, z: Math.max(0, last.z), halfWidth: (last.width ?? rampDef.defaultWidth) * 0.5 });

    const samples = [];
    let s = 0;
    for (let i = 0; i < raw.length; i++) {
      if (i > 0) {
        s += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y, raw[i].z - raw[i - 1].z);
      }
      const prev = raw[Math.max(0, i - 1)];
      const next = raw[Math.min(raw.length - 1, i + 1)];
      const dtx = next.x - prev.x;
      const dty = next.y - prev.y;
      const dtz = next.z - prev.z;
      const l3 = Math.hypot(dtx, dty, dtz) || 1;
      const l2 = Math.hypot(dtx, dty) || 1;
      samples.push({
        s,
        x: raw[i].x,
        y: raw[i].y,
        z: raw[i].z,
        tx: dtx / l3,
        ty: dty / l3,
        tz: dtz / l3,
        nx: -dty / l2,
        ny: dtx / l2,
        halfWidth: raw[i].halfWidth,
      });
    }
    return {
      def: rampDef,
      samples,
      totalLength: s,
      entryX: samples[0].x,
      entryY: samples[0].y,
      entryTx: samples[0].tx,
      entryTy: samples[0].ty,
      entryHalfWidth: samples[0].halfWidth,
    };
  }

  private buildPlunger(railMat: THREE.MeshStandardMaterial): void {
    const [px, pz] = this.toTableXZ(this.config.plunger.x, this.config.plunger.restY);

    // 3D Helical metal spring
    const coilPts: THREE.Vector3[] = [];
    const turns = 7;
    const len = 0.65;
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      const angle = t * turns * Math.PI * 2;
      coilPts.push(new THREE.Vector3(Math.cos(angle) * 0.08, Math.sin(angle) * 0.08, t * len));
    }
    const springCurve = new THREE.CatmullRomCurve3(coilPts);
    this.plungerSpringMesh = new THREE.Mesh(
      new THREE.TubeGeometry(springCurve, 72, 0.016, 6, false),
      railMat,
    );
    this.plungerSpringMesh.position.set(px, 0.14, pz + 0.05);
    this.dynamicGroup.add(this.plungerSpringMesh);

    // Chrome plunger tip + rod protruding out front cabinet
    const rodGroup = new THREE.Group();
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(this.config.theme.tertiaryGlow),
        emissive: new THREE.Color(this.config.theme.tertiaryGlow),
        emissiveIntensity: 0.6,
        roughness: 0.3,
      }),
    );
    tip.rotation.x = Math.PI / 2;
    rodGroup.add(tip);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.35, 10), railMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.68;
    rodGroup.add(shaft);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), railMat);
    knob.position.z = 1.38;
    rodGroup.add(knob);

    rodGroup.position.set(px, 0.14, pz + 0.03);
    this.dynamicGroup.add(rodGroup);
    this.plungerRodMesh = rodGroup as unknown as THREE.Mesh;
  }

  public syncAndRender(engine: PinballEngine, events: GameEvent[], dt: number): void {
    if (this.disposed) return;
    this.clockSec += dt;

    // 1. Spawn VFX from engine events
    for (const ev of events) {
      this.processEventVFX(ev);
    }

    // 2. Update live emissive insert lightmap
    updatePlayfieldEmissiveCanvas(this.emissiveCtx, engine, this.clockSec);
    this.emissiveTexture.needsUpdate = true;

    // 3. Sync Flippers
    for (const f of engine.flippers) {
      const vis = this.flipperMeshes.get(f.def.id);
      if (!vis) continue;
      // Engine angle is clockwise from +X in screen (+X right, +Y down == Three.js +Z)
      // Three.js rotation.y is counter-clockwise looking down +Y -> rotation.y = -angle!
      vis.pivot.rotation.y = -f.angle;
      vis.auraMat.opacity = 0.08 + f.swingGlow * 0.55;
    }

    // 4. Sync Bumpers
    for (const [id, rt] of engine.bumpers.entries()) {
      const vis = this.bumperMeshes.get(id);
      if (!vis) continue;
      vis.skirt.position.y = 0.12 - rt.recoil * 0.075;
      vis.skirt.scale.setScalar(1 + rt.recoil * 0.12);
      vis.capMat.emissiveIntensity = engine.tilted ? 0 : 0.32 + rt.flash * 2.1;
      vis.lanternMat.emissiveIntensity = engine.tilted ? 0 : 0.65 + rt.flash * 2.4;
    }

    // 5. Sync Slingshots
    for (const [id, rt] of engine.slingshots.entries()) {
      const vis = this.slingshotMeshes.get(id);
      if (!vis) continue;
      vis.rubberMat.emissiveIntensity = engine.tilted ? 0 : 0.55 + rt.flash * 2.0;
      vis.topMat.emissiveIntensity = engine.tilted ? 0 : 0.24 + rt.flash * 1.6;
      vis.rubberMesh.scale.setScalar(1 + rt.flash * 0.018);
    }

    // 6. Sync Drop & Standup Targets
    for (const [id, rt] of engine.targets.entries()) {
      const vis = this.targetMeshes.get(id);
      if (!vis) continue;
      vis.blade.position.y = vis.baseY - rt.dropAnim * 0.25;
      vis.mat.emissiveIntensity = engine.tilted ? 0 : (rt.lit ? 1.55 : 0.65) + rt.flash * 2.2;
    }

    // 7. Sync Spinners
    for (const [id, rt] of engine.spinners.entries()) {
      const vis = this.spinnerMeshes.get(id);
      if (!vis) continue;
      vis.blade.rotation.x = rt.angle;
      vis.mat.emissiveIntensity = engine.tilted ? 0 : 0.65 + rt.flash * 2.2;
    }

    // 8. Sync Saucers
    for (const [id, rt] of engine.saucers.entries()) {
      const vis = this.saucerMeshes.get(id);
      if (!vis) continue;
      const spinSpeed = rt.ballId !== null ? 7.5 : engine.lockLit ? 2.6 : 0.8;
      vis.ring.rotation.z += dt * spinSpeed;
      vis.ringMat.opacity = engine.tilted ? 0.05 : Math.min(1, 0.55 + rt.flash * 0.45);
    }

    // 9. Sync Ramps
    for (const [id, rt] of engine.ramps.entries()) {
      const vis = this.rampMeshes.get(id);
      if (!vis) continue;
      const pulse = engine.multiballActive ? 0.55 + 0.45 * Math.sin(this.clockSec * 14) : 0;
      vis.railMat.emissiveIntensity = engine.tilted ? 0.08 : 0.85 + rt.flash * 1.6 + pulse;

      if (rt.activeBallCount > 0 && vis.compiled.samples.length > 0) {
        const idx = Math.min(
          vis.compiled.samples.length - 1,
          Math.floor(rt.chaseProgress * (vis.compiled.samples.length - 1)),
        );
        const s = vis.compiled.samples[idx];
        const [rx, rz] = this.toTableXZ(s.x, s.y);
        vis.chaseOrb.visible = true;
        vis.chaseOrb.position.set(rx, s.z * SCALE + 0.14, rz);
      } else {
        vis.chaseOrb.visible = false;
      }
    }

    // 10. Sync Plunger Spring & Rod
    if (this.plungerSpringMesh && this.plungerRodMesh) {
      const [px, pz] = this.toTableXZ(this.config.plunger.x, this.config.plunger.restY);
      const pullDist = engine.plungerPower * 0.52;
      const bounce = Math.sin(engine.plungerSpringAnim * Math.PI * 3) * engine.plungerSpringAnim * 0.06;
      const zOffset = pullDist - bounce;
      this.plungerRodMesh.position.set(px, 0.14, pz + 0.03 + zOffset);
      this.plungerSpringMesh.position.set(px, 0.14, pz + 0.05 + zOffset);
      this.plungerSpringMesh.scale.set(1, 1, Math.max(0.28, 1 - engine.plungerPower * 0.68));
    }

    // 11. Sync Cabinet Trim & Lightshow Mood
    const multiballPulse = 0.5 + 0.5 * Math.sin(this.clockSec * 16);
    for (let i = 0; i < this.cabinetTrimMats.length; i++) {
      const mat = this.cabinetTrimMats[i];
      if (engine.tilted) {
        mat.emissiveIntensity = 0.04;
      } else if (engine.lightShowMode === 'multiball' || engine.lightShowMode === 'jackpot') {
        mat.emissiveIntensity = 0.9 + (i % 2 === 0 ? multiballPulse : 1 - multiballPulse) * 1.9;
      } else if (engine.lightShowMode === 'frenzy') {
        mat.emissiveIntensity = 1.2 + 0.55 * Math.sin(this.clockSec * 10);
      } else {
        mat.emissiveIntensity = 0.88 + 0.18 * Math.sin(this.clockSec * 3 + i);
      }
    }

    // 12. Sync Chrome Balls, Elevation Shadows & Speed Ribbons
    this.syncBalls(engine.balls, engine);

    // 13. Update Hit Point Lights, Sparks, Shockwaves
    this.updateLightsAndVFX(dt, engine);

    // 14. Update Dynamic Camera Framing + Shake
    this.updateCamera(engine, dt);

    // 15. Render via Post-Processing Bloom Composer!
    this.composer.render();
  }

  private syncBalls(balls: BallState[], engine: PinballEngine): void {
    const activeIds = new Set<number>();
    const r = this.config.dimensions.ballRadius * SCALE;

    for (const ball of balls) {
      activeIds.add(ball.id);
      let vis = this.ballVisuals.get(ball.id);
      const [bx, bz] = this.toTableXZ(ball.x, ball.y);
      const by = ball.z * SCALE + r;

      if (!vis) {
        const group = new THREE.Group();
        const mesh = new THREE.Mesh(this.ballGeo, this.ballMat);
        mesh.castShadow = true;
        group.add(mesh);

        const shadowMat = new THREE.MeshBasicMaterial({
          map: this.shadowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        this.tableGroup.add(shadow);

        const trailPositions = new Float32Array(TRAIL_POINTS * 3);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
        const trailColor = new THREE.Color(
          engine.multiballActive ? this.config.theme.tertiaryGlow : this.config.theme.primaryGlow,
        );
        const trailMat = new THREE.LineBasicMaterial({
          color: trailColor,
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
        });
        const trailLine = new THREE.Line(trailGeo, trailMat);
        trailLine.frustumCulled = false;
        this.tableGroup.add(trailLine);

        this.tableGroup.add(group);
        vis = {
          group,
          mesh,
          shadow,
          shadowMat,
          trailLine,
          trailPositions,
          trailHistory: Array.from({ length: TRAIL_POINTS }, () => [bx, by, bz] as [number, number, number]),
          lastX: bx,
          lastY: bz,
        };
        this.ballVisuals.set(ball.id, vis);
      }

      // Authentic physical rolling rotation of chrome sphere!
      const dx = bx - vis.lastX;
      const dz = bz - vis.lastY;
      vis.lastX = bx;
      vis.lastY = bz;
      if (Math.abs(dx) + Math.abs(dz) > 1e-5) {
        vis.mesh.rotation.z -= dx / r;
        vis.mesh.rotation.x += dz / r;
      }

      vis.group.position.set(bx, by, bz);

      // Grounded shadow softens & expands slightly as ball elevates onto 3D ramps!
      const heightFrac = Math.min(1, ball.z / 80);
      vis.shadow.position.set(bx + heightFrac * 0.08, 0.012, bz + heightFrac * 0.08);
      vis.shadow.scale.setScalar(1 + heightFrac * 0.75);
      vis.shadowMat.opacity = Math.max(0.18, 0.75 - heightFrac * 0.5);

      // Speed trail ribbon (visible when moving swiftly!)
      const spd = Math.hypot(ball.vx, ball.vy);
      vis.trailHistory.pop();
      vis.trailHistory.unshift([bx, by, bz]);
      const showTrail = spd > 460 || ball.layer === 1 || engine.multiballActive;
      vis.trailLine.visible = showTrail;
      if (showTrail) {
        for (let i = 0; i < TRAIL_POINTS; i++) {
          const p = vis.trailHistory[i];
          vis.trailPositions[i * 3] = p[0];
          vis.trailPositions[i * 3 + 1] = p[1];
          vis.trailPositions[i * 3 + 2] = p[2];
        }
        (vis.trailLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        const tMat = vis.trailLine.material as THREE.LineBasicMaterial;
        tMat.opacity = Math.min(0.75, Math.max(0.18, (spd - 350) / 1400));
        tMat.color.set(
          engine.multiballActive
            ? this.config.theme.tertiaryGlow
            : ball.layer === 1
              ? this.config.theme.secondaryGlow
              : this.config.theme.primaryGlow,
        );
      }
    }

    // Remove drained balls cleanly
    for (const [id, vis] of this.ballVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.tableGroup.remove(vis.group);
        this.tableGroup.remove(vis.shadow);
        this.tableGroup.remove(vis.trailLine);
        vis.shadowMat.dispose();
        vis.trailLine.geometry.dispose();
        (vis.trailLine.material as THREE.Material).dispose();
        this.ballVisuals.delete(id);
      }
    }
  }

  private processEventVFX(ev: GameEvent): void {
    switch (ev.type) {
      case 'bumper_hit':
        this.spawnSparks(ev.x, ev.y, 20, ev.color, 18, 2.2);
        this.spawnShockwave(ev.x, ev.y, ev.color, 0.65);
        this.flashHitLight(ev.x, ev.y, ev.color, 5.5, 0.24);
        this.cameraShake = Math.max(this.cameraShake, 0.045);
        break;
      case 'slingshot_hit':
        this.spawnSparks(ev.x, ev.y, 14, ev.color, 14, 1.8);
        this.flashHitLight(ev.x, ev.y, ev.color, 4.2, 0.18);
        this.cameraShake = Math.max(this.cameraShake, 0.03);
        break;
      case 'target_hit':
        this.spawnSparks(ev.x, ev.y, 16, ev.color, 14, 1.7);
        this.flashHitLight(ev.x, ev.y, ev.color, 3.8, 0.2);
        break;
      case 'bank_complete':
        this.spawnSparks(ev.x, ev.y, 22, this.config.theme.tertiaryGlow, 28, 2.8);
        this.spawnShockwave(ev.x, ev.y, this.config.theme.tertiaryGlow, 1.15);
        this.cameraShake = Math.max(this.cameraShake, 0.07);
        break;
      case 'ramp_complete':
        this.spawnSparks(ev.x, ev.y, 26, ev.color, 26, 2.6);
        this.spawnShockwave(ev.x, ev.y, ev.color, 1.2);
        this.flashHitLight(ev.x, ev.y, ev.color, 6.0, 0.38);
        this.camPulseZoom = 0.25;
        break;
      case 'jackpot':
        this.spawnSparks(ev.x, ev.y, 35, '#ffd166', 45, 3.6);
        this.spawnShockwave(ev.x, ev.y, '#ffd166', 1.85);
        this.flashHitLight(ev.x, ev.y, '#ffd166', 8.5, 0.55);
        this.cameraShake = Math.max(this.cameraShake, 0.12);
        this.camPulseZoom = 0.45;
        break;
      case 'multiball_start':
        this.spawnShockwave(257, 540, this.config.theme.secondaryGlow, 2.6);
        this.spawnShockwave(257, 540, this.config.theme.primaryGlow, 2.0);
        this.cameraShake = Math.max(this.cameraShake, 0.14);
        this.camPulseZoom = 0.55;
        break;
      case 'skill_shot':
        this.spawnSparks(ev.x, ev.y, 18, '#ffd166', 32, 3.0);
        this.spawnShockwave(ev.x, ev.y, '#ffd166', 1.3);
        this.flashHitLight(ev.x, ev.y, '#ffd166', 7.0, 0.45);
        break;
      case 'saucer_eject':
        this.spawnSparks(ev.x, ev.y, 14, ev.color, 22, 2.4);
        this.spawnShockwave(ev.x, ev.y, ev.color, 0.9);
        this.cameraShake = Math.max(this.cameraShake, 0.06);
        break;
      case 'spinner_tick':
        this.spawnSparks(ev.x, ev.y, 24, this.config.theme.tertiaryGlow, 3, 1.3);
        break;
      case 'nudge':
        this.cameraShake = Math.max(this.cameraShake, ev.tilted ? 0.22 : 0.11);
        break;
    }
  }

  private flashHitLight(x: number, y: number, colorHex: string, intensity: number, life: number): void {
    const slot = this.hitLights[this.nextHitLightIdx];
    this.nextHitLightIdx = (this.nextHitLightIdx + 1) % this.hitLights.length;
    const [wx, wz] = this.toTableXZ(x, y);
    slot.light.position.set(wx, 0.48, wz);
    slot.light.color.set(colorHex);
    slot.light.intensity = intensity;
    slot.life = life;
  }

  private spawnSparks(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    count: number,
    speedScale: number,
  ): void {
    const [wx, wz] = this.toTableXZ(x, y);
    const wy = z * SCALE;
    const col = new THREE.Color(colorHex);

    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.6 + Math.random() * 1.4) * speedScale;
      this.sparks.push({
        x: wx,
        y: wy,
        z: wz,
        vx: Math.cos(angle) * spd,
        vy: 1.2 + Math.random() * 2.4,
        vz: Math.sin(angle) * spd,
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
        color: col,
      });
    }
  }

  private spawnShockwave(x: number, y: number, colorHex: string, maxScale: number): void {
    const [wx, wz] = this.toTableXZ(x, y);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.24, 24), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(wx, 0.04, wz);
    this.tableGroup.add(mesh);
    this.shockwaves.push({ mesh, mat, life: 0.38, maxLife: 0.38, maxScale });
  }

  private updateLightsAndVFX(dt: number, engine: PinballEngine): void {
    // Decay hit lights
    for (const slot of this.hitLights) {
      if (slot.life > 0) {
        slot.life = Math.max(0, slot.life - dt);
        slot.light.intensity *= Math.pow(0.015, dt);
      } else {
        slot.light.intensity = 0;
      }
    }

    // Dynamic moving glow light under active lead ball (brightens during Multiball / ramps!)
    if (engine.balls.length > 0 && !engine.tilted) {
      let lead = engine.balls[0];
      for (const b of engine.balls) {
        if (b.layer === 1 || Math.hypot(b.vx, b.vy) > Math.hypot(lead.vx, lead.vy)) lead = b;
      }
      const [lx, lz] = this.toTableXZ(lead.x, lead.y);
      this.ballGlowLight.position.set(lx, lead.z * SCALE + 0.38, lz);
      this.ballGlowLight.color.set(
        engine.multiballActive
          ? this.config.theme.tertiaryGlow
          : lead.layer === 1
            ? this.config.theme.secondaryGlow
            : this.config.theme.primaryGlow,
      );
      const speedNorm = Math.min(1, Math.hypot(lead.vx, lead.vy) / 1200);
      this.ballGlowLight.intensity = engine.multiballActive
        ? 2.8
        : lead.layer === 1
          ? 2.4
          : 0.7 + speedNorm * 1.1;
    } else {
      this.ballGlowLight.intensity = 0;
    }

    // Dim GI slightly on tilt
    const giFactor = engine.tilted ? 0.22 : engine.multiballActive ? 0.85 : 1.0;
    if (this.giLights[1]) (this.giLights[1] as THREE.DirectionalLight).intensity = 1.35 * giFactor;

    // Update sparks
    const posArr = this.sparkPosAttr.array as Float32Array;
    const colArr = this.sparkColAttr.array as Float32Array;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.vy -= 7.5 * dt;
      sp.x += sp.vx * dt;
      sp.y = Math.max(0.02, sp.y + sp.vy * dt);
      sp.z += sp.vz * dt;
    }

    for (let i = 0; i < MAX_SPARKS; i++) {
      if (i < this.sparks.length) {
        const sp = this.sparks[i];
        const fade = Math.max(0, sp.life / sp.maxLife);
        posArr[i * 3] = sp.x;
        posArr[i * 3 + 1] = sp.y;
        posArr[i * 3 + 2] = sp.z;
        colArr[i * 3] = sp.color.r * fade * 1.5;
        colArr[i * 3 + 1] = sp.color.g * fade * 1.5;
        colArr[i * 3 + 2] = sp.color.b * fade * 1.5;
      } else {
        posArr[i * 3] = 0;
        posArr[i * 3 + 1] = -50;
        posArr[i * 3 + 2] = 0;
      }
    }
    this.sparkPosAttr.needsUpdate = true;
    this.sparkColAttr.needsUpdate = true;

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.tableGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      const scale = 1 + p * sw.maxScale * 4.5;
      sw.mesh.scale.setScalar(scale);
      sw.mat.opacity = (1 - p) * 0.85;
    }
  }

  private updateCamera(engine: PinballEngine, dt: number): void {
    this.cameraShake *= Math.pow(0.0005, dt);
    this.camPulseZoom *= Math.pow(0.06, dt);

    // Find focal ball (lowest active ball or ball on an elevated ramp)
    let focusX = 0;
    let focusZ = 0.2;
    if (engine.balls.length > 0) {
      let best = engine.balls[0];
      for (const b of engine.balls) {
        if (b.layer === 1 || b.y > best.y) best = b;
      }
      const [bx, bz] = this.toTableXZ(best.x, best.y);
      focusX = bx;
      focusZ = bz;
    }

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.cameraMode === 'classic') {
      desiredPos.set(0, 12.1, 11.4);
      desiredLook.set(0, 0.1, -0.2);
    } else if (this.cameraMode === 'overhead') {
      desiredPos.set(0, 16.4, 3.0);
      desiredLook.set(0, 0.0, 0.0);
    } else if (this.cameraMode === 'action') {
      desiredPos.set(focusX * 0.24, 9.0 - this.camPulseZoom * 0.6, 9.2 + focusZ * 0.2);
      desiredLook.set(focusX * 0.16, 0.15, focusZ * 0.32);
    } else {
      // 'dynamic' — cinematic full-cabinet framing showing glowing backbox marquee + full playfield + plunger!
      desiredPos.set(
        focusX * 0.1,
        12.0 - this.camPulseZoom * 0.7,
        11.6 + focusZ * 0.09 - this.camPulseZoom * 0.5,
      );
      desiredLook.set(focusX * 0.07, 0.22, -0.32 + focusZ * 0.1);
    }

    const smooth = 1 - Math.exp(-dt * 4.5);
    this.camCurrentPos.lerp(desiredPos, smooth);
    this.camLookTarget.lerp(desiredLook, smooth);

    // Apply physical nudge + impact micro-shake
    const shakeX =
      engine.nudgeShakeX * 0.18 + (Math.random() - 0.5) * this.cameraShake * 0.8;
    const shakeY =
      engine.nudgeShakeY * 0.1 + (Math.random() - 0.5) * this.cameraShake * 0.6;

    this.camera.position.set(
      this.camCurrentPos.x + shakeX,
      this.camCurrentPos.y + shakeY,
      this.camCurrentPos.z,
    );
    this.camera.lookAt(
      this.camLookTarget.x + shakeX * 0.5,
      this.camLookTarget.y,
      this.camLookTarget.z,
    );
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  private clearDynamicGroup(): void {
    while (this.dynamicGroup.children.length > 0) {
      const child = this.dynamicGroup.children[0];
      this.dynamicGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
    }
    this.flipperMeshes.clear();
    this.bumperMeshes.clear();
    this.slingshotMeshes.clear();
    this.targetMeshes.clear();
    this.spinnerMeshes.clear();
    this.saucerMeshes.clear();
    this.rampMeshes.clear();
    this.cabinetTrimMats = [];
    this.plungerSpringMesh = null;
    this.plungerRodMesh = null;
  }

  private clearBalls(): void {
    for (const vis of this.ballVisuals.values()) {
      this.tableGroup.remove(vis.group);
      this.tableGroup.remove(vis.shadow);
      this.tableGroup.remove(vis.trailLine);
      vis.shadowMat.dispose();
      vis.trailLine.geometry.dispose();
      (vis.trailLine.material as THREE.Material).dispose();
    }
    this.ballVisuals.clear();
  }

  private clearShockwaves(): void {
    for (const sw of this.shockwaves) {
      this.tableGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.mat.dispose();
    }
    this.shockwaves = [];
  }

  public dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.clearDynamicGroup();
    this.clearBalls();
    this.clearShockwaves();
    for (const tex of this.envMapCache.values()) tex.dispose();
    this.envMapCache.clear();
    this.emissiveTexture?.dispose();
    this.ballGeo?.dispose();
    this.ballMat?.dispose();
    this.shadowGeo?.dispose();
    this.shadowTex?.dispose();
    this.sparkGeo?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
