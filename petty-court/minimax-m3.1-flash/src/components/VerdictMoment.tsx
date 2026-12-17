import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';

import Confetti from './Confetti';
import VerdictStamp from './VerdictStamp';
import { palette, fonts, radius, space } from '@/core/theme';
import { playSound } from '@/core/sound';
import { haptic } from '@/core/haptics';
import type { CaseRecord } from '@/core/types';

type Props = {
  c: CaseRecord;
  run: number;
  onDismiss: () => void;
};

/**
 * The last ten seconds of a game show.
 */
export function VerdictMoment({ c, run, onDismiss }: Props) {
  const fade = useRef(new Animated.Value(0)).current;
  const spotlight = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(60)).current;
  const sheetFade = useRef(new Animated.Value(0)).current;
  const [stamped, setStamped] = useState(false);
  const sheetShown = useRef(false);
  const [tallyG, setTallyG] = useState(0);
  const [tallyI, setTallyI] = useState(0);

  const guiltyVotes = c.verdict?.guiltyVotes ?? 0;
  const innocentVotes = c.verdict?.innocentVotes ?? 0;
  const hasVerdict = !!c.verdict;
  const guilty = c.verdict?.guilty ?? false;

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 380,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    Animated.timing(spotlight, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [fade, spotlight]);

  // The numbers count up while the drum rolls.
  useEffect(() => {
    setTallyG(0);
    setTallyI(0);
    const timers: ReturnType<typeof setTimeout>[] = [];
    const count = (target: number, setter: (n: number) => void, delay: number) => {
      for (let i = 1; i <= target; i++) {
        timers.push(
          setTimeout(() => {
            setter(i);
            playSound('blip', { volume: 0.35, rate: 0.9 + i * 0.07 });
          }, delay + i * 240)
        );
      }
    };
    count(guiltyVotes, setTallyG, 260);
    count(innocentVotes, setTallyI, 700);
    return () => timers.forEach(clearTimeout);
  }, [guiltyVotes, innocentVotes]);

  // The stamp lands.
  useEffect(() => {
    if (!hasVerdict || stamped) return;
    setStamped(true);
    void haptic('heavy');
    setTimeout(() => {
      playSound('stamp', { volume: 1 });
      if (guilty) playSound('crowd', { volume: 0.75 });
      else playSound('cheer', { volume: 0.75 });
    }, 120);
  }, [hasVerdict, stamped, guilty]);

  // The sentence slides up.
  useEffect(() => {
    if (!c.sentence || sheetShown.current) return;
    sheetShown.current = true;
    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slide, {
          toValue: 0,
          duration: 520,
          easing: Easing.out(Easing.back(1.3)),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(sheetFade, {
          toValue: 1,
          duration: 380,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
      playSound('sent', { volume: 0.85 });
      void haptic('impact');
    }, 420);
    return () => clearTimeout(t);
  }, [c.sentence, slide, sheetFade]);

  return (
    <Pressable style={styles.overlay} onPress={onDismiss}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <View style={styles.backdrop} />
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: spotlight }]}
          pointerEvents="none"
        >
          <Svg style={StyleSheet.absoluteFill}>
            <Ellipse cx="50%" cy="34%" rx="62%" ry="26%" fill="#F2B93C" opacity={0.14} />
          </Svg>
        </Animated.View>
      </Animated.View>

      {guilty ? <Confetti run={run} count={46} originY={0.3} /> : null}

      <Animated.View style={[styles.top, { opacity: fade }]}>
        <Text style={styles.kicker}>THE COURT FINDS</Text>
        <View style={styles.tallyRow}>
          <View style={styles.tallyBox}>
            <Text style={[styles.tallyNumber, { color: palette.red }]}>{tallyG}</Text>
            <Text style={styles.tallyLabel}>GUILTY</Text>
          </View>
          <View style={styles.tallyDivider} />
          <View style={styles.tallyBox}>
            <Text style={[styles.tallyNumber, { color: palette.green }]}>{tallyI}</Text>
            <Text style={styles.tallyLabel}>NOT GUILTY</Text>
          </View>
        </View>
      </Animated.View>

      <View style={styles.stampWrap}>
        {hasVerdict ? (
          <VerdictStamp guilty={guilty} run={run} />
        ) : (
          <Text style={styles.waiting}>THE COURT IS THINKING…</Text>
        )}
      </View>

      <Animated.View
        style={[
          styles.sheetWrap,
          { opacity: sheetFade, transform: [{ translateY: slide }] },
        ]}
      >
        {c.sentence ? (
          <View style={styles.sheet}>
            <Text style={styles.sheetLabel}>THE SENTENCE</Text>
            <Text style={styles.sheetText}>{c.sentence.text}</Text>
            <View style={styles.sheetTask}>
              <Text style={styles.sheetTaskText}>{c.sentence.serviceTask}</Text>
            </View>
            <Text style={styles.sheetDays}>
              {c.sentence.durationDays} DAYS · {c.sentence.severity >= 3 ? 'OUTRAGEOUS' : 'MISCHIEF'}
            </Text>
          </View>
        ) : (
          <Text style={styles.waiting}>THE COURT IS DELIBERATING ON THE SENTENCE…</Text>
        )}
      </Animated.View>

      <Animated.View style={[styles.foot, { opacity: fade }]}>
        <Text style={styles.footText}>TAP TO RETURN TO THE CASE FILE</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#0B0812',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: space(10),
    zIndex: 50,
  },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#0B0812' },
  top: { alignItems: 'center' },
  kicker: {
    fontFamily: fonts.bodyBlack,
    fontSize: 12,
    letterSpacing: 5,
    color: palette.gold,
  },
  tallyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: space(2),
    gap: space(5),
  },
  tallyBox: { alignItems: 'center', minWidth: 92 },
  tallyNumber: { fontFamily: fonts.display, fontSize: 52, lineHeight: 56 },
  tallyLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 2,
    color: palette.mute,
  },
  tallyDivider: { width: 2, height: 46, backgroundColor: palette.ink3 },
  stampWrap: { alignItems: 'center', justifyContent: 'center' },
  waiting: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: palette.mute,
    letterSpacing: 1.5,
  },
  sheetWrap: { width: '100%', paddingHorizontal: space(5) },
  sheet: {
    backgroundColor: palette.paper,
    borderWidth: 3,
    borderColor: palette.line,
    borderRadius: radius.lg,
    padding: space(4),
  },
  sheetLabel: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 2.4,
    color: palette.red,
  },
  sheetText: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: palette.ink,
    lineHeight: 30,
    marginTop: space(1),
  },
  sheetTask: {
    marginTop: space(2.5),
    backgroundColor: palette.paper2,
    borderRadius: radius.sm,
    padding: space(2.5),
  },
  sheetTaskText: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: palette.ink2,
    lineHeight: 18,
  },
  sheetDays: {
    marginTop: space(2),
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 1.6,
    color: palette.mute2,
  },
  foot: { paddingBottom: space(2) },
  footText: {
    fontFamily: fonts.bodyBlack,
    fontSize: 10,
    letterSpacing: 2.2,
    color: palette.mute2,
  },
});

export default VerdictMoment;
