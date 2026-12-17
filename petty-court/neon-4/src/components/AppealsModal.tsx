import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { APPEAL_GROUNDS } from '../data/crimes';
import { AppealRecord, CourtCase } from '../data/types';
import { triggerHaptic } from '../services/haptics';
import { playSound } from '../services/sound';
import { Colors, Fonts, Radii } from '../theme/tokens';
import { JudgeBiscuit } from './CourtSeal';
import { Stamp } from './Stamp';
import { TactileButton } from './TactileButton';

interface AppealsModalProps {
  visible: boolean;
  courtCase: CourtCase;
  onSubmitAppeal: (grounds: string) => CourtCase | undefined;
  onClose: () => void;
}

export const AppealsModal: React.FC<AppealsModalProps> = ({
  visible,
  courtCase,
  onSubmitAppeal,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState(APPEAL_GROUNDS[0].id);
  const [deliberating, setDeliberating] = useState(false);
  const [result, setResult] = useState<AppealRecord | null>(null);

  const chosen = APPEAL_GROUNDS.find((g) => g.id === selectedId) ?? APPEAL_GROUNDS[0];

  const handleFile = () => {
    setDeliberating(true);
    playSound('gavel_single');
    triggerHaptic('medium');

    setTimeout(() => {
      const updated = onSubmitAppeal(chosen.label);
      const appeal = updated?.appeal ?? null;
      setDeliberating(false);
      setResult(appeal);

      if (appeal?.outcome === 'BACKFIRED') {
        playSound('appeal_backfire', 0.95);
        triggerHaptic('error');
      } else if (appeal?.outcome === 'GRANTED') {
        playSound('verdict_not_guilty', 0.95);
        triggerHaptic('success');
      } else {
        playSound('sentence_served', 0.9);
        triggerHaptic('medium');
      }
    }, 1500);
  };

  const handleDismiss = () => {
    setResult(null);
    setDeliberating(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <JudgeBiscuit size={62} />
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>HIGH COURT OF PETTY APPEALS</Text>
              <Text style={styles.title}>Chief Justice Biscuit</Text>
              <Text style={styles.warning}>
                Warning: Appeals can overturn your sentence… or BACKFIRE & double it!
              </Text>
            </View>
          </View>

          {!deliberating && !result && (
            <>
              <Text style={styles.label}>CHOOSE YOUR DUBIOUS LEGAL GROUNDS</Text>
              <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ gap: 8 }}>
                {APPEAL_GROUNDS.map((g) => {
                  const active = g.id === selectedId;
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() => {
                        playSound('tap');
                        triggerHaptic('selection');
                        setSelectedId(g.id);
                      }}
                      style={[styles.groundCard, active && styles.groundActive]}
                    >
                      <Text style={styles.groundTitle}>“{g.label}”</Text>
                      <Text style={styles.groundSub}>{g.legalNote}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.btnRow}>
                <TactileButton
                  label="NEVERMIND"
                  variant="parchment"
                  size="md"
                  onPress={handleDismiss}
                  style={{ flex: 0.42 }}
                />
                <TactileButton
                  testID="appeal-submit-btn"
                  label="RISK IT & APPEAL!"
                  variant="crimson"
                  size="md"
                  sound="gavel_double"
                  haptic="heavy"
                  onPress={handleFile}
                  style={{ flex: 0.58 }}
                />
              </View>
            </>
          )}

          {deliberating && (
            <View style={styles.delibBox}>
              <ActivityIndicator size="large" color={Colors.crimson} />
              <Text style={styles.delibTitle}>Chief Justice Biscuit is squinting…</Text>
              <Text style={styles.delibSub}>
                Reviewing “{chosen.label}” against the Snack Constitution
              </Text>
            </View>
          )}

          {result && (
            <View style={styles.resultBox}>
              <View style={{ alignItems: 'center', marginBottom: 4 }}>
                <Stamp
                  label={
                    result.outcome === 'BACKFIRED'
                      ? 'APPEAL BACKFIRED!'
                      : result.outcome === 'GRANTED'
                        ? 'OVERTURNED!'
                        : 'REDUCED!'
                  }
                  variant={
                    result.outcome === 'BACKFIRED'
                      ? 'orange'
                      : result.outcome === 'GRANTED'
                        ? 'brass'
                        : 'teal'
                  }
                  size="lg"
                  rotate={result.outcome === 'BACKFIRED' ? -5 : 4}
                  animate
                />
              </View>

              <Text style={styles.quip}>{result.judgeQuip}</Text>

              {result.revisedSentence && (
                <View
                  style={[
                    styles.revisedBox,
                    result.outcome === 'BACKFIRED' && styles.revisedBackfire,
                  ]}
                >
                  <Text style={styles.revisedLabel}>
                    {result.outcome === 'BACKFIRED'
                      ? 'NEW UPGRADED SENTENCE'
                      : 'NEW REDUCED SENTENCE'}
                  </Text>
                  <Text style={styles.revisedBody}>{result.revisedSentence}</Text>
                </View>
              )}

              <TactileButton
                label={
                  result.outcome === 'BACKFIRED'
                    ? 'ACCEPT MY FATE 😭'
                    : 'BACK TO CASE'
                }
                variant="ink"
                sound="stamp"
                onPress={handleDismiss}
                style={{ marginTop: 8 }}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 15, 12, 0.74)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.parchment,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 3,
    borderColor: Colors.ink,
    padding: 18,
    paddingBottom: 28,
    gap: 12,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  kicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.crimson,
    letterSpacing: 1.1,
  },
  title: {
    fontFamily: Fonts.displayBlack,
    fontSize: 21,
    color: Colors.ink,
  },
  warning: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: Colors.orange,
    marginTop: 2,
  },
  label: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.inkMuted,
    letterSpacing: 1,
  },
  groundCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 1.8,
    borderColor: Colors.borderSoft,
    borderRadius: Radii.md,
    padding: 12,
  },
  groundActive: {
    borderColor: Colors.ink,
    backgroundColor: Colors.highlighterSoft,
  },
  groundTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 15,
    color: Colors.ink,
  },
  groundSub: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    color: Colors.inkSoft,
    marginTop: 3,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  delibBox: {
    paddingVertical: 38,
    alignItems: 'center',
    gap: 10,
  },
  delibTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    color: Colors.ink,
  },
  delibSub: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  resultBox: {
    backgroundColor: Colors.paperWhite,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.ink,
    padding: 15,
    gap: 10,
  },
  quip: {
    fontFamily: Fonts.displayItalic,
    fontSize: 15.5,
    lineHeight: 22,
    color: Colors.ink,
    textAlign: 'center',
  },
  revisedBox: {
    backgroundColor: Colors.tealTint,
    borderWidth: 1.5,
    borderColor: Colors.teal,
    borderRadius: Radii.sm,
    padding: 11,
  },
  revisedBackfire: {
    backgroundColor: Colors.orangeTint,
    borderColor: Colors.orange,
  },
  revisedLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.ink,
    marginBottom: 3,
  },
  revisedBody: {
    fontFamily: Fonts.sansBold,
    fontSize: 14,
    color: Colors.ink,
  },
});
