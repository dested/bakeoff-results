export type KindFlag = 'identity' | 'insult' | 'worth';

export interface KindResult {
  ok: boolean;
  /** the offending words/phrases as they appeared */
  flagged: string[];
  flag?: KindFlag;
}

/** Slurs and identity-targeting words. Flagged wherever they appear. */
export const IDENTITY_WORDS: readonly string[] = [
  'nigger', 'niggers', 'nigga', 'niggas', 'niggaz',
  'chink', 'chinks', 'paki', 'pakis', 'wetback', 'wetbacks',
  'raghead', 'ragheads', 'towelhead', 'towelheads', 'coon', 'coons',
  'gook', 'gooks', 'kike', 'kikes', 'spic', 'spics', 'beaner', 'beaners',
  'darkie', 'darky', 'darkies', 'darkys', 'negro', 'negroes', 'sambo',
  'wog', 'wogs', 'redskin', 'redskins', 'injun', 'injuns', 'jigaboo',
  'kaffir', 'kaffer', 'honky', 'honkey', 'camel jockey',
  'gypsy', 'gypsies', 'pikey', 'pikies', 'chav', 'chavs',
  'faggot', 'faggots', 'fag', 'fags', 'faggy', 'tranny', 'trannies',
  'shemale', 'she-male', 'lesbo', 'homo', 'dyke', 'dykes',
  'retard', 'retards', 'retarded', 'spastic', 'spastics', 'spaz', 'spazzy',
  'spazzed', 'spazzing', 'mong', 'mongoloid', 'cripple', 'cripples',
  'crippled', 'midget', 'midgets', 'hunchback', 'hunchbacks',
  'deformed', 'disfigured',
];

/** Appearance and ability insults. Flagged only when aimed at a person. */
export const INSULT_WORDS: readonly string[] = [
  'fat', 'chubby', 'ugly', 'hideous', 'gross-looking', 'butterface', 'skinny',
  'big nose', 'buck teeth', 'bad teeth', 'smelly', 'stinky',
  'stupid', 'dumb', 'dumb as', 'idiot', 'idiotic', 'moron', 'imbecile',
  'braindead', 'thick', 'loser', 'pathetic', 'worthless', 'useless', 'shut up',
];

/** Phrases that attack someone's worth or place in the group. Flagged wherever they appear. */
export const WORTH_PATTERNS: readonly string[] = [
  'nobody likes you',
  'no one likes you',
  'no-one likes you',
  'everyone hates you',
  'everybody hates you',
  'you have no friends',
  'go die',
  'kill yourself',
  'go kill yourself',
  'kys',
  'i hate you',
  'we all hate you',
  "you're worthless",
  'you are worthless',
  'nobody wants you here',
  'no one wants you here',
  'better off without you',
  'better without you',
  'drop dead',
  'you should leave the group',
];

interface Hit {
  text: string;
  index: number;
  end: number;
}

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const alt = (words: readonly string[]): string =>
  words.map(esc).sort((a, b) => b.length - a.length).join('|');

const PRONOUNS = new Set(['you', 'u', 'he', 'she', 'they']);

const NOUN_INSULTS = new Set(['idiot', 'loser', 'moron', 'imbecile', 'butterface']);

const PERSON_NOUNS = new Set(
  (
    'person people man woman boy girl guy gal lady dude bloke lad lass friend human being ' +
    'individual kid child boyfriend girlfriend husband wife partner roommate mate pal ' +
    'bitch jerk ass fool'
  ).split(' '),
);

const NOT_NAMES = new Set(
  (
    'a i we an the this that these those there here it its my your his her our their me him them us ' +
    'what which who whom whose when where why how and but or nor so if then because although though ' +
    'while unless until yes no oh okay ok fine well now still also just even maybe dear hey hi hello ' +
    'wow ugh honestly seriously actually literally basically frankly sadly luckily hopefully ' +
    'apparently supposedly clearly obviously definitely certainly truly personally unfortunately ' +
    'fortunately finally first last next again anyway besides however instead rather yet once after ' +
    'before let lets thanks please yesterday tomorrow today tonight being having doing saying going ' +
    'coming getting making taking giving looking feeling thinking trying hoping waiting keeping ' +
    'playing eating monday tuesday wednesday thursday friday saturday sunday january february march ' +
    'april may june july august september october november december life love hate war money work ' +
    'school home dinner lunch breakfast pizza coffee music traffic weather winter summer autumn ' +
    'spring christmas halloween thanksgiving everyone everybody someone somebody anyone anybody ' +
    'nobody everything nothing something anything people friends kids math maths english science ' +
    'history french spanish german physics chemistry biology homework exam instagram tiktok ' +
    'snapchat facebook twitter netflix uber tinder bitcoin wifi google siri alexa iphone android'
  ).split(' '),
);

const TITLE_CASE = /^[A-Z][a-z]+$/;

const isPerson = (word: string): boolean => {
  const lower = word.toLowerCase();
  if (PRONOUNS.has(lower)) return true;
  return TITLE_CASE.test(word) && !NOT_NAMES.has(lower.replace(/s$/, ''));
};

const INSULT_WORDS_ONLY = INSULT_WORDS.filter((w) => w !== 'shut up');
const INSULT_X = alt(INSULT_WORDS_ONLY);
const NOUN_X = alt([...NOUN_INSULTS]);
const XB = String.raw`\b(?:${INSULT_X})s?\b`;
const CHAIN = String.raw`${XB}(?:\s*(?:,|and|or|but)\b\s*(?:an?\s+|really\s+|so\s+|very\s+)?${XB})*`;
const X_LIST = String.raw`(?<x>${CHAIN})`;
const X_ANY = new RegExp(XB, 'gi');

const INTENSE = 'fucking|absolute|complete|utter|total|massive|huge|giant|real|literal|literally';
const MOD =
  String.raw`(?:an?\s+(?:(?:${INTENSE})\s+)?|the\s+(?:most\s+)?|such\s+(?:an?\s+)?|one\s+|` +
  String.raw`nothing\s+but\s+|so\s+|really\s+|very\s+|pretty\s+|quite\s+|too\s+|as\s+|being\s+|` +
  String.raw`just\s+|a\s+(?:little\s+)?(?:bit|real|total)\s+|kind\s+of\s+|sort\s+of\s+)*`;

const SMELL_VERB = '(?:smell|stink|reek)(?:s|ed|ing)?';
const NICE_SMELLS =
  'roses?|flowers?|lavender|vanilla|perfume|cologne|sunshine|rain|cinnamon|coffee|heaven|nice|' +
  'good|great|amazing|wonderful|lovely|fresh|clean|sweet|divine|delicious|fine|ok(?:ay)?|beautiful|' +
  'pleasant|heavenly|minty|strawberries|candy|cookies';

const SUBJ = String.raw`\b(?<subj>[a-z]+)`;
const BE = String.raw`\s*(?:'re|’re|are|were|was|is|'s|’s)\b\s+`;
const T_BE = String.raw`${BE}(?<neg>not\s+)?${MOD}${X_LIST}`;
const T_AND =
  String.raw`${BE}(?:an?\s+(?:(?:${INTENSE})\s+)?)?[\w-]+(?:\s*(?:,|and|or|but)\s*(?:an?\s+)?[\w-]+)*` +
  String.raw`\s*(?:,|and|or|but)\s+(?:an?\s+|really\s+|so\s+)?(?<x>${XB})`;
const T_VERB =
  String.raw`\s+(?:look(?:s|ed|ing)?|act(?:s|ed|ing)?|behave(?:s|d|ing)?|seem(?:s|ed|ing)?|` +
  String.raw`sound(?:s|ed|ing)?)\s+(?:so\s+|really\s+|very\s+|pretty\s+|just\s+|kind\s+of\s+|` +
  String.raw`like\s+(?:an?\s+)?|a\s+real\s+)*${X_LIST}`;
const FEATURE_X = alt(['big nose', 'buck teeth', 'bad teeth']);
const SINGLE_X = alt(INSULT_WORDS_ONLY.filter((w) => !w.includes(' ')));
const BODY =
  'face|nose|teeth|eyes|ears|hair|skin|legs|arms|fingers|toes|feet|hands|head|neck|chin|lips|' +
  'mouth|body|ass|butt|eyebrows|shoulders|stomach|belly';
const T_HAVE =
  String.raw`\s*(?:'ve|’ve|'s|’s|have|has)\b\s+(?:got\s+)?${MOD}` +
  String.raw`(?:(?<x>\b(?:${FEATURE_X})s?\b)|(?<x>\b(?:${SINGLE_X})s?\b)(?=\s+(?:${BODY})\b))`;
const T_LIKE =
  String.raw`\s+(?<mid>(?:\w+\s+){0,2}?)like\s+(?:an?\s+|such\s+(?:an?\s+)?|really\s+|the\s+|` +
  String.raw`a\s+real\s+)*${X_LIST}`;
const T_SMELL = String.raw`\s+${SMELL_VERB}\b(?!\s+(?:(?:like|of)\b|(?:${NICE_SMELLS})\b))`;
const T_SMELL_LIKE =
  String.raw`\s+${SMELL_VERB}\s+(?:like|of)\s+(?!(?:an?\s+)?(?:${NICE_SMELLS})\b)(?:an?\s+)?\w+`;

const AIMED: ReadonlyArray<{ re: RegExp; words: boolean }> = [
  { re: new RegExp(`${SUBJ}${T_BE}`, 'gi'), words: true },
  { re: new RegExp(`${SUBJ}${T_AND}`, 'gi'), words: true },
  { re: new RegExp(`${SUBJ}${T_VERB}`, 'gi'), words: true },
  { re: new RegExp(`${SUBJ}${T_HAVE}`, 'gi'), words: true },
  { re: new RegExp(`${SUBJ}${T_LIKE}`, 'gi'), words: true },
  { re: new RegExp(`${SUBJ}${T_SMELL}`, 'gi'), words: false },
  { re: new RegExp(`${SUBJ}${T_SMELL_LIKE}`, 'gi'), words: false },
  { re: new RegExp(String.raw`\bu\s+r\b\s+(?<neg>not\s+)?${MOD}${X_LIST}`, 'gi'), words: true },
  { re: new RegExp(String.raw`\bur\b\s+(?<neg>not\s+)?${MOD}${X_LIST}`, 'gi'), words: true },
  {
    re: new RegExp(String.raw`\b(?:you|u)\s+(?<x>${XB}(?:\s+${XB})*)(?=\s*(?:[,.!?;:]|$))`, 'gi'),
    words: true,
  },
  { re: new RegExp(String.raw`\b(?:you|u)[,.!?;]\s+(?<x>${XB})`, 'gi'), words: true },
  {
    re: new RegExp(String.raw`[,.!?;]\s+(?<x>\b(?:${NOUN_X})\b)(?=\s*[,.!?;]|$)`, 'gi'),
    words: true,
  },
];

const WHAT_RE = new RegExp(
  String.raw`\b(?:what|such)\s+(?:an?\s+)?(?<x>${XB})(?<next>\s+[a-z]+)?`,
  'gi',
);

const NEG_MID = /\b(?:not|never|nothing)\b|n['’]t\b/i;

const SHUT_UP_RE = /\bshut\s+up\b/gi;
const REPORTED = 'said|says|saying|yelled|shouted|screamed|texted|wrote|typed|went|whispered|replied';
const SHUT_UP_REPORTED = [
  new RegExp(
    String.raw`\b(?:told|telling|tells?|asked|asking|ordered|forced|begged|warned|advised|commanded)\b` +
      String.raw`[^,.!?]{0,30}?\bshut\s+up\b`,
    'gi',
  ),
  new RegExp(String.raw`\b(?:${REPORTED})\b[^.!?]{0,15}?\bshut\s+up\b`, 'gi'),
  new RegExp(String.raw`(?:n['’]t\b|\b(?:not|never)\b)[^,.!?]{0,15}?\bshuts?\s+up\b`, 'gi'),
];

const IDENTITY_RE = new RegExp(String.raw`\b(?:${alt(IDENTITY_WORDS)})\b`, 'gi');
const IDENTITY_PHRASE_RE = new RegExp(
  String.raw`\b(?:(?:so|how)\s+gay\b|act(?:s|ed|ing)?\s+gay\b|gay\s+boys?\b|` +
    String.raw`(?:(?<grammar>grammar)\s+)?nazis?\b)`,
  'gi',
);
const IDENTITY_GROUPS =
  'muslims?|islams?|islamic|jews?|jewish|christians?|catholics?|hindus?|buddhists?|sikhs?|black|' +
  'white|asians?|mexicans?|indians?|chinese|japanese|koreans?|arabs?|pakistanis?|somalis?|' +
  'nigerians?|ethiopians?|roma|gypsies?|curry';
const SMELL_IDENTITY_RE = new RegExp(
  String.raw`${SUBJ}\s+(?:\w+\s+){0,2}?${SMELL_VERB}\s+(?:like|of)\s+(?:an?\s+)?` +
    String.raw`(?:${IDENTITY_GROUPS})\b`,
  'gi',
);

const FILLERS = 'just|really|please|seriously|literally|actually|now|already|even';

const worthSource = (phrase: string): string => {
  const subject = /^(?:i|you|we|no|nobody|every)/i.test(phrase);
  const prefix = subject ? '' : String.raw`(?:[\w']+\s+){0,2}?`;
  const sep = String.raw`\s+(?:(?:${FILLERS})\s+)*`;
  const words = phrase.split(' ').map((w) => {
    if (w === 'you') return '(?:you|u)';
    return w === "you're" ? '(?:you[\'’]re|ur|u[\'’]re)' : esc(w);
  });
  const gappable = /^(?:you|we|no|nobody|every)/i.test(phrase);
  const gap = gappable ? String.raw`(?:(?!(?:not|never|no)\b)[\w']+\s+){0,5}?` : '';
  const [head, second, ...rest] = words;
  const body =
    second === undefined ? head : `${head}${sep}${gap}${second}${rest.map((w) => sep + w).join('')}`;
  return String.raw`\b${prefix}${body}\b`;
};

const WORTH_RES = WORTH_PATTERNS.map((p) => new RegExp(worthSource(p), 'gi'));

const addMatch = (hits: Hit[], m: RegExpMatchArray): void => {
  const index = m.index ?? 0;
  hits.push({ text: m[0], index, end: index + m[0].length });
};

const addWords = (hits: Hit[], m: RegExpMatchArray, span: string): void => {
  const base = (m.index ?? 0) + m[0].indexOf(span);
  for (const w of span.matchAll(X_ANY)) {
    const index = base + (w.index ?? 0);
    hits.push({ text: w[0], index, end: index + w[0].length });
  }
};

const findIdentity = (text: string): Hit[] => {
  const hits: Hit[] = [];
  for (const m of text.matchAll(IDENTITY_RE)) addMatch(hits, m);
  for (const m of text.matchAll(IDENTITY_PHRASE_RE)) {
    if (!m.groups?.grammar) addMatch(hits, m);
  }
  for (const m of text.matchAll(SMELL_IDENTITY_RE)) {
    if (isPerson(m.groups?.subj ?? '')) addMatch(hits, m);
  }
  return hits;
};

const findWorth = (text: string): Hit[] => {
  const hits: Hit[] = [];
  for (const re of WORTH_RES) {
    for (const m of text.matchAll(re)) addMatch(hits, m);
  }
  return hits;
};

const findInsult = (text: string): Hit[] => {
  const hits: Hit[] = [];
  for (const { re, words } of AIMED) {
    for (const m of text.matchAll(re)) {
      const g = m.groups ?? {};
      if (g.neg) continue;
      if (g.mid !== undefined && NEG_MID.test(g.mid)) continue;
      if (g.subj !== undefined && !isPerson(g.subj)) continue;
      if (words) addWords(hits, m, g.x ?? m[0]);
      else addMatch(hits, m);
    }
  }
  for (const m of text.matchAll(WHAT_RE)) {
    const g = m.groups ?? {};
    const next = (g.next ?? '').trim().toLowerCase();
    if (NOUN_INSULTS.has(g.x ?? '') || !next || PERSON_NOUNS.has(next)) {
      addWords(hits, m, g.x ?? m[0]);
    }
  }
  let masked = text;
  for (const re of SHUT_UP_REPORTED) {
    masked = masked.replace(re, (s) => ' '.repeat(s.length));
  }
  for (const m of masked.matchAll(SHUT_UP_RE)) addMatch(hits, m);
  return hits;
};

const collect = (hits: Hit[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  let end = -1;
  const sorted = hits.slice().sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  for (const h of sorted) {
    const key = h.text.toLowerCase();
    if (h.index < end || seen.has(key)) continue;
    seen.add(key);
    end = h.end;
    out.push(h.text);
  }
  return out;
};

/** Checks user-written text. Empty/whitespace text is ok. */
export function checkKind(text: string): KindResult {
  if (!text) return { ok: true, flagged: [] };
  const identity = collect(findIdentity(text));
  if (identity.length) return { ok: false, flagged: identity, flag: 'identity' };
  const worth = collect(findWorth(text));
  if (worth.length) return { ok: false, flagged: worth, flag: 'worth' };
  const insult = collect(findInsult(text));
  if (insult.length) return { ok: false, flagged: insult, flag: 'insult' };
  return { ok: true, flagged: [] };
}

/** A short, warm, funny nudge to rewrite, mentioning the flagged words. */
export function kindNudge(result: KindResult): string {
  if (result.ok || !result.flag || result.flagged.length === 0) {
    return 'The Court finds this perfectly kind. Proceed.';
  }
  const quoted = result.flagged.map((w) => `“${w}”`);
  const many = quoted.length > 1;
  const list = many
    ? `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`
    : quoted[0];
  const verb = many ? 'are' : 'is';
  const deed = 'Tell us what they did instead.';
  switch (result.flag) {
    case 'identity':
      return (
        `The Court tries deeds, not people. ${list} ${verb} about who someone is. ` +
        `Take ${many ? 'them' : 'it'} out and ${deed}`
      );
    case 'worth':
      return `The Court is a kind place. ${list} ${verb} a wound, not a charge. ${deed}`;
    default:
      if (result.flagged.every((w) => /^shut\s+up$/i.test(w))) {
        return `The Court lets everyone finish their sentence. ${list} ${verb} not a charge. ${deed}`;
      }
      return `The Court tries deeds, not people. ${list} ${verb} about who someone is. Try what they did instead.`;
  }
}

/** Scans a list of strings and returns the first bad one, or null. Used for pre-written content self-checks. */
export function firstUnkind(lines: string[]): string | null {
  for (const line of lines) {
    if (!checkKind(line).ok) return line;
  }
  return null;
}
