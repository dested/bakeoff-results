import type {
  Adjuster,
  AppData,
  BillInfo,
  Category,
  Claim,
  ClaimPayload,
  OutboxItem,
  Policy,
} from '@/lib/types';
import { addDays, addMonths, shortMonthDayYear, shortDate } from '@/lib/format';

export const CUSTOMER = {
  name: 'Ruth Alvarez',
  firstName: 'Ruth',
  age: 74,
  address: '18 Juniper Lane, Harbor Point',
  city: 'Harbor Point',
  phone: '(555) 014-7268',
  customerId: 'HP-3917',
  since: 1988,
  locationLabel: 'Route 9, near Pine Hollow',
};

export const DANIEL: Adjuster = {
  name: 'Daniel Okafor',
  firstName: 'Daniel',
  role: 'Your claims specialist',
  phone: '(555) 014-2048',
  hours: 'Mon–Sat, 8am–7pm',
  initials: 'DO',
  color: '#D9583B',
};

export const MAYA: Adjuster = {
  name: 'Maya Chen',
  firstName: 'Maya',
  role: 'Claims specialist',
  phone: '(555) 014-2051',
  hours: 'Mon–Fri, 8am–6pm',
  initials: 'MC',
  color: '#2C6B50',
};

export const COMPANY_PHONE = '(555) 014-2042';

export const CATEGORY_META: Record<
  Category,
  {
    label: string;
    noun: string;
    icon: 'car-sport-outline' | 'home-outline' | 'boat-outline';
    whereDefault: string;
    shortWhere: string;
  }
> = {
  auto: {
    label: 'My car',
    noun: 'car',
    icon: 'car-sport-outline',
    whereDefault: 'Route 9, near Pine Hollow',
    shortWhere: 'Route 9',
  },
  home: {
    label: 'My home',
    noun: 'home',
    icon: 'home-outline',
    whereDefault: '18 Juniper Lane, Harbor Point — kitchen',
    shortWhere: '18 Juniper Lane',
  },
  boat: {
    label: 'My boat',
    noun: 'boat',
    icon: 'boat-outline',
    whereDefault: 'Harbor Point Marina, Slip B-14',
    shortWhere: 'Harbor Point Marina',
  },
};

export const INCIDENT_CHOICES: Record<Category, { label: string; sub: string }[]> = {
  auto: [
    { label: 'Hit a deer', sub: 'Animal ran into the road' },
    { label: 'Fender bender', sub: 'Crash with another car' },
    { label: 'Hail or storm damage', sub: 'Dents, glass, or a falling branch' },
    { label: 'Break-in or theft', sub: 'Car or something inside it' },
    { label: 'Something else', sub: 'Tell us in your own words' },
  ],
  home: [
    { label: 'Water damage', sub: 'Burst pipe, leak, or overflow' },
    { label: 'Storm or wind damage', sub: 'Roof, siding, windows, or a fallen tree' },
    { label: 'Fire or smoke', sub: 'Any fire, even a small one' },
    { label: 'Break-in or theft', sub: 'Someone got into the house' },
    { label: 'Something else', sub: 'Tell us in your own words' },
  ],
  boat: [
    { label: 'Hit a rock or dock', sub: 'Collision on the water' },
    { label: 'Storm damage', sub: 'Wind, waves, or lightning' },
    { label: 'Motor trouble', sub: 'Sudden damage to the motor' },
    { label: 'Theft or break-in', sub: 'Boat, motor, or gear taken' },
    { label: 'Something else', sub: 'Tell us in your own words' },
  ],
};

const year = new Date().getFullYear();
const autoYear = year;
const homeYear = new Date().getMonth() >= 2 ? year : year - 1;
const boatYear = new Date().getMonth() >= 4 ? year : year - 1;

export const BILL_LINES = [
  {
    id: 'home',
    name: 'Home protection',
    detail: '18 Juniper Lane',
    amount: 152.6,
    previous: 141.5,
    change: 11.1,
    shortReason: 'Rebuild cost updated',
    reason:
      'We updated the cost to rebuild your home to $420,000. That added $11.10 to your monthly home amount.',
  },
  {
    id: 'auto',
    name: 'Auto protection',
    detail: '2019 Subaru Forester',
    amount: 65.8,
    previous: 62.7,
    change: 3.1,
    shortReason: 'State safe-driving fee up',
    reason:
      "A statewide safe-driving fee went up for every auto policy. Your safe-driver discount didn't change.",
  },
];

export const PAYMENT_METHODS = [
  {
    id: 'visa-4021',
    brand: 'visa' as const,
    last4: '4021',
    label: 'Visa ending 4021',
    sublabel: 'Expired 11/26',
    expired: true,
  },
  {
    id: 'visa-7340',
    brand: 'visa' as const,
    last4: '7340',
    label: 'Visa ending 7340',
    sublabel: 'Harbor Point Credit Union · checking',
  },
];

export const POLICIES: Record<Category, Policy> = {
  auto: {
    category: 'auto',
    label: 'Auto',
    policyNumber: 'HP-A-3917-26',
    nickname: '2019 Subaru Forester',
    effective: `Jan 1, ${autoYear}`,
    renews: `Jan 1, ${autoYear + 1}`,
    premiumNote: '$65.80 / month',
    plainSummary:
      'Your Forester is covered for crashes, hitting an animal, storms and theft — with a $500 deductible when you hit a deer.',
    covered: [
      {
        title: 'Hitting a deer or other animal',
        detail:
          "Covered as a comprehensive claim with your $500 deductible. It won't raise your rate.",
      },
      {
        title: 'Crashes with another car',
        detail:
          'We fix your Forester and pay for injuries you cause to others, up to your limits.',
      },
      {
        title: 'Storm, hail, fire or theft',
        detail: 'Covered with your $500 deductible.',
      },
      {
        title: 'Roadside help and a rental car',
        detail:
          'Towing, jump-starts and lockouts are included. Up to $40 a day for a rental, for 30 days.',
      },
      {
        title: 'If someone else causes a crash',
        detail:
          "We fix your car first, then get paid back. You still pay your $500 deductible unless the other driver's insurance accepts fault.",
      },
    ],
    notCovered: [
      {
        title: 'Driving for pay',
        detail:
          "Rideshare, food delivery and courier apps aren't covered. You'd need a commercial policy.",
      },
      {
        title: 'Wear, tear and mechanical breakdown',
        detail: 'A worn engine, old brakes or a slipping transmission is not a sudden loss.',
      },
      {
        title: 'Your things inside the car',
        detail:
          'A laptop, tools or luggage stolen from the car are not covered here. Your home policy may help.',
      },
      {
        title: 'Custom parts over $1,000',
        detail: 'Unless you added them to the policy.',
      },
    ],
    pay: {
      deductible: 500,
      deductibleLabel: 'Your auto deductible',
      rows: [
        { label: 'Hitting a deer', value: 'First $500, then we pay the rest' },
        { label: 'Crash repair', value: 'First $500, then we pay the rest' },
        {
          label: 'Injuries to others',
          value: '$0 — we pay up to $250,000 per person / $500,000 per crash',
        },
        { label: 'Roadside and towing', value: '$0 — included, no deductible' },
      ],
      bottomLine: "Hit a deer? You pay $500. That's it. It is not an at-fault claim.",
    },
    scenarios: [
      {
        id: 'auto-deer',
        question: 'I hit a deer.',
        tags: ['deer', 'animal', 'hit', 'collision', 'car', 'road', 'forest'],
        verdict: 'yes',
        headline: 'Yes — covered.',
        detail:
          'Hitting a deer is covered under comprehensive coverage. You pay your $500 deductible; we pay the rest. It will not raise your premium.',
      },
      {
        id: 'auto-borrow',
        question: 'My neighbor borrows my car.',
        tags: ['borrow', 'neighbor', 'friend', 'driver', 'teen', 'son', 'daughter', 'lend'],
        verdict: 'depends',
        headline: 'It depends on who is driving.',
        detail:
          "A licensed friend driving once with your permission is covered. Anyone who drives your Forester regularly must be listed on your policy. If they aren't, a claim could be denied.",
        actionNote: 'Call us before a regular driver starts using it.',
      },
      {
        id: 'auto-delivery',
        question: 'I deliver food in my car.',
        tags: ['delivery', 'doordash', 'uber', 'rideshare', 'work', 'business', 'pay', 'job'],
        verdict: 'no',
        headline: "No — not while you're driving for pay.",
        detail:
          "Delivering food or driving for rideshare apps isn't covered by this policy. You'd need separate commercial coverage.",
      },
      {
        id: 'auto-branch',
        question: 'A storm branch dents my hood.',
        tags: ['tree', 'branch', 'storm', 'hail', 'wind', 'hood', 'dent'],
        verdict: 'yes',
        headline: 'Yes — covered.',
        detail:
          'Storm and falling-object damage is covered under comprehensive coverage, less your $500 deductible.',
      },
      {
        id: 'auto-engine',
        question: 'My engine just wears out.',
        tags: ['engine', 'wear', 'mechanical', 'breakdown', 'old', 'brakes', 'transmission'],
        verdict: 'no',
        headline: "No — wear and tear isn't covered.",
        detail:
          'This policy pays for sudden, accidental damage, not parts that wear out over time.',
      },
    ],
    watchOut: [
      {
        verdict: 'yes',
        title: 'Deer hits are covered',
        detail: 'You pay your $500 deductible. It is not an at-fault claim.',
      },
      {
        verdict: 'no',
        title: 'Driving for pay is not covered',
        detail: 'Food delivery and rideshare need a separate commercial policy.',
      },
      {
        verdict: 'depends',
        title: 'Regular drivers must be listed',
        detail: "An unlisted regular driver's claim could be denied.",
      },
    ],
  },
  home: {
    category: 'home',
    label: 'Home',
    policyNumber: 'HP-H-2048-3917',
    nickname: '18 Juniper Lane',
    effective: `Mar 1, ${homeYear}`,
    renews: `Mar 1, ${homeYear + 1}`,
    premiumNote: '$152.60 / month',
    plainSummary:
      'Your house and the things in it are covered for sudden damage like burst pipes, fire and wind — not floods, slow leaks or sinking ground.',
    covered: [
      {
        title: 'A pipe bursts or a water heater lets go',
        detail: 'Sudden water damage inside the house is covered, including drying and repairs.',
      },
      {
        title: 'Fire, smoke and lightning',
        detail: 'We rebuild or repair your home and replace what was damaged.',
      },
      {
        title: 'Wind and hail',
        detail: 'Shingles, siding, windows and other storm damage are covered.',
      },
      {
        title: 'A falling tree hits the house',
        detail: 'Covered, including removing the part that landed on the house.',
      },
      {
        title: 'Someone is hurt at your house',
        detail:
          "If a guest is injured and you're responsible, we pay their medical bills up to $5,000 and defend you in a lawsuit.",
      },
    ],
    notCovered: [
      {
        title: 'Flood water from the lake or river',
        detail: "Rising water is never covered by this policy. You'd need a separate flood policy.",
      },
      {
        title: 'Slow leaks and rot you did not notice',
        detail: "Damage that builds up over weeks or months isn't a sudden loss.",
      },
      {
        title: 'Sewer or drain backup',
        detail:
          "You don't have backup coverage on this policy, so water coming up through drains isn't covered.",
      },
      {
        title: 'Cracks from settling ground',
        detail: "Earth movement and settling aren't covered.",
      },
      {
        title: 'The car, boat or golf cart',
        detail: 'Vehicles and boats have their own policies.',
      },
    ],
    pay: {
      deductible: 1000,
      deductibleLabel: 'Your home deductible',
      rows: [
        { label: 'Burst pipe or water damage', value: 'First $1,000, then we pay the rest' },
        { label: 'Fire or wind damage', value: 'First $1,000, then we pay the rest' },
        { label: 'Someone sues you', value: '$0 — we pay up to $300,000 and cover your lawyer' },
        {
          label: 'Flood water',
          value: '$0 — not covered. A separate flood policy is needed.',
        },
      ],
      bottomLine: 'If flood water comes in, we pay $0. Flood is not covered.',
    },
    scenarios: [
      {
        id: 'home-flood',
        question: 'The river floods my basement.',
        tags: ['flood', 'river', 'lake', 'rising', 'basement', 'water', 'storm'],
        verdict: 'no',
        headline: "No — flood water isn't covered.",
        detail:
          "Rising water from outside is excluded. Your policy won't pay for flood damage, even though you're near the lake. A separate flood policy can cover it.",
        actionNote: 'Ask us about a separate flood policy before the spring melt.',
      },
      {
        id: 'home-pipe',
        question: 'A pipe bursts under my sink.',
        tags: ['pipe', 'burst', 'sink', 'water', 'leak', 'kitchen'],
        verdict: 'yes',
        headline: 'Yes — sudden water damage is covered.',
        detail:
          'A burst pipe is sudden and accidental. You pay your $1,000 deductible; we pay the rest, including drying.',
      },
      {
        id: 'home-slow',
        question: 'My water heater leaks slowly for weeks.',
        tags: ['slow', 'leak', 'water', 'heater', 'drip', 'seepage', 'mold', 'rot'],
        verdict: 'no',
        headline: "No — slow leaks aren't covered.",
        detail:
          'Damage from a leak that happens over time is treated as neglected maintenance. If the tank suddenly bursts, that is covered.',
      },
      {
        id: 'home-sewer',
        question: 'Water backs up from the street drain.',
        tags: ['sewer', 'drain', 'backup', 'basement', 'rain', 'street'],
        verdict: 'no',
        headline: "No — sewer backup isn't on your policy.",
        detail:
          "You didn't add sewer or drain backup coverage, so water that comes up through drains isn't covered. It can be added for about $6 a month.",
        actionNote: 'Call us if you want to add backup coverage.',
      },
      {
        id: 'home-guest',
        question: 'A guest falls on my icy steps.',
        tags: ['guest', 'fall', 'hurt', 'injury', 'lawsuit', 'steps', 'ice', 'visit'],
        verdict: 'yes',
        headline: "Yes — you're covered.",
        detail:
          "If you're responsible, we pay their medical bills up to $5,000 and cover you if they sue, up to $300,000. Your deductible doesn't apply.",
      },
      {
        id: 'home-roof',
        question: 'A storm tears shingles off my roof.',
        tags: ['storm', 'wind', 'roof', 'shingle', 'hail', 'tree'],
        verdict: 'yes',
        headline: 'Yes — wind and hail are covered.',
        detail: 'Storm damage to the roof is covered. You pay your $1,000 deductible, then we pay the rest.',
      },
    ],
    watchOut: [
      {
        verdict: 'no',
        title: 'Flood is never covered',
        detail: "Rising water from the lake or river isn't covered by this policy.",
      },
      {
        verdict: 'no',
        title: 'Slow leaks and sewer backup are not covered',
        detail: 'Only sudden water damage is covered. You did not add sewer backup.',
      },
      {
        verdict: 'yes',
        title: 'Burst pipes and wind damage are covered',
        detail: 'You pay your $1,000 deductible, then we pay the rest.',
      },
    ],
  },
  boat: {
    category: 'boat',
    label: 'Boat',
    policyNumber: 'HP-B-3917-26',
    nickname: 'Second Cup · 2016 Sea Ray 18 ft',
    effective: `May 15, ${boatYear}`,
    renews: `May 15, ${boatYear + 1}`,
    premiumNote: 'Paid in full · $286 / year',
    plainSummary:
      'Your 18-foot Sea Ray is covered on the lake for crashes, sinking, storms and theft. Wear and tear, the dock, and paid charters are not covered.',
    covered: [
      {
        title: 'Hitting a rock, dock or another boat',
        detail: 'Damage to your boat and injury to others is covered.',
      },
      {
        title: 'Sinking or swamping',
        detail: 'We pay to raise and recover the boat, up to policy limits.',
      },
      {
        title: 'Storm, fire or theft',
        detail: 'Including the motor and the road trailer listed on the policy.',
      },
      {
        title: 'Someone gets hurt on the boat',
        detail: 'Medical payments up to $5,000 and liability up to $300,000.',
      },
    ],
    notCovered: [
      {
        title: 'Engine wear and mechanical breakdown',
        detail: "Routine maintenance and worn parts aren't sudden losses.",
      },
      {
        title: 'The dock, lift or boathouse',
        detail: 'Marina equipment has its own insurance. This policy covers your boat, not the slip.',
      },
      {
        title: 'Racing or paid charters',
        detail: "Commercial use and racing aren't covered.",
      },
      {
        title: 'Theft away from the listed places',
        detail:
          'The boat must be kept at Harbor Point Marina, or at 18 Juniper Lane in winter.',
      },
    ],
    pay: {
      deductible: 250,
      deductibleLabel: 'Your boat deductible',
      rows: [
        { label: 'Hitting a rock or dock', value: 'First $250, then we pay the rest' },
        { label: 'Sinking or storm damage', value: 'First $250, then we pay the rest' },
        { label: 'Total loss', value: 'We pay the agreed value of $18,500' },
        { label: 'Injury or lawsuit', value: '$0 — we pay up to $300,000' },
      ],
      bottomLine: 'If the boat is a total loss, we pay the agreed value of $18,500.',
    },
    scenarios: [
      {
        id: 'boat-rock',
        question: 'I hit a rock near the point.',
        tags: ['rock', 'hit', 'hull', 'lower unit', 'crash', 'point'],
        verdict: 'yes',
        headline: 'Yes — covered.',
        detail:
          'Collision with a rock is covered. You pay your $250 deductible; we pay the rest, up to the boat’s agreed value of $18,500.',
      },
      {
        id: 'boat-dock',
        question: 'The marina dock is damaged in a storm.',
        tags: ['dock', 'lift', 'marina', 'storm', 'pier', 'slip'],
        verdict: 'no',
        headline: "No — we cover your boat, not the dock.",
        detail:
          'The marina insures its own dock. If your boat damaged the dock, your liability coverage may respond. Damage to your own dock or lift is not covered here.',
      },
      {
        id: 'boat-motor',
        question: 'My motor just quits from old age.',
        tags: ['motor', 'engine', 'wear', 'mechanical', 'breakdown', 'old'],
        verdict: 'no',
        headline: "No — wear and tear isn't covered.",
        detail: 'A sudden accident is covered. An engine that wears out or breaks down from age is not.',
      },
      {
        id: 'boat-theft',
        question: 'Someone steals the boat from the marina.',
        tags: ['theft', 'steal', 'stolen', 'marina', 'taken'],
        verdict: 'yes',
        headline: 'Yes — theft is covered.',
        detail:
          'Theft from Harbor Point Marina is covered, less your $250 deductible, as long as you reported it to police.',
      },
      {
        id: 'boat-charter',
        question: 'My brother charters the boat for fishing trips.',
        tags: ['charter', 'business', 'rental', 'brother', 'borrow', 'paid', 'fishing'],
        verdict: 'no',
        headline: "No — paid use isn't covered.",
        detail:
          'Anyone can borrow the boat for a private trip with your permission, but chartering or renting it for money is not covered.',
      },
    ],
    watchOut: [
      {
        verdict: 'no',
        title: 'No dock or lift coverage',
        detail: 'The policy covers your boat, not marina equipment.',
      },
      {
        verdict: 'yes',
        title: 'Hitting a rock or sinking is covered',
        detail: 'You pay your $250 deductible. A total loss pays the agreed $18,500.',
      },
      {
        verdict: 'no',
        title: 'Wear and tear is not covered',
        detail: 'Sudden damage is covered. An old motor quitting is not.',
      },
    ],
  },
};

function isoAt(base: Date, days: number, hours: number, minutes: number): string {
  const d = addDays(base, days);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

export function buildSeedClaims(now: Date = new Date()): Claim[] {
  const activeFiled = addDays(now, -17);
  activeFiled.setHours(16, 12, 0, 0);
  const paidFiled = addMonths(now, -15);
  paidFiled.setHours(9, 40, 0, 0);
  const paidAt = addMonths(now, -14);
  paidAt.setHours(11, 5, 0, 0);

  const active: Claim = {
    id: 'HP-C-10482',
    category: 'home',
    what: 'Burst pipe under the kitchen sink',
    where: '18 Juniper Lane, Harbor Point — kitchen',
    when: `${shortMonthDayYear(activeFiled)}, around 4:00 PM`,
    whenIso: activeFiled.toISOString(),
    note: 'I came home and the kitchen floor was covered in water. The pipe under the sink had split. I turned off the main water valve and put towels down.',
    safe: true,
    others: 'No one else was involved',
    photos: [
      { id: 'p-floor', sampleKey: 'home-floor', caption: 'Water across the kitchen floor' },
      { id: 'p-cabinet', sampleKey: 'home-cabinet', caption: 'Under the sink after the pipe split' },
      { id: 'p-pipe', sampleKey: 'home-pipe', caption: 'The leaking pipe and the bucket' },
    ],
    status: 'waiting_on_you',
    statusLabel: 'Waiting on you',
    waitingOn: 'you',
    waitingTitle: 'Approve the repair quote',
    waitingDetail:
      'Tidewater Plumbing can replace the pipe and cabinet and refinish the floor for $1,840. After your $1,000 deductible, we pay $840 directly to them. We just need your OK.',
    action: {
      kind: 'approve_quote',
      label: 'Approve the $1,840 quote',
      amount: 1840,
      quoteFrom: 'Tidewater Plumbing',
    },
    adjuster: DANIEL,
    messages: [
      {
        id: 'm-101',
        from: 'adjuster',
        author: 'Daniel',
        body: "Hi Ruth, I'm Daniel, your claims specialist. I'm sorry about your kitchen. I've got your photos and the plumber's report, so you don't need to send anything else today.",
        at: isoAt(activeFiled, 0, 17, 5),
      },
      {
        id: 'm-102',
        from: 'adjuster',
        author: 'Daniel',
        body: "Good news: the emergency drying is working. Keep the fans running until Thursday. I've already paid Servpro for the drying, so that won't touch your deductible.",
        at: isoAt(activeFiled, 1, 10, 5),
        photoKey: 'home-drying',
        photoCaption: 'Drying fans set up in your kitchen',
      },
      {
        id: 'm-103',
        from: 'you',
        author: 'You',
        body: 'Thank you, Daniel. The floor is still a little damp near the dishwasher. Is that normal?',
        at: isoAt(activeFiled, 1, 11, 20),
      },
      {
        id: 'm-104',
        from: 'adjuster',
        author: 'Daniel',
        body: "A little dampness near the dishwasher is normal on day two. If it's still wet on Saturday, tell me here and I'll send them back.",
        at: isoAt(activeFiled, 1, 13, 45),
      },
      {
        id: 'm-105',
        from: 'adjuster',
        author: 'Daniel',
        body: "I've reviewed the quote from Tidewater Plumbing. It's $1,840 to replace the pipe and cabinet and refinish the floor. After your $1,000 deductible, we pay $840 directly to them. When you're ready, approve the quote above and I'll get you on their schedule.",
        at: isoAt(activeFiled, 3, 9, 40),
      },
    ],
    timeline: [
      {
        title: 'Claim received',
        detail: 'We texted you this claim number and opened a file.',
        at: isoAt(activeFiled, 0, 16, 22),
        state: 'done',
      },
      {
        title: 'Photos and details reviewed',
        detail: 'Daniel looked at your 3 photos and the plumber’s report.',
        at: isoAt(activeFiled, 1, 10, 10),
        state: 'done',
      },
      {
        title: 'Adjuster review',
        detail: 'Daniel set the repair estimate at $1,840 and arranged emergency drying.',
        at: isoAt(activeFiled, 2, 14, 30),
        state: 'done',
      },
      {
        title: 'Your approval',
        detail: "Approve Tidewater Plumbing's $1,840 quote. We're waiting on you.",
        state: 'current',
      },
      {
        title: 'Repair visit',
        detail: 'Tidewater calls you to pick a day. We pay them $840 directly.',
        state: 'next',
      },
      {
        title: 'Claim closed',
        detail: 'You pay only your $1,000 deductible. Nothing else is owed.',
        state: 'next',
      },
    ],
    createdAt: activeFiled.toISOString(),
    submittedLabel: `Filed ${shortMonthDayYear(activeFiled)}`,
    deductible: 1000,
    coverageLine: 'Covered under your home policy · sudden water damage',
    isSeed: true,
  };

  const paid: Claim = {
    id: 'HP-C-09317',
    category: 'home',
    what: 'Windstorm tore shingles off the roof',
    where: '18 Juniper Lane, Harbor Point — roof',
    when: `${shortMonthDayYear(paidFiled)}, morning`,
    whenIso: paidFiled.toISOString(),
    note: 'The wind came off the lake overnight and took a third of the shingles from the south side of the roof. A tarp is up and no rain is getting in.',
    safe: true,
    others: 'No one else was involved',
    photos: [
      { id: 'p-roof', sampleKey: 'roof', caption: 'Missing shingles after the windstorm' },
    ],
    status: 'paid',
    statusLabel: 'Paid',
    waitingOn: 'none',
    adjuster: MAYA,
    messages: [
      {
        id: 'm-201',
        from: 'adjuster',
        author: 'Maya',
        body: "Hi Ruth, I've reviewed your photos and the roofer's estimate. Wind damage is covered. After your $1,000 deductible, we'll send you $4,860.",
        at: isoAt(paidFiled, 1, 14, 15),
      },
      {
        id: 'm-202',
        from: 'you',
        author: 'You',
        body: 'Thank you, Maya. The roofers can start on Monday.',
        at: isoAt(paidFiled, 2, 9, 5),
      },
      {
        id: 'm-203',
        from: 'adjuster',
        author: 'Maya',
        body: "That works. I've sent $4,860 to your bank — it usually arrives in two business days. Your claim is now closed. I'm glad the tarp held.",
        at: paidAt.toISOString(),
      },
    ],
    timeline: [
      {
        title: 'Claim received',
        detail: 'Filed from your phone with one photo.',
        at: isoAt(paidFiled, 0, 9, 40),
        state: 'done',
      },
      {
        title: 'Inspection and estimate',
        detail: 'Maya reviewed the photos and the roofer’s estimate of $5,860.',
        at: isoAt(paidFiled, 1, 14, 15),
        state: 'done',
      },
      {
        title: 'Approved',
        detail: 'Repair cost $5,860, minus your $1,000 deductible.',
        at: isoAt(paidFiled, 2, 9, 20),
        state: 'done',
      },
      {
        title: 'Paid and closed',
        detail: 'We sent $4,860 to your bank. The claim is closed.',
        at: paidAt.toISOString(),
        state: 'done',
      },
    ],
    createdAt: paidFiled.toISOString(),
    submittedLabel: `Filed ${shortMonthDayYear(paidFiled)}`,
    paid: {
      amount: 4860,
      paidTo: 'you',
      dateLabel: `Paid ${shortMonthDayYear(paidAt)}`,
      summary: 'Repair cost $5,860 − your $1,000 deductible = $4,860 paid to you.',
    },
    deductible: 1000,
    coverageLine: 'Covered under your home policy · wind and hail',
    isSeed: true,
  };

  return [active, paid];
}

export function buildBill(now: Date = new Date()): BillInfo {
  const due = addDays(now, 6);
  due.setHours(12, 0, 0, 0);
  const prevDue = addMonths(due, -1);
  const amount = BILL_LINES.reduce((sum, l) => sum + l.amount, 0);
  const previousAmount = BILL_LINES.reduce((sum, l) => sum + l.previous, 0);
  const history = [
    { label: 'Last month', dueDate: prevDue.toISOString(), amount: previousAmount, status: 'Paid' },
    {
      label: 'Two months ago',
      dueDate: addMonths(due, -2).toISOString(),
      amount: previousAmount,
      status: 'Paid',
    },
    {
      label: 'Three months ago',
      dueDate: addMonths(due, -3).toISOString(),
      amount: previousAmount,
      status: 'Paid',
    },
  ];
  const boatRenewYear = now.getMonth() >= 4 ? now.getFullYear() + 1 : now.getFullYear();
  return {
    dueDate: due.toISOString(),
    previousDueDate: prevDue.toISOString(),
    amount: Math.round(amount * 100) / 100,
    previousAmount: Math.round(previousAmount * 100) / 100,
    change: Math.round((amount - previousAmount) * 100) / 100,
    lines: BILL_LINES,
    boatNote: `Your boat is paid in full through May 15, ${boatRenewYear}, so it isn't on this bill.`,
    history,
    paymentMethods: PAYMENT_METHODS,
  };
}

export function buildSeedData(now: Date = new Date()): AppData {
  return {
    version: 1,
    seededAt: now.toISOString(),
    claims: buildSeedClaims(now),
    outbox: [],
    draft: null,
    textSize: 'standard',
    forcedOffline: false,
    payment: null,
  };
}

export function emptyDraft(now: Date = new Date()): AppData['draft'] {
  return {
    where: '',
    whenChoice: 'now',
    whenLabel: 'Just now',
    whenIso: now.toISOString(),
    note: '',
    photos: [],
    startedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

function whereString(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    for (const key of ['label', 'address', 'name', 'place', 'text']) {
      if (typeof v[key] === 'string' && (v[key] as string).trim()) return (v[key] as string).trim();
    }
    return JSON.stringify(value);
  }
  return fallback;
}

function whenString(value: unknown, now: Date): { label: string; iso: string } {
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed) && value.length > 10) {
      return { label: value.trim(), iso: new Date(parsed).toISOString() };
    }
    return { label: value.trim(), iso: now.toISOString() };
  }
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    const isoCandidate = typeof v.iso === 'string' ? v.iso : typeof v.at === 'string' ? v.at : '';
    const parsed = isoCandidate ? Date.parse(isoCandidate) : NaN;
    const label =
      (typeof v.label === 'string' && v.label) ||
      (typeof v.text === 'string' && v.text) ||
      (typeof v.when === 'string' && v.when) ||
      '';
    if (label) {
      return { label, iso: Number.isNaN(parsed) ? now.toISOString() : new Date(parsed).toISOString() };
    }
    if (!Number.isNaN(parsed)) {
      return { label: new Date(parsed).toLocaleString('en-US'), iso: new Date(parsed).toISOString() };
    }
  }
  return { label: 'Just now', iso: now.toISOString() };
}

export function inferCategory(what: string, explicit?: unknown): Category {
  const c = String(explicit ?? '').toLowerCase();
  if (c.includes('boat') || c.includes('marine') || c.includes('vessel')) return 'boat';
  if (c.includes('home') || c.includes('house') || c.includes('property')) return 'home';
  if (c.includes('auto') || c.includes('car') || c.includes('vehicle')) return 'auto';
  const t = what.toLowerCase();
  if (
    /(boat|sail|marina|hull|kayak|dock|lake|slip|outboard|motor)/.test(t)
  ) {
    return 'boat';
  }
  if (
    /(home|house|kitchen|roof|pipe|water damage|water heater|basement|shingle|flood|sewer|window|smoke|fire|furnace|ceiling|garage|shed|tree fell|windstorm|leak)/.test(
      t,
    )
  ) {
    return 'home';
  }
  return 'auto';
}

export function buildPayloadFromInput(input: Record<string, unknown>, now: Date = new Date()): ClaimPayload {
  const id =
    typeof input.id === 'string' && input.id.trim()
      ? input.id.trim()
      : `HP-C-${Math.floor(10000 + Math.random() * 89999)}`;
  const what =
    typeof input.what === 'string' && input.what.trim()
      ? input.what.trim()
      : typeof input.title === 'string' && input.title.trim()
        ? input.title.trim()
        : 'Something happened';
  const category = inferCategory(what, input.category);
  const where = whereString(input.where, CATEGORY_META[category].whereDefault);
  const when = whenString(input.when, now);
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  const safe =
    typeof input.safe === 'boolean'
      ? input.safe
      : typeof input.safety === 'boolean'
        ? input.safety
        : true;
  const others =
    typeof input.others === 'string' && input.others.trim()
      ? input.others.trim()
      : Array.isArray(input.others)
        ? input.others.join(', ')
        : 'No one else was involved';
  const photos = Array.isArray(input.photos)
    ? (input.photos as ClaimPayload['photos']).filter(Boolean).slice(0, 8)
    : [];
  return {
    id,
    category,
    what,
    where,
    when: when.label,
    whenIso: when.iso,
    note,
    safe,
    others,
    photos,
    createdAt: now.toISOString(),
    submittedLabel: `Filed ${shortDate(now)}`,
    client: 'harbor-pine-expo',
  };
}

export function outboxItemFromPayload(payload: ClaimPayload): OutboxItem {
  return {
    id: payload.id,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
}
