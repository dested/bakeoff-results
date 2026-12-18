// Broadcast camera + special shots (tip-off, dunk push-in, replays, intro sweep, final orbit).
import * as THREE from 'three';
import { COURT } from '../sim/constants.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

export function createCameraRig(camera) {
  const pos = new THREE.Vector3(0, 8, 21), look = new THREE.Vector3(0, 1.5, 0);
  const tPos = new THREE.Vector3(), tLook = new THREE.Vector3();
  const st = {
    mode: 'broadcast', t: 0, fov: 31, tFov: 31, shake: 0, shakeT: 0, focusX: 0, focusZ: 0,
    replay: null, intro: null, snap: true, punch: 0, aspect: 16 / 9, orbitA: 0,
  };
  camera.fov = st.fov; camera.near = 0.3; camera.far = 400;

  function broadcast(dt, S, extra) {
    const b = S.ball;
    let bx = b.x, bz = b.z;
    let minX = 1e9, maxX = -1e9, avg = 0;
    for (const p of S.players) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); avg += p.x * 0.25; }
    // lead the ball toward the basket being attacked
    let lead = 0;
    if (S.possession >= 0 && S.phase === 'live') lead = (S.possession === 0 ? 1 : -1) * 1.6;
    const fx = clamp(bx * 0.62 + avg * 0.38 + lead, -11.5, 11.5);
    st.focusX += (fx - st.focusX) * (1 - Math.exp(-dt * 3.4));
    st.focusZ += (bz * 0.5 - st.focusZ) * (1 - Math.exp(-dt * 2.5));
    const spread = Math.max(maxX - minX, Math.abs(bx - avg) * 2);
    const wide = clamp((spread - 7.5) / 9, 0, 1);
    const narrow = st.aspect < 1.6 ? (1.6 - st.aspect) * 14 : 0;
    const camX = clamp(st.focusX * 0.8, -8.6, 8.6);
    tPos.set(camX, 7.2 + wide * 1.2, 19.8 + wide * 2.2 + narrow);
    tLook.set(camX * 0.25 + st.focusX * 0.82, 1.45 + clamp((b.y - 2.8) * 0.3, 0, 1.2), st.focusZ * 0.3 - 1.2);
    st.tFov = 21.5 + wide * 8;
    // lean in on a dunk in flight
    if (extra && extra.dunker >= 0) {
      const d = S.players[extra.dunker];
      const k = extra.dunkAmt;
      tLook.x = lerp(tLook.x, lerp(d.x, extra.rimX, 0.5), 0.7 * k);
      tLook.y = lerp(tLook.y, 2.5, 0.6 * k);
      tPos.x = lerp(tPos.x, clamp(extra.rimX * 0.74, -8.6, 8.6), 0.6 * k);
      tPos.y = lerp(tPos.y, 6.2, 0.5 * k);
      st.tFov = lerp(st.tFov, 19.5, k);
    }
  }

  function tip(dt, S) {
    const k = ease(clamp(st.t / 2.4, 0, 1));
    tPos.set(lerp(-3.5, 0, k), lerp(3.2, 7.2, k), lerp(11, 19.5, k));
    tLook.set(0, lerp(2.3, 1.9, k) + clamp((S.ball.y - 2) * 0.25, 0, 0.9), 0);
    st.tFov = lerp(34, 31, k);
  }

  function intro(dt) {
    const I = st.intro; const d = I.dur;
    const k = clamp(st.t / d, 0, 1); const e = ease(k);
    // a crane move: start high behind one basket, swing down over centre court
    const a = lerp(-2.2, -Math.PI / 2 - 0.0, e) + Math.PI; // angle around centre
    const r = lerp(30, 21, e), h = lerp(15, 6.5, e);
    tPos.set(Math.cos(a) * r * 1.05, h, -Math.sin(a) * r);
    tLook.set(0, lerp(4, 1.8, e), 0);
    st.tFov = lerp(40, 32, e);
  }

  function attract(dt, S) {
    broadcast(dt, S, null);
  }

  function finalCam(dt, S, extra) {
    st.orbitA += dt * 0.22;
    const cx = extra && extra.cx !== undefined ? extra.cx : 0, cz = extra && extra.cz !== undefined ? extra.cz : 0;
    tPos.set(clamp(cx + Math.cos(st.orbitA) * 7, -13.2, 13.2), 2.4 + Math.sin(st.orbitA * 0.7) * 0.5, clamp(cz + Math.sin(st.orbitA) * 7, -8.2, 8.2));
    tLook.set(cx, 1.5, cz);
    st.tFov = 34;
  }

  function replayCam(dt, S, extra) {
    const R = st.replay;
    const k = clamp(R.t / R.dur, 0, 1); R.t += dt;
    const p = S.players[R.who];
    const dir = Math.sign(R.rimX) || 1;
    const rx = R.rimX, ry = COURT.rimY;
    const px = p.x, py = p.y + 1.25, pz = p.z;
    switch (R.kind) {
      case 0: // low from the near corner, drifting in
        tPos.set(rx - dir * lerp(5.6, 4.2, k), lerp(0.75, 1.15, k), lerp(6.2, 4.6, k));
        tLook.set(lerp(px, rx, 0.55), lerp(py, ry, 0.6) - 0.1, lerp(pz, 0, 0.5));
        st.tFov = 40; break;
      case 1: { // sweeping orbit in front of the rim
        const a = lerp(0.55, 1.5, ease(k));
        tPos.set(rx - dir * Math.cos(a) * 6.6, lerp(2.2, 3.4, k), Math.sin(a) * 6.6);
        tLook.set(lerp(px, rx, 0.6), lerp(py, ry, 0.55), lerp(pz, 0, 0.6));
        st.tFov = 33; break;
      }
      case 2: // from above and behind the glass
        tPos.set(rx + dir * lerp(1.9, 1.5, k), lerp(5.2, 4.7, k), lerp(1.9, 1.2, k));
        tLook.set(lerp(px, rx, 0.75) - dir * 0.4, lerp(py, ry, 0.7) - 0.3, lerp(pz, 0, 0.7));
        st.tFov = 58; break;
      default: // sideline telephoto riding along with the flight
        tPos.set(lerp(px, rx, 0.4) - dir * 1.8, 1.5, 8.4);
        tLook.set(lerp(px, rx, 0.4), lerp(py, ry, 0.45), lerp(pz, 0, 0.3));
        st.tFov = lerp(33, 28, k); break;
    }
  }

  const api = {
    get mode() { return st.mode; },
    setMode(m, opts) {
      if (st.mode !== m || (opts && opts.force)) { st.mode = m; st.t = 0; }
      if (m === 'intro') st.intro = { dur: (opts && opts.dur) || 4 };
      if (opts && opts.snap) st.snap = true;
    },
    startReplay({ who, rimX, kind, dur }) { st.mode = 'replay'; st.t = 0; st.replay = { who, rimX, kind, dur, t: 0 }; st.snap = true; },
    shake(a) { st.shake = Math.min(1.6, Math.max(st.shake, a)); },
    punch(a) { st.punch = Math.max(st.punch, a); },
    setAspect(a) { st.aspect = a; },
    snap() { st.snap = true; },
    update(dt, S, extra) {
      st.t += dt;
      switch (st.mode) {
        case 'tip': tip(dt, S); break;
        case 'intro': intro(dt); break;
        case 'replay': replayCam(dt, S, extra); break;
        case 'final': finalCam(dt, S, extra); break;
        case 'attract': attract(dt, S); break;
        default: broadcast(dt, S, extra); break;
      }
      const rate = st.mode === 'replay' ? 9 : st.mode === 'intro' ? 6 : 4.2;
      if (st.snap) { pos.copy(tPos); look.copy(tLook); st.fov = st.tFov; st.snap = false; }
      else {
        const k = 1 - Math.exp(-dt * rate);
        pos.lerp(tPos, k); look.lerp(tLook, 1 - Math.exp(-dt * rate * 1.4));
        st.fov += (st.tFov - st.fov) * (1 - Math.exp(-dt * 3.5));
      }
      camera.position.copy(pos);
      st.punch *= Math.exp(-dt * 7);
      if (st.shake > 0.002) {
        st.shakeT += dt * 38;
        const s = st.shake * 0.16;
        camera.position.x += Math.sin(st.shakeT * 1.3) * s;
        camera.position.y += Math.sin(st.shakeT * 1.9 + 1.3) * s;
        camera.position.z += Math.sin(st.shakeT * 1.1 + 2.1) * s * 0.5;
        st.shake *= Math.exp(-dt * 6.5);
      }
      camera.fov = st.fov * (1 - st.punch * 0.06);
      camera.updateProjectionMatrix();
      camera.lookAt(look);
    },
  };
  return api;
}
