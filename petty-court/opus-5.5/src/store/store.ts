// A tiny external store around the mutable world. Persists to AsyncStorage (localStorage on web).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { nameOf, setYouName } from '@/engine/text';
import { createWorld, FILM_PACE, NORMAL_PACE, setPace, tick, type WorldEvent, type WorldState } from '@/engine/world';

const KEY = 'roocourt.world.v3';

export const IS_FILM =
  Platform.OS === 'web' && typeof window !== 'undefined' && /[?&]film=1\b/.test(window.location?.search ?? '');

setPace(IS_FILM ? FILM_PACE : NORMAL_PACE);
let world: WorldState = createWorld(Date.now(), IS_FILM ? 20261217 : undefined);
let version = 0;
let ready = false;
let lastTick = Date.now();
const listeners = new Set<() => void>();
const eventListeners = new Set<(e: WorldEvent) => void>();

function emit() {
  version++;
  listeners.forEach((l) => l());
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (IS_FILM) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    // old trials keep their verdicts, votes and evidence; the chatter of cases over two months old is let go
    const old = Date.now() - 60 * 86_400_000;
    for (const c of world.cases) {
      if (!c.historic && c.filedAt < old && c.messages.length > 6 && !['awaiting_plea', 'in_session', 'verdict_ready', 'appealing', 'sentenced'].includes(c.status)) {
        c.messages = [...c.messages.slice(0, 3), ...c.messages.filter((m, i) => i >= 3 && m.kind === 'vote').slice(-6)];
      }
    }
    let json = JSON.stringify(world);
    // browsers give us ~5 MB. If photos push past it, keep the record and let older cases' photos go.
    if (Platform.OS === 'web' && json.length > 3_500_000) {
      const drop = (k: string, v: unknown) => (k === 'uri' && typeof v === 'string' && v.length > 50_000 ? '' : v);
      json = JSON.stringify({ ...world, cases: [] }).replace('"cases":[]', '"cases":[' + world.cases.map((c, i) => JSON.stringify(c, i < 6 ? undefined : drop)).join(',') + ']');
    }
    AsyncStorage.setItem(KEY, json).catch(() => {});
  }, 300);
}

let viewing: string | null = null;
/** which case screen is open, so we don't toast about the thing you're looking at */
export function setViewing(id: string | null) {
  viewing = id;
}
export function getViewing() {
  return viewing;
}

export function getWorld(): WorldState {
  return world;
}

export function mutate(fn: (w: WorldState) => void) {
  fn(world);
  setYouName(world.youName);
  emit();
  persist();
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function onWorldEvent(l: (e: WorldEvent) => void) {
  eventListeners.add(l);
  return () => {
    eventListeners.delete(l);
  };
}

/** Re-renders whenever the world changes. */
export function useWorld(): WorldState {
  useSyncExternalStore(subscribe, () => version, () => version);
  return world;
}

/** A clock that ticks while mounted. */
export function useNow(ms = 250): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

let ticker: ReturnType<typeof setInterval> | null = null;
let lastSeenSaved = 0;
export function runTick(): WorldEvent[] {
  const now = Date.now();
  const ev = tick(world, now, lastTick);
  lastTick = now;
  world.lastSeen = now;
  if (ev.length) {
    emit();
    persist();
    ev.forEach((e) => eventListeners.forEach((l) => l(e)));
  } else if (now - lastSeenSaved > 20_000) {
    lastSeenSaved = now;
    persist();
  }
  return ev;
}

// "While you were out": what the group got up to since you last looked.
let awayNote: { text: string; until: number } | null = null;
export function getAwayNote(): string | null {
  return awayNote && Date.now() < awayNote.until ? awayNote.text : null;
}
function summarizeAway(ev: WorldEvent[], gapMs: number): string | null {
  if (gapMs < 15 * 60_000) return null;
  const bits: string[] = [];
  const caseOf = (id: string) => world.cases.find((c) => c.id === id);
  for (const e of ev) {
    const c = caseOf(e.caseId);
    if (!c) continue;
    if (e.type === 'summons') bits.push(`${nameOf(c.plaintiff)} sued you`);
    else if (e.type === 'proof') bits.push(`${nameOf(c.defendant)} sent proof`);
    else if (e.type === 'npcCase') bits.push(`${nameOf(c.plaintiff)} took ${nameOf(c.defendant)} to court`);
    else if (e.type === 'appealResolved' && c.plaintiff === 'you') bits.push(`${nameOf(c.defendant)}'s appeal came back`);
    else if (e.type === 'nag') bits.push(`${nameOf(c.plaintiff)} is asking about your sentence`);
    else if (e.type === 'juryDone' && (c.plaintiff === 'you' || c.defendant === 'you')) bits.push(`the jury came back on ${c.plaintiff === 'you' ? nameOf(c.defendant) : nameOf(c.plaintiff) + "'s case"}`);
  }
  const uniq = [...new Set(bits)].slice(0, 3);
  if (!uniq.length) {
    return gapMs > 20 * 3600_000 ? 'Welcome back. It was quiet. Grudges faded a little. Biscuit kept your seat warm.' : null;
  }
  const list = uniq.length === 1 ? uniq[0] : uniq.slice(0, -1).join(', ') + ' and ' + uniq[uniq.length - 1];
  return `While you were out, ${list}.`;
}

export async function initStore(): Promise<void> {
  if (ready) return;
  setPace(IS_FILM ? FILM_PACE : NORMAL_PACE);
  if (!IS_FILM) {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        const w = JSON.parse(raw) as WorldState;
        if (w && w.v === world.v && Array.isArray(w.cases)) world = w;
      }
    } catch {
      // a corrupt record is a fresh start
    }
  }
  setYouName(world.youName);
  ready = true;
  const now = Date.now();
  // time passed while the app was closed: grudges fade, timers come due
  lastTick = Math.min(now, world.lastSeen ?? now);
  const gap = now - lastTick;
  const first = runTick();
  const note = summarizeAway(first, gap);
  if (note) awayNote = { text: note, until: Date.now() + 5 * 60_000 };
  if (!ticker) ticker = setInterval(runTick, 400);
  emit();
}

export function resetWorld() {
  world = createWorld(Date.now());
  setYouName(world.youName);
  emit();
  persist();
}

// Debug hooks for automated testing in the browser (harmless for players).
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  (window as unknown as { __roo: object }).__roo = {
    world: () => world,
    summonNow: () => {
      world.nextSummonsAt = Date.now() - 1;
      runTick();
    },
    npcCaseNow: () => {
      world.nextNpcCaseAt = Date.now() - 1;
      runTick();
    },
    /** pretend `ms` have passed for every timer in the world */
    skip: (ms: number) => {
      for (const c of world.cases) {
        if (c.historic) continue;
        c.filedAt -= ms;
        if (c.verdictAt) c.verdictAt -= ms;
        if (c.npcServeAt) c.npcServeAt -= ms;
        if (c.npcAppealAt) c.npcAppealAt -= ms;
        if (c.appeal) c.appeal.resolvesAt -= ms;
        if (c.sentence?.acceptAt) c.sentence.acceptAt -= ms;
        if (c.lastNagAt) c.lastNagAt -= ms;
      }
      runTick();
      emit();
    },
  };
}
