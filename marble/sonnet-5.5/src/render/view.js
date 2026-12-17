// Turns the simulation into a room full of painted wooden toys.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BEAT_Z, HOP, TILE_DEPTH } from '../core/constants.js';
import { tileX, swingX, trainCars, clamp, smooth, isSolid } from '../core/shapes.js';
import { hash, makeRng } from '../core/rng.js';
import { THEMES, HOURS, paintFloor } from './themes.js';
import { roundedBox, woodMaterial, toyMaterial } from './wood.js';
import { Builder, propGeometry } from './props.js';
import { makeMarble, MARBLE_R } from './marble.js';
import { Sparks, Chips, Ripples, Trail } from './fx.js';
import { Post } from './post.js';

const Z = (b) => -b * BEAT_Z;
const AHEAD = 16; // beats of world kept in the scene
const BEHIND = 3.5;
const FLOOR_Y = -10;
const FLOOR_CELL = 22;
const KEYS = ['#d9574a', '#e58a3c', '#ecbf42', '#76a956', '#3c9a93', '#4a76b4', '#7c5a9e'];
const FLOATING = new Set(['cloud', 'kite', 'moon', 'star']);
const col = (hex) => new THREE.Color(hex);

export class View {
  constructor(canvas, { quality = 'high' } = {}) {
    this.quality = quality;
    const high = quality === 'high';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !high, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 0.94;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, high ? 2 : 1.75);
    this.ratio = this.maxRatio;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#f1ddc0', 26, 68);
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 160);

    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    this.hemi = new THREE.HemisphereLight('#dceefa', '#c99c72', 1.0);
    this.sun = new THREE.DirectionalLight('#ffe0b0', 2.5);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.setScalar(high ? 2048 : 1024);
    s.camera.left = -9;
    s.camera.right = 9;
    s.camera.top = 16;
    s.camera.bottom = -12;
    s.camera.near = 1;
    s.camera.far = 60;
    s.bias = -0.0006;
    s.normalBias = 0.025;
    s.radius = high ? 3.5 : 2;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.makeSky();
    this.makeFloor();
    const marble = makeMarble();
    this.marbleUniforms = marble.uniforms;
    if (!high) this.marbleUniforms.uSteps.value = 12;
    this.marbleMesh = marble.mesh;
    this.marble = new THREE.Group();
    this.marble.add(this.marbleMesh);
    this.scene.add(this.marble);
    this.makeGuides();

    this.sparks = new Sparks(this.scene);
    this.chips = new Chips(this.scene);
    this.ripples = new Ripples(this.scene);
    this.trail = new Trail(this.scene);
    this.post = high ? new Post(r) : null;

    this.world3d = new THREE.Group();
    this.scene.add(this.world3d);
    this.propGroup = new THREE.Group();
    this.scene.add(this.propGroup);
    this.rows = new Map();
    this.hazards = new Map();
    this.beads = new Map();
    this.arches = new Map();
    this.chunks = new Map();
    this.propMeshes = new Map();

    const giant = new Builder();
    giant.ball(1.75, '#c9452f', 0, 0, 0);
    for (const [ry, rz, c] of [[0, 0, '#f6ecd2'], [Math.PI / 2, 0, '#f0b93a'], [0, 0, '#f6ecd2']]) giant.torus(1.73, 0.13, c, 0, 0, 0, ry ? 0 : Math.PI / 2, ry, rz);
    giant.torus(1.73, 0.13, '#38978f', 0, 0, 0, 0, 0, 0);
    this.chaser = this.toy(giant);
    this.chaser.visible = false;
    this.scene.add(this.chaser);
    this.chasing = 0;

    this.beadGeo = new THREE.TorusGeometry(0.15, 0.085, 12, 24);
    this.beadMat = new THREE.MeshStandardMaterial({ color: '#ffc457', metalness: 1, roughness: 0.22, emissive: '#7a4a08', emissiveIntensity: 0.55, envMapIntensity: 1.6 });
    this.pinMat = new THREE.MeshStandardMaterial({ color: '#d8ac52', metalness: 0.9, roughness: 0.3 });
    this.pinGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.06, 12);
    this.dowelGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 8);
    this.dowelGeo.rotateZ(Math.PI / 2);

    this.theme = null;
    this.colors = {
      fog: col('#f1ddc0'), top: col('#8fc9cf'), horizon: col('#f8e3c4'), sun: col('#ffe0b0'), hs: col('#dceefa'), hg: col('#c99c72'),
      sunDir: new THREE.Vector3(0.45, 0.85, 0.3).normalize(), sunI: 2.5, hemiI: 1,
    };
    this.time = 0;
    this.shake = 0;
    this.bump = 0;
    this.bumpV = 0;
    this.camX = 0;
    this.kick = 0;
    this.resize();
  }

  // -------------------------------------------------------------------------- set dressing

  makeSky() {
    this.skyUniforms = { top: { value: col('#8fc9cf') }, horizon: { value: col('#f8e3c4') }, line: { value: 0.9 } };
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        depthWrite: false,
        toneMapped: false, // must match the fog, which three.js never tone-maps
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.99999, 1.0); }',
        fragmentShader: `uniform vec3 top, horizon; uniform float line; varying vec2 vUv;
          void main(){ vec3 c = mix(horizon, top, smoothstep(line, line + 0.3, vUv.y));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    sky.frustumCulled = false;
    sky.renderOrder = 10; // after solid things, so it only fills what is left
    this.scene.add(sky);
  }

  makeFloor() {
    this.floorTextures = new Map();
    this.floorUniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { mapA: { value: null }, mapB: { value: null }, mixAB: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) }, water: { value: 0 }, time: { value: 0 } },
    ]);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.floorUniforms,
      fog: true,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        varying vec2 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xz;
          vec4 mvPosition = viewMatrix * w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        uniform sampler2D mapA, mapB; uniform float mixAB, water, time; uniform vec3 light;
        varying vec2 vW;
        void main() {
          vec2 uv = vW / ${FLOOR_CELL.toFixed(1)};
          if (water > 0.5) uv += vec2(sin(vW.y * 0.7 + time * 1.3), cos(vW.x * 0.6 + time * 1.1)) * 0.008;
          vec3 c = mix(texture2D(mapA, uv).rgb, texture2D(mapB, uv).rgb, mixAB);
          // the soft shadow of the whole track, far below it
          c *= 1.0 - 0.3 * exp(-pow(vW.x / 4.2, 2.0));
          c *= light;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 190), mat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = FLOOR_Y;
    this.scene.add(this.floor);
  }

  floorTexture(place) {
    let t = this.floorTextures.get(place);
    if (!t) {
      t = new THREE.CanvasTexture(paintFloor(place, this.quality === 'high' ? 1024 : 512));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.floorTextures.set(place, t);
      this.renderer.initTexture(t);
    }
    return t;
  }

  makeGuides() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(30,14,6,0.6)');
    grad.addColorStop(0.55, 'rgba(30,14,6,0.3)');
    grad.addColorStop(1, 'rgba(30,14,6,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const blobGeo = new THREE.PlaneGeometry(1, 1);
    blobGeo.rotateX(-Math.PI / 2);
    this.blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.blob.renderOrder = 2;

    const ringGeo = new THREE.RingGeometry(0.8, 1, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, depthWrite: false, opacity: 0.6, fog: false }));
    const under = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.1, 48), new THREE.MeshBasicMaterial({ color: '#2a160c', transparent: true, depthWrite: false, opacity: 0.22 }));
    under.geometry.rotateX(-Math.PI / 2);
    under.position.y = -0.003;
    this.marker.add(under);
    this.marker.renderOrder = 4;

    // shown after a fall: where you came down, and where you could have
    this.missRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ff3d2e', transparent: true, depthTest: false, opacity: 0.9, fog: false }));
    this.hopeRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#8dffa0', transparent: true, depthTest: false, opacity: 0.9, fog: false }));
    this.missRing.renderOrder = this.hopeRing.renderOrder = 20;
    this.missRing.visible = this.hopeRing.visible = false;
    this.scene.add(this.blob, this.marker, this.missRing, this.hopeRing);
  }

  // -------------------------------------------------------------------------- run set-up

  reset(sim, { cascade = true } = {}) {
    this.sim = sim;
    for (const m of [this.rows, this.hazards, this.beads, this.arches]) {
      for (const v of m.values()) this.drop(v);
      m.clear();
    }
    this.chunks.clear();
    this.sparks.clear();
    this.chips.clear();
    this.ripples.clear();
    this.trail.clear();
    this.dead = null;
    this.chasing = 0;
    this.chaser.visible = false;
    this.missRing.visible = this.hopeRing.visible = false;
    this.born = cascade ? this.time : -99;
    this.swoop = this.opened ? 0 : 1; // only the very first run gets the long look
    this.opened = true;
    this.shownPlace = null;
    this.squashT = 9;
    this.camX = 0;
    this.shake = 0;
    this.bump = this.bumpV = 0;
    this.marbleMesh.quaternion.identity();
    this.lastPos = null;
    this.marble.visible = true;
  }

  drop(view) {
    this.world3d.remove(view.obj);
    view.obj.traverse((o) => {
      if (o.isMesh && o.userData.own) o.geometry.dispose();
    });
  }

  mesh(geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  toy(builder, x = 0, y = 0, z = 0) {
    const m = this.mesh(builder.build(), toyMaterial(), x, y, z);
    m.userData.own = true;
    return m;
  }

  makeTile(tile, row, paint, theme, icy) {
    const variant = row.i % 4;
    const depth = row.len < 1 ? 0.96 : TILE_DEPTH;
    const g = new THREE.Group();
    const w = Math.round(tile.w * 10) / 10; // a handful of block sizes, so meshes are reused
    if (tile.kind === 'cracked') {
      const half = w / 2 - 0.025;
      const mat = woodMaterial({ wood: theme.wood, mode: 3, seed: variant });
      for (const side of [-1, 1]) {
        const m = this.mesh(roundedBox(half, 0.5, TILE_DEPTH - 0.04, 0.05), mat, (side * w) / 4, -0.29, 0);
        m.rotation.z = side * -0.085;
        m.rotation.y = side * 0.035;
        m.userData.side = side;
        g.add(m);
      }
    } else if (tile.kind === 'key') {
      const color = KEYS[Math.min(6, Math.floor(clamp(tile.hue, 0, 0.999) * 7))];
      g.add(this.mesh(roundedBox(w, 0.3, depth, 0.11), woodMaterial({ paint: color, wood: theme.wood, mode: 1, seed: variant, rough: 0.2, metal: 0.28 }), 0, -0.15, 0));
      for (const z of [-0.37, 0.37]) g.add(this.mesh(this.pinGeo, this.pinMat, 0, 0.01, z * depth));
      for (const z of [-0.33 * depth, 0.33 * depth]) {
        const d = this.mesh(this.dowelGeo, woodMaterial({ wood: theme.wood, mode: 2 }), 0, -0.38, z);
        d.scale.x = w + 0.35;
        g.add(d);
      }
    } else if (tile.kind === 'drum') {
      const b = new Builder();
      const rr = w / 2;
      const depth = Math.min(1, (TILE_DEPTH * 1.05) / w);
      b.cyl(rr, rr * 0.93, 0.62, paint, 0, -0.34, 0, 0, 0, 0, 32);
      b.cyl(rr * 0.9, rr * 0.9, 0.04, '#f6ecd2', 0, -0.015, 0, 0, 0, 0, 32);
      b.cyl(rr * 0.34, rr * 0.34, 0.045, theme.accent, 0, -0.01, 0, 0, 0, 0, 32);
      b.torus(rr * 0.95, 0.085, '#e2b354', 0, -0.05, 0);
      b.torus(rr * 0.93, 0.07, '#e2b354', 0, -0.63, 0);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const t = i % 2 ? 0.5 : -0.5;
        b.cyl(0.022, 0.022, 0.64, '#f6ecd2', Math.cos(a) * rr * 0.985, -0.34, Math.sin(a) * rr * 0.985, Math.sin(a) * t, 0, -Math.cos(a) * t, 5);
      }
      const m = this.toy(b);
      m.scale.z = depth;
      g.add(m);
    } else if (tile.kind === 'plank') {
      g.add(this.mesh(roundedBox(w, 0.42, TILE_DEPTH, 0.09), woodMaterial({ wood: theme.wood, mode: 2, seed: variant }), 0, -0.21, 0));
      const cap = woodMaterial({ paint, wood: theme.wood, mode: 1, seed: variant });
      for (const side of [-1, 1]) g.add(this.mesh(roundedBox(0.34, 0.47, TILE_DEPTH + 0.05, 0.09), cap, side * (w / 2 - 0.15), -0.215, 0));
    } else {
      const mat = woodMaterial({ paint, wood: theme.wood, mode: icy ? 1 : 0, seed: variant, rough: icy ? 0.1 : 0.42 });
      g.add(this.mesh(roundedBox(w, 0.55, TILE_DEPTH, 0.1), mat, 0, -0.275, 0));
    }
    return g;
  }

  makeRow(row) {
    const theme = THEMES[row.place];
    const g = new THREE.Group();
    g.position.z = Z(row.t);
    let paint = theme.paints[row.i % theme.paints.length];
    const icy = row.section.ice;
    if (icy) paint = '#' + col(paint).lerp(col('#e9f6ff'), 0.55).getHexString();
    const tiles = row.tiles.map((tile) => {
      const obj = this.makeTile(tile, row, paint, theme, icy);
      obj.position.x = tileX(tile, this.sim.b);
      g.add(obj);
      if (tile.move) {
        const amp = tile.move.type === 'sine' ? tile.move.amp : Math.abs(tile.move.from) / 2;
        const mid = tile.move.type === 'sine' ? tile.x : tile.x + tile.move.from / 2;
        const rail = this.mesh(this.dowelGeo, this.pinMat, mid, -0.62, 0);
        rail.scale.set(amp * 2 + 0.5, 0.8, 0.8);
        g.add(rail);
        for (const side of [-1, 1]) g.add(this.mesh(roundedBox(0.16, 0.28, 0.28, 0.06), woodMaterial({ paint: theme.accent, mode: 1 }), mid + side * (amp + 0.28), -0.62, 0));
      }
      return { obj, tile };
    });
    return { row, obj: g, tiles, landedAt: -9, hit: null };
  }

  makeGate(h, theme) {
    const b = new Builder();
    const half = h.w / 2;
    const paints = theme.paints;
    for (const side of [-1, 1]) {
      let i = 0;
      let end = half + 0.5;
      for (let x = half + 0.55; x < 5.3; x += 0.58, i++) {
        const top = 1.55 + (i % 2) * 0.2;
        b.cyl(0.062, 0.062, top + 0.55, paints[(i + 1) % paints.length], side * x, (top - 0.55) / 2, 0, 0, 0, 0, 10);
        b.ball(0.11, paints[(i + 3) % paints.length], side * x, top, 0);
        end = x;
      }
      const len = end - half;
      b.box(len, 0.12, 0.2, '#c9975f', side * (half + len / 2), -0.62, 0);
      b.box(len - 0.1, 0.07, 0.07, '#c9975f', side * (half + len / 2), 0.9, 0, 0, 0, 0, 0.02);
      // the door frame: what you have to get between
      b.box(0.2, 2.9, 0.26, theme.accent, side * (half + 0.1), 0.8, 0);
      b.ball(0.16, '#f6ecd2', side * (half + 0.1), 2.38, 0);
    }
    b.box(h.w + 0.4, 0.13, 0.2, theme.accent, 0, 2.2, 0);
    return this.toy(b);
  }

  makeHammer(h, theme) {
    const g = new THREE.Group();
    const L = 12; // hung from far above the top of the screen
    const arm = new Builder();
    const rad = 0.36;
    arm.cyl(0.05, 0.05, L - 0.2, '#c9975f', 0, -(L - 0.2) / 2, 0, 0, 0, 0, 8);
    arm.cyl(rad, rad, h.hw * 2, theme.paints[0], 0, -L, 0, 0, 0, Math.PI / 2, 28);
    for (const side of [-1, 1]) {
      arm.cyl(rad * 1.1, rad * 1.1, 0.14, '#e8b94a', side * (h.hw - 0.09), -L, 0, 0, 0, Math.PI / 2, 28);
      arm.cyl(rad * 0.55, rad * 0.55, 0.05, '#c9975f', side * (h.hw + 0.005), -L, 0, 0, 0, Math.PI / 2, 20);
    }
    arm.cyl(rad * 1.04, rad * 1.04, 0.16, '#f6ecd2', 0, -L, 0, 0, 0, Math.PI / 2, 28);
    arm.ball(0.16, '#d8ac52', 0, -L + rad + 0.08, 0);
    const swing = this.toy(arm, 0, 1.3 + L, 0);
    g.add(swing);
    g.userData.update = (b) => {
      swing.rotation.z = Math.asin(clamp(swingX(h, b) / L, -0.95, 0.95));
    };
    return g;
  }

  makeTrain(h, theme) {
    const g = new THREE.Group();
    const rail = new Builder();
    for (const z of [-0.27, 0.27]) rail.box(14, 0.07, 0.07, '#8d6a48', 0, 0.62, z, 0, 0, 0, 0.02);
    for (const side of [-1, 1]) rail.box(0.18, 5, 0.18, '#b98a58', side * 5.8, -2, 0);
    g.add(this.toy(rail));
    const dir = Math.sign(h.speed) || 1;
    const cars = h.cars.map((car, k) => {
      const b = new Builder();
      const len = car.len;
      const color = theme.paints[(k * 2 + h.cars.length) % theme.paints.length];
      b.box(len, 0.22, 0.66, '#4a4441', 0, 0.9, 0);
      if (car.kind === 'loco') {
        b.cyl(0.34, 0.34, len * 0.62, color, len * 0.17, 1.33, 0, 0, 0, Math.PI / 2, 20);
        b.box(len * 0.36, 0.82, 0.64, color, -len * 0.3, 1.42, 0);
        b.box(len * 0.44, 0.1, 0.76, '#e8b94a', -len * 0.3, 1.87, 0);
        b.cyl(0.16, 0.1, 0.34, '#33302e', len * 0.3, 1.78, 0);
        b.cyl(0.36, 0.36, 0.08, '#e8b94a', len * 0.48, 1.33, 0, 0, 0, Math.PI / 2, 20);
      } else {
        b.box(len * 0.96, 0.72, 0.68, color, 0, 1.36, 0);
        b.box(len, 0.11, 0.78, '#f6ecd2', 0, 1.77, 0);
        for (const x of [-len * 0.22, len * 0.22]) b.box(len * 0.22, 0.26, 0.72, '#f6ecd2', x, 1.42, 0, 0, 0, 0, 0.03);
      }
      for (const x of [-len * 0.3, len * 0.3]) for (const z of [-0.37, 0.37]) b.cyl(0.19, 0.19, 0.1, '#33302e', x, 0.84, z, Math.PI / 2, 0, 0, 16);
      const m = this.toy(b);
      m.scale.x = car.kind === 'loco' ? dir : 1;
      const twin = new THREE.Mesh(m.geometry, m.material);
      twin.castShadow = true;
      twin.scale.x = m.scale.x;
      g.add(m, twin);
      return [m, twin];
    });
    g.userData.update = (b) => {
      trainCars(h, b).forEach((c, i) => {
        cars[i][0].position.x = c.x;
        cars[i][1].position.x = c.x > 0 ? c.x - h.span : c.x + h.span;
      });
    };
    return g;
  }

  makeHazard(h) {
    const theme = THEMES[h.section.place];
    let obj;
    if (h.type === 'gate') {
      obj = this.makeGate(h, theme);
      obj.userData.update = (b) => (obj.position.x = swingX(h, b));
    } else if (h.type === 'hammer') obj = this.makeHammer(h, theme);
    else if (h.type === 'train') obj = this.makeTrain(h, theme);
    else if (h.type === 'roller') {
      const b = new Builder();
      const snow = h.section.place === 'snow';
      b.ball(h.hw, snow ? '#f4f7fb' : '#d8473a', 0, 0, 0);
      b.torus(h.hw * 0.97, 0.06, snow ? '#9fc0da' : '#f6ecd2', 0, 0, 0, 0, 0, 0);
      b.torus(h.hw * 0.97, 0.06, snow ? '#9fc0da' : '#f6ecd2', 0, 0, 0, 0, Math.PI / 2, 0);
      b.torus(h.hw * 0.97, 0.06, snow ? '#9fc0da' : '#f0b93a', 0, 0, 0);
      const ball = this.toy(b, 0, h.hw, 0);
      obj = new THREE.Group();
      obj.add(ball);
      obj.userData.update = (beat) => {
        const x = swingX(h, beat);
        ball.position.x = x;
        ball.rotation.z = -x / h.hw;
      };
    } else {
      const b = new Builder();
      const pts = [[0, 0], [0.15, 0], [0.2, 0.16], [0.22, 0.36], [0.16, 0.56], [0.085, 0.72], [0.09, 0.8], [0.135, 0.92], [0.12, 1.03], [0.06, 1.1], [0, 1.11]].map(([x, y]) => new THREE.Vector2(x, y));
      b.add(new THREE.LatheGeometry(pts, 20), '#fbf5e6', 0, 0, 0);
      b.torus(0.105, 0.03, '#d8392f', 0, 0.68, 0);
      b.torus(0.095, 0.026, '#d8392f', 0, 0.76, 0);
      b.cyl(0.165, 0.17, 0.05, '#d8392f', 0, 0.03, 0);
      obj = new THREE.Group();
      obj.add(this.toy(b, h.x, 0, 0));
    }
    obj.position.z = Z(h.t);
    obj.userData.update?.(this.sim.b);
    return { h, obj };
  }

  makeArch(section) {
    const theme = THEMES[section.place];
    const b = new Builder();
    for (const side of [-1, 1]) {
      b.cyl(0.19, 0.24, 9, '#c9975f', side * 5, 0.2, 0);
      b.ball(0.4, theme.accent, side * 5, 4.95, 0);
      b.cyl(0.34, 0.34, 0.18, theme.paints[2], side * 5, 4.45, 0);
    }
    let prev = null;
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const x = -5 + 10 * u;
      const y = 4.5 - Math.sin(u * Math.PI) * 0.75;
      if (prev) b.box(Math.hypot(x - prev[0], y - prev[1]) + 0.06, 0.05, 0.05, '#f6ecd2', (x + prev[0]) / 2, (y + prev[1]) / 2, 0, 0, 0, Math.atan2(y - prev[1], x - prev[0]), 0.01);
      prev = [x, y];
      if (i > 0 && i < 18) b.cone(0.22, 0.45, theme.paints[i % theme.paints.length], x, y - 0.27, 0, 3, Math.PI);
    }
    const obj = this.toy(b);
    obj.position.z = Z(section.b0 - 0.5);
    obj.castShadow = false;
    return { section, obj };
  }

  // -------------------------------------------------------------------------- keeping up

  sync(b) {
    const world = this.sim.world;
    const lo = b - BEHIND;
    const hi = b + AHEAD;
    let i = Math.max(0, this.sim.next - 6);
    for (; i < world.rows.length && world.rows[i].t <= hi; i++) {
      const row = world.rows[i];
      if (row.t >= lo && !this.rows.has(row)) {
        const v = this.makeRow(row);
        this.rows.set(row, v);
        this.world3d.add(v.obj);
      }
    }
    for (let k = Math.max(0, this.sim.hazardFrom - 2); k < world.hazards.length && world.hazards[k].t <= hi; k++) {
      const h = world.hazards[k];
      if (h.t >= b - 1.5 && !this.hazards.has(h)) {
        const v = this.makeHazard(h);
        this.hazards.set(h, v);
        this.world3d.add(v.obj);
      }
    }
    for (let k = this.sim.beadFrom; k < world.beads.length && world.beads[k].t <= hi; k++) {
      const bead = world.beads[k];
      if (!bead.taken && bead.t >= b - 0.5 && !this.beads.has(bead)) {
        const obj = this.mesh(this.beadGeo, this.beadMat, bead.x, 0.4, Z(bead.t));
        obj.receiveShadow = false;
        this.beads.set(bead, { bead, obj });
        this.world3d.add(obj);
      }
    }
    for (const s of world.sections) {
      if (s.index === 0 || s.b0 > hi || s.b0 < b - 1) continue;
      if (world.sections[s.index - 1].place !== s.place && !this.arches.has(s)) {
        const v = this.makeArch(s);
        this.arches.set(s, v);
        this.world3d.add(v.obj);
      }
    }
    for (const [row, v] of this.rows) if (row.t < lo) (this.drop(v), this.rows.delete(row));
    for (const [h, v] of this.hazards) if (h.t < b - 1.6) (this.drop(v), this.hazards.delete(h));
    for (const [bead, v] of this.beads) if (bead.t < b - 0.6) (this.drop(v), this.beads.delete(bead));
    for (const [s, v] of this.arches) if (s.b0 < b - 2.5) (this.drop(v), this.arches.delete(s));
    this.syncProps(b);
  }

  syncProps(b) {
    const CH = 3;
    const first = Math.floor((b - 5) / CH);
    const last = Math.floor((b + 24) / CH);
    for (const c of this.chunks.keys()) if (c < first || c > last) this.chunks.delete(c);
    for (let c = first; c <= last; c++) {
      if (this.chunks.has(c)) continue;
      const world = this.sim.world;
      world.ensure((c + 1) * CH);
      const section = world.sectionAt(Math.max(0, c * CH + 1.5));
      const theme = THEMES[section.place];
      const rng = makeRng(hash(world.seed, c, 99));
      const items = [];
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const name = rng.pick(theme.props);
          const floating = FLOATING.has(name);
          // three belts: peeking up beside the track, standing on the floor, and far off
          const belt = k === 0 ? 0 : k < 3 ? 1 : 2;
          if (belt === 0 && !rng.chance(0.75)) continue;
          const x = side * (belt === 0 ? rng.range(6.8, 8.8) : belt === 1 ? rng.range(9.5, 16) : rng.range(17, 29));
          let scale = belt === 0 ? rng.range(1.15, 1.6) : belt === 1 ? rng.range(1.4, 2.3) : rng.range(2, 3.2);
          let y = FLOOR_Y;
          if (floating) {
            y = rng.range(-9, -6);
            scale *= name === 'cloud' ? 0.62 : 0.8;
          } else if (belt === 0) y = rng.range(-9, -7);
          items.push({
            key: `${name}|${section.place}|${rng.int(0, 2)}`,
            name, place: section.place,
            x, y, z: Z(c * CH + rng.range(0, CH)),
            s: scale, ry: -side * rng.range(0, 0.5) + rng.range(-0.25, 0.25), bob: floating ? rng.range(0, 6.3) : null,
          });
        }
      }
      this.chunks.set(c, items);
    }
    // the whole toy box keeps time: a little squash on every beat
    const phase = b - Math.floor(b);
    this.pulse = b > 0 ? Math.exp(-phase * 7) * Math.min(1, phase * 14) : 0;
    this.placeProps();
  }

  placeProps() {
    const used = (this.used ||= new Map());
    used.clear();
    const o = (this.dummy ||= new THREE.Object3D());
    for (const items of this.chunks.values()) {
      for (const it of items) {
        let p = this.propMeshes.get(it.key);
        if (!p) {
          const variant = +it.key.split('|')[2];
          const geo = propGeometry(it.name, it.place, THEMES[it.place].paints, variant);
          p = new THREE.InstancedMesh(geo, toyMaterial(), 40);
          p.frustumCulled = false;
          p.receiveShadow = false;
          this.propGroup.add(p);
          this.propMeshes.set(it.key, p);
        }
        const n = used.get(it.key) || 0;
        if (n >= 40) continue;
        let y = it.y;
        if (it.bob !== null) y += Math.sin(this.time * 0.9 + it.bob) * 0.25;
        o.position.set(it.x, y, it.z);
        o.rotation.set(0, it.ry, 0);
        const squash = it.bob === null ? this.pulse * 0.035 : 0;
        o.scale.set(it.s * (1 + squash * 0.6), it.s * (1 - squash), it.s * (1 + squash * 0.6));
        o.updateMatrix();
        p.setMatrixAt(n, o.matrix);
        used.set(it.key, n + 1);
      }
    }
    for (const [key, p] of this.propMeshes) {
      p.count = used.get(key) || 0;
      p.visible = p.count > 0;
      p.instanceMatrix.needsUpdate = true;
    }
  }

  applyTheme(dt, b) {
    const section = this.sim.world.sectionAt(Math.max(0, b + 0.6));
    const theme = THEMES[section.place];
    const hour = HOURS[section.loop % HOURS.length];
    const c = this.colors;
    const first = this.theme === null;
    const k = first ? 1 : 1 - Math.exp(-dt * 2.2);
    if (this.themePlace !== section.place) {
      this.themePlace = section.place;
      const u = this.floorUniforms;
      const tex = this.floorTexture(section.place);
      if (first) u.mapA.value = u.mapB.value = tex;
      else {
        u.mapA.value = u.mixAB.value > 0.5 ? u.mapB.value : u.mapA.value;
        u.mapB.value = tex;
        u.mixAB.value = 0;
      }
    }
    this.theme = theme;
    const tmp = (this.tmpColor ||= new THREE.Color());
    const tint = hour.tint;
    const toward = (color, hex, t = 1) => {
      tmp.set(hex);
      tmp.r *= 1 + (tint[0] - 1) * t;
      tmp.g *= 1 + (tint[1] - 1) * t;
      tmp.b *= 1 + (tint[2] - 1) * t;
      color.lerp(tmp, k);
    };
    toward(c.fog, theme.fog);
    toward(c.top, theme.top);
    toward(c.horizon, theme.horizon);
    toward(c.sun, theme.sun);
    toward(c.hs, theme.hemiSky, 0.6);
    toward(c.hg, theme.hemiGround, 0.6);
    c.sunI += (theme.sunI - c.sunI) * k;
    c.hemiI += (theme.hemiI - c.hemiI) * k;
    c.sunDir.lerp(this.tmpVec ? this.tmpVec.fromArray(hour.sunDir).normalize() : (this.tmpVec = new THREE.Vector3().fromArray(hour.sunDir).normalize()), k).normalize();

    this.scene.fog.color.copy(c.fog);
    this.skyUniforms.top.value.copy(c.top);
    this.skyUniforms.horizon.value.copy(c.fog);
    this.sun.color.copy(c.sun);
    this.sun.intensity = c.sunI;
    this.hemi.color.copy(c.hs);
    this.hemi.groundColor.copy(c.hg);
    this.hemi.intensity = c.hemiI;
    const u = this.floorUniforms;
    u.mixAB.value = Math.min(1, u.mixAB.value + dt * 0.9);
    u.water.value = section.place === 'bath' ? 1 : 0;
    u.time.value = this.time;
    u.light.value.setRGB(tint[0], tint[1], tint[2]).multiplyScalar(0.92);
    const m = this.marbleUniforms;
    m.uSun.value.copy(c.sunDir);
    m.uSunColor.value.copy(c.sun);
    m.uTop.value.copy(c.top);
    m.uHorizon.value.copy(c.horizon);
    m.uGround.value.copy(c.hg);
  }

  // -------------------------------------------------------------------------- reactions

  onEvent(e) {
    const theme = this.theme || THEMES.nursery;
    const rnd = Math.random;
    if (e.type === 'land') {
      const rv = this.rows.get(e.row);
      if (rv) {
        rv.landedAt = this.time;
        rv.hit = e.tile;
        rv.off = e.off;
        rv.edge = e.edge;
      }
      this.squashT = 0;
      this.bumpV -= e.row.len >= 1 ? 0.9 : 0.4;
      const z = e.z;
      const dust = col(theme.paints[e.row.i % theme.paints.length]).lerp(col('#fff6e0'), 0.55);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.283 + rnd();
        this.sparks.emit(e.x + Math.cos(a) * 0.2, 0.05, z + Math.sin(a) * 0.2, {
          vx: Math.cos(a) * (1.4 + rnd()), vy: 0.5 + rnd(), vz: Math.sin(a) * (1 + rnd()), g: 2, drag: 4,
          life: 0.45 + rnd() * 0.2, size: 0.11, grow: 0.2, color: dust, alpha: 0.7,
        });
      }
      this.ripples.emit(e.x, 0.02, z, e.perfect ? col('#ffd45e') : col('#fff4dd'), 0.3, e.perfect ? 1.5 : 0.85, e.perfect ? 0.55 : 0.35);
      if (e.perfect) {
        const gold = col('#ffd45e');
        const n = 8 + Math.min(16, e.combo * 3);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283;
          this.sparks.emit(e.x, 0.1, z, { vx: Math.cos(a) * 2.6, vy: 2 + rnd() * 2.4, vz: Math.sin(a) * 1.6, g: 8, drag: 1.5, life: 0.5 + rnd() * 0.3, size: 0.2, color: gold, star: true });
        }
      }
      if (e.edge) {
        for (let i = 0; i < 8; i++) this.sparks.emit(e.x, 0.05, z, { vx: (rnd() - 0.5) * 3, vy: 1.5 + rnd() * 2, vz: (rnd() - 0.5) * 2, g: 7, life: 0.45, size: 0.15, color: col('#ffffff'), star: true });
        this.shake = Math.max(this.shake, 0.12);
      }
    } else if (e.type === 'launch') {
      this.kick = 1;
      const z = Z(e.row.t);
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * 6.283;
        this.sparks.emit(e.x + Math.cos(a) * 0.5, 0.1, z + Math.sin(a) * 0.4, { vx: Math.cos(a), vy: 3 + rnd() * 4, vz: Math.sin(a), g: 6, life: 0.7, size: 0.17, color: col(theme.paints[i % 5]).lerp(col('#ffffff'), 0.35), star: true });
      }
    } else if (e.type === 'bead') {
      const v = this.beads.get(e.bead);
      const z = Z(e.bead.t);
      if (v) (this.drop(v), this.beads.delete(e.bead));
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283;
        this.sparks.emit(e.bead.x, 0.4, z, { vx: Math.cos(a) * 3, vy: Math.sin(a) * 3 + 1.5, vz: -2 - rnd(), g: 4, drag: 2.5, life: 0.55, size: 0.2, color: col('#ffcb55'), star: true });
      }
      this.ripples.emit(e.bead.x, 0.4, z, col('#ffcb55'), 0.15, 1.1, 0.4);
    } else if (e.type === 'near') {
      this.shake = Math.max(this.shake, 0.22);
      const p = this.marble.position;
      for (let i = 0; i < 20; i++) this.sparks.emit(p.x, p.y, p.z, { vx: (rnd() - 0.5) * 5, vy: (rnd() - 0.5) * 5, vz: rnd() * 3, drag: 3, life: 0.5, size: 0.2, color: col('#bff4ff'), star: true });
    } else if (e.type === 'die') this.onDeath(e);
  }

  onDeath(e) {
    const p = this.marble.position;
    const forward = BEAT_Z / this.sim.beatSec;
    const hit = !!e.hazard;
    this.dead = {
      t: 0, b: e.b, reason: e.reason,
      pos: p.clone(),
      vel: new THREE.Vector3(e.vx * 0.6, hit ? 4.5 : -3, hit ? forward * 0.45 : -forward * 0.55),
    };
    this.shake = hit ? 0.55 : 0.3;
    if (hit) {
      const h = e.hazard;
      let hx = e.x;
      if (h.type === 'hammer' || h.type === 'roller') hx = swingX(h, e.b);
      else if (h.type === 'skittle') hx = h.x;
      this.dead.vel.x = (e.x >= hx ? 1 : -1) * 6;
      this.missRing.position.set(e.x, this.marble.position.y, this.marble.position.z);
      this.missRing.rotation.x = Math.PI / 2;
      this.missRing.scale.setScalar(0.62);
      this.missRing.visible = true;
      for (let i = 0; i < 26; i++) this.chips.emit(p.x, p.y, p.z, { vx: (Math.random() - 0.5) * 9, vy: Math.random() * 6, vz: (Math.random() - 0.3) * 8, size: 0.14, life: 1.2, color: col(THEMES[h.section.place].paints[i % 5]) });
    } else {
      const z = Z(e.row.t);
      this.missRing.position.set(e.x, 0.05, z);
      this.missRing.rotation.x = 0;
      this.missRing.scale.setScalar(0.5);
      this.missRing.visible = true;
      let best = null;
      for (const tile of e.row.tiles) {
        if (!isSolid(tile)) continue;
        const c = tileX(tile, e.row.t);
        const near = clamp(e.x, c - tile.w / 2 + 0.25, c + tile.w / 2 - 0.25);
        if (best === null || Math.abs(near - e.x) < Math.abs(best - e.x)) best = near;
      }
      if (best !== null) {
        this.hopeRing.position.set(best, 0.05, z);
        this.hopeRing.scale.setScalar(0.5);
        this.hopeRing.visible = true;
      }
      if (e.reason === 'cracked') {
        const rv = this.rows.get(e.row);
        if (rv) rv.broken = { tile: e.tile, at: this.time };
        const wood = col('#8b7360');
        for (let i = 0; i < 34; i++) this.chips.emit(e.x + (Math.random() - 0.5) * 1.2, -0.1, z + (Math.random() - 0.5), { vx: (Math.random() - 0.5) * 5, vy: Math.random() * 5, vz: (Math.random() - 0.5) * 4, size: 0.16, life: 1.4, color: wood });
      }
    }
  }

  confetti() {
    const p = this.marble.position;
    const theme = this.theme || THEMES.nursery;
    for (let i = 0; i < 90; i++) {
      this.chips.emit(p.x + (Math.random() - 0.5) * 5, 3 + Math.random() * 1.5, p.z - 3 - Math.random() * 5, {
        vx: (Math.random() - 0.5) * 3, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 2 - 4, g: 4, drag: 1.2,
        size: 0.13, life: 2.2, color: col(theme.paints[i % 5]),
      });
    }
  }

  // passing under the arch into a new place: the posts throw their colours
  welcome(b) {
    const s = this.sim.world.sectionAt(Math.max(0, b));
    // during the quiet beats, paint the next place's floor so that arriving there costs nothing
    if (s.phase === 'rest') {
      const next = this.sim.world.sections[s.index + 1];
      if (next && !this.floorTextures.has(next.place)) this.floorTexture(next.place);
    }
    if (this.shownPlace === s.place) return;
    const first = this.shownPlace === null;
    this.shownPlace = s.place;
    if (first || this.dead) return;
    this.kick = Math.max(this.kick, 0.55);
    const paints = THEMES[s.place].paints;
    const z = Z(b) - 2.5;
    for (let i = 0; i < 70; i++) {
      const side = i % 2 ? 1 : -1;
      this.chips.emit(side * 4.6, 3.5 + Math.random(), z + (Math.random() - 0.5) * 2, {
        vx: -side * (1 + Math.random() * 5), vy: 1 + Math.random() * 5, vz: -3 - Math.random() * 5, g: 6, drag: 1,
        size: 0.14, life: 1.8, color: col(paints[i % paints.length]),
      });
    }
  }

  // -------------------------------------------------------------------------- every frame

  update(dt, b, x) {
    const sim = this.sim;
    this.time += dt;
    const bs = sim.beatSec;
    const viewB = this.dead ? this.dead.b : b;
    this.sync(viewB);
    this.applyTheme(dt, viewB);
    this.welcome(viewB);

    // blocks: moving, being struck, falling away behind
    const since = this.time - this.born;
    for (const v of this.rows.values()) {
      const row = v.row;
      const rel = row.t - b;
      let y = 0;
      // blocks far ahead rise into place out of the depths
      if (rel > 10.5) y = -7 * smooth(clamp((rel - 10.5) / 3, 0, 1));
      if (since < 1.2) y -= 5 * (1 - smooth(clamp((since - Math.max(0, rel) * 0.035) / 0.32, 0, 1)));
      const hitAge = this.time - v.landedAt;
      v.obj.position.y = y;
      const gone = b - row.t - 0.14;
      v.tiles.forEach(({ obj, tile }, i) => {
        obj.position.x = tileX(tile, b);
        let ty = 0;
        let rz = 0;
        let rx = 0;
        if (v.hit === tile && hitAge < 0.6) {
          const spring = Math.exp(-hitAge * 9) * Math.cos(hitAge * 24);
          ty = -(tile.kind === 'drum' ? 0.26 : 0.14) * spring;
          rz = -(v.edge ? 0.16 : 0.035) * clamp(v.off * 2, -1, 1) * spring;
        }
        if (gone > 0 && !this.dead) {
          const t = Math.max(0, gone * bs - i * 0.05);
          // slow enough to watch it go
          ty -= 4.5 * t * t + 0.25 * t;
          const heft = Math.min(1, 1.8 / tile.w); // long planks tip, small blocks spin
          rz += t * (obj.position.x > 0 ? -1.9 : 1.9) * heft * heft;
          rx += t * (i % 2 ? 1.5 : -1.2);
        }
        if (v.broken && v.broken.tile === tile) {
          const t = this.time - v.broken.at;
          for (const half of obj.children) {
            const side = half.userData.side;
            half.position.y = -0.29 - 9 * t * t;
            half.rotation.z = side * (-0.085 - t * 4);
            half.position.x = side * (tile.w / 4 + t * 0.7);
          }
        }
        obj.position.y = ty;
        obj.rotation.set(rx, 0, rz);
      });
    }
    for (const v of this.hazards.values()) {
      v.obj.userData.update?.(b);
      const rel = v.h.t - b;
      v.obj.position.y = rel > 7.4 ? -9 * smooth(clamp((rel - 7.4) / 1.8, 0, 1)) : 0;
      v.obj.visible = rel < 9.6;
      const gone = -rel - 0.32;
      if (gone > 0 && !this.dead) v.obj.position.y -= 9 * (gone * bs) * (gone * bs) + gone;
      if (since < 1.2) v.obj.position.y -= 6 * (1 - smooth(clamp((since - Math.max(0, rel) * 0.035) / 0.4, 0, 1)));
    }
    for (const v of this.beads.values()) {
      v.obj.rotation.y = this.time * 3 + v.bead.t;
      v.obj.position.y = 0.42 + Math.sin(this.time * 4 + v.bead.t * 2) * 0.06;
      if (Math.random() < dt * 3) this.sparks.emit(v.obj.position.x + (Math.random() - 0.5) * 0.5, 0.45 + Math.random() * 0.3, v.obj.position.z, { life: 0.4, size: 0.12, color: col('#ffe39a'), star: true });
    }

    this.updateChaser(dt, viewB, x);
    this.updateMarble(dt, b, x);
    this.updateCamera(dt, b, x);

    this.sparks.update(dt);
    this.chips.update(dt);
    this.ripples.update(dt);
    // dust hanging in the sunlight
    if (Math.random() < dt * 14) {
      const z = Z(viewB + Math.random() * 7);
      this.sparks.emit((Math.random() - 0.5) * 14, Math.random() * 4 - 0.5, z, {
        vx: (sim.world.windAt(viewB) || 0) * 3 + (Math.random() - 0.5) * 0.3, vy: this.themePlace === 'snow' ? -0.9 : 0.12, drag: 0.1,
        life: 3, size: this.themePlace === 'snow' ? 0.1 : 0.055, color: col(this.theme.mote), alpha: 0.65,
      });
    }
    this.updateWeather(dt, viewB);

    this.floor.position.z = Math.round(this.camera.position.z / FLOOR_CELL) * FLOOR_CELL - 40;

    if (this.post) this.post.render(this.scene, this.camera, this.focus, this.time);
    else this.renderer.render(this.scene, this.camera);
  }

  updateChaser(dt, b, x) {
    const s = this.sim.world.sectionAt(Math.max(0, b));
    const on = s.set === 'chase' && b < s.b1 - 1;
    this.chasing += ((on ? 1 : 0) - this.chasing) * Math.min(1, dt * 2.2);
    const c = this.chaser;
    c.visible = this.chasing > 0.03;
    if (!c.visible) return;
    const gap = 2.7 + Math.sin(b * 1.4) * 0.35 + (1 - this.chasing) * 5;
    const beatPhase = b - Math.floor(b);
    c.position.set(c.position.x + (x * 0.6 - c.position.x) * Math.min(1, dt * 1.5), -1.0 + Math.abs(Math.sin(beatPhase * Math.PI)) * 0.25, Z(b) + gap);
    c.rotation.x = -(b * BEAT_Z) / 1.75;
    if (Math.random() < dt * 30) {
      this.chips.emit(c.position.x + (Math.random() - 0.5) * 2.6, -0.2, c.position.z - 1.3, { vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 3, vz: -Math.random() * 3, size: 0.11, life: 0.8, color: col('#d9a86c') });
      this.shake = Math.max(this.shake, 0.035);
    }
  }

  updateWeather(dt, b) {
    const wind = this.sim.world.windAt(b);
    if (wind && Math.random() < dt * 30 * Math.abs(wind)) {
      // streamers you can see the wind by
      const z = Z(b + Math.random() * 5);
      const x = -Math.sign(wind) * (4 + Math.random() * 3);
      const y = Math.random() * 2.6;
      for (let i = 0; i < 7; i++) {
        this.sparks.emit(x - Math.sign(wind) * i * 0.16, y, z, { vx: Math.sign(wind) * 9, drag: 0, life: 1.0 - i * 0.04, size: 0.09 - i * 0.007, color: col('#ffffff'), alpha: 0.8 });
      }
    }
    if (this.themePlace === 'snow' && Math.random() < dt * 40) {
      this.sparks.emit((Math.random() - 0.5) * 16, 3 + Math.random() * 3, Z(b + Math.random() * 9), { vx: (Math.random() - 0.5) * 0.6, vy: -1.3, drag: 0, life: 3.5, size: 0.09, color: col('#ffffff') });
    }
  }

  updateMarble(dt, b, x) {
    const m = this.marble;
    this.squashT += dt;
    if (this.dead) {
      const d = this.dead;
      d.t += dt;
      d.vel.y -= 24 * dt;
      d.pos.addScaledVector(d.vel, dt);
      // far below, it finds the floor: bounce, puff, and roll to a stop
      const ground = FLOOR_Y + MARBLE_R * 2;
      if (d.pos.y < ground && d.vel.y < 0) {
        d.pos.y = ground;
        if (d.vel.y < -3) {
          const dust = col('#fff3dc');
          for (let i = 0; i < 22; i++) {
            const a = (i / 22) * 6.283;
            this.sparks.emit(d.pos.x, ground, d.pos.z, { vx: Math.cos(a) * 4, vy: 0.6 + Math.random(), vz: Math.sin(a) * 4, g: 1, drag: 3, life: 0.7, size: 0.35, grow: 0.5, color: dust, alpha: 0.8 });
          }
          this.ripples.emit(d.pos.x, FLOOR_Y + 0.1, d.pos.z, col('#fff3dc'), 0.4, 3.2, 0.6);
        }
        d.vel.y = -d.vel.y * 0.42;
        d.vel.x *= 0.7;
        d.vel.z *= 0.7;
      }
      m.position.copy(d.pos);
      this.marbleMesh.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0.4).normalize(), -dt * 9);
      m.scale.setScalar(Math.min(1.6, 1 + d.t));
      this.blob.visible = false;
      this.marker.visible = false;
      const pulse = 1 + Math.sin(this.time * 14) * 0.12;
      this.hopeRing.scale.setScalar(0.5 * pulse);
      this.trail.update(dt, m.position, 0);
      return;
    }
    const sim = this.sim;
    const h = sim.height(b);
    const y = MARBLE_R + h;
    const prev = this.lastPos;
    m.position.set(x, y, Z(b));
    if (prev) {
      const dz = m.position.z - prev.z;
      const dx = m.position.x - prev.x;
      this.axis ||= new THREE.Vector3();
      this.marbleMesh.rotateOnWorldAxis(this.axis.set(1, 0, 0), (dz / MARBLE_R) * 0.32);
      this.marbleMesh.rotateOnWorldAxis(this.axis.set(0, 0, 1), -(dx / MARBLE_R) * 0.8);
      prev.copy(m.position);
    } else this.lastPos = m.position.clone();

    // weight: flatten on the block, stretch through the air
    const s = this.squashT;
    const squash = s < 0.22 ? Math.exp(-s * 16) * Math.cos(s * 22) : 0;
    const stretch = Math.min(1, h / HOP) < 0.5 ? (0.5 - Math.min(1, h / HOP) * 0.5) * 0.14 : 0;
    const sy = 1 - 0.34 * squash + (s > 0.07 ? stretch : 0);
    const sxz = 1 + 0.24 * squash - (s > 0.07 ? stretch * 0.5 : 0);
    m.scale.set(sxz, sy, sxz);
    m.position.y -= (1 - sy) * MARBLE_R;

    this.marbleUniforms.uGlow.value += (Math.min(1, Math.max(0, sim.combo - 2) / 5) - this.marbleUniforms.uGlow.value) * Math.min(1, dt * 6);
    this.trail.update(dt, m.position, sim.combo >= 3 ? Math.min(1, sim.combo / 6) : 0);

    // the shadow, only where there is something to catch it
    const rows = sim.world.rows;
    let under = false;
    for (let i = Math.max(0, sim.next - 1); i <= sim.next && i < rows.length; i++) {
      const row = rows[i];
      if (Math.abs(row.t - b) * BEAT_Z < TILE_DEPTH / 2) {
        for (const tile of row.tiles) if (Math.abs(x - tileX(tile, b)) < tile.w / 2 + 0.1) under = true;
      }
    }
    this.blob.visible = under;
    this.blob.position.set(x, 0.015, Z(b));
    this.blob.scale.setScalar(Math.max(0.45, 1.05 - h * 0.35));

    const next = rows[sim.next];
    const left = next.t - b;
    const u = clamp(1 - left / (next.t - sim.from), 0, 1);
    this.marker.visible = sim.next > 0;
    this.marker.position.set(clamp(x + sim.vx * 0.03, -3.4, 3.4), 0.035, Z(next.t));
    this.marker.scale.setScalar(0.72 - 0.38 * u);
    this.marker.material.opacity = 0.25 + 0.6 * u;
    // turns to gold when you are lined up to strike a block dead centre
    const px = this.marker.position.x;
    const centred = next.tiles.some((t) => t.kind !== 'cracked' && t.kind !== 'plank' && Math.abs(px - tileX(t, next.t)) < Math.min(0.2, t.w * 0.14));
    this.marker.material.color.set(centred ? '#ffc93c' : '#fff6dc');
  }

  updateCamera(dt, b, x) {
    const cam = this.camera;
    const portrait = cam.aspect < 1;
    const d = this.dead;
    this.camX += ((d ? this.camX : x * 0.34) - this.camX) * Math.min(1, dt * 7);
    this.bumpV += (-this.bump * 260 - this.bumpV * 22) * dt;
    this.bump += this.bumpV * dt;
    this.shake *= Math.exp(-dt * 7);
    this.kick *= Math.exp(-dt * 2.5);
    const camB = d ? d.b + Math.min(0.35, d.t * 0.5) : b;
    const z = Z(camB);
    this.swoop = Math.max(0, this.swoop - dt / 1.5);
    const sw = this.swoop * this.swoop * (3 - 2 * this.swoop);
    const height = this.camHeight + this.kick * 0.7 + this.chasing * 1.7 + sw * 5.5;
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    cam.position.set(this.camX + sx, height + this.bump * 0.6 + sy, z + this.camBack + this.kick * 0.3 + this.chasing * 2.4 + sw * 4.5);
    const look = (this.look ||= new THREE.Vector3());
    look.set(this.camX * 1.12 + sx, this.bump * 0.6 + sy, z - this.camLook);
    if (d) {
      const k = smooth(clamp(d.t / 0.7, 0, 1)) * 0.45;
      look.y += (Math.max(-6, d.pos.y) - look.y) * k;
      look.x += (d.pos.x - look.x) * k * 0.6;
      look.z += (d.pos.z - look.z) * k;
    }
    cam.lookAt(look);
    this.focus = Math.hypot(this.camHeight, this.camBack);
    this.sun.position.set(0, 0, z - 4).addScaledVector(this.colors.sunDir, 26);
    this.sun.target.position.set(0, 0, z - 4);
  }

  resize(w = window.innerWidth, h = window.innerHeight) {
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = w / h;
    if (cam.aspect >= 1) {
      cam.fov = 44;
      this.camHeight = 5.1;
      this.camBack = 6.1;
      this.camLook = 5.4;
    } else {
      // tall screens: pull back until the whole width of the track fits
      const half = 3.55;
      const tanV = Math.min(0.64, half / (11 * cam.aspect));
      const dist = half / (tanV * cam.aspect);
      cam.fov = (2 * Math.atan(tanV) * 180) / Math.PI;
      this.camHeight = dist * 0.68;
      this.camBack = dist * 0.73;
      this.camLook = dist * 0.54;
    }
    cam.updateProjectionMatrix();
    // screen pixels per world unit sideways, at the marble
    const pitch = Math.atan2(this.camHeight, this.camBack + this.camLook);
    const depth = this.camBack * Math.cos(pitch) + (this.camHeight - MARBLE_R - 0.6) * Math.sin(pitch);
    // a little quicker than one-to-one, so the wrist does not have to travel far
    this.pxPerUnit = (0.8 * h) / 2 / (depth * Math.tan((cam.fov * Math.PI) / 360));
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.post?.setSize(size.x, size.y);
    this.sparks.material.uniforms.uScale.value = size.y / (2 * Math.tan((cam.fov * Math.PI) / 360));
    // where the floor runs out: the sky starts just under that line
    this.skyUniforms.line.value = 0.5 + 0.5 * Math.tan(Math.atan2(this.camHeight, this.camBack + this.camLook)) / Math.tan((cam.fov * Math.PI) / 360);
  }

  // drop resolution rather than frames
  setRatio(ratio) {
    this.ratio = clamp(ratio, 0.8, this.maxRatio);
    this.resize(this.width, this.height);
  }
}
