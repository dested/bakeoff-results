// The made-up customer and company. Shared by the app (as an offline fallback)
// and by the small API in server/ (as the starting state of each household).
// Keep this file free of imports and of TypeScript-only runtime features so
// Node can load it directly.

export type PolicyKind = 'home' | 'car' | 'boat';
export type Verdict = 'yes' | 'no' | 'depends';

export type Photo = { id: string; url: string; caption?: string };

export type Message = {
  id: string;
  from: 'you' | 'adjuster' | 'system';
  text: string;
  at: string;
  photos?: Photo[];
};

export type Stage = {
  key: string;
  title: string;
  detail: string;
  state: 'done' | 'current' | 'next';
  date?: string;
};

export type Adjuster = {
  name: string;
  first: string;
  role: string;
  phone: string;
  hours: string;
  initials: string;
  tint: string;
};

export type Claim = {
  id: string;
  clientId?: string;
  number: string;
  policyId: PolicyKind;
  category: string;
  title: string;
  what: string;
  where: string;
  when: string;
  note: string;
  incidentAt: string;
  reportedAt: string;
  status: 'open' | 'paid' | 'closed';
  safe?: string;
  others?: string;
  drivable?: string;
  photos: Photo[];
  adjuster: Adjuster;
  stages: Stage[];
  waitingOn: {
    who: 'you' | 'us' | 'nobody';
    text: string;
    why?: string;
    since?: string;
    action?: { kind: 'photo' | 'reply'; label: string };
  };
  nextStep: string;
  money?: { label: string; amount: number; detail: string }[];
  messages: Message[];
};

export type CoverageItem = { title: string; text: string };

export type Policy = {
  id: PolicyKind;
  number: string;
  name: string;
  short: string;
  item: string;
  itemDetail: string;
  starts: string;
  ends: string;
  summary: string;
  youPay: { label: string; amount: number; text: string }[];
  limits: { label: string; amount: number; text?: string }[];
  heads: CoverageItem[];
  covered: CoverageItem[];
  depends: CoverageItem[];
  notCovered: CoverageItem[];
};

export type Question = {
  id: string;
  policy: PolicyKind;
  q: string;
  keywords: string[];
  verdict: Verdict;
  answer: string;
  pay: string;
  next?: string;
};

export type Bill = {
  period: string;
  dueDate: string;
  amount: number;
  previousAmount: number;
  status: 'due' | 'paid';
  paidAt?: string;
  confirmation?: string;
  autopay: boolean;
  lines: { policy: PolicyKind; label: string; amount: number; previous: number }[];
  changes: { policy: PolicyKind; delta: number; title: string; text: string }[];
  note: string;
};

export type PayMethod = { id: string; kind: 'card' | 'bank'; label: string; detail: string };

export type Payment = { id: string; at: string; amount: number; method: string; confirmation: string; status: 'paid' | 'failed' };

export type World = {
  serverTime: string;
  customer: {
    first: string;
    name: string;
    phone: string;
    email: string;
    address: string;
    town: string;
    memberSince: number;
  };
  company: {
    name: string;
    short: string;
    claimsPhone: string;
    claimsPhoneDial: string;
    servicePhone: string;
    servicePhoneDial: string;
    naic: string;
    address: string;
    towPhone: string;
    towPhoneDial: string;
  };
  policies: Policy[];
  questions: Question[];
  card: {
    policyNumber: string;
    named: string;
    vehicle: string;
    vin: string;
    plate: string;
    starts: string;
    ends: string;
    boat: string;
    boatHull: string;
    boatPolicy: string;
    boatReg: string;
  };
  bill: Bill;
  methods: PayMethod[];
  payments: Payment[];
  claims: Claim[];
};

const DAY = 86400000;

function at(now: number, daysAgo: number, hour: number, minute = 0): string {
  const d = new Date(now - daysAgo * DAY);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateOnly(now: number, daysFromNow: number): string {
  const d = new Date(now + daysFromNow * DAY);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

export const ADJUSTERS: Record<string, Adjuster> = {
  dale: {
    name: 'Dale Erickson',
    first: 'Dale',
    role: 'Your adjuster for the house',
    phone: '(218) 555-0164',
    hours: 'Weekdays 8 to 5',
    initials: 'DE',
    tint: '#7A5C3E',
  },
  teresa: {
    name: 'Teresa Vang',
    first: 'Teresa',
    role: 'Your adjuster for the car',
    phone: '(218) 555-0171',
    hours: 'Every day 7 to 9, nights on call',
    initials: 'TV',
    tint: '#2F6B5A',
  },
  marit: {
    name: 'Marit Olsen',
    first: 'Marit',
    role: 'Your adjuster for the boat',
    phone: '(218) 555-0183',
    hours: 'Weekdays 8 to 5',
    initials: 'MO',
    tint: '#4C5B7A',
  },
};

export function makeSeed(nowMs?: number): World {
  const now = nowMs ?? Date.now();
  const year = new Date(now).getFullYear();
  const renew = new Date(now);
  renew.setDate(1);
  renew.setHours(12, 0, 0, 0);
  const homeStart = renew.toISOString();
  const homeEnd = new Date(new Date(homeStart).setFullYear(renew.getFullYear() + 1)).toISOString();
  const carStart = new Date(now - 80 * DAY).toISOString();
  const carEnd = new Date(now + 102 * DAY).toISOString();

  const policies: Policy[] = [
    {
      id: 'car',
      number: 'HPA-559302',
      name: 'Car',
      short: 'Car',
      item: '2018 Subaru Outback',
      itemDetail: 'Green · plate TML 482',
      starts: carStart,
      ends: carEnd,
      summary:
        'Your Subaru, you and anyone you let drive it. It pays for damage to your car, and for damage or injuries you cause to other people.',
      youPay: [
        { label: 'Hitting an animal, theft, storms, falling trees, glass', amount: 250, text: 'This is called Comprehensive. You pay the first $250.' },
        { label: 'Hitting another car or something like a guardrail', amount: 500, text: 'This is called Collision. You pay the first $500.' },
        { label: 'A cracked windshield that can be repaired', amount: 0, text: 'Repairs to a chip are free. A new windshield counts as Comprehensive ($250).' },
      ],
      limits: [
        { label: "If you hurt someone (each person / each accident)", amount: 100000, text: '$100,000 each person, up to $300,000 per accident' },
        { label: "If you damage someone's car or property", amount: 100000 },
        { label: 'Your own medical bills after a crash', amount: 5000 },
        { label: 'A rental car while yours is fixed', amount: 1200, text: '$40 a day, up to 30 days' },
        { label: 'Towing', amount: 150, text: 'Up to 15 miles, any time, day or night' },
      ],
      heads: [
        { title: 'A deer is not a crash', text: 'Hitting an animal is Comprehensive, so you pay $250, not $500, and it does not count as an at-fault accident.' },
        { title: 'Rental only while it is being fixed', text: 'The $40 a day starts when your car is at the shop for a covered claim, not before.' },
      ],
      covered: [
        { title: 'Hitting a deer or other animal', text: 'You pay $250.' },
        { title: 'Crashes, whoever is at fault', text: 'If it was your fault you pay $500 for your car. Other people are covered by your liability.' },
        { title: 'Theft and break-ins', text: 'The car and parts of it. You pay $250.' },
        { title: 'Hail, storms, falling trees and branches', text: 'You pay $250.' },
        { title: 'Towing and roadside help', text: 'Flat tires, dead battery, lock-outs, towing up to 15 miles. You pay nothing.' },
        { title: 'Someone without insurance hits you', text: 'Up to $100,000 for each person hurt.' },
      ],
      depends: [
        { title: 'Things stolen from inside the car', text: 'Your laptop or bag is covered by your house policy, not this one. You pay the first $1,000, as with any house claim.' },
        { title: 'Someone else driving your car', text: 'Covered if you let them. Not if they took it without asking.' },
        { title: 'Driving for a delivery app', text: 'Not covered while you have a paid delivery or ride. Tell us if you start doing this.' },
      ],
      notCovered: [
        { title: 'Wear and tear', text: 'Tires, brakes, rust, or a part that breaks by itself.' },
        { title: 'Driving on the frozen lake', text: 'Damage from going through the ice or driving on it is not covered.' },
        { title: 'Racing or off-road events', text: '' },
      ],
    },
    {
      id: 'home',
      number: 'HPH-204817',
      name: 'House',
      short: 'House',
      item: '41 Heron Point Road',
      itemDetail: 'House, garage, dock and everything in them',
      starts: homeStart,
      ends: homeEnd,
      summary:
        'Your house at 41 Heron Point Road, the garage and dock, everything you own, and you, if someone is hurt on your property.',
      youPay: [
        { label: 'Most damage to your house or things', amount: 1000, text: 'You pay the first $1,000 of each claim.' },
        { label: 'Wind and hail', amount: 2500, text: 'For wind and hail you pay the first $2,500.' },
      ],
      limits: [
        { label: 'Rebuilding your house', amount: 412000 },
        { label: 'Garage, shed and dock', amount: 41200 },
        { label: 'Everything you own', amount: 206000 },
        { label: "Somewhere to stay if you can't live there", amount: 82400 },
        { label: "If someone is hurt and it's your responsibility", amount: 300000 },
        { label: 'Water backing up from a drain or sump pump', amount: 10000 },
      ],
      heads: [
        { title: 'Flooding from the lake is not covered', text: 'No house policy covers rising water. Flood insurance is separate, and it takes 30 days to start. Ask us before spring.' },
        { title: 'Ice is hard on docks', text: 'Your dock is covered for storms, fire and falling trees, but not for ice pushing it in spring.' },
        { title: 'We pay for the damage, not the thing that broke', text: 'If a pipe or water heater bursts, we pay for the wet floors and walls, not the pipe or the heater.' },
      ],
      covered: [
        { title: 'Fire, smoke and lightning', text: 'You pay $1,000.' },
        { title: 'Storms, wind and hail', text: 'You pay $2,500.' },
        { title: 'A tree falling on the house, garage or dock', text: 'Including removing the tree, up to $1,000.' },
        { title: 'Water that escapes suddenly', text: 'A burst pipe, a water heater or washer that lets go. You pay $1,000.' },
        { title: 'Theft and break-ins', text: 'At home, or your things anywhere else. You pay $1,000.' },
        { title: 'Heavy snow or ice on the roof', text: 'If the weight damages it. You pay $1,000.' },
        { title: 'Someone hurt on your property', text: 'Up to $300,000 if it is your responsibility.' },
      ],
      depends: [
        { title: 'A drain or sump pump backs up', text: 'Covered up to $10,000. You added this in 2019.' },
        { title: 'Ice dams', text: 'Water damage inside is covered. Fixing the roof edge itself usually is not.' },
        { title: 'Mold', text: 'Only up to $5,000, and only when it comes from something covered.' },
        { title: 'Your dock', text: 'Covered for storms, fire, falling trees. Not for ice damage.' },
        { title: 'Jewelry and watches', text: 'Only $1,500 in total for theft unless you list them with us.' },
      ],
      notCovered: [
        { title: 'Flooding from the lake or rising water', text: 'Flood insurance is separate. We can help you get it.' },
        { title: 'Slow leaks over weeks or months', text: 'Damage that builds up slowly, like a drip under a sink.' },
        { title: 'Wear and tear, rot, insects, mice', text: '' },
        { title: 'Earthquakes and sinkholes', text: '' },
      ],
    },
    {
      id: 'boat',
      number: 'HPB-118045',
      name: 'Boat',
      short: 'Boat',
      item: '2006 Lund 1600 Fury',
      itemDetail: '16 ft · Mercury 40 hp · trailer',
      starts: new Date(now - 230 * DAY).toISOString(),
      ends: new Date(now + 135 * DAY).toISOString(),
      summary:
        'Your boat, motor and trailer, at the dock, on the trailer or on the water, and you, if you hurt someone while boating.',
      youPay: [{ label: 'Any damage to the boat, motor or trailer', amount: 500, text: 'You pay the first $500.' }],
      limits: [
        { label: 'Boat, motor and trailer (agreed value)', amount: 14500 },
        { label: 'If you hurt someone or damage their property', amount: 300000 },
        { label: 'Fishing gear and equipment', amount: 1500 },
        { label: 'Towing on the water', amount: 500 },
      ],
      heads: [
        { title: 'Stored for winter until April 15', text: 'Right now it is covered in storage (fire, theft, falling trees, storms). Tell us before you put it in the water early.' },
        { title: 'Freezing only if it was winterized', text: 'A cracked motor block from frost is covered only if the motor was winterized.' },
      ],
      covered: [
        { title: 'Sinking, collisions, fire, theft', text: 'You pay $500.' },
        { title: 'Damage on the trailer, on the road', text: 'You pay $500.' },
        { title: 'Storms and falling trees', text: 'Including in winter storage.' },
        { title: 'Hurting someone while boating', text: 'Up to $300,000.' },
      ],
      depends: [
        { title: 'Freezing and frost', text: 'Covered only if the boat and motor were winterized.' },
        { title: 'Using it before April 15', text: 'Call us first, we can switch it on the same day.' },
      ],
      notCovered: [
        { title: 'Wear and tear, or the motor just quitting', text: '' },
        { title: 'Rentals or paid fishing trips', text: '' },
        { title: 'Ice damage at the dock', text: '' },
      ],
    },
  ];

  const questions: Question[] = [
    { id: 'deer', policy: 'car', q: 'I hit a deer', keywords: ['deer', 'animal', 'moose', 'elk', 'hit', 'bear', 'raccoon'], verdict: 'yes', answer: 'Yes. Hitting an animal is covered by Comprehensive. It does not count as an at-fault crash.', pay: 'You pay $250. We pay the rest.', next: 'Towing up to 15 miles is free, and a rental car is $40 a day while yours is fixed.' },
    { id: 'crash', policy: 'car', q: 'I crashed into another car', keywords: ['crash', 'accident', 'collision', 'car', 'rear', 'fender', 'bumped'], verdict: 'yes', answer: 'Yes. If the other driver is at fault, their insurance pays and you pay nothing. If it was you, Collision fixes your car.', pay: 'At most $500 for your car.', next: 'Take photos of both cars and the other driver\u2019s insurance card.' },
    { id: 'treecar', policy: 'car', q: 'A tree or branch falls on my car', keywords: ['tree on car', 'branch on car', 'tree fell on car', 'tree', 'branch', 'limb'], verdict: 'yes', answer: 'Yes. A tree or branch falling on the car is Comprehensive cover.', pay: 'You pay $250. We pay the rest.' },
    { id: 'windshield', policy: 'car', q: 'A rock cracked my windshield', keywords: ['windshield', 'glass', 'chip', 'crack', 'window'], verdict: 'yes', answer: 'Yes. A chip that can be repaired is free. A new windshield counts as Comprehensive.', pay: '$0 for a repair, $250 for a new windshield.' },
    { id: 'stolenstuff', policy: 'home', q: 'Things were stolen from my car', keywords: ['stolen from car', 'from my car', 'car broken into', 'laptop', 'bag', 'purse', 'window smashed'], verdict: 'depends', answer: 'The broken window is covered by your car policy. The things taken are covered by your house policy instead.', pay: '$250 for the car. $1,000 for your things, so small losses are often not worth claiming.' },
    { id: 'rental', policy: 'car', q: 'Do I get a rental car?', keywords: ['rental', 'rent', 'loaner'], verdict: 'depends', answer: 'Yes, while your car is at the shop for a covered claim.', pay: 'We pay up to $40 a day, for up to 30 days. You pay anything above that.' },
    { id: 'basementflood', policy: 'home', q: 'My basement flooded', keywords: ['basement flooded', 'flooded basement', 'water in the basement', 'wet basement', 'basement', 'flooded'], verdict: 'depends', answer: 'It depends where the water came from. A burst pipe or appliance: covered. A drain or sump pump backing up: covered up to $10,000. Water from the lake, rising water or rain soaking in through the ground: not covered.', pay: 'You pay the first $1,000 when it is covered.', next: 'Start a claim and pick where the water came from. We tell you straight away.' },
    { id: 'lakeflood', policy: 'home', q: 'The lake floods my basement', keywords: ['flood', 'lake', 'rising', 'high water', 'surface water', 'rain'], verdict: 'no', answer: 'No. Flooding from the lake or from rising water is not covered by any house policy.', pay: 'You would pay all of it.', next: 'Flood insurance is a separate policy and starts 30 days after you buy it. Call us and we will help.' },
    { id: 'pipe', policy: 'home', q: 'A pipe bursts', keywords: ['pipe', 'burst', 'leak', 'water heater', 'washer', 'water', 'frozen'], verdict: 'yes', answer: 'Yes, the damage the water does is covered: floors, walls, your things. The pipe or appliance that broke is not.', pay: 'You pay $1,000.', next: 'Turn off the water at the main valve first. A slow leak over weeks is not covered.' },
    { id: 'slowleak', policy: 'home', q: 'Water has been leaking or seeping in slowly', keywords: ['leak', 'leaking', 'slow', 'drip', 'seep', 'seeping', 'seepage', 'wall', 'foundation', 'damp', 'mold', 'groundwater'], verdict: 'no', answer: 'No. Damage that builds up over weeks or months is not covered: a dripping pipe, or water seeping through a foundation wall from the ground.', pay: 'You would pay all of it.', next: 'Fix the cause as soon as you find it. If something then bursts or fails suddenly, that part is covered.' },
    { id: 'backup', policy: 'home', q: 'The drain or sump pump backs up', keywords: ['sump', 'drain', 'sewer', 'backup', 'back up', 'basement'], verdict: 'depends', answer: 'Yes, up to $10,000. You added this cover in 2019.', pay: 'You pay $1,000, and anything over $10,000.' },
    { id: 'tree', policy: 'home', q: 'A tree falls on my house', keywords: ['tree', 'branch', 'limb', 'fell', 'storm', 'wind'], verdict: 'yes', answer: 'Yes, the damage to the house is covered, and removing the tree up to $1,000.', pay: 'You pay $2,500 if wind brought it down, $1,000 otherwise.', next: 'A tree that falls in the yard without hitting anything is not covered.' },
    { id: 'icedam', policy: 'home', q: 'Water comes in from an ice dam on the roof', keywords: ['ice dam', 'ice dams', 'icicles', 'attic', 'ceiling', 'snow melt', 'melting snow'], verdict: 'depends', answer: 'The water damage inside is covered. Fixing the roof edge or gutters themselves usually is not.', pay: 'You pay the first $1,000.', next: 'Take photos of the ceiling and the roof edge from the ground.' },
    { id: 'roofstorm', policy: 'home', q: 'A storm damages my roof', keywords: ['roof', 'shingles', 'roof leak', 'leaking roof', 'storm', 'wind', 'blew'], verdict: 'yes', answer: 'Yes, if wind, hail, a falling tree or heavy snow damaged it: the roof and the water that came in are covered. A roof that leaks because it is old is not.', pay: 'You pay $2,500 for wind or hail, $1,000 otherwise.' },
    { id: 'hail', policy: 'home', q: 'Hail damages my roof or car', keywords: ['hail', 'hailstorm', 'hailstones', 'dents', 'siding'], verdict: 'yes', answer: 'Yes. On the house, hail is covered: you pay the first $2,500. On the car, hail is Comprehensive cover: you pay $250.', pay: 'House: $2,500. Car: $250.' },
    { id: 'dogbite', policy: 'home', q: 'My dog bites someone', keywords: ['dog', 'bite', 'bit', 'bites', 'pet', 'dog bite'], verdict: 'yes', answer: 'Yes. Your liability cover pays their medical bills, and if they sue, we defend you.', pay: 'You pay nothing. Up to $300,000.' },
    { id: 'stolenthings', policy: 'home', q: 'My bike or other things are stolen', keywords: ['stolen', 'stole', 'bike', 'bicycle', 'theft', 'burglary', 'robbed', 'kayak', 'tools', 'phone', 'stuff', 'belongings'], verdict: 'yes', answer: 'Yes. Your belongings are covered by your house policy, at home or away. A bike stolen in town counts too.', pay: 'You pay the first $1,000, so small thefts are often not worth claiming. Jewelry is limited to $1,500.', next: 'Report it to the police first and keep the report number.' },
    { id: 'dockice', policy: 'home', q: 'Ice damages my dock', keywords: ['dock', 'ice', 'pier', 'lift', 'spring'], verdict: 'no', answer: 'No. Ice damage to docks is not covered. Storms, fire and falling trees are.', pay: 'You would pay all of it.', next: 'Many people around the lake pull their dock out before freeze-up.' },
    { id: 'slip', policy: 'home', q: 'Someone slips on my steps, ice or dock', keywords: ['slip', 'slipped', 'fall', 'fell', 'hurt', 'injured', 'guest', 'ice', 'icy', 'steps', 'stairs', 'sidewalk', 'driveway', 'tripped'], verdict: 'yes', answer: 'Yes. Their medical bills are covered, and if they sue, we defend you.', pay: 'You pay nothing. Up to $300,000.' },
    { id: 'firehome', policy: 'home', q: 'There is a fire at home', keywords: ['fire', 'smoke', 'burn', 'lightning', 'chimney'], verdict: 'yes', answer: 'Yes. The house, your things, and a place to stay while it is fixed.', pay: 'You pay $1,000.' },
    { id: 'jewelry', policy: 'home', q: 'My jewelry is stolen', keywords: ['jewelry', 'ring', 'watch', 'necklace'], verdict: 'depends', answer: 'Only up to $1,500 in total, unless the piece is listed with us.', pay: 'You pay $1,000, and anything over $1,500.', next: 'Listing a ring or watch costs a few dollars a year. Call us to add it.' },
    { id: 'boatsink', policy: 'boat', q: 'My boat sinks or is damaged', keywords: ['boat', 'sink', 'sank', 'hull', 'motor', 'propeller', 'prop'], verdict: 'yes', answer: 'Yes. At the dock, on the water or on the trailer.', pay: 'You pay $500.', next: 'Until April 15 it is laid up for winter. Call us before using it.' },
    { id: 'boatfreeze', policy: 'boat', q: 'My boat motor cracks in the frost', keywords: ['freeze', 'frost', 'winterize', 'cracked block', 'winter'], verdict: 'depends', answer: 'Only if the boat and motor were winterized before storage.', pay: 'You pay $500 if it is covered.' },
    { id: 'boathurt', policy: 'boat', q: 'Someone is hurt on my boat', keywords: ['passenger', 'swimmer', 'tube', 'skier'], verdict: 'yes', answer: 'Yes. Their injuries and any lawsuit are covered.', pay: 'You pay nothing. Up to $300,000.' },
  ];

  const waterPhotos: Photo[] = [
    { id: 'seed-basement-1', url: '/api/photos/seed-basement-1', caption: 'Basement floor' },
    { id: 'seed-basement-2', url: '/api/photos/seed-basement-2', caption: 'Water heater' },
  ];

  const water: Claim = {
    id: 'c-water',
    number: 'HP-26-0398',
    policyId: 'home',
    category: 'home-water',
    title: 'Water heater burst in the basement',
    what: 'Water in the house',
    where: '41 Heron Point Road (basement)',
    when: at(now, 15, 7, 40),
    note: 'The water heater let go overnight. About two inches of water across the basement. I shut the water off.',
    incidentAt: at(now, 15, 7, 40),
    reportedAt: at(now, 15, 9, 14),
    status: 'open',
    safe: 'yes',
    others: 'no',
    photos: [...waterPhotos],
    adjuster: ADJUSTERS.dale,
    stages: [
      { key: 'reported', title: 'You told us', detail: 'Reported from the app.', state: 'done', date: at(now, 15, 9, 14) },
      { key: 'dry', title: 'Drying out', detail: 'Lakeside Restoration ran fans for four days.', state: 'done', date: at(now, 15, 14) },
      { key: 'inspect', title: 'Dale came to look', detail: 'Floor, lower walls and baseboards are covered. The water heater itself is not.', state: 'done', date: at(now, 12, 10) },
      { key: 'estimate', title: 'Repair estimate', detail: 'North Shore Builders: $8,420.', state: 'done', date: at(now, 5, 15) },
      { key: 'approve', title: 'Approval', detail: 'Waiting for one photo from you.', state: 'current' },
      { key: 'pay', title: 'Payment to you', detail: '$7,420 to your checking account, 2 to 3 days after approval.', state: 'next' },
      { key: 'repair', title: 'Repairs', detail: 'You book North Shore Builders when it suits you.', state: 'next' },
    ],
    waitingOn: {
      who: 'you',
      text: 'A photo of the label on your old water heater',
      why: 'It shows the model and age. Dale needs it to approve the $8,420 estimate.',
      since: at(now, 2, 11, 5),
      action: { kind: 'photo', label: 'Take the photo now' },
    },
    nextStep: 'As soon as Dale has the photo he approves the estimate, and $7,420 goes to your checking account in 2 to 3 days.',
    money: [
      { label: 'Repair estimate', amount: 8420, detail: 'Flooring, drywall, baseboards, paint' },
      { label: 'You pay the first part', amount: -1000, detail: 'You pay the first $1,000 of a house claim' },
      { label: 'We pay you', amount: 7420, detail: 'After approval' },
    ],
    messages: [
      { id: 'w1', from: 'you', text: 'The water heater let go overnight. About two inches of water across the basement. I shut the water off at the main.', at: at(now, 15, 9, 14), photos: [...waterPhotos] },
      { id: 'w2', from: 'adjuster', text: 'Hi June, Dale here. I have your claim. Shutting the water off was exactly right. Lakeside Restoration will call you within the hour to bring fans. Keep receipts for anything you buy.', at: at(now, 15, 9, 41) },
      { id: 'w3', from: 'adjuster', text: 'Thanks for having me out. The floor, lower drywall and baseboards are covered. To be straight with you: the water heater itself is not. The policy pays for the damage the water does, not for the worn-out heater. I know that is not what you hoped.', at: at(now, 12, 13, 20) },
      { id: 'w4', from: 'adjuster', text: 'North Shore Builders came in at $8,420. That looks right to me. You pay the first $1,000, so we would pay you $7,420.', at: at(now, 5, 15, 30) },
      { id: 'w5', from: 'adjuster', text: 'One last thing before I can approve it: a photo of the label on the old water heater, the sticker with the model and serial number. It is usually on the side, near the bottom.', at: at(now, 2, 11, 5), photos: [{ id: 'seed-label-hint', url: '/api/photos/seed-label-hint', caption: 'Where the label usually is' }] },
    ],
  };

  const porch: Claim = {
    id: 'c-porch',
    number: 'HP-25-0217',
    policyId: 'home',
    category: 'home-storm',
    title: 'Storm: pine limb through the porch roof',
    what: 'Storm or fallen tree',
    where: '41 Heron Point Road',
    when: new Date(year - 1, 6, 14, 21, 30).toISOString(),
    note: 'Big storm. A limb off the white pine came through the porch roof.',
    incidentAt: new Date(year - 1, 6, 14, 21, 30).toISOString(),
    reportedAt: new Date(year - 1, 6, 15, 7, 2).toISOString(),
    status: 'paid',
    safe: 'yes',
    others: 'no',
    photos: [{ id: 'seed-porch-1', url: '/api/photos/seed-porch-1', caption: 'Porch roof' }],
    adjuster: ADJUSTERS.dale,
    stages: [
      { key: 'reported', title: 'You told us', detail: 'Reported from the app the morning after.', state: 'done', date: new Date(year - 1, 6, 15, 7, 2).toISOString() },
      { key: 'inspect', title: 'Dale came to look', detail: 'Roof, gutter and porch ceiling.', state: 'done', date: new Date(year - 1, 6, 17, 10).toISOString() },
      { key: 'estimate', title: 'Repair estimate', detail: 'Birchwood Roofing: $5,740.', state: 'done', date: new Date(year - 1, 6, 22, 16).toISOString() },
      { key: 'pay', title: 'Paid to you', detail: '$3,240 to your checking account.', state: 'done', date: new Date(year - 1, 6, 29, 9).toISOString() },
    ],
    waitingOn: { who: 'nobody', text: 'Nothing. This claim is finished.' },
    nextStep: 'Nothing. This claim is closed.',
    money: [
      { label: 'Repair cost', amount: 5740, detail: 'Roof, gutter, porch ceiling' },
      { label: 'You paid the first part', amount: -2500, detail: 'For wind damage you pay the first $2,500' },
      { label: 'We paid you', amount: 3240, detail: 'Paid July 29' },
    ],
    messages: [
      { id: 'p1', from: 'you', text: 'Big storm last night, a limb off the white pine came through the porch roof. Nobody hurt.', at: new Date(year - 1, 6, 15, 7, 2).toISOString(), photos: [{ id: 'seed-porch-1', url: '/api/photos/seed-porch-1', caption: 'Porch roof' }] },
      { id: 'p2', from: 'adjuster', text: 'Morning June, Dale here. Glad you are both OK. Put a tarp over it if you can do it safely, and keep the receipt. I can come Thursday at 10.', at: new Date(year - 1, 6, 15, 8, 15).toISOString() },
      { id: 'p3', from: 'adjuster', text: 'Payment of $3,240 is on its way to your checking account. It was wind, so you paid the first $2,500, as the policy says for wind. Take care.', at: new Date(year - 1, 6, 29, 9).toISOString() },
    ],
  };

  const due = dateOnly(now, 6);
  const dueD = new Date(due);
  const monthName = dueD.toLocaleString('en-US', { month: 'long' });
  const nextMonth = new Date(dueD.getFullYear(), dueD.getMonth() + 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });

  return {
    serverTime: new Date(now).toISOString(),
    customer: {
      first: 'June',
      name: 'June Halvorsen',
      phone: '(218) 555-0123',
      email: 'june.halvorsen@example.net',
      address: '41 Heron Point Road',
      town: 'Pine Landing, MN 56470',
      memberSince: 2009,
    },
    company: {
      name: 'Harbor & Pine Mutual',
      short: 'Harbor & Pine',
      claimsPhone: '(218) 555-0190',
      claimsPhoneDial: '+12185550190',
      servicePhone: '(218) 555-0142',
      servicePhoneDial: '+12185550142',
      naic: '31847',
      address: '200 Front Street, Pine Landing, MN 56470',
      towPhone: '(218) 555-0111',
      towPhoneDial: '+12185550111',
    },
    policies,
    questions,
    card: {
      policyNumber: 'HPA-559302',
      named: 'June Halvorsen',
      vehicle: '2018 Subaru Outback',
      vin: '4S4BSANC8J3291746',
      plate: 'TML 482 (MN)',
      starts: carStart,
      ends: carEnd,
      boat: '2006 Lund 1600 Fury, 16 ft',
      boatHull: 'LUN41207E606',
      boatPolicy: 'HPB-118045',
      boatReg: 'MN 4471 KR',
    },
    bill: {
      period: nextMonth,
      dueDate: due,
      amount: 346.15,
      previousAmount: 324.4,
      status: 'due',
      autopay: false,
      lines: [
        { policy: 'home', label: 'House', amount: 148.9, previous: 124.8 },
        { policy: 'car', label: 'Car', amount: 161.75, previous: 161.75 },
        { policy: 'boat', label: 'Boat', amount: 35.5, previous: 37.85 },
      ],
      changes: [
        { policy: 'home', delta: 18.2, title: 'Rebuilding costs went up', text: `Your house policy renewed on ${monthName === 'December' ? 'December' : new Date(homeStart).toLocaleString('en-US', { month: 'long' })} 1. Building costs around the lake rose, so we raised what we would pay to rebuild your house from $388,000 to $412,000. Without that, a fire could leave you short.` },
        { policy: 'home', delta: 5.9, title: 'Storm rates in our area', text: 'A 4% increase for storm damage across the lake region, after the 2025 summer storms. Everyone with a house policy pays this.' },
        { policy: 'boat', delta: -2.35, title: 'Winter storage credit', text: 'Your boat is stored until April 15, so it costs less.' },
      ],
      note: 'Your open water claim did not change this bill.',
    },
    methods: [
      { id: 'visa', kind: 'card', label: 'Visa ending 4417', detail: 'Lakeland Bank' },
      { id: 'checking', kind: 'bank', label: 'Checking ending 0921', detail: 'North Shore Credit Union' },
    ],
    payments: [
      { id: 'pay-1', at: dateOnly(now, -24), amount: 324.4, method: 'Checking ending 0921', confirmation: 'HP7731940', status: 'paid' },
      { id: 'pay-2', at: dateOnly(now, -55), amount: 324.4, method: 'Checking ending 0921', confirmation: 'HP7608812', status: 'paid' },
      { id: 'pay-3', at: dateOnly(now, -85), amount: 324.4, method: 'Visa ending 4417', confirmation: 'HP7480055', status: 'paid' },
    ],
    claims: [water, porch],
  };
}

// What the person picks in "What happened?". Shared so the API can phrase the
// adjuster's first answer for the same categories.
export type Category = {
  id: string;
  policy: PolicyKind;
  label: string;
  title: string;
  verdict: Verdict;
  coverNote: string;
  askDrivable?: boolean;
  askOthers?: boolean;
  askSource?: boolean;
};

export const CATEGORIES: Category[] = [
  { id: 'car-animal', policy: 'car', label: 'Hit a deer or animal', title: 'Hit a deer', verdict: 'yes', coverNote: 'Hitting an animal is Comprehensive cover: you pay the first $250, we pay the rest. It does not count as an at-fault accident.', askDrivable: true, askOthers: true },
  { id: 'car-crash', policy: 'car', label: 'Crash with another car', title: 'Car crash', verdict: 'yes', coverNote: 'If it was not your fault, their insurance pays. If it was, you pay the first $500 for your car.', askDrivable: true, askOthers: true },
  { id: 'car-object', policy: 'car', label: 'Hit something else', title: 'Car hit something', verdict: 'yes', coverNote: 'Covered by Collision: you pay the first $500.', askDrivable: true, askOthers: true },
  { id: 'car-glass', policy: 'car', label: 'Broken glass or windshield', title: 'Windshield or glass', verdict: 'yes', coverNote: 'A chip repair is free. A new windshield: you pay $250.' },
  { id: 'car-theft', policy: 'car', label: 'Stolen or broken into', title: 'Car stolen or broken into', verdict: 'depends', coverNote: 'The car is covered ($250). Things taken from inside are covered by your house policy ($1,000).', askOthers: false },
  { id: 'car-other', policy: 'car', label: 'Something else', title: 'Car damage', verdict: 'depends', coverNote: 'Most damage is covered. Wear and tear is not. Your adjuster will tell you within a day.', askDrivable: true },
  { id: 'home-water', policy: 'home', label: 'Water inside', title: 'Water in the house', verdict: 'depends', coverNote: '', askSource: true },
  { id: 'home-storm', policy: 'home', label: 'Storm or fallen tree', title: 'Storm or fallen tree', verdict: 'yes', coverNote: 'For wind or hail you pay the first $2,500, otherwise $1,000.' },
  { id: 'home-fire', policy: 'home', label: 'Fire or smoke', title: 'Fire or smoke', verdict: 'yes', coverNote: 'Covered: the house, your things and a place to stay. You pay the first $1,000.' },
  { id: 'home-theft', policy: 'home', label: 'Break-in or theft', title: 'Break-in or theft', verdict: 'yes', coverNote: 'You pay the first $1,000. Jewelry is limited to $1,500.' },
  { id: 'home-hurt', policy: 'home', label: 'Someone got hurt here', title: 'Someone hurt at home', verdict: 'yes', coverNote: 'Covered up to $300,000 if it is your responsibility. You pay nothing.', askOthers: true },
  { id: 'home-other', policy: 'home', label: 'Something else', title: 'House damage', verdict: 'depends', coverNote: 'Most sudden damage is covered. Wear and tear, slow leaks and floods are not.' },
  { id: 'boat-damage', policy: 'boat', label: 'Damaged or sank', title: 'Boat damaged', verdict: 'depends', coverNote: 'Your boat is in winter storage until April 15. In storage it is covered for fire, theft, falling trees and storms; freezing only if it was winterized. You pay the first $500.' },
  { id: 'boat-theft', policy: 'boat', label: 'Stolen', title: 'Boat stolen', verdict: 'yes', coverNote: 'You pay the first $500.' },
  { id: 'boat-hurt', policy: 'boat', label: 'Someone got hurt', title: 'Someone hurt while boating', verdict: 'yes', coverNote: 'Covered up to $300,000.', askOthers: true },
  { id: 'boat-other', policy: 'boat', label: 'Something else', title: 'Boat problem', verdict: 'depends', coverNote: 'Freezing is only covered if it was winterized. Wear and tear is not covered.' },
];

export const WATER_SOURCES = [
  { id: 'burst', label: 'A pipe or appliance burst', verdict: 'yes' as Verdict, note: 'The damage the water did is covered. Not the pipe or appliance itself. You pay the first $1,000.' },
  { id: 'drain', label: 'A drain or sump pump backed up', verdict: 'depends' as Verdict, note: 'Covered up to $10,000. You pay the first $1,000.' },
  { id: 'roof', label: 'Through the roof or a window', verdict: 'depends' as Verdict, note: 'Covered if a storm or ice made the opening. Not if it was a slow leak.' },
  { id: 'lake', label: 'The lake or rising water', verdict: 'no' as Verdict, note: 'Flooding from the lake or rising water is not covered by your house policy. You can still tell us, and we will help you find out what you can do.' },
  { id: 'unsure', label: "I don't know yet", verdict: 'depends' as Verdict, note: 'That is fine. Your adjuster will work it out with you.' },
];
