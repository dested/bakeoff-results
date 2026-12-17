// ?film=1 — the app, used by a visible finger, with nobody touching it.
// One case, from the crime to the sentence being served. Everything on screen is the real app:
// the finger finds real buttons by name and presses them through the same handlers a thumb does.
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { C } from '@/theme';
import { CRIMES } from '@/content/crimes';
import { S } from '@/engine/store';
import { predictTrial, setNextCaseSeed, setQuickServe } from '@/engine/sim';
import { initSound, loop, stop } from '@/sound';
import { getTarget, measureTarget } from './targets';
import type { DrawPadHandle } from '@/ui/Evidence';
import { MAX_W } from '@/ui/layout';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** seconds since the page was opened: the film has sixty of them and must not need the last few */
const clock = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
const T0 = Date.now();
const log = (...a: any[]) => {
  try {
    console.log(`[film ${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a);
  } catch {}
};

async function until(fn: () => boolean, timeout = 15000, step = 60): Promise<boolean> {
  const t = Date.now();
  while (Date.now() - t < timeout) {
    try {
      if (fn()) return true;
    } catch {}
    await sleep(step);
  }
  return false;
}

// a sad carton of fries, as a wronged person would draw it
const DOODLE: { pts: [number, number][]; ms: number }[] = [
  { pts: [[0.36, 0.5], [0.64, 0.5], [0.59, 0.9], [0.41, 0.9], [0.36, 0.5]], ms: 620 },
  { pts: [[0.41, 0.5], [0.37, 0.2]], ms: 140 },
  { pts: [[0.47, 0.5], [0.46, 0.13]], ms: 140 },
  { pts: [[0.53, 0.5], [0.56, 0.17]], ms: 140 },
  { pts: [[0.445, 0.63], [0.45, 0.65]], ms: 60 },
  { pts: [[0.545, 0.63], [0.55, 0.65]], ms: 60 },
  { pts: [[0.44, 0.8], [0.47, 0.755], [0.5, 0.74], [0.53, 0.755], [0.56, 0.8]], ms: 220 },
  { pts: [[0.68, 0.16], [0.82, 0.36]], ms: 130 },
  { pts: [[0.82, 0.16], [0.68, 0.36]], ms: 130 },
];

export function FilmDirector() {
  const x = useSharedValue(215);
  const y = useSharedValue(1100);
  const down = useSharedValue(0);
  const ring = useSharedValue(0);
  const show = useSharedValue(0);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let dead = false;
    const offX = () => Math.max(0, (window.innerWidth - Math.min(window.innerWidth, MAX_W)) / 2);

    const moveTo = async (px: number, py: number, ms = 380) => {
      show.value = withTiming(1, { duration: 120 });
      x.value = withTiming(px - offX(), { duration: ms, easing: Easing.inOut(Easing.cubic) });
      y.value = withTiming(py, { duration: ms, easing: Easing.inOut(Easing.cubic) });
      await sleep(ms + 30);
    };
    const press = () => {
      down.value = withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 200 }));
      ring.value = 0;
      ring.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) });
    };
    const tap = async (id: string, opts: { wait?: number; move?: number; after?: number; hold?: number } = {}) => {
      if (dead) return false;
      const ok = await until(() => !!measureTarget(id) && !!getTarget(id), opts.wait ?? 6000);
      if (!ok) {
        log('missing target', id);
        return false;
      }
      if (opts.hold) await sleep(opts.hold);
      const r = measureTarget(id)!;
      await moveTo(r.x + r.w / 2, r.y + Math.min(r.h / 2, 60), opts.move ?? 380);
      press();
      getTarget(id)?.press();
      log('tap', id);
      await sleep(opts.after ?? 300);
      return true;
    };
    const tapDom = async (id: string) => {
      const ok = await until(() => !!measureTarget(id), 4000);
      if (!ok) return;
      const r = measureTarget(id)!;
      await moveTo(r.x + r.w / 2, r.y + 70, 380);
      press();
      (document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null)?.click();
      await sleep(300);
    };
    const draw = async () => {
      const ok = await until(() => !!((globalThis as any).__tcPad?.current as DrawPadHandle | null)?.rect(), 4000);
      if (!ok) return;
      const pad = (globalThis as any).__tcPad.current as DrawPadHandle;
      const r = pad.rect()!;
      for (const stroke of DOODLE) {
        const [sx, sy] = stroke.pts[0];
        await moveTo(r.x + sx * r.w, r.y + sy * r.h, 100);
        down.value = withTiming(1, { duration: 50 });
        pad.begin(sx, sy);
        const segs = stroke.pts.length - 1;
        const t0 = Date.now();
        // time-based, so a slow frame makes the line coarser, never the film longer
        for (;;) {
          const prog = Math.min(1, (Date.now() - t0) / stroke.ms);
          const f = prog * segs;
          const k = Math.min(segs - 1, Math.floor(f));
          const u = f - k;
          const px = stroke.pts[k][0] + (stroke.pts[k + 1][0] - stroke.pts[k][0]) * u;
          const py = stroke.pts[k][1] + (stroke.pts[k + 1][1] - stroke.pts[k][1]) * u;
          pad.move(px, py);
          x.value = r.x + px * r.w - offX();
          y.value = r.y + py * r.h;
          if (prog >= 1) break;
          await sleep(14);
        }
        down.value = withTiming(0, { duration: 60 });
        await sleep(30);
      }
    };
    const swipeScroll = async (id: string, dist: number, ms: number) => {
      const el = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const up = dist > 0;
      await moveTo(r.left + r.width * 0.6, r.top + r.height * (up ? 0.72 : 0.34), 300);
      down.value = withTiming(1, { duration: 60 });
      const start = el.scrollTop;
      const t0 = Date.now();
      y.value = withTiming(r.top + r.height * (up ? 0.3 : 0.74), { duration: ms, easing: Easing.inOut(Easing.quad) });
      while (Date.now() - t0 < ms) {
        const u = (Date.now() - t0) / ms;
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        el.scrollTop = start + dist * e;
        await sleep(16);
      }
      down.value = withTiming(0, { duration: 80 });
    };

    (async () => {
      setQuickServe(true);
      // Ask for a close trial, so the film has a verdict worth a drum roll: 2-2 out loud, decided by the last sealed ballot.
      let found = false;
      for (let pass = 0; pass < 2 && !found; pass++) {
        for (let seed = 1; seed < 8000; seed++) {
          const p = predictTrial({ plaintiff: 'you', defendant: 'dev', cat: 'food', evidence: { kind: 'drawing', strokes: [] } }, seed);
          // (the film's plaintiff does not address the jury: that can sway a vote, and this trial is the one predicted)
          const v = p.votes;
          const open = v.slice(0, 4).filter(Boolean).length;
          const all = v.filter(Boolean).length;
          const cast = pass > 0 || (p.jurors.slice(0, 4).includes('bea') && p.jurors.slice(0, 4).includes('marcus'));
          if (p.plea !== 'guilty' && open === 2 && all === 4 && cast) {
            setNextCaseSeed(seed);
            found = true;
            log('seed', seed, p.jurors.join(','), v.map((g) => (g ? 'G' : 'n')).join(''), p.plea);
            break;
          }
        }
      }
      if (!found) log('no close trial found; the film takes whatever the jury does');
      await Promise.race([initSound(), sleep(1500)]);
      loop('theme', { volume: 0.46, fadeMs: 300 });
      log('start');
      await sleep(1750); // the curtain

      // 1. Who did it?
      await tap('suspect-dev', { after: 850 });
      // 2. What did they do?
      const fries = CRIMES.find((c) => /fries/i.test(c.chip)) ?? CRIMES[0];
      await tap(`crime-${fries.id}`, { after: 1300 });
      await tap('charge-ok', { after: 650 });
      // 3. Exhibit A, drawn with a finger
      await tap('ev-draw', { after: 450 });
      await draw();
      await sleep(350);
      await tap('file-it', { after: 600 });
      stop('theme', 900);

      // The trial. The accused answers back, the jury votes.
      await until(() => S.order.length > 0 && S.cases[S.order[0]].plaintiff === 'you', 5000);
      const id = S.order[0];
      const c = () => S.cases[id];
      show.value = withTiming(0, { duration: 300 });
      show.value = withTiming(0, { duration: 300 });
      await until(() => c().stage === 'ready', 20000);
      await sleep(500);
      await tap('verdict-go', { after: 400 });
      show.value = withTiming(0, { duration: 300 });

      // The verdict, then the sentence.
      await tap('sentence-go', { wait: 16000, after: 400 });
      show.value = withTiming(0, { duration: 300 });
      await tap('show-close', { wait: 9000, after: 500, hold: clock() < 39 ? 1500 : 500 }); // long enough to read the sentence
      show.value = withTiming(0, { duration: 300 });

      // Bailiff Mo chases it up; the proof comes in; the sentence is served.
      await tap('proof-accept', { wait: 12000, after: 2000 });

      // What is left depends on the clock: on a slow machine the film drops steps rather than run over.
      // A picture for the group chat.
      if (clock() < 49.5) {
        await tap('share-open', { wait: 3000, after: 1800 });
        await tapDom('sheet-backdrop');
        await sleep(300);
      }
      // And it is on the record.
      if (clock() < 53.5) {
        await tap('to-docket', { wait: 3000, after: 200 });
        loop('theme', { volume: 0.44, fadeMs: 500 });
        await sleep(900);
        if (clock() < 55.5) {
          await tap('tab-records', { wait: 3000, after: 1000 });
          if (clock() < 57) {
            await tap('record-dev', { wait: 3000, after: 900 });
            if (clock() < 57) await swipeScroll('rap-scroll', 330, 1200);
            // and back to the mugshot: the part people show each other
            if (clock() < 55) {
              await sleep(700);
              await swipeScroll('rap-scroll', -330, 800);
            }
          }
        }
      }
      show.value = withTiming(0, { duration: 400 });
      log('end', clock().toFixed(1));
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finger = useAnimatedStyle(() => ({
    opacity: show.value,
    transform: [{ translateX: x.value - 26 }, { translateY: y.value - 26 }, { scale: 1 - down.value * 0.22 }],
  }));
  const ripple = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : (1 - ring.value) * 0.7 * show.value,
    transform: [{ translateX: x.value - 26 }, { translateY: y.value - 26 }, { scale: 0.6 + ring.value * 1.5 }],
  }));

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 999 }}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 52, height: 52, borderRadius: 26, borderWidth: 4, borderColor: C.white }, ripple]} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 3, borderColor: 'rgba(27,21,48,0.75)', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 10px rgba(0,0,0,0.35)' }, finger]}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(27,21,48,0.55)' }} />
      </Animated.View>
    </View>
  );
}
