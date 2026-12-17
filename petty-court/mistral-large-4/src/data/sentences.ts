import { pick } from "./friends";

interface SentenceCtx {
  name: string; // defendant first name
  plaintiff: string; // plaintiff name
  charge: string;
  fine: number;
}

const BY_CATEGORY: Record<string, string[]> = {
  food: [
    "Must buy {name} a replacement meal AND eat one fry in front of the plaintiff as an apology.",
    "Sentenced to 3 days as the group's official snack guardian. No eating after 10pm.",
    "Must write a formal apology to the fries and read it aloud at the next dinner.",
    "Banned from the group snack drawer until further notice, and fined {fine} fries.",
    "Must cook dinner for the group and watch everyone else eat first. No fries. Ever. Again.",
  ],
  property: [
    "Must return the item within 24 hours, wrapped like a gift, with a handwritten label.",
    "Sentenced to be the group's charger/hoodie butler for one month. Every request, answered.",
    "Must tape a photo of the returned item to the group chat door. Literally the door.",
    "Fined {fine} fries and must say 'thank you for lending it' 10 times, sincerely.",
    "The item is declared communal property of the group. {name} may borrow it with a 3-day booking.",
  ],
  time: [
    "Must send a location pin every 10 minutes for one week. 'On my way' without a pin is perjury.",
    "Sentenced to arrive 15 minutes early to everything for a month and announce it loudly.",
    "Must set 12 alarms named 'LEAVE NOW'. The jury will check.",
    "Fined {fine} fries per minute of lateness, payable in actual fries at the next meetup.",
    "Must wear a watch. A real one. The jury will ask to see it.",
  ],
  money: [
    "Must pay the group's next bill in full, in cash, with a small speech of remorse.",
    "Sentenced to Venmo the owed amount plus a 10% 'sorry tax' in fries.",
    "Must carry exact change for one month and show it when asked.",
    "Fined {fine} fries and appointed treasurer of the group chat for a month. With receipts.",
  ],
  noise: [
    "All voice notes over 30 seconds are now crimes against the group. Sentenced to text like it's 2004.",
    "Must send one (1) voice note per day, max 15 seconds, topic approved by the plaintiff.",
    "Fined {fine} fries and banned from voice notes after 10pm. The pigeon is not a valid topic.",
    "Sentenced to record a 30-second apology voice note and send it to everyone at a reasonable hour.",
  ],
  chat: [
    "Must reply to every message within 5 minutes for a week. The jury is watching the read receipts.",
    "Sentenced to like every playlist song the plaintiff sends, no exceptions, for a month.",
    "Fined {fine} fries and must post a public apology in the group chat, pinned by the plaintiff.",
    "Must rename the group chat to something the plaintiff chooses for 7 days.",
  ],
  custom: [
    "Must perform one (1) ridiculous but harmless task chosen by the plaintiff within 48 hours.",
    "Fined {fine} fries, payable in snacks at the next hangout. No IOUs.",
    "Sentenced to a full apology, delivered in person, with eye contact.",
    "Must change their profile picture to something the plaintiff picks for one week.",
    "Community service: organize the next hangout, including snacks, and arrive 15 minutes early.",
  ],
};

const GENERIC = BY_CATEGORY.custom;

export function makeSentence(category: string, ctx: SentenceCtx, severity: number): string {
  const pool = BY_CATEGORY[category] ?? GENERIC;
  const s = pick(pool);
  return s
    .replaceAll("{name}", ctx.name)
    .replaceAll("{plaintiff}", ctx.plaintiff)
    .replaceAll("{charge}", ctx.charge)
    .replaceAll("{fine}", String(ctx.fine));
}

export function fineFor(severity: number, rng: () => number = Math.random): number {
  const base = [3, 5, 8, 12, 20][Math.min(severity, 4)];
  return base + Math.floor(rng() * 3);
}
