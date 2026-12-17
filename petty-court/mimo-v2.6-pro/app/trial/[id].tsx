import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Face } from '../../components/Face';
import { Confetti } from '../../components/Confetti';
import { GavelBang, WigHead } from '../../components/Gavel';
import { TapTarget } from '../../components/TapTarget';
import { DrawingPad } from '../../components/DrawingPad';
import { VerdictStamp, VerdictTakeover } from '../../components/VerdictStamp';
import { Btn, Label, Pill, Screen } from '../../components/ui';
import { categoryMeta, juryComments, pleas, verdictCopy } from '../../lib/content';
import { playSound } from '../../lib/audio';
import * as Haptics from '../../lib/haptics';
import { chooseSentenceFor, useCase, useStore, weightedGuilty } from '../../lib/store';
import { onTrigger } from '../../lib/triggers';
import { colors, fonts, radius, shadow } from '../../lib/theme';
import type { JurorVote, Vote } from '../../lib/types';
import { friendById, friends, PLAYER_ID } from '../../lib/world';

export default function Trial() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useCase(id);
  const { dispatch, state } = useStore();

  const [typedPlea, setTypedPlea] = useState('');
  const [showVotes, setShowVotes] = useState<JurorVote[]>([]);
  const [gavel, setGavel] = useState(0);
  const [verdictShown, setVerdictShown] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [takeover, setTakeover] = useState<{ label: string; sub: string; tone: string } | null>(null);
  const shake = useSharedValue(0);
  const drumOpacity = useSharedValue(0);
  const timers = useRef<number[]>([]);

  const accused = c ? friendById(c.accusedId) : friendById('priya');
  const plaintiff = c && c.plaintiffId !== PLAYER_ID ? friendById(c.plaintiffId) : null;
  const meta = c ? categoryMeta[c.category] : categoryMeta.food;

  useEffect(() => {
    const list = timers.current;
    return () => {
      list.forEach((t) => clearTimeout(t));
    };
  }, []);

  const runPlea = (skipPlea = false) => {
    if (!c) return;
    const voice = accused.voice;
    const pool = pleas[voice] ?? pleas.bites;
    const plea = pool[c.createdAt % pool.length];
    dispatch({ type: 'set_plea', caseId: c.id, plea });

    if (!skipPlea) {
      setTypedPlea('');
      const step = Math.max(8, Math.floor(plea.length / 42));
      for (let i = 0; i <= plea.length; i += step) {
        const t = setTimeout(() => setTypedPlea(plea.slice(0, i)), 220 + i * 18);
        timers.current.push(t);
      }
    } else {
      setTypedPlea(plea);
    }

    const start = skipPlea ? 400 : 220 + plea.length * 18 + 500;
    const jury = buildJury(c.id, c.accusedId, c.plaintiffId, c.createdAt);
    jury.forEach((vote, i) => {
      const t = setTimeout(() => {
        setShowVotes((prev) => [...prev, vote]);
        dispatch({ type: 'add_vote', caseId: c.id, vote });
        void playSound('pop', { volume: 0.32 + i * 0.05 });
        Haptics.tapLight();
      }, start + i * 1600);
      timers.current.push(t);
    });
    const done = setTimeout(() => {
      dispatch({ type: 'set_phase', caseId: c.id, phase: 'jury' });
    }, start + jury.length * 1600 + 200);
    timers.current.push(done);
  };

  const openVerdictRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const off = onTrigger('open-verdict', () => {
      openVerdictRef.current?.();
    });
    return off;
  }, []);

  useEffect(() => {
    if (!c) return;
    const t = setTimeout(() => {
      if (c.phase === 'filed' || c.phase === 'plea') {
        runPlea();
      } else if (c.phase === 'jury' && c.votes.length === 0) {
        runPlea(true);
      } else if (c.votes.length > 0) {
        setShowVotes(c.votes);
      }
    }, 0);
    timers.current.push(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id]);

  const openVerdict = async () => {
    if (!c) return;
    drumOpacity.value = withTiming(1, { duration: 300 });
    void playSound('sting', { volume: 0.55 });
    Haptics.vibratePulse(6, 90);

    const shakeLoop = () => {
      shake.value = withSequence(
        withTiming(1, { duration: 45 }),
        withTiming(-1, { duration: 45 }),
        withTiming(0.6, { duration: 40 })
      );
    };
    for (let i = 0; i < 14; i++) {
      const t = setTimeout(shakeLoop, i * 120);
      timers.current.push(t);
    }

    const roll = setTimeout(() => {
      void playSound('drumroll', { volume: 0.85 });
    }, 200);
    timers.current.push(roll);

    const hit = setTimeout(() => {
      const forced = state.film ? 'guilty' : null;
      const verdict = forced ?? weightedGuilty(showVotes.length ? showVotes : c.votes);
      const sentence = chooseSentenceFor(c, c.createdAt);
      dispatch({ type: 'set_verdict', caseId: c.id, verdict, sentenceId: sentence.id });
      setGavel((g) => g + 1);
      drumOpacity.value = withTiming(0, { duration: 220 });
      setVerdictShown(true);
      setConfetti(true);
      const vcNow = verdictCopy[verdict];
      setTakeover({
        label: vcNow.label,
        sub: vcNow.sub,
        tone: verdict === 'not_guilty' ? colors.mintDark : verdict === 'mistrial' ? colors.violet : colors.crimson,
      });
      void playSound(vcNow.sound, { volume: 0.95 });
      Haptics.tapHeavy();
      setTimeout(() => Haptics.notifySuccess(), 120);
      if (verdict === 'guilty' || verdict === 'guilty_with_excuses') {
        setTimeout(() => void playSound('cheer', { volume: 0.5 }), 600);
      }
      const clear = setTimeout(() => setConfetti(false), 5200);
      timers.current.push(clear);
    }, 2600);
    timers.current.push(hit);
  };

  useEffect(() => {
    openVerdictRef.current = () => void openVerdict();
  });

  const goSentence = () => {
    if (!c) return;
    void playSound('whoosh', { volume: 0.35 });
    router.push(`/sentence/${c.id}`);
  };

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value * 7 }, { rotate: `${shake.value * 0.5}deg` }],
  }));

  const drumStyle = useAnimatedStyle(() => ({
    opacity: drumOpacity.value,
  }));

  if (!c) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.body, color: colors.inkSoft }}>This case has been lost to time.</Text>
      </View>
    );
  }

  const canVerdict = showVotes.length >= 3 || (c.votes.length >= 3 && showVotes.length === 0);
  const vc = c.verdict ? verdictCopy[c.verdict] : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <Animated.View style={[{ flex: 1 }, shakeStyle]}>
        <Screen style={{ paddingHorizontal: 18, paddingTop: 16 }}>
          <View style={styles.topBar}>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <Text style={styles.back}>← docket</Text>
            </Pressable>
            <Pill tone={meta.color} ink={colors.ink}>
              {meta.icon} {meta.label}
            </Pill>
            <View style={{ width: 70 }} />
          </View>

          <Label>THE PEOPLE VERSUS</Label>
          <View style={styles.versus}>
            <View style={styles.party}>
              <Face id={plaintiff ? (plaintiff.face as never) : 'you'} size={64} mood="angry" />
              <Text style={styles.partyName}>{plaintiff ? plaintiff.name.split(' ')[0] : 'You'}</Text>
              <Text style={styles.partyRole}>plaintiff</Text>
            </View>
            <Text style={styles.vs}>v.</Text>
            <View style={styles.party}>
              <Face id={accused.face as never} size={64} mood={c.verdict ? 'shocked' : 'smug'} />
              <Text style={styles.partyName}>{accused.name.split(' ')[0]}</Text>
              <Text style={styles.partyRole}>the accused</Text>
            </View>
          </View>

          <Text style={styles.chargeTitle}>{c.title}</Text>
          <Text style={styles.chargeText}>{c.charge}</Text>

          {c.evidence ? (
            <Animated.View entering={FadeIn.delay(120)} style={styles.evidenceBox}>
              <Label>EXHIBIT A</Label>
              {c.evidence.kind === 'sentence' ? (
                <Text style={styles.evidenceQuote}>“{c.evidence.text}”</Text>
              ) : null}
              {c.evidence.kind === 'drawing' ? (
                <DrawingPad strokes={c.evidence.strokes} onChange={() => {}} height={140} readOnly />
              ) : null}
              {c.evidence.kind === 'photo' ? (
                <Text style={styles.evidenceQuote}>A photograph has been entered into evidence. The court has looked at it.</Text>
              ) : null}
            </Animated.View>
          ) : null}

          <View style={styles.pleaBox}>
            <View style={styles.pleaHead}>
              <Face id={accused.face as never} size={44} mood="smug" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Label color={colors.crimson}>THE PLEA</Label>
                <Text style={styles.pleaName}>{accused.name}</Text>
              </View>
            </View>
            <Text style={styles.pleaText}>
              {typedPlea || 'The accused is composing a response…'}
              {!c.verdict && typedPlea.length < (c.plea?.length ?? 1) ? <Text style={styles.caret}>▌</Text> : null}
            </Text>
          </View>

          <View style={styles.juryHead}>
            <Label>THE JURY</Label>
            <Text style={styles.juryCount}>
              {showVotes.length} of 5 votes
            </Text>
          </View>

          {showVotes.map((v, i) => {
            const juror = friendById(v.jurorId);
            return (
              <Animated.View key={v.jurorId} entering={FadeInDown.springify()} style={styles.jurorRow}>
                <Face id={juror.face as never} size={44} mood={v.vote === 'guilty' ? 'angry' : v.vote === 'not_guilty' ? 'happy' : 'sleepy'} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <View style={styles.jurorTop}>
                    <Text style={styles.jurorName}>{juror.name.split(' ')[0]}</Text>
                    <Text
                      style={[
                        styles.jurorVote,
                        {
                          color:
                            v.vote === 'guilty'
                              ? colors.crimson
                              : v.vote === 'not_guilty'
                                ? colors.mintDark
                                : colors.goldDark,
                        },
                      ]}
                    >
                      {v.vote === 'guilty' ? 'GUILTY' : v.vote === 'not_guilty' ? 'NOT GUILTY' : 'MAYBE'}
                    </Text>
                  </View>
                  <Text style={styles.jurorComment}>“{v.comment}”</Text>
                </View>
              </Animated.View>
            );
          })}

          {!c.verdict ? (
            <View style={{ marginTop: 22, height: 80 }}>
              {canVerdict ? (
                <TapTarget id="open-verdict">
                  <Btn size="lg" variant="danger" onPress={() => void openVerdict()}>
                    THE VERDICT
                  </Btn>
                </TapTarget>
              ) : (
                <Text style={styles.waiting}>
                  {showVotes.length === 0
                    ? 'The accused is still talking. It is a lot.'
                    : `Waiting for ${Math.max(0, 3 - showVotes.length)} more brave souls…`}
                </Text>
              )}
            </View>
          ) : (
            <Animated.View entering={FadeInUp.delay(200)} style={{ marginTop: 12, alignItems: 'center' }}>
              <GavelBang trigger={gavel} size={92} />
              <VerdictStamp
                label={vc?.label ?? 'VERDICT'}
                sub={vc?.sub}
                show={verdictShown}
                tone={c.verdict === 'not_guilty' ? colors.mintDark : c.verdict === 'mistrial' ? colors.violet : colors.crimson}
              />
              <Text style={styles.afterVerdict}>
                {c.verdict === 'not_guilty'
                  ? 'The plaintiff is writing a strongly worded text. The court permits this.'
                  : 'The sentence has been drafted by the court and one (1) pigeon.'}
              </Text>
              <TapTarget id="see-sentence" style={{ alignSelf: 'stretch', marginTop: 18 }}>
                <Btn size="lg" variant="gold" onPress={goSentence}>
                  SEE THE SENTENCE
                </Btn>
              </TapTarget>
            </Animated.View>
          )}

          <View style={{ height: 30 }} />
        </Screen>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.drumOverlay, drumStyle]}
      >
        <View style={styles.drumInner}>
          <WigHead size={80} />
          <Text style={styles.drumText}>ORDER</Text>
          <Text style={styles.drumSub}>the court is deciding</Text>
        </View>
      </Animated.View>

      <Confetti show={confetti} count={40} seed={3} />
      <VerdictTakeover
        show={!!takeover}
        label={takeover?.label ?? ''}
        sub={takeover?.sub ?? ''}
        tone={takeover?.tone ?? colors.crimson}
        onDone={() => setTakeover(null)}
      />
    </View>
  );
}

function buildJury(caseId: string, accusedId: string, plaintiffId: string, seed: number): JurorVote[] {
  const pool = friends.filter((f) => f.id !== accusedId && f.id !== (plaintiffId === 'you' ? 'x' : plaintiffId));
  const picked = [pool[seed % pool.length], pool[(seed + 3) % pool.length], pool[(seed + 6) % pool.length], pool[(seed + 1) % pool.length], pool[(seed + 4) % pool.length]];
  const seen = new Set<string>();
  const out: JurorVote[] = [];
  for (const f of picked) {
    if (seen.has(f.id)) continue;
    seen.add(f.id);
    const roll = (seed + f.id.length * 7) % 10;
    const vote: Vote = roll < 5 ? 'guilty' : roll < 8 ? 'not_guilty' : 'abstain';
    const pack = juryComments[f.voice] ?? juryComments.bites;
    const lines = vote === 'guilty' ? pack.guilty : vote === 'not_guilty' ? pack.innocent : pack.abstain;
    out.push({
      jurorId: f.id,
      vote,
      comment: lines[(seed + out.length) % lines.length],
      at: Date.now(),
    });
    if (out.length >= 4) break;
  }
  return out;
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  back: {
    fontFamily: fonts.bodyMed,
    fontSize: 14,
    color: colors.inkSoft,
  },
  versus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 8,
    marginBottom: 12,
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    paddingVertical: 14,
    ...shadow.card,
  },
  party: { alignItems: 'center', width: 120 },
  partyName: {
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    color: colors.ink,
    marginTop: 6,
  },
  partyRole: {
    fontFamily: fonts.body,
    fontSize: 10.5,
    color: colors.goldDark,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 1,
  },
  vs: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.goldDark,
  },
  chargeTitle: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.ink,
    lineHeight: 30,
    letterSpacing: -0.6,
  },
  chargeText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: colors.inkSoft,
    marginTop: 8,
    lineHeight: 19,
  },
  evidenceBox: {
    marginTop: 14,
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    padding: 12,
    gap: 8,
  },
  evidenceQuote: {
    fontFamily: fonts.title,
    fontSize: 15,
    color: colors.ink,
    fontStyle: 'italic',
    lineHeight: 21,
  },
  pleaBox: {
    marginTop: 16,
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.crimson,
    padding: 14,
    ...shadow.card,
  },
  pleaHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pleaName: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.ink,
  },
  pleaText: {
    marginTop: 10,
    fontFamily: fonts.title,
    fontSize: 15.5,
    color: colors.ink,
    lineHeight: 22,
  },
  caret: {
    color: colors.crimson,
  },
  juryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 8,
  },
  juryCount: {
    fontFamily: fonts.bodyMed,
    fontSize: 12,
    color: colors.goldDark,
    letterSpacing: 0.6,
  },
  jurorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.parchmentDeep,
    padding: 11,
    marginBottom: 8,
  },
  jurorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  jurorName: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.ink,
  },
  jurorVote: {
    fontFamily: fonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.1,
  },
  jurorComment: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.inkSoft,
    marginTop: 3,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  waiting: {
    fontFamily: fonts.bodyMed,
    fontSize: 13.5,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 19,
  },
  afterVerdict: {
    marginTop: 14,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  drumOverlay: {
    backgroundColor: 'rgba(26,15,10,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drumInner: {
    alignItems: 'center',
  },
  drumText: {
    fontFamily: fonts.display,
    fontSize: 48,
    color: colors.cream,
    letterSpacing: 8,
    marginTop: 8,
  },
  drumSub: {
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.goldSoft,
    letterSpacing: 2,
    marginTop: 4,
    textTransform: 'uppercase',
  },
});
