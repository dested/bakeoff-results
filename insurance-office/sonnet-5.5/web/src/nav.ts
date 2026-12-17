import { useSyncExternalStore } from "react";

/** The last screen that wasn't a claim: where Esc on a claim opened from search returns to. */
export let lastPlace = "/";

/** Tiny router. In the film the address bar stays put so a reload replays it. */
let quiet = false;
let path = location.pathname + location.search;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setQuiet(start: string) {
  quiet = true;
  path = start;
}

export function go(to: string, replace = false) {
  if (to === path) return;
  if (!path.startsWith("/claims/")) lastPlace = path;
  path = to;
  if (!quiet) history[replace ? "replaceState" : "pushState"](null, "", to);
  emit();
}

window.addEventListener("popstate", () => {
  if (quiet) return;
  path = location.pathname + location.search;
  emit();
});

export const usePath = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => path,
  );

/** The list somebody came from, so a claim can offer previous / next. */
export const trail: { ids: string[]; from: string; last: string } = { ids: [], from: "/", last: "" };
export function openClaim(id: string, ids?: string[]) {
  trail.last = id;
  if (ids) {
    trail.ids = ids;
    trail.from = path;
  }
  go(`/claims/${id}`);
}

/** The claims this person looked at last, newest first. Kept for this window only. */
const seen = new Map<string, { id: string; customer: string }[]>();
export function visited(user: string, id: string, customer: string) {
  seen.set(user, [{ id, customer }, ...(seen.get(user) ?? []).filter((c) => c.id !== id)].slice(0, 6));
}
export const recent = (user: string) => seen.get(user) ?? [];

/** Somebody else has sat down: nothing of the last person's walk through the claims is theirs. */
export function forgetTrail() {
  trail.ids = [];
  trail.from = "/";
  trail.last = "";
  lastPlace = "/";
}
