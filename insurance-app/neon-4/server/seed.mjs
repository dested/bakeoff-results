// Harbor & Pine Mutual — Seed data & domain logic (100% local, no network)

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function formatShortDate(date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCardDate(date) {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

export const ADJUSTERS = {
  dan: {
    id: 'adj-dan',
    name: 'Dan Kowalski',
    role: 'Senior Lake-Area Adjuster',
    office: 'Cedar Bay Office · 112 Harbor St',
    phone: '(218) 555-0148',
    hours: 'Mon–Fri 8am–6pm · On-call evenings for roadside',
    initials: 'DK',
    avatarKey: 'adjuster-dan',
  },
  sara: {
    id: 'adj-sara',
    name: 'Sara Lindqvist',
    role: 'Marine & Home Claims Specialist',
    office: 'Cedar Bay Office · 112 Harbor St',
    phone: '(218) 555-0149',
    hours: 'Mon–Fri 8am–5pm',
    initials: 'SL',
    avatarKey: 'adjuster-sara',
  },
};

export function inferPolicyAndDetails(input) {
  const rawWhat = String(input.what || 'Incident reported').trim();
  const lower = `${rawWhat} ${input.note || ''}`.toLowerCase();

  if (
    lower.includes('boat') ||
    lower.includes('dock') ||
    lower.includes('prop') ||
    lower.includes('lund') ||
    lower.includes('hull') ||
    lower.includes('motor') ||
    lower.includes('outboard') ||
    lower.includes('trailer')
  ) {
    return {
      category: 'boat',
      policyId: 'HP-BT-30912',
      assetName: '2018 Lund 1650 Rebel XL',
      deductibleLabel: '$250 boat hull deductible',
      coverageSummary: 'Covered under Boat Hull & Equipment ($250 deductible).',
      adjuster: ADJUSTERS.sara,
    };
  }

  if (
    lower.includes('roof') ||
    lower.includes('water') ||
    lower.includes('ceiling') ||
    lower.includes('pipe') ||
    lower.includes('house') ||
    lower.includes('home') ||
    lower.includes('tree') ||
    lower.includes('boathouse') ||
    lower.includes('storm') ||
    lower.includes('leak') ||
    lower.includes('fire') ||
    lower.includes('basement')
  ) {
    return {
      category: 'home',
      policyId: 'HP-HO-44108',
      assetName: '418 Birch Point Rd (Home)',
      deductibleLabel: '$1,000 standard home deductible',
      coverageSummary: 'Covered under Home & Other Structures ($1,000 deductible).',
      adjuster: ADJUSTERS.dan,
    };
  }

  const isDeerOrAnimal =
    lower.includes('deer') ||
    lower.includes('animal') ||
    lower.includes('moose') ||
    lower.includes('wildlife') ||
    lower.includes('elk');
  const isGlass =
    lower.includes('windshield') ||
    lower.includes('glass') ||
    lower.includes('window');

  return {
    category: 'auto',
    policyId: 'HP-AU-88214',
    assetName: '2021 Subaru Outback Limited',
    deductibleLabel: isGlass
      ? '$0 glass deductible'
      : isDeerOrAnimal
        ? '$250 comprehensive deductible (no rate increase)'
        : '$500 collision deductible',
    coverageSummary: isGlass
      ? 'Covered under Full Glass ($0 out of pocket).'
      : isDeerOrAnimal
        ? 'Covered under Comprehensive ($250 deductible). Animal strikes do not raise your rate.'
        : 'Covered under Auto Collision ($500 deductible) & Liability.',
    adjuster: ADJUSTERS.dan,
  };
}

export function buildFirstAdjusterReply(claim) {
  const text = `${claim.what} ${claim.note || ''}`.toLowerCase();
  const isDeer =
    text.includes('deer') ||
    text.includes('animal') ||
    text.includes('moose');
  const isWater =
    text.includes('water') ||
    text.includes('ceiling') ||
    text.includes('pipe') ||
    text.includes('leak');
  const isBoat = claim.policyId === 'HP-BT-30912';
  const isGlass = text.includes('windshield') || text.includes('glass');
  const needsTow = claim.drivable === false;

  if (isDeer) {
    const towPart = needsTow
      ? `I've already alerted North Shore Towing (ETA ~25 min to ${claim.where || 'County Rd 12'}) and reserved a bay at Cedar Bay Auto Body for tomorrow morning.`
      : `Whenever you're ready, Cedar Bay Auto Body has a morning slot open for your Outback, and North Shore Towing is on standby if the radiator or lights act up.`;

    return {
      sender: 'adjuster',
      senderName: claim.adjuster.name,
      senderRole: claim.adjuster.role,
      text: `Hi Margaret — I'm really glad you're safe. I've got claim ${claim.claimNumber}${claim.photos?.length ? ' and your damage photo' : ''}. Hitting a deer is covered under Comprehensive with your $250 deductible, and animal strikes don't raise your rate. ${towPart} Do you need a rental car set up?`,
    };
  }

  if (isGlass) {
    return {
      sender: 'adjuster',
      senderName: claim.adjuster.name,
      senderRole: claim.adjuster.role,
      text: `Hi Margaret — I have claim ${claim.claimNumber} for your Subaru's glass. Your policy includes $0 deductible glass coverage, including EyeSight camera recalibration. Northwoods Auto Glass can come right to Birch Point Rd tomorrow morning if that works for you.`,
    };
  }

  if (isWater) {
    return {
      sender: 'adjuster',
      senderName: claim.adjuster.name,
      senderRole: claim.adjuster.role,
      text: `Hi Margaret — I received claim ${claim.claimNumber} right away. First priority is stopping the water and keeping things dry — don't worry about waiting on me before shutting off the valve or calling Lake Country Water Dry-Out. I can come by 418 Birch Point Rd tomorrow at 9:30 AM to inspect and get your repair estimate moving.`,
    };
  }

  if (isBoat) {
    return {
      sender: 'adjuster',
      senderName: claim.adjuster.name,
      senderRole: claim.adjuster.role,
      text: `Hi Margaret — Sara here from the Cedar Bay office. I've logged claim ${claim.claimNumber} for your Lund 1650. Your hull deductible is $250. When it's convenient, Cedar Bay Marine can pull it out and send the inspection directly to me — just reply here if you'd like me to call them for you.`,
    };
  }

  return {
    sender: 'adjuster',
    senderName: claim.adjuster.name,
    senderRole: claim.adjuster.role,
    text: `Hi Margaret — I'm glad you're okay. I've received claim ${claim.claimNumber} for your ${claim.assetName} and started your file. ${claim.coverageSummary} I'm reviewing the details now — reply here anytime or call my direct line at ${claim.adjuster.phone}.`,
  };
}

export function buildFollowUpAdjusterReply(claim, userText, hasPhotos) {
  const lower = String(userText || '').toLowerCase();

  if (claim.id === 'CLM-2026-0412' && (hasPhotos || lower.includes('estimate') || lower.includes('quote') || lower.includes('roof') || lower.includes('sent') || lower.includes('attached'))) {
    return {
      markResolvedWaiting: true,
      text: `Got it — thank you, Margaret! I can read Northwoods Roofing's $3,640 quote clearly. After your $1,000 home deductible, I'm approving your $2,640.00 payout now. It will deposit to your First Lake Bank Checking •••• 4821 within 2 business days.`,
    };
  }

  if (lower.includes('rental') || lower.includes('suv') || lower.includes('car') || lower.includes('yes')) {
    return {
      markResolvedWaiting: false,
      text: `All set — I reserved a compact AWD SUV at Cedar Bay Rentals starting at 9:00 AM tomorrow, billed directly to Harbor & Pine ($50/day covered under your policy, $0 out of pocket for you). Just bring your driver's license. Get home warm and dry tonight!`,
    };
  }

  if (lower.includes('tow') || lower.includes('truck') || lower.includes('roadside')) {
    return {
      markResolvedWaiting: false,
      text: `North Shore Towing confirmed driver Gary is headed out in the flatbed now. His direct mobile is (218) 555-0194 — he'll call when he's 5 minutes away. Stay inside your car with your hazards on.`,
    };
  }

  return {
    markResolvedWaiting: false,
    text: `Thank you for the update, Margaret — I've added that right to claim ${claim.claimNumber}. I'll keep everything moving and message you here as soon as the next step is ready.`,
  };
}

export function createInitialState(now = new Date()) {
  const dueDate = addDays(now, 6);
  const autoEff = addDays(now, -110);
  const autoExp = addDays(now, 72);
  const homeEff = addDays(now, -160);
  const homeExp = addDays(now, 205);
  const boatEff = addDays(now, -195);
  const boatExp = addDays(now, 170);

  const openClaimDate = addDays(now, -14);
  const msg1Date = addDays(now, -13);
  const msg2Date = addDays(now, -11);
  const msg3Date = addDays(now, -2);

  const paidClaimDate = addDays(now, -490);
  const paidCloseDate = addDays(now, -478);

  const customer = {
    id: 'cust-margaret',
    firstName: 'Margaret',
    lastName: 'Halvorsen',
    fullName: 'Margaret A. Halvorsen',
    age: 74,
    memberSince: 2014,
    address: '418 Birch Point Rd, Cedar Bay, MN 56431',
    lakeArea: 'Cedar Lake · North Shore',
    phone: '(218) 555-0176',
    email: 'margaret.halvorsen@cedarbay.net',
    office: {
      name: 'Harbor & Pine Mutual — Cedar Bay',
      address: '112 Harbor St, Cedar Bay, MN 56431',
      phone: '(218) 555-0142',
      roadsidePhone: '(218) 555-0199',
      naic: '44819',
      familiesInsured: 2400,
    },
  };

  const policies = [
    {
      id: 'HP-AU-88214',
      type: 'auto',
      shortTitle: 'Car',
      title: '2021 Subaru Outback Limited',
      subtitle: 'Forest Green · Plate MN 418-LKP',
      vin: '4S4BTGLD4M3192847',
      plate: 'MN 418-LKP',
      effectiveDate: formatCardDate(autoEff),
      expirationDate: formatCardDate(autoExp),
      monthlyCost: 106,
      status: 'Active',
      deductibles: [
        { label: 'Hitting a deer, hail, fire, or theft (Comprehensive)', amount: '$250', note: 'Animal strikes do not raise your rate' },
        { label: 'Crash with another car or object (Collision)', amount: '$500', note: 'Waived if another insured driver is 100% at fault' },
        { label: 'Windshield & side glass', amount: '$0', note: 'Full glass coverage, including sensor recalibration' },
      ],
      covered: [
        { title: 'Injury & property damage to others', limit: '$250,000 / $500,000 / $100,000', detail: 'Pays medical bills and car repairs for others if you cause a crash.' },
        { title: 'Your Subaru (Collision & Comprehensive)', limit: 'Actual cash value', detail: 'Covers deer strikes, winter ditch slide-offs, hail, theft, and crashes.' },
        { title: 'Roadside towing around Cedar Lake', limit: 'Up to 50 miles · $0 out of pocket', detail: 'Direct dispatch with North Shore Towing, flat tire change, jump-start, or lockout.' },
        { title: 'Rental car while yours is in the shop', limit: '$50 / day (up to 30 days)', detail: 'Billed straight to Harbor & Pine for covered repairs.' },
        { title: 'Uninsured / underinsured drivers', limit: '$250,000 / $500,000', detail: 'Protects you if another driver has no insurance or flees.' },
      ],
      notCovered: [
        'Normal wear and tear (brakes, tires, rust, battery aging, engine wear).',
        'Driving for paid delivery or rideshare apps (Uber, DoorDash).',
        'Personal items stolen from inside the car — those fall under your Home policy instead.',
        'Household members who drive your car regularly but are not listed on the policy.',
      ],
      itDepends: [
        'Family or friends borrowing your Subaru: Covered for occasional trips if they have a valid license. If someone moves in or drives it every week, call us to list them.',
        'Renting a car on vacation: Your coverage carries over to personal rentals in the US & Canada — but not commercial moving trucks like a 26-ft U-Haul.',
      ],
    },
    {
      id: 'HP-HO-44108',
      type: 'home',
      shortTitle: 'House',
      title: '418 Birch Point Rd',
      subtitle: '1968 Cedar-Sided Lakeside Home & Boathouse',
      effectiveDate: formatCardDate(homeEff),
      expirationDate: formatCardDate(homeExp),
      monthlyCost: 174,
      status: 'Active',
      deductibles: [
        { label: 'Fire, burst pipe, fallen tree, or theft', amount: '$1,000', note: 'Standard homeowner deductible' },
        { label: 'Windstorm or hail roof damage', amount: '$1,500', note: 'Flat dollar amount — never a surprise percentage' },
      ],
      covered: [
        { title: 'Rebuilding your house', limit: '$424,000', detail: 'Updated this year for current Cedar Lake lumber and cedar-siding costs.' },
        { title: 'Boathouse, garage & lake dock', limit: '$42,400', detail: 'Detached structures on your property, including Lake Dock Endorsement up to $15,000.' },
        { title: 'Furniture, clothes & belongings', limit: '$212,000', detail: 'Paid at replacement cost (what it costs to buy new today, not yard-sale value).' },
        { title: 'Place to stay if your home is unlivable', limit: 'Up to 18 months ($84,800)', detail: 'Covers local cabin/hotel rent and extra meal costs during repairs.' },
        { title: 'Personal liability & guest medical', limit: '$300,000 / $5,000', detail: 'If a visitor slips on your steps or dock.' },
      ],
      notCovered: [
        'Flooding from rising Cedar Lake water, snowmelt runoff, or groundwater seeping into a basement (requires a separate NFIP flood policy).',
        'Slow leaks, rotted flashing, old worn-out roofing, or mold from ongoing dampness.',
        'Damage from mice, squirrels, bats, or carpenter ants.',
        'Replacing the old broken pipe itself — we cover the sudden water damage to floors and ceilings, not the worn plumbing fixture.',
      ],
      itDepends: [
        'Ice heave damaging your dock: Covered up to $15,000 only if seasonal sections were unpinned or winterized before freeze-up. Normal rust or plank rot is not covered.',
        'Sewer or sump-pump backup: You have a $10,000 Water Backup rider included — it covers sump failure, NOT lake floodwater entering over the sill.',
        'Tree falling in the yard: Covered if it hits the house, boathouse, or blocks the driveway. If a healthy or dead tree falls harmlessly into the woods, cleanup is on you.',
      ],
    },
    {
      id: 'HP-BT-30912',
      type: 'boat',
      shortTitle: 'Boat',
      title: '2018 Lund 1650 Rebel XL',
      subtitle: '60 HP Mercury Outboard & ShoreLand\'r Trailer',
      hullId: 'LBB49218D818',
      registration: 'MN 7429 KC',
      effectiveDate: formatCardDate(boatEff),
      expirationDate: formatCardDate(boatExp),
      monthlyCost: 38,
      status: 'Active',
      deductibles: [
        { label: 'Hull, motor, lower unit, or trailer damage', amount: '$250', note: 'Agreed value — no depreciation surprise' },
        { label: 'Fishing gear & electronics on board', amount: '$250', note: 'Up to $1,500 total limit' },
      ],
      covered: [
        { title: 'Boat, 60 HP Mercury & trailer (Agreed Value)', limit: '$26,500', detail: 'Covers rock/log strikes, storm damage at the dock, sinking, fire, or theft.' },
        { title: 'On-water liability', limit: '$300,000', detail: 'Covers injuries to passengers, swimmers, or damage to another boat or dock.' },
        { title: 'On-water towing on Cedar Lake', limit: 'Up to $1,000 per incident', detail: 'Cedar Lake Marine tow back to your dock or launch.' },
        { title: 'Fishing rods, sonar & tackle aboard', limit: '$1,500', detail: 'Covers theft or sudden damage; items over $500 need a photo or receipt.' },
      ],
      notCovered: [
        'Engine or lower-unit failure from old age, bad fuel, overheating without impact, or skipped winterizing (freeze cracks).',
        'Blistering, osmosis, zebra mussel fouling, or gradual hull wear.',
        'Paid fishing guiding, chartering, or boat racing.',
      ],
      itDepends: [
        'Lending your Lund to a neighbor or family member: Covered if they are 21+, legally allowed to operate in MN, and have your permission — NOT covered for tubing/waterskiing without the watersports rider.',
        'Taking the boat to another lake: Covered on any inland freshwater lake in Minnesota, Wisconsin, or Ontario within 300 miles of Cedar Lake.',
      ],
    },
  ];

  const coverageScenarios = [
    {
      id: 'sc-deer',
      question: 'I hit a deer on County Rd 12',
      policyId: 'HP-AU-88214',
      policyLabel: 'Car · 2021 Subaru Outback',
      verdict: 'yes',
      verdictLabel: 'Yes, you are covered',
      youPay: '$250 deductible',
      summary: 'Animal strikes are covered under Comprehensive — not Collision. Your deductible is $250, towing up to 50 miles is $0, and hitting a deer will not raise your rate.',
      caveat: 'Take a photo of the damage before repairs if it is safe to do so, and stay inside the car if traffic is passing.',
      keywords: ['deer', 'animal', 'moose', 'car', 'auto', 'road', 'hit', 'bumper', 'headlight', 'tow'],
    },
    {
      id: 'sc-ceiling',
      question: 'A pipe bursts and water comes through my kitchen ceiling',
      policyId: 'HP-HO-44108',
      policyLabel: 'House · 418 Birch Point Rd',
      verdict: 'yes',
      verdictLabel: 'Yes, for the sudden water damage',
      youPay: '$1,000 deductible',
      summary: 'Sudden plumbing leaks are covered for dry-out, drywall, ceiling, cabinets, and flooring up to your $424,000 home limit.',
      caveat: 'We pay for the water damage and opening the wall, but NOT the cost of replacing the old burst pipe itself. If the pipe leaked slowly for months, that is usually not covered.',
      keywords: ['water', 'ceiling', 'pipe', 'burst', 'kitchen', 'leak', 'plumbing', 'home', 'house', 'wet'],
    },
    {
      id: 'sc-lake-flood',
      question: 'Rising lake water or heavy snowmelt floods my basement',
      policyId: 'HP-HO-44108',
      policyLabel: 'House · 418 Birch Point Rd',
      verdict: 'no',
      verdictLabel: 'No — not covered on this policy',
      youPay: '100% out of pocket unless you add Flood',
      summary: 'Like all standard homeowner policies, HP-HO-44108 does not cover rising lake water, overland runoff, or groundwater seeping through foundation walls.',
      caveat: 'If your sump pump fails during a storm (not lake overflow), your $10,000 Water Backup rider DOES help. Call our Cedar Bay office if you want a plain quote for NFIP Flood insurance.',
      keywords: ['flood', 'basement', 'lake', 'rising', 'groundwater', 'snowmelt', 'sump', 'water', 'seep'],
    },
    {
      id: 'sc-worn-roof',
      question: 'Water leaks through an old, worn-out spot in the roof',
      policyId: 'HP-HO-44108',
      policyLabel: 'House · 418 Birch Point Rd',
      verdict: 'depends',
      verdictLabel: 'It depends (usually no if from age)',
      youPay: '$1,500 wind/hail deductible if storm-caused',
      summary: 'If wind, hail, or a fallen pine branch ripped shingles off and let rain in, YES — both the roof and interior damage are covered. If shingles simply wore out over 20+ years, NO.',
      caveat: 'Call us before hiring a roofer to tear anything off so Dan can inspect and give you an honest answer up front.',
      keywords: ['roof', 'leak', 'shingles', 'rain', 'wear', 'old', 'storm', 'hail', 'wind', 'ceiling'],
    },
    {
      id: 'sc-windshield',
      question: 'A gravel truck cracks my Subaru windshield',
      policyId: 'HP-AU-88214',
      policyLabel: 'Car · 2021 Subaru Outback',
      verdict: 'yes',
      verdictLabel: 'Yes — $0 out of pocket',
      youPay: '$0 deductible',
      summary: 'Your auto policy includes full glass coverage with a $0 deductible, including Subaru EyeSight windshield camera recalibration.',
      caveat: 'Filing a glass-only claim does not raise your rate.',
      keywords: ['windshield', 'glass', 'crack', 'rock', 'gravel', 'chip', 'subaru'],
    },
    {
      id: 'sc-neighbor-boat',
      question: 'I lend my Lund boat to a neighbor for an afternoon',
      policyId: 'HP-BT-30912',
      policyLabel: 'Boat · 2018 Lund 1650',
      verdict: 'depends',
      verdictLabel: 'It depends on who drives and how',
      youPay: '$250 deductible if a covered accident happens',
      summary: 'Covered if your neighbor is 21 or older, legally allowed to operate a boat in Minnesota, and has your permission for normal recreational boating.',
      caveat: 'NOT covered if they are pulling tubes/skiers (you do not have the watersports rider), racing, or taking paying passengers.',
      keywords: ['boat', 'lend', 'neighbor', 'borrow', 'friend', 'lund', 'lake', 'tube', 'ski'],
    },
    {
      id: 'sc-dock-ice',
      question: 'Spring ice heave bends my dock or boat lift',
      policyId: 'HP-HO-44108',
      policyLabel: 'House · Lake Dock Endorsement',
      verdict: 'depends',
      verdictLabel: 'It depends on winterizing',
      youPay: '$1,000 deductible (up to $15,000 limit)',
      summary: 'Covered if your seasonal dock sections were unpinned or winterized properly before lake freeze-up and unusual ice shove still damaged fixed pylons or the lift.',
      caveat: 'Leaving a removable aluminum roll-in dock in the lake all winter or gradual rust/rot is excluded.',
      keywords: ['dock', 'ice', 'heave', 'winter', 'lift', 'spring', 'lake'],
    },
    {
      id: 'sc-boat-engine',
      question: 'My outboard motor seizes up from bad gas or age',
      policyId: 'HP-BT-30912',
      policyLabel: 'Boat · 2018 Lund 1650',
      verdict: 'no',
      verdictLabel: 'No — mechanical wear is not covered',
      youPay: '100% out of pocket',
      summary: 'Mechanical breakdown, old fuel, wear and tear, or freeze cracks from skipped winterizing are excluded.',
      caveat: 'On-water towing back to Cedar Bay IS still covered (up to $1,000), and hitting a submerged rock or log IS covered after your $250 deductible.',
      keywords: ['motor', 'engine', 'outboard', 'gas', 'seize', 'breakdown', 'boat', 'mercury', 'freeze'],
    },
    {
      id: 'sc-granddaughter-car',
      question: 'My granddaughter borrows my Subaru for a weekend visit',
      policyId: 'HP-AU-88214',
      policyLabel: 'Car · 2021 Subaru Outback',
      verdict: 'yes',
      verdictLabel: 'Yes, for occasional visits',
      youPay: '$500 collision / $250 comprehensive if a claim happens',
      summary: 'Licensed family members visiting occasionally are covered under permissive use with your permission.',
      caveat: 'If she stays for the summer and drives it regularly, call our Cedar Bay office to add her as a seasonal driver so there is never a coverage gap.',
      keywords: ['granddaughter', 'family', 'borrow', 'driver', 'car', 'subaru', 'visit', 'daughter', 'son'],
    },
    {
      id: 'sc-tree-boathouse',
      question: 'A windstorm drops a pine tree onto my boathouse roof',
      policyId: 'HP-HO-44108',
      policyLabel: 'House · Other Structures',
      verdict: 'yes',
      verdictLabel: 'Yes, covered up to $42,400',
      youPay: '$1,000 deductible ($1,500 if windstorm)',
      summary: 'Detached structures like your boathouse and garage are covered for fallen trees, plus up to $1,000 toward hauling the tree off the building.',
      caveat: 'If a tree falls in the yard without hitting a building or blocking your driveway, removal is not covered.',
      keywords: ['tree', 'pine', 'boathouse', 'roof', 'wind', 'storm', 'fallen', 'branch'],
    },
    {
      id: 'sc-mice',
      question: 'Mice chew through wiring in the garage or boat',
      policyId: 'HP-HO-44108',
      policyLabel: 'House & Boat Policies',
      verdict: 'no',
      verdictLabel: 'No — rodent & pest damage is excluded',
      youPay: '100% out of pocket',
      summary: 'Damage caused by mice, squirrels, raccoons, or insects is excluded on both Home and Boat policies.',
      caveat: 'Exception: if mice chew wiring in your parked Subaru (Auto Comprehensive), that IS covered after your $250 Auto Comprehensive deductible!',
      keywords: ['mice', 'mouse', 'rodent', 'squirrel', 'pest', 'wiring', 'chew'],
    },
    {
      id: 'sc-at-fault-crash',
      question: 'I slide on black ice and hit another car',
      policyId: 'HP-AU-88214',
      policyLabel: 'Car · 2021 Subaru Outback',
      verdict: 'yes',
      verdictLabel: 'Yes — both cars are covered',
      youPay: '$500 for your Subaru · $0 for the other car',
      summary: 'Your Liability coverage pays for the other driver\'s car and medical bills with $0 deductible. Your Collision coverage repairs your Subaru after your $500 deductible.',
      caveat: 'Your first at-fault accident after 5+ claim-free auto years is protected by our Lake Neighbor forgiveness review — call us to discuss before worrying.',
      keywords: ['ice', 'crash', 'accident', 'fault', 'another car', 'collision', 'slide', 'winter', 'fender'],
    },
  ];

  const claims = [
    {
      id: 'CLM-2026-0412',
      claimNumber: 'CLM-2026-0412',
      clientClaimId: 'seed-clm-2026-0412',
      what: 'Fallen red pine limb damaged boathouse roof & cedar gutter',
      where: '418 Birch Point Rd — Lakeside Boathouse',
      when: formatShortDate(openClaimDate),
      note: 'Heavy wet windstorm snapped a red pine branch onto the south corner of the boathouse roof and bent 12 feet of cedar gutter.',
      safe: true,
      anyoneElse: false,
      drivable: null,
      policyId: 'HP-HO-44108',
      assetName: '418 Birch Point Rd (Boathouse)',
      category: 'home',
      status: 'Waiting on you',
      waitingOn: 'customer',
      waitingSummary: 'Send a photo of Northwoods Roofing\'s written estimate so Dan can release your $2,640 payout.',
      nextStep: 'Once you attach the estimate photo below, Dan will review it within 1 business day and deposit $2,640 directly to your Checking •••• 4821.',
      deductibleLabel: '$1,000 home deductible',
      coverageSummary: 'Covered under Other Structures ($42,400 limit).',
      estimatedPayout: '$2,640.00 (after $1,000 deductible)',
      createdAt: openClaimDate.toISOString(),
      updatedAt: msg3Date.toISOString(),
      adjuster: ADJUSTERS.dan,
      adjusterTyping: false,
      photos: [
        {
          id: 'ph-boathouse-1',
          assetKey: 'boathouse-damage',
          caption: 'South corner boathouse roof & bent gutter',
          takenAt: openClaimDate.toISOString(),
        },
      ],
      timeline: [
        { step: 'Claim received', state: 'done', detail: formatShortDate(openClaimDate) },
        { step: 'Dan inspected boathouse', state: 'done', detail: formatShortDate(msg2Date) },
        { step: 'Waiting on your roofer estimate', state: 'action', detail: 'Action needed from you' },
        { step: 'Payout sent ($2,640 est.)', state: 'upcoming', detail: '1–2 business days after review' },
      ],
      messages: [
        {
          id: 'msg-412-1',
          sender: 'customer',
          senderName: 'Margaret Halvorsen',
          text: 'Hi Dan, here is a photo of the pine limb damage on the boathouse roof and gutter from last night\'s storm. No water got inside the boat slip.',
          photos: [
            {
              id: 'ph-boathouse-1',
              assetKey: 'boathouse-damage',
              caption: 'Boathouse roof & cedar gutter',
            },
          ],
          createdAt: msg1Date.toISOString(),
        },
        {
          id: 'msg-412-2',
          sender: 'adjuster',
          senderName: ADJUSTERS.dan.name,
          senderRole: ADJUSTERS.dan.role,
          text: 'Thanks Margaret — glad the inside stayed dry! I stopped by Thursday while I was on Birch Point Rd and measured the fascia and roof decking. Everything looks straightforward and covered under Other Structures.',
          photos: [],
          createdAt: msg2Date.toISOString(),
        },
        {
          id: 'msg-412-3',
          sender: 'adjuster',
          senderName: ADJUSTERS.dan.name,
          senderRole: ADJUSTERS.dan.role,
          text: 'Whenever Northwoods Roofing drops off their written quote, just snap a quick photo of the paper and send it right here. As soon as I see it, I can approve the payout ($3,640 estimate minus your $1,000 deductible = $2,640 to your checking account).',
          photos: [],
          createdAt: msg3Date.toISOString(),
        },
      ],
      payout: null,
    },
    {
      id: 'CLM-2025-0189',
      claimNumber: 'CLM-2025-0189',
      clientClaimId: 'seed-clm-2025-0189',
      what: 'Submerged rock strike — Lund 1650 propeller & skeg',
      where: 'Cedar Lake — Shallow bar off Loon Point',
      when: formatShortDate(paidClaimDate),
      note: 'Low lake water after a dry July; clipped an unmarked granite rock idling near Loon Point. Bent prop blades and cracked lower-unit skeg.',
      safe: true,
      anyoneElse: false,
      drivable: null,
      policyId: 'HP-BT-30912',
      assetName: '2018 Lund 1650 Rebel XL',
      category: 'boat',
      status: 'Paid & Closed',
      waitingOn: 'none',
      waitingSummary: 'Claim complete — $1,420.00 paid to Checking •••• 4821.',
      nextStep: 'Nothing needed. Your receipt and payout record stay here whenever you need them.',
      deductibleLabel: '$250 boat hull deductible',
      coverageSummary: 'Covered under Boat Hull & Equipment (Agreed Value).',
      createdAt: paidClaimDate.toISOString(),
      updatedAt: paidCloseDate.toISOString(),
      adjuster: ADJUSTERS.sara,
      adjusterTyping: false,
      photos: [
        {
          id: 'ph-boat-1',
          assetKey: 'boat-prop-damage',
          caption: 'Bent aluminum prop & lower-unit skeg',
          takenAt: paidClaimDate.toISOString(),
        },
      ],
      timeline: [
        { step: 'Claim received', state: 'done', detail: formatShortDate(paidClaimDate) },
        { step: 'Cedar Bay Marine estimate approved', state: 'done', detail: formatShortDate(addDays(paidClaimDate, 4)) },
        { step: 'Repair completed', state: 'done', detail: formatShortDate(addDays(paidClaimDate, 10)) },
        { step: 'Paid $1,420.00 via Direct Deposit', state: 'done', detail: formatShortDate(paidCloseDate) },
      ],
      messages: [
        {
          id: 'msg-189-1',
          sender: 'customer',
          senderName: 'Margaret Halvorsen',
          text: 'Clipped a rock near Loon Point with the water level so low. Made it back to the dock slowly — attached a photo of the prop.',
          photos: [
            {
              id: 'ph-boat-1',
              assetKey: 'boat-prop-damage',
              caption: 'Lund 1650 propeller damage',
            },
          ],
          createdAt: paidClaimDate.toISOString(),
        },
        {
          id: 'msg-189-2',
          sender: 'adjuster',
          senderName: ADJUSTERS.sara.name,
          senderRole: ADJUSTERS.sara.role,
          text: 'Hi Margaret — Sara here. Glad you made it back safely! Cedar Bay Marine sent over the $1,670 repair invoice for the new lower-unit casing, seal kit, and prop. I approved it right away.',
          photos: [],
          createdAt: addDays(paidClaimDate, 4).toISOString(),
        },
        {
          id: 'msg-189-3',
          sender: 'adjuster',
          senderName: ADJUSTERS.sara.name,
          senderRole: ADJUSTERS.sara.role,
          text: 'Your $1,420.00 direct deposit ($1,670 repair minus your $250 deductible) was sent to First Lake Bank Checking •••• 4821 today. Also confirmed: first-claim forgiveness applied, so this won\'t raise your boat rate.',
          photos: [],
          createdAt: paidCloseDate.toISOString(),
        },
      ],
      payout: {
        repairTotal: 1670,
        deductible: 250,
        amountPaid: 1420,
        paidDate: formatShortDate(paidCloseDate),
        method: 'Direct Deposit · First Lake Bank •••• 4821',
        reference: 'ACH-2025-88412',
      },
    },
  ];

  const billing = {
    billId: 'INV-2026-12',
    status: 'due', // 'due' | 'paid'
    amountDue: 318.0,
    previousAmount: 276.0,
    changeAmount: 42.0,
    dueInDays: 6,
    dueDate: formatShortDate(dueDate),
    dueDateIso: dueDate.toISOString(),
    autopayEnabled: false,
    policyBreakdown: [
      { policyId: 'HP-HO-44108', label: 'House (418 Birch Point Rd)', current: 174, previous: 143, delta: 31 },
      { policyId: 'HP-AU-88214', label: 'Car (2021 Subaru Outback)', current: 106, previous: 92, delta: 14 },
      { policyId: 'HP-BT-30912', label: 'Boat (2018 Lund 1650)', current: 38, previous: 41, delta: -3 },
    ],
    changeReasons: [
      {
        id: 'chg-home',
        title: 'Home rebuilding cost update',
        delta: 31,
        policy: 'House · HP-HO-44108',
        explanation: 'Local cedar lumber and lake-area roofing costs rose 11% this year. Your rebuild limit automatically adjusted from $385,000 to $424,000 so you aren\'t left short if you ever have to rebuild.',
      },
      {
        id: 'chg-auto',
        title: 'Auto repair parts & sensor labor',
        delta: 14,
        policy: 'Car · HP-AU-88214',
        explanation: 'Bumper, headlight, and windshield safety-camera repairs cost more across Minnesota this year, affecting all Cedar Lake drivers.',
      },
      {
        id: 'chg-credit',
        title: '12-Year Lake Loyalty credit',
        delta: -3,
        policy: 'Boat & Bundle · HP-BT-30912',
        explanation: 'Your multi-policy loyalty credit grew this renewal. Good news: your August 2025 boat prop claim did NOT raise your bill.',
      },
    ],
    savingsIdeas: [
      {
        id: 'sav-ded',
        title: 'Raise Home deductible from $1,000 to $1,500',
        savings: 'Saves $19 / month',
        note: 'Only makes sense if you keep $1,500 comfortable in savings for a sudden repair.',
      },
      {
        id: 'sav-auto',
        title: 'Turn on Automatic Bank Draft (Checking)',
        savings: 'Saves $6 / month',
        note: 'We email and text you 7 days before any draft so there are never surprises.',
      },
    ],
    defaultMethodId: 'pm-visa-9014',
    paymentMethods: [
      {
        id: 'pm-visa-9014',
        type: 'card',
        brand: 'Visa Debit',
        last4: '9014',
        label: 'Visa Debit •••• 9014',
        bank: 'First Lake Bank',
        expiry: '11/26',
        isExpiredOnBank: true,
      },
      {
        id: 'pm-checking-4821',
        type: 'bank',
        brand: 'Checking',
        last4: '4821',
        label: 'First Lake Bank Checking •••• 4821',
        bank: 'First Lake Bank',
        expiry: null,
        isExpiredOnBank: false,
      },
    ],
    lastReceipt: null,
    history: [
      {
        id: 'INV-2026-11',
        date: formatShortDate(addDays(now, -24)),
        amount: 276.0,
        status: 'Paid',
        method: 'Visa Debit •••• 9014',
      },
      {
        id: 'INV-2026-10',
        date: formatShortDate(addDays(now, -55)),
        amount: 276.0,
        status: 'Paid',
        method: 'Visa Debit •••• 9014',
      },
      {
        id: 'INV-2026-09',
        date: formatShortDate(addDays(now, -85)),
        amount: 276.0,
        status: 'Paid',
        method: 'First Lake Bank Checking •••• 4821',
      },
    ],
  };

  return {
    customer,
    policies,
    coverageScenarios,
    claims,
    billing,
    nextClaimSeq: 419,
  };
}
