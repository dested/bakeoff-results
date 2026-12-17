import { useEffect, useRef, useSyncExternalStore } from "react";

/** true: handled. "native": nobody else gets it, and the browser does its usual thing. */
export type KeyHandler = (e: KeyboardEvent, key: string) => boolean | void | "native";

const stack: { fn: { current: KeyHandler }; level: number }[] = [];
let last = "";
const lastListeners = new Set<() => void>();

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) return true;
  return el.tagName === "INPUT" && !["checkbox", "radio", "button"].includes((el as HTMLInputElement).type);
};

/** "j", "shift+J", "ctrl+k", "Escape", "Enter", "ArrowDown" … */
function name(e: KeyboardEvent): string {
  let k = e.key;
  if (k === " ") k = "Space";
  if (e.ctrlKey || e.metaKey) return `ctrl+${k.toLowerCase()}`;
  if (e.altKey) return `alt+${k}`;
  if (e.shiftKey && k.length > 1) return `shift+${k}`;
  return k;
}

const PRETTY: Record<string, string> = { Escape: "Esc", ArrowDown: "↓", ArrowUp: "↑", Enter: "Enter ↵", "ctrl+enter": "Ctrl ↵", "ctrl+k": "Ctrl K" };

window.addEventListener("keydown", (e) => {
  if (e.key === "Shift" || e.key === "Control" || e.key === "Meta" || e.key === "Alt") return;
  const key = name(e);
  // While somebody is typing, only Esc, Ctrl chords and — in one-line text boxes — Enter and the up and down arrows are ours.
  const field = e.target as HTMLInputElement;
  const oneLine = field?.tagName === "INPUT" && ["text", "search"].includes(field.type);
  const fromBox = (key === "Enter" && field?.tagName === "INPUT") || (oneLine && (key === "ArrowDown" || key === "ArrowUp"));
  if (typing(e.target) && !(key === "Escape" || key.startsWith("ctrl+") || fromBox)) return;
  // A button or link reached with Tab does its own thing on Enter and Space.
  if ((key === "Enter" || key === "Space") && field?.matches?.("button, a[href]") && field.matches(":focus-visible")) return;
  // Native copy, paste, select-all and friends stay native inside inputs.
  if (typing(e.target) && ["ctrl+a", "ctrl+c", "ctrl+v", "ctrl+x", "ctrl+z"].includes(key)) return;
  const ordered = [...stack].sort((a, b) => b.level - a.level || stack.indexOf(b) - stack.indexOf(a));
  for (const h of ordered) {
    const taken = h.fn.current(e, key);
    if (taken === "native") return;
    if (taken) {
      e.preventDefault();
      e.stopPropagation();
      if (!typing(e.target)) {
        last = PRETTY[key] ?? key;
        lastListeners.forEach((l) => l());
      }
      return;
    }
  }
});

/** Higher levels hear keys first: 0 shell, 1 page, 2 panels on a page, 3 dialogs. */
export function useKeys(handler: KeyHandler, level = 1) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const entry = { fn: ref, level };
    stack.push(entry);
    return () => {
      stack.splice(stack.indexOf(entry), 1);
    };
  }, [level]);
}

export const useLastKey = () =>
  useSyncExternalStore(
    (l) => {
      lastListeners.add(l);
      return () => lastListeners.delete(l);
    },
    () => last,
  );
