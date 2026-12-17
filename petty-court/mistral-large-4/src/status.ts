import { C } from "@/theme";
import type { CaseStatus } from "@/store";

export function statusMeta(s: CaseStatus): { label: string; color: string; text: string } {
  switch (s) {
    case "awaiting_plea":
      return { label: "AWAITING PLEA", color: C.gold, text: C.ink };
    case "in_trial":
      return { label: "IN TRIAL", color: C.blue, text: "#fff" };
    case "appealed":
      return { label: "ON APPEAL", color: C.purple, text: "#fff" };
    case "verdict":
      return { label: "VERDICT IN", color: C.red, text: "#fff" };
    case "served":
      return { label: "SERVED ✓", color: C.green, text: "#fff" };
    default:
      return { label: "BURNED", color: "#8B8199", text: "#fff" };
  }
}

export const fmtTime = (t: number) => {
  const d = new Date(t);
  const now = Date.now();
  const diff = now - t;
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString();
};
