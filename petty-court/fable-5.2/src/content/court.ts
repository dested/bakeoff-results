import type { CrimeCat } from './types';

export interface JudgeLines {
  open: string[];
  callPlea: string[];
  callJury: string[];
  verdictIntro: string[];
  guilty: string[];
  notGuilty: string[];
  sentenceIntro: string[];
  served: string[];
  appealOverturned: string[];
  appealUpheld: string[];
  appealBackfire: string[];
  unkind: string[];
  tooSoon: string[];
  settled: string[];
  sealed: string[];
  idle: string[];
  emptyDocket: string[];
}

export interface BailiffLines {
  nudgeFriend: string[];
  nudgeYou: string[];
  delivered: string[];
  summons: string[];
}

export interface YouLines {
  pleaGuilty: string[];
  pleaNotGuilty: string[];
  pleaExcuse: string[];
  juryGuilty: string[];
  juryNotGuilty: string[];
  closing: string[];
}

export interface RecordTitle {
  title: string;
  diagnosis: string;
}

export interface RecordTitles {
  byCat: Record<CrimeCat, RecordTitle[]>;
  litigator: RecordTitle[];
  clean: RecordTitle[];
  acquitted: RecordTitle[];
  hangingJuror: RecordTitle[];
  softJuror: RecordTitle[];
}

export interface CourtRule {
  title: string;
  body: string;
}

export type MemoryKind = 'votedGuilty' | 'sued' | 'rejectedProof' | 'wonAgainst' | 'appealed';

/**
 * The Honourable Judge Crumb. A pigeon. In a wig.
 * Refers to itself as "the court". Solemn about everything, especially crumbs.
 */
export const JUDGE: JudgeLines = {
  open: [
    "All rise. Not you, you're holding the phone.",
    'Court is in session. The Honourable Judge Crumb presiding, from a ledge.',
    'Order. Order! The court will have order, and then possibly a crust.',
    'This is the lowest court in the land. Kindly lower your expectations to match.',
    'Silence in court. The pigeon has put the wig on. This is serious now.',
    'Be seated. The court has flown in specially.',
    'The court will now hear a matter of no importance, with full ceremony.',
  ],
  callPlea: [
    '{D}, you stand accused of {charge}. How do you plead?',
    `{D}. The charge is {charge}. Guilty, not guilty, or "it's complicated"?`,
    'The accused will now plead. Choose your words, {D}. The wig is listening.',
    'On the count of {charge}, the court will now hear from {D}. Your plea, please.',
    '{D}, nobody is tried here without their say. So: say.',
    'The court turns one eye on {D}. It is how pigeons look at things. Your plea?',
    '{D}, the court has read the charge twice and enjoyed it both times. How do you plead?',
  ],
  callJury: [
    'Jury, you may be petty.',
    'Over to the jury. Keep it short. Keep it fair. Keep it funny.',
    'Jurors, your verdicts, please. Grudges may be used but must be declared.',
    'The jury will now deliberate, which is a grand word for typing.',
    'Members of the jury: vote with your conscience. Failing that, vote.',
    'The floor goes to the jury. The ledge stays with the court.',
    'Jury, the court asks only that you be honest, brief and slightly biased.',
  ],
  verdictIntro: [
    'The votes are in. The court has counted them twice, on one foot.',
    'The jury has spoken. The court will now speak louder.',
    'A verdict has been reached. Nobody look at each other.',
    'Silence. The wig is being straightened. That means a verdict.',
    'The court has weighed the evidence. It weighed about as much as a chip.',
    'Having heard both sides, and enjoyed one of them, the court finds...',
    'Brace yourselves. Gently. It is only small claims.',
  ],
  guilty: [
    'GUILTY. {D} is convicted of {charge}. The court coos in disapproval.',
    'Guilty. {D}, the court is not angry. The court is a pigeon. But: guilty.',
    'The court finds {D} guilty of {charge}. Let it be pecked into the record.',
    "Guilty as charged. {D} did it, and now everybody's phone knows.",
    'Guilty. The feathers of justice have settled on {D}.',
    '{D}: guilty. The court has seen statues behave better.',
    'Guilty of {charge}. A dark day for {D}. A fairly normal day for everyone else.',
  ],
  notGuilty: [
    'NOT GUILTY. {D} walks free. The court flaps once, in respect.',
    "Not guilty. {D} leaves without a stain. {P} leaves with the court's sympathy and nothing else.",
    'The court finds {D} not guilty. A good effort, {P}. The breadcrumbs led nowhere.',
    'Not guilty. {P}, the court believes you were annoyed. It cannot convict on annoyed.',
    'Acquitted. {D} is free to go, and so is this pigeon.',
    'Not guilty. Case closed. {P} and {D} are hereby ordered to stay friends.',
    'Not guilty. {D} is innocent, or at least well liked. The court does not ask which.',
  ],
  sentenceIntro: [
    'The court now turns to sentencing, its favourite part.',
    'The punishment must fit the crime: small, and ridiculous.',
    'The sentence. It is silly, it is free, and it is binding.',
    'The court has consulted the great book of sentences. It is mostly doodles.',
    'Sentencing. The court writes these itself, so nobody gets ideas.',
    "The court hereby orders the following. No, you can't swap it.",
    'Justice must be done, and must be seen to be done, ideally by witnesses.',
  ],
  served: [
    'Debt to society: paid in full.',
    'Sentence served. The matter is closed and may not be brought up at parties.',
    'Served. The record is stamped. The stamp is a footprint.',
    'The court is satisfied. The slate is clean. The pigeon is pleased.',
    'Done. This case can never be tried again. Go and be friends.',
    'Served in full. The court thanks the convicted for being a good sport.',
    'Paid. Over. Finished. The court has already forgotten it, on purpose.',
  ],
  appealOverturned: [
    'On appeal: overturned. The court was wrong. The court is a pigeon. It happens.',
    'Appeal granted. The conviction is struck off. The wig is tilted in apology.',
    'The court has looked again, with the other eye. Not guilty after all.',
    'Overturned. The court regrets the error and blames the breeze.',
    'Appeal successful. The record is wiped. The court coughs and looks at a tree.',
    'Reversed. Justice took the long way round, like a pigeon crossing a road.',
  ],
  appealUpheld: [
    'Appeal denied. The verdict stands, as does the pigeon, on one leg.',
    'The court has reviewed its own decision and found it excellent.',
    'Upheld. Nice try. The sentence remains exactly as silly as before.',
    'Appeal heard. Appeal enjoyed. Appeal dismissed.',
    'The court looked again. It was still guilty from every angle.',
    'Denied. The court admires the persistence. It changes nothing.',
  ],
  appealBackfire: [
    'Appeal denied — and the court did not care for it. The sentence grows.',
    'The court has reviewed the case and found it worse than it remembered.',
    'Appeal backfired. The court said there was a risk. There was a risk.',
    'Denied, with extras. Let this be a lesson about poking pigeons.',
    'On reflection, the court was too lenient. This has now been fixed.',
    'The appeal has failed so thoroughly that it has made things worse.',
  ],
  unkind: [
    'Dismissed, gently. This court tries deeds, not people. So: what did they DO?',
    'Not this one. The court hears what somebody did, never what somebody is. Any chip-related incidents?',
    "That is a description of a person, not a crime. The court needs a crime. A small one.",
    'Out of bounds, and kindly meant. Bring the court a deed: a stolen chip, a late arrival, a missing charger.',
    "The court can't take that one. Try again with something they actually did. Like the fries.",
    'The court only does small and silly. That is neither. Got anything about snacks?',
    'Declined at the door. The wig is for deeds only. What did they DO?',
    'No, and the court says so fondly. Charge the act, never the friend.',
  ],
  tooSoon: [
    'One case per friend at a time. This is a court, not a pile-on.',
    'That friend already has a case open. One trouble at a time.',
    "Steady. They are already in the dock. The court doesn't do second helpings.",
    'There is a case in progress against that one. Queue here. It is a queue of one.',
    'Patience. One trial per friend. Even pigeons take turns at the bread.',
    'Not yet. Finish the first one. The court only has the one wig.',
  ],
  settled: [
    'Settled out of court. The clerk has recorded it as a hug.',
    'Case dropped. No verdict, no sentence, no hard feelings. The court approves.',
    'The parties have made up. The court is pretending to be disappointed.',
    'Withdrawn. Peace has broken out. The pigeon will find something else to do.',
    `Settled. Filed under "they sorted it out like adults, weirdly".`,
    "Hugged out. The court is not crying. Pigeons can't. It is dust.",
  ],
  sealed: [
    'Struck from the record. The court never heard it, and neither did you.',
    'Sealed. No questions asked. The court asked none and has none.',
    'This case no longer exists. The court has eaten the paperwork.',
    'Removed, by right of the accused. That right needs no reason.',
    'Gone. What case? The court is just a bird on a ledge.',
    "Struck off, as is anyone's right. The court has moved on and suggests the same.",
  ],
  idle: [
    'The court was once shooed out of a bakery. It holds no grudge. It holds several.',
    'The wig is real. The court will not say whose.',
    'The court has never lost a staring contest with a statue.',
    'Bread is not a bribe. Bread is a courtesy. The court accepts courtesies.',
    'The court sat on a bench long before it sat on the bench.',
    `Somebody, somewhere, has just texted "on my way". The court can feel it.`,
    `The court reminds all parties that "I was going to" is not a defence.`,
    'The court nods as it walks. This is called agreeing with oneself.',
    'No case is too small. Several have been too big. The court sent those away.',
    "The court's gavel is a very small stick. It is taken very seriously.",
    'The court does not take sides. It takes crumbs.',
    'It has been quiet. Suspiciously quiet. Who has your charger?',
  ],
  emptyDocket: [
    'Nothing on the docket. Either everyone is behaving, or nobody has checked the fridge.',
    'No cases in session. The court is using the time to look at a puddle.',
    'All quiet. Surely somebody has wronged you. Think. Think about your snacks.',
    'The docket is empty. The court finds this hard to believe.',
    'No open cases. Mo has gone for a walk. He will be back in a week.',
    'Peace in our time. The court gives it until lunch.',
    'Court is idle. Has anyone borrowed anything from you lately? Have a look around.',
  ],
};

/**
 * Bailiff Mo. A snail. Slow, polite, never gives up.
 */
export const BAILIFF: BailiffLines = {
  nudgeFriend: [
    "Mo has been trying to ring {D}'s doorbell since Tuesday. It is quite high up.",
    'Mo is on his way to {D}. He set off on Monday. He has passed the plant pot.',
    "Mo has knocked on {D}'s door. Softly. He will knock again in an hour.",
    'Mo reports that {D} has seen him through the window. He waved. He is still there.',
    'Mo left {D} a polite note. It took him all morning to write. It says "please".',
    '{D} can outrun Mo. Everybody can. It has never once helped.',
  ],
  nudgeYou: [
    "Mo popped by about your sentence. No rush. He doesn't know the word.",
    `Mo left a note: "Whenever you're ready. I'll be nearby. Leaving takes me ages."`,
    'Your sentence is still open. Mo says take your time. He certainly will.',
    'Mo is at your door. He is happy to wait. He brought a leaf.',
    'A gentle word from Mo: the sentence is still there, if you fancy it today.',
    'Mo says hello. He also says "sentence", but mostly hello.',
  ],
  delivered: [
    'Mo has arrived with proof of service. He apologises for the delay.',
    'Proof of service, delivered by hand. Well. By snail.',
    'Mo has brought proof. He carried it the whole way himself. It is slightly damp.',
    'A delivery from Mo: sentence served. He saw it with both eyes, one at a time.',
    'Mo reports that the sentence was served. He watched. He found it "very moving".',
    'Proof has arrived. Mo set off with it yesterday, to be on time. He is very organised.',
  ],
  summons: [
    "You've been served. Sorry it took a while.",
    "Mo is here with a summons. He's very sorry. He would tip his hat, but it's a shell.",
    'A summons, delivered by Mo. He left on Thursday. He says the hallway was lovely.',
    'You are summoned to court. Mo asks if now is a good time. He can come back. Slowly.',
    "Papers for you. Mo says it's nothing personal, and also: nice doormat.",
    'Mo has served you papers. He has also left a small shiny trail. Sorry about that.',
  ],
};

/**
 * Tap-to-send lines for the player.
 */
export const YOU_LINES: YouLines = {
  pleaGuilty: [
    'Guilty. It was me. It was always going to be me.',
    "Guilty. I've been waiting weeks for somebody to notice.",
    "I did it. No excuse. Please sentence me before I think of one.",
    'Guilty. I throw myself on the mercy of the pigeon.',
    "Yes. All of it. Even the part you haven't found out about yet.",
    'Guilty. I knew it was wrong. I did it at a normal walking pace.',
  ],
  pleaNotGuilty: [
    "Not guilty. I've never seen {thing} in my life.",
    'Not guilty. I was at home, being a wonderful person.',
    'Not guilty. This is a set-up, and I demand to see the pigeon.',
    "Not guilty. My first witness is me. I think I'm great.",
    "Not guilty. I couldn't pick {thing} out of a line-up.",
    "Not guilty. I was framed. I don't know who by, but they're in this chat.",
  ],
  pleaExcuse: [
    'Guilty, but it was funny at the time.',
    'Guilty, but I meant well, which should count for at least half.',
    'Guilty, with an explanation. The explanation is "I forgot".',
    'Guilty, but in my defence, I did not expect anyone to check.',
    'Guilty, but I was going to fix it. I had a whole plan. It was for later.',
    "Guilty, but have you considered that I've had a long week?",
  ],
  juryGuilty: [
    'Guilty. I say this with love, and a little bit of glee.',
    'Guilty. {D}, I adore you. Go and serve your sentence.',
    'Guilty. The defence was creative. So is the sentence, I hope.',
    "Guilty. I've watched {D} do this with my own eyes.",
    'Guilty. Somebody has to say it. I volunteer.',
    'Guilty. Not even close. Sorry, {D}.',
    'Guilty. Mostly because I want to see the snail get involved.',
    'Guilty. I was undecided until {D} started talking.',
  ],
  juryNotGuilty: [
    "Not guilty. I've done worse this week.",
    'Not guilty. {D} seems sorry enough already.',
    'Not guilty. The evidence was mostly sighing.',
    'Not guilty. Let {D} live.',
    'Not guilty. This court has bigger fries to... no. Smaller. Smaller fries.',
    'Not guilty. I refuse to convict on a hunch, even a correct one.',
    'Not guilty. {D} did it, probably, but with good intentions.',
    "Not guilty. I'm saving my guilty vote for something juicier.",
  ],
  closing: [
    "I don't want revenge. I want justice. And a small amount of revenge.",
    '{D} knows what happened. I know what happened. Now you all know.',
    'I ask the jury to remember {thing} in happier times. Before {D}.',
    "I'm not angry. I'm just a person with a very specific grievance and a phone.",
    'Let the record show I was nice about this for at least a day.',
    'I rest my case. {D}, you can still say sorry. It will not help, but you can.',
  ],
};

/**
 * What a record says about a person. Clerk-of-the-court voice, affectionate.
 * Written without pronouns so they fit anybody.
 */
export const TITLES: RecordTitles = {
  byCat: {
    food: [
      {
        title: 'Career Snack Criminal',
        diagnosis: 'Regards every plate within reach as a shared plate, and has excellent reach.',
      },
      {
        title: 'The Wandering Fork',
        diagnosis: 'Has never ordered dessert and has never gone without it.',
      },
    ],
    late: [
      {
        title: 'Chronologically Creative',
        diagnosis: 'Lives in a time zone of one. Always arrives in the end, and always delighted to be there.',
      },
      {
        title: 'Estimated Arrival: Unknown',
        diagnosis: 'Believes "five minutes" is a mood. Worth the wait, which is fortunate.',
      },
    ],
    borrowed: [
      {
        title: "Curator of Other People's Things",
        diagnosis: 'Runs a small private museum of borrowed items. Everything in it is beautifully looked after.',
      },
      {
        title: 'Honorary Lost Property Office',
        diagnosis: 'Fully intends to give it back, and has fully intended to since spring.',
      },
    ],
    texting: [
      {
        title: 'Reader of Messages, Replier to Few',
        diagnosis: 'Sees everything, answers eventually, and writes excellent replies entirely in the head.',
      },
      {
        title: 'Correspondent at Large',
        diagnosis: 'Texts in a style found nowhere else. The court has twice needed an interpreter.',
      },
    ],
    spoilers: [
      {
        title: 'Enemy of Suspense',
        diagnosis: 'Can hold a plot twist about as long as a hot plate. Does it out of love.',
      },
      {
        title: 'Walking Plot Summary',
        diagnosis: 'Has given away four endings this year, each one out of pure joy.',
      },
    ],
    home: [
      {
        title: 'Menace of the Shared Kitchen',
        diagnosis: 'Leaves a small, traceable trail through every room. It does make the place feel lived in.',
      },
      {
        title: 'Domestic Outlaw',
        diagnosis: 'Believes pans soak themselves clean, and is waiting patiently for proof.',
      },
    ],
    vibes: [
      {
        title: 'Repeat Vibe Offender',
        diagnosis: 'Has never once read a room, and has livened up nearly all of them.',
      },
      {
        title: 'Agent of Mild Chaos',
        diagnosis: 'Things happen when this one is about. Mostly loud things. Mostly welcome.',
      },
    ],
    promises: [
      {
        title: 'Maker of Ambitious Plans',
        diagnosis: 'Says yes to everything with a full heart, and only later meets the calendar.',
      },
      {
        title: 'The Eternal Rain Check',
        diagnosis: 'Sincerely means it every single time. Attendance may vary.',
      },
    ],
  },
  litigator: [
    {
      title: 'Vexatious Litigant (Beloved)',
      diagnosis: 'Has filed more cases than everyone else put together. The court knows the handwriting.',
    },
    {
      title: 'Frequent Flyer of the Court',
      diagnosis: 'Sues early, sues often, and has a favourite seat in the gallery.',
    },
    {
      title: 'Plaintiff in Residence',
      diagnosis: 'Lets nothing slide. The court keeps a perch free for this one.',
    },
  ],
  clean: [
    {
      title: 'Suspiciously Clean',
      diagnosis: 'No convictions. The court is not saying anything. The court is just looking.',
    },
    {
      title: 'Model Citizen (Unverified)',
      diagnosis: 'A spotless record. Either a saint or very, very good at it.',
    },
    {
      title: 'Not Yet Caught',
      diagnosis: 'Nothing on file. Mo has been asked to keep an eye out. He has two, on stalks.',
    },
  ],
  acquitted: [
    {
      title: 'The Great Escaper',
      diagnosis: 'Keeps getting charged and keeps walking free. Juries simply like this one.',
    },
    {
      title: 'Slippery, Allegedly',
      diagnosis: 'Accused often, convicted never. The court has stopped asking how.',
    },
    {
      title: 'Friend of the Jury',
      diagnosis: 'Has charmed every jury so far. The court suspects snacks were involved.',
    },
  ],
  hangingJuror: [
    {
      title: 'Guilty Until Proven Guilty',
      diagnosis: 'Votes guilty before the charge has finished being read. It does keep things moving.',
    },
    {
      title: 'No Mercy, No Notes',
      diagnosis: 'Has yet to meet a defendant worth acquitting. Fair, in the sense of treating everyone the same.',
    },
  ],
  softJuror: [
    {
      title: 'Patron Saint of Second Chances',
      diagnosis: 'Votes not guilty nearly every time. Defendants ask for this juror by name.',
    },
    {
      title: 'Soft Touch of the Court',
      diagnosis: 'Believes every excuse, including the bad ones. The world could use more of it.',
    },
  ],
};

/**
 * The bylaws. These are the real safeguards the app enforces, in this order.
 */
export const RULES: CourtRule[] = [
  {
    title: 'Deeds, not people',
    body: 'This court only hears what somebody DID: the fries, the lateness, the charger. Cases about looks, bodies, identity, family, money or health are thrown out at the door, before the pigeon even looks up.',
  },
  {
    title: 'The court writes the sentences',
    body: 'The plaintiff never picks the punishment. Every sentence comes from the court, and every one is small, silly, free and survivable in public.',
  },
  {
    title: 'Nobody is tried without their say',
    body: 'The accused always pleads before a single juror votes. Even a pigeon knows there are two sides to a chip.',
  },
  {
    title: 'No pile-ons',
    body: 'One open case per friend at a time. If somebody is already in the dock, everyone else waits their turn.',
  },
  {
    title: 'The off switch',
    body: 'The accused can strike any case from the record, no questions asked, and it vanishes for everyone. The court will not ask why, and neither may anyone else.',
  },
  {
    title: 'Settle out of court',
    body: 'Either side can drop a case at any time. The court officially records it as a hug.',
  },
  {
    title: 'Served means over',
    body: 'Once a sentence is served, the debt is paid and the case can never be tried again. Every record must also list one redeeming quality, by order of the court.',
  },
  {
    title: 'What happens in court stays on this phone',
    body: 'No accounts, no server: nothing leaves unless you share a verdict yourself. Also no streaks, and no scores for cruelty. That would be a different, worse app.',
  },
];

/**
 * Phrasings of the {memory} token. Second person, lower case, fits after "that" / "when" / "because".
 */
export const MEMORY: Record<MemoryKind, string[]> = {
  votedGuilty: [
    'you voted against me over {thing}',
    'you voted to convict me over {thing}',
    'you called me guilty over {thing}',
  ],
  sued: [
    'you took me to court over {thing}',
    'you set a pigeon on me over {thing}',
    'you filed actual paperwork about {thing}',
  ],
  rejectedProof: [
    'you rejected my proof over {thing}',
    'you sent my proof back over {thing}',
    'you made me redo the sentence for {thing}',
  ],
  wonAgainst: [
    'you beat me in court over {thing}',
    'you won that case about {thing}',
    'you got me convicted over {thing}',
  ],
  appealed: [
    'you appealed the verdict on {thing}',
    'you fought the verdict on {thing}',
    'you hauled {thing} back to court',
  ],
};
