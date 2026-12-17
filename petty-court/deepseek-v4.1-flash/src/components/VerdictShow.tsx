import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '@/theme';
import type { CourtCase } from '@/lib/types';
import { caseCaption, computeVerdict, userSide } from '@/lib/engine';
import { CRIME_BY_ID, personFirst } from '@/lib/cast';
import { JudgePigeon } from './Brand';
import { Button, Dots, LiveDot, Press, Stamp, T, NATIVE_DRIVER } from './ui';
import { playSfx } from '@/lib/sfx';
import { haptic } from '@/lib/haptics';

interface Piece {
  left: number;
  color: string;
  delay: number;
  dur: number;
  drift: number;
  rot: number;
  size: number;
  round: boolean;
}

function makePieces(guilty: boolean): Piece[] {
  const colors = guilty
    ? [C.butter, C.tomato, C.paperLight, C.coral, C.sky]
    : [C.sage, C.butter, C.paperLight, C.seafoam, C.sky];
  const pieces: Piece[] = [];
  let seed = guilty ? 1337 : 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 42; i++) {
    pieces.push({
      left: 2 + rand() * 96,
      color: colors[i % colors.length],
      delay: Math.floor(rand() * 520),
      dur: 1500 + Math.floor(rand() * 1100),
      drift: Math.round((rand() - 0.5) * 160),
      rot: Math.round((rand() - 0.5) * 900),
      size: 7 + Math.floor(rand() * 7),
      round: rand() > 0.55,
    });
  }
  return pieces;
}

function Confetti({ guilty }: { guilty: boolean }) {
  const pieces = useMemo(() => makePieces(guilty), [guilty]);
  const vals = useRef(pieces.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const anims = pieces.map((p, i) =>
      Animated.timing(vals[i], {
        toValue: 1,
        duration: p.dur,
        delay: p.delay,
        easing: Easing.linear,
        useNativeDriver: NATIVE_DRIVER,
      })
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [pieces, vals]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: -24,
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.5,
            borderRadius: p.round ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: vals[i].interpolate({ inputRange: [0, 0.82, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: vals[i].interpolate({ inputRange: [0, 1], outputRange: [0, 860] }) },
              { translateX: vals[i].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.drift, p.drift * 0.4] }) },
              { rotate: vals[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

function Bulbs({ count = 16 }: { count?: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: i % 2 === 0 ? C.butter : '#7A6A58',
          }}
        />
      ))}
    </View>
  );
}

export function VerdictShow({
  visible,
  c,
  onReveal,
  onClose,
}: {
  visible: boolean;
  c: CourtCase;
  onReveal: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const preview = useMemo(() => computeVerdict(c, Date.now()), [c]);
  const guilty = preview.guilty;
  const accent = guilty ? '#FF5A36' : '#7BD3A8';
  const crime = CRIME_BY_ID[c.crimeId];

  const [count, setCount] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [cta, setCta] = useState(false);
  const revealedRef = useRef(false);
  const timers = useRef<any[]>([]);
  const shake = useRef(new Animated.Value(0)).current;
  const stampScale = useRef(new Animated.Value(2.4)).current;
  const stampOpacity = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  }, []);

  const finishReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    clearTimers();
    setCount(null);
    setRevealed(true);
    try {
      onRevealRef.current();
    } catch {}
    playSfx(guilty ? 'guilty' : 'notguilty');
    haptic(guilty ? 'heavy' : 'success');
    stampScale.setValue(2.4);
    stampOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(stampOpacity, { toValue: 1, duration: 110, useNativeDriver: NATIVE_DRIVER }),
      Animated.spring(stampScale, { toValue: 1, speed: 19, bounciness: 7, useNativeDriver: NATIVE_DRIVER }),
    ]).start();
    flash.setValue(0.85);
    Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: NATIVE_DRIVER }).start();
    Animated.sequence([
      Animated.timing(shake, { toValue: -9, duration: 45, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(shake, { toValue: 9, duration: 45, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(shake, { toValue: -7, duration: 45, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(shake, { toValue: 6, duration: 45, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(shake, { toValue: -3, duration: 45, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(shake, { toValue: 0, duration: 45, useNativeDriver: NATIVE_DRIVER }),
    ]).start();
    timers.current.push(setTimeout(() => setCta(true), 1050));
  }, [clearTimers, flash, guilty, shake, stampOpacity, stampScale]);

  useEffect(() => {
    if (!visible) {
      clearTimers();
      return;
    }
    revealedRef.current = false;
    setRevealed(false);
    setCta(false);
    setCount(null);
    stampOpacity.setValue(0);
    stampScale.setValue(2.4);
    shake.setValue(0);
    flash.setValue(0);
    playSfx('whoosh', { volume: 0.6 });
    timers.current.push(setTimeout(() => setCount(3), 900));
    timers.current.push(setTimeout(() => setCount(2), 1550));
    timers.current.push(setTimeout(() => setCount(1), 2200));
    timers.current.push(setTimeout(() => playSfx('drumroll'), 650));
    timers.current.push(setTimeout(() => finishReveal(), 3000));
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (count == null || !visible || revealed) return;
    playSfx('tick');
    haptic('light');
    pulse.setValue(0.55);
    Animated.spring(pulse, { toValue: 1, speed: 20, bounciness: 8, useNativeDriver: NATIVE_DRIVER }).start();
  }, [count, visible, revealed, pulse]);

  if (!visible) return null;

  const side = userSide(c);
  const accusedFirst = personFirst(c.accusedId);
  const verdictLine =
    c.accusedId === 'you'
      ? guilty
        ? 'You have been found guilty.'
        : 'You walk free.'
      : `${accusedFirst} ${guilty ? 'has been found guilty.' : 'walks free.'}`;
  const ctaLabel = guilty
    ? 'Hear the sentence'
    : side === 'accused'
      ? 'Walk free'
      : 'Leave the courtroom';

  return (
    <View style={styles.root} testID="verdict-show">
      <View style={[styles.glow, { backgroundColor: guilty ? 'rgba(239,75,43,0.22)' : 'rgba(168,200,159,0.16)', top: -130, right: -150 }]} />
      <View style={[styles.glow, { backgroundColor: 'rgba(246,200,74,0.10)', bottom: -140, left: -160, width: 360, height: 360 }]} />

      <Animated.View style={[styles.inner, { paddingTop: Math.max(insets.top, 8) + 12, paddingBottom: Math.max(insets.bottom, 10) + 12, transform: [{ translateX: shake }] }]}>
        <Bulbs />
        <View style={styles.topBar}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <LiveDot color={C.tomato} size={7} />
            <Text style={[T.monoBold, { color: C.butter, letterSpacing: 1.5 }]}>THE JURY HAS RETURNED</Text>
          </View>
          {!revealed ? (
            <Press testID="verdict-skip" onPress={finishReveal} sfx={null} hapticKind="light" style={{ paddingHorizontal: 10, paddingVertical: 5 }}>
              <Text style={[T.monoBold, { color: '#CDBFAE', textDecorationLine: 'underline' }]}>Skip suspense ↓</Text>
            </Press>
          ) : (
            <Text style={[T.monoSmall, { color: '#CDBFAE' }]}>FINAL · NO RECOUNTS</Text>
          )}
        </View>

        <View style={styles.stage}>
          <Text style={[T.monoSmall, { color: '#CDBFAE', textAlign: 'center' }]}>
            CASE NO. {c.caseNo} · {caseCaption(c)}
          </Text>
          <Text style={[T.serif, { color: C.paperLight, fontSize: 17, lineHeight: 22, textAlign: 'center', marginTop: 4 }]}>
            {c.charge}
          </Text>

          {!revealed ? (
            <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center', width: '100%' }}>
              {count == null ? (
                <>
                  <View style={{ marginBottom: 4 }}>
                    <JudgePigeon size={152} />
                  </View>
                  <Text style={[T.monoBold, { color: C.butter, letterSpacing: 1.8, marginTop: 4 }]}>
                    THE FOREPERSON HAS THE ENVELOPE
                  </Text>
                  <Text style={[T.quote, { color: C.paperLight, fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 8, paddingHorizontal: 18 }]}>
                    Judge Pigeon adjusts her wig. The courtroom holds its breath.
                  </Text>
                  <Dots color={C.butter} size={7} style={{ marginTop: 12 }} />
                </>
              ) : (
                <>
                  <Text style={[T.monoBold, { color: C.butter, letterSpacing: 1.8 }]}>THE COURT FINDS THE ACCUSED…</Text>
                  <Animated.View style={[styles.countRing, { transform: [{ scale: pulse }] }]}>
                    <View style={styles.countRingInner}>
                      <Text style={[T.display, { fontSize: 132, lineHeight: 146, color: count === 1 ? accent : C.butter }]}>
                        {count}
                      </Text>
                    </View>
                  </Animated.View>
                  <Text style={[T.quote, { color: '#CDBFAE', fontSize: 15, textAlign: 'center', marginTop: 6 }]}>
                    {count === 1 ? 'The gavel is raised…' : 'All rise. Or at least sit up straight.'}
                  </Text>
                </>
              )}
            </View>
          ) : (
            <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center', width: '100%' }}>
              <Animated.View
                style={{
                  opacity: stampOpacity,
                  transform: [{ scale: stampScale }, { rotate: '-5deg' }],
                  marginVertical: 10,
                }}
              >
                <Stamp
                  testID="verdict-result-stamp"
                  label={guilty ? 'GUILTY' : 'NOT GUILTY'}
                  color={accent}
                  fontSize={guilty ? 68 : 40}
                  borderWidth={4.5}
                  rotate="0deg"
                  style={{ alignSelf: 'center' }}
                />
              </Animated.View>

              <Text style={[T.serif, { color: C.paperLight, fontSize: 19, lineHeight: 24, textAlign: 'center', marginTop: 10 }]}>
                {verdictLine}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#FF5A36' }} />
                  <Text style={[T.mono, { color: '#E4D7C5' }]}>{preview.yes} guilty</Text>
                </View>
                <Text style={{ color: '#7A6A58' }}>·</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#7BD3A8' }} />
                  <Text style={[T.mono, { color: '#E4D7C5' }]}>{preview.no} not guilty</Text>
                </View>
              </View>

              {cta ? (
                <View style={{ width: '100%', marginTop: 18, paddingHorizontal: 4 }}>
                  {guilty ? (
                    <View style={styles.sentenceBox}>
                      <Text style={[T.monoSmall, { color: C.butter, marginBottom: 2 }]}>SENTENCED TO</Text>
                      <Text style={[T.serif, { color: C.paperLight, fontSize: 18, lineHeight: 23 }]}>{crime.sentenceTitle}</Text>
                      <Text style={[T.small, { color: '#CDBFAE', fontSize: 12, marginTop: 2 }]} numberOfLines={1}>
                        {crime.tasks.length} tasks · the pigeon is already tapping her gavel
                      </Text>
                    </View>
                  ) : (
                    <Text style={[T.quote, { color: C.butter, fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 4 }]}>
                      {side === 'accused'
                        ? '“You are free to go. The court suggests you both hug it out.”'
                        : side === 'complainant'
                          ? '“The people have spoken. They are not on your side today.”'
                          : '“Innocent. The group chat will never recover.”'}
                    </Text>
                  )}
                  <Button
                    label={ctaLabel}
                    variant={guilty ? 'butter' : 'paper'}
                    size="lg"
                    iconRight="chevronRight"
                    onPress={onClose}
                    testID="verdict-cta"
                    style={{ marginTop: 12 }}
                  />
                </View>
              ) : (
                <Text style={[T.monoSmall, { color: '#9C8D7B', marginTop: 22 }]}>THE COURT IS RECORDING THE VERDICT…</Text>
              )}
            </View>
          )}
        </View>

        <Bulbs />
      </Animated.View>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFF6E4', opacity: flash }]} />
      {revealed ? <Confetti guilty={guilty} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 70,
    elevation: 40,
    backgroundColor: '#14100C',
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 400,
    height: 400,
    borderRadius: 200,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 10,
    minHeight: 30,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 14,
  },
  countRing: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 4,
    borderColor: C.butter,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    backgroundColor: 'rgba(246,200,74,0.08)',
  },
  countRingInner: {
    width: 204,
    height: 204,
    borderRadius: 102,
    borderWidth: 1.5,
    borderColor: 'rgba(246,200,74,0.65)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentenceBox: {
    backgroundColor: 'rgba(246,200,74,0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(246,200,74,0.6)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
});
