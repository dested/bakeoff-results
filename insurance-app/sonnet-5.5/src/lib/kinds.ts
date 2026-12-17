import type { ClaimKind, PolicyKind } from '../types';

export interface KindInfo {
  kind: ClaimKind;
  label: string; // what the person taps
  title: string; // what we call the claim
  icon: string;
  policy: PolicyKind;
  sub: string;
  needsWhere: boolean; // false = it's the house; we already know where
  asksOthers: boolean;
}

export const KINDS: KindInfo[] = [
  { kind: 'animal', label: 'Hit a deer or other animal', title: 'Hit an animal', icon: 'paw', policy: 'auto', sub: 'On the road, in the car', needsWhere: true, asksOthers: false },
  { kind: 'crash', label: 'Car accident', title: 'Car accident', icon: 'car-emergency', policy: 'auto', sub: 'Hit a car, pole or guardrail', needsWhere: true, asksOthers: true },
  { kind: 'home', label: 'Water, fire or damage at home', title: 'Damage at home', icon: 'home-flood', policy: 'home', sub: 'A leak, a fire, something broken', needsWhere: false, asksOthers: false },
  { kind: 'storm', label: 'Storm or fallen tree', title: 'Storm damage', icon: 'weather-lightning-rainy', policy: 'home', sub: 'Wind, hail, lightning, a tree', needsWhere: false, asksOthers: false },
  { kind: 'theft', label: 'Something was stolen', title: 'Theft', icon: 'lock-open-alert', policy: 'auto', sub: 'From your car, home or boat', needsWhere: true, asksOthers: false },
  { kind: 'boat', label: 'Boat or dock damage', title: 'Boat or dock damage', icon: 'sail-boat', policy: 'boat', sub: 'An accident, a storm, a motor', needsWhere: true, asksOthers: true },
  { kind: 'other', label: 'Something else', title: 'Something else', icon: 'dots-horizontal-circle-outline', policy: 'home', sub: 'Tell us in your own words', needsWhere: true, asksOthers: false },
];

export function kindInfo(k: ClaimKind | undefined): KindInfo {
  return KINDS.find((x) => x.kind === k) ?? KINDS[KINDS.length - 1];
}

export function inferKind(text: string): ClaimKind {
  const t = (text || '').toLowerCase();
  if (/(^|\W)(deer|animal|moose|elk|bear|hit a|wildlife)(\W|$)/.test(t)) return 'animal';
  if (/crash|collision|accident|rear-?end|fender|ran a|hit by|car /.test(t)) return 'crash';
  if (/stole|theft|break-?in|burgl|robbed/.test(t)) return 'theft';
  if (/storm|tree|hail|wind|lightning|tornado/.test(t)) return 'storm';
  if (/boat|dock|outboard|propeller|motor|lake|pontoon/.test(t)) return 'boat';
  if (/pipe|water|leak|flood|fire|smoke|ceiling|basement|roof|house|home/.test(t)) return 'home';
  return 'other';
}

import type { Scenario } from '../types';

/** Which kind of claim a scenario should start, so the right adjuster and the right deductible apply */
export function kindForScenario(s: Scenario): ClaimKind | undefined {
  const k = s.claimKind;
  if (!k) return undefined;
  if (s.policy === 'auto' && (k === 'storm' || k === 'home')) return 'other'; // hail, tree, flood on the car: the car adjuster
  if (s.policy === 'home' && (k === 'theft' || k === 'other' || k === 'crash' || k === 'animal')) return 'home';
  if (s.policy === 'boat' && k !== 'boat') return 'boat';
  return k;
}

/** The one line of "what your policy says" shown before sending, only when it truly matches what is being reported */
export function hintFor(kind: ClaimKind | undefined, scenarios: Scenario[], scenarioId?: string): { short: string; youPay: string } | undefined {
  if (scenarioId) {
    const s = scenarios.find((x) => x.id === scenarioId);
    if (s) return { short: s.short, youPay: s.youPay };
  }
  const pick = (id: string) => {
    const s = scenarios.find((x) => x.id === id);
    return s ? { short: s.short, youPay: s.youPay } : undefined;
  };
  switch (kind) {
    case 'animal':
      return pick('deer-hits-car');
    case 'theft':
      return pick('car-stolen');
    case 'storm':
      return pick('tree-on-garage');
    case 'crash':
      return { short: 'Collision covers your car after a crash, whoever is at fault.', youPay: '$500 for your car' };
    default:
      return undefined; // home, boat, other: it depends on what happened, so we say nothing we can't stand behind
  }
}
