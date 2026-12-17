// The door of the court. Two jobs:
//  1. turn whatever somebody typed into a pompous formal charge (the first joke), and
//  2. refuse anything that is about who a person IS rather than what they DID.
import { CAT_KEYWORDS, CRIMES, GENERIC } from '@/content/crimes';
import type { CrimeCat, CrimePreset } from '@/content/types';

export { isUnkind, isUnkindName } from './kind';

export interface Charge {
  crimeId?: string;
  cat: CrimeCat;
  thing: string;
  charge: string;
  statute: string;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function chargeFromPreset(p: CrimePreset): Charge {
  return { crimeId: p.id, cat: p.cat, thing: p.thing, charge: p.charge, statute: p.statute };
}

// how many presets share each keyword: "ate my" fits five snack crimes, "fries" fits one
const KEYWORD_COUNT: Record<string, number> = {};
for (const p of CRIMES) for (const k of new Set(p.keywords.map((x) => x.toLowerCase().trim()))) KEYWORD_COUNT[k] = (KEYWORD_COUNT[k] ?? 0) + 1;

// a little extra help filing a free-typed crime under the right division
const EXTRA_CAT: Record<CrimeCat, string[]> = {
  food: ['ate', 'eaten', 'eating', 'drank', 'drink', 'snack', 'chip', 'dip', 'hot dog', 'pizza', 'cake', 'chocolate', 'biscuit', 'cookie', 'leftover', 'lunch', 'dinner', 'breakfast', 'sandwich', 'burger', 'crisps', 'dessert', 'coffee', 'tea'],
  late: ['late', 'waiting', 'waited', 'on time', 'overslept', 'slow', 'minutes', 'hour'],
  borrowed: ['borrow', 'lent', 'lend', 'pay me back', 'paid me back', 'owes', 'returned', 'give back', 'gave back', 'has had my', 'has my', 'still has', 'never gave', 'kept my', 'took my', 'my car', 'my bike', 'my book', 'my pen', 'my jacket', 'my umbrella', 'my drill'],
  texting: ['text', 'reply', 'replied', 'message', 'called', 'voice note', 'on read', 'emoji', 'group chat', 'phone'],
  spoilers: ['spoil', 'ending', 'finale', 'episode', 'twist', 'season', 'the score', 'plot'],
  home: ['toothbrush', 'drain', 'dishes', 'sink', 'milk', 'carton', 'fridge', 'bin', 'towel', 'bathroom', 'laundry', 'washing', 'hoover', 'vacuum', 'flat', 'my room', 'thermostat', 'heating', 'toilet', 'shower', 'mug', 'kettle', 'trash', 'rubbish', 'socks', 'couch', 'sofa', 'remote', 'oven', 'crumbs', 'my bed', 'duvet', 'pillow', 'hoover', 'parked', 'my spot', 'doormat', 'keys'],
  vibes: ['song', 'music', 'aux', 'sang', 'singing', 'loud', 'snore', 'hum', 'shotgun', 'film', 'movie', 'joke', 'karaoke', 'playlist', 'volume'],
  promises: ['promise', 'cancel', 'bailed', 'flaked', 'forgot', 'plans', 'said they would', 'swore', 'never showed', 'no show', 'stood me up'],
};

/** Free-typed crime -> the closest thing on the statute book. */
export function chargeFromText(text: string): Charge {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const words = t.trim().split(' ').length;
  let best: CrimePreset | null = null;
  let bestScore = 0;
  let bestSure = false;
  for (const p of CRIMES) {
    let score = 0;
    let sure = false;
    const kws = [...new Set(p.keywords.map((x) => x.toLowerCase().trim()))];
    kws.forEach((k, i) => {
      if (!k || !t.includes(` ${k}`)) return;
      score += 1;
      // one of this crime's own signature phrases, in a short complaint: "left me on read", "overslept again"
      if (KEYWORD_COUNT[k] === 1 && i < 6 && words <= 5 && (k.includes(' ') || words <= 4)) sure = true;
    });
    // the thing itself is named: "has my charger", "used my mug"
    const noun = p.thing.replace(/["\u201c\u201d]/g, '').trim().split(' ').pop() ?? '';
    if (score >= 1 && words <= 5 && noun.length > 2 && t.includes(` ${noun} `)) sure = true;
    if (score >= 2) sure = true;
    if ((sure && !bestSure) || (sure === bestSure && score > bestScore)) {
      bestScore = score;
      best = p;
      bestSure = sure;
    }
  }
  // only borrow a ready-made charge (and its evidence) when the match is about THIS crime, not just the same kind of crime
  if (best && bestSure) return chargeFromPreset(best);
  const h = hash(t.trim());
  let cat: CrimeCat | null = null;
  let top = 0;
  for (const k of Object.keys(CAT_KEYWORDS) as CrimeCat[]) {
    const words = [...CAT_KEYWORDS[k], ...EXTRA_CAT[k]];
    const n = words.filter((w) => t.includes(` ${w.toLowerCase()}`)).length;
    if (n > top) {
      top = n;
      cat = k;
    }
  }
  if (!cat && best && bestScore >= 1) cat = best.cat;
  return {
    cat: cat ?? 'vibes',
    thing: GENERIC.things[h % GENERIC.things.length],
    charge: GENERIC.charges[(h >>> 3) % GENERIC.charges.length],
    statute: GENERIC.statutes[(h >>> 7) % GENERIC.statutes.length],
  };
}
