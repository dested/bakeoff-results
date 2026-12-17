import type { Category } from '@/types';
import type { AppealBackfire } from './types';

/** Absurd legal-sounding grounds the player can pick. First person. <= 70 chars. */
export const APPEAL_GROUNDS: Record<Category, string[]> = {
  food: [
    'The fries were a shared concept.',
    "'Ate' was never defined in the charge.",
    'It was already half-eaten when I arrived.',
    'The portion was ambiguous. So was the plate.',
    "I was told 'help yourself.' I helped myself.",
    "The jury was visibly hungry. That's bias.",
    'The accuser took a bite of mine in 2022.',
    'The plate was unattended. It was a plea for help.',
  ],
  time: [
    'My watch was set to a different now.',
    "'Five minutes' is a range. See: all of history.",
    'The charge was filed late. By the plaintiff.',
    'I was en route. Spiritually and also on foot.',
    'The clocks in that room were wrong. All of them.',
    "Time zones. I'd like to speak to a time zone.",
    'I arrived exactly when I meant to. Eventually.',
  ],
  borrow: [
    "It was a 'long-term loan' per verbal agreement.",
    'It looked happier at my place.',
    "The plaintiff said 'whenever.' It's still whenever.",
    "I've been paying storage fees in good vibes.",
    'Possession is nine-tenths of the... something.',
    'I was storing it, not keeping it. Different tab.',
    'The item consented. In spirit.',
  ],
  chat: [
    'Delivered is not Read. Check the settings.',
    'My thumb was on the wrong side of history.',
    'I was composing. Beautiful things take time.',
    "'Seen' is not a verb I agreed to.",
    'My phone was at 1%. The 1% had priorities.',
    'Silence is also an answer. A short one.',
    'The message was ambiguous. So was my reply.',
  ],
  plans: [
    "I said 'we should.' Never 'we will.'",
    'The invite was a suggestion. I took it as one.',
    "I'd put it in the calendar. The calendar disagreed.",
    "My plans changed. The court wasn't informed.",
    'Postponement is not cancellation. See: dessert.',
    "I RSVP'd 'maybe.' Maybes bind neither party.",
    'It was raining in my heart. Rain check, valid.',
  ],
  space: [
    'The spot was unmarked. Spiritually.',
    'I took exactly the room I needed, plus ambition.',
    'The seat was built to recline. I was loyal to the design.',
    'The armrest belongs to no one. I was just first.',
    'I was standing my ground. It was nice ground.',
    'The line was faded. Faded lines are suggestions.',
    'I was reserving it. For me. Later.',
  ],
  noise: [
    "That wasn't noise. That was ambiance, with confidence.",
    'Music belongs to everyone. I held it for a bit.',
    'The volume was a vibe, not a number.',
    "I hum when I'm happy. The court should be happy.",
    'The aux was given to me by the universe.',
    'A kazoo is an instrument. The court has said so.',
  ],
  spoilers: [
    "'Spoiler' is a social construct.",
    "The trailer revealed it first. I'm just the sequel.",
    "I said 'no spoilers' after. It still counts.",
    'I merely reacted. Very early.',
    'It was a vibes spoiler. The details are safe.',
    'I assumed everyone had seen it. Everyone should.',
  ],
  tech: [
    'The phone autocorrected my whole personality.',
    "I enhanced the password. I didn't change it.",
    'My battery was at 1%. I was in survival mode.',
    "The cloud did it. The cloud isn't here to defend itself.",
    'I read the terms and conditions. Briefly. Emotionally.',
    'A rogue update. A rogue thumb. A rogue day.',
  ],
  manners: [
    "The 'good mug' is a social construct.",
    'Nobody printed the rule. Print the rule.',
    'I washed it. A bit. In a thoughtful manner.',
    'It was an act of love, delivered clumsily.',
    "'Rude' is a strong, unhelpful word.",
    'In at least one culture, this is a compliment.',
  ],
  misc: [
    'I contest the premise, the timing, and the lighting.',
    'The bit got away from me. The bit is not here.',
    "My lawyer is a pigeon. They've asked for time.",
    'Insufficient vibes. I have a lot of vibes.',
    'I was framed by the facts.',
    "The court should consider that I'm a lovely person.",
  ],
};

/**
 * Appeals that go sideways. `doubled` doubles the sentence; `contempt` adds a sentence; `crossclaim` brings a counter-case.
 * Vars: {D} {P} {thing}. Keep subject/verb safe for D = "You": past tense or imperative only.
 */
export const BACKFIRES: AppealBackfire[] = [
  // ---- doubled
  {
    kind: 'doubled',
    headline: 'Sentence Doubled. Dignity Intact.',
    text: 'The court found the appeal unexpectedly confident. The sentence is doubled. Two of everything.',
  },
  {
    kind: 'doubled',
    headline: 'Double Trouble, Literally',
    text: 'The appeal over the {thing} was creative and wrong. The sentence now runs twice, but kindly.',
  },
  {
    kind: 'doubled',
    headline: 'Twice the Bow',
    text: 'The grounds were bold. The grounds were also nonsense. Double the sentence. The court regrets the arithmetic.',
  },
  {
    kind: 'doubled',
    headline: 'Doubled, With Great Regret',
    text: 'Appeals have costs. This one cost an extra round of the sentence. The court is sorry. Slightly.',
  },

  // ---- contempt (adds a small sentence)
  {
    kind: 'contempt',
    headline: 'Held in Mild Contempt',
    text: 'The court found the appeal a bit much. A small additional sentence has been added, with love.',
    sentence: { text: "Bow to the nearest door and say 'Your Honour, I overdid it.'", short: 'Bow to a door', effort: 'tiny' },
  },
  {
    kind: 'contempt',
    headline: 'The Gavel Takes Offence',
    text: 'The gavel is sensitive. The gavel requests a small apology, delivered promptly.',
    sentence: { text: 'Send {P} one more apology, shorter than the first. Five words, maximum.', short: 'Five-word apology', effort: 'tiny' },
  },
  {
    kind: 'contempt',
    headline: 'Contempt, of a Cute Kind',
    text: "Wasting the court's time is itself a petty crime. The court has noted it. Gently.",
    sentence: { text: "Text yourself: 'The court was patient.' Read it twice, slowly.", short: 'Note to self', effort: 'tiny' },
  },
  {
    kind: 'contempt',
    headline: 'Contempt of Petty Court',
    text: 'The court was unmoved by the tone, the gestures, and the little bow. A small extra penalty applies.',
    sentence: { text: "Dedicate your next snack to the court. Announce it aloud: 'For the Court.'", short: 'Snack for the court', effort: 'tiny' },
  },

  // ---- crossclaim
  {
    kind: 'crossclaim',
    headline: 'Cross-Claim! {P} Strikes Back',
    text: 'During the appeal, {P} remembered something from last Tuesday. A cross-claim has been filed. The court admires the stamina.',
    sentence: { text: 'Reply to the cross-claim with one apology and one pun. Send both to {P}.', short: 'Apology with a pun', effort: 'small' },
  },
  {
    kind: 'crossclaim',
    headline: 'A Counter-Case Appears',
    text: 'The appeal stirred up an old matter. {P} produced papers. The court is, once again, tired.',
    sentence: { text: "Text {P}: 'Fair play.' And mean it.", short: 'Fair play', effort: 'tiny' },
  },
  {
    kind: 'crossclaim',
    headline: 'Cross-Claim, Served Hot',
    text: '{P} brought receipts and a cross-claim. The court finds both plausible and mildly spicy.',
  },
  {
    kind: 'crossclaim',
    headline: 'The Plot Thickens: Cross-Claim',
    text: 'Appealing over the {thing} revealed a second thing. {P} filed a cross-claim. The court sighs happily.',
    sentence: { text: "Write 'Touche' on a sticky note. Send {P} a photo. Accents optional.", short: 'Touche note', effort: 'tiny' },
  },
];
