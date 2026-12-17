import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Face } from '../../components/Face';
import { JudgeSeal, PigeonBadge } from '../../components/Gavel';
import { TapTarget } from '../../components/TapTarget';
import { Btn, Label, Screen } from '../../components/ui';
import { appealOutcomes, verdictCopy } from '../../lib/content';
import { playSound } from '../../lib/audio';
import * as Haptics from '../../lib/haptics';
import { useCase, useStore } from '../../lib/store';
import { onTrigger } from '../../lib/triggers';
import { colors, fonts, radius, shadow } from '../../lib/theme';
import { friendById, pigeon } from '../../lib/world';
import { ShareCard, shareDataFromCase, ShareButtons } from '../../components/ShareCard';

export default function SentenceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useCase(id);
  const { dispatch, state } = useStore();
  const [appealMsg, setAppealMsg] = useState<string | null>(null);
  const [justAppealed, setJustAppealed] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const scrollRef = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);

  useEffect(() => {
    const off = onTrigger('show-share', () => {
      setShowShare(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 450);
    });
    return off;
  }, []);

  useEffect(() => {
    if (showShare) {
      const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350);
      return () => clearTimeout(t);
    }
  }, [showShare]);

  if (!c) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.body, color: colors.inkSoft }}>No sentence here. A rare mercy.</Text>
      </View>
    );
  }

  const accused = friendById(c.accusedId);
  const isGuilty = c.verdict === 'guilty' || c.verdict === 'guilty_with_excuses';
  const servingsTotal = 2 + (c.appealCount > 0 && (appealMsg ?? '').toLowerCase().includes('doubled') ? 1 : 0);

  const tick = () => {
    Haptics.tapMedium();
    void playSound('pop', { volume: 0.5 });
    dispatch({ type: 'tick_serving', caseId: c.id });
    const done = c.servingsDone + 1 >= servingsTotal;
    if (done) {
      setTimeout(() => {
        void playSound('chime', { volume: 0.7 });
        Haptics.notifySuccess();
        dispatch({ type: 'finish_serving', caseId: c.id });
      }, 350);
    }
  };

  const doPardon = () => {
    Haptics.notifyWarning();
    void playSound('chime', { volume: 0.6 });
    dispatch({ type: 'pardon', caseId: c.id });
    setAppealMsg('Dismissed with kindness. The gavel is disappointed. The gavel will recover.');
  };

  const doAppeal = () => {
    Haptics.tapHeavy();
    void playSound('gavel', { volume: 0.55 });
    const pick = appealOutcomes[(c.createdAt + c.appealCount * 3) % appealOutcomes.length];
    dispatch({ type: 'appeal', caseId: c.id, result: pick.kind });
    setAppealMsg(pick.text);
    setJustAppealed(true);
    if (pick.kind === 'worse') {
      setTimeout(() => void playSound('wahwah', { volume: 0.7 }), 500);
      Haptics.notifyError();
    } else if (pick.kind === 'mercy') {
      setTimeout(() => void playSound('chime', { volume: 0.7 }), 400);
      Haptics.notifySuccess();
    }
  };

  const shareData = shareDataFromCase(c, state.playerName);
  const progress = Math.min(1, c.servingsDone / servingsTotal);

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <Screen style={{ paddingHorizontal: 18, paddingTop: 16 }} scrollRef={scrollRef}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.push('/')} hitSlop={12}>
            <Text style={styles.back}>← docket</Text>
          </Pressable>
          <Label>THE SENTENCE</Label>
          <Pressable onPress={() => setShowShare((s) => !s)} hitSlop={12}>
            <Text style={styles.shareLink}>{showShare ? 'close' : 'share'}</Text>
          </Pressable>
        </View>

        <View style={styles.faceRow}>
          <Face id={accused.face as never} size={64} mood={isGuilty ? 'sad' : 'happy'} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.name}>{accused.name}</Text>
            <Text style={styles.status}>
              {c.phase === 'served'
                ? 'Sentence served. Free to go.'
                : c.phase === 'dismissed'
                  ? 'Case dismissed with kindness.'
                  : isGuilty
                    ? 'Found guilty. Doing the time.'
                    : 'Found not guilty. Bragging rights.'}
            </Text>
          </View>
          <PigeonBadge size={52} />
        </View>

        {c.verdict ? (
          <View style={styles.verdictStrip}>
            <Text style={[styles.verdictBig, { color: isGuilty ? colors.crimson : colors.mintDark }]}>
              {verdictCopy[c.verdict].label}
            </Text>
            <Text style={styles.verdictSub}>{verdictCopy[c.verdict].sub}</Text>
          </View>
        ) : null}

        <View style={styles.sentenceCard}>
          <Label color={colors.crimson}>COURT-ORDERED NONSENSE</Label>
          <Text style={styles.sentenceText}>{c.sentenceText}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
          <Text style={styles.progressLabel}>
            {c.servingsDone} of {servingsTotal} servings complete
          </Text>
        </View>

        {c.notes.length > 0 ? (
          <View style={styles.checkinBox}>
            <Label>PROGRESS REPORTS FROM {accused.name.split(' ')[0].toUpperCase()}</Label>
            {c.notes.slice(-3).map((n, i) => (
              <Animated.View key={`${i}-${n.slice(0, 12)}`} entering={FadeInDown.delay(i * 60)} style={styles.checkinRow}>
                <Text style={styles.checkinText}>“{n}”</Text>
              </Animated.View>
            ))}
          </View>
        ) : null}

        {c.phase === 'served' || c.phase === 'dismissed' ? (
          <Animated.View entering={FadeInUp} style={styles.doneBox}>
            <JudgeSeal size={64} />
            <Text style={styles.doneTitle}>
              {c.phase === 'served' ? 'Served. The court is satisfied.' : 'Pardoned.'}
            </Text>
            <Text style={styles.doneBody}>
              {c.phase === 'served'
                ? 'The record will reflect that justice was served, with a side of embarrassment.'
                : c.pardon}
            </Text>
          </Animated.View>
        ) : (
          <View style={styles.actions}>
            <TapTarget id="serve-tick">
              <Btn
                size="lg"
                variant="primary"
                onPress={tick}
              >
                {c.phase === 'serving' ? 'LOG ANOTHER SERVING' : 'I AM SERVING THIS'}
              </Btn>
            </TapTarget>
            <View style={styles.row}>
              <Btn variant="ghost" onPress={doAppeal} style={{ flex: 1 }}>
                APPEAL
              </Btn>
              <Btn variant="quiet" onPress={doPardon} style={{ flex: 1 }}>
                PARDON THEM
              </Btn>
            </View>
            <Text style={styles.appealWarn}>
              Appeals can backfire. The appeal court is feeling catty today.
            </Text>
          </View>
        )}

        {appealMsg ? (
          <Animated.View entering={FadeInDown} style={[styles.appealMsg, justAppealed && styles.appealMsgHot]}>
            <Text style={styles.appealMsgText}>{appealMsg}</Text>
          </Animated.View>
        ) : null}

        <View style={styles.shareArea}>
          <TapTarget id="make-poster">
            <Btn variant="gold" onPress={() => setShowShare(true)}>
              MAKE THE POSTER
            </Btn>
          </TapTarget>
          {showShare ? (
            <Animated.View entering={FadeInUp.springify()} style={{ marginTop: 14, alignItems: 'center' }}>
              <ShareCard data={shareData} size={Math.min(320, W - 60)} />
              <View style={{ height: 12 }} />
              <ShareButtons data={shareData} />
            </Animated.View>
          ) : null}
        </View>

        <View style={styles.pigeonFoot}>
          <Text style={styles.pigeonFootText}>
            {pigeon.name} the court pigeon has {c.phase === 'served' ? 'filed the paperwork' : 'been notified'}.
          </Text>
        </View>
      </Screen>
    </View>
  );
}

const W = Dimensions.get('window').width;

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  back: {
    fontFamily: fonts.bodyMed,
    fontSize: 14,
    color: colors.inkSoft,
    width: 70,
  },
  shareLink: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.crimson,
    width: 70,
    textAlign: 'right',
  },
  faceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  status: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 3,
  },
  verdictStrip: {
    marginTop: 16,
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    padding: 14,
    alignItems: 'center',
  },
  verdictBig: {
    fontFamily: fonts.display,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  verdictSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.inkSoft,
    marginTop: 4,
    textAlign: 'center',
  },
  sentenceCard: {
    marginTop: 14,
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.crimson,
    padding: 16,
    ...shadow.card,
  },
  sentenceText: {
    fontFamily: fonts.title,
    fontSize: 17,
    color: colors.ink,
    lineHeight: 24,
    marginTop: 8,
  },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.parchmentDark,
    marginTop: 14,
    overflow: 'hidden',
  },
  progressFill: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.crimson,
  },
  progressLabel: {
    fontFamily: fonts.bodyMed,
    fontSize: 11.5,
    color: colors.goldDark,
    letterSpacing: 0.8,
    marginTop: 7,
    textTransform: 'uppercase',
  },
  checkinBox: {
    marginTop: 16,
    gap: 8,
  },
  checkinRow: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.gold,
    padding: 12,
    borderWidth: 1.5,
    borderColor: colors.parchmentDeep,
  },
  checkinText: {
    fontFamily: fonts.title,
    fontSize: 13.5,
    color: colors.ink,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  actions: {
    marginTop: 18,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  appealWarn: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 4,
  },
  appealMsg: {
    marginTop: 14,
    backgroundColor: colors.parchmentDark,
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
  },
  appealMsgHot: {
    borderColor: colors.crimson,
    backgroundColor: '#F8E2DF',
  },
  appealMsgText: {
    fontFamily: fonts.bodyMed,
    fontSize: 13.5,
    color: colors.ink,
    lineHeight: 19,
  },
  doneBox: {
    marginTop: 18,
    alignItems: 'center',
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.gold,
    padding: 18,
  },
  doneTitle: {
    fontFamily: fonts.displayMed,
    fontSize: 19,
    color: colors.ink,
    marginTop: 10,
    textAlign: 'center',
  },
  doneBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 19,
  },
  shareArea: {
    marginTop: 20,
    marginBottom: 12,
  },
  pigeonFoot: {
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 4,
  },
  pigeonFootText: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: colors.inkSoft,
    textAlign: 'center',
  },
});
