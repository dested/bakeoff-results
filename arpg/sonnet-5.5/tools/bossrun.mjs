import WebSocket from 'ws';
import { Brain } from '../shared/brain.js';
const port = +process.argv[2] || 8123, N = +process.argv[3] || 4, maxSecs = +process.argv[4] || 420;
const classes = ['warden', 'warden', 'stalker', 'emberist', 'stalker'];
const clients = [];
let leaderId = 0, t00 = performance.now();
const log = (...a) => console.log(((performance.now() - t00) / 1000).toFixed(0) + 's', ...a);
for (let i = 0; i < N; i++) {
  const cls = classes[i % classes.length];
  const c = { i, cls, brain: new Brain({ escort: i > 0, boss: true, kindler: cls === 'warden' && i === 0, seed: 100 + i, aggro: 26, target: [160, 44] }), seq: 0, ws: new WebSocket(`ws://127.0.0.1:${port}/ws`), loot: [], kills: 0, hp: 0 };
  clients.push(c);
  c.ws.on('open', () => c.ws.send(JSON.stringify({ k: 'join', name: `Boss${cls.slice(0, 3)}${i}${Math.floor(Math.random() * 999)}`, cls, token: 'bossrun-token-' + i + '-0000' })));
  c.ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.k === 'welcome') {
      c.id = m.id; c.t0 = performance.now(); if (i === 0) leaderId = m.id;
      const s = (o) => c.ws.send(JSON.stringify(o));
      s({ k: 'dbg', op: 'level', n: 22 }); if (process.env.GOD) s({ k: 'dbg', op: 'god2' }); for (let k = 0; k < 14; k++) s({ k: 'dbg', op: 'item', r: 2 }); s({ k: 'dbg', op: 'wps' });
      setTimeout(() => { s({ k: 'dbg', op: 'tp', x: 160, y: 62 }); }, 2500);
      setTimeout(() => { c.brain.state = 'out'; c.brain.huntUntil = 1e9; c.brain.townTasks = ['go']; if (i > 0) c.brain.leaderId = leaderId; }, 2800);
      setInterval(() => step(c), 50);
    }
    if (m.k === 'dr' && m.it) c.loot.push(m.it.n + `(${m.it.r})`);
    if (m.k === 'dead') log(`${c.cls}${c.i} died`);
    if (m.k === 'msg' && m.c === 'boss') log('BOSS:', m.t.slice(0, 90));
    if (m.k === 's') { const bo = [...c.brain.ents.values()].find((e) => e.d === 'orvane'); if (bo && i === 0) c.boss = bo; }
    c.brain.onMessage(m);
  });
}
function step(c) {
  const now = (performance.now() - c.t0) / 1000;
  c.brain.leaderId = leaderId;
  const mv = c.brain.tick(now);
  if (c.ws.readyState !== 1) return;
  c.ws.send(JSON.stringify({ k: 'i', q: ++c.seq, x: mv.dx || 0, y: mv.dy || 0 }));
  for (const m of c.brain.msgs) c.ws.send(JSON.stringify(m)); c.brain.msgs = [];
}
setInterval(() => { const l = clients[0]; const bo = l.boss; log('boss', bo ? `${Math.round(bo.hp / bo.mh * 100)}%` : '?', 'hp', clients.map((c) => c.brain.me.hp | 0).join('/'), 'loot', clients.map((c) => c.loot.length).join('/')); }, 15000);
setTimeout(() => { for (const c of clients) { log(c.cls, 'loot:', c.loot.join(', ')); } process.exit(0); }, maxSecs * 1000);
