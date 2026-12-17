import type { Category, FriendId } from '@/types';
import type { Contents, FriendProfile, InsightKey } from './types';

/**
 * A friend following up on the player's unserved sentence. [gentle, firmer, dramatic].
 * Vars: {D} (the convicted) {sentence} (short label). Never guilt-trippy, never mean.
 */
export const NAGS: Record<FriendId, [string[], string[], string[]]> = {
  mags: [
    [
      "For the record, '{sentence}' remains open. No rush. (There is a rush.)",
      "Gentle ledger update: '{sentence}'. Still outstanding. Still patient.",
      "Logging '{sentence}' as pending. Take your time. I am timing you.",
    ],
    [
      "'{sentence}' is now overdue. The ledger has a new column for this.",
      "Formal notice. '{sentence}'. Please serve. Please.",
      "I am not keeping score. I am keeping a spreadsheet. '{sentence}' is on it.",
    ],
    [
      "The ledger weeps. '{sentence}' is outstanding. Do you hear it weeping?",
      "Exhibit Z: this nag. Subject: '{sentence}'. Duration: too long.",
      "I have drawn a line under '{sentence}'. In red. The line is thick. The line is waiting.",
    ],
  ],
  dev: [
    [
      "Hey!! '{sentence}'?? Whenever you're ready. No pressure! Slight pressure!",
      "Not to be that person, but '{sentence}'? Quick? Then snacks?",
      "'{sentence}' time? I'll watch. I'll bring food. I'll cheer.",
    ],
    [
      "Okay. '{sentence}'. It's been a minute. A LONG minute. Let's go.",
      "I'm just going to keep saying '{sentence}' until it happens. '{sentence}'. '{sentence}'.",
      "Sentence check: '{sentence}'. I've eaten twice since the verdict.",
    ],
    [
      "THE WAITING IS THE WORST PART. '{sentence}'. DO IT. I believe in you. DO IT.",
      "I CAN'T TAKE IT. '{sentence}'. Please. For the good of all snacks.",
      "It's been SO LONG. '{sentence}'. I've named a sandwich after the wait.",
    ],
  ],
  juno: [
    [
      "Hi! No pressure at all! Just '{sentence}' whenever. I made tea, in case.",
      "Sorry to bug you! Sorry. Sorry. '{sentence}'. Whenever's good.",
      "I'm so sorry to ask, but '{sentence}'? No rush! A little rush? Sorry.",
    ],
    [
      "Gentle bump: '{sentence}'. Sorry. I'm sorry. I'd still like it done, please.",
      "Sorry again! '{sentence}' is a bit overdue. I'm saying it very nicely.",
      "I don't like to be firm. This is me being firm. '{sentence}'. Sorry.",
    ],
    [
      "I'm trying to be patient. I'm SO patient. It's '{sentence}'. I'm crying a bit. Sorry.",
      "I made a banner for '{sentence}'. It says 'Please.' I'm sorry about the glitter.",
      "I'm sorry I'm being dramatic. '{sentence}'. I lit a candle. A small one. Sorry.",
    ],
  ],
  tobe: [
    [
      "Actually, '{sentence}' is outstanding. It's been six days. Not a criticism. A measurement.",
      "A reminder: '{sentence}'. Timestamp of conviction attached. Take your time.",
      "Per the ruling, '{sentence}' is pending. I have bookmarked it.",
    ],
    [
      "Per the original ruling, '{sentence}' was due. Current status: overdue.",
      "Actually, '{sentence}' is now eleven days late. That's not rounding. That's math.",
      "I've updated the spreadsheet. '{sentence}': still pending. The cell is red.",
    ],
    [
      "Actually, I have drawn a graph. '{sentence}' versus time. The line goes up. It's concerning.",
      "I've footnoted this nag. Footnote four: '{sentence}'. I'm not being dramatic. The graph is.",
      "I'd like it noted that I'm calm. '{sentence}'. I'm so calm. I made a chart.",
    ],
  ],
  roz: [
    [
      "Darling. '{sentence}'. Whenever you're ready for your CLOSE-UP.",
      "A small reminder, with love: '{sentence}'. Take your time. The audience will wait. Breathlessly.",
      "'{sentence}'? No pressure. Just a little pressure. Wrapped in velvet.",
    ],
    [
      "'{sentence}' IS STILL WAITING IN THE WINGS. The audience is restless.",
      'The stage is set. The lights are up. \'{sentence}\'. WHERE is the lead?',
      "I will not say it a third time. '{sentence}'. (That was the third time.)",
    ],
    [
      "THE CURTAIN HAS BEEN UP FOR DAYS. '{sentence}'. WHERE IS OUR STAR.",
      "I'M SOBBING IN THE BALCONY. '{sentence}'. THE SHOW MUST GO ON.",
      "'{sentence}'. I have draped myself over a chair to express this.",
    ],
  ],
  cal: [
    [
      "hey… '{sentence}'… when you get a sec. no rush. have you eaten?",
      "oh, um… '{sentence}'. whenever. also, are you hungry? I am.",
      "'{sentence}'… maybe after a snack. Mine or yours. Both.",
    ],
    [
      "so… '{sentence}'. It's been, like… a while. Also I'm hungry. Related.",
      "I've been thinking about '{sentence}' since lunch. Which was a while ago. Two lunches.",
      "just checking in on '{sentence}'. I was going to nap. I'm choosing not to.",
    ],
    [
      "I've been thinking about '{sentence}' for… a whole nap. Please. Then lunch.",
      "I stayed awake for '{sentence}'. I don't do that. Please do it.",
      "This is the most awake I've been all week. '{sentence}'. For me.",
    ],
  ],
  pri: [
    [
      "Just checking in on '{sentence}'. The room's asking. Casually.",
      "No pressure, but the room mentioned '{sentence}'. Lightly. Fondly.",
      "'{sentence}' is on the room's mind. I'm just the messenger.",
    ],
    [
      "The room's starting to ask about '{sentence}'. I'm relaying. I screenshotted the asking.",
      "Update from the room: '{sentence}'. Overdue. The room's eyebrows have gone up.",
      "I have three screenshots of people mentioning '{sentence}'. Three.",
    ],
    [
      "OKAY. The room wants '{sentence}'. The room has a group chat about it. It has a pinned message.",
      "The room is typing. The room has been typing for an hour. It's about '{sentence}'.",
      "I made a folder called '{sentence}'. It's getting full.",
    ],
  ],
  otis: [
    ["'{sentence}'. When?", "Hm. '{sentence}'?", "Whenever. '{sentence}'."],
    ["'{sentence}'. Overdue.", "Still waiting. '{sentence}'.", "Clock's ticking. '{sentence}'."],
    ["'{sentence}'. I'm sighing. Audibly.", "'{sentence}'. I blinked. Twice. Concern.", "'{sentence}'. Chair moved closer."],
  ],
  nads: [
    [
      "Heyyy! No stress, '{sentence}' whenever! I'm hardly one to talk about timing.",
      "So, '{sentence}'? Totally no rush. I'm the LAST person to rush anyone.",
      "Quick one: '{sentence}'? On your own time. I know about time. I've lost a lot of it.",
    ],
    [
      "Okay, so… '{sentence}'? I'd normally be late about it, but I'm early, shockingly.",
      "Sorry, sorry, I know. But '{sentence}'. I'm being the punctual one. Weird.",
      "'{sentence}'. In my defence, I'm asking nicely. In yours, it's been a bit.",
    ],
    [
      "I'm never early for anything, and even I'm waiting on '{sentence}'. THAT should tell you.",
      "I ran here. I RAN. For '{sentence}'. I'm out of breath. And patience.",
      "I set an alarm for '{sentence}'. I never set alarms. This is serious.",
    ],
  ],
  kit: [
    [
      "hey. '{sentence}'. no rush. the bit can wait.",
      "just a little 'hi' re: '{sentence}'. no notes.",
      "'{sentence}' is on the board. whenever. the board is patient.",
    ],
    [
      "'{sentence}' is the b-plot now. it's getting loud.",
      "ok '{sentence}' is a recurring character. it keeps showing up.",
      "the montage is waiting on '{sentence}'. the music is already queued.",
    ],
    [
      "'{sentence}' is now in the credits. do something.",
      "i've painted '{sentence}' on a wall (in my head). it's huge. please.",
      "the finale cannot happen until '{sentence}'. i didn't write the rules. i did write the finale.",
    ],
  ],
};

/** The plaintiff reacting to a served sentence. Vars: {D} {sentence}. */
export const SERVED_REACTIONS: Record<FriendId, string[]> = {
  mags: [
    "Served. Logged. For the record: I'm satisfied. Mostly.",
    "'{sentence}' completed. Ledger updated. Entry closed with a tick, in red.",
    'The record shows {D} served. I may have teared up. Strike that.',
  ],
  dev: [
    "{D} actually did it?! I'm so happy. I'm also hungry.",
    "'{sentence}' DONE. I love this app. Do we have snacks now?",
    'WOW. {D} served! The fries were never the point. (They were.)',
  ],
  juno: [
    "Oh, {D} did it?! I'm so touched. I cried a bit. Sorry.",
    "'{sentence}' was perfect. I'm sorry I got emotional.",
    "That's lovely. Thank you. I'm sorry. I'm happy.",
  ],
  tobe: [
    'Served at 4:11 PM. One minute early. Acceptable.',
    "Actually, '{sentence}' was done properly. I checked. I double-checked.",
    "Verified. The sentence was served. Footnote: I'm touched.",
  ],
  roz: [
    "STANDING OVATION. '{sentence}'. I'M WEEPING.",
    '{D} served! A PERFORMANCE FOR THE AGES.',
    'The curtain falls. Tears. Applause. I FORGIVE.',
  ],
  cal: [
    "oh nice… '{sentence}'. that's… yeah. good. is there cake now?",
    "mm. thanks for doing '{sentence}'. I feel… warm. And snacky.",
    "Aw. {D} did it. I'll… I'll buy the next round of toast.",
  ],
  pri: [
    "'{sentence}' served. Screenshot taken. The room approves.",
    "The room is saying 'aww.' I'm saying 'aww.' It's saved.",
    'Receipts received. Forgiven. Screenshotted.',
  ],
  otis: ['Done. Good.', 'Fine. Thanks.', 'Hm. Nice.', 'Respect.'],
  nads: [
    "Aww, {D} did '{sentence}'! I'm so touched. Also late to say so.",
    "'{sentence}'? Perfect. I'm on my way to say thanks.",
    "I'm tearing up. In my defence, it was great.",
  ],
  kit: [
    "'{sentence}' served. the bit is complete. i'm emotional.",
    'ok that was so good. no notes.',
    "this is so real. i'm framing the screenshot.",
  ],
};

/** Captions on an NPC's "proof" card. Vars: {D} {sentence}. */
export const PROOF_CAPTIONS: string[] = [
  "{D}, serving '{sentence}'. Witnessed by a houseplant.",
  "Exhibit Z: '{sentence}', served. Lighting: dramatic.",
  "Proof of service. Sentence: '{sentence}'. Mood: solemn.",
  "Photographed in the act. '{sentence}'. No notes.",
  "{D}, mid-sentence. Literally. '{sentence}'.",
  "Certified done: '{sentence}'. Signed, a pigeon.",
  'Sentence served, with eye contact.',
  "'{sentence}': done. The court is moved. Slightly.",
  "Official evidence of '{sentence}'. Please do not frame. (Frame it.)",
  "Handwritten proof: '{sentence}' completed under duress and good light.",
  "Caught on camera: {D} completing '{sentence}'. The court is delighted.",
  "'{sentence}', as promised. One take. No understudy.",
];

/** What a friend says when they serve the sentence on YOUR case. Vars: {sentence}. */
export const SERVE_OPENERS: Record<FriendId, string[]> = {
  mags: [
    "For the record: serving '{sentence}'. No complaint. Some.",
    "Sentence: '{sentence}'. Served. Logged. Initialled.",
    'I accept the ruling. Executing \'{sentence}\'. Please observe the paperwork.',
  ],
  dev: [
    "FINE. Serving '{sentence}'. Everybody watch. Everybody clap.",
    "'{sentence}'. Easy. I've done worse for a burrito.",
    "OKAY OKAY OKAY. '{sentence}'. Doing it. Do I get a snack after?",
  ],
  juno: [
    "Okay, serving '{sentence}'. Sorry in advance. It'll be nice, though.",
    "I'm doing '{sentence}'. I'm so sorry it took a minute. I'm doing it lovingly.",
    "'{sentence}'. I made a plan. I made a back-up plan. I made tea.",
  ],
  tobe: [
    "Actually, I'll serve '{sentence}' now. It's 3:07 PM. Time starts.",
    "'{sentence}'. Executed per the ruling. Timestamps attached.",
    "Serving '{sentence}'. The terms were reasonable. I checked them twice.",
  ],
  roz: [
    "I SHALL SERVE '{sentence}'. WITH FEELING. WITH LIGHTING.",
    "'{sentence}'. THE PERFORMANCE OF A LIFETIME. Pencils ready.",
    "Behold. '{sentence}'. In one take. No understudy.",
  ],
  cal: [
    "okay… '{sentence}'. doing it. after snack.",
    "serving '{sentence}'. slowly. with a biscuit.",
    "'{sentence}'. I'll do it. I'll… yeah. Do it.",
  ],
  pri: [
    "Serving '{sentence}'. Filming. The room's watching.",
    "'{sentence}'. Proof incoming. Receipts attached.",
    "Doing '{sentence}' now. The room says go.",
  ],
  otis: ["'{sentence}'. Doing it.", "Fine. '{sentence}'.", "Serving. '{sentence}'."],
  nads: [
    "Serving '{sentence}'! I'm slightly late, but I'm here!",
    "'{sentence}'? On it. I'm literally five minutes from done.",
    "Okay! '{sentence}'. In my defence, I've never been this on time.",
  ],
  kit: [
    "ok. serving '{sentence}'. this is the montage.",
    "'{sentence}'. watch me. cue the soundtrack.",
    "i accept my sentence. '{sentence}'. the bit demands it.",
  ],
};

/** "You've been served" in each friend's voice. Vars: {thing} {title}. */
export const NEW_CASE_OPENERS: Record<FriendId, string[]> = {
  mags: [
    "For the record: you've been served. '{title}'. Exhibit A is the {thing}.",
    "Case filed. '{title}'. Cross-referenced under '{thing}'. Page 31.",
    'Formal service. Subject: \'{title}\'. Please acknowledge. In writing.',
  ],
  dev: [
    "YOU'VE BEEN SERVED. '{title}'. I'm so mad. I'm also hungry. About the {thing}.",
    "Oh it's ON. '{title}'. The {thing}. See you in court. Bring a snack.",
    "'{title}'! I filed it with a flourish. A big one. Over the {thing}.",
  ],
  juno: [
    "I'm so sorry. I filed. '{title}'. It's about the {thing}. I made tea.",
    "Sorry to do this… you've been served. '{title}'. Please don't be mad.",
    "Hi! Gently: '{title}'. The {thing}. Hug first, court second?",
  ],
  tobe: [
    "Actually, you've been served. '{title}'. Regarding the {thing}. Timestamps attached.",
    "Service of process: '{title}'. The {thing}. I've done the footnotes.",
    "I filed at 2:14 PM. '{title}'. Exhibit A: the {thing}. Read carefully.",
  ],
  roz: [
    "YOU'VE BEEN SERVED. '{title}'. About the {thing}. THE BETRAYAL.",
    "Act One: '{title}'. The {thing}. I'm shaking. See you in court.",
    "Opening Night. '{title}'. You and the {thing}. Bring a tissue.",
  ],
  cal: [
    "oh hey… you've been served. '{title}'. The {thing}. I'll… yeah. Snacks after?",
    "I filed '{title}'. About the {thing}. I did it between naps.",
    "'{title}'… the {thing}… I filed. It was a lot. I need a sandwich.",
  ],
  pri: [
    "You've been served. '{title}'. I have screenshots of the {thing}. Several.",
    "Filed: '{title}'. The room already knows about the {thing}.",
    "Serving you. '{title}'. The {thing}. Receipts attached, in order.",
  ],
  otis: ["Served. '{title}'.", "'{title}'. The {thing}. See you.", 'Filed. The {thing}. You know.'],
  nads: [
    "I'm so sorry, you've been served. '{title}'. The {thing}. I'm late to this feeling.",
    "I filed! '{title}'. The {thing}. On time, for once. I'm so proud.",
    "In my defence, I'm serving you. '{title}'. The {thing}. Sorry. Hi.",
  ],
  kit: [
    "you've been served. '{title}'. the {thing}. this is the pilot.",
    "'{title}'. i filed it. the {thing}. it's a whole arc.",
    "ok so. '{title}'. the {thing}. it's giving 'you know what you did.'",
  ],
};

/** A friend's complaint about how YOU voted on their case. {who} = the defendant you sided with/against. Vars: {who} {vote}. */
export const GRUDGE_ABOUT_VOTE: Record<FriendId, string[]> = {
  mags: [
    "You said {vote} on {who}. It's in the ledger. Underlined.",
    "For the record: {vote} on {who}. I'll be citing that.",
    'Page 19. You voted {vote} on {who}. I read it twice.',
  ],
  dev: [
    'WAIT. You said {vote} on {who}?! After everything?',
    "{vote} on {who}?! I'm not mad. I'm shocked. Also a bit mad.",
    "You went {vote} on {who}. I'm taking my fries elsewhere.",
  ],
  juno: [
    "Oh. You said {vote} on {who}. That's fine. I'm fine. Sorry.",
    "I'm so sorry to bring it up, but {vote} on {who}? It stung a little.",
    "{vote} on {who}. Okay. I made you a card anyway. It says 'ow.' With love.",
  ],
  tobe: [
    'Actually, {vote} on {who} contradicts your earlier position. Timestamps available.',
    'Your {vote} on {who}: noted. Logged. I will cite it at a later date.',
    'You voted {vote} on {who}. That is a position. A questionable one.',
  ],
  roz: [
    '{vote} on {who}?! BETRAYAL. ABSOLUTE BETRAYAL.',
    "You said {vote} on {who}. I'm clutching my chest. I'll recover. Maybe.",
    "ACT FOUR: you voted {vote} on {who}. I'll never forget it.",
  ],
  cal: [
    '{vote} on {who}… hm. I was going to share dessert. Anyway.',
    "You said {vote} on {who}… that's… yeah. Mm. I'm a bit sad. Is there pie?",
    "I thought you were on my side. About {who}. {vote}. Mm. It's fine.",
  ],
  pri: [
    'The room saw you say {vote} on {who}. The room has opinions.',
    "You voted {vote} on {who}. I have it screenshotted. Don't ask where.",
    "{vote} on {who}. The room is typing. I'm just reporting.",
  ],
  otis: ['{vote}. On {who}. Hm.', '{who}? {vote}? Noted.', 'Said {vote}. About {who}. Hm.'],
  nads: [
    'You said {vote} on {who}. I get it. I do. It still stung. In my defence.',
    "{vote} on {who}? Honestly, I understand. But I'm a bit hurt. Gently.",
    "I'm not mad about {who}. I'm… five minutes from being not mad. {vote}.",
  ],
  kit: [
    'you said {vote} on {who}. the sequel will be personal.',
    "{vote} on {who}. it's giving 'betrayal in act two.' no notes.",
    'ok but {vote} on {who}?? the bit remembers.',
  ],
};

/** Rap-sheet titles by most-convicted category. */
export const EPITHETS: Record<Category, string[]> = {
  food: ['Repeat Fry Offender', 'Serial Last-Slice Taker', 'Fridge Raider, Second Class', 'Chief Taste-Tester (Unauthorised)'],
  time: ["Chronic Five-Minutes Merchant", "Grand Marshal of 'Almost There'", 'Keeper of the Phantom ETA', 'Fashionably Late (Convicted)'],
  borrow: ['Long-Term Loan Specialist', 'Unofficial Museum Curator', 'Returns Department, Pending'],
  chat: ['Left-on-Read Laureate', 'Voice-Note Philosopher', 'Typing-Dots Tease'],
  plans: ['Rain Check Royalty', 'Maybe, Probably', "Monarch of 'We Should'"],
  space: ['Armrest Annexationist', 'Parking Space Pioneer', 'Full-Recline Radical'],
  noise: ['Aux-Cord Overlord', 'Volume Visionary', 'Ambient Menace'],
  spoilers: ['Chief Spoiler Officer', 'Finale Leaker', 'Twist Teaser'],
  tech: ['Password Reformer', 'Screenshot Sleuth', 'Login Borrower'],
  manners: ['Good-Mug Menace', 'Double-Dip Dignitary', 'Microwave-Fish Fiend'],
  misc: ['Wildcard Offender', 'Unclassifiable Menace', 'Petty, Generally'],
};

/** Warm-funny readouts of a record. Vars: {n} {name} {who}. Avoid conjugating {name}/{who} ("You" is possible). */
export const INSIGHTS: Record<InsightKey, string[]> = {
  'top:food': [
    'Food crimes on the record: {n}. The fridge has seen things.',
    'Food is the pattern. Cases: {n}. Never leave fries unattended.',
    'Plate-related convictions: {n}. Any plate nearby is a shared plate.',
    'Most convicted of food crimes (count: {n}). A true menu of misdeeds.',
  ],
  'top:time': [
    "Lateness convictions: {n}. Treat 'five minutes' as weather.",
    "Time offences: {n}. 'On my way' means 'about to find shoes.'",
    'Clock-related convictions: {n}. The clocks have given up.',
  ],
  'top:borrow': [
    'Borrowing convictions: {n}. Everything returns eventually. Eventually.',
    "Things borrowed and not returned (convicted): {n}. The rest are 'on loan.'",
    'Loans overdue, per the court: {n}. The library is concerned.',
  ],
  'top:chat': [
    'Chat convictions: {n}. Replies arrive. Sometimes in the next season.',
    'Message-related cases: {n}. The typing dots know.',
    'Left-on-read convictions: {n}. Or the leaving. The court is not sure which.',
  ],
  'top:plans': [
    "Plan-related convictions: {n}. 'We should' remains a strong tradition.",
    "Cases of 'maybe': {n}. The calendar is tired.",
    'Plans treated as suggestions: {n} times, per the court.',
  ],
  'top:space': [
    'Space convictions: {n}. Armrests, parking, and one very large sofa.',
    'Territory cases: {n}. Borders remain tense.',
    'Room taken, room returned (mostly). Convictions: {n}.',
  ],
  'top:noise': [
    'Noise convictions: {n}. Aux cord, kazoo, humming. A full band.',
    'Volume cases: {n}. The court heard every one.',
    'Noise offences: {n}. The silence is enjoying the break.',
  ],
  'top:spoilers': [
    'Spoiler convictions: {n}. Do not discuss anything with a plot.',
    'Early-ending cases: {n}. Shows everywhere are nervous.',
    "Spoilers on record: {n}. 'No spoilers' is now legally binding.",
  ],
  'top:tech': [
    'Tech convictions: {n}. The password has been reformed.',
    'Gadget cases: {n}. Phone at 1%, always.',
    "Tech-related convictions: {n}. It's in the cloud now.",
  ],
  'top:manners': [
    'Manners convictions: {n}. The good mug is under guard.',
    'Mild-rudeness cases: {n}. Mostly sprinkled with charm.',
    'Manners offences: {n}. The thank-you-note pile is thin.',
  ],
  'top:misc': [
    'Miscellaneous convictions: {n}. Hard to classify. Easy to like.',
    "'Misc' cases: {n}. The court gave up on a category. Out of respect.",
    'Convictions: {n}, no pattern. A free spirit, legally.',
  ],
  clean: [
    '{name}: no convictions. A spotless record. The court is suspicious.',
    'Clean sheet. The court has nothing. Not even a fry.',
    'Zero convictions. Either an angel or a very good lawyer (a pigeon).',
  ],
  unserved: [
    'Unserved sentences: {n}. The friends are keeping count.',
    'Overdue sentences: {n}. Not a crisis. A to-do list.',
    "Unserved: {n}. They're small. They're patient. They're not that patient.",
  ],
  allServed: [
    'Every sentence served. A rare and moving sight.',
    'All sentences done. The court is dabbing its eyes.',
    'Paid up in full. Not a bow left unbowed.',
  ],
  appealsWon: [
    'Appeals won: {n}. A natural advocate. The Judge is wary.',
    'Appeals overturned: {n}. The court has noted the pattern. And the charm.',
    'Won on appeal: {n}. The wig trembles.',
  ],
  appealsLost: [
    'Appeals lost: {n}. Bold. Brave. Doomed. Lovely.',
    'Appeals lost: {n}. Optimism: undefeated.',
    'Appeals attempted: {n}. Won: none. The court admires the stamina.',
  ],
  backfired: [
    'Appeals backfired: {n}. A gift for the dramatic arc.',
    "Backfires: {n}. The court calls this 'a pattern of enthusiasm.'",
    'Appealed, then backfired: {n}. The gavel knows the name.',
  ],
  harshJuror: [
    'A harsh juror. Votes guilty with relish. Tends to the ledger.',
    'Votes guilty a lot. Fair, thorough, and a little scary.',
    'The tough jury seat. Guilty comes quick. Lunch comes later.',
  ],
  softJuror: [
    'A soft juror. Mercy first, questions later. Brings snacks.',
    'Votes not guilty often. A friend to the accused. And to biscuits.',
    'Soft on crime. Hard on nothing. Beloved.',
  ],
  serialPlaintiff: [
    'Cases filed: {n}. A serial plaintiff. A true petty artist.',
    'Filed: {n}. Nothing slips by. Not even one fry.',
    'Cases brought: {n}. The docket sighs. The docket is also impressed.',
  ],
  grudges: [
    'Grudges held: {n}. The ledger is thicker than a phone book.',
    'Grudges: {n}. Impressive stamina. Admirable filing system.',
    'Grudges held: {n}. Some are fine. Some are vintage.',
  ],
  favourite: [
    'Favourite ally: {who}. Often on the same side. A partnership, legally speaking.',
    'Most often on the same side as {who}. A court-approved friendship.',
    'The docket keeps pairing them with {who}, fondly.',
  ],
  rival: [
    'Rival: {who}. The docket pairs them constantly. The court calls it banter.',
    "{who} and this record clash often. The court bills it as 'a classic.'",
    'Mostly opposite {who}. A rivalry for the ages. And for the snack budget.',
  ],
  newbie: [
    'New to court. Still smiling. It will pass.',
    'A newcomer. Fresh record. Enjoy it.',
    'First case pending. The wig is excited.',
  ],
};

export const PROFILES: Record<FriendId, FriendProfile> = {
  mags: {
    headline: 'Every kindness logged. Every slight logged, too.',
    bullets: ['Remembers dates. All of them.', "'For the record' is a love language.", 'Fair, fierce, and secretly generous with snacks.'],
  },
  dev: {
    headline: 'Believes all food is shared food.',
    bullets: ['Loud when delighted (always).', "Has never met a plate that wasn't shared.", 'Confesses in seconds, then asks for seconds.'],
  },
  juno: {
    headline: 'Apologises on behalf of the verdict.',
    bullets: ['Votes not guilty, then hugs everyone.', 'Brings snacks to every ruling.', 'Sorry count: uncountable.'],
  },
  tobe: {
    headline: 'Corrects the timeline of the alleged crime.',
    bullets: ['Has the receipt. Has the footnote.', "Will tell you it was 11 minutes, not 'a sec.'", 'Surprisingly kind once the facts are straight.'],
  },
  roz: {
    headline: 'Every verdict is a season finale.',
    bullets: ['Gasps on cue, at full volume.', 'Wants a harsher sentence, with a soundtrack.', 'Throws the best victory party in court.'],
  },
  cal: {
    headline: 'Half asleep, fully fed.',
    bullets: ['Votes last and gets it right somehow.', 'Comments on the food. Always the food.', 'The kindest nap in the courthouse.'],
  },
  pri: {
    headline: 'Everything is saved. Everything has context.',
    bullets: ['Votes with the room.', 'Reports what the room said. All of it.', "The group chat's unofficial archivist."],
  },
  otis: {
    headline: 'Says it in one word. Means it.',
    bullets: ['Votes against whoever voted before.', 'Has never changed expression (allegedly).', 'A quiet softie under the deadpan.'],
  },
  nads: {
    headline: 'Perpetually five minutes away.',
    bullets: ['Sympathises with every defendant.', 'Charming about it. Always charming about it.', 'Arrives, eventually, with snacks.'],
  },
  kit: {
    headline: 'Types in lowercase. Speaks in references.',
    bullets: ['Votes on vibes alone.', 'Commits to a bit for weeks.', 'The wildest card in the deck.'],
  },
};

/** Gossip strips for the live ticker. Vars: {who} (another friend, never "You") {D} {thing}. */
export const TICKER: string[] = [
  '{who} is typing a complaint about {D}…',
  '{who} was spotted near the evidence locker.',
  '{who} is rewatching the footage of the {thing}.',
  'Rumour: {who} is about to file over the {thing}.',
  "{who} just whispered 'objection' in an empty room.",
  'Breaking: {who} sharpened a pencil. Meaningfully.',
  '{who} is drafting a statement. Draft four.',
  '{who} left the group chat for three minutes. Cases follow.',
  '{who} requested a snack break. Granted. For {who}.',
  '{who} is ordering a gavel (a small one) for personal use.',
  '{who} read the charge against {D} aloud to a mirror.',
  "Sources say {who} has 'a feeling' about the {thing}.",
  "{who} was overheard saying 'unbelievable.' Mildly.",
  '{who} is practising a gasp. A good one.',
  'A pigeon outside the courthouse knows about the {thing}.',
  '{who} filed a motion to have more motion.',
  "Tensions rising between {who} and {D}. Over the {thing}. Of course.",
  "{who} is 'not mad, just reviewing the {thing}.'",
  '{who} brought a folder. The folder has tabs.',
  'The bailiff was seen crying at a form. Procedure is moving.',
];

export const FEED: Contents['FEED'] = {
  filedAgainstYou: [
    "{P} filed against you: '{title}'.",
    "New case from {P}: '{title}'. You've been served.",
    "{P} brought papers. Subject: '{title}'. Sit down for this one.",
    "'{title}': filed by {P}. The group chat knows.",
  ],
  verdictOnOthers: [
    '{P} v {D}: verdict is in ({n}). The group chat has thoughts.',
    'The jury has ruled on {P} v {D} ({n}). Nobody was happy. Everybody was entertained.',
    'Verdict, {P} v {D} ({n}). The gavel was tired.',
    'Settled: {P} against {D} ({n}). Snacks were eaten. Opinions were formed.',
  ],
  servedByNpc: [
    "{D} served '{sentence}'. Proof pending.",
    "{D} finished '{sentence}'. The court salutes.",
    "Sentence served by {D}: '{sentence}'. Nobody cried. Okay, someone.",
    "'{sentence}': done, by {D}. The court dabs its eyes.",
  ],
  appealedNpc: [
    '{D} filed an appeal. Brave. Doomed? Unclear.',
    'An appeal from {D}. The gavel sighed.',
    'Appeal filed by {D}. The court takes it under advisement, and a snack.',
    '{D} appealed. Everyone has an opinion.',
  ],
  youServed: [
    "You served '{sentence}'. The court nods.",
    "Sentence done: '{sentence}'. A small, great thing.",
    "You did '{sentence}'. The ledger is warm.",
    "'{sentence}': served. You may now feel smug. Briefly.",
  ],
  grudgeBorn: [
    '{who} now holds a grudge about {grudge}.',
    '{who} opened a file on {grudge}.',
    'New grudge logged: {grudge}. Held by {who}.',
    '{who} will remember {grudge}. {who} says so.',
  ],
  forgiven: [
    '{who} forgave you. Mostly.',
    'A pardon from {who}. The court is touched.',
    '{who} let it go. Or let a bit of it go.',
    'Forgiveness from {who}. It is in the ledger. In green.',
  ],
};
