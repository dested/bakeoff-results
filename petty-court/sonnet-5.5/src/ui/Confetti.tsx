import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { C } from '@/theme';

const PARTY = [C.gold, C.pink, C.teal, C.green, C.blue, C.red, C.paper];
const ASH = ['#6E5A8C', '#3A2958', '#8A74AE', '#241533', '#B7A4D4'];

function Piece({ i, kind, w, h }: { i: number; kind: 'party' | 'ash'; w: number; h: number }) {
  const t = useSharedValue(0);
  const cfg = useMemo(() => {
    const r = (a: number) => {
      const x = Math.sin(i * 127.1 + a * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const palette = kind === 'party' ? PARTY : ASH;
    return {
      x0: w * (0.5 + (r(1) - 0.5) * 0.25), vx: (r(2) - 0.5) * w * 1.3, vy: -(0.55 + r(3) * 0.55) * h * 0.62, g: h * (1.05 + r(4) * 0.4),
      rot: (r(5) - 0.5) * 900, color: palette[Math.floor(r(6) * palette.length)], size: 7 + r(7) * 8, long: r(8) > 0.5, dur: 1900 + r(9) * 1500, delay: r(10) * 160,
    };
  }, [i, kind, w, h]);
  useEffect(() => {
    t.value = withDelay(cfg.delay, withTiming(1, { duration: cfg.dur, easing: Easing.out(Easing.quad) }));
  }, []);
  const st = useAnimatedStyle(() => {
    const p = t.value;
    return {
      opacity: p < 0.02 ? 0 : p > 0.82 ? (1 - p) / 0.18 : 1,
      transform: [
        { translateX: cfg.x0 + cfg.vx * p },
        { translateY: h * 0.42 + cfg.vy * p + cfg.g * p * p },
        { rotate: `${cfg.rot * p}deg` },
        { rotateX: `${cfg.rot * p * 1.3}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, top: 0, width: cfg.long ? cfg.size * 0.55 : cfg.size, height: cfg.long ? cfg.size * 1.5 : cfg.size, backgroundColor: cfg.color, borderRadius: cfg.long ? 1 : 2 }, st]}
    />
  );
}

export function Confetti({ kind = 'party', count = 44, w, h, burstKey }: { kind?: 'party' | 'ash'; count?: number; w: number; h: number; burstKey: number | string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, overflow: 'hidden' }}>
      {Array.from({ length: count }).map((_, i) => (
        <Piece key={`${burstKey}-${i}`} i={i} kind={kind} w={w} h={h} />
      ))}
    </View>
  );
}
