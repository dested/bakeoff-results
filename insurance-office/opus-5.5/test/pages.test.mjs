// The pages in a real browser. Skipped where Playwright's Chromium is not installed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const cache = join(homedir(), '.cache/ms-playwright');
const exe = (existsSync(cache) ? readdirSync(cache) : []).filter(d => /^chromium-\d+$/.test(d)).sort().reverse().flatMap(d => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map(x => join(cache, d, x))).find(existsSync);
let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { /* not installed */ }
const skip = !exe || !chromium ? 'no browser here' : false;

const PORT = 20000 + process.pid % 20000, base = `http://127.0.0.1:${PORT}`, data = mkdtempSync(join(tmpdir(), 'harbor-pages-'));
let server, browser;
test.before(async () => {
  if (skip) return;
  server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'dist/server.mjs', '--port', String(PORT), '--data', data, '--fresh'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => server.stdout.once('data', r));
  browser = await chromium.launch({ executablePath: exe });
});
test.after(async () => { await browser?.close(); server?.kill(); rmSync(data, { recursive: true, force: true }); });
async function as(user, path) {
  const c = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true }), p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await c.request.post(`${base}/api/session`, { data: { userId: user } });
  await p.goto(base + path);
  return { c, p, errors };
}
const cents = s => Math.round(+s.replace(/[$,\s]/g, '').replace('−', '-') * 100);
const foot = p => p.locator('.gfoot').innerText();

for (const user of ['cbellamy', 'hstrand']) test(`every number opens rows that add up to it: ${user}`, { skip }, async () => {
  const { c, p, errors } = await as(user, '/numbers');
  await p.locator('.same:not(.late)').waitFor();
  const numbers = await p.$$eval('.tiles a, .bars a.go, .months a.mcol, .months-say a, .ratio a.go, .yearly tbody tr:not(:nth-child(4)) a.go', as => as.map(a => ({
    href: a.getAttribute('href'),     said: a.closest('.tiles') ? a.querySelector('b').innerText : a.matches('.mcol') ? a.getAttribute('aria-label').split(': ')[1] : a.innerText,
  })));
  assert.ok(numbers.length > 40, `${numbers.length} numbers`);
  const read = async href => {
    await p.evaluate(h => { history.pushState(null, '', h); dispatchEvent(new PopStateEvent('popstate')); }, href);
    await p.waitForFunction(h => location.pathname + location.search === h && document.querySelector('.gfoot'), href);
    await p.waitForTimeout(60);
    return foot(p);
  };
  const short = n => { const d = n / 100; return Math.abs(d) >= 1e6 ? `$${(d / 1e6).toFixed(1)}M` : Math.abs(d) >= 1e4 ? `$${Math.round(d / 1e3)}K` : null; };
  for (const n of numbers) {
    const f = await read(n.href), count = +f.match(/([\d,]+) (?:claims?|payments?|polic)/)[1].replace(/,/g, ''), sums = [...f.matchAll(/−?\$[\d,]+\.\d\d/g)].map(m => cents(m[0]));
    if (/^[\d,]+$/.test(n.said)) assert.equal(count, +n.said.replace(/,/g, ''), `${n.said} opens ${count} rows at ${n.href}`);
    else if (/[KM]$/.test(n.said)) { const both = sums.length === 2 && n.href.startsWith('/claims') ? [...sums, sums[0] + sums[1]] : sums; assert.ok(both.some(s => short(s) === n.said), `${n.said} opens ${sums} at ${n.href}`); }
    else assert.ok([...sums, ...(sums.length === 2 ? [sums[0] + sums[1]] : [])].includes(cents(n.said)) || cents(n.said) === 0 && !count, `${n.said} opens ${sums} at ${n.href}`);
  }
  assert.deepEqual(errors, []);
  await c.close();
});

test('an export is what is on the screen: same rows, same order, same columns', { skip }, async () => {
  const { c, p } = await as('gadeyemi', '/claims');
  await p.locator('.gbody .grow').first().waitFor();
  await p.keyboard.press('t'); await p.keyboard.type('roof'); await p.keyboard.press('Enter');
  await p.locator('.ghead button', { hasText: 'Set aside' }).click();
  await p.waitForTimeout(80);
  const [d] = await Promise.all([p.waitForEvent('download'), p.keyboard.press('e')]);
  const lines = readFileSync(await d.path(), 'utf8').replace(/^\ufeff/, '').trim().split('\r\n');
  const heads = await p.$$eval('.ghead button', b => b.map(x => x.innerText.trim())), ids = await p.$$eval('.gbody .grow', r => r.sort((a, b) => a.getAttribute('aria-rowindex') - b.getAttribute('aria-rowindex')).map(x => x.dataset.id));
  assert.deepEqual(lines[0].split(','), heads);
  assert.equal(lines.length - 1, +(await foot(p)).match(/(\d+) claims?/)[1]);
  assert.deepEqual(lines.slice(1, ids.length + 1).map(l => l.split(',')[0]), ids);
  await c.close();
});

test('money typed fast is the money that is saved', { skip }, async () => {
  const { c, p } = await as('gadeyemi', '/claims/26-0406');
  await p.locator('.money').waitFor();
  for (const [typed, want] of [['12345.67', 1234567], ['8000', 800000], ['7,250', 725000]]) {
    await p.keyboard.press('r'); await p.locator('.work input').waitFor();
    await p.keyboard.type(typed); await p.keyboard.press('Enter');
    await p.locator('.work').waitFor({ state: 'detached' });
    assert.equal((await (await c.request.get(`${base}/api/claims/26-0406`)).json()).reserveCents, want);
  }
  await c.close();
});

test('two people, one claim: the second one is told, and chooses', { skip }, async () => {
  const a = await as('gadeyemi', '/claims/26-0525'.replace('0525', '0515')), b = await as('cbellamy', '/claims/26-0515');
  for (const x of [a, b]) await x.p.locator('.money').waitFor();
  await a.p.keyboard.press('r'); await a.p.locator('.work input').waitFor(); await a.p.keyboard.type('5000');
  await b.p.keyboard.press('r'); await b.p.locator('.work input').waitFor(); await b.p.keyboard.type('6500'); await b.p.keyboard.press('Enter');
  await b.p.locator('.work').waitFor({ state: 'detached' });
  await a.p.keyboard.press('Enter');
  await a.p.getByText('Curtis changed this first').waitFor();
  const now = async () => (await (await a.c.request.get(`${base}/api/claims/26-0515`)).json()).reserveCents;
  assert.equal(await now(), 650000);
  await a.p.getByRole('button', { name: 'Use mine' }).click();
  await a.p.locator('.work').waitFor({ state: 'detached' });
  assert.equal(await now(), 500000);
  await a.c.close(); await b.c.close();
});

test('a whole claim by keyboard alone, from the call to the second signature', { skip }, async () => {
  const i = await as('ksimms', '/'); let { p } = i;
  await p.locator('.calling').waitFor();
  await p.keyboard.press('o'); await p.locator('.search-box.big input').waitFor(); await p.keyboard.type('cheung jud'); await p.locator('.hit').first().waitFor(); await p.keyboard.press('Enter');
  await p.locator('.policy').first().waitFor();
  if (!await p.locator('.policy.on').count()) await p.locator('.policy:not(.ended)').first().press('Enter');
  await p.locator('.new-form textarea').first().focus();
  await p.keyboard.type('3 boats and 1 dock, all of it under 2 ft of water.');
  await p.locator('.new-form .chip').first().press('Space');
  await p.locator('.new-form .chip', { hasText: 'Yesterday' }).press('Space');
  await p.locator('.adjuster').first().press('Space');
  await p.keyboard.press('Control+Enter');
  await p.locator('.made').waitFor();
  const id = (await p.locator('.made b').innerText()).match(/26-\d{4}/)[0];
  const made = await (await i.c.request.get(`${base}/api/claims/${id}`)).json();
  assert.equal(made.status, 'new'); assert.ok(made.adjusterId); assert.equal(made.paidCents, null);
  await i.c.close();

  const a = await as(made.adjusterId, `/claims/${id}`); p = a.p;
  await p.locator('.money').waitFor();
  assert.match(await p.locator('.what').innerText(), /3 boats and 1 dock/);
  await p.keyboard.press('n'); await p.keyboard.type('Spoke to the customer.'); await p.waitForTimeout(60); await p.keyboard.press('Control+Enter'); await p.locator('.time-note', { hasText: 'Spoke to the customer.' }).waitFor();
  const limit = JSON.parse(readFileSync('seed/people.json')).find(x => x.login === made.adjusterId).pays_up_to_usd;
  await p.keyboard.press('m'); await p.locator('.work input').first().waitFor(); await p.keyboard.type(String(limit + 4000)); await p.keyboard.press('Enter'); await p.locator('.work').waitFor({ state: 'detached' });
  await p.keyboard.press('d'); await p.locator('.yesno').waitFor(); await p.keyboard.press('Enter'); await p.locator('.work').waitFor({ state: 'detached' });
  await p.keyboard.press('p'); await p.locator('.work input[name=payee]').waitFor(); await p.keyboard.press('Enter'); await p.locator('.work').waitFor({ state: 'detached' });
  assert.match(await p.locator('.next h2').innerText(), /to sign/);
  await p.keyboard.press('c'); await p.locator('.work').waitFor();
  assert.ok(await p.locator('.work .btn-main').isDisabled(), 'closing has to wait for the signature');
  await a.c.close();

  const boss = JSON.parse(readFileSync('seed/people.json')).find(x => x.role === 'SUPERVISOR' && x.team === JSON.parse(readFileSync('seed/people.json')).find(y => y.login === made.adjusterId).team).login;
  const s = await as(boss, `/claims/${id}`); p = s.p;
  await p.locator('.pay-acts').waitFor(); await p.keyboard.press('s'); await p.locator('.next h2', { hasText: 'Close it' }).waitFor();
  await p.keyboard.press('c'); await p.locator('.work').waitFor(); await p.keyboard.press('Enter'); await p.locator('.next-done').waitFor();
  assert.equal((await (await s.c.request.get(`${base}/api/claims/${id}`)).json()).status, 'closed');
  await s.c.close();
});

test('keys go where somebody is looking', { skip }, async () => {
  // Enter belongs to the button that has the focus
  const c = await browser.newContext(), p = await c.newPage();
  await p.goto(base); await p.locator('[data-user=gadeyemi]').focus(); await p.keyboard.press('Enter');
  await p.getByText('Grace.').first().waitFor();
  await c.close();
  const a = await as('gadeyemi', '/claims'); let q = a.p;
  await q.locator('.gbody .grow').first().waitFor();
  await q.getByRole('tab', { name: 'Overdue' }).focus(); await q.keyboard.press('Enter'); await q.waitForTimeout(80);
  assert.match(q.url(), /overdue=yes/);
  await q.keyboard.press('j'); await q.keyboard.press('Enter'); await q.locator('.claim-main').waitFor();
  assert.match(q.url(), /claims\/26-/, 'and after moving on with J, Enter opens the row again');
  // G and then a letter goes somewhere, and never does what that letter does here
  await q.goto(`${base}/claims/26-0406`); await q.locator('.money').waitFor();
  await q.keyboard.press('g'); await q.keyboard.press('r'); await q.waitForTimeout(80);
  assert.equal(await q.locator('.work').count(), 0);
  // "We do not pay" with the focus on it is not "We pay"
  await q.keyboard.press('d'); await q.locator('.yesno').waitFor(); await q.keyboard.press('n');
  assert.match(await q.locator('.work .btn-main').innerText(), /We do not pay/);
  await q.locator('.work textarea').fill('Key was in the car.'); await q.keyboard.press('Control+Enter'); await q.locator('.work').waitFor({ state: 'detached' });
  assert.equal((await (await a.c.request.get(`${base}/api/claims/26-0406/full`)).json()).claim.decision, 'deny');
  await a.c.close();
});

test('somebody filling in a form is never thrown out of it by a letter', { skip }, async () => {
  const { c, p } = await as('gadeyemi', '/claims/26-0174');
  await p.locator('.money').waitFor();
  await p.keyboard.press('p'); await p.locator('.work input[name=payee]').waitFor(); await p.keyboard.type('250');
  await p.keyboard.press('Tab'); await p.keyboard.type('Denise Nor'); // the next field is the payee
  assert.equal(await p.locator('.work input[name=payee]').inputValue(), 'Denise Nor');
  await p.locator('.work input[type=checkbox]').first().focus(); await p.keyboard.type('dnpcj'); // and letters on a tick do nothing
  assert.equal(await p.locator('.work h2').innerText(), 'Pay');
  assert.equal(await p.locator('.work input[name=amount]').inputValue(), '250.00');
  await c.close();
});

test('a key held down signs one payment, not all of them', { skip }, async () => {
  const { c, p } = await as('cbellamy', '/');
  await p.locator('.sign li').first().waitFor();
  const n = await p.locator('.sign li').count();
  for (let i = 0; i < 12; i++) { await p.keyboard.down('s'); await p.waitForTimeout(60); }
  await p.keyboard.up('s'); await p.waitForTimeout(300);
  assert.equal(await p.locator('.sign li').count(), n - 1);
  await c.close();
});

test('S struck twice signs one payment, and Z takes it back', { skip }, async () => {
  const { c, p } = await as('rtanaka', '/');
  await p.locator('.sign li').first().waitFor();
  const n = await p.locator('.sign li').count(), paid = async () => (await (await c.request.get(`${base}/api/report`)).json()).paidCents, before = await paid();
  await p.keyboard.press('s'); await p.waitForTimeout(120); await p.keyboard.press('s'); await p.waitForTimeout(400);
  assert.equal(await p.locator('.sign li').count(), n - 1);
  await p.keyboard.press('z'); await p.waitForTimeout(500);
  assert.equal(await p.locator('.sign li').count(), n); assert.equal(await paid(), before);
  await c.close();
});

test('the address of the caller before does not stay on the next one', { skip }, async () => {
  const { c, p } = await as('pdubois', '/new');
  const take = async q => { await p.locator('.search-box.big input').fill(q); await p.locator('.hit', { hasText: new RegExp(q.split(' ')[0], 'i') }).first().waitFor(); await p.waitForTimeout(60); await p.keyboard.press('Enter'); await p.locator('.policy').first().waitFor(); };
  await take('halvorsen curtis'); await p.locator('.policy', { hasText: 'house' }).or(p.locator('.policy', { hasText: 'built' })).first().click();
  await p.waitForFunction(t => [...document.querySelectorAll('.two input')].at(-1).value.includes(t), 'Ridge Rd', { timeout: 3000 });
  await p.locator('.new-who header .link').click(); await take('bernice forsythe'); await p.locator('.policy').first().click();
  await p.waitForFunction(t => [...document.querySelectorAll('.two input')].at(-1).value.includes(t), 'Cedar St', { timeout: 3000 });
  await c.close();
});

test('Enter before the answer is there waits for it, and never takes somebody of the search before', { skip }, async () => {
  const { c, p } = await as('pdubois', '/new'), box = p.locator('.search-box.big input');
  await p.route('**/api/search*', async r => { await new Promise(x => setTimeout(x, 500)); await r.continue(); });
  await box.fill('halvorsen curtis'); await p.keyboard.press('Enter'); await p.locator('.new-who h2').first().waitFor(); assert.match(await p.locator('.new-who h2').first().innerText(), /Curtis Halvorsen/);
  await p.locator('.new-who header .link').click(); await box.fill('eileen jessup'); await p.keyboard.press('Enter'); await p.locator('.new-who h2').first().waitFor(); assert.match(await p.locator('.new-who h2').first().innerText(), /Eileen Jessup/);
  await c.close();
});

test('nothing asked for one person reaches the next one at the same desk', { skip }, async () => {
  const { c, p, errors } = await as('gadeyemi', '/'), bad = []; p.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/api/boot')) bad.push(`${r.status()} ${r.url()}`); });
  await p.route('**/api/pulse*', async r => { await new Promise(x => setTimeout(x, 700)); await r.continue(); });
  for (const who of ['ksimms', 'cbellamy', 'dorr']) {
    const sent = p.waitForRequest('**/api/pulse*', { timeout: 9000 }); await sent;
    await p.locator('button.me').click(); await p.locator('.menu-item', { hasText: 'Sign out' }).click(); await p.locator(`[data-user=${who}]`).click(); await p.locator('h1', { hasText: 'Good' }).waitFor(); await p.waitForTimeout(900);
    assert.equal((await (await c.request.get(`${base}/api/session`)).json()).userId, who); assert.ok(await p.locator('h1', { hasText: 'Good' }).count());
  }
  assert.deepEqual(bad, []); assert.deepEqual(errors, []); await c.close();
});

test('the mark stays on its payment when somebody takes one away above it', { skip }, async () => {
  const { c, p } = await as('moakes', '/'), b = await as('dhutchins', '/claims/26-0238');
  await p.locator('.sign li').first().waitFor(); await p.keyboard.press('j'); await p.waitForTimeout(80);
  const marked = () => p.locator('.sign li.at').innerText(), was = (await marked()).split('\n').slice(0, 2).join();
  const held = (await (await b.c.request.get(`${base}/api/claims/26-0238/full`)).json()).payments.find(x => x.status === 'waiting');
  await b.c.request.post(`${base}/api/payments/${held.id}/stop`, { data: { why: 'wrong amount' } });
  const n = await p.locator('.sign li').count(); await p.waitForFunction(k => document.querySelectorAll('.sign li').length === k, n - 1, { timeout: 9000 });
  assert.equal((await marked()).split('\n').slice(0, 2).join(), was);
  await c.close(); await b.c.close();
});

test('in a list too: the mark and the picked rows stay what they are when rows come and go', { skip }, async () => {
  const { c, p } = await as('gadeyemi', '/claims?adjuster=gadeyemi&status=new,open,decided&sort=-step'), at = () => p.locator('.gbody .at').getAttribute('data-id'), picked = () => p.$$eval('.gbody .picked', r => r.map(x => x.dataset.id).sort());
  await p.locator('.gbody .grow').first().waitFor(); for (const k of ['j', 'j', 'j']) await p.keyboard.press(k); await p.waitForTimeout(60);
  const order = await p.$$eval('.gbody .grow', r => r.sort((a, b) => a.getAttribute('aria-rowindex') - b.getAttribute('aria-rowindex')).map(x => x.dataset.id)), me = await at(); assert.equal(me, order[3]);
  await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press('Shift+ArrowDown');
  // a customer of the last claim on the screen calls: that claim goes to the top, above all of this
  await (await as('ksimms', '/')).c.request.post(`${base}/api/claims/${order[20]}/notes`, { data: { text: 'They called.', waiting: true } });
  await p.waitForFunction(id => document.querySelector('.gbody .grow[aria-rowindex="1"]')?.dataset.id === id, order[20], { timeout: 9000 });
  await p.keyboard.press('Shift+ArrowDown'); await p.waitForTimeout(60);
  assert.deepEqual(await picked(), order.slice(3, 7).sort()); assert.equal(await at(), order[6]);
  await c.close();
});

test('a call is still there after looking something up, and a payee nobody has ever paid is questioned', { skip }, async () => {
  const { c, p } = await as('dorr', '/new');
  await p.locator('.search-box.big input').fill('jessup boat'); await p.locator('.hit').first().waitFor(); assert.match(await p.locator('.hit').first().innerText(), /HP-B-/); await p.waitForTimeout(120); await p.keyboard.press('Enter');
  await p.locator('.new-form textarea').first().fill('Mooring line broke, boat is on the rocks.'); await p.locator('.chip', { hasText: 'Wind' }).click();
  await p.keyboard.press('Escape'); await p.locator('nav a', { hasText: 'Customers' }).click(); await p.locator('.gbody .grow').first().waitFor(); await p.locator('nav a', { hasText: 'Open a claim' }).click();
  assert.equal(await p.locator('.new-form textarea').first().inputValue(), 'Mooring line broke, boat is on the rocks.');
  // opened from another customer's page: the words come along, the customer and the policy are the page's
  await p.evaluate(() => { history.pushState(null, '', '/customers/C16112?policy=HP-H-351115'); dispatchEvent(new PopStateEvent('popstate')); }); await p.locator('.customer h1').waitFor(); await p.keyboard.press('o'); await p.locator('.policy.on').waitFor();
  assert.match(await p.locator('.policy.on').innerText(), /HP-H-351115/); assert.equal(await p.locator('.new-form textarea').first().inputValue(), 'Mooring line broke, boat is on the rocks.');
  // and an address that names somebody else shows that one, also with the form already open
  await p.evaluate(() => { history.pushState(null, '', '/new?customer=C10072'); dispatchEvent(new PopStateEvent('popstate')); }); await p.getByText('C10072').first().waitFor();
  assert.equal(await p.locator('.new-form textarea').first().inputValue(), 'Mooring line broke, boat is on the rocks.'); assert.equal(await p.getByText('C16112').count(), 0);
  await c.close();
  const g = await as('gadeyemi', '/claims/26-0110'); await g.p.locator('.money').waitFor(); await g.p.keyboard.press('p'); await g.p.locator('.work input[name=payee]').fill('coun'); await g.p.waitForTimeout(250);
  assert.ok(await g.p.locator('.work .btn-main').isDisabled()); assert.match(await g.p.locator('.work').innerText(), /Nobody here has ever paid/);
  await g.c.close();
});

test('the arrows in "Kind of loss" leave the adjuster alone, and a number still picks one', { skip }, async () => {
  const { c, p } = await as('ksimms', '/new?customer=C16112&policy=HP-B-565923'), who = () => p.locator('.adjusters [aria-checked=true]').allInnerTexts();
  await p.locator('.policy.on').waitFor(); await p.locator('.new-form textarea').first().fill('Adrift.'); await p.locator('.chip', { hasText: 'Wind' }).click(); await p.locator('.adjusters button').first().waitFor();
  const was = await who(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(60); assert.deepEqual(await who(), was);
  await p.locator('.chip', { hasText: 'Theft' }).click(); await p.keyboard.press('2'); await p.waitForTimeout(60); assert.equal(await p.locator('.adjusters button').nth(1).getAttribute('aria-checked'), 'true');
  await c.close();
});

test('a new payee that was taken back can be paid again', { skip }, async () => {
  const { c, p, errors } = await as('gadeyemi', '/claims/26-0425'), tick = p.locator('.work label', { hasText: 'Nobody here has ever paid' }).locator('input');
  const fill = async () => { await p.locator('.money').waitFor(); await p.keyboard.press('p'); await p.locator('.work input[name=payee]').fill('Quillfeather Tarps'); await tick.waitFor({ timeout: 4000 }); await tick.check(); };
  await fill(); await p.locator('.work .btn-main').click(); await p.locator('.toast', { hasText: 'Quillfeather' }).waitFor();
  await p.keyboard.press('z'); await p.locator('.toast', { hasText: 'Taken back' }).waitFor();
  await fill(); assert.ok(await p.locator('.work .btn-main').isEnabled()); await p.waitForTimeout(1300); await p.locator('.work .btn-main').click(); await p.locator('.work').waitFor({ state: 'detached', timeout: 4000 });
  assert.deepEqual(errors, []); await c.close();
});

test('S struck twice on the list of payments signs one', { skip }, async () => {
  const { c, p } = await as('cbellamy', '/payments?status=waiting');
  await p.locator('.gbody .grow').first().waitFor(); const n = await p.locator('.gbody .grow').count();
  await p.keyboard.press('s'); await p.keyboard.press('s'); await p.waitForTimeout(900);
  assert.equal(await p.locator('.gbody .grow').count(), n - 1); await c.close();
});

test('every payment has a page that says who entered it and who signed', { skip }, async () => {
  const { c, p, errors } = await as('hstrand', '/payments/P30472');
  await p.locator('.trail').waitFor();
  assert.match(await p.locator('.payment').innerText(), /Entered[\s\S]*Signed[\s\S]*Is it in order/);
  await p.goto(`${base}/payments/P30440`); await p.locator('.trail').waitFor(); assert.match(await p.locator('.payment').innerText(), /not in the file/);
  await p.goto(`${base}/payments?status=paid,waiting,void&q=${encodeURIComponent('$25,405.07')}`); await p.locator('.gbody .grow').first().waitFor(); assert.equal(await p.locator('.gbody .grow').count(), 1);
  assert.deepEqual(errors, []);
  await c.close();
});

test('a tab left open as somebody else notices, and sends nothing', { skip }, async () => {
  const { c, p } = await as('gadeyemi', '/claims/26-0406');
  await p.locator('.money').waitFor();
  const other = await c.newPage(); await c.request.post(`${base}/api/session`, { data: { userId: 'cbellamy' } }); await other.close();
  await p.keyboard.press('n'); await p.keyboard.type('Mine.'); await p.keyboard.press('Control+Enter');
  await p.getByText('Curtis.').first().waitFor();
  assert.ok(!(await (await c.request.get(`${base}/api/claims/26-0406/full`)).json()).notes.some(n => n.text === 'Mine.'));
  await c.close();
});

test('two corrections of one customer are both kept', { skip }, async () => {
  const a = await as('ksimms', '/customers/C10006'), b = await as('dorr', '/customers/C10006');
  for (const x of [a, b]) { await x.p.locator('.customer h1').waitFor(); await x.p.keyboard.press('w'); await x.p.locator('.edit input').first().waitFor(); }
  await b.p.locator('.edit input').nth(0).fill('555 111 2222'); await b.p.keyboard.press('Enter'); await b.p.locator('.edit').waitFor({ state: 'detached' });
  await a.p.locator('.edit input').nth(1).fill('new@post.example');
  await a.p.getByText('Keep theirs and put mine on top').click({ timeout: 9000 });
  await a.p.locator('.edit .btn-main').click(); await a.p.locator('.edit').waitFor({ state: 'detached' });
  const now = (await (await a.c.request.get(`${base}/api/customers/C10006`)).json()).customer;
  assert.equal(now.phone, '(555) 111-2222'); assert.equal(now.email, 'new@post.example');
  await a.c.close(); await b.c.close();
});

test('the film plays to its end, on its own data', { skip, timeout: 90000 }, async () => {
  const a = await as('hstrand', '/'), said = [];
  const before = await (await a.c.request.get(`${base}/api/report`)).json(), p = await a.c.newPage();
  p.on('console', m => { if (/film/i.test(m.text())) said.push(m.text()); }); p.on('pageerror', e => said.push(String(e)));
  p.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/api/boot')) said.push(`${r.status()} ${r.url()}`); });
  await p.goto(`${base}/?film=1`);
  await p.waitForTimeout(59000);
  assert.deepEqual(said, []);
  assert.match(await p.locator('.gfoot').innerText(), /184 claims[\s\S]*\$760,727\.70/, 'Grace closed two of the 186, and what went out came off the money set aside');
  assert.equal(new URL(p.url()).search, '?film=1');
  assert.deepEqual(await (await a.c.request.get(`${base}/api/report`)).json(), before, 'nothing of it is in the real one');
  assert.equal((await (await a.c.request.get(`${base}/api/session`)).json()).userId, 'hstrand', 'and whoever was signed in still is');
  await a.c.close();
});
