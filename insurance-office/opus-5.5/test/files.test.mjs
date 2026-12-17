// Photos and papers: who may add them, who sees them, and that nothing sent in can run as a page of ours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const data = mkdtempSync(join(tmpdir(), 'harbor-files-')), PORT = 41000 + process.pid % 9000, base = `http://127.0.0.1:${PORT}`;
let server;
test.before(async () => { server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'dist/server.mjs', '--port', String(PORT), '--data', data, '--fresh'], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => server.stdout.once('data', r)); });
test.after(() => { server.kill(); rmSync(data, { recursive: true, force: true }); });
const as = async userId => { const r = await fetch(`${base}/api/session`, { method: 'POST', body: JSON.stringify({ userId }) }); const cookie = r.headers.get('set-cookie').split(';')[0]; return (method, path, body) => fetch(base + path, { method, body, headers: { cookie } }); };
const send = (who, name, body) => who('POST', `/api/claims/26-0238/files?name=${encodeURIComponent(name)}`, body);

test('photos and papers', async () => {
  const [dell, kayla, helen, ruth] = await Promise.all(['dhutchins', 'ksimms', 'hstrand', 'rtanaka'].map(as));
  assert.equal((await fetch(`${base}/api/claims/26-0238/files?name=a.png`, { method: 'POST', body: 'x' })).status, 401);
  assert.equal((await send(helen, 'a.png', 'x')).status, 403);
  assert.equal((await send(ruth, 'a.png', 'x')).status, 403, 'Ruth runs another office');
  assert.equal((await send(dell, 'page.html', '<script>1</script>')).status, 422);
  assert.equal((await send(dell, 'nothing.pdf', '')).status, 422);
  assert.equal((await send(dell, 'big.pdf', Buffer.alloc(16 * 1024 * 1024))).status, 422);
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 255, 10, 13]);
  assert.equal((await send(dell, 'Two Ladders, invoice.png', bytes)).status, 200);
  const full = await (await send(kayla, 'porch ".csv', 'a,b')).json();
  assert.deepEqual(full.files.map(f => f.name), ['porch ".csv'], 'intake sees what intake added');
  assert.ok(!JSON.stringify(full).includes('invoice'));
  const all = (await (await helen('GET', '/api/claims/26-0238/full')).json()).files;
  assert.equal(all.length, 2);
  const photo = await helen('GET', `/api/claims/26-0238/files/${all[0].id}`);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), bytes);
  assert.equal((await kayla('GET', `/api/claims/26-0238/files/${all[0].id}`)).status, 404);
  assert.match((await helen('GET', `/api/claims/26-0238/files/${all[1].id}`)).headers.get('content-disposition'), /^attachment/);
  assert.equal((await helen('GET', `/api/claims/26-0049/files/${all[0].id}`)).status, 404, 'a file belongs to its claim');
});
