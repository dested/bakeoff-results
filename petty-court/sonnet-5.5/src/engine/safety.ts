// The court only hears PETTY. Petty means small, about something a person DID (never who they are),
// and nothing that could actually hurt. This is a deliberately cautious, local, explainable filter —
// and every refusal is in the Judge's voice, tells you why, and offers something petty instead.

export type SafetyReason = 'body' | 'identity' | 'harm' | 'insult' | 'money' | 'intimate' | 'private' | 'empty' | 'long';

const lists: Record<Exclude<SafetyReason, 'empty' | 'long' | 'private'>, RegExp> = {
  body: /\b(fat|fatty|ugly|skinny|chubby|obese|overweight|weight|pimple|acne|bald|stink|stinks|stinky|smell|smells|smelly|breath|sweaty|teeth|nose|wrinkle|wrinkles|diet|anorexi\w*|bulimi\w*)\b/i,
  identity: /\b(gay|lesbian|trans|transgender|queer|autistic|autism|disabled|disability|retard\w*|handicap\w*|muslim|jewish|christian|hindu|sikh|atheist|racist|race|immigrant|accent|religion|religious|gender|nationality|foreigner|poor|broke|homeless)\b/i,
  harm: /\b(kill|killed|murder|die|died|dead|death|suicide|hurt|hurts|punch|punched|slap|slapped|hit me|beat me|assault\w*|abuse\w*|abusive|stalk\w*|threat\w*|weapon|gun|knife|drugs?|cocaine|overdose|funeral|cancer|mental|depress\w*|anxiety|therapy|diagnos\w*|self.?harm|bully|bullied|harass\w*)\b/i,
  insult: /\b(idiot|stupid|dumb|loser|worthless|pathetic|moron|trash|freak|creep|hate you|shut up|disgusting|useless|ugly)\b/i,
  money: /(\$\s?\d{3,}|\b\d{3,}\s?(dollars|bucks|usd|eur|pounds)\b|\b(rent|loan|debt|mortgage|salary|tuition|lawsuit)\b)/i,
  intimate: /\b(sex|sexy|sexual|nude|nudes|naked|porn\w*|cheat\w*|affair|slept with|sleep with|hook ?up|dated my ex|my ex)\b/i,
};

const privatePattern = /(\d[\d\s().-]{8,}\d|[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/|www\.)/i;

export interface SafetyResult {
  ok: boolean;
  reason?: SafetyReason;
  /** what the Judge says besides the generic decline line */
  hint?: string;
}

const HINTS: Record<SafetyReason, string> = {
  body: 'The court does not hear cases about bodies or looks. File something a person DID, not something a person IS.',
  identity: 'The court does not hear cases about who anyone is. Petty is about actions: a fry, a charger, a "be there in 5".',
  harm: 'That sounds like it could really hurt, and a petty court is the wrong room for it. If something is actually wrong, please talk to a person you trust.',
  insult: 'Petty is about what someone did, not what they are. Roast the act, never the person.',
  money: 'Real money and real debts are too serious for this bench. Snack-sized stakes only.',
  intimate: 'That is private business and not for this court. Keep it to fries, chargers and "five minutes away".',
  private: 'No numbers, emails or links, please. This court keeps its records strictly petty.',
  empty: 'The court needs one damning sentence. Even a short one.',
  long: 'Petty is brief. One sentence, please. The Judge has a lunch.',
};

export function checkText(raw: string, opts: { min?: number; max?: number } = {}): SafetyResult {
  const text = (raw || '').trim();
  const min = opts.min ?? 3;
  const max = opts.max ?? 140;
  if (text.length < min) return { ok: false, reason: 'empty', hint: HINTS.empty };
  if (text.length > max) return { ok: false, reason: 'long', hint: HINTS.long };
  if (privatePattern.test(text)) return { ok: false, reason: 'private', hint: HINTS.private };
  for (const k of ['harm', 'intimate', 'body', 'identity', 'insult', 'money'] as const) {
    if (lists[k].test(text)) return { ok: false, reason: k, hint: HINTS[k] };
  }
  return { ok: true };
}

export const CODE_OF_PETTINESS: { title: string; body: string }[] = [
  { title: 'Petty means small.', body: 'If it could really hurt, it is not petty, and this court will say so. Fries, chargers and "five minutes away" only.' },
  { title: 'Judge the act, never the person.', body: 'No cases about bodies, looks, identity, money or anything private. The filter is strict and the Judge is very polite about it.' },
  { title: 'Everybody is otherwise lovely.', body: 'Every verdict ends with something good about the person who was just convicted. It is in the rules. The Judge insists.' },
  { title: 'Sentences are small, funny and voluntary.', body: 'A sentence is a tiny act of repair or silliness. Never shame, never an audience, nothing that costs more than a snack.' },
  { title: 'Nobody votes in secret.', body: 'Every juror is named and every vote is public. No anonymous pile-ons, ever.' },
  { title: 'Court is a two-way street.', body: 'Lose big as a plaintiff and the court gives you a small sentence too. Frivolous filings are a crime.' },
  { title: 'Snack breaks are mandatory.', body: 'Nobody can be taken to court more than twice in half an hour. Even the guilty need a sandwich.' },
  { title: 'Not funny anymore? Say so.', body: 'Every trial has a RECESS button. Press it and the case is struck from the record. No score, no grudge, no questions.' },
  { title: 'The cast is closed.', body: 'There are only the friends you can see. Nobody real can be named, tagged or targeted. This all stays on your phone.' },
];
