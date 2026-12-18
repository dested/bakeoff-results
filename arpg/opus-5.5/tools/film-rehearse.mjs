// Headless rehearsal of the film timeline: node tools/film-rehearse.mjs <port> [seconds]
import WebSocket from 'ws';
import { BotBrain } from '../shared/botbrain.js';
import { FilmDirector } from '../shared/filmdirector.js';
const port = +process.argv[2] || 8811, secs = +process.argv[3] || 62;
const party = [['Rowan', 'warden'], ['Isolde', 'lampwright'], ['Wren', 'stalker'], ['Bram', 'lampwright']];
const brains = [];
const log = [];
for (const [i, [name, cls]] of party.entries()) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const b = new BotBrain(send, { acceptParty: i > 0, noRecall: true, targetZone: 'town', useReturn: false });
  b.name = name;
  ws.on('open', () => send({ t: 'hello', name, cls, film: 1 }));
  ws.on('message', (d) => { const m = JSON.parse(d); b.onMessage(m); if (i === 0 && (m.t === 'announce' || (m.t === 'chat' && m.ch === 'boss'))) log.push(`${t.toFixed(1)}s ${m.text}`); if (i === 0 && m.t === 'enter') log.push(`${t.toFixed(1)}s enter ${m.zone}`); });
  brains.push(b);
}
const director = new FilmDirector(brains, (id) => brains[0].send({ t: 'party', op: 'invite', id }));
const t0 = performance.now(); let t = 0, last = t0;
const iv = setInterval(() => {
  const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
  t = (now - t0) / 1000;
  for (const b of brains) b.update(dt);
  director.update(t);
  if (Math.floor(t) !== Math.floor(t - dt)) {
    const boss = [...brains[0].ents.values()].find(e => e.boss);
    log.push(`${t.toFixed(0)}s stage=${director.stage} zones=${brains.map(b => b.zoneId).join(',')} kills=${brains.reduce((a, b) => a + b.stats.kills, 0)} deaths=${brains.reduce((a, b) => a + b.stats.deaths, 0)}${boss ? ` boss=${boss.hp}% f=${boss.f}` : ''}`);
  }
  if (t > secs) { clearInterval(iv); console.log(log.join('\n')); process.exit(0); }
}, 50);
