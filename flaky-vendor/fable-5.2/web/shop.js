// Pinwheel shop page. Plain ES module, no dependencies.
//
// The one rule this page lives by: an order is identified by a `key` made when a checkout
// starts. Every press of Pay sends that same key, so pressing again can never buy twice.

const BASE = (location.pathname.match(/^\/w\/[^/]+/) || [''])[0];
const PERSIST = BASE === ''; // a /w/<sid> world keeps nothing
const STORE_KEY = 'pinwheel.orders.v1';
const AUTOPILOT = new URLSearchParams(location.search).get('autopilot') === '1';
const POLL_MS = 700;
const RETRY_MS = 1500;
const UNREACHABLE = "We couldn't reach the shop. Nothing was taken. Press again — it's safe.";
const CATCH_UP = "Can't reach the shop right now — this page will catch up by itself.";
const PRESS_OFTEN = 'Press as often as you like — you can only pay once.';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (cents) => '$' + (cents / 100).toFixed(2);
const dollars = (cents) => (cents % 100 === 0 ? '$' + cents / 100 : money(cents));
const terminal = (s) => s === 'paid' || s === 'failed';
const sheetMode = () => window.matchMedia('(max-width: 1079.98px)').matches;
const uuid = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

/* ------------------------------------------------------------------ kites */

const bow = (x, y, cls) => `<path class="${cls}" d="M${x} ${y}l-10-6v12zM${x} ${y}l10-6v12z"/>`;

function pinBlades(R, tones) {
  let s = '';
  for (let i = 0; i < 4; i++) {
    const [back, front] = tones[i % tones.length];
    s += `<g transform="rotate(${i * 90})"><path class="${back}" d="M0 0L${R} ${-R}H0z"/>` +
      `<path class="${front}" d="M0 0V${-R}Q${(-R * 0.5).toFixed(1)} ${(-R * 0.9).toFixed(1)} ${-R / 2} ${-R / 2}z"/></g>`;
  }
  return s;
}

const DRAW = {
  diamond: () => `
    <path class="k-string" d="M100 86C88 150 20 220-170 330"/>
    <g class="k-tail" style="transform-origin:100px 152px">
      <path class="k-string" d="M100 152q13 12 3 24"/>${bow(105, 164, 'f-sky')}
      <g class="k-tail" style="transform-origin:103px 176px">
        <path class="k-string" d="M103 176q-11 11 1 24"/>${bow(98, 187, 'f-kite')}${bow(104, 200, 'f-sun')}
      </g>
    </g>
    <path class="f-kite" d="M100 18L56 78H100z"/>
    <path class="f-sun" d="M100 18L144 78H100z"/>
    <path class="f-sun-2" d="M56 78H100V152z"/>
    <path class="f-kite-3" d="M144 78H100V152z"/>
    <path class="k-spar" d="M100 18V152M56 78H144"/>`,

  delta: () => `
    <path class="k-string" d="M100 100C90 160 30 230-170 330"/>
    <g class="k-tail" style="transform-origin:24px 128px"><path class="k-ribbon s-kite" d="M24 127q-9 13 2 25q10 11 0 24"/></g>
    <g class="k-tail" style="transform-origin:176px 128px;animation-delay:-.6s"><path class="k-ribbon s-kite" d="M176 127q9 13-2 25q-10 11 0 24"/></g>
    <path class="f-sky" d="M100 26L20 130L72 112L100 128z"/>
    <path class="f-sky-3" d="M100 26L180 130L128 112L100 128z"/>
    <path class="f-sun" d="M100 26L85 119.5L100 128L115 119.5z"/>
    <path class="k-spar" d="M100 26V128"/>`,

  box: () => `
    <path class="k-string" d="M100 118C90 170 30 235-170 330"/>
    <g class="k-tail" style="transform-origin:100px 178px"><path class="k-ribbon thin s-sky" d="M100 178q9 10-1 20q-8 9 1 18"/></g>
    <path class="k-spar" d="M62 44V164M138 44V164M100 30V150"/>
    <path class="f-ink" d="M62 44L100 30L138 44L100 58z"/>
    <path class="f-kite" d="M62 44L100 58V102L62 88z"/>
    <path class="f-kite-3" d="M100 58L138 44V88L100 102z"/>
    <path class="f-ink" d="M62 120L100 106L138 120L100 134z"/>
    <path class="f-sun" d="M62 120L100 134V178L62 164z"/>
    <path class="f-sun-3" d="M100 134L138 120V164L100 178z"/>
    <path class="k-spar" d="M62 88V120M100 102V134M138 88V120"/>`,

  sled: () => `
    <path class="k-string" d="M32 86L100 182L168 86M100 182C84 220 20 262-170 340"/>
    <g class="k-tail" style="transform-origin:66px 150px"><path class="k-ribbon s-kite" d="M66 150q-8 12 2 23q9 10 0 22"/></g>
    <g class="k-tail" style="transform-origin:134px 150px;animation-delay:-.5s"><path class="k-ribbon s-kite" d="M134 150q8 12-2 23q-9 10 0 22"/></g>
    <path class="f-sky" d="M66 36L30 86L66 152z"/>
    <path class="f-sky-3" d="M134 36L170 86L134 152z"/>
    <path class="f-sun" d="M66 36H134V152H66z"/>
    <path class="f-kite" d="M66 36H134V60H66z"/>
    <path class="f-card" d="M100 144L85 118H115z"/>
    <path class="k-spar" d="M66 36V152M134 36V152"/>`,

  pinwheel: () => `
    <path class="k-string" d="M100 84C90 150 30 225-170 330"/>
    <g class="k-tail" style="transform-origin:100px 104px"><path class="k-ribbon s-sun" d="M96 122q-12 15 0 30q11 14 0 30"/></g>
    <g class="k-tail" style="transform-origin:100px 104px;animation-delay:-.5s"><path class="k-ribbon s-kite" d="M104 122q12 15 0 30q-11 14 0 30"/></g>
    <g transform="translate(100 82)">
      <g class="k-spin" style="transform-origin:0 0">${pinBlades(58, [['f-kite', 'f-kite-2'], ['f-sky', 'f-sky-2']])}</g>
      <circle r="8" class="f-sun"/><circle r="3" class="f-ink"/>
    </g>`,

  dragon: () => {
    let segs = '';
    const N = 11;
    for (let i = N - 1; i >= 0; i--) {
      const t = i / (N - 1);
      const x = 86 + 100 * t;
      const y = 76 + 82 * t + 11 * Math.sin(t * 7.4);
      const r = 16.5 - 12 * t;
      segs += `<circle class="k-seg ${['f-sun', 'f-kite', 'f-sky'][i % 3]}" style="--i:${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
    }
    return `
    <path class="k-string" d="M58 80C50 150 0 225-170 330"/>
    ${segs}
    <path class="f-sun" d="M40 38L29 12L54 28zM76 38L87 12L62 28z"/>
    <circle class="f-kite" cx="58" cy="56" r="29"/>
    <path class="f-kite-3" d="M34 72a29 29 0 0 0 48 0q-24 10-48 0z"/>
    <circle class="f-white" cx="46.5" cy="50" r="8.5"/><circle class="f-white" cx="69.5" cy="50" r="8.5"/>
    <circle class="f-ink" cx="48.5" cy="51.5" r="3.6"/><circle class="f-ink" cx="71.5" cy="51.5" r="3.6"/>
    <path d="M47 66q11 8 22 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`;
  },
};

const KITES = [
  { id: 'diamond', fit: 'translate(10 -6) scale(.9)', name: 'Skipper', kind: 'Diamond kite', desc: 'The classic. Up in the lightest breeze, forgiving in a gust.', cents: 2400, tilt: -9, bob: 4.2, cloud: [184, 40] },
  { id: 'delta', name: 'Windjammer', kind: 'Delta kite', desc: 'Wide wings that climb fast and sit steady overhead.', cents: 3400, tilt: 6, bob: 4.8, cloud: [34, 38] },
  { id: 'box', fit: 'translate(10 -8) scale(.9)', name: 'Lantern', kind: 'Box kite', desc: 'Two cells, four spars. Loves a strong, steady wind.', cents: 5800, tilt: 15, bob: 5.4, cloud: [186, 126] },
  { id: 'sled', fit: 'translate(10 -12) scale(.9)', name: 'Puddle Jumper', kind: 'Pocket sled', desc: 'No sticks, no fuss. Rolls up to fit a coat pocket.', cents: 1400, tilt: -5, bob: 3.6, cloud: [20, 130] },
  { id: 'pinwheel', fit: 'translate(8 -8) scale(.92)', name: 'Whirligig', kind: 'Pinwheel spinner', desc: 'Spins as it flies. Hard to look away from.', cents: 4200, tilt: 5, bob: 4.4, cloud: [190, 28] },
  { id: 'dragon', name: 'Long Tom', kind: 'Dragon kite', desc: 'Nine metres of rippling tail. Stops a whole beach.', cents: 8900, tilt: 0, bob: 5, cloud: [172, 34] },
];
const kiteById = (id) => KITES.find((k) => k.id === id);
const itemName = (k) => `${k.name} (${k.kind})`;

function kiteSVG(k, { cloud = true } = {}) {
  const i = KITES.indexOf(k);
  const d = (-(i * 0.9) - 0.3).toFixed(1) + 's';
  const [cx, cy] = k.cloud;
  const cloudSVG = cloud
    ? `<g class="k-cloud" style="--d:${d}"><ellipse cx="${cx}" cy="${cy}" rx="26" ry="9"/><ellipse cx="${cx + 8}" cy="${cy - 7}" rx="14" ry="9"/></g>`
    : '';
  const body = k.fit ? `<g transform="${k.fit}">${DRAW[k.id]()}</g>` : DRAW[k.id]();
  return `<svg class="kite" viewBox="12 4 176 176" aria-hidden="true" focusable="false" overflow="visible">${cloudSVG}` +
    `<g class="k-fly" style="--tilt:${k.tilt}deg;--bob:${k.bob}s;--d:${d};transform-origin:100px 90px">${body}</g></svg>`;
}

const LOGO_TONES = [['f-kite', 'f-kite-2'], ['f-sun', 'f-sun-2'], ['f-sky', 'f-sky-2'], ['f-ink', 'f-ink-2']];
const logoSVG = () => `<svg viewBox="-60 -60 120 120" aria-hidden="true" focusable="false"><g class="pin-spin">${pinBlades(52, LOGO_TONES)}</g><circle r="8" class="f-card"/><circle r="3.2" class="f-ink"/></svg>`;

const ART = {
  working: `<svg class="art" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
    <g class="wind"><path d="M6 22h22"/><path d="M0 46h16"/><path d="M10 70h24"/></g>
    <g class="k-fly" style="--tilt:-10deg;--bob:2.8s;transform-origin:76px 40px">
      <path class="a-thin" d="M76 42C72 62 60 82 30 100"/>
      <g class="k-tail" style="transform-origin:76px 70px"><path class="a-line" d="M76 70q9 7 1 14q-7 6 2 13"/></g>
      <path class="a-fill" d="M76 8L100 40L76 70L52 40z"/>
      <path class="a-thin" d="M76 8V70M52 40H100"/>
    </g></svg>`,
  paid: `<svg class="art" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
    <circle class="stamp-pulse" cx="60" cy="46" r="36"/>
    <g class="stamp"><circle class="stamp-ring" cx="60" cy="46" r="41"/><circle class="stamp-disc" cx="60" cy="46" r="33"/>
    <path class="stamp-check" d="M44 47l11 11l21-24"/></g></svg>`,
  failed: `<svg class="art" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
    <path class="a-thin" d="M6 88H114" stroke-dasharray="1 7"/>
    <g class="landed"><g transform="rotate(22 62 86)">
      <path class="a-fill" d="M62 24L86 56L62 86L38 56z"/><path class="a-thin" d="M62 24V86M38 56H86"/></g></g>
    <path class="a-thin" d="M56 64q-12 16-26 20q-9 3-18 2"/></svg>`,
};
const WORD = { working: 'Working on it', paid: 'Paid', failed: 'Refused' };
const CHIP = { working: 'Working', paid: 'Paid', failed: 'Refused' };
const CLOSE_ICON = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/* ------------------------------------------------------------------ state */

let orders = loadOrders(); // newest first
let checkout = null; // { key, kiteId, item, amountCents, customer, card, orderId, sending, retryTimer }
let shownId = null; // order whose ticket is in the panel
let showAll = false;
let newRowId = null;
let lastName = '';
const live = new Map(); // order id -> { timer, fails, unreachable, seen }

const panel = $('#panel');
const grid = $('[data-grid]');
const listEl = $('[data-orders-list]');

function loadOrders() {
  if (!PERSIST) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((o) => o && typeof o.id === 'string') : [];
  } catch { return []; }
}
function saveOrders() {
  if (!PERSIST) {
    // a world is only memory: keep it from growing forever during a long film
    if (orders.length > 40) orders = orders.filter((o, i) => i < 40 || !terminal(o.status));
    return;
  }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(orders.slice(0, 60).map(({ id, key, kiteId, item, amountCents, customer, status, message, createdAt }) =>
      ({ id, key, kiteId, item, amountCents, customer, status, message, createdAt }))));
  } catch { /* private mode: the page still works, it just forgets */ }
}
const orderById = (id) => orders.find((o) => o.id === id);
const kiteOf = (o) => kiteById(o.kiteId) || { ...KITES[0], name: o.item || 'Kite', kind: '' };
const view = () => (checkout && !checkout.orderId ? 'checkout' : shownId ? 'ticket' : 'empty');

/* ------------------------------------------------------------------ api */

async function api(path, init = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(BASE + path, {
      ...init,
      signal: ctl.signal,
      cache: 'no-store',
      headers: { accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}) },
    });
    let data = null;
    try { data = await res.json(); } catch { /* not json */ }
    if (!res.ok) throw Object.assign(new Error('http ' + res.status), { status: res.status, data });
    if (!data || typeof data !== 'object') throw new Error('unreadable answer');
    return data;
  } finally { clearTimeout(timer); }
}

const postOrder = (c) => api('/api/orders', {
  method: 'POST',
  body: JSON.stringify({ key: c.key, customer: c.customer.trim(), item: c.item, card: c.card.replace(/\D/g, ''), amountCents: c.amountCents }),
});

/* ------------------------------------------------------------------ catalogue */

function renderCatalogue() {
  grid.innerHTML = KITES.map((k) => `
    <article class="kite-card" data-kite="${k.id}">
      <div class="kite-card__sky">${kiteSVG(k)}</div>
      <div class="kite-card__body">
        <p class="kite-card__kind">${esc(k.kind)}</p>
        <h3 class="kite-card__name">${esc(k.name)}</h3>
        <p class="kite-card__desc">${esc(k.desc)}</p>
        <div class="kite-card__foot">
          <span class="price">${dollars(k.cents)}</span>
          <button class="btn btn--choose" type="button" data-choose="${k.id}" aria-label="Choose ${esc(k.name)}, ${dollars(k.cents)}">Choose</button>
        </div>
      </div>
    </article>`).join('');
}
grid.addEventListener('click', (e) => {
  const card = e.target.closest('[data-kite]');
  if (card) startCheckout(card.dataset.kite);
});

function markCards() {
  const sel = checkout ? checkout.kiteId : null;
  for (const card of $$('[data-kite]', grid)) {
    const on = card.dataset.kite === sel;
    card.classList.toggle('is-selected', on);
    const b = $('[data-choose]', card);
    if (b) b.textContent = on ? 'Chosen' : 'Choose';
  }
}

/* ------------------------------------------------------------------ panel */

function emptyHTML() {
  return `<div class="panel__empty">
    <svg viewBox="-60 -60 120 156" aria-hidden="true" focusable="false"><path d="M0 0V90" fill="none" stroke="var(--line-2)" stroke-width="4" stroke-linecap="round"/><g class="pin-spin">${pinBlades(50, LOGO_TONES)}</g><circle r="8" class="f-card"/><circle r="3.2" class="f-ink"/></svg>
    <h2>Pick a kite</h2>
    <p>Checkout opens right here. Your orders are kept just below.</p>
  </div>`;
}

function checkoutHTML(c) {
  const k = kiteById(c.kiteId);
  return `<form class="panel__body checkout" data-checkout novalidate autocomplete="on">
    <header class="panel__head">
      <div class="thumb">${kiteSVG(k, { cloud: false })}</div>
      <div><p class="eyebrow">Checkout</p><h2 class="panel__title">${esc(k.name)}</h2><p class="panel__sub">${esc(k.kind)}</p></div>
      <div class="panel__amount">${money(c.amountCents)}</div>
      <button class="icon-btn" type="button" data-act="close" aria-label="Close checkout">${CLOSE_ICON}</button>
    </header>
    <div class="fields">
      <label class="field" data-field="customer">
        <span class="field__label">Your name</span>
        <span class="field__box"><input name="customer" type="text" autocomplete="name" autocapitalize="words" spellcheck="false" maxlength="80" value="${esc(c.customer)}"><span class="field__mirror"></span><i class="field__caret"></i></span>
        <span class="field__nudge">Tell us who the kite is for.</span>
      </label>
      <label class="field" data-field="card">
        <span class="field__label">Card number</span>
        <span class="field__box"><input class="mono" name="card" type="text" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" maxlength="23" value="${esc(c.card)}"><span class="field__mirror mono"></span><i class="field__caret"></i></span>
        <span class="field__nudge">That card number looks too short.</span>
      </label>
    </div>
    <p class="hint">Test cards: anything works; a number ending 0000 is refused</p>
    <div class="paybar">
      <button class="btn btn--big" type="submit" data-act="pay">Pay ${money(c.amountCents)}</button>
      <p class="fine">${PRESS_OFTEN}</p>
    </div>
    <div data-notice-slot></div>
  </form>`;
}

function ticketHTML(o) {
  const k = kiteOf(o);
  return `<article class="panel__body ticket" data-ticket="${esc(o.id)}">
    <header class="panel__head">
      <div class="thumb">${kiteSVG(k, { cloud: false })}</div>
      <div><p class="eyebrow">Order</p><p class="ticket__id" data-order-id>${esc(o.id)}</p><p class="panel__sub">${esc(k.name)}${k.kind ? ' · ' + esc(k.kind) : ''}</p></div>
      <div class="panel__amount">${money(o.amountCents)}</div>
      <button class="icon-btn" type="button" data-act="close" aria-label="Close this ticket">${CLOSE_ICON}</button>
    </header>
    <div class="ticket__perf"></div>
    <div data-status-slot></div>
    <div class="paybar paybar--ticket" data-actions></div>
  </article>`;
}

function statusHTML(o) {
  const s = o.status;
  const aside = s === 'working'
    ? 'You can close this page. Your order is kept. '
    : s === 'paid' && o.customer ? `Thank you, ${esc(o.customer.split(' ')[0])}. ` : '';
  return `<section class="status" data-status="${s}">
    <div class="status__top">
      <p class="status__word"><span class="status__label">Payment</span>${WORD[s]}</p>
      <div class="status__art">${ART[s]}</div>
    </div>
    <p class="status__message" data-message></p>
    <p class="status__aside">${aside}<span class="status__elapsed" data-since="${o.createdAt}" data-prefix="ordered ">ordered ${ago(o.createdAt)}</span></p>
    <p class="status__reach" data-reach hidden>${CATCH_UP}</p>
  </section>`;
}

function actionsHTML(o) {
  if (o.status === 'paid') return '<button class="btn btn--big" type="button" data-act="another">Order another kite</button><p class="fine">This order stays under “Your orders”, so you can find it again.</p>';
  if (o.status === 'failed') return '<button class="btn btn--big" type="button" data-act="retry-card">Try another card</button><p class="fine">A different card starts a fresh order for the same kite.</p>';
  if (checkout && checkout.orderId === o.id) {
    return `<button class="btn btn--big btn--quiet" type="button" data-act="pay">Pay ${money(o.amountCents)}</button><p class="fine" data-fine>${PRESS_OFTEN}</p>`;
  }
  return '<button class="btn btn--big btn--quiet" type="button" data-act="close">Back to the kites</button>';
}

let emptyTimer = 0;
function renderPanel() {
  const v = view();
  clearTimeout(emptyTimer);
  document.body.dataset.view = v;
  if (v === 'checkout') {
    panel.innerHTML = checkoutHTML(checkout);
    wireCheckout();
  } else if (v === 'ticket') {
    const o = orderById(shownId);
    panel.innerHTML = ticketHTML(o);
    paintStatus(o);
  } else if (sheetMode() && panel.firstElementChild && !panel.querySelector('.panel__empty')) {
    emptyTimer = setTimeout(() => { if (view() === 'empty') panel.innerHTML = emptyHTML(); }, 460); // let the sheet slide away first
  } else {
    panel.innerHTML = emptyHTML();
  }
  panel.setAttribute('aria-label', v === 'ticket' ? 'Your order' : 'Checkout');
  markCards();
  markRows();
  measureSheet();
}

function measureSheet() {
  const open = sheetMode() && view() !== 'empty';
  document.documentElement.style.setProperty('--sheet-h', open ? panel.offsetHeight + 12 + 'px' : '0px');
}
window.addEventListener('resize', measureSheet);

function paintStatus(o) {
  const body = $('[data-ticket]', panel);
  if (!body || body.dataset.ticket !== o.id) return;
  $('[data-status-slot]', body).innerHTML = statusHTML(o);
  $('[data-message]', body).textContent = o.message || '';
  $('[data-actions]', body).innerHTML = actionsHTML(o);
  paintReach(o);
  measureSheet();
}
function paintMessage(o) {
  const el = $('[data-ticket] [data-message]', panel);
  if (!el || shownId !== o.id) return;
  el.textContent = o.message || '';
  el.classList.remove('is-fresh');
  void el.offsetWidth;
  el.classList.add('is-fresh');
  measureSheet();
}
function paintReach(o) {
  const unreachable = !!live.get(o.id)?.unreachable && !terminal(o.status);
  if (shownId === o.id) {
    const el = $('[data-ticket] [data-reach]', panel);
    if (el && el.hidden === unreachable) { el.hidden = !unreachable; measureSheet(); }
  }
  const any = orders.some((x) => !terminal(x.status) && live.get(x.id)?.unreachable);
  $('[data-orders-reach]').hidden = !any;
}

panel.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'pay') { e.preventDefault(); pay(); }
  else if (act === 'close') closePanel();
  else if (act === 'another') { closePanel(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (act === 'retry-card') {
    const o = orderById(shownId);
    if (o) startCheckout(o.kiteId, { customer: o.customer || '', focus: 'card' });
  }
});
panel.addEventListener('submit', (e) => { e.preventDefault(); pay(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && view() !== 'empty') closePanel();
});

/* ------------------------------------------------------------------ checkout */

function startCheckout(kiteId, { customer, focus } = {}) {
  const k = kiteById(kiteId);
  if (!k) return;
  if (checkout && !checkout.orderId && checkout.kiteId === kiteId) { revealCard(kiteId); return; } // same kite, same checkout, same key
  dropCheckout();
  checkout = {
    key: uuid(), // made once per checkout, reused for every press
    kiteId, item: itemName(k), amountCents: k.cents,
    customer: customer ?? lastName, card: '', orderId: null, sending: false, retryTimer: 0,
  };
  shownId = null;
  renderPanel();
  revealCard(kiteId);
  if (!AUTOPILOT && window.matchMedia('(hover: hover)').matches) {
    const want = focus === 'card' || checkout.customer ? 'card' : 'customer';
    $(`input[name="${want}"]`, panel)?.focus({ preventScroll: true });
  }
}

function dropCheckout() {
  if (checkout) clearTimeout(checkout.retryTimer);
  checkout = null;
}

function closePanel() {
  dropCheckout();
  shownId = null;
  renderPanel();
}

function formatCard(v) {
  return v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})(?=.)/g, '$1 ');
}

function wireCheckout() {
  const name = $('input[name="customer"]', panel);
  const card = $('input[name="card"]', panel);
  name.addEventListener('input', () => {
    if (checkout) checkout.customer = name.value;
    name.closest('.field').classList.remove('is-wanting');
  });
  card.addEventListener('input', () => {
    const digitsBefore = card.value.slice(0, card.selectionStart ?? card.value.length).replace(/\D/g, '').length;
    card.value = formatCard(card.value);
    let p = 0;
    for (let d = 0; p < card.value.length && d < digitsBefore; p++) if (/\d/.test(card.value[p])) d++;
    try { card.setSelectionRange(p, p); } catch { /* not focused */ }
    if (checkout) checkout.card = card.value;
    card.closest('.field').classList.remove('is-wanting');
  });
}

function showNotice(html) {
  const slot = $('[data-notice-slot]', panel);
  if (!slot) return;
  if (slot.dataset.shown !== html) { slot.innerHTML = html; slot.dataset.shown = html; measureSheet(); }
}

// One function for every press of Pay — the first, the impatient second, and the quiet retries.
async function pay({ quiet = false } = {}) {
  const c = checkout;
  if (!c) return;
  if (!c.orderId) {
    const wantName = !c.customer.trim();
    const wantCard = c.card.replace(/\D/g, '').length < 12;
    $('[data-field="customer"]', panel)?.classList.toggle('is-wanting', wantName);
    $('[data-field="card"]', panel)?.classList.toggle('is-wanting', wantCard);
    measureSheet();
    if (wantName || wantCard) {
      if (!quiet && !AUTOPILOT) $(`input[name="${wantName ? 'customer' : 'card'}"]`, panel)?.focus();
      return;
    }
  }
  clearTimeout(c.retryTimer);
  if (c.sending) return; // a request with this very key is already on its way
  c.sending = true;
  try {
    const res = await postOrder(c);
    c.sending = false;
    if (checkout !== c) return;
    if (!res.id) throw new Error('no order id');
    const pressedAgain = c.orderId === res.id;
    adoptOrder(c, res);
    if (pressedAgain && !quiet) saySameOrder(res.id);
  } catch (err) {
    c.sending = false;
    if (checkout !== c) return;
    if (c.orderId) { // the ticket is already there; polling carries on by itself
      const o = orderById(c.orderId);
      if (o) { (live.get(o.id) || live.set(o.id, {}).get(o.id)).unreachable = true; paintReach(o); }
      return;
    }
    const refusedRequest = err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;
    if (refusedRequest) {
      const said = err.data && (err.data.message || err.data.error);
      showNotice(`<div class="notice" role="status"><strong>${esc(typeof said === 'string' ? said : "The shop couldn't read that order. Check your name and card, then press again.")}</strong></div>`);
      return;
    }
    showNotice(`<div class="notice" role="status"><strong>${esc(UNREACHABLE)}</strong><small>Trying again by itself<i></i><i></i><i></i></small></div>`);
    c.retryTimer = setTimeout(() => { if (checkout === c && !c.orderId) pay({ quiet: true }); }, RETRY_MS);
  }
}

function adoptOrder(c, res) {
  let o = orderById(res.id);
  const fresh = !o;
  if (fresh) {
    o = { id: res.id, key: c.key, kiteId: c.kiteId, item: c.item, amountCents: c.amountCents, customer: c.customer.trim(), status: 'working', message: '', createdAt: Date.now() };
    orders.unshift(o);
    newRowId = o.id;
  }
  lastName = c.customer.trim();
  const wasShown = shownId === o.id && c.orderId === o.id;
  c.orderId = o.id;
  shownId = o.id;
  const st = terminal(res.status) ? res.status : 'working';
  if (!terminal(o.status)) o.status = st;
  if (terminal(o.status)) dropCheckout(); // nothing left to press for; forget the card
  saveOrders();
  if (!wasShown) renderPanel(); else if (terminal(o.status)) paintStatus(o);
  renderOrders();
  watch(o, 0);
}

let sameTimer = 0;
function saySameOrder(id) {
  const fine = $('[data-fine]', panel);
  if (!fine) return;
  fine.textContent = `Still the same order, ${id}. Pressing again changed nothing.`;
  fine.classList.remove('fine--same');
  void fine.offsetWidth;
  fine.classList.add('fine--same');
  clearTimeout(sameTimer);
  sameTimer = setTimeout(() => { if (fine.isConnected) { fine.textContent = PRESS_OFTEN; fine.classList.remove('fine--same'); } }, 4200);
}

function revealCard(kiteId) {
  if (!sheetMode()) return;
  const card = $(`[data-kite="${kiteId}"]`, grid);
  if (!card) return;
  const free = window.innerHeight - panel.offsetHeight;
  const r = card.getBoundingClientRect();
  if (r.top >= 8 && r.bottom <= free - 8) return;
  const top = window.scrollY + r.top - Math.max(12, (free - r.height) / 2);
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

/* ------------------------------------------------------------------ watching orders */

function applyAnswer(o, status, message) {
  const st = terminal(status) ? status : 'working';
  const statusChanged = !terminal(o.status) && st !== o.status; // terminal never changes
  const messageChanged = typeof message === 'string' && message !== o.message && (!terminal(o.status) || st === o.status);
  if (statusChanged) o.status = st;
  if (messageChanged) o.message = message;
  if (!statusChanged && !messageChanged) return;
  if (terminal(o.status) && checkout && checkout.orderId === o.id) dropCheckout(); // key retired, card forgotten
  saveOrders();
  if (shownId === o.id) { if (statusChanged) paintStatus(o); else paintMessage(o); }
  renderOrders();
}

function watch(o, delay = POLL_MS) {
  const l = live.get(o.id) || live.set(o.id, { fails: 0 }).get(o.id);
  clearTimeout(l.timer);
  // A settled order's sentence can still gain a detail (taken twice and sent back; exactly once), so keep listening a little.
  if (terminal(o.status)) { l.terminalAt = l.terminalAt || Date.now(); if ((l.seen || o.message) && Date.now() - l.terminalAt > 20000) return; }
  l.timer = setTimeout(async () => {
    try {
      const r = await api('/api/orders/' + encodeURIComponent(o.id));
      l.fails = 0; l.seen = true; l.unreachable = false;
      applyAnswer(o, r.status, r.message);
    } catch {
      l.fails = (l.fails || 0) + 1;
      l.unreachable = true;
    }
    paintReach(o);
    if (orders.includes(o)) watch(o, l.fails > 3 ? 1400 : POLL_MS);
  }, delay);
}

/* ------------------------------------------------------------------ your orders */

function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 1) return 'just now';
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function renderOrders() {
  const shown = showAll ? orders : orders.slice(0, 5);
  listEl.innerHTML = shown.map((o) => `
    <li><button class="order-row${o.id === newRowId ? ' is-new' : ''}${o.id === shownId ? ' is-shown' : ''}" type="button" data-open="${esc(o.id)}">
      <span class="order-row__line">
        <span class="chip" data-status="${o.status}">${CHIP[o.status]}</span>
        <span class="order-row__id">${esc(o.id)}</span>
        <span class="order-row__kite">${esc(kiteOf(o).name)}</span>
        <span class="order-row__when" data-since="${o.createdAt}">${ago(o.createdAt)}</span>
      </span>
      <span class="order-row__amount">${money(o.amountCents)}</span>
      ${o.message ? `<span class="order-row__msg">${esc(o.message)}</span>` : ''}
    </button></li>`).join('');
  newRowId = null;
  $('[data-orders-empty]').hidden = orders.length > 0;
  const more = $('[data-orders-more]');
  more.hidden = orders.length <= 5;
  more.textContent = showAll ? 'Show fewer' : `Show all ${orders.length} orders`;
  const pill = $('[data-orders-pill]');
  pill.hidden = orders.length === 0;
  pill.dataset.tone = orders.some((o) => o.status === 'working') ? 'working' : orders[0]?.status || '';
  $('[data-orders-count]').textContent = orders.length;
}
function markRows() {
  for (const row of $$('[data-open]', listEl)) row.classList.toggle('is-shown', row.dataset.open === shownId);
}
listEl.addEventListener('click', (e) => {
  const row = e.target.closest('[data-open]');
  const o = row && orderById(row.dataset.open);
  if (!o) return;
  if (!(checkout && checkout.orderId === o.id)) dropCheckout();
  shownId = o.id;
  renderPanel();
  if (!sheetMode()) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
$('[data-orders-more]').addEventListener('click', () => { showAll = !showAll; renderOrders(); });

setInterval(() => {
  for (const el of $$('[data-since]')) {
    const text = (el.dataset.prefix || '') + ago(Number(el.dataset.since));
    if (el.textContent !== text) el.textContent = text;
  }
}, 1000);

/* ------------------------------------------------------------------ autopilot (for the film) */

const SCRIPT = [
  { name: 'Ada Finch', kite: 'delta', card: '4242 4242 4242 4242' },
  { name: 'Tom Okafor', kite: 'box', card: '5555 4444 3333 1111' },
  { name: 'Mina Sato', kite: 'diamond', card: '4000 1234 5678 9010', pressTwice: true },
  { name: 'Priya Nair', kite: 'sled', card: '4929 1234 5678 4321' },
  { name: 'Sam Whitlock', kite: 'pinwheel', card: '5105 1051 0510 5100' },
  { name: 'Lou Reyes', kite: 'dragon', card: '4111 1111 1111 0000', thenCard: '4111 1111 1111 1234' },
];

async function autopilot() {
  document.documentElement.dataset.autopilot = '1';
  try { await Promise.race([document.fonts.ready, sleep(1500)]); } catch { /* carry on */ }

  const until = async (test, ms = Infinity) => {
    const t0 = performance.now();
    for (;;) {
      const v = test();
      if (v) return v;
      if (performance.now() - t0 > ms) return null;
      await sleep(60);
    }
  };
  const press = async (el, hold = 170) => {
    if (!el) return false;
    el.classList.add('is-pressed');
    await sleep(hold);
    el.click();
    await sleep(90);
    el.classList.remove('is-pressed');
    return true;
  };
  const placeCaret = (field, input) => {
    const mirror = $('.field__mirror', field);
    const caret = $('.field__caret', field);
    mirror.textContent = input.value;
    caret.style.transform = `translateX(${mirror.offsetWidth + 1}px)`;
  };
  const type = async (name, text) => {
    const input = await until(() => $(`[data-checkout] input[name="${name}"]`, panel), 3000);
    if (!input) return;
    const field = input.closest('.field');
    try { input.focus({ preventScroll: true }); } catch { /* fine */ }
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    field.classList.add('is-focused', 'is-typing');
    placeCaret(field, input);
    await sleep(140);
    for (const ch of text.replace(/\s/g, name === 'card' ? '' : ' ')) {
      if (!input.isConnected) return;
      input.value += ch;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      placeCaret(field, input);
      await sleep(40);
    }
    await sleep(180);
    field.classList.remove('is-focused', 'is-typing');
    try { input.blur(); } catch { /* fine */ }
  };
  const choose = async (kiteId) => {
    const card = $(`[data-kite="${kiteId}"]`, grid);
    const r = card.getBoundingClientRect();
    if (r.top < 8 || r.bottom > window.innerHeight - 8) {
      card.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await sleep(420);
    }
    card.classList.add('is-hover');
    await sleep(430);
    card.classList.add('is-pressed');
    await sleep(170);
    card.click();
    await sleep(90);
    card.classList.remove('is-pressed', 'is-hover');
  };
  const payButton = () => $('[data-act="pay"]', panel);
  // waits for the ticket (however long the shop is unreachable), then up to 25 s for the truth
  const watchTicket = async () => {
    await until(() => view() === 'ticket');
    const o = await until(() => { const x = orderById(shownId); return x && terminal(x.status) ? x : null; }, 25000);
    return o ? o.status : 'working';
  };

  for (let n = 0; ; n++) {
    const who = SCRIPT[n % SCRIPT.length];
    try {
      const t0 = performance.now();
      await sleep(1000);
      await choose(who.kite);
      await sleep(360);
      await type('customer', who.name);
      await sleep(200);
      await type('card', who.card);
      await sleep(Math.max(120, 4500 - 170 - (performance.now() - t0))); // Pay lands ~4.5 s into the cycle
      await press(payButton());
      if (who.pressTwice) { // the impatient customer: same key, same order
        await sleep(600 - 170 - 90);
        await press(payButton());
      }
      let outcome = await watchTicket();
      if (outcome === 'failed' && who.thenCard) {
        await sleep(3500);
        await press($('[data-act="retry-card"]', panel));
        await sleep(520);
        await type('card', who.thenCard);
        await sleep(520);
        await press(payButton());
        outcome = await watchTicket();
      }
      if (outcome === 'working') { // taking too long: it stays in "Your orders" and keeps updating
        await press($('[data-act="close"]', panel));
        continue;
      }
      await sleep(3500);
      await press($('[data-act="another"]', panel) || $('[data-act="close"]', panel));
      await sleep(250);
    } catch (err) {
      console.warn('autopilot stumbled, starting the next customer', err);
      closePanel();
      await sleep(800);
    }
  }
}

/* ------------------------------------------------------------------ start */

for (const el of $$('[data-logo]')) el.innerHTML = logoSVG();
$('[data-desk]').href = BASE + '/status';
renderCatalogue();
renderPanel();
renderOrders();
for (const o of orders) if (!terminal(o.status)) watch(o, 0);
window.matchMedia('(max-width: 1079.98px)').addEventListener('change', () => renderPanel());
if (AUTOPILOT) autopilot();
