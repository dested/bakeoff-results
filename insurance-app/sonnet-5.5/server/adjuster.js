'use strict';
/*
 * The adjusters (Priya Raman and Dale Ostrowski): what they say and when claims change state.
 * Pure functions over plain claim objects. Timers and storage live in world.js.
 */

const seed = require('../shared/seed.js');

const { ADJUSTERS } = seed;
const CLAIMS_PHONE = '1-800-555-0142';
const KINDS = ['animal', 'crash', 'theft', 'home', 'storm', 'boat', 'other'];

// What each kind of claim means for the policies. `other` goes to Priya and the car policy.
const KIND_META = {
  animal: { policyId: 'auto', adj: 'priya', deductibleCents: 25000, title: 'Hit an animal' },
  crash: { policyId: 'auto', adj: 'priya', deductibleCents: 50000, title: 'Car accident' },
  theft: { policyId: 'auto', adj: 'priya', deductibleCents: 25000, title: 'Theft' },
  home: { policyId: 'home', adj: 'dale', deductibleCents: 100000, title: 'Damage at home' },
  storm: { policyId: 'home', adj: 'dale', deductibleCents: 770000, title: 'Storm damage' },
  boat: { policyId: 'boat', adj: 'priya', deductibleCents: 50000, title: 'Trouble with the boat' },
  other: { policyId: 'auto', adj: 'priya', deductibleCents: 25000, title: 'Something else' },
};

function adjusterFor(kind) {
  return ADJUSTERS[(KIND_META[kind] || KIND_META.other).adj];
}
function firstName(adjuster) {
  return adjuster.name.split(' ')[0];
}
function pronouns(adjuster) {
  return adjuster.name === 'Priya Raman' ? { sub: 'she', obj: 'her' } : { sub: 'he', obj: 'him' };
}

// ---------------------------------------------------------------------------------------------
// kind from words
// ---------------------------------------------------------------------------------------------

function inferKind(text) {
  const t = String(text || '').toLowerCase();
  if (/\b(deer|animal|moose|elk|bear|raccoon|wildlife|turkey)\b/.test(t)) return 'animal';
  if (/\b(stolen|theft|steal|stole|break-in|break in|broke into|burglar|burglary|robbed|thief)\b/.test(t)) return 'theft';
  if (/\b(crash|collision|accident|rear-end|rear end|rear-ended|fender|bumper)\b/.test(t)) return 'crash';
  if (/\b(pipe|pipes|water|leak|leaking|fire|smoke|ceiling|basement)\b/.test(t)) return 'home';
  if (/\b(storm|tree|hail|wind|lightning)\b/.test(t)) return 'storm';
  if (/\b(boat|dock|motor|outboard|propeller|prop|pontoon|lake)\b/.test(t)) return 'boat';
  if (/\bhit a\b/.test(t) && !/\b(car|truck|van|vehicle|subaru)\b/.test(t)) return 'animal';
  if (/\b(car|truck|van|vehicle|subaru)\b/.test(t)) return 'crash';
  if (/\bhit a\b/.test(t)) return 'animal';
  return 'other';
}

function makeTitle(what, kind) {
  let s = typeof what === 'string' ? what.replace(/\s+/g, ' ').trim() : '';
  if (!s) return KIND_META[kind].title;
  if (s.length > 80) s = s.slice(0, 77).trimEnd() + '...';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------------------------------------
// tasks
// ---------------------------------------------------------------------------------------------

function task(id, title, detail, kind, done) {
  return { id, title, detail, kind, done: !!done };
}

function tasksFor(kind, photoCount) {
  const hasPhotos = photoCount > 0;
  const photosTask = (title, detail) => task('t_photos', title, detail, 'photo', hasPhotos);
  const drive = task(
    't_drive',
    'Can you still drive the car?',
    "If not, reply 'tow' and I'll send a tow truck \u2014 towing is covered up to $100.",
    'answer'
  );
  switch (kind) {
    case 'animal':
      return [
        drive,
        photosTask('Photos of the damage', 'Front, sides and the road if you can, in daylight is fine. Skip anything unsafe.'),
      ];
    case 'crash':
      return [
        drive,
        photosTask('Photos of the damage and the other car', 'A few steps back first, then close up. Skip anything unsafe.'),
        task('t_other_driver', "Other driver's name, phone and insurance", "Write what you know. If you don't have it yet, say so and I'll help.", 'answer'),
        task('t_police', 'Police report number (if police came)', "If no police came, just reply 'none'.", 'answer'),
      ];
    case 'theft':
      return [
        task('t_police', 'Police report number', "Please call the police first if you haven't. If it's still being filed, reply 'later'.", 'answer'),
        task('t_taken', 'What was taken?', 'A list is fine. Say roughly what each thing cost.', 'answer'),
      ];
    case 'home':
    case 'storm':
      return [
        photosTask('Photos of the damage', 'Wide shots of the room or yard first, then close-ups. Skip anything unsafe.'),
        task('t_receipts', 'Receipts for any emergency repairs', 'A tarp, a plumber, drying fans, a hotel. A photo of each receipt is fine.', 'document'),
      ];
    case 'boat':
      return [
        task('t_where', 'Where is the boat now?', "At the dock, on the trailer, at a shop, or still on the lake? If it's afloat, tell me.", 'answer'),
        photosTask('Photos of the boat and motor', 'The damage, the whole boat, and the motor. Daylight is best.'),
      ];
    default:
      return [
        task('t_more', 'Tell me a bit more about what happened', 'A few sentences is plenty.', 'answer'),
        photosTask('Any photos you have', "Photos are optional, but they help."),
      ];
  }
}

// ---------------------------------------------------------------------------------------------
// the first message (at about +6.5 s). Short paragraphs, 90 words or fewer.
// ---------------------------------------------------------------------------------------------

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
function countWord(n) {
  return NUMBER_WORDS[n] || String(n);
}

const CORE = {
  animal: [
    "Hitting a deer is covered under Comprehensive on your Outback. It is not an at-fault accident, so it won't count against you.",
    'You pay the first $250. That is your deductible, the part you pay first. We pay the rest of the repairs. A rental car is covered up to $40 a day for 30 days.',
  ],
  crash: [
    'This falls under Collision on your Outback. You pay the first $500. We pay the rest of the repair.',
    'If the other driver was at fault, we ask their insurance to pay us back, and you may get your $500 back.',
  ],
  theft: [
    "If you haven't yet, please call the police. We'll need the report number.",
    'Your car policy covers the car itself, and you pay the first $250. Things stolen from inside the car, like a laptop or a purse, are paid by your Home policy instead. There you pay the first $1,000.',
  ],
  home: [
    "If it's safe, stop more damage. Shut off the water, or cover a hole with a tarp, and keep every receipt. Reasonable repairs are part of your claim.",
    "You pay the first $1,000 of the repair. We pay the rest of what's covered.",
  ],
  storm: [
    "If it's safe, stop more damage with a tarp or a board, and keep every receipt. Reasonable repairs are part of your claim.",
    'To be honest about money: for wind and hail you pay the first 2% of your house. That is $7,700, not $1,000. If the repair costs less, you pay all of it.',
  ],
  boat: [
    'Your Boat policy covers hitting things, storms, fire and theft. You pay the first $500, and we pay the rest of the repair. A stolen motor is covered only if it was locked on.',
    'If the boat is still afloat and unsafe, tell me. A rescue tow is covered up to $1,000.',
  ],
  other: [
    "I'd like to understand it first. Then I can tell you honestly what is covered and what isn't. If it isn't covered, I'll say so plainly and tell you why.",
  ],
};

const BRIEF = {
  animal: "When you're ready: hitting a deer is covered under Comprehensive on your Outback, and it won't count against you. You pay the first $250. A rental car is covered up to $40 a day for 30 days.",
  crash: "When you're ready: a crash is covered under Collision on your Outback. You pay the first $500, and we pay the rest of the repair.",
  theft: "When you're ready: call the police for a report number. Your car policy covers the car, and you pay the first $250. Things stolen from inside it are under your Home policy, with a $1,000 deductible.",
  home: "When you're ready: stop more damage if you safely can, and keep your receipts. You pay the first $1,000, and we pay the rest of what's covered.",
  storm: "When you're ready: stop more damage if you safely can, and keep your receipts. For wind and hail you pay the first 2% of your house, which is $7,700. If the repair costs less, you pay all of it.",
  boat: "When you're ready: your Boat policy covers hitting things, storms, fire and theft. You pay the first $500. A stolen motor is covered only if it was locked on.",
  other: "When you're ready, tell me what happened and I'll tell you honestly what is covered.",
};

function greeting(kind, N, AF) {
  switch (kind) {
    case 'animal':
      return `Hi ${N}, this is ${AF}. I'm glad you're safe. That matters most.`;
    case 'crash':
      return `Hi ${N}, I'm ${AF}. I'm glad you're okay, and I'm sorry about the crash.`;
    case 'theft':
      return `Hi ${N}, ${AF} here. I'm sorry that happened.`;
    case 'home':
      return `Hi ${N}, this is ${AF}. I'm sorry about the damage, and I'm glad you're safe.`;
    case 'storm':
      return `Hi ${N}, this is ${AF}. I'm sorry about the storm damage, and I'm glad you're safe.`;
    case 'boat':
      return `Hi ${N}, ${AF} here. I'm sorry about Second Wind. I'm glad you're safe.`;
    default:
      return `Hi ${N}, I'm ${AF}. I'm sorry something has happened.`;
  }
}

function askLine(kind, tasks, photoCount) {
  const open = tasks.filter((t) => !t.done).length;
  if (kind === 'other') {
    return photoCount > 0
      ? "Thank you for the photos. Please tell me more about what happened, below. There's no rush."
      : "Please tell me a bit more about what happened, below. Send photos if you have them. There's no rush.";
  }
  if (kind === 'theft') return "Tell me what was taken, and I'll take it from there.";
  if (kind === 'home' || kind === 'storm') {
    return photoCount > 0
      ? 'Thank you for the photos. Please send your receipts when you can.'
      : 'Please send photos of the damage and your receipts when you can.';
  }
  const thanks = photoCount > 0 ? 'Thank you for the photos. ' : '';
  const n = countWord(open);
  const skip = open > 2 ? " Skip any you don't know yet." : '';
  return `${thanks}I have ${n} ${open === 1 ? 'thing' : 'things'} for you below.${skip}`;
}

function firstMessage({ kind, safe, photoCount, customerFirst, adjuster, tasks }) {
  const N = customerFirst;
  const AF = firstName(adjuster);
  const ask = askLine(kind, tasks, photoCount || 0);
  const hurt = safe === 'hurt';
  const unsure = safe === 'unsure';
  if (hurt || unsure) {
    const intro = hurt
      ? `Hi ${N}, this is ${AF}. I see someone was hurt. Please call 911 if you haven't, or our claims line at ${CLAIMS_PHONE}, any hour. I'm here.`
      : `Hi ${N}, this is ${AF}. You weren't sure everyone is okay. If anyone has any pain or feels dizzy, please call 911 or get checked.`;
    return [intro, 'Your health comes first.', BRIEF[kind] || BRIEF.other, ask].join('\n\n');
  }
  return [greeting(kind, N, AF), ...(CORE[kind] || CORE.other), ask].join('\n\n');
}

function coverageNoteFor(kind) {
  switch (kind) {
    case 'animal':
      return 'Covered under Comprehensive on your Outback. You pay the $250 deductible.';
    case 'crash':
      return 'Covered under Collision on your Outback. You pay the $500 deductible.';
    case 'theft':
      return 'Your car is covered for theft. You pay the first $250. Things stolen from inside it are paid by your Home policy, where you pay the first $1,000.';
    case 'home':
      return 'Covered under your Home policy. You pay the first $1,000.';
    case 'storm':
      return 'Covered under your Home policy. For wind and hail, you pay the first $7,700 (2% of your house).';
    case 'boat':
      return 'Covered under your Boat policy. You pay the first $500.';
    default:
      return "We haven't decided yet which part of your policy applies. Your adjuster will tell you plainly.";
  }
}

function moneyNoteFor(kind) {
  switch (kind) {
    case 'animal':
    case 'theft':
      return 'You pay the first $250. We pay the rest of the covered repairs.';
    case 'crash':
      return 'You pay the first $500. We pay the rest of the covered repairs. You may get your $500 back if the other driver was at fault.';
    case 'home':
      return 'You pay the first $1,000. We pay the rest of what is covered.';
    case 'storm':
      return 'For wind and hail you pay the first $7,700 (2% of your house). If the repair costs less than that, you pay all of it.';
    case 'boat':
      return 'You pay the first $500. We pay the rest of the covered repair.';
    default:
      return 'Your share depends on what happened. Your adjuster will tell you the exact amount.';
  }
}

// ---------------------------------------------------------------------------------------------
// claim state changes
// ---------------------------------------------------------------------------------------------

function openTasks(d) {
  return d.tasks.filter((t) => !t.done);
}

function headlineFor(d, adjuster) {
  const AF = adjuster ? firstName(adjuster) : 'Your adjuster';
  switch (d.status) {
    case 'received':
      return 'We have your claim. An adjuster is being assigned.';
    case 'with_adjuster':
      return `${AF} is reading your claim.`;
    case 'waiting_on_you': {
      const open = openTasks(d);
      return open.length ? 'Waiting on you: ' + open[0].title : `Thanks. ${AF} is reading what you sent.`;
    }
    case 'in_review':
      return `With ${AF}: preparing your estimate`;
    default:
      return d.headline;
  }
}

function waitingNext(d, adjuster) {
  const AF = firstName(adjuster);
  const P = pronouns(adjuster);
  const n = openTasks(d).length;
  return {
    title: `${AF} needs ${countWord(n)} ${n === 1 ? 'thing' : 'things'} from you`,
    text: `Open the list below. Answer in the messages, or add photos. The sooner ${AF} has them, the sooner ${P.sub} can get your claim moving.`,
    when: 'Waiting on you',
  };
}

function step(d, key) {
  return d.steps.find((s) => s.key === key);
}

/** t≈+2 s: an adjuster takes the claim. */
function assign(d, adjuster, atIso) {
  d.status = 'with_adjuster';
  d.adjuster = { ...adjuster };
  d.holder = `${adjuster.name}, your adjuster`;
  const received = step(d, 'received');
  const assigned = step(d, 'assigned');
  const review = step(d, 'review');
  if (received) received.state = 'done';
  if (assigned) {
    assigned.state = 'done';
    assigned.at = atIso;
  }
  if (review) {
    review.state = 'now';
    review.at = atIso;
  }
  d.headline = headlineFor(d, adjuster);
  d.next = {
    title: `${firstName(adjuster)} is reading your claim`,
    text: `${firstName(adjuster)} will write to you here in a moment.`,
  };
}

/** Tasks are open (or none are): set status, headline, next, steps. */
function settle(d, adjuster, atIso) {
  const open = openTasks(d);
  const review = step(d, 'review');
  if (open.length > 0) {
    d.status = 'waiting_on_you';
    d.headline = headlineFor(d, adjuster);
    d.next = waitingNext(d, adjuster);
    if (review) {
      review.state = 'now';
      review.note = 'Waiting for what you send';
    }
  } else {
    enterReview(d, adjuster, atIso);
  }
}

function enterReview(d, adjuster, atIso) {
  const AF = firstName(adjuster);
  const P = pronouns(adjuster);
  const finishing = d.steps.some((s) => s.key === 'estimate' && s.state === 'now');
  d.status = 'in_review';
  d.headline = headlineFor(d, adjuster);
  d.next = {
    title: "We're reviewing your claim",
    text: `${AF} is ${finishing ? 'finishing your estimate' : 'putting together the estimate'}. You'll hear from ${P.obj} within 2 business days; nothing more is needed from you right now.`,
    when: 'Within 2 business days',
  };
  const review = step(d, 'review');
  if (review) {
    review.state = 'now';
    review.at = review.at || atIso;
    review.note = `${AF} is going through your claim`;
  }
}

// ---------------------------------------------------------------------------------------------
// replies to the customer
// ---------------------------------------------------------------------------------------------

const RE = {
  tow: /\btow(ed|ing)?\b/,
  positive: /\b(yes|yeah|yep|yup|yessir|drive|drives|driving|driveable|drivable|drove)\b/,
  negative: /\b(no|nope|can'?t|cannot|won'?t|unable|not)\b|\bun-?driv/,
  rental: /\brental\b|\brent(ing)? (a|another) car\b|\bloaner\b|\bcourtesy car\b/,
  deductible: /deductible|how much (do|will|would) i (have to )?pay|what do i pay/,
  timeline: /how long|how soon|when will|when can|when do i|when should|timeline|how many days/,
  call: /\bcall\b|\bphone\b|\bphone number\b|talk to (you|someone)|speak (to|with)/,
  thanks: /\bthank(s| you)\b|\bthx\b/,
  wantsDoc: /invoice|receipt|\bbill\b/,
};

function deductibleLine(d) {
  switch (d.kind) {
    case 'animal':
    case 'theft':
      return 'For this claim, your deductible is $250. That is the part you pay first. We pay the rest of the covered repairs.';
    case 'crash':
      return 'For this claim, your deductible is $500. That is the part you pay first. If the other driver was at fault, you may get it back.';
    case 'home':
      return 'For this claim, your deductible is $1,000. That is the part you pay first. We pay the rest of what is covered.';
    case 'storm':
      return 'For this claim, wind and hail have a bigger deductible: $7,700, which is 2% of your house. If the repair costs less, you pay all of it.';
    case 'boat':
      return 'For this claim, your deductible is $500. That is the part you pay first. We pay the rest of the covered repair.';
    default:
      return "I don't know yet which part of your policy applies. When I do, I'll tell you the exact amount. It will be $250, $500 or $1,000.";
  }
}

function rentalLine(d) {
  if (d.policyId === 'auto') {
    return 'A rental car is covered at $40 a day, for up to 30 days, while your car is being fixed after a covered loss. If the rental costs more, you pay the rest. Keep the receipts.';
  }
  if (d.policyId === 'home') {
    return "A rental car isn't part of a home claim. But if you can't live in your house while it is repaired, we pay for a hotel or a rental home, and extra meals, up to $77,000. Please tell me before you book.";
  }
  return "Your Boat policy doesn't pay to rent another boat. I'm sorry. A rescue tow on the lake is covered, up to $1,000.";
}

function timelineLine(d) {
  if (d.status === 'in_review') {
    return "I'll finish your estimate within 2 business days. After you approve it, the payment goes out within 5 days. I'll tell you the moment anything changes.";
  }
  return "Once I have what I need, I'll finish your estimate within 2 business days. After you approve it, the payment goes out within 5 days. I'll tell you the moment anything changes.";
}

function callLine(adjuster) {
  return `You can call me at ${adjuster.phone}, ${adjuster.hours.replace(', usually replies within an hour', '')}. After hours, the claims line is ${CLAIMS_PHONE}. It answers any hour.`;
}

/**
 * Work out what the adjuster does about one customer message, changing the claim as needed.
 * ctx: { text, photoCount, taskId, markedTaskId }   flags: { tow: boolean } (per-claim, mutated)
 * Returns { system: string[], text: string }.
 */
function composeReply(d, adjuster, customerFirst, ctx, flags, atIso) {
  const N = customerFirst;
  const system = [];
  const paras = [];
  const lower = String(ctx.text || '').toLowerCase();
  let progressed = !!ctx.markedTaskId;

  if (d.status === 'paid' || d.status === 'closed') {
    return {
      system,
      text: `Thanks ${N}. I've added your note to the file.\n\nThis claim is paid and finished. If something new has happened, please report it as a new claim.`,
    };
  }

  const wasWaiting = d.status === 'waiting_on_you';
  const mark = (t) => {
    if (t && !t.done) {
      t.done = true;
      progressed = true;
    }
  };
  const driveTask = d.tasks.find((t) => t.id === 't_drive');
  const named = ctx.taskId ? d.tasks.find((t) => t.id === ctx.taskId) : null;

  // photos or documents
  if (ctx.photoCount > 0) {
    let t = ctx.markedTaskId ? d.tasks.find((x) => x.id === ctx.markedTaskId) : null;
    if (!t) {
      const open = d.tasks.filter((x) => !x.done && (x.kind === 'photo' || x.kind === 'document'));
      t = (RE.wantsDoc.test(lower) && open.find((x) => x.kind === 'document')) || open.find((x) => x.kind === 'photo') || open.find((x) => x.kind === 'document') || null;
      mark(t);
    }
    if (t) paras.push(t.kind === 'document' ? "Thank you. I've got that and added it to your file." : 'Thank you, those photos are clear and helpful.');
    else paras.push("Thank you. I've added the photos to your file.");
  }

  // tow, or "can you still drive?"
  let driveHandled = false;
  if (driveTask && RE.tow.test(lower)) {
    driveHandled = true;
    mark(driveTask);
    if (!flags.tow) {
      flags.tow = true;
      system.push('Tow truck requested');
      paras.push(`Okay, ${N}. I've asked for a tow truck. The driver should call you within 45 minutes. Towing is covered up to $100. If the driver quotes more than that, call me before you agree.`);
    } else {
      paras.push(`The tow truck is already on its way, ${N}. The driver should call you soon. If you haven't heard in an hour, call me at ${adjuster.phone}.`);
    }
  } else if (driveTask && !driveTask.done && (ctx.taskId === 't_drive' || RE.positive.test(lower) || RE.negative.test(lower))) {
    driveHandled = true;
    mark(driveTask);
    const yes = /\b(yes|yeah|yep|yup|yessir)\b/.test(lower);
    const no = !yes && RE.negative.test(lower);
    if (no) {
      paras.push("I'm sorry to hear that. If it can't be driven, reply 'tow' and I'll send a tow truck. Towing is covered up to $100.");
    } else {
      paras.push('Good. Then you do not need a tow. Take it to any shop you like, or I can suggest Lakeside Collision on Wharf Street. Please get a written estimate and send it to me here.');
    }
  }

  // questions
  const asksRental = RE.rental.test(lower);
  const asksDeductible = RE.deductible.test(lower);
  const asksTimeline = RE.timeline.test(lower);
  const asksCall = RE.call.test(lower) && (lower.includes('?') || lower.length < 40);
  if (asksRental) paras.push(rentalLine(d));
  if (asksDeductible) paras.push(deductibleLine(d));
  if (asksTimeline) paras.push(timelineLine(d));
  if (asksCall) paras.push(callLine(adjuster));
  const isQuestion = asksRental || asksDeductible || asksTimeline || asksCall;

  const justThanks = RE.thanks.test(lower) && lower.length < 60 && !isQuestion && !driveHandled && ctx.photoCount === 0;
  if (justThanks) paras.push(`You're welcome, ${N}. I'm here if anything comes up.`);

  // a plain answer to one of my questions
  const plain = !isQuestion && !justThanks && !driveHandled && lower.trim().length > 3;
  const canConsume = ctx.photoCount === 0 || (named && named.kind === 'answer');
  if (plain && canConsume) {
    const t = named && named.kind === 'answer' && !named.done ? named : d.tasks.find((x) => !x.done && x.kind === 'answer');
    if (t) {
      mark(t);
      if (paras.length === 0) paras.push(`Thanks ${N} \u2014 I've added that to your file.`);
    }
  }

  if (paras.length === 0) paras.push(`Thanks ${N} \u2014 I've added that to your file.`);

  // where does that leave the claim?
  const open = openTasks(d);
  if (wasWaiting && d.tasks.length > 0 && open.length === 0) {
    const finishing = d.steps.some((s) => s.key === 'estimate' && s.state === 'now');
    paras.push(`That's everything I need for now. Thank you, ${N}.\n\nI'm ${finishing ? 'finishing' : 'putting together'} your estimate. You'll hear from me within 2 business days. Nothing more is needed from you right now.`);
    enterReview(d, adjuster, atIso);
  } else if (progressed && open.length > 0 && wasWaiting) {
    paras.push(
      open.length === 1
        ? `What I still need: ${open[0].title}${/[.?!]$/.test(open[0].title) ? '' : '.'}`
        : 'What I still need:\n' + open.map((t, i) => `${i + 1}. ${t.title}`).join('\n')
    );
    d.headline = headlineFor(d, adjuster);
    d.next = waitingNext(d, adjuster);
  } else if (wasWaiting) {
    d.headline = headlineFor(d, adjuster);
  }

  return { system, text: paras.join('\n\n') };
}

module.exports = {
  KINDS,
  KIND_META,
  adjusterFor,
  firstName,
  pronouns,
  inferKind,
  makeTitle,
  tasksFor,
  firstMessage,
  coverageNoteFor,
  moneyNoteFor,
  headlineFor,
  openTasks,
  assign,
  settle,
  enterReview,
  composeReply,
};
