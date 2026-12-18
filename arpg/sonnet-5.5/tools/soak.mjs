import WebSocket from 'ws';
import { Brain } from '../shared/brain.js';
const port = +process.argv[2] || 8125, secs = +process.argv[3] || 240, cls = process.argv[4] || 'warden';
const brain = new Brain({ huntSecs: 100, seed: 5 });
const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
let seq = 0, t0 = 0, kills = 0, deaths = 0, loots = 0;
ws.on('open', () => ws.send(JSON.stringify({ k: 'join', name: 'Soak' + cls + Math.floor(Math.random()*999), cls, token: 'soak-token-123456789' })));
ws.on('message', (d) => { const m = JSON.parse(d); if (m.k === 'welcome') { t0 = performance.now(); setInterval(step, 50); setInterval(rep, 20000); } if (m.k === 'kill') kills++; if (m.k === 'dead') deaths++; if (m.k === 'pk') loots++; brain.onMessage(m); });
function step() { const now = (performance.now() - t0) / 1000; const mv = brain.tick(now); if (mv.dx || mv.dy || brain.moving) { ws.send(JSON.stringify({ k: 'i', q: ++seq, x: mv.dx, y: mv.dy })); brain.moving = !!(mv.dx || mv.dy); } for (const m of brain.msgs) ws.send(JSON.stringify(m)); brain.msgs = []; if (now > secs) { rep(); process.exit(0); } }
let lastP = null, stillT = 0;
function dbgStuck() { const m = brain.me; if (lastP && Math.hypot(lastP[0]-m.x, lastP[1]-m.y) < 0.05) stillT++; else stillT = 0; lastP = [m.x, m.y]; if (stillT === 100 && brain.state !== 'fight') console.log('STUCK', JSON.stringify({ st: brain.state, pos: [m.x, m.y], fl: m.fl, hp: m.hp, path: brain.path && brain.path.slice(0,3), goal: brain.pathGoal, mons: brain.monsters().length, near: brain.nearestMonster(15)?.d, stuckT: brain.stuckT })); }
setInterval(dbgStuck, 50);
function rep() { const ch = brain.ch; console.log(`${((performance.now() - t0) / 1000).toFixed(0)}s lvl=${ch.level} xp=${ch.xp} kills=${kills} deaths=${deaths} pickups=${loots} gold=${ch.gold} state=${brain.state} pos=${brain.me.x | 0},${brain.me.y | 0} eq=${Object.values(ch.eq).filter(Boolean).length} ranks=${JSON.stringify(ch.ranks)}`); }
