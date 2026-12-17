'use strict';
/**
 * The invented world of Harbor & Pine Mutual and its one customer.
 *
 * buildWorld(now) returns a fresh Snapshot (see shared/types.d.ts) with every
 * date worked out from `now`, so the story always reads as "this week".
 *
 * Pure JavaScript on purpose: no Node APIs and no imports. The API server
 * uses it, and Metro bundles the same file into the app as the offline seed.
 *
 * Dates:
 *  - dueDate, nextBillDate, effective, expires are date-only (yyyy-mm-dd).
 *  - everything else is a full ISO timestamp made from local wall-clock time.
 */

var MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pad(n) {
  return n < 10 ? '0' + n : String(n);
}

/** yyyy-mm-dd of a local calendar day */
function ymd(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

/** The local calendar day `days` away from `now`, at h:mm local time. */
function dayAt(now, days, h, m) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h || 0, m || 0, 0, 0);
}

/** Same day-of-month `n` months away; the 31st becomes the last day of a short month. */
function addMonths(d, n) {
  var y = d.getFullYear();
  var m = d.getMonth() + n;
  var last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d.getDate(), last), d.getHours(), d.getMinutes(), 0, 0);
}

function iso(d) {
  return d.toISOString();
}

function priya() {
  return { name: 'Priya Nair', firstName: 'Priya', phone: '(218) 555-0142', hours: 'Weekdays 8 to 5' };
}

function tom() {
  return { name: 'Tom Bergstrom', firstName: 'Tom', phone: '(218) 555-0142', hours: 'On call this week, day and night' };
}

function photo(id) {
  return { id: id, url: '/api/photos/' + id };
}

function kitchenClaim(now) {
  var visitDay = dayAt(now, -7, 10, 0);
  var asked = iso(dayAt(now, -2, 10, 15));
  var ceiling = [photo('seed-ceiling-1'), photo('seed-ceiling-2')];
  return {
    id: 'HP-26-01187',
    policyId: 'home',
    title: 'Water through the kitchen ceiling',
    what: 'Water came through the kitchen ceiling',
    where: '14 Loon Hollow Road (home)',
    when: iso(dayAt(now, -9, 6, 40)),
    note:
      'Woke up to water dripping onto the kitchen table. Shut the water off at the main. The upstairs bathroom floor is wet.',
    safe: 'ok',
    others: { none: true },
    filedAt: iso(dayAt(now, -9, 7, 5)),
    status: 'reviewing',
    statusLine: "Priya is waiting for one thing from you: a photo of the plumber's invoice.",
    nextLine:
      'Once she has it, Priya checks the repair estimate, usually within 2 working days. Then $4,980 goes to your bank account.',
    waitingOn: 'you',
    ask: {
      id: 'ask-invoice',
      title: "Send a photo of the plumber's invoice",
      detail:
        'Priya needs it to confirm what burst and when. It is the last thing she needs before she can approve the repair.',
      kind: 'photo',
      askedAt: asked,
    },
    adjuster: priya(),
    timeline: [
      { id: 'tl-01187-1', at: iso(dayAt(now, -9, 7, 5)), title: 'You reported it' },
      {
        id: 'tl-01187-2',
        at: iso(dayAt(now, -9, 7, 20)),
        title: 'Drying crew sent',
        detail:
          'Northshore Restoration arrived at 9:30 with fans and a dehumidifier. This emergency work is covered.',
      },
      { id: 'tl-01187-3', at: iso(dayAt(now, -9, 11, 0)), title: 'Priya Nair took your claim' },
      {
        id: 'tl-01187-4',
        at: iso(dayAt(now, -7, 10, 50)),
        title: 'Priya visited and looked at the ceiling',
        detail: 'The kitchen ceiling, one wall and part of the floor need replacing.',
      },
      {
        id: 'tl-01187-5',
        at: iso(dayAt(now, -5, 14, 20)),
        title: 'Repair estimate received',
        detail: 'Kessler Building quoted $6,480. You pay the first $1,500. We pay $4,980.',
      },
      { id: 'tl-01187-6', at: asked, title: "Priya asked you for the plumber's invoice" },
    ],
    messages: [
      {
        id: 'msg-01187-1',
        from: 'company',
        name: 'Harbor & Pine',
        text: "We have your report. A drying crew is on the way. You don't need to do anything else right now.",
        at: iso(dayAt(now, -9, 7, 6)),
        photos: [],
      },
      {
        id: 'msg-01187-2',
        from: 'adjuster',
        name: 'Priya Nair',
        text:
          "Hello June, this is Priya Nair. I'm looking after your claim from here on. The drying crew tells me the fans are running. I'd like to come and see the kitchen on " +
          WEEKDAYS[visitDay.getDay()] +
          ' morning. Does 10 work?',
        at: iso(dayAt(now, -9, 11, 2)),
        photos: [],
      },
      {
        id: 'msg-01187-3',
        from: 'you',
        name: 'You',
        text: 'Yes, 10 is fine. Thank you.',
        at: iso(dayAt(now, -9, 11, 20)),
        photos: [],
      },
      {
        id: 'msg-01187-4',
        from: 'adjuster',
        name: 'Priya Nair',
        text:
          "Good to meet you today. The damage from the water is covered. One honest note: the pipe repair itself is not. Fixing the part that failed is the owner's to pay; the damage it did is ours.",
        at: iso(dayAt(now, -7, 11, 35)),
        photos: [],
      },
      {
        id: 'msg-01187-5',
        from: 'you',
        name: 'You',
        text: 'Two more photos of the ceiling now that it has dried.',
        at: iso(dayAt(now, -5, 9, 10)),
        photos: [photo('seed-ceiling-1'), photo('seed-ceiling-2')],
      },
      {
        id: 'msg-01187-6',
        from: 'adjuster',
        name: 'Priya Nair',
        text:
          "Kessler's estimate looks fair to me. Before I approve it I need one thing: a photo of the plumber's invoice. The paper copy is fine, just lay it flat on the table.",
        at: asked,
        photos: [],
      },
    ],
    photos: ceiling,
    deductible: 1500,
  };
}

function hailClaim(now) {
  var year = now.getFullYear() - 1;
  var happened = new Date(year, 6, 28, 16, 30, 0, 0);
  var filed = new Date(year, 6, 29, 8, 15, 0, 0);
  var visit = new Date(year, 6, 31, 14, 0, 0, 0);
  var paidOn = new Date(year, 7, 14, 10, 0, 0, 0);
  return {
    id: 'HP-25-00642',
    policyId: 'boat',
    title: 'Hail damage to the boat',
    what: 'Hail dented the hull and cracked the windshield',
    where: 'At the dock, 14 Loon Hollow Road',
    when: iso(happened),
    note: '',
    safe: 'ok',
    others: { none: true },
    filedAt: iso(filed),
    status: 'paid',
    statusLine: 'Paid. $1,840 went to your bank account on August 14, ' + year + '.',
    nextLine: 'Nothing more to do. This claim is closed.',
    waitingOn: 'nobody',
    adjuster: tom(),
    timeline: [
      { id: 'tl-00642-1', at: iso(filed), title: 'You reported it' },
      { id: 'tl-00642-2', at: iso(new Date(year, 6, 29, 9, 30, 0, 0)), title: 'Tom Bergstrom took your claim' },
      {
        id: 'tl-00642-3',
        at: iso(new Date(year, 6, 31, 14, 40, 0, 0)),
        title: 'Tom looked at the boat at your dock',
        detail: 'Dents along one side of the hull and a cracked windshield. All of it from the hail.',
      },
      {
        id: 'tl-00642-4',
        at: iso(new Date(year, 7, 6, 11, 10, 0, 0)),
        title: 'Repair estimate received',
        detail: 'Tamarack Marine quoted $2,340. You pay the first $500. We pay $1,840.',
      },
      {
        id: 'tl-00642-5',
        at: iso(paidOn),
        title: 'We paid $1,840',
        detail: 'Sent to your bank account ending 2204.',
      },
    ],
    messages: [
      {
        id: 'msg-00642-1',
        from: 'company',
        name: 'Harbor & Pine',
        text: "We have your report. An adjuster will message you here this morning. You don't need to do anything else right now.",
        at: iso(new Date(year, 6, 29, 8, 16, 0, 0)),
        photos: [],
      },
      {
        id: 'msg-00642-2',
        from: 'adjuster',
        name: 'Tom Bergstrom',
        text:
          "Hello June, this is Tom Bergstrom. Sorry about the boat. Hail damage is covered. You pay the first $500 and we pay the rest. I'd like to come and look at it at your dock on " +
          WEEKDAYS[visit.getDay()] +
          ' afternoon. Does 2 work?',
        at: iso(new Date(year, 6, 29, 9, 32, 0, 0)),
        photos: [],
      },
      {
        id: 'msg-00642-3',
        from: 'adjuster',
        name: 'Tom Bergstrom',
        text:
          'Your payment went out today: $2,340 for the repair, less your $500, so $1,840 to your bank account. This claim is now closed. Enjoy the rest of the summer on the water.',
        at: iso(new Date(year, 7, 14, 10, 5, 0, 0)),
        photos: [],
      },
    ],
    photos: [photo('seed-boat-1')],
    deductible: 500,
    payout: { amount: 1840, paidOn: iso(paidOn), method: 'Bank account ending 2204', estimate: 2340 },
  };
}

function buildBill(now) {
  var due = dayAt(now, 6, 12, 0);
  var confirmations = ['HP-PAY-118204', 'HP-PAY-109377', 'HP-PAY-100951'];
  var history = [];
  for (var i = 1; i <= 3; i++) {
    var paid = addMonths(due, -i);
    paid.setHours(9, 10 + i * 7, 0, 0);
    history.push({
      id: 'pay-' + paid.getFullYear() + '-' + pad(paid.getMonth() + 1),
      date: iso(paid),
      amount: 229.85,
      method: 'Visa ending 4417',
      confirmation: confirmations[i - 1],
    });
  }
  return {
    id: 'bill-' + due.getFullYear() + '-' + pad(due.getMonth() + 1),
    label: MONTHS[due.getMonth()] + ' bill',
    amountDue: 247.1,
    dueDate: ymd(due),
    lastAmount: 229.85,
    status: 'due',
    lines: [
      { policyId: 'home', label: 'Home · 14 Loon Hollow Road', amount: 128.4, lastAmount: 116.9 },
      { policyId: 'auto', label: 'Car · 2019 Subaru Outback', amount: 96.2, lastAmount: 90.45 },
      { policyId: 'boat', label: 'Boat · Second Wind', amount: 22.5, lastAmount: 22.5 },
    ],
    changes: [
      {
        policyId: 'home',
        label: 'Home',
        delta: 11.5,
        why:
          'It now costs more to rebuild a house here. Lumber and labor around the lake went up about 6% this year, so we raised the amount your house is insured for from $389,000 to $412,000. Insuring more costs more.',
      },
      {
        policyId: 'auto',
        label: 'Car',
        delta: 5.75,
        why:
          'Car repairs cost more across the county this year. Every Harbor & Pine car policy here went up about 6% when it renewed. It is not because of anything you did.',
      },
      { policyId: 'boat', label: 'Boat', delta: 0, why: 'No change.' },
    ],
    reassurance:
      "Your kitchen claim and last year's hail claim did not change this bill. Claims you didn't cause don't raise your price with us.",
    methods: [
      { id: 'card-4417', kind: 'card', label: 'Visa ending 4417', detail: 'Card on file', isDefault: true },
      {
        id: 'bank-2204',
        kind: 'bank',
        label: 'Checking ending 2204',
        detail: 'Tamarack Community Credit Union',
        isDefault: false,
      },
    ],
    history: history,
    nextBillDate: ymd(addMonths(due, 1)),
  };
}

function buildPolicies(now) {
  // The most recent 1st of a month that is at least 10 days behind us.
  var first = new Date(now.getFullYear(), now.getMonth(), 1);
  if (now.getDate() - 1 < 10) first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  var effective = ymd(first);
  var expires = ymd(new Date(first.getFullYear() + 1, first.getMonth(), 1));
  return [
    {
      id: 'home',
      number: 'H-2044180',
      label: 'Home',
      itemName: '14 Loon Hollow Road',
      itemDetail: 'House, garage and dock',
      effective: effective,
      expires: expires,
      monthly: 128.4,
      insured: ['June Halvorsen'],
    },
    {
      id: 'auto',
      number: 'A-1183022',
      label: 'Car',
      itemName: '2019 Subaru Outback',
      itemDetail: 'Green · plate HPN 417',
      effective: effective,
      expires: expires,
      monthly: 96.2,
      insured: ['June Halvorsen'],
      vehicle: {
        year: 2019,
        make: 'Subaru',
        model: 'Outback Premium',
        color: 'Green',
        vin: '4S4BSANC5K3301746',
        plate: 'HPN 417',
        plateState: 'MN',
      },
    },
    {
      id: 'boat',
      number: 'B-0312761',
      label: 'Boat',
      itemName: 'Second Wind',
      itemDetail: '16 ft Lund fishing boat and trailer',
      effective: effective,
      expires: expires,
      monthly: 22.5,
      insured: ['June Halvorsen'],
      vessel: {
        year: 2016,
        make: 'Lund',
        model: '1650 Rebel XL',
        name: 'Second Wind',
        registration: 'MN 4417 HP',
        hullId: 'LBBX1650A616',
        motor: 'Mercury 60 hp',
      },
    },
  ];
}

/**
 * @param {Date} [now]
 * @returns a fresh Snapshot; nothing in it is shared with an earlier call.
 */
function buildWorld(now) {
  if (!(now instanceof Date)) now = now == null ? new Date() : new Date(now);
  if (isNaN(now.getTime())) now = new Date();
  return {
    serverTime: iso(now),
    company: {
      name: 'Harbor & Pine Mutual',
      tagline: 'On Tamarack Lake since 1953',
      claimsPhone: '(218) 555-0142',
      roadsidePhone: '(218) 555-0177',
      officePhone: '(218) 555-0100',
      officeAddress: '212 Harbor Street, Tamarack Harbor, MN 56470',
      officeHours: 'Weekdays 8 to 5, Saturday 9 to noon',
      companyCode: '41953',
    },
    customer: {
      id: 'cust-june',
      firstName: 'June',
      lastName: 'Halvorsen',
      memberSince: 2009,
      phone: '(218) 555-0163',
      email: 'june.halvorsen@example.com',
      address: { line1: '14 Loon Hollow Road', city: 'Tamarack Harbor', state: 'MN', zip: '56470' },
    },
    policies: buildPolicies(now),
    claims: [kitchenClaim(now), hailClaim(now)],
    bill: buildBill(now),
  };
}

module.exports = { buildWorld: buildWorld };
