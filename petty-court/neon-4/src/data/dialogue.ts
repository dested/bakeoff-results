import { getCrimePreset } from './crimes';
import { FRIEND_MAP, getFriend, getOtherFriends, USER_ID } from './friends';
import {
  AppealOutcome,
  AppealRecord,
  AvatarExpression,
  CourtCase,
  CrimeCategory,
  DefensePlea,
  Exhibit,
  GrudgeEntry,
  JuryVote,
  MemoryEvent,
  PleaType,
  ProofOfService,
} from './types';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

export function makePairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

export function computeGrudgeTitle(heat: number, category?: CrimeCategory): string {
  if (heat <= -2) return 'Ride-or-Die Alibi';
  if (heat <= 0) return 'Peaceful Co-Diners';
  if (heat <= 2) {
    if (category === 'fries' || category === 'slice') return 'Appetizer Cold War';
    if (category === 'charger') return 'Cable Custody Dispute';
    if (category === 'omw') return 'ETA Trust Issues';
    return 'Friendly Side-Eye';
  }
  if (heat <= 5) {
    if (category === 'fries' || category === 'slice') return 'Sworn Snack Nemeses';
    if (category === 'charger') return 'Hostage Cable Rivalry';
    if (category === 'aux') return 'Aux Cord Blood Feud';
    return 'Active Petty Beef';
  }
  return 'Supreme Court Archenemies';
}

/**
 * Generates an in-character defense plea for an AI friend when accused.
 * Checks memory & grudges so friends actually remember past trials!
 */
export function generateAiDefensePlea(
  courtCase: CourtCase,
  memories: MemoryEvent[],
  grudges: Record<string, GrudgeEntry>
): DefensePlea {
  const defendant = getFriend(courtCase.defendantId);
  const plaintiff = getFriend(courtCase.plaintiffId);
  const seed = hashString(`${courtCase.id}:${defendant.id}:plea`);

  const pastSuedByPlaintiff = memories.find(
    (m) => m.actorId === plaintiff.id && m.targetId === defendant.id && m.kind === 'SUED'
  );
  const grudge = grudges[makePairKey(defendant.id, plaintiff.id)];

  const categoryLines: Record<CrimeCategory, Record<string, string[]>> = {
    fries: {
      marco: [
        'It was cooling rapidly! I performed emergency fry triage. Also you still have my favorite beanie, so consider this interest.',
        'Your Honor, that curly fry had wandered two millimeters across the basket border. Under diner maritime law, that’s open waters.',
      ],
      default: [
        'I took ONE fry to verify seasoning levels for the table. You’re welcome, honestly.',
        'That basket was sitting unattended for twelve whole seconds! That counts as abandoned property.',
      ],
    },
    omw: {
      devon: [
        '"On my way" is a state of mind, Your Honor. My spirit had already parked. My body was merely conditioning its hair.',
        'I was spiritually pulling up! You can’t prosecute optimism in a free society.',
      ],
      default: [
        'I had one shoe on and my keys in hand — technically that’s phase one of departure.',
        'Traffic inside my hallway was genuinely bumper to bumper, I plead mercy.',
      ],
    },
    charger: {
      marco: [
        'Wait THAT white USB-C cable is yours?! I genuinely thought it spawned behind my sofa like a wild mushroom.',
      ],
      default: [
        'I’m not hoarding it, I’m keeping it warm and charged in a loving home until our next hangout!',
        'Look, all braided cables look identical at 1 AM. This is a tragic case of mistaken identity.',
      ],
    },
    read: {
      default: [
        'I composed a brilliant, heartfelt three-paragraph reply entirely inside my head and forgot to press send!',
        'Posting a story is reflex muscle memory. Answering a text takes emotional planning, Your Honor.',
      ],
    },
    aux: {
      nadia: [
        'I saved the entire car from a catastrophic vibe collapse. History will vindicate my queue!',
      ],
      default: [
        'My thumb slipped! And even if it didn’t, the next track was objectively an upgrade.',
        'I was DJing for the emotional needs of the backseat. No regrets.',
      ],
    },
    slice: {
      default: [
        'I stared at that final slice for ten full seconds and made eye contact with the room. Silence is legal consent!',
        'It was getting cold! Would you rather a good slice suffer in silence?',
      ],
    },
    spoiler: {
      default: [
        'It aired four days ago! After 72 hours, plot twists enter the public domain, Your Honor!',
        'I didn’t even say who died — I just yelled "NO WAY" while pointing at the screen!',
      ],
    },
    split: {
      default: [
        'Doing algebra at brunch ruins the ambiance! I was protecting the table from math trauma.',
        'I literally opened Venmo, got distracted by a dog outside, and closed my phone. Honest mistake!',
      ],
    },
    custom: {
      default: [
        'First of all, that story is 40% exaggeration and 60% slander. Second of all, it was hilarious.',
        'Your Honor, I was simply trying to keep the group chat entertaining. This is an attack on comedy.',
      ],
    },
  };

  const specific = categoryLines[courtCase.category]?.[defendant.id];
  const fallback = categoryLines[courtCase.category]?.default ?? categoryLines.custom.default;
  let statement = pick(specific ?? fallback, seed);

  // Inject genuine memory callback!
  if (pastSuedByPlaintiff && !statement.includes('also') && !statement.includes('Remember')) {
    statement += ` (And yes, I remember when ${plaintiff.name} dragged me to court over "${pastSuedByPlaintiff.caseTitle}" — petty retaliation!)`;
  } else if (grudge && grudge.heat >= 4 && defendant.id !== 'marco') {
    statement += ` Classic move from my sworn rival ${plaintiff.name}.`;
  }

  const pleaTypes: PleaType[] =
    defendant.id === 'marco'
      ? ['NOT GUILTY', 'GUILTY (NO REGRETS)', 'TEMPORARY HANGRINESS']
      : defendant.id === 'devon'
        ? ['NOT GUILTY', 'PLEADS THE FIFTH']
        : ['NOT GUILTY', 'COUNTER-ACCUSATION', 'GUILTY (NO REGRETS)'];

  return {
    pleaType: pick(pleaTypes, seed + 3),
    statement,
    submittedAt: Date.now(),
  };
}

/**
 * Computes all 7 jury votes with deep character personality, category biases,
 * relationship bonds, AND explicit memory callbacks!
 * If USER is eligible (neither plaintiff nor defendant), user gets a pending swing ballot!
 */
export function generateJuryPanel(
  courtCase: CourtCase,
  memories: MemoryEvent[],
  grudges: Record<string, GrudgeEntry>,
  deterministicFilmGuilty = false
): JuryVote[] {
  const candidates = getOtherFriends([courtCase.plaintiffId, courtCase.defendantId]);
  // Put AI friends first and USER last (so user gets the dramatic swing vote in Jury Duty!)
  const aiJurors = candidates.filter((f) => !f.isUser).slice(0, 7);
  const userIsJuror = courtCase.plaintiffId !== USER_ID && courtCase.defendantId !== USER_ID;

  const selected = userIsJuror
    ? [...aiJurors.slice(0, 6), getFriend(USER_ID)]
    : aiJurors.slice(0, 7);

  const defendant = getFriend(courtCase.defendantId);
  const plaintiff = getFriend(courtCase.plaintiffId);

  return selected.map((juror, idx) => {
    if (juror.isUser) {
      return {
        jurorId: juror.id,
        vote: 'GUILTY',
        comment: '',
        expression: 'neutral',
        revealed: false,
        isUserVote: true,
      };
    }

    const seed = hashString(`${courtCase.id}:${juror.id}:${idx}`);

    // Compute guilty score based on juror traits + category + grudge + memory!
    let guiltyScore = juror.traits.strictness;

    if (courtCase.category === 'fries' || courtCase.category === 'slice') {
      guiltyScore += (juror.traits.foodSensitive - 0.5) * 0.45;
    } else if (courtCase.category === 'omw') {
      guiltyScore += (juror.traits.timeSensitive - 0.5) * 0.55;
    } else if (courtCase.category === 'charger' || courtCase.category === 'aux') {
      guiltyScore += (juror.traits.techSensitive - 0.5) * 0.45;
    }

    // Bonds & grudges matter!
    const bondWithDef = juror.bonds[defendant.id] ?? 0;
    const bondWithPla = juror.bonds[plaintiff.id] ?? 0;
    guiltyScore -= bondWithDef * 0.11;
    guiltyScore += bondWithPla * 0.08;

    const grudgeWithDef = grudges[makePairKey(juror.id, defendant.id)];
    if (grudgeWithDef && grudgeWithDef.heat >= 2) {
      guiltyScore += 0.18;
    }

    // Memory payback! Did defendant previously vote guilty on this juror?
    const paybackMem = memories.find(
      (m) => m.actorId === defendant.id && m.targetId === juror.id && m.kind === 'VOTED_GUILTY'
    );
    if (paybackMem) {
      guiltyScore += 0.26;
    }

    // Plea reaction
    if (courtCase.plea?.pleaType === 'GUILTY (NO REGRETS)') guiltyScore += 0.25;
    if (courtCase.plea?.pleaType === 'TEMPORARY HANGRINESS' && juror.id === 'sam') guiltyScore -= 0.3;

    // Slight deterministic jitter
    const jitter = ((seed % 100) / 100 - 0.5) * 0.26;
    let vote: 'GUILTY' | 'NOT_GUILTY' = guiltyScore + jitter >= 0.52 ? 'GUILTY' : 'NOT_GUILTY';

    // For film-mode demo case (You v. Marco on fries), ensure an iconic 6-1 guilty verdict
    // with Sam being the hilarious lone "Not Guilty" holdout!
    if (deterministicFilmGuilty) {
      vote = juror.id === 'sam' ? 'NOT_GUILTY' : 'GUILTY';
    }

    const comment = buildJurorComment(juror.id, vote, courtCase, paybackMem);
    const expression: AvatarExpression =
      vote === 'GUILTY'
        ? pick(['shocked', 'judge', 'smug'] as AvatarExpression[], seed)
        : pick(['laughing', 'smug', 'neutral'] as AvatarExpression[], seed);

    return {
      jurorId: juror.id,
      vote,
      comment,
      expression,
      revealed: false,
    };
  });
}

function buildJurorComment(
  jurorId: string,
  vote: 'GUILTY' | 'NOT_GUILTY',
  courtCase: CourtCase,
  paybackMem?: MemoryEvent
): string {
  const def = getFriend(courtCase.defendantId);
  const seed = hashString(`${courtCase.id}:${jurorId}:comment`);

  if (paybackMem && vote === 'GUILTY') {
    return `Remember when ${def.name} voted GUILTY on me over "${paybackMem.caseTitle}"? Karma sends its regards. GUILTY.`;
  }

  const byJuror: Record<string, { G: string[]; N: string[] }> = {
    priya: {
      G: [
        `Exhibit A is airtight. Caught in 4K Ultra HD, ${def.name}.`,
        'I have three folders of prior receipts backing this up. Lock the fry basket.',
        'Zero remorse in that defense statement. Textbook Guilty.',
      ],
      N: [
        'Surprisingly, the timeline holds up on technicalities. Reluctant Not Guilty.',
        'Insufficient screenshots, though I’m watching you closely.',
      ],
    },
    tessa: {
      G: [
        'Precedent: People v. Cold Appetizers (2024). Clear violation of Snack Law.',
        'OBJECTION to that weak alibi! Overruled. Guilty on all counts.',
        'Emergency fry triage is NOT recognized under § 104.B. Guilty!',
      ],
      N: [
        'Under the Doctrine of Plausible Brunch Chaos, I must acquit!',
        'Procedural loophole spotted! Counsel for the defense gets a pass.',
      ],
    },
    kenji: {
      G: [
        'Reviewed the diagram. Guilty.',
        'Noted. Unforgivable. Guilty.',
        `${def.name} knew what they were doing. Guilty.`,
      ],
      N: [
        'Honestly? Respect the audacity. Not Guilty.',
        'Low-key funny. Acquitted.',
      ],
    },
    devon: {
      G: [
        'Even I can’t defend that one, bro. You’re cooked.',
        'Look I love chaos, but Exhibit A is too damning. Guilty!',
      ],
      N: [
        'Listen, we’ve all been there spiritually. Free my friend!',
        'Vibes-based acquittal! No harm, pure comedy.',
      ],
    },
    nadia: {
      G: [
        'Disrespectful to the vibe AND the friendship. Guilty!',
        `${def.name} still owes me a cable so I’m voting Guilty twice in my heart.`,
        'That defense made it worse somehow. Guilty.',
      ],
      N: [
        'Wait, the explanation actually charmed me. Not Guilty.',
        'I’ll allow it this once — only because the playlist was good.',
      ],
    },
    sam: {
      G: [
        'LMAO I wanted to save you but that sketch broke me. Guilty 😭',
        '10/10 comedy, 0/10 innocence. Guilty!',
      ],
      N: [
        'Wait "emergency fry triage" is actually elite legal defense — NOT GUILTY 😂',
        'Voting Not Guilty purely because that excuse made me snort-laugh.',
      ],
    },
    cleo: {
      G: [
        'GASP. Oh no you did NOT just try that excuse in open court. Guilty!',
        'The forensics don’t lie, bestie. Throw the book at them!',
      ],
      N: [
        'Wait plot twist — I actually believe them?! Not Guilty!',
        'Okay fine, chaotic neutral gets a warning this time.',
      ],
    },
    bram: {
      G: [
        `I’m not mad, ${def.name}. Just gently disappointed. Guilty.`,
        'You know in your heart you owed a warning first. Guilty, with love.',
      ],
      N: [
        'Honestly, life’s too short to stay mad over this. Not Guilty!',
        'They looked genuinely sorry for half a second. I’ll forgive it.',
      ],
    },
    marco: {
      G: [
        'Whoa, even I wouldn’t pull that move! Okay maybe I would. Still Guilty.',
        'Gotta keep my own record looking better by comparison. Guilty!',
      ],
      N: [
        'Sharing is caring! Acquit immediately before they come for me next!',
        'Zero crime detected. Case dismissed for snacks.',
      ],
    },
  };

  const bank = byJuror[jurorId] ?? byJuror.kenji;
  return pick(vote === 'GUILTY' ? bank.G : bank.N, seed);
}

/**
 * Generates an in-character reply when the Bailiff nudges a convicted friend,
 * plus a hilarious Proof of Service they submit to clear their sentence!
 */
export function generateFriendNudgeReply(courtCase: CourtCase): string {
  const def = getFriend(courtCase.defendantId);
  const seed = hashString(`${courtCase.id}:nudge:${courtCase.bailiffNudges.length}`);
  const lines = [
    `${def.name}: "OKAY FINE!! Walking to settle my debt right now, tell the Bailiff to chill 😭"`,
    `${def.name}: "Wait I literally JUST grabbed it! Uploading official Proof of Service in 2 seconds!"`,
    `${def.name}: "This courthouse has zero chill. Peace offering incoming, Your Honor."`,
  ];
  return pick(lines, seed);
}

export function generateFriendProofOfService(courtCase: CourtCase): ProofOfService {
  const def = getFriend(courtCase.defendantId);
  const seed = hashString(`${courtCase.id}:proof`);
  const isFood = courtCase.category === 'fries' || courtCase.category === 'slice';

  const notes = isFood
    ? [
        'Large crispy curly fries secured with extra dipping sauce. I have learned nothing, Your Honor, please forgive me.',
        'Peace offering acquired and presented with both hands as ordered by the Bench. Truce?',
      ]
    : [
        'Sentence fulfilled to the letter of the law! Please stamp my record clean before Priya takes more screenshots.',
        'Official restitution delivered! Do I get good-behavior credit for next brunch?',
      ];

  const exhibit: Exhibit = isFood
    ? {
        kind: 'photo',
        reenactmentId: 'fry_tribute',
        caption: 'Fresh large curly fries + extra sauce. Presented with both hands.',
        takenAt: 'JUST NOW',
      }
    : {
        kind: 'quote',
        quote: `Dear ${getFriend(courtCase.plaintiffId).name}, I hereby bow to the Supreme Petty Bench and fulfill my sentence with full dramatic remorse. — ${def.name}`,
        source: 'RECEIPT',
        timestamp: 'DELIVERED JUST NOW',
      };

  return {
    note: pick(notes, seed),
    exhibit,
    submittedBy: def.id,
    submittedAt: Date.now(),
    accepted: false,
  };
}

/**
 * Chief Justice Biscuit's High Court of Petty Appeals!
 * ~35% Granted, ~20% Reduced, ~45% BACKFIRED (doubles/upgrades the sentence!)
 */
export function adjudicateAppeal(courtCase: CourtCase, grounds: string): AppealRecord {
  const preset = getCrimePreset(courtCase.category);
  const seed = hashString(`${courtCase.id}:${grounds}:${Date.now() % 97}`);
  const roll = seed % 100;

  let outcome: AppealOutcome;
  if (roll < 34) {
    outcome = 'GRANTED';
  } else if (roll < 54) {
    outcome = 'REDUCED';
  } else {
    outcome = 'BACKFIRED';
  }

  if (outcome === 'GRANTED') {
    return {
      grounds,
      outcome,
      judgeQuip:
        'Chief Justice Biscuit bangs the gavel in awe: "Outrageously clever loophole! Conviction OVERTURNED. Free to snack again!"',
      filedAt: Date.now(),
    };
  }

  if (outcome === 'REDUCED') {
    const gentle = 'Reduced Penance: Give Plaintiff a Sincere High-Five & One Compliment.';
    return {
      grounds,
      outcome,
      judgeQuip:
        'Chief Justice Biscuit squints over tiny brass spectacles: "Bold argument. Half-convinced. Sentence reduced to light community charm."',
      revisedSentence: gentle,
      filedAt: Date.now(),
    };
  }

  const upgraded = pick(preset.backfireUpgrades, seed);
  return {
    grounds,
    outcome: 'BACKFIRED',
    judgeQuip:
      'CONTEMPT OF SNACK COURT!! Chief Justice Biscuit slams the gavel TWICE: "That excuse is an insult to fries everywhere. Sentence UPGRADED!"',
    revisedSentence: upgraded,
    filedAt: Date.now(),
  };
}

/**
 * Generates a fresh incoming summons from one of the 9 friends
 * (either suing YOU, or suing another friend and summoning YOU for Jury Duty!).
 */
export function generateIncomingSummons(
  seq: number,
  targetUser: boolean
): Omit<CourtCase, 'id' | 'caseNumber'> {
  const templates: {
    plaintiffId: string;
    defendantId: string;
    category: CrimeCategory;
    title: string;
    quote: string;
    source: 'GROUP CHAT' | 'OVERHEARD' | 'RECEIPT' | 'EYEWITNESS';
    sentence: string;
  }[] = [
    {
      plaintiffId: 'cleo',
      defendantId: USER_ID,
      category: 'omw',
      title: 'Fraudulent "Literally Pulling Up" While Still Indoors',
      quote: 'Pulling up in 3 mins! (Find My showed you still on your couch.)',
      source: 'RECEIPT',
      sentence: 'Send a Live Shoe-On-Foot Proof Photo Before Saying "OMW" Next Hangout',
    },
    {
      plaintiffId: 'bram',
      defendantId: USER_ID,
      category: 'charger',
      title: '14-Month Unexplained Possession of My Good Tupperware Lid',
      quote: 'I’ll bring your Pyrex lid to dinner next week, promise!',
      source: 'GROUP CHAT',
      sentence: 'Return Borrowed Item Filled With Homemade or Store-Bought Cookies',
    },
    {
      plaintiffId: 'tessa',
      defendantId: 'devon',
      category: 'spoiler',
      title: 'Unlicensed Plot-Twist Detonation in the Group Chat at 9 AM',
      quote: 'WAIT DID EVERYONE CRY WHEN THE CHEF LEFT?! (Episode aired 8 hours ago.)',
      source: 'GROUP CHAT',
      sentence: 'Provide Gourmet Popcorn & Drinks for the Next Watch Party',
    },
    {
      plaintiffId: 'kenji',
      defendantId: 'sam',
      category: 'split',
      title: 'Proposing "Split Evenly!" After Ordering Two Truffle Fries & a Spritz',
      quote: 'Let’s not ruin brunch with math, just divide by 5!',
      source: 'OVERHEARD',
      sentence: 'Serve as Official Designated Receipt Calculator for the Next 2 Dinners',
    },
  ];

  const pool = targetUser
    ? templates.filter((t) => t.defendantId === USER_ID)
    : templates.filter((t) => t.defendantId !== USER_ID);
  const chosen = pool[seq % pool.length] ?? templates[0];
  const preset = getCrimePreset(chosen.category);

  const baseCase: Omit<CourtCase, 'id' | 'caseNumber'> = {
    codeSection: preset.codeSection,
    category: chosen.category,
    title: chosen.title,
    plaintiffId: chosen.plaintiffId,
    defendantId: chosen.defendantId,
    exhibit: {
      kind: 'quote',
      quote: chosen.quote,
      source: chosen.source,
      timestamp: 'TODAY • JUST FILED',
    },
    requestedSentence: chosen.sentence,
    createdAt: Date.now(),
    status: targetUser ? 'SUMMONED' : 'DELIBERATING',
    juryVotes: [],
    bailiffNudges: [],
  };

  if (!targetUser) {
    const fakeCase = { ...baseCase, id: `inc-${seq}`, caseNumber: `2026-0${seq}` } as CourtCase;
    fakeCase.plea = generateAiDefensePlea(fakeCase, [], {});
    const panel = generateJuryPanel(fakeCase, [], {});
    // Reveal 6 AI votes immediately so USER has the dramatic swing vote!
    baseCase.plea = fakeCase.plea;
    baseCase.juryVotes = panel.map((v) => (v.isUserVote ? v : { ...v, revealed: true }));
  }

  return baseCase;
}

export function getFriendName(id: string): string {
  return FRIEND_MAP[id]?.name ?? 'Friend';
}
