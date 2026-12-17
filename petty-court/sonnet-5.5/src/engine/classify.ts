import type { Category, ExhibitId } from '@/types';
import { hashStr } from './rng';

const KEYS: [Category, ExhibitId, RegExp][] = [
  ['food', 'pizza', /\b(pizza|slice|crust)\b/i],
  ['food', 'fries', /\b(fries|fry|chips|nuggets|burger|wings)\b/i],
  ['food', 'fish', /\b(fish|microwav\w*|reheat\w*|tuna|leftover\w*)\b/i],
  ['food', 'generic', /\b(ate|eat|eaten|eating|snack|food|lunch|dinner|breakfast|burrito|sandwich|cookie|cookies|drink|coffee|soda|last bite|bite|ice cream|candy|cake)\b/i],
  ['time', 'shower', /\b(late|minutes|on my way|waiting|waited|forever|early|show up|showed up|shower|5 min|five min)\b/i],
  ['borrow', 'charger', /\b(charger|cable|cord|adapter|battery|power bank)\b/i],
  ['borrow', 'hoodie', /\b(hoodie|jacket|sweater|shirt|coat|scarf|hat|borrowed|borrow)\b/i],
  ['borrow', 'tupperware', /\b(tupperware|container|dish|plate|bowl|returned|return|lent|keep|kept|still has|has had)\b/i],
  ['borrow', 'mug', /\b(mug|cup|glass|bottle|pen|book|umbrella)\b/i],
  ['chat', 'phone', /\b(text|texted|read|reply|replied|voice note|message|messages|ghost\w*|seen|left me|group chat|call|called|dm|emoji|story|stories|snap)\b/i],
  ['plans', 'receipt', /\b(plans|cancel\w*|hang out|hangout|party|rsvp|birthday|promised|we should|ditch\w*|flak\w*|invite)\b/i],
  ['space', 'parking', /\b(parking|parked|spot|park)\b/i],
  ['space', 'seat', /\b(seat|chair|sat|couch|sofa|recline\w*|armrest|room|space|bed|blanket|door)\b/i],
  ['noise', 'speaker', /\b(aux|speaker|loud|hum|hummed|humming|music|song|sing|singing|whistle\w*|noise|sound|volume|kazoo)\b/i],
  ['spoilers', 'remote', /\b(spoil\w*|ending|season|episode|finale|twist|movie|show|series|netflix|plot)\b/i],
  ['tech', 'phone', /\b(wifi|wi-fi|password|login|account|screen|app|update|notification|profile|streaming|bluetooth|laptop|computer|tv)\b/i],
  ['manners', 'generic', /\b(rude|thank|thanks|sorry|interrupt\w*|wave|waved|tip|tipped|manners|double.?dip\w*|chew\w*|reply all|cc'?d)\b/i],
];

export function classify(text: string): { category: Category; exhibit: ExhibitId } {
  for (const [category, exhibit, re] of KEYS) {
    if (re.test(text)) return { category, exhibit };
  }
  return { category: 'misc', exhibit: 'generic' };
}

const STOP = new Set(['my', 'the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'with', 'is', 'was', 'it', 'me', 'i', 'their', 'our', 'your', 'still', 'again', 'once', 'twice', 'then', 'that', 'this', 'from', 'by', 'up', 'out', 'they', 'did', 'has', 'had', 'have', 'not', 'no']);
const WORDS = ['Affair', 'Incident', 'Matter', 'Situation', 'Debacle', 'Caper', 'Scandal', 'Question'];

const BREAK = new Set(['and', 'from', 'in', 'at', 'for', 'with', 'on', 'when', 'while', 'since', 'but', 'then', 'to', 'by', 'because', 'after', 'before', 'during', 'without', 'again', 'once', 'twice', 'every', 'so', 'as', 'that', 'which', 'who']);

function thingFrom(text: string): string | null {
  const m = text.toLowerCase().match(/\b(?:my|our|the)\s+([a-z'’ -]{2,40})/);
  if (!m) return null;
  const words: string[] = [];
  for (const w of m[1].split(/\s+/)) {
    if (!w || BREAK.has(w)) break;
    words.push(w);
    if (words.length >= 3) break;
  }
  const last = words[words.length - 1];
  return last && last.length > 2 ? last : null;
}

export function lastNoun(text: string): string {
  const t = thingFrom(text);
  if (t) return t;
  const words = text
    .replace(/[^\w\s'-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()) && !BREAK.has(w.toLowerCase()) && w.length > 2);
  return words.length ? words[words.length - 1].toLowerCase() : 'thing';
}

/** "Used my good mug." -> "The Mug Affair" */
export function makeTitle(text: string): string {
  const noun = lastNoun(text);
  const cap = noun.charAt(0).toUpperCase() + noun.slice(1);
  return `The ${cap} ${WORDS[hashStr(text) % WORDS.length]}`;
}
