import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts } from '../lib/theme';

const { width: W, height: H } = Dimensions.get('window');

type Piece = {
  id: number;
  x: number;
  delay: number;
  color: string;
  w: number;
  h: number;
  rot: number;
  dur: number;
  drift: number;
  kind: 'rect' | 'circle' | 'star';
};

const palette = [colors.gold, colors.crimson, colors.cream, colors.violetSoft, colors.mint, colors.skySoft, colors.goldSoft];

function makePieces(count: number, seed = 1): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < count; i++) {
    const r = (n: number) => Math.abs(Math.sin(seed * 999 + i * 12.9898 + n) * 43758.5453) % 1;
    out.push({
      id: i,
      x: r(1) * W,
      delay: r(2) * 900,
      color: palette[Math.floor(r(3) * palette.length)],
      w: 6 + r(4) * 10,
      h: 10 + r(5) * 14,
      rot: r(6) * 360,
      dur: 2200 + r(7) * 2600,
      drift: (r(8) - 0.5) * 120,
      kind: r(9) > 0.82 ? 'star' : r(10) > 0.55 ? 'circle' : 'rect',
    });
  }
  return out;
}

function PieceView({ p }: { p: Piece }) {
  const y = useSharedValue(-40);
  const rot = useSharedValue(p.rot);
  useEffect(() => {
    y.value = withDelay(p.delay, withTiming(H + 80, { duration: p.dur, easing: Easing.in(Easing.quad) }));
    rot.value = withDelay(p.delay, withRepeat(withTiming(p.rot + 540, { duration: p.dur }), 1, false));
  }, [p, y, rot]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { translateX: Math.sin((y.value + p.delay) / 90) * p.drift * 0.35 }, { rotate: `${rot.value}deg` }],
    opacity: y.value > H - 120 ? 0 : 1,
  }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: p.x,
          width: p.w,
          height: p.h,
          borderRadius: p.kind === 'circle' ? p.w / 2 : p.kind === 'star' ? 2 : 3,
          backgroundColor: p.color,
        },
        style,
      ]}
    />
  );
}

export function Confetti({ show, count = 36, seed = 1 }: { show: boolean; count?: number; seed?: number }) {
  const pieces = useMemo(() => (show ? makePieces(count, seed) : []), [show, count, seed]);
  if (!show) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p) => (
        <PieceView key={p.id} p={p} />
      ))}
    </View>
  );
}

export function GoldDust({ show }: { show: boolean }) {
  const [visible, setVisible] = useState(show);
  useEffect(() => {
    if (show) {
      const on = setTimeout(() => setVisible(true), 0);
      const t = setTimeout(() => setVisible(false), 4200);
      return () => {
        clearTimeout(t);
        clearTimeout(on);
      };
    }
  }, [show]);
  return <Confetti show={visible} count={18} seed={7} />;
}

export function BigTextFlash({ text, show, tone = colors.crimson }: { text: string; show: boolean; tone?: string }) {
  const s = useSharedValue(0);
  useEffect(() => {
    if (show) {
      s.value = 0;
      s.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.back(1.6)) });
    } else {
      s.value = withTiming(0, { duration: 220 });
    }
  }, [show, s]);
  const style = useAnimatedStyle(() => ({
    opacity: s.value,
    transform: [{ scale: 0.7 + s.value * 0.3 }, { rotate: `${(1 - s.value) * -8}deg` }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, style]}>
      <Text style={[styles.big, { color: tone, textShadowColor: colors.ink }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: {
    fontFamily: fonts.display,
    fontSize: 54,
    letterSpacing: -1.5,
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 6 },
  },
});
