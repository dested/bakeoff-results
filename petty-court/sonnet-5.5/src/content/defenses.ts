import type { Category, FriendId, Plea } from '@/types';
import type { PressPrompt } from './types';

/** The accused answering back. First person, absurd, technical, semantic. May use {P} {thing}. */
export const DEFENSE_NOT_GUILTY: Record<Category, string[]> = {
  food: [
    "I didn't 'eat' it. I audited it. Thoroughly. To zero.",
    "It was on a shared table. Shared. Look at the word.",
    "I was protecting it from going cold. Cold food is a tragedy.",
    "{P} offered. Silently. With intent. I read the room.",
    "It was unattended. I attended it.",
    "It was a taste test. A long, honest taste test.",
    "I thought it was abandoned. It had that look.",
    "I took less than I could have. That's restraint. That's character.",
    "The portion was ambitious. I corrected the portion.",
  ],
  time: [
    "I said 'on my way.' I never said which way.",
    "Time is a construct, and a pushy one.",
    "I was en route, spiritually.",
    "'Five minutes' is a range. A generous, open-ended range.",
    "I did leave. It was the arriving that took a while.",
    "My watch and I are in a dispute. The watch is wrong.",
    "I was early. For a different event.",
    "I was already late, so I took the scenic route. That's commitment.",
  ],
  borrow: [
    "I wasn't keeping the {thing}. That was stewardship. Lovingly.",
    "{P} said 'whenever.' This is whenever.",
    "It's on long-term loan. Museums do it all the time.",
    "I forgot it was yours. It looks great at my place.",
    "I was going to return it. I had a plan. The plan was Thursday.",
    "It's a rolling return date. Very modern.",
    "The {thing} looked happy with me. I didn't want to disturb the arrangement.",
    "I haven't kept it. I've simply not given it back. Big difference.",
  ],
  chat: [
    "I didn't leave you on read. I left you on 'reflecting.'",
    "I loved it. I saved my reply for a better moment. It never came.",
    "I replied. Mentally. With a full paragraph.",
    "A rogue thumb cleared the notification. I'm as upset as you.",
    "'k' is a complete sentence where I'm from.",
    "I was giving the message room to breathe.",
    "I typed a reply four times. The fourth was perfect. I deleted it.",
    "I read it at a bad time. Then a worse time. Then a week.",
    'It was four minutes. The first three were context.',
    'I think out loud. Into a phone. Near you. It is a gift.',
    'The mute button was a wellness choice, not a verdict.',
  ],
  plans: [
    "I said 'we should.' I never said 'we will.' Tense matters.",
    "'Hang out' is an aspiration, not a calendar item.",
    "I fully intended to. It's all there in the intending.",
    "I cancelled early. That's basically being on time to not be there.",
    "I didn't flake. I postponed. Indefinitely. Politely.",
    "The 'maybe' was sincere. It just never matured.",
    "My plans changed. My feelings did not.",
    "I put my shoes on. The shoes changed my mind.",
  ],
  space: [
    "That spot looked unclaimed. Spiritually.",
    "I got there first. By a few molecules.",
    "I was only reclining in solidarity with the seat.",
    "I took up exactly the room I needed. I have needs.",
    "The armrest is a shared resource. I shared it. With myself.",
    "I don't respect lines I can't see. Faded paint is a suggestion.",
    "I was holding it for someone. Me. Later.",
    "I was stewarding the surface area. Somebody had to.",
    'I was warming it up for everyone.',
    'Nobody put a name on it. I put mine on it. Mentally.',
  ],
  noise: [
    "It wasn't loud. It was 'present.'",
    "Music is a gift. I was gifting it. To everyone.",
    "I turned it down. To a different number.",
    "The aux was handed to me. In spirit. By the universe.",
    "That wasn't noise. That was ambiance, with confidence.",
    "I hum when I'm happy. You're welcome.",
    "Technically it was in tune with itself.",
    "I was keeping the silence company.",
  ],
  spoilers: [
    "That's not a spoiler. That's context.",
    "I said 'no spoilers' AFTER. It still counts.",
    "I only gave away the ending. The middle is a total surprise.",
    "You'd have found out. Eventually. From someone worse.",
    "It was a vibes spoiler. The details are still safe.",
    "I assumed you'd seen it. Everyone should have.",
    "I was merely reacting. Very early. In advance.",
    "It was in the trailer. I was just reading the trailer. Aloud.",
  ],
  tech: [
    "I didn't change it. I enhanced it.",
    "My phone autocorrected my whole personality.",
    "I was updating it. For the greater good.",
    "My battery was at 1%. I was in survival mode.",
    "It's a cloud thing. Nobody's responsible.",
    "I didn't touch the {thing}. I touched the one next to it.",
    "I read the terms and conditions. This was permitted.",
    "It was an accident. A deliberate one. But still.",
  ],
  manners: [
    "The 'good' mug is a social construct.",
    "I was told 'help yourself.' I helped myself. Thoroughly.",
    "I washed it. A bit. In a thoughtful manner.",
    "Nobody printed the rule. Print the rule.",
    "That's how it's done in at least one country.",
    "It's called being resourceful. It's in the dictionary.",
    "'Rude' is a strong, unhelpful word. I prefer 'bold.'",
    "I meant it as an act of love. A clumsy one.",
    'I was being friendly. In a general, unrequested way.',
  ],
  misc: [
    "That's a different thing, and I'd like that noted.",
    "It was a bit. It got away from me.",
    "I contest the premise, the timing, and the lighting.",
    "I'd like to speak to whoever decided this was a crime.",
    "There's no rule. I looked. For about eight seconds.",
    "My lawyer is a pigeon. They'll be in touch.",
    "It's complicated. By which I mean I'd rather not say.",
    "I plead 'vibes.' Look it up. It's not there. Look harder.",
  ],
};

/** Tiny wrappers that add voice. 2-6 words. Joined to the line with a space. */
export const DEFENSE_FLAVOR: Record<FriendId, { pre: string[]; post: string[] }> = {
  mags: {
    pre: ['For the record:', 'Let the ledger show:', 'Strictly speaking:', 'Without prejudice:'],
    post: ['Write that down.', 'Strike the rest.', 'Entering that in the ledger.', 'That is my statement.'],
  },
  dev: {
    pre: ['Okay, but listen:', 'Bold of you to assume:', 'Hear me out, hear me out:', 'Look, I love this, but:'],
    post: ['Delicious, honestly.', 'I stand by it.', 'Worth it.', 'No regrets. Some regrets.'],
  },
  juno: {
    pre: ["I'm so sorry, but", 'Sorry, sorry, sorry:', 'Oh gosh, okay:', "Please don't be mad:"],
    post: ['Sorry!', "I'm so sorry.", 'I brought snacks.', 'Is that okay? Sorry.'],
  },
  tobe: {
    pre: ["Objection to the word 'did'.", 'Actually,', 'Point of order:', 'Define your terms:'],
    post: ['Cite that.', 'Sources available.', 'That is footnote one.', 'Check the timestamp.'],
  },
  roz: {
    pre: ['LADIES AND GENTLEMEN,', 'Let the record SHOW:', 'Oh, you want DRAMA?', 'I would like to be HEARD:'],
    post: ['CURTAIN.', 'I rest my case. Dramatically.', 'Exit, stage left.', 'Scene.'],
  },
  cal: {
    pre: ['Um… so…', 'Okay so…', 'Wait, sorry, —', 'Is there… okay…'],
    post: ['…anyway, lunch?', 'I forgot the rest.', 'Mm.', 'Is that a snack break?'],
  },
  pri: {
    pre: ['Receipts show:', 'For what it is worth,', 'Just FYI,', 'The room is saying:'],
    post: ['Screenshot that.', 'Check the group chat.', "That's the room's take.", 'Attaching context.'],
  },
  otis: {
    pre: ['Hm.', 'Look.', 'Sure.', 'Well.'],
    post: ['That is it.', 'Done.', 'Next.', 'No notes.'],
  },
  nads: {
    pre: ['In my defence,', 'Okay, but honestly?', 'Gosh, sorry, okay:', "I'm nearly there, but:"],
    post: ['Anyone would have.', "I've been there.", 'Honestly, same.', '(On my way.)'],
  },
  kit: {
    pre: ['ok so', 'this is a bit but', 'hear me out,', 'no notes but'],
    post: ['no notes.', 'this is so real.', 'the bit is canon.', 'i rest my bit.'],
  },
};

export const PLEA_GUILTY: Record<FriendId, string[]> = {
  mags: [
    "Guilty. For the record, I'd have charged me too.",
    'Guilty. Enter it in the ledger. Underline it. I will hold the ruler.',
    "Guilty as charged. The ledger doesn't lie. I trained it not to.",
  ],
  dev: [
    "GUILTY! Yes! I did it! I'd do it again! Is that a plea? That's a plea!",
    "Guilty. It was delicious. That's not an excuse. That's a review.",
    "Guilty!! I'm so sorry. I'm also so full.",
  ],
  juno: [
    "Guilty. I'm so sorry. I'm so, so sorry. I made a card.",
    'Guilty. Sorry. Also: sorry. Can I sit down? Sorry.',
    'I did it. I feel awful. I brought a plant. It is an apology plant.',
  ],
  tobe: [
    "Guilty. Actually, I'd like it noted I'm pleading to the corrected charge.",
    "Guilty. The timeline is as stated. Footnote: I'm not proud.",
    "Guilty. Accurate. Mostly. I'll provide the full timeline for context.",
  ],
  roz: [
    "GUILTY! I'M SO SORRY! I'M ALSO FASCINATED BY MYSELF!",
    "Guilty. I'd like to confess in the rain, please. With a violin.",
    'I DID IT. I did it, and I would like a closing monologue.',
  ],
  cal: [
    'Guilty… yeah. Sorry. I was hungry. It was… there.',
    'Guilty. I think. Is it okay if I plead after lunch?',
    'Guilty. Mm. Sorry. Was there cake involved? Sorry. Guilty.',
  ],
  pri: [
    "Guilty. I have the receipts. I'm attaching them to myself.",
    "Guilty. The room already knows. I screenshotted the room knowing.",
    'Guilty. For what it is worth, I am getting ahead of the story.',
  ],
  otis: ['Guilty.', 'Yep. Guilty.', 'Fine. Guilty.', 'Did it.'],
  nads: [
    'Guilty! In my defence, I am sorry. Both. At once.',
    "Guilty. Sorry, I'm on my way to a better plea. Five minutes.",
    "Guilty, honestly. Anyone would've. Not anyone. Me. I would've.",
  ],
  kit: [
    'guilty. the bit demanded it.',
    'guilty. i did it for the plot.',
    "guilty. no notes. i'd like a montage.",
  ],
};

export const PLEA_NO_CONTEST: Record<FriendId, string[]> = {
  mags: [
    'No contest. I will let the ledger speak.',
    'No contest. Which is not an admission. Which is also not a denial.',
  ],
  dev: [
    "No contest! I'm just here for the verdict and the vending machine!",
    "No contest. I'm too hungry to argue.",
  ],
  juno: [
    "No contest. I'm so sorry. I just don't want to fight.",
    "No contest, and I'm sorry that I'm sorry.",
  ],
  tobe: [
    'No contest. I reserve the right to footnote later.',
    'No contest. Which, technically, is not an admission. Look it up.',
  ],
  roz: [
    "NO CONTEST. I'm too devastated to argue. Cue the strings.",
    "No contest. I'll let the audience decide. They will decide wrong. I will weep.",
  ],
  cal: [
    'No contest… I would rather nap. Let the verdict sort itself out.',
    'No contest. I will just… be here. Mm.',
  ],
  pri: [
    'No contest. The room can take it from here.',
    "No contest. Don't screenshot this. (Screenshot it.)",
  ],
  otis: ['No contest.', "Don't care. Proceed."],
  nads: [
    "No contest. In my defence, I'm just happy to be here. Eventually.",
    "No contest! I'm five minutes from caring.",
  ],
  kit: [
    "no contest. i'm saving the bit for the appeal.",
    'no contest. the vibes have already decided.',
  ],
};

/** The friend as plaintiff, opening statement. <= 110 chars. Vars: {D} {thing}. */
export const PLAINTIFF_STATEMENTS: Record<FriendId, string[]> = {
  mags: [
    'For the record: {D} did the {thing}. I have the dates. I have ALL the dates.',
    'Exhibit A: the {thing}. Exhibit B: {D}. Exhibit C: my patience, now gone.',
    'The ledger shows an apology owed by {D}, re: the {thing}. Plus interest.',
  ],
  dev: [
    "{D} did it. The {thing}. I'm mad. Also thrilled. Mostly mad.",
    "So {D} just… did the {thing}. In front of me. Like I wasn't there. I'M RIGHT HERE.",
    'The {thing}?! {D}!! I would NEVER! (I would. But not to {D}.)',
  ],
  juno: [
    "I'm so sorry to do this, but {D} and the {thing}… it happened. I made tea.",
    "Sorry, sorry. {D} did the {thing}. It stung a little. I'm fine. I brought snacks.",
    'This is so awkward. {D} and the {thing}. Please be gentle. With both of us.',
  ],
  tobe: [
    "Actually, the {thing} incident involved {D}, and not, as claimed, 'the wind.'",
    'At 4:17 PM, {D} did the {thing}. The group chat says 4:20. The group chat is wrong.',
    'The facts: one incident, the {thing}, eleven minutes. I will read them slowly.',
  ],
  roz: [
    'Act One: the {thing}. Act Two: {D}, UNREPENTANT. Act Three: THIS COURT.',
    'I TRUSTED {D}. With the {thing}. I am shaking. I need an intermission.',
    'THE AUDACITY. {D}. The {thing}. In front of EVERYONE. In broad DAYLIGHT.',
  ],
  cal: [
    '{D}… the {thing}. Yeah. That was a thing. Are there snacks in this courtroom?',
    'So… {D} did the {thing}. I was going to eat that. Possibly. After a nap.',
    'I think {D} did the {thing}. I was asleep. But I felt it. Spiritually.',
  ],
  pri: [
    'I have the screenshots. {D} and the {thing}. The room is already talking.',
    "Not to be dramatic, but I've saved 14 screenshots of {D} and the {thing}. Fourteen.",
    "The {thing}, by {D}. I'm just the messenger. The room is the message.",
  ],
  otis: [
    '{D}. The {thing}. Unforgivable.',
    'The {thing}. {D}. Why.',
    '{D}. The {thing}. Fix it.',
  ],
  nads: [
    "I'm the last person to file, I know. But {D} and the {thing}? Even I was on time for this.",
    "In my defence, I'm late to everything. But {D} did the {thing}, and I noticed straight away.",
    "I know. I KNOW. I'm no saint. But {D} and the {thing}? That one is genuinely a lot.",
  ],
  kit: [
    "ok so {D} did the {thing}. this is the pilot. i have notes. the notes are 'no.'",
    "{D} and the {thing}. i've seen this movie. didn't like the ending. i'm filing.",
    'formally: the {thing}. {D}. the prophecy was clear. i am taking it to the council.',
  ],
};

export const PRESS_PROMPTS: PressPrompt[] = [
  { id: 'objection', label: 'Objection!', sub: 'Say it loud. Say it twice.' },
  { id: 'really', label: 'Really?', sub: 'One raised eyebrow, delivered.' },
  { id: 'record', label: 'For the record...', sub: 'Make them say it again.' },
];

/** The defendant cracks under pressure and half-admits. Vars: {P} {thing}. */
export const PRESS_CRACK: Record<Category, string[]> = {
  food: [
    'Okay. Fine. It was more than one. It was a handful. A generous handful.',
    'I may have… sampled. Extensively. There was dipping. Dipping occurred.',
    'Look, I got excited. The {thing} looked so good. Like a promise.',
    "I'd say 'a bite.' The jury would say 'a chapter.'",
  ],
  time: [
    "Alright. I wasn't 'on my way.' I was on my way to being on my way.",
    'Okay. The ETA was aspirational. Hopeful. A bit made up.',
    'Fine, I was still looking for a sock. One sock. It took a while.',
    "It's possible 'five minutes' was an emotional estimate.",
  ],
  borrow: [
    'Alright. I did keep the {thing}. A little longer than a while.',
    "I may have 'accidentally' kept it. On purpose. Nicely.",
    "Okay. It's in my bag. It has been in my bag. It's comfortable.",
    'Fine. I thought you had forgotten. I was hoping you had forgotten.',
  ],
  chat: [
    'Okay. I saw it. I put the phone down gently, as if it might wake.',
    "Fine. I read it. I was in the middle of something. The something was nothing.",
    "I'm not proud. I typed 'haha.' I deleted 'haha.' I left the room.",
    'I was hoping the message would resolve itself.',
  ],
  plans: [
    'Okay. I did not intend to go. I intended to intend.',
    'Fine. I put my shoes on. I took them off. That is the whole story.',
    "I said 'yes' the way you say 'yes' when you mean 'maybe.'",
    'I was hoping it would be rained out. It was not. I rained out.',
  ],
  space: [
    'Okay. I took slightly more than my share. By, like, a third.',
    'The seat was reclined. By me. I was committed.',
    'Fine. I might have seen the line. And parked on it.',
    'It is possible my elbow has ambition.',
  ],
  noise: [
    'Fine. It was loud. It was very loud. It was gorgeously loud.',
    'Okay, I sang along. To the whole thing. With harmonies.',
    "I 'forgot' it was a quiet carriage. Briefly. For an hour.",
    "It's possible I'm louder than I think. A little. A full band.",
  ],
  spoilers: [
    "Okay. I may have said 'oh, you're going to cry.' That was a clue.",
    'It slipped. Like a spoon. A very detailed spoon.',
    'Fine. I gave a hint. A big hint. The hint had a name.',
    "I didn't mean to. My mouth went ahead without me.",
  ],
  tech: [
    'Okay, I might have pressed something. A few somethings.',
    "Fine. I saw the 'Are you sure?' I was, in fact, sure. It was a mistake.",
    "I think I enabled something. I don't know what. Neither does the phone.",
    'It is possible I changed it. At 2 a.m. In a mood.',
  ],
  manners: [
    'Okay. I knew. I knew, and I did it with confidence.',
    'I might have seen the sign. I might have read it. I was feeling bold.',
    'Alright, it was a little rude. A pinch of rude.',
    "I did it, I'm sorry, and I'd like to lie down.",
  ],
  misc: [
    'Fine. It was a bit. The bit went too far. The bit is in the car.',
    "I don't know why I did it. It felt right at the time. In a movie.",
    'Alright. I had a feeling. It was the wrong feeling. But a feeling.',
    'It was supposed to be funnier. I will admit that. In writing.',
  ],
};

/** The defendant doubles down, even funnier. Vars: {P} {thing}. */
export const PRESS_DOUBLE: Record<Category, string[]> = {
  food: [
    "And I'd do it again. In the same order. With ketchup.",
    "I ate it, I enjoyed it, and I've reviewed it. Four stars.",
    "It was delicious. That's what the charge should say: 'Delicious.'",
    'I stand by every bite. I stand by the sauce.',
  ],
  time: [
    "I said 'five minutes.' That's a promise. I kept it. It never said which five.",
    'I arrive when I arrive. The party starts when I do.',
    "Time is relative. I'm a relative. See you soon-ish.",
    "I wasn't late. Everybody else was early. Think about that.",
  ],
  borrow: [
    "And I'll tell you what: it has never been better treated.",
    'It lives with me now. It has a drawer. It is thriving.',
    'The {thing} and I have bonded. I will not be breaking that up.',
    "I'm not returning it. I'm rehoming it. There's a difference.",
  ],
  chat: [
    "I'm a person who replies in a timely manner. 'Timely' is a vibe.",
    "I'll reply when the message is ready. It's not ready.",
    "Everyone's on read to someone. I'm just honest about it.",
    'I replied. In my heart. In a very long, very good message.',
  ],
  plans: [
    "I stand by 'we should.' It's a beautiful phrase. We should use it more.",
    'The plan was never cancelled. It is pending. Forever. Like a good novel.',
    'I am a last-minute person. The last minute is the best minute.',
    'My presence is a surprise gift. You just have not received it yet.',
  ],
  space: [
    'I regret nothing. The spot was perfect. The angle was a gift.',
    "Space is for the taking. That's what space is for. See: space.",
    'I reclined with purpose. I reclined with joy.',
    "I'd do it again. I'd do it better. I'd bring a cushion.",
  ],
  noise: [
    'That was not noise. That was a performance. You were the audience.',
    'I hum because the world is quiet and somebody has to fix that.',
    'Volume is just love, measured.',
    'I would say the kazoo was tasteful. I am saying it. It is said.',
  ],
  spoilers: [
    "It's not a spoiler if it's a pattern. And look: it's a pattern.",
    'Honestly, the ending is better when you know the ending.',
    "I gave you a gift: certainty. You're welcome.",
    'I did you a favour. Two hours of your life, saved.',
  ],
  tech: [
    'That was not a mistake. That was a feature. I enabled it.',
    'The device is fine. The device is thriving. The owner is the problem.',
    "I'm just an early adopter of an idea nobody asked for.",
    "If it's in the cloud, it's everyone's. That's what clouds are.",
  ],
  manners: [
    "'Rude' is subjective. I was being 'direct.'",
    "I regret nothing. I'd say 'sorry,' but it's not in my notes.",
    "That's a house rule. This isn't a house. This is a court. The rules are mine.",
    "Everyone's rude in some capacity. I'm just a professional.",
  ],
  misc: [
    "It's art. I don't expect you to understand. I expect applause.",
    "I'd do it again. I'd do it with a cape.",
    'The bit is canon. The bit has a following.',
    'I rest. I rest in a very smug position.',
  ],
};

/** Counter-accusation about some OTHER petty act of the plaintiff. Lands. Gentle but sharp. Vars: {P} {thing}. */
export const PRESS_ZINGER: Record<Category, string[]> = {
  food: [
    "Funny. {P} took 'one bite' of my dumplings in March. It was nine.",
    "Says the one who took the corner piece of my cake and called it 'neatening.'",
    '{P} ate my last cracker and left the empty box in the cupboard. I said nothing. Until now.',
    '{P} double-dipped at my birthday. Everyone saw it. Everyone.',
  ],
  time: [
    "{P} said 'five minutes' on Thursday. I waited on a corner. In sleet.",
    "{P} said 'two minutes away' in October. Those two minutes are still going.",
    "{P} arrived twelve minutes late to my birthday with a card that said 'Happy Early Birthday.'",
    '{P} reached the cinema after the trailers, the ads, and the first act. Then asked for a recap.',
  ],
  borrow: [
    '{P} borrowed my umbrella in April and returned it in August, folded wrong.',
    '{P} returned my book with a coffee ring on page 40. Mid-sentence.',
    "{P} borrowed my pen at a wedding and signed a contract with it. Mine. The pen.",
    "And the 'quick borrow' of my speaker in June? {P}. Eleven weeks.",
  ],
  chat: [
    '{P} left me on delivered for three days. I counted. I have a calendar.',
    '{P} sent a thumbs-up to my paragraph. A whole paragraph. About a feeling.',
    "{P} replied 'lol' to my news. Then 'sorry.' Then 'lol.' I remember.",
    'Sure. {P} muted me at 9:13 PM on a Sunday. I have a sixth sense.',
  ],
  plans: [
    "{P} said 'I'll try to make it' to MY thing. And did not.",
    "{P} cancelled on my birthday dinner because of 'a thing.' The thing was a cinema.",
    "{P} said 'definitely next weekend.' It was March. Which March? Pick one.",
    "{P} left the group dinner to 'take a call.' The call was dessert.",
  ],
  space: [
    '{P} took the whole bench at the park. In summer. With one coat.',
    "{P} left a bag on the seat next to me and 'forgot' it. For forty minutes.",
    '{P} parked across two spaces at my party. Diagonally. A statement.',
    "{P} moved MY chair at the party and called it 'making room.'",
  ],
  noise: [
    '{P} clapped at the end of a film. Alone. In a cinema. Hands over head.',
    "{P} took the aux at my birthday and played 'one song' for 23 minutes. I timed it.",
    '{P} sang happy birthday to my cake. Alone. At 2 a.m. In the hallway.',
    '{P} sent me fourteen voice notes before breakfast. I counted the breakfast.',
  ],
  spoilers: [
    '{P} told me the ending of a book I was HOLDING. Holding. Page 12.',
    "{P} said 'you'll never guess who it is' and then guessed. Out loud. For me.",
    '{P} wore the finale on a T-shirt. Before the finale.',
    '{P} told me the twist. In a whisper. On purpose. In a library.',
  ],
  tech: [
    "{P} turned my notifications off 'to help.' They were my notifications.",
    "{P} saved my number as 'cat' for a whole year. It's fine. I looked.",
    '{P} used my laptop for a recipe and left 37 tabs open. Thirty-seven. Soup.',
    '{P} set my alarm to a goat sound. I woke up to a goat. A goat!',
  ],
  manners: [
    '{P} ate crisps in a meeting. Like a drum solo. I have never forgotten.',
    "{P} said 'good for you' in a tone. I've thought about the tone.",
    "{P} reorganised my cupboards 'to be helpful.' I haven't found a mug since.",
    "{P} told me my joke 'worked' and then explained why. Twice.",
  ],
  misc: [
    '{P} laughed at my joke after twelve seconds. Twelve. I counted.',
    "{P} told a waiter 'we're fine' while we were not fine. The waiter knew.",
    "{P} said 'no offence' and then offence. I had to sit down.",
    '{P} brought a second sandwich to a first date. For the date. With a pickle.',
  ],
};

/** Quick excuse chips for when the PLAYER is accused. <= 34 chars. The player's own voice. */
export const USER_DEFENSE_CHIPS: string[] = [
  'It was already like that',
  'I was told it was free',
  'A different me did it',
  'My phone was at 1%',
  'I have a witness (a pigeon)',
  "Define 'took'",
  'It was a shared concept',
  "That's not how I remember it",
  'I was framed by the facts',
  'It was the heat of the moment',
  'There was no sign',
  'I thought it was a gift',
  'I plead the vibes',
  'I was hungry. In fairness.',
  "It's called being resourceful",
  'Allegedly',
  'The wind did it',
  'It was a bit that got away',
  'The charge is misspelled',
  'I was on mute',
  'Check the footage',
  'Time zones',
];

/** What the player says aloud when they pick a plea without typing. */
export const USER_PLEA_LINES: Record<Plea, string[]> = {
  guilty: [
    "Guilty. I did it. In my defence: I'd do it again.",
    "Guilty, Your Honour. I'd like to say it was worth it. It was. I'm sorry.",
    'I plead guilty. And a little sorry. Mostly guilty.',
    "Guilty as charged. Be gentle. I'm very good at remorse.",
    'Fine. It was me. A small sentence and a large snack, please.',
  ],
  not_guilty: [
    'Not guilty. Not even a little. Not even a bit.',
    'Not guilty, Your Honour. I was nowhere near it. (I was near it.)',
    'I deny everything. Especially the true parts.',
    'Not guilty. I was framed by the facts.',
    "Not guilty. And I'd like it noted I'm very calm.",
  ],
  no_contest: [
    'I will neither confirm nor deny. Mostly neither.',
    "No contest. I'm here for the sentence, not the drama.",
    'No contest. I choose peace. And snacks.',
    'I decline to contest. Not guilty-tired. Tired-tired.',
    'No contest. The facts can speak. I am going to get a drink.',
  ],
};
