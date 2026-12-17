import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FriendAvatar } from '../../components/FriendAvatar';
import { Stamp } from '../../components/Stamp';
import { FRIENDS, getFriend, USER_ID } from '../../data/friends';
import { triggerHaptic } from '../../services/haptics';
import { playSound, unlockAudio } from '../../services/sound';
import { useCourt } from '../../store/CourtContext';
import { Colors, Fonts, Radii, Shadows } from '../../theme/tokens';

const CRIME_BARS = [
  { key: 'food', label: 'Snack / Food Crimes', cats: ['fries', 'slice'], color: Colors.crimson },
  { key: 'time', label: 'Fake "OMW" & Time', cats: ['omw'], color: Colors.orange },
  { key: 'tech', label: 'Chargers & Tech', cats: ['charger'], color: Colors.teal },
  { key: 'social', label: 'Texting, Aux & Spoilers', cats: ['read', 'aux', 'spoiler', 'split'], color: Colors.plum },
];

export default function RecordsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getRapSheet } = useCourt();
  const [selectedId, setSelectedId] = useState<string>('marco');

  const friend = getFriend(selectedId);
  const rap = getRapSheet(selectedId);

  // Compute fun group superlatives for the "Hall of Petty Fame"
  const superlatives = useMemo(() => {
    const all = FRIENDS.map((f) => ({ friend: f, stats: getRapSheet(f.id) }));
    const mostConvicted = [...all].sort((a, b) => b.stats.convictions - a.stats.convictions)[0];
    const topProsecutor = [...all].sort(
      (a, b) => b.stats.casesWonAsPlaintiff - a.stats.casesWonAsPlaintiff
    )[0];
    const appealGambler = [...all].sort(
      (a, b) => b.stats.appealsBackfired - a.stats.appealsBackfired
    )[0];
    const saint = [...all].sort(
      (a, b) => a.stats.convictions - b.stats.convictions || b.stats.acquittals - a.stats.acquittals
    )[0];

    return [
      {
        title: 'GROUP MAIN CHARACTER',
        winner: mostConvicted.friend,
        note: `${mostConvicted.stats.convictions} convictions & zero remorse`,
      },
      {
        title: 'TOP PROSECUTOR',
        winner: topProsecutor.friend,
        note: `${topProsecutor.stats.casesWonAsPlaintiff} guilty verdicts won`,
      },
      {
        title: 'RISKIEST APPELLANT',
        winner: appealGambler.friend,
        note: `${appealGambler.stats.appealsBackfired}× appeal backfire legend`,
      },
      {
        title: 'PILLAR OF INTEGRITY',
        winner: saint.friend,
        note: `${saint.stats.convictions} convictions — almost angelic`,
      },
    ];
  }, [getRapSheet]);

  return (
    <View style={[styles.screen, { paddingTop: Math.max(12, insets.top) }]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>PERMANENT COURT ARCHIVES</Text>
        <Text style={styles.title}>Rap Sheets & Grudges</Text>
        <Text style={styles.sub}>
          Flip open anyone’s manila folder. Pass the phone around.
        </Text>
      </View>

      {/* Friend Dossier Selector Strip */}
      <View style={styles.stripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {FRIENDS.map((f) => {
            const active = f.id === selectedId;
            const st = getRapSheet(f.id);
            return (
              <Pressable
                key={f.id}
                testID={`record-friend-${f.id}`}
                onPress={() => {
                  unlockAudio();
                  playSound('paper');
                  triggerHaptic('selection');
                  setSelectedId(f.id);
                }}
                style={[styles.folderTab, active && styles.folderTabActive]}
              >
                <FriendAvatar friendId={f.id} size={36} expression={active ? 'smug' : 'neutral'} />
                <View>
                  <Text style={[styles.folderName, active && styles.folderNameActive]}>
                    {f.name}
                  </Text>
                  <Text style={styles.folderSub}>
                    {st.convictions}G • {st.casesWonAsPlaintiff}W
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Manila Criminal Dossier Card */}
        <View style={styles.dossier}>
          <View style={styles.dossierTop}>
            <FriendAvatar
              friendId={friend.id}
              size={82}
              expression={rap.convictions >= 2 ? 'guilty' : 'smug'}
              mugshot
              borderColor={Colors.ink}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.fileCode}>
                DOSSIER № {friend.id.toUpperCase()}-2026
              </Text>
              <Text style={styles.dossierName}>{friend.name}</Text>
              <View style={styles.archetypePill}>
                <Text style={styles.archetypeText}>{rap.dynamicArchetype}</Text>
              </View>
              <Text style={styles.catchphrase}>“{friend.catchphrase}”</Text>
            </View>
          </View>

          {/* Official Embossed Ledger Stats */}
          <View style={styles.statsGrid}>
            <View style={styles.statCell}>
              <Text style={[styles.statNum, { color: Colors.crimson }]}>{rap.convictions}</Text>
              <Text style={styles.statLbl}>GUILTY</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[styles.statNum, { color: Colors.teal }]}>{rap.sentencesServed}</Text>
              <Text style={styles.statLbl}>SERVED</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statNum}>{rap.casesWonAsPlaintiff}</Text>
              <Text style={styles.statLbl}>WINS</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[styles.statNum, { color: Colors.orange }]}>{rap.appealsBackfired}</Text>
              <Text style={styles.statLbl}>BACKFIRES</Text>
            </View>
          </View>

          {/* What Their Record Says About Them */}
          <View style={styles.noteBox}>
            <Text style={styles.noteKicker}>PROBATION OFFICER’S ASSESSMENT</Text>
            <Text style={styles.noteBody}>{friend.probationNote}</Text>
          </View>

          {/* Petty Crime Profile Bars */}
          <View style={styles.barsSection}>
            <Text style={styles.sectionMini}>PETTY CRIME PROFILE</Text>
            {CRIME_BARS.map((bar) => {
              const count = bar.cats.reduce(
                (acc, c) => acc + (rap.categoryCounts[c] ?? 0),
                0
              );
              const pct = Math.min(100, Math.max(8, count * 34));
              return (
                <View key={bar.key} style={styles.barRow}>
                  <View style={styles.barHeader}>
                    <Text style={styles.barLabel}>{bar.label}</Text>
                    <Text style={styles.barCount}>{count}</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${pct}%`, backgroundColor: count > 0 ? bar.color : Colors.parchmentDeep },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>

          {/* GRUDGE LEDGER */}
          <View style={styles.grudgesSection}>
            <Text style={styles.sectionMini}>GRUDGES & ALIBIS</Text>
            {rap.topGrudges.length === 0 ? (
              <Text style={styles.noGrudge}>Zero recorded beefs — suspiciously peaceful.</Text>
            ) : (
              rap.topGrudges.slice(0, 4).map((g) => {
                const otherId = g.personA === friend.id ? g.personB : g.personA;
                const other = getFriend(otherId);
                const myScore = g.personA === friend.id ? g.scoreA : g.scoreB;
                const theirScore = g.personA === friend.id ? g.scoreB : g.scoreA;
                const isAlly = g.heat <= 0;

                return (
                  <Pressable
                    key={g.pairKey}
                    onPress={() => {
                      playSound('tap');
                      setSelectedId(otherId);
                    }}
                    style={[styles.grudgeCard, isAlly && styles.allyCard]}
                  >
                    <FriendAvatar
                      friendId={other.id}
                      size={40}
                      expression={isAlly ? 'laughing' : 'judge'}
                    />
                    <View style={{ flex: 1 }}>
                      <View style={styles.grudgeTop}>
                        <Text style={styles.grudgeOther}>
                          {friend.id === USER_ID ? `You ↔ ${other.name}` : `${friend.name} ↔ ${other.name}`}
                        </Text>
                        <Text style={[styles.grudgeScore, isAlly && { color: Colors.teal }]}>
                          {isAlly ? 'ALLY' : `HEAT ${g.heat}/10`}
                        </Text>
                      </View>
                      <Text style={styles.grudgeTitle}>
                        {g.title} ({myScore}–{theirScore})
                      </Text>
                      <Text style={styles.grudgeReason} numberOfLines={1}>
                        {g.lastReason}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>

          {/* Complete Case History */}
          <View style={styles.historySection}>
            <Text style={styles.sectionMini}>CASE HISTORY ({rap.history.length})</Text>
            {rap.history.length === 0 ? (
              <Text style={styles.noGrudge}>Clean slate! File a case to start their rap sheet.</Text>
            ) : (
              rap.history.map((c) => {
                const role = c.defendantId === friend.id ? 'DEFENDANT' : 'PLAINTIFF';
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      playSound('paper');
                      router.push(`/case/${c.id}`);
                    }}
                    style={styles.histRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.histMeta}>
                        {c.caseNumber} • AS {role}
                      </Text>
                      <Text style={styles.histTitle} numberOfLines={1}>
                        {c.title}
                      </Text>
                    </View>
                    <Stamp
                      label={
                        c.status === 'SERVED'
                          ? 'SERVED ✓'
                          : c.status === 'VERDICT_READY'
                            ? 'VERDICT IN!'
                            : c.status === 'PROOF_SUBMITTED'
                              ? 'PROOF IN!'
                              : c.verdict === 'NOT_GUILTY'
                                ? 'NOT GUILTY'
                                : c.verdict ?? c.status
                      }
                      variant={
                        c.status === 'SERVED' || c.verdict === 'NOT_GUILTY'
                          ? 'teal'
                          : c.status === 'TRUCE'
                            ? 'ink'
                            : 'crimson'
                      }
                      size="sm"
                      rotate={-3}
                    />
                  </Pressable>
                );
              })
            )}
          </View>
        </View>

        {/* GROUP HALL OF PETTY FAME */}
        <View style={styles.hallCard}>
          <Text style={styles.hallKicker}>THE TABLE’S FAVORITE SCREEN</Text>
          <Text style={styles.hallTitle}>Group Hall of Petty Fame</Text>
          <View style={styles.hallGrid}>
            {superlatives.map((sup) => (
              <Pressable
                key={sup.title}
                onPress={() => {
                  playSound('tap');
                  setSelectedId(sup.winner.id);
                }}
                style={styles.hallTile}
              >
                <FriendAvatar friendId={sup.winner.id} size={46} expression="smug" />
                <Text style={styles.hallBadge}>{sup.title}</Text>
                <Text style={styles.hallWinner}>{sup.winner.name}</Text>
                <Text style={styles.hallNote}>{sup.note}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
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
    paddingBottom: 10,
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
  stripWrap: {
    backgroundColor: Colors.parchmentWarm,
    borderBottomWidth: 2,
    borderBottomColor: Colors.ink,
    paddingBottom: 10,
  },
  strip: {
    paddingHorizontal: 14,
    gap: 8,
  },
  folderTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.parchment,
    borderWidth: 1.8,
    borderColor: Colors.borderSoft,
    borderRadius: Radii.md,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  folderTabActive: {
    backgroundColor: Colors.paperWhite,
    borderColor: Colors.ink,
    ...Shadows.hardSm,
  },
  folderName: {
    fontFamily: Fonts.sansBold,
    fontSize: 13,
    color: Colors.inkSoft,
  },
  folderNameActive: {
    color: Colors.ink,
  },
  folderSub: {
    fontFamily: Fonts.mono,
    fontSize: 9.5,
    color: Colors.inkMuted,
  },
  scroll: {
    padding: 15,
    paddingBottom: 34,
    gap: 16,
  },
  dossier: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2.5,
    borderColor: Colors.ink,
    borderRadius: Radii.lg,
    padding: 15,
    gap: 14,
    ...Shadows.hard,
  },
  dossierTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  fileCode: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 1,
  },
  dossierName: {
    fontFamily: Fonts.displayBlack,
    fontSize: 24,
    color: Colors.ink,
  },
  archetypePill: {
    backgroundColor: Colors.highlighter,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  archetypeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.ink,
  },
  catchphrase: {
    fontFamily: Fonts.displayItalic,
    fontSize: 12.5,
    color: Colors.inkSoft,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    backgroundColor: Colors.parchment,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRightWidth: 1,
    borderRightColor: Colors.borderSoft,
  },
  statNum: {
    fontFamily: Fonts.displayBlack,
    fontSize: 22,
    color: Colors.ink,
  },
  statLbl: {
    fontFamily: Fonts.monoBold,
    fontSize: 8.5,
    color: Colors.inkMuted,
    marginTop: 1,
  },
  noteBox: {
    backgroundColor: Colors.parchment,
    borderLeftWidth: 4,
    borderLeftColor: Colors.brass,
    padding: 11,
    borderRadius: 6,
    gap: 4,
  },
  noteKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.brassDark,
    letterSpacing: 0.9,
  },
  noteBody: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 19,
    color: Colors.ink,
  },
  barsSection: {
    gap: 8,
  },
  sectionMini: {
    fontFamily: Fonts.monoBold,
    fontSize: 10.5,
    color: Colors.inkSoft,
    letterSpacing: 1,
  },
  barRow: {
    gap: 3,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barLabel: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: Colors.ink,
  },
  barCount: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.inkSoft,
  },
  barTrack: {
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.parchmentWarm,
    borderWidth: 1.2,
    borderColor: Colors.borderSoft,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  grudgesSection: {
    gap: 8,
  },
  noGrudge: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    color: Colors.inkMuted,
    fontStyle: 'italic',
  },
  grudgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.crimsonTint,
    borderWidth: 1.6,
    borderColor: Colors.crimson,
    borderRadius: Radii.md,
    padding: 10,
  },
  allyCard: {
    backgroundColor: Colors.tealTint,
    borderColor: Colors.teal,
  },
  grudgeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  grudgeOther: {
    fontFamily: Fonts.sansBold,
    fontSize: 13,
    color: Colors.ink,
  },
  grudgeScore: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
  },
  grudgeTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 14,
    color: Colors.ink,
  },
  grudgeReason: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    color: Colors.inkSoft,
  },
  historySection: {
    gap: 7,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.parchment,
    borderWidth: 1.4,
    borderColor: Colors.borderSoft,
    borderRadius: 10,
    padding: 10,
  },
  histMeta: {
    fontFamily: Fonts.mono,
    fontSize: 9.5,
    color: Colors.inkMuted,
  },
  histTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 13,
    color: Colors.ink,
    marginTop: 1,
  },
  hallCard: {
    backgroundColor: Colors.ink,
    borderWidth: 2.5,
    borderColor: Colors.brass,
    borderRadius: Radii.lg,
    padding: 15,
    gap: 10,
  },
  hallKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.brassLight,
    letterSpacing: 1.2,
  },
  hallTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 21,
    color: Colors.parchment,
  },
  hallGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  hallTile: {
    width: '48%',
    backgroundColor: Colors.studioSurface,
    borderWidth: 1.5,
    borderColor: Colors.studioBorder,
    borderRadius: Radii.md,
    padding: 11,
    alignItems: 'center',
    gap: 4,
  },
  hallBadge: {
    fontFamily: Fonts.monoBold,
    fontSize: 8.5,
    color: Colors.studioGold,
    textAlign: 'center',
    marginTop: 3,
  },
  hallWinner: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    color: Colors.studioCream,
  },
  hallNote: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    color: '#C7B8A8',
    textAlign: 'center',
  },
});
