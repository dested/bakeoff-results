import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, shadow } from '../lib/theme';

export function VerdictStamp({
  label,
  sub,
  show,
  tone = colors.crimson,
  style,
}: {
  label: string;
  sub?: string;
  show: boolean;
  tone?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const scale = useSharedValue(0);
  const rot = useSharedValue(-18);
  const slam = useSharedValue(0);

  useEffect(() => {
    if (show) {
      scale.value = 0;
      rot.value = -18;
      slam.value = 0;
      scale.value = withSequence(
        withDelay(120, withSpring(1.12, { damping: 7, stiffness: 260 })),
        withSpring(1, { damping: 12 })
      );
      rot.value = withDelay(120, withSpring(-7, { damping: 10 }));
      slam.value = withDelay(120, withTiming(1, { duration: 240 }));
    } else {
      scale.value = withTiming(0, { duration: 180 });
    }
  }, [show, scale, rot, slam]);

  const wrap = useAnimatedStyle(() => ({
    opacity: scale.value > 0 ? 1 : 0,
    transform: [{ scale: scale.value }, { rotate: `${rot.value}deg` }],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: slam.value * 0.35,
    transform: [{ scale: 1 + slam.value * 0.25 }],
  }));

  return (
    <Animated.View style={[styles.wrap, style, wrap]}>
      <Animated.View style={[styles.glow, { backgroundColor: tone }, glow]} />
      <View style={[styles.stamp, { borderColor: tone, backgroundColor: colors.cream }]}>
        <Text style={[styles.label, { color: tone }]} numberOfLines={2} adjustsFontSizeToFit>
          {label}
        </Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
    </Animated.View>
  );
}

export function BigNumber({ value, label, style }: { value: string; label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.stat, style]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function VerdictTakeover({
  label,
  sub,
  tone,
  show,
  onDone,
}: {
  label: string;
  sub: string;
  tone: string;
  show: boolean;
  onDone?: () => void;
}) {
  const s = useSharedValue(0);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (show) {
      s.value = 0;
      s.value = withSequence(
        withDelay(140, withTiming(1.1, { duration: 130, easing: Easing.out(Easing.quad) })),
        withTiming(1, { duration: 180 })
      );
      shake.value = withSequence(
        withTiming(1, { duration: 50 }),
        withTiming(-1, { duration: 50 }),
        withTiming(0.5, { duration: 45 }),
        withTiming(0, { duration: 80 })
      );
      const t = setTimeout(() => onDone?.(), 3400);
      return () => clearTimeout(t);
    } else {
      s.value = withTiming(0, { duration: 200 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  const wrap = useAnimatedStyle(() => ({ opacity: show ? 1 : 0 }));
  const card = useAnimatedStyle(() => ({
    transform: [{ scale: s.value }, { translateX: shake.value * 10 }, { rotate: `${(1 - s.value) * -6}deg` }],
  }));

  if (!show) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.takeover]}>
      <Animated.View style={[styles.takeoverWrap, wrap]}>
        <Animated.View style={[styles.takeoverCard, card]}>
          <Text style={styles.takeoverKicker}>THE COURT FINDS</Text>
          <Text style={[styles.takeoverLabel, { color: tone }]} numberOfLines={2} adjustsFontSizeToFit>
            {label}
          </Text>
          <Text style={styles.takeoverSub}>{sub}</Text>
          <View style={[styles.takeoverBar, { backgroundColor: tone }]} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 300,
    height: 120,
    borderRadius: 80,
  },
  stamp: {
    paddingVertical: 16,
    paddingHorizontal: 26,
    borderWidth: 5,
    borderRadius: 18,
    alignItems: 'center',
    ...shadow.stamp,
  },
  label: {
    fontFamily: fonts.display,
    fontSize: 40,
    letterSpacing: -1,
    textAlign: 'center',
  },
  sub: {
    marginTop: 6,
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
    maxWidth: 240,
  },
  stat: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.ink,
  },
  statLabel: {
    marginTop: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: colors.goldDark,
    textAlign: 'center',
  },
  takeover: {
    backgroundColor: 'rgba(26,15,10,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 200,
  },
  takeoverWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  takeoverCard: {
    backgroundColor: colors.parchment,
    borderRadius: 28,
    paddingVertical: 34,
    paddingHorizontal: 26,
    alignItems: 'center',
    borderWidth: 4,
    borderColor: colors.gold,
    width: '100%',
    ...shadow.stamp,
  },
  takeoverKicker: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 3.4,
    color: colors.goldDark,
  },
  takeoverLabel: {
    fontFamily: fonts.display,
    fontSize: 52,
    letterSpacing: -1.4,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 54,
  },
  takeoverSub: {
    marginTop: 12,
    fontFamily: fonts.title,
    fontSize: 15,
    color: colors.inkSoft,
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: 6,
  },
  takeoverBar: {
    marginTop: 20,
    height: 6,
    width: 110,
    borderRadius: 3,
  },
});
