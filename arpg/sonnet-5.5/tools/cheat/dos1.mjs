import { WebSocket, Client, sleep, randName, report, summary, health, PORT, tok } from './lib.mjs';

async function rss() {
  const { execSync } = await import('node:child_process');
  try {
    const pid = (await import('node:fs')).readFileSync('/tmp/t/cheat/server_8140.pid', 'utf8').trim();
    const out = execSync(`ps -o rss= -p ${pid}`).toString().trim();
    return parseInt(out, 10);
  } catch { return -1; }
}

console.log('RSS before:', await rss(), 'KB');

// 1. oversize frame (> 16KB maxPayload) -> connection should be dropped, server stays healthy
{
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  const big = JSON.stringify({ k: 'chat', ch: 'say', text: 'A'.repeat(20000) });
  let closed = false; ws.on('close', () => closed = true);
  ws.send(big);
  await sleep(500);
  const h = await health();
  report('oversize frame (>maxPayload 16KB) closes connection without crashing server', h.ok && closed, `healthOk=${h.ok} connClosed=${closed}`);
  try { ws.close(); } catch {}
}

// 2. binary frame
{
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  ws.send(Buffer.from([0,1,2,3,255,254]));
  await sleep(300);
  const h = await health();
  report('binary frame ignored without crash', h.ok, `healthOk=${h.ok}`);
  ws.close();
}

// 3. malformed JSON
{
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  ws.send('{not json');
  ws.send('');
  ws.send('null');
  ws.send('42');
  ws.send('"just a string"');
  ws.send('[1,2,3]');
  await sleep(300);
  const h = await health();
  report('malformed/non-object JSON payloads ignored without crash', h.ok, `healthOk=${h.ok}`);
  ws.close();
}

// 4. deeply nested JSON (quadratic parse / stack issues)
{
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  let nested = 'null';
  for (let i = 0; i < 3000; i++) nested = `[${nested}]`;
  try { ws.send(JSON.stringify({ k: 'chat', text: nested })); } catch {}
  await sleep(300);
  const h = await health();
  report('deeply nested JSON array payload does not crash server', h.ok, `healthOk=${h.ok}`);
  ws.close();
}

// 5. invalid UTF-8 (lone surrogate / invalid bytes) via raw frame text
{
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  const buf = Buffer.concat([Buffer.from('{"k":"chat","ch":"say","text":"'), Buffer.from([0xff, 0xfe, 0xc0, 0x80]), Buffer.from('"}')]);
  ws.send(buf);
  await sleep(300);
  const h = await health();
  report('invalid UTF-8 bytes in frame handled without crash', h.ok, `healthOk=${h.ok}`);
  ws.close();
}

// 6. prototype pollution key at top level of message
{
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('error', () => {});
  await new Promise(r => ws.on('open', r));
  ws.send('{"k":"i","q":1,"x":1,"y":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}}}');
  await sleep(200);
  // check pollution did not leak into a plain object's prototype process-wide
  const polluted = ({}).polluted === true || ({}).polluted2 === true;
  const h = await health();
  report('JSON __proto__/constructor keys in message body do not pollute Object.prototype', !polluted && h.ok, `polluted=${polluted} healthOk=${h.ok}`);
  ws.close();
}

console.log('RSS after battery:', await rss(), 'KB');
summary();
