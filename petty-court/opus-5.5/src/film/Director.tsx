// ?film=1 — the app plays itself for sixty seconds, the way a person would use it.
// Every tap goes through the same handlers a finger would; the finger is drawn so you can follow it.
import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';

import { sfx, unlockAudio } from '@/audio/sfx';
import { getTarget, measureTarget } from './targets';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// The evidence drawing: an empty carton, one sad fry, an arrow, and a number.
function line(pts: [number, number][], step = 0.012): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(d / step));
    for (let k = 0; k < n; k++) out.push(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n);
  }
  const last = pts[pts.length - 1];
  out.push(last[0], last[1]);
  return out;
}
const DRAWING: { pts: number[]; color: string; ms: number }[] = [
  // the carton, crown-topped, wider at the top
  { pts: line([[0.25, 0.36], [0.31, 0.45], [0.375, 0.37], [0.44, 0.45], [0.5, 0.36], [0.46, 0.9], [0.29, 0.9], [0.25, 0.36]]), color: '#E5432D', ms: 820 },
  // ONE fry
  { pts: line([[0.36, 0.42], [0.365, 0.13], [0.395, 0.13], [0.39, 0.42]]), color: '#D99A12', ms: 360 },
  // crumbs
  { pts: line([[0.56, 0.88], [0.565, 0.885]]), color: '#D99A12', ms: 40 },
  { pts: line([[0.62, 0.86], [0.625, 0.865]]), color: '#D99A12', ms: 40 },
  // arrow
  { pts: line([[0.8, 0.1], [0.58, 0.17], [0.43, 0.2]]), color: '#1B1511', ms: 360 },
  { pts: line([[0.5, 0.1], [0.43, 0.2], [0.5, 0.29]]), color: '#1B1511', ms: 200 },
  // "1/15"
  { pts: line([[0.6, 0.42], [0.635, 0.36], [0.635, 0.62]]), color: '#1B1511', ms: 200 },
  { pts: line([[0.68, 0.64], [0.74, 0.35]]), color: '#1B1511', ms: 150 },
  { pts: line([[0.765, 0.41], [0.79, 0.37], [0.79, 0.62]]), color: '#1B1511', ms: 170 },
  { pts: line([[0.89, 0.37], [0.84, 0.37], [0.835, 0.48], [0.875, 0.465], [0.895, 0.54], [0.87, 0.615], [0.83, 0.6]]), color: '#1B1511', ms: 260 },
];

export function FilmDirector() {
  const x = useRef(new Animated.Value(215)).current;
  const y = useRef(new Animated.Value(980)).current;
  const press = useRef(new Animated.Value(0)).current;
  const ripple = useRef(new Animated.Value(0)).current;
  const vis = useRef(new Animated.Value(0)).current;
  const pos = useRef({ x: 215, y: 980 });

  useEffect(() => {
    let alive = true;
    const moveTo = (tx: number, ty: number, ms = 520) =>
      new Promise<void>((res) => {
        pos.current = { x: tx, y: ty };
        Animated.parallel([
          Animated.timing(x, { toValue: tx, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
          Animated.timing(y, { toValue: ty, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        ]).start(() => res());
      });
    const down = () => {
      press.setValue(0);
      ripple.setValue(0);
      Animated.timing(press, { toValue: 1, duration: 90, useNativeDriver: false }).start();
      Animated.timing(ripple, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    };
    const up = () => Animated.timing(press, { toValue: 0, duration: 140, useNativeDriver: false }).start();
    const show = (on: boolean) => Animated.timing(vis, { toValue: on ? 1 : 0, duration: 200, useNativeDriver: false }).start();

    const waitFor = async (id: string, timeout = 8000) => {
      const t0 = Date.now();
      while (alive && Date.now() - t0 < timeout) {
        const m = getTarget(id) ? await measureTarget(id) : null;
        if (m && m.w > 0 && m.h > 0) return m;
        await wait(60);
      }
      return null;
    };
    const tap = async (id: string, opts: { ms?: number; hold?: number; dx?: number; dy?: number } = {}) => {
      const m = await waitFor(id);
      if (!m || !alive) return false;
      show(true);
      await moveTo(m.x + m.w / 2 + (opts.dx ?? 0), m.y + m.h / 2 + (opts.dy ?? 0), opts.ms ?? 520);
      down();
      await wait(opts.hold ?? 110);
      getTarget(id)?.press?.();
      up();
      await wait(160);
      return true;
    };
    const typeInto = async (id: string, text: string, cps = 22) => {
      const m = await waitFor(id);
      if (!m) return;
      show(true);
      await moveTo(m.x + m.w * 0.5, m.y + m.h * 0.45, 480);
      down();
      await wait(100);
      up();
      const t = getTarget(id);
      for (let i = 1; i <= text.length && alive; i++) {
        t?.setText?.(text.slice(0, i));
        if (i % 2 === 0) sfx('type', { volume: 0.5 });
        await wait(1000 / cps);
      }
    };
    const drawOn = async (id: string) => {
      const m = await waitFor(id);
      if (!m) return;
      const t = getTarget(id);
      show(true);
      for (const s of DRAWING) {
        if (!alive) return;
        await moveTo(m.x + s.pts[0] * m.w, m.y + s.pts[1] * m.h, 130);
        down();
        const n = s.pts.length / 2;
        const t0 = Date.now();
        let k = 1;
        while (k < n && alive) {
          k = Math.min(n, Math.max(k + 1, Math.round(((Date.now() - t0) / s.ms) * n)));
          const px = s.pts[(k - 1) * 2];
          const py = s.pts[(k - 1) * 2 + 1];
          x.setValue(m.x + px * m.w);
          y.setValue(m.y + py * m.h);
          t?.stroke?.(s.pts.slice(0, k * 2), false, s.color);
          await wait(16);
        }
        t?.stroke?.(s.pts, true, s.color);
        pos.current = { x: m.x + s.pts[s.pts.length - 2] * m.w, y: m.y + s.pts[s.pts.length - 1] * m.h };
        up();
        await wait(40);
      }
    };
    const scrollCase = (yy: number) => getTarget('case-scroll')?.scrollTo?.(yy);

    (async () => {
      unlockAudio();
      // wait for the app to be on screen
      await waitFor('file-ready', 15000);
      await wait(1000);
      // 1. Who wronged you?
      await tap('who-marisol', { ms: 650 });
      await wait(650);
      // 2. What did she do?
      await tap('crime-fries', { ms: 560 });
      await wait(600);
      // 3. Evidence: draw it, then one damning sentence
      await tap('ev-tab-draw', { ms: 460 });
      await wait(250);
      await drawOn('drawpad');
      await wait(150);
      await typeInto('evidence-text', 'She said "just one". There were fifteen.', 30);
      await wait(250);
      await tap('file-submit', { ms: 480, hold: 160 });
      // 4. The trial
      await wait(2400);
      show(false);
      await wait(1800);
      // one rebuttal, because we have receipts
      await tap('rebut-1', { ms: 520 });
      show(false);
      // 5. Verdict
      await tap('hear-verdict', { ms: 600 });
      show(false);
      await waitFor('to-sentencing', 20000);
      await wait(500);
      await tap('to-sentencing', { ms: 600 });
      show(false);
      await waitFor('verdict-done', 15000);
      await wait(1800);
      await tap('verdict-done', { ms: 520 });
      show(false);
      // 6. The sentence gets served
      await waitFor('accept-proof', 15000);
      await wait(900);
      await tap('accept-proof', { ms: 600, hold: 160 });
      show(false);
      await wait(1100);
      // 7. A picture for the group chat
      await tap('share-verdict', { ms: 560 });
      show(false);
      await waitFor('share-done', 8000);
      await wait(1300);
      await tap('share-done', { ms: 500 });
      // 8. Her record: back to the top of the case, tap her face
      await wait(250);
      scrollCase(0);
      await wait(750);
      await tap('case-def-face', { ms: 480 });
      show(false);
      await wait(1900);
      const rs = getTarget('rap-scroll');
      rs?.scrollTo?.(380);
      await wait(2000);
      rs?.scrollTo?.(760);
    })();
    return () => {
      alive = false;
    };
  }, [x, y, press, ripple, vis]);

  const size = 46;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          opacity: vis,
          transform: [{ translateX: Animated.subtract(x, size / 2) }, { translateY: Animated.subtract(y, size / 2) }],
        }}>
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size,
            borderWidth: 3,
            borderColor: 'rgba(255,255,255,0.9)',
            opacity: ripple.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }),
            transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.1] }) }],
          }}
        />
        <Animated.View
          style={{
            width: size,
            height: size,
            borderRadius: size,
            backgroundColor: 'rgba(40,32,28,0.42)',
            borderWidth: 2.5,
            borderColor: 'rgba(255,255,255,0.95)',
            transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] }) }],
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 6,
          }}
        />
      </Animated.View>
    </View>
  );
}
