import WebSocket from 'ws';
import { spawn } from 'node:child_process';
const port = 8130, data = (process.env.TMPDIR || '/tmp') + '/candlewick_persist_test';
import fs from 'node:fs'; fs.rmSync(data, { recursive: true, force: true });
const start = () => { const p = spawn('node', [new URL('../server/main.mjs', import.meta.url).pathname, '--port', String(port), '--data', data], { env: { ...process.env, CANDLEWICK_DEBUG: '1' }, stdio: 'ignore' }); return p; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function join(name, token, cls = 'stalker') {
  return new Promise((res) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); const st = { ws, msgs: [] }; ws.on('open', () => ws.send(JSON.stringify({ k: 'join', name, cls, token }))); ws.on('message', (d) => { const m = JSON.parse(d); st.msgs.push(m); if (m.k === 'welcome' || m.k === 'err') res({ ...st, first: m }); }); });
}
let srv = start(); await sleep(2500);
const tok = 'persist-token-0123456789';
let a = await join('Keeper One', tok);
console.log('1 join', a.first.k, a.first.ch?.level, a.first.ch?.gold);
a.ws.send(JSON.stringify({ k: 'dbg', op: 'level', n: 9 })); a.ws.send(JSON.stringify({ k: 'dbg', op: 'gold', n: 777 })); a.ws.send(JSON.stringify({ k: 'dbg', op: 'item', r: 2, n: 3 }));
await sleep(500);
a.ws.send(JSON.stringify({ k: 'sk', id: 'cleave' }));
await sleep(300); a.ws.close(); await sleep(300);
// disconnect/reconnect
let b = await join('Keeper One', tok);
console.log('2 rejoin after disconnect', b.first.k, 'lvl', b.first.ch.level, 'gold', b.first.ch.gold, 'inv', b.first.ch.inv.filter(Boolean).length);
// wrong token
let c = await join('Keeper One', 'someone-elses-token-xx');
console.log('3 wrong token ->', c.first.k, c.first.c);
// restart server hard
b.ws.send(JSON.stringify({ k: 'dbg', op: 'gold', n: 100 })); await sleep(300);
srv.kill('SIGKILL'); await sleep(500); srv = start(); await sleep(2500);
let d = await join('Keeper One', tok);
console.log('4 rejoin after kill -9 restart', d.first.k, 'lvl', d.first.ch.level, 'gold', d.first.ch.gold, 'inv', d.first.ch.inv.filter(Boolean).length);
d.ws.close(); await sleep(300); srv.kill('SIGTERM'); await sleep(500);
srv = start(); await sleep(2500); let e = await join('Keeper One', tok); console.log('5 after graceful restart', e.first.ch.gold, e.first.ch.level); e.ws.close(); srv.kill(); process.exit(0);
