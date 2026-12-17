import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppealsModal } from '../../components/AppealsModal';
import { ExhibitCard } from '../../components/ExhibitCard';
import { FriendAvatar } from '../../components/FriendAvatar';
import { Stamp } from '../../components/Stamp';
import { TactileButton } from '../../components/TactileButton';
import { getFriend, USER_ID } from '../../data/friends';
import { CourtCase } from '../../data/types';
import { triggerHaptic } from '../../services/haptics';
import { playSound, unlockAudio } from '../../services/sound';
import { useCourt } from '../../store/CourtContext';
import { Colors, Fonts, Radii, Shadows } from '../../theme/tokens';

export default function SentencesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    state,
    nudgeDefendant,
    deliverFriendProof,
    acceptProofOfService,
    fileAppeal,
  } = useCourt();

  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);
  const [appealTarget, setAppealTarget] = useState<CourtCase | null>(null);

  const activeSentences = state.cases.filter(
    (c) => c.status === 'SENTENCED' || c.status === 'PROOF_SUBMITTED'
  );
  const servedSentences = state.cases.filter(
    (c) => c.status === 'SERVED' || c.status === 'OVERTURNED'
  );

  const handleNudge = (c: CourtCase) => {
    if (busyCaseId) return;
    unlockAudio();
    setBusyCaseId(c.id);
    nudgeDefendant(c.id);
    setTimeout(() => {
      playSound('paper', 0.85);
      triggerHaptic('medium');
      deliverFriendProof(c.id);
      setBusyCaseId(null);
    }, 1500);
  };

  return (
    <View style={[styles.screen, { paddingTop: Math.max(12, insets.top) }]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>DEPARTMENT OF PETTY PROBATION</Text>
        <Text style={styles.title}>Serving Time</Text>
        <Text style={styles.sub}>
          Sentences stay open until proof is stamped. Risk an appeal at your own peril.
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <Text style={styles.sectionLabel}>
          OPEN SENTENCES ({activeSentences.length})
        </Text>

        {activeSentences.length === 0 ? (
          <View style={styles.emptyCard}>
            <Stamp label="ALL CLEAR ✓" variant="teal" size="md" rotate={-3} />
            <Text style={styles.emptyTitle}>Every debt has been paid!</Text>
            <Text style={styles.emptySub}>
              No outstanding fry tributes or apology poems. Peace reigns across the group chat (for now).
            </Text>
          </View>
        ) : (
          activeSentences.map((c) => {
            const def = getFriend(c.defendantId);
            const pla = getFriend(c.plaintiffId);
            const isUserDef = c.defendantId === USER_ID;
            const isProofIn = c.status === 'PROOF_SUBMITTED';
            const isBusy = busyCaseId === c.id;

            return (
              <View key={c.id} style={styles.card}>
                <Pressable
                  onPress={() => {
                    playSound('paper');
                    router.push(`/case/${c.id}`);
                  }}
                  style={styles.cardTop}
                >
                  <FriendAvatar
                    friendId={def.id}
                    size={50}
                    expression={isProofIn ? 'neutral' : 'guilty'}
                    borderColor={isProofIn ? Colors.teal : Colors.crimson}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.caseMeta}>
                      {c.caseNumber} • OWED TO {pla.name.toUpperCase()}
                    </Text>
                    <Text style={styles.defLine}>{def.name}</Text>
                    <Text style={styles.crimeMini} numberOfLines={1}>
                      {c.title}
                    </Text>
                  </View>
                  <Stamp
                    label={
                      isProofIn
                        ? 'PROOF IN'
                        : c.appeal?.outcome === 'BACKFIRED'
                          ? 'BACKFIRED'
                          : 'PENDING'
                    }
                    variant={
                      isProofIn
                        ? 'teal'
                        : c.appeal?.outcome === 'BACKFIRED'
                          ? 'orange'
                          : 'crimson'
                    }
                    size="sm"
                    rotate={-4}
                  />
                </Pressable>

                <View style={styles.sentenceBox}>
                  <Text style={styles.sentenceLabel}>COURT-ORDERED SENTENCE</Text>
                  <Text style={styles.sentenceText}>{c.sentence || c.requestedSentence}</Text>
                </View>

                {c.bailiffNudges.length > 0 && (
                  <Text style={styles.nudgePreview}>
                    🔔 {c.bailiffNudges[c.bailiffNudges.length - 1].text}
                  </Text>
                )}

                {isProofIn && c.proof ? (
                  <View style={styles.proofWrap}>
                    <Text style={styles.proofNote}>“{c.proof.note}”</Text>
                    {c.proof.exhibit && (
                      <ExhibitCard exhibit={c.proof.exhibit} label="PROOF DELIVERED" compact />
                    )}
                    <TactileButton
                      testID={`sentences-accept-${c.id}`}
                      label="ACCEPT & STAMP SERVED ✓"
                      variant="teal"
                      sound="sentence_served"
                      haptic="success"
                      onPress={() => acceptProofOfService(c.id)}
                    />
                  </View>
                ) : isUserDef ? (
                  <View style={styles.actionRow}>
                    <TactileButton
                      label="SERVE SENTENCE"
                      variant="teal"
                      size="sm"
                      onPress={() => router.push(`/case/${c.id}`)}
                      style={{ flex: 1 }}
                    />
                    {!c.appeal && (
                      <TactileButton
                        label="APPEAL (RISKY)"
                        variant="parchment"
                        size="sm"
                        sound="gavel_single"
                        onPress={() => setAppealTarget(c)}
                        style={{ flex: 1 }}
                      />
                    )}
                  </View>
                ) : (
                  <View style={styles.actionRow}>
                    <TactileButton
                      testID={`sentences-nudge-${c.id}`}
                      label={isBusy ? 'BAILIFF ON IT...' : 'NUDGE VIA BAILIFF'}
                      variant="crimson"
                      size="sm"
                      sound="gavel_double"
                      haptic="medium"
                      disabled={Boolean(busyCaseId)}
                      onPress={() => handleNudge(c)}
                      style={{ flex: 1 }}
                    />
                    {!c.appeal && (
                      <TactileButton
                        label="WATCH APPEAL"
                        variant="parchment"
                        size="sm"
                        onPress={() => setAppealTarget(c)}
                      />
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}

        {/* Fulfilled Sentences Archive */}
        {servedSentences.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { marginTop: 8 }]}>
              JUSTICE SERVED ({servedSentences.length})
            </Text>
            {servedSentences.map((c) => {
              const def = getFriend(c.defendantId);
              const pla = getFriend(c.plaintiffId);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    playSound('paper');
                    router.push(`/case/${c.id}`);
                  }}
                  style={styles.servedCard}
                >
                  <View style={styles.servedTop}>
                    <Text style={styles.servedTitle}>
                      {def.name} → {pla.name}
                    </Text>
                    <Stamp
                      label={c.status === 'OVERTURNED' ? 'OVERTURNED' : 'SERVED ✓'}
                      variant={c.status === 'OVERTURNED' ? 'brass' : 'teal'}
                      size="sm"
                      rotate={3}
                    />
                  </View>
                  <Text style={styles.servedBody}>
                    {c.sentence || c.requestedSentence}
                  </Text>
                  {c.proof?.note && (
                    <Text style={styles.servedProof}>Proof: “{c.proof.note}”</Text>
                  )}
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>

      {appealTarget && (
        <AppealsModal
          visible={Boolean(appealTarget)}
          courtCase={appealTarget}
          onSubmitAppeal={(grounds) => fileAppeal(appealTarget.id, grounds)}
          onClose={() => setAppealTarget(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.parchment,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: Colors.ink,
    backgroundColor: Colors.parchmentWarm,
  },
  kicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 1.1,
  },
  title: {
    fontFamily: Fonts.displayBlack,
    fontSize: 25,
    color: Colors.ink,
  },
  sub: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    color: Colors.inkSoft,
    marginTop: 2,
  },
  scroll: {
    padding: 15,
    paddingBottom: 32,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.inkSoft,
    letterSpacing: 1,
  },
  emptyCard: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    color: Colors.ink,
  },
  emptySub: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  card: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2.2,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 10,
    ...Shadows.hardSm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  caseMeta: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.inkMuted,
  },
  defLine: {
    fontFamily: Fonts.displayBlack,
    fontSize: 18,
    color: Colors.ink,
  },
  crimeMini: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    color: Colors.inkSoft,
  },
  sentenceBox: {
    backgroundColor: Colors.highlighterSoft,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 10,
    gap: 3,
  },
  sentenceLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.crimson,
  },
  sentenceText: {
    fontFamily: Fonts.sansBold,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.ink,
  },
  nudgePreview: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: Colors.inkSoft,
    backgroundColor: Colors.parchment,
    padding: 8,
    borderRadius: 8,
  },
  proofWrap: {
    gap: 9,
  },
  proofNote: {
    fontFamily: Fonts.displayItalic,
    fontSize: 14.5,
    color: Colors.tealDark,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  servedCard: {
    backgroundColor: Colors.parchmentWarm,
    borderWidth: 1.6,
    borderColor: Colors.borderSoft,
    borderRadius: Radii.md,
    padding: 12,
    gap: 5,
  },
  servedTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  servedTitle: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.ink,
  },
  servedBody: {
    fontFamily: Fonts.sansMedium,
    fontSize: 13.5,
    color: Colors.ink,
  },
  servedProof: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    color: Colors.inkSoft,
    fontStyle: 'italic',
  },
});
