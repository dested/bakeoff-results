import WebSocket from 'ws';
const ws = new WebSocket('ws://127.0.0.1:8123/ws'); const got = [];
ws.on('open', () => ws.send(JSON.stringify({ k: 'join', name: 'ChestT' + Math.floor(Math.random()*999), cls: 'warden', token: 'chest-token-1234567' })));
ws.on('message', (d) => { const m = JSON.parse(d); if (m.k === 'welcome') { const s = (o) => ws.send(JSON.stringify(o)); s({ k: 'dbg', op: 'tp', x: 158.9, y: 334.5 }); setTimeout(() => s({ k: 'chest', id: 'c0' }), 400); setTimeout(() => s({ k: 'chest', id: 'c0' }), 900); setTimeout(() => { console.log(got.join(' | ')); process.exit(0); }, 1500); } if (['dr', 'chestok', 'err'].includes(m.k)) got.push(m.k + ':' + (m.it ? m.it.n + '(' + m.it.r + ')' : m.g || m.p || m.t || '')); });
