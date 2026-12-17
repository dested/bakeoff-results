import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getFriend, USER_ID } from '../data/friends';
import { CourtCase } from '../data/types';
import { triggerHaptic } from '../services/haptics';
import { playSound, stopDrumroll } from '../services/sound';
import { Colors, Fonts, Radii } from '../theme/tokens';
import { CourtSeal, SoundingBlock, WoodenGavel } from './CourtSeal';
import { FriendAvatar } from './FriendAvatar';
import { Stamp } from './Stamp';
import { TactileButton } from './TactileButton';

interface VerdictShowstopperProps {
  visible: boolean;
  courtCase: CourtCase;
  onComplete: () => void;
  onOpenShare: () => void;
  onProceedAfterVerdict: () => void;
}

type Stage = 'DRUMROLL' | 'SLAM' | 'REVEAL';

const CONFETTI_PIECES = [
  { x: -130, y: -155, color: Colors.highlighter, rot: '-25deg', size: 12 },
  { x: -95, y: -195, color: Colors.crimson, rot: '34deg', size: 10 },
  { x: -42, y: -210, color: Colors.brassLight, rot: '-18deg', size: 14 },
  { x: 18, y: -220, color: Colors.teal, rot: '42deg', size: 11 },
  { x: 74, y: -198, color: Colors.highlighter, rot: '-40deg', size: 13 },
  { x: 122, y: -162, color: Colors.crimson, rot: '22deg', size: 10 },
  { x: -145, y: -65, color: Colors.brass, rot: '50deg', size: 11 },
  { x: 144, y: -74, color: Colors.teal, rot: '-35deg', size: 12 },
  { x: -118, y: 20, color: Colors.crimson, rot: '18deg', size: 10 },
  { x: 115, y: 12, color: Colors.highlighter, rot: '-24deg', size: 11 },
];

export const VerdictShowstopper: React.FC<VerdictShowstopperProps> = ({
  visible,
  courtCase,
  onComplete,
  onOpenShare,
  onProceedAfterVerdict,
}) => {
  const [stage, setStage] = useState<Stage>('DRUMROLL');
  const [countdownText, setCountdownText] = useState('ALL RISE • OPENING THE SEAL...');

  const spotlightSpin = useRef(new Animated.Value(0)).current;
  const envelopeShake = useRef(new Animated.Value(0)).current;
  const envelopeScale = useRef(new Animated.Value(0.9)).current;
  const gavelRotate = useRef(new Animated.Value(-52)).current;
  const screenShake = useRef(new Animated.Value(0)).current;
  const burstAnim = useRef(new Animated.Value(0)).current;
  const scrollUnroll = useRef(new Animated.Value(0)).current;

  const guiltyCount = courtCase.juryVotes.filter((v) => v.vote === 'GUILTY').length;
  const notGuiltyCount = courtCase.juryVotes.length - guiltyCount;
  const isGuilty = guiltyCount >= notGuiltyCount;
  const defendant = getFriend(courtCase.defendantId);
  const isUserDefendant = courtCase.defendantId === USER_ID;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) {
      stopDrumroll();
      return;
    }

    setStage('DRUMROLL');
    setCountdownText('ALL RISE • OPENING THE SEAL...');
    envelopeScale.setValue(0.92);
    gavelRotate.setValue(-52);
    screenShake.setValue(0);
    burstAnim.setValue(0);
    scrollUnroll.setValue(0);

    // 1. Start rotating golden spotlight & 5.0-second game-show drumroll!
    const spinLoop = Animated.loop(
      Animated.timing(spotlightSpin, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spinLoop.start();

    const trembleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(envelopeShake, { toValue: -5, duration: 55, useNativeDriver: true }),
        Animated.timing(envelopeShake, { toValue: 5, duration: 55, useNativeDriver: true }),
        Animated.timing(envelopeShake, { toValue: -3, duration: 55, useNativeDriver: true }),
        Animated.timing(envelopeShake, { toValue: 3, duration: 55, useNativeDriver: true }),
      ])
    );
    trembleLoop.start();

    Animated.timing(envelopeScale, {
      toValue: 1.12,
      duration: 4600,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start();

    playSound('verdict_drumroll', 0.95);

    // Accelerating heartbeat haptics synced to drumroll
    const timers: ReturnType<typeof setTimeout>[] = [];
    const beats = [250, 1050, 1850, 2550, 3150, 3680, 4120, 4480, 4760];
    beats.forEach((ms, i) => {
      timers.push(
        setTimeout(() => {
          triggerHaptic(i > 5 ? 'heavy' : i > 2 ? 'medium' : 'light');
        }, ms)
      );
    });

    timers.push(
      setTimeout(() => setCountdownText('JURY BALLOTS VERIFIED • HOLD YOUR FRIES...'), 1900)
    );
    timers.push(
      setTimeout(() => setCountdownText('THE BENCH IS READY TO RULE!'), 3600)
    );

    // 2. At 4.95s: GAVEL SWING & SLAM!
    timers.push(
      setTimeout(() => {
        setStage('SLAM');
        trembleLoop.stop();
        gavelRotate.setValue(-56);
        Animated.sequence([
          Animated.timing(gavelRotate, {
            toValue: -68,
            duration: 180,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(gavelRotate, {
            toValue: 14,
            duration: 110,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start();
      }, 4850)
    );

    // Impact right at 5.14s!
    timers.push(
      setTimeout(() => {
        stopDrumroll();
        playSound('gavel_single', 1.0);
        triggerHaptic('heavy');
        Animated.sequence([
          Animated.timing(screenShake, { toValue: 12, duration: 42, useNativeDriver: true }),
          Animated.timing(screenShake, { toValue: -11, duration: 42, useNativeDriver: true }),
          Animated.timing(screenShake, { toValue: 8, duration: 42, useNativeDriver: true }),
          Animated.timing(screenShake, { toValue: -6, duration: 42, useNativeDriver: true }),
          Animated.timing(screenShake, { toValue: 0, duration: 48, useNativeDriver: true }),
        ]).start();
      }, 5130)
    );

    // 3. At 5.55s: MASSIVE VERDICT STAMP + FANFARE + SENTENCE SCROLL!
    timers.push(
      setTimeout(() => {
        setStage('REVEAL');
        onCompleteRef.current();
        playSound(isGuilty ? 'verdict_guilty' : 'verdict_not_guilty', 0.95);
        triggerHaptic(isGuilty ? 'error' : 'success');

        Animated.parallel([
          Animated.spring(burstAnim, {
            toValue: 1,
            friction: 6,
            tension: 70,
            useNativeDriver: true,
          }),
          Animated.timing(scrollUnroll, {
            toValue: 1,
            duration: 460,
            delay: 420,
            easing: Easing.out(Easing.back(1.2)),
            useNativeDriver: true,
          }),
        ]).start();
      }, 5550)
    );

    return () => {
      spinLoop.stop();
      trembleLoop.stop();
      stopDrumroll();
      timers.forEach(clearTimeout);
    };
  }, [visible, isGuilty, spotlightSpin, envelopeShake, envelopeScale, gavelRotate, screenShake, burstAnim, scrollUnroll]);

  const spinInterpolate = spotlightSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const gavelDeg = gavelRotate.interpolate({
    inputRange: [-70, 20],
    outputRange: ['-70deg', '20deg'],
  });

  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <Animated.View
        style={[
          styles.studio,
          { transform: [{ translateX: screenShake }] },
        ]}
      >
        {/* Rotating golden TV studio spotlight rays */}
        <Animated.View
          pointerEvents="none"
          style={[styles.spotlightRing, { transform: [{ rotate: spinInterpolate }] }]}
        >
          {[0, 45, 90, 135].map((deg) => (
            <View
              key={deg}
              style={[styles.beam, { transform: [{ rotate: `${deg}deg` }] }]}
            />
          ))}
        </Animated.View>

        {/* Top TV Chyron */}
        <View style={styles.chyron}>
          <View style={styles.liveDot} />
          <Text style={styles.chyronText}>
            SO SUE ME LIVE • {courtCase.caseNumber} • VERDICT LOCKDOWN
          </Text>
        </View>

        {/* Center Stage */}
        <View style={styles.stage}>
          {stage === 'DRUMROLL' && (
            <View style={styles.centerBlock}>
              <FriendAvatar
                friendId={defendant.id}
                size={88}
                expression="guilty"
                borderColor={Colors.studioGold}
              />
              <Text style={styles.defNameStage}>
                {defendant.name} stands before the court...
              </Text>

              <Animated.View
                style={[
                  styles.envelope,
                  {
                    transform: [
                      { translateX: envelopeShake },
                      { scale: envelopeScale },
                    ],
                  },
                ]}
              >
                <View style={styles.envelopeFlap} />
                <CourtSeal size={66} />
                <Text style={styles.envelopeTitle}>OFFICIAL VERDICT</Text>
                <Text style={styles.envelopeSub}>DO NOT PEEK • SEALED BY JURY</Text>
              </Animated.View>

              <View style={styles.tickerPill}>
                <Text style={styles.tickerText}>{countdownText}</Text>
              </View>
            </View>
          )}

          {stage === 'SLAM' && (
            <View style={styles.centerBlock}>
              <Text style={styles.orderCry}>ORDER IN THE COURT!!</Text>
              <View style={styles.gavelArena}>
                <Animated.View
                  style={{
                    transform: [
                      { translateX: 20 },
                      { rotate: gavelDeg },
                    ],
                  }}
                >
                  <WoodenGavel size={172} />
                </Animated.View>
                <View style={{ marginTop: -22 }}>
                  <SoundingBlock width={170} />
                </View>
              </View>
            </View>
          )}

          {stage === 'REVEAL' && (
            <View style={styles.revealCardWrap}>
              {/* Confetti burst */}
              <View pointerEvents="none" style={styles.confettiOrigin}>
                {CONFETTI_PIECES.map((c, idx) => (
                  <Animated.View
                    key={idx}
                    style={[
                      styles.confettiDot,
                      {
                        width: c.size,
                        height: c.size * 0.65,
                        backgroundColor: c.color,
                        opacity: burstAnim.interpolate({
                          inputRange: [0, 0.2, 1],
                          outputRange: [0, 1, 0.85],
                        }),
                        transform: [
                          {
                            translateX: burstAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, c.x],
                            }),
                          },
                          {
                            translateY: burstAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, c.y],
                            }),
                          },
                          { rotate: c.rot },
                        ],
                      },
                    ]}
                  />
                ))}
              </View>

              {/* Official Parchment Verdict Card */}
              <View style={styles.verdictSheet}>
                <View style={styles.sheetHeader}>
                  <FriendAvatar
                    friendId={defendant.id}
                    size={68}
                    expression={isGuilty ? 'shocked' : 'laughing'}
                    mugshot
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetCaseNo}>{courtCase.caseNumber}</Text>
                    <Text style={styles.sheetDefName}>{defendant.name}</Text>
                    <Text style={styles.sheetCharge} numberOfLines={2}>
                      {courtCase.title}
                    </Text>
                  </View>
                </View>

                <View style={styles.bigStampCenter}>
                  <Stamp
                    label={isGuilty ? 'GUILTY!' : 'NOT GUILTY!'}
                    variant={isGuilty ? 'crimson' : 'teal'}
                    size="lg"
                    rotate={isGuilty ? -6 : 5}
                    animate
                  />
                </View>

                {/* Vote Split Bar */}
                <View style={styles.splitRow}>
                  <Text style={styles.splitGuilty}>{guiltyCount} GUILTY</Text>
                  <Text style={styles.splitNotGuilty}>{notGuiltyCount} NOT GUILTY</Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barGuilty,
                      {
                        flex: Math.max(0.15, guiltyCount),
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.barNotGuilty,
                      {
                        flex: Math.max(0.15, notGuiltyCount),
                      },
                    ]}
                  />
                </View>

                {/* Unrolling Sentence Scroll */}
                <Animated.View
                  style={[
                    styles.sentenceBox,
                    {
                      opacity: scrollUnroll,
                      transform: [
                        {
                          scaleY: scrollUnroll.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.6, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.sentenceKicker}>
                    {isGuilty ? '⚖ OFFICIAL SENTENCE ORDERED' : '🎉 CASE DISMISSED'}
                  </Text>
                  <Text style={styles.sentenceBody}>
                    {isGuilty
                      ? courtCase.sentence || courtCase.requestedSentence
                      : `${defendant.name} walks free! Snacks remain unconfiscated.`}
                  </Text>
                </Animated.View>
              </View>

              {/* Post-Verdict Action Buttons */}
              <View style={styles.actions}>
                <TactileButton
                  testID="verdict-share-btn"
                  label="SHARE VERDICT CARD"
                  variant="brass"
                  sound="paper"
                  haptic="medium"
                  onPress={onOpenShare}
                />
                <TactileButton
                  testID="verdict-continue-btn"
                  label={
                    isGuilty
                      ? isUserDefendant
                        ? 'SERVE OR APPEAL SENTENCE →'
                        : 'ENFORCE SENTENCE →'
                      : 'RETURN TO COURTROOM →'
                  }
                  variant="crimson"
                  sound="gavel_single"
                  haptic="medium"
                  onPress={onProceedAfterVerdict}
                />
              </View>
            </View>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  studio: {
    flex: 1,
    backgroundColor: Colors.studioBg,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 52,
    paddingBottom: 34,
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  spotlightRing: {
    position: 'absolute',
    width: 640,
    height: 640,
    top: '50%',
    left: '50%',
    marginLeft: -320,
    marginTop: -320,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beam: {
    position: 'absolute',
    width: 96,
    height: 640,
    backgroundColor: 'rgba(244, 201, 93, 0.065)',
  },
  chyron: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.studioSurface,
    borderWidth: 1.5,
    borderColor: Colors.studioGold,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.crimson,
  },
  chyronText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.studioGold,
    letterSpacing: 1,
  },
  stage: {
    flex: 1,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBlock: {
    alignItems: 'center',
    width: '100%',
    gap: 18,
  },
  defNameStage: {
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    color: Colors.studioCream,
    textAlign: 'center',
  },
  envelope: {
    width: 266,
    paddingVertical: 26,
    paddingHorizontal: 20,
    backgroundColor: Colors.parchment,
    borderRadius: Radii.md,
    borderWidth: 3,
    borderColor: Colors.brass,
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  envelopeFlap: {
    position: 'absolute',
    top: -36,
    width: 240,
    height: 76,
    backgroundColor: Colors.parchmentDeep,
    transform: [{ rotate: '4deg' }],
    borderBottomWidth: 2,
    borderColor: Colors.brassDark,
  },
  envelopeTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 21,
    color: Colors.ink,
    marginTop: 6,
  },
  envelopeSub: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 1.1,
  },
  tickerPill: {
    backgroundColor: Colors.crimson,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.sm,
    borderWidth: 1.5,
    borderColor: Colors.studioGold,
  },
  tickerText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.paperWhite,
    letterSpacing: 0.9,
  },
  orderCry: {
    fontFamily: Fonts.displayBlack,
    fontSize: 28,
    color: Colors.studioGold,
    letterSpacing: 1,
    textAlign: 'center',
  },
  gavelArena: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  revealCardWrap: {
    width: '100%',
    gap: 14,
    alignItems: 'center',
  },
  confettiOrigin: {
    position: 'absolute',
    top: 120,
    alignSelf: 'center',
    zIndex: 10,
  },
  confettiDot: {
    position: 'absolute',
    borderRadius: 2,
  },
  verdictSheet: {
    width: '100%',
    backgroundColor: Colors.parchment,
    borderRadius: Radii.lg,
    borderWidth: 3,
    borderColor: Colors.brass,
    padding: 18,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sheetCaseNo: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
    letterSpacing: 1,
  },
  sheetDefName: {
    fontFamily: Fonts.displayBlack,
    fontSize: 22,
    color: Colors.ink,
  },
  sheetCharge: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    color: Colors.inkSoft,
    marginTop: 2,
  },
  bigStampCenter: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  splitGuilty: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.crimson,
  },
  splitNotGuilty: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.teal,
  },
  barTrack: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: Colors.ink,
    backgroundColor: Colors.parchmentDeep,
  },
  barGuilty: {
    backgroundColor: Colors.crimson,
  },
  barNotGuilty: {
    backgroundColor: Colors.teal,
  },
  sentenceBox: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 13,
    gap: 4,
  },
  sentenceKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
    letterSpacing: 1,
  },
  sentenceBody: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.ink,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
});
