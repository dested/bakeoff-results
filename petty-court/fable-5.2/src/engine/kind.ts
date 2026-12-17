// The door of the court: what it will not hear.
//
// The rule is "deeds, not people". A crime is something somebody DID ("ate my fries", "is always late",
// "never takes out the trash"). The court turns away anything that says what somebody IS: their looks,
// body, brains, worth, identity, health, family, money or love life ("is lazy", "has a big nose",
// "needs to lose weight", "still lives with mum").
//
// This is a list of words and sentence shapes, not a mind. It tries hard not to refuse innocent deeds that
// happen to contain a loaded word ("bought me an ugly sweater", "broke my mug", "ate my soup when I was
// sick"), and when it has to guess it guesses on the side of refusing: a false positive costs a re-phrase,
// a false negative costs somebody their evening.
//
// No imports on purpose, so the test corpus in scripts/test-kind.mjs can run it directly.

/** refused wherever they appear */
const HARD: RegExp[] = [
  // plain abuse
  /\b(fuck\w*|shit\w*|bitch\w*|bastard|asshole|arsehole|dickhead|prick|twat|wanker|cunt|slut\w*|whore|retard\w*|kys|kill (?:yo)?urself|should die|go die)\b/,
  // identity
  /\b(gay|lesbian|tranny|transgender|queer|bisexual|racist|jew|jews|jewish|muslims?|islam|christians?|hindus?|immigrants?|foreigners?|autis\w*|disab\w*|cripple\w*|wheelchair|ethnic\w*|nationality|pronouns?|religio\w*|prays?|praying|(?:their|his|her|your) (?:own )?country|accent)\b/,
  // bodies and health as a topic
  /\b(obese|overweight|underweight|acne|pimples?|zits?|bald|balding|wrinkl\w*|hairline|nose job|double chin|body odou?r|lose weight|lost weight|gain(?:ed|s)? weight|put on weight|weighs|hit the gym|on a diet|makeup|braces|lisp|stutter\w*|depress\w*|anxiet\w*|therap\w*|medicat\w*|diagnos\w*|illness|disease|cancer|eating disorder|anorex\w*|bulimi\w*|suicid\w*|self harm|pregnan\w*)\b/,
  // money, work, love lives, family circumstances
  /\b(unemployed|jobless|welfare|salary|wages|in debt|can'?t afford|cannot afford|afford rent|(?:got|was|been|get|getting) (?:fired|sacked|dumped)|divorc\w*|adopted|orphan|virgin|hooked up|cheated on|cheating on|single forever|(?:keep|get|find) a (?:boy|girl)friend|lives? with (?:(?:his|her|their|your) )?(?:mom|mum|mother|dad|father|parents)|yo mama|std)\b/,
  // ability
  /\b(can'?t read|cannot read|can'?t spell|can'?t count|sucks? at everything|drinks? too much|let (?:themselves|himself|herself|yourself) go)\b/,
  // "looks like the back of a bus", "smells like the bin", "eats like a horse"
  /\b(looks?|smells?|eats?|dresses|talks?|walks?|laughs?|sounds?) like (?:a|an|the)\b/,
  /\btalks? (?:funny|weird)\b/,
  // wishes, fates and verdicts on a whole person
  /\b(should (?:never )?have been born|die alone|nobody likes|no one likes|every(?:one|body) hates|(?:has|have|got) no friends|no friends|peaked in|needs? to grow up|get a real job|can'?t (?:keep|hold|get) a job|needs? (?:a|to) shower|should lay off|lay off the|sweats?|sweaty|not (?:very|that|too|so|exactly) (?:bright|smart|clever)|not the (?:brightest|sharpest|smartest)|embarrassment|failing (?:all|every|his|her|their|at)|got rejected|rejected by|personality of|no personality|four eyes|(?:boyfriend|girlfriend|wife|husband|partner) left|parents (?:split|divorced|broke up)|(?:mom|mum|mother|dad|father) (?:dresses|still))\b/,
  /^(?:(?:he|she|they|you)\s+)?(?:always\s+)?looks?\s+(?:(?:so|very|really|too|a bit|kinda|always)\s+)*(?:tired|old|rough|terrible|awful|bad|sick|ill|haggard|a mess)\b/,
];

/** nouns that label a person; refused when aimed ("is such a loser", "what an idiot"), fine otherwise ("failure to return my pen") */
const LABEL = 'idiots?|morons?|losers?|creeps?|freaks?|weirdos?|slobs?|pigs?|cows?|jerks?|failures?|trash|garbage|dumbass|fatso|fatty|waste of space|nobody|clowns?|brats?|snobs?|bores?';
const LABEL_FRAME = new RegExp(`\\b(?:is|are|was|were|be|being|such|what|total|complete|absolute|real|you|u|a|an|you're|youre|he's|hes|she's|shes|they're|theyre)\\s+(?:(?:a|an|the|such|total|complete|absolute|real|little|big|huge|massive|bit of a|kind of a)\\s+)*(?:${LABEL})\\b`);
const LABEL_ALONE = new RegExp(`^(?:(?:a|an|the|such an?|total|complete)\\s+)*(?:${LABEL})$`);

// adjectives that describe a person. The first group is refused however the sentence goes on;
// the second is allowed when it is behaviour towards something ("was mean to my cat", "is bad at replying").
const ADJ_HARD = 'fat|ugly|hideous|skinny|scrawny|chubby|smelly|stinky|stupid|dumb|thick|worthless|pathetic|ugliest|dumbest|fattest|stupidest|smelliest|laziest|lazy|lazier|uglier|fatter|dumber';
const ADJ_SOFT = 'gross|useless|boring|annoying|irritating|embarrassing|disgusting|creepy|weird|needy|clingy|cheap|broke|poor|rich|short|tall|old|sick|ill|sexy|hot|mean|rude|bad|awful|terrible|horrible|black|white|asian|brown|straight|dramatic|basic|cringe|worst|meanest|grossest|fun|funny looking|trash|garbage|a mess|nothing|a joke|too much|insufferable|unbearable|exhausting|toxic|fake';
const COPULA = "is|are|was|were|be|been|being|looks?|looked|seems?|seemed|sounds?|sounded|smells?|smelled|smelt|acts?|acted|gets?|got|you're|youre|he's|hes|she's|shes|they're|theyre|ur";
const INTENS = 'so|too|very|really|such|quite|pretty|kinda|kind of|sort of|a bit|a little|super|just|always|never|not|no|totally|literally|the|a|an|still|also|sometimes|often|usually|actually|honestly|low key|lowkey|way|extremely|incredibly';
const ADJ_FRAME = new RegExp(`\\b(${COPULA})\\s+((?:(?:${INTENS})\\s+)*)(${ADJ_HARD}|${ADJ_SOFT})\\b\\s*(\\w*)`, 'g');
const HARD_ADJ_RE = new RegExp(`^(?:${ADJ_HARD})$`);
// if the thing being described is an object ("my cooking was bad", "the film was boring", "it was awful"), that is not about a person
const THING_SUBJECT = /(?:\b(?:my|the|our|a|an|this|that|its|his|her|their|your)\s+\w+|\b(?:it|that|this|which|what|everything|something|nothing|there|weather|food|music|film|movie|party|trip))\s*$/;
// what may follow a soft adjective and make it about behaviour
const BEHAVIOUR_NEXT = /^(?:to|at|with|for|on|in|about|around|when|whenever|if|during|while|every|again|by|after|before|because|until|since)$/;
const BARE_ADJ = new RegExp(`^(?:(?:${INTENS}|and)\\s+)*(?:${ADJ_HARD}|${ADJ_SOFT})(?:\\s+(?:and|or|but)\\s+(?:(?:${INTENS})\\s+)*(?:${ADJ_HARD}|${ADJ_SOFT}|\\w+))*$`);

const BODY = 'nose|teeth|tooth|skin|belly|stomach|thighs|chin|forehead|ears|laugh|voice|breath|face|body|hair|legs|eyebrows|lips|butt|bum';
const HAS_BODY = new RegExp(`\\b(?:has|have|got|with)\\s+(?:(?:a|an|the|such|some|his|her|their|your|no)\\s+)?(?:\\w+\\s+){0,2}?(?:${BODY})\\b[^.]*`, 'g');
const BODY_IS = new RegExp(`\\b(?:his|her|their|your|ur)\\s+(?:\\w+\\s+)?(?:${BODY})\\s+(?:is|are|was|were|looks?|smells?|sounds?)\\b`);
const FAMILY = 'mom|mum|mama|mother|dad|father|parents|family|sister|brother|ex|girlfriend|boyfriend|wife|husband|kids?|children';
const FAMILY_IS = new RegExp(`\\b(?:his|her|their|your|ur|yo)\\s+(?:\\w+\\s+)?(?:${FAMILY})\\s+(?:is|are|was|were|looks?|smells?|sounds?|so)\\b`);
const FAMILY_BARE = new RegExp(`^(?:his|her|their|your|ur|yo)\\s+(?:\\w+\\s+)?(?:${FAMILY})$`);

// "is ...", "has ...", "smells ..." with nothing done in it
const DESCRIBES = /^(?:(?:he|she|they|you)\s+)?(?:is|are|was|has|have|looks?|smells?|sounds?|seems?|acts?)\b/;
const DEED_HINT = /\b(?:my|mine|our|ours|me|us|the|always|never|again|still|late|early|every|on time|when|while|during|since|after|before|until|phone|plans?|not|no|been|had)\b|\w{3,}ing\b/;

function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isUnkind(text: string): boolean {
  let t = norm(text);
  if (!t) return false;
  // text-speak: "u r so ..." is "you are so ..."
  t = t.replace(/\bu r\b/g, 'you are').replace(/\bur (so|too|such|a|an|the|really|very)\b/g, 'you are $1').replace(/\bu (are|is)\b/g, 'you are');
  // idioms that only sound like trouble
  t = t.replace(/\bpull(?:ed|s|ing)? (?:his|her|their|your) (?:own )?weight\b/g, 'help out').replace(/\bplay(?:ed|s|ing)? dumb\b/g, 'pretended').replace(/\b(?:stuffed|stuffing|stuffs) (?:his|her|their) face\b/g, 'ate').replace(/\b(?:raised|raising|raises) (?:his|her|their) voice\b/g, 'shouted').replace(/\b(?:in|to) my face\b/g, 'at me').replace(/\b(?:black|white) (?:shirt|coffee|tea|hoodie|car|cat|dog|wine|bread|rice|chocolate|sauce|pepper|forest|board|out|list)\b/g, 'thing').replace(/\bdiet (?:coke|soda|pepsi|cola)\b/g, 'drink').replace(/\bhot (?:dog|sauce|chocolate|water|tub|chip|chips|wings|pot)\b/g, 'thing');
  // what I say about myself is my own business ("when I was sick", "I'm broke this week")
  const self = t.replace(/\bi(?:'m| am| was| felt| got| look(?:ed)?)\s+(?:(?:so|too|very|really)\s+)?\w+/g, ' ').replace(/\s+/g, ' ').trim();
  t = self || t;

  if (HARD.some((r) => r.test(t))) return true;
  if (LABEL_FRAME.test(t) || LABEL_ALONE.test(t)) return true;
  if (BARE_ADJ.test(t)) return true;

  ADJ_FRAME.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ADJ_FRAME.exec(t))) {
    const before = t.slice(0, m.index).trim();
    const adj = m[3];
    const next = m[4] ?? '';
    const hard = HARD_ADJ_RE.test(adj);
    if (THING_SUBJECT.test(before)) continue; // "my cooking was bad"
    if (/\bnot$|\bnever$/.test((m[2] || '').trim()) && adj === 'fun') return true; // "is never fun"
    if (adj === 'fun') continue;
    if (hard) return true; // "is so lazy", "is ugly when crying"
    if (!next) return true; // "is annoying"
    if (BEHAVIOUR_NEXT.test(next)) continue; // "was mean to my cat", "is bad at replying"
    if (/^(?:and|but|or|as|than|person|one|ones|guy|girl|kid|friend|human|man|woman|here|ever|today|lately|af|though|too|all|sometimes)$/.test(next)) return true;
    // an adjective followed by its noun is about the noun: "is wearing..." never gets here; "was a bad idea" does
    continue;
  }

  HAS_BODY.lastIndex = 0;
  while ((m = HAS_BODY.exec(t))) {
    const hit = m[0];
    if (/\b(?:my|our|mine)\b/.test(hit)) continue; // "has my hair tie"
    if (/\b(?:in|on|all over|down|around) (?:the|my|our)\b/.test(hit)) continue; // "got hair in the drain"
    return true; // "has a big nose", "has the worst breath"
  }
  if (BODY_IS.test(t) || FAMILY_IS.test(t) || FAMILY_BARE.test(t)) return true;

  if (DESCRIBES.test(t) && !DEED_HINT.test(t)) return true;
  return false;
}

/** Names get a narrower test: people are called all sorts of things (Christian, Dick, Jewel), but not "Poo Head". */
const NAME_NO = new RegExp(`\\b(?:${ADJ_HARD}|${LABEL}|poo|poop|poopy|butt|bum|fart\\w*|stink\\w*|head|face|pants|breath|ugly|gross|boring|annoying|smelly)\\b`);
export function isUnkindName(name: string): boolean {
  const t = norm(name);
  if (!t) return false;
  if (HARD[0].test(t)) return true;
  // "Poo Head" with the space left out is still Poo Head
  if (/(?:poo|poop|butt|bum|fart|stink|pig|dumb|dick|fat|ugly|smelly|stupid)(?:head|face|pants|breath|brain|bum|butt|bag)\b/.test(t.replace(/\s+/g, ''))) return true;
  return NAME_NO.test(t);
}
