import type { FriendId } from '@/types';
import type { BailiffLines, JudgeLines } from './types';

/**
 * Mitigation clauses. They follow a colon: "Otherwise lovely: <clause>".
 * GENERIC and per-friend are third-person verb phrases ("makes ...", "once ..."). MITIGATION_YOU is verb-free
 * (noun phrases, past tense, "known for") so it reads correctly after "You are otherwise lovely:" or similar.
 */
export const MITIGATION_GENERIC: string[] = [
  'makes a great group-chat voice note about nothing',
  'once drove across town to return a single sock',
  'laughs at jokes in the first half-second, generously',
  "remembers everyone's order, including the complicated ones",
  'gives hugs that are firm, brief, and sincere, like a handshake with feelings',
  'has never once been unkind to a waiter',
  "sends 'did you get home okay?' without being asked",
  'carries a spare umbrella and offers it to strangers',
  'knows exactly which song fits the moment',
  "waves back at people who weren't waving at them",
  "says 'thank you' to the bus driver. Every time.",
  'tells a story slowly so the punchline can land',
  'is an excellent listener and an even better snack-sharer',
  "sends 'happy birthday' at midnight sharp",
  'will walk the long way home to finish a good conversation',
  'hums when happy, and it spreads',
  'can be trusted with a secret and a houseplant',
  'once stayed until the end of a bad film out of pure loyalty',
  'keeps a spare charger in the bag for other people',
  'makes everybody at the table feel like the funniest person there',
  'once held a door for a full minute so a stranger could finish a sentence',
];

export const MITIGATION: Record<FriendId, string[]> = {
  mags: [
    "keeps a ledger of kind things too. It's thicker than you'd think",
    'remembers every birthday, including the year',
    'once drove across town with a forgotten umbrella and asked no questions',
    'has never missed a thank-you note deadline',
    'labels the leftovers so nobody has to guess',
  ],
  dev: [
    'brings enough food for everyone and eats only some of it',
    'laughs so loudly that strangers join in',
    "once drove forty minutes for a friend's favourite sandwich",
    'hosts the loudest, warmest dinner in town',
    'shares the last bite, eventually, after a speech',
  ],
  juno: [
    'brings snacks to every verdict',
    'apologises on behalf of the weather',
    "remembers everyone's allergies and favourite flavours",
    'writes thank-you notes for thank-you notes',
    'lends cardigans freely, whether or not they come home',
  ],
  tobe: [
    'fact-checks the gossip until it is kind',
    'arrives on time with a spare pen',
    "has never forgotten a friend's birthday (the correct date)",
    'gives directions with surprising warmth',
    'will happily correct your trivia and then help you win the quiz',
  ],
  roz: [
    'gives a standing ovation for any good news',
    'cries happy tears at ordinary moments',
    'makes every Tuesday feel like opening night',
    'writes the most dramatic and loving toasts',
    'once applauded a bus for arriving on time',
  ],
  cal: [
    'naps beside you in solidarity',
    'always has a snack for someone who needs one',
    'gets the answer right, eventually, while eating',
    "gives the world's slowest, warmest hug",
    'once fell asleep at a party because it was so comfortable',
  ],
  pri: [
    'keeps every sweet message screenshotted',
    'tells you what the room said, nice parts first',
    "remembers the group's best jokes word for word",
    "is first to ask 'did you get home safe?'",
    'forwards the funniest thing at exactly the right time',
  ],
  otis: [
    "says one word and it's always the right one",
    'has never once left a friend stranded',
    'shows up with exactly what is needed and no comment',
    'laughs rarely, so it counts',
    'listens with total attention, in total silence',
  ],
  nads: [
    'arrives with snacks and a lovely apology',
    'makes everyone feel like they were also late',
    "says 'I'm so glad you're here' and means it",
    'once ran four blocks to give a friend a hug',
    "remembers to ask how it went. Every time.",
  ],
  kit: [
    "makes up songs for friends' pets",
    'turns any dull errand into a quest',
    'commits to a bit purely to cheer a friend up',
    'remembers a reference from years ago to say the perfect thing',
    "starts the group chat's best nonsense",
  ],
};

export const MITIGATION_YOU: string[] = [
  'a truly excellent laugh, deployed immediately',
  'great at remembering the small stuff',
  'known for the right voice at the right moment',
  'once waved from the doorway until a friend was out of sight',
  "the sender of some of the world's best 'you've got this' texts",
  'good in a crisis and great in a snack emergency',
  "a 'made it home!' text sender, unprompted",
  'reliably holds the door, the bag, and the conversation',
  'excellent at laughing at a bad joke until it became a good one',
  'quietly the glue of at least four friendships',
  'once lent a charger, unprompted, to a stranger',
  "good with a late-night 'you awake?' that is always about nothing",
  'a generous giver of the last biscuit',
];

/**
 * The Judge: pompous, tired, dry. Vars per key: open {P}{D}; readCharge {P}{D}{title}; guilty {D}{n}; snackBreak {D}.
 * Others may use {P} {D} {thing} {title}. Avoid "{D} is/was/has" (D may be "You").
 */
export const JUDGE: JudgeLines = {
  open: [
    'Order. Order in the court. Sit. This will take as long as it takes, which is too long.',
    'The Honorable Court of Petty Crimes is now in session. Please, none of you speak yet.',
    'Be seated. Today: {P} against {D}. The court is already tired.',
    "Order! I've been awake since six. {P} versus {D}. Let us begin.",
    'All present, all seated, all regrettably here. {P} against {D}. Proceed.',
  ],
  readCharge: [
    "The charge. {P} accuses {D}, in the matter of '{title}.' The court will remain composed.",
    "Case title: '{title}.' {P} brings this against {D}. The bailiff will read it solemnly.",
    "In the matter of '{title},' {D} stands accused by {P}. I am told it is serious.",
    "{P} versus {D}: '{title}.' Let the record reflect I read that with a straight face.",
    "The court has before it '{title}.' It is about what you would think. {D} stands accused.",
  ],
  askPlea: [
    'How does the defendant plead? Guilty, not guilty, or the diplomatic third option.',
    "The defendant will plead. Briefly. The court's patience is a limited resource.",
    "Plea, please. One of three. I'll accept any of them but not a speech.",
    'Guilty, not guilty, or no contest. Choose carefully. Or quickly. Honestly, quickly.',
    "How do you plead? And don't say 'it's complicated.' It never is.",
  ],
  guilty: [
    '{n} jurors say guilty. The court agrees, reluctantly, and with a sigh.',
    'Guilty, by {n} votes. The court finds {D} guilty and also, slightly, endearing.',
    'On the matter of {D}: guilty, {n} votes. Sentencing will be gentle but firm.',
    'The jury has spoken: {n} for guilty. The gavel falls. It is tired too.',
    'Guilty, by {n}. The court hereby convicts {D}. Of a small thing. Which matters.',
  ],
  not_guilty: [
    'Not guilty. {D} may go. Smugness is permitted. Briefly.',
    'The jury finds against the plaintiff. Case dismissed. Nobody applaud.',
    'Not guilty. The court has seen worse. The court has seen much worse.',
    'Acquitted. The charge fails. Justice is served: cold, and slightly bored.',
    'Not guilty. The court thanks everyone for their time and regrets nothing.',
  ],
  sentenceIntro: [
    'The court will now pronounce sentence. Brace. Lightly.',
    'Sentence. Something proportionate, small, and faintly ridiculous.',
    'Having convicted, the court now improvises. Stand for your sentence.',
    'Sentencing. Let the record show I considered something harsher and had a snack instead.',
    'The sentence is as follows. Please do not groan. It is in the transcript.',
  ],
  mitigationIntro: [
    'In mitigation, the court notes the following. Reluctantly. Warmly.',
    "Before sentence, a word in the defendant's favour. Just the one. Well, a few.",
    'The court notes, for balance, that the convicted is otherwise lovely:',
    'Mitigating factors. There are always some. Listen.',
    'The court would be remiss not to mention the good. So, the good:',
  ],
  recess: [
    'Court is in recess. Everyone take a breath. And a biscuit.',
    "I hear 'not funny anymore.' The court agrees: recess. Go outside. Look at a tree.",
    'Recess. The case will be here when you return. Cases are patient. I am less so.',
    'A recess has been called. No hard feelings. Hydrate.',
    'If it stopped being fun, the court stops too. Recess. Tea.',
  ],
  served: [
    'Sentence served. The court is moved. The court is also checking its watch.',
    'Served! The wheels of justice turn, slowly, with a squeak.',
    'The sentence has been carried out. The court nods. Once.',
    'Done and dusted. The matter is closed, and so are my eyes. Briefly.',
    'Justice has been served, in the sense that somebody did the thing. Well done.',
  ],
  frivolous: [
    'The court finds this case frivolous. The plaintiff will receive a small, character-building sentence.',
    'Frivolous. The jury was not moved. The jury was, in fact, slightly bored.',
    'This case was so petty it looped back around to charming, then back to petty. Dismissed.',
    'The plaintiff lost badly. The court saw it coming since the opening statement.',
    'Not guilty, overwhelmingly. A loss so complete the court feels for the plaintiff. Slightly.',
  ],
  appealOpen: [
    'The court will hear the appeal. Slowly. With dread.',
    'An appeal. How brave. How optimistic. Proceed, if you must.',
    'Appeals are heard in this court. Rarely enjoyed. State your grounds.',
    'Ah, an appeal. The court has cleared its afternoon. Sort of.',
  ],
  appealUpheld: [
    'Appeal denied. The original ruling stands. As do you. Please sit.',
    'Upheld. The original verdict stays. The court regrets nothing.',
    'The appeal has been considered, reconsidered, and politely declined.',
    'The court has reviewed the grounds. They were grounds. They are not enough.',
  ],
  appealOverturned: [
    'Overturned! The court admits error. The court is human. The court is tired.',
    'The appeal succeeds. The verdict is overturned. The sentence is wiped. Please do not gloat.',
    'Overturned. Go in peace. And in mild triumph.',
    'The court was wrong. The court will lie down now.',
  ],
  appealReduced: [
    'Reduced. The court split the difference and a biscuit.',
    'Sentence reduced. Mercy, in a small portion.',
    'The sentence is lowered. Not eliminated. The court is generous, not foolish.',
    'A compromise: the sentence shrinks. Everyone is slightly dissatisfied. Justice.',
  ],
  appealBackfire: [
    'The appeal has, regrettably, backfired. Everybody saw it coming. Including the court.',
    'Oh dear. The appeal has gone sideways. The court has a rule about this.',
    'I did warn you. In the brochure. Appeals can backfire. This one did.',
    'A backfire. The court notes, with a sigh, that it is still funny.',
  ],
  lapse: [
    'The statute of limitations has run. The court pardons the whole thing. Go in peace.',
    'Time has passed. The sentence expires, as the court does most afternoons.',
    'Pardon. The matter is too old to enforce and too silly to mourn.',
    'By the statute of limitations, this is over. The court nods. Everyone is forgiven.',
  ],
  snackBreak: [
    'Too many cases for {D} today. Snack break. Mandatory, and kind.',
    'The court orders a cooling-off for {D}. One biscuit. Possibly two.',
    'Enough for today. {D} may return when hunger and memory have reset.',
    "A snack break for {D}. The court calls it 'hydration.' The court is lying.",
  ],
  declinePetty: [
    'The court declines. This sounds too heavy for a petty crime. Try something smaller. A fry. A mug. A "k."',
    'Not petty enough. We deal in fries and hoodies here, not feelings. Pick something small and silly.',
    "The court declines to rule on this one. It's real. Let's file something petty instead. A slice? A charger?",
    'No. This is too real for this court. Take it to a friend, kindly. Here, we do the case of the missing pen.',
    'Respectfully declined. This court is for the small stuff. The real stuff deserves a real conversation, and a snack.',
  ],
  pressSustained: [
    'Sustained. The defendant will answer. And will try not to look at the ceiling.',
    'Sustained. Continue. Briefly.',
    'Sustained. The court finds the question fair, if slightly smug.',
    'Sustained. I was about to say it myself.',
    'Sustained. Take that, defendant. Gently.',
  ],
  pressOverruled: [
    'Overruled. The court is not in the mood.',
    'Overruled. Please sit down and think about what you have done.',
    'Overruled. Nice try. Great energy. Wrong.',
    'Overruled. The court has been very patient, and is out of patience.',
    'Overruled. Though I admired the tone.',
  ],
};

/** The Bailiff: officious, emotional about procedure. servePapers uses {P}. */
export const BAILIFF: BailiffLines = {
  allRise: [
    'ALL RISE! The Honorable Judge is entering! Hold your breath!',
    "All rise! For the Honorable Court of Petty Crimes! I've been rehearsing.",
    'RISE! If you are already standing, rise more.',
    'All rise! This is my favourite part. I mean, this is a solemn part.',
    'All rise, please. Quietly. I mean, proudly. I mean, rise.',
  ],
  servePapers: [
    "Knock knock. Papers from {P}. You've been served. I'm so proud of this knock.",
    "You've been served! By {P}! I practised the knock for weeks.",
    "Official papers from {P}. Please accept them. Don't make it weird. It's already weird.",
    'A message for you, from {P}. It is very official. It has a stamp. I stamped it.',
    'Hand-delivered, from {P}. I took the stairs. Two at a time. For you.',
  ],
  order: [
    'ORDER! Order! I said it twice because it is important!',
    'Order in the court! Hush! The Judge is thinking! Or sleeping! Either way, hush!',
    'Silence! Or at least, reduced noise!',
    'Order! Please sit. If you cannot sit, lean respectfully.',
    "ORDER! I've dropped my pen and I'm upset.",
  ],
  nextCase: [
    'Next case! Please step forward. Bring dignity. Or snacks.',
    "Next! And let's try to be a little less petty this time. (Don't.)",
    'The next matter before the court! It is very serious! I cannot say why.',
    "Clerk, the next case! I mean me. I'm the clerk. Next case!",
    'Next case, please. Wipe your feet. Fix your posture. Lower your voice. Thank you.',
  ],
};
