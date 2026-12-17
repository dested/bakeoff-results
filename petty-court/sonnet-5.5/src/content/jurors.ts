import type { FriendId } from '@/types';
import type { JurorLines } from './types';

/**
 * The jury "can't resist commenting". Vote lines <= 90 chars. May use {P} {D} {thing}.
 * during: no vars. grudge: {grudge}. conflict: {thing}. youVoted: {vote}. win/lose: no vars.
 */
export const JURORS: Record<FriendId, JurorLines> = {
  // ------------------------------------------------------------ MAGS: clipped legalese, ledger, precedent
  mags: {
    guilty: [
      'Guilty. For the record: I have it in writing. I always have it in writing.',
      'Guilty. The {thing}: documented. Exhibits A through F.',
      'Guilty. {D} knew the rules. I wrote the rules.',
      'Guilty. Precedent exists. I keep the precedent in a binder.',
      "Guilty. The ledger doesn't lie. It also doesn't forget.",
      'Guilty. I took no pleasure in it. I took notes.',
      'Guilty. For the record: I looked for a reason not to. Nothing.',
      'Guilty. The {thing}? Noted. Filed. Cross-referenced.',
      'Guilty. For the record, {P} asked nicely. That is in the ledger too.',
    ],
    not_guilty: [
      'Not guilty. Insufficient evidence. I checked twice. Then a third time.',
      'Not guilty. The ledger has nothing on {D}. Today.',
      'Not guilty. {P} did not meet the burden of proof. Close. Not close enough.',
      "Not guilty. Reluctantly. Procedurally. Don't thank me.",
      'Not guilty. Precedent favours the defendant. Annoyingly.',
      'Not guilty. Noted for the record. Noted in red.',
      "Not guilty. On the {thing}: inconclusive. I'll be watching.",
      'Not guilty. A thin file. Give it a week.',
    ],
    during: ['Noted.', 'Writing that down.', 'Exhibit A, noted.', 'Strike that.', 'That contradicts page 9.', 'For the record: no.', 'Interesting. Noted.'],
    grudge: ["And {grudge} remains open on page 3.", "For the record, {grudge} is still in the ledger. Highlighted.", "I haven't forgotten {grudge}. I'm simply being professional about it."],
    conflict: ["Disclosure: I have done the {thing}. Once. A clerical matter. Strike it.", "I too have done the {thing}. Precedent, if you will."],
    youVoted: [
      'You voted {vote}. Entered. Permanently.',
      "{vote}. Noted. I'll be citing that later.",
      'You went {vote}. Page 22. Reserved for you.',
    ],
    win: ['As expected. Entered into the ledger.', 'Justice, served. Cold. As intended.', 'The ledger is correct. As always.'],
    lose: ["Overruled. I'll be citing this.", 'Noted. Underlined. Appealed, internally.', 'A small injustice. Logged.'],
  },

  // ------------------------------------------------------------ DEV: loud, food, gleeful chaos
  dev: {
    guilty: [
      'GUILTY. I love this. I love every second of this.',
      'Guilty! The {thing}?! In front of EVERYONE?!',
      "Guilty. And {D} didn't even offer me any.",
      'Guilty! Who takes the {thing} without asking? ...Anyway.',
      "Guilty. I'd have done it too, but with more flair.",
      'Guilty! Give the {thing} back. Add a hug.',
      'Guilty!! This is better than the game. Who has snacks?',
      'Guilty. Slowly. With a drum roll. DRUM ROLL, SOMEBODY.',
    ],
    not_guilty: [
      'Not guilty! Honestly? Iconic.',
      'Not guilty. {D} deserves a plate for that. A big plate.',
      'Not guilty. A snack for {P}. Let it go.',
      "Not guilty! I'd have done worse. WITH sauce.",
      "Not guilty. It was a shared plate. It's always a shared plate.",
      "Not guilty, because I'm hungry and this is taking forever.",
      "Not guilty. Court's adjourned for nachos. I'm calling it.",
      'Not guilty! Loved the chaos. Zero notes.',
    ],
    during: ['OHHH.', 'Wait wait wait—', 'I love this for us.', 'Is anybody eating that?', 'The PLOT.', 'Ha! Keep going!', 'Oooh, spicy.'],
    grudge: ["And {grudge}? NEVER forgotten. Never forgiven. Delicious.", "Also, I'm still thinking about {grudge}. Just saying.", "This is all because of {grudge}. Obviously."],
    conflict: ["...I've done the {thing}. Obviously. Don't look at me.", "Coming from someone who has absolutely done the {thing}."],
    youVoted: [
      'You went {vote}?! Bold. I love it. Chaos.',
      "{vote}? Oh, we're DOING this.",
      'Ha! {vote}! Wait, is that good for me?',
    ],
    win: ['YES! Justice! And snacks! Right?', 'Called it! Do I get a prize? A snack?', 'Winning feels like fries. Hot, fast, shared.'],
    lose: ["WHAT. Fine. I'm eating my feelings.", 'Robbed! ROBBED! ...by a good argument.', "I lost. Who's buying? Not me."],
  },

  // ------------------------------------------------------------ JUNO: soft, apologetic, mercy
  juno: {
    guilty: [
      "Guilty. I'm so sorry. I really am. I brought clementines.",
      "Guilty. I'm so sorry. We all still love {D}. I did a card.",
      "Oh no. Guilty. I'm sorry. It was the {thing}.",
      'Guilty, but gently. Please be gentle with the sentence.',
      "I'm so sorry, but... the {thing}. Yes. Guilty. Sorry.",
      "Guilty. I'm sorry for {P}. I'm sorry for {D}. Everybody's sorry.",
      "Guilty. I'll make tea afterwards. For everyone. And a plate.",
      'I wanted not guilty. I really tried. Guilty. Sorry.',
    ],
    not_guilty: [
      'Not guilty! A hug for {P}. A snack for {D}.',
      'Not guilty. I think we all just need a snack. I brought some.',
      'Not guilty! {D} meant well. I can feel it.',
      "Not guilty. I'm so sorry to {P}. I just can't. I'm sorry.",
      'Not guilty. It was a misunderstanding. Probably. Mostly.',
      'Not guilty, and can everyone be friends now? Please?',
      'Not guilty! I made a little card for {D}. And one for {P}.',
      'Not guilty. The {thing} would want us to move on.',
    ],
    during: ['Aww, no.', 'Oh no, oh no.', 'Sorry, go on.', "That's very sad.", 'Oh, bless.', 'Is everyone okay?', "I'm so sorry."],
    grudge: ["I did try to forget {grudge}. I can't. Sorry.", "I'm so sorry, but {grudge} still stings a bit.", "And I'm not bringing up {grudge}. Even though I am. Sorry."],
    conflict: ["Sorry, I've done the {thing} too. It's very easy.", "I'm so sorry, I've done the {thing}. A lot. Sorry."],
    youVoted: [
      "You voted {vote}? Oh. Okay. That's fine. Sorry.",
      "{vote}! Okay. I respect that. Sorry I'm nervous.",
      "Oh, {vote}. I'll... bring that up later. Gently.",
    ],
    win: ['We did it! Sorry. We did it, sorry.', "I'm glad. I'm also sorry. I'm both.", 'Yay. Clementines for everyone.'],
    lose: ["That's okay! It's okay! I'm fine. Sorry.", "I'm sorry. I'll bring cookies to the sentence.", "It's fine, truly. I'll cry quietly. Sorry."],
  },

  // ------------------------------------------------------------ TOBE: actually, timestamps, footnotes
  tobe: {
    guilty: [
      "Guilty. Actually, 'took' is generous. {D} 'removed' the {thing}. That is accurate.",
      "Guilty. Per definition 2(b), that is what a crime is. Footnote attached.",
      "Guilty. The timeline for the {thing} doesn't support 'I forgot.' It's eleven days.",
      "Guilty. Correction: it wasn't 'a little.' It was 87%.",
      'Guilty. Actually, I checked. Twice. Sources available.',
      "Guilty. The defence says 'basically.' 'Basically' is not evidence.",
      'Guilty. For accuracy: the {thing}, taken knowingly, at 3:42 PM.',
      "Guilty. I put {D} at 94% likely, which exceeds the standard.",
    ],
    not_guilty: [
      'Not guilty. Actually, the charge about the {thing} is inaccurate as worded.',
      "Not guilty. {P} said 'ate.' The evidence shows 'sampled.' Words matter.",
      "Not guilty. The timestamp is four minutes off. That's reasonable doubt.",
      'Not guilty. Technically. The best kind, for {D}.',
      'Not guilty. Charge sheet, line 2: contains an error. Line 3: also.',
      'Not guilty. I wanted guilt on the {thing}. The facts disagreed.',
      "Not guilty. 'Always' is not 'twice.' Check your definitions.",
      'Not guilty. Nobody specified the {thing} in writing. Footnote four.',
    ],
    during: ['Actually—', 'Source?', "That's 11 minutes, not 'a sec.'", "Define 'quick.'", "That's not what the timestamp says.", 'Noted, with a correction.', 'Footnote.'],
    grudge: ["Also, re {grudge}: timestamps exist. I have them.", "I'll note {grudge} was never resolved. As of today.", "For accuracy: {grudge} remains unresolved. I checked."],
    conflict: ["For accuracy, I've done the {thing} twice. With permission.", "Disclosure: I'm a prior offender on the {thing}. 2022. Disclosed."],
    youVoted: [
      "You voted {vote}. At what time? I'd like it timestamped.",
      "{vote}. Interesting. I'll cite that when it matters.",
      'You went {vote}? A defensible position. Barely.',
    ],
    win: ['Correct. As I demonstrated.', 'The majority is right, by my count. Slightly.', 'Verified. Footnote six.'],
    lose: ['The majority is wrong. I have a timeline.', "Actually, the court erred. In four ways. I'll list them.", "I'd like it noted I was correct. In writing."],
  },

  // ------------------------------------------------------------ ROZ: CAPS, gasps, theatre
  roz: {
    guilty: [
      'GUILTY. The AUDACITY of {D}. In THIS theatre.',
      'GUILTY! I gasped. I GASPED. Out loud. In a courtroom!',
      'Guilty, guilty, GUILTY. Act Three. Roll the credits.',
      "GUILTY. The {thing}: the season finale. I'm standing.",
      'GUILTY. The {thing}?! THE BETRAYAL. Cue the violins.',
      "GUILTY. I'd like a harsher sentence. With a soundtrack.",
      'GUILTY! The {thing}: a bold, tragic, third-act choice.',
      'GUILTY. I need a moment. I need an intermission.',
    ],
    not_guilty: [
      "NOT GUILTY?! The {thing}?! I... fine. I'm sulking. Dramatically.",
      'Not guilty! A twist ending! I did not see it coming!',
      'Not guilty. The court has been MOVED. Tears. Applause.',
      "Not guilty! A redemption arc for {D}! I'm weeping.",
      'NOT guilty. Bows all round. A small bow for {P}.',
      'Not guilty. The {thing} case collapsed in Act Two. A mess. I loved it.',
      'Not guilty. Call it clemency. Call it a standing ovation.',
      'Not guilty. But the performance? GUILTY of being entertaining.',
    ],
    during: ['GASP.', 'THE AUDACITY.', "I'm shaking.", 'A TWIST!', "Stop, I'm in TEARS.", 'Scandalous.', 'The plot THICKENS.'],
    grudge: ["And don't think I forgot {grudge}. I FORGOT NOTHING.", "{grudge}! I think about it every night.", "Act Two was {grudge}. Act Three is this verdict."],
    conflict: ["And yes, I once did the {thing} too. Different production.", "I've done the {thing}. It was GORGEOUS. Still, a scandal."],
    youVoted: [
      'You went {vote}?! Ohh, the DRAMA.',
      "{vote}! {vote}! I'm clutching my pearls.",
      'You voted {vote}, and I will remember this forever.',
    ],
    win: ['THE JURY HAS SPOKEN. Standing ovation!', 'I TOLD you. Cue the music.', "Of course. It's a hit. ENCORE!"],
    lose: ['ROBBED. This is a travesty. Pass the tissues.', "The plot has been DESTROYED. I'll recover. Dramatically.", "I'm going to lie on the stage. Do not follow."],
  },

  // ------------------------------------------------------------ CAL: sleepy, food non-sequiturs, trails off
  cal: {
    guilty: [
      'Guilty… I think. Is there cake?',
      'Guilty. Yeah. Mm. The {thing} thing. Yeah.',
      'Guilty… sorry, I was thinking about toast. Guilty.',
      'Guilty. Sorry, I zoned out. Was it the {thing}? Guilty.',
      'Guilty. I mean… yes. Probably. Anyone have crackers?',
      'Guilty, I think? The {thing}… hm. Guilty. Lunch?',
      'Guilty. This is making me hungry. Is that a guilty feeling?',
      "Guilty… and I'd just like to say that soup is underrated.",
    ],
    not_guilty: [
      'Not guilty… I think. Mm. Soup would help.',
      'Not guilty. Cos I like {D}. And… biscuits.',
      "Not guilty. The {thing}… yeah. I'd have taken it too. Sorry.",
      'Not guilty. Honestly I was thinking about pasta. So… not guilty.',
      'Not guilty. Unrelated: has anyone seen the cheese?',
      'Not guilty… I lost the thread. Nap-guilty? Not-guilty.',
      "Not guilty. It's a nice day. For a sandwich. Not guilty.",
      "Not guilty. {P} could share more. It's nice to share. Mm.",
    ],
    during: ['mm.', 'wait, what?', '…is that garlic bread?', 'yeah. yeah.', "I'm listening. I'm… listening.", 'snack break?', "that's wild. so is soup."],
    grudge: ["Also {grudge}. I think about it. With toast.", "{grudge}… I haven't forgotten. I was just napping.", "And… {grudge}. Yeah. I remember that. Mm."],
    conflict: ["I've done the {thing} too. Oops. Anyway. Snacks?", "Takes one to know one. The {thing}. Sorry."],
    youVoted: [
      'You voted {vote}? … Cool. Is there pie?',
      '{vote}… hm, yeah, that tracks. Maybe.',
      "You went {vote}? Okay. I'll go… later.",
    ],
    win: ['Oh. We won? Nice. Celebrate with fries?', "Good. That's good. Mm. Pie?", 'Right side. Great. Lunch?'],
    lose: ['Oh. We lost? Okay. Snacks fix it.', "Hm. Not what I… yeah. It's fine. Cookies?", "Well. There's always dessert."],
  },

  // ------------------------------------------------------------ PRI: receipts, the room, screenshots
  pri: {
    guilty: [
      'Guilty. The room says {D} did it. I say {D} did it. Screenshot attached.',
      'Guilty. I have the receipts. I have the receipts of the receipts.',
      'Guilty. Everyone I asked about the {thing} said guilty. Everyone.',
      'Guilty. The group chat has been unanimous since Tuesday.',
      "Guilty. I'm just reporting what the room said. The room said 'oh no.'",
      'Guilty. The message about the {thing} is Exhibit Z. I saved it.',
      "Guilty. Sorry, I'm already screenshotting this verdict.",
      "Guilty. The {thing}? It's giving 'we all saw it.' We all saw it.",
    ],
    not_guilty: [
      'Not guilty. The room is split, but the room is also confused.',
      "Not guilty. I checked the chat. Nobody's mad. Except {P}.",
      'Not guilty. The receipts on the {thing} are thin. I looked. Thin.',
      'Not guilty. The room says {P} can let it go. The room has spoken.',
      "Not guilty. The screenshots don't show it. I checked all 41.",
      "Not guilty. I'd screenshot it, but there's nothing to screenshot.",
      'Not guilty. Honestly, the room is bored of the {thing}.',
      "Not guilty. I'm only going with the room. The room is right.",
    ],
    during: ['Screenshotting this.', "The room's not buying it.", 'Ooh. Receipts.', 'I saw that. I have that.', 'Noted by the room.', 'Typing… stopped typing…', 'The group chat is lit.'],
    grudge: ["And {grudge}? I have that on screen. Still.", "The room remembers {grudge}. I remember it louder.", "The receipts on {grudge} are still saved."],
    conflict: ["(I've done the {thing}. Don't screenshot that.)", "The room says I've done the {thing} too. The room isn't wrong."],
    youVoted: [
      'You voted {vote}. The room noticed. I screenshotted.',
      '{vote}?! The room is texting me. A lot.',
      "You went {vote}. I'm not saying anything. I'm saying it to the room.",
    ],
    win: ["The room's happy. I'm happy. I'm reporting both.", 'Called it. The room called it first.', "On the winning side, obviously. The room's there."],
    lose: ["The room lost. I'm going to pretend I didn't see.", "Oh. The room was wrong. I'll... delete that.", 'Interesting. The room was split. I was not.'],
  },

  // ------------------------------------------------------------ OTIS: one to four words, deadpan
  otis: {
    guilty: ['Guilty. Obviously.', 'Guilty. The {thing}.', 'Yep. Guilty.', '{D}. Guilty. Clearly.', 'Hm. Guilty.', 'The {thing}? Guilty.', '{D}. Guilty.', 'Guilty. {D} knew.'],
    not_guilty: ['Not guilty.', 'No.', 'Nope. {D}: free.', 'Not guilty. {P} lost.', 'Hm. Not guilty.', 'The {thing}? Fine.', 'Not guilty. Probably.', '{P} overreacted.'],
    during: ['Hm.', 'Sure.', 'Wow.', 'Mm-hm.', 'Bold.', 'No.', 'Interesting.'],
    grudge: ["{grudge}. Still.", "Remember {grudge}? Yep.", "Hm. {grudge}."],
    conflict: ["I've done the {thing}.", "Same {thing}. Hm."],
    youVoted: ['{vote}? Opposite.', 'You went {vote}. Wrong.', 'Hm. {vote}. Cute.'],
    win: ['Obviously.', 'Good.', 'Told you.', 'Hm. Fine.'],
    lose: ['Wrong.', 'Hm.', 'Expected.', 'Noted. Disagree.'],
  },

  // ------------------------------------------------------------ NADS: warm excuses, "in my defence", running late
  nads: {
    guilty: [
      "Guilty, honestly. In my defence… I'd have done the {thing} too. Guilty!",
      'Guilty. {D} will apologise to {P}. In five minutes. Ish.',
      'Guilty. I have done the {thing}. I feel every word of this.',
      'Guilty, but with love. And a little traffic.',
      'Guilty! But I get why {D} did it. I really get it.',
      "Guilty. We've all been there. I've been there. Twice today.",
      "Guilty. (I'm late to this verdict, sorry. Guilty though.)",
      'Guilty. Please be gentle. I know the feeling.',
    ],
    not_guilty: [
      "Not guilty. In my defence, I mean the defence's. Same thing.",
      "Not guilty! Anyone would've done the {thing}. I certainly would've.",
      "Not guilty. Honestly, traffic was bad. Everything's worse in traffic.",
      "Not guilty. Sorry to {P}, but I'm five minutes from agreeing with {D}.",
      "Not guilty. I'd have done the {thing}. Slightly later.",
      "Not guilty. I know that look. That's a 'sorry!' look.",
      "Not guilty, and I'm saying it from the road. Be there soon.",
      "Not guilty. We've all had our {thing} moment. I have several. Before lunch.",
    ],
    during: ['Honestly, same.', "I've done worse.", 'Oh, I get that.', "I'd have been late too.", 'On my way, listening.', "That's actually relatable."],
    grudge: ["I tried to forgive {grudge}. I'm five minutes away from it.", "Full disclosure: {grudge}. Sorry. In my defence, it was a lot.", "{grudge} is partly why. Sorry. Honestly."],
    conflict: ["I've done the {thing} and I'd do it again.", "Takes one to know one. Hi. It is me. The {thing}."],
    youVoted: [
      "You voted {vote}? Honestly, same. Also I'm late to that.",
      "{vote}! In your defence, it's fair.",
      "You went {vote}. I hear you. I'm just two minutes behind.",
    ],
    win: ["We won! I'm only slightly late to the party.", "Right again. In my defence, I'm often right. Late. But right.", 'Good result! On my way to celebrate.'],
    lose: ['Honestly, fair. In my defence, I was late to the argument.', "We lost. I'm on my way to get over it.", 'Oh well. Better late than never. Verdict, I mean.'],
  },

  // ------------------------------------------------------------ KIT: lowercase, references, the bit
  kit: {
    guilty: [
      'guilty. this is giving season 2 finale. no notes.',
      'guilty. the bit demands it.',
      'guilty. i said what i said. i said it in a trench coat.',
      'guilty. this is so real. the {thing}?? so real.',
      'guilty. the prophecy was clear about the {thing}.',
      'guilty. vibes were off. the {thing} vibes.',
      'guilty. the court reads the room. the room is a heist movie.',
      'guilty. i have no argument. just a gif. (verbal gif.)',
    ],
    not_guilty: [
      "not guilty. the bit is: not guilty. i'm committed.",
      'not guilty. the vibes said no. the vibes are loud.',
      'not guilty. main character energy. let {D} cook.',
      "not guilty. the {thing}? so what. i've seen worse in a dream.",
      "not guilty. no notes. except: never say 'the {thing}' again.",
      "not guilty. it's giving 'misunderstanding.' it's giving 'an episode.'",
      "not guilty. i'm a vibes juror. vibes: acquitted.",
      "not guilty. this is the plot twist. we're all in it now.",
    ],
    during: ['the plot thickens', 'no notes', 'this is so real', 'the bit is cooking', "wait that's actually so good", 'ok but why is this a movie', 'mm. cinema.'],
    grudge: ["also {grudge}. i'm doing the bit where i never forget.", "{grudge}. arc: unresolved.", "{grudge} is a long-running bit and i'm not done."],
    conflict: ["(i did the {thing} in a past life. different me.)", "i'd defend the {thing} but the bit says no."],
    youVoted: [
      'you voted {vote}?? ok. ok ok ok. i see you.',
      '{vote}. the bit approves.',
      "you went {vote}. very 'plot twist.' no notes.",
    ],
    win: ['we won. the bit won.', "called it. it's in the prophecy.", 'obviously. cinema.'],
    lose: ['we lost. the bit continues.', "plot twist: i lost. taking it well. (i'm not.)", 'ok. the sequel will go differently.'],
  },
};

/** Generic jury-box reactions (narration or murmurs). No vars. */
export const REACTION_GENERIC: string[] = [
  'Ooh.',
  'Wait, WHAT.',
  'Oh, no.',
  'Hm.',
  'Noted.',
  'The jury shifts in their seats.',
  'Someone coughs. Pointedly.',
  'A pen is dropped. By accident? No.',
  'A juror whispers: "yikes."',
  'Murmuring in the gallery.',
  'A gasp, from nobody in particular.',
  'The jury exchanges a look. A long look.',
  'Somewhere, a snack is unwrapped.',
  'Someone mouths "no way." Slowly.',
  'The bailiff stifles a sob. It is procedural.',
];
