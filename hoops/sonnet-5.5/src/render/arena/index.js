// RIM RIOT arena: court, hoops, stands + crowd, LED boards, jumbotron, rigging, lighting. See README.md for the API.
import * as THREE from 'three';
import { TEAMS } from '../../shared/teams.js';
import { createEnvironment } from './envmap.js';
import { createCourt } from './court.js';
import { createHoop } from './hoop.js';
import { createShell } from './shell.js';
import { createCrowd } from './crowd.js';
import { lightUniforms } from './stdlight.js';
import { createAds } from './ads.js';
import { createScoreboard } from './scoreboard.js';
import { createRigging } from './lights.js';

export const QUALITY = {
  high: { reflFull: true, shadow: 2048, reflection: 0.5, paintRes: 2048, woodRes: 1024, crowd: 1.0, confetti: 1200, sparkles: 360, upper: true },
  medium: { shadow: 1024, reflection: 0.33, paintRes: 2048, woodRes: 1024, crowd: 0.75, confetti: 600, sparkles: 200, upper: true },
  low: { shadow: 1024, reflection: 0, paintRes: 1024, woodRes: 512, crowd: 0.5, confetti: 250, sparkles: 80, upper: false },
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** `overrides` patches individual knobs of the tier, e.g. { reflection: 0.4, shadow: 1024, crowd: 0.8 } (see QUALITY). */
export function createArena({ renderer, scene, quality = 'high', overrides = {} }) {
  const q = Object.assign({}, QUALITY[quality] || QUALITY.high, overrides);
  const t0 = performance.now();
  const timings = {};
  let tLast = t0;
  const mark = (n) => { const t = performance.now(); timings[n] = Math.round(t - tLast); tLast = t; };

  // ---- renderer / scene setup ------------------------------------------------------------------------------------------
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const prevBackground = scene.background, prevFog = scene.fog, prevEnv = scene.environment;
  scene.background = new THREE.Color(0x05060e);
  scene.fog = new THREE.FogExp2(0x070a18, 0.0105);
  const envTex = createEnvironment(renderer);
  scene.environment = envTex;
  mark('env');
  scene.environmentIntensity = 0.5;

  const group = new THREE.Group();
  group.name = 'arena';
  scene.add(group);
  const hideInReflection = []; // heavy / irrelevant stuff left out of the planar reflection pass

  // ---- lights ----------------------------------------------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0x7080c8, 0x4a3420, 0.28);
  group.add(hemi);
  const key = new THREE.DirectionalLight(0xffeed8, 1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(q.shadow, q.shadow);
  const sc = key.shadow.camera;
  sc.left = -10.5; sc.right = 10.5; sc.top = 9.5; sc.bottom = -9.5; sc.near = 8; sc.far = 80;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  const KEY_OFF = new THREE.Vector3(5, 30, 11);
  const KEY_I = 1.9, HEMI_I = 0.28, RIMA_I = 0.55, RIMB_I = 0.65;
  group.add(key, key.target);
  const rimA = new THREE.DirectionalLight(0xff2fa8, 0.55); // magenta rim from the far-left
  rimA.position.set(-14, 9, -16);
  const rimB = new THREE.DirectionalLight(0x22d6ff, 0.65); // cyan rim from the far-right
  rimB.position.set(16, 8, -14);
  const fillFront = new THREE.DirectionalLight(0xffc89a, 0.18);
  fillFront.position.set(0, 7, 20);
  group.add(rimA, rimB, fillFront);

  // ---- court + hoops --------------------------------------------------------------------------------------------------------
  const court = createCourt({ renderer, q, group, hideInReflection });
  mark('court');
  const hoops = [createHoop({ index: 0, parent: group }), createHoop({ index: 1, parent: group })];
  mark('hoops');
  const shell = createShell({ group });
  mark('shell');
  const crowd = createCrowd({ q, group, hideInReflection });
  mark('crowd');
  const ads = createAds({ group, hideInReflection });
  const scoreboard = createScoreboard({ group, hideInReflection });
  const rig = createRigging({ group, hideInReflection });
  if (!q.reflFull) hideInReflection.push(scoreboard.root);
  mark('ads+rig');

  // ---- teams -------------------------------------------------------------------------------------------------------------------
  function setTeams(colorsA, colorsB, teamA, teamB) {
    // side 0 = team A, house at the -x end; side 1 = team B at +x
    const sides = [{ colors: colorsA, team: teamA }, { colors: colorsB, team: teamB }];
    court.setTeams(sides); ads.setTeams(sides); scoreboard.setTeams(sides); rig.setTeams(sides);
    lightUniforms.uTeamA.value.setHex(colorsA.primary); lightUniforms.uTeamA2.value.setHex(colorsA.secondary);
    lightUniforms.uTeamB.value.setHex(colorsB.primary); lightUniforms.uTeamB2.value.setHex(colorsB.secondary);
    hoops[1].setColors(colorsA.primary, colorsA.secondary);
    hoops[0].setColors(colorsB.primary, colorsB.secondary);
  }
  setTeams(TEAMS[0].home, TEAMS[1].home, TEAMS[0], TEAMS[1]);
  mark('paint');

  // ---- API -------------------------------------------------------------------------------------------------------------------
  const tmpV = new THREE.Vector3();
  const api = {
    group, key, hoops, court, quality, crowd, fx: crowd.fx,
    setTeams,
    update(dt, env) {
      dt = dt > 0 ? Math.min(dt, 0.1) : 0; // sanitise (pauses, tab switches, negative steps)
      const time = env.time ?? 0;
      lightUniforms.uTime.value += dt;
      lightUniforms.uPulse.value = Math.max(0, lightUniforms.uPulse.value - dt * 2.5);
      crowd.update(dt, env);
      ads.update(dt, env); scoreboard.update(dt, env); rig.update(dt, env);
      const fx = env.focusX ?? env.ballX ?? 0, fz = env.focusZ ?? env.ballZ ?? 0;
      const kx = clamp(fx, -3.5, 3.5), kz = clamp(fz, -1.0, 1.0);
      key.target.position.set(kx, 0, kz);
      key.position.set(kx + KEY_OFF.x, KEY_OFF.y, kz + KEY_OFF.z);
      court.setFocus(clamp(fx, -12, 12), clamp(fz, -7, 7));
      const pulse = lightUniforms.uPulse.value;
      key.intensity = KEY_I * (1 + 0.3 * pulse); hemi.intensity = HEMI_I * (1 + 0.5 * pulse);
      rimA.intensity = RIMA_I * (1 + 2.0 * pulse); rimB.intensity = RIMB_I * (1 + 2.0 * pulse);
      const sclock = env.shotClock == null ? null : env.shotClock;
      const urgent = sclock != null && sclock <= 0;
      hoops[0].update(dt, time, sclock, urgent);
      hoops[1].update(dt, time, sclock, urgent);
    },
    rimHit(i, s = 1) { hoops[i].rimHit(s); },
    board(i, s = 1) { hoops[i].boardHit(s); },
    swish(i, s = 0.5) { hoops[i].swish(s); if (s > 0.6) { ads.flash(0.5 * s, 0xffc040); lightUniforms.uPulse.value = Math.max(lightUniforms.uPulse.value, 0.5); } },
    dunkShake(i, s = 1) { hoops[i].dunkShake(s); ads.flash(0.7 * s, 0xffe080); lightUniforms.uPulse.value = 1; },
    shatter(i) { hoops[i].shatter(); ads.flash(1, 0xffffff); lightUniforms.uPulse.value = 1; },
    restore(i) { hoops[i].restore(); ads.flash(0.4, 0x66ccff); },
    /** Hold the rim bent down while a player hangs on it (load 0..1); 0 releases it. */
    hang(i, load = 1) { hoops[i].hang(load); },
    /** Blinking message on the LED ribbons and the jumbotron's bottom bar, e.g. arena.ticker('SLAM DUNK!'). */
    ticker(text, fg = 0xffe14a, bg = 0xc8102e, secs = 2.2) { ads.ticker(text, fg, bg, secs); scoreboard.message(text, fg, bg, secs); },
    /** Strobe the LED ribbons (colour as 0xRRGGBB). */
    flashBoards(strength = 1, color) { ads.flash(strength, color); },
    rimPos(i, out) { return hoops[i].getRimWorld(out || tmpV); },
    /**
     * Boot-time warm-up so nothing compiles or uploads in the middle of a match: uploads every arena texture, compiles every
     * program (including the hidden shatter shards / glass dust) for the render path in use, then draws one tiny frame to allocate
     * the shadow map and the reflection target. Returns a Promise that resolves when done (uses KHR_parallel_shader_compile
     * through renderer.compileAsync when available, so the main thread is not blocked). Safe to call more than once; pass the
     * game camera, and call `post.warm()` afterwards for the post-processing passes.
     */
    warm(camera, opts = {}) {
      const viaPost = opts.post ?? quality !== 'low';
      const rt = viaPost ? new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType }) : null;
      const seen = new Set();
      const upload = (t) => { if (t && t.isTexture && !t.isRenderTargetTexture && t.image && !seen.has(t)) { seen.add(t); try { renderer.initTexture(t); } catch (e) { /* ignore */ } } };
      scene.traverse((o) => {
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) {
          for (const k in m) upload(m[k]);
          if (m.uniforms) for (const k in m.uniforms) upload(m.uniforms[k].value);
        }
      });
      // hidden effects are compiled from a throw-away scene so they never flash on screen
      const probe = new THREE.Scene();
      const probes = [];
      for (const h of hoops) for (const m of h.warmMeshes()) { const p = m.isPoints ? new THREE.Points(m.geometry, m.material) : new THREE.Mesh(m.geometry, m.material); p.frustumCulled = false; probe.add(p); probes.push(p); }
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      let p1, p2;
      if (renderer.compileAsync) { p1 = renderer.compileAsync(scene, camera); p2 = renderer.compileAsync(probe, camera); } else { renderer.compile(scene, camera); renderer.compile(probe, camera); p1 = p2 = Promise.resolve(); }
      renderer.setRenderTarget(prev);
      return Promise.all([p1, p2]).catch(() => {}).then(() => {
        // one dummy frame with everything shown: shadow depth programs, shadow map + reflection target allocation
        hoops.forEach((h) => h.warmShow(true));
        const before = renderer.getRenderTarget();
        renderer.setRenderTarget(rt);
        try { renderer.render(scene, camera); } finally {
          renderer.setRenderTarget(before);
          hoops.forEach((h) => h.warmShow(false));
          if (rt) rt.dispose();
        }
        return true;
      });
    },
    castShadows(root) { root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); },
    dispose() {
      hoops.forEach((h) => h.dispose());
      court.dispose(); shell.dispose(); crowd.dispose(); ads.dispose(); scoreboard.dispose(); rig.dispose();
      envTex.dispose();
      scene.remove(group);
      scene.background = prevBackground; scene.fog = prevFog; scene.environment = prevEnv;
    },
  };
  api.createTime = performance.now() - t0;
  api.timings = timings;
  return api;
}
