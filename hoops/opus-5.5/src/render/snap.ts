// Snapshots of the visible match state, captured every sim tick. Used for interpolation and replays.
import type { Game, GameEvent } from '../sim/game';
import type { ActName, DunkType, PlayerRenderState } from '../sim/types';

export interface PSnap extends PlayerRenderState { turboMeter: number; heat: number; }
export interface BallSnap {
  x: number; y: number; z: number;
  holder: number;        // player index when held, else -1
  state: string;
  fire: boolean;         // ball is "on fire" (shot by / held by an on-fire player)
  spin: number;
}
export interface Snap {
  tick: number;
  players: PSnap[];
  ball: BallSnap;
  events: GameEvent[];   // events emitted during this tick (for replays)
}

function emptyP(): PSnap {
  return {
    x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, act: 'none', actT: 0, actDur: 0, dunk: null, dunkSlamT: 0,
    hasBall: false, dribbling: true, defending: false, turbo: false, fire: false, released: false, releaseT: 0,
    lookX: 0, lookZ: 0, hoopX: 0, fallDirX: 1, fallDirZ: 0, turboMeter: 1, heat: 0,
  };
}
export function emptySnap(): Snap {
  return { tick: 0, players: [emptyP(), emptyP(), emptyP(), emptyP()], ball: { x: 0, y: 1, z: 0, holder: -1, state: 'dead', fire: false, spin: 0 }, events: [] };
}

export function capture(g: Game, out: Snap, events?: GameEvent[]): Snap {
  out.tick = g.tick;
  for (let i = 0; i < 4; i++) {
    const p = g.players[i], o = out.players[i];
    o.x = p.x; o.y = p.y; o.z = p.z; o.facing = p.facing; o.vx = p.vx; o.vz = p.vz;
    o.act = p.act; o.actT = p.actT; o.actDur = p.actDur; o.dunk = p.dunk; o.dunkSlamT = p.dunkSlamT;
    o.hasBall = p.hasBall; o.dribbling = p.dribbling; o.defending = p.defending; o.turbo = p.turbo; o.fire = p.fire;
    o.released = p.released; o.releaseT = p.releaseT; o.lookX = p.lookX; o.lookZ = p.lookZ; o.hoopX = p.hoopX;
    o.fallDirX = p.fallDirX; o.fallDirZ = p.fallDirZ; o.turboMeter = p.turboMeter; o.heat = p.heat;
  }
  const b = g.ball, ob = out.ball;
  ob.x = b.x; ob.y = b.y; ob.z = b.z;
  ob.holder = b.state === 'held' ? b.holder : -1;
  ob.state = b.state;
  const toucher = b.lastTouch >= 0 ? g.players[b.lastTouch] : null;
  ob.fire = (b.state === 'held' && g.players[b.holder]?.fire) || (!!b.shot && b.shot.fire && b.state === 'shot') || (!!toucher && toucher.fire && b.state === 'pass');
  ob.spin = b.spin;
  out.events.length = 0;
  if (events) for (const e of events) out.events.push(e);
  return out;
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Interpolate a -> b by t into out (discrete fields come from b). */
export function lerpSnap(a: Snap, b: Snap, t: number, out: Snap): Snap {
  out.tick = b.tick;
  for (let i = 0; i < 4; i++) {
    const pa = a.players[i], pb = b.players[i], o = out.players[i];
    Object.assign(o, pb);
    // big jumps (teleports for inbounds) are not interpolated
    const jump = Math.abs(pa.x - pb.x) + Math.abs(pa.z - pb.z) > 1.5;
    if (!jump) {
      o.x = pa.x + (pb.x - pa.x) * t; o.y = pa.y + (pb.y - pa.y) * t; o.z = pa.z + (pb.z - pa.z) * t;
      o.facing = lerpAngle(pa.facing, pb.facing, t);
      if (pa.act === pb.act) o.actT = pa.actT + (pb.actT - pa.actT) * t;
    }
  }
  const ba = a.ball, bb = b.ball, ob = out.ball;
  ob.holder = bb.holder; ob.state = bb.state; ob.fire = bb.fire; ob.spin = bb.spin;
  const bj = Math.abs(ba.x - bb.x) + Math.abs(ba.y - bb.y) + Math.abs(ba.z - bb.z) > 2;
  if (bj) { ob.x = bb.x; ob.y = bb.y; ob.z = bb.z; }
  else { ob.x = ba.x + (bb.x - ba.x) * t; ob.y = ba.y + (bb.y - ba.y) * t; ob.z = ba.z + (bb.z - ba.z) * t; }
  return out;
}

export function copySnap(src: Snap, dst: Snap): Snap {
  dst.tick = src.tick;
  for (let i = 0; i < 4; i++) Object.assign(dst.players[i], src.players[i]);
  Object.assign(dst.ball, src.ball);
  dst.events.length = 0; for (const e of src.events) dst.events.push(e);
  return dst;
}

/** Ring buffer of the last N snapshots. */
export class SnapRing {
  buf: Snap[]; head = 0; count = 0;
  constructor(public size: number) { this.buf = Array.from({ length: size }, emptySnap); }
  push(g: Game, events?: GameEvent[]) {
    capture(g, this.buf[this.head], events);
    this.head = (this.head + 1) % this.size;
    this.count = Math.min(this.size, this.count + 1);
  }
  /** k = 0 newest, k = count-1 oldest */
  get(k: number): Snap { return this.buf[(this.head - 1 - k + this.size * 2) % this.size]; }
  /** Copy the last n snapshots (oldest first) */
  extract(n: number): Snap[] {
    const m = Math.min(n, this.count);
    const out: Snap[] = [];
    for (let k = m - 1; k >= 0; k--) out.push(copySnap(this.get(k), emptySnap()));
    return out;
  }
}

export type { ActName, DunkType };
