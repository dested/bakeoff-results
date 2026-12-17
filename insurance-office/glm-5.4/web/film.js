// The film. At ?film=1 the portal plays a morning by itself: somebody signs in, takes three claims
// from the list to done, and a supervisor signs what went over an adjuster's limit. It starts from
// the same morning every time (the file is put back first), and nothing it does is kept.
import { S, api, sound } from './core.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const q = (sel, root = document) => root.querySelector(sel);
const T = () => performance.now();
const CLOSE = '.claim-head [data-do="close"], .steps [data-do="close"]';
let t0 = 0, cur = null, keys = null, fade = null, keyTimer = null;
const LOG = [];
const mark = name => LOG.push([+((T() - t0) / 1000).toFixed(1), name]);
let seed = 20261201;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

function overlay() {
  if (cur) return;
  cur = document.createElement('div'); cur.id = 'film-cursor';
  cur.innerHTML = '<i></i><svg viewBox="0 0 24 24"><path d="M4 2l15 11.2-7 .9 4.1 7.6-2.7 1.4-4.1-7.6L4 20.3z" fill="#fff" stroke="#152a2b" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  keys = document.createElement('div'); keys.id = 'film-keys';
  fade = document.createElement('div'); fade.id = 'film-fade';
  document.body.append(cur, keys, fade);
  cur.style.transform = 'translate(960px, 760px)';
}
function moveTo(el, ms = 520) {
  const r = el.getBoundingClientRect();
  const field = el.matches('input, textarea');
  const x = r.left + (field ? Math.min(r.width * 0.3, 110) : r.width / 2), y = r.top + r.height / 2;
  cur.style.transition = `transform ${ms}ms cubic-bezier(.3,.75,.25,1)`;
  cur.style.transform = `translate(${Math.round(x - 5)}px, ${Math.round(y - 2)}px)`;
  return sleep(ms);
}
// A click as a person makes it: the pointer travels, goes down, and the button answers.
async function click(el, ms = 520) {
  await moveTo(el, ms);
  cur.classList.add('down'); sound('click');
  const i = cur.querySelector('i'); i.classList.remove('go'); void i.offsetWidth; i.classList.add('go');
  await sleep(70);
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  el.click();
  await sleep(110);
  cur.classList.remove('down');
}
async function type(el, text, cps = 16) {
  el.focus();
  await sleep(80);
  let val = el.value;
  for (const ch of text) {
    val += ch; el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); sound('tick');
    await sleep(1000 / cps * (0.75 + rnd() * 0.5));
  }
}
const KEYNAME = { ArrowDown: '↓', ArrowUp: '↑', Enter: '⏎', Escape: 'Esc' };
function showKeys(text) {
  keys.textContent = text; keys.classList.add('show');
  clearTimeout(keyTimer); keyTimer = setTimeout(() => keys.classList.remove('show'), 1000);
}
function key(k, label) {
  const a = document.activeElement;
  const target = a && a !== document.body && a !== document.documentElement && a.matches ? a : document.body;
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  showKeys(label || KEYNAME[k] || k);
}
async function press(k, hold = 170, label) { key(k, label); await sleep(hold); }

async function wait(sel, ms = 6000) {
  const until = T() + ms;
  while (T() < until) {
    const el = q(sel);
    if (el && el.getClientRects().length) return el;
    await sleep(40);
  }
  throw new Error('Nothing came up for ' + sel);
}
// Open the payment form, fill it in, and send it.
async function pay(amount, payee) {
  await click(q('.claim-head [data-do="pay"]'));
  const amt = await wait('#f-amount'); await sleep(160);
  await click(amt, 340); await type(amt, amount, 7);
  const to = q('#f-payee'); await click(to, 280); await type(to, payee);
  await sleep(260); await click(await wait('#modal-bg [data-ok]'));
}
async function closeClaim() {
  await click(await wait(CLOSE));
  await sleep(280); await click(await wait('#modal-bg [data-ok]'));
  await wait('[data-status="decided"].done');
}

async function resetMorning() {
  try { await api('DELETE', '/api/session'); } catch {}
  try { await api('POST', '/api/demo/reset', {}); } catch {}
}

export async function playFilm() {
  document.body.classList.add('film');
  overlay();
  t0 = T(); window.filmLog = LOG;
  window.addEventListener('pagehide', () => { try { fetch('/api/demo/reset', { method: 'POST', keepalive: true }); } catch {} });
  try {
    await sleep(650); mark('start');
    await click(await wait('#signin [data-login="avoss"]'), 680);
    await wait('#main .page-head h1'); mark('morning'); await sleep(2000);

    // Claim one, new this week: start it, pay the marina, close it.
    await click(await wait('#main tr[data-go="/claims/26-0574"] a.btn'));
    await wait('.claim-head [data-do="start"]'); mark('A open'); await sleep(650);
    await click(q('.claim-head [data-do="start"]'));
    await wait('[data-status="open"].now'); await sleep(500);
    await pay('1200', 'Perch Cove Marina');
    await wait('.payline.paid'); mark('A paid'); await sleep(1100);
    await click(q('[data-status="decided"]')); await sleep(350);
    await closeClaim(); mark('A closed'); await sleep(1200);

    // Claim two, taken from the list with the keyboard. The boatyard's bill is over her own limit,
    // so it waits for a second signature.
    await press('Escape'); await wait('#l-scroll tr[data-i]'); mark('list'); await sleep(1100);
    const downs = Math.max(1, [...document.querySelectorAll('#l-scroll tr[data-i]')].findIndex(tr => tr.querySelector('.cell-main')?.textContent.trim().startsWith('26-0161')) + 1);
    for (let i = 1; i <= downs; i++) { key('ArrowDown', '↓'.repeat(i)); await sleep(190); }
    await sleep(260); await press('Enter', 170, '↓'.repeat(downs) + '  ⏎');
    await wait('.claim-head [data-do="pay"]'); mark('B open'); await sleep(700);
    await pay('2600', 'Orrin Harbor Boatyard');
    await wait('.payline.waiting'); mark('B waiting'); await sleep(1300);
    await click(q('[data-status="decided"]')); mark('B decided'); await sleep(650);

    // Claim three, found from half a name: a note for the file, then decided and closed.
    await press('Escape'); await wait('#l-scroll tr[data-i]'); await sleep(550);
    await click(q('#g-search'), 480);
    await type(q('#g-search'), 'atwater', 13);
    await sleep(340); await press('ArrowDown', 220, 'atwater  ↓'); await press('Enter', 170, '⏎');
    await wait('#note-box'); mark('C open'); await sleep(750);
    await click(q('#note-box'), 480);
    await type(q('#note-box'), 'Quote matches the estimate. Ready to settle.', 18);
    await sleep(220); await click(q('[data-do="add-note"]'));
    await wait('.timeline .tl.note'); mark('C note'); await sleep(650);
    await click(q('[data-status="decided"]')); await sleep(350);
    await closeClaim(); mark('C closed'); await sleep(1300);

    // The supervisor: what went over an adjuster's limit goes out only with a second signature.
    await click(q('#signout')); await wait('#signin [data-login="cbellamy"]'); mark('sign out'); await sleep(350);
    await click(q('#signin [data-login="cbellamy"]'), 480);
    await wait('#main .page-head h1'); mark('supervisor morning'); await sleep(2100);
    await click(q('[data-nav="waiting"]')); await wait('tr[data-claim="26-0161"]'); mark('to sign'); await sleep(900);
    await click(q('tr[data-claim="26-0161"] td a[href="#/claims/26-0161"]'));
    await wait('[data-pay="sign"]'); mark('B claim'); await sleep(800);
    await click(q('[data-pay="sign"]'));
    await wait('.payline.paid'); mark('B signed'); await sleep(1200);
    await closeClaim(); mark('B closed'); await sleep(1500);
    await click(q('[data-nav="numbers"]')); mark('numbers');
    await sleep(7000);
    mark('end');
  } catch (e) {
    window.filmError = String(e && e.stack || e.message || e);
    await sleep(2500);
  }
  fade.classList.add('on'); await sleep(900);
  await resetMorning();
  location.reload();
}
