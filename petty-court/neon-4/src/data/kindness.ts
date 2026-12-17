import { CourtCase } from './types';

/**
 * "Kind Underneath" Guardrail:
 * Prevents cruel, insulting, appearance-shaming, or genuinely hurtful filings/comments,
 * keeping So Sue Me strictly fun, warm, harmless friend-group comedy.
 */
const BLOCKED_PATTERNS: RegExp[] = [
  /\b(ugly|fat|stupid|idiot|moron|loser|pathetic|worthless|disgusting|freak|trash|scum)\b/i,
  /\b(hate\s+you|nobody\s+likes\s+you|kill\s+yourself|kys|shut\s+up\s+forever|die)\b/i,
  /\b(slur|bitch|asshole|bastard|whore|slut|retard|faggot|cunt)\b/i,
  /\b(bully|harass|ugly\s+face|no\s+friends|unloved)\b/i,
];

export interface KindnessCheckResult {
  allowed: boolean;
  bailiffMessage?: string;
}

export function checkKeepItPetty(text: string): KindnessCheckResult {
  const cleaned = text.trim();
  if (!cleaned) return { allowed: true };

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        allowed: false,
        bailiffMessage:
          'OUT OF ORDER — TOO REAL! Petty Court only hears harmless nonsense (stolen fries, fake "omw"s, charger hoarding, aux crimes). Keep it something you’ll both laugh about tomorrow.',
      };
    }
  }
  return { allowed: true };
}

/**
 * Pile-on protection: Nobody gets dogpiled with more than 2 open cases at once.
 */
export function checkPileOnProtection(
  defendantId: string,
  defendantName: string,
  cases: CourtCase[]
): { allowed: boolean; message?: string } {
  const activeAgainst = cases.filter(
    (c) =>
      c.defendantId === defendantId &&
      ['SUMMONED', 'DELIBERATING', 'VERDICT_READY', 'SENTENCED', 'PROOF_SUBMITTED'].includes(c.status)
  );
  if (activeAgainst.length >= 2) {
    return {
      allowed: false,
      message: `Docketing Pause: ${defendantName} already has ${activeAgainst.length} open cases on the bench! Give them a breather — settle one first or summon somebody else.`,
    };
  }
  return { allowed: true };
}

export const COURT_CHARTER_RULES = [
  {
    section: '§ 1. PETTY ONLY, NEVER CRUEL',
    body: 'This court hears stolen fries, hostage chargers, fake ETAs, and skipped songs. Anything meant to actually sting is stamped Out of Order on sight.',
  },
  {
    section: '§ 2. NO DOGPILING',
    body: 'Nobody gets stacked with more than two open cases at once. Even the group’s chief fry bandit deserves a breather.',
  },
  {
    section: '§ 3. HARMLESS, FUN SENTENCES',
    body: 'Every sentence is cheap, silly, and affectionate — a $4 fry, a Victorian apology poem, or surrendering the aux. Never embarrassing, never punishing.',
  },
  {
    section: '§ 4. INSTANT TRUCE AT ANY TIME',
    body: 'Not feeling the joke anymore? Tap "Call a Truce" on any case to seal it permanently with zero record stain. Friends always outrank fries.',
  },
];
