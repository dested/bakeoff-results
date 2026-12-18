import WebSocket from 'ws';
const ws = new WebSocket('ws://127.0.0.1:8123/ws'); let ch = null; const s = (o) => ws.send(JSON.stringify(o));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
ws.on('open', () => s({ k: 'join', name: 'EqT' + Math.floor(Math.random()*999), cls: 'warden', token: 'equip-token-1234567' }));
ws.on('message', async (d) => { const m = JSON.parse(d); if (m.k === 'welcome') { ch = m.ch; run(); } if (m.k === 'ch') { Object.assign(ch, m); } if (m.k === 'err') console.log('  err:', m.t); });
async function run() {
  s({ k: 'dbg', op: 'level', n: 12 }); s({ k: 'dbg', op: 'item', r: 1, base: 'greatsword', l: 8, n: 1 }); s({ k: 'dbg', op: 'item', r: 1, base: 'mace', l: 8 }); await sleep(500);
  const show = (t) => console.log(t, 'EQ:', Object.entries(ch.eq).filter(([, v]) => v).map(([k, v]) => k + '=' + v.b).join(' '), 'INV:', ch.inv.filter(Boolean).map((x) => x.b).join(','));
  const cnt = () => ch.inv.filter(Boolean).length + Object.values(ch.eq).filter(Boolean).length;
  show('start');
  const gi = ch.inv.findIndex((x) => x && x.b === 'greatsword');
  s({ k: 'eq', i: gi }); await sleep(400);
  show('after 2H');
  const mi = ch.inv.findIndex((x) => x && x.b === 'mace'); s({ k: 'eq', i: mi }); await sleep(400);
  show('after mace');
  // fill inventory fully and try swapping to 2H again
  for (let i = 0; i < 40; i++) s({ k: 'dbg', op: 'item', r: 0, base: 'cap' }); await sleep(700);
  const gi2 = ch.inv.findIndex((x) => x && x.b === 'greatsword');
  console.log('inv full?', ch.inv.every(Boolean), 'gi2', gi2);
  s({ k: 'eq', i: gi2 >= 0 ? gi2 : 0 }); await sleep(400);
  console.log('after 2H w/ full inv', cnt(), 'weapon', ch.eq.weapon?.b);
  process.exit(0);
}
