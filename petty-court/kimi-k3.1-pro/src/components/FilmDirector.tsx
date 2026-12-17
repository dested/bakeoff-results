import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { isFilm } from '../state/CourtState';
import { ensureFilmAudio } from '../lib/filmAudio';

// The film drives the same Pressables a person uses. No alternate screens, slides,
// captions or prerecorded content: only a visible touch cursor is added.
export function FilmDirector() {
  const router = useRouter();
  useEffect(() => {
    if (!isFilm || Platform.OS !== 'web') return;
    let cancelled = false; const timers: ReturnType<typeof setTimeout>[] = [];
    let cursor: HTMLDivElement | undefined;
    const style = document.createElement('style'); style.textContent = `@keyframes pettyTouch{0%{transform:scale(.5);opacity:0}25%{opacity:1}65%{transform:scale(1);opacity:.8}100%{transform:scale(1.7);opacity:0}}`; document.head.appendChild(style);
    const tap = (testID: string, after?: () => void) => {
      if (cancelled) return;
      const find = () => document.querySelector(`[data-testid="${testID}"]`) as HTMLElement | null;
      let el = find();
      if (!el) { // The route transition may still be settling.
        const retry = setTimeout(() => tap(testID, after), 250); timers.push(retry); return;
      }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const show = setTimeout(() => {
        if (cancelled) return; el = find(); if (!el) return;
        const r = el.getBoundingClientRect(); cursor = document.createElement('div'); cursor.style.cssText = `position:fixed;z-index:99999;pointer-events:none;left:${r.left + r.width / 2 - 25}px;top:${r.top + r.height / 2 - 25}px;width:50px;height:50px;border-radius:50%;background:rgba(255,107,74,.45);border:3px solid #fff;box-shadow:0 0 0 2px #111C2E;animation:pettyTouch .65s ease-out forwards`; document.body.appendChild(cursor);
        const click = setTimeout(() => { el?.click(); after?.(); }, 170); timers.push(click);
        const remove = setTimeout(() => cursor?.remove(), 750); timers.push(remove);
      }, 480); timers.push(show);
    };
    const at = (ms: number, fn: () => void) => { const timer = setTimeout(fn, ms); timers.push(timer); };
    void ensureFilmAudio();
    router.prefetch('/file');
    router.prefetch('/case/film-case');
    router.prefetch('/share/film-case');
    at(1500, () => tap('file-case'));
    at(3400, () => tap('defendant-theo'));
    at(5100, () => tap('crime-fries'));
    at(6900, () => tap('evidence-sentence'));
    at(8400, () => tap('file-submit'));
    // The accused's real timed defence appears before this tap.
    at(12400, () => tap('summon-jury'));
    at(23700, () => tap('reveal-verdict'));
    at(34500, () => tap('read-sentence'));
    at(39000, () => tap('start-service'));
    at(42300, () => tap('task-0'));
    at(45300, () => tap('task-1'));
    at(48300, () => tap('task-2'));
    at(51300, () => tap('complete-sentence'));
    at(54800, () => tap('make-receipt'));
    // End on the actual exportable verdict receipt.
    return () => { cancelled = true; timers.forEach(clearTimeout); cursor?.remove(); style.remove(); };
  }, []);
  return null;
}
