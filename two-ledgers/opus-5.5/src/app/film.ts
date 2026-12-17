// The film: the same program, the same keys, pressed by a clock. It starts from the year as it is in seed/ and saves nothing.
import { S } from "./store.ts";
import { sound } from "./sound.ts";

const press = (key: string) => window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const click = (sel: string, text?: string) => { const xs = [...document.querySelectorAll<HTMLElement>(sel)]; (text ? xs.find(x => x.textContent!.includes(text)) : xs[0])?.click(); };
const title = () => S.book.items.find(i => i.key === S.item)?.title ?? "";

/** Moves an element's scroll without a jump, over `ms`. */
function glide(sel: string, to: number, ms: number) {
  const el = document.querySelector(sel) as HTMLElement | null; if (!el) return; const from = el.scrollTop, t0 = performance.now(), end = Math.min(to, el.scrollHeight - el.clientHeight);
  const f = () => { const p = Math.min(1, (performance.now() - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2; el.scrollTop = from + (end - from) * e; if (p < 1) requestAnimationFrame(f); }; f();
}

export function runFilm() {
  sound.on = true; sound.start();
  const t0 = performance.now(), cues: [number, () => void][] = []; const at = (s: number, f: () => void) => cues.push([s, f]);
  /** Notes are set against the audio clock a bar at a time, so that they stay even while the page is busy. */
  const bar = (s: number, f: (t: number) => void) => at(s - 0.12, () => { if (sound.live) f(sound.t + 0.12); });
  // D, G, B minor, A: a string plucked in eighths over a held chord, thinner while there is something to read
  const CH: [number[], number[]][] = [[[38, 50, 57, 62], [62, 66, 69, 74]], [[43, 50, 55, 62], [62, 67, 71, 74]], [[35, 47, 54, 62], [62, 66, 71, 74]], [[45, 52, 57, 61], [61, 64, 69, 73]], [[40, 52, 55, 59], [59, 64, 67, 71]], [[43, 50, 55, 59], [59, 62, 67, 71]]];
  const BAR = 2.8, plan = [0, 1, 2, 3, 0, 4, 5, 3, 0, 1, 2, 4, 5, 3];
  plan.forEach((c, i) => bar(9.9 + i * BAR, t => {
    const [low, high] = CH[c]; sound.pad(low.slice(1), t, BAR, 0.022, 620); sound.note(low[0], t, 0.15, 3.4, 0, 0.8);
    const line = [0, 2, 1, 3, 2, 1, 3, 0]; line.forEach((n, k) => { if (i % 2 && k === 7) return; sound.note(high[n] + (i % 4 === 3 && k === 4 ? 12 : 0), t + (k * BAR) / 8 + (k % 2) * 0.012, 0.046 + (k === 0 ? 0.03 : 0) + (k % 4 === 0 ? 0.012 : 0), 1.5, (k % 2 ? 0.4 : -0.4), 0.85); });
  }));
  // the last part has no pulse: low strings, and the same four notes with the third flattened
  const DARK: [number, number[], [number, number][]][] = [[49.5, [38, 45, 53], [[65, 0.9], [64, 1.7], [62, 2.6]]], [53.0, [34, 46, 53], [[65, 0.6], [67, 1.4], [65, 2.3]]], [56.4, [31, 43, 50, 58], [[62, 0.5], [58, 1.3], [57, 2.2]]]];
  for (const [s, low, tune] of DARK) bar(s, t => { sound.pad(low.map(m => m + 12), t, 3.4, 0.03, 520); sound.note(low[0], t, 0.3, 4.5, 0, 0.6); for (const [m, d] of tune) sound.note(m, t + d, 0.085, 3.2, (m % 5 - 2) * 0.15, 0.8); });
  bar(59.6, t => { sound.note(38, t, 0.24, 5, 0, 0.7); sound.note(50, t + 0.02, 0.1, 5); sound.note(57, t + 0.03, 0.08, 5); });

  // 0 to 10 s: the year is sewn (it starts by itself when the year opens), and folds up into the strip
  at(9.4, () => sound.bell());
  // the easy ones: a page at a glance, another, and one that took four checks
  at(11.6, () => press("2"));
  at(13.5, () => press(" ")); at(14.8, () => press(" "));
  at(15.9, () => click(".pile", "Checks from the drawer")); at(16.8, () => press("ArrowDown")); at(17.4, () => press("ArrowDown"));
  // paid twice
  at(19.6, () => press("1"));
  for (let i = 0; i < 6; i++) at(20.6 + i * 0.2, () => { if (!/Calfskin/.test(title())) press("j"); });
  at(23.3, () => press("ArrowDown")); at(24.2, () => press("ArrowUp")); at(25.3, () => press("Enter"));
  // one invoice in two pieces, by hand
  at(26.6, () => { if (!/pieces/.test(title())) press("j"); });
  at(28.1, () => press("h"));
  const down = (n: number) => { for (let i = 0; i < n; i++) at(29.1 + i * 0.1, () => { const row = document.querySelector(".list.bank .lr.on .id")?.textContent; if (row !== "B0336") press("ArrowDown"); }); };
  down(14);
  at(30.9, () => press(" ")); at(32.6, () => press("Enter")); at(34.2, () => press("Enter"));
  // a decimal point
  at(35.4, () => press("1")); for (let i = 0; i < 14; i++) at(36.0 + i * 0.09, () => { if (!/2263/.test(title())) press("j"); });
  at(39.4, () => press("Enter"));
  // it adds up
  at(40.9, () => press("4")); for (let i = 0; i < 9; i++) at(42.1 + i * 0.16, () => press("ArrowDown")); at(44.2, () => press("ArrowDown"));
  // the page for the accountant
  at(45.7, () => press("6")); at(46.7, () => glide(".over", 760, 1900));
  // and what is not a mistake
  at(49.2, () => { press("5"); sound.low(); }); at(52.9, () => glide(".owner .desk", 1200, 3400)); at(57.4, () => glide(".owner .desk", 0, 1500));

  cues.sort((a, b) => a[0] - b[0]);
  const tick = () => { const s = (performance.now() - t0) / 1000; while (cues.length && cues[0][0] <= s) cues.shift()![1](); if (cues.length) requestAnimationFrame(tick); }; tick();
}
