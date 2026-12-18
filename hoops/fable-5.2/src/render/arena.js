// RIM RIOT — the arena: hardwood with a planar mirror, hoops, stands, crowd, boards, jumbotron, lights.
// Contract: docs/SPEC.md "ARENA". Everything is procedural (canvas textures + shaders), no assets.
import * as THREE from 'three';
import { COURT } from '../sim/constants.js';
import { teamPalette } from './arena-util.js';
import { createFloor } from './arena-floor.js';
import { createHoop, createHoopShared, createShotClockDisplay } from './arena-hoop.js';
import { createCrowd } from './arena-crowd.js';
import { createProps } from './arena-props.js';

export function createArena({ renderer, teams }) {
  const group = new THREE.Group();
  group.name = 'arena';
  let curTeams = [teams[0], teams[1]];

  // ------------------------------------------------------------------ lights
  // Key: almost straight overhead (arcade-style shadows sit right under the players, so jump height reads clearly),
  // leaning a touch toward the broadcast side. Static, fitted to the court: no shimmer when the camera pans.
  const sunLight = new THREE.DirectionalLight(0xfff3e2, 2.15);
  sunLight.name = 'arena.sunLight';
  sunLight.position.set(1.6, 32, 4.2);
  sunLight.target.position.set(0, 0, 0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  const sc = sunLight.shadow.camera;
  sc.left = -16.5; sc.right = 16.5; sc.top = 10.5; sc.bottom = -10.5; sc.near = 14; sc.far = 40;
  sc.updateProjectionMatrix();
  sunLight.shadow.bias = -0.0002;
  sunLight.shadow.normalBias = 0.02;
  sunLight.shadow.radius = 2.5;
  group.add(sunLight, sunLight.target);

  const hemi = new THREE.HemisphereLight(0xc4d6ff, 0x7a5230, 0.72);
  hemi.name = 'arena.fill';
  group.add(hemi);
  // warm fill from the broadcast side so the faces the main camera sees are never in the dark
  const frontFill = new THREE.DirectionalLight(0xffe9d2, 0.95);
  frontFill.name = 'arena.frontFill';
  frontFill.position.set(0, 11, 30); frontFill.target.position.set(0, 1, 0);
  group.add(frontFill, frontFill.target);
  // coloured rim lights from behind (far side), one cool, one hot
  const rimA = new THREE.DirectionalLight(0x58a8ff, 1.1);
  rimA.name = 'arena.rimCool';
  rimA.position.set(-16, 9, -15); rimA.target.position.set(0, 1, 0);
  const rimB = new THREE.DirectionalLight(0xff4fa0, 1.0);
  rimB.name = 'arena.rimHot';
  rimB.position.set(16, 9, -15); rimB.target.position.set(0, 1, 0);
  group.add(rimA, rimA.target, rimB, rimB.target);

  // ------------------------------------------------------------------ floor + mirror
  const floor = createFloor({ renderer });
  floor.paint(curTeams);
  group.add(floor.mesh);

  // ------------------------------------------------------------------ hoops
  const shotClock = createShotClockDisplay();
  const hoopShared = createHoopShared(shotClock.tex);
  // team 0 attacks +X, so the -X basket is team 0's own end
  const hoopObjs = [
    createHoop({ side: -1, team: curTeams[0], shared: hoopShared }),
    createHoop({ side: 1, team: curTeams[1], shared: hoopShared }),
  ];
  for (const h of hoopObjs) group.add(h.group);
  const hoops = hoopObjs.map((h) => ({
    rimCenter: h.rimCenter,
    swish: h.swish, shake: h.shake, setFire: h.setFire, setLight: h.setLight,
    group: h.group,
  }));

  // ------------------------------------------------------------------ stands, crowd, dressing
  const crowd = createCrowd();
  group.add(crowd.group);
  const props = createProps({ renderer, teams: curTeams });
  group.add(props.group);

  // what the mirror does not need to see
  floor.mirror.hide.push(props.roof, props.trussMesh, props.banners, props.cones, props.suites);
  floor.mirror.before = crowd.mirrorBefore;
  floor.mirror.after = crowd.mirrorAfter;

  function applyTeamColours() {
    const p0 = teamPalette(curTeams[0]), p1 = teamPalette(curTeams[1]);
    crowd.setTeams(p0.loud, p0.other, p1.loud, p1.other);
    hoopObjs[0].setTeam(curTeams[0]);
    hoopObjs[1].setTeam(curTeams[1]);
  }
  applyTeamColours();

  let lastS = { excitement: 0.2, score: [0, 0], clock: 0, shotClock: 24, quarter: 1, phase: '', cheerTeam: -1 };

  function update(dt, time, s) {
    dt = Math.max(0, Math.min(0.1, dt || 0));
    if (s) lastS = s;
    crowd.update(dt, lastS);
    for (const h of hoopObjs) h.update(dt, time);
    shotClock.draw(lastS.shotClock, lastS.clock);
    props.update(dt, lastS);
  }

  function setTeams(t0, t1) {
    if (!t0 || !t1) return;
    curTeams = [t0, t1];
    floor.paint(curTeams);
    props.setTeams(curTeams);
    applyTeamColours();
  }

  function flash(n) { crowd.flash(n === undefined ? 12 : n); }

  function dispose() {
    floor.dispose(); crowd.dispose(); props.dispose(); shotClock.dispose(); hoopShared.dispose();
    for (const h of hoopObjs) h.dispose();
    sunLight.shadow.map && sunLight.shadow.map.dispose();
    if (group.parent) group.parent.remove(group);
  }

  return {
    group, hoops, update, setTeams, flash, sunLight, dispose,
    // ---- extras (optional)
    lights: { key: sunLight, fill: hemi, frontFill, rimA, rimB },
    mirror: floor.mirror,             // { enabled, scale, calls, tris } — planar reflection controls / stats
    setReflection(on, scale) { floor.mirror.enabled = !!on; if (scale) floor.mirror.scale = scale; },
    crowdCount: crowd.count,
    recommended: { far: 220, exposure: 1.0 },
  };
}
