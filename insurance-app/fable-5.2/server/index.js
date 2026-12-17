#!/usr/bin/env node
'use strict';
/**
 * Harbor & Pine: the small server that plays the insurance company.
 *
 *   node server/index.js --port <n> [--dist <dir>] [--api-only]
 *
 * It serves the web export of the app from --dist and the API under /api/.
 * Everything lives in memory and starts fresh each time the server starts.
 * The contract is shared/types.d.ts. Node built-ins only.
 *
 * Env: HP_PACE (float, default 1) multiplies the adjuster bot's delays.
 *      HP_LOG=1 prints one line per API request to stderr.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { buildWorld } = require('../shared/world.js');

/* ------------------------------------------------------------------ */
/* settings                                                            */
/* ------------------------------------------------------------------ */

const PACE = (() => {
  const v = parseFloat(process.env.HP_PACE);
  return Number.isFinite(v) && v >= 0 ? v : 1;
})();
const VERBOSE = process.env.HP_LOG === '1';

const BODY_LIMIT = 40 * 1024 * 1024;
const BODY_HARD_STOP = BODY_LIMIT * 4; // past this we stop listening to the upload at all
const CLAIM_LATENCY_MS = 350;
const PAY_LATENCY_MS = 1200;
const BOT = { assign: 2500, firstMessage: 6000, reply: 3500 }; // ms after arrival, times HP_PACE
const FIRST_CLAIM_NUMBER = 1874;
const MAX_SANDBOXES = 400;
const MAX_PHOTO_BYTES = 600 * 1024 * 1024;
const MAX_PHOTOS_PER_REQUEST = 40;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseArgs(argv) {
  const out = {
    port: Number.isInteger(parseInt(process.env.PORT, 10)) ? parseInt(process.env.PORT, 10) : 8787,
    dist: path.resolve(__dirname, '..', 'dist'),
    apiOnly: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = String(argv[i]);
    const eq = arg.indexOf('=');
    const key = eq > 0 ? arg.slice(0, eq) : arg;
    const value = () => (eq > 0 ? arg.slice(eq + 1) : argv[++i]);
    if (key === '--port' || key === '-p') {
      const n = parseInt(value(), 10);
      if (Number.isInteger(n) && n >= 0 && n < 65536) out.port = n;
    } else if (key === '--dist') {
      const d = value();
      if (d) out.dist = path.resolve(String(d));
    } else if (key === '--api-only') {
      out.apiOnly = true;
    }
  }
  return out;
}

function logError(where, err) {
  try {
    console.error('[harbor-pine] ' + where + ': ' + (err && err.stack ? err.stack : String(err)));
  } catch (_) {
    /* nothing more to do */
  }
}

/* ------------------------------------------------------------------ */
/* small helpers: words, dates, ids                                    */
/* ------------------------------------------------------------------ */

const pad2 = (n) => (n < 10 ? '0' + n : String(n));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Only the film uses this. Its phone clock is set to 9:41 in the evening, and
 * it says by how much in the X-Clock-Offset header, so the times we write
 * ("It arrived at 9:47 pm") agree with the times the phone shows.
 * sandbox or claim → milliseconds to add to the real clock.
 */
const clockOf = new WeakMap();
function nowFor(ctx) {
  return new Date(Date.now() + ((ctx && clockOf.get(ctx)) || 0));
}
function offsetOf(req) {
  let v = req.headers['x-clock-offset'];
  if (Array.isArray(v)) v = v[0];
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= 86400000 ? Math.round(n) : 0;
}

/** "9:42 pm", in the server's own time zone (set TZ to change it) */
function clock(d) {
  const h = d.getHours();
  return (h % 12 || 12) + ':' + pad2(d.getMinutes()) + (h < 12 ? ' am' : ' pm');
}
/** "Wednesday, December 23" */
function longDay(d) {
  return WEEKDAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
}
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
/** yyyy-mm-dd → local midnight */
function parseDay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(NaN);
}
function workingDaysAhead(from, n) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left--;
  }
  return d;
}
function money(n) {
  return '$' + Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Whatever arrived, as text, without changing text that is already text. */
function asText(v) {
  if (typeof v === 'string') return v;
  if (v == null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  try {
    return JSON.stringify(v);
  } catch (_) {
    return '';
  }
}

// Ids made by this server carry the moment it started, so they never repeat
// an id a phone may still remember from an earlier run.
const BOOT = Date.now().toString(36);
let idCounter = 0;
function newId(prefix) {
  idCounter += 1;
  return prefix + '-' + BOOT + '-' + idCounter.toString(36);
}

/* ------------------------------------------------------------------ */
/* everything the company remembers (memory only)                      */
/* ------------------------------------------------------------------ */

/** install id → sandbox */
const sandboxes = new Map();
/** claim clientId → { claim, install }: one entry for every claim that ever arrived */
const claimsByClientId = new Map();
/** ArrivedClaim rows, oldest first, from every sandbox */
const arrived = [];
/** photo id → { type, buf, seed } */
const photos = new Map();
let photoBytes = 0;
let claimNumber = FIRST_CLAIM_NUMBER;

const seedWorld = buildWorld(new Date());
const PRIYA = findAdjuster('Priya Nair') || {
  name: 'Priya Nair', firstName: 'Priya', phone: '(218) 555-0142', hours: 'Weekdays 8 to 5',
};
const TOM = findAdjuster('Tom Bergstrom') || {
  name: 'Tom Bergstrom', firstName: 'Tom', phone: '(218) 555-0142', hours: 'On call this week, day and night',
};
const CUSTOMER_FIRST = seedWorld.customer.firstName;
const CUSTOMER_PHONE = seedWorld.customer.phone;
const CLAIMS_PHONE = seedWorld.company.claimsPhone;
const OFFICE_PHONE = seedWorld.company.officePhone;
const KITCHEN_CLAIM_ID = 'HP-26-01187';
const INVOICE_ASK_ID = 'ask-invoice';

function findAdjuster(name) {
  for (const c of seedWorld.claims) if (c.adjuster && c.adjuster.name === name) return c.adjuster;
  return null;
}

function newSandbox(install, offset) {
  offset = offset || 0;
  const world = buildWorld(new Date(Date.now() + offset));
  delete world.serverTime;
  const sb = {
    install,
    world,
    timers: new Set(),
    /** claimId + "\n" + clientId → Message, so a message sent twice lands once */
    messagesByClientId: new Map(),
    /** pay clientId → Payment that succeeded */
    paymentsByClientId: new Map(),
    /** claim id → how many photos came with the report */
    reportPhotos: new Map(),
    lastSeen: Date.now(),
  };
  clockOf.set(sb, offset);
  for (const claim of world.claims) clockOf.set(claim, offset);
  return sb;
}

function stopTimers(sb) {
  for (const t of sb.timers) clearTimeout(t);
  sb.timers.clear();
}

function getSandbox(install, offset) {
  let sb = sandboxes.get(install);
  if (!sb) {
    sb = newSandbox(install, offset);
    sandboxes.set(install, sb);
    if (sandboxes.size > MAX_SANDBOXES) forgetOldestSandbox(install);
  }
  sb.lastSeen = Date.now();
  return sb;
}

function forgetOldestSandbox(keep) {
  let oldest = null;
  for (const sb of sandboxes.values()) {
    if (sb.install === keep || sb.install === 'main') continue;
    if (!oldest || sb.lastSeen < oldest.lastSeen) oldest = sb;
  }
  if (oldest) {
    stopTimers(oldest);
    sandboxes.delete(oldest.install);
  }
}

function resetSandbox(install) {
  const old = sandboxes.get(install);
  if (old) stopTimers(old);
  const sb = newSandbox(install, old ? clockOf.get(old) : 0);
  sandboxes.set(install, sb);
  return sb;
}

function installOf(req, query) {
  let v = req.headers['x-install'];
  if (Array.isArray(v)) v = v[0];
  if (!v && query) v = query.get('install');
  v = typeof v === 'string' ? v.trim().slice(0, 120) : '';
  return v || 'main';
}

/** Newest first by filedAt; of two filed at the same moment, the later arrival first. */
function snapshotOf(sb) {
  const claims = sb.world.claims
    .map((claim, i) => ({ claim, i, t: Date.parse(claim.filedAt) || 0 }))
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .map((x) => x.claim);
  return {
    serverTime: nowFor(sb).toISOString(),
    company: sb.world.company,
    customer: sb.world.customer,
    policies: sb.world.policies,
    claims,
    bill: sb.world.bill,
  };
}

/* ------------------------------------------------------------------ */
/* photos                                                              */
/* ------------------------------------------------------------------ */

function loadSeedPhotos() {
  const dir = path.join(__dirname, 'seed-photos');
  for (const id of ['seed-ceiling-1', 'seed-ceiling-2', 'seed-boat-1']) {
    let buf;
    try {
      buf = fs.readFileSync(path.join(dir, id + '.svg'));
    } catch (err) {
      logError('seed photo ' + id, err);
      buf = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">' +
          '<rect width="800" height="600" fill="#F4EEE1"/>' +
          '<rect x="40" y="40" width="720" height="520" rx="24" fill="none" stroke="#16382B" stroke-width="6"/></svg>',
      );
    }
    photos.set(id, { type: 'image/svg+xml', buf, seed: true });
  }
}

function sniffImageType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (buf.length >= 6 && buf.toString('latin1', 0, 3) === 'GIF') return 'image/gif';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp') {
    const brand = buf.toString('latin1', 8, 12);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    return 'image/heic';
  }
  const head = buf.toString('utf8', 0, Math.min(buf.length, 400)).trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml';
  return null;
}

/** "data:image/jpeg;base64,..." (or bare base64) → { type, buf }, or null if there is no picture in it. */
function decodeDataUrl(s) {
  if (typeof s !== 'string' || !s) return null;
  let type = '';
  let buf;
  if (/^data:/i.test(s)) {
    const comma = s.indexOf(',');
    if (comma < 0) return null;
    const meta = s.slice(5, comma).split(';').map((x) => x.trim().toLowerCase());
    type = meta[0] || '';
    const data = s.slice(comma + 1);
    if (meta.indexOf('base64') > 0) {
      buf = Buffer.from(data, 'base64');
    } else {
      let text = data;
      try {
        text = decodeURIComponent(data);
      } catch (_) {
        /* keep it as it came */
      }
      buf = Buffer.from(text, 'utf8');
    }
  } else if (/^[A-Za-z0-9+/=_\-\s]+$/.test(s.slice(0, 256))) {
    buf = Buffer.from(s, 'base64');
  } else {
    return null; // a blob: or file: address means nothing to us
  }
  if (!buf || buf.length === 0) return null;
  if (!/^image\/[a-z0-9.+-]+$/.test(type)) type = sniffImageType(buf) || 'application/octet-stream';
  return { type, buf };
}

function putPhoto(id, photo) {
  photos.set(id, { type: photo.type, buf: photo.buf, seed: false });
  photoBytes += photo.buf.length;
  if (photoBytes > MAX_PHOTO_BYTES) {
    // A demo that runs for days: let the oldest uploads go first.
    for (const [oldId, old] of photos) {
      if (photoBytes <= MAX_PHOTO_BYTES) break;
      if (old.seed || oldId === id) continue;
      photos.delete(oldId);
      photoBytes -= old.buf.length;
    }
  }
}

/** UploadPhoto[] → PhotoRef[]; the phone's own photo ids are kept whenever they can be. */
function storePhotos(list) {
  const refs = [];
  if (!Array.isArray(list)) return refs;
  for (const item of list.slice(0, MAX_PHOTOS_PER_REQUEST)) {
    try {
      if (!item || typeof item !== 'object') continue;
      const photo = decodeDataUrl(item.dataUrl);
      if (!photo) continue;
      let id = typeof item.id === 'string' && /^[A-Za-z0-9_.~-]{1,120}$/.test(item.id) ? item.id : newId('ph');
      const existing = photos.get(id);
      if (existing && (existing.seed || !existing.buf.equals(photo.buf))) id = newId('ph');
      if (refs.some((r) => r.id === id)) continue;
      if (!photos.has(id)) putPhoto(id, photo);
      refs.push({ id, url: '/api/photos/' + id });
    } catch (err) {
      logError('photo', err);
    }
  }
  return refs;
}

/* ------------------------------------------------------------------ */
/* claims                                                              */
/* ------------------------------------------------------------------ */

function cleanOthers(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { none: true };
  const out = { none: false };
  for (const key of ['otherDriver', 'passengers', 'witness', 'police']) {
    if (o[key] != null) out[key] = Boolean(o[key]);
  }
  if (typeof o.details === 'string') out.details = o.details;
  const anyone = Boolean(out.otherDriver || out.passengers || out.witness || out.police || out.details);
  out.none = typeof o.none === 'boolean' ? o.none : !anyone;
  return out;
}

function addTimeline(claim, title, detail, at) {
  const entry = { id: newId('tl'), at: at || nowFor(claim).toISOString(), title };
  if (detail) entry.detail = detail;
  claim.timeline.push(entry);
  return entry;
}

function say(claim, from, name, text) {
  const message = { id: newId('msg'), from, name, text, at: nowFor(claim).toISOString(), photos: [] };
  claim.messages.push(message);
  return message;
}

function sayAsAdjuster(claim, text) {
  return say(claim, 'adjuster', claim.adjuster.name, text);
}

/** Run `fn` later, as the bot. Timers die with their sandbox when it is reset. */
function later(sb, ms, fn) {
  const t = setTimeout(() => {
    sb.timers.delete(t);
    try {
      fn();
    } catch (err) {
      logError('adjuster bot', err);
    }
  }, Math.max(0, Math.round(ms * PACE)));
  sb.timers.add(t);
}

/**
 * Make the claim, put it everywhere it belongs and start its adjuster.
 * Synchronous on purpose: between "have we seen this clientId?" and "now we
 * have" nothing else can run, so a claim sent twice still arrives once.
 */
function createClaim(sb, body, clientId) {
  const now = nowFor(sb);
  const nowIso = now.toISOString();

  const policyId = ['home', 'auto', 'boat', 'other'].indexOf(body.policyId) >= 0 ? body.policyId : 'other';
  const what = asText(body.what);
  const where = asText(body.where);
  const when = asText(body.when);
  const note = asText(body.note);
  const title = asText(body.title).trim() ? asText(body.title) : what.trim() ? what : 'New claim';
  const safe = ['ok', 'hurt', 'unknown'].indexOf(body.safe) >= 0 ? body.safe : 'unknown';

  // When June pressed Send. A phone clock that runs ahead cannot put it in the future.
  let written = null;
  if ((typeof body.writtenAt === 'string' && body.writtenAt.trim()) || typeof body.writtenAt === 'number') {
    written = new Date(body.writtenAt);
  }
  if (!written || isNaN(written.getTime()) || written.getTime() > now.getTime()) written = now;

  const refs = storePhotos(body.photos);
  const id = 'HP-' + pad2(now.getFullYear() % 100) + '-' + String(claimNumber++).padStart(5, '0');

  const claim = {
    id,
    clientId,
    policyId,
    title,
    what,
    where,
    when,
    note,
    safe,
    others: cleanOthers(body.others),
    filedAt: written.toISOString(),
    status: 'received',
    statusLine: 'We have your claim. It arrived at ' + clock(now) + '.',
    nextLine: 'An adjuster will pick it up in the next few minutes and message you here.',
    waitingOn: 'us',
    timeline: [],
    messages: [],
    photos: refs,
  };
  clockOf.set(claim, clockOf.get(sb) || 0);

  const waited = now.getTime() - written.getTime() > 60 * 1000;
  addTimeline(
    claim,
    'You reported it',
    waited
      ? 'Written on your phone at ' +
          clock(written) +
          (sameDay(written, now) ? '' : ' on ' + longDay(written)) +
          '. It reached us at ' +
          clock(now) +
          '.'
      : undefined,
    written.toISOString(),
  );
  addTimeline(claim, 'Harbor & Pine received it', undefined, nowIso);
  say(
    claim,
    'company',
    'Harbor & Pine',
    'We have your claim, number ' +
      id +
      ". You don't need to do anything else right now. An adjuster will message you here shortly.",
  );

  sb.world.claims.unshift(claim);
  sb.reportPhotos.set(id, refs.length);
  claimsByClientId.set(clientId, { claim, install: sb.install });
  arrived.push({
    id,
    clientId,
    what,
    where,
    when,
    note,
    policyId,
    title,
    photos: refs.length,
    writtenAt: typeof body.writtenAt === 'string' && body.writtenAt ? body.writtenAt : nowIso,
    receivedAt: nowIso,
    install: sb.install,
  });

  later(sb, BOT.assign, () => assignAdjuster(claim));
  later(sb, BOT.firstMessage, () => firstQuestion(sb, claim));
  return claim;
}

/* ------------------------------------------------------------------ */
/* the adjuster bot                                                    */
/* ------------------------------------------------------------------ */

function adjusterFor(policyId) {
  return Object.assign({}, policyId === 'auto' || policyId === 'boat' ? TOM : PRIYA);
}

function assignAdjuster(claim) {
  if (claim.adjuster) return;
  const adj = adjusterFor(claim.policyId);
  claim.adjuster = adj;
  if (claim.status === 'received') claim.status = 'assigned';
  claim.statusLine = adj.name + ' has your claim.';
  claim.nextLine = adj.firstName + ' is reading your report now and will message you here.';
  addTimeline(claim, adj.name + ' took your claim');
}

/** +6 s: the adjuster's first message, which always ends in one question. */
function firstQuestion(sb, claim) {
  if (!claim.adjuster) assignAdjuster(claim);
  const adj = claim.adjuster;
  const first = adj.firstName;
  const photoCount = sb.reportPhotos.get(claim.id) || 0;

  const parts = [CUSTOMER_FIRST + ', this is ' + adj.name + ' at Harbor & Pine.'];
  if (claim.safe === 'hurt') {
    parts.push("I'm sorry someone is hurt. If you haven't called 911 yet, do that first. I'll be here.");
  }
  parts.push(
    photoCount > 1
      ? 'I have your report and your photos.'
      : photoCount === 1
        ? 'I have your report and your photo.'
        : 'I have your report.',
  );

  let ask;
  let nextLine;
  let asked;
  if (claim.policyId === 'auto') {
    if (claim.safe === 'ok') parts.push("I'm glad no one is hurt.");
    else if (claim.safe !== 'hurt') parts.push('I hope everyone is all right.');
    const words = claim.what + ' ' + claim.title;
    if (/deer|animal|moose|dog/i.test(words)) {
      parts.push(
        (/deer/i.test(words) ? 'Hitting a deer is covered.' : 'Hitting an animal is covered.') +
          ' You pay the first $250 and we pay the rest.',
      );
      claim.deductible = 250;
    } else if (/glass|windshield/i.test(words)) {
      parts.push('Glass is covered and you pay nothing for it.');
      claim.deductible = 0;
    } else {
      parts.push('Damage to your car from a crash is covered. You pay the first $500 and we pay the rest.');
      claim.deductible = 500;
    }
    parts.push('One question: is the car safe to drive?');
    ask = {
      title: 'Tell ' + first + ' if the car is safe to drive',
      detail: "If it isn't, he will send a tow truck. The tow is covered.",
      quickReplies: ['Yes, it drives', 'No, it needs a tow'],
    };
    nextLine = 'Once you answer, ' + first + ' will send a tow truck or plan the repair with you.';
    asked = first + ' asked if the car is safe to drive';
  } else if (claim.policyId === 'boat') {
    parts.push('One question first: is the boat secure where it is, out of the water or tied up safely?');
    claim.deductible = 500;
    ask = {
      title: 'Tell ' + first + ' if the boat is secure',
      detail: "If it isn't, he will send someone to move it. Moving it to safety is covered.",
      quickReplies: ["Yes, it's secure", 'No, it needs moving'],
    };
    nextLine = 'Once you answer, ' + first + ' will send help to move the boat or plan the repair with you.';
    asked = first + ' asked if the boat is secure';
  } else if (claim.policyId === 'home') {
    parts.push(
      "If water is still coming in, or the house isn't safe to sleep in tonight, I can send Northshore Restoration right now. Emergency work to stop more damage is covered. Is the house safe to stay in tonight?",
    );
    claim.deductible = 1500;
    ask = {
      title: 'Tell ' + first + ' if the house is safe to stay in tonight',
      detail: "If it isn't, she will send Northshore Restoration right away. Emergency work is covered.",
      quickReplies: ["Yes, we're fine tonight", 'No, we need help now'],
    };
    nextLine = 'Once you answer, ' + first + ' will send help right away or plan a visit for tomorrow morning.';
    asked = first + ' asked if the house is safe tonight';
  } else {
    parts.push("I'd like to call you to go through it. Is this a good number: " + CUSTOMER_PHONE + '?');
    ask = {
      title: 'Tell ' + first + ' how to reach you',
      detail: 'She would like to go through your report with you, by phone or here in messages.',
      quickReplies: ['Yes, call me', 'Message me here instead'],
    };
    nextLine = 'Once you answer, ' + first + ' will call you or carry on here, whichever you choose.';
    asked = first + ' asked how to reach you';
  }

  const message = sayAsAdjuster(claim, parts.join(' '));
  claim.status = 'reviewing';
  claim.waitingOn = 'you';
  claim.ask = {
    id: newId('ask'),
    title: ask.title,
    detail: ask.detail,
    kind: 'reply',
    quickReplies: ask.quickReplies,
    askedAt: message.at,
  };
  claim.statusLine = first + ' has a question for you.';
  claim.nextLine = nextLine;
  addTimeline(claim, asked, undefined, message.at);
}

/** What the adjuster does with the answer to the first question. */
function answerTo(claim, text) {
  const first = claim.adjuster.firstName;
  // Phones type curly apostrophes; the patterns below expect straight ones.
  const t = text.replace(/[\u2018\u2019\u02BC]/g, "'");

  if (claim.policyId === 'auto') {
    if (/tow|no\b|not|won'?t|can'?t/i.test(t)) {
      return {
        text:
          "A tow truck is on its way: Lakeside Towing, about 25 minutes. The tow is covered, so you pay nothing for it. If you are close to the road, wait in the car with your seat belt on. I'll call you at 9 tomorrow morning about the repair.",
        statusLine: 'A tow truck is on its way. About 25 minutes.',
        nextLine: first + ' will call you at 9 tomorrow morning about the repair.',
        timeline: ['Tow truck sent', 'Lakeside Towing, about 25 minutes. Covered.'],
      };
    }
    return {
      text:
        "Good. Drive home slowly, and stay off the highway if a headlight is out. I'll call you at 9 tomorrow morning to book the repair at a shop you choose. Nothing more is needed from you for now.",
      statusLine: first + ' has what he needs for now.',
      nextLine: first + ' will call you at 9 tomorrow morning to book the repair.',
      timeline: ['Call planned for 9 tomorrow morning', first + ' will book the repair at a shop you choose.'],
    };
  }

  if (claim.policyId === 'boat') {
    if (/no\b|not|mov|help|can'?t|isn'?t|drift|sink|loose/i.test(t)) {
      return {
        text:
          "Tamarack Marine is on the way to move it and tie it up safely, about 45 minutes. Moving the boat to safety is covered, so you pay nothing for it. Stay off the boat until they arrive. I'll call you at 9 tomorrow morning about the repair.",
        statusLine: 'Help is on its way to secure the boat. About 45 minutes.',
        nextLine: first + ' will call you at 9 tomorrow morning about the repair.',
        timeline: ['Boat crew sent', 'Tamarack Marine, about 45 minutes. Covered.'],
      };
    }
    return {
      text:
        "Good. Leave it where it is and don't run the motor. I'll call you at 9 tomorrow morning to plan the repair. Nothing more is needed from you for now.",
      statusLine: first + ' has what he needs for now.',
      nextLine: first + ' will call you at 9 tomorrow morning to plan the repair.',
      timeline: ['Call planned for 9 tomorrow morning', first + ' will plan the repair with you.'],
    };
  }

  if (claim.policyId === 'home') {
    if (/no\b|help|not/i.test(t)) {
      return {
        text:
          "Northshore Restoration is on the way, about 40 minutes. Turn the water off at the main if you can do it safely. I'll come by tomorrow morning.",
        statusLine: 'Northshore Restoration is on its way. About 40 minutes.',
        nextLine: first + ' will come by tomorrow morning.',
        timeline: ['Emergency crew sent', 'Northshore Restoration, about 40 minutes. Covered.'],
      };
    }
    return {
      text:
        "Good. Keep any damaged things for now and take photos if you can. I'll come by tomorrow morning. Is 10 all right?",
      statusLine: first + ' has what she needs for now.',
      nextLine: first + ' will come by tomorrow morning, around 10.',
      timeline: ['Visit planned for tomorrow morning', first + ' will come by around 10.'],
    };
  }

  if (/message|here|text|write|no\b|not|don'?t/i.test(t)) {
    return {
      text:
        "That's fine, we can do it here. I'll read your report properly and message you by 10 tomorrow morning with what happens next. Nothing more is needed from you for now.",
      statusLine: first + ' has what she needs for now.',
      nextLine: first + ' will message you here by 10 tomorrow morning.',
      timeline: null,
    };
  }
  return {
    text:
      "Good. I'll call you on " +
      CUSTOMER_PHONE +
      ' at 9 tomorrow morning. It takes about ten minutes. Nothing more is needed from you for now.',
    statusLine: first + ' has what she needs for now.',
    nextLine: first + ' will call you at 9 tomorrow morning on ' + CUSTOMER_PHONE + '.',
    timeline: ['Call planned for 9 tomorrow morning', first + ' will go through your report with you.'],
  };
}

function questionAgain(claim) {
  if (claim.policyId === 'auto') return 'is the car safe to drive?';
  if (claim.policyId === 'boat') return 'is the boat secure where it is?';
  if (claim.policyId === 'home') return 'is the house safe to stay in tonight?';
  return 'is ' + CUSTOMER_PHONE + ' a good number to call you on?';
}

/** A message from June just landed on this claim. Decide what happens 3.5 s from now. */
function onCustomerMessage(sb, claim, message) {
  const ask = claim.ask;
  const hasPhoto = message.photos.length > 0;
  const hasWords = message.text.trim().length > 0;

  // The kitchen claim: Priya is waiting for a photo of the plumber's invoice.
  if (ask && claim.id === KITCHEN_CLAIM_ID && ask.id === INVOICE_ASK_ID) {
    if (!hasPhoto) {
      later(sb, BOT.reply, () =>
        sayAsAdjuster(
          claim,
          'Thanks, ' +
            CUSTOMER_FIRST +
            ". I still need the photo of the plumber's invoice when you have a moment. The paper copy is fine, just lay it flat.",
        ),
      );
      return;
    }
    const by = WEEKDAYS[workingDaysAhead(nowFor(claim), 2).getDay()];
    delete claim.ask;
    claim.waitingOn = 'us';
    claim.status = 'reviewing';
    claim.statusLine = 'Priya has everything she needs. She is checking the repair estimate.';
    claim.nextLine = "You'll hear from her by " + by + '. Then $4,980 goes to your bank account.';
    addTimeline(claim, "You sent the plumber's invoice", undefined, message.at);
    later(sb, BOT.reply, () =>
      sayAsAdjuster(
        claim,
        'Got it, ' +
          CUSTOMER_FIRST +
          ". That is the one I needed, thank you. I'll approve Kessler's estimate by " +
          by +
          ". $6,480 for the repair, less your $1,500, so $4,980 goes to your bank account. One honest note: the plumber's own bill isn't covered. Fixing the pipe that failed is yours to pay; the damage it did is ours.",
      ),
    );
    return;
  }

  // The first question on a new claim.
  if (ask && ask.kind === 'reply' && claim.adjuster) {
    const first = claim.adjuster.firstName;
    if (!hasWords) {
      // A photo with no words is not an answer; thank her and ask again.
      later(sb, BOT.reply, () =>
        sayAsAdjuster(
          claim,
          'Thanks, ' +
            CUSTOMER_FIRST +
            ". I've added that to the claim. I still need your answer to one thing: " +
            questionAgain(claim),
        ),
      );
      return;
    }
    const outcome = answerTo(claim, message.text);
    delete claim.ask;
    claim.waitingOn = 'us';
    claim.statusLine = first + ' is reading your answer.';
    claim.nextLine = first + ' will reply here in a moment.';
    later(sb, BOT.reply, () => {
      const reply = sayAsAdjuster(claim, outcome.text);
      claim.statusLine = outcome.statusLine;
      claim.nextLine = outcome.nextLine;
      if (outcome.timeline) addTimeline(claim, outcome.timeline[0], outcome.timeline[1], reply.at);
    });
    return;
  }

  // Any other ask (none exist today): a message answers it.
  if (ask) {
    if (ask.kind === 'photo' && !hasPhoto) {
      /* still waiting for the photo */
    } else {
      delete claim.ask;
      claim.waitingOn = 'us';
    }
  }

  // Nothing was being asked: a polite, honest holding reply, from whoever
  // has the claim at the moment the message arrives.
  const hasAdjuster = Boolean(claim.adjuster);
  later(sb, BOT.reply, () => {
    if (hasAdjuster) {
      sayAsAdjuster(
        claim,
        'Thanks, ' +
          CUSTOMER_FIRST +
          ". I've read your message and added it to the claim. I'll answer properly within the working day, sooner if it's urgent. You can always call me on " +
          CLAIMS_PHONE +
          '.',
      );
    } else {
      say(
        claim,
        'company',
        'Harbor & Pine',
        'Thanks, ' +
          CUSTOMER_FIRST +
          ". We've read your message and added it to the claim. Your adjuster will answer properly within the working day, sooner if it's urgent. You can always call us on " +
          CLAIMS_PHONE +
          '.',
      );
    }
  });
}

/* ------------------------------------------------------------------ */
/* paying the bill                                                     */
/* ------------------------------------------------------------------ */

function payFailure(code, message) {
  return { ok: false, code, message, charged: false };
}

function declinedMessage(bill, cardName, today) {
  const due = parseDay(bill.dueDate);
  today = today || new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let tail;
  if (isNaN(due.getTime())) {
    tail = 'Your insurance has not changed.';
  } else if (due.getTime() >= start.getTime()) {
    tail = 'Your insurance has not changed, and this bill is not due until ' + longDay(due) + '.';
  } else {
    // only on a server left running past the due date
    tail =
      'Your insurance has not changed. This bill was due on ' +
      longDay(due) +
      ', so please try another way to pay or call us on ' +
      OFFICE_PHONE +
      '.';
  }
  return 'Your bank did not approve the ' + cardName + '. Nothing was charged. ' + tail;
}

/** → { digits } or { error } */
function checkNewCard(card) {
  const c = card && typeof card === 'object' ? card : {};
  const digits = asText(c.number).replace(/[\s-]/g, '');
  if (!digits) return { error: 'The card number is missing. Nothing was charged.' };
  if (!/^\d+$/.test(digits)) return { error: 'The card number should only have digits. Nothing was charged.' };
  if (digits.length < 13) return { error: 'The card number looks too short. Nothing was charged.' };
  if (digits.length > 19) return { error: 'The card number looks too long. Nothing was charged.' };

  const now = new Date();
  const exp = asText(c.exp).trim();
  const m = /^(\d{1,2})\s*[/-]\s*(\d{2}|\d{4})$/.exec(exp) || /^(\d{2})(\d{2})$/.exec(exp);
  const month = m ? Number(m[1]) : 0;
  if (!m || month < 1 || month > 12) {
    const example = pad2(now.getMonth() + 1) + '/' + pad2((now.getFullYear() + 3) % 100);
    return { error: 'The expiry date should look like MM/YY, for example ' + example + '. Nothing was charged.' };
  }
  const year = Number(m[2]) < 100 ? 2000 + Number(m[2]) : Number(m[2]);
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
    return { error: 'That expiry date has already passed. Nothing was charged.' };
  }

  if (!/^\d{5}$/.test(asText(c.zip).trim())) {
    return { error: 'The ZIP code needs five digits. Nothing was charged.' };
  }
  return { digits };
}

/** → [httpStatus, PayResponse]. Runs in one go, so a bill can only be paid once. */
function pay(sb, body) {
  const bill = sb.world.bill;
  const clientId = typeof body.clientId === 'string' ? body.clientId : '';

  const before = clientId ? sb.paymentsByClientId.get(clientId) : null;
  if (before) return [200, { ok: true, payment: before, bill }];

  if (bill.status === 'paid') {
    const paid = bill.paid;
    const on = paid ? new Date(paid.date) : null;
    return [
      409,
      payFailure(
        'already_paid',
        'This bill is already paid.' +
          (paid && on && !isNaN(on.getTime())
            ? ' You paid ' + money(paid.amount) + ' on ' + MONTHS[on.getMonth()] + ' ' + on.getDate() + '.'
            : '') +
          ' Nothing more was charged.',
      ),
    ];
  }

  const methodId = asText(body.methodId);
  let method;
  let newMethod = null;
  if (methodId === 'new-card') {
    const check = checkNewCard(body.newCard);
    if (check.error) return [402, payFailure('invalid', check.error)];
    const last4 = check.digits.slice(-4);
    if (last4 === '0002') return [402, payFailure('declined', declinedMessage(bill, 'card ending ' + last4, nowFor(sb)))];
    let id = 'card-' + last4;
    while (bill.methods.some((x) => x.id === id)) id += '-new';
    newMethod = { id, kind: 'card', label: 'Card ending ' + last4, detail: 'Added today', isDefault: true };
    method = newMethod;
  } else {
    method = bill.methods.find((x) => x.id === methodId);
    if (!method) return [402, payFailure('invalid', 'We could not find that way to pay. Nothing was charged.')];
    if (method.id === 'card-4417') return [402, payFailure('declined', declinedMessage(bill, method.label, nowFor(sb)))];
  }

  let confirmation;
  do {
    confirmation = 'HP-PAY-' + String(100000 + Math.floor(Math.random() * 900000));
  } while (bill.history.some((p) => p.confirmation === confirmation));
  const payment = {
    id: 'pay-' + confirmation.slice(-6),
    date: nowFor(sb).toISOString(),
    amount: bill.amountDue,
    method: method.label,
    confirmation,
  };
  if (newMethod) {
    for (const x of bill.methods) x.isDefault = false;
    bill.methods.push(newMethod);
  }
  bill.status = 'paid';
  bill.paid = payment;
  bill.history.unshift(payment);
  if (clientId) sb.paymentsByClientId.set(clientId, payment);
  return [200, { ok: true, payment, bill }];
}

/* ------------------------------------------------------------------ */
/* http plumbing                                                       */
/* ------------------------------------------------------------------ */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, X-Install',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Max-Age': '86400',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body, extra) {
  if (res.headersSent || res.writableEnded || res.destroyed) return;
  const buf = Buffer.from(JSON.stringify(body), 'utf8');
  res.writeHead(
    status,
    Object.assign(
      { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store' },
      CORS,
      extra || {},
    ),
  );
  res.end(buf);
}

function sendPlain(res, status, type, text, extra) {
  if (res.headersSent || res.writableEnded || res.destroyed) return;
  const buf = Buffer.from(text, 'utf8');
  res.writeHead(
    status,
    Object.assign(
      { 'Content-Type': type, 'Content-Length': buf.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      extra || {},
    ),
  );
  res.end(buf);
}

/**
 * The whole request body, up to BODY_LIMIT. Past the limit we keep listening
 * (and throwing the bytes away) so the sender gets a proper answer instead of
 * a dropped connection.
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    let settled = false;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(value);
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) {
        tooBig = true;
        chunks.length = 0;
        if (size > BODY_HARD_STOP) {
          finish(new HttpError(413, 'too_large'));
          req.destroy();
        }
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooBig) finish(new HttpError(413, 'too_large'));
      else finish(null, Buffer.concat(chunks));
    });
    req.on('error', (err) => finish(new HttpError(400, 'The upload stopped: ' + (err && err.message))));
    req.on('close', () => finish(new HttpError(400, 'The upload stopped before it was complete')));
  });
}

/** The body as a plain object. Empty body → {}. Anything else that is not a JSON object → 400. */
async function readJson(req) {
  const buf = await readBody(req);
  let text = buf.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (!text.trim()) return {};
  let value;
  try {
    value = JSON.parse(text);
  } catch (_) {
    throw new HttpError(400, 'The body is not valid JSON');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'The body must be a JSON object');
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* the API                                                             */
/* ------------------------------------------------------------------ */

async function handleApi(req, res, pathname, query) {
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const route = pathname.replace(/\/+$/, '') || '/api';

  if (method === 'OPTIONS') {
    res.writeHead(204, Object.assign({ 'Content-Length': '0', 'Access-Control-Allow-Private-Network': 'true' }, CORS));
    res.end();
    return;
  }

  try {
    if (route === '/api/health') {
      if (method !== 'GET') return notAllowed(res, 'GET');
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }

    if (route === '/api/me') {
      if (method !== 'GET') return notAllowed(res, 'GET');
      return sendJson(res, 200, snapshotOf(getSandbox(installOf(req, query), offsetOf(req))));
    }

    if (route === '/api/claims') {
      if (method === 'GET') return sendJson(res, 200, arrived);
      if (method !== 'POST') return notAllowed(res, 'GET, POST');
      const body = await readJson(req);
      // From here to the end of createClaim nothing waits, so two copies of
      // the same claim racing each other still make exactly one claim.
      const clientId = typeof body.clientId === 'number' ? String(body.clientId) : body.clientId;
      if (typeof clientId !== 'string' || !clientId.trim()) {
        return sendJson(res, 400, { ok: false, error: 'clientId is required' });
      }
      let entry = claimsByClientId.get(clientId);
      const duplicate = Boolean(entry);
      if (!entry) {
        const sb = getSandbox(installOf(req, query), offsetOf(req));
        entry = { claim: createClaim(sb, body, clientId) };
      }
      await sleep(CLAIM_LATENCY_MS);
      return sendJson(res, 200, { ok: true, duplicate, claim: entry.claim });
    }

    const messageRoute = /^\/api\/claims\/([^/]+)\/messages$/.exec(route);
    if (messageRoute) {
      if (method !== 'POST') return notAllowed(res, 'POST');
      const body = await readJson(req);
      let claimId = messageRoute[1];
      try {
        claimId = decodeURIComponent(claimId);
      } catch (_) {
        /* use it as it came */
      }
      const sb = getSandbox(installOf(req, query), offsetOf(req));
      const claim = sb.world.claims.find((c) => c.id === claimId);
      if (!claim) return sendJson(res, 404, { ok: false, error: 'No such claim' });
      const clientId = typeof body.clientId === 'number' ? String(body.clientId) : body.clientId;
      if (typeof clientId !== 'string' || !clientId.trim()) {
        return sendJson(res, 400, { ok: false, error: 'clientId is required' });
      }
      const key = claim.id + '\n' + clientId;
      let message = sb.messagesByClientId.get(key);
      if (!message) {
        const refs = storePhotos(body.photos);
        message = {
          id: newId('msg'),
          clientId,
          from: 'you',
          name: 'You',
          text: asText(body.text),
          at: nowFor(claim).toISOString(),
          photos: refs,
        };
        claim.messages.push(message);
        for (const ref of refs) {
          if (!claim.photos.some((p) => p.id === ref.id)) claim.photos.push({ id: ref.id, url: ref.url });
        }
        sb.messagesByClientId.set(key, message);
        onCustomerMessage(sb, claim, message);
      }
      return sendJson(res, 200, { ok: true, message });
    }

    if (route === '/api/pay') {
      if (method !== 'POST') return notAllowed(res, 'POST');
      let body;
      try {
        body = await readJson(req);
      } catch (err) {
        const status = err instanceof HttpError ? err.status : 400;
        return sendJson(res, status, payFailure('invalid', 'We could not read that payment. Nothing was charged.'));
      }
      const install = installOf(req, query);
      await sleep(PAY_LATENCY_MS);
      const result = pay(getSandbox(install, offsetOf(req)), body);
      return sendJson(res, result[0], result[1]);
    }

    if (route === '/api/reset') {
      if (method !== 'POST') return notAllowed(res, 'POST');
      try {
        await readBody(req);
      } catch (_) {
        /* the body does not matter here */
      }
      resetSandbox(installOf(req, query));
      return sendJson(res, 200, { ok: true });
    }

    const photoRoute = /^\/api\/photos\/([^/]+)$/.exec(route);
    if (photoRoute) {
      if (method !== 'GET') return notAllowed(res, 'GET');
      let id = photoRoute[1];
      try {
        id = decodeURIComponent(id);
      } catch (_) {
        /* use it as it came */
      }
      const photo = photos.get(id);
      if (!photo) return sendJson(res, 404, { ok: false, error: 'No such photo' });
      res.writeHead(
        200,
        Object.assign({}, CORS, {
          'Content-Type': photo.type,
          'Content-Length': photo.buf.length,
          'Cache-Control': photo.seed ? 'public, max-age=86400' : 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'cross-origin',
          // A photo is only ever a picture, even when someone opens it in a tab of its own.
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        }),
      );
      res.end(photo.buf);
      return;
    }

    return sendJson(res, 404, { ok: false, error: 'Not found' });
  } catch (err) {
    if (err instanceof HttpError) {
      if (err.status === 413) {
        return sendJson(res, 413, {
          ok: false,
          error: 'too_large',
          message: 'That is too much to send at once. The limit is 40 MB.',
        });
      }
      return sendJson(res, err.status, { ok: false, error: err.message });
    }
    logError(req.method + ' ' + pathname, err);
    return sendJson(res, 500, { ok: false, error: 'Something went wrong on our side' });
  }
}

function notAllowed(res, allow) {
  return sendJson(res, 405, { ok: false, error: 'Method not allowed' }, { Allow: allow + ', OPTIONS' });
}

/* ------------------------------------------------------------------ */
/* the app's files                                                     */
/* ------------------------------------------------------------------ */

const TEXT = '; charset=utf-8';
const CONTENT_TYPES = {
  '.html': 'text/html' + TEXT,
  '.js': 'text/javascript' + TEXT,
  '.mjs': 'text/javascript' + TEXT,
  '.css': 'text/css' + TEXT,
  '.json': 'application/json' + TEXT,
  '.map': 'application/json' + TEXT,
  '.webmanifest': 'application/manifest+json' + TEXT,
  '.txt': 'text/plain' + TEXT,
  '.xml': 'application/xml' + TEXT,
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
};
const SQUEEZABLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.txt', '.xml', '.svg', '.ttf', '.otf']);
const SQUEEZE_MAX = 24 * 1024 * 1024;
/** absolute path → { tag, buf }: each file is gzipped once, then kept */
const gzipCache = new Map();

const BUILD_FIRST_PAGE =
  '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Harbor &amp; Pine</title></head>' +
  '<body style="font-family: system-ui, sans-serif; background: #F4EEE1; color: #16382B; padding: 2rem; line-height: 1.5">' +
  '<h1>Harbor &amp; Pine</h1>' +
  '<p>The app has not been built yet. Run <code>./build</code> first, then load this page again.</p>' +
  '<p>The API is running: <a href="/api/health" style="color: #16382B">/api/health</a></p>' +
  '</body></html>\n';

async function statFile(file) {
  try {
    const st = await fs.promises.stat(file);
    return st.isFile() ? st : null;
  } catch (_) {
    return null;
  }
}

function gzipOnce(file, tag) {
  const hit = gzipCache.get(file);
  if (hit && hit.tag === tag) return Promise.resolve(hit.buf);
  return fs.promises.readFile(file).then(
    (raw) =>
      new Promise((resolve, reject) => {
        zlib.gzip(raw, { level: 6 }, (err, buf) => {
          if (err) return reject(err);
          gzipCache.set(file, { tag, buf });
          resolve(buf);
        });
      }),
  );
}

async function serveStatic(req, res, rawPath, dist) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendPlain(res, 405, 'text/plain' + TEXT, 'Method not allowed\n', { Allow: 'GET, HEAD' });
  }

  let rel;
  try {
    rel = decodeURIComponent(rawPath);
  } catch (_) {
    return sendPlain(res, 400, 'text/plain' + TEXT, 'Bad request\n');
  }
  if (rel.indexOf('\0') >= 0) return sendPlain(res, 400, 'text/plain' + TEXT, 'Bad request\n');
  // Resolve "." and ".." against "/" first, so nothing can climb out of dist.
  rel = path.posix.normalize('/' + rel.replace(/\\/g, '/'));
  const abs = path.join(dist, rel);
  if (abs !== dist && !abs.startsWith(dist + path.sep)) {
    return sendPlain(res, 404, 'text/plain' + TEXT, 'Not found\n');
  }

  const tries = rel.endsWith('/') ? [path.join(abs, 'index.html')] : [abs, abs + '.html', path.join(abs, 'index.html')];
  let file = null;
  let st = null;
  for (const candidate of tries) {
    st = await statFile(candidate);
    if (st) {
      file = candidate;
      break;
    }
  }
  if (!file) {
    // A missing file is missing; any other address belongs to the app, which reads it itself.
    if (path.posix.extname(rel)) return sendPlain(res, 404, 'text/plain' + TEXT, 'Not found\n');
    file = path.join(dist, 'index.html');
    st = await statFile(file);
    // Not built yet (or being rebuilt). 503, so nothing keeps this page as if it were the app.
    if (!st) return sendPlain(res, 503, 'text/html' + TEXT, BUILD_FIRST_PAGE, { 'Retry-After': '5' });
  }

  const ext = path.extname(file).toLowerCase();
  const type = CONTENT_TYPES[ext] || 'application/octet-stream';
  let cache = 'no-cache';
  if (ext !== '.html' && rel !== '/sw.js' && (rel.startsWith('/_expo/') || rel.startsWith('/assets/'))) {
    cache = 'public, max-age=31536000, immutable';
  }
  const tag = 'W/"' + st.size.toString(36) + '-' + Math.round(st.mtimeMs).toString(36) + '"';
  const headers = {
    'Content-Type': type,
    'Cache-Control': cache,
    ETag: tag,
    'Last-Modified': st.mtime.toUTCString(),
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  };

  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }

  const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || '').trim());
  const squeeze =
    !range &&
    SQUEEZABLE.has(ext) &&
    st.size >= 1024 &&
    st.size <= SQUEEZE_MAX &&
    /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
  if (SQUEEZABLE.has(ext)) headers.Vary = 'Accept-Encoding';

  if (squeeze) {
    try {
      const buf = await gzipOnce(file, tag);
      headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = buf.length;
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : buf);
      return;
    } catch (err) {
      logError('gzip ' + file, err); // fall through and send it plain
    }
  }

  let start = 0;
  let end = st.size - 1;
  let status = 200;
  if (range && (range[1] || range[2]) && st.size > 0) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), st.size - 1);
    } else {
      start = Math.max(0, st.size - Number(range[2]));
    }
    if (start > end || start >= st.size) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + st.size, 'Content-Length': '0' });
      res.end();
      return;
    }
    status = 206;
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
  }
  headers['Content-Length'] = st.size === 0 ? 0 : end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || st.size === 0) {
    res.end();
    return;
  }
  const stream = fs.createReadStream(file, { start, end });
  stream.on('error', (err) => {
    logError('reading ' + file, err);
    res.destroy();
  });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

/* ------------------------------------------------------------------ */
/* the server                                                          */
/* ------------------------------------------------------------------ */

function createServer(options) {
  const dist = path.resolve(options.dist);
  const apiOnly = Boolean(options.apiOnly);

  const server = http.createServer((req, res) => {
    const began = Date.now();
    let pathname = '/';
    // A connection that drops mid-way is ordinary on a phone; it must never be an "unhandled error".
    req.on('error', () => {});
    res.on('error', () => {});
    try {
      // Take the path by hand: `new URL` would read "//host/x" as another host.
      let url = String(req.url || '/');
      const scheme = /^[a-z][a-z0-9+.-]*:\/\/[^/]*/i.exec(url);
      if (scheme) url = url.slice(scheme[0].length) || '/';
      const q = url.indexOf('?');
      pathname = q >= 0 ? url.slice(0, q) : url;
      const query = new URLSearchParams(q >= 0 ? url.slice(q + 1) : '');
      const isApi = pathname === '/api' || pathname.startsWith('/api/');

      if (VERBOSE && isApi) {
        res.on('finish', () => {
          console.error(
            '[harbor-pine] ' + req.method + ' ' + pathname + ' ' + res.statusCode + ' ' + (Date.now() - began) + 'ms ' + installOf(req, query),
          );
        });
      }

      let work;
      if (isApi) work = handleApi(req, res, pathname, query);
      else if (apiOnly) work = Promise.resolve(sendJson(res, 404, { ok: false, error: 'This server only answers under /api/' }));
      else work = serveStatic(req, res, pathname, dist);

      Promise.resolve(work).catch((err) => {
        logError(req.method + ' ' + pathname, err);
        if (isApi) sendJson(res, 500, { ok: false, error: 'Something went wrong on our side' });
        else if (!res.headersSent) sendPlain(res, 500, 'text/plain' + TEXT, 'Something went wrong\n');
        else res.destroy();
      });
    } catch (err) {
      logError('request ' + pathname, err);
      try {
        sendJson(res, 500, { ok: false, error: 'Something went wrong on our side' });
      } catch (_) {
        /* the connection is gone */
      }
    }
  });

  // Phones keep a connection open between polls; do not close it under them.
  server.keepAliveTimeout = 65 * 1000;
  server.headersTimeout = 70 * 1000;
  server.requestTimeout = 15 * 60 * 1000; // a 40 MB report over a weak signal takes a while

  server.on('clientError', (err, socket) => {
    try {
      if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      else socket.destroy();
    } catch (_) {
      /* already closed */
    }
  });
  return server;
}

function main() {
  const options = parseArgs(process.argv.slice(2));

  process.on('uncaughtException', (err) => logError('uncaught', err));
  process.on('unhandledRejection', (err) => logError('unhandled', err));

  loadSeedPhotos();
  const server = createServer(options);
  server.on('error', (err) => {
    if (!server.listening) {
      // Could not open the port: there is nothing to keep running.
      console.error('[harbor-pine] cannot listen on port ' + options.port + ': ' + (err && err.message));
      process.exit(1);
    }
    logError('server', err);
  });
  server.listen(options.port, '0.0.0.0', () => {
    const port = server.address().port;
    console.log(
      'Harbor & Pine is listening on http://0.0.0.0:' +
        port +
        ' (' +
        (options.apiOnly ? 'API only' : 'app from ' + options.dist) +
        ', API under /api/)',
    );
  });
}

if (require.main === module) main();

module.exports = { createServer, loadSeedPhotos, parseArgs };
