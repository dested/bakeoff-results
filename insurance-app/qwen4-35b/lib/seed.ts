import raw from '../data/seed.json';
import type { Bill, Claim, CoverageSection, Policies, QuickAnswer, Seed } from './types';
import { DAY } from './theme';

export const seed = raw as Seed;

export function dueDateFromSeed(now = Date.now()): string {
  return new Date(now + seed.bill.dueInDays * DAY).toISOString();
}

export function buildBill(now = Date.now()): Bill {
  return {
    ...seed.bill,
    dueDate: dueDateFromSeed(now),
    paid: null,
  } as Bill;
}

export function buildClaims(now = Date.now()): Claim[] {
  return seed.claims.map((c) => {
    const createdAt = now - (c as { whenOffsetDays: number }).whenOffsetDays * DAY;
    const msgs = (c.messages || []).map((m, i) => ({
      id: `${c.id}-m${i}`,
      from: m.from as 'customer' | 'adjuster',
      text: m.text,
      at: now + (m as { offsetHours: number }).offsetHours * 3600000,
      photos: [],
    }));
    return {
      id: c.id,
      ref: c.ref,
      category: c.category,
      what: c.what,
      detail: c.detail,
      where: c.where,
      when: createdAt,
      safety: (c.safety as Claim['safety']) || 'safe',
      people: c.people || [],
      photos: [],
      createdAt,
      serverStatus: c.status as Claim['serverStatus'],
      waitingOn: (c as { waitingOn?: Claim['waitingOn'] }).waitingOn ?? null,
      amountPaid: (c as { amountPaid?: number }).amountPaid,
      closedAt: (c as { closedOffsetDays?: number }).closedOffsetDays
        ? now - (c as { closedOffsetDays: number }).closedOffsetDays * DAY
        : undefined,
      messages: msgs,
      adjuster: {
        name: seed.adjuster.name,
        initials: seed.adjuster.initials,
        title: seed.adjuster.title,
      },
    } satisfies Claim;
  });
}

export function buildBootstrap(now = Date.now()) {
  return {
    company: seed.company,
    customer: seed.customer,
    adjuster: seed.adjuster,
    policies: seed.policies as unknown as Policies,
    coverage: seed.coverage as unknown as Record<'home' | 'auto' | 'boat', CoverageSection>,
    quickAnswers: seed.quickAnswers as unknown as QuickAnswer[],
    bill: buildBill(now),
    claims: buildClaims(now),
  };
}