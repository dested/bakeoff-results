export const PLEA_VOICE: Record<string, { open: string[]; close: string[] }> = {
  mara: {
    open: ['This is a hostile environment.', 'For the record —', 'I would like that noted.', 'Objection, and then some:'],
    close: ['I would like that noted for the record.', 'And that is my whole position.', 'I rest. Dramatically.', 'Somebody write that down.'],
  },
  dev: {
    open: ['Legally speaking — and I use that loosely —', 'Here is the nuance:', 'I want to be careful with words:', 'Consider the framing:'],
    close: ['That is my position. It is a reasonable one.', 'I am not saying I am right. I am saying it is defensible.', 'That is the whole argument.', 'I will take that on notice.'],
  },
  priya: {
    open: ['Noted.', 'Answer:', 'One thing:', 'Briefly:'],
    close: ['k.', 'Next.', 'That is all.', 'Moving on.'],
  },
  toby: {
    open: ['Okay but hear me out:', 'So, thinking about it:', 'Genuine question:', 'Here is my honest read:'],
    close: ['That is my honest thinking!', 'I stand by the thinking.', 'Anyway. Hot sauce.', 'I will do better. Probably.'],
  },
  sana: {
    open: ['As a citizen of the public square,', 'For the public record,', 'With respect to the room,', 'Civically speaking:'],
    close: ['I rest. Loudly.', 'The public deserves to know.', 'That is my considered civic position.', 'I will be available for questions.'],
  },
  ben: {
    open: ['Right, right, so —', 'Okay so, look:', 'Before anything:', 'Quick context:'],
    close: ['I will transfer you my apology tomorrow.', 'Sorry to everyone. Including you.', 'I swear on it.', 'That is me trying.'],
  },
  cleo: {
    open: ['Wait, which case?', 'Hold on, I have a photo of this:', 'Actually —', 'One second, I was filming:'],
    close: ['Anyway. Look at this photo.', 'I will send it later.', 'That is my testimony.', 'I have forty angles on this.'],
  },
  gus: {
    open: ['Objection. Also,', 'Right, so:', 'Listen:', 'Here is the thing:'],
    close: ['I was right.', 'And that is that.', 'No further questions. Loudly.', 'Case closed, as far as I am concerned.'],
  },
  rue: {
    open: ['No.', 'Short version:', 'Honestly:', 'One word:'],
    close: ['Moving on.', 'That is it.', 'Next case.', 'Done.'],
  },
  nan: {
    open: ['So, story time —', 'Before I answer:', 'This reminds me of a bridge:', 'Quick detour:'],
    close: ['Which reminds me of a bridge.', 'That is the long version.', 'I will get there eventually.', 'Anyway. Verdict.'],
  },
}

export const JURY_LINES: Record<string, { guilty: string[]; notGuilty: string[]; lean: string[] }> = {
  firebrand: {
    guilty: ['Guilty. Obviously. The feeling was correct.', 'Guilty, and I had the feeling first.', 'Guilty. I want that on the record.'],
    notGuilty: ['Not guilty. But only because the chips were cold.', 'Not guilty, and I am annoyed about it.', 'Acquitted. This hurts me.'],
    lean: ['I am undecided and it is ruining my afternoon.', 'Could go either way. I am enjoying this.'],
  },
  pedant: {
    guilty: ['Guilty, on a technicality I prepared in advance.', 'Guilty. The definition supports it.', 'Guilty, subject to one clarification.'],
    notGuilty: ['Not guilty. The term is contestable.', 'Acquitted. The framing was unfair.', 'Not guilty, and I have notes.'],
    lean: ['I require more information. I always require more.', 'Abstaining on principle.'],
  },
  magistrate: {
    guilty: ['Guilty.', 'Guilty. Next.', 'Guilty. That is the verdict.'],
    notGuilty: ['Not guilty. Next.', 'Acquitted.', 'Not guilty. That is all.'],
    lean: [' undecided.', 'Hmm.'],
  },
  optimist: {
    guilty: ['Guilty! But I understand why.', 'Guilty, and I forgive him privately.', 'Guilty. He meant well. He did not mean well enough.'],
    notGuilty: ['Not guilty. He meant well. He always means well.', 'Acquitted. I trust him. I trust too much.', 'Not guilty, and I am happy about it.'],
    lean: ['I do not know, and that is fine.', 'Either way, everyone is fine.'],
  },
  moralist: {
    guilty: ['Guilty. As a citizen, I am concerned.', 'Guilty. The public note is on the record.', 'Guilty, and I will be watching.'],
    notGuilty: ['Not guilty. But the room should know.', 'Acquitted. Civically, I am unimpressed.', 'Not guilty. On civic grounds.'],
    lean: ['Undecided. The public is undecided.', 'I require a statement from the accused.'],
  },
  follower: {
    guilty: ['Guilty. Sorry. Sorry to everyone.', 'Guilty, whatever the room says.', 'Guilty. I apologize for the guilt.'],
    notGuilty: ['Not guilty. Sorry.', 'Acquitted. Sorry to both sides.', 'Not guilty, and I feel bad about it.'],
    lean: ['I will vote with the majority. Sorry.', 'Undecided. Genuinely.'],
  },
  abstracted: {
    guilty: ['Guilty. I have photos.', 'Guilty. Wait, was there a case?', 'Guilty. Anyway.'],
    notGuilty: ['Not guilty. Hold on, what was the charge?', 'Acquitted. I was looking at a sunset.', 'Not guilty. Sorry, which one was it?'],
    lean: ['Undecided. I got distracted by the light.', 'Hmm? Oh. Right. Undecided.'],
  },
  loud: {
    guilty: ['GUILTY. Loudly. For the record.', 'Guilty and I will hear no arguments.', 'GUILTY. That is my considered view.'],
    notGuilty: ['Not guilty and I will hear no arguments.', 'Acquitted. Loudly.', 'Not guilty. Anyone disagree can say it quietly.'],
    lean: ['Undecided, but confident about it.', 'I am between things. Loudly.'],
  },
  dry: {
    guilty: ['Guilty.', 'Guilty. Obviously.', 'Guilty. That is the comment.'],
    notGuilty: ['Not guilty. Obviously.', 'Acquitted. Next.', 'Not guilty. Four words. Done.'],
    lean: ['Undecided.', 'Hmm. No.'],
  },
  wanderer: {
    guilty: ['Guilty. So, story time —', 'Guilty, and I have a bridge analogy.', 'Guilty. Which reminds me of a detour.'],
    notGuilty: ['Not guilty. Which reminds me of a bridge.', 'Acquitted. I got lost on the way here.', 'Not guilty. Short story.'],
    lean: ['Undecided. I took a shortcut to get here.', 'Hmm. Let me think out loud.'],
  },
}

export const BENCH_OPENING = [
  'The Bench acknowledges the charge. The Bench acknowledges that none of this matters.',
  'The Bench has read the charge. The Bench has opinions about the charge.',
  'Court is convened. Room 4B. The jury has been fed.',
  'The Bench notes the charge and the general atmosphere of the group chat.',
]

export const BENCH_CLOSING_GUILTY = [
  'The Bench finds the charge proven. Not because it matters. Because it is on the record.',
  'The Bench finds for the complainant. The grievance is entered into the Book.',
  'Guilty. The Bench reminds the parties that nobody is going to apologise, but the record will show they could have.',
]

export const BENCH_CLOSING_NOTGUILTY = [
  'The Bench finds the charge not proven. The grievance remains. That is life.',
  'Not guilty. The Bench notes that the complainant is still annoyed, and the Bench understands.',
  'Acquitted. The Bench suggests the parties eat something together and say nothing.',
]

export type AppealKind = 'granted' | 'denied' | 'backfire'

export const APPEAL_LINES: Record<AppealKind, { headline: string; body: string; bench: string }> = {
  granted: {
    headline: 'APPEAL GRANTED',
    body: 'The Bench hears the appeal. The sentence is reduced. One step is removed, and the Bench says nothing about why.',
    bench: 'The Bench grants the appeal. The jury is annoyed. The Bench is unbothered.',
  },
  denied: {
    headline: 'APPEAL DENIED',
    body: 'The Bench denies the appeal. The sentence stands. One step is added, for the audacity of asking.',
    bench: 'The Bench denies the appeal and adds a step. The Bench calls this "procedural hygiene".',
  },
  backfire: {
    headline: 'APPEAL BACKFIRES',
    body: 'The appeal backfires. The Bench is amused. The sentence is doubled, and the jury has comments.',
    bench: 'The Bench finds the appeal itself a minor nuisance. The sentence is doubled. The jury has notes.',
  },
}

export const GROUND_RULES = [
  {
    title: 'The Bench hears what people did.',
    body: 'Not how they look, not their body, not their family, not anything they cannot change. Those charges are struck before they reach a jury.',
  },
  {
    title: 'Sentences are silly on purpose.',
    body: 'Every sentence is restorative and slightly absurd. Return the charger. Write the note. Buy the round. Nothing here is meant to humiliate anybody.',
  },
  {
    title: 'You can always stop.',
    body: 'Drop a charge, make up, or forgive at any point. The grudge clears and the Book says so. Nobody is keeping a permanent score.',
  },
  {
    title: 'No streaks, no ads, no invites.',
    body: 'There is no daily bonus, no leader board that shames you, and no "invite five friends to continue". This is a courthouse, not a casino.',
  },
  {
    title: 'The jury is friends, not enemies.',
    body: 'They vote in character and they remember, but they are on your side. The worst a sentence can be is three steps and a coffee.',
  },
]

export const STRICKEN_LINES = [
  'The Bench strikes that charge. The Bench does not hear charges about how someone looks, their body, their family, or anything they cannot change. Pick something they actually did.',
  'Struck. That one is about a person, not a thing they did. The Bench would like to hear about the thing they did.',
  'The Bench cannot hear that charge. Try a crime instead — something small, something they did, something you can both laugh about in a year.',
]

export const TROUCE_LINE =
  'The Bench notes a run of losses. No penalty. The Bench suggests a truce, a walk, and something with chips.'

export const SERVED_LINES = [
  'Sentence served. The Bench notes the effort and the slight absurdity of it.',
  'Served. The grudge is cleared from the Book. The Bench suggests celebrating quietly.',
  'Done. The record shows the repair, which is rarer than the crime.',
]

export const MAKE_UP_LINES = [
  'Made up. The Bench strikes the grudge and notes that people are sometimes ridiculous.',
  'Dropped. No verdict, no sentence, no hard feelings on the record.',
  'Forgiven. The Book shows the repair instead of the crime. The Bench approves.',
]

export const EMPTY_DOCKET = [
  'The docket is clear. The Bench is suspicious of a clear docket.',
  'Nothing on file. Somebody is about to do something.',
  'The docket is empty. Enjoy it. It will not last.',
]

export function characterRead(stats: {
  filed: number
  against: number
  won: number
  lost: number
  served: number
  grudges: number
  isMe?: boolean
}): string[] {
  const out: string[] = []
  const { filed, against, won, lost, served, grudges } = stats
  if (filed >= 4) out.push('Files often. Keeps receipts. Has a folder called "evidence".')
  else if (filed >= 1) out.push('Files when it matters. Occasionally matters.')
  else out.push('Rarely files. Is rarely the problem, allegedly.')

  if (against >= 3) out.push('Is the respondent more often than not. The crew has thoughts.')
  else if (against >= 1) out.push('Has been respondent once or twice. Survived.')

  if (won >= 3) out.push('Wins a lot. Remembers longer than is useful.')
  else if (won >= 1) out.push('Has won a case. Brings it up appropriately rarely.')
  else if (lost >= 2) out.push('Has lost more than won. Serves sentences cheerfully, which is its own kind of charming.')

  if (served >= 2) out.push('Serves sentences. Follows through. The Bench notes this is rare.')
  if (grudges >= 3) out.push('Holds grudges. Will get over them. Usually by Thursday.')
  else if (grudges === 0 && filed + against > 2) out.push('Holds no grudges on the record. Suspiciously calm.')
  else out.push('Holds nothing. Or holds it well.')

  if (stats.isMe) out.push('This is you. The Bench says: keep it petty, keep it kind.')
  return out.slice(0, 3)
}