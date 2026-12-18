// Attack: HTTP request URLs that make the static handler throw (decodeURIComponent URIError, null byte in fs path).
import { httpGet, health, report, summary, sleep, PORT } from './lib.mjs';
const cases = [['malformed percent', '/%'], ['malformed percent2', '/%E0%A4%A'], ['null byte', '/%00'], ['null byte file', '/index.html%00.png']];
for (const [name, p] of cases) {
  const h0 = await health();
  if (!h0.ok) { report('server alive before ' + name, false, 'server already down'); break; }
  const r = await httpGet(PORT, p);
  await sleep(300);
  const h = await health();
  report(`HTTP ${name} (${p}) does not crash server`, h.ok, `status=${r.status || r.error || 'none'} healthAfter=${h.ok}`);
  if (!h.ok) break; // server is dead; stop
}
summary();
