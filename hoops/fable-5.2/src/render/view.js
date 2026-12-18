// The 3D view: renderer, post-processing, arena, the four player rigs, the ball, effects and cameras.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createArena, createPlayerRig } from '../modules.js';
import { COURT, hoopX } from '../sim/constants.js';
import { createFX } from './fx.js';
import { createCameraRig } from './camera.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }

function makeBallTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#f08a2c'); grd.addColorStop(0.5, '#e8761e'); grd.addColorStop(1, '#c95f14');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  // pebbled leather
  for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(90,40,8,0.16)' : 'rgba(255,190,120,0.12)'; g.fillRect(Math.random() * 512, Math.random() * 256, 1.6, 1.6); }
  g.strokeStyle = '#1a1009'; g.lineWidth = 5; g.lineCap = 'round';
  const line = (f) => { g.beginPath(); for (let x = 0; x <= 512; x += 4) { const y = f(x / 512); if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); };
  line(() => 128);
  for (const u of [0, 256, 512]) { g.beginPath(); g.moveTo(u, 0); g.lineTo(u, 256); g.stroke(); }
  line((u) => 128 + 78 * Math.cos(u * Math.PI * 2));
  line((u) => 128 - 78 * Math.cos(u * Math.PI * 2));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function createView(container, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false; // counted per whole frame (all passes) and reset in frame()
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  const camera = new THREE.PerspectiveCamera(31, 16 / 9, 0.3, 400);
  const camRig = createCameraRig(camera);

  let teams = opts.teams;
  let arena = createArena({ renderer, teams });
  scene.add(arena.group);

  const fx = createFX(scene);

  // ball
  const ballMat = new THREE.MeshStandardMaterial({ map: makeBallTexture(), roughness: 0.62, metalness: 0.0, emissive: new THREE.Color(0xff5a00), emissiveIntensity: 0 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(COURT.ballR, 28, 18), ballMat);
  ball.castShadow = true; scene.add(ball);
  const ballPos = new THREE.Vector3(0, 1.2, 0), ballOff = new THREE.Vector3(), ballLast = new THREE.Vector3(0, 1.2, 0), tmp = new THREE.Vector3();
  let ballMode = '', ballHolder = -1;
  const ballAxis = new THREE.Vector3(0, 0, -1), ballQ = new THREE.Quaternion();

  const fireLight = new THREE.PointLight(0xff7a1a, 0, 9, 1.6);
  fireLight.position.set(0, 2, 0); scene.add(fireLight);

  // rigs
  let rigs = [];
  let defs = [];
  function setMatch(t, players /* [{def, team, human, color}] x4 */) {
    for (const r of rigs) { scene.remove(r.group); if (r.dispose) r.dispose(); }
    rigs = []; defs = players;
    teams = t;
    if (arena.setTeams) arena.setTeams(t[0], t[1]);
    for (let i = 0; i < 4; i++) {
      const rig = createPlayerRig(players[i].def, t[players[i].team]);
      scene.add(rig.group); rigs.push(rig);
      fx.setMarker(i, players[i].color || t[players[i].team].colors.primary, !!players[i].human);
    }
    fx.clear(); ballMode = '';
  }

  // post
  const size = new THREE.Vector2(1280, 720);
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: opts.samples ?? 4 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(size.clone(), 0.42, 0.55, 0.92);
  composer.addPass(bloom);
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uVig: { value: 0.32 }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uSat: { value: 1.08 }, uDim: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig; uniform vec4 uFlash; uniform float uSat; uniform float uDim; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - 0.5; float v = 1.0 - uVig * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.82)));
        float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); c.rgb = mix(vec3(l), c.rgb, uSat) * v * (1.0 - uDim);
        c.rgb += uFlash.rgb * uFlash.a; gl_FragColor = c; }`,
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  let qScale = 1; // lowered by the frame loop if the machine cannot hold 60 fps
  function resize() {
    const w = Math.max(320, container.clientWidth || window.innerWidth), h = Math.max(200, container.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.3e6 / (w * h))) * qScale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    size.set(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    camRig.setAspect(w / h);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- frame interpolation
  const cur = { players: [{}, {}, {}, {}], ball: {} };
  function interp(A, B, t) {
    for (let i = 0; i < 4; i++) {
      const a = A.players[i], b = B.players[i], o = cur.players[i];
      const same = a.anim === b.anim && a.seq === b.seq;
      o.x = lerp(a.x, b.x, t); o.y = lerp(a.y, b.y, t); o.z = lerp(a.z, b.z, t);
      o.facing = lerpAngle(a.facing, b.facing, t); o.vx = lerp(a.vx, b.vx, t); o.vz = lerp(a.vz, b.vz, t);
      o.anim = b.anim; o.t = same ? lerp(a.t, b.t, t) : b.t; o.dur = b.dur; o.variant = b.variant;
      o.hasBall = b.hasBall; o.hand = b.hand; o.turbo = b.turbo;
      o.relT = (same && a.relT >= 0 && b.relT >= 0) ? lerp(a.relT, b.relT, t) : b.relT;
      o.slamT = b.slamT; o.hangT = b.hangT; o.target = b.target; o.fire = b.fire; o.defending = b.defending;
      o.speed01 = lerp(a.speed01, b.speed01, t); o.meter = b.meter; o.streak = b.streak; o.state = b.state; o.seq = b.seq;
    }
    const a = A.ball, b = B.ball, o = cur.ball;
    const cont = a.state === b.state && a.seq === b.seq && a.holder === b.holder;
    o.x = cont ? lerp(a.x, b.x, t) : b.x; o.y = cont ? lerp(a.y, b.y, t) : b.y; o.z = cont ? lerp(a.z, b.z, t) : b.z;
    o.vx = b.vx; o.vy = b.vy; o.vz = b.vz; o.state = b.state; o.holder = b.holder; o.fire = b.fire; o.spin = lerp(a.spin, b.spin, t); o.hoop = b.hoop;
    cur.phase = B.phase; cur.possession = B.possession; cur.time = lerp(A.time, B.time, t);
    cur.quarter = B.quarter; cur.clock = B.clock; cur.shotClock = B.shotClock; cur.score = B.score;
    return cur;
  }

  let time = 0, fireAcc = 0, flash = 0;
  const flashCol = new THREE.Color();
  const state = { excitement: 0.3, score: [0, 0], clock: 0, shotClock: 24, quarter: 1, phase: 'pregame', cheerTeam: -1 };
  const camExtra = { dunker: -1, dunkAmt: 0, rimX: 0, cx: 0, cz: 0 };
  const proj = new THREE.Vector3();

  const view = {
    renderer, scene, camera, camRig, fx, get arena() { return arena; }, get rigs() { return rigs; }, ballPos, cur,
    setMatch, resize,
    setQuality(k) { qScale = Math.max(0.5, Math.min(1, k)); resize(); },
    get quality() { return qScale; },
    setExcitement(v) { state.excitement = v; },
    flash(color, a = 0.5) { flashCol.set(color); flash = Math.max(flash, a); },
    setDim(v) { grade.uniforms.uDim.value = v; },
    snapRigs() { for (const r of rigs) if (r.snap) r.snap(); ballMode = ''; },
    project(v, out) {
      proj.copy(v).project(camera);
      out.x = (proj.x * 0.5 + 0.5) * size.x; out.y = (-proj.y * 0.5 + 0.5) * size.y;
      out.on = proj.z < 1 && proj.x > -1.05 && proj.x < 1.05 && proj.y > -1.05 && proj.y < 1.05;
      out.behind = proj.z >= 1;
      return out;
    },
    // A, B = two simulation snapshots, alpha between them. dt = seconds of *animation* time this frame (0 when frozen),
    // rdt = real seconds (camera smoothing, effects that should not freeze).
    frame(A, B, alpha, dt, rdt, info) {
      time += rdt;
      renderer.info.reset();
      const S = interp(A, B, alpha);
      // players
      let dunker = -1, dunkTier = 0, burning = -1;
      for (let i = 0; i < rigs.length; i++) {
        const v = S.players[i], rig = rigs[i];
        rig.update(v, dt);
        if (rig.setFire) rig.setFire(v.fire ? 1 : 0);
        if (v.fire) burning = i;
        if ((v.anim === 'dunk' || v.anim === 'oop') && v.t < v.slamT + 0.25) { dunker = i; dunkTier = v.anim === 'oop' ? 2 : v.variant >= 6 ? 4 : v.variant >= 4 ? 3 : v.variant >= 2 ? 2 : 1; }
        const showMark = !(info && info.hideMarkers) && S.phase !== 'pregame';
        fx.marker(i, v.x, v.z, v.y, v.hasBall, showMark, time);
        if (dt > 0) {
          if (v.fire) {
            fireAcc += dt * 34;
            while (fireAcc > 1) {
              fireAcc -= 1;
              const hy = Math.random();
              const h = defs[i] ? defs[i].def.height : 2;
              fx.flame(v.x + (Math.random() - 0.5) * 0.3, v.y + 0.15 + hy * h * 1.02, v.z + (Math.random() - 0.5) * 0.3, 0.8 + (1 - hy) * 0.5, v.vx, v.vz);
              if (Math.random() < 0.12) fx.ember(v.x, v.y + h * 0.8, v.z);
            }
          } else if (v.turbo && v.y < 0.05 && Math.random() < dt * 22) {
            fx.dust(v.x - v.vx * 0.05, v.z - v.vz * 0.05, 1, 0.7);
          }
        }
      }
      // ball
      const b = S.ball;
      const held = b.state === 'held' && b.holder >= 0 && rigs[b.holder];
      const mode = b.state + ':' + b.holder;
      if (held) tmp.copy(rigs[b.holder].ballPos); else tmp.set(b.x, b.y, b.z);
      if (mode !== ballMode) {
        // changed hands / left the hand: blend from where it was drawn so nothing pops
        if (ballMode !== '') { ballOff.copy(ballLast).sub(tmp); if (ballOff.length() > 2.5) ballOff.set(0, 0, 0); }
        ballMode = mode;
      }
      ballOff.multiplyScalar(Math.exp(-Math.max(dt, rdt * 0.25) * (held ? 26 : 16)));
      ballPos.copy(tmp).add(ballOff);
      if (ballPos.y < COURT.ballR) ballPos.y = COURT.ballR;
      // spin
      tmp.subVectors(ballPos, ballLast);
      const moved = tmp.length();
      if (moved > 1e-5 && dt > 0) {
        ballAxis.set(tmp.z, 0, -tmp.x);
        if (ballAxis.lengthSq() > 1e-10) { ballAxis.normalize(); ballQ.setFromAxisAngle(ballAxis, (b.state === 'shot' ? -1.6 : 1) * moved / COURT.ballR * (b.state === 'shot' ? 0.35 : 0.9)); ball.quaternion.premultiply(ballQ); }
      }
      ball.position.copy(ballPos);
      ballLast.copy(ballPos);
      const flying = b.state === 'shot' || b.state === 'pass';
      ballMat.emissiveIntensity += ((b.fire ? 1.6 : 0) - ballMat.emissiveIntensity) * 0.2;
      fx.trail(ballPos, flying || (b.fire && b.state !== 'held'), b.fire ? 0xff7a18 : 0xfff2d8, camera, b.fire ? 0.16 : 0.085);
      if (b.fire && dt > 0 && b.state !== 'held') { fx.flame(ballPos.x, ballPos.y, ballPos.z, 0.6, 0, 0); if (Math.random() < 0.3) fx.ember(ballPos.x, ballPos.y, ballPos.z, 0.8); }
      // a warm light on whoever is burning
      if (burning >= 0) {
        const v = S.players[burning];
        fireLight.position.set(v.x, v.y + 1.4, v.z + 0.4);
        fireLight.intensity += (26 + Math.sin(time * 31) * 7 + Math.sin(time * 17.3) * 5 - fireLight.intensity) * 0.3;
      } else fireLight.intensity *= 0.85;

      // camera
      camExtra.dunker = dunker >= 0 && dunkTier >= 2 ? dunker : -1;
      const want = camExtra.dunker >= 0 ? 1 : 0;
      camExtra.dunkAmt += (want - camExtra.dunkAmt) * (1 - Math.exp(-rdt * (want ? 6 : 3)));
      if (dunker >= 0) camExtra.rimX = hoopX(defs[dunker] ? defs[dunker].team : 0);
      if (camExtra.dunkAmt > 0.02 && camExtra.dunker < 0 && view._lastDunker >= 0) camExtra.dunker = view._lastDunker;
      if (dunker >= 0 && dunkTier >= 2) view._lastDunker = dunker;
      if (camExtra.dunkAmt <= 0.02) view._lastDunker = -1;
      if (info && info.final) { camExtra.cx = info.final.x; camExtra.cz = info.final.z; }
      camRig.update(rdt, S, camExtra);

      fx.update(Math.max(dt, 0), camera, size.y);

      state.score = S.score || state.score; state.clock = S.clock; state.shotClock = S.shotClock; state.quarter = S.quarter; state.phase = S.phase;
      arena.update(dt, time, state);

      flash *= Math.exp(-rdt * 7);
      grade.uniforms.uFlash.value.set(flashCol.r, flashCol.g, flashCol.b, flash);
      if (opts.nopost) renderer.render(scene, camera); else composer.render(rdt);
      return S;
    },
    stats() { return renderer.info; },
  };
  return view;
}
