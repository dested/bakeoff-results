import { router } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { isFilm, useStore } from './store';
import { play, wakeAudio } from './sound';
import { C } from './theme';
const ND = Platform.OS !== 'web';

type Target = { id: string; handler: () => void; ref: React.RefObject<any>; rect?: { x: number; y: number; w: number; h: number } };
const targets = new Map<string, Target>();

const FALLBACK: Record<string, [number, number]> = {
  'tab-file': [265, 866],
  'pick-milo': [130, 240],
  'pick-charger': [312, 375],
  'pick-sentence': [350, 840],
  'file-it': [215, 790],
  'read-sentence': [215, 850],
  'file-appeal': [215, 760],
  'mark-served': [215, 820],
  'proof': [215, 700],
  'make-poster': [215, 840],
  'save-picture': [215, 850],
  'rules': [398, 28],
};

export function useFilmTarget(id: string | undefined, handler: () => void) {
  const ref = useRef<any>(null);
  const h = useRef(handler);
  h.current = handler;
  useEffect(() => {
    if (!id || !isFilm) return;
    const t: Target = { id, handler: () => h.current(), ref };
    targets.set(id, t);
    const measure = () => {
      const node = ref.current;
      if (!node) return;
      if (typeof node.getBoundingClientRect === 'function') {
        const r = node.getBoundingClientRect();
        if (r && r.width) { t.rect = { x: r.x, y: r.y, w: r.width, h: r.height }; return; }
      }
      if (typeof node.measure === 'function') {
        node.measure((_x: number, _y: number, w: number, hh: number, px: number, py: number) => {
          t.rect = { x: px, y: py, w, h: hh };
        });
      }
    };
    const id1 = setTimeout(measure, 60);
    const id2 = setInterval(measure, 400);
    return () => { clearTimeout(id1); clearInterval(id2); targets.delete(id); };
  }, [id]);
  return ref;
}

type Ctx = { active: boolean; tap: (id: string) => void };
const FilmCtx = createContext<Ctx>({ active: false, tap: () => {} });
export const useFilm = () => useContext(FilmCtx);

function reveal(id: string) {
  if (Platform.OS !== 'web') return;
  const node = targets.get(id)?.ref?.current;
  if (!node) return;
  let el: any = node;
  while (el && el !== document.body) {
    const s = window.getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowY || '')) break;
    el = el.parentElement;
  }
  if (!el || el === document.body) return;
  const r = node.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  el.scrollTo({ top: Math.max(0, el.scrollTop + r.top - er.top - er.height * 0.3), behavior: 'smooth' });
}

type Step = { at: number; tap?: string; scroll?: string; action?: () => void; sound?: any };

export function FilmProvider({ children }: { children: React.ReactNode }) {
  const [pulse, setPulse] = useState<{ x: number; y: number; k: number } | null>(null);
  const k = useRef(0);
  const store = useStore();

  const tap = useCallback((id: string) => {
    const t = targets.get(id);
    let x = 215, y = 460;
    const r = t?.rect;
    if (r && r.w) { x = r.x + r.w / 2; y = r.y + r.h / 2; }
    else if (FALLBACK[id]) { x = FALLBACK[id][0]; y = FALLBACK[id][1]; }
    setPulse({ x, y, k: ++k.current });
    setTimeout(() => t?.handler(), 130);
    setTimeout(() => setPulse((p) => p && p.k === k.current ? null : p), 820);
  }, []);

  useEffect(() => {
    if (!isFilm) return;
    if (Platform.OS === 'web') wakeAudio();
    const steps: Step[] = [
      { at: 1800, sound: 'chime' },
      { at: 2200, tap: 'tab-file', sound: 'page' },
      { at: 4000, tap: 'pick-milo' },
      { at: 5700, tap: 'pick-charger' },
      { at: 6800, scroll: 'pick-sentence' },
      { at: 7500, tap: 'pick-sentence' },
      { at: 8500, tap: 'pick-damning' },
      { at: 9300, tap: 'file-it' },
      { at: 30500, tap: 'read-sentence' },
      { at: 33500, scroll: 'file-appeal' },
      { at: 35000, tap: 'file-appeal' },
      { at: 38200, scroll: 'mark-served' },
      { at: 39500, tap: 'mark-served' },
      { at: 40500, scroll: 'proof' },
      { at: 41500, tap: 'proof' },
      { at: 43800, scroll: 'make-poster' },
      { at: 45000, tap: 'make-poster' },
      { at: 49000, tap: 'save-picture' },
      { at: 53000, action: () => router.push('/ledger') },
      { at: 57200, action: () => router.push('/') },
    ];
    const timers: any[] = [];
    steps.forEach((s) => {
      timers.push(setTimeout(() => {
        if (s.sound) play(s.sound);
        if (s.scroll) reveal(s.scroll);
        if (s.tap) tap(s.tap);
        if (s.action) s.action();
      }, s.at));
    });
    return () => timers.forEach(clearTimeout);
  }, [tap]);

  return (
    <FilmCtx.Provider value={{ active: isFilm, tap }}>
      {children}
      {isFilm && pulse ? <TapPulse key={pulse.k} x={pulse.x} y={pulse.y} /> : null}
    </FilmCtx.Provider>
  );
}

function TapPulse({ x, y }: { x: number; y: number }) {
  const s = useRef(new Animated.Value(0.35)).current;
  const o = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(s, { toValue: 1.8, duration: 680, useNativeDriver: ND }),
      Animated.sequence([Animated.timing(o, { toValue: 0, duration: 420, delay: 330, useNativeDriver: ND })]),
    ]).start();
  }, [s, o]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 }}>
      <Animated.View style={{ position: 'absolute', left: x - 27, top: y - 27, width: 54, height: 54, borderRadius: 27, borderWidth: 3, borderColor: C.white, backgroundColor: '#FFFFFF40', opacity: o, transform: [{ scale: s }] }} />
      <Animated.View style={{ position: 'absolute', left: x - 10, top: y - 10, width: 20, height: 20, borderRadius: 10, backgroundColor: C.white, borderWidth: 2, borderColor: C.ink, opacity: o }} />
    </View>
  );
}
