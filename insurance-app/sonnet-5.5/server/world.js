'use strict';
/*
 * The company, in memory: customer, policies, bill, claims, photos, and the adjusters' timers.
 * Everything here is synchronous between "check" and "write", so two racing requests can never
 * both create the same claim, message or payment.
 */

const crypto = require('node:crypto');
const seed = require('../shared/seed.js');
const adj = require('./adjuster.js');
const media = require('./media.js');

const SCALE = Number(process.env.HP_TIME_SCALE) > 0 ? Number(process.env.HP_TIME_SCALE) : 1;
const T = {
  assign: 2000 * SCALE, // adjuster assigned
  typing: 3500 * SCALE, // "typing..." starts
  first: 6500 * SCALE, // first adjuster message
  reply: 3500 * SCALE, // reply to a customer message
  replyTyping: 1500 * SCALE, // typing window before a reply
  replyGap: 2500 * SCALE, // minimum space between two queued replies
};
const MAX_PHOTOS_PER_REQUEST = 20;
const SAFE = ['yes', 'hurt', 'unsure'];
const INVOLVED = ['no', 'yes', 'unsure'];

const rid = (bytes = 4) => crypto.randomBytes(bytes).toString('hex');
const iso = (ms) => new Date(ms).toISOString();
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const J = JSON.stringify;

function cleanKey(v) {
  if (typeof v === 'number' && Number.isFinite(v)) v = String(v);
  if (typeof v !== 'string') return null;
  v = v.trim();
  return v && v.length <= 200 ? v : null;
}
function str(v, max) {
  if (typeof v === 'string') return v.trim().slice(0, max);
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}
function parseWhen(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e11 ? v * 1000 : v;
  if (typeof v === 'string' && v.trim()) {
    const ms = Date.parse(v);
    if (!Number.isNaN(ms)) return ms;
  }
  return null;
}
function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

let epochCounter = 0;

function createWorld() {
  let S = fresh();

  // -------------------------------------------------------------------------------------------
  // state
  // -------------------------------------------------------------------------------------------
  function fresh() {
    const t0 = new Date();
    const sd = seed.buildSeed(t0);
    const st = {
      epoch: ++epochCounter,
      startedAt: t0.toISOString(),
      customer: sd.customer,
      policies: sd.policies,
      scenarios: sd.scenarios,
      contacts: sd.contacts,
      bill: sd.bill,
      methods: sd.paymentMethods,
      payments: sd.payments,
      billPayment: null,
      recs: new Map(), // claim id -> rec
      arrived: [], // recs that came from the app, oldest first
      byClient: new Map(), // claim clientId -> rec
      msgByClient: new Map(), // `${claimId}|${clientId}` -> { message }
      payByClient: new Map(), // pay clientId -> successful Payment
      failByClient: new Map(), // pay clientId -> failed Payment
      media: new Map(), // key -> { buf, type }
      seq: 501,
      visaAttempts: 0,
      timers: new Set(),
      json: { static: null, bill: null, methods: null, payments: null, claims: null },
    };
    for (const c of sd.claims) {
      st.recs.set(c.id, makeRec(c, null));
    }
    return st;
  }

  function makeRec(d, extra) {
    const known = d.adjuster ? Object.values(seed.ADJUSTERS).find((a) => a.name === d.adjuster.name) : null;
    return {
      d,
      extra, // submission fields for claims that came from the app, else null
      adj: known || adj.adjusterFor(d.kind),
      pending: [], // scheduled adjuster actions: { kind, typeAt, deliverAt, run }
      flags: { tow: false },
      sumJson: null,
      seq: 0,
    };
  }

  function reset() {
    for (const h of S.timers) clearTimeout(h);
    S.timers.clear();
    S = fresh();
  }

  // -------------------------------------------------------------------------------------------
  // cached JSON for /api/me (polled every few seconds)
  // -------------------------------------------------------------------------------------------
  function staticJson() {
    if (!S.json.static) {
      S.json.static = {
        customer: J(S.customer),
        policies: J(S.policies),
        scenarios: J(S.scenarios),
        contacts: J(S.contacts),
      };
    }
    return S.json.static;
  }
  function billJson() {
    return S.json.bill || (S.json.bill = J(S.bill));
  }
  function methodsJson() {
    return S.json.methods || (S.json.methods = J(S.methods));
  }
  function paymentsJson() {
    return S.json.payments || (S.json.payments = J(S.payments));
  }
  function claimsJson() {
    if (!S.json.claims) {
      const list = Array.from(S.recs.values());
      list.forEach((r, i) => (r.order = i));
      list.sort((a, b) => (a.d.reportedAt < b.d.reportedAt ? 1 : a.d.reportedAt > b.d.reportedAt ? -1 : b.order - a.order));
      S.json.claims =
        '[' +
        list
          .map((r) => r.sumJson || (r.sumJson = J(seed.claimSummary(r.d))))
          .join(',') +
        ']';
    }
    return S.json.claims;
  }

  /** GET /api/me, as a JSON string. */
  function meJson() {
    const s = staticJson();
    return (
      '{"serverTime":' + J(new Date().toISOString()) +
      ',"customer":' + s.customer +
      ',"policies":' + s.policies +
      ',"scenarios":' + s.scenarios +
      ',"bill":' + billJson() +
      ',"paymentMethods":' + methodsJson() +
      ',"payments":' + paymentsJson() +
      ',"claims":' + claimsJson() +
      ',"contacts":' + s.contacts +
      '}'
    );
  }

  // -------------------------------------------------------------------------------------------
  // claim helpers
  // -------------------------------------------------------------------------------------------
  function isTyping(rec) {
    const now = Date.now();
    for (const j of rec.pending) if (now >= j.typeAt) return true;
    return false;
  }

  /** A full ClaimDetail (plus the submission fields for claims that came from the app). */
  function view(rec) {
    const out = Object.assign({}, rec.d, rec.extra || {});
    out.adjusterTyping = isTyping(rec);
    return out;
  }

  function touchClaim(rec, ms) {
    seed.finalizeClaim(rec.d);
    rec.d.updatedAt = iso(ms);
    rec.sumJson = null;
    S.json.claims = null;
  }

  function pushMessage(rec, partial, ms) {
    rec.seq += 1;
    const m = {
      id: 'm_' + rec.d.id + '_' + (rec.d.messages.length + 1),
      claimId: rec.d.id,
      from: partial.from,
      name: partial.name,
      text: partial.text,
      at: iso(ms),
      photos: partial.photos || [],
    };
    if (partial.clientId) m.clientId = partial.clientId;
    rec.d.messages.push(m);
    return m;
  }

  function schedule(rec, job) {
    const mine = S;
    rec.pending.push(job);
    const h = setTimeout(() => {
      mine.timers.delete(h);
      if (S !== mine) return; // world was reset
      const i = rec.pending.indexOf(job);
      if (i >= 0) rec.pending.splice(i, 1);
      try {
        job.run();
      } catch (e) {
        console.error('[adjuster] job failed:', e && e.stack ? e.stack : e);
      }
    }, Math.max(0, job.deliverAt - Date.now()));
    if (h.unref) h.unref();
    mine.timers.add(h);
  }

  // -------------------------------------------------------------------------------------------
  // adjuster steps
  // -------------------------------------------------------------------------------------------
  function doAssign(rec) {
    if (rec.d.status !== 'received') return;
    const now = Date.now();
    adj.assign(rec.d, rec.adj, iso(now));
    pushMessage(rec, { from: 'system', name: 'Harbor & Pine', text: rec.adj.name + ' is now handling your claim.' }, now);
    touchClaim(rec, now);
  }

  function doFirstMessage(rec) {
    const d = rec.d;
    doAssign(rec); // no-op if already assigned
    const now = Date.now();
    const photoCount = rec.extra ? rec.extra.photoCount : 0;
    d.tasks = adj.tasksFor(d.kind, photoCount);
    d.coverageNote = adj.coverageNoteFor(d.kind);
    d.money.note = adj.moneyNoteFor(d.kind);
    const text = adj.firstMessage({
      kind: d.kind,
      safe: rec.extra ? rec.extra.safe : 'yes',
      photoCount,
      customerFirst: S.customer.firstName,
      adjuster: rec.adj,
      tasks: d.tasks,
    });
    pushMessage(rec, { from: 'adjuster', name: rec.adj.name, text }, now);
    adj.settle(d, rec.adj, iso(now));
    touchClaim(rec, now);
  }

  function doReply(rec, ctx) {
    const now = Date.now();
    const out = adj.composeReply(rec.d, rec.adj, S.customer.firstName, ctx, rec.flags, iso(now));
    for (const s of out.system) pushMessage(rec, { from: 'system', name: 'Harbor & Pine', text: s }, now);
    pushMessage(rec, { from: 'adjuster', name: rec.adj.name, text: out.text }, now);
    touchClaim(rec, now);
  }

  function queueReply(rec, ctx) {
    const now = Date.now();
    let last = 0;
    for (const j of rec.pending) if (j.kind !== 'assign' && j.deliverAt > last) last = j.deliverAt;
    const deliverAt = Math.max(now + T.reply, last > 0 ? last + T.replyGap : 0);
    schedule(rec, {
      kind: 'reply',
      typeAt: Math.max(now, deliverAt - T.replyTyping),
      deliverAt,
      run: () => doReply(rec, ctx),
    });
  }

  // -------------------------------------------------------------------------------------------
  // photos
  // -------------------------------------------------------------------------------------------
  function storePhotos(list) {
    const out = [];
    if (!Array.isArray(list)) return out;
    const seen = new Set();
    for (const item of list.slice(0, MAX_PHOTOS_PER_REQUEST)) {
      let wantedId = null;
      let raw = null;
      if (typeof item === 'string') raw = item;
      else if (isObj(item)) {
        wantedId = typeof item.id === 'string' ? item.id : null;
        raw = [item.dataUrl, item.dataURL, item.data, item.uri, item.url].find((x) => typeof x === 'string');
      }
      if (typeof raw !== 'string') continue;
      // Already on the server (a retry that points at an earlier upload)? Keep the reference.
      const ref = /^\/api\/media\/([A-Za-z0-9_.-]+?)(?:\.(?:jpe?g|png|webp|gif))?$/.exec(raw);
      if (ref && S.media.has(ref[1])) {
        if (!seen.has(ref[1])) out.push({ id: ref[1], url: '/api/media/' + ref[1] + '.jpg' });
        seen.add(ref[1]);
        continue;
      }
      const parsed = media.parseDataUrl(raw);
      if (!parsed) continue;
      const type = media.imageTypeFor(parsed.mime, parsed.buf);
      if (!type) continue;
      let key = (wantedId || '').replace(/\.(jpe?g|png|webp|gif)$/i, '');
      if (!/^[A-Za-z0-9_.-]{1,80}$/.test(key) || key.includes('..')) key = 'ph_' + rid(6);
      const taken = S.media.get(key);
      if (taken && taken.buf.equals(parsed.buf)) {
        if (!seen.has(key)) out.push({ id: key, url: '/api/media/' + key + '.jpg' });
        seen.add(key);
        continue;
      }
      if (taken || media.SEEDED_NAMES.has(key + '.jpg') || seen.has(key)) key = key + '-' + rid(3);
      S.media.set(key, { buf: parsed.buf, type });
      seen.add(key);
      out.push({ id: key, url: '/api/media/' + key + '.jpg' });
    }
    return out;
  }

  /** For GET /api/media/:name. { buf, type, uploaded } or null. */
  function getMedia(name) {
    const key = name.replace(/\.(jpe?g|png|webp|gif)$/i, '');
    const up = S.media.get(key);
    if (up) return { buf: up.buf, type: up.type, uploaded: true };
    const sample = media.readSample(name);
    return sample ? { buf: sample.buf, type: sample.type, uploaded: false } : null;
  }

  // -------------------------------------------------------------------------------------------
  // claims
  // -------------------------------------------------------------------------------------------
  function describe(what, where, whenLabel, note, kind) {
    let s = cap(what || adj.KIND_META[kind].title);
    if (where) s += ', at ' + where;
    if (whenLabel) s += ', ' + whenLabel.charAt(0).toLowerCase() + whenLabel.slice(1);
    s += '.';
    if (note) s += ' \u201c' + (note.length > 200 ? note.slice(0, 197).trimEnd() + '...' : note) + '\u201d';
    return s;
  }

  /** POST /api/claims. Returns { status, claim, duplicate }. */
  function createClaim(body, idemHeader) {
    const sub = isObj(body) ? body : {};
    const given = cleanKey(sub.clientId) || cleanKey(idemHeader);
    if (given && S.byClient.has(given)) {
      return { status: 200, claim: view(S.byClient.get(given)), duplicate: true };
    }

    const nowMs = Date.now();
    const what = str(sub.what, 300);
    const where = str(sub.where, 300);
    const note = str(sub.note, 5000);
    const whenLabel = str(sub.whenLabel, 80);
    let kind = adj.KINDS.includes(sub.kind) ? sub.kind : adj.inferKind(what);
    if (!adj.KINDS.includes(sub.kind) && kind === 'other') kind = adj.inferKind(note);
    const meta = adj.KIND_META[kind];
    const A = adj.adjusterFor(kind);

    let incident = parseWhen(sub.when);
    if (incident === null) incident = parseWhen(sub.createdAt);
    if (incident === null || incident > nowMs + 5 * 60000) incident = nowMs;
    const safe = SAFE.includes(sub.safe) ? sub.safe : 'yes';
    const others = { involved: 'no' };
    if (isObj(sub.others)) {
      if (INVOLVED.includes(sub.others.involved)) others.involved = sub.others.involved;
      const details = str(sub.others.details, 1000);
      if (details) others.details = details;
    }

    const photos = storePhotos(sub.photos);
    const id = 'clm_' + rid(5);
    const clientId = given || 'srv_' + rid(6);
    const number = 'HP-C-' + String(new Date(nowMs).getUTCFullYear() % 100).padStart(2, '0') + '-' + String(S.seq++).padStart(4, '0');
    const at = iso(nowMs);

    const d = {
      id,
      number,
      clientId,
      kind,
      policyId: meta.policyId,
      title: adj.makeTitle(what, kind),
      status: 'received',
      statusLabel: 'Received',
      waitingOn: 'harbor',
      waitingForCount: 0,
      headline: 'We have your claim. An adjuster is being assigned.',
      reportedAt: at,
      incidentAt: iso(incident),
      updatedAt: at,
      messageCount: 0,
      where: where || 'Not given',
      summary: describe(what, where, whenLabel, note, kind),
      holder: 'Harbor & Pine claims desk',
      tasks: [],
      steps: [
        { key: 'received', label: 'We received your claim', state: 'now', at },
        { key: 'assigned', label: 'An adjuster is assigned', state: 'todo' },
        { key: 'review', label: 'Your adjuster looks into it', state: 'todo' },
        { key: 'estimate', label: 'We work out the cost', state: 'todo' },
        { key: 'paid', label: 'We pay your claim', state: 'todo' },
      ],
      next: { title: 'An adjuster will be assigned', text: "Usually within the hour. You'll get a message here." },
      money: { deductibleCents: meta.deductibleCents },
      messages: [],
    };
    const extra = {
      clientId,
      what: what || d.title,
      where,
      when: typeof sub.when === 'string' && sub.when.trim() ? str(sub.when, 80) : iso(incident), // as sent; incidentAt is the normalised one
      note,
      safe,
      others,
      photoCount: photos.length,
      receivedAt: at,
    };
    const rec = makeRec(d, extra);
    rec.adj = A;
    if (photos.length) {
      pushMessage(rec, { from: 'customer', name: S.customer.name, text: note || 'Photos from my report.', photos }, nowMs);
    }
    seed.finalizeClaim(d);

    S.recs.set(id, rec);
    S.arrived.push(rec);
    if (given) S.byClient.set(given, rec);
    S.json.claims = null;

    schedule(rec, { kind: 'assign', typeAt: Infinity, deliverAt: nowMs + T.assign, run: () => doAssign(rec) });
    schedule(rec, { kind: 'first', typeAt: nowMs + T.typing, deliverAt: nowMs + T.first, run: () => doFirstMessage(rec) });

    return { status: 201, claim: view(rec), duplicate: false };
  }

  function listArrived() {
    return S.arrived.map(view);
  }

  function getClaim(id) {
    const rec = S.recs.get(id);
    return rec ? view(rec) : null;
  }

  /** POST /api/me/claims/:id/messages. Returns { status, message, claim, duplicate } or { status, error }. */
  function postMessage(claimId, body, idemHeader) {
    const rec = S.recs.get(claimId);
    if (!rec) return { status: 404, error: 'Claim not found' };
    const sub = isObj(body) ? body : {};
    const given = cleanKey(sub.clientId) || cleanKey(idemHeader);
    if (given) {
      const hit = S.msgByClient.get(claimId + '|' + given);
      if (hit) return { status: 200, message: hit, claim: view(rec), duplicate: true };
    }
    const text = str(sub.text, 5000);
    const photos = storePhotos(sub.photos);
    if (!text && photos.length === 0) return { status: 400, error: 'Write a message or add a photo.' };

    const nowMs = Date.now();
    const m = pushMessage(rec, { from: 'customer', name: S.customer.name, text, photos, clientId: given || undefined }, nowMs);

    let markedTaskId = null;
    const taskId = typeof sub.taskId === 'string' ? sub.taskId : null;
    if (taskId && photos.length) {
      const t = rec.d.tasks.find((x) => x.id === taskId);
      if (t && (t.kind === 'photo' || t.kind === 'document')) {
        markedTaskId = t.id;
        if (!t.done) {
          t.done = true;
          if (rec.d.status === 'waiting_on_you') rec.d.headline = adj.headlineFor(rec.d, rec.adj);
        }
      }
    }
    touchClaim(rec, nowMs);
    if (given) S.msgByClient.set(claimId + '|' + given, m);
    queueReply(rec, { text, photoCount: photos.length, taskId, markedTaskId });
    return { status: 201, message: m, claim: view(rec), duplicate: false };
  }

  // -------------------------------------------------------------------------------------------
  // money
  // -------------------------------------------------------------------------------------------
  function receiptNo() {
    return 'R-' + String(100000 + crypto.randomInt(900000));
  }

  function failure(code) {
    const due = seed.fmtDateLong(Date.parse(S.bill.dueDate));
    const grace = seed.fmtDateLong(Date.parse(S.bill.graceUntil));
    const when = ` Your bill is due ${due}. Nothing is cancelled before ${grace}.`;
    switch (code) {
      case 'declined':
        return {
          ok: false,
          code,
          title: "Your bank didn't approve this payment",
          message: 'Nothing was charged to you, and your coverage has not changed. This happens now and then, and it is often a one-minute fix.',
          advice: 'You could pay from your checking account instead, or use a different card. Or call the number on the back of this card, then try again.' + when,
        };
      case 'insufficient':
        return {
          ok: false,
          code,
          title: "There wasn't enough money available",
          message: 'Nothing was charged to you, and your coverage has not changed. The card or account did not have enough available for this payment.',
          advice: 'You could use a different card, or pay from your checking account.' + when,
        };
      case 'expired':
        return {
          ok: false,
          code,
          title: 'This card has expired',
          message: 'Nothing was charged to you, and your coverage has not changed. The date on this card has passed.',
          advice: 'Check the date on the front of your card. If you have a new card, add it. Or pay from your checking account.' + when,
        };
      case 'network':
        return {
          ok: false,
          code,
          title: "We couldn't reach the bank",
          message: 'Nothing was charged to you, and your coverage has not changed. The connection dropped.',
          advice: 'Please try again in a minute.' + when,
        };
      default:
        return {
          ok: false,
          code: 'invalid',
          title: "We couldn't use that payment",
          message: 'Nothing was charged to you, and your coverage has not changed.',
          advice: 'Please go back to your bill and try again.',
        };
    }
  }

  function cardExpired(exp) {
    const m = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(String(exp || '').trim());
    if (!m) return false;
    let year = Number(m[2]);
    if (year < 100) year += 2000;
    const month = Number(m[1]);
    return Date.UTC(year, month, 1) <= Date.now(); // good through the end of its month
  }

  function recordFailure(clientId, method, cents, code) {
    const prior = clientId ? S.failByClient.get(clientId) : null;
    if (!prior || prior.methodLabel !== method.label) {
      const p = {
        id: 'pay_' + rid(5),
        at: new Date().toISOString(),
        cents,
        methodLabel: method.label,
        status: 'failed',
        receiptNo: '\u2014',
      };
      S.payments.unshift(p);
      S.json.payments = null;
      if (clientId) S.failByClient.set(clientId, p);
    }
    return { status: 402, body: failure(code) };
  }

  /** POST /api/bill/pay. Returns { status, body }. */
  function pay(body, idemHeader) {
    const b = isObj(body) ? body : {};
    const clientId = cleanKey(b.clientId) || cleanKey(idemHeader);
    if (clientId && S.payByClient.has(clientId)) {
      return { status: 200, body: { ok: true, payment: S.payByClient.get(clientId), bill: S.bill } };
    }
    if (S.bill.status === 'paid' && S.billPayment) {
      return { status: 200, body: { ok: true, payment: S.billPayment, bill: S.bill } };
    }
    const cents = typeof b.cents === 'string' && b.cents.trim() !== '' ? Number(b.cents) : b.cents;
    if (cents !== S.bill.totalCents) {
      const f = failure('invalid');
      f.title = "That amount doesn't match your bill";
      f.message = `Your bill is ${seed.fmtMoney(S.bill.totalCents)}. Nothing was charged to you, and your coverage has not changed.`;
      f.advice = 'Please go back to your bill and try again.';
      return { status: 400, body: f };
    }
    const method = S.methods.find((m) => m.id === b.methodId);
    if (!method) {
      const f = failure('invalid');
      f.title = "We couldn't find that way to pay";
      f.advice = 'Please choose a card or account from the list, or add a new one.';
      return { status: 400, body: f };
    }

    if (method.type === 'card' && method.exp && cardExpired(method.exp)) return recordFailure(clientId, method, cents, 'expired');
    if (method.last4 === '0002') return recordFailure(clientId, method, cents, 'declined');
    if (method.last4 === '0119') return recordFailure(clientId, method, cents, 'insufficient');
    if (method.id === 'pm_visa') {
      S.visaAttempts += 1;
      if (S.visaAttempts === 1) return recordFailure(clientId, method, cents, 'declined');
    }

    const at = new Date().toISOString();
    const payment = { id: 'pay_' + rid(5), at, cents, methodLabel: method.label, status: 'paid', receiptNo: receiptNo() };
    S.payments.unshift(payment);
    S.bill.status = 'paid';
    S.bill.paidAt = at;
    S.billPayment = payment;
    if (clientId) S.payByClient.set(clientId, payment);
    S.json.bill = null;
    S.json.payments = null;
    return { status: 200, body: { ok: true, payment, bill: S.bill } };
  }

  /** POST /api/payment-methods. Returns { status, body }. */
  function addMethod(body) {
    const b = isObj(body) ? body : {};
    const digits = (v) => String(v == null ? '' : v).replace(/[\s-]/g, '');
    const bad = (error) => ({ status: 400, body: { error } });
    const type = b.type === 'bank' || (b.type !== 'card' && b.account !== undefined && b.number === undefined) ? 'bank' : 'card';
    let method;
    if (type === 'card') {
      const number = digits(b.number);
      if (!/^\d{13,19}$/.test(number)) return bad('Card number should be 13 to 19 digits.');
      const m = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(String(b.exp || '').trim());
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return bad('Expiry should look like MM/YY.');
      if (b.cvc !== undefined && b.cvc !== null && b.cvc !== '' && !/^\d{3,4}$/.test(String(b.cvc).trim())) return bad('Security code should be 3 or 4 digits.');
      const brand = { 4: 'Visa', 5: 'Mastercard', 2: 'Mastercard', 3: 'Amex', 6: 'Discover' }[number[0]] || 'Card';
      const last4 = number.slice(-4);
      method = {
        id: 'pm_' + rid(4),
        type: 'card',
        label: `${brand} ending ${last4}`,
        last4,
        exp: m[1].padStart(2, '0') + '/' + m[2].slice(-2),
        isDefault: false,
      };
    } else {
      const account = digits(b.account);
      const routing = digits(b.routing);
      if (!/^\d{4,17}$/.test(account)) return bad('Account number should be 4 to 17 digits.');
      if (!/^\d{9}$/.test(routing)) return bad('Routing number should be 9 digits.');
      const last4 = account.slice(-4);
      method = { id: 'pm_' + rid(4), type: 'bank', label: `Bank account ending ${last4}`, last4, isDefault: false };
    }
    S.methods.push(method);
    S.json.methods = null;
    return { status: 201, body: { method } };
  }

  // -------------------------------------------------------------------------------------------
  // testing aid
  // -------------------------------------------------------------------------------------------
  function counts() {
    let messages = 0;
    let pending = 0;
    for (const r of S.recs.values()) {
      messages += r.d.messages.length;
      pending += r.pending.length;
    }
    let mediaBytes = 0;
    for (const m of S.media.values()) mediaBytes += m.buf.length;
    return {
      startedAt: S.startedAt,
      claims: S.recs.size,
      arrivedClaims: S.arrived.length,
      messages,
      pendingAdjusterActions: pending,
      media: S.media.size,
      mediaBytes,
      payments: S.payments.length,
      paymentMethods: S.methods.length,
      bill: S.bill.status,
      visaAttempts: S.visaAttempts,
    };
  }

  return {
    reset,
    meJson,
    createClaim,
    listArrived,
    getClaim,
    postMessage,
    pay,
    addMethod,
    getMedia,
    counts,
  };
}

module.exports = { createWorld };
