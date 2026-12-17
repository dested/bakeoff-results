import { Case } from "../lib/types";
import { generateStarterCases, seedFriendsCases } from "./cases";

let GLOBAL_CASES: Case[] | null = null;

export function getCases(): Case[] {
  if (!GLOBAL_CASES) GLOBAL_CASES = generateStarterCases();
  return GLOBAL_CASES;
}
export function setCases(c: Case[]) { GLOBAL_CASES = c; }
export function addCase(c: Case) { getCases().unshift(c); }
export { seedFriendsCases };
