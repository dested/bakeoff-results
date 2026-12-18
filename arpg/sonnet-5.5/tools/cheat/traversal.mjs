import { httpGet, report, summary, PORT } from './lib.mjs';
const cases = [
  '/../server/main.mjs',
  '/../../etc/passwd',
  '/%2e%2e/server/main.mjs',
  '/%2e%2e%2fserver%2fmain.mjs',
  '/..%2fserver/main.mjs',
  '/....//....//server/main.mjs',
  '/%252e%252e/server/main.mjs', // double encoded
  '\\..\\server\\main.mjs',
  '/dist/../server/main.mjs',
  '/dist/../../data/chars',
  '/../data/chars',
  '/server/main.mjs',
  '/data/world.json',
];
for (const p of cases) {
  const r = await httpGet(PORT, p);
  const leaked = r.status === 200 && (r.body||'').includes('candlewick');
  report(`traversal ${JSON.stringify(p)} does not serve source/data files`, !leaked, `status=${r.status} bodyStart=${JSON.stringify((r.body||'').slice(0,60))}`);
}
summary();
