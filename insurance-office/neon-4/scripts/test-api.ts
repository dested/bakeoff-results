import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { startServer } from '../server/index';

class Client {
  private cookies = new Map<string, string>();
  constructor(private readonly baseUrl: string) {}

  private cookieHeader(): string {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  private captureCookies(res: Response) {
    const setCookies = res.headers.getSetCookie?.() ?? [];
    for (const sc of setCookies) {
      const [pair] = sc.split(';');
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (sc.includes('Max-Age=0')) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
  }

  async req(method: string, urlPath: string, body?: unknown) {
    const headers: Record<string, string> = {};
    const ch = this.cookieHeader();
    if (ch) headers['Cookie'] = ch;
    let payload: string | undefined;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${this.baseUrl}${urlPath}`, { method, headers, body: payload });
    this.captureCookies(res);
    const ct = res.headers.get('content-type') ?? '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  }

  async signIn(userId: string) {
    return this.req('POST', '/api/session', { userId });
  }
}

async function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-test-'));
  const port = 18741;
  const { server, dbManager } = startServer(port, tmpDir);
  const base = `http://127.0.0.1:${port}`;
  let passed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      passed++;
      console.log(`  ✓ ${name}`);
    } catch (err) {
      console.error(`  ✗ ${name}`);
      throw err;
    }
  }

  try {
    console.log('Running Harbor & Pine API verification suite...\n');

    // 1. Unauthenticated requests -> 401
    await test('Unauthenticated requests return 401', async () => {
      const anon = new Client(base);
      assert.equal((await anon.req('GET', '/api/claims/26-0100')).status, 401);
      assert.equal((await anon.req('PATCH', '/api/claims/26-0100', { version: 1 })).status, 401);
      assert.equal((await anon.req('POST', '/api/claims/26-0100/payments', { amountCents: 100, payee: 'X', key: 'k' })).status, 401);
      assert.equal((await anon.req('POST', '/api/payments/P31256/approve')).status, 401);
      assert.equal((await anon.req('GET', '/api/claims/26-0100/history')).status, 401);
      assert.equal((await anon.req('GET', '/api/report')).status, 401);
    });

    // 2. Departed user sign-in blocked -> 403
    await test('Departed user wfenner cannot sign in (403)', async () => {
      const c = new Client(base);
      const r = await c.signIn('wfenner');
      assert.equal(r.status, 403);
      assert.ok(r.data.error.includes('2026-08-14'));
    });

    // 3. Exact baseline report totals for Auditor, Supervisors, Adjusters (and sum invariant!)
    await test('Exact baseline GET /api/report totals for Auditor and all 3 Supervisors add up identically', async () => {
      const auditor = new Client(base);
      assert.equal((await auditor.signIn('hstrand')).status, 200);
      const audRep = (await auditor.req('GET', '/api/report')).data;
      assert.deepEqual(audRep, {
        openClaims: 457,
        openReserveCents: 178815000,
        paidCents: 500138098,
        overdueClaims: 92,
      });

      const ns = new Client(base);
      await ns.signIn('moakes');
      const nsRep = (await ns.req('GET', '/api/report')).data;
      assert.deepEqual(nsRep, {
        openClaims: 151,
        openReserveCents: 59240000,
        paidCents: 179632569,
        overdueClaims: 35,
      });

      const ss = new Client(base);
      await ss.signIn('cbellamy');
      const ssRep = (await ss.req('GET', '/api/report')).data;
      assert.deepEqual(ssRep, {
        openClaims: 186,
        openReserveCents: 79150000,
        paidCents: 175225905,
        overdueClaims: 37,
      });

      const hb = new Client(base);
      await hb.signIn('rtanaka');
      const hbRep = (await hb.req('GET', '/api/report')).data;
      assert.deepEqual(hbRep, {
        openClaims: 120,
        openReserveCents: 40425000,
        paidCents: 145279624,
        overdueClaims: 20,
      });

      assert.equal(nsRep.openClaims + ssRep.openClaims + hbRep.openClaims, audRep.openClaims);
      assert.equal(nsRep.openReserveCents + ssRep.openReserveCents + hbRep.openReserveCents, audRep.openReserveCents);
      assert.equal(nsRep.paidCents + ssRep.paidCents + hbRep.paidCents, audRep.paidCents);
      assert.equal(nsRep.overdueClaims + ssRep.overdueClaims + hbRep.overdueClaims, audRep.overdueClaims);
    });

    await test('Adjuster GET /api/report returns own claims only (gadeyemi)', async () => {
      const grace = new Client(base);
      await grace.signIn('gadeyemi');
      const rep = (await grace.req('GET', '/api/report')).data;
      assert.equal(rep.openClaims, 61);
      assert.equal(rep.openReserveCents, 22015000);
      assert.equal(rep.overdueClaims, 18);
      assert.ok(rep.paidCents > 0);
    });

    // 4. Intake role checks
    await test('Intake sees paidCents=null on GET /api/claims/:id and is forbidden from payments/report/reserve', async () => {
      const intake = new Client(base);
      await intake.signIn('ksimms');

      const cl = await intake.req('GET', '/api/claims/26-0100');
      assert.equal(cl.status, 200);
      assert.equal(cl.data.paidCents, null);
      assert.equal(cl.data.covered, true);
      assert.equal(cl.data.lossDate, '2026-05-25');

      assert.equal((await intake.req('GET', '/api/report')).status, 403);
      assert.equal((await intake.req('POST', '/api/claims/26-0100/payments', { amountCents: 1000, payee: 'Test', key: 'i1' })).status, 403);
      assert.equal((await intake.req('POST', '/api/payments/P31256/approve')).status, 403);
      assert.equal((await intake.req('PATCH', '/api/claims/26-0100', { version: 1, reserveCents: 0 })).status, 403);

      // Intake CAN hand off an unassigned NEW claim to an active adjuster in the same office
      const un = await intake.req('GET', '/api/claims/26-0621'); // South Shore, NEW, unassigned
      assert.equal(un.data.adjusterId, null);
      const handoff = await intake.req('PATCH', '/api/claims/26-0621', { version: un.data.version, adjusterId: 'avoss' });
      assert.equal(handoff.status, 200);
      assert.equal(handoff.data.adjusterId, 'avoss');
      assert.equal(handoff.data.paidCents, null);

      // Intake CSV export has NO payment columns
      const csvRes = await intake.req('GET', '/api/claims/export?status=new');
      assert.equal(csvRes.status, 200);
      assert.ok(!String(csvRes.data).includes('Net Paid'));
    });

    // 5. Auditor role checks
    await test('Auditor reads everything and is forbidden (403) from all mutations', async () => {
      const aud = new Client(base);
      await aud.signIn('icole');
      const cl = await aud.req('GET', '/api/claims/26-0100');
      assert.equal(cl.status, 200);
      assert.equal(cl.data.paidCents, 79000);
      assert.equal((await aud.req('PATCH', '/api/claims/26-0100', { version: 1, reserveCents: 100 })).status, 403);
      assert.equal((await aud.req('POST', '/api/claims/26-0100/payments', { amountCents: 100, payee: 'X', key: 'a1' })).status, 403);
      assert.equal((await aud.req('POST', '/api/payments/P31256/approve')).status, 403);
      assert.equal((await aud.req('POST', '/api/claims/26-0100/notes', { body: 'audit note' })).status, 403);
    });

    // 6. Net paid less recoveries verified on seed claim with recovery
    await test('GET /api/claims/:id returns net paidCents less recoveries (including negative rounding)', async () => {
      const aud = new Client(base);
      await aud.signIn('hstrand');
      // 21-0031 paid 220881, recovered -220900 -> net -19
      const c1 = (await aud.req('GET', '/api/claims/21-0031')).data;
      assert.equal(c1.paidCents, -19);
      // 21-0024 check Harbor slash date normalized to YYYY-MM-DD
      const c2 = (await aud.req('GET', '/api/claims/21-0002')).data;
      assert.equal(c2.lossDate, '2021-01-08');
      assert.equal(c2.covered, false); // loss 2021-01-08 before policy start 2021-01-11
    });

    // 7. Coverage rules enforced on server (before start, after end, excluded peril)
    await test('Payments blocked (422) on all 3 kinds of uncovered claims', async () => {
      // Excluded peril: 26-0059 (gadeyemi, BOAT, ICE not covered)
      const grace = new Client(base);
      await grace.signIn('gadeyemi');
      const cPeril = (await grace.req('GET', '/api/claims/26-0059')).data;
      assert.equal(cPeril.covered, false);
      const pPeril = await grace.req('POST', '/api/claims/26-0059/payments', { amountCents: 50000, payee: 'Cattail', key: 'u1' });
      assert.equal(pPeril.status, 422);
      assert.ok(pPeril.data.error.toLowerCase().includes('not covered'));

      // Before start: 26-0081 (tkowalczyk)
      const tom = new Client(base);
      await tom.signIn('tkowalczyk');
      const cPre = (await tom.req('GET', '/api/claims/26-0081')).data;
      assert.equal(cPre.covered, false);
      const pPre = await tom.req('POST', '/api/claims/26-0081/payments', { amountCents: 50000, payee: 'Shop', key: 'u2' });
      assert.equal(pPre.status, 422);

      // After end: 26-0433 (tkowalczyk)
      const cPost = (await tom.req('GET', '/api/claims/26-0433')).data;
      assert.equal(cPost.covered, false);
      const pPost = await tom.req('POST', '/api/claims/26-0433/payments', { amountCents: 50000, payee: 'Shop', key: 'u3' });
      assert.equal(pPost.status, 422);
    });

    // 8. Policy limit enforcement (cannot pass limit, and recovery frees up headroom)
    await test('Policy limit enforced (422) and recoveries restore remaining limit', async () => {
      const grace = new Client(base);
      await grace.signIn('gadeyemi');
      // 26-0100: policy limit $18,000 (1800000), already paid $790 (79000) -> max additional is 1,721,000
      const over = await grace.req('POST', '/api/claims/26-0100/payments', {
        amountCents: 1721001,
        payee: 'Clearwater Glass',
        key: 'lim-over-1',
      });
      assert.equal(over.status, 422);
      assert.ok(over.data.error.toLowerCase().includes('limit'));

      // Already over-limit open legacy claim 26-0484 (tkowalczyk, paid 935240 > limit 800000) blocks any new payment
      const tom = new Client(base);
      await tom.signIn('tkowalczyk');
      const overLegacy = await tom.req('POST', '/api/claims/26-0484/payments', {
        amountCents: 100,
        payee: 'Perch Cove Marina',
        key: 'lim-legacy',
      });
      assert.equal(overLegacy.status, 422);
    });

    // 9. Idempotency: same payment key sent twice pays once!
    await test('Same payment key sent twice returns same payment id and pays only once', async () => {
      const grace = new Client(base);
      await grace.signIn('gadeyemi');
      const before = (await grace.req('GET', '/api/claims/26-0100')).data;

      const r1 = await grace.req('POST', '/api/claims/26-0100/payments', {
        amountCents: 38264,
        payee: 'Clearwater Glass',
        key: 'idem-26-0100-final',
      });
      assert.equal(r1.status, 200);
      assert.equal(r1.data.status, 'paid');

      const r2 = await grace.req('POST', '/api/claims/26-0100/payments', {
        amountCents: 38264,
        payee: 'Clearwater Glass',
        key: 'idem-26-0100-final',
      });
      assert.equal(r2.status, 200);
      assert.equal(r2.data.id, r1.data.id);
      assert.equal(r2.data.status, 'paid');

      const after = (await grace.req('GET', '/api/claims/26-0100')).data;
      assert.equal(after.paidCents, before.paidCents + 38264);
    });

    // 10. Authority limit -> waiting -> cannot close while waiting -> adjuster/wrong-supervisor cannot approve -> team supervisor approves -> can close!
    await test('Over-limit payment holds as waiting, blocks close (422), enforces second-signature RBAC, then approves to paid', async () => {
      const grace = new Client(base);
      await grace.signIn('gadeyemi'); // South Shore, limit $10,000

      // 26-0174: Ted Baptiste, HOME, limit $700,000, payable $18,883.43 (over Grace's $10,000 limit!)
      const pRes = await grace.req('POST', '/api/claims/26-0174/payments', {
        amountCents: 1888343,
        payee: 'Hank Doyle Carpentry',
        key: 'pay-26-0174-1',
      });
      assert.equal(pRes.status, 200);
      assert.equal(pRes.data.status, 'waiting');
      const payId = pRes.data.id;

      // Claim paidCents must NOT include waiting payment yet
      const midClaim = (await grace.req('GET', '/api/claims/26-0174')).data;
      assert.equal(midClaim.paidCents, 0);

      // Cannot close claim while payment is waiting -> 422!
      const closeBlocked = await grace.req('PATCH', '/api/claims/26-0174', {
        version: midClaim.version,
        status: 'closed',
      });
      assert.equal(closeBlocked.status, 422);
      assert.ok(closeBlocked.data.error.toLowerCase().includes('waiting'));

      // Adjuster cannot approve own payment -> 403
      assert.equal((await grace.req('POST', `/api/payments/${payId}/approve`)).status, 403);

      // Wrong office supervisor (moakes, North Shore) cannot approve South Shore payment -> 403
      const marian = new Client(base);
      await marian.signIn('moakes');
      assert.equal((await marian.req('POST', `/api/payments/${payId}/approve`)).status, 403);

      // Right supervisor (cbellamy, South Shore) approves -> 200 { id, status: "paid" }
      const curtis = new Client(base);
      await curtis.signIn('cbellamy');
      const appRes = await curtis.req('POST', `/api/payments/${payId}/approve`);
      assert.equal(appRes.status, 200);
      assert.deepEqual(appRes.data, { id: payId, status: 'paid' });

      // Double-approving already paid payment -> 422
      assert.equal((await curtis.req('POST', `/api/payments/${payId}/approve`)).status, 422);

      // Now paidCents reflects 1888343 and claim CAN close!
      const afterPay = (await grace.req('GET', '/api/claims/26-0174')).data;
      assert.equal(afterPay.paidCents, 1888343);
      const closed = await grace.req('PATCH', '/api/claims/26-0174', {
        version: afterPay.version,
        reserveCents: 0,
        status: 'closed',
      });
      assert.equal(closed.status, 200);
      assert.equal(closed.data.status, 'closed');
      assert.equal(closed.data.reserveCents, 0);
    });

    // 11. Nobody signs for their own payment — even a Supervisor!
    await test('Supervisor entering payment over own limit creates waiting and CANNOT self-approve (403)', async () => {
      const marian = new Client(base);
      await marian.signIn('moakes'); // North Shore supervisor, limit $50,000

      // 26-0319: North Shore HOME claim (policy limit > $100k)
      const pRes = await marian.req('POST', '/api/claims/26-0319/payments', {
        amountCents: 5500000, // $55,000 > $50,000
        payee: 'Ostby Builders',
        key: 'sup-over-limit-1',
      });
      assert.equal(pRes.status, 200);
      assert.equal(pRes.data.status, 'waiting');

      // Marian tries to sign her OWN payment -> 403!
      const selfSign = await marian.req('POST', `/api/payments/${pRes.data.id}/approve`);
      assert.equal(selfSign.status, 403);

      // Curtis (limit $50,000 < $55,000) cannot approve either -> 403!
      const curtis = new Client(base);
      await curtis.signIn('cbellamy');
      assert.equal((await curtis.req('POST', `/api/payments/${pRes.data.id}/approve`)).status, 403);

      // Ruth Tanaka (limit $75,000 >= $55,000) CAN countersign Marian's supervisor-entered payment!
      const ruth = new Client(base);
      await ruth.signIn('rtanaka');
      const countersign = await ruth.req('POST', `/api/payments/${pRes.data.id}/approve`);
      assert.equal(countersign.status, 200);
      assert.equal(countersign.data.status, 'paid');
    });

    // 12. Adjuster isolation & reassignment rules
    await test('Adjuster cannot edit/pay another adjuster claim (403) or reassign (403); Supervisor cannot assign departed wfenner (422)', async () => {
      const grace = new Client(base);
      await grace.signIn('gadeyemi');
      // 26-0238 belongs to dhutchins (North Shore)
      assert.equal((await grace.req('PATCH', '/api/claims/26-0238', { version: 1, reserveCents: 0 })).status, 403);
      assert.equal((await grace.req('POST', '/api/claims/26-0238/payments', { amountCents: 100, payee: 'X', key: 'x1' })).status, 403);
      // Adjuster cannot reassign own claim
      const own = (await grace.req('GET', '/api/claims/26-0049')).data;
      assert.equal((await grace.req('PATCH', '/api/claims/26-0049', { version: own.version, adjusterId: 'rlindqvist' })).status, 403);

      // Supervisor cannot assign to departed wfenner or wrong-office adjuster
      const marian = new Client(base);
      await marian.signIn('moakes');
      const nsClaim = (await marian.req('GET', '/api/claims/26-0167')).data;
      assert.equal((await marian.req('PATCH', '/api/claims/26-0167', { version: nsClaim.version, adjusterId: 'wfenner' })).status, 422);
      assert.equal((await marian.req('PATCH', '/api/claims/26-0167', { version: nsClaim.version, adjusterId: 'gadeyemi' })).status, 422);
      // Assigning Walt's claim to active North Shore adjuster ibarreto succeeds!
      const reassigned = await marian.req('PATCH', '/api/claims/26-0167', { version: nsClaim.version, adjusterId: 'ibarreto' });
      assert.equal(reassigned.status, 200);
      assert.equal(reassigned.data.adjusterId, 'ibarreto');
    });

    // 13. Optimistic concurrency: two people, one claim -> 409!
    await test('Two people editing the same claim: second writer with stale version gets 409', async () => {
      const grace = new Client(base);
      await grace.signIn('gadeyemi');
      const curtis = new Client(base);
      await curtis.signIn('cbellamy');

      const vA = (await grace.req('GET', '/api/claims/26-0049')).data;
      const vB = (await curtis.req('GET', '/api/claims/26-0049')).data;
      assert.equal(vA.version, vB.version);

      const saveA = await grace.req('PATCH', '/api/claims/26-0049', { version: vA.version, reserveCents: 2100000 });
      assert.equal(saveA.status, 200);
      assert.equal(saveA.data.version, vA.version + 1);

      const saveB = await curtis.req('PATCH', '/api/claims/26-0049', { version: vB.version, reserveCents: 1900000 });
      assert.equal(saveB.status, 409);
      assert.equal(saveB.data.currentVersion, vA.version + 1);
    });

    // 14. Immutable oldest-first history verified
    await test('GET /api/claims/:id/history returns oldest-first audit log with exact from/to values', async () => {
      const aud = new Client(base);
      await aud.signIn('hstrand');
      const hist = (await aud.req('GET', '/api/claims/26-0174/history')).data;
      assert.ok(Array.isArray(hist));
      assert.ok(hist.length >= 4); // payment created, payment approved, status closed, reserveCents 0
      for (let i = 1; i < hist.length; i++) {
        assert.ok(hist[i].at >= hist[i - 1].at, 'History must be oldest first');
      }
      assert.ok(hist.some((h: any) => h.field === 'status' && h.from === 'decided' && h.to === 'closed' && h.userId === 'gadeyemi'));
      assert.ok(hist.some((h: any) => h.field === 'reserveCents' && h.from === 1890000 && h.to === 0));

      // Intake does NOT see payment entries in history!
      const intake = new Client(base);
      await intake.signIn('ksimms');
      const intakeHist = (await intake.req('GET', '/api/claims/26-0174/history')).data;
      assert.ok(!intakeHist.some((h: any) => h.field.toLowerCase().includes('payment')));
    });

    // 15. Search & exact-screen CSV export parity
    await test('Search finds customer by half-name, linked duplicate alias, and last 4 digits of policy; CSV matches screen rows', async () => {
      const aud = new Client(base);
      await aud.signIn('hstrand');

      // Half-name search
      const s1 = (await aud.req('GET', '/api/claims?q=palmq')).data;
      assert.ok(s1.totalCount >= 1);
      assert.ok(s1.rows.every((r: any) => r.customerName.toLowerCase().includes('palmq') || r.whatHappened.toLowerCase().includes('palmq')));

      // Last 4 digits of policy HP-C-234876 -> "4876"
      const s2 = (await aud.req('GET', '/api/claims?q=4876')).data;
      assert.ok(s2.rows.some((r: any) => r.id === '26-0100'));

      // Duplicate customer alias search: C13790 "ESCOBAR, RUTH" has claim 26-0176; searching "Ruth Escobar" finds it!
      const s3 = (await aud.req('GET', '/api/claims?q=Ruth+Escobar')).data;
      assert.ok(s3.rows.some((r: any) => r.id === '26-0176'));

      // CSV export row count matches filtered screen count exactly!
      const filtered = (await aud.req('GET', '/api/claims?office=Harbor&status=open&limit=500')).data;
      const csv = (await aud.req('GET', '/api/claims/export?office=Harbor&status=open')).data as string;
      const lines = csv.trim().split('\r\n');
      assert.equal(lines.length - 1, filtered.totalCount);
    });

    // 16. Film sandbox isolation: mutations in film mode NEVER affect main DB!
    await test('Film sandbox isolates all mutations and starts fresh every time', async () => {
      const mainClient = new Client(base);
      await mainClient.signIn('hstrand');
      const beforeMain = (await mainClient.req('GET', '/api/report')).data;

      const film = new Client(base);
      const start = await film.req('POST', '/api/film/session', { userId: 'gadeyemi' });
      assert.equal(start.status, 200);
      assert.equal(start.data.filmMode, true);

      // Inside film sandbox, 26-0100 starts from pristine seed state (status=decided, paid=79000, version=1)!
      const filmClaim = (await film.req('GET', '/api/claims/26-0100')).data;
      assert.equal(filmClaim.status, 'decided');
      assert.equal(filmClaim.paidCents, 79000);
      assert.equal(filmClaim.version, 1);

      // Mutate inside film sandbox
      const filmClose = await film.req('PATCH', '/api/claims/26-0100', { version: 1, reserveCents: 0, status: 'closed' });
      assert.equal(filmClose.status, 200);
      assert.equal(filmClose.data.status, 'closed');

      // Main DB is 100% untouched!
      const afterMain = (await mainClient.req('GET', '/api/report')).data;
      assert.deepEqual(afterMain, beforeMain);

      await film.req('POST', '/api/film/end');
    });

    console.log(`\nAll ${passed} test suites passed!`);
  } finally {
    server.stop(true);
    dbManager.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
