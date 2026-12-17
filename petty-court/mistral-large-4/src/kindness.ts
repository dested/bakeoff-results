// The Petty Court only hears petty matters. Anything that could turn into
// bullying is stopped before filing, kindly.
const BLOCKED = [
  "kill", "die", "hate you", "hate u", "loser", "stupid", "idiot", "dumb",
  "ugly", "fat", "shut up", "shut up", "retard", "slut", "whore", "nazi",
  "terrorist", "worthless", "pathetic", "kill yourself", "kys", "fuck you",
  "fag", "tranny", "bitch", "cunt", "racist",
];

export function isPettyEnough(text: string): boolean {
  const t = text.toLowerCase();
  return !BLOCKED.some((w) => t.includes(w));
}

export const KINDNESS_NOTE =
  "Whoa — the Petty Court only hears petty stuff. Keep it funny, not mean. Everyone in here is a friend.";

export const KINDNESS_FOOTER =
  "Everyone in this court is a friend. Keep it petty, keep it kind. Cases can always be burned.";

export const MAX_TEXT = 280;
