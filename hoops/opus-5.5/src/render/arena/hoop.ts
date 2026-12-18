// Basket assembly: stanchion, padded base, glass backboard, rim + bracket, swishing net, shot clock.
import * as THREE from 'three';
import {
  RIM_Y, RIM_R, RIM_TUBE, BOARD_X, BOARD_HALF_W, BOARD_BOTTOM, BOARD_TOP, BOARD_THICK, HOOP_X,
} from '../../sim/constants';
import { GeoBuilder } from './util';

export interface HoopMaterials {
  rim: THREE.Material;
  metal: THREE.Material;
  pad: THREE.Material;
  padLogo: THREE.Material;
  glass: THREE.Material;
  lines: THREE.Material;
  net: THREE.Material;
  shotClock: THREE.Material;
}

// ---------------------------------------------------------------------------------------------
// Net: diamond mesh of thin tubes, deformed by per-row damped springs.
// ---------------------------------------------------------------------------------------------
const NET_N = 12;          // strings around
const NET_ROWS = 7;        // knot rows (row 0 hangs on the rim)
const NET_LEN = 0.45;
const NET_SEGS = (NET_ROWS - 1) * NET_N * 2;
const TUBE_SIDES = 3;
const TUBE_R = 0.0055;
// channels per row: 0 radial, 1 vertical, 2 lateral x, 3 lateral z, 4 twist
const CH = 5;
const K = [300, 260, 140, 140, 180];
const C = [7.5, 7.0, 4.5, 4.5, 6.0];
const COUPLE = [700, 900, 500, 500, 400];
const SIDE_COS = [1, Math.cos(Math.PI * 2 / 3), Math.cos(Math.PI * 4 / 3)];
const SIDE_SIN = [0, Math.sin(Math.PI * 2 / 3), Math.sin(Math.PI * 4 / 3)];

export class Net {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private nor: Float32Array;
  private posAttr: THREE.BufferAttribute;
  private norAttr: THREE.BufferAttribute;
  private restR = new Float32Array(NET_ROWS);
  private restY = new Float32Array(NET_ROWS);
  private x = new Float32Array(NET_ROWS * CH);
  private v = new Float32Array(NET_ROWS * CH);
  private knots = new Float32Array(NET_ROWS * NET_N * 3);
  private baseCos = new Float32Array(NET_ROWS * NET_N);
  private baseSin = new Float32Array(NET_ROWS * NET_N);
  private segA = new Uint16Array(NET_SEGS);
  private segB = new Uint16Array(NET_SEGS);
  // scheduled kicks: [delay, radial, vertical, lx, lz, twist] per row, two slots (pass-through + whip)
  private kick = new Float32Array(NET_ROWS * 2 * 6);
  private awake = true;
  private seed = 12345;

  constructor(mat: THREE.Material) {
    for (let r = 0; r < NET_ROWS; r++) {
      const t = r / (NET_ROWS - 1);
      this.restR[r] = RIM_R * 0.985 - (RIM_R * 0.985 - 0.128) * Math.pow(t, 0.85) + Math.sin(t * Math.PI) * 0.012;
      this.restY[r] = -0.008 - NET_LEN * t;
      for (let i = 0; i < NET_N; i++) {
        const a = ((i + ((r & 1) ? 0.5 : 0)) / NET_N) * Math.PI * 2;
        this.baseCos[r * NET_N + i] = Math.cos(a);
        this.baseSin[r * NET_N + i] = Math.sin(a);
      }
    }
    let s = 0;
    for (let r = 0; r < NET_ROWS - 1; r++) {
      for (let i = 0; i < NET_N; i++) {
        const a = r * NET_N + i;
        const odd = r & 1;
        const b1 = (r + 1) * NET_N + i;
        const b2 = (r + 1) * NET_N + ((i + (odd ? 1 : NET_N - 1)) % NET_N);
        this.segA[s] = a; this.segB[s] = b1; s++;
        this.segA[s] = a; this.segB[s] = b2; s++;
      }
    }
    const nv = NET_SEGS * TUBE_SIDES * 2;
    this.pos = new Float32Array(nv * 3);
    this.nor = new Float32Array(nv * 3);
    const idx: number[] = [];
    for (let sg = 0; sg < NET_SEGS; sg++) {
      const b = sg * TUBE_SIDES * 2;
      for (let k = 0; k < TUBE_SIDES; k++) {
        const k2 = (k + 1) % TUBE_SIDES;
        const a0 = b + k, a1 = b + k2, b0 = b + TUBE_SIDES + k, b1 = b + TUBE_SIDES + k2;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3);
    this.norAttr = new THREE.BufferAttribute(this.nor, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.norAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('normal', this.norAttr);
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.25, 0), 0.7);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'net';
    this.rebuild();
  }

  /** strength 0..1 (0.3 swish, 1 dunk) */
  impulse(strength: number) {
    const s = Math.max(0, Math.min(1.5, strength));
    this.seed = (this.seed * 9301 + 49297) % 233280;
    const rnd = this.seed / 233280;
    const dirA = rnd * Math.PI * 2;
    const lx = Math.cos(dirA), lz = Math.sin(dirA);
    const tw = ((this.seed & 1) ? 1 : -1);
    for (let r = 1; r < NET_ROWS; r++) {
      const t = r / (NET_ROWS - 1);
      const o = (r * 2) * 6;
      // pass-through: radial flare + downward drag travelling down the net
      this.kick[o + 0] = 0.004 + t * 0.075 / (0.6 + s);
      this.kick[o + 1] += s * (1.5 + 1.1 * t);
      this.kick[o + 2] += -s * (0.5 + 1.9 * t);
      this.kick[o + 3] += lx * s * 0.6 * t;
      this.kick[o + 4] += lz * s * 0.6 * t;
      this.kick[o + 5] += tw * s * 1.6 * t;
      // whip: snap back up + flare at the bottom (strong for dunks)
      const w = Math.max(0, s - 0.35);
      const o2 = o + 6;
      this.kick[o2 + 0] = 0.13 + t * 0.07;
      this.kick[o2 + 1] += w * 2.0 * t * t;
      this.kick[o2 + 2] += w * 5.0 * t * t;
      this.kick[o2 + 3] += -lx * w * 1.2 * t;
      this.kick[o2 + 4] += -lz * w * 1.2 * t;
      this.kick[o2 + 5] += -tw * w * 2.0 * t;
    }
    this.awake = true;
  }

  update(dt: number) {
    if (!this.awake) return;
    // scheduled kicks
    let pending = false;
    for (let r = 1; r < NET_ROWS; r++) {
      for (let k = 0; k < 2; k++) {
        const o = (r * 2 + k) * 6;
        const kv = this.kick;
        if (kv[o + 1] === 0 && kv[o + 2] === 0 && kv[o + 3] === 0 && kv[o + 4] === 0 && kv[o + 5] === 0) continue;
        kv[o] -= dt;
        if (kv[o] <= 0) {
          const b = r * CH;
          this.v[b + 0] += kv[o + 1]; this.v[b + 1] += kv[o + 2]; this.v[b + 2] += kv[o + 3];
          this.v[b + 3] += kv[o + 4]; this.v[b + 4] += kv[o + 5];
          kv[o] = 0; kv[o + 1] = 0; kv[o + 2] = 0; kv[o + 3] = 0; kv[o + 4] = 0; kv[o + 5] = 0;
        } else pending = true;
      }
    }
    // integrate (sub-stepped semi-implicit Euler)
    const steps = Math.min(8, Math.max(1, Math.ceil(dt / (1 / 240))));
    const h = Math.min(dt, 0.1) / steps;
    let energy = 0;
    for (let it = 0; it < steps; it++) {
      for (let r = 1; r < NET_ROWS; r++) {
        for (let c = 0; c < CH; c++) {
          const i = r * CH + c;
          const xu = this.x[(r - 1) * CH + c];
          const xd = r < NET_ROWS - 1 ? this.x[(r + 1) * CH + c] : this.x[i];
          const a = -K[c] * this.x[i] - C[c] * this.v[i] + COUPLE[c] * (xu + xd - 2 * this.x[i]);
          this.v[i] += a * h;
        }
      }
      for (let r = 1; r < NET_ROWS; r++) {
        for (let c = 0; c < CH; c++) {
          const i = r * CH + c;
          this.x[i] += this.v[i] * h;
        }
        // keep it physical-ish: no shrinking through itself, limited stretch
        const b = r * CH;
        if (this.x[b] < -this.restR[r] * 0.55) { this.x[b] = -this.restR[r] * 0.55; this.v[b] *= -0.3; }
        if (this.x[b + 1] < -0.18) { this.x[b + 1] = -0.18; this.v[b + 1] *= -0.2; }
      }
    }
    for (let i = CH; i < NET_ROWS * CH; i++) energy += this.x[i] * this.x[i] + this.v[i] * this.v[i] * 0.01;
    this.rebuild();
    if (!pending && energy < 1e-8) {
      this.x.fill(0); this.v.fill(0);
      this.rebuild();
      this.awake = false;
    }
  }

  private rebuild() {
    const kn = this.knots;
    const bc = this.baseCos, bs = this.baseSin;
    for (let r = 0; r < NET_ROWS; r++) {
      const b = r * CH;
      const rad = this.restR[r] + this.x[b];
      const y = this.restY[r] + this.x[b + 1];
      const dx = this.x[b + 2], dz = this.x[b + 3], tw = this.x[b + 4];
      const ct = Math.cos(tw), st = Math.sin(tw);
      for (let i = 0; i < NET_N; i++) {
        const k = r * NET_N + i;
        const c = bc[k] * ct - bs[k] * st, sn = bs[k] * ct + bc[k] * st;
        const o = k * 3;
        kn[o] = c * rad + dx;
        kn[o + 1] = y;
        kn[o + 2] = sn * rad + dz;
      }
    }
    const P = this.pos, N = this.nor;
    for (let s = 0; s < NET_SEGS; s++) {
      const ia = this.segA[s] * 3, ib = this.segB[s] * 3;
      const ax = kn[ia], ay = kn[ia + 1], az = kn[ia + 2];
      const bx = kn[ib], by = kn[ib + 1], bz = kn[ib + 2];
      let dx = bx - ax, dy = by - ay, dz = bz - az;
      const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      dx *= l; dy *= l; dz *= l;
      // u = cross(d, r) with r = outward radial direction, w = cross(u, d)
      let rx = ax + bx, rz = az + bz;
      const rl = 1 / (Math.sqrt(rx * rx + rz * rz) || 1); rx *= rl; rz *= rl;
      let ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx;
      const ul = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= ul; uy *= ul; uz *= ul;
      const wx = uy * dz - uz * dy, wy = uz * dx - ux * dz, wz = ux * dy - uy * dx;
      const base = s * TUBE_SIDES * 2 * 3;
      for (let k = 0; k < TUBE_SIDES; k++) {
        const c = SIDE_COS[k], sn = SIDE_SIN[k];
        const nx = ux * c + wx * sn, ny = uy * c + wy * sn, nz = uz * c + wz * sn;
        const o0 = base + k * 3, o1 = base + (TUBE_SIDES + k) * 3;
        P[o0] = ax + nx * TUBE_R; P[o0 + 1] = ay + ny * TUBE_R; P[o0 + 2] = az + nz * TUBE_R;
        P[o1] = bx + nx * TUBE_R; P[o1 + 1] = by + ny * TUBE_R; P[o1 + 2] = bz + nz * TUBE_R;
        N[o0] = nx; N[o0 + 1] = ny; N[o0 + 2] = nz;
        N[o1] = nx; N[o1 + 1] = ny; N[o1 + 2] = nz;
      }
    }
    this.posAttr.needsUpdate = true;
    this.norAttr.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); }
}

// ---------------------------------------------------------------------------------------------
// Hoop
// ---------------------------------------------------------------------------------------------
const PIVOT_X = BOARD_X + 0.42;  // where the stanchion arm holds the board frame
const PIVOT_Y = 3.62;

export class Hoop {
  readonly group = new THREE.Group();
  readonly board = new THREE.Group();   // shakes as a whole
  readonly rim = new THREE.Group();     // flexes down on dunks
  readonly net: Net;
  readonly ledMat: THREE.MeshBasicMaterial;
  readonly side: 1 | -1;
  /** Pole, arm and padded base: hidden when a camera sits right behind them (replay orbits). */
  readonly stanchion = new THREE.Group();
  private rimA = 0; private rimV = 0;
  private boardA = 0; private boardV = 0;
  private boardY = 0; private boardYV = 0;
  private led = 0;
  private ledBase = new THREE.Color(0x2a0606);
  private ledHot = new THREE.Color(4.0, 0.35, 0.12);

  constructor(side: 1 | -1, m: HoopMaterials) {
    this.side = side;
    this.group.name = 'hoop' + (side > 0 ? '+' : '-');
    if (side < 0) this.group.rotation.y = Math.PI; // build for +x, rotate for -x
    this.ledMat = new THREE.MeshBasicMaterial({ color: this.ledBase.clone() });

    // ---- static stanchion
    const st = new GeoBuilder();
    const poleX = 17.35;
    st.box(poleX, 2.9, 0, 0.3, 3.6, 0.3);                   // pole
    st.beam(poleX, 4.62, 0, PIVOT_X + 0.05, PIVOT_Y + 0.1, 0, 0.24, 0.3); // main arm
    st.beam(poleX, 3.05, 0, 15.25, 4.17, 0, 0.16, 0.18);  // brace
    st.box(PIVOT_X + 0.06, PIVOT_Y + 0.08, 0, 0.1, 0.3, 0.28);  // mount plate
    const stMesh = new THREE.Mesh(st.build(), m.metal);
    stMesh.castShadow = true; stMesh.receiveShadow = true;
    this.group.add(this.stanchion);
    this.stanchion.add(stMesh);

    const pad = new GeoBuilder();
    pad.box(poleX, 1.85, 0, 0.46, 1.6, 0.46);                // pole padding
    pad.box(15.55, 0.5, 0, 0.3, 1.0, 1.7);                  // front pad (faces court)
    const padMesh = new THREE.Mesh(pad.build(), m.pad);
    padMesh.castShadow = true; padMesh.receiveShadow = true;
    this.stanchion.add(padMesh);

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.05, 1.72), m.padLogo);
    base.position.set(16.82, 0.525, 0);
    base.castShadow = true; base.receiveShadow = true;
    this.stanchion.add(base);

    // ---- board assembly (pivot at the arm mount)
    this.board.position.set(PIVOT_X, PIVOT_Y, 0);
    this.group.add(this.board);
    const ox = -PIVOT_X, oy = -PIVOT_Y;
    const bh = BOARD_TOP - BOARD_BOTTOM, bcY = (BOARD_TOP + BOARD_BOTTOM) / 2, bw = BOARD_HALF_W * 2;

    const glass = new THREE.Mesh(new THREE.BoxGeometry(BOARD_THICK, bh, bw), m.glass);
    glass.position.set(BOARD_X + BOARD_THICK / 2 + ox, bcY + oy, 0);
    glass.renderOrder = 2;
    this.board.add(glass);

    // painted lines on the glass (border + shooting square), both faces
    const ln = new GeoBuilder();
    const lw = 0.05;
    for (const fx of [BOARD_X - 0.0015, BOARD_X + BOARD_THICK + 0.0015]) {
      const x = fx + ox;
      ln.box(x, BOARD_TOP - lw / 2 + oy, 0, 0.002, lw, bw);
      ln.box(x, BOARD_BOTTOM + lw / 2 + oy, 0, 0.002, lw, bw);
      ln.box(x, bcY + oy, BOARD_HALF_W - lw / 2, 0.002, bh, lw);
      ln.box(x, bcY + oy, -BOARD_HALF_W + lw / 2, 0.002, bh, lw);
      const sqB = RIM_Y - lw, sqT = RIM_Y - lw + 0.457, sqW = 0.61;
      ln.box(x, sqB + lw / 2 + oy, 0, 0.002, lw, sqW);
      ln.box(x, sqT - lw / 2 + oy, 0, 0.002, lw, sqW);
      ln.box(x, (sqB + sqT) / 2 + oy, sqW / 2 - lw / 2, 0.002, sqT - sqB, lw);
      ln.box(x, (sqB + sqT) / 2 + oy, -sqW / 2 + lw / 2, 0.002, sqT - sqB, lw);
    }
    this.board.add(new THREE.Mesh(ln.build(), m.lines));

    // LED light strip around the glass edge (flashes on big dunks)
    const led = new GeoBuilder();
    const lx = BOARD_X + BOARD_THICK / 2 + ox;
    led.box(lx, BOARD_TOP + 0.012 + oy, 0, BOARD_THICK + 0.012, 0.024, bw + 0.03);
    led.box(lx, BOARD_BOTTOM - 0.012 + oy, 0, BOARD_THICK + 0.012, 0.024, bw + 0.03);
    led.box(lx, bcY + oy, BOARD_HALF_W + 0.012, BOARD_THICK + 0.012, bh, 0.024);
    led.box(lx, bcY + oy, -BOARD_HALF_W - 0.012, BOARD_THICK + 0.012, bh, 0.024);
    this.board.add(new THREE.Mesh(led.build(), this.ledMat));

    // board frame (behind glass), shot clock housing
    const fr = new GeoBuilder();
    const fx = BOARD_X + BOARD_THICK + 0.04 + ox;
    fr.box(fx, BOARD_TOP - 0.03 + oy, 0, 0.06, 0.06, bw - 0.1);
    fr.box(fx, BOARD_BOTTOM + 0.05 + oy, 0, 0.06, 0.06, bw - 0.1);
    fr.box(fx, bcY + oy, BOARD_HALF_W - 0.06, 0.06, bh - 0.1, 0.06);
    fr.box(fx, bcY + oy, -BOARD_HALF_W + 0.06, 0.06, bh - 0.1, 0.06);
    fr.box(fx + 0.02, RIM_Y + 0.02 + oy, 0, 0.05, 0.3, 0.36);     // rim mount plate
    fr.box(fx + 0.2, PIVOT_Y + oy, 0, 0.16, 0.16, 0.16);         // arm clamp
    fr.box(BOARD_X + 0.2 + ox, BOARD_TOP + 0.27 + oy, 0, 0.34, 0.44, 0.98); // shot clock box
    fr.box(BOARD_X + 0.2 + ox, BOARD_TOP + 0.03 + oy, 0.3, 0.06, 0.08, 0.06);
    fr.box(BOARD_X + 0.2 + ox, BOARD_TOP + 0.03 + oy, -0.3, 0.06, 0.08, 0.06);
    const frMesh = new THREE.Mesh(fr.build(), m.metal);
    frMesh.castShadow = true;
    this.board.add(frMesh);

    // padding along the bottom edge of the board
    const bp = new GeoBuilder();
    bp.box(BOARD_X + BOARD_THICK / 2 + ox, BOARD_BOTTOM - 0.035 + oy, 0, 0.12, 0.09, bw + 0.08);
    bp.box(BOARD_X + BOARD_THICK / 2 + ox, BOARD_BOTTOM + 0.15 + oy, BOARD_HALF_W + 0.025, 0.12, 0.38, 0.06);
    bp.box(BOARD_X + BOARD_THICK / 2 + ox, BOARD_BOTTOM + 0.15 + oy, -BOARD_HALF_W - 0.025, 0.12, 0.38, 0.06);
    const bpMesh = new THREE.Mesh(bp.build(), m.pad);
    bpMesh.castShadow = true;
    this.board.add(bpMesh);

    // shot clock displays: front (faces court) and both sides
    const sc = new GeoBuilder();
    const scx = BOARD_X + 0.2 + ox, scy = BOARD_TOP + 0.27 + oy;
    const hw = 0.42, hh = 0.18;
    sc.quad([scx - 0.171, scy - hh, -hw], [scx - 0.171, scy - hh, hw], [scx - 0.171, scy + hh, hw], [scx - 0.171, scy + hh, -hw], [-1, 0, 0]);
    sc.quad([scx - 0.15, scy - hh, 0.491], [scx + 0.15, scy - hh, 0.491], [scx + 0.15, scy + hh, 0.491], [scx - 0.15, scy + hh, 0.491], [0, 0, 1]);
    sc.quad([scx + 0.15, scy - hh, -0.491], [scx - 0.15, scy - hh, -0.491], [scx - 0.15, scy + hh, -0.491], [scx + 0.15, scy + hh, -0.491], [0, 0, -1]);
    this.board.add(new THREE.Mesh(sc.build(), m.shotClock));

    // ---- rim (pivot at the hinge on the board face)
    this.rim.position.set(BOARD_X + ox, RIM_Y + oy, 0);
    this.board.add(this.rim);
    const rimC = HOOP_X - BOARD_X; // negative: rim centre in front of the board
    const rg = new GeoBuilder();
    const torus = new THREE.TorusGeometry(RIM_R, RIM_TUBE * 1.25, 8, 48);
    torus.rotateX(Math.PI / 2);
    torus.translate(rimC, 0, 0);
    rg.geo(torus);
    // bracket + flange
    rg.box(-0.09, -0.012, 0, 0.17, 0.03, 0.12);
    rg.box(-0.012, -0.06, 0, 0.024, 0.2, 0.26);
    rg.beam(-0.14, -0.01, 0.05, -0.02, -0.13, 0.05, 0.02, 0.02);
    rg.beam(-0.14, -0.01, -0.05, -0.02, -0.13, -0.05, 0.02, 0.02);
    // net hooks
    for (let i = 0; i < NET_N; i++) {
      const a = (i / NET_N) * Math.PI * 2;
      rg.box(rimC + Math.cos(a) * RIM_R, -0.018, Math.sin(a) * RIM_R, 0.012, 0.024, 0.012);
    }
    const rimMesh = new THREE.Mesh(rg.build(), m.rim);
    rimMesh.castShadow = true;
    this.rim.add(rimMesh);

    this.net = new Net(m.net);
    this.net.mesh.position.set(rimC, 0, 0);
    this.rim.add(this.net.mesh);
  }

  netImpulse(strength: number) { this.net.impulse(strength); }

  shake(strength: number) {
    const s = Math.max(0, Math.min(1.5, strength));
    this.rimV += s * 6.0 * (s > 0.6 ? 1.0 : 0.55);
    this.boardV += 0.08 + 0.6 * s;
    this.boardYV -= 0.25 * s;
    if (s >= 0.75) this.led = 1;
    if (s > 0.15) this.net.impulse(0.25 + s * 0.35);
  }

  update(dt: number, time: number, camX = 0, camY = 10, camZ = 20) {
    const lx = camX * this.side, lz = camZ * this.side;
    this.stanchion.visible = !(lx > 15.3 && Math.abs(lz) < 1.35 && camY < 5.6);
    const h = Math.min(dt, 0.05);
    // rim: stiff spring (breakaway rim flex) ~5 Hz
    this.rimV += (-1000 * this.rimA - 14 * this.rimV) * h;
    this.rimA += this.rimV * h;
    if (this.rimA < -0.02) { this.rimA = -0.02; this.rimV = 0; }
    if (this.rimA > 0.28) { this.rimA = 0.28; this.rimV *= -0.2; }
    // board: rocking ~3.5 Hz, slowly damped
    this.boardV += (-480 * this.boardA - 3.2 * this.boardV) * h;
    this.boardA += this.boardV * h;
    this.boardYV += (-900 * this.boardY - 6 * this.boardYV) * h;
    this.boardY += this.boardYV * h;
    // rotation about z: positive tips the (+x-built) rim downward
    this.rim.rotation.z = this.rimA;
    this.board.rotation.z = this.boardA;
    this.board.position.y = PIVOT_Y + this.boardY;
    this.net.update(dt);
    if (this.led > 0) {
      this.led = Math.max(0, this.led - dt * 0.55);
      const blink = (Math.sin(time * 28) > -0.3 ? 1 : 0.35) * Math.min(1, this.led * 1.6);
      this.ledMat.color.copy(this.ledBase).lerp(this.ledHot, blink);
    }
  }

  dispose() {
    this.group.traverse(o => { const mm = o as THREE.Mesh; if (mm.isMesh) mm.geometry.dispose(); });
    this.ledMat.dispose();
  }
}
