// RIM RIOT stands + crowd: a rounded-rectangle bowl (lower tier, club tier, upper deck fading into the dark),
// thousands of instanced spectators animated in the vertex shader, and camera-flash sparkles.
import * as THREE from 'three';
import { COURT } from '../sim/constants.js';

const PI = Math.PI;
// Bowl layout. The ring is shifted toward +Z so the broadcast (+Z) side has a dark media moat in front of a shallow bank.
export const BOWL = {
  HX: 17.0, HZ: 12.6, ZC: 1.4, R0: 5.0,
  wallH: 1.1, rowD: 0.78, rise: 0.5, NL: 20, split: 7, fasciaH: 2.1,
  walk: 1.6, upperBase: 15.4, NU: 13, rowDU: 0.76, riseU: 0.62,
  nearRise: 0.42, nearWall: 0.18, ceil: 27,
};

function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

function makeSegs() {
  const { HX, HZ, R0, ZC } = BOWL;
  const ex = HX - R0, ez = HZ - R0;
  const line = (ax, az, bx, bz, nx, nz, near) => ({
    arc: false, near,
    len: () => Math.hypot(bx - ax, bz - az),
    point: (t, d) => [ax + (bx - ax) * t + nx * d, az + (bz - az) * t + nz * d, nx, nz],
  });
  const arc = (cx, cz, a0, a1, near) => ({
    arc: true, near,
    len: (d) => Math.abs(a1 - a0) * (R0 + d),
    point: (t, d) => { const a = a0 + (a1 - a0) * t, c = Math.cos(a), s = Math.sin(a); return [cx + c * (R0 + d), cz + s * (R0 + d), c, s]; },
  });
  return [
    line(ex, ZC - HZ, -ex, ZC - HZ, 0, -1, () => 0),          // 0 far side (-Z), faces the broadcast camera
    arc(-ex, ZC - ez, -PI / 2, -PI, () => 0),                 // 1
    line(-HX, ZC - ez, -HX, ZC + ez, -1, 0, () => 0),         // 2 left end (-X)
    arc(-ex, ZC + ez, PI, PI / 2, (t) => smooth(t * 1.15)),   // 3
    line(-ex, ZC + HZ, ex, ZC + HZ, 0, 1, () => 1),           // 4 near side (+Z)
    arc(ex, ZC + ez, PI / 2, 0, (t) => smooth((1 - t) * 1.15)), // 5
    line(HX, ZC + ez, HX, ZC - ez, 1, 0, () => 0),            // 6 right end (+X)
    arc(ex, ZC - ez, 0, -PI / 2, () => 0),                    // 7
  ];
}

// Step profile of the bowl. y(nf): nf = 0 full-height side, 1 = shallow near side.
function makeSteps() {
  const B = BOWL, steps = [];
  const hf = (nf) => 1 + (B.nearRise - 1) * nf, wf = (nf) => 1 + (B.nearWall - 1) * nf;
  for (let k = 0; k < B.NL; k++) {
    steps.push({ d0: k * B.rowD, d1: (k + 1) * B.rowD, seat: true, tier: k < B.split ? 0 : 1, row: k,
      y: (nf) => B.wallH * wf(nf) + (k * B.rise + (k >= B.split ? B.fasciaH : 0)) * hf(nf) });
  }
  const dW = B.NL * B.rowD;
  steps.push({ d0: dW, d1: dW + B.walk, seat: false, tier: 1, row: B.NL,
    y: (nf) => B.wallH * wf(nf) + (B.NL * B.rise + B.fasciaH) * hf(nf) });
  const dU = dW + B.walk;
  for (let j = 0; j < B.NU; j++) {
    steps.push({ d0: dU + j * B.rowDU, d1: dU + (j + 1) * B.rowDU, seat: true, tier: 2, row: j, y: () => B.upperBase + j * B.riseU });
  }
  return steps;
}

export const bowlSegs = makeSegs();
export const bowlSteps = makeSteps();
export const bowlDepth = bowlSteps[bowlSteps.length - 1].d1;

// spill-light factor for stands & spectators
function lightAt(step, d) {
  if (step.tier === 2) return 0.30 * Math.pow(1 - (step.row / (BOWL.NU - 1)), 1.5) + 0.035;
  const u = d / (BOWL.NL * BOWL.rowD);
  return (1.0 - 0.6 * u) * (step.tier === 1 ? 0.8 : 1.0);
}

// A vertical strip following the ring at offset d between heights y0(nf)..y1(nf). u runs with arc length (metres / uPerM).
export function ringStrip(d, y0, y1, uPerM, { segFilter = null } = {}) {
  const pos = [], uv = [], idx = [];
  let u = 0;
  bowlSegs.forEach((seg, si) => {
    const n = seg.arc ? 14 : Math.max(1, Math.ceil(seg.len(d) / 4));
    const L = seg.len(d);
    const skip = segFilter && !segFilter(si);
    for (let i = 0; i < n; i++) {
      const ta = i / n, tb = (i + 1) / n;
      if (!skip) {
        const A = seg.point(ta, d), Bp = seg.point(tb, d), na = seg.near(ta), nb = seg.near(tb);
        const b = pos.length / 3;
        pos.push(A[0], y0(na), A[1], Bp[0], y0(nb), Bp[1], Bp[0], y1(nb), Bp[1], A[0], y1(na), A[1]);
        const ua = -(u + L * ta) / uPerM, ub = -(u + L * tb) / uPerM;
        uv.push(ua, 0, ub, 0, ub, 1, ua, 1);
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    u += L;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function buildStands() {
  const pos = [], col = [], idx = [];
  const quad = (a, b, c, d, c0, c1) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    col.push(...c0, ...c0, ...c1, ...c1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const tread = [0.050, 0.055, 0.075], riser = [0.020, 0.023, 0.034], wall = [0.030, 0.036, 0.075];
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  for (const seg of bowlSegs) {
    const n = seg.arc ? 12 : Math.max(1, Math.ceil(seg.len(0) / 6));
    for (let i = 0; i < n; i++) {
      const ta = i / n, tb = (i + 1) / n, na = seg.near(ta), nb = seg.near(tb);
      let prevA = 0, prevB = 0;
      for (let s = 0; s < bowlSteps.length; s++) {
        const st = bowlSteps[s];
        const ya = st.y(na), yb = st.y(nb);
        const A0 = seg.point(ta, st.d0), B0 = seg.point(tb, st.d0), A1 = seg.point(ta, st.d1), B1 = seg.point(tb, st.d1);
        const L0 = lightAt(st, st.d0);
        const big = (ya - prevA) > 0.8;
        const rc = mul(big ? wall : riser, big ? 0.55 + 0.45 * L0 : L0);
        quad([A0[0], prevA, A0[1]], [B0[0], prevB, B0[1]], [B0[0], yb, B0[1]], [A0[0], ya, A0[1]], mul(rc, big ? 0.55 : 1), rc);
        const tc = mul(tread, L0);
        quad([A0[0], ya, A0[1]], [B0[0], yb, B0[1]], [B1[0], yb, B1[1]], [A1[0], ya, A1[1]], tc, tc);
        prevA = ya; prevB = yb;
      }
      // back wall up to the roof
      const A = seg.point(ta, bowlDepth), Bq = seg.point(tb, bowlDepth);
      quad([A[0], prevA, A[1]], [Bq[0], prevB, Bq[1]], [Bq[0], BOWL.ceil, Bq[1]], [A[0], BOWL.ceil, A[1]], [0.006, 0.007, 0.012], [0.002, 0.002, 0.004]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// ---- one spectator (seated; the shader stands them up and throws their arms in the air).
// hi = rounded figure for the rows near the court, lo = ~60 triangle stand-in for everything further away.
// aPart: 0 torso, 1 head, 2 left arm, 3 right arm, 4 legs.  aTint: 0 shirt, 1 skin, 2 hair, 3 trousers.
function buildPerson(hi) {
  const pos = [], nrm = [], part = [], tint = [];
  const put = (v, n, p, t) => { pos.push(v[0], v[1], v[2]); nrm.push(n[0], n[1], n[2]); part.push(p); tint.push(t); };
  const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  // loft elliptical rings (bottom -> top or any order with consistent direction); smooth normals
  const loft = (rings, n, p, { capTop = false, capBottom = false, a0 = 0, centre = null } = {}) => {
    const R = rings.map((r, i) => {
      const out = [];
      const q = rings[Math.min(i + 1, rings.length - 1)], o = rings[Math.max(i - 1, 0)];
      const slope = (q.y - o.y) !== 0 ? -((q.rx + q.rz) - (o.rx + o.rz)) * 0.5 / (q.y - o.y) : 0;
      for (let j = 0; j < n; j++) {
        const a = a0 + (j / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const v = [r.cx + c * r.rx, r.y, r.cz + s * r.rz];
        const nn = centre ? norm(v[0] - centre[0], v[1] - centre[1], v[2] - centre[2]) : norm(c * r.rz, slope * Math.max(r.rx, r.rz), s * r.rx);
        out.push({ v, n: nn, t: typeof r.t === 'function' ? r.t(v) : r.t });
      }
      return out;
    });
    const up = rings[rings.length - 1].y > rings[0].y;
    const tri3 = (A, B, Cc) => { if (up) { put(A.v, A.n, p, A.t); put(B.v, B.n, p, B.t); put(Cc.v, Cc.n, p, Cc.t); } else { put(A.v, A.n, p, A.t); put(Cc.v, Cc.n, p, Cc.t); put(B.v, B.n, p, B.t); } };
    for (let i = 0; i < R.length - 1; i++) {
      for (let j = 0; j < n; j++) {
        const A = R[i][j], B = R[i][(j + 1) % n], Cq = R[i + 1][j], D = R[i + 1][(j + 1) % n];
        tri3(A, Cq, B); tri3(B, Cq, D);
      }
    }
    const cap = (ring, r, top) => {
      const cv = { v: [r.cx, r.y, r.cz], n: centre ? norm(r.cx - centre[0], r.y - centre[1], r.cz - centre[2]) : [0, top ? 1 : -1, 0], t: typeof r.t === 'function' ? r.t([r.cx, r.y, r.cz]) : r.t };
      for (let j = 0; j < n; j++) {
        const P = ring[j], Q = ring[(j + 1) % n];
        if (top) { put(cv.v, cv.n, p, cv.t); put(Q.v, Q.n, p, Q.t); put(P.v, P.n, p, P.t); } else { put(cv.v, cv.n, p, cv.t); put(P.v, P.n, p, P.t); put(Q.v, Q.n, p, Q.t); }
      }
    };
    const iTop = up ? R.length - 1 : 0, iBot = up ? 0 : R.length - 1;
    if (capTop) cap(R[iTop], rings[iTop], true);
    if (capBottom) cap(R[iBot], rings[iBot], false);
  };
  const ring = (y, rx, rz, t, cx = 0, cz = 0) => ({ y, rx, rz, t, cx, cz });

  // head
  const hc = [0, 1.265, 0.012], hr = 0.118, hy = 1.14;
  const hairT = (v) => (v[1] > hc[1] + 0.035 || (v[2] < hc[2] - 0.04 && v[1] > hc[1] - 0.06) ? 2 : 1);
  const phis = hi ? [2.72, 2.2, 1.5708, 0.94, 0.42] : [2.45, 1.5708, 0.7];
  loft(phis.map((ph) => ring(hc[1] + Math.cos(ph) * hr * hy, Math.sin(ph) * hr, Math.sin(ph) * hr, hairT, hc[0], hc[2])), hi ? 8 : 4, 1,
    { capTop: true, capBottom: true, a0: hi ? Math.PI / 8 : Math.PI / 4, centre: hc });
  // torso
  if (hi) {
    loft([ring(0.44, 0.18, 0.13, 0), ring(1.015, 0.225, 0.125, 0), ring(1.09, 0.075, 0.07, 0), ring(1.15, 0.05, 0.05, 1)], 8, 0, { capTop: true, a0: Math.PI / 8 });
  } else {
    loft([ring(0.44, 0.245, 0.175, 0), ring(1.07, 0.30, 0.165, 0)], 4, 0, { capTop: true, a0: Math.PI / 4 });
  }
  // arms (shoulder pivot at (+-0.275, 1.04, 0.02); they hang 0.56 down)
  for (const sd of [-1, 1]) {
    const ax = 0.27 * sd, az = 0.02, pt = sd < 0 ? 2 : 3;
    if (hi) {
      loft([ring(1.07, 0.064, 0.064, 0, ax, az), ring(0.85, 0.058, 0.058, 0, ax, az)], 5, pt, { capTop: true });
      loft([ring(0.85, 0.05, 0.05, 1, ax, az), ring(0.56, 0.042, 0.042, 1, ax, az), ring(0.50, 0.055, 0.055, 1, ax, az)], 5, pt, { capBottom: true });
    } else {
      loft([ring(1.06, 0.07, 0.07, 0, ax, az), ring(0.50, 0.058, 0.058, 1, ax, az)], 3, pt, { capBottom: true, a0: Math.PI / 2 });
    }
  }
  // legs / lap
  const boxy = (cx, cy, cz, sx, sy, sz, faces) => {
    const hx = sx / 2, hy2 = sy / 2, hz = sz / 2;
    const v = (ix, iy, iz) => [cx + ix * hx, cy + iy * hy2, cz + iz * hz];
    const q = (a, b2, c, d, n) => { for (const w of [a, b2, c, a, c, d]) put(w, n, 4, 3); };
    if (faces.includes('f')) q(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), [0, 0.3, 0.95]);
    if (faces.includes('r')) q(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), [1, 0, 0]);
    if (faces.includes('l')) q(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), [-1, 0, 0]);
    if (faces.includes('t')) q(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), [0, 1, 0]);
  };
  // legs: a block from the seat edge down to the floor (thighs + shins); the shader straightens it when they stand
  if (hi) { boxy(-0.095, 0.29, 0.25, 0.16, 0.58, 0.40, 'frlt'); boxy(0.095, 0.29, 0.25, 0.16, 0.58, 0.40, 'frlt'); }
  else boxy(0, 0.29, 0.24, 0.38, 0.58, 0.40, 'frlt');

  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 1));
  return g;
}

const CROWD_VERT = /* glsl */`
attribute float aPart;
attribute float aTint;
attribute vec3 iPos;
attribute vec4 iRot;   // forward.x, forward.z, scale, light
attribute vec4 iSeed;  // s1, s2, team (0 neutral, 1 home, 2 away), s3
attribute vec3 iCol;
uniform float uTime, uExcite, uCheer, uBright, uSat, uFlashAmt;
uniform vec3 uHaze;
uniform vec3 uT0a, uT0b, uT1a, uT1b;
varying vec3 vCol;
void main() {
  float s1 = iSeed.x, s2 = iSeed.y, team = iSeed.z, s3 = iSeed.w;
  float ex = uExcite;
  if ( uCheer > -0.5 && team > 0.5 ) ex *= ( abs( team - 1.0 - uCheer ) < 0.5 ) ? 1.35 : 0.45;
  ex = clamp( ex, 0.0, 1.0 );
  float thr = 0.30 + s2 * 0.52;
  float up = smoothstep( thr, thr + 0.16, ex );
  float ph = s3 * 6.2831853;
  float bob = sin( uTime * ( 1.3 + s1 * 1.4 ) + ph );
  float jf = 6.6 + s1 * 2.6;
  float jump = abs( sin( uTime * jf * 0.5 + ph ) );
  float hype = smoothstep( 0.45, 1.0, ex );
  vec3 p = position;
  if ( aPart > 1.5 && aPart < 3.5 ) {
    float side = aPart > 2.5 ? 1.0 : -1.0;
    vec3 sh = vec3( 0.27 * side, 1.04, 0.02 );
    vec3 v = p - sh;
    float along = clamp( -v.y / 0.56, 0.0, 1.0 );
    // calm: hands in lap, the odd clap; excited: both arms pumping overhead
    float clap = step( 0.55, s1 ) * smoothstep( 0.12, 0.4, ex ) * ( 0.5 + 0.5 * sin( uTime * ( 7.0 + s2 * 3.0 ) + ph ) );
    float aCalm = 0.55 + 0.08 * bob + clap * 0.75;
    float aUp = 2.75 + 0.35 * sin( uTime * jf + ph + side * 0.7 ) - 0.9 * ( 1.0 - hype ) * step( 0.5, fract( s3 * 7.0 ) );
    float a = mix( aCalm, aUp, up );
    float ca = cos( a ), sa = sin( a );
    v = vec3( v.x, v.y * ca + v.z * sa, -v.y * sa + v.z * ca );
    v.x += side * along * ( up * 0.16 - clap * ( 1.0 - up ) * 0.2 );
    p = sh + v;
  }
  float hop = up * ( 0.16 + 0.26 * hype ) * jump;
  float rise = up * 0.36 + ( 1.0 - up ) * 0.014 * bob * ( 1.0 + 2.0 * ex );
  if ( aPart > 3.5 ) { p.z = mix( p.z, p.z * 0.3, up ); p.y += rise * clamp( p.y / 0.58, 0.0, 1.0 ) + hop; }
  else p.y += rise + hop;
  if ( aPart > 0.5 && aPart < 1.5 ) p.y += 0.012 * sin( uTime * 2.3 + ph * 3.0 );
  p.x += ( 0.02 + 0.03 * ex ) * sin( uTime * ( 0.9 + s2 ) + ph ) * step( 0.2, p.y );
  p *= iRot.z;
  vec2 f = iRot.xy;
  vec3 wp = iPos + vec3( p.x * f.y + p.z * f.x, p.y, -p.x * f.x + p.z * f.y );
  vec3 n = vec3( normal.x * f.y + normal.z * f.x, normal.y, -normal.x * f.x + normal.z * f.y );
  vec3 L = normalize( vec3( -iPos.x * 0.55, 13.0 + iPos.y * 0.2, -iPos.z * 0.55 ) );
  float ndl = max( dot( n, L ), 0.0 );
  vec3 shirt = iCol;
  if ( team > 0.5 ) {
    vec3 tc = team < 1.5 ? ( s3 < 0.7 ? uT0a : uT0b ) : ( s3 < 0.7 ? uT1a : uT1b );
    shirt = mix( shirt, tc * 0.85, 0.9 );
  }
  float sk = fract( s1 * 7.31 + s2 * 3.7 );
  vec3 skin = mix( vec3( 0.80, 0.52, 0.36 ), vec3( 0.20, 0.11, 0.07 ), smoothstep( 0.15, 0.95, sk ) );
  float hk = fract( s2 * 5.73 + s3 );
  vec3 hair = hk < 0.62 ? vec3( 0.02, 0.016, 0.014 ) : ( hk < 0.82 ? vec3( 0.16, 0.09, 0.04 ) : ( hk < 0.93 ? vec3( 0.55, 0.42, 0.18 ) : vec3( 0.5, 0.5, 0.52 ) ) );
  if ( hk > 0.955 ) hair = shirt;  // caps in shirt colour
  float pk = fract( s1 * 9.13 + s3 * 4.1 );
  vec3 pants = pk < 0.45 ? vec3( 0.03, 0.045, 0.10 ) : ( pk < 0.7 ? vec3( 0.03, 0.03, 0.035 ) : ( pk < 0.87 ? vec3( 0.20, 0.17, 0.12 ) : vec3( 0.10, 0.10, 0.11 ) ) );
  vec3 base = aTint < 0.5 ? shirt : ( aTint < 1.5 ? skin : ( aTint < 2.5 ? hair : pants ) );
  float l = dot( base, vec3( 0.3, 0.55, 0.15 ) );
  base = mix( vec3( l ), base, uSat );
  float ao = mix( 0.5, 1.0, smoothstep( 0.35, 1.15, position.y ) );
  // searchlights rake the stands when the building is rocking
  float sweep = smoothstep( 0.9, 1.0, sin( iPos.x * 0.13 + iPos.z * 0.09 - uTime * 2.6 ) ) + smoothstep( 0.93, 1.0, sin( iPos.x * -0.08 + iPos.z * 0.15 + uTime * 1.9 ) );
  float light = iRot.w * uBright * ( 0.26 + 0.86 * ndl ) * ao * ( 1.0 + 0.25 * up * hype + 0.9 * sweep * smoothstep( 0.6, 0.95, uExcite ) );
  vCol = base * light + base * uFlashAmt * iRot.w * 0.6;
  float dist = length( cameraPosition - wp );
  vCol = mix( vCol, uHaze, 0.55 * smoothstep( 22.0, 85.0, dist ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
}`;
const CROWD_FRAG = /* glsl */`
varying vec3 vCol;
void main() {
  gl_FragColor = vec4( vCol, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const FLASH_VERT = /* glsl */`
attribute vec3 fPos;
attribute vec2 fT;   // start time, size
uniform float uTime;
varying vec2 vUv; varying float vEnv;
void main() {
  float age = uTime - fT.x;
  float env = ( age >= 0.0 && age < 0.4 ) ? ( exp( -age * 15.0 ) + 0.5 * exp( -pow( ( age - 0.16 ) * 40.0, 2.0 ) ) ) * smoothstep( 0.0, 0.012, age ) : 0.0;
  vEnv = env; vUv = uv;
  vec4 mv = viewMatrix * vec4( fPos, 1.0 );
  mv.xy += position.xy * fT.y * ( 0.45 + 0.75 * env );
  gl_Position = env > 0.002 ? projectionMatrix * mv : vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const FLASH_FRAG = /* glsl */`
varying vec2 vUv; varying float vEnv;
void main() {
  vec2 q = ( vUv - 0.5 ) * 2.0;
  float d = length( q );
  float core = exp( -d * d * 26.0 );
  float star = exp( -abs( q.y ) * 34.0 ) * exp( -abs( q.x ) * 3.2 ) + exp( -abs( q.x ) * 34.0 ) * exp( -abs( q.y ) * 3.2 );
  float glow = exp( -d * d * 4.5 ) * 0.22;
  float a = ( core * 1.6 + star * 0.7 + glow ) * vEnv * smoothstep( 1.0, 0.7, d );
  gl_FragColor = vec4( vec3( 10.0, 10.5, 12.0 ) * a, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// deterministic rng
function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const NEUTRAL = [
  [0.02, 0.025, 0.05], [0.05, 0.05, 0.06], [0.16, 0.16, 0.17], [0.55, 0.55, 0.54], [0.75, 0.74, 0.70], [0.05, 0.10, 0.24],
  [0.25, 0.04, 0.05], [0.10, 0.14, 0.08], [0.36, 0.27, 0.16], [0.02, 0.02, 0.02], [0.30, 0.32, 0.38], [0.45, 0.10, 0.08],
  [0.09, 0.22, 0.32], [0.6, 0.5, 0.2], [0.12, 0.08, 0.2],
];

export function createCrowd() {
  const group = new THREE.Group();
  group.name = 'arena.stands';
  const rnd = mulberry(90210);

  // ---------- stands shell
  const standsGeo = buildStands();
  const standsMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const stands = new THREE.Mesh(standsGeo, standsMat);
  stands.name = 'arena.standsMesh';
  group.add(stands);

  // ---------- seats -> instances (near = courtside + lower tier, far = club tier then upper deck)
  const mkSet = () => ({ P: [], R: [], S: [], C: [] });
  const near = mkSet(), far = mkSet();
  const flashSeats = [];
  const add = (set, x, y, z, fx, fz, light, canFlash) => {
    const s1 = rnd(), s2 = rnd(), s3 = rnd(), r = rnd();
    const team = r < 0.24 ? 1 : (r < 0.33 ? 2 : 0);
    const c = NEUTRAL[(rnd() * NEUTRAL.length) | 0];
    // a little disorder: nobody sits perfectly square to the court
    const ja = (rnd() - 0.5) * 0.5, ca = Math.cos(ja), sa = Math.sin(ja);
    set.P.push(x + (rnd() - 0.5) * 0.1, y, z + (rnd() - 0.5) * 0.1);
    set.R.push(fx * ca - fz * sa, fx * sa + fz * ca, 1.0 + rnd() * 0.2, light * (0.72 + rnd() * 0.5));
    set.S.push(s1, s2, team, s3);
    set.C.push(c[0], c[1], c[2]);
    if (canFlash) flashSeats.push(x + fx * 0.3, y + 1.3, z + fz * 0.3);
  };
  const SP = 0.545;
  const seatRows = (set, tierPred) => {
    for (const st of bowlSteps) {
      if (!st.seat || !tierPred(st)) continue;
      const d = st.d0 + 0.44;
      const L0 = lightAt(st, d);
      bowlSegs.forEach((seg) => {
        const len = seg.len(d), n = Math.floor(len / SP);
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n, along = t * len;
          // aisles: radial stairs
          if (seg.arc) { if (Math.abs(t - 0.5) * len < 0.62) continue; }
          else {
            const L = seg.len(0), k = Math.round(L / 8.5), sp = L / k;
            const m = ((along % sp) + sp) % sp;
            if (m < 0.6 || m > sp - 0.6) continue;
          }
          if (rnd() < (st.tier === 2 ? 0.07 : 0.035)) continue; // the odd empty seat
          const pt = seg.point(t, d), nf = seg.near(t);
          add(set, pt[0], st.y(nf), pt[1], -pt[2], -pt[3], L0, st.tier < 2 || st.row < 3);
        }
      });
    }
  };
  // courtside floor seats (far side behind the boards, and behind both baselines)
  for (let x = -13.2; x <= 13.2; x += SP) add(near, x, 0, -10.4, 0, 1, 1.0, true);
  for (const sx of [-1, 1]) for (let z = -8.2; z <= 8.0; z += SP) { if (Math.abs(z) < 1.5) continue; add(near, sx * 16.15, 0, z, -sx, 0, 1.0, true); }
  seatRows(near, (st) => st.tier === 0);
  seatRows(far, (st) => st.tier === 1);
  const clubCount = far.P.length / 3;
  seatRows(far, (st) => st.tier === 2);
  const nearCount = near.P.length / 3, farCount = far.P.length / 3;
  const count = nearCount + farCount;

  const cu = {
    uTime: { value: 0 }, uExcite: { value: 0.2 }, uCheer: { value: -1 }, uBright: { value: 0.34 }, uSat: { value: 0.58 }, uFlashAmt: { value: 0 }, uHaze: { value: new THREE.Color(0.012, 0.016, 0.032) },
    uT0a: { value: new THREE.Color('#ffd21a') }, uT0b: { value: new THREE.Color('#16208c') },
    uT1a: { value: new THREE.Color('#e3261b') }, uT1b: { value: new THREE.Color('#17171c') },
  };
  const crowdMat = new THREE.ShaderMaterial({ vertexShader: CROWD_VERT, fragmentShader: CROWD_FRAG, uniforms: cu });
  const attrs = (set) => ({
    iPos: new THREE.InstancedBufferAttribute(new Float32Array(set.P), 3), iRot: new THREE.InstancedBufferAttribute(new Float32Array(set.R), 4),
    iSeed: new THREE.InstancedBufferAttribute(new Float32Array(set.S), 4), iCol: new THREE.InstancedBufferAttribute(new Float32Array(set.C), 3),
  });
  const mk = (geo, at, n, name) => {
    for (const k in at) geo.setAttribute(k, at[k]);
    geo.instanceCount = n;
    const m = new THREE.Mesh(geo, crowdMat);
    m.name = name; m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const nearAttrs = attrs(near), farAttrs = attrs(far);
  const geoHi = buildPerson(true), geoLoNear = buildPerson(false), geoFar = buildPerson(false);
  const crowdNear = mk(geoHi, nearAttrs, nearCount, 'arena.crowdNear');
  const crowdNearLo = mk(geoLoNear, nearAttrs, nearCount, 'arena.crowdNearLo'); // mirror-pass stand-in
  crowdNearLo.visible = false;
  const crowdFar = mk(geoFar, farAttrs, farCount, 'arena.crowdFar');
  // the mirror only needs the cheap figures, and nothing above the club tier
  const mirrorBefore = () => { crowdNear.visible = false; crowdNearLo.visible = true; geoFar.instanceCount = Math.floor(clubCount * 0.6); };
  const mirrorAfter = () => { crowdNear.visible = true; crowdNearLo.visible = false; geoFar.instanceCount = farCount; };

  // ---------- camera flashes
  const FL = 320;
  const flashGeo = new THREE.InstancedBufferGeometry();
  const pg = new THREE.PlaneGeometry(1, 1);
  flashGeo.setAttribute('position', pg.attributes.position);
  flashGeo.setAttribute('uv', pg.attributes.uv);
  flashGeo.setIndex(pg.index);
  const fPos = new THREE.InstancedBufferAttribute(new Float32Array(FL * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const fT = new THREE.InstancedBufferAttribute(new Float32Array(FL * 2).fill(-100), 2).setUsage(THREE.DynamicDrawUsage);
  flashGeo.setAttribute('fPos', fPos); flashGeo.setAttribute('fT', fT);
  flashGeo.instanceCount = FL;
  const fu = { uTime: { value: 0 } };
  const flashMat = new THREE.ShaderMaterial({ vertexShader: FLASH_VERT, fragmentShader: FLASH_FRAG, uniforms: fu,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true });
  const flashes = new THREE.Mesh(flashGeo, flashMat);
  flashes.name = 'arena.flashes';
  flashes.frustumCulled = false; flashes.renderOrder = 6;
  group.add(flashes);
  let fNext = 0, tNow = 0, flashGlow = 0, exSm = 0.2;
  const nSeats = flashSeats.length / 3;

  function flash(n = 10) {
    n = Math.max(0, Math.min(FL, n | 0));
    for (let i = 0; i < n; i++) {
      const k = ((Math.random() * nSeats) | 0) * 3, s = fNext++ % FL;
      fPos.array[s * 3] = flashSeats[k]; fPos.array[s * 3 + 1] = flashSeats[k + 1]; fPos.array[s * 3 + 2] = flashSeats[k + 2];
      fT.array[s * 2] = tNow + Math.random() * 1.0;
      fT.array[s * 2 + 1] = 1.1 + Math.random() * 1.3;
    }
    fPos.needsUpdate = true; fT.needsUpdate = true;
    flashGlow = Math.min(1, flashGlow + n * 0.012);
  }

  function update(dt, s) {
    tNow += dt;
    const target = s && typeof s.excitement === 'number' ? s.excitement : 0.2;
    exSm += (target - exSm) * Math.min(1, dt * 5);
    cu.uTime.value = tNow; cu.uExcite.value = exSm;
    cu.uCheer.value = s && typeof s.cheerTeam === 'number' ? s.cheerTeam : -1;
    fu.uTime.value = tNow;
    flashGlow *= Math.exp(-dt * 3.5);
    cu.uFlashAmt.value = flashGlow * 0.25;
  }

  function setTeams(c0a, c0b, c1a, c1b) { cu.uT0a.value.set(c0a); cu.uT0b.value.set(c0b); cu.uT1a.value.set(c1a); cu.uT1b.value.set(c1b); }

  function dispose() {
    standsGeo.dispose(); standsMat.dispose(); geoHi.dispose(); geoLoNear.dispose(); geoFar.dispose(); crowdMat.dispose(); flashGeo.dispose(); flashMat.dispose(); pg.dispose();
  }
  return { group, stands, flashes, count, nearCount, farCount, uniforms: cu, flash, update, setTeams, dispose, mirrorBefore, mirrorAfter };
}
