/** The tray, its walls, the load, the nest, light and the camera. Drawing only: nothing here feeds back into the simulation. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOAD_HEIGHT, NEST, OUTLINE, PARTS, ROOM, SLIT, WALL_THICK, WALL_X } from '../sim/arena.ts';

export const COLORS = {
  table: 0x14262a,
  floor: 0xefe7d8,
  wall: 0x2c5a62,
  load: 0xe08a1e,
  pull: 0xe2402a,
  lift: 0x1f78e0,
  search: 0x6d6a66,
  climb: 0x8a4fc0,
};
export const WALL_HEIGHT = 0.72;
export const LOAD_GAP = 0.05; // the load rides this high over the floor

const NOISE = /* glsl */ `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=0.5; } return s; }
`;

/** Adds a world/local position varying and a colour snippet to a standard material. */
function paint(mat: THREE.MeshStandardMaterial, uniforms: Record<string, THREE.IUniform>, head: string, color: string) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec3 vWp; varying vec3 vLn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position; vLn = normal; vWp = (modelMatrix*vec4(position,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLoc; varying vec3 vWp; varying vec3 vLn;\n${NOISE}\n${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`);
  };
  mat.customProgramCacheKey = () => head + color;
}

function slab(x0: number, y0: number, x1: number, y1: number, height: number, bevel: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.closePath();
  return extrude(s, height, bevel);
}

/** Extrusion with rounded edges that stays inside the outline, so what you see is what collides. */
function extrude(s: THREE.Shape, height: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(s, {
    depth: height - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 4,
  });
  g.translate(0, 0, bevel);
  return g;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  /** Drawn on top of the finished picture: arrows, rings, brush. */
  readonly overlay = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(22, 16 / 9, 1, 200);
  readonly loadMesh = new THREE.Group();
  /** Drawing is done by the processor: keep the pictures small and plain. */
  readonly plain: boolean;
  private readonly sun = new THREE.DirectionalLight(0xfff0d8, 3.1);
  private target!: THREE.WebGLRenderTarget;
  private readonly post: THREE.ShaderMaterial;
  private readonly postScene = new THREE.Scene();
  private readonly postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly floorUniforms = {
    uLoad: { value: new THREE.Vector4() },
    uSlabs: { value: [] as THREE.Vector4[] },
    uNest: { value: new THREE.Vector3(NEST.x, NEST.y, NEST.r) },
  };

  // Camera rig. Lengths in cm on the floor plane.
  look = { x: 2.1, y: 0, span: 16, tilt: 0.2, yaw: 0, blur: 0, focus: 0.1 };
  width = 1;
  height = 1;
  /** Part of the window on the left that the panel covers, in CSS pixels. */
  inset = 0;

  constructor(canvas: HTMLCanvasElement) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer = r;
    r.autoClear = false;
    const gl = r.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.plain = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    const env = new THREE.PMREMGenerator(r);
    this.scene.environment = env.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.34;
    env.dispose();
    this.scene.background = new THREE.Color(COLORS.table);

    const sun = this.sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.plain ? 1024 : 4096, this.plain ? 1024 : 4096);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.008;
    sun.shadow.radius = 2.5;
    this.scene.add(sun, sun.target, new THREE.HemisphereLight(0xdfeaf0, 0x8a7a60, 0.75));

    this.buildRoom();
    this.buildLoad();
    this.buildNest();

    this.post = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        uPx: { value: new THREE.Vector2() },
        uNear: { value: 1 },
        uFar: { value: 200 },
        uFocus: { value: 40 },
        uBlur: { value: 0 },
        uInside: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tColor; uniform sampler2D tDepth;
        uniform vec2 uPx; uniform float uNear, uFar, uFocus, uBlur, uInside, uTime;
        float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNear*uFar/(uFar - d*(uFar-uNear)); }
        float coc(float z){ return clamp((z-uFocus)/z*uBlur, -1.0, 1.0); }
        vec3 neutral(vec3 c){
          float s = 0.76, des = 0.15;
          float x = min(c.r, min(c.g, c.b));
          float off = x < 0.08 ? x - 6.25*x*x : 0.04;
          c -= off;
          float p = max(c.r, max(c.g, c.b));
          if (p < s) return c;
          float d = 1.0 - s; float np = 1.0 - d*d/(p + d - s);
          c *= np/p; float g = 1.0 - 1.0/(des*(p-np)+1.0);
          return mix(c, vec3(np), g);
        }
        void main(){
          vec3 c = texture2D(tColor, vUv).rgb;
          if (uBlur > 0.001) {
            float c0 = abs(coc(viewZ(vUv)));
            float R = 24.0/1080.0; // largest blur, as a share of the picture's height
            vec3 sum = c*0.5; float w = 0.5;
            float spin = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))*6.2831853;
            for (int i = 1; i < 120; i++) {
              float fi = float(i);
              float rr = sqrt(fi/120.0);
              float a = fi*2.39996323 + spin;
              vec2 o = vec2(cos(a), sin(a))*rr*R;
              vec2 uv = vUv + o*vec2(uPx.x/uPx.y, 1.0);
              float ci = abs(coc(viewZ(uv)));
              float reach = min(ci, c0*1.4 + 0.02);
              float wi = smoothstep(rr-0.10, rr+0.02, reach);
              sum += min(texture2D(tColor, uv).rgb, vec3(6.0))*wi; w += wi;
            }
            c = sum/w;
          }
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(c, vec3(l)*vec3(0.80,0.86,0.90)*0.62, uInside*0.72);
          vec2 q = vUv - 0.5;
          c *= 1.0 - 0.42*smoothstep(0.30, 0.95, length(q*vec2(1.05, 1.0)));
          c = neutral(c*1.04);
          c = mix(c*12.92, 1.055*pow(max(c, vec3(0.0)), vec3(1.0/2.4))-0.055, step(0.0031308, c));
          float n = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233)))*43758.5453);
          gl_FragColor = vec4(c + (n-0.5)/160.0, 1.0);
        }`,
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post));
  }

  private buildRoom() {
    const rim = 0.45;
    const slabs: [number, number, number, number][] = [
      [WALL_X[0], SLIT / 2, WALL_X[0] + WALL_THICK, ROOM.y1],
      [WALL_X[0], ROOM.y0, WALL_X[0] + WALL_THICK, -SLIT / 2],
      [WALL_X[1], SLIT / 2, WALL_X[1] + WALL_THICK, ROOM.y1],
      [WALL_X[1], ROOM.y0, WALL_X[1] + WALL_THICK, -SLIT / 2],
      [ROOM.x0 - rim, ROOM.y1, ROOM.x1 + rim, ROOM.y1 + rim],
      [ROOM.x0 - rim, ROOM.y0 - rim, ROOM.x1 + rim, ROOM.y0],
      [ROOM.x0 - rim, ROOM.y0, ROOM.x0, ROOM.y1],
      [ROOM.x1, ROOM.y0, ROOM.x1 + rim, ROOM.y1],
    ];
    this.floorUniforms.uSlabs.value = slabs.map((s) => new THREE.Vector4(...s));

    const floorMat = new THREE.MeshStandardMaterial({ color: COLORS.floor, roughness: 0.92, envMapIntensity: 0.6 });
    const parts = PARTS.map((p) => `min(d, box(q, vec2(${((p.x0 + p.x1) / 2).toFixed(4)}, ${((p.y0 + p.y1) / 2).toFixed(4)}), vec2(${((p.x1 - p.x0) / 2).toFixed(4)}, ${((p.y1 - p.y0) / 2).toFixed(4)})))`);
    paint(
      floorMat,
      this.floorUniforms,
      /* glsl */ `
      uniform vec4 uLoad; uniform vec4 uSlabs[8]; uniform vec3 uNest;
      float box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p-c)-h; return length(max(d,0.0)) + min(max(d.x,d.y),0.0); }
      float loadDist(vec2 p){ p -= uLoad.xy; vec2 q = vec2(uLoad.z*p.x + uLoad.w*p.y, uLoad.z*p.y - uLoad.w*p.x);
        float d = 1e3; ${parts.map((p) => `d = ${p};`).join(' ')} return d; }`,
      /* glsl */ `
      {
        vec2 p = vWp.xy;
        float fib = fbm(p*vec2(2.2, 9.0)) * 0.5 + fbm(p*vec2(11.0, 3.1)+7.0)*0.5;
        float blotch = fbm(p*0.35 + 3.0);
        diffuseColor.rgb *= 0.93 + 0.10*fib;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.955,0.935,0.90), smoothstep(0.35,0.75,blotch));
        // ruled in centimetres
        vec2 w = fwidth(p)*0.75 + 0.006;
        vec2 g1 = smoothstep(w, vec2(0.0), abs(fract(p-0.5)-0.5));
        vec2 g5 = smoothstep(w, vec2(0.0), abs(fract(p/5.0-0.5)-0.5)*5.0);
        diffuseColor.rgb *= 1.0 - 0.055*max(g1.x,g1.y) - 0.07*max(g5.x,g5.y);
        // soft contact shade
        float ao = 1.0;
        for (int i=0;i<8;i++){ vec4 s = uSlabs[i]; float d = box(p, (s.xy+s.zw)*0.5, (s.zw-s.xy)*0.5); ao *= 1.0 - 0.42*exp(-max(d,0.0)*3.4); }
        float dl = loadDist(p);
        ao *= 1.0 - 0.62*exp(-max(dl,0.0)*7.0);
        float dn = length(p-uNest.xy);
        ao *= 1.0 - 0.5*exp(-max(dn-uNest.z,0.0)*2.2);
        diffuseColor.rgb *= ao;
      }`,
    );
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x1 - ROOM.x0 + 0.4, ROOM.y1 - ROOM.y0 + 0.4), floorMat);
    floor.position.set((ROOM.x0 + ROOM.x1) / 2, (ROOM.y0 + ROOM.y1) / 2, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 0.55 });
    paint(
      wallMat,
      {},
      '',
      /* glsl */ `{
        float n = fbm(vWp.xy*3.0 + vWp.z*5.0);
        diffuseColor.rgb *= 0.90 + 0.2*n;
        diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.5, vWp.z));
        diffuseColor.rgb += vec3(0.030,0.045,0.045)*smoothstep(0.6, 1.0, vLn.z);
      }`,
    );
    for (const s of slabs) {
      const m = new THREE.Mesh(slab(s[0], s[1], s[2], s[3], WALL_HEIGHT, 0.045), wallMat);
      m.castShadow = m.receiveShadow = true;
      this.scene.add(m);
    }

    const tableMat = new THREE.MeshStandardMaterial({ color: COLORS.table, roughness: 0.85, envMapIntensity: 0.5 });
    paint(tableMat, {}, '', `diffuseColor.rgb *= 0.85 + 0.3*fbm(vWp.xy*vec2(0.6, 5.0));`);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(140, 100), tableMat);
    table.position.z = -0.25;
    table.receiveShadow = true;
    this.scene.add(table);
  }

  private buildLoad() {
    const s = new THREE.Shape();
    OUTLINE.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.load, roughness: 0.5 });
    paint(
      mat,
      {},
      '',
      /* glsl */ `{
        float side = 1.0 - smoothstep(0.5, 0.9, abs(vLn.z));
        float warp = fbm(vLoc.xy*vec2(0.5, 2.0));
        float grain = fbm(vec2(vLoc.x*1.1 + warp*2.0, vLoc.y*12.0 + warp*6.0 + vLoc.x*0.4));
        float pores = smoothstep(0.62, 0.8, vnoise(vec2(vLoc.x*5.0, vLoc.y*60.0)));
        vec3 top = mix(diffuseColor.rgb*vec3(0.74,0.62,0.50), diffuseColor.rgb*vec3(1.08,1.06,1.02), smoothstep(0.22, 0.72, grain)) * (1.0 - 0.16*pores);
        float ply = step(0.5, fract(vLoc.z*15.0));
        vec3 edge = mix(diffuseColor.rgb*vec3(0.62,0.50,0.42), diffuseColor.rgb*vec3(0.95,0.88,0.80), ply);
        diffuseColor.rgb = mix(top, edge, side*0.85);
      }`,
    );
    const mesh = new THREE.Mesh(extrude(s, LOAD_HEIGHT, 0.03), mat);
    mesh.position.z = LOAD_GAP;
    mesh.castShadow = mesh.receiveShadow = true;
    this.loadMesh.add(mesh);
    this.scene.add(this.loadMesh);
  }

  private buildNest() {
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(NEST.r, 48),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec2 vP; void main(){ float r = length(vP)/${NEST.r.toFixed(3)}; float lip = smoothstep(0.55, 1.0, r + 0.12*vP.y/${NEST.r.toFixed(3)});
          gl_FragColor = vec4(mix(vec3(0.006,0.005,0.004), vec3(0.12,0.075,0.045), lip*lip), 1.0); }`,
      }),
    );
    hole.position.set(NEST.x, NEST.y, 0.006);
    this.scene.add(hole);
    // A ring of dug-out grains. Placed once with a fixed generator, for looks only.
    let h = 7;
    const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
    const n = 900;
    const grains = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95 }), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const k = rnd();
      const d = NEST.r * (0.97 + 1.1 * k * k + 0.05 * rnd());
      const size = 0.02 + 0.035 * rnd() * (1 - 0.6 * k);
      const x = NEST.x + Math.cos(a) * d;
      const y = NEST.y + Math.sin(a) * d;
      e.set(rnd() * 6, rnd() * 6, rnd() * 6);
      m.compose(new THREE.Vector3(x, y, size * 0.6 + 0.05 * Math.max(0, 1 - k * 3) * rnd()), q.setFromEuler(e), new THREE.Vector3(size, size, size));
      grains.setMatrixAt(i, m);
      c.setHSL(0.07 + 0.03 * rnd(), 0.35 + 0.2 * rnd(), 0.22 + 0.24 * rnd());
      grains.setColorAt(i, c);
    }
    grains.castShadow = grains.receiveShadow = true;
    this.scene.add(grains);
  }

  resize(w: number, h: number, ratio: number) {
    this.width = w;
    this.height = h;
    if (this.plain) ratio = Math.min(ratio, 0.5);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    const pw = Math.max(2, Math.floor(w * ratio));
    const ph = Math.max(2, Math.floor(h * ratio));
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
      samples: this.plain ? 0 : 4,
      depthTexture: new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType),
    });
    this.post.uniforms.tColor.value = this.target.texture;
    this.post.uniforms.tDepth.value = this.target.depthTexture;
    this.post.uniforms.uPx.value.set(1 / pw, 1 / ph);
  }

  /** The framing that shows the whole tray. */
  overview() {
    const free = Math.max(0.2, (this.width - this.inset) / this.height);
    return { x: (ROOM.x0 + ROOM.x1) / 2, y: 0, span: Math.max(16, 28.4 / free), tilt: 0.16, yaw: 0, blur: 0, focus: 0.1 };
  }

  private aim() {
    const { look, camera } = this;
    const dist = look.span / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.aspect = this.width / this.height;
    const st = Math.sin(look.tilt);
    const ct = Math.cos(look.tilt);
    const sy = Math.sin(look.yaw);
    const cy = Math.cos(look.yaw);
    camera.up.set(-sy * ct + 1e-6, cy * ct, st);
    camera.position.set(look.x + sy * st * dist, look.y - cy * st * dist, look.focus + ct * dist);
    camera.lookAt(look.x, look.y, look.focus);
    // Keep the aim point in the middle of what the panel leaves free.
    if (this.inset) camera.setViewOffset(this.width, this.height, -this.inset / 2, 0, this.width, this.height);
    else camera.clearViewOffset();
    camera.near = Math.max(0.5, dist * 0.4);
    camera.far = dist * 2 + 30;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Shadows follow the view, so close-ups get sharp ones.
    const half = Math.min(15, look.span * Math.max(1, camera.aspect) * 0.62 + 1);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -half;
    cam.right = cam.top = half;
    cam.near = 1;
    cam.far = 60;
    cam.updateProjectionMatrix();
    const cx = half >= 15 ? (ROOM.x0 + ROOM.x1) / 2 : look.x;
    const cyy = half >= 15 ? 0 : look.y;
    this.sun.target.position.set(cx, cyy, 0);
    this.sun.position.set(cx - 9, cyy + 11, 20);
    this.sun.shadow.radius = half > 8 ? 2 : 4;
  }

  /** Point on the floor under a pixel. */
  pick(px: number, py: number): { x: number; y: number } {
    const v = new THREE.Vector3((px / this.width) * 2 - 1, 1 - (py / this.height) * 2, 0.5).unproject(this.camera);
    const o = this.camera.position;
    const t = (0.07 - o.z) / (v.z - o.z);
    return { x: o.x + (v.x - o.x) * t, y: o.y + (v.y - o.y) * t };
  }

  render(load: { x: number; y: number; a: number }, inside: number, time: number) {
    this.aim();
    this.loadMesh.position.set(load.x, load.y, 0);
    this.loadMesh.rotation.z = load.a;
    this.floorUniforms.uLoad.value.set(load.x, load.y, Math.cos(load.a), Math.sin(load.a));
    const r = this.renderer;
    const u = this.post.uniforms;
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    u.uFocus.value = this.look.span / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    u.uBlur.value = this.look.blur;
    u.uInside.value = inside;
    u.uTime.value = (time * 61) % 97;
    r.setRenderTarget(this.target);
    r.clear();
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    r.clear();
    r.render(this.postScene, this.postCam);
    r.clearDepth();
    r.render(this.overlay, this.camera);
  }
}
