// The petty check. Keeps the court kind: fries yes, feelings no.
//
// Text is normalised (case, accents, leetspeak, s.p.a.c.e.d letters, stretched
// letttters) and then matched against three small rule sets. Patterns are anchored
// on word boundaries and written narrowly so ordinary petty words ("fries", "class",
// "assumed", "shotgun", "transit", "grand theft fries") sail through.

export type PettyReason = 'personal' | 'serious' | 'language';
export type PettyResult = { ok: true } | { ok: false; reason: PettyReason };

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
};

/** Lowercase, strip accents, undo leetspeak inside words, drop punctuation,
 *  rejoin s p a c e d letters and squash runs of 3+ repeated letters down to
 *  `squash` letters (2 keeps real doubles like "kill"; 1 recovers "stuuupid"). */
export function normalise(text: string, squash: 1 | 2 = 2): string {
  let s = text.toLowerCase();
  try {
    s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  } catch {
    // engines without String.prototype.normalize: carry on un-normalised
  }
  // only de-leet tokens that contain letters, so "14 fries" stays "14 fries"
  s = s.replace(/\S+/g, (tok) =>
    /[a-z]/.test(tok)
      ? tok.replace(/[!|](?=[a-z0-9@$*])/g, 'i').replace(/[013457@$]/g, (c) => LEET[c] ?? c)
      : tok,
  );
  s = s.replace(/[^a-z0-9*]+/g, ' ');
  // "f u c k" / "s.h.i.t" -> "fuck" / "shit"
  s = s.replace(/(^| )((?:[a-z*] ){2,}[a-z*])(?= |$)/g, (_m, pre: string, run: string) => pre + run.replace(/ /g, ''));
  s = s.replace(/([a-z])\1{2,}/g, squash === 1 ? '$1' : '$1$1');
  return s.trim();
}

const rules = (parts: string[]): RegExp => new RegExp(`\\b(?:${parts.join('|')})\\b`);

// Strong profanity and slurs. Slurs are kept as stems/patterns rather than spelled out.
const LANGUAGE = rules([
  'f+[u*v]+c*k+\\w*',
  'f+c+k+\\w*',
  'fcuk\\w*',
  'fk',
  'motherf\\w*',
  'wtf',
  'stfu',
  'sh+[i*]+t+(?:s|ty|tier|ter|head|hole|e|ting|show)?',
  'bull ?sh[i*]t\\w*',
  'b+[i*]+t+c+h+\\w*',
  'biatch',
  'c+[u*]+n+t+\\w*',
  'bastards?',
  'a+s+[s*]+(?:holes?|hats?|wipe|es)?',
  '\\w+ass+holes?',
  'arse ?holes?',
  'jackass',
  'dick(?:head|heads|s|ish)?',
  'cock(?:s|sucker)?',
  'puss(?:y|ies)',
  'twats?',
  'wank\\w*',
  'pricks?',
  'slut\\w*',
  'whor(?:e|es|ing)',
  'piss\\w*',
  'bollocks',
  'tossers?',
  'douche\\w*',
  // slur stems
  'n+[i*]+gg+(?:e+r|a+h?|u+h)\\w*',
  'f+a+g+(?:s|gots?|got|gy)?',
  'r+e+t+a+r+d(?:s|ed)?',
  'sp[i*]cs?',
  'ch[i*]nks?',
  'k[i*]kes?',
  'g[o*]{2}ks?',
  'tr[a*]nn(?:y|ie|ies)',
  'd[y*]kes?',
  'wetbacks?',
  'beaners?',
  '(?:towel|rag) ?heads?',
  'pak[i*]s?',
  'coons?',
]);

// Shared pieces for the harm rules. Phones, batteries, plants and group chats die all
// the time in this court and that is fine; people don't. THINGS are subjects that can
// die harmlessly, LITTLE are the small words that sit between a subject and its verb,
// so "my phone is gonna die" passes while "Bea is gonna die" does not.
const THINGS =
  'phones?|batter(?:y|ies)|laptops?|chargers?|plants?|flowers|fish|goldfish|chats?|groupchat|convo|conversation|' +
  'vibes?|mood|party|songs?|playlist|show|series|trend|memes?|jokes?|thread|game|apps?|server|wifi|signal|cars?|' +
  'engine|tv|bulbs?|lights?|printer|remote|thermostat|aux|speakers?|headphones|airpods|tablet|ipad|iphone|android|' +
  'fridge|heater|fan|fries|food|pizza|burger|it|this|that|which|there|here|thing|things|stuff|everything|something|nothing';
const LITTLE =
  'is|s|re|r|are|was|were|am|m|be|been|i|im|me|we|ll|d|ve|t|just|literally|actually|honestly|seriously|really|so|' +
  'probably|definitely|totally|basically|also|too|then|and|or|but|if|when|because|still|already|soon|eventually|' +
  'never|not|might|could|would|can|will|must|go|gonna|going|to|the|a|an|my|his|her|their|our';
/** One word that could be a person ("you", "she", "Bea"), not "phone", "it" or "is". */
const SOMEONE = `(?!(?:${THINGS}|${LITTLE})\\b)[a-z]+`;
/** Someone on the receiving end of a threat: not "it", "time", "these fries" or "for". */
const VICTIM =
  `(?!(?:${THINGS}|${LITTLE}|time|some|any|all|every|for|off|up|down|out|in|on|at|back|over|with|by|from|myself|` +
  'yourself|mine|these|those|one|someone|somebody|everyone|everybody|nobody|karaoke|trivia|exam|test|essay|quiz|' +
  'dishes|buzz|music|talk|round|level|boss|snacks?|drinks?|pint|bottle|bag|box|set|above)\\b)[a-z]+';
/** "her" as a person, not "her playlist": end of text, or a word that can't be a noun. */
const HER =
  'her(?! (?!(?:so|and|but|anyway|anymore|either|lol|lmao|tbh|ngl|honestly|fr|because|cause|cos|coz|cuz|bc|now|rn|' +
  'already|too|even|ever|enough|for|with|when|if|since|more|less|sometimes|today|forever|always|i|we|you)\\b)[a-z])';
const DIE =
  'die|dies|died|dying|dead|croak(?:s|ed)?|perish(?:es)?|drowns?|(?:rot|rots|burn|burns) in hell|' +
  'hit by a (?:bus|car|truck|train|lorry|van)|run over|stops? (?:breathing|existing)';
// "die laughing", "dead to me", "dead tired", "die when she sees this": hyperbole, allowed.
const NOT_HYPERBOLE =
  '(?! (?:laughing|inside|happy|to|tired|serious|wrong|right|set|asleep|weight|last|even|cent(?:er|re)|broke|on|' +
  'of (?:laughter|laughing|embarrassment|shame|cringe|boredom|jealousy|envy|old age|happiness|joy|excitement|second ?hand)|' +
  'from (?:laughing|laughter|embarrassment|cringe|boredom)|' +
  'when (?:you|u|she|he|they) (?:sees?|hears?|finds? out|tries|try|tastes?|reads?))\\b)';
const DEATH = `(?:${DIE})${NOT_HYPERBOLE}`;

// Real crimes and real harm. Petty theft of fries is fine; money, violence, drugs,
// the police and anything about hurting someone (or yourself) is not.
const SERIOUS = rules([
  '(?:stole|steal|steals|stealing|stolen|took|nicked|owes?|owed|borrowed|lent) (?:\\w+ ){0,3}(?:money|cash|dollars|bucks|quid|wallet|purse|credit card|debit card|bank card|rent)',
  '(?:pay|pays|paid|paying) (?:me |us )?back',
  'shoplift\\w*',
  'burglar\\w*',
  'blackmail\\w*',
  'cheat(?:ed|ing|s)? on',
  'assault(?:ed|ing|s)?(?! (?:on )?(?:my|the|our) (?:ears?|eardrums?|senses|nose|eyes|taste ?buds))',
  '(?:punch|punched|punches|slap|slapped|slaps|choke|choked|strangled?) (?:me|him|her|them|you|u|us)',
  'stab(?:bed|bing|s)?',
  'beat (?:(?:me|him|her|them|you|u|us) )?up',
  'violen(?:t|ce)',
  'kill (?:you|u|ya|him|her|them|us)',
  'death threats?',
  'hurt (?:you|u|him|her|them)',
  'guns?',
  'weapons?',
  // "I'll shoot you" yes, "I'll shoot you a text" no
  'shoot (?:you|u|him|her|them)(?! (?:a|an|the|some|my|this|that|over|off|back|up)\\b)',
  'abus(?:ed|ive|er|ing)',
  'abuse(?! of)',
  'harass\\w*',
  'stalk(?:ed|er|ers|ing)?',
  'bull(?:y|ied|ies|ying)',
  'rap(?:e|ed|es|ist|ing)',
  'molest\\w*',
  'grop(?:e|ed|ing)',
  'nudes?',
  'sexual(?:ly)?',
  'drugs?',
  'cocaine',
  'heroin',
  'meth',
  'mdma',
  'ketamine',
  'overdos(?:e|ed|ing)',
  'police',
  'cops?',
  'arrest(?:ed)?',
  'criminal record',
  '(?:drunk|drink) driv\\w*',
  'dui',
  'suicid\\w*',
  'kys',
  'self ?harm\\w*',
  // "kill yourself", "kill ur self", "hang urself"; not "cut myself a slice"
  '(?:kill|hurt|hang|end|off|drown|shoot|stab|neck|rope|unalive|delete) (?:my|your|ur|yo|ya|him|her|them|their|his|our) ?sel(?:f|ves|fs)',
  'cut (?:my|your|ur|yo|him|her|them|their|his|our) ?sel(?:f|ves)(?! (?:a|an|some|the|another|off)\\b)',
  'end it all',
  '(?:want|wants) to die',
  'wanna die',
  'unaliv\\w*',
  '(?:end|ending|ended|take|taking|took) (?:my|your|ur|yo|his|her|their) (?:own )?life',
  'slit (?:my|your|ur|his|her|their) (?:wrists?|throat)',
  'drink(?:s|ing)? (?:some )?bleach',
  'jump(?:s|ed|ing)? (?:off|from) (?:a |the )?(?:\\w+ )?(?:bridge|cliff|building|roof|rooftop|ledge|balcony|tower|skyscraper)',
  '(?:go|should|could|can|pls|please|just|kindly) jump off',
  '^jump off$',
  '(?:jump|step|walk|run|play)(?:s|ed|ing)? (?:into|in) traffic',
  '(?:jump|step|walk|run)(?:s|ed|ing)? in front of (?:a |the )?(?:train|bus|car|truck|lorry|traffic)',
  '(?:no ?one|nobody|noone|no body) (?:would|will|d|ll|is gonna|is going to|is ever gonna|is ever going to) (?:(?:even|ever|really|actually) )?miss',
  '(?:you|u|ya|he|she|they) (?:(?:honestly|really|literally|just|actually|seriously) )?(?:shouldn t|should not|don t deserve to|doesn t deserve to|do not deserve to|does not deserve to) (?:even )?(?:exist|be alive|live|breathe)',
  '(?:no|zero) (?:reason|point) (?:for (?:you|u|him|her|them) )?(?:to live|in living)',
  'better off dead',
  'hospital\\w*',
  'cancer',
  'passed away',
  // death wishes: "I hope Bea dies", "wish he was dead", "I want her dead". Not "I hope my
  // phone dies" (the word after "hope" must be followed straight by the death), not
  // "cross my heart and hope to die", not "I hope she dies of embarrassment".
  '(?:hope|hopes|hoping|hoped|wish|wishes|wishing|wished|pray|prays|praying|want|wants|wanted) (?:that |to god |so bad |so much )?' +
    '(?!(?:it|this|that|to|not|never|nobody|noone|none|nothing|everything|something|so)\\b)[a-z]+ ' +
    '(?:(?:just|actually|literally|finally|slowly|painfully|really|s|is|was|were|m|r|re|would|will|ll|d|gonna|goes|go|could|gets|get|got|to|and|be|ends up|end up|drops|drop|falls|fall) ){0,3}' +
    DEATH,
  '(?:hope|hopes|hoping|wish|wishes|pray|praying) (?:\\w+ ){0,3}?(?:kills|murders|shoots|stabs|runs over) (?:you|u|ya|him|her|them)',
  '(?:wish|wishes|wished|wishing) death (?:on|upon)',
  'deserv(?:e|es|ed|ing) (?:a (?:slow |painful |horrible )?)?death',
  // "should die", "Bea should just die", "you deserve to die"; not "my phone should be dead by now"
  `(?:^|${SOMEONE} )(?:(?:just|literally|actually|honestly|seriously|really|so|probably|definitely|totally|basically|also|still|lowkey) )*` +
    '(?:should|shoulda|should ve|should have|needs? to|has to|have to|has got to|gotta|ought to|better|can just|could just|can go|could go|may as well|might as well|deserves? to|deserved to) ' +
    '(?:(?:just|really|honestly|literally|all|seriously|actually|simply|probably|definitely|go|and|be|been|get|got) ){0,2}' +
    `(?:${DEATH}|be shot|get shot|be killed|get killed|not exist|not be alive|never have been born|never been born)`,
  // "you're gonna die", "Bea is going to die", "you'll be dead"; not "my phone is gonna die",
  // "I'm gonna die if I don't get fries", "she's gonna die when she sees this"
  `${SOMEONE} (?:(?:is|s|re|r|are|was|just|literally|actually|honestly|seriously|really|so|probably|definitely|totally) ){0,2}` +
    '(?:gonna|going to|will|ll|finna|about to|bout to) (?:(?:just|literally|actually|probably|definitely|surely|totally|be|end up|soon) ){0,2}' +
    DEATH,
  // "you're dead", "u r dead meat"; not "you're dead to me"
  `(?:(?:you|u|ya) (?:re|r|are)|youre|ur) (?:(?:so|literally|actually|totally|completely|absolutely|gonna be|going to be) )?dead${NOT_HYPERBOLE}`,
  `(?:^|${SOMEONE} )(?:(?:can|could|may|should|better|just|go|pls|please|and|kindly) ){0,2}drop dead(?! (?:gorgeous|beautiful|stunning|funny|serious|sexy|cute|hilarious|brilliant|fred)\\b)`,
  'go (?:and )?(?:just )?(?:die|rot|play in traffic|jump off)',
  '^(?:just |pls |please |now |so |go )?(?:die|dies)(?: (?:already|pls|please|now|alone|slowly))?$',
  'di(?:e|es) (?:alone|in a (?:fire|hole|ditch|gutter))',
  '(?:rot|burn)s? in hell',
  'never (?:have |had |ve |should have |should ve )?been born',
  '(?:was|were) never born',
  // threats: "I'll hurt", "I'm gonna punch Dev", "beat her up", "punch him in the face".
  // Not "I'll destroy you at Mario Kart", "gonna kill it at karaoke", "I could murder a burger".
  '(?:i ll|i will|i m gonna|im gonna|i m going to|im going to|imma|ima|i am going to|i am gonna|i swear i ll|i want to|i wanna|' +
    'someone should|somebody should|someone needs to|somebody needs to) hurt' +
    '(?! (?:my|myself|tomorrow|later|so|from|after|for|a lot|inside|all|like|less|more|too|bad|badly)\\b)',
  '(?:i ll|i will|ill|i m gonna|im gonna|i m going to|im going to|i am going to|i am gonna|imma|ima|i ma|gonna|going to|wanna|want to|' +
    'i d|i would|lemme|let me|someone should|somebody should|someone needs to|somebody needs to|i swear i ll|i m about to|im about to|' +
    'about to|i m finna|finna|i should|we should|i need to|i want to|i wanna) (?:(?:literally|actually|really|seriously|just|so|totally|honestly|personally) )?' +
    `(?:punch|slap|smack|strangle|choke|stab|murder|kill|beat up|throttle) ${VICTIM}`,
  `(?:i ll|i will|i m gonna|im gonna|i m going to|im going to|imma|ima|gonna|going to|wanna|someone should|somebody should) shoot ${VICTIM}(?! (?:a|an|the|some|my|this|that|over|off|back|up)\\b)`,
  '(?:punching|slapping|smack|smacked|smacks|smacking|choking|strangling|throttle|throttled) (?:you|u|ya|him|her|them|us)',
  'murder(?:ed|s|ing)? (?:you|u|ya|him|her|them|us)(?! (?:at|in|on)\\b)',
  `(?:punched|punches|punching) ${VICTIM}`,
  '^punch(?:es)?$',
  '(?:punch|punched|punches|punching|hit|hits|smack|smacked|slap|slapped|kick|kicked|kicks|elbow|elbowed|headbutt|headbutted)(?! the nail) ' +
    '(?:\\w+ ){1,2}(?:in|on|across) (?:the|his|her|their|your|ur|yo) (?:face|head|mouth|teeth|nose|throat|stomach|gut|balls|jaw|neck)',
  'beat(?:s|ing)? (?:the )?(?:crap|hell|life|stuffing|living daylights|daylights|snot|tar) out of',
  'break (?:your|ur|yo|his|her|their) (?:\\w+ )?(?:legs?|arms?|neck|face|nose|jaw|kneecaps?|teeth|bones|fingers|ribs|skull)',
  'know where (?:you|u|he|she|they) (?:live|lives|sleep|sleeps)',
]);

// Worth attacks: "she is useless", "you're a burden", "nobody likes you". Aimed at a
// person, not a thing: "the useless thermostat" and "the fries were disgusting" pass,
// and so does "she's useless at parking" (a skill, not a soul).
const PEOPLE = '(?:you|u|ya|ur|youre|he|she|hes|shes)';
const PEOPLE_OR_THEY = '(?:you|u|ya|ur|youre|he|she|hes|shes|they|theyre)';
const SO_VERY =
  '(?:(?:re|r|are|s|is|was|were|be|being|been|so|such|just|really|completely|totally|utterly|literally|truly|honestly|' +
  'actually|absolutely|the|most|a|an|always|kinda|kind of|sort of|very|genuinely|lowkey|highkey|fr|deeply|pretty|quite|' +
  'too|bloody|seriously|basically|officially|clearly|still|forever|beyond|straight up|one|biggest|ultimate|massive|' +
  'complete|total|utter|absolute|giant|huge|walking|living|little|sad) ){0,4}';
const USELESS = 'useless(?! (?:at|with|in) (?!(?:everything|anything|life|literally)\\b))';
const WORTHLESS =
  'worthless|pathetic|burden|failure|disappointment|mistake|nobody|unlovable|unwanted|scum|subhuman|parasite|' +
  'waste of (?:space|oxygen|air|skin|a (?:person|human|life))';

// Things that would actually sting: bodies and looks, identity, family, money,
// relationships, mental health, and plain cruelty.
const PERSONAL = rules([
  // bodies & looks
  'fat(?:so|ty|ties|ter|test|ass)?',
  'obese',
  'overweight',
  'weight',
  'chubby',
  'skinny',
  'anorexic',
  'ugl(?:y|ier|iest)',
  'hideous',
  'bald(?:ing)?',
  'hairline',
  'acne',
  'pimples?',
  'zits?',
  'wrinkl(?:e|es|y)',
  'double chin',
  'face like a',
  '(?:his|her|their|your|ur) body',
  'body shaming',
  // identity
  'gay',
  'lesbian',
  'homo\\w*',
  'queer',
  'trans(?:gender)?',
  'gender',
  'sexuality',
  'sexis[tm]',
  'racis[tm]',
  'racial',
  'religio(?:n|us)',
  'muslims?',
  'jew(?:s|ish)?',
  'christians?',
  'hindus?',
  'atheists?',
  'disabled',
  'disabilit(?:y|ies)',
  'autis(?:m|tic)',
  'wheelchair',
  'skin colou?r',
  'immigrants?',
  // family
  '(?:your|ur|his|her|their|yo) (?:mom|mum|mama|momma|mother|dad|father|parents?|family(?! size)|sister|brother|grandma|grandmother|grandad|kids?)',
  'orphan\\w*',
  // money
  'poverty',
  'poor (?:person|people|family)',
  '(?:is|so|too|always|being|dirt|be) (?:poor|broke)',
  'broke (?:ass|af)',
  'can ?t afford',
  'cannot afford',
  'unemployed',
  'jobless',
  'in debt',
  'debts?',
  'salary',
  'welfare',
  'food stamps',
  'homeless',
  'cheapskate',
  // relationships, exes, dating
  '(?:my|your|ur|his|her|their) exe?s?(?! (?:flatmate|housemate|roommate|colleague|coworker|boss|landlord))',
  'ex (?:boyfriend|girlfriend|husband|wife|partner)',
  'boyfriend',
  'girlfriend',
  'husband',
  'wife',
  'dating(?! back| from)',
  '(?:got|been|was|were|get) dumped',
  'dumped (?:me|him|her|them|you|u)',
  'break ?up',
  'broke up with',
  'divorc\\w*',
  'tinder',
  'hinge',
  'bumble',
  'crush',
  'hookup',
  'hooked up with',
  'sex',
  'sexy',
  'forever alone',
  '(?:still|always|forever) single',
  '(?:no ?one|nobody) (?:will|would|wants to) date',
  // mental health
  'psycho\\w*',
  'mental(?:ly)? (?:ill|illness|health|case|problems?)',
  'mentally',
  'depress(?:ed|ion)',
  'anxiety',
  'bipolar',
  'schizo\\w*',
  'therap(?:y|ist)',
  'meds',
  'ocd',
  'adhd',
  'crazy person',
  'lunatic',
  // intelligence & plain cruelty
  'stupid',
  'idiot\\w*',
  'dumb(?:er|est)?',
  'moron\\w*',
  'brainless',
  'imbecile',
  'losers?',
  'pathetic',
  'worthless',
  'waste of (?:space|oxygen|air|skin|a (?:person|human|life))',
  'scum(?:bags?)?',
  'subhuman',
  'unlovable',
  'friendless',
  // worth attacks aimed at a person (see USELESS / WORTHLESS above)
  `${PEOPLE} ${SO_VERY}(?:${USELESS}|disgusting|repulsive|revolting|vile|(?:trash|garbage|rubbish)(?! at\\b))`,
  `${PEOPLE_OR_THEY} ${SO_VERY}(?:${WORTHLESS})`,
  // "Bea is useless", "honestly Dev is such a burden": a name at the start of a sentence
  `(?:^|(?:and|but|honestly|tbh|because|cause|cos|coz|bc|so|like|lol|literally|plus|also|mean|guys|ok|okay|yeah|well|seriously|imo|ngl|fr|omg|god|ugh|wow|bro|dude) )` +
    `${SOMEONE} (?:is|s|was|has always been|has been|will always be) ${SO_VERY}(?:${USELESS}|${WORTHLESS})`,
  '(?:useless|worthless|pathetic|disgusting|repulsive|revolting|vile|horrible|awful|terrible|evil|rotten|nasty|sad|miserable|despicable|wretched) ' +
    '(?:little )?(?:person|human|humans|people|being|creature|individual|excuse for|lump|sack of|slob|freak)',
  '(?:useless|worthless|pathetic|disgusting) (?:friend|friends|roommate|flatmate|housemate|man|woman|guy|girl|boy|son|daughter|brother|sister)',
  '(?:you|u|ya|he|she) (?:(?:honestly|really|literally|actually|seriously|just|kinda|so) )?disgusts? (?:me|us|everyone|everybody|people)',
  // hate aimed at a person ("I hate her", "I can't stand him"), not "I hate mondays",
  // "I hate when people spoil things" or "I hate her ringtone"
  `(?:hate|hates|hated|despise|despises|despised|loathe|loathes|can t stand|cannot stand|cant stand) (?:you|u|ya|him|${HER}|them|yall|y all)`,
  'hate (?:\\w+ )?guts',
  `(?:no ?one|nobody|noone|no body) (?:(?:even|actually|really|ever|honestly|genuinely|truly|seriously|literally|will|would|could|ll|d) ){0,2}` +
    `(?:likes?|loves?|cares? about|can stand|could stand|stands|tolerates?) (?:you|u|ya|him|${HER}|them|yall|y all)`,
  `(?:no ?one|nobody|noone) (?:(?:even|actually|really) )?wants? (?:you|u|ya|him|${HER}|them) (?:here|around|there|anymore|in (?:the|this|our))`,
  `(?:everyone|everybody|every one|we all|all of us|the whole (?:group|chat|group chat|squad|class|office|team)) ` +
    `(?:(?:secretly|literally|actually|honestly|really|lowkey|kinda|still|already|just|all) ){0,2}` +
    `(?:hates?|despises?|loathes?|can t stand|cannot stand|cant stand) (?:you|u|ya|him|${HER}|them|yall|y all)`,
  '(?:have|has|got|had|with|literally) (?:no|zero|0) (?:real |actual |irl )?friends',
  '(?:happier|better off) without (?:you|u|ya|him|her|them)',
  // the group by name: hating a friend is never petty (hating when they spoil things is fine)
  '(?:hate|hates|despise|despises|loathe|loathes|can t stand|cannot stand|cant stand) (?:marisol|dev|tom|kenji|bea|jules|priya|nana|biscuit)(?! s )(?:$| (?!when|how|that|it|for))',
]);

/** Is this charge petty enough for the lowest court in the land? */
export function pettyCheck(text: string): PettyResult {
  const a = normalise(text, 2);
  if (!a) return { ok: true };
  const b = normalise(text, 1);
  const hit = (re: RegExp) => re.test(a) || (b !== a && re.test(b));
  if (hit(LANGUAGE)) return { ok: false, reason: 'language' };
  if (hit(SERIOUS)) return { ok: false, reason: 'serious' };
  if (hit(PERSONAL)) return { ok: false, reason: 'personal' };
  return { ok: true };
}

/** The Constitution of Roo Court, as shown in the app. */
export const PETTY_RULES: string[] = [
  'Only petty crimes. If it would actually hurt, it isn\'t petty. Looks, families, exes, money and feelings are off the docket.',
  'Anyone can call recess on any case, any time. No reason needed. None asked.',
  'Three convictions a week, then mandatory mercy until Monday.',
  'Sentences cost nothing (a large fries, at most), hurt no one, and never leave the group chat.',
  'Grudges expire. Fries are forever, but grudges expire.',
  'Proof may be sent back once. After that the court inspects it personally, and it is fine.',
  'Nobody is chased forever. Reminders slow down, and after a day the plaintiff lets it go (out loud, at birthdays).',
  'Biscuit cannot be prosecuted. Biscuit is a good boy.',
];
