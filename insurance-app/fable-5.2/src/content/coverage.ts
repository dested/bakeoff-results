/**
 * June's three policies in the words a person uses, and an offline search over them.
 *
 * Rules for anything written here:
 *  - Lead with the answer. Short sentences. Everyday words.
 *  - Real numbers from these policies. Never "see your policy".
 *  - "What you pay first", not the insurance word for it. That word is explained once, in DEDUCTIBLE_EXPLAINED.
 *  - Where the answer is no, say so, then say what would help.
 *  - Nothing here depends on today's date. Seasons are written as dates ("from November 1 to April 1").
 *    The one "last year" is the boat's hail claim, which shared/world.js always places in the year before.
 *
 * No imports. Everything is on the phone, so it works with no signal.
 */

export type PolicyId = 'home' | 'auto' | 'boat';
export type Verdict = 'yes' | 'depends' | 'no';

export interface CoverageItem {
  title: string;
  detail: string;
  /** e.g. "Up to $412,000". Left out where there is no limit worth showing. */
  amount?: string;
}

export interface YouPayItem {
  label: string;
  amount: string;
  /** one sentence */
  detail: string;
}

export interface WatchOut {
  title: string;
  detail: string;
  verdict: 'depends' | 'no';
}

export interface Scenario {
  /** kebab-case, unique across all policies. Other files refer to these, so don't rename them. */
  id: string;
  policyId: PolicyId;
  /** how a person would say it */
  question: string;
  verdict: Verdict;
  /** "Yes.", "No." or "It depends.", then one sentence */
  answer: string;
  /** short: "$250", "Nothing", "All of it" */
  youPay: string;
  /** 2 to 4 short sentences: the why, the catch, what to do next */
  detail: string;
  /** lowercase words and phrases people might type, with synonyms and misspellings */
  keywords: string[];
}

export interface PolicyCoverage {
  policyId: PolicyId;
  inOneBreath: string;
  covered: CoverageItem[];
  notCovered: CoverageItem[];
  youPay: YouPayItem[];
  /** exactly 3: the surprises most likely to hurt this customer */
  watchOuts: WatchOut[];
  /** most common first */
  scenarios: Scenario[];
}

export interface AskResult {
  scenario: Scenario;
  score: number;
}

/** Shown under "What you pay yourself" on every policy. */
export const DEDUCTIBLE_EXPLAINED: string =
  'What you pay first is your share of a repair before we pay the rest, and your policy papers call it the deductible. When hail damaged your boat last year the repair cost $2,340, so you paid the first $500 and we paid the other $1,840.';

/* ------------------------------------------------------------------ */
/* Home: H-2044180, the house, garage and dock at 14 Loon Hollow Road  */
/* ------------------------------------------------------------------ */

const HOME: PolicyCoverage = {
  policyId: 'home',
  inOneBreath:
    'This pays to repair or rebuild your house, garage and dock at 14 Loon Hollow Road, and to replace your belongings, after things like fire, storms, burst pipes and theft. It also protects you if someone is hurt at your home.',
  covered: [
    { title: 'Rebuilding or repairing the house', detail: 'After a fire, a storm, a burst pipe, a break-in and most other sudden damage.', amount: 'Up to $412,000' },
    { title: 'Garage, shed and dock', detail: 'Covered like the house, with one big exception for the dock: ice, waves and snow are not covered.', amount: 'Up to $41,200' },
    {
      title: 'Your belongings',
      detail: 'Furniture, clothes, tools and electronics, at home or away, including things stolen from your car. Stolen jewelry is limited to $2,500 in total, and cash to $200.',
      amount: 'Up to $206,000',
    },
    { title: 'Living somewhere else while the house is repaired', detail: 'A motel or a rental, when covered damage means you cannot live at home.', amount: 'Up to $82,400' },
    { title: 'If someone is hurt at your home, or you are sued', detail: 'A guest falls on your steps, or your dog bites someone.', amount: 'Up to $300,000' },
    { title: 'A guest’s medical bills', detail: 'Paid no matter whose fault it was. Nothing for you to pay first.', amount: 'Up to $5,000 per person' },
    { title: 'Water backing up from a drain, or a failed sump pump', detail: 'An extra you added to this policy. You pay the first $1,500.', amount: 'Up to $10,000' },
    { title: 'Food spoiled in a power cut', detail: 'Nothing for you to pay first.', amount: 'Up to $500' },
  ],
  notCovered: [
    {
      title: 'Flood',
      detail: 'Water rising from the lake or the ground, or heavy rain running in. That needs separate flood insurance, which you do not have. We can give you a price. It takes 30 days to start.',
    },
    { title: 'Slow leaks and mold', detail: 'A leak or seepage that has gone on for weeks or months, and the mold that comes with it. Look under sinks and behind the washer a few times a year.' },
    { title: 'Wear, rot, rust, settling and pests', detail: 'An old roof wearing out, a sagging floor, mice or carpenter ants. This is upkeep, and it is yours to pay.' },
    { title: 'The thing that broke', detail: 'The burst pipe, the dead water heater, the failed pump. We pay for the damage it did. Replacing the part itself is yours.' },
    {
      title: 'The dock, from ice, freezing, waves or snow',
      detail: 'The dock is covered for fire, wind, a falling tree and vandalism only. If it can come out of the water before the lake freezes, take it out.',
    },
    { title: 'Earth movement', detail: 'An earthquake, a landslide, a sinkhole or the ground shifting under the house.' },
    {
      title: 'Renting the house out, or running a business from it',
      detail: 'Short stays through Airbnb and the like are not covered, and neither is a business run from home. Call us before you start, so we can tell you what you would need.',
    },
    { title: 'Accidents to your own things', detail: 'A dropped laptop, or a TV knocked over. Your belongings are covered for fire, theft and burst pipes, not for accidents.' },
  ],
  youPay: [
    { label: 'Most damage', amount: '$1,500', detail: 'For fire, theft, burst pipes and most other damage, you pay the first $1,500 and we pay the rest.' },
    { label: 'Wind and hail', amount: '$4,120', detail: 'For wind or hail damage you pay the first $4,120, which is 1% of what the house is insured for.' },
    { label: 'A drain backing up, or the sump pump failing', amount: '$1,500', detail: 'You pay the first $1,500, and we pay up to $10,000.' },
    { label: 'A guest’s medical bills, or spoiled food', amount: 'Nothing', detail: 'We pay a guest’s medical bills up to $5,000 and food spoiled in a power cut up to $500, with nothing for you to pay first.' },
  ],
  watchOuts: [
    {
      title: 'Water from the lake is not covered',
      verdict: 'no',
      detail: 'If Tamarack Lake rises into the house, or heavy rain runs in, this policy pays nothing. That takes separate flood insurance, which you do not have. We can give you a price, and it takes 30 days to start.',
    },
    {
      title: 'Wind and hail cost you $4,120, not $1,500',
      verdict: 'depends',
      detail: 'After a windstorm or hail you pay the first $4,120 of the repair. That is 1% of what the house is insured for. A small roof repair can cost less than that, and then all of it is yours.',
    },
    {
      title: 'Ice can take the dock, and that is not covered',
      verdict: 'no',
      detail: 'Your dock is covered for fire, wind, a falling tree and vandalism. It is not covered for ice, freezing, waves or the weight of snow.',
    },
  ],
  scenarios: [
    {
      id: 'home-burst-pipe',
      policyId: 'home',
      question: 'A pipe burst',
      verdict: 'yes',
      answer: 'Yes. Sudden water damage from a burst pipe, a water heater or a washing machine is covered, and you pay the first $1,500.',
      youPay: '$1,500',
      detail: 'We pay to dry out and repair floors, walls, ceilings and your belongings. Fixing the pipe, or replacing the heater or hose that failed, is yours to pay. Turn the water off at the main, then call us at (218) 555-0142, day or night.',
      keywords: ['burst pipe', 'broken pipe', 'frozen pipe', 'pipe froze', 'frozen', 'busted pipe', 'pipe', 'plumbing', 'water everywhere', 'water damage', 'water heater', 'washing machine', 'dishwasher', 'pipe leak', 'deductible'],
    },
    {
      id: 'home-ceiling-water',
      policyId: 'home',
      question: 'Water is coming through the ceiling',
      verdict: 'yes',
      answer: 'Yes. Water that suddenly comes through from a bathroom or a pipe upstairs is covered, and you pay the first $1,500.',
      youPay: '$1,500',
      detail: 'We pay to dry out and repair the ceiling, walls, floor and your belongings. Fixing the pipe, tub or toilet that leaked is yours, and a leak that has dripped for weeks is not covered at all. Turn off the water, take photos and call us at (218) 555-0142.',
      keywords: ['ceiling', 'ceiling leaking', 'kitchen ceiling', 'water through ceiling', 'water coming through ceiling', 'ceiling dripping', 'upstairs bathroom', 'bathtub overflowed', 'toilet overflowed', 'shower leaking', 'water stain', 'ceiling leek', 'cieling', 'wet ceiling'],
    },
    {
      id: 'home-slow-leak',
      policyId: 'home',
      question: 'I found a leak under the sink',
      verdict: 'depends',
      answer: 'It depends. A leak that started suddenly is covered, but one that has dripped for weeks or months is not.',
      youPay: '$1,500 if it was sudden. All of it if it was slow',
      detail: 'It turns on how long it has been leaking. Rot, mold, stains or swollen wood are signs of a slow leak, and then the repair is yours to pay. Either way, close the valve under the sink and have it fixed now. A look under each sink a few times a year catches most of these early.',
      keywords: ['slow leak', 'leak', 'leek', 'under the sink', 'sink', 'drip', 'dripping', 'seeping', 'seepage', 'mold', 'mould', 'rotted cabinet', 'kitchen sink', 'damp', 'leaky faucet'],
    },
    {
      id: 'home-lake-flood',
      policyId: 'home',
      question: 'The lake rose and water came into the basement',
      verdict: 'no',
      answer: 'No. Water that rises from the lake or the ground, or runs in from heavy rain, is flood, and this policy does not cover flood.',
      youPay: 'All of it',
      detail: 'Flood needs its own separate insurance, and you do not have it. We can give you a price, but it takes 30 days to start, so it cannot be bought once the water is rising. If the water came from a failed sump pump or a backed-up drain instead, that is covered up to $10,000.',
      keywords: ['flood', 'flooded basement', 'water in basement', 'basement', 'basment', 'lake rose', 'lake', 'lake level', 'rising water', 'groundwater', 'heavy rain', 'rain water', 'snowmelt', 'flood insurance', 'wet basement'],
    },
    {
      id: 'home-sump-pump',
      policyId: 'home',
      question: 'The sump pump failed and the basement is wet',
      verdict: 'yes',
      answer: 'Yes. Water from a failed sump pump or a backed-up drain is covered up to $10,000, and you pay the first $1,500.',
      youPay: '$1,500',
      detail: 'This is an extra you added to your policy. The most we pay is $10,000, and a finished basement can cost more than that to put right. A new pump is yours to pay. Water that rises from the lake or the ground is flood, which is not covered.',
      keywords: ['sump pump', 'sump', 'sumppump', 'sump pump failed', 'pump quit', 'drain backed up', 'sewer backed up', 'sewer backup', 'backup', 'sewage', 'sewer', 'floor drain', 'water in basement', 'flooded basement'],
    },
    {
      id: 'home-ice-dam',
      policyId: 'home',
      question: 'An ice dam on the roof is leaking into the house',
      verdict: 'yes',
      answer: 'Yes. Water that gets in behind an ice dam is covered, and you pay the first $1,500.',
      youPay: '$1,500',
      detail: 'We pay to repair the ceilings, walls and belongings the water damaged. Clearing snow and ice off the roof so it does not happen again is upkeep, and that is yours. Catch the water, move what you can and take photos, but stay off an icy roof.',
      keywords: ['ice dam', 'icedam', 'icicles', 'roof leaking', 'roof leak', 'leaking roof', 'snow on roof', 'melting snow', 'ice on roof', 'water from roof', 'water in attic', 'wet attic', 'eaves', 'ice in gutters'],
    },
    {
      id: 'home-tree-on-house',
      policyId: 'home',
      question: 'A tree fell on the house in a storm',
      verdict: 'yes',
      answer: 'Yes. Damage to the house from a fallen tree or a storm is covered, but when wind or hail is the cause you pay the first $4,120, not $1,500.',
      youPay: '$4,120',
      detail: 'Wind and hail have their own amount, which is 1% of what your house is insured for. If the house is not safe to live in, we pay for somewhere else to stay while it is repaired, up to $82,400. Keep out of the damaged rooms and call us at (218) 555-0142.',
      keywords: ['tree fell', 'tree fell on house', 'tree on house', 'tree on roof', 'tree', 'storm', 'windstorm', 'wind', 'wind damage', 'storm damage', 'roof leaking after storm', 'branch', 'limb', 'tree fell on garage', 'tornado'],
    },
    {
      id: 'home-hail-roof',
      policyId: 'home',
      question: 'Hail damaged the roof',
      verdict: 'yes',
      answer: 'Yes. Hail damage to the roof and siding is covered, but you pay the first $4,120, not $1,500.',
      youPay: '$4,120',
      detail: 'Wind and hail have their own amount, which is 1% of what your house is insured for. If the repair costs less than $4,120, there is nothing for us to pay. Ask a roofer for a price before you decide whether to make a claim.',
      keywords: ['hail', 'hail damage', 'hailstorm', 'hail storm', 'hale', 'roof', 'roof damage', 'shingles', 'siding', 'dented siding', 'new roof', 'roofer', 'wind deductible', 'hail deductible'],
    },
    {
      id: 'home-break-in',
      policyId: 'home',
      question: 'Someone broke in and stole things',
      verdict: 'yes',
      answer: 'Yes. Stolen belongings are covered after you pay the first $1,500, but stolen jewelry is limited to $2,500 in total and cash to $200.',
      youPay: '$1,500',
      detail: 'A door or window broken to get in is covered too. Call the police first and ask for a report number, because we will need it. If you own jewelry worth more than $2,500, it is worth a call to us ahead of time.',
      keywords: ['break in', 'broke in', 'burglary', 'burglar', 'robbed', 'robbery', 'stolen', 'theft', 'jewelry', 'jewellery', 'rings', 'cash', 'stolen from garage', 'stolen from shed', 'tools stolen'],
    },
    {
      id: 'home-guest-slips',
      policyId: 'home',
      question: 'A guest slipped on my icy steps',
      verdict: 'yes',
      answer: 'Yes. We pay your guest’s medical bills up to $5,000, no matter whose fault it was, and you pay nothing first.',
      youPay: 'Nothing',
      detail: 'If they are badly hurt, or they sue you, you are covered up to $300,000. This is for guests, so it does not pay your own medical bills if you fall at home. See that they are looked after first, then call us at (218) 555-0142.',
      keywords: ['slipped', 'fell on steps', 'icy steps', 'steps', 'stairs', 'fell on ice', 'guest hurt', 'guest fell', 'visitor fell', 'neighbor fell', 'fell off my dock', 'hurt at my house', 'sued', 'lawsuit', 'tripped'],
    },
    {
      id: 'home-tree-on-lawn',
      policyId: 'home',
      question: 'A tree fell in the yard and hit nothing',
      verdict: 'no',
      answer: 'No. Clearing a tree that hit nothing is yours to pay, unless it blocks your driveway, and then we pay up to $1,000 to clear it.',
      youPay: 'All of it, unless it blocks the driveway',
      detail: 'Insurance pays for damage, and a tree lying on the lawn has damaged nothing. If it hit the house, garage, shed or dock, that is different and it is covered. If it is across the driveway, call us before you hire anyone.',
      keywords: ['tree fell in yard', 'tree fell on lawn', 'tree in yard', 'tree on lawn', 'tree down', 'tree removal', 'remove tree', 'blocked driveway', 'tree across driveway', 'tree cleanup', 'clean up tree', 'stump', 'lawn', 'yard'],
    },
    {
      id: 'home-neighbor-tree',
      policyId: 'home',
      question: 'My neighbor’s tree fell into my yard',
      verdict: 'depends',
      answer: 'It depends. If it damaged your house, garage, shed or dock, your own policy pays for the repair, but if it hit nothing the cleanup is yours.',
      youPay: 'For damage: $4,120 if wind brought it down, $1,500 if not',
      detail: 'It does not matter whose tree it was. Each home’s own insurance pays for that home’s damage, so this goes through your policy, not your neighbor’s. If the tree hit nothing but blocks your driveway, we pay up to $1,000 to clear it.',
      keywords: ['neighbor tree', 'neighbors tree', 'neighbour tree', 'neighbor', 'neighbour', 'neighbors tree fell', 'neighbors tree fell in my yard', 'neighbors tree fell on my house', 'neighbors tree fell on my garage', 'tree from next door', 'tree next door', 'next door', 'tree came over', 'property line'],
    },
    {
      id: 'home-dock-ice',
      policyId: 'home',
      question: 'Ice crushed the dock',
      verdict: 'no',
      answer: 'No. Damage to the dock from ice, freezing, waves or the weight of snow is not covered.',
      youPay: 'All of it',
      detail: 'The dock is covered for fire, wind, a falling tree and vandalism. It is not covered for what the lake does to it in winter. If your dock can come out of the water before the lake freezes, that is the only real protection.',
      keywords: ['dock ice', 'ice dock', 'dock', 'ice damage to dock', 'dock crushed', 'ice heave', 'ice out', 'frozen lake', 'waves', 'dock washed away', 'snow on dock', 'dock in winter', 'pier'],
    },
    {
      id: 'home-dock-tree',
      policyId: 'home',
      question: 'A tree fell on the dock',
      verdict: 'yes',
      answer: 'Yes. A tree falling on the dock is covered, and you pay the first $1,500.',
      youPay: '$1,500, or $4,120 if wind brought it down',
      detail: 'The garage, shed and dock are covered together for up to $41,200. If a windstorm brought the tree down, the wind amount applies and you pay the first $4,120 instead. The dock is also covered for fire, wind and vandalism, but not for ice or waves.',
      keywords: ['tree fell on dock', 'tree on dock', 'dock tree', 'dock damaged', 'dock', 'dock fire', 'dock vandalism', 'vandalized dock', 'branch on dock', 'dock storm', 'dock wind', 'dock broken'],
    },
    {
      id: 'home-kitchen-fire',
      policyId: 'home',
      question: 'There was a fire in the kitchen',
      verdict: 'yes',
      answer: 'Yes. Fire and smoke damage to the house and your belongings is covered, and you pay the first $1,500.',
      youPay: '$1,500',
      detail: 'That includes cleaning smoke and soot out of rooms the fire never reached. If you cannot live in the house while it is repaired, we pay for somewhere else to stay, up to $82,400. Once everyone is safe, call us at (218) 555-0142.',
      keywords: ['fire', 'kitchen fire', 'house fire', 'smoke', 'smoke damage', 'soot', 'burned', 'burnt', 'grease fire', 'stove', 'oven', 'chimney fire', 'wood stove', 'lightning'],
    },
    {
      id: 'home-motel',
      policyId: 'home',
      question: 'Can I stay in a motel while the house is repaired?',
      verdict: 'yes',
      answer: 'Yes. When covered damage means you cannot live in the house, we pay for you to live somewhere else, up to $82,400.',
      youPay: 'Nothing extra',
      detail: 'That can be a motel or a rental while the repairs are done. You pay nothing extra for it, beyond what you pay first on the repair itself. It only applies when the damage is covered, so not after a flood from the lake. Keep every receipt.',
      keywords: ['motel', 'hotel', 'place to stay', 'somewhere to stay', 'where to stay', 'cant live in house', 'living expenses', 'rental house', 'stay with family', 'unlivable', 'move out', 'temporary housing', 'lodging'],
    },
    {
      id: 'home-power-cut-food',
      policyId: 'home',
      question: 'The power went out and the food in the freezer spoiled',
      verdict: 'yes',
      answer: 'Yes. We pay for spoiled food up to $500, and you pay nothing first.',
      youPay: 'Nothing',
      detail: 'Take a photo of the spoiled food and make a list before you throw it out. The most we pay is $500, however much was in the freezer.',
      keywords: ['power cut', 'power outage', 'power out', 'power went out', 'outage', 'blackout', 'electricity out', 'freezer', 'fridge', 'refrigerator', 'spoiled food', 'food spoiled', 'food went bad', 'thawed'],
    },
    {
      id: 'home-dog-bite',
      policyId: 'home',
      question: 'My dog bit someone',
      verdict: 'yes',
      answer: 'Yes. If your dog hurts someone and they make a claim against you, you are covered up to $300,000.',
      youPay: 'Nothing',
      detail: 'If it happened to a guest at your home, their medical bills are paid up to $5,000, no matter whose fault it was. Call us at (218) 555-0142 soon after it happens, even if the bite looks small.',
      keywords: ['dog bite', 'dog bit', 'dog', 'bitten', 'bite', 'dog attacked', 'pet', 'dog bit neighbor', 'dog bit mailman', 'animal bite', 'dog hurt a child', 'dog knocked over'],
    },
    {
      id: 'home-stolen-from-car',
      policyId: 'home',
      question: 'Things were stolen from my car',
      verdict: 'yes',
      answer: 'Yes. Belongings stolen from your car are covered by this home policy, not the car policy, and you pay the first $1,500.',
      youPay: '$1,500',
      detail: 'So it only helps if what was taken is worth more than $1,500. A broken car window is separate, and the car policy fixes glass with nothing for you to pay. Report the theft to the police and ask for a report number.',
      keywords: ['stolen from car', 'things stolen from car', 'stolen out of car', 'theft from car', 'car broken into', 'car break in', 'purse stolen', 'laptop stolen', 'bag stolen', 'phone stolen', 'wallet stolen', 'tools stolen from car', 'things in car', 'smashed car window'],
    },
    {
      id: 'home-bike-stolen',
      policyId: 'home',
      question: 'My bike was stolen in town',
      verdict: 'depends',
      answer: 'It depends. A stolen bike is covered even away from home, but you pay the first $1,500, so it only helps if the bike was worth more than that.',
      youPay: '$1,500',
      detail: 'For most bikes that means a claim is not worth making. Report it to the police anyway, in case it turns up. If the bike was worth well over $1,500, call us.',
      keywords: ['bike stolen', 'bicycle stolen', 'stolen bike', 'bike', 'bicycle', 'ebike', 'e-bike', 'bike theft', 'stolen in town', 'bike taken', 'bike gone', 'bike lock'],
    },
    {
      id: 'home-mice-wiring',
      policyId: 'home',
      question: 'Mice chewed the wiring',
      verdict: 'no',
      answer: 'No. Damage from mice, carpenter ants and other pests is not covered.',
      youPay: 'All of it',
      detail: 'Insurance treats pests as upkeep, like rot and rust, and none of your policies pays for it. Have chewed wiring looked at by an electrician soon, because it can start a fire.',
      keywords: ['mice', 'chewed wiring', 'chewed', 'rodents', 'rats', 'squirrels', 'raccoons', 'animals in the attic', 'carpenter ants', 'ants', 'termites', 'pests', 'bats', 'infestation', 'exterminator'],
    },
    {
      id: 'home-airbnb',
      policyId: 'home',
      question: 'Can I rent the house out on Airbnb?',
      verdict: 'no',
      answer: 'No. Renting the house out for short stays is not covered by this policy.',
      youPay: 'All of it',
      detail: 'If a paying guest is hurt or damages the house, this policy does not pay. The same goes for a business run from your home. Call us before you start, so we can tell you what you would need.',
      keywords: ['airbnb', 'air bnb', 'vrbo', 'rent out', 'renting', 'rent my house', 'rent the cabin', 'short term rental', 'vacation rental', 'renters', 'tenant', 'short stay', 'home business', 'business from home', 'home office'],
    },
    {
      id: 'home-grandchild-tv',
      policyId: 'home',
      question: 'My grandchild knocked over the TV and broke it',
      verdict: 'no',
      answer: 'No. Accidents to your own things are not covered, whoever in the family caused them.',
      youPay: 'All of it',
      detail: 'Your belongings are covered for fire, theft, burst pipes and the like. They are not covered for being dropped, knocked over or spilled on. That is true for a TV, a laptop or a phone.',
      keywords: ['broke tv', 'tv', 'television', 'laptop', 'dropped laptop', 'dropped phone', 'dropped', 'phone in the lake', 'cracked screen', 'knocked over', 'accidental damage', 'accidentally broke', 'spilled', 'grandchild broke', 'kids broke'],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Car: A-1183022, the 2019 Subaru Outback, plate HPN 417              */
/* ------------------------------------------------------------------ */

const AUTO: PolicyCoverage = {
  policyId: 'auto',
  inOneBreath:
    'This covers your 2019 Subaru Outback, and the harm you could do to other people and their property while driving it. It also pays your own medical bills after a crash, whoever was at fault.',
  covered: [
    { title: 'If you hurt someone', detail: 'Their medical bills and other costs when an accident is your fault.', amount: 'Up to $100,000 per person, $300,000 per accident' },
    { title: 'If you damage someone’s car or property', detail: 'Another car, a fence, a mailbox, a building.', amount: 'Up to $100,000' },
    { title: 'Your own medical bills and lost pay', detail: 'Paid whoever was at fault, which is how Minnesota works. Nothing for you to pay first.', amount: '$20,000 medical and $20,000 lost pay' },
    { title: 'If a driver with no insurance, or too little, hits you', detail: 'Your own policy pays for your injuries.', amount: 'Up to $100,000 per person, $300,000 per accident' },
    {
      title: 'Damage to your own car',
      detail: 'In a crash, where you hit a car or an object or roll over, you pay the first $500. For a deer or other animal, hail, a falling tree, fire, theft, vandalism or flood, you pay the first $250.',
    },
    { title: 'Glass', detail: 'A cracked windshield or a broken window is repaired or replaced. You pay nothing.' },
    { title: 'A rental car while yours is repaired', detail: 'After a claim we are paying.', amount: 'Up to $40 a day for 30 days' },
    {
      title: 'Towing and roadside help',
      detail: 'A tow to the nearest repair shop, up to 25 miles. A jump start, a flat tire, a lockout, or fuel brought to you, though you pay for the fuel. Call (218) 555-0177.',
      amount: 'Included',
    },
  ],
  notCovered: [
    { title: 'Breakdowns and wear', detail: 'Engine or transmission failure, worn brakes and tires, regular service. The tow is included. The repair is yours.' },
    { title: 'Driving for pay', detail: 'Delivery apps and ride share. Call us before you start, so we can tell you what you would need.' },
    { title: 'Things stolen from inside the car', detail: 'A bag, a laptop, tools. Your home policy covers these, after you pay the first $1,500.' },
    { title: 'A regular driver who is not listed', detail: 'It depends. Someone who lives with you and drives the car regularly may not be covered. Call us to add them.' },
    { title: 'Racing', detail: 'On a track or on the road.' },
    { title: 'Driving in Mexico', detail: 'This policy stops at the Mexican border. If you rent a car there, buy the insurance the rental company offers.' },
  ],
  youPay: [
    { label: 'A crash', amount: '$500', detail: 'When you hit a car or an object, or the car rolls over, you pay the first $500 of the repair to your car.' },
    { label: 'A deer, hail, theft and other damage that is not a crash', amount: '$250', detail: 'You pay the first $250, and it is not counted against you as an accident.' },
    { label: 'Glass', amount: 'Nothing', detail: 'A cracked windshield or a broken window is repaired or replaced at no cost to you.' },
    { label: 'Your own medical bills', amount: 'Nothing', detail: 'Up to $20,000 of medical bills and $20,000 of lost pay are covered with nothing for you to pay first, whoever was at fault.' },
  ],
  watchOuts: [
    {
      title: 'Swerving for a deer costs more than hitting it',
      verdict: 'depends',
      detail: 'Hit the deer and you pay $250, with nothing counted against you. Swerve into a tree or the ditch and you pay $500, and it counts as an accident that was your fault. Braking in a straight line is safer and cheaper.',
    },
    {
      title: 'Anyone who lives with you and drives this car must be listed',
      verdict: 'depends',
      detail: 'A friend or a visiting grandchild who borrows the car now and then is covered. Someone who lives with you and drives it regularly may not be, unless they are on the policy. Call us to add them.',
    },
    {
      title: 'Things stolen from inside the car are not covered here',
      verdict: 'no',
      detail: 'A bag, a laptop or tools taken from the car come under your home policy, and there you pay the first $1,500. The car policy only fixes the broken glass.',
    },
  ],
  scenarios: [
    {
      id: 'auto-deer',
      policyId: 'auto',
      question: 'I hit a deer',
      verdict: 'yes',
      answer: 'Yes. Hitting a deer or any other animal is covered, you pay the first $250, and it is not counted as your fault.',
      youPay: '$250',
      detail: 'If the car cannot be driven, the tow is included, so call roadside help at (218) 555-0177. While it is in the shop we pay for a rental car, up to $40 a day for 30 days.',
      keywords: ['deer', 'dear', 'dere', 'hit a deer', 'hit a dear', 'deer hit me', 'deer ran out', 'animal', 'hit an animal', 'hit a raccoon', 'moose', 'bear', 'turkey', 'hit a dog'],
    },
    {
      id: 'auto-swerve-deer',
      policyId: 'auto',
      question: 'I swerved to miss a deer and hit a tree',
      verdict: 'depends',
      answer: 'It depends. Hit the deer and you pay $250 with no blame, but swerve into a tree or the ditch and it is a crash: $500, and it counts as your fault.',
      youPay: '$500',
      detail: 'This surprises people, so here it is plainly. Your car is covered either way, but a crash that counts as your fault can also raise your price at renewal. Braking hard in a straight line is both safer and cheaper than swerving.',
      keywords: ['swerved', 'swerve', 'hit a deer', 'swerved for deer', 'swerved to miss', 'swerved to miss a deer', 'missed a deer', 'avoid a deer', 'dodged a deer', 'braked for a deer', 'almost hit a deer', 'deer jumped out', 'swerved into ditch', 'swerved and hit a tree'],
    },
    {
      id: 'auto-rear-end',
      policyId: 'auto',
      question: 'I had an accident and it was my fault',
      verdict: 'yes',
      answer: 'Yes. Damage to your car is covered after you pay the first $500, and we pay for the damage and injuries you cause to other people.',
      youPay: '$500',
      detail: 'Running into the car ahead, backing into a pole and sliding off an icy road all count as your fault, so your price may go up when the policy renews. Damage to other people’s property is covered up to $100,000, and their injuries up to $100,000 per person and $300,000 per accident. Your own medical bills are covered up to $20,000, with nothing to pay first.',
      keywords: ['rear ended', 'hit a car', 'backed into a car', 'crash', 'accident', 'fender bender', 'collision', 'wreck', 'slid off the road', 'black ice', 'ditch', 'pole', 'hit a tree', 'my fault', 'deductible'],
    },
    {
      id: 'auto-other-driver-hit-me',
      policyId: 'auto',
      question: 'Another driver ran into me',
      verdict: 'yes',
      answer: 'Yes. Your own policy repairs your car after you pay the first $500, and pays your medical bills up to $20,000 with nothing to pay first.',
      youPay: '$500 for your car',
      detail: 'You do not have to wait for the other driver’s insurance, or for anyone to settle whose fault it was. An accident you did not cause does not raise your price with us. Get the other driver’s name, plate and insurance details, and call us at (218) 555-0142.',
      keywords: ['someone hit me', 'not my fault', 'another car hit me', 'other driver hit me', 'hit by another car', 'hit by a car', 'ran into me', 'backed into me', 'rear ended me', 'got rear ended', 'accident not my fault', 'hit from behind', 'ran a red light', 'ran a stop sign', 'other drivers fault'],
    },
    {
      id: 'auto-hurt-in-crash',
      policyId: 'auto',
      question: 'I was hurt in a car accident',
      verdict: 'yes',
      answer: 'Yes. Your medical bills are covered up to $20,000 and your lost pay up to $20,000, whoever was at fault, and you pay nothing first.',
      youPay: 'Nothing',
      detail: 'This is how Minnesota works. Your own policy pays your own bills first, so you do not wait while people argue about fault. See a doctor, keep the bills and call us at (218) 555-0142.',
      keywords: ['hurt', 'injured', 'injury', 'hospital', 'medical bills', 'doctor bills', 'ambulance', 'emergency room', 'whiplash', 'lost wages', 'lost income', 'missed work', 'no fault', 'hurt in accident', 'hurt in crash'],
    },
    {
      id: 'auto-uninsured-driver',
      policyId: 'auto',
      question: 'Someone hit me and they have no insurance',
      verdict: 'yes',
      answer: 'Yes. If a driver with no insurance, or too little, hits you, your own policy pays for your injuries up to $100,000 per person and $300,000 per accident.',
      youPay: '$500 for your car',
      detail: 'Your medical bills are paid first, up to $20,000, with nothing for you to pay. Repairs to your car count as a crash claim, so you pay the first $500. Get the other driver’s name and plate number, and call the police.',
      keywords: ['no insurance', 'uninsured', 'uninsured driver', 'underinsured', 'without insurance', 'not enough insurance', 'other driver no insurance', 'driver had no insurance', 'they have no insurance', 'hit by someone with no insurance', 'no insurance card'],
    },
    {
      id: 'auto-hit-while-parked',
      policyId: 'auto',
      question: 'Someone hit my parked car and drove off',
      verdict: 'yes',
      answer: 'Yes. Damage to your parked car is covered as a crash, so you pay the first $500.',
      youPay: '$500, or nothing if it is only glass',
      detail: 'You were not driving, so it is not held against you. Take photos before you move the car, look for a note or a witness, and report it to the police.',
      keywords: ['hit and run', 'hit while parked', 'hit my parked car', 'hit in parking lot', 'parked car', 'parked', 'parking lot', 'drove off', 'left the scene', 'no note', 'dent', 'scratched', 'scraped', 'door ding'],
    },
    {
      id: 'auto-windshield',
      policyId: 'auto',
      question: 'My windshield is cracked',
      verdict: 'yes',
      answer: 'Yes. Glass is repaired or replaced, and you pay nothing.',
      youPay: 'Nothing',
      detail: 'That goes for the windshield, the side windows and the back window. A small chip can often be filled before it spreads, so do not wait. A glass claim is not counted against you.',
      keywords: ['windshield', 'windscreen', 'windsheild', 'winshield', 'cracked windshield', 'crack in windshield', 'rock hit windshield', 'glass', 'chip', 'rock chip', 'stone chip', 'broken window', 'car window', 'side window', 'back window'],
    },
    {
      id: 'auto-wont-start',
      policyId: 'auto',
      question: 'My car won’t start',
      verdict: 'depends',
      answer: 'It depends. A jump start or a tow to the nearest repair shop is included, but the repair itself is not covered.',
      youPay: 'Nothing for the tow. All of the repair',
      detail: 'Call roadside help at (218) 555-0177. They will try a jump start, bring fuel if the tank is empty, or tow you to the nearest repair shop, up to 25 miles. You pay for the fuel, and for any repair.',
      keywords: ['wont start', 'will not start', 'dead battery', 'battery', 'jump start', 'jump', 'tow', 'tow truck', 'towing', 'broke down', 'breakdown', 'stranded', 'roadside', 'car died', 'out of gas'],
    },
    {
      id: 'auto-locked-keys',
      policyId: 'auto',
      question: 'I locked my keys in the car, or have a flat tire',
      verdict: 'yes',
      answer: 'Yes. Roadside help is included, and someone will come out to get you back into the car or change the tire.',
      youPay: 'Nothing',
      detail: 'Call (218) 555-0177 and tell them where you are. If the spare cannot be used, they tow you to the nearest repair shop, up to 25 miles. A new tire is yours to pay.',
      keywords: ['locked out', 'locked keys in car', 'keys locked in car', 'keys in car', 'keys', 'lockout', 'locksmith', 'flat tire', 'flat', 'spare tire', 'puncture', 'nail', 'nail in tire', 'tire went flat', 'change a tire'],
    },
    {
      id: 'auto-hail',
      policyId: 'auto',
      question: 'Hail or a falling tree damaged my car',
      verdict: 'yes',
      answer: 'Yes. Damage to the car from hail, a falling tree, fire or flood is covered, and you pay the first $250.',
      youPay: '$250, or nothing if it is only glass',
      detail: 'This is a car claim, not a home claim, even if the car was in your own driveway. It is not a crash, so it is not counted against you. While the car is in the shop we pay for a rental, up to $40 a day for 30 days.',
      keywords: ['hail', 'hail damage', 'hailstorm', 'hale', 'hail on car', 'dented', 'dents', 'tree fell on car', 'tree on car', 'branch fell on car', 'tree hit my car', 'storm damage car', 'car fire', 'car caught fire', 'engine fire'],
    },
    {
      id: 'auto-stolen',
      policyId: 'auto',
      question: 'My car was stolen',
      verdict: 'yes',
      answer: 'Yes. A stolen car is covered, and so is damage from a break-in or vandalism, and you pay the first $250.',
      youPay: '$250',
      detail: 'Call the police first, then us at (218) 555-0142. We pay for a rental car in the meantime, up to $40 a day for 30 days. Things that were inside the car are separate, and they come under your home policy.',
      keywords: ['car stolen', 'stolen car', 'stolen', 'theft', 'car theft', 'stole my car', 'thief', 'car gone', 'car missing', 'car taken', 'subaru stolen', 'vandalism', 'vandalized', 'keyed my car', 'slashed tires'],
    },
    {
      id: 'auto-things-stolen',
      policyId: 'auto',
      question: 'Things were stolen from inside my car',
      verdict: 'no',
      answer: 'No. The car policy does not cover belongings inside the car, but your home policy does, after you pay the first $1,500.',
      youPay: '$1,500, on your home policy',
      detail: 'A window broken to get in is fixed under the car policy, with nothing for you to pay. For the things that were taken, the claim goes on your home policy, H-2044180. It only helps if they were worth more than $1,500.',
      keywords: ['stolen from car', 'things stolen from car', 'stolen from inside car', 'stolen out of car', 'car broken into', 'car break in', 'purse stolen', 'laptop stolen', 'bag stolen', 'phone stolen', 'tools stolen from car', 'golf clubs', 'belongings in car', 'stuff in car', 'smashed window'],
    },
    {
      id: 'auto-rental-while-repaired',
      policyId: 'auto',
      question: 'Do I get a rental car while mine is in the shop?',
      verdict: 'yes',
      answer: 'Yes. After a covered claim we pay for a rental car, up to $40 a day for 30 days.',
      youPay: 'Anything over $40 a day',
      detail: 'It applies when the car is being repaired because of a claim we are paying, such as a crash, a deer or hail. It does not apply to a breakdown or to regular service.',
      keywords: ['rental car', 'rental', 'rental while repaired', 'while my car is repaired', 'loaner', 'courtesy car', 'replacement car', 'car in the shop', 'in the shop', 'body shop', 'car being fixed', 'no car', 'need a car', '40 a day'],
    },
    {
      id: 'auto-friend-borrows',
      policyId: 'auto',
      question: 'A friend borrowed my car and crashed it',
      verdict: 'yes',
      answer: 'Yes. A friend who borrows the car now and then, with your permission, is covered the same as you.',
      youPay: '$500',
      detail: 'The claim goes on your policy, and you pay the first $500 for your car. If the crash was your friend’s fault, it can still raise your price at renewal. Someone who lives with you and drives the car regularly is different, and needs to be listed.',
      keywords: ['friend borrowed', 'borrowed my car', 'borrow', 'lent my car', 'lend', 'loaned', 'friend driving', 'friend crashed', 'neighbor drove', 'let a friend drive', 'other person driving', 'someone else driving', 'permission'],
    },
    {
      id: 'auto-grandchild-drives',
      policyId: 'auto',
      question: 'My grandchild drives my car',
      verdict: 'depends',
      answer: 'It depends. A grandchild who visits and drives now and then is covered, but one who lives with you and drives regularly must be listed on the policy.',
      youPay: '$500 if they crash and are covered',
      detail: 'It turns on where they live and how often they drive. If your grandchild lives with you, or uses the car most weeks, call us to add them before anything happens. A regular driver we were never told about can be a reason to refuse a claim.',
      keywords: ['grandson', 'granddaughter', 'grandchild', 'grandkid', 'grandson driving', 'grandchild borrowed my car', 'grandchild crashed my car', 'grandson took the car', 'son driving', 'daughter driving', 'teen driver', 'teenager', 'new driver', 'lives with me', 'add a driver'],
    },
    {
      id: 'auto-rental-vacation',
      policyId: 'auto',
      question: 'Am I covered in a rental car on vacation?',
      verdict: 'depends',
      answer: 'It depends. Your policy covers you in the United States and Canada, in your own car or a rental, but not in Mexico.',
      youPay: '$500 for a crash. $250 for other damage',
      detail: 'In the United States and Canada a rental car is covered like your own Outback, with the same amounts for you to pay first. In Mexico this policy does not apply at all. Buy the insurance the rental company offers there.',
      keywords: ['rental car on vacation', 'rental car', 'rent a car', 'renting a car', 'hire car', 'vacation', 'trip', 'travel', 'mexico', 'canada', 'florida', 'out of state', 'rental insurance', 'drive to canada', 'driving in mexico'],
    },
    {
      id: 'auto-boat-trailer',
      policyId: 'auto',
      question: 'I had an accident while towing the boat trailer',
      verdict: 'yes',
      answer: 'Yes. If you hurt someone or damage their property while towing, the car policy pays, and damage to the boat and trailer comes under your boat policy.',
      youPay: '$500 for the car. $500 for the boat',
      detail: 'It takes both policies to cover a trailer accident, and you have both. Damage to the Outback is a car claim, and damage to the boat or trailer is a boat claim, each with $500 for you to pay first. One call to (218) 555-0142 starts both.',
      keywords: ['trailer', 'boat trailer', 'trailer accident', 'towing the boat', 'towing a trailer', 'pulling the boat', 'pulling a trailer', 'trailer came loose', 'trailer came off', 'trailer hit', 'hitch', 'jackknifed', 'boat launch', 'boat ramp'],
    },
    {
      id: 'auto-pothole',
      policyId: 'auto',
      question: 'I hit a pothole',
      verdict: 'depends',
      answer: 'It depends. Pothole damage is covered as a crash, but you pay the first $500, so it only helps if the repair costs more than that.',
      youPay: '$500',
      detail: 'A tire and an alignment often come to less than $500, and then there is nothing for us to pay. A crash claim can also raise your price at renewal. For a small repair, paying it yourself is usually the better choice.',
      keywords: ['pothole', 'pot hole', 'pothol', 'hit a pothole', 'bent rim', 'rim', 'blown tire', 'tire damage', 'alignment', 'curb', 'hit a curb', 'suspension', 'frost heave', 'bad road'],
    },
    {
      id: 'auto-high-water',
      policyId: 'auto',
      question: 'I drove into high water',
      verdict: 'yes',
      answer: 'Yes. Water damage to the car is covered, and you pay the first $250.',
      youPay: '$250',
      detail: 'Do not try to start the engine again, because that can do more damage. Call roadside help at (218) 555-0177 for a tow. Flood is not a crash, so it is not counted against you.',
      keywords: ['high water', 'deep water', 'drove into water', 'drove through water', 'flooded car', 'car flooded', 'car flood', 'flooded road', 'washed out road', 'water in car', 'car in water', 'stalled in water', 'underpass', 'submerged'],
    },
    {
      id: 'auto-engine-fails',
      policyId: 'auto',
      question: 'The engine failed',
      verdict: 'no',
      answer: 'No. An engine or transmission that fails on its own is not covered.',
      youPay: 'All of the repair',
      detail: 'Insurance covers accidents, not parts wearing out. The tow to the nearest repair shop is included, so call (218) 555-0177. Oil changes, brakes, tires and regular service are yours to pay too.',
      keywords: ['engine', 'engine failed', 'engine failure', 'engine died', 'blown engine', 'transmission', 'mechanical', 'check engine', 'head gasket', 'clutch', 'brakes', 'worn out', 'maintenance', 'oil change'],
    },
    {
      id: 'auto-delivery',
      policyId: 'auto',
      question: 'Can I deliver for an app with my car?',
      verdict: 'no',
      answer: 'No. Driving for pay, such as food delivery or ride share, is not covered by this policy.',
      youPay: 'All of it',
      detail: 'A crash while you are delivering or carrying paying passengers is not covered. Call us before you sign up, so we can tell you what you would need.',
      keywords: ['delivery', 'delivering', 'deliver', 'food delivery', 'pizza delivery', 'doordash', 'door dash', 'uber', 'uber eats', 'lyft', 'instacart', 'ride share', 'rideshare', 'driving for money', 'gig work'],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Boat: B-0312761, Second Wind, the 2016 Lund, its motor and trailer  */
/* ------------------------------------------------------------------ */

const BOAT: PolicyCoverage = {
  policyId: 'boat',
  inOneBreath:
    'This covers Second Wind, your 2016 Lund with its Mercury motor and trailer, for an agreed $14,500. It also protects you if you hurt someone or damage their boat or dock.',
  covered: [
    {
      title: 'The boat, motor and trailer',
      detail: 'If it is a total loss you get the full $14,500, with nothing taken off for age. For repairs you pay the first $500.',
      amount: 'Agreed $14,500',
    },
    { title: 'If you hurt someone, or damage their boat or dock', detail: 'Their medical bills, and repairs to what you hit.', amount: 'Up to $300,000' },
    { title: 'Medical bills for people aboard', detail: 'For each person hurt on your boat.', amount: 'Up to $5,000 per person' },
    { title: 'If a boater with no insurance hurts you', detail: 'Your own policy pays for your injuries.', amount: 'Up to $100,000' },
    { title: 'A tow on the water, and help if you break down', detail: 'Nothing for you to pay first.', amount: 'Up to $1,000 each time' },
    { title: 'Fishing gear and personal things aboard', detail: 'Rods, tackle and the things you bring along. You pay the first $500.', amount: 'Up to $2,500' },
    { title: 'Raising a sunk boat and cleaning up spilled fuel', detail: 'Covered whenever the sinking itself is covered.' },
    { title: 'Other lakes and rivers', detail: 'Tamarack Lake, and other lakes and rivers in the United States and Canada.' },
  ],
  notCovered: [
    {
      title: 'In the water from November 1 to April 1',
      detail: 'The boat must be out of the water for those months. In storage it is still covered for fire, theft, a falling tree and a collapsed roof.',
    },
    { title: 'Ice and freezing', detail: 'A cracked engine block because the motor was not winterized. Have it winterized every fall.' },
    { title: 'Wear and breakdown', detail: 'Rot, corrosion, and a motor that simply breaks down. The tow back to shore is covered. The repair is yours.' },
    { title: 'Mice and other animals in storage', detail: 'Chewed seats and wiring. Take the cushions indoors and leave nothing they can nest in.' },
    { title: 'Racing', detail: 'Any race, on any water.' },
    { title: 'Renting the boat out, or carrying paying passengers', detail: 'Call us first, so we can tell you what you would need.' },
  ],
  youPay: [
    { label: 'Damage to the boat, motor or trailer', amount: '$500', detail: 'You pay the first $500 of a repair, and we pay the rest.' },
    { label: 'A total loss', amount: 'Nothing', detail: 'If the boat cannot be repaired, or is stolen and not found, we pay the full agreed $14,500.' },
    { label: 'A tow on the water', amount: 'Nothing', detail: 'We pay up to $1,000 each time, with nothing for you to pay first.' },
    { label: 'Fishing gear and personal things', amount: '$500', detail: 'You pay the first $500, and we pay up to $2,500.' },
  ],
  watchOuts: [
    {
      title: 'From November 1 to April 1 the boat must be out of the water',
      verdict: 'depends',
      detail: 'In storage it stays covered for fire, theft, a falling tree and a collapsed roof. In the water between those dates, damage is not covered.',
    },
    {
      title: 'Freezing damage is not covered',
      verdict: 'no',
      detail: 'A motor that cracks because it was not winterized is yours to pay. Have it drained and winterized every fall, before the first hard frost.',
    },
    {
      title: 'A motor that just quits is not covered',
      verdict: 'no',
      detail: 'If the Mercury breaks down from wear or age, the repair is yours. The tow back to shore is covered, up to $1,000 each time.',
    },
  ],
  scenarios: [
    {
      id: 'boat-hit-rock',
      policyId: 'boat',
      question: 'I hit a rock',
      verdict: 'yes',
      answer: 'Yes. Damage from hitting a rock, a sunken log or anything else in the water is covered, and you pay the first $500.',
      youPay: '$500',
      detail: 'That includes the hull, the motor and the propeller. If the boat cannot run, a tow back to shore is covered up to $1,000, with nothing to pay first. The one condition is the calendar: from November 1 to April 1 the boat must be out of the water.',
      keywords: ['hit a rock', 'rock', 'rocks', 'sunken log', 'log', 'hit a log', 'deadhead', 'prop', 'propeller', 'bent prop', 'ran aground', 'shallow', 'sandbar', 'hull damage', 'deductible'],
    },
    {
      id: 'boat-hail',
      policyId: 'boat',
      question: 'Hail damaged the boat',
      verdict: 'yes',
      answer: 'Yes. Hail and other storm damage to the boat is covered, and you pay the first $500.',
      youPay: '$500',
      detail: 'You have been through this once. Last year’s hail repair cost $2,340, so you paid the first $500 and we paid $1,840. A new claim would work the same way.',
      keywords: ['hail', 'hail damage', 'hailstorm', 'hail storm', 'hale', 'hail on boat', 'boat hail', 'hail claim', 'dented boat', 'boat cover torn', 'boat cover ripped', 'storm damage boat', 'wind damage boat', 'lightning hit the boat'],
    },
    {
      id: 'boat-motor-quits',
      policyId: 'boat',
      question: 'The motor quit in the middle of the lake',
      verdict: 'depends',
      answer: 'It depends. The tow back to shore is covered up to $1,000 with nothing to pay first, but repairing a motor that simply broke down is not covered.',
      youPay: 'Nothing for the tow. All of the repair',
      detail: 'A breakdown from wear or age is upkeep, and that is yours. If the motor stopped because you hit something, that is different, and the damage is covered after the first $500. Either way, get towed in first and sort out the rest on shore.',
      keywords: ['motor quit', 'motor died', 'motor wont start', 'motor trouble', 'engine quit', 'outboard quit', 'stalled', 'stranded on lake', 'dead in the water', 'tow', 'towed in', 'tow on the water', 'boat broke down', 'breakdown'],
    },
    {
      id: 'boat-sank-summer',
      policyId: 'boat',
      question: 'The boat sank at the dock in a July storm',
      verdict: 'yes',
      answer: 'Yes. A boat that sinks between April 1 and November 1 is covered, and so is raising it and cleaning up spilled fuel.',
      youPay: '$500, or nothing if it is a total loss',
      detail: 'If it can be repaired, you pay the first $500. If it cannot, we pay the full agreed $14,500. In the water outside those dates, it is not covered.',
      keywords: ['boat sank', 'sank', 'sunk', 'sinking', 'boat sink', 'sank at dock', 'storm sank boat', 'swamped', 'took on water', 'boat full of water', 'capsized', 'underwater', 'raise the boat', 'salvage', 'fuel spill'],
    },
    {
      id: 'boat-sank-layup',
      policyId: 'boat',
      question: 'The boat sank at the dock in November',
      verdict: 'no',
      answer: 'No. From November 1 to April 1 the boat must be out of the water, and damage while it is in the water in those months is not covered.',
      youPay: 'All of it',
      detail: 'That includes the cost of raising it and cleaning up fuel. The only fix is the calendar, so have the boat out and stored before November 1. In storage it is still covered for fire, theft, a falling tree and a collapsed roof.',
      keywords: ['boat sank', 'sank', 'sank in november', 'sank in winter', 'sank at dock', 'sank after november 1', 'left in the water', 'still in the water', 'november', 'december', 'frozen in the lake', 'boat in ice'],
    },
    {
      id: 'boat-layup-season',
      policyId: 'boat',
      question: 'Am I covered if I use the boat after November 1?',
      verdict: 'no',
      answer: 'No. From November 1 to April 1 the boat must be out of the water, and damage to it while it is in the water is not covered.',
      youPay: 'All of it',
      detail: 'It does not matter how mild the fall is. If you want to fish later in the year, call us before November 1 and ask what can be done. Out of the water, the boat stays covered for fire, theft, a falling tree and a collapsed roof.',
      keywords: ['lay up', 'layup', 'leave the boat in', 'thanksgiving', 'november 1', 'april 1', 'late season', 'fall fishing', 'off season', 'boat season', 'winter', 'out of the water', 'when to take the boat out', 'spring launch'],
    },
    {
      id: 'boat-engine-block-cracked',
      policyId: 'boat',
      question: 'The engine block cracked over the winter',
      verdict: 'no',
      answer: 'No. Ice and freezing damage is not covered, and that includes a motor that cracked because it was not winterized.',
      youPay: 'All of it',
      detail: 'Water left inside the motor freezes, expands and cracks the metal. Insurance treats that as upkeep that was missed. Have the motor drained and winterized every fall, before the first hard frost.',
      keywords: ['frozen engine', 'engine froze', 'frozen motor', 'motor froze', 'froze', 'frozen', 'freeze damage', 'ice damage', 'cracked block', 'cracked engine', 'engine block', 'winterize', 'winterized', 'winterizing', 'antifreeze'],
    },
    {
      id: 'boat-motor-stolen',
      policyId: 'boat',
      question: 'The motor was stolen',
      verdict: 'yes',
      answer: 'Yes. A stolen motor is covered, and you pay the first $500.',
      youPay: '$500',
      detail: 'That is true at the dock, on the trailer and in winter storage. Call the police first and ask for a report number. It helps to keep the serial number of the motor written down at home.',
      keywords: ['motor stolen', 'stolen motor', 'outboard stolen', 'engine stolen', 'mercury stolen', 'stole my motor', 'motor theft', 'stolen', 'theft', 'thief', 'motor gone', 'motor missing', 'motor taken'],
    },
    {
      id: 'boat-and-trailer-stolen',
      policyId: 'boat',
      question: 'The boat and trailer were stolen from the driveway',
      verdict: 'yes',
      answer: 'Yes. If the boat, motor and trailer are stolen and not found, we pay the full agreed $14,500.',
      youPay: 'Nothing if it is not found. $500 if it comes back damaged',
      detail: 'Nothing is taken off for age. Theft is covered all year, including in storage from November 1 to April 1. Fishing gear that was aboard is separate, covered up to $2,500 after you pay the first $500.',
      keywords: ['boat stolen', 'stolen boat', 'trailer stolen', 'stolen trailer', 'boat and trailer stolen', 'stole my boat', 'boat theft', 'stolen from driveway', 'stolen from storage', 'boat gone', 'boat missing', 'boat taken'],
    },
    {
      id: 'boat-gear-stolen',
      policyId: 'boat',
      question: 'My rods and tackle were stolen from the boat',
      verdict: 'yes',
      answer: 'Yes. Fishing gear and personal things aboard are covered up to $2,500, and you pay the first $500.',
      youPay: '$500',
      detail: 'The $2,500 is for everything together, not for each item. If your rods, reels and tackle are worth more than that, the rest is not covered. A list with photos, kept at home, makes a claim much quicker.',
      keywords: ['rods stolen', 'tackle stolen', 'gear stolen', 'fishing gear', 'fishing rods', 'fishing equipment', 'rods', 'reels', 'tackle', 'tackle box', 'life jackets', 'cooler', 'personal things', 'stuff in boat'],
    },
    {
      id: 'boat-mice',
      policyId: 'boat',
      question: 'Mice chewed the seats in storage',
      verdict: 'no',
      answer: 'No. Damage from mice and other animals in storage is not covered.',
      youPay: 'All of it',
      detail: 'That goes for chewed seats, wiring and covers, and none of your policies pays for it. Before the boat is put away, take the cushions and life jackets indoors and leave nothing they can nest in.',
      keywords: ['mice', 'mouse', 'mouse damage', 'chewed seats', 'chewed wiring', 'chewed', 'rodents', 'squirrels', 'chipmunks', 'raccoon', 'muskrat', 'critters', 'animals in boat', 'nest', 'upholstery'],
    },
    {
      id: 'boat-storage-roof-collapse',
      policyId: 'boat',
      question: 'The storage shed roof collapsed on the boat',
      verdict: 'yes',
      answer: 'Yes. In storage the boat is covered if the roof collapses on it, and you pay the first $500.',
      youPay: '$500, or nothing if it is a total loss',
      detail: 'From November 1 to April 1 the stored boat is covered for fire, theft, a falling tree and a collapsed roof. If it cannot be repaired, we pay the full agreed $14,500. If the building is your own shed, tell us, because the building comes under your home policy.',
      keywords: ['roof collapsed on boat', 'roof fell on boat', 'shed collapsed on boat', 'roof caved in on boat', 'boat crushed', 'snow load', 'storage', 'in storage', 'winter storage', 'boat in storage', 'storage building', 'stored boat', 'barn', 'pole barn', 'tree fell on boat'],
    },
    {
      id: 'boat-friend-drives',
      policyId: 'boat',
      question: 'A friend was driving my boat',
      verdict: 'yes',
      answer: 'Yes. A friend who drives the boat with your permission is covered the same as you.',
      youPay: '$500 for damage to the boat',
      detail: 'If they hurt someone or hit a dock, that is covered up to $300,000. Money changes the answer. If you rent the boat out, or anyone pays to ride, it is not covered.',
      keywords: ['friend driving boat', 'friend drove the boat', 'friend crashed boat', 'someone else driving boat', 'let him drive the boat', 'son driving boat', 'grandson driving boat', 'borrowed my boat', 'borrow boat', 'lent my boat', 'lend boat', 'neighbor used my boat'],
    },
    {
      id: 'boat-tubing-injury',
      policyId: 'boat',
      question: 'My grandchild was hurt while tubing',
      verdict: 'yes',
      answer: 'Yes. Medical bills for people hurt on your boat, or on a tube behind it, are covered up to $5,000 each.',
      youPay: 'Nothing',
      detail: 'Have them seen by a doctor first, then call us at (218) 555-0142. If someone else’s child is badly hurt and the family makes a claim against you, you are covered up to $300,000.',
      keywords: ['tubing', 'tube', 'water skiing', 'water ski', 'wakeboard', 'grandchild hurt', 'kid hurt', 'passenger hurt on boat', 'hurt on boat', 'injured on boat', 'fell overboard', 'passenger fell', 'swimming', 'propeller injury', 'medical bills'],
    },
    {
      id: 'boat-hit-dock',
      policyId: 'boat',
      question: 'I hit someone’s dock',
      verdict: 'yes',
      answer: 'Yes. Damage you do to someone else’s dock or boat is covered up to $300,000.',
      youPay: '$500 for your own boat',
      detail: 'Repairs to your own boat are covered too, after you pay the first $500. Leave your name and number with the owner, take photos and call us at (218) 555-0142.',
      keywords: ['hit a dock', 'hit someones dock', 'crashed into dock', 'hit another boat', 'ran into a boat', 'bumped a boat', 'boat collision', 'boat accident', 'damaged their boat', 'hit a swimmer', 'hurt someone with boat', 'marina'],
    },
    {
      id: 'boat-uninsured-boater',
      policyId: 'boat',
      question: 'Another boat hit us and the driver has no insurance',
      verdict: 'yes',
      answer: 'Yes. If a boater with no insurance hurts you, your own policy pays up to $100,000.',
      youPay: '$500 for damage to your boat',
      detail: 'Medical bills for anyone aboard are covered as well, up to $5,000 each. Damage to your boat is covered after you pay the first $500. Write down the other boat’s registration number if you can, and report it to the sheriff.',
      keywords: ['no insurance', 'uninsured boater', 'uninsured boat', 'boater no insurance', 'boater had no insurance', 'another boat hit me', 'another boat hit us', 'other boat hit us', 'other boat', 'boat ran into us', 'pontoon hit us', 'hit and run boat'],
    },
    {
      id: 'boat-trailer-accident',
      policyId: 'boat',
      question: 'The trailer was in an accident on the road',
      verdict: 'yes',
      answer: 'Yes. Damage to the boat and trailer on the road is covered by this policy, and you pay the first $500.',
      youPay: '$500',
      detail: 'If you hurt someone or damage their car while towing, that part comes under your car policy. Damage to the Outback is a car claim too, with its own $500 for you to pay first. One call to (218) 555-0142 starts all of it.',
      keywords: ['trailer', 'trailer accident', 'trailer damage', 'boat trailer', 'towing the boat', 'trailering', 'trailer on the road', 'trailer on the highway', 'trailer tire', 'trailer came loose', 'boat fell off trailer', 'trailer hit', 'launch ramp', 'boat ramp'],
    },
    {
      id: 'boat-other-lakes',
      policyId: 'boat',
      question: 'Can I take the boat to a lake up north or to Canada?',
      verdict: 'yes',
      answer: 'Yes. The boat is covered on Tamarack Lake and on other lakes and rivers in the United States and Canada.',
      youPay: '$500 on damage, the same as at home',
      detail: 'The dates do not change, so from November 1 to April 1 it must be out of the water wherever you are. Take the policy number, B-0312761, with you when you cross the border.',
      keywords: ['canada', 'ontario', 'up north', 'another lake', 'other lakes', 'different lake', 'lake of the woods', 'boundary waters', 'river', 'out of state', 'wisconsin', 'boat trip', 'travel with boat', 'where can i take the boat'],
    },
    {
      id: 'boat-fire-total-loss',
      policyId: 'boat',
      question: 'The boat was destroyed in a fire',
      verdict: 'yes',
      answer: 'Yes. If the boat is a total loss, we pay the full agreed $14,500, with nothing taken off for age.',
      youPay: 'Nothing',
      detail: 'That amount covers the boat, the Mercury motor and the trailer together. Fire is covered all year, including in winter storage. Fishing gear that burned is separate, covered up to $2,500 after you pay the first $500.',
      keywords: ['fire', 'boat fire', 'boat burned', 'burned', 'burnt', 'explosion', 'total loss', 'boat totaled', 'destroyed', 'written off', 'agreed value', 'boat worth', 'what is my boat worth', '14500'],
    },
    {
      id: 'boat-renting-out',
      policyId: 'boat',
      question: 'Can I rent my boat out?',
      verdict: 'no',
      answer: 'No. Renting the boat out, or carrying passengers who pay, is not covered.',
      youPay: 'All of it',
      detail: 'While the boat is rented, or anyone has paid to be aboard, this policy does not apply. Call us before you do it, so we can tell you what you would need. Racing is not covered either.',
      keywords: ['rent out boat', 'rent my boat', 'renting', 'rent', 'boat rental', 'hire out', 'charter', 'guide', 'fishing guide', 'taking people out for money', 'tours', 'racing', 'race', 'regatta'],
    },
  ],
};

export const COVERAGE: Record<PolicyId, PolicyCoverage> = { home: HOME, auto: AUTO, boat: BOAT };

/** Things worth asking before you need to, the most useful first. Each is a scenario id. */
export const SUGGESTED: string[] = [
  'auto-deer',
  'auto-swerve-deer',
  'home-lake-flood',
  'home-tree-on-house',
  'boat-layup-season',
  'home-dock-ice',
  'boat-motor-quits',
  'home-burst-pipe',
];

/* ------------------------------------------------------------------ */
/* Offline search                                                      */
/* ------------------------------------------------------------------ */

/** The query holds a whole keyword or keyword phrase. */
const W_KEYWORD = 10;
/** Extra for each further word of the longest keyword phrase the query holds. */
const W_PHRASE = 5;
/** The word is only part of a longer keyword phrase. */
const W_PARTIAL = 3;
const W_QUESTION = 2;
const W_ANSWER = 1;
/** A word still being typed, or misspelled. */
const W_GUESS = 0.6;
/** A word with its ending still being typed ("leaki", "towin"). */
const W_NEARLY = 0.8;
/** Words that say little about what happened unless they are part of a whole keyword: "car", "boat", "hit", "out". */
const W_VAGUE = 0.5;
const VAGUE = new Set(['car', 'boat', 'hous', 'home', 'damag', 'driver', 'hit', 'ran', 'back', 'out', 'off', 'over', 'down']);
/** Answers this much weaker than the best one are left out. */
const FLOOR = 0.3;
/** A lone weak match is not an answer. Better to say we have none, and offer a person. */
const MIN_SCORE = 5;

/** Words that say nothing about what happened. */
const FILLER_LIST = (
  'a an the i im ive id me my mine myself we our us you your yours it its he she they them their his her him ' +
  'is am are was were be been being do does did doing done has have had having got get gets getting ' +
  'will would can could should shall may might must go goes going went ' +
  'and or but if so then than that this these those there here ' +
  'of to in on at by for from with into onto about as up ' +
  'what when where who whom why how which ' +
  'not dont didnt doesnt isnt wasnt arent cant couldnt ' +
  'someone somebody something anything anyone ' +
  'cover coverage policy insure insured insur pay paid cost much many bill claim file ' +
  'just really very also too please again ever happen'
).split(' ');
const STOPWORDS = new Set(FILLER_LIST);

/** Past tenses, other spellings and common slips the simple rules below can't reach. */
const IRREGULAR = new Map<string, string>(
  Object.entries({
    fell: 'fall',
    fallen: 'fall',
    stole: 'steal',
    stolen: 'steal',
    theft: 'steal',
    thief: 'steal',
    thieves: 'steal',
    // not 'sink': that is the one in the kitchen
    sank: 'sank',
    sunk: 'sank',
    sunken: 'sank',
    sinking: 'sank',
    broke: 'break',
    broken: 'break',
    froze: 'freeze',
    frozen: 'freeze',
    drove: 'drive',
    driven: 'drive',
    bit: 'bite',
    bitten: 'bite',
    burnt: 'burn',
    mice: 'mouse',
    lent: 'lend',
    children: 'child',
    grandson: 'grandchild',
    granddaughter: 'grandchild',
    grandkid: 'grandchild',
    grandkids: 'grandchild',
    grandchildren: 'grandchild',
    neighbour: 'neighbor',
    jewellery: 'jewelry',
    tyre: 'tire',
    keyed: 'vandalism',
    vandalized: 'vandalism',
    vandalised: 'vandalism',
    vandals: 'vandalism',
    dear: 'deer',
    dere: 'deer',
    leek: 'leak',
    hale: 'hail',
    cieling: 'ceiling',
  }),
);

/** Light stemming: plural s, -ing, -ed, a final e, a doubled last letter. "slipped" and "slips" both become "slip". */
function stem(word: string): string {
  let w = IRREGULAR.get(word) ?? word;
  if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing') && /[aeiouy]/.test(w.slice(0, -3))) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.length > 3 && w[w.length - 1] === w[w.length - 2] && !/[aeiou]/.test(w[w.length - 1])) w = w.slice(0, -1);
  return w;
}

interface Word {
  raw: string;
  stem: string;
}

/**
 * Phrases whose meaning sits in the small words that are about to be dropped.
 * Each gets a made-up word added, so the difference survives.
 */
const JOINED: [RegExp, string][] = [
  // "broke in" is a burglary. "broke" is not.
  [/\bbr(?:eak|eaks|eaking|oke|oken) in(?:to)?\b/g, 'breakin'],
  // "stolen from my car" is not "my car was stolen"
  [/\b(?:from|out of)(?: inside)?(?: my| the| our| a)? (car|truck|vehicle|subaru|outback)\b/g, 'fromcar $1'],
  // "not my fault" is not "my fault"
  [/\b(?:not|wasnt|isnt) (?:my|our) fault\b/g, 'notmyfault'],
  // "a car hit me" is not "I hit a car". Only when a driver did it: a house "hit by lightning" is something else.
  [/\b(hit|struck) by (?:a |an |another |the |some )?(?=car|truck|driver|vehicle|van|suv|semi|bus|plow|boat|boater|pontoon|someone|somebody|drunk)/g, '$1 hitme '],
  [/\b(?:i|we|my car|my truck|my subaru|my outback) (?:was|were|got|have been) (hit|struck)\b/g, '$1 hitme'],
  [/\b(?:was|were|got|been) (rear ended|sideswiped)\b/g, '$1 hitme'],
  [/\b(hit|struck|rear ended|sideswiped|ran into|backed into|crashed into) (?:me|us)\b/g, '$1 hitme'],
  [/\bhit (?:my|our) (?=car|parked|truck|vehicle|subaru|outback|bumper|fender)/g, 'hit hitme '],
];

/** Lowercase, drop punctuation and filler words, stem what is left. */
function words(text: string): Word[] {
  let cleaned = text
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, '')
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  for (const [pattern, replacement] of JOINED) cleaned = cleaned.replace(pattern, replacement);
  const out: Word[] = [];
  for (const raw of cleaned.split(' ')) {
    if (raw.length < 2 || STOPWORDS.has(raw)) continue;
    const s = stem(raw);
    if (STOPWORDS.has(s) || out.some((x) => x.stem === s)) continue;
    out.push({ raw, stem: s });
  }
  return out;
}

function stems(text: string): string[] {
  return words(text).map((x) => x.stem);
}

interface Entry {
  scenario: Scenario;
  /** position in the full list: home, car, boat, each most common first */
  order: number;
  phrases: string[][];
  keywordWords: Set<string>;
  question: Set<string>;
  answer: Set<string>;
}

let index: { entries: Entry[]; vocabulary: string[]; known: Set<string> } | undefined;

function getIndex() {
  if (index) return index;
  const entries: Entry[] = [];
  const known = new Set<string>();
  const policies: PolicyId[] = ['home', 'auto', 'boat'];
  for (const policyId of policies) {
    for (const scenario of COVERAGE[policyId].scenarios) {
      const phrases = scenario.keywords.map(stems).filter((p) => p.length > 0);
      const entry: Entry = {
        scenario,
        order: entries.length,
        phrases,
        keywordWords: new Set(phrases.flat()),
        question: new Set(stems(scenario.question)),
        answer: new Set(stems(scenario.answer)),
      };
      for (const set of [entry.keywordWords, entry.question, entry.answer]) set.forEach((w) => known.add(w));
      entries.push(entry);
    }
  }
  index = { entries, vocabulary: Array.from(known), known };
  return index;
}

/** One letter added, dropped, changed, or two swapped. */
function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  if (a.length === b.length) {
    if (restA.slice(1) === restB.slice(1)) return true;
    return restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
  }
  return a.length > b.length ? restA.slice(1) === restB : restA === restB.slice(1);
}

const ENDINGS = ['ing', 'ed', 'es', 'er'];

/**
 * The known words one typed word could mean, each with how sure we are (1 = it is that word).
 * A word we know is taken as it is. Otherwise we try, in turn: the start of a known word
 * ("windsh"), a known word with its ending half typed ("leaki"), and a one-letter slip ("basment").
 */
function meanings(word: Word, isLast: boolean, vocabulary: string[], known: Set<string>): Map<string, number> {
  const found = new Map<string, number>();
  if (known.has(word.stem)) {
    found.set(word.stem, 1);
    return found;
  }
  if (word.raw.length >= 3 || isLast) {
    for (const v of vocabulary) if (v.startsWith(word.raw) || (word.stem.length >= 3 && v.startsWith(word.stem))) found.set(v, W_GUESS);
    if (found.size) return found;
  }
  for (const v of vocabulary) {
    if (v.length < 3 || !word.raw.startsWith(v)) continue;
    const rest = word.raw.slice(v.length);
    if (rest.length <= 2 && ENDINGS.some((e) => e.startsWith(rest))) found.set(v, W_NEARLY);
  }
  if (found.size) return found;
  if (word.stem.length >= 5) {
    for (const v of vocabulary) if (v[0] === word.stem[0] && oneEditApart(word.stem, v)) found.set(v, W_GUESS);
  }
  return found;
}

function scoreEntry(entry: Entry, terms: Map<string, number>[]): { score: number; sure: boolean } {
  const present = new Set<string>();
  for (const term of terms) term.forEach((_, w) => present.add(w));

  // Words of every keyword phrase that is wholly in the query.
  const whole = new Set<string>();
  let longest = 0;
  for (const phrase of entry.phrases) {
    if (!phrase.every((w) => present.has(w))) continue;
    for (const w of phrase) whole.add(w);
    if (phrase.length > longest) longest = phrase.length;
  }

  let score = 0;
  for (const term of terms) {
    let best = 0;
    term.forEach((sure, w) => {
      let s = (entry.question.has(w) ? W_QUESTION : 0) + (entry.answer.has(w) ? W_ANSWER : 0);
      if (whole.has(w)) s += W_KEYWORD;
      else {
        if (entry.keywordWords.has(w)) s += W_PARTIAL;
        if (VAGUE.has(w)) s *= W_VAGUE;
      }
      if (s * sure > best) best = s * sure;
    });
    score += best;
  }
  if (longest > 1) score += W_PHRASE * (longest - 1);
  return { score, sure: longest > 0 };
}

/**
 * Offline search over every scenario. Lowercases, strips punctuation, stems lightly
 * (plural s, -ing, -ed) and matches the words against each scenario's keywords
 * (highest weight), question and answer. A whole keyword phrase found in the query
 * counts more than its words on their own. A word still being typed, or one letter
 * off, counts for a little less, so results hold steady while someone types.
 *
 * Returns the best first, at most `limit` (default 5), all with score > 0. Weak
 * matches are left out: a lone passing word, or anything far behind the best answer.
 * No answer is better than a wrong one. Ties go to the more common scenario.
 * An empty query, or one of only filler words, returns [].
 */
export function askCoverage(query: string, opts?: { policyId?: PolicyId; limit?: number }): AskResult[] {
  const limit = Math.floor(opts?.limit ?? 5);
  if (!(limit > 0)) return [];
  const typed = words(query);
  if (!typed.length) return [];

  const { entries, vocabulary, known } = getIndex();
  const terms: Map<string, number>[] = [];
  let unknown = 0;
  typed.forEach((w, i) => {
    const isLast = i === typed.length - 1;
    // While typing, "th" and "wh" are on their way to "the" and "when", not to "thawed" and "whiplash".
    if (isLast && !known.has(w.stem) && w.raw.length <= 3 && FILLER_LIST.some((f) => f.startsWith(w.raw))) return;
    const m = meanings(w, isLast, vocabulary, known);
    if (m.size) terms.push(m);
    else unknown++;
  });
  if (!terms.length) return [];

  // With a word we don't know in the query ("furnace died"), a scenario that only shares
  // a passing word with it ("car died") would be a guess. Then a whole keyword must match.
  const allKnown = unknown === 0;
  const scored: { entry: Entry; score: number }[] = [];
  for (const entry of entries) {
    if (opts?.policyId && entry.scenario.policyId !== opts.policyId) continue;
    const { score, sure } = scoreEntry(entry, terms);
    if (score >= MIN_SCORE && (sure || allKnown)) scored.push({ entry, score });
  }
  if (!scored.length) return [];

  scored.sort((a, b) => b.score - a.score || a.entry.order - b.entry.order);
  const floor = scored[0].score * FLOOR;
  return scored
    .filter((r) => r.score >= floor)
    .slice(0, limit)
    .map((r) => ({ scenario: r.entry.scenario, score: Math.round(r.score * 10) / 10 }));
}
