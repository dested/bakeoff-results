import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { getTarget } from './registry';
import { actions, getState } from '@/store/store';
import { C } from '@/theme';

/**
 * ?film=1 — the app plays one whole case by itself, using the real screens.
 * Every "tap" goes through the same registered handlers a finger would hit; the finger you see is only a
 * visual of that. Nothing here is a slide, a caption or a recording: it is the app, running.
 */

const sleep = (t: number) => new Promise<void>((r) => setTimeout(r, t));
const mark = (n: string) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('FILM ' + n);
};

type Pt = [number, number];
const poly = (pts: Pt[], per = 5): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < per; k++) out.push([pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k) / per, pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k) / per]);
  }
  out.push(pts[pts.length - 1]);
  return out;
};

// the sketch: a sad fry carton, a lone fry on the floor
const STROKES: { color: string; pts: Pt[] }[] = [
  { color: C.ink, pts: poly([[0.3, 0.52], [0.34, 0.86], [0.66, 0.86], [0.7, 0.52], [0.3, 0.52]], 4) },
  { color: C.gold2, pts: poly([[0.36, 0.52], [0.33, 0.26]], 5) },
  { color: C.gold2, pts: poly([[0.46, 0.52], [0.47, 0.2]], 5) },
  { color: C.red, pts: poly([[0.44, 0.79], [0.5, 0.74], [0.56, 0.79]], 4) },
  { color: C.ink, pts: poly([[0.78, 0.84], [0.92, 0.78]], 4) },
];

export function FilmDirector() {
  const router = useRouter();
  const fx = useSharedValue(215);
  const fy = useSharedValue(700);
  const fo = useSharedValue(0);
  const fs = useSharedValue(1);
  const [ripple, setRipple] = useState(0);
  const started = useRef(false);

  const fingerStyle = useAnimatedStyle(() => ({
    opacity: fo.value,
    transform: [{ translateX: fx.value - 28 }, { translateY: fy.value - 28 }, { scale: fs.value }],
  }));
  const ringScale = useSharedValue(0.4);
  const ringOpacity = useSharedValue(0);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ringOpacity.value, transform: [{ translateX: fx.value - 40 }, { translateY: fy.value - 40 }, { scale: ringScale.value }] }));

  useEffect(() => {
    if (ripple === 0) return;
    ringScale.value = 0.3;
    ringOpacity.value = 0.9;
    ringScale.value = withTiming(1.5, { duration: 480, easing: Easing.out(Easing.quad) });
    ringOpacity.value = withTiming(0, { duration: 480 });
  }, [ripple]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run().catch((e) => console.warn('film error', e));
  }, []);

  const waitTarget = async (id: string, timeout = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const t = getTarget(id);
      if (t) {
        const r = await t.measure();
        if (r && r.w > 0) return { t, r };
      }
      await sleep(80);
    }
    return null;
  };
  const moveTo = async (x: number, y: number, dur = 520) => {
    fo.value = withTiming(1, { duration: 160 });
    fx.value = withTiming(x, { duration: dur, easing: Easing.inOut(Easing.cubic) });
    fy.value = withTiming(y, { duration: dur, easing: Easing.inOut(Easing.cubic) });
    await sleep(dur);
  };
  const down = async () => {
    fs.value = withTiming(0.72, { duration: 90 });
    setRipple((n) => n + 1);
    await sleep(100);
  };
  const up = async () => {
    fs.value = withTiming(1, { duration: 140 });
  };
  const tap = async (id: string, opts: { dur?: number; after?: number; dx?: number; dy?: number } = {}) => {
    const got = await waitTarget(id);
    if (!got) return false;
    const { t, r } = got;
    await moveTo(r.x + r.w / 2 + (opts.dx ?? 0), r.y + r.h / 2 + (opts.dy ?? 0), opts.dur ?? 520);
    await down();
    t.press();
    await up();
    await sleep(opts.after ?? 350);
    return true;
  };
  const hideFinger = () => {
    fo.value = withTiming(0, { duration: 300 });
  };

  const drawSketch = async () => {
    const got = await waitTarget('sketch.pad');
    if (!got) return;
    const { t, r } = got;
    const ex = t.extra!;
    for (const st of STROKES) {
      ex.color(st.color);
      let first = true;
      for (const [nx, ny] of st.pts) {
        const px = r.x + nx * r.w;
        const py = r.y + ny * r.h;
        if (first) {
          await moveTo(px, py, 170);
          await down();
        } else {
          fx.value = withTiming(px, { duration: 40 });
          fy.value = withTiming(py, { duration: 40 });
        }
        ex.point(nx, ny, first);
        first = false;
        await sleep(20);
      }
      ex.lift();
      await up();
      await sleep(20);
    }
  };

  const run = async () => {
    // a real first open: splash -> straight to filing
    mark('start');
    await sleep(250);
    await tap('file.accused.dev', { dur: 600, after: 300 });
    await tap('file.preset.0', { dur: 450, after: 350 });
    await tap('file.sketch', { dur: 450, after: 500 });
    await drawSketch();
    await tap('sketch.attach', { dur: 450, after: 500 });
    mark('filing');
    await tap('file.submit', { after: 200 });
    mark('filed');
    hideFinger();

    // the trial plays itself until it needs the plaintiff
    const pressId = 'press.really';
    await waitTarget(pressId, 60000);
    mark('press');
    await sleep(500);
    await tap(pressId, { dur: 600, after: 300 });
    hideFinger();
    await waitTarget('verdict.continue', 90000);
    mark('verdict-done');
    await sleep(1500);
    await tap('verdict.continue', { dur: 500, after: 600 });
    // read the sentence, then show the picture people will post
    mark('sentence');
    await sleep(2800);
    await tap('case.share', { dur: 450, after: 3200 });
    mark('shared');
    await tap('sheet.close', { dur: 350, after: 300, dx: 0, dy: -300 });
    // sentence gets served by the friend
    const st = getState();
    const c = Object.values(st.cases).find((x) => x.role === 'plaintiff');
    await tap('case.docket', { after: 600 });
    hideFinger();
    mark('docket');
    await sleep(700);
    if (c?.sentenceId) actions.npcServe(c.sentenceId);
    await sleep(2900);
    // and a friend serves YOU papers
    mark('forceServed');
    actions.forceServed({ plaintiff: 'mags', exhibit: 'tupperware' });
    await sleep(3000);
    await tap('tab.record', { dur: 450, after: 2400 });
    mark('record');
    await tap('record.share', { dur: 500, after: 2700 });
    mark('rapshare');
    await tap('sheet.close', { dur: 350, after: 500, dy: -300 });
    hideFinger();
  };

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 9999 }}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: C.white }, ringStyle]} />
      <Animated.View
        style={[
          { position: 'absolute', left: 0, top: 0, width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 3, borderColor: 'rgba(27,16,38,0.85)', boxShadow: '0px 4px 10px rgba(0,0,0,0.35)' },
          fingerStyle,
        ]}
      />
    </View>
  );
}
