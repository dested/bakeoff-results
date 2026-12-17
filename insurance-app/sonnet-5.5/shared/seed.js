'use strict';
/*
 * Harbor & Pine: the seeded world.
 *
 * Pure CommonJS. No I/O, no Node-only APIs, no top-level side effects: the Expo app bundles this
 * file (Metro) as its offline fallback, and the server uses it to start every demo fresh.
 *
 *   buildSeed(now) -> { customer, policies, scenarios, bill, paymentMethods, payments, contacts, claims }
 *
 * Everything is relative to `now`. All money is integer cents. All dates are ISO-8601 strings.
 * The writing is meant for a 74-year-old neighbour: short words, real numbers, honest "No".
 */

var MIN = 60 * 1000;
var HOUR = 60 * MIN;
var DAY = 24 * HOUR;

var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

var INSURER = 'Harbor & Pine Mutual Insurance Company';
var CLAIMS_PHONE = '1-800-555-0142';

// ---------------------------------------------------------------------------------------------
// small helpers (pure)
// ---------------------------------------------------------------------------------------------

function pad2(n) { return (n < 10 ? '0' : '') + n; }

/** 196200 -> "$1,962"; 23965 -> "$239.65" */
function fmtMoney(cents) {
  var neg = cents < 0;
  var c = Math.abs(Math.round(cents));
  var dollars = Math.floor(c / 100);
  var rem = c % 100;
  var s = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + '$' + s + (rem ? '.' + pad2(rem) : '');
}

function iso(ms) { return new Date(ms).toISOString(); }

// Lake time = US Central. We format dates the way people on the lake would read them.
function nthSunday(year, month, n) {
  var first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + 7 * (n - 1);
}
function isDst(ms) {
  var y = new Date(ms).getUTCFullYear();
  var start = Date.UTC(y, 2, nthSunday(y, 2, 2), 8); // 2nd Sunday of March, 2:00 CST
  var end = Date.UTC(y, 10, nthSunday(y, 10, 1), 7); // 1st Sunday of November, 2:00 CDT
  return ms >= start && ms < end;
}
function lakeOffset(ms) { return isDst(ms) ? -5 * HOUR : -6 * HOUR; }
function lakeParts(ms) {
  var d = new Date(ms + lakeOffset(ms));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), hh: d.getUTCHours(), mm: d.getUTCMinutes(), dow: d.getUTCDay() };
}
/** The instant that is hh:mm lake time on the lake-time calendar day containing `ms`. */
function lakeAt(ms, hh, mm) {
  var p = lakeParts(ms);
  var localAsUtc = Date.UTC(p.y, p.m, p.d, hh, mm || 0);
  return localAsUtc - lakeOffset(localAsUtc + 6 * HOUR);
}
/** hh:mm lake time, on whichever day puts it closest to `targetMs`. */
function nearestLocal(targetMs, hh, mm) {
  var best = null;
  for (var k = -1; k <= 1; k++) {
    var c = lakeAt(targetMs + k * DAY, hh, mm);
    if (best === null || Math.abs(c - targetMs) < Math.abs(best - targetMs)) best = c;
  }
  return best;
}
/** The first weekday hh:mm lake time that is after `afterMs`. */
function nextWorkLocal(afterMs, hh, mm) {
  for (var k = 0; k < 10; k++) {
    var c = lakeAt(afterMs + k * DAY, hh, mm);
    var dow = lakeParts(c).dow;
    if (c > afterMs && dow !== 0 && dow !== 6) return c;
  }
  return afterMs + DAY;
}
/** The latest weekday hh:mm lake time that is at or before `beforeMs`. */
function prevWorkLocal(beforeMs, hh, mm) {
  for (var k = 0; k < 10; k++) {
    var c = lakeAt(beforeMs - k * DAY, hh, mm);
    var dow = lakeParts(c).dow;
    if (c <= beforeMs && dow !== 0 && dow !== 6) return c;
  }
  return beforeMs - DAY;
}
function monthsBefore(ms, n) {
  var d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
}
function fmtDate(ms) { var p = lakeParts(ms); return MONTHS[p.m] + ' ' + p.d; }
function fmtDateLong(ms) { var p = lakeParts(ms); return WEEKDAYS[p.dow] + ', ' + MONTHS[p.m] + ' ' + p.d; }
function fmtDateFull(ms) { var p = lakeParts(ms); return MONTHS[p.m] + ' ' + p.d + ', ' + p.y; }
function weekdayName(ms) { return WEEKDAYS[lakeParts(ms).dow]; }
function yy(ms) { return pad2(lakeParts(ms).y % 100); }
/** Noon UTC on the 1st of the month `offset` months from now's month: a "date" that reads right in any timezone. */
function firstOfMonth(nowMs, offset) {
  var d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1, 12, 0, 0);
}

function fact(label, value) { return { label: label, value: value }; }
function ci(title, text, youPay) {
  var o = { title: title, text: text };
  if (youPay) o.youPay = youPay;
  return o;
}

// ---------------------------------------------------------------------------------------------
// constants shared with the server
// ---------------------------------------------------------------------------------------------

var ADJUSTERS = {
  priya: {
    name: 'Priya Raman',
    role: 'Auto & boat claims adjuster',
    phone: '(218) 555-0171',
    hours: 'Mon\u2013Fri 8\u20135, usually replies within an hour',
    initials: 'PR',
    color: '#1F6F78'
  },
  dale: {
    name: 'Dale Ostrowski',
    role: 'Property claims adjuster',
    phone: '(218) 555-0163',
    hours: 'Mon\u2013Fri 8\u20135, usually replies within an hour',
    initials: 'DO',
    color: '#8C5A2B'
  }
};

var STATUS_LABELS = {
  received: 'Received',
  with_adjuster: 'With your adjuster',
  waiting_on_you: 'Waiting on you',
  in_review: 'In review',
  approved: 'Approved',
  paid: 'Paid',
  closed: 'Closed'
};

var WAITING_ON = {
  received: 'harbor',
  with_adjuster: 'harbor',
  waiting_on_you: 'you',
  in_review: 'harbor',
  approved: 'harbor',
  paid: null,
  closed: null
};

/** Fill in the fields that are derived from the rest (counts, labels). Mutates and returns d. */
function finalizeClaim(d) {
  var open = 0;
  for (var i = 0; i < d.tasks.length; i++) if (!d.tasks[i].done) open++;
  d.statusLabel = STATUS_LABELS[d.status] || d.status;
  d.waitingOn = WAITING_ON[d.status] === undefined ? null : WAITING_ON[d.status];
  d.waitingForCount = open;
  d.messageCount = d.messages.length;
  var last = d.messages[d.messages.length - 1];
  if (last) {
    d.lastMessageAt = last.at;
    d.lastMessageFrom = last.from;
  } else {
    delete d.lastMessageAt;
    delete d.lastMessageFrom;
  }
  if (d.adjuster) d.adjusterName = d.adjuster.name; else delete d.adjusterName;
  if (d.status === 'paid' && d.money && typeof d.money.paidCents === 'number') d.paidCents = d.money.paidCents;
  else delete d.paidCents;
  return d;
}

/** ClaimDetail -> ClaimSummary */
function claimSummary(d) {
  var s = {
    id: d.id,
    number: d.number,
    kind: d.kind,
    policyId: d.policyId,
    title: d.title,
    status: d.status,
    statusLabel: d.statusLabel,
    waitingOn: d.waitingOn,
    waitingForCount: d.waitingForCount,
    headline: d.headline,
    reportedAt: d.reportedAt,
    incidentAt: d.incidentAt,
    updatedAt: d.updatedAt,
    messageCount: d.messageCount
  };
  if (d.clientId) s.clientId = d.clientId;
  if (d.adjusterName) s.adjusterName = d.adjusterName;
  if (d.lastMessageAt) {
    s.lastMessageAt = d.lastMessageAt;
    s.lastMessageFrom = d.lastMessageFrom;
  }
  if (typeof d.paidCents === 'number') s.paidCents = d.paidCents;
  return s;
}

// ---------------------------------------------------------------------------------------------
// customer, contacts
// ---------------------------------------------------------------------------------------------

function buildCustomer() {
  return {
    id: 'cust_nora_whitlock',
    name: 'Nora J. Whitlock',
    firstName: 'Nora',
    email: 'nora.whitlock@example.com',
    phone: '(218) 555-0134',
    address: { line1: '14 Cormorant Lane', city: 'Fenwick Landing', state: 'MN', zip: '56478' },
    memberSince: '2014-04-01T12:00:00.000Z'
  };
}

function buildContacts() {
  return {
    claimsPhone: CLAIMS_PHONE,
    claimsPhoneHours: 'Any hour, every day',
    officeName: 'Fenwick Landing office',
    officeAddress: '21 Wharf Street, Fenwick Landing, MN 56478',
    officeHours: 'Mon\u2013Fri 8\u20135',
    officePhone: '(218) 555-0177',
    email: 'claims@harborandpine.example'
  };
}

// ---------------------------------------------------------------------------------------------
// policies
// ---------------------------------------------------------------------------------------------

function buildPolicies(nowMs, customer) {
  var effective = iso(firstOfMonth(nowMs, -8));
  var expires = iso(firstOfMonth(nowMs, 4));

  var home = {
    id: 'home',
    kind: 'home',
    name: 'Home',
    headline: '14 Cormorant Lane',
    detail: 'House, garage and dock',
    number: 'HP-H-2231-0417',
    effective: effective,
    expires: expires,
    premiumCents: 11890,
    summary: 'This policy pays to fix or rebuild your house, garage and dock, and to replace your things. It also protects you if a guest is hurt at your home.',
    limits: [
      fact('Rebuilding your house', 'Up to $385,000'),
      fact('Garage, shed and dock', 'Up to $38,500'),
      fact('Your belongings, paid as new', 'Up to $192,500'),
      fact('Living somewhere else while it is repaired', 'Up to $77,000'),
      fact('If someone is hurt at your home, or you damage their things', 'Up to $300,000'),
      fact('Medical bills for a guest hurt at your home', 'Up to $5,000')
    ],
    youPay: [
      fact('Most things: the part you pay first', '$1,000'),
      fact('Wind and hail (2% of your house, not $1,000!)', '$7,700'),
      fact('If someone is hurt or their things are damaged', 'Nothing'),
      fact('Medical bills for a hurt guest', 'Nothing')
    ],
    covered: [
      ci('Fire and smoke',
        'If fire or smoke damages your house or your things, we pay to fix it or replace it, and to clean up the smoke. You pay the first $1,000. That part is called your deductible.',
        '$1,000'),
      ci('Lightning',
        'If lightning hits your house, or burns out your TV or computer, we pay.',
        '$1,000'),
      ci('A pipe that bursts or freezes',
        'A pipe that bursts all at once is covered. We pay to fix the pipe and the damage the water did to ceilings, walls and floors.',
        '$1,000'),
      ci('Storms, wind and falling trees',
        'If wind or a falling tree damages your house, garage or dock, we pay to fix it. Wind and hail have a bigger amount you pay first. See "You pay".',
        '$7,700 for wind and hail'),
      ci('Theft and vandalism',
        'If someone steals from your home, or breaks things on purpose, we pay. Please call the police first. We will ask for the report number.',
        '$1,000'),
      ci('Your belongings',
        'Furniture, clothes, TVs, tools and more. If they are stolen or ruined by something we cover, we pay to buy new ones. We do not take anything off for age.',
        '$1,000'),
      ci('A place to stay',
        'If a covered loss makes your house unsafe to live in, we pay for a hotel or a rental. We also pay the extra cost of meals. The most is $77,000.',
        'Nothing extra'),
      ci('If a guest is hurt at your home',
        'A friend slips on your steps. We pay their medical bills, up to $5,000, even if it was not your fault. If they sue you, we pay for a lawyer and for what you owe, up to $300,000.',
        'Nothing'),
      ci('Garage, shed and dock',
        'Storm, fire and theft damage to your garage, shed and dock are covered. The most we pay for these is $38,500.',
        '$1,000, or $7,700 for wind')
    ],
    notCovered: [
      ci('Flood: lake water or rain water coming into your home',
        'No. You do not have flood insurance, and water that rises from the lake or runs in from outside is flood. It is a separate kind of policy, so call our office if you would like to talk about one.',
        'All of it'),
      ci('Sewer or drain backing up',
        'No. This was not added to your policy. It can be added for about $4 a month, so call our office if you would like it.',
        'All of it'),
      ci('Earthquakes and moving ground',
        'No. If the ground shifts, sinks or slides, and your house cracks, we do not pay.',
        'All of it'),
      ci('Wear and tear',
        'Things wear out. Rust, rot, and a roof that has simply gotten old are not covered. We pay for sudden accidents, not for age.',
        'All of it'),
      ci('Slow leaks',
        'A drip that goes on for weeks is not covered. A pipe that bursts all at once is. If you are not sure which yours was, call us and we will take a look.',
        'All of it'),
      ci('Mold from a long-term leak',
        'Mold that grows because of a leak that went on for a long time is not covered. If it came after a covered loss, like a burst pipe, call us. That can be different.',
        'All of it'),
      ci('Ice or high water hurting your dock',
        'No. Ice pushing on your dock, or high water lifting it, is not covered. We do cover storm and fire damage to the dock.',
        'All of it'),
      ci('Business equipment over $2,500',
        'If you run a business from home, we pay for business equipment only up to $2,500. For more, you would need a separate policy.',
        'Anything over $2,500'),
      ci('Damage done on purpose, or neglect',
        'If damage is done on purpose, or a house is left to fall apart, we do not pay.',
        'All of it')
    ],
    depends: [
      ci('Water damage',
        'A pipe that bursts all at once: yes. A slow drip behind a wall: no. If you are not sure which yours is, call us.'),
      ci('Frozen pipes',
        'Covered if you kept the heat on, or drained the pipes when you were away. If the house was left cold and the pipes were not drained, we may not pay.'),
      ci('Jewelry, watches, furs and guns',
        'If these are stolen, we pay up to $2,500 for all of them together. If you own more than that, ask us about insuring the special things one by one.',
        '$1,000'),
      ci('A tree that falls down',
        'We pay to haul it away only if it hit your house, or if it blocks your driveway. The most is $1,000. A tree that falls in the yard and hurts nothing is yours to remove.'),
      ci('Wind and hail',
        'Covered, but you pay the first $7,700. That is 2% of the $385,000 for your house. Many repairs cost less than that, and then you would pay all of it.',
        '$7,700'),
      ci('Your roof',
        'Your roof is 11 years old. Until it is 15, we pay what it costs to put on a new one. After that, we take off for age, so we would pay less.')
    ]
  };

  var auto = {
    id: 'auto',
    kind: 'auto',
    name: 'Car',
    headline: '2019 Subaru Outback',
    detail: 'Plate 7KDL412',
    number: 'HP-A-5518-0982',
    effective: effective,
    expires: expires,
    premiumCents: 9760,
    summary: 'This policy pays to fix your Subaru. It also protects you if you hurt someone, or damage their things, when you drive.',
    limits: [
      fact('If you hurt someone', 'Up to $100,000 a person, $300,000 an accident'),
      fact("Damage you do to other people's property", 'Up to $100,000'),
      fact('If the other driver has no insurance and hurts you', 'Up to $100,000 a person, $300,000 an accident'),
      fact('Your own medical bills after a crash', 'Up to $5,000'),
      fact('A rental car while yours is fixed', '$40 a day, up to 30 days'),
      fact('A tow after a covered loss', 'Up to $100 a tow')
    ],
    youPay: [
      fact('Hitting a deer, theft, hail, fire, flood, a falling tree', '$250'),
      fact('A crash: hitting a car, a pole or a guardrail', '$500'),
      fact('Windshield and window glass', '$0'),
      fact('If you hurt someone or damage their things', 'Nothing')
    ],
    covered: [
      ci('Hitting a deer or other animal',
        'If you hit a deer, moose, elk or other animal, we pay to fix your car. It does not count as an accident that was your fault. You pay the first $250, called your deductible.',
        '$250'),
      ci('A crash, whether it was your fault or not',
        'If you hit a car, a pole or a guardrail, or someone hits you, we pay to fix your car. You pay the first $500. If the other driver was to blame, we ask their insurance to pay us back, and you may get your $500 back.',
        '$500'),
      ci('If you hurt someone or damage their things',
        'If you cause a crash, we pay for their injuries and their car. We pay up to $100,000 a person and $300,000 an accident for injuries, and up to $100,000 for their property. If you are sued, we pay for a lawyer.',
        'Nothing'),
      ci('Windshield and window glass',
        'Chips, cracks and broken windows are covered, and you pay nothing. Please call us before you pay for a repair.',
        '$0'),
      ci('Theft and vandalism',
        'If your car is stolen, or someone damages it on purpose, we pay. Tell the police first.',
        '$250'),
      ci('Hail, fire, falling trees and flood',
        'All covered. Yes, flood too. Your car is covered if the lake rises over it, even though your house is not.',
        '$250'),
      ci('The other driver has no insurance',
        'If a driver with no insurance hurts you, we step in. We pay up to $100,000 a person and $300,000 an accident.',
        'Nothing'),
      ci('A rental car',
        'While your car is in the shop after a covered loss, we pay $40 a day for a rental, for up to 30 days.',
        'Anything over $40 a day'),
      ci('Towing',
        'If your car cannot be driven after a covered loss, we pay for a tow. The most is $100 each time.',
        'Anything over $100')
    ],
    notCovered: [
      ci('Wear and tear, tires and breakdowns',
        'Tires, brakes, batteries, oil, and engine trouble from age are not covered. That is upkeep, not an accident.',
        'All of it'),
      ci('Driving for pay',
        'If you drive for a rideshare or delivery app, this policy does not cover you while you are logged in. Please call us before you start.',
        'All of it'),
      ci('Racing',
        'Races and speed contests are not covered.',
        'All of it'),
      ci('Add-ons over $1,500',
        'A custom stereo, lights or other add-ons are covered only up to $1,500 in all.',
        'Anything over $1,500'),
      ci('Damage done on purpose',
        'If damage is done on purpose, we do not pay.',
        'All of it'),
      ci('Your things stolen from inside the car',
        'A laptop, phone or bag stolen from your car is not paid by this policy. Your Home policy pays for those. There you pay the first $1,000.',
        'See your Home policy')
    ],
    depends: [
      ci('Someone else drives your car',
        'If you said it was OK, your policy covers the car. A family member who lives with you must be listed on the policy. Call us to add them.'),
      ci('Your own injuries',
        'We pay up to $5,000 of your own medical bills after a crash. Your health insurance pays the rest.'),
      ci('Towing a trailer',
        "Your car's liability cover protects you while a trailer is attached. The boat itself is on your Boat policy."),
      ci('A deer, and a tree',
        'If you hit the deer, you pay $250. If you swerve and hit a tree instead, it counts as a crash, and you pay $500.')
    ],
    card: {
      title: 'Minnesota auto insurance ID card',
      insured: customer.name,
      subject: '2019 Subaru Outback',
      subjectLines: [fact('VIN', '4S4BSANC9K3318842'), fact('Plate', '7KDL412 (MN)')],
      policyNumber: 'HP-A-5518-0982',
      effective: effective,
      expires: expires,
      insurer: INSURER,
      naic: '99417',
      limitsLine: 'Liability 100/300/100',
      claimsPhone: CLAIMS_PHONE
    }
  };

  var boat = {
    id: 'boat',
    kind: 'boat',
    name: 'Boat',
    headline: '16-ft fishing boat \u201cSecond Wind\u201d',
    detail: 'Aluminum boat, 50 hp outboard, trailer',
    number: 'HP-B-7740-0356',
    effective: effective,
    expires: expires,
    premiumCents: 2315,
    summary: 'This policy pays to fix or replace Second Wind, her motor and her trailer. It also protects you if someone is hurt, or you damage another boat or a dock.',
    limits: [
      fact('Boat, motor and trailer', '$11,500, agreed ahead of time'),
      fact('If someone is hurt, or you damage their boat or dock', 'Up to $300,000'),
      fact('Medical bills for people on your boat', 'Up to $5,000'),
      fact('Rescue or tow on the water', 'Up to $1,000 a time'),
      fact('Fishing gear and life jackets', 'Up to $1,000')
    ],
    youPay: [
      fact('Damage to your boat: the part you pay first', '$500'),
      fact('If someone is hurt or their things are damaged', 'Nothing'),
      fact('A rescue tow on the water', 'Nothing, up to $1,000')
    ],
    covered: [
      ci('Hitting a log or a rock',
        'If you hit a log or a rock and damage the propeller or the lower part of the motor, we pay. We paid a claim like this for you before. You pay the first $500, called your deductible.',
        '$500'),
      ci('Storm, fire and theft of the whole boat',
        'If a storm, a fire or a thief takes or wrecks the boat, we pay. If it is a total loss, we pay the $11,500 we agreed on. We do not argue about its age.',
        '$500'),
      ci('Theft of the motor, if it was locked on',
        'If a thief takes the motor, we pay, but only if it was locked onto the boat. Please always lock it on.',
        '$500'),
      ci('Sinking',
        'If the boat sinks because of a storm, a crash or an accident, we pay.',
        '$500'),
      ci('If someone is hurt, or you damage another boat',
        'If your boat hurts someone, or damages another boat or a dock, we pay up to $300,000. Medical bills for people on your boat are paid up to $5,000.',
        'Nothing'),
      ci('A tow on the lake',
        'If you break down or run aground on Lake Ansel, we pay for a rescue tow, up to $1,000 each time.',
        'Nothing'),
      ci('The trailer on the road',
        'The trailer is covered while you tow the boat. If you cause a crash, your car policy pays for the other driver.',
        '$500')
    ],
    notCovered: [
      ci('Wear, rust and engine trouble from lack of care',
        'Motors wear out. Rust, corrosion and an engine that quits because it was not looked after are not covered.',
        'All of it'),
      ci('Racing',
        'Speed races are not covered. Fishing tournaments are fine.',
        'All of it'),
      ci('Using the boat for pay',
        'Renting the boat out, or guiding paying guests, is not covered. If you plan to, call us first.',
        'All of it'),
      ci('In the water from November 1 to April 14',
        'Your boat is covered in storage on land all year. It is not covered while it is afloat between November 1 and April 14.',
        'All of it'),
      ci('Outside Lake Ansel and the waters connected to it',
        'You are covered on Lake Ansel and the waters that connect to it. Farther away, you are not.',
        'All of it'),
      ci('Ice damage',
        'If ice damages the hull, we do not pay.',
        'All of it')
    ],
    depends: [
      ci('A stolen outboard',
        'If the motor was locked on, we pay. If it was not locked, we do not.'),
      ci('Sinking at the dock',
        'If a storm or an accident sank it, we pay. If a pump quit because nobody checked it, or a leak was ignored, we do not.'),
      ci('Tournaments and races',
        'Fishing tournaments are fine. Speed races are not.'),
      ci('Someone else drives the boat',
        'That is fine if you gave permission and they are at least 16 years old.')
    ],
    card: {
      title: 'Boat insurance ID card',
      insured: customer.name,
      subject: '16-ft fishing boat \u201cSecond Wind\u201d',
      subjectLines: [fact('Hull ID', 'LND16TX4G818'), fact('Registration', 'MN 4417 KR'), fact('Agreed value', '$11,500')],
      policyNumber: 'HP-B-7740-0356',
      effective: effective,
      expires: expires,
      insurer: INSURER,
      naic: '99417',
      limitsLine: 'Liability $300,000',
      claimsPhone: CLAIMS_PHONE
    }
  };

  return [home, auto, boat];
}

// ---------------------------------------------------------------------------------------------
// "Am I covered?" scenarios
// ---------------------------------------------------------------------------------------------

function sc(id, policy, ask, keywords, verdict, short, text, youPay, tip, claimKind) {
  var o = { id: id, policy: policy, ask: ask, keywords: keywords, verdict: verdict, short: short, text: text, youPay: youPay };
  if (tip) o.tip = tip;
  if (claimKind) o.claimKind = claimKind;
  return o;
}

function buildScenarios() {
  return [
    // ---------------- car ----------------
    sc('deer-hits-car', 'auto', 'A deer runs into my car',
      ['deer', 'animal', 'moose', 'elk', 'wildlife', 'bear', 'antlers', 'hit a deer'],
      'yes', 'Yes. Comprehensive covers this.',
      "Hitting a deer or other animal is covered under \"Comprehensive\". That is the part of your policy that pays when something other than a crash damages your car. We pay to fix your Subaru, and you pay the first $250.",
      '$250',
      'This does not count as an accident that was your fault. Take photos before you move the car, if it is safe to stand there.',
      'animal'),

    sc('swerve-hit-tree', 'auto', 'I swerve to miss a deer and hit a tree',
      ['swerve', 'swerved', 'tree', 'missed the deer', 'avoid', 'avoided', 'ditch', 'ran off the road'],
      'yes-but', 'Yes, but it counts as a crash. You pay $500.',
      'If you hit the deer, you pay $250. If you swerve and hit a tree instead, it is a crash claim, and you pay $500. We still pay to fix your car.',
      '$500',
      'Many drivers are hurt when they swerve. Braking and staying in your lane is often safer.',
      'crash'),

    sc('crash-not-my-fault', 'auto', "Someone else crashes into my car",
      ['crash', 'accident', 'collision', 'rear-end', 'rear ended', 'wreck', 'fault', 'hit me', 'other driver'],
      'yes', 'Yes. We fix your car first, then go after them.',
      'Your Collision cover pays to fix your car, no matter who was at fault. You pay the first $500. If the other driver was to blame, we ask their insurance to pay us back, and you may get your $500 back.',
      '$500 (you may get it back)',
      "Take photos. Get the other driver's name, phone and insurance. Call the police if anyone is hurt.",
      'crash'),

    sc('crash-my-fault', 'auto', "I cause a crash and damage another car",
      ['my fault', 'at fault', 'caused', 'hit another car', 'hit a car', 'their car', 'damage their car', 'liability'],
      'yes', 'Yes. We pay for their car and their injuries.',
      "If you cause a crash, your Liability cover pays for the other person's car and injuries. It pays up to $100,000 a person and $300,000 an accident for injuries, and up to $100,000 for their property. Your own car is fixed under Collision, and you pay the first $500.",
      '$500 (your car only)',
      'Swap names, phone numbers and insurance. Then call us the same day.',
      'crash'),

    sc('windshield-chip', 'auto', 'A rock chips my windshield',
      ['windshield', 'glass', 'chip', 'chipped', 'crack', 'cracked', 'window', 'rock', 'gravel'],
      'yes', 'Yes. Glass costs you nothing.',
      'Windshield and window glass are covered, and you pay $0. That is true for chips, cracks and broken windows. Please call us before you pay for a repair.',
      'Nothing',
      'Fix a chip early. In cold weather a small chip can spread into a long crack.',
      'other'),

    sc('car-stolen', 'auto', 'My car is stolen',
      ['stolen', 'steal', 'theft', 'thief', 'gone', 'missing car', 'carjacked'],
      'yes', 'Yes. Theft is covered.',
      'If your car is stolen, we pay for it, after you pay the first $250. A rental car is covered at $40 a day, for up to 30 days. Please call the police first, then us.',
      '$250',
      'Write down when you last saw the car and where you parked it. The police will ask.',
      'theft'),

    sc('car-breakin-laptop', 'auto', 'Someone breaks into my car and takes my laptop',
      ['break-in', 'break in', 'broke in', 'broken into', 'laptop', 'smashed', 'purse', 'phone', 'bag', 'stolen from my car'],
      'yes-but', 'Partly. The window yes. The laptop is paid by your Home policy.',
      'The broken window is covered, and you pay $0. Things stolen from inside the car, like a laptop, are paid by your Home policy instead. There you pay the first $1,000, so a laptop that cost less than that would not be paid.',
      'Window $0. Laptop: first $1,000',
      'Call the police. You will need a report number for both.',
      'theft'),

    sc('hail-on-car', 'auto', 'Hail dents my car',
      ['hail', 'hailstorm', 'hailstones', 'dents', 'dented', 'dent'],
      'yes', 'Yes. Hail is covered.',
      'Hail damage to your car is covered under Comprehensive. You pay the first $250, and we pay the rest of the repair. It does not count as a crash.',
      '$250',
      'Photograph the whole car in daylight, then each dent up close.',
      'storm'),

    sc('tree-on-car', 'auto', 'A tree falls on my car',
      ['tree', 'branch', 'limb', 'fell on', 'falling tree', 'fallen tree'],
      'yes', 'Yes. A falling tree is covered.',
      'A tree or branch that falls on your car is covered under Comprehensive. You pay the first $250. If it also hit your house or garage, that is a second claim on your Home policy.',
      '$250',
      'Do not move the tree until you have taken photos.',
      'storm'),

    sc('car-flooded', 'auto', 'My car floods when the lake rises',
      ['flood', 'flooded', 'flooding', 'lake', 'rising water', 'high water', 'water in car', 'submerged', 'underwater'],
      'yes-but', "Yes. Your car is covered for flood, even though your house isn't.",
      'Flood damage to your car is covered under Comprehensive, and you pay the first $250. This is different from your house. Your Home policy does not cover flood.',
      '$250',
      'If the lake is rising, move the car to high ground early. Do not start a car that has water inside.',
      'storm'),

    sc('friend-crashes-car', 'auto', 'A friend borrows my car and crashes it',
      ['friend', 'borrow', 'borrowed', 'lend', 'lent', 'someone else driving', 'grandson', 'granddaughter', 'son', 'daughter', 'neighbor', 'neighbour'],
      'depends', 'It depends on whether you said yes.',
      'If you gave them permission, your policy follows your car. We pay to fix it, after your $500. A person who lives with you and drives your car often must be listed on your policy.',
      '$500',
      'If someone in your home drives your car, call us and we will add them.',
      'crash'),

    sc('delivery-app', 'auto', 'I drive for a delivery or rideshare app',
      ['uber', 'lyft', 'doordash', 'delivery', 'deliver', 'rideshare', 'taxi', 'instacart', 'grubhub', 'gig', 'for pay', 'drive for pay'],
      'no', 'No. Not while you are logged in to an app.',
      'This policy does not cover driving for pay, like rideshare or delivery apps, while you are logged in. If you plan to do it, call us first. There is a different policy for it.',
      'All of it'),

    sc('rental-car', 'auto', 'My car is in the shop. Do I get a rental?',
      ['rental', 'rent', 'loaner', 'car in the shop', 'in the shop', 'repair', 'getting around', 'courtesy car'],
      'yes', 'Yes, if the repair is for a covered claim.',
      'We pay $40 a day for a rental car, for up to 30 days, while your car is being fixed. If you rent something that costs more, you pay the difference.',
      'Anything over $40 a day',
      'Keep your rental receipts.'),

    sc('tires-engine', 'auto', 'My tires wear out, or the engine quits',
      ['tire', 'tires', 'engine', 'battery', 'brakes', 'breakdown', 'broke down', 'transmission', 'mechanical', 'oil', 'muffler', 'flat'],
      'no', 'No. That is upkeep, not an accident.',
      'Tires, brakes, batteries and engine trouble from age or wear are not covered. Insurance pays for sudden accidents. It does not pay for upkeep.',
      'All of it',
      'If a crash or a deer is what broke it, that is a different answer. Call us.'),

    sc('uninsured-driver', 'auto', 'The other driver has no insurance',
      ['uninsured', 'no insurance', 'without insurance', 'no coverage', 'other driver', 'not insured'],
      'yes', 'Yes. We step in for them.',
      'If the other driver has no insurance, we pay for your injuries, up to $100,000 a person and $300,000 an accident. Your car is fixed under Collision, and you pay the first $500.',
      '$500 (for the car)',
      "Get their name, phone and licence plate, and call the police.",
      'crash'),

    sc('own-injuries', 'auto', 'I am hurt in a crash',
      ['hurt', 'injury', 'injured', 'medical', 'hospital', 'doctor', 'ambulance', 'whiplash', 'pain'],
      'yes-but', 'Yes, up to $5,000. Your health insurance pays the rest.',
      'Your car policy pays up to $5,000 of your own medical bills after a crash. After that, your health insurance pays. If someone else caused the crash, their insurance may pay too.',
      'Anything over $5,000',
      'Call 911 first if anyone is hurt. Get checked, even if you feel fine.',
      'crash'),

    sc('trailer-crash', 'auto', 'I crash while towing my boat trailer',
      ['trailer', 'towing', 'towed', 'boat trailer', 'hitch'],
      'depends', 'It depends on what was damaged.',
      "While the trailer is attached, your car's Liability cover pays for other people's injuries and property. Your Subaru is paid under Collision, and the boat and trailer are paid by your Boat policy. You pay $500 on each policy that pays.",
      '$500 on each policy',
      'Take photos of the boat and the trailer before anyone moves them.',
      'crash'),

    // ---------------- home ----------------
    sc('lake-floods-basement', 'home', 'The lake rises into my basement',
      ['flood', 'flooded', 'flooding', 'lake', 'rises', 'rising', 'high water', 'basement', 'water in my basement', 'rain', 'runoff', 'storm water'],
      'no', "No. Flood is not covered, and you don't have flood insurance.",
      'Water that rises from the lake, or runs in from outside, is flood. Your Home policy does not cover flood, and you do not have a flood policy. You would pay all of it yourself.',
      'All of it',
      'Flood insurance is a separate policy. It often takes about 30 days to start, so do not wait for spring. Call our office if you want to talk about it.'),

    sc('burst-pipe', 'home', 'A pipe bursts in my laundry room',
      ['pipe', 'pipes', 'burst', 'bursts', 'plumbing', 'laundry', 'water', 'gushing', 'leak'],
      'yes', 'Yes. A pipe that bursts all at once is covered.',
      'When a pipe bursts all at once, we pay to fix the pipe and the damage the water did. That means the ceiling, the walls and the floor. You pay the first $1,000.',
      '$1,000',
      'Shut off the main water valve first. Then take photos. Keep every receipt.',
      'home'),

    sc('slow-leak', 'home', 'I find a slow leak behind a wall',
      ['slow leak', 'leak', 'drip', 'dripping', 'behind the wall', 'weeks', 'seeping', 'under the sink', 'stain', 'rot'],
      'no', 'No. A leak that goes on for weeks is not covered.',
      'We cover water that comes out all at once. A slow drip over weeks or months is wear and tear, and so are the rot and mold it causes. We would not pay to fix it.',
      'All of it',
      'Fix drips fast, and look under sinks and around the water heater now and then. If you are not sure how long it leaked, call us.'),

    sc('sewer-backup', 'home', 'The sewer or a drain backs up into my basement',
      ['sewer', 'drain', 'backup', 'back up', 'backs up', 'sump', 'sump pump', 'toilet', 'septic'],
      'no', 'No. You did not add sewer backup.',
      'Water that comes back up through a drain or a sewer is not covered on your policy. It can be added for about $4 a month. Call our office if you would like it.',
      'All of it',
      'It will not cover something that has already happened, so ask before the wet season.'),

    sc('tree-on-garage', 'home', 'A tree falls on my garage in a storm',
      ['tree', 'garage', 'storm', 'wind', 'windstorm', 'branch', 'fell', 'shed', 'roof'],
      'yes-but', 'Yes, but the wind amount is big: $7,700.',
      "Storm damage to your garage is covered. But for wind and hail you pay the first $7,700, which is 2% of your house's $385,000. If the repair costs less than that, you pay all of it.",
      '$7,700',
      'Cover any hole with a tarp, to keep rain out. Keep the receipt. Reasonable repairs to stop more damage are part of your claim.',
      'storm'),

    sc('hail-on-roof', 'home', 'Hail damages my roof',
      ['hail', 'roof', 'shingles', 'hailstorm', 'dented', 'leaking roof'],
      'yes-but', 'Yes, but you pay the first $7,700.',
      "Hail damage to your roof is covered, and you pay the first $7,700 (2% of your house). Your roof is 11 years old. Until it is 15, we pay what a new roof costs today.",
      '$7,700',
      'Take photos from the ground. Do not climb on a wet or icy roof.',
      'storm'),

    sc('guest-slips', 'home', 'Someone slips on my icy steps',
      ['slip', 'slips', 'slipped', 'fall', 'fell', 'icy', 'ice', 'steps', 'stairs', 'guest', 'visitor', 'sidewalk', 'driveway'],
      'yes', 'Yes. We pay their medical bills.',
      'If a guest is hurt at your home, we pay their medical bills up to $5,000, even if it was not your fault. If they sue you, we pay for a lawyer and for what you owe, up to $300,000. You pay nothing.',
      'Nothing',
      "Write down their name and phone. Do not promise to pay anything. Call us the same day.",
      'other'),

    sc('my-dog-bites', 'home', 'My dog bites someone',
      ['dog', 'bite', 'bites', 'bit', 'puppy', 'pet', 'dog bite', 'neighbor', 'neighbour'],
      'depends', 'Usually yes. It depends on your dog.',
      "Usually we pay when your dog bites a guest or a neighbour: their medical bills and any claim against you, up to $300,000. If your dog has bitten before, the answer can change. Call us and we will look at it together.",
      'Depends',
      'Get the hurt person looked after first. Then call us.',
      'other'),

    sc('neighbors-dog-bites', 'home', "A neighbour's dog bites me",
      ['neighbor dog', 'neighbour dog', 'dog bit me', 'bitten', 'bit me', 'their dog'],
      'no', 'Not from us. Their insurance should pay.',
      "Your Home policy pays when you or your dog hurt someone else. It does not pay your own medical bills here. Your health insurance can pay for treatment, and the dog owner's home insurance should pay you back.",
      'Depends',
      "Ask the owner for their insurance company's name. Get any bite looked at right away."),

    sc('kitchen-fire', 'home', 'A fire in my kitchen',
      ['fire', 'kitchen', 'smoke', 'burn', 'burned', 'stove', 'flames', 'smoke damage', 'grease'],
      'yes', 'Yes. Fire and smoke are covered.',
      'We pay to fix the kitchen, clean up the smoke, and replace what was ruined. If you cannot stay in your house, we pay for a hotel and the extra cost of meals, up to $77,000. You pay the first $1,000.',
      '$1,000',
      'Get everyone out and call 911 first. Then call us. Do not throw anything away until we have seen it.',
      'home'),

    sc('jewelry-stolen', 'home', 'My jewelry is stolen',
      ['jewelry', 'jewellery', 'ring', 'watch', 'necklace', 'gold', 'silver', 'furs', 'guns', 'gun', 'rifle'],
      'yes-but', 'Yes, but only up to $2,500 in all.',
      'Stolen jewelry, watches, furs and guns are covered up to $2,500 for all of them together. After that, we do not pay. You also pay the first $1,000.',
      '$1,000',
      'If you own more than $2,500 of these, ask us about insuring the special pieces one by one. Photos and receipts help.',
      'theft'),

    sc('break-in-house', 'home', 'Someone breaks into my house',
      ['burglar', 'burglary', 'break-in', 'break in', 'broke in', 'broken into', 'robbed', 'robbery', 'theft', 'stolen', 'thief', 'vandal', 'vandalism'],
      'yes', 'Yes. Theft and break-in damage are covered.',
      'We pay to replace what was stolen, as new, and to fix the door or window they broke. You pay the first $1,000. Jewelry, watches and guns are covered only up to $2,500 together.',
      '$1,000',
      'Do not touch anything. Call the police, then us. We will ask for the police report number.',
      'home'),

    sc('dock-storm', 'home', 'A storm damages my dock',
      ['dock', 'pier', 'storm', 'wind', 'windstorm', 'boat lift', 'lift', 'waves'],
      'yes-but', 'Yes, but wind has a big amount you pay: $7,700.',
      'Your dock is covered for storm and fire, up to $38,500. For wind damage, you pay the first $7,700. Many dock repairs cost less than that, so you may pay all of it.',
      '$7,700',
      'Take photos of the dock and of any loose pieces before you move them.',
      'storm'),

    sc('dock-ice', 'home', 'Ice damages my dock',
      ['ice', 'ice damage', 'dock', 'freeze', 'frozen lake', 'ice heave', 'ice shove', 'pier'],
      'no', 'No. Ice and high water damage to a dock is not covered.',
      'Ice pushing on your dock, or high water lifting it, is not covered. We do cover storm and fire damage to the dock. You would pay all of it.',
      'All of it',
      'Many lake owners pull their dock out of the water before the ice forms.'),

    sc('mold-found', 'home', 'I find mold in my house',
      ['mold', 'mould', 'mildew', 'musty', 'black mold', 'spores'],
      'depends', 'It depends on what caused it.',
      'If mold grew after a sudden covered loss, like a burst pipe, call us. It can be part of that claim. Mold from a slow leak, or from damp air over a long time, is not covered.',
      'Depends',
      'Do not start tearing out walls. Take photos first.',
      'home'),

    sc('frozen-pipes-away', 'home', 'My pipes freeze while I am away for the winter',
      ['frozen', 'freeze', 'freezing', 'pipes', 'away', 'winter', 'vacation', 'snowbird', 'cabin', 'vacant', 'heat'],
      'depends', 'It depends on whether the heat was on.',
      'If a pipe freezes and bursts, we pay, as long as you kept the heat on, or drained the pipes before you left. If the house was left cold and the pipes were not drained, we may not pay.',
      'Depends',
      'When you go away, keep the heat on, or shut off the water and drain the pipes. Ask a neighbour to check the house.',
      'home'),

    sc('old-roof-leak', 'home', 'My old roof starts to leak',
      ['roof', 'leaking roof', 'old roof', 'shingles', 'worn', 'age', 'leak'],
      'no', 'No. An old roof wearing out is not covered.',
      'Roofs wear out with age and weather. That is upkeep, and we do not pay for it. If a storm, hail or a tree damages your roof, that is different, so call us.',
      'All of it',
      'Your roof is 11 years old. It is worth having someone look at it before winter.'),

    sc('cant-stay-home', 'home', 'A fire means I cannot stay in my house',
      ['hotel', 'stay', 'living', 'move out', 'displaced', 'motel', 'rent', 'meals', "can't live", 'cannot live'],
      'yes', 'Yes. We pay for a place to stay.',
      'If a covered loss, like a fire, makes your house unsafe to live in, we pay for a hotel or a rental. We also pay the extra cost of meals, up to $77,000 in all.',
      'Nothing extra',
      'Keep your receipts. Tell us before you book anything long.',
      'home'),

    sc('lightning-tv', 'home', 'Lightning damages my TV and computer',
      ['lightning', 'surge', 'power surge', 'tv', 'television', 'computer', 'electronics', 'struck', 'thunder'],
      'yes', 'Yes. Lightning is covered.',
      'Lightning damage to your house, and to things inside it, is covered. We pay to replace them new. You pay the first $1,000.',
      '$1,000',
      'Keep the burned or broken things until we have seen them.',
      'home'),

    // ---------------- boat ----------------
    sc('boat-hits-log', 'boat', 'My boat hits a log or a rock',
      ['log', 'rock', 'propeller', 'prop', 'lower unit', 'hit a log', 'hit a rock', 'submerged', 'stump', 'sandbar', 'aground'],
      'yes-but', 'Yes. You pay the first $500.',
      'Hitting a log or a rock and damaging the propeller or the lower part of the motor is covered. We paid a claim like this for you before. You pay the first $500, and we pay the rest of the repair.',
      '$500',
      'Take photos of the damage. Write down the spot on the lake while you remember it.',
      'boat'),

    sc('outboard-stolen', 'boat', 'Someone steals my outboard motor',
      ['outboard', 'motor', 'stolen', 'steal', 'theft', 'thief', 'engine', 'lock', 'locked'],
      'depends', 'It depends. Was the motor locked on?',
      'If the motor was locked onto the boat, we pay, and you pay the first $500. If it was not locked on, we do not pay. Please call the police first.',
      'Depends',
      'Always lock your motor on, even at your own dock.',
      'boat'),

    sc('boat-in-water-december', 'boat', 'I leave my boat in the water in December',
      ['december', 'winter', 'november', 'january', 'february', 'march', 'in the water', 'afloat', 'ice', 'freeze', 'late season', 'leave in water'],
      'no', 'No. Not from November 1 to April 14.',
      'Your boat is covered on land all year. It is not covered while it is afloat between November 1 and April 14. If something happens to a boat left in the water in winter, we would not pay.',
      'All of it',
      'If your boat is still in the water, take it out as soon as you safely can.'),

    sc('boat-sinks-at-dock', 'boat', 'My boat sinks at the dock',
      ['sink', 'sinks', 'sank', 'sunk', 'sinking', 'bilge', 'pump', 'capsize', 'swamped'],
      'depends', 'It depends on why it sank.',
      'If a storm or an accident sank it, we pay, and you pay the first $500. If it sank because a pump quit and nobody checked it, or a leak was ignored, we do not pay.',
      'Depends',
      'Take photos before anyone starts to raise it.',
      'boat'),

    sc('fishing-tournament', 'boat', 'I fish in a tournament',
      ['tournament', 'fishing tournament', 'derby', 'contest', 'bass', 'walleye', 'competition'],
      'yes', 'Yes. Fishing tournaments are fine.',
      'Fishing tournaments are covered like any other day on the water. Speed races are not.',
      '$500 if the boat is damaged'),

    sc('boat-racing', 'boat', 'I race my boat',
      ['race', 'racing', 'speed', 'regatta', 'drag', 'speed race'],
      'no', 'No. Racing is not covered.',
      'Speed races and speed contests are not covered. That includes practice for a race. Fishing tournaments are fine.',
      'All of it'),

    sc('friend-hurt-on-boat', 'boat', 'A friend gets hurt on my boat',
      ['hurt', 'injured', 'injury', 'guest', 'passenger', 'friend', 'overboard', 'tubing', 'skier', 'waterskier'],
      'yes', 'Yes. We pay their medical bills.',
      'Medical bills for people on your boat are paid up to $5,000. If they sue, or someone on another boat is hurt, Liability pays up to $300,000. You pay nothing.',
      'Nothing',
      'Call 911 for any serious injury. Then call us the same day.',
      'boat'),

    sc('boat-needs-tow', 'boat', 'My boat breaks down and needs a tow on the lake',
      ['tow', 'towed', 'breakdown', 'broke down', 'stranded', 'rescue', 'engine died', 'ran out of gas', 'stuck'],
      'yes', 'Yes. We pay for a rescue tow, up to $1,000.',
      'A rescue tow on Lake Ansel is covered up to $1,000 each time, and you pay nothing for it. Fixing the motor itself is not covered if it quit from wear.',
      'Nothing',
      'Keep the tow receipt.',
      'boat'),

    sc('boat-for-pay', 'boat', 'I take paying guests fishing',
      ['guide', 'charter', 'rental', 'paying', 'paid trips', 'customers', 'for pay', 'fishing guide', 'business'],
      'no', 'No. Using the boat for pay is not covered.',
      'Renting your boat out, or guiding paying guests, is not covered. If you plan to do it, call us first. There may be a different policy for it.',
      'All of it'),

    sc('grandson-drives-boat', 'boat', 'My grandson drives the boat',
      ['grandson', 'granddaughter', 'grandchild', 'grandkids', 'kid', 'teen', 'friend', 'borrow', 'someone else', 'driver', 'lend'],
      'depends', 'OK if you said yes, and they are at least 16.',
      'If you gave permission, and the driver is at least 16 years old, your boat is covered. If they are younger than 16, or took the boat without asking, it is not.',
      '$500 if the boat is damaged')
  ];
}

// ---------------------------------------------------------------------------------------------
// bill
// ---------------------------------------------------------------------------------------------

function buildBill(nowMs) {
  var due = nowMs + 6 * DAY;
  var grace = due + 10 * DAY;
  var p = lakeParts(due);
  return {
    id: 'bill_' + p.y + pad2(p.m + 1),
    periodLabel: MONTHS[p.m],
    dueDate: iso(due),
    graceUntil: iso(grace),
    totalCents: 11890 + 9760 + 2315, // 23965
    previousTotalCents: 10220 + 8745 + 2275, // 21240
    status: 'due',
    headlineWhy: 'Your bill is $27.25 higher than last month. Most of it ($16.70) is your home: building costs went up, so we raised how much we would pay to rebuild it. Your open claim has not changed your bill.',
    lines: [
      {
        policyId: 'home',
        label: 'Home \u2014 14 Cormorant Lane',
        cents: 11890,
        previousCents: 10220,
        why: "$11.30 is because building costs around the lake went up 6.4% this year. So we raised the amount we would pay to rebuild your house, from $362,000 to $385,000. That way you could still afford to rebuild. $5.40 is this year's rate change for homes on Lake Ansel, because there were more storm claims."
      },
      {
        policyId: 'auto',
        label: 'Car \u2014 2019 Subaru Outback',
        cents: 9760,
        previousCents: 8745,
        why: "$7.25 is this year's rate change. Repairs cost more, and deer crashes are up in Anselm County. $2.90 is because you now drive about 11,000 miles a year, not 7,500."
      },
      {
        policyId: 'boat',
        label: 'Boat \u2014 \u201cSecond Wind\u201d',
        cents: 2315,
        previousCents: 2275,
        why: '+$0.90 because you raised the agreed value of the boat from $11,000 to $11,500, for the new trolling motor. \u2212$0.50 because you took a boating-safety course, which earns a discount.'
      }
    ]
  };
}

function buildPaymentMethods() {
  return [
    { id: 'pm_visa', type: 'card', label: 'Visa ending 4417', last4: '4417', exp: '08/28', isDefault: true },
    { id: 'pm_bank', type: 'bank', label: 'Lakeshore Credit Union checking ending 6620', last4: '6620', isDefault: false }
  ];
}

function buildPayments(nowMs) {
  return [
    { id: 'pay_seed_3', at: iso(nowMs - 24 * DAY), cents: 21240, methodLabel: 'Visa ending 4417', status: 'paid', receiptNo: 'R-482913' },
    { id: 'pay_seed_2', at: iso(nowMs - 55 * DAY), cents: 21240, methodLabel: 'Visa ending 4417', status: 'paid', receiptNo: 'R-471160' },
    { id: 'pay_seed_1', at: iso(nowMs - 85 * DAY), cents: 20910, methodLabel: 'Lakeshore Credit Union checking ending 6620', status: 'paid', receiptNo: 'R-455872' }
  ];
}

// ---------------------------------------------------------------------------------------------
// seeded claims
// ---------------------------------------------------------------------------------------------

function photo(name) { return { id: name, url: '/api/media/' + name + '.jpg' }; }

function mkMsg(claimId, n, from, name, text, atMs, photoNames) {
  return {
    id: 'm_' + claimId + '_' + n,
    claimId: claimId,
    from: from,
    name: name,
    text: text,
    at: iso(atMs),
    photos: (photoNames || []).map(photo)
  };
}

function buildPipeClaim(nowMs, customer) {
  var id = 'clm_pipe_0412';
  var dale = ADJUSTERS.dale;
  var A = dale.name;
  var N = customer.firstName;
  var C = customer.name;

  var reported = nearestLocal(nowMs - 9 * DAY, 22, 20);
  var incident = reported - 35 * MIN;
  var greet = nextWorkLocal(reported, 8, 10);
  var visit = prevWorkLocal(nowMs - 5 * DAY + 12 * HOUR, 10, 30); // about 5 days ago, on a weekday
  if (visit < greet + 20 * HOUR) visit = nextWorkLocal(greet + 20 * HOUR, 10, 30);
  var draft = nowMs - 20 * HOUR;

  var visitDay = fmtDateLong(visit);

  var messages = [
    mkMsg(id, 1, 'customer', C,
      'A pipe burst above the laundry room tonight. I shut the water off at the main valve. The floor is soaked and the ceiling is stained. Photos are attached.',
      reported, ['laundry-floor', 'ceiling-stain']),
    mkMsg(id, 2, 'system', 'Harbor & Pine', A + ' is now handling your claim.', greet - 2 * MIN),
    mkMsg(id, 3, 'adjuster', A,
      'Good morning, ' + N + '. This is Dale Ostrowski. I will be handling your claim.\n\n' +
      "I'm sorry about your laundry room. Shutting off the water was exactly the right thing to do.\n\n" +
      "I'd like to come and see it in person. Would " + visitDay + ', around 10:30 in the morning, work for you? Please do not throw out anything wet until I have seen it.',
      greet),
    mkMsg(id, 4, 'customer', C,
      'Yes, ' + weekdayName(visit) + " at 10:30 is fine. I'll be home. Is there anything I should do before then?",
      greet + 34 * MIN),
    mkMsg(id, 5, 'adjuster', A,
      'Just keep a fan running in there and take a photo of anything you move.\n\nKeep every receipt, too. I will see you ' + weekdayName(visit) + '.',
      greet + 58 * MIN),
    mkMsg(id, 6, 'adjuster', A,
      'Thank you for showing me around today, ' + N + '. I took photos and measurements.\n\n' +
      'A pipe that bursts all at once is covered. That includes the ceiling, the floor and the bottom of the wall.\n\n' +
      'Please keep the fan going and keep every receipt, your plumber\'s too. I will send you a draft estimate in a few days.',
      visit + 140 * MIN),
    mkMsg(id, 7, 'customer', C,
      "The plumber came yesterday and fixed the pipe. I'll get you his bill as soon as I have it.",
      visit + 30 * HOUR),
    mkMsg(id, 8, 'adjuster', A,
      N + ', I have a draft estimate. It comes to $6,480 for the pipe, the ceiling, the floor and paint.\n\n' +
      'If it stands, we pay $5,480. You pay the first $1,000.\n\n' +
      'To finish it, I need two things:\n1. Your plumber\'s invoice. Even a handwritten receipt works.\n2. Photos of the ceiling and floor once they have dried.\n\n' +
      'Send them here when you can.',
      draft)
  ];

  var d = {
    id: id,
    number: 'HP-C-' + yy(reported) + '-0412',
    kind: 'home',
    policyId: 'home',
    title: 'Burst pipe in the laundry room',
    status: 'waiting_on_you',
    statusLabel: 'Waiting on you',
    waitingOn: 'you',
    waitingForCount: 2,
    headline: "Waiting on you: your plumber's invoice and photos",
    reportedAt: iso(reported),
    incidentAt: iso(incident),
    updatedAt: iso(draft),
    messageCount: messages.length,
    where: '14 Cormorant Lane, laundry room',
    summary: 'A pipe above the laundry room burst at night. Water came through the ceiling and onto the floor.',
    adjuster: Object.assign({}, dale),
    holder: A + ', your adjuster',
    tasks: [
      {
        id: 't_invoice',
        title: "Your plumber's invoice",
        detail: 'Even a handwritten receipt works. We need it to pay for the pipe repair.',
        kind: 'document',
        done: false
      },
      {
        id: 't_photos',
        title: "Photos of the ceiling and floor once they've dried",
        detail: 'Take a wide photo of each, then a close-up of any stain. Daylight is best.',
        kind: 'photo',
        done: false,
        dueAt: iso(nowMs + 5 * DAY)
      }
    ],
    steps: [
      { key: 'reported', label: 'Reported', state: 'done', at: iso(reported) },
      { key: 'assigned', label: 'Adjuster assigned', state: 'done', at: iso(greet - 2 * MIN) },
      { key: 'visit', label: 'Home visit', state: 'done', at: iso(visit) },
      { key: 'estimate', label: 'Estimate', state: 'now', at: iso(draft), note: 'Draft estimate $6,480' },
      { key: 'payment', label: 'Payment', state: 'todo' }
    ],
    next: {
      title: 'Send us two things, then Dale can finish your estimate',
      text: 'Once we have your plumber\'s invoice and photos of the dried ceiling and floor, Dale finishes the estimate (about 2 business days) and the payment goes out within 5 days after you approve it.',
      when: 'Waiting on you'
    },
    money: {
      deductibleCents: 100000,
      estimateCents: 648000,
      note: 'If the estimate stands, we pay $5,480 and you pay the first $1,000'
    },
    coverageNote: 'Covered under your Home policy. A pipe that bursts all at once is covered. You pay the first $1,000.',
    messages: messages
  };
  return finalizeClaim(d);
}

function buildLogClaim(nowMs, customer) {
  var id = 'clm_log_0731';
  var priya = ADJUSTERS.priya;
  var A = priya.name;
  var N = customer.firstName;
  var C = customer.name;

  var reported = lakeAt(monthsBefore(nowMs, 15), 14, 20);
  var incident = reported - 3 * HOUR;
  var greet = nextWorkLocal(reported, 8, 30);
  var estimateIn = nextWorkLocal(reported + 4 * DAY, 16, 15);
  var paidAt = lakeAt(monthsBefore(nowMs, 14), 15, 5);
  var paidDate = fmtDateFull(paidAt);

  var messages = [
    mkMsg(id, 1, 'customer', C,
      'I hit a log on Lake Ansel this afternoon, off Heron Point. The propeller is chewed up and the motor sounds rough. I got back to the dock slowly. Photo attached.',
      reported, ['boat-propeller']),
    mkMsg(id, 2, 'system', 'Harbor & Pine', A + ' is now handling your claim.', greet - 2 * MIN),
    mkMsg(id, 3, 'adjuster', A,
      'Hi ' + N + ', this is Priya. I am sorry about Second Wind, and I am glad you are safe.\n\n' +
      'Hitting a log is covered under your Boat policy. You pay the first $500, and we pay the rest of the repair.\n\n' +
      'Please take the boat to any marine shop you like and ask for a written estimate. Send me a photo of it here.',
      greet),
    mkMsg(id, 4, 'customer', C,
      'The shop says the propeller and the lower part of the motor both need replacing. Their estimate is $2,462.',
      estimateIn),
    mkMsg(id, 5, 'adjuster', A,
      "I've approved the $2,462 estimate. Your share is $500, so we sent $1,962 today to the account we have on file. It should arrive in 1 to 3 business days.\n\n" +
      'Thank you for making this easy, ' + N + '. Enjoy Second Wind.',
      paidAt)
  ];

  var d = {
    id: id,
    number: 'HP-C-' + yy(reported) + '-0731',
    kind: 'boat',
    policyId: 'boat',
    title: 'Hit a submerged log on Lake Ansel',
    status: 'paid',
    statusLabel: 'Paid',
    waitingOn: null,
    waitingForCount: 0,
    headline: 'Paid: $1,962. All done.',
    reportedAt: iso(reported),
    incidentAt: iso(incident),
    updatedAt: iso(paidAt),
    messageCount: messages.length,
    where: 'Lake Ansel, off Heron Point',
    summary: 'The boat hit a log under the water. The propeller and the lower part of the motor were damaged.',
    adjuster: Object.assign({}, priya),
    holder: 'Nobody. This claim is finished.',
    tasks: [],
    steps: [
      { key: 'reported', label: 'Reported', state: 'done', at: iso(reported) },
      { key: 'assigned', label: 'Adjuster assigned', state: 'done', at: iso(greet - 2 * MIN) },
      { key: 'inspection', label: 'Damage checked', state: 'done', at: iso(estimateIn) },
      { key: 'estimate', label: 'Estimate approved', state: 'done', at: iso(paidAt) },
      { key: 'payment', label: 'Paid', state: 'done', at: iso(paidAt) }
    ],
    next: { title: 'All done', text: 'We paid $1,962 on ' + paidDate + '. Nothing more to do.' },
    money: {
      deductibleCents: 50000,
      estimateCents: 246200,
      paidCents: 196200,
      paidAt: iso(paidAt),
      note: 'The repair was $2,462. You paid the first $500. We paid the other $1,962.'
    },
    coverageNote: 'Covered under your Boat policy. You paid the $500 deductible.',
    messages: messages
  };
  return finalizeClaim(d);
}

// ---------------------------------------------------------------------------------------------
// the whole world
// ---------------------------------------------------------------------------------------------

function toMs(now) {
  var ms = now instanceof Date ? now.getTime() : (typeof now === 'number' ? now : (typeof now === 'string' ? new Date(now).getTime() : Date.now()));
  return isNaN(ms) ? Date.now() : ms;
}

function buildSeed(now) {
  var t = toMs(now);
  var customer = buildCustomer();
  return {
    customer: customer,
    policies: buildPolicies(t, customer),
    scenarios: buildScenarios(),
    bill: buildBill(t),
    paymentMethods: buildPaymentMethods(),
    payments: buildPayments(t),
    contacts: buildContacts(),
    claims: [buildPipeClaim(t, customer), buildLogClaim(t, customer)]
  };
}

/** What GET /api/me returns for the seeded world: the same seed, with claims summarised (newest first). */
function buildMe(now) {
  var t = toMs(now);
  var sd = buildSeed(t);
  return {
    serverTime: iso(t),
    customer: sd.customer,
    policies: sd.policies,
    scenarios: sd.scenarios,
    bill: sd.bill,
    paymentMethods: sd.paymentMethods,
    payments: sd.payments,
    claims: sd.claims.map(claimSummary).sort(function (a, b) { return a.reportedAt < b.reportedAt ? 1 : a.reportedAt > b.reportedAt ? -1 : 0; }),
    contacts: sd.contacts
  };
}

exports.buildSeed = buildSeed;
exports.buildMe = buildMe;
exports.claimSummary = claimSummary;
exports.finalizeClaim = finalizeClaim;
exports.ADJUSTERS = ADJUSTERS;
exports.STATUS_LABELS = STATUS_LABELS;
exports.WAITING_ON = WAITING_ON;
exports.fmtMoney = fmtMoney;
exports.fmtDate = fmtDate;
exports.fmtDateLong = fmtDateLong;
exports.fmtDateFull = fmtDateFull;
exports.lakeAt = lakeAt;
