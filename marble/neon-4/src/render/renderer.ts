import { getBiome } from '../core/biomes';
import { MARBLE_RADIUS, STEP_S } from '../core/constants';
import type { GameEngine } from '../core/engine';
import {
  clamp,
  getLotusOpenness,
  getPendulumState,
  getPistonHeight,
  getSweeperAngle,
  getTileXAtBeat,
  lerp,
} from '../core/physics';
import type { Obstacle, SimEvent, Tile, TileKind } from '../core/types';
import {
  lerpVec3,
  mat4ComposeTRS,
  mat4Create,
  mat4LookAt,
  mat4Multiply,
  mat4Ortho,
  mat4Perspective,
  vec3Normalize,
  type Mat4,
  type Vec3,
} from './math';
import {
  buildBeveledSlabMesh,
  buildCloudMesh,
  buildCurvedArchCrownMesh,
  buildFlutedColumnMesh,
  buildMedallionDiscMesh,
  buildOctahedronMesh,
  buildSphereMesh,
  buildUnitBoxMesh,
  type MeshData,
} from './meshes';
import { MARBLE_FS, MARBLE_VS, SHADOW_FS, SHADOW_VS, SKY_FS, SKY_VS, WORLD_FS, WORLD_VS } from './shaders';

interface GpuMesh {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ibo: WebGLBuffer;
  count: number;
}

interface Particle {
  x: number;
  y: number;
  z: number; // worldZ = -s
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  sx: number;
  sy: number;
  sz: number;
  age: number;
  life: number;
  gravity: number;
  color: [number, number, number];
  glow: [number, number, number];
}

function tileKindCode(kind: TileKind): number {
  switch (kind) {
    case 'resonator': return 1;
    case 'crumble': return 2;
    case 'moving': return 3;
    case 'slick': return 4;
    case 'tilt': return 5;
    case 'lotus': return 6;
    case 'threshold': return 7;
    default: return 0;
  }
}

export class MarbleRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;

  private shadowProg!: WebGLProgram;
  private skyProg!: WebGLProgram;
  private worldProg!: WebGLProgram;
  private marbleProg!: WebGLProgram;

  private shadowFbo!: WebGLFramebuffer;
  private shadowTex!: WebGLTexture;
  private shadowSize = 1536;

  private meshes!: {
    slab: GpuMesh;
    box: GpuMesh;
    sphere: GpuMesh;
    column: GpuMesh;
    medallion: GpuMesh;
    archCrown: GpuMesh;
    octa: GpuMesh;
    cloud: GpuMesh;
  };
  private emptyVao!: WebGLVertexArrayObject;
  private boundVao: WebGLVertexArrayObject | null = null;

  // Cached uniform locations
  private uShadow!: Record<string, WebGLUniformLocation | null>;
  private uSky!: Record<string, WebGLUniformLocation | null>;
  private uWorld!: Record<string, WebGLUniformLocation | null>;
  private uMarble!: Record<string, WebGLUniformLocation | null>;

  // Matrices reused per frame
  private projMat: Mat4 = mat4Create();
  private viewMat: Mat4 = mat4Create();
  private viewProjMat: Mat4 = mat4Create();
  private lightProjMat: Mat4 = mat4Create();
  private lightViewMat: Mat4 = mat4Create();
  private lightVPMat: Mat4 = mat4Create();
  private modelMat: Mat4 = mat4Create();

  // Smoothly blended biome atmosphere
  private curSkyZenith: Vec3 = [0.46, 0.67, 0.85];
  private curSkyHorizon: Vec3 = [0.95, 0.88, 0.78];
  private curFogColor: Vec3 = [0.92, 0.86, 0.78];
  private curSunColor: Vec3 = [1.0, 0.94, 0.82];
  private curSunDir: Vec3 = [0.48, 0.74, -0.47];
  private curAmbientSky: Vec3 = [0.58, 0.68, 0.80];
  private curAmbientGround: Vec3 = [0.62, 0.50, 0.39];
  private curMonumentColor: Vec3 = [0.85, 0.79, 0.70];
  private curCloudColor: Vec3 = [0.99, 0.97, 0.93];
  private curMoteColor: Vec3 = [1.0, 0.92, 0.72];

  // Smooth camera & horizon bend state
  private camX = 0;
  private camY = 5.8;
  private camS = -10.5;
  private camTrackY = 0;
  private camBank = 0;
  private camFovExtra = 0;
  private camShake = 0;
  private bendX = 0.00025;
  private bendY = -0.00042;

  private particles: Particle[] = [];
  private trail: Array<{ x: number; y: number; z: number; age: number }> = [];
  private trailSpawnAcc = 0;
  private ambientSpawnAcc = 0;
  private windSpawnAcc = 0;
  private timeSec = 0;
  private lastBiomeInit = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is required but unavailable');
    }
    this.gl = gl;
    this.initPrograms();
    this.initShadowMap();
    this.initMeshes();
  }

  private compileShader(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      throw new Error(`Shader compile error: ${log}`);
    }
    return s;
  }

  private linkProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const gl = this.gl;
    const p = gl.createProgram()!;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Program link error: ${gl.getProgramInfoLog(p)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return p;
  }

  private getUniforms(prog: WebGLProgram, names: string[]): Record<string, WebGLUniformLocation | null> {
    const out: Record<string, WebGLUniformLocation | null> = {};
    for (const n of names) out[n] = this.gl.getUniformLocation(prog, n);
    return out;
  }

  private initPrograms(): void {
    this.shadowProg = this.linkProgram(SHADOW_VS, SHADOW_FS);
    this.skyProg = this.linkProgram(SKY_VS, SKY_FS);
    this.worldProg = this.linkProgram(WORLD_VS, WORLD_FS);
    this.marbleProg = this.linkProgram(MARBLE_VS, MARBLE_FS);

    this.uShadow = this.getUniforms(this.shadowProg, ['uLightVP', 'uModel']);
    this.uSky = this.getUniforms(this.skyProg, [
      'uSkyZenith',
      'uSkyHorizon',
      'uSunColor',
      'uSunDir',
      'uCloudColor',
      'uCamForward',
      'uCamRight',
      'uCamUp',
      'uTanHalfFov',
      'uAspect',
      'uTime',
    ]);
    this.uWorld = this.getUniforms(this.worldProg, [
      'uViewProj',
      'uModel',
      'uLightVP',
      'uCamPos',
      'uBend',
      'uHalfSize',
      'uShadowMap',
      'uSunDir',
      'uSunColor',
      'uAmbientSky',
      'uAmbientGround',
      'uFogColor',
      'uSkyHorizon',
      'uColorPrimary',
      'uColorSecondary',
      'uColorTrim',
      'uColorAccent',
      'uObjectType',
      'uMaterialId',
      'uTileKind',
      'uMarblePos',
      'uBouncePhase',
      'uRipple',
      'uTime',
      'uAlpha',
    ]);
    this.uMarble = this.getUniforms(this.marbleProg, [
      'uViewProj',
      'uModel',
      'uCamPos',
      'uBend',
      'uSunDir',
      'uSunColor',
      'uSkyZenith',
      'uSkyHorizon',
      'uAmbientGround',
      'uResonanceGlow',
    ]);
  }

  private initShadowMap(): void {
    const gl = this.gl;
    this.shadowTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.DEPTH_COMPONENT24,
      this.shadowSize,
      this.shadowSize,
      0,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private uploadMesh(data: MeshData): GpuMesh {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    const vbo = gl.createBuffer()!;
    const ibo = gl.createBuffer()!;

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);

    const stride = 8 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    return { vao, vbo, ibo, count: data.indices.length };
  }

  private initMeshes(): void {
    this.emptyVao = this.gl.createVertexArray()!;
    this.meshes = {
      slab: this.uploadMesh(buildBeveledSlabMesh()),
      box: this.uploadMesh(buildUnitBoxMesh()),
      sphere: this.uploadMesh(buildSphereMesh(36, 22)),
      column: this.uploadMesh(buildFlutedColumnMesh()),
      medallion: this.uploadMesh(buildMedallionDiscMesh(24)),
      archCrown: this.uploadMesh(buildCurvedArchCrownMesh(14)),
      octa: this.uploadMesh(buildOctahedronMesh()),
      cloud: this.uploadMesh(buildCloudMesh()),
    };
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  resetCamera(biomeIndex: number): void {
    const b = getBiome(biomeIndex);
    this.curSkyZenith = [...b.skyZenith];
    this.curSkyHorizon = [...b.skyHorizon];
    this.curFogColor = [...b.fogColor];
    this.curSunColor = [...b.sunColor];
    this.curSunDir = vec3Normalize([...b.sunDir]);
    this.curAmbientSky = [...b.ambientSky];
    this.curAmbientGround = [...b.ambientGround];
    this.curMonumentColor = [...b.monumentColor];
    this.curCloudColor = [...b.cloudColor];
    this.curMoteColor = [...b.moteColor];
    this.lastBiomeInit = biomeIndex;

    this.camX = 0;
    this.camY = 5.8;
    this.camS = -10.4;
    this.camTrackY = 0;
    this.camBank = 0;
    this.camFovExtra = 0;
    this.camShake = 0;
    this.particles.length = 0;
    this.trail.length = 0;
  }

  /** Consume simulation events to trigger dust puffs, gold bursts, clay shatters & camera micro-feel. */
  handleEvents(events: SimEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const biome = getBiome(ev.biomeIndex);
      const wz = -ev.s;

      if (ev.type === 'bounce') {
        // Tactile landing dust/mineral puff
        const count = ev.tileKind === 'slick' ? 9 : 7;
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 1.6 + Math.random() * 2.2;
          this.particles.push({
            x: ev.x + Math.cos(ang) * 0.25,
            y: ev.y + 0.08,
            z: wz + Math.sin(ang) * 0.25,
            vx: Math.cos(ang) * spd,
            vy: 1.4 + Math.random() * 1.6,
            vz: Math.sin(ang) * spd,
            rx: Math.random() * 6,
            ry: Math.random() * 6,
            vrx: (Math.random() - 0.5) * 9,
            vry: (Math.random() - 0.5) * 9,
            sx: 0.085,
            sy: 0.085,
            sz: 0.085,
            age: 0,
            life: 0.42 + Math.random() * 0.2,
            gravity: 7.5,
            color: ev.tileKind === 'slick' ? [0.68, 0.94, 0.94] : [...biome.tilePrimary],
            glow: [...biome.tileTrim],
          });
        }
      } else if (ev.type === 'medallion') {
        // Joyful golden spark burst!
        this.camFovExtra = Math.max(this.camFovExtra, 1.4);
        for (let k = 0; k < 14; k++) {
          const ang = (k / 14) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 2.0 + Math.random() * 3.2;
          this.particles.push({
            x: ev.x,
            y: ev.y + 0.25,
            z: wz,
            vx: Math.cos(ang) * spd,
            vy: 3.4 + Math.random() * 3.4,
            vz: Math.sin(ang) * spd,
            rx: Math.random() * 6,
            ry: Math.random() * 6,
            vrx: (Math.random() - 0.5) * 14,
            vry: (Math.random() - 0.5) * 14,
            sx: 0.11,
            sy: 0.16,
            sz: 0.11,
            age: 0,
            life: 0.65 + Math.random() * 0.25,
            gravity: 8.5,
            color: [1.0, 0.84, 0.34],
            glow: [1.0, 0.92, 0.55],
          });
        }
      } else if (ev.type === 'resonator') {
        // Soaring bronze gong shockwave sparks!
        this.camShake = Math.max(this.camShake, 0.18);
        this.camFovExtra = Math.max(this.camFovExtra, 4.2);
        for (let k = 0; k < 18; k++) {
          const ang = (k / 18) * Math.PI * 2;
          const spd = 2.6 + Math.random() * 2.5;
          this.particles.push({
            x: ev.x + Math.cos(ang) * 0.45,
            y: ev.y + 0.2,
            z: wz + Math.sin(ang) * 0.45,
            vx: Math.cos(ang) * spd,
            vy: 4.5 + Math.random() * 4.5,
            vz: Math.sin(ang) * spd,
            rx: Math.random() * 6,
            ry: Math.random() * 6,
            vrx: (Math.random() - 0.5) * 10,
            vry: (Math.random() - 0.5) * 10,
            sx: 0.12,
            sy: 0.22,
            sz: 0.12,
            age: 0,
            life: 0.78 + Math.random() * 0.25,
            gravity: 6.0,
            color: [1.0, 0.76, 0.28],
            glow: [1.0, 0.85, 0.40],
          });
        }
      } else if (ev.type === 'crumble') {
        // Tumbling kiln terracotta shards!
        for (let k = 0; k < 16; k++) {
          this.particles.push({
            x: ev.x + (Math.random() - 0.5) * 2.2,
            y: ev.y - 0.1,
            z: wz + (Math.random() - 0.5) * 2.0,
            vx: (Math.random() - 0.5) * 4.2,
            vy: 0.6 + Math.random() * 2.4,
            vz: (Math.random() - 0.5) * 4.2,
            rx: Math.random() * 6,
            ry: Math.random() * 6,
            vrx: (Math.random() - 0.5) * 11,
            vry: (Math.random() - 0.5) * 11,
            sx: 0.20 + Math.random() * 0.16,
            sy: 0.12 + Math.random() * 0.10,
            sz: 0.18 + Math.random() * 0.14,
            age: 0,
            life: 1.05 + Math.random() * 0.35,
            gravity: 16.5,
            color: [0.76, 0.40, 0.27],
            glow: [0.42, 0.20, 0.12],
          });
        }
      } else if (ev.type === 'near_miss') {
        this.camFovExtra = Math.max(this.camFovExtra, 2.2);
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y + 0.15,
            z: wz,
            vx: Math.cos(ang) * 3.6,
            vy: 2.0 + Math.random() * 2.2,
            vz: Math.sin(ang) * 3.6,
            rx: 0,
            ry: 0,
            vrx: 12,
            vry: 12,
            sx: 0.08,
            sy: 0.18,
            sz: 0.08,
            age: 0,
            life: 0.48,
            gravity: 5.0,
            color: [1.0, 0.96, 0.80],
            glow: [1.0, 0.88, 0.42],
          });
        }
      } else if (ev.type === 'threshold') {
        // Celebratory drifting blossoms / sun-motes showering through the sanctuary arch!
        this.camFovExtra = Math.max(this.camFovExtra, 2.8);
        for (let k = 0; k < 24; k++) {
          this.particles.push({
            x: ev.x + (Math.random() - 0.5) * 7.5,
            y: ev.y + 2.2 + Math.random() * 3.2,
            z: wz + (Math.random() - 0.5) * 4.5,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -0.6 - Math.random() * 1.1,
            vz: (Math.random() - 0.5) * 1.4,
            rx: Math.random() * 6,
            ry: Math.random() * 6,
            vrx: (Math.random() - 0.5) * 5,
            vry: (Math.random() - 0.5) * 5,
            sx: 0.13,
            sy: 0.05,
            sz: 0.16,
            age: 0,
            life: 1.9 + Math.random() * 0.8,
            gravity: 0.4,
            color: [...biome.moteColor],
            glow: [...biome.tileTrim],
          });
        }
      } else if (ev.type === 'death' && ev.reason && ev.reason !== 'fell') {
        // Crisp collision ceramic sparks!
        this.camShake = 0.36;
        for (let k = 0; k < 16; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 2.5 + Math.random() * 4.0;
          this.particles.push({
            x: ev.x,
            y: ev.y,
            z: wz,
            vx: Math.cos(ang) * spd,
            vy: 2.0 + Math.random() * 4.0,
            vz: Math.sin(ang) * spd,
            rx: 0,
            ry: 0,
            vrx: 14,
            vry: 14,
            sx: 0.12,
            sy: 0.12,
            sz: 0.12,
            age: 0,
            life: 0.65,
            gravity: 12.0,
            color: [0.95, 0.86, 0.65],
            glow: [1.0, 0.72, 0.32],
          });
        }
      }
    }
  }

  render(engine: GameEngine, dt: number): void {
    this.resize();
    const gl = this.gl;
    const clampedDt = Math.min(dt, 0.05);
    this.timeSec += clampedDt;

    if (this.lastBiomeInit < 0) {
      this.resetCamera(engine.biomeIndex);
    }

    // 1. Smoothly blend atmospheric biome colors (looking 3 beats ahead so sky blossoms AS you approach each gate!)
    const lookRow = engine.world.getRowMeta(Math.floor(engine.beatFloat) + 3);
    const targetBiomeIdx = lookRow ? lookRow.biomeIndex : engine.biomeIndex;
    const biome = getBiome(targetBiomeIdx);
    const blendRate = Math.min(1, clampedDt * 1.65);
    lerpVec3(this.curSkyZenith, this.curSkyZenith, biome.skyZenith, blendRate);
    lerpVec3(this.curSkyHorizon, this.curSkyHorizon, biome.skyHorizon, blendRate);
    lerpVec3(this.curFogColor, this.curFogColor, biome.fogColor, blendRate);
    lerpVec3(this.curSunColor, this.curSunColor, biome.sunColor, blendRate);
    lerpVec3(this.curSunDir, this.curSunDir, biome.sunDir, blendRate);
    this.curSunDir = vec3Normalize(this.curSunDir);
    lerpVec3(this.curAmbientSky, this.curAmbientSky, biome.ambientSky, blendRate);
    lerpVec3(this.curAmbientGround, this.curAmbientGround, biome.ambientGround, blendRate);
    lerpVec3(this.curMonumentColor, this.curMonumentColor, biome.monumentColor, blendRate);
    lerpVec3(this.curCloudColor, this.curCloudColor, biome.cloudColor, blendRate);
    lerpVec3(this.curMoteColor, this.curMoteColor, biome.moteColor, blendRate);

    // 2. Smoothly blend curved-world horizon bend
    const curRow = engine.world.getRowMeta(Math.floor(engine.beatFloat));
    if (curRow) {
      this.bendX = lerp(this.bendX, curRow.bendTargetX, Math.min(1, clampedDt * 0.8));
      this.bendY = lerp(this.bendY, curRow.bendTargetY, Math.min(1, clampedDt * 0.8));
    }

    // 3. Update Particles + Ambient Sunlit Motes + Crosswind Ribbons
    this.updateParticles(engine, clampedDt);

    // 4. Camera Director (responsive for desktop 16:9 AND portrait mobile 9:16!)
    const m = engine.marble;
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const isPortrait = aspect < 0.92;

    const targetTrackY = engine.status === 'playing'
      ? lerp(m.arcStartY, m.arcEndY, m.arcPhase)
      : this.camTrackY;
    this.camTrackY = lerp(this.camTrackY, targetTrackY, Math.min(1, clampedDt * 5.2));

    const targetCamX = m.x * (isPortrait ? 0.56 : 0.42);
    const resonatorLift = m.arcSpanBeats === 2 && engine.status === 'playing' ? Math.sin(m.arcPhase * Math.PI) * 1.45 : 0;
    const baseHeight = isPortrait ? 7.3 : 5.75;
    const baseBack = isPortrait ? 13.4 : 10.6;

    this.camX = lerp(this.camX, targetCamX, Math.min(1, clampedDt * 6.5));
    this.camY = lerp(this.camY, this.camTrackY + baseHeight + resonatorLift, Math.min(1, clampedDt * 6.0));
    this.camS = engine.status === 'playing' ? m.s - baseBack : lerp(this.camS, m.s - baseBack * 1.05, Math.min(1, clampedDt * 3.0));

    const targetBank = engine.status === 'playing' ? clamp(-m.vx * 0.0052, -0.065, 0.065) : 0;
    this.camBank = lerp(this.camBank, targetBank, Math.min(1, clampedDt * 7.0));
    this.camFovExtra = lerp(this.camFovExtra, m.arcSpanBeats === 2 ? 2.4 : 0, Math.min(1, clampedDt * 4.5));
    this.camShake = Math.max(0, this.camShake - clampedDt * 1.4);

    const shakeX = this.camShake > 0 ? Math.sin(this.timeSec * 65) * this.camShake * 0.35 : 0;
    const shakeY = this.camShake > 0 ? Math.cos(this.timeSec * 77) * this.camShake * 0.28 : 0;

    const camPos: Vec3 = [this.camX + shakeX, this.camY + shakeY, -this.camS];
    const lookY = engine.status === 'playing'
      ? this.camTrackY + 1.05 + resonatorLift * 0.35
      : lerp(this.camTrackY + 0.5, m.y, 0.55);
    const lookTarget: Vec3 = [this.camX * 0.65 + m.x * 0.25, lookY, -(m.s + (isPortrait ? 14.5 : 15.5))];
    const camUp: Vec3 = [Math.sin(this.camBank), Math.cos(this.camBank), 0];

    const baseFovDeg = isPortrait ? 60 : 48;
    const fovRad = ((baseFovDeg + this.camFovExtra) * Math.PI) / 180;
    mat4Perspective(this.projMat, fovRad, aspect, 0.4, 240);
    mat4LookAt(this.viewMat, camPos, lookTarget, camUp);
    mat4Multiply(this.viewProjMat, this.projMat, this.viewMat);

    // Extract camera basis vectors for the Sky Dome shader
    const camRight: Vec3 = [this.viewMat[0], this.viewMat[4], this.viewMat[8]];
    const camUpOrtho: Vec3 = [this.viewMat[1], this.viewMat[5], this.viewMat[9]];
    const camForward: Vec3 = [-this.viewMat[2], -this.viewMat[6], -this.viewMat[10]];

    // Gather visible tiles & obstacles in camera corridor
    const curBeatInt = Math.floor(engine.beatFloat);
    const visibleTiles: Tile[] = [];
    for (let b = curBeatInt - 8; b <= curBeatInt + 34; b++) {
      const list = engine.world.getTilesAtBeat(b);
      for (let i = 0; i < list.length; i++) visibleTiles.push(list[i]);
    }
    const visibleObstacles = engine.world.getObstaclesInBeatRange(curBeatInt - 4, curBeatInt + 32);

    // 5. PASS 1: DIRECTIONAL SUN SHADOW MAP PASS (Unbent World Space!)
    this.renderShadowPass(engine, visibleTiles, visibleObstacles);

    // 6. PASS 2: MAIN VIEWPORT
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // 6a. Sunlit Atmospheric Sky Dome (depth write off)
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.skyProg);
    this.boundVao = this.emptyVao;
    gl.bindVertexArray(this.emptyVao);
    gl.uniform3fv(this.uSky.uSkyZenith, this.curSkyZenith);
    gl.uniform3fv(this.uSky.uSkyHorizon, this.curSkyHorizon);
    gl.uniform3fv(this.uSky.uSunColor, this.curSunColor);
    gl.uniform3fv(this.uSky.uSunDir, this.curSunDir);
    gl.uniform3fv(this.uSky.uCloudColor, this.curCloudColor);
    gl.uniform3fv(this.uSky.uCamForward, camForward);
    gl.uniform3fv(this.uSky.uCamRight, camRight);
    gl.uniform3fv(this.uSky.uCamUp, camUpOrtho);
    gl.uniform1f(this.uSky.uTanHalfFov, Math.tan(fovRad * 0.5));
    gl.uniform1f(this.uSky.uAspect, aspect);
    gl.uniform1f(this.uSky.uTime, this.timeSec);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);

    // 6b. Bind World PBR Shader + shared frame uniforms
    gl.useProgram(this.worldProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.uWorld.uShadowMap, 0);

    gl.uniformMatrix4fv(this.uWorld.uViewProj, false, this.viewProjMat);
    gl.uniformMatrix4fv(this.uWorld.uLightVP, false, this.lightVPMat);
    gl.uniform3fv(this.uWorld.uCamPos, camPos);
    gl.uniform2f(this.uWorld.uBend, this.bendX, this.bendY);
    gl.uniform3fv(this.uWorld.uSunDir, this.curSunDir);
    gl.uniform3fv(this.uWorld.uSunColor, this.curSunColor);
    gl.uniform3fv(this.uWorld.uAmbientSky, this.curAmbientSky);
    gl.uniform3fv(this.uWorld.uAmbientGround, this.curAmbientGround);
    gl.uniform3fv(this.uWorld.uFogColor, this.curFogColor);
    gl.uniform3fv(this.uWorld.uSkyHorizon, this.curSkyHorizon);
    gl.uniform3f(this.uWorld.uMarblePos, m.x, m.y, -m.s);
    gl.uniform1f(this.uWorld.uBouncePhase, m.arcPhase);
    gl.uniform1f(this.uWorld.uTime, this.timeSec);
    gl.uniform1f(this.uWorld.uAlpha, 1.0);

    // 6c. Render Distant Architectural Monuments & Soft Volumetric Cumulus Clouds
    this.renderBackdrop(engine);

    // 6d. Render Handcrafted Slabs, Rails, Resonator Bowls, and Gold Resonance Medallions
    this.renderTiles(engine, visibleTiles);

    // 6e. Render 3D Architectural Obstacles (Fluted Pillars, Curved Arches, Pendulums, Pistons, Turnstiles)
    this.renderObstacles(engine, visibleObstacles);

    // 6f. Render Particles & Luminous Gilded-Ivory Bounce Trail
    this.renderParticles();
    this.renderTrail(engine);

    // 6g. Render Hero Lapis-Cobalt & Molten-Gold Kintsugi Marble!
    this.renderMarble(engine, camPos);
  }

  private computeTileTransform(
    tile: Tile,
    beatFloat: number,
    elapsedSec: number,
    marbleS: number,
  ): { x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number; visible: boolean } {
    const tx = getTileXAtBeat(tile, beatFloat);
    let ty = tile.y + tile.depress;
    const tz = -tile.s;
    let rx = 0;
    let ry = 0;
    let rz = tile.tiltAngle;
    let sx = tile.halfWidth;
    let sy = tile.thickness;
    let sz = tile.halfLen;

    // Horizon rise-into-place assembly ahead of the marble!
    const distAhead = tile.s - marbleS;
    if (distAhead > 68) {
      const riseT = clamp((distAhead - 68) / 56, 0, 1);
      const ease = riseT * riseT;
      ty -= ease * 10.5;
      rx += ease * 0.25;
    }

    // Lotus porcelain blooming unfold!
    if (tile.kind === 'lotus') {
      const open = getLotusOpenness(tile, beatFloat);
      sx *= 0.28 + 0.72 * open;
      sz *= 0.35 + 0.65 * open;
      ty -= (1 - open) * 0.65;
      rx += (1 - open) * 0.55;
    }

    // Falling away behind the marble (or shattering terracotta!)
    if (tile.fallStarted) {
      const age = Math.max(0, elapsedSec - tile.fallStartTime);
      if (age > 2.2) {
        return { x: tx, y: ty, z: tz, rx, ry, rz, sx, sy, sz, visible: false };
      }
      const tremble = age < 0.08 ? Math.sin(age * 160) * 0.05 : 0;
      const dropAge = Math.max(0, age - 0.06);
      ty -= 0.5 * 22.0 * dropAge * dropAge;
      rx += tile.fallRotAxisX * tile.fallSpinSpeed * dropAge + tremble;
      rz += tile.fallRotAxisZ * tile.fallSpinSpeed * dropAge;
      if (tile.crumbled) {
        const shrink = clamp(1 - age * 2.4, 0, 1);
        sx *= shrink;
        sz *= shrink;
      }
    }

    return { x: tx, y: ty, z: tz, rx, ry, rz, sx, sy, sz, visible: true };
  }

  private renderShadowPass(engine: GameEngine, tiles: Tile[], obstacles: Obstacle[]): void {
    const gl = this.gl;
    const m = engine.marble;
    const centerS = m.s + 16;
    const target: Vec3 = [0, this.camTrackY, -centerS];
    const lightEye: Vec3 = [
      target[0] + this.curSunDir[0] * 48,
      target[1] + this.curSunDir[1] * 48,
      target[2] + this.curSunDir[2] * 48,
    ];

    mat4Ortho(this.lightProjMat, -20, 20, -24, 34, 6, 120);
    mat4LookAt(this.lightViewMat, lightEye, target, [0, 1, 0]);
    mat4Multiply(this.lightVPMat, this.lightProjMat, this.lightViewMat);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.shadowProg);
    gl.uniformMatrix4fv(this.uShadow.uLightVP, false, this.lightVPMat);

    const beatF = engine.beatFloat;

    // Shadow for Marble
    const sqY = m.squash;
    const sqXZ = 1 / Math.sqrt(Math.max(0.4, sqY));
    mat4ComposeTRS(
      this.modelMat,
      m.x,
      m.y + MARBLE_RADIUS * sqY,
      -m.s,
      0,
      0,
      0,
      MARBLE_RADIUS * sqXZ,
      MARBLE_RADIUS * sqY,
      MARBLE_RADIUS * sqXZ,
    );
    gl.uniformMatrix4fv(this.uShadow.uModel, false, this.modelMat);
    this.drawMesh(this.meshes.sphere);

    // Shadow for nearby Tiles
    this.boundVao = this.meshes.slab.vao;
    gl.bindVertexArray(this.meshes.slab.vao);
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      if (tile.s < m.s - 10 || tile.s > m.s + 48) continue;
      const tr = this.computeTileTransform(tile, beatF, engine.elapsedSec, m.s);
      if (!tr.visible) continue;
      mat4ComposeTRS(this.modelMat, tr.x, tr.y, tr.z, tr.rx, tr.ry, tr.rz, tr.sx, tr.sy, tr.sz);
      gl.uniformMatrix4fv(this.uShadow.uModel, false, this.modelMat);
      gl.drawElements(gl.TRIANGLES, this.meshes.slab.count, gl.UNSIGNED_SHORT, 0);
    }

    // Shadow for Obstacles
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.s < m.s - 8 || obs.s > m.s + 46) continue;
      this.drawObstacleGeometry(obs, beatF, true);
    }
  }

  private renderTiles(engine: GameEngine, tiles: Tile[]): void {
    const gl = this.gl;
    const beatF = engine.beatFloat;
    const m = engine.marble;

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const tr = this.computeTileTransform(tile, beatF, engine.elapsedSec, m.s);
      if (!tr.visible) continue;

      const tb = getBiome(tile.biomeIndex);

      // 1. Slab masonry body
      gl.uniform1i(this.uWorld.uObjectType, 0);
      gl.uniform1i(this.uWorld.uMaterialId, tile.materialId);
      gl.uniform1i(this.uWorld.uTileKind, tileKindCode(tile.kind));
      gl.uniform3fv(this.uWorld.uColorPrimary, tb.tilePrimary);
      gl.uniform3fv(this.uWorld.uColorSecondary, tb.tileSecondary);
      gl.uniform3fv(this.uWorld.uColorTrim, tb.tileTrim);
      gl.uniform3fv(this.uWorld.uColorAccent, tb.tileAccent);
      gl.uniform3f(this.uWorld.uHalfSize, tr.sx, tr.sy, tr.sz);
      gl.uniform4f(
        this.uWorld.uRipple,
        tr.x + tile.rippleX,
        tr.z,
        tile.rippleAge,
        tile.rippleStrength,
      );

      mat4ComposeTRS(this.modelMat, tr.x, tr.y, tr.z, tr.rx, tr.ry, tr.rz, tr.sx, tr.sy, tr.sz);
      gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
      this.drawMesh(this.meshes.slab);

      // 2. Horizontal Brushed Brass Guide Rail underneath Sliding Bridges!
      if (tile.kind === 'moving' && tile.moveAmp > 0 && !tile.fallStarted) {
        const railSpan = tile.moveAmp + tile.halfWidth + 1.1;
        gl.uniform1i(this.uWorld.uObjectType, 2);
        gl.uniform3fv(this.uWorld.uColorTrim, tb.tileTrim);
        gl.uniform3f(this.uWorld.uHalfSize, railSpan, 0.14, 0.14);
        mat4ComposeTRS(this.modelMat, tile.baseX, tile.y - tile.thickness * 0.52, tr.z, 0, 0, 0, railSpan * 2, 0.22, 0.22);
        gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
        this.drawMesh(this.meshes.box);
      }

      // 3. Sculpted Bronze Resonator Singing-Bowl Disc on Resonator pads!
      if (tile.kind === 'resonator' && !tile.fallStarted) {
        gl.uniform1i(this.uWorld.uObjectType, 2);
        gl.uniform3f(this.uWorld.uColorTrim, 0.96, 0.74, 0.28);
        gl.uniform3f(this.uWorld.uHalfSize, 1.0, 0.12, 1.0);
        const pulse = 1.0 + 0.04 * Math.sin(this.timeSec * 6.5);
        mat4ComposeTRS(this.modelMat, tr.x, tr.y + 0.01, tr.z, tr.rx, this.timeSec * 0.5, tr.rz, 1.05 * pulse, 0.12, 1.05 * pulse);
        gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
        this.drawMesh(this.meshes.medallion);
      }

      // 4. Floating Inlaid Gold Resonance Medallion (elevated sculptural golden coin!)
      if (tile.hasMedallion && !tile.medallionCollected && !tile.fallStarted) {
        const medX = tr.x + tile.medallionOffsetX;
        const bob = 0.24 + 0.06 * Math.sin(this.timeSec * 4.2 + tile.beat * 0.9);
        gl.uniform1i(this.uWorld.uObjectType, 2);
        gl.uniform3f(this.uWorld.uColorTrim, 0.99, 0.78, 0.26);
        gl.uniform3f(this.uWorld.uHalfSize, 0.52, 0.16, 0.52);
        mat4ComposeTRS(this.modelMat, medX, tr.y + bob, tr.z, 0.22, this.timeSec * 1.7 + tile.beat, 0, 0.52, 0.16, 0.52);
        gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
        this.drawMesh(this.meshes.medallion);
      }
    }
  }

  private renderObstacles(engine: GameEngine, obstacles: Obstacle[]): void {
    const beatF = engine.beatFloat;
    for (let i = 0; i < obstacles.length; i++) {
      this.drawObstacleGeometry(obstacles[i], beatF, false);
    }
  }

  private drawObstacleGeometry(obs: Obstacle, beatF: number, shadowOnly: boolean): void {
    const gl = this.gl;
    const b = getBiome(obs.biomeIndex);
    const wz = -obs.s;

    const setMat = (objType: number, trimOverride?: [number, number, number]) => {
      if (shadowOnly) return;
      gl.uniform1i(this.uWorld.uObjectType, objType);
      gl.uniform1i(this.uWorld.uMaterialId, obs.materialId);
      gl.uniform1i(this.uWorld.uTileKind, 0);
      gl.uniform3fv(this.uWorld.uColorPrimary, b.tilePrimary);
      gl.uniform3fv(this.uWorld.uColorSecondary, b.tileSecondary);
      gl.uniform3fv(this.uWorld.uColorTrim, trimOverride ?? b.tileTrim);
      gl.uniform3fv(this.uWorld.uColorAccent, b.tileAccent);
      gl.uniform4f(this.uWorld.uRipple, 0, 0, 99, 0);
    };

    const setModel = (m: Mat4, hx: number, hy: number, hz: number) => {
      if (shadowOnly) {
        gl.uniformMatrix4fv(this.uShadow.uModel, false, m);
      } else {
        gl.uniformMatrix4fv(this.uWorld.uModel, false, m);
        gl.uniform3f(this.uWorld.uHalfSize, hx, hy, hz);
      }
    };

    switch (obs.kind) {
      case 'pillar': {
        setMat(1);
        mat4ComposeTRS(this.modelMat, obs.x, obs.baseY, wz, 0, 0, 0, obs.halfWidth, obs.height, obs.halfWidth);
        setModel(this.modelMat, obs.halfWidth, obs.height, obs.halfWidth);
        this.drawMesh(this.meshes.column);
        break;
      }

      case 'barrier': {
        // Sculpted terracotta/stone relief wall with brushed brass top coping!
        setMat(1);
        const midY = obs.baseY + obs.bottomY + (obs.height - obs.bottomY) * 0.5;
        const wallH = obs.height - obs.bottomY;
        mat4ComposeTRS(this.modelMat, obs.x, midY, wz, 0, 0, 0, obs.halfWidth * 2, wallH, obs.halfDepth * 2);
        setModel(this.modelMat, obs.halfWidth, wallH * 0.5, obs.halfDepth);
        this.drawMesh(this.meshes.box);

        // Brass top coping trim
        if (!shadowOnly) {
          setMat(2, [0.92, 0.72, 0.30]);
          mat4ComposeTRS(this.modelMat, obs.x, obs.baseY + obs.height + 0.08, wz, 0, 0, 0, obs.halfWidth * 2 + 0.16, 0.16, obs.halfDepth * 2 + 0.14);
          setModel(this.modelMat, obs.halfWidth, 0.08, obs.halfDepth);
          this.drawMesh(this.meshes.box);
        }
        break;
      }

      case 'arch': {
        // Twin fluted piers + sculpted curved voussoir stone arch crown!
        setMat(1);
        const leftX = obs.x - obs.archOpenHalf - obs.archPierWidth * 0.5;
        const rightX = obs.x + obs.archOpenHalf + obs.archPierWidth * 0.5;
        const pierR = obs.archPierWidth * 0.52;
        const pierH = obs.height * 0.78;

        mat4ComposeTRS(this.modelMat, leftX, obs.baseY, wz, 0, 0, 0, pierR, pierH, pierR);
        setModel(this.modelMat, pierR, pierH, pierR);
        this.drawMesh(this.meshes.column);

        mat4ComposeTRS(this.modelMat, rightX, obs.baseY, wz, 0, 0, 0, pierR, pierH, pierR);
        setModel(this.modelMat, pierR, pierH, pierR);
        this.drawMesh(this.meshes.column);

        // Curved stone arch crown spanning across piers
        const crownHalfSpan = obs.archOpenHalf + obs.archPierWidth * 0.92;
        const crownH = obs.height * 0.42 + 0.65;
        mat4ComposeTRS(this.modelMat, obs.x, obs.baseY + pierH - 0.05, wz, 0, 0, 0, crownHalfSpan, crownH, obs.halfDepth * 2.1);
        setModel(this.modelMat, crownHalfSpan, crownH, obs.halfDepth);
        this.drawMesh(this.meshes.archCrown);

        // Hanging ceremonial brass wind-chimes cleanly attached inside the curved stone arch soffit!
        if (!shadowOnly && obs.archOpenHalf >= 2.5) {
          setMat(2, [0.95, 0.78, 0.32]);
          for (const side of [-1, 1]) {
            const chimeX = obs.x + side * (obs.archOpenHalf * 0.62);
            const normX = clamp(Math.abs(chimeX - obs.x) / crownHalfSpan, 0, 0.75);
            const soffitRatio = Math.sqrt(Math.max(0, 1 - (normX / 0.78) * (normX / 0.78)));
            const attachY = obs.baseY + pierH - 0.05 + soffitRatio * 0.68 * crownH + 0.06;
            const chimeLen = 0.85;
            const sway = Math.sin(this.timeSec * 2.4 + side * 1.3) * 0.07;

            // Hanging brass rod descending flush from the arch soffit
            mat4ComposeTRS(this.modelMat, chimeX, attachY - chimeLen * 0.5, wz, 0, 0, sway, 0.065, chimeLen, 0.065);
            setModel(this.modelMat, 0.04, chimeLen * 0.5, 0.04);
            this.drawMesh(this.meshes.box);

            // Gleaming sculpted bronze wind-bell finial at bottom tip
            mat4ComposeTRS(
              this.modelMat,
              chimeX + Math.sin(sway) * chimeLen * 0.5,
              attachY - chimeLen - 0.12,
              wz,
              0,
              0,
              0,
              0.17,
              0.20,
              0.17,
            );
            setModel(this.modelMat, 0.17, 0.20, 0.17);
            this.drawMesh(this.meshes.sphere);
          }
        }
        break;
      }

      case 'pendulum': {
        const { angle, bobX, bobY } = getPendulumState(obs, beatF);
        const pivotY = obs.baseY + obs.pivotHeight;
        const frameSpan = 4.1;

        // Overhead stone/brass frame piers outside playable deck
        setMat(1);
        for (const side of [-1, 1]) {
          mat4ComposeTRS(this.modelMat, obs.x + side * frameSpan, obs.baseY - 0.5, wz, 0, 0, 0, 0.38, obs.pivotHeight + 0.65, 0.38);
          setModel(this.modelMat, 0.38, obs.pivotHeight, 0.38);
          this.drawMesh(this.meshes.column);
        }
        // Overhead horizontal bronze beam
        setMat(2, [0.84, 0.65, 0.30]);
        mat4ComposeTRS(this.modelMat, obs.x, pivotY + 0.15, wz, 0, 0, 0, frameSpan * 2 + 0.6, 0.32, 0.36);
        setModel(this.modelMat, frameSpan, 0.16, 0.18);
        this.drawMesh(this.meshes.box);

        // Slender swinging brass rod from pivot to bob
        const armLen = obs.pivotHeight - 1.05;
        const rodMidX = obs.x + Math.sin(angle) * armLen * 0.5;
        const rodMidY = pivotY - Math.cos(angle) * armLen * 0.5;
        mat4ComposeTRS(this.modelMat, rodMidX, rodMidY, wz, 0, 0, angle, 0.11, armLen, 0.11);
        setModel(this.modelMat, 0.06, armLen * 0.5, 0.06);
        this.drawMesh(this.meshes.box);

        // Heavy faceted gleaming brass pendulum astrolabe bob!
        setMat(2, [0.97, 0.76, 0.28]);
        mat4ComposeTRS(this.modelMat, bobX, bobY, wz, Math.PI * 0.5, 0, angle, obs.bobRadius, 0.28, obs.bobRadius);
        setModel(this.modelMat, obs.bobRadius, 0.28, obs.bobRadius);
        this.drawMesh(this.meshes.medallion);
        break;
      }

      case 'piston': {
        const h = getPistonHeight(obs, beatF);
        if (h < 0.06) break;
        setMat(1);
        mat4ComposeTRS(this.modelMat, obs.x, obs.baseY + h * 0.5, wz, 0, 0, 0, obs.halfWidth * 2, h, obs.halfDepth * 2);
        setModel(this.modelMat, obs.halfWidth, h * 0.5, obs.halfDepth);
        this.drawMesh(this.meshes.box);

        if (!shadowOnly) {
          setMat(2, [0.92, 0.72, 0.30]);
          mat4ComposeTRS(this.modelMat, obs.x, obs.baseY + h + 0.05, wz, 0, 0, 0, obs.halfWidth * 2.04, 0.12, obs.halfDepth * 2.04);
          setModel(this.modelMat, obs.halfWidth, 0.06, obs.halfDepth);
          this.drawMesh(this.meshes.box);
        }
        break;
      }

      case 'sweeper': {
        const angle = getSweeperAngle(obs, beatF);
        // Central stone/brass pedestal
        setMat(1);
        mat4ComposeTRS(this.modelMat, obs.x, obs.baseY, wz, 0, 0, 0, 0.46, 1.55, 0.46);
        setModel(this.modelMat, 0.46, 1.55, 0.46);
        this.drawMesh(this.meshes.column);

        // Rotating horizontal brass astrolabe arm!
        setMat(2, [0.96, 0.75, 0.30]);
        const dirX = Math.cos(angle);
        const dirS = Math.sin(angle);
        const armMidX = obs.x + dirX * obs.armLength * 0.5;
        const armMidZ = wz - dirS * obs.armLength * 0.5;
        mat4ComposeTRS(this.modelMat, armMidX, obs.baseY + 1.05, armMidZ, 0, angle, 0, obs.armLength, 0.28, 0.26);
        setModel(this.modelMat, obs.armLength * 0.5, 0.14, 0.13);
        this.drawMesh(this.meshes.box);

        // Glowing brass finial orb at tip of sweeper arm
        const tipX = obs.x + dirX * obs.armLength;
        const tipZ = wz - dirS * obs.armLength;
        mat4ComposeTRS(this.modelMat, tipX, obs.baseY + 1.05, tipZ, 0, 0, 0, 0.32, 0.32, 0.32);
        setModel(this.modelMat, 0.32, 0.32, 0.32);
        this.drawMesh(this.meshes.sphere);
        break;
      }
    }
  }

  /**
   * Deterministic scenic parallax background: distant architectural viaduct arches,
   * towering stone monoliths, terraced sanctuaries, and soft sunlit clouds drifting below!
   */
  private renderBackdrop(engine: GameEngine): void {
    const gl = this.gl;
    const baseS = engine.marble.s;
    const biome = getBiome(engine.biomeIndex);

    // 1. Distant Monumental Architecture flanking both sides of the sky-viaduct
    gl.uniform1i(this.uWorld.uObjectType, 3);
    gl.uniform3fv(this.uWorld.uColorPrimary, this.curMonumentColor);
    gl.uniform3fv(this.uWorld.uColorSecondary, biome.tileSecondary);
    gl.uniform3fv(this.uWorld.uColorTrim, biome.tileTrim);
    gl.uniform3fv(this.uWorld.uColorAccent, biome.tileAccent);
    gl.uniform4f(this.uWorld.uRipple, 0, 0, 99, 0);

    const spacing = 26;
    const startIdx = Math.floor((baseS - 18) / spacing);
    const endIdx = Math.floor((baseS + 145) / spacing);

    for (let idx = startIdx; idx <= endIdx; idx++) {
      // Deterministic pseudo-random per monument slot
      const h1 = Math.sin(idx * 12.9898 + engine.seed * 0.13) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(idx * 78.233 + engine.seed * 0.37) * 43758.5453;
      const r2 = h2 - Math.floor(h2);

      for (const side of [-1, 1]) {
        const sPos = idx * spacing + (side > 0 ? spacing * 0.45 : 0);
        const xOff = side * (16.5 + r1 * 18.0 + (side > 0 ? 4.0 : 0));
        const baseY = this.camTrackY - 19.0 - r2 * 8.0;
        const towerH = 22.0 + r1 * 20.0;
        const wz = -sPos;

        if (biome.monumentStyle === 'pagoda') {
          // Tiered wooden & vermilion cantilevered Pagoda tower (solidly connected all the way to finial!)
          const w = 3.2 + r2 * 1.8;
          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.475, wz, 0, r1 * 0.3, 0, w * 0.62, towerH * 0.95, w * 0.62);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          gl.uniform3f(this.uWorld.uHalfSize, w * 0.3, towerH * 0.47, w * 0.3);
          this.drawMesh(this.meshes.box);

          // 3 sweeping overhanging eaves tiers tapering upward along the solid shaft
          for (let tier = 0; tier < 3; tier++) {
            const ty = baseY + towerH * (0.48 + tier * 0.21);
            const tw = w * (1.55 - tier * 0.28);
            mat4ComposeTRS(this.modelMat, xOff, ty, wz, 0, r1 * 0.3, 0, tw, 0.9, tw);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.box);
          }
          // Slender finial spire seated cleanly atop the top eave (column mesh spans y in [0..1]!)
          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.92, wz, 0, 0, 0, 0.34, 4.8, 0.34);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          this.drawMesh(this.meshes.column);
        } else if (biome.monumentStyle === 'kiln') {
          // Serene ceramic kiln dome & fluted celadon vessel column!
          if (idx % 2 === 0) {
            const rad = 3.2 + r1 * 2.2;
            mat4ComposeTRS(this.modelMat, xOff, baseY, wz, 0, 0, 0, rad * 0.72, towerH * 0.68, rad * 0.72);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            gl.uniform3f(this.uWorld.uHalfSize, rad, towerH, rad);
            this.drawMesh(this.meshes.column);

            mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.68, wz, 0, 0, 0, rad, rad * 0.88, rad);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.sphere);
          } else {
            mat4ComposeTRS(this.modelMat, xOff - 3.4, baseY, wz, 0, 0, 0, 1.25, towerH * 0.68, 1.25);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.column);
            mat4ComposeTRS(this.modelMat, xOff + 3.4, baseY, wz, 0, 0, 0, 1.25, towerH * 0.68, 1.25);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.column);
            mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.66, wz, 0, 0, 0, 4.9, 3.8, 2.3);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.archCrown);
          }
        } else if (biome.monumentStyle === 'observatory') {
          // Basalt monolith crowned with a slowly rotating bronze astrolabe disc!
          const w = 2.4 + r2 * 1.4;
          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.42, wz, 0, 0, 0, w, towerH * 0.84, w);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          gl.uniform3f(this.uWorld.uHalfSize, w * 0.5, towerH * 0.4, w * 0.5);
          this.drawMesh(this.meshes.box);

          // Slowly turning sculpted brass astrolabe wheel atop obelisk!
          gl.uniform1i(this.uWorld.uObjectType, 2);
          gl.uniform3fv(this.uWorld.uColorTrim, biome.tileTrim);
          const spin = this.timeSec * 0.35 * side + idx;
          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.88 + 2.6, wz, Math.PI * 0.5, spin, 0.3, 3.4, 0.42, 3.4);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          this.drawMesh(this.meshes.medallion);
          gl.uniform1i(this.uWorld.uObjectType, 3);
        } else if (biome.monumentStyle === 'aqueduct' || idx % 3 === 0) {
          // Colossal stone viaduct / double-tiered sandstone canyon aqueduct!
          mat4ComposeTRS(this.modelMat, xOff - 3.6, baseY, wz, 0, 0, 0, 1.35, towerH * 0.72, 1.35);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          gl.uniform3f(this.uWorld.uHalfSize, 1.35, towerH, 1.35);
          this.drawMesh(this.meshes.column);

          mat4ComposeTRS(this.modelMat, xOff + 3.6, baseY, wz, 0, 0, 0, 1.35, towerH * 0.72, 1.35);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          this.drawMesh(this.meshes.column);

          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.70, wz, 0, 0, 0, 5.1, 4.2, 2.5);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          this.drawMesh(this.meshes.archCrown);

          // Upper aqueduct tier for Ochre Canyon grandeur!
          if (biome.monumentStyle === 'aqueduct' && idx % 2 === 0) {
            mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.70 + 5.1, wz, 0, 0, 0, 11.2, 1.6, 2.6);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.box);
          }
        } else {
          // Sculpted stepped sanctuary spire / alabaster pavilion with golden finial orb!
          const w = 2.6 + r2 * 2.2;
          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH * 0.5, wz, 0, r1 * 0.6, 0, w, towerH, w);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          gl.uniform3f(this.uWorld.uHalfSize, w * 0.5, towerH * 0.5, w * 0.5);
          this.drawMesh(this.meshes.box);

          mat4ComposeTRS(this.modelMat, xOff, baseY + towerH + 2.1, wz, 0, r1 * 0.6, 0, w * 0.66, 4.2, w * 0.66);
          gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
          this.drawMesh(this.meshes.box);

          if (biome.monumentStyle === 'sanctuary' || biome.monumentStyle === 'conservatory') {
            gl.uniform1i(this.uWorld.uObjectType, 2);
            gl.uniform3fv(this.uWorld.uColorTrim, biome.tileTrim);
            mat4ComposeTRS(this.modelMat, xOff, baseY + towerH + 5.8 + Math.sin(this.timeSec + idx) * 0.35, wz, 0, 0, 0, 1.1, 1.1, 1.1);
            gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
            this.drawMesh(this.meshes.sphere);
            gl.uniform1i(this.uWorld.uObjectType, 3);
          }
        }
      }
    }

    // 2. Soft Volumetric-Style Cumulus Clouds floating peacefully in the sky valley below & alongside!
    gl.uniform1i(this.uWorld.uObjectType, 4);
    gl.uniform3fv(this.uWorld.uColorPrimary, this.curCloudColor);
    gl.uniform1f(this.uWorld.uAlpha, 0.92);

    const cloudStep = 22;
    const cStart = Math.floor((baseS - 12) / cloudStep);
    const cEnd = Math.floor((baseS + 150) / cloudStep);
    for (let idx = cStart; idx <= cEnd; idx++) {
      const h = Math.sin(idx * 45.164 + 3.17) * 29384.23;
      const r = h - Math.floor(h);
      const side = idx % 2 === 0 ? -1 : 1;
      const drift = Math.sin(this.timeSec * 0.14 + idx) * 2.5;
      const cx = side * (9.0 + r * 28.0) + drift;
      const cy = this.camTrackY - 8.5 - (idx % 3) * 3.8 + (r > 0.72 ? 17.5 : 0);
      const cz = -(idx * cloudStep);
      const scale = 3.2 + r * 3.8;
      mat4ComposeTRS(this.modelMat, cx, cy, cz, 0, r * 3.14, 0, scale, scale * 0.72, scale * 0.85);
      gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
      gl.uniform3f(this.uWorld.uHalfSize, scale, scale, scale);
      this.drawMesh(this.meshes.cloud);
    }
    gl.uniform1f(this.uWorld.uAlpha, 1.0);
  }

  private updateParticles(engine: GameEngine, dt: number): void {
    const m = engine.marble;

    // Gentle ambient drifting sunlit dust motes / blossom petals!
    this.ambientSpawnAcc += dt;
    if (this.ambientSpawnAcc >= 0.08 && this.particles.length < 180) {
      this.ambientSpawnAcc = 0;
      this.particles.push({
        x: m.x + (Math.random() - 0.5) * 18.0,
        y: this.camTrackY + 0.5 + Math.random() * 6.5,
        z: -(m.s + 6 + Math.random() * 34),
        vx: engine.windAccel * 0.55 + (Math.random() - 0.5) * 0.7,
        vy: -0.25 + (Math.random() - 0.5) * 0.4,
        vz: (Math.random() - 0.5) * 0.6,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        vrx: (Math.random() - 0.5) * 3,
        vry: (Math.random() - 0.5) * 3,
        sx: 0.08,
        sy: 0.04,
        sz: 0.11,
        age: 0,
        life: 2.2 + Math.random() * 1.2,
        gravity: 0.08,
        color: [...this.curMoteColor],
        glow: [...this.curSunColor],
      });
    }

    // Streaming visible golden/ivory crosswind ribbons whenever wind is active!
    if (Math.abs(engine.windAccel) > 0.8) {
      this.windSpawnAcc += dt;
      if (this.windSpawnAcc >= 0.045 && this.particles.length < 220) {
        this.windSpawnAcc = 0;
        const dir = Math.sign(engine.windAccel);
        this.particles.push({
          x: -dir * (7.5 + Math.random() * 3.0),
          y: this.camTrackY + 0.4 + Math.random() * 3.2,
          z: -(m.s + 2 + Math.random() * 28),
          vx: dir * (11.0 + Math.abs(engine.windAccel) * 0.9),
          vy: (Math.random() - 0.5) * 0.4,
          vz: 0,
          rx: 0,
          ry: 0,
          vrx: 0,
          vry: 0,
          sx: 1.45,
          sy: 0.032,
          sz: 0.055,
          age: 0,
          life: 1.05,
          gravity: 0,
          color: [1.0, 0.95, 0.82],
          glow: [1.0, 0.88, 0.58],
        });
      }
    }

    // Integrate active particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
    }

    // Update subtle gilded-porcelain marble parabolic flight trail
    if (engine.status === 'playing') {
      this.trailSpawnAcc += dt;
      if (this.trailSpawnAcc >= 0.022) {
        this.trailSpawnAcc = 0;
        this.trail.push({ x: m.x, y: m.y + MARBLE_RADIUS, z: -m.s, age: 0 });
        if (this.trail.length > 14) this.trail.shift();
      }
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age += dt;
      if (this.trail[i].age >= 0.28) this.trail.splice(i, 1);
    }
  }

  private renderTrail(engine: GameEngine): void {
    if (this.trail.length < 2) return;
    const gl = this.gl;
    const m = engine.marble;
    const isRes = m.arcSpanBeats === 2;
    const boost = isRes ? 1.45 : 0.75 + m.resonanceGlow * 0.55;

    gl.uniform1i(this.uWorld.uObjectType, 5);
    this.boundVao = this.meshes.octa.vao;
    gl.bindVertexArray(this.meshes.octa.vao);

    for (let i = 0; i < this.trail.length - 1; i++) {
      const pt = this.trail[i];
      const life = clamp(1 - pt.age / 0.28, 0, 1);
      const rad = 0.13 * life * boost;
      if (rad < 0.015) continue;
      const col = isRes ? [1.0, 0.82, 0.34] : [0.96, 0.90, 0.72];
      const glow = isRes ? [1.0, 0.88, 0.45] : [0.92, 0.76, 0.36];
      gl.uniform3f(this.uWorld.uColorPrimary, col[0], col[1], col[2]);
      gl.uniform3f(this.uWorld.uColorTrim, glow[0], glow[1], glow[2]);
      mat4ComposeTRS(this.modelMat, pt.x, pt.y, pt.z, pt.age * 8, pt.age * 11, 0, rad, rad, rad * 1.4);
      gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
      gl.drawElements(gl.TRIANGLES, this.meshes.octa.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  private renderParticles(): void {
    if (this.particles.length === 0) return;
    const gl = this.gl;
    gl.uniform1i(this.uWorld.uObjectType, 5);
    this.boundVao = this.meshes.octa.vao;
    gl.bindVertexArray(this.meshes.octa.vao);

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const t = p.age / p.life;
      const scaleFade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      gl.uniform3fv(this.uWorld.uColorPrimary, p.color);
      gl.uniform3fv(this.uWorld.uColorTrim, p.glow);
      mat4ComposeTRS(
        this.modelMat,
        p.x,
        p.y,
        p.z,
        p.rx,
        p.ry,
        0,
        p.sx * scaleFade,
        p.sy * scaleFade,
        p.sz * scaleFade,
      );
      gl.uniformMatrix4fv(this.uWorld.uModel, false, this.modelMat);
      gl.drawElements(gl.TRIANGLES, this.meshes.octa.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  private renderMarble(engine: GameEngine, camPos: Vec3): void {
    const gl = this.gl;
    const m = engine.marble;

    gl.useProgram(this.marbleProg);
    gl.uniformMatrix4fv(this.uMarble.uViewProj, false, this.viewProjMat);
    gl.uniform3fv(this.uMarble.uCamPos, camPos);
    gl.uniform2f(this.uMarble.uBend, this.bendX, this.bendY);
    gl.uniform3fv(this.uMarble.uSunDir, this.curSunDir);
    gl.uniform3fv(this.uMarble.uSunColor, this.curSunColor);
    gl.uniform3fv(this.uMarble.uSkyZenith, this.curSkyZenith);
    gl.uniform3fv(this.uMarble.uSkyHorizon, this.curSkyHorizon);
    gl.uniform3fv(this.uMarble.uAmbientGround, this.curAmbientGround);
    gl.uniform1f(this.uMarble.uResonanceGlow, m.resonanceGlow);

    const sqY = m.squash;
    const sqXZ = 1 / Math.sqrt(Math.max(0.45, sqY));
    mat4ComposeTRS(
      this.modelMat,
      m.x,
      m.y + MARBLE_RADIUS * sqY,
      -m.s,
      -m.rollPitch,
      0,
      m.rollBank,
      MARBLE_RADIUS * sqXZ,
      MARBLE_RADIUS * sqY,
      MARBLE_RADIUS * sqXZ,
    );
    gl.uniformMatrix4fv(this.uMarble.uModel, false, this.modelMat);
    this.drawMesh(this.meshes.sphere);
  }

  private drawMesh(mesh: GpuMesh): void {
    const gl = this.gl;
    if (this.boundVao !== mesh.vao) {
      this.boundVao = mesh.vao;
      gl.bindVertexArray(mesh.vao);
    }
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
}

export { STEP_S };
