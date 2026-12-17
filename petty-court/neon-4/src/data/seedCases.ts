import { makePairKey } from './dialogue';
import { USER_ID } from './friends';
import { CourtCase, CourtState, GrudgeEntry, MemoryEvent } from './types';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export function createInitialCourtState(): CourtState {
  const now = Date.now();

  const cases: CourtCase[] = [
    // 1. Incoming Summons AGAINST YOU! Waiting for your plea!
    {
      id: 'case-priya-vs-you',
      caseNumber: '№ 2026-0418',
      codeSection: '§ 412.R',
      category: 'read',
      title: 'Felony Left-on-Read While Actively Posting Stories',
      plaintiffId: 'priya',
      defendantId: USER_ID,
      exhibit: {
        kind: 'quote',
        quote: 'Read 11:42 AM — Posted iced matcha story 11:46 AM with zero reply to brunch plans.',
        source: 'RECEIPT',
        timestamp: 'TODAY • 11:47 AM',
      },
      requestedSentence: 'Reply to Priya’s Next 3 Texts Within 90 Seconds Using Full Punctuation',
      createdAt: now - 25 * 60 * 1000,
      status: 'SUMMONED',
      juryVotes: [],
      bailiffNudges: [],
    },

    // 2. Live Jury Duty (Nadia v. Marco) — 3-3 tie, YOU hold the decisive swing vote!
    {
      id: 'case-nadia-vs-marco',
      caseNumber: '№ 2026-0417',
      codeSection: '§ 305.C',
      category: 'charger',
      title: 'Unlawful Detention of a Braided USB-C Charger Since March',
      plaintiffId: 'nadia',
      defendantId: 'marco',
      exhibit: {
        kind: 'photo',
        reenactmentId: 'charger_hostage',
        caption: 'My 2-meter braided USB-C spotted plugged into Marco’s couch in 4K.',
        takenAt: 'YESTERDAY • 8:14 PM',
      },
      requestedSentence: 'Return the Cable Coiled Apple-Store Neat + Handwritten Ransom Apology',
      createdAt: now - 3 * HOUR,
      status: 'DELIBERATING',
      plea: {
        pleaType: 'NOT GUILTY',
        statement:
          'Wait THAT braided cable is yours?! I genuinely thought it spawned behind my sofa like a wild mushroom.',
        submittedAt: now - 2 * HOUR,
      },
      juryVotes: [
        {
          jurorId: 'priya',
          vote: 'GUILTY',
          comment: 'He still has my 20W brick from January too. Lock the outlets.',
          expression: 'judge',
          revealed: true,
        },
        {
          jurorId: 'tessa',
          vote: 'GUILTY',
          comment: 'Nine months exceeds the Statute of Borrowed Cables under § 305.C.',
          expression: 'shocked',
          revealed: true,
        },
        {
          jurorId: 'kenji',
          vote: 'GUILTY',
          comment: 'Cables do not spawn behind couches. Guilty.',
          expression: 'smug',
          revealed: true,
        },
        {
          jurorId: 'devon',
          vote: 'NOT_GUILTY',
          comment: 'Honestly all white cables look identical after midnight. Free Marco!',
          expression: 'laughing',
          revealed: true,
        },
        {
          jurorId: 'sam',
          vote: 'NOT_GUILTY',
          comment: '"Spawned like a wild mushroom" deserves an immediate acquittal 😂',
          expression: 'laughing',
          revealed: true,
        },
        {
          jurorId: 'bram',
          vote: 'NOT_GUILTY',
          comment: 'He looks genuinely surprised! Just give him 24 hours to coil it nicely.',
          expression: 'neutral',
          revealed: true,
        },
        {
          jurorId: USER_ID,
          vote: 'GUILTY',
          comment: '',
          expression: 'neutral',
          revealed: false,
          isUserVote: true,
        },
      ],
      bailiffNudges: [],
    },

    // 3. Active Sentence awaiting service (Tessa v. Devon)
    {
      id: 'case-tessa-vs-devon',
      caseNumber: '№ 2026-0416',
      codeSection: '§ 208.A',
      category: 'omw',
      title: 'Fraudulent "On My Way" Sent While Still in the Shower',
      plaintiffId: 'tessa',
      defendantId: 'devon',
      exhibit: {
        kind: 'photo',
        reenactmentId: 'shower_omw',
        caption: 'Texted "turning onto your block!" while mirror was visibly fogged.',
        takenAt: '2 DAYS AGO • 7:42 PM',
      },
      requestedSentence: 'Send a Live Shoe-On-Foot Proof Photo Before Saying "OMW" Next Hangout',
      createdAt: now - 2 * DAY,
      status: 'SENTENCED',
      plea: {
        pleaType: 'NOT GUILTY',
        statement: 'My spirit had already parked! You cannot prosecute emotional punctuality.',
        submittedAt: now - 2 * DAY + 600000,
      },
      juryVotes: [
        { jurorId: 'priya', vote: 'GUILTY', comment: 'Classic Devon. 27 minutes late.', expression: 'judge', revealed: true },
        { jurorId: 'cleo', vote: 'GUILTY', comment: 'We could literally hear the shower fan on speakerphone!', expression: 'shocked', revealed: true },
        { jurorId: 'kenji', vote: 'GUILTY', comment: 'Emotional punctuality is not a defense.', expression: 'smug', revealed: true },
        { jurorId: 'nadia', vote: 'GUILTY', comment: 'Our table almost got given away!', expression: 'shocked', revealed: true },
        { jurorId: 'bram', vote: 'GUILTY', comment: 'I brought snacks just in case, Devon.', expression: 'neutral', revealed: true },
        { jurorId: 'marco', vote: 'NOT_GUILTY', comment: 'He brought iced coffees though!', expression: 'laughing', revealed: true },
        { jurorId: 'sam', vote: 'NOT_GUILTY', comment: 'Wait "spiritually parked" is poetry.', expression: 'laughing', revealed: true },
      ],
      verdict: 'GUILTY',
      verdictSeen: true,
      sentence: 'CONTEMPT UPGRADE: Must Arrive 10 Minutes Early AND Send Live Shoe-On-Foot Photo!',
      originalSentence: 'Send a Live Shoe-On-Foot Proof Photo Before Saying "OMW" Next Hangout',
      appeal: {
        grounds: 'Mercury was clearly in retrograde',
        outcome: 'BACKFIRED',
        judgeQuip:
          'Chief Justice Biscuit slammed the gavel twice: "Mercury did not turn on your shower, Devon. Sentence UPGRADED!"',
        revisedSentence:
          'CONTEMPT UPGRADE: Must Arrive 10 Minutes Early AND Send Live Shoe-On-Foot Photo!',
        filedAt: now - DAY,
      },
      bailiffNudges: [
        {
          text: 'Bailiff Reminder: Devon’s Shoe-On-Foot proof is still awaiting inspection.',
          from: 'Bailiff',
          at: now - 6 * HOUR,
        },
      ],
    },

    // 4. Historical Resolved Case — Served! (You v. Marco — prior snack skirmish!)
    {
      id: 'case-hist-1',
      caseNumber: '№ 2026-0412',
      codeSection: '§ 109.P',
      category: 'slice',
      title: 'Stealth Annexation of the Last Garlic Knot Without Room Poll',
      plaintiffId: USER_ID,
      defendantId: 'marco',
      exhibit: {
        kind: 'quote',
        quote: 'Nobody looked at the bread basket for eleven full seconds, that’s maritime salvage!',
        source: 'OVERHEARD',
        timestamp: 'LAST FRIDAY • 9:18 PM',
      },
      requestedSentence: 'Buy Plaintiff a Sweet Treat Under $6 Within 7 Days',
      createdAt: now - 5 * DAY,
      status: 'SERVED',
      plea: {
        pleaType: 'GUILTY (NO REGRETS)',
        statement: 'It was warm and glistening. I regret nothing.',
        submittedAt: now - 5 * DAY + 300000,
      },
      juryVotes: [
        { jurorId: 'priya', vote: 'GUILTY', comment: 'Repeat snack offender.', expression: 'judge', revealed: true },
        { jurorId: 'tessa', vote: 'GUILTY', comment: 'No verbal poll was conducted!', expression: 'shocked', revealed: true },
        { jurorId: 'kenji', vote: 'GUILTY', comment: 'Obviously guilty.', expression: 'smug', revealed: true },
        { jurorId: 'cleo', vote: 'GUILTY', comment: 'Not the LAST garlic knot!!', expression: 'shocked', revealed: true },
        { jurorId: 'nadia', vote: 'GUILTY', comment: 'Zero mercy.', expression: 'judge', revealed: true },
        { jurorId: 'bram', vote: 'GUILTY', comment: 'Always ask the table, Marco.', expression: 'neutral', revealed: true },
        { jurorId: 'sam', vote: 'NOT_GUILTY', comment: 'Respect the bold confession.', expression: 'laughing', revealed: true },
      ],
      verdict: 'GUILTY',
      verdictSeen: true,
      sentence: 'Buy Plaintiff a Sweet Treat Under $6 Within 7 Days',
      proof: {
        note: 'Delivered one brown-butter cookie with a tiny apology bow.',
        submittedBy: 'marco',
        submittedAt: now - 4 * DAY,
        accepted: true,
      },
      bailiffNudges: [],
    },

    // 5. Historical Resolved Case — Served! (Marco v. You — adds rich personal record!)
    {
      id: 'case-hist-2',
      caseNumber: '№ 2026-0409',
      codeSection: '§ 509.V',
      category: 'aux',
      title: 'Skipping "Mr. Brightside" Three Seconds Before the Chorus',
      plaintiffId: 'marco',
      defendantId: USER_ID,
      exhibit: {
        kind: 'photo',
        reenactmentId: 'aux_crime',
        caption: 'The car gasped in unison at 2:14.',
        takenAt: 'LAST WEEK • 10:05 PM',
      },
      requestedSentence: 'Surrender Full Aux Privileges for the Next Entire Car Ride',
      createdAt: now - 8 * DAY,
      status: 'SERVED',
      plea: {
        pleaType: 'NOT GUILTY',
        statement: 'My elbow hit Next Track on a pothole!',
        submittedAt: now - 8 * DAY + 300000,
      },
      juryVotes: [
        { jurorId: 'nadia', vote: 'GUILTY', comment: 'Unforgivable aux felony.', expression: 'shocked', revealed: true },
        { jurorId: 'cleo', vote: 'GUILTY', comment: 'Even the pothole wouldn’t do that.', expression: 'shocked', revealed: true },
        { jurorId: 'tessa', vote: 'GUILTY', comment: 'Clear negligence behind the aux.', expression: 'judge', revealed: true },
        { jurorId: 'priya', vote: 'GUILTY', comment: 'Guilty. Hand over the cord.', expression: 'judge', revealed: true },
        { jurorId: 'kenji', vote: 'GUILTY', comment: 'Tragic. Guilty.', expression: 'smug', revealed: true },
        { jurorId: 'devon', vote: 'NOT_GUILTY', comment: 'Roads ARE bumpy out here.', expression: 'laughing', revealed: true },
        { jurorId: 'bram', vote: 'NOT_GUILTY', comment: 'Honest elbow slip!', expression: 'neutral', revealed: true },
      ],
      verdict: 'GUILTY',
      verdictSeen: true,
      sentence: 'Surrender Full Aux Privileges for the Next Entire Car Ride',
      proof: {
        note: 'Handed Marco the aux for a full 40-minute drive without touching skip once.',
        submittedBy: USER_ID,
        submittedAt: now - 7 * DAY,
        accepted: true,
      },
      bailiffNudges: [],
    },

    // 6. Historical Acquittal (Cleo v. Sam)
    {
      id: 'case-hist-3',
      caseNumber: '№ 2026-0405',
      codeSection: '§ 601.S',
      category: 'spoiler',
      title: 'Suspiciously Specific "Get Tissues for Episode 5!" Warning',
      plaintiffId: 'cleo',
      defendantId: 'sam',
      exhibit: {
        kind: 'quote',
        quote: 'I didn’t spoil ANYTHING, I just said bring tissues and cancel plans!!',
        source: 'GROUP CHAT',
        timestamp: '2 WEEKS AGO',
      },
      requestedSentence: 'Provide Popcorn & Drinks for the Next Watch Party',
      createdAt: now - 11 * DAY,
      status: 'ACQUITTED',
      plea: {
        pleaType: 'NOT GUILTY',
        statement: 'Emotional preparedness is a public health service, Your Honor!',
        submittedAt: now - 11 * DAY + 300000,
      },
      juryVotes: [
        { jurorId: 'devon', vote: 'NOT_GUILTY', comment: 'No names named! Legal warning.', expression: 'laughing', revealed: true },
        { jurorId: 'marco', vote: 'NOT_GUILTY', comment: 'Vague hype is protected speech.', expression: 'smug', revealed: true },
        { jurorId: 'bram', vote: 'NOT_GUILTY', comment: 'Honestly I appreciated the tissue tip.', expression: 'neutral', revealed: true },
        { jurorId: 'nadia', vote: 'NOT_GUILTY', comment: 'Technically zero plot details leaked.', expression: 'neutral', revealed: true },
        { jurorId: 'tessa', vote: 'GUILTY', comment: 'Emotional spoiler! Still counts!', expression: 'judge', revealed: true },
        { jurorId: 'priya', vote: 'GUILTY', comment: 'Borderline reckless.', expression: 'shocked', revealed: true },
        { jurorId: 'kenji', vote: 'NOT_GUILTY', comment: 'Acquitted.', expression: 'smug', revealed: true },
      ],
      verdict: 'NOT_GUILTY',
      verdictSeen: true,
      bailiffNudges: [],
    },
  ];

  const grudges: Record<string, GrudgeEntry> = {
    [makePairKey(USER_ID, 'marco')]: {
      pairKey: makePairKey(USER_ID, 'marco'),
      personA: 'marco',
      personB: USER_ID,
      heat: 4,
      title: 'Appetizer Cold War',
      lastReason: 'Garlic knot heist & aux cord retaliation',
      scoreA: 1,
      scoreB: 1,
    },
    [makePairKey('nadia', 'marco')]: {
      pairKey: makePairKey('nadia', 'marco'),
      personA: 'marco',
      personB: 'nadia',
      heat: 6,
      title: 'Hostage Cable Rivalry',
      lastReason: '9-month braided USB-C standoff',
      scoreA: 0,
      scoreB: 2,
    },
    [makePairKey('priya', 'devon')]: {
      pairKey: makePairKey('priya', 'devon'),
      personA: 'devon',
      personB: 'priya',
      heat: 5,
      title: 'ETA Trust Issues',
      lastReason: 'Three consecutive "5 mins away" incidents',
      scoreA: 0,
      scoreB: 2,
    },
    [makePairKey(USER_ID, 'priya')]: {
      pairKey: makePairKey(USER_ID, 'priya'),
      personA: USER_ID,
      personB: 'priya',
      heat: 2,
      title: 'Group-Chat Receipt Watch',
      lastReason: 'Filed left-on-read summons today',
      scoreA: 0,
      scoreB: 0,
    },
    [makePairKey(USER_ID, 'bram')]: {
      pairKey: makePairKey(USER_ID, 'bram'),
      personA: 'bram',
      personB: USER_ID,
      heat: -2,
      title: 'Ride-or-Die Alibi',
      lastReason: 'Defended your aux pothole excuse',
      scoreA: 0,
      scoreB: 0,
    },
  };

  const memories: MemoryEvent[] = [
    {
      id: 'mem-1',
      at: now - 5 * DAY,
      actorId: USER_ID,
      targetId: 'marco',
      kind: 'SUED',
      caseTitle: 'Last Garlic Knot Without Room Poll',
      category: 'slice',
    },
    {
      id: 'mem-2',
      at: now - 8 * DAY,
      actorId: 'marco',
      targetId: USER_ID,
      kind: 'SUED',
      caseTitle: 'Skipping Mr. Brightside Before Chorus',
      category: 'aux',
    },
    {
      id: 'mem-3',
      at: now - 2 * DAY,
      actorId: 'devon',
      targetId: 'tessa',
      kind: 'BACKFIRED',
      caseTitle: 'Shower "On My Way" Appeal',
      category: 'omw',
    },
  ];

  const tickerMessages = [
    { id: 't1', text: 'Priya just served YOU a summons over an iced matcha story.', actorId: 'priya' },
    { id: 't2', text: 'JURY DUTY: Nadia v. Marco is tied 3–3 — your swing vote decides!', actorId: 'nadia' },
    { id: 't3', text: 'Devon’s "Mercury in Retrograde" appeal backfired spectacularly.', actorId: 'devon' },
  ];

  return {
    userName: 'You',
    cases,
    grudges,
    memories,
    nextCaseSeq: 419,
    soundMuted: false,
    tickerMessages,
  };
}
