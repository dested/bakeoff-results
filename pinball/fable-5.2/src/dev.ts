// Look at a table from fixed cameras: /dev.html?t=hadal&cam=player&play=<seconds>
import { compileLayout } from './sim/layout';
import { Game, Program } from './sim/game';
import { Autopilot } from './sim/autopilot';
import { SceneView } from './render/scene';
import * as THREE from 'three';
const P = new URLSearchParams(location.search), num = (k: string, d: number) => (P.has(k) ? +P.get(k)! : d);
const c = document.createElement('canvas'); c.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.append(c);
const t0 = performance.now(); const { tables } = await (await fetch('/tables/index.json')).json();
const view = new SceneView(c); const q = num('q', 2) as 0 | 1 | 2; view.quality = q; view.setRoom(tables.length); view.setQuality(q); view.autoQuality = false; view.resize(innerWidth, innerHeight);
const i = Math.max(0, tables.findIndex((t: any) => t.id === (P.get('t') ?? 'hadal')));
const t1 = performance.now();
if (P.has('all')) for (let k = 0; k < tables.length; k++) await view.build(new Program(compileLayout(tables[k])), k, tables.length); else await view.build(new Program(compileLayout(tables[i])), i, tables.length);
console.log('# built in', (performance.now() - t1).toFixed(0), 'ms after', t1.toFixed(0)); void t0;
view.focus = i; const m = view.machines[i]; view.room.setFocus(m.group.position.x);
const g = (m.game = new Game(m.P, P.get('seed') ?? 'a', { balls: 3 })); const ap = new Autopilot(g);
const pre = num('play', 3) * 1000; for (let k = 0; k < pre; k++) { ap.tick(); g.step(); if (k > pre - 900) for (const f of g.fx!) m.onFx(f); g.fx!.length = 0; }
const cams: Record<string, [number[], number[], number]> = { player: [[238, 1660, 900], [250, 560, -30], 34], top: [[260, 560, 1900], [260, 545, 0], 36], low: [[120, 1090, 95], [300, 700, 10], 42], bumpers: [[420, 420, 170], [230, 190, 20], 40], ramp: [[60, 640, 150], [280, 330, 40], 44], close: [[330, 1010, 70], [180, 860, 12], 34], mid: [[238, 900, 330], [238, 420, 10], 46], wide: [[-900, 4200, 1300], [260, 0, 100], 34] };
const v = P.has('from') ? [P.get('from')!.split(',').map(Number), P.get('to')!.split(',').map(Number), num('fov', 36)] as [number[], number[], number] : cams[P.get('cam') ?? 'player']; const W = (a: number[]) => m.toWorld(a[0], a[1], a[2]);
view.camera.fov = v[2]; view.camera.position.copy(W(v[0])); view.camera.up.set(0, 1, 0); view.camera.lookAt(W(v[1])); view.resize(innerWidth, innerHeight);
for (const k of ['dofAmount', 'exposure', 'bloom'] as const) if (P.has(k)) view.post.settings[k] = num(k, 0); if (P.has('dofAmount')) view.post.settings.dofFocus = view.camera.position.distanceTo(W(v[1]));
let last = performance.now(), n = 0, acc = 0; const live = P.has('live');
function loop(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; n++; acc += dt; if (live) for (let k = 0; k < dt * 1000; k++) { ap.tick(); g.step(); for (const f of g.fx!) m.onFx(f); g.fx!.length = 0; } view.render(dt); if (n === 120) { console.log('# fps', (119 / acc).toFixed(1), 'calls', view.renderer.info.render.calls); } requestAnimationFrame(loop); }
requestAnimationFrame(loop); (window as any).view = view; void THREE;
