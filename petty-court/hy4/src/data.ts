import { C } from './theme';
import { Crime, FaceSpec, Friend, Sentence } from './types';

const face = (f: Partial<FaceSpec>): FaceSpec => ({
  skin: '#E8B98D', hair: '#2B2233', style: 'messy', eyes: 'dot', mouth: 'flat', extra: 'none', bg: '#F2B84B', ...f,
});

export const YOU: Friend = {
  id: 'you',
  name: 'You',
  short: 'YOU',
  alias: 'The Accused (Probably)',
  job: 'Defendant, plaintiff, juror, whichever',
  blurb: 'Showed up to court with fries and left with a sentence.',
  face: face({ skin: '#F0C79C', hair: '#31253A', style: 'flop', eyes: 'wide', mouth: 'smirk', bg: '#F6ECD6' }),
  color: C.paper,
  bias: 0.6,
  grudge: 0,
  held: 'A general sense that this is about the fries but also not about the fries.',
  catchphrase: "I'd like the record to show I was hungry.",
  plea: {
    guilty: ['Guilty. But with context nobody asked for.', 'I did it. I would do it again, quieter.', 'Guilty, and I have already bought replacements.'],
    notGuilty: ['Not guilty. The timeline is a lie.', 'I plead not guilty and I plead good vibes.', 'Not guilty. I have a witness and it is the fries.'],
  },
  comments: { guilty: ['I know how this looks.', 'The fries have spoken.', 'Fine. But I want it noted that I shared once.'], notGuilty: ['I believe in reasonable doubt and snacks.', 'Let the record show I was elsewhere.'] },
  remembers: ['You have been here before.', 'The court knows your name by heart.'],
};

export const CAST: Friend[] = [
  {
    id: 'milo', name: 'Milo Reyes', short: 'MILO', alias: 'The Magpie', job: 'Collector of other people’s cables',
    blurb: 'Has a drawer. The drawer has your things. He calls it "the archive".',
    face: face({ skin: '#C98F68', hair: '#211B2B', style: 'messy', eyes: 'squint', mouth: 'smirk', extra: 'stubble', bg: '#7CB0F0' }),
    color: C.blue, bias: 0.52, grudge: 2,
    held: 'You called his hoodie "borrowed" in open court.',
    catchphrase: 'Technically, it was in my care.',
    plea: {
      guilty: ['Guilty to the charger. Not guilty to the word "since".', 'I plead guilty with a receipt for a cable I definitely bought in April.'],
      notGuilty: ['Not guilty. Possession is nine tenths of a vibe, not the law.', 'I invoke the Statute of Finders Keepers, unwritten but felt.'],
    },
    comments: {
      guilty: ['I have that exact cable at home. So. Yeah.', 'The archive is not a defence. I know this now.', 'Technically guilty. I hate how that sounds.'],
      notGuilty: ['I vote not guilty on principle and on cables.', 'The chain of custody on this charger is a mess.'],
    },
    remembers: ['This is the third time, Milo.', 'You still have the hoodie, Milo.', 'The archive came up again.'],
  },
  {
    id: 'nadia', name: 'Nadia Okafor', short: 'NADIA', alias: 'Noods', job: 'Snack opportunist',
    blurb: 'Says "I was gonna replace it" like it is a legal doctrine.',
    face: face({ skin: '#8C5638', hair: '#1B1420', style: 'curly', eyes: 'wide', mouth: 'grin', extra: 'hoops', bg: '#E5484D' }),
    color: C.red, bias: 0.74, grudge: 1,
    held: 'Someone ate her birthday fries in 2024. She has not moved on.',
    catchphrase: 'I was gonna replace it!',
    plea: {
      guilty: ['GUILTY! And I was gonna replace it, for the record.', 'I ate them. They were good. I regret nothing except being caught.'],
      notGuilty: ['Not guilty, those fries were community property.', 'I plead the fifth and also I was hungry.'],
    },
    comments: {
      guilty: ['Guilty, obviously, and honestly? Iconic.', 'I would have eaten them too. That is why I vote guilty.', 'The crumbs are on the hoodie. Case closed.'],
      notGuilty: ['Not guilty. Sharing is a construct.', 'I cannot convict a hungry person. I am not a monster.'],
    },
    remembers: ['You said you were gonna replace it last time too.', 'The fry incident has entered the record.'],
  },
  {
    id: 'bex', name: 'Bex Fontaine', short: 'BEX', alias: 'The Bylaws', job: 'Rule lawyer of the group chat',
    blurb: 'Once tabled a motion about who gets the good seat. It passed 5–2.',
    face: face({ skin: '#E3AE86', hair: '#4A2C36', style: 'bob', eyes: 'sharp', mouth: 'flat', extra: 'glasses', bg: '#B79BEF' }),
    color: C.lilac, bias: 0.63, grudge: 0,
    held: 'You never read the minutes. She noticed.',
    catchphrase: 'Point of order.',
    plea: {
      guilty: ['Guilty, provided the court uses the correct spelling of "yoghurt".', 'I concede the fact and contest the framing.'],
      notGuilty: ['Not guilty. The House Rules require a 24-hour notice period.', 'I move to dismiss on a technicality I invented this morning.'],
    },
    comments: {
      guilty: ['Guilty. Section 4, subsection "obviously".', 'The bylaws are clear and I wrote them.', 'I vote guilty and I want it minuted.'],
      notGuilty: ['Not guilty. Procedure was not followed, so nobody was.', 'A mistrial would be more fun, but not guilty will do.'],
    },
    remembers: ['The minutes show a pattern.', 'Section 4 has been invoked before.'],
  },
  {
    id: 'omar', name: 'Omar Haddad', short: 'OMAR', alias: 'On My Way', job: 'Optimist, chronologically',
    blurb: 'Has been en route since the last government.',
    face: face({ skin: '#D9A473', hair: '#33241F', style: 'cap', eyes: 'sleepy', mouth: 'o', extra: 'stubble', bg: '#F2B84B' }),
    color: C.gold, bias: 0.46, grudge: 1,
    held: 'You once said "you’re late" out loud. He heard it in a shower.',
    catchphrase: 'On my way, basically.',
    plea: {
      guilty: ['Guilty. I was on my way in spirit and in a towel.', 'I did say that. I was also, technically, in the shower.'],
      notGuilty: ['Not guilty. Time is a social construct and I am its victim.'],
    },
    comments: {
      guilty: ['Guilty. I have said "on my way" from worse places.', 'I know the feeling of being waited for. Sorry. Guilty.'],
      notGuilty: ['Not guilty, everyone is on their way somehow.', 'I cannot convict a timeline I do not understand.'],
    },
    remembers: ['You waited 40 minutes last time.', 'The shower thing happened again, apparently.'],
  },
  {
    id: 'priya', name: 'Priya Shah', short: 'PRIYA', alias: 'Receipts', job: 'Keeper of screenshots',
    blurb: 'Her photo roll is 60% evidence and 40% pictures of a dog.',
    face: face({ skin: '#B87A52', hair: '#191322', style: 'long', eyes: 'sharp', mouth: 'smirk', extra: 'none', bg: '#76D6AD' }),
    color: C.mint, bias: 0.79, grudge: 0,
    held: 'You deleted a message before she screenshotted it.',
    catchphrase: 'I have the timestamp.',
    plea: {
      guilty: ['Guilty. I have the timestamp and I brought printouts.', 'I plead guilty, but I would like to correct the date in the charge.'],
      notGuilty: ['Not guilty. Exhibit C clearly shows I was holding the dog.'],
    },
    comments: {
      guilty: ['Guilty. Exhibit A has a timestamp of 14:03.', 'The screenshots do not lie and neither do I.', 'I vote guilty and I will be circulating the receipts.'],
      notGuilty: ['Not guilty. The evidence is circumstantial and also blurry.', 'My own screenshot exonerates them. It pains me.'],
    },
    remembers: ['I still have the screenshot from March.', 'This is in the folder, you know.'],
  },
  {
    id: 'danny', name: 'Danny Dolan', short: 'DANNY', alias: 'The Apology', job: 'Golden retriever in a hoodie',
    blurb: 'Pleads guilty to things he did not do, just to keep the peace.',
    face: face({ skin: '#F0C49B', hair: '#A9662C', style: 'flop', eyes: 'wide', mouth: 'teeth', extra: 'freckles', bg: '#7CB0F0' }),
    color: C.blue, bias: 0.84, grudge: 0,
    held: 'Nothing. He forgave you before you did it.',
    catchphrase: 'Sorry! Was it me? Sorry!',
    plea: {
      guilty: ['GUILTY! Sorry! Do you want a hug or a fry?', 'Guilty! I will do the sentence twice if it helps.'],
      notGuilty: ['Not guilty but I am sorry anyway!', 'I plead not guilty and I apologise for pleading.'],
    },
    comments: {
      guilty: ['Guilty! Sorry! Can I help with the sentence?', 'I vote guilty with a heavy heart and a light hoodie.', 'Guilty. Everyone wins because we all get a story.'],
      notGuilty: ['Not guilty! Sorry for saying guilty last time!', 'I believe in second chances! And third ones!'],
    },
    remembers: ['I have apologised for this one already, I think.', 'We are still friends, right?'],
  },
  {
    id: 'suki', name: 'Suki Tanaka-Moss', short: 'SUKI', alias: 'The Poet', job: 'Grudge romantic',
    blurb: 'Describes a stolen fry as "a small orange betrayal".',
    face: face({ skin: '#E6B695', hair: '#191827', style: 'bangs', eyes: 'sleepy', mouth: 'flat', extra: 'none', bg: '#B79BEF' }),
    color: C.lilac, bias: 0.67, grudge: 1,
    held: 'You called her grudge "a bit much". She has a poem about it.',
    catchphrase: 'A small orange betrayal.',
    plea: {
      guilty: ['Guilty. I wanted to be caught. I wanted the scene.', 'Guilty, and I would like to read a statement. It is long.'],
      notGuilty: ['Not guilty. The real crime is how little we say to each other.'],
    },
    comments: {
      guilty: ['Guilty. A small orange betrayal, repeated.', 'The fridge keeps its own ledger. Guilty.', 'I vote guilty because the story deserves an ending.'],
      notGuilty: ['Not guilty. Some debts are meant to be carried.', 'I forgive the crime but not the poetry of it.'],
    },
    remembers: ['I wrote about the last one.', 'The ledger remembers what the group chat forgets.'],
  },
  {
    id: 'gus', name: 'Gus Bell', short: 'GUS', alias: 'The Fridge', job: 'Fridge conspiracy correspondent',
    blurb: 'Believes the yoghurt moved itself. Votes not guilty out of principle.',
    face: face({ skin: '#CE9A72', hair: '#4A3A2A', style: 'beanie', eyes: 'squint', mouth: 'frown', extra: 'stubble', bg: '#76D6AD' }),
    color: C.mint, bias: 0.31, grudge: 3,
    held: 'You said the fridge "was fine". He has notes.',
    catchphrase: 'I’m not saying it was the fridge. I’m saying look at the fridge.',
    plea: {
      guilty: ['Guilty, but the fridge made me do it and I can prove nothing.', 'I plead guilty under protest from the dairy aisle.'],
      notGuilty: ['Not guilty. Ask the fridge. Ask it properly this time.'],
    },
    comments: {
      guilty: ['Guilty. I hate saying that. Check the fridge anyway.', 'The evidence is thin but the yoghurt is gone.'],
      notGuilty: ['Not guilty. Nobody has questioned the fridge.', 'I vote not guilty until someone checks the fridge light.'],
    },
    remembers: ['The fridge incident is still open in my mind.', 'You were there when the yoghurt moved.'],
  },
];

export const ALL = [YOU, ...CAST];
export const byId = (id: string): Friend => ALL.find((f) => f.id === id) || YOU;
export const isFriend = (id: string) => id !== 'you';

export const CRIMES: Crime[] = [
  { id: 'fries', title: 'Ate the last of my fries', short: 'THE FRIES', category: 'Food crimes', icon: 'fries' },
  { id: 'charger', title: 'Has had my charger since March', short: 'THE CHARGER', category: 'Property crimes', icon: 'charger' },
  { id: 'shower', title: 'Said "on my way" from the shower', short: 'ON MY WAY', category: 'Time crimes', icon: 'shower' },
  { id: 'read', title: 'Left me on read for 11 hours', short: 'ON READ', category: 'Digital crimes', icon: 'phone' },
  { id: 'yoghurt', title: 'Moved my labelled yoghurt', short: 'THE YOGHURT', category: 'Food crimes', icon: 'yoghurt' },
  { id: 'aux', title: 'Skipped my song at the aux', short: 'THE AUX', category: 'Cultural crimes', icon: 'aux' },
  { id: 'umbrella', title: 'Borrowed the umbrella, returned a story', short: 'THE UMBRELLA', category: 'Property crimes', icon: 'umbrella' },
  { id: 'spoiler', title: 'Said "nothing happens" about the finale', short: 'THE SPOILER', category: 'Cultural crimes', icon: 'tv' },
  { id: 'seat', title: 'Took the good seat', short: 'THE SEAT', category: 'Crimes of vibe', icon: 'seat' },
  { id: 'thumbs', title: 'Thumbs-upped my 4-paragraph message', short: 'THE THUMBS UP', category: 'Digital crimes', icon: 'phone' },
  { id: 'bill', title: 'Split the bill by head, not by fries', short: 'THE BILL', category: 'Crimes of vibe', icon: 'bill' },
  { id: 'groupchat', title: 'Renamed the group chat something worse', short: 'THE GROUP CHAT', category: 'Digital crimes', icon: 'phone' },
];

export const crimeById = (id: string) => CRIMES.find((c) => c.id === id) || CRIMES[0];

export const SENTENCES: Record<string, Sentence[]> = {
  fries: [
    { title: 'THE FRY TAX', detail: 'Must buy the plaintiff a hot portion of fries, present them warm, and say "these were always yours".', due: 'Before the next hangout', stamp: 'FRIES OWED', upgradeTitle: 'DOUBLE FRY TAX', upgradeDetail: 'Two portions. One must be eaten in front of the court, slowly, while everyone watches.' },
    { title: 'FIRST REFUSAL', detail: 'For seven days, the plaintiff gets first refusal on every shared snack. No negotiation, no "just one".', due: '7 days', stamp: 'SNACK PRIORITY', upgradeTitle: 'FIRST REFUSAL, FOREVER-ISH', upgradeDetail: 'Fourteen days, and the plaintiff may invoke this at any meal, including breakfast.' },
  ],
  charger: [
    { title: 'THE CABLE AMNESTY', detail: 'Return the charger coiled, with a written apology on the back of a receipt.', due: 'Within 48 hours', stamp: 'CABLE RETURNED', upgradeTitle: 'FULL ARCHIVE AUDIT', upgradeDetail: 'Return the charger AND every other cable in the drawer, labelled, with a short inventory.' },
    { title: 'CHARGER CURFEW', detail: 'For one week, any borrowed cable must be back before the borrower’s phone hits 20%.', due: '7 days', stamp: '20% RULE', upgradeTitle: 'CABLE PROBATION', upgradeDetail: 'Two weeks. Milo may not hold any cable that belongs to another person. The court will be watching the drawer.' },
  ],
  shower: [
    { title: 'HONEST ETA BAN', detail: 'For seven days, all ETAs must include a number of minutes AND current activity. No "on my way" from a wet room.', due: '7 days', stamp: 'ETA HONESTY', upgradeTitle: 'LIVE LOCATION, VERBAL', upgradeDetail: 'Fourteen days of announcing your ETA aloud, every four minutes, to whoever is waiting.' },
    { title: 'THE WAITING FEE', detail: 'Must arrive ten minutes early to the next three plans, and say "I am already here" exactly once.', due: 'Next 3 plans', stamp: 'EARLY ONCE', upgradeTitle: 'THE WAITING FEE (DOUBLE)', upgradeDetail: 'Six plans, and a short voiced apology at each arrival. The court finds this funny.' },
  ],
  read: [
    { title: 'FULL REPLY', detail: 'Must reply to the next message from the plaintiff in complete sentences, within one hour, no thumbs up.', due: 'Next message', stamp: 'WORDS USED', upgradeTitle: 'THE FOLLOW-UP', upgradeDetail: 'Must also ask two follow-up questions and use one emoji, chosen by the plaintiff.' },
    { title: 'READ RECEIPTS ON', detail: 'Read receipts stay on for 72 hours. No hiding, no "my phone was dead".', due: '72 hours', stamp: 'SEEN, ACKNOWLEDGED', upgradeTitle: 'PUBLIC READ RECEIPTS', upgradeDetail: 'A week, plus a daily "I have seen your message and I am thinking about it" note.' },
  ],
  yoghurt: [
    { title: 'LABEL RESTORATION', detail: 'Must write the plaintiff’s name on a new yoghurt in capital letters and place it front and centre.', due: 'Before the fridge is opened again', stamp: 'NAME IN CAPS', upgradeTitle: 'THE FRIDGE AUDIT', upgradeDetail: 'Must label every item in the fridge and read the inventory aloud to Gus.' },
    { title: 'DAIRY NON-INTERFERENCE', detail: 'No touching another person’s labelled dairy for ten days. Gus may supervise.', due: '10 days', stamp: 'HANDS OFF', upgradeTitle: 'GUS IS IN CHARGE NOW', upgradeDetail: 'Twenty days. Gus has a clipboard. The court does not fully understand why.' },
  ],
  aux: [
    { title: 'AUX SURRENDER', detail: 'The plaintiff controls the aux for the next two journeys. No reaching for the phone at lights.', due: 'Next 2 journeys', stamp: 'AUX HANDED OVER', upgradeTitle: 'THE PLAINTIFF’S MIXTAPE', upgradeDetail: 'Four journeys, and the defendant must learn one chorus and sing it at the third.' },
    { title: 'ONE SONG PENANCE', detail: 'Must listen to the skipped song, in full, with the plaintiff, and say "good choice" at the end.', due: 'Today', stamp: 'SONG HEARD', upgradeTitle: 'THE FULL ALBUM', upgradeDetail: 'The whole album, in order, with commentary. The court will take notes.' },
  ],
  umbrella: [
    { title: 'DRY RETURN', detail: 'Return one umbrella, dry, opened and closed once in front of the plaintiff to prove it works.', due: 'Before the next rain', stamp: 'UMBRELLA RESTORED', upgradeTitle: 'UMBRELLA + INTEREST', upgradeDetail: 'Two umbrellas, or one umbrella and a handwritten account of the story that was returned instead.' },
    { title: 'THE STORY TAX', detail: 'The story must be told properly, with a beginning, a middle, and an apology at the end.', due: 'Next time it rains', stamp: 'STORY TOLD', upgradeTitle: 'A ONE-ACT PLAY', upgradeDetail: 'The story, performed at the next hangout, with Gus cast as the rain.' },
  ],
  spoiler: [
    { title: 'SPOILER QUARANTINE', detail: 'No speaking about any finale until the plaintiff has finished it, plus one full day of silence afterwards.', due: 'Until further notice', stamp: 'MUM’S THE WORD', upgradeTitle: 'THE SPOILER BAN', upgradeDetail: 'Two weeks, and the defendant must say "I know nothing" whenever the show is mentioned.' },
    { title: 'RECOMMENDATION DEBT', detail: 'Must recommend three shows to the plaintiff and get at least one of them approved.', due: 'This week', stamp: 'RECS GIVEN', upgradeTitle: 'THREE SHOWS, ONE WATCH', upgradeDetail: 'The plaintiff picks one and the defendant must watch the whole first season with them.' },
  ],
  seat: [
    { title: 'SEAT CESSION', detail: 'The good seat is the plaintiff’s for the next three hangs. This is not a negotiation.', due: 'Next 3 hangs', stamp: 'SEAT CEDED', upgradeTitle: 'THE GOOD SEAT ACT', upgradeDetail: 'Six hangs, and the defendant must stand and offer the seat the moment the plaintiff enters.' },
    { title: 'THE CUSHION TAX', detail: 'Must find and bring a second good cushion so nobody has to choose.', due: 'Next hang', stamp: 'CUSHION FOUND', upgradeTitle: 'CUSHION FOR EVERYONE', upgradeDetail: 'A cushion for each juror. The court would like theirs in gold.' },
  ],
  thumbs: [
    { title: 'WORDS, PLEASE', detail: 'Must respond to the 4-paragraph message with at least 4 sentences and one question.', due: 'Before bedtime', stamp: 'PARAGRAPHS ANSWERED', upgradeTitle: 'THE FULL ESSAY', upgradeDetail: 'A reply of equal length, read aloud in the group chat. Bex will check the word count.' },
    { title: 'EMOJI MORATORIUM', detail: 'No standalone thumbs up for 72 hours. Reactions must come with words.', due: '72 hours', stamp: 'THUMBS RETIRED', upgradeTitle: 'EMOJI MORATORIUM, EXTENDED', upgradeDetail: 'A week, and each reaction must be followed by a sentence beginning "What I mean is…"' },
  ],
  bill: [
    { title: 'THE FRIES AMENDMENT', detail: 'Next bill is split by what was eaten. The defendant does the maths and says "fair is fair".', due: 'Next bill', stamp: 'BILL CORRECTED', upgradeTitle: 'THE FRIES AMENDMENT, RETROACTIVE', upgradeDetail: 'Recalculate the last three bills and pay the difference in coins, in a small envelope.' },
    { title: 'ROUNDING AMNESTY', detail: 'The defendant rounds up the next tip and does not mention it, not even once.', due: 'Next meal', stamp: 'TIP ROUNDED', upgradeTitle: 'THE QUIET TIP', upgradeDetail: 'Three meals, and the defendant must say nothing about being generous.' },
  ],
  groupchat: [
    { title: 'NAME RESTORATION', detail: 'Restore the old group chat name and leave it alone for a full week.', due: '7 days', stamp: 'NAME RESTORED', upgradeTitle: 'THE NAMING COMMITTEE', upgradeDetail: 'The plaintiff gets sole naming rights for a month. Bex will minute any objections.' },
    { title: 'ONE NICE PIN', detail: 'Must pin something kind in the group chat and not pin anything else for 72 hours.', due: '72 hours', stamp: 'PINNED, NICELY', upgradeTitle: 'A WEEK OF NICE PINS', upgradeDetail: 'Seven days, one kind pin per day. The court finds this suspiciously wholesome.' },
  ],
};

export const DAMNING_LINES = [
  'The crumbs were still on the hoodie.',
  'It has been March for nine months.',
  'I could hear the shower.',
  'There were four paragraphs. Four.',
  'The label had my name on it. In capitals.',
  'The song was forty seconds in.',
  'It came back damp, but the story was long.',
  'I said "no spoilers" out loud, to their face.',
  'They sat down before I had taken my coat off.',
  'A thumbs up. To my feelings.',
  'I ordered a side salad. Look what that cost me.',
  'The group chat has a new name and none of us chose it.',
];

export const CHATTER = [
  'Priya has filed a motion about the yoghurt',
  'Gus is, once again, watching the fridge',
  'Bex requests the minutes be read aloud',
  'Omar says he is on his way (from somewhere)',
  'Nadia has been seen near a fry carton',
  'Milo refers to your charger as "the archive"',
  'Suki wrote a poem about a small orange betrayal',
  'Danny has apologised to nobody in particular',
  'The Hon. Clementine P. Wiggs calls the court to order',
  'The jury is gossiping in the hallway',
];

export const JUDGE_LINES = [
  'Order! This court deals only in small things.',
  'I have read the evidence. I have felt the evidence.',
  'No hard feelings. Extremely hard rulings.',
  'The bench would like a fry, but will not be taking one.',
  'Petty crimes, proper procedure.',
];

export const NPC_CASE_POOL: { crimeId: string; plaintiff: string; defendant: string }[] = [
  { crimeId: 'yoghurt', plaintiff: 'priya', defendant: 'gus' },
  { crimeId: 'shower', plaintiff: 'bex', defendant: 'omar' },
  { crimeId: 'aux', plaintiff: 'suki', defendant: 'nadia' },
  { crimeId: 'thumbs', plaintiff: 'omar', defendant: 'priya' },
  { crimeId: 'seat', plaintiff: 'danny', defendant: 'bex' },
  { crimeId: 'bill', plaintiff: 'gus', defendant: 'milo' },
  { crimeId: 'groupchat', plaintiff: 'nadia', defendant: 'suki' },
  { crimeId: 'fries', plaintiff: 'milo', defendant: 'nadia' },
  { crimeId: 'seat', plaintiff: 'suki', defendant: 'you' },
  { crimeId: 'read', plaintiff: 'nadia', defendant: 'you' },
  { crimeId: 'spoiler', plaintiff: 'gus', defendant: 'you' },
];

export const HOUSE_RULES = [
  { n: '01', t: 'Petty crimes only', d: 'Charges come from a list of small things. No bodies, no identities, no names that are not already in this court.' },
  { n: '02', t: 'The clerk reads the wording', d: 'Custom sentences are checked by a gentle clerk who crosses out anything personal. About the fries, never about the person.' },
  { n: '03', t: 'The accused always answers', d: 'Every defendant gets a plea, the last word, and an appeal. Nobody is talked about without being talked to.' },
  { n: '04', t: 'Sentences can be appealed', d: 'Appeals can reduce, uphold, or hilariously worsen a sentence. Nothing is final except the fries.' },
  { n: '05', t: 'Photos are exhibits, not people', d: 'A photo is an object or a scene. The shareable picture contains no photo evidence at all, only things drawn here.' },
  { n: '06', t: 'Delete anything, anytime', d: 'Dismiss a case, wipe the record, or pause the court. There are no streaks, no penalties for leaving, and nobody is watching but a cat.' },
];
