export type Finish = 'brass' | 'black';
export type Ambience = 'evening' | 'daylight';
export type OrderPlan = 'single' | 'pair';
export type PairFinish = 'both-brass' | 'both-black' | 'one-of-each';

export interface SwitchChangeEvent {
  index: number;
  on: boolean;
  source: 'hero' | 'controls' | 'radio-home' | 'radio-grandma' | 'keyboard';
}

export interface AppState {
  switches: boolean[];
  finish: Finish;
  ambience: Ambience;
  soundEnabled: boolean;
  reducedMotion: boolean;
  lastChange: SwitchChangeEvent | null;
}

type Listener = (state: AppState, changed: keyof AppState | 'switches') => void;

const reducedMotionQuery =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

const state: AppState = {
  // Default: 3 of 6 people home so the contrast between lit warm glass and quiet frosted glass reads instantly.
  switches: [true, false, true, true, false, false],
  finish: 'brass',
  ambience: 'evening',
  soundEnabled: true,
  reducedMotion: reducedMotionQuery ? reducedMotionQuery.matches : false,
  lastChange: null,
};

const listeners = new Set<Listener>();

if (reducedMotionQuery) {
  const onMediaChange = (e: MediaQueryListEvent) => {
    state.reducedMotion = e.matches;
    emit('reducedMotion');
  };
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', onMediaChange);
  }
}

function emit(changed: keyof AppState | 'switches') {
  for (const fn of listeners) {
    fn(state, changed);
  }
}

export function getState(): Readonly<AppState> {
  return state;
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function toggleSwitch(
  index: number,
  source: SwitchChangeEvent['source']
): boolean {
  if (index < 0 || index >= state.switches.length) return false;
  const next = !state.switches[index];
  state.switches = state.switches.map((v, i) => (i === index ? next : v));
  state.lastChange = { index, on: next, source };
  emit('switches');
  return next;
}

export function setAllSwitches(
  values: boolean[],
  source: SwitchChangeEvent['source']
): void {
  let changedIdx = -1;
  let changedVal = false;
  for (let i = 0; i < 6; i++) {
    const next = Boolean(values[i]);
    if (next !== state.switches[i]) {
      changedIdx = i;
      changedVal = next;
    }
  }
  state.switches = values.slice(0, 6).map(Boolean);
  state.lastChange =
    changedIdx >= 0 ? { index: changedIdx, on: changedVal, source } : null;
  emit('switches');
}

export function setFinish(finish: Finish): void {
  if (state.finish === finish) return;
  state.finish = finish;
  emit('finish');
}

export function setAmbience(ambience: Ambience): void {
  if (state.ambience === ambience) return;
  state.ambience = ambience;
  emit('ambience');
}

export function setSoundEnabled(enabled: boolean): void {
  if (state.soundEnabled === enabled) return;
  state.soundEnabled = enabled;
  emit('soundEnabled');
}
