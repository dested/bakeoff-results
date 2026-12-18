import {
  CATEGORY_META,
  DANIEL,
  buildPayloadFromInput,
} from '@/data/seed';
import type {
  Category,
  Claim,
  ClaimPayload,
  Draft,
  Message,
  OutboxItem,
  TimelineStep,
} from './types';
import { makeId, shortDate, smartTime, usdWhole } from './format';

export function whenLabelForDraft(draft: Draft, now: Date = new Date()): string {
  if (draft.whenChoice === 'now') return 'Just now';
  if (draft.whenChoice === 'today') return `Earlier today, ${shortDate(now)}`;
  return draft.whenLabel.trim() || 'Earlier';
}

export function draftToPayload(draft: Draft, now: Date = new Date()): ClaimPayload {
  if (!draft.category || !draft.what) {
    throw new Error('A claim needs a category and what happened.');
  }
  const input = {
    category: draft.category,
    what: draft.what,
    where: draft.where || CATEGORY_META[draft.category].whereDefault,
    when: { label: whenLabelForDraft(draft, now), iso: draft.whenIso },
    note: draft.note,
    safe: draft.safe ?? true,
    others: draft.others || 'No one else was involved',
    photos: draft.photos,
  };
  return buildPayloadFromInput(input, now);
}

export function draftProgress(draft: Draft | null): 'new' | 'details' | 'review' {
  if (!draft || !draft.category || !draft.what) return 'new';
  if (draft.safe === undefined || !draft.others) return 'details';
  return 'review';
}

export type AdjusterReply = {
  author?: string;
  body: string;
  at?: string;
};

export function firstAnswerFor(payload: ClaimPayload, at: string = new Date().toISOString()): Message {
  const what = payload.what.toLowerCase();
  let body: string;
  if (payload.category === 'auto' && /(deer|animal)/.test(what)) {
    body =
      "Hi Ruth, this is Daniel at Harbor & Pine. I'm sorry about the deer — and glad you're safe. Hitting an animal is covered under your comprehensive coverage, and I've already noted your $500 deductible so there are no surprises. I've sent Harbor Point Towing to Route 9. Nothing else is needed from you tonight. I'll call by 9 AM with the repair shop details.";
  } else if (payload.category === 'auto') {
    body =
      "Hi Ruth, this is Daniel at Harbor & Pine. Thanks for sending this — and I'm glad you're safe. Your car is covered, and I've noted your $500 deductible. I've arranged a tow and a rental car if you need one. Nothing else is needed from you tonight. I'll call by 9 AM with the repair shop details.";
  } else if (payload.category === 'home') {
    body =
      "Hi Ruth, this is Daniel at Harbor & Pine. I'm sorry this happened at home. I have your photos and details, and I've opened your claim. If water is still coming in, keep the main valve off. Nothing else is needed from you tonight. I'll call by 9 AM with the next step.";
  } else {
    body =
      "Hi Ruth, this is Daniel at Harbor & Pine. Thanks for sending this — I'm glad you're safe. I've opened your boat claim and noted your $250 deductible. If the boat is at the marina, please leave it tied up and don't move it until we talk. I'll call by 9 AM with next steps.";
  }
  return {
    id: `m-${payload.id}-1`,
    from: 'adjuster',
    author: 'Daniel',
    body,
    at,
  };
}

export function deductibleFor(category: Category): number {
  return category === 'auto' ? 500 : category === 'home' ? 1000 : 250;
}

export function coverageLineFor(payload: ClaimPayload): string {
  if (payload.category === 'auto') {
    return /(deer|animal)/.test(payload.what.toLowerCase())
      ? 'Covered under your auto policy · comprehensive'
      : 'Covered under your auto policy';
  }
  if (payload.category === 'home') return 'Covered under your home policy · sudden damage';
  return 'Covered under your boat policy · collision';
}

export function claimFromOutbox(
  item: OutboxItem,
  reply?: AdjusterReply,
  now: Date = new Date(),
): Claim {
  const p = item.payload;
  const receivedAt = reply?.at ?? now.toISOString();
  const adjusterMessage: Message = {
    id: `m-${p.id}-1`,
    from: 'adjuster',
    author: reply?.author || DANIEL.firstName,
    body: reply?.body || firstAnswerFor(p).body,
    at: receivedAt,
  };
  const receivedLabel = smartTime(receivedAt, now);
  const timeline: TimelineStep[] = [
    {
      title: 'Sent from your phone',
      detail: 'Saved first, then sent by itself when you had signal.',
      at: p.createdAt,
      state: 'done',
    },
    {
      title: 'Claim received by Harbor & Pine',
      detail: "You're covered. We opened a file and let Daniel know.",
      at: receivedAt,
      state: 'done',
    },
    {
      title: "Daniel's first review",
      detail: 'Daniel is looking at your photos and details and setting up the next step.',
      state: 'current',
    },
    {
      title: 'Estimate and next step',
      detail: 'Daniel calls you by 9 AM with the repair shop or a visit time.',
      state: 'next',
    },
    {
      title: 'Repair or payment',
      detail: 'We pay the shop directly, or pay you minus your deductible.',
      state: 'next',
    },
    {
      title: 'Claim closed',
      detail: 'You get a written summary of what was paid.',
      state: 'next',
    },
  ];
  return {
    id: p.id,
    category: p.category,
    what: p.what,
    where: p.where,
    when: p.when,
    whenIso: p.whenIso,
    note: p.note,
    safe: p.safe,
    others: p.others,
    photos: p.photos,
    status: 'waiting_on_us',
    statusLabel: "We're on it",
    waitingOn: 'company',
    waitingTitle: 'Daniel is reviewing your claim',
    waitingDetail:
      "He has your photos and details. He's arranging the next step and will call you by 9 AM. You don't need to do anything right now.",
    adjuster: DANIEL,
    messages: [adjusterMessage],
    timeline,
    createdAt: p.createdAt,
    submittedLabel: `${p.submittedLabel} · received ${receivedLabel}`,
    deductible: deductibleFor(p.category),
    coverageLine: coverageLineFor(p),
    unread: true,
    isSeed: false,
  };
}

export function approveHomeQuote(claim: Claim, now: Date = new Date()): Claim {
  if (claim.action?.kind !== 'approve_quote') return claim;
  const amount = claim.action.amount;
  const at = now.toISOString();
  const timeline = claim.timeline.map((step, index) => {
    if (index === 3) {
      return {
        title: 'You approved the quote',
        detail: `You approved ${claim.action?.quoteFrom}'s ${usdWhole(amount)} quote.`,
        at,
        state: 'done' as const,
      };
    }
    if (index === 4) {
      return {
        title: 'Scheduling your repair',
        detail:
          'Daniel asked Tidewater Plumbing to call you with two dates. We are waiting on them.',
        state: 'current' as const,
      };
    }
    return step;
  });
  const messages: Message[] = [
    ...claim.messages,
    {
      id: makeId('m'),
      from: 'you',
      author: 'You',
      body: `I approve the ${claim.action.quoteFrom} quote for ${usdWhole(amount)}.`,
      at,
    },
    {
      id: makeId('m'),
      from: 'adjuster',
      author: 'Daniel',
      body: "Thanks, Ruth — approved. I've asked Tidewater Plumbing to call you with two repair dates, and I'll post the date here as soon as they confirm. You don't need to do anything else.",
      at: new Date(now.getTime() + 1200).toISOString(),
    },
  ];
  return {
    ...claim,
    status: 'waiting_on_us',
    statusLabel: "We're on it",
    waitingOn: 'company',
    waitingTitle: 'Harbor & Pine is on it',
    waitingDetail:
      'Daniel is waiting on Tidewater Plumbing to confirm a repair date. You don’t need to do anything right now.',
    action: undefined,
    timeline,
    messages,
    unread: false,
  };
}

export function claimKindLabel(category: Category): string {
  return category === 'auto' ? 'car' : category === 'home' ? 'home' : 'boat';
}

export function outboxProgressLabel(online: boolean): string {
  return online ? 'Sending…' : 'Waiting for signal';
}
