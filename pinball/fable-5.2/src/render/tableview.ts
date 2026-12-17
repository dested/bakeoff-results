// Builds and animates everything that sits on one playfield, from the same Layout the physics uses.
import * as THREE from 'three';
import { BALL_R, dropPositions, heading, pathAt, rampHalfWidth, rampZ, tessellate, type Layout } from '../sim/layout';
import type { Fx, Game, Program } from '../sim/game';
import type { BumperSpec, FlasherSpec, LightSpec, PropPart, PropSpec, Vec2 } from '../sim/spec';
import { batOutline, Builder, circle, fixWinding, lathe, offsetOutline, plate, slab, stations, sweep, type Station } from './geom';
import { canvas, drawText, fontCss, giBulbs, paintPlayfield, type PlayfieldArt } from './art';

const V = THREE.Vector3;
const SHAPES = ['circle', 'arrow', 'triangle', 'rect', 'star', 'diamond', 'bar', 'hex'];
export interface ViewAssets { playfield: HTMLImageElement | null; plastics: HTMLImageElement | null; plates: Map<string, HTMLImageElement> }

const METAL: Record<string, [string, number]> = { chrome: ['#dfe4ea', 0.12], brass: ['#e8b558', 0.2], copper: ['#e0865a', 0.22], black: ['#2a2c30', 0.35] };

interface Wiggle { o: THREE.Object3D; kind: string; t: number; amp: number; base: THREE.Vector3; rot: THREE.Euler }

export class TableView {
  readonly group = new THREE.Group();
  readonly L: Layout;
  balls: THREE.Mesh[] = [];
  ballMat: THREE.MeshStandardMaterial[] = [];
  playfield!: THREE.Mesh;
  reflectUniforms = { uReflect: { value: null as THREE.Texture | null }, uReflectM: { value: new THREE.Matrix4() }, uReflectK: { value: 0 } };
  gi = 1; giGoal = 1;
  private giU = { value: 1 };
  private flip: THREE.Object3D[] = [];
  private drops = new Map<string, { o: THREE.Object3D; y: number }>();
  private spinners = new Map<number, THREE.Object3D>();
  private bumpers = new Map<number, { ring: THREE.Object3D; glow: THREE.MeshStandardMaterial; t: number }>();
  private targets = new Map<number, { o: THREE.Object3D; t: number; hx: number; hz: number }>();
  private slings = new Map<number, { band: THREE.Mesh; base: Float32Array; amt: Float32Array; nx: number; ny: number; t: number; mat: THREE.MeshStandardMaterial }>();
  private rollers = new Map<number, { o: THREE.Object3D; t: number }>();
  private flashers = new Map<number, { mat: THREE.MeshStandardMaterial; halo: THREE.Sprite; t: number; n: number; color: THREE.Color; at: Vec2; z: number }>();
  private props = new Map<number, Wiggle & { idle: string; tubes: { mesh: THREE.Mesh; base: Float32Array; amp: number; len: Float32Array }[]; glow: THREE.MeshStandardMaterial[] }>();
  private gates: { el: number; o: THREE.Object3D; t: number }[] = [];
  private inserts!: { level: THREE.InstancedBufferAttribute; color: THREE.InstancedBufferAttribute; cur: Float32Array; goal: Float32Array; lights: LightSpec[]; base: THREE.Color[] };
  private show = { name: '', t: 0 };
  private mats: THREE.Material[] = []; private texs: THREE.Texture[] = [];
  /** Flashes of real light come from a small pool the scene owns. */
  onLight: (x: number, y: number, z: number, color: THREE.ColorRepresentation, peak: number, decay: number) => void = () => {};
  private shadowBlob!: THREE.Mesh[];
  private time = 0;
  art!: PlayfieldArt;

  constructor(readonly P: Program, private A: ViewAssets, private env: THREE.Texture, px = 4) {
    this.L = P.L;
    this.build(px);
  }

  /** Every solid uses the same maps (white if unused), so they all share one shader with the cabinet: the page opens cold. */
  private std(o: THREE.MeshStandardMaterialParameters) { const w = white(); const m = new THREE.MeshStandardMaterial({ envMap: this.env, map: w, emissiveMap: w, roughnessMap: w, ...o }); this.mats.push(m); return m; }
  private tex(c: HTMLCanvasElement, srgb = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.texs.push(t); return t; }

  // ---------------------------------------------------------------- build
  private build(px: number) {
    const { L } = this, { W, H, spec } = L, c = spec.theme.colors;
    const [mc, mr] = METAL[c.metal ?? 'chrome'];
    const trim = this.std({ color: mc, metalness: 1, roughness: mr });
    const steel = this.std({ color: '#cfd4da', metalness: 1, roughness: 0.2 });
    const dark = this.std({ color: '#0b0c0e', metalness: 0.2, roughness: 0.6 });
    const rubber = this.std({ color: c.rubber ?? '#e9e6df', metalness: 0, roughness: 0.62 });
    const woodM = this.std({ color: new THREE.Color(c.cabinet ?? c.base).lerp(new THREE.Color('#1a120c'), 0.35), metalness: 0, roughness: 0.35 });
    const post = this.std({ color: new THREE.Color(c.primary).lerp(new THREE.Color('#ffffff'), 0.15), metalness: 0, roughness: 0.25, emissive: c.primary, emissiveIntensity: 0.18 });
    const B = new Builder();

    // --- playfield
    this.art = paintPlayfield(L, this.A.playfield, this.A.plastics, px);
    const map = this.tex(this.art.albedo), gi = this.tex(this.art.gi), ao = this.tex(this.art.ao, false), plas = this.tex(this.art.plastics);
    const pfg = new THREE.PlaneGeometry(W, H); pfg.rotateX(-Math.PI / 2); pfg.translate(W / 2, 0, H / 2);
    pfg.setAttribute('uv1', pfg.attributes.uv);
    const pm = new THREE.MeshPhysicalMaterial({ map, aoMap: ao, aoMapIntensity: 1, lightMap: gi, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMap: this.env, envMapIntensity: 0.55 });
    this.mats.push(pm);
    pm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.reflectUniforms, { uGI: this.giU });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vRef; uniform mat4 uReflectM;').replace('#include <project_vertex>', '#include <project_vertex>\nvRef = uReflectM * modelMatrix * vec4(transformed,1.0);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRef; uniform sampler2D uReflect; uniform float uReflectK; uniform float uGI;')
        .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('lightMapTexel.rgb * lightMapIntensity', 'lightMapTexel.rgb * lightMapIntensity * uGI'))
        .replace('#include <opaque_fragment>', `
          if (uReflectK > 0.0) {
            vec2 ruv = vRef.xy / vRef.w; vec3 rc = vec3(0.0);
            rc += textureLod(uReflect, ruv, 0.6).rgb * 0.6; rc += textureLod(uReflect, ruv, 2.5).rgb * 0.4;
            float f = 0.045 + 0.75 * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);
            outgoingLight += min(rc, vec3(6.0)) * f * uReflectK;
          }
          #include <opaque_fragment>`);
    };
    pm.lightMapIntensity = 4.5;
    this.playfield = new THREE.Mesh(pfg, pm); this.playfield.receiveShadow = true; this.group.add(this.playfield);

    // --- corners outside the arch, and the metal rail along it
    const arch = tessellate(L.paths[0]!).filter((p) => p[1] < L.arch + 1);
    const cornerMat = this.std({ color: new THREE.Color(c.cabinet ?? c.base).multiplyScalar(0.7), metalness: 0.1, roughness: 0.3 });
    for (const left of [true, false]) {
      const half = arch.filter((p) => (left ? p[0] <= W / 2 : p[0] >= W / 2)); if (half.length < 3) continue;
      half.sort((a, b) => a[0] - b[0]);
      const sh: Vec2[] = left ? [[0, 0], [half[half.length - 1][0], 0], ...half.slice().reverse()] : [[W, 0], ...half.slice().reverse(), [half[0][0], 0]];
      B.add(cornerMat, plate(sh, 0, 36, W, H, 1));
    }
    const rail = stations(tessellate(L.paths[0]!).filter((p, i, all) => !(p[1] >= H - 1 && all[(i + 1) % all.length][1] >= H - 1)).filter((p) => p[1] < H - 60));
    B.add(steel, sweep(rail, slab(-1.2, 1.2, 0, 27, 0.5)));

    // --- elements
    const plasticM = this.std({ map: plas, color: '#ffffff', metalness: 0, roughness: 0.16, emissive: '#ffffff', emissiveMap: plas, emissiveIntensity: 0.4 });
    this.plasticMat = plasticM;
    const nut = lathe([[0, 5], [2.4, 4.6], [3, 3], [3.4, 2.6], [3.6, 0]], 10), nutAt: Vec2[] = [];
    L.els.forEach((e, i) => {
      switch (e.type) {
        case 'wall': {
          if (e.hidden || e.id === '_outer') break;
          const pts = tessellate(L.paths[i]!), z0 = e.z ?? 0, h = e.height ?? 30, mat = e.material ?? (e.closed ? 'wood' : 'metal');
          if (e.closed) {
            const open = pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01 ? pts.slice(0, -1) : pts;
            if (mat === 'rubber') {
              const inner = offsetOutline(open, -3.2);
              B.add(rubber, sweep(stations(inner, 0, true), circle(0, 13, 3.4, 8), true));
              // posts where the outline turns
              const st = stations(open, 0, true);
              st.forEach((q, k) => { const a = st[(k + st.length - 1) % st.length], b = st[(k + 1) % st.length]; const t = Math.abs((q.x - a.x) * (b.y - q.y) - (q.y - a.y) * (b.x - q.x)) / (Math.hypot(q.x - a.x, q.y - a.y) * Math.hypot(b.x - q.x, b.y - q.y) || 1); if (t > 0.3) { const p = offsetOutline(open, -6.5)[k]; B.add(post, lathe([[0, 27], [3, 27], [3, 20], [4.4, 19], [4.4, 8], [3.4, 7], [3.4, 3], [5.4, 2], [5.4, 0]], 14), p[0], p[1]); nutAt.push(p); } });
              if (!e.bare) B.add(plasticM, plate(offsetOutline(open, 1.2), 27, 29.6, W, H, 0.6));
            } else {
              const body = mat === 'metal' ? steel : mat === 'plastic' ? post : woodM;
              B.add(body, sweep(stations(offsetOutline(open, 0.5), 0, true), slab(-1, 0.4, z0, z0 + h - 2.5, 0.4), true));
              if (!e.bare) B.add(plasticM, plate(offsetOutline(open, 1), z0 + h - 2.6, z0 + h, W, H, 0.6)); else B.add(body, plate(open, z0 + h - 2, z0 + h, W, H, 0.5));
            }
          } else {
            const t = (e.thickness ?? { rubber: 8, metal: 2.5, wood: 8, plastic: 4 }[mat]) / 2;
            const m = mat === 'metal' ? steel : mat === 'wood' ? (e.color ? this.std({ color: e.color, roughness: 0.35 }) : woodM) : mat === 'rubber' ? rubber : post;
            B.add(m, sweep(stations(pts, z0), mat === 'rubber' ? circle(0, 13, t, 8) : slab(-t, t, 0, h - 4, Math.min(0.9, t * 0.6))));
            for (const p of [pts[0], pts[pts.length - 1]]) if (t > 1.5 || mat === 'rubber') B.add(mat === 'rubber' ? post : m, lathe([[0, h - 4], [t * 0.7, h - 4], [t, h - 5], [t, 0]], 14), p[0], p[1]);
          }
          break;
        }
        case 'post': {
          const r = e.r ?? 8;
          if (r < 4) B.add(steel, lathe([[0, 25], [r * 0.7, 24.6], [r, 23], [r, 0]], 12), e.at[0], e.at[1]);
          else {
            B.add(rubber, lathe([[r * 0.6, 20], [r * 0.92, 19], [r, 17], [r, 9], [r * 0.92, 7], [r * 0.6, 6]], 20), e.at[0], e.at[1]);
            B.add(e.color ? this.std({ color: e.color, roughness: 0.3 }) : post, lathe([[0, 28], [r * 0.45, 28], [r * 0.6, 26], [r * 0.6, 20], [r * 0.5, 19], [r * 0.5, 6], [r * 0.85, 5], [r * 0.95, 3], [r * 0.95, 0]], 18), e.at[0], e.at[1]);
            B.add(steel, nut.clone(), e.at[0], e.at[1], 27);
          }
          break;
        }
        case 'bumper': this.bumper(i, e, B, steel, rubber); break;
        case 'sling': {
          const P3: Vec2[] = [e.a, e.b, e.back];
          const outline = roundTri(P3, 6);
          B.add(plasticM, plate(outline, 27, 29.6, W, H, 0.6));
          for (const p of P3) { B.add(post, lathe([[0, 27], [3, 27], [3, 18], [3, 7], [5, 3], [5, 0]], 14), p[0], p[1]); B.add(steel, nut.clone(), p[0], p[1], 29); }
          // rubber band, subdivided on the kicking face so it can stretch
          const ring: Vec2[] = [], amt: number[] = []; const nx = e.b[1] - e.a[1], ny = -(e.b[0] - e.a[0]), nl = Math.hypot(nx, ny);
          const side = (e.a[0] - e.back[0]) * nx + (e.a[1] - e.back[1]) * ny > 0 ? 1 : -1;
          for (let k = 0; k <= 16; k++) { const u = k / 16; ring.push([e.a[0] + (e.b[0] - e.a[0]) * u, e.a[1] + (e.b[1] - e.a[1]) * u]); amt.push(Math.sin(Math.PI * u)); }
          ring.push([(e.b[0] + e.back[0]) / 2, (e.b[1] + e.back[1]) / 2], e.back, [(e.a[0] + e.back[0]) / 2, (e.a[1] + e.back[1]) / 2]); amt.push(0, 0, 0);
          const prof = circle(0, 13, 3.2, 8), st = stations(offsetOutline(ring, 1.5), 0, true), geo = sweep(st, prof, true);
          const mat = rubber, band = new THREE.Mesh(geo, mat); band.castShadow = true; this.group.add(band);
          const full = new Float32Array(geo.attributes.position.count); for (let a = 0; a < amt.length; a++) for (let b = 0; b < prof.length; b++) full[a * prof.length + b] = amt[a];
          this.slings.set(i, { band, base: Float32Array.from(geo.attributes.position.array), amt: full, nx: (nx / nl) * side, ny: (ny / nl) * side, t: 0, mat });
          break;
        }
        case 'flipper': this.flipper(i, e.color ?? c.flipper ?? '#f5f2ea', c.flipperRubber ?? c.secondary, steel); break;
        case 'target': {
          const g = new THREE.Group(), w = (e.width ?? 30) / 2, b = new Builder(), [hx, hy] = heading(e.facing);
          const face = this.faceMat(e.color ?? c.accent, e.label);
          b.add(steel, new THREE.BoxGeometry(w * 1.2, 24, 2), 0, -4, 12);
          const pl = new THREE.BoxGeometry(w * 2, 22, 4); b.add(dark, pl, 0, 0.4, 15);
          b.build(g); const f = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 - 2, 20), face); f.position.set(0, 15, 2.6); g.add(f);
          g.position.set(e.at[0] + hx * 2, 0, e.at[1] + hy * 2); g.rotation.y = Math.PI - (e.facing * Math.PI) / 180; this.group.add(g); this.targets.set(i, { o: g, t: 0, hx, hz: hy }); break;
        }
        case 'drops': {
          const ps = dropPositions(e), w = (e.width ?? 25), ry = Math.PI - (e.facing * Math.PI) / 180;
          ps.forEach((p, k) => {
            const g = new THREE.Group(), b = new Builder(); b.add(this.dropBody(e.color ?? c.secondary), new THREE.BoxGeometry(w, 30, 4.6), 0, 0, 13); b.build(g);
            const f = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 24), this.faceMat(e.color ?? c.secondary, e.labels?.[k] ?? '')); f.position.set(0, 14, 2.5); g.add(f);
            g.position.set(p.x, 0, p.y); g.rotation.y = ry; this.group.add(g); this.drops.set(i + ':' + k, { o: g, y: 0 });
          });
          break;
        }
        case 'rollover': {
          const g = new THREE.Group(), [hx, hy] = heading(e.heading ?? 180);
          if (e.style === 'star') { const m = new THREE.Mesh(lathe([[0, 2.6], [6, 2.2], [8, 0]], 20), post); g.add(m); }
          else { const pts: Station[] = []; for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push({ x: hx * (u - 0.5) * 30, y: hy * (u - 0.5) * 30, z: Math.sin(Math.PI * u) * 5 - 0.6, nx: -hy, ny: hx }); } g.add(new THREE.Mesh(sweep(pts, circle(0, 0, 0.9, 6)), steel)); }
          g.position.set(e.at[0], 0, e.at[1]); this.group.add(g); this.rollers.set(i, { o: g, t: 0 }); break;
        }
        case 'spinner': {
          const [hx, hy] = heading(e.heading), w = e.width ?? 44, ry = Math.PI - (e.heading * Math.PI) / 180;
          const bx = -hy, by = hx;
          for (const k of [-1, 1]) B.add(steel, new THREE.BoxGeometry(1.4, 34, 6), e.at[0] + bx * (w / 2) * k, e.at[1] + by * (w / 2) * k, 17, ry);
          B.add(steel, new THREE.CylinderGeometry(0.8, 0.8, w, 8).rotateZ(Math.PI / 2), e.at[0], e.at[1], 31, ry);
          const g = new THREE.Group(), in_ = new THREE.Group(); const pm = this.std({ color: '#fff', map: this.labelTex(e.label ?? '★', e.color ?? c.secondary, 2, '#fff'), roughness: 0.35 });
          const m = new THREE.Mesh(new THREE.BoxGeometry(w - 5, 24, 1.2), pm); m.castShadow = true; in_.add(m); g.add(in_); g.position.set(e.at[0], 31, e.at[1]); g.rotation.y = ry; this.group.add(g); this.spinners.set(i, in_); break;
        }
        case 'gate': {
          const g = new THREE.Group(), len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]); const b = new Builder();
          b.add(steel, new THREE.CylinderGeometry(0.9, 0.9, len, 8).rotateZ(Math.PI / 2)); for (const k of [-0.3, 0.3]) b.add(steel, new THREE.CylinderGeometry(0.8, 0.8, 18, 6), len * k, 0, -9);
          b.add(steel, new THREE.CylinderGeometry(0.8, 0.8, len * 0.62, 6).rotateZ(Math.PI / 2), 0, 0, -18); b.build(g);
          const o = new THREE.Group(); o.add(g); o.position.set((e.a[0] + e.b[0]) / 2, 28, (e.a[1] + e.b[1]) / 2); o.rotation.y = -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]); this.group.add(o); this.gates.push({ el: i, o: g, t: 0 }); break;
        }
        case 'kicker': {
          const r = e.r ?? 16, m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), this.holeMat()); m.position.set(e.at[0], 0.25, e.at[1]); this.group.add(m);
          B.add(trim, new THREE.TorusGeometry(r + 0.6, 1.3, 8, 48).rotateX(Math.PI / 2), e.at[0], e.at[1], 0.3); break;
        }
        case 'ramp': this.ramp(i, e.color ?? c.plastic ?? c.primary, trim, steel, B); break;
        case 'flasher': this.flasher(i, e, trim); break;
        case 'prop': this.prop(i, e); break;
      }
    });
    for (const p of nutAt) B.add(steel, nut.clone(), p[0], p[1], 29);
    // bulbs you can actually see under the plastics
    const bulb = this.std({ color: '#fff3d8', emissive: c.gi ?? '#ffd9a0', emissiveIntensity: 5, roughness: 0.3 }); this.bulbMat = bulb;
    for (const b of giBulbs(L)) if (!L.els.some((e) => (e.type === 'bumper' || e.type === 'post') && Math.hypot(e.at[0] - b[0], e.at[1] - b[1]) < 3) && !L.els.some((e) => e.type === 'rollover' && Math.hypot(e.at[0] - b[0], e.at[1] - b[1]) < 30)) B.add(bulb, lathe([[0, 12], [1.6, 11.2], [2.5, 8.5], [2.2, 6], [1.5, 4], [1.5, 0]], 8), b[0], b[1]);
    this.apron(B, dark, steel);
    B.build(this.group);
    this.buildInserts();
    this.buildBalls();
  }
  private plasticMat!: THREE.MeshStandardMaterial; private bulbMat!: THREE.MeshStandardMaterial;
  private holeM: THREE.Material | null = null;
  private holeMat() {
    if (this.holeM) return this.holeM; const [c, g] = canvas(128, 128);
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); const s = g.createRadialGradient(64, 92, 30, 64, 60, 66); s.addColorStop(0, '#000'); s.addColorStop(0.75, '#060708'); s.addColorStop(0.93, '#3b3f45'); s.addColorStop(1, '#8d949c'); g.fillStyle = s; g.fillRect(0, 0, 128, 128);
    return (this.holeM = this.std({ map: this.tex(c), roughness: 0.5, metalness: 0.3 }));
  }
  private bodies = new Map<string, THREE.MeshStandardMaterial>();
  private dropBody(color: string) { let m = this.bodies.get(color); if (!m) { m = this.std({ color, roughness: 0.35, emissive: color, emissiveIntensity: 0.12 }); this.bodies.set(color, m); } return m; }
  private labelTex(text: string, bg: string, aspect: number, fg: string) {
    const [c, g] = canvas(Math.round(128 * aspect), 128), w = c.width; g.fillStyle = bg; g.fillRect(0, 0, w, 128); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, 112);
    if (text) { let s = 84; g.font = fontCss(this.L.spec.theme.font?.title, s); const m = g.measureText(text).width; if (m > w - 34) { s *= (w - 34) / m; } drawText(g, { text, at: [w / 2, 68], size: s, color: fg, outline: 'rgba(0,0,0,.55)' }, this.L.spec.theme.font?.title); }
    else { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(w / 2, 64, 26, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(w / 2, 64, 15, 0, 7); g.fill(); }
    return this.tex(c);
  }
  private faceMat(color: string, label?: string) { const map = this.labelTex(label ?? '', color, 1.15, '#fff'); return this.std({ map, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.16, roughness: 0.3 }); }

  private bumper(i: number, e: BumperSpec, B: Builder, steel: THREE.Material, rubber: THREE.Material) {
    const r = e.r ?? 27, c = this.L.spec.theme.colors, color = e.color ?? c.secondary, x = e.at[0], y = e.at[1];
    const skirt = this.dropBody('#f1ede4'), glow = this.std({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.25 });
    B.add(skirt, lathe([[r * 0.7, 6], [r + 1, 4.5], [r + 3, 3], [r + 2, 1.6], [r * 0.7, 0.5]], 40), x, y);
    B.add(glow, lathe([[r * 0.66, 34], [r * 0.66, 6], [r * 0.66, 0]], 32), x, y);
    void rubber;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 1.9, 10, 48).rotateX(Math.PI / 2), steel); ring.position.set(x, 24, y); ring.castShadow = true; this.group.add(ring);
    // cap: printed, translucent, lit from inside
    const [cv, g] = canvas(256, 256); g.fillStyle = color; g.fillRect(0, 0, 256, 256); g.translate(128, 128);
    for (let k = 0; k < 16; k++) { g.rotate(Math.PI / 8); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-14, -128); g.lineTo(14, -128); g.fill(); }
    g.fillStyle = c.base; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); g.strokeStyle = c.accent; g.lineWidth = 7; g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0);
    drawText(g, { text: e.label ?? '', at: [128, 134], size: (e.label ?? '').length > 3 ? 46 : 74, color: '#fff' }, this.L.spec.theme.font?.title);
    const t = this.tex(cv), cap = this.std({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.18 });
    const R = r + 5, cg = lathe([[0, 49], [R * 0.55, 48.4], [R * 0.86, 46], [R, 42], [R, 39], [R * 0.95, 37.5], [0, 37.5]], 48), p = cg.attributes.position, uv = cg.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setXY(k, 0.5 + p.getX(k) / (2 * R), 0.5 - p.getZ(k) / (2 * R));
    const cm = new THREE.Mesh(cg, cap); cm.position.set(x, 0, y); cm.castShadow = true; this.group.add(cm);
    for (const k of [-1, 1]) B.add(steel, lathe([[0, 2], [2.2, 1.4], [2.6, 0]], 10), x + k * R * 0.72, y, 47);
    this.bumpers.set(i, { ring, glow: cap, t: 0 }); (cap as any).inner = glow;
  }

  private flipper(i: number, color: string, band: string, steel: THREE.Material) {
    const f = this.L.flippers.find((q) => q.el === i)!, g = new THREE.Group(), b = new Builder();
    const bat = this.std({ color, roughness: 0.22, metalness: 0 }), rub = this.std({ color: band, roughness: 0.55 });
    b.add(bat, plate(batOutline(f.L, f.rb - 2.6, f.rt - 2.4), 3, 25, 100, 100, 1.4));
    b.add(rub, plate(batOutline(f.L, f.rb, f.rt), 7, 20, 100, 100, 1.2));
    b.add(steel, lathe([[0, 27.4], [3, 27], [4, 25.5], [4, 24]], 18));
    b.build(g); g.position.set(f.x, 0, f.y); this.group.add(g); this.flip.push(g);
  }

  private ramp(i: number, color: string, trim: THREE.Material, steel: THREE.Material, B: Builder) {
    const g = this.L.ramps[i]!, st: Station[] = [], n = Math.ceil(g.len / 7);
    const hw: number[] = [];
    for (let k = 0; k <= n; k++) { const s = (g.len * k) / n, p = pathAt(g.segs, s); st.push({ x: p.x, y: p.y, z: rampZ(g, s), nx: -p.ty, ny: p.tx, scale: 1 }); hw.push(rampHalfWidth(g, s)); }
    const off = (u: number, v: number): Station[] => st.map((q, k) => ({ ...q, x: q.x + q.nx * (hw[k] - g.width / 2) * Math.sign(u), y: q.y + q.ny * (hw[k] - g.width / 2) * Math.sign(u), z: q.z + v * 0 }));
    const w = g.width / 2;
    if (g.style === 'wire') {
      for (const u of [-9, 9]) B.add(trim, sweep(st, circle(u, 1.2, 1.7, 8)));
      for (const u of [-(w + 1.6), w + 1.6]) B.add(trim, sweep(off(u, 0), circle(u, 15, 1.7, 8)));
      for (let s = 14; s < g.len - 6; s += 46) {
        const p = pathAt(g.segs, s), z = rampZ(g, s), nx = -p.ty, ny = p.tx, R = w + 3.4, h: THREE.Vector3[] = [];
        for (let k = 0; k <= 16; k++) { const a = Math.PI * (k / 16); const u = -Math.cos(a) * R, v = 15 - Math.sin(a) * 17.6; h.push(new V(p.x + nx * u, z + v, p.y + ny * u)); }
        B.add(trim, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(h), 18, 1.25, 6));
      }
      return;
    }
    const clear = this.std({ color, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, emissive: color, emissiveIntensity: 0.12, envMapIntensity: 1.6 });
    const edge = this.std({ color, roughness: 0.2, emissive: color, emissiveIntensity: 0.75 }); this.rampEdges.push(edge);
    const side = (u: number) => off(u, 0);
    const bb = new Builder();
    bb.add(clear, sweep(st, slab(-w, w, -1.6, 0, 0.2)));
    for (const u of [-1, 1]) { bb.add(clear, sweep(side(u), slab(Math.min(u * w, u * (w + 2)), Math.max(u * w, u * (w + 2)), 0, 21, 0.3))); B.add(edge, sweep(side(u), circle(u * (w + 1), 21.6, 1.5, 8))); B.add(edge, sweep(side(u), circle(u * (w + 1), -1.2, 1.1, 6))); }
    bb.build(this.group, { cast: false });
    // steel entry flap
    const flap = st.filter((_, k) => (g.len * k) / n < 26); if (flap.length > 1) B.add(steel, sweep(flap.map((q) => ({ ...q, z: q.z + 0.35 })), slab(-hw[0], hw[0], -0.6, 0, 0.1)));
    // legs
    for (let s = 40; s < g.len; s += 118) { const z = rampZ(g, s); if (z < 30) continue; const p = pathAt(g.segs, s); for (const u of [-(w + 3.5), w + 3.5]) { const x = p.x - p.ty * u, y = p.y + p.tx * u; if (this.clear(x, y)) B.add(steel, new THREE.CylinderGeometry(1.6, 1.6, z, 8), x, y, z / 2); } }
  }
  private rampEdges: THREE.MeshStandardMaterial[] = [];
  /** Is there a solid here already (so a ramp leg won't stand in a ball lane)? */
  private clear(x: number, y: number) {
    return this.L.els.some((e, i) => e.type === 'wall' && e.closed && e.id !== '_outer' && inside(tessellate(this.L.paths[i]!), x, y));
  }

  private flasher(i: number, e: FlasherSpec, trim: THREE.Material) {
    const c = new THREE.Color(e.color ?? this.L.spec.theme.colors.accent), r = e.size ?? 13, z = e.z ?? 30, mat = this.std({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.1 });
    const b = new Builder(); b.add(mat, lathe([[0, r * 1.15], [r * 0.4, r * 1.08], [r * 0.78, r * 0.8], [r * 0.97, r * 0.35], [r, 0]], 28)); b.add(trim, lathe([[r, 1], [r + 1.8, 0.6], [r + 1.8, -2.5], [0, -2.5]], 28));
    const g = new THREE.Group(); b.build(g); g.position.set(e.at[0], z, e.at[1]); this.group.add(g);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(r * 11); halo.position.set(e.at[0], z + r * 0.6, e.at[1]); this.group.add(halo);
    this.flashers.set(i, { mat, halo, t: 0, n: 0, color: c, at: e.at, z });
  }

  private prop(i: number, e: PropSpec) {
    const g = new THREE.Group(), tubes: { mesh: THREE.Mesh; base: Float32Array; amp: number; len: Float32Array }[] = [], glow: THREE.MeshStandardMaterial[] = [];
    const R = Math.PI / 180; const place = (o: THREE.Object3D, at?: number[], rot?: number[]) => { if (at) o.position.set(at[0], at[2], at[1]); if (rot) o.rotation.set(-rot[0] * R, -rot[2] * R, -rot[1] * R, 'YXZ'); };
    for (const p of e.parts) {
      const m = this.partMesh(p); if (!m) continue;
      place(m, p.at, p.rotate); if (p.scale) m.scale.set(p.scale[0], p.scale[2], p.scale[1]);
      m.castShadow = !(p.opacity! < 1); m.receiveShadow = true; g.add(m);
      const mat = m.material as THREE.MeshStandardMaterial; if (p.glow) { (mat as any).g0 = p.glow; glow.push(mat); }
      if (p.shape === 'tube' && p.writhe) { const a = m.geometry.attributes.position, uv = m.geometry.attributes.uv; const len = new Float32Array(a.count); for (let k = 0; k < a.count; k++) len[k] = uv.getX(k); tubes.push({ mesh: m, base: Float32Array.from(a.array), amp: p.writhe, len }); }
    }
    place(g, e.at, e.rotate); g.scale.setScalar(e.scale ?? 1); this.group.add(g);
    this.props.set(i, { o: g, kind: e.react ?? 'shake', t: 0, amp: 1, base: g.position.clone(), rot: g.rotation.clone(), idle: e.idle ?? 'none', tubes, glow });
  }
  private partMesh(p: PropPart): THREE.Mesh | null {
    const color = p.color ?? '#888';
    const mat = this.std({ color, metalness: p.metal ?? 0, roughness: p.rough ?? 0.45, emissive: p.glowColor ?? color, emissiveIntensity: p.glow ?? 0, transparent: (p.opacity ?? 1) < 1, opacity: p.opacity ?? 1 });
    const r = p.r ?? 10, h = p.h ?? 20; let g: THREE.BufferGeometry;
    switch (p.shape) {
      case 'sphere': g = new THREE.SphereGeometry(r, 40, 28); break;
      case 'box': { const s = p.size ?? [20, 20, 20]; g = new THREE.BoxGeometry(s[0], s[2], s[1]); break; }
      case 'cylinder': g = new THREE.CylinderGeometry(p.r2 ?? r, r, h, 36); g.translate(0, h / 2, 0); break;
      case 'cone': g = new THREE.ConeGeometry(r, h, 36); g.translate(0, h / 2, 0); break;
      case 'torus': g = new THREE.TorusGeometry(r, p.r2 ?? 3, 14, 48).rotateX(Math.PI / 2); break;
      case 'lathe': g = lathe((p.points ?? [[10, 0], [10, 20]]).map((q) => [q[0], q[1]] as [number, number]), 40); break;
      case 'tube': {
        const pts = (p.points ?? []).map((q) => new V(q[0], q[2] ?? 0, q[1])); if (pts.length < 2) return null;
        const curve = new THREE.CatmullRomCurve3(pts), seg = Math.max(16, pts.length * 12), rad = 12; g = new THREE.TubeGeometry(curve, seg, 1, rad);
        const a = g.attributes.position; for (let k = 0; k <= seg; k++) { const c = curve.getPointAt(k / seg), q = r + ((p.r2 ?? r) - r) * (k / seg); for (let j = 0; j <= rad; j++) { const ix = k * (rad + 1) + j; a.setXYZ(ix, c.x + (a.getX(ix) - c.x) * q, c.y + (a.getY(ix) - c.y) * q, c.z + (a.getZ(ix) - c.z) * q); } }
        break;
      }
      case 'extrude': { const pts = (p.points ?? []).map((q) => [q[0], q[1]] as Vec2); if (pts.length < 3) return null; g = plate(pts, 0, h, 100, 100, Math.min(1, h / 4)); break; }
      case 'plate': { // a printed cut-out standing up: outline in x / height
        const pts = p.points ?? [[-20, 0], [20, 0], [20, 40], [-20, 40]]; const sh = new THREE.Shape(pts.map((q) => new THREE.Vector2(q[0], q[1]))); g = new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false });
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), a = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < a.count; k++) uv.setXY(k, (a.getX(k) - x0) / (x1 - x0), (a.getY(k) - y0) / (y1 - y0));
        const im = p.svg ? this.A.plates.get(p.svg) : null; if (im) { const [c, x] = canvas(Math.min(1024, im.width || 512), Math.min(1024, im.height || 512)); x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); mat.map = this.tex(c); mat.color.set('#fff'); mat.emissiveMap = mat.map; mat.emissive.set('#fff'); mat.emissiveIntensity = p.glow ?? 0.25; }
        g.clearGroups(); break;
      }
      default: return null;
    }
    return new THREE.Mesh(g, mat);
  }

  private apron(B: Builder, dark: THREE.Material, steel: THREE.Material) {
    const { W, H, spec, drainRight } = this.L, c = spec.theme.colors, y0 = H - 92, cx = drainRight / 2;
    const [cv, g] = canvas(1040, 220); const s = g.createLinearGradient(0, 0, 0, 220); s.addColorStop(0, c.cabinet ?? c.base); s.addColorStop(1, '#050505'); g.fillStyle = s; g.fillRect(0, 0, 1040, 220);
    const sc = 1040 / W, card = (x: number, w: number, lines: [string, number, string][]) => { g.save(); g.translate(x * sc, 96); g.fillStyle = '#f3ead2'; g.beginPath(); g.roundRect((-w * sc) / 2, -4, w * sc, 116, 5); g.fill(); g.strokeStyle = c.secondary; g.lineWidth = 3; g.stroke(); lines.forEach(([t, z, col], i) => drawText(g, { text: t, at: [0, 18 + i * 21], size: z, color: col }, i ? 'Barlow Condensed' : spec.theme.font?.title)); g.restore(); };
    const goals = (spec.rules.goals ?? []).map((q) => q.text.replace(/\{[^}]*\}/g, '…')).slice(0, 4);
    card(74, 132, [[spec.name, 19, '#111'], ...goals.map((t) => [t.slice(0, 40), 14, '#333'] as [string, number, string])]);
    card(drainRight - 74, 132, [['FREE PLAY', 19, '#111'], [`${spec.balls ?? 3} balls per game`, 15, '#333'], ['Z or ←   left flipper', 15, '#333'], ['/ or →   right flipper', 15, '#333'], ['Space   plunger', 15, '#333']]);
    drawText(g, { text: spec.name, at: [cx * sc, 178], size: 34, color: c.accent, spacing: 2 }, spec.theme.font?.title);
    const m = this.std({ map: this.tex(cv), roughness: 0.3, metalness: 0.2 });
    const pts: Vec2[] = [[0, y0 - 46], [34, y0 - 40], [cx - 62, y0 + 14], [cx + 62, y0 + 14], [drainRight - 34, y0 - 40], [drainRight, y0 - 46], [drainRight, H], [0, H]];
    const top = plate(pts, 30, 33, W, H, 0.8), a = top.attributes.position, uv = top.attributes.uv; for (let k = 0; k < a.count; k++) uv.setXY(k, a.getX(k) / W, 1 - (a.getZ(k) - (H - 110)) / 110);
    B.add(m, top); B.add(steel, sweep(stations(pts.slice(0, 6)), slab(-0.8, 0.8, 0, 31, 0.4)));
    void dark;
  }

  // ---------------------------------------------------------------- inserts
  private buildInserts() {
    const lights = this.P.lights.map((i) => this.L.els[i] as LightSpec), n = Math.max(1, lights.length);
    const [cv, g] = canvas(1024, 1024); g.clearRect(0, 0, 1024, 1024);
    lights.forEach((l, i) => { if (!l.label || i > 63) return; const x = (i % 8) * 128 + 64, y = Math.floor(i / 8) * 128 + 66; let s = l.label.length > 1 ? 62 : 92; g.font = fontCss(this.L.spec.theme.font?.label, s); const m = g.measureText(l.label).width; if (m > 100) s *= 100 / m; drawText(g, { text: l.label, at: [x, y], size: s, color: '#fff' }, this.L.spec.theme.font?.label); });
    const atlas = this.tex(cv, false);
    const mk = (halo: boolean) => {
      const geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.instanceCount = lights.length;
      const a = new Float32Array(n * 4), b = new Float32Array(n * 2);
      lights.forEach((l, i) => { a.set([l.at[0], l.at[1], l.size ?? 11, ((l.heading ?? 0) * Math.PI) / 180], i * 4); b.set([SHAPES.indexOf(l.shape ?? 'circle'), l.label && i < 64 ? i : -1], i * 2); });
      geo.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 2));
      geo.setAttribute('iC', color); geo.setAttribute('iL', level);
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { atlas: { value: atlas } }, defines: halo ? { HALO: 1 } : {},
        vertexShader: `attribute vec4 iA; attribute vec2 iB; attribute vec3 iC; attribute float iL; varying vec2 vP; varying vec2 vB; varying vec3 vC; varying float vL; varying vec3 vV;
          void main(){ float k = ${halo ? 'iA.z*5.5' : 'iA.z*1.75'}; vP = position.xy*${halo ? '5.5' : '1.75'}; vB=iB; vC=iC; vL=iL; vec2 p = position.xy*vec2(1.,-1.)*k; float c=cos(iA.w), s=sin(iA.w);
          vec3 w = vec3(iA.x + p.x*c - p.y*s, ${halo ? '0.5' : '0.28'}, iA.y + p.x*s + p.y*c); vec4 mv = modelViewMatrix*vec4(w,1.); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform sampler2D atlas; varying vec2 vP; varying vec2 vB; varying vec3 vC; varying float vL; varying vec3 vV;
          float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
          float poly(vec2 p, vec2 a, vec2 b){ vec2 e=b-a; return dot(p-a, normalize(vec2(-e.y,e.x))); }
          float sh(vec2 p){ int s=int(vB.x+.5);
            if(s==0) return length(p)-1.; if(s==3) return box(p,vec2(1.3,.7),.2); if(s==6) return box(p,vec2(1.6,.4),.3);
            if(s==2){ p.y+=-.05; p.x=abs(p.x); return max(-p.y-.8, dot(p-vec2(0.,1.05), normalize(vec2(1.9,.95)))); }
            if(s==1){ vec2 q=vec2(abs(p.x),p.y); float h=max(-(q.y+.1), dot(q-vec2(0.,1.25), normalize(vec2(1.35,.85)))); return min(h, box(p-vec2(0.,-.55),vec2(.42,.55),.05)); }
            if(s==5){ p=abs(p); return dot(p-vec2(0.,1.2), normalize(vec2(1.2,.8))); }
            if(s==7){ p=abs(p); return max(dot(p,vec2(.866,.5)), p.y)-.94; }
            float a=atan(p.x,p.y); float n=6.2831853/5.; a=mod(a+n*.5,n)-n*.5; p=length(p)*vec2(cos(a),abs(sin(a))); vec2 e1=vec2(1.15,0.), e2=.5*vec2(cos(n*.5),sin(n*.5)); vec2 e=e2-e1; return dot(p-e1, normalize(vec2(-e.y,e.x))*-1.) * -1. * -1.; }
          void main(){
            #ifdef HALO
              float d=length(vP); float f=exp(-d*d*.16)*.32+exp(-d*1.1)*.5; f*=smoothstep(5.5,3.,d); gl_FragColor=vec4(vC*f*vL*1.15,1.);
            #else
              float d=sh(vP), w=fwidth(d); float a=1.-smoothstep(-w,w,d); if(a<.003) discard;
              vec3 V=normalize(vV);
              float fac=.5+.5*sin(vP.x*17.)*sin(vP.y*17.); float ring=smoothstep(-.22,-.06,d);
              vec3 off_=mix(vC*.13+.012, vec3(.02), ring*.35)*(.8+.35*fac);
              float core=exp(-dot(vP,vP)*1.25);
              vec3 on=vC*(1.35+fac*.35)*(1.-ring*.25)+mix(vC,vec3(1.),.6)*core*1.7;
              vec3 c=off_+on*vL;
              if(vB.y>=0.){ float li=floor(vB.y+.5); vec2 cell=vec2(li-8.*floor(li/8.+.001),floor(li/8.+.001)); vec2 uv=clamp(vP*.5+.5,0.,1.); float t=texture2D(atlas,(cell+vec2(uv.x,1.-uv.y))/8.*vec2(1.,-1.)+vec2(0.,1.)).a; c=mix(c, mix(vec3(.75)+vC*.2, vec3(.0), clamp(vL*1.5,0.,1.)), t*.92); }
              c+=vec3(.05)*pow(1.-max(V.z,0.),3.);
              gl_FragColor=vec4(c,a);
            #endif
          }` });
      this.mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = halo ? 2 : 1; this.group.add(mesh); return mesh;
    };
    const base = lights.map((l) => new THREE.Color(l.color ?? this.L.spec.theme.colors.accent));
    const color = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), level = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    color.setUsage(THREE.DynamicDrawUsage); level.setUsage(THREE.DynamicDrawUsage);
    this.inserts = { color, level, cur: new Float32Array(n), goal: new Float32Array(n), lights, base };
    lights.forEach((_, i) => base[i].toArray(color.array as any, i * 3));
    if (lights.length) { mk(false); mk(true); }
  }

  // ---------------------------------------------------------------- balls
  private buildBalls() {
    const geo = new THREE.SphereGeometry(BALL_R, 64, 48);
    const [c, g] = canvas(512, 256); g.fillStyle = '#141414'; g.fillRect(0, 0, 512, 256); let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(255,255,255,${0.04 + rnd() * 0.16})`; g.lineWidth = 0.4 + rnd() * 0.7; const x = rnd() * 512, y = rnd() * 256, a = rnd() * 7, l = 4 + rnd() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const rough = this.tex(c, false);
    this.shadowBlob = [];
    const blobM = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, color: '#000' }); this.mats.push(blobM);
    for (let i = 0; i < 8; i++) {
      const m = this.std({ color: '#f4f6f8', metalness: 1, roughness: 0.32, roughnessMap: rough });
      const b = new THREE.Mesh(geo, m); b.castShadow = true; b.visible = false; this.group.add(b); this.balls.push(b); this.ballMat.push(m);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(58, 58).rotateX(-Math.PI / 2), blobM); q.visible = false; q.renderOrder = 3; this.group.add(q); this.shadowBlob.push(q);
    }
  }

  // ---------------------------------------------------------------- live
  light(x: number, y: number, z: number, color: THREE.ColorRepresentation, peak: number, decay = 7) {
    this.onLight(x, y, z, color, peak, decay);
  }
  fireFlasher(i: number, times: number) { const f = this.flashers.get(i); if (f) { f.n = times; f.t = 1; } }

  onFx(f: Fx) {
    const c = this.L.spec.theme.colors;
    if (f.k === 'hit') {
      const bu = this.bumpers.get(f.el); if (bu) { bu.t = 1; this.light(f.x, f.y, 46, (this.L.els[f.el] as BumperSpec).color ?? c.secondary, 9, 8); }
      const ta = this.targets.get(f.el); if (ta) { ta.t = 1; this.light(f.x, f.y, 30, c.accent, 3.5, 9); }
      const sl = this.slings.get(f.el); if (sl) { sl.t = 1; this.light(f.x, f.y, 34, c.secondary, 6, 9); }
      const ro = this.rollers.get(f.el); if (ro) ro.t = 1;
      for (const g of this.gates) if (g.el === f.el) g.t = 1;
    }
    if (f.k === 'bounce') for (const g of this.gates) if (g.el === f.el) g.t = 1;
    if (f.k === 'flash') { const all = f.els ?? [...this.flashers.keys()]; all.forEach((e, k) => { const q = this.flashers.get(e); if (q) { q.n = f.times; q.t = 1 + k * 0.12; } }); }
    if (f.k === 'show') { this.show = { name: f.name, t: 0 }; }
    if (f.k === 'prop') { const p = this.props.get(f.el); if (p) p.t = 1; }
    if (f.k === 'tilt') this.giGoal = 0.08;
    if (f.k === 'ballStart' || f.k === 'gameStart') this.giGoal = 1;
  }

  update(g: Game | null, dt: number, alpha = 0, propDt = dt) {
    this.time += dt; const t = this.time, L = this.L, w = g?.world;
    if (this.giGoal < 1 && g && !g.tilted) this.giGoal = 1;
    this.gi += (this.giGoal - this.gi) * Math.min(1, dt * 14); this.giU.value = this.gi;
    this.plasticMat.emissiveIntensity = 0.4 * this.gi; this.bulbMat.emissiveIntensity = 5 * this.gi;
    for (const e of this.rampEdges) e.emissiveIntensity = 0.35 + 0.45 * this.gi;
    if (w) {
      L.flippers.forEach((f, i) => { this.flip[i].rotation.y = -(w.fa[i] + w.fw[i] * alpha); void f; });
      w.balls.forEach((b, i) => {
        const m = this.balls[i], s = this.shadowBlob[i]; m.visible = b.state > 0; s.visible = m.visible && b.state === 1;
        if (!m.visible) return; const x = b.x + b.vx * alpha, y = b.y + b.vy * alpha, z = b.z;
        m.position.set(x, z, y); m.quaternion.set(-b.qx, -b.qz, -b.qy, b.qw);
        const floor = b.ramp >= 0 ? 0 : 0; s.position.set(x, floor + 0.35, y); const k = Math.max(0.25, 1 - (z - BALL_R) / 110); s.scale.setScalar(1 + (z - BALL_R) / 60); (s.material as THREE.MeshBasicMaterial).opacity = 0.75; s.visible = s.visible && k > 0.3;
      });
      L.colliders.forEach((c, i) => { if (c.act !== 4) return; const d = this.drops.get(c.el + ':' + c.part)!; const goal = w.on[i] ? 0 : -27.5; d.y += (goal - d.y) * Math.min(1, dt * (goal < d.y ? 38 : 16)); d.o.position.y = d.y; });
      L.sensors.forEach((s, i) => { if (s.kind === 'spinner') { const o = this.spinners.get(s.el); if (o) o.rotation.x = w.s0[i] * Math.PI * 2; } });
    }
    for (const b of this.bumpers.values()) { b.t = Math.max(0, b.t - dt * 7); b.ring.position.y = 24 - Math.sin(Math.min(1, b.t) * Math.PI) * 11; const base = 0.24 + 0.04 * Math.sin(t * 2); b.glow.emissiveIntensity = base * this.gi + b.t * 0.9; ((b.glow as any).inner as THREE.MeshStandardMaterial).emissiveIntensity = 0.28 * this.gi + b.t * 1.5; }
    for (const q of this.targets.values()) if (q.t > 0) { q.t = Math.max(0, q.t - dt * 5); q.o.rotation.x = -Math.sin(q.t * 18) * q.t * 0.16; }
    for (const q of this.rollers.values()) { q.t = Math.max(0, q.t - dt * 5); q.o.position.y = -q.t * 4; }
    for (const q of this.gates) { q.t = Math.max(0, q.t - dt * 1.6); q.o.rotation.x = Math.sin(q.t * 9) * q.t * 1.1; }
    for (const s of this.slings.values()) if (s.t > 0) {
      s.t = Math.max(0, s.t - dt * 9); const a = s.band.geometry.attributes.position as THREE.BufferAttribute, k = Math.sin(s.t * Math.PI * 1.5) * 9 * s.t; for (let i = 0; i < s.amt.length; i++) if (s.amt[i]) { a.setX(i, s.base[i * 3] + s.nx * k * s.amt[i]); a.setZ(i, s.base[i * 3 + 2] + s.ny * k * s.amt[i]); } a.needsUpdate = true;
    }
    for (const f of this.flashers.values()) {
      if (f.n > 0) { f.t -= dt * 7; if (f.t <= 0) { f.n--; f.t = f.n > 0 ? 1 : 0; if (f.n > 0) this.light(f.at[0], f.at[1], f.z + 22, f.color, 12, 7); } }
      const k = f.n > 0 && f.t <= 1 ? Math.max(0, f.t) : 0, v = k * k; f.mat.emissiveIntensity = 0.22 + v * 9; f.halo.material.opacity = v * 0.5;
    }
    if (propDt > 0) this.animateProps(propDt, t);
    this.animateInserts(g, dt, t);
  }

  private animateProps(dt: number, t: number) {
    for (const p of this.props.values()) {
      p.t = Math.max(0, p.t - dt * 0.9); const k = p.t, o = p.o; o.position.copy(p.base); o.rotation.copy(p.rot);
      if (p.idle === 'bob') o.position.y += Math.sin(t * 1.6) * 3; if (p.idle === 'sway') o.rotation.z += Math.sin(t * 1.1) * 0.05; if (p.idle === 'spin') o.rotation.y += t * 0.8; if (p.idle === 'breathe') o.scale.setScalar((this.L.els[0] ? 1 : 1) * (1 + Math.sin(t * 1.4) * 0.015) * (o.userData.s ??= o.scale.x));
      if (k > 0) { const e = k * k; if (p.kind === 'shake') { o.position.x += Math.sin(t * 55) * 3 * e; o.rotation.z += Math.sin(t * 47) * 0.08 * e; } if (p.kind === 'lunge') { o.position.z += Math.sin(k * Math.PI) * 26; o.rotation.x += Math.sin(k * Math.PI) * 0.35; } if (p.kind === 'jump') o.position.y += Math.abs(Math.sin(k * Math.PI * 2)) * 18 * k; if (p.kind === 'spin') o.rotation.y += (1 - (1 - k) ** 3) * Math.PI * 4; }
      for (const m of p.glow) m.emissiveIntensity = (m as any).g0 * (0.85 + 0.15 * Math.sin(t * 3) + k * 1.6);
      for (const q of p.tubes) { const a = q.mesh.geometry.attributes.position as THREE.BufferAttribute, amp = q.amp * (1 + k * 2.4), sp = 1.3 + k * 3; for (let i = 0; i < a.count; i++) { const l = q.len[i], e = l * l * amp; a.setX(i, q.base[i * 3] + Math.sin(t * sp + l * 5) * e); a.setZ(i, q.base[i * 3 + 2] + Math.cos(t * sp * 0.8 + l * 4) * e * 0.7); a.setY(i, q.base[i * 3 + 1] + Math.sin(t * sp * 0.7 + l * 3) * e * 0.5); } a.needsUpdate = true; }
    }
  }

  private animateInserts(g: Game | null, dt: number, t: number) {
    const I = this.inserts, n = I.lights.length; this.show.t += dt; const s = this.show, on = s.t < 1.5 ? s.name : '';
    for (let i = 0; i < n; i++) {
      const l = I.lights[i]; let v: number;
      if (g && g.phase !== 'over') { const st = g.ls[i]; v = st === 0 ? 0 : st === 1 ? 1 : st === 2 ? (t * 2.2) % 1 < 0.55 ? 1 : 0.05 : st === 3 ? (t * 7) % 1 < 0.5 ? 1.25 : 0 : 0.55 + 0.45 * Math.sin(t * 5); }
      else { const k = (l.at[1] * 0.004 + l.at[0] * 0.0015 * Math.sin(t * 0.35) - t * 0.55) % 1; v = Math.max(0, 1 - Math.abs(((k + 1) % 1) - 0.5) * 4.2); }
      if (on === 'sweep') v = Math.max(v * 0.3, 1.5 * Math.max(0, 1 - Math.abs(l.at[1] - (this.L.H - s.t * 1000)) / 130)); else if (on === 'strobe') v = (s.t * 13) % 1 < 0.45 ? 1.5 : 0; else if (on === 'rain') v = Math.max(v * 0.4, Math.sin(l.at[0] * 12.9 + Math.floor(s.t * 14) * 7.7) > 0.55 ? 1.4 : 0);
      else if (on === 'swirl') { const a = Math.atan2(l.at[1] - 560, l.at[0] - 238); v = Math.max(v * 0.3, 1.5 * Math.max(0, Math.cos(a * 1 - s.t * 9))); } else if (on === 'pulse') { const d = Math.hypot(l.at[0] - 238, l.at[1] - 560); v = Math.max(v * 0.3, 1.5 * Math.max(0, 1 - Math.abs(d - s.t * 620) / 110)); }
      if (g?.tilted) v = 0;
      I.goal[i] = v; I.cur[i] += (v - I.cur[i]) * Math.min(1, dt * (v > I.cur[i] ? 32 : 13)); (I.level.array as Float32Array)[i] = I.cur[i];
      const ci = g ? g.lc[i] : 0; const col = ci ? tmpC.set(this.P.colors[ci - 1]) : I.base[i]; col.toArray(I.color.array as any, i * 3);
    }
    I.level.needsUpdate = true; I.color.needsUpdate = true;
  }

  insertGlow() { const I = this.inserts; let s = 0; for (const v of I.cur) s += v; return s / Math.max(1, I.lights.length); }
  dispose() { this.group.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); }); for (const m of this.mats) m.dispose(); for (const t of this.texs) t.dispose(); this.group.removeFromParent(); }
}

const tmpC = new THREE.Color();
let wt: THREE.Texture | null = null; function white() { if (!wt) { wt = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); wt.colorSpace = THREE.SRGBColorSpace; wt.needsUpdate = true; } return wt; }
let gt: THREE.Texture | null = null, bt: THREE.Texture | null = null;
function glowTex() { if (gt) return gt; const [c, g] = canvas(128, 128), s = g.createRadialGradient(64, 64, 0, 64, 64, 64); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(0.2, 'rgba(255,255,255,.45)'); s.addColorStop(0.5, 'rgba(255,255,255,.1)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); return (gt = new THREE.CanvasTexture(c)); }
function blobTex() { if (bt) return bt; const [c, g] = canvas(128, 128), s = g.createRadialGradient(64, 64, 0, 64, 64, 64); s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(0.3, 'rgba(255,255,255,.62)'); s.addColorStop(0.62, 'rgba(255,255,255,.16)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); return (bt = new THREE.CanvasTexture(c)); }
function inside(P: Vec2[], x: number, y: number) { let r = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (P[a][1] > y !== P[b][1] > y && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) r = !r; return r; }
function roundTri(P: Vec2[], r: number): Vec2[] { // outline grown by r with round corners
  const o: Vec2[] = [], ccw = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]) > 0 ? P : [P[0], P[2], P[1]];
  for (let i = 0; i < 3; i++) { const a = ccw[(i + 2) % 3], p = ccw[i], b = ccw[(i + 1) % 3]; const a1 = Math.atan2(p[1] - a[1], p[0] - a[0]) - Math.PI / 2; let a2 = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.PI / 2; while (a2 < a1) a2 += Math.PI * 2; for (let k = 0; k <= 8; k++) { const t = a1 + ((a2 - a1) * k) / 8; o.push([p[0] + Math.cos(t) * r, p[1] + Math.sin(t) * r]); } }
  return o;
}
void fixWinding;
