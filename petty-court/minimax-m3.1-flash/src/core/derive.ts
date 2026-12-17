import { ROSTER } from './data/roster';
import { CHARGE_INDEX } from './data/charges';
import { makeRng, type Rng } from './rng';
import type {
  AppealOutcome,
  CaseRecord,
  Friend,
  Look,
  PersonRecord,
  Sentence,
  VerdictKind,
} from './types';

export const ME_ID = 'you';

export function friendById(id: string): Friend | undefined {
  return ROSTER.find((f) => f.id === id);
}

export function isMe(id: string) {
  return id === ME_ID;
}

export function people(): { id: string; name: string; look: Look; friend?: Friend }[] {
  const me = { id: ME_ID, name: 'You', look: undefined as unknown as Look };
  return [me, ...ROSTER.map((f) => ({ id: f.id, name: f.name, look: f.look, friend: f }))];
}

export function firstName(id: string, meName = 'You') {
  if (isMe(id)) return meName;
  const f = friendById(id);
  return f ? f.name.split(' ')[0] : id;
}

export function displayName(id: string, meName = 'You') {
  if (isMe(id)) return meName;
  const f = friendById(id);
  return f ? f.name : id;
}

export function shortName(id: string, meName = 'You') {
  if (isMe(id)) return meName;
  const f = friendById(id);
  if (!f) return id;
  const [first, last] = f.name.split(' ');
  return last ? `${first} ${last[0]}.` : first;
}

export function lookOf(id: string, meLook?: Look): Look {
  if (isMe(id)) return meLook ?? ROSTER[0].look;
  return friendById(id)?.look ?? ROSTER[0].look;
}

export function caseTitle(c: CaseRecord) {
  return c.chargeTitle;
}

export function severityLabel(s: number) {
  if (s >= 3) return 'OUTRAGEOUS';
  if (s === 2) return 'MISCHIEF';
  return 'PETTY';
}

export function severityColor(s: number) {
  if (s >= 3) return '#E24B2E';
  if (s === 2) return '#F2B93C';
  return '#2FA57D';
}

/** The jury: every friend except the defendant, plus the player unless they are in the dock. */
export function juryFor(c: CaseRecord): string[] {
  const ids = ROSTER.map((f) => f.id).filter((id) => id !== c.defendantId);
  if (c.defendantId !== ME_ID) ids.push(ME_ID);
  return ids;
}

export function juryComment(friend: Friend, c: CaseRecord, vote: VerdictKind): string {
  const rng = makeRng(`${c.id}:${friend.id}:${vote}`);
  const lines = vote === 'guilty' ? friend.speech.juryGuilty : friend.speech.juryInnocent;
  return rng.pick(lines);
}

export function pleaFor(friend: Friend, c: CaseRecord): { kind: 'guilty' | 'innocent' | 'silent'; text: string } {
  const rng = makeRng(`${c.id}:${friend.id}:plea`);
  const r = rng.next();
  let kind: 'guilty' | 'innocent' | 'silent';
  if (r < 0.42) kind = 'guilty';
  else if (r < 0.82) kind = 'innocent';
  else kind = 'silent';
  const pool =
    kind === 'guilty'
      ? friend.speech.guiltyPlea
      : kind === 'innocent'
        ? friend.speech.innocentPlea
        : friend.speech.silentPlea;
  return { kind, text: rng.pick(pool) };
}

export function reactionFor(friend: Friend, guilty: boolean) {
  const rng = makeRng(`${friend.id}:${guilty}:react`);
  return rng.pick(guilty ? friend.speech.verdictGuilty : friend.speech.verdictInnocent);
}

export function sentenceReact(friend: Friend, c: CaseRecord) {
  const rng = makeRng(`${c.id}:${friend.id}:sent`);
  return rng.pick(friend.speech.sentenceReact);
}

export function grudgeLine(friend: Friend, c: CaseRecord) {
  const rng = makeRng(`${c.id}:${friend.id}:grudge`);
  return rng.pick(friend.speech.grudge);
}

export function forgiveLine(friend: Friend, c: CaseRecord) {
  const rng = makeRng(`${c.id}:${friend.id}:forgive`);
  return rng.pick(friend.speech.forgive);
}

export function verdictLine(c: CaseRecord, guilty: boolean, meName = 'You') {
  const def = isMe(c.defendantId) ? meName : firstName(c.defendantId);
  const rng = makeRng(`${c.id}:verdict`);
  if (guilty) {
    return rng.pick([
      `The court finds ${def} guilty. The record will show it.`,
      `Guilty. ${def} will be taking the consequences of that.`,
      `The court finds ${def} guilty of the exact thing they said didn't happen.`,
      `Guilty, on the balance of the fries.`,
    ]);
  }
  return rng.pick([
    `The court finds ${def} not guilty. Nobody had proof. Only vibes.`,
    `Not guilty. ${def} walks free and the fries remain unaccounted for.`,
    `The court acquits ${def}. Somebody in this room is lying, but not this one.`,
    `Not guilty. Case closed, dignity intact.`,
  ]);
}

export function buildSentence(c: CaseRecord, rng: Rng): Sentence {
  const charge = c.chargeId ? CHARGE_INDEX[c.chargeId] : undefined;
  const pool = charge?.sentencePool ?? [
    'Do the dishes, unprompted, for seven days.',
    'Buy the plaintiff one (1) of whatever it was. Not a multipack.',
    'Write a 40-word apology in the group chat. No emoji.',
  ];
  const text = rng.pick(pool);
  const severity = charge?.severity ?? c.severity;
  const durationDays = severity >= 3 ? 14 : severity === 2 ? 7 : 3;
  const task = taskFor(text, severity);
  const alternatives = altFor(text, severity);
  return { text, severity, durationDays, serviceTask: task, alternatives };
}

function taskFor(sentence: string, severity: number) {
  const t = sentence.toLowerCase();
  if (t.includes('fry') || t.includes('snack') || t.includes('pack'))
    return 'Buy the plaintiff exactly one. Not a family pack. One.';
  if (t.includes('charger') || t.includes('cable'))
    return 'Produce the charger at the next gathering, in front of a witness.';
  if (t.includes('dishes') || t.includes('dishwasher') || t.includes('washing'))
    return 'Operate the dishwasher every evening for the length of the sentence.';
  if (t.includes('apology'))
    return 'Write the apology in the group chat and read it out at the next gathering.';
  if (t.includes('word'))
    return 'Forty words minimum. The court will count.';
  if (t.includes('reply') || t.includes('group chat'))
    return 'Post the apology in the group chat, unprompted, with no emoji.';
  if (t.includes('round'))
    return 'Pay for the next round. Twice.';
  if (t.includes('photo'))
    return 'Send photographic proof to the court within 24 hours.';
  if (t.includes('on my way'))
    return 'Keep the next two promises to the minute.';
  if (t.includes('music') || t.includes('playlist'))
    return 'No playlist changes for the length of the sentence.';
  if (t.includes('laugh'))
    return 'Laugh at the correct moments for the length of the sentence.';
  return severity >= 3
    ? 'Complete the sentence in full, in public, within 48 hours.'
    : 'Complete the sentence within 48 hours.';
}

function altFor(sentence: string, severity: number) {
  const t = sentence.toLowerCase();
  if (t.includes('fry') || t.includes('snack'))
    return ['The defendant may pay the snack tax instead (£5 into the pot, and say nothing).'];
  if (t.includes('dishes') || t.includes('washing'))
    return ['The defendant may do the next three loads of laundry instead, solo.'];
  if (t.includes('apology') || t.includes('word'))
    return ['The defendant may buy the plaintiff a coffee and apologise in person.'];
  return [
    severity >= 3
      ? 'The defendant may serve a lighter sentence of the court’s choosing, at the court’s discretion.'
      : 'The defendant may pay the snack tax instead (£5 into the pot, and say nothing).',
  ];
}

export type AppealResult = { outcome: AppealOutcome; note: string; sentence?: Sentence };

export function appealOutcome(c: CaseRecord, rng: Rng): AppealResult {
  const severity = c.sentence?.severity ?? c.severity;
  const roll = rng.next();
  const base = c.sentence;
  if (roll < 0.34) {
    return {
      outcome: 'reduced',
      note: 'Appeal upheld. The court finds the original sentence a touch heavy and halves it.',
      sentence: base
        ? {
            ...base,
            text: `${base.text} (halved by the appeal court)`,
            durationDays: Math.max(1, Math.round(base.durationDays / 2)),
            severity: Math.max(1, base.severity - 1),
          }
        : undefined,
    };
  }
  if (roll < 0.68) {
    return {
      outcome: 'upheld',
      note: 'Appeal dismissed. The original sentence stands, and so does the court.',
      sentence: base,
    };
  }
  if (roll < 0.9) {
    return {
      outcome: 'doubled',
      note: 'Appeal dismissed. The court notes the time wasted and doubles the sentence.',
      sentence: base
        ? {
            ...base,
            text: `${base.text} (DOUBLED — the court does not appreciate the paperwork)`,
            durationDays: base.durationDays * 2,
            severity: Math.min(3, base.severity + 1),
            serviceTask: `${base.serviceTask} And apologise for wasting the court’s time.`,
          }
        : undefined,
    };
  }
  return {
    outcome: 'acquitted',
    note: 'Appeal upheld. On review of the evidence, the court finds no case to answer.',
  };
}

export function computeRecords(cases: CaseRecord[]): Record<string, PersonRecord> {
  const out: Record<string, PersonRecord> = {};
  const ensure = (id: string) => {
    if (!out[id]) {
      out[id] = {
        id,
        filedAgainst: 0,
        convicted: 0,
        acquitted: 0,
        activeSentences: 0,
        sentencesServed: 0,
        forgiven: 0,
        grudges: 0,
        lastSeen: 0,
      };
    }
    return out[id];
  };
  ROSTER.forEach((f) => ensure(f.id));
  ensure(ME_ID);

  for (const c of cases) {
    const def = ensure(c.defendantId);
    def.lastSeen = Math.max(def.lastSeen, c.createdAt);
    if (c.verdict) {
      if (c.verdict.guilty) def.convicted += 1;
      else def.acquitted += 1;
      if (c.sentence && !c.sentence.served) def.activeSentences += 1;
      if (c.sentence?.served) def.sentencesServed += 1;
      if (c.forgiven) def.forgiven += 1;
      else if (c.verdict.guilty && c.defendantId !== c.plaintiffId) def.grudges += 1;
    }
    const pl = ensure(c.plaintiffId);
    pl.lastSeen = Math.max(pl.lastSeen, c.createdAt);
  }
  return out;
}

/** The court's read of a person. This is the screen people show each other. */
export function characterRead(id: string, record: PersonRecord, cases: CaseRecord[]): string[] {
  const lines: string[] = [];
  const isTheUser = id === ME_ID;
  const theirCases = cases.filter((c) => c.defendantId === id);
  const won = theirCases.filter((c) => c.verdict?.guilty).length;
  const lost = theirCases.filter((c) => c.verdict && !c.verdict.guilty).length;

  if (record.convicted === 0 && record.acquitted === 0) {
    lines.push(
      isTheUser
        ? 'No convictions. No acquittals. No paperwork yet. The court is watching.'
        : 'No record. Either beautifully innocent or suspiciously quiet.'
    );
  } else if (record.convicted >= 4) {
    lines.push(
      `${record.convicted} convictions. The court stopped being surprised somewhere around case three.`
    );
  } else if (record.convicted >= 2) {
    lines.push(`${record.convicted} convictions. A pattern, not an accident.`);
  } else if (record.convicted === 1) {
    lines.push('One conviction. It still comes up in conversation.');
  } else if (record.acquitted >= 3) {
    lines.push(`${record.acquitted} acquittals. The court finds this either lucky or masterful.`);
  }

  if (record.activeSentences > 0) {
    lines.push(
      `Serving ${record.activeSentences} sentence${record.activeSentences > 1 ? 's' : ''} right now. The court notes the queue.`
    );
  }
  if (record.sentencesServed >= 2) {
    lines.push(`${record.sentencesServed} sentences served. Rehabilitation is technically possible.`);
  }
  if (record.grudges >= 3) {
    lines.push(`Holding ${record.grudges} grudges. At this point it is a hobby.`);
  }
  if (won > 0 && lost === 0) {
    lines.push('Has never lost a case. Also has never faced one that mattered.');
  }
  if (lost > 0 && won === 0) {
    lines.push('Has never won a case. The courtroom is a difficult room.');
  }
  const friend = friendById(id);
  if (friend) {
    lines.push(friend.tagline + '.');
  }
  return lines;
}

export function grudgeMeter(id: string, cases: CaseRecord[]) {
  const items = cases.filter(
    (c) => c.defendantId === id && c.verdict?.guilty && !c.forgiven && c.sentence && !c.sentence.served
  );
  const score = Math.min(1, items.length * 0.34);
  return { score, count: items.length, items };
}

export function caseStatusLabel(c: CaseRecord) {
  switch (c.status) {
    case 'filed':
    case 'awaiting_plea':
      return c.defendantId === ME_ID ? 'YOU ARE IN THE DOCK' : 'AWAITING PLEA';
    case 'in_trial':
      return 'TRIAL IN SESSION';
    case 'sentencing':
      return 'SENTENCING';
    case 'serving':
      return 'SENTENCE SERVING';
    case 'appealed':
      return 'ON APPEAL';
    case 'closed':
      return c.verdict ? (c.verdict.guilty ? 'CLOSED — GUILTY' : 'CLOSED — NOT GUILTY') : 'CLOSED';
    default:
      return 'FILED';
  }
}

export function caseStatusColor(c: CaseRecord) {
  switch (c.status) {
    case 'serving':
      return '#E24B2E';
    case 'in_trial':
      return '#F2B93C';
    case 'closed':
      return c.verdict?.guilty ? '#E24B2E' : '#2FA57D';
    default:
      return '#4E7CF0';
  }
}

export function randomCaseNumber(counter: number) {
  return `DKT-${String(counter).padStart(4, '0')}`;
}
