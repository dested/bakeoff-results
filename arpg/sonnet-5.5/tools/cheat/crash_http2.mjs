import { httpGet, health, report, summary, sleep, PORT } from './lib.mjs';
for (const [name, p] of [['null byte', '/%00'], ['null byte file', '/index.html%00.png'], ['raw %zz', '/%zz']]) {
  const h0 = await health(); if (!h0.ok) { report('alive before ' + name, false, 'down'); break; }
  const r = await httpGet(PORT, p); await sleep(300); const h = await health();
  report(`HTTP ${name} (${p})`, h.ok, `status=${r.status || r.error || 'none'} healthAfter=${h.ok}`);
  if (!h.ok) break;
}
