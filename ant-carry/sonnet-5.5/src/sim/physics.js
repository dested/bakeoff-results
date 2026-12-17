// Rigid body physics for the load on a floor, among walls.
//
// The only things that change the load's velocity are: the forces the ants apply,
// friction with the floor (which can only slow it), and the push back from walls
// (which can only stop it going in). A step that would end inside a wall is cut
// short, so the load never overlaps one.

import { sin, cos } from './dmath.js';
import { partCorners, poseOverlaps } from './geometry.js';

const MARGIN = 0.3;   // contacts are looked for this close to a wall
const SKIN = 0.012;   // the load stops this far short of a wall
const SWEEPS = 14;

const corners = new Float64Array(8);

export function makeBody(shape, mass, x, y, a) {
  return { x, y, a, vx: 0, vy: 0, w: 0, mass, inertia: mass * shape.gyration2 };
}

// wrench: { fx, fy, torque } from the ants. friction: the floor's resisting force.
export function stepBody(body, shape, arena, wrench, friction, cfg, dt) {
  const rg = Math.sqrt(shape.gyration2);

  body.vx += (wrench.fx / body.mass) * dt;
  body.vy += (wrench.fy / body.mass) * dt;
  body.w += (wrench.torque / body.inertia) * dt;

  // Dry friction with the floor, then a little viscous drag. Both only take speed away.
  const speed = Math.sqrt(body.vx * body.vx + body.vy * body.vy + rg * rg * body.w * body.w);
  const loss = (friction / body.mass) * dt;
  const keep = speed > loss ? (speed - loss) / speed : 0;
  const drag = 1 / (1 + (cfg.drag / body.mass) * dt);
  body.vx *= keep * drag;
  body.vy *= keep * drag;
  body.w *= keep * drag;

  const contacts = findContacts(body, shape, arena);
  solveContacts(body, contacts, cfg.wallFriction, dt);

  const nx = body.x + body.vx * dt;
  const ny = body.y + body.vy * dt;
  const na = body.a + body.w * dt;
  if (!poseOverlaps(shape, arena, nx, ny, na)) {
    body.x = nx;
    body.y = ny;
    body.a = na;
  } else {
    // Go as far along the step as is still clear of every wall.
    let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const clear = !poseOverlaps(shape, arena,
        body.x + body.vx * dt * mid, body.y + body.vy * dt * mid, body.a + body.w * dt * mid);
      if (clear) lo = mid; else hi = mid;
    }
    body.x += body.vx * dt * lo;
    body.y += body.vy * dt * lo;
    body.a += body.w * dt * lo;
    body.vx *= 0.5;
    body.vy *= 0.5;
    body.w *= 0.5;
  }
  return contacts;
}

function findContacts(body, shape, arena) {
  const found = [];
  const c = cos(body.a);
  const s = sin(body.a);
  for (const part of shape.parts) {
    partCorners(part, body.x, body.y, c, s, corners);
    const minX = Math.min(corners[0], corners[2], corners[4], corners[6]) - MARGIN;
    const maxX = Math.max(corners[0], corners[2], corners[4], corners[6]) + MARGIN;
    const minY = Math.min(corners[1], corners[3], corners[5], corners[7]) - MARGIN;
    const maxY = Math.max(corners[1], corners[3], corners[5], corners[7]) + MARGIN;
    for (const r of arena.rects) {
      if (maxX < r.x0 || minX > r.x1 || maxY < r.y0 || minY > r.y1) continue;
      // A corner of the load against the wall.
      for (let i = 0; i < 4; i++) {
        const px = corners[i * 2];
        const py = corners[i * 2 + 1];
        let nx = px - Math.max(r.x0, Math.min(r.x1, px));
        let ny = py - Math.max(r.y0, Math.min(r.y1, py));
        let d = Math.sqrt(nx * nx + ny * ny);
        if (d > MARGIN) continue;
        if (d > 1e-6) {
          nx /= d;
          ny /= d;
        } else {
          const faces = [px - r.x0, r.x1 - px, py - r.y0, r.y1 - py];
          const f = faces.indexOf(Math.min(...faces));
          nx = f === 0 ? -1 : f === 1 ? 1 : 0;
          ny = f === 2 ? -1 : f === 3 ? 1 : 0;
          d = 0;
        }
        found.push({ x: px, y: py, nx, ny, d, j: 0, jt: 0, approach: 0 });
      }
      // A corner of the wall against the side of the load.
      for (let i = 0; i < 4; i++) {
        const kx = i === 0 || i === 3 ? r.x0 : r.x1;
        const ky = i < 2 ? r.y0 : r.y1;
        if (kx < minX || kx > maxX || ky < minY || ky > maxY) continue;
        const lx = c * (kx - body.x) + s * (ky - body.y);
        const ly = -s * (kx - body.x) + c * (ky - body.y);
        const qx = Math.max(part.x0, Math.min(part.x1, lx));
        const qy = Math.max(part.y0, Math.min(part.y1, ly));
        let ux = qx - lx;
        let uy = qy - ly;
        let d = Math.sqrt(ux * ux + uy * uy);
        if (d > MARGIN) continue;
        if (d > 1e-6) {
          ux /= d;
          uy /= d;
        } else {
          const faces = [lx - part.x0, part.x1 - lx, ly - part.y0, part.y1 - ly];
          const f = faces.indexOf(Math.min(...faces));
          ux = f === 0 ? 1 : f === 1 ? -1 : 0;
          uy = f === 2 ? 1 : f === 3 ? -1 : 0;
          d = 0;
        }
        found.push({
          x: body.x + qx * c - qy * s, y: body.y + qx * s + qy * c,
          nx: ux * c - uy * s, ny: ux * s + uy * c, d, j: 0, jt: 0, approach: 0,
        });
      }
    }
  }
  return found;
}

function solveContacts(body, contacts, mu, dt) {
  if (contacts.length === 0) return;
  const im = 1 / body.mass;
  const ii = 1 / body.inertia;
  for (const k of contacts) {
    k.rx = k.x - body.x;
    k.ry = k.y - body.y;
    k.rn = k.rx * k.ny - k.ry * k.nx;
    k.rt = k.rx * k.nx + k.ry * k.ny; // moment arm of the tangent (-ny, nx)
    k.target = -Math.max(0, k.d - SKIN) / dt;
    const vn = (body.vx - body.w * k.ry) * k.nx + (body.vy + body.w * k.rx) * k.ny;
    k.approach = Math.max(0, k.target - vn); // how hard it arrives, for sound and dust
  }
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (const k of contacts) {
      const vn = (body.vx - body.w * k.ry) * k.nx + (body.vy + body.w * k.rx) * k.ny;
      let dj = (k.target - vn) / (im + k.rn * k.rn * ii);
      const j = Math.max(0, k.j + dj);
      dj = j - k.j;
      k.j = j;
      body.vx += k.nx * dj * im;
      body.vy += k.ny * dj * im;
      body.w += k.rn * dj * ii;

      const tx = -k.ny, ty = k.nx;
      const vt = (body.vx - body.w * k.ry) * tx + (body.vy + body.w * k.rx) * ty;
      let djt = -vt / (im + k.rt * k.rt * ii);
      const max = mu * k.j;
      const jt = Math.max(-max, Math.min(max, k.jt + djt));
      djt = jt - k.jt;
      k.jt = jt;
      body.vx += tx * djt * im;
      body.vy += ty * djt * im;
      body.w += k.rt * djt * ii;
    }
  }
}
