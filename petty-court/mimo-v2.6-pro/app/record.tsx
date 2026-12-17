import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Face } from '../components/Face';
import { BigNumber } from '../components/VerdictStamp';
import { Btn, Label, Pill, Screen, Title } from '../components/ui';
import { categoryMeta, verdictCopy } from '../lib/content';
import { useStore } from '../lib/store';
import { colors, fonts, radius } from '../lib/theme';
import { friends, PLAYER_ID } from '../lib/world';

export default function Record() {
  const router = useRouter();
  const { state } = useStore();

  const stats = useMemo(() => {
    const cases = state.cases;
    const wins = cases.filter((c) => c.plaintiffId === PLAYER_ID && (c.verdict === 'guilty' || c.verdict === 'guilty_with_excuses')).length;
    const losses = cases.filter((c) => c.plaintiffId === PLAYER_ID && c.verdict === 'not_guilty').length;
    const against = cases.filter((c) => c.accusedId === PLAYER_ID).length;
    const guiltyAgainst = cases.filter((c) => c.accusedId === PLAYER_ID && (c.verdict === 'guilty' || c.verdict === 'guilty_with_excuses')).length;
    return { wins, losses, against, guiltyAgainst, total: cases.length };
  }, [state.cases]);

  const profile = useMemo(() => {
    const wins = stats.wins;
    const against = stats.against;
    if (state.cases.length === 0) {
      return 'The court has no file on you yet. This is the only time you will ever be innocent.';
    }
    if (wins > against) return 'A professional victim. The court is impressed by your documentation.';
    if (against > wins * 2) return 'A frequent flyer of Room 4B. The court knows your name and your excuses.';
    if (stats.losses > stats.wins) return 'Your cases are heartfelt and often thrown out. We believe you. The jury does not.';
    return 'A balanced record of harm and being harmed. The court finds this suspicious.';
  }, [stats, state.cases.length]);

  const topCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    state.cases.forEach((c) => {
      counts[c.category] = (counts[c.category] ?? 0) + 1;
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return entries[0]?.[0] as keyof typeof categoryMeta | undefined;
  }, [state.cases]);

  const grudgeLeaders = useMemo(() => {
    return [...friends].sort((a, b) => {
      const ga = state.grudges[a.id] ?? Math.abs(a.allegiance);
      const gb = state.grudges[b.id] ?? Math.abs(b.allegiance);
      return gb - ga;
    });
  }, [state.grudges]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.wood }}>
      <Screen bg={colors.wood} style={{ paddingHorizontal: 18, paddingTop: 16 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.push('/')} hitSlop={12}>
            <Text style={styles.back}>← court</Text>
          </Pressable>
          <Text style={styles.topTitle}>THE RECORD</Text>
          <View style={{ width: 60 }} />
        </View>

        <Animated.View entering={FadeInDown.springify()} style={styles.hero}>
          <Face id="you" size={92} mood="happy" />
          <Text style={styles.heroName}>{state.playerName}</Text>
          <Text style={styles.heroRole}>Petty litigant · Room 4B</Text>
          <View style={styles.statRow}>
            <BigNumber value={String(stats.wins)} label="cases won" />
            <BigNumber value={String(stats.losses)} label="cases lost" />
            <BigNumber value={String(stats.guiltyAgainst)} label="times guilty" />
            <BigNumber value={String(state.served)} label="sentences served" />
          </View>
        </Animated.View>

        <View style={styles.quoteCard}>
          <Label color={colors.goldSoft}>THE COURT’S NOTE ON YOUR CHARACTER</Label>
          <Text style={styles.quote}>“{profile}”</Text>
          <Text style={styles.quoteBy}>— Judge Biscuit, from the bench</Text>
        </View>

        {topCategory ? (
          <View style={styles.tagCard}>
            <Label color={colors.goldSoft}>YOUR SPECIALTY</Label>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
              <Text style={styles.tagEmoji}>{categoryMeta[topCategory].icon}</Text>
              <Text style={styles.tagText}>
                {categoryMeta[topCategory].label} crimes — {categoryMeta[topCategory].blurb}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Title color={colors.cream}>Crimes & grudges</Title>
          <Text style={styles.sectionSub}>
            The court remembers. These people remember harder.
          </Text>
        </View>

        {grudgeLeaders.map((f, i) => {
          const level = Math.abs(f.allegiance);
          return (
            <Animated.View key={f.id} entering={FadeInDown.delay(i * 45)} style={styles.personRow}>
              <Face id={f.face} size={52} mood={level > 2 ? 'angry' : level > 0 ? 'smug' : 'neutral'} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.personName}>{f.name}</Text>
                  {f.nickname ? <Pill tone={colors.gold} ink={colors.ink}>{f.nickname}</Pill> : null}
                </View>
                <Text style={styles.personBlurb} numberOfLines={2}>
                  {f.blurb}
                </Text>
                <Text style={styles.personGrudge} numberOfLines={2}>
                  Grudge: {f.grudges[0]}
                </Text>
              </View>
              <View style={styles.grudgeMeter}>
                <Text style={styles.grudgeNum}>{level}</Text>
                <Text style={styles.grudgeLabel}>grudge</Text>
              </View>
            </Animated.View>
          );
        })}

        <View style={styles.section}>
          <Title color={colors.cream}>Your docket</Title>
        </View>

        {state.cases.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              No cases yet. File one. It is the fastest thirty seconds of justice in the western world.
            </Text>
            <Btn variant="gold" onPress={() => router.push('/file')}>
              FILE THE FIRST ONE
            </Btn>
          </View>
        ) : (
          state.cases.slice(0, 12).map((c) => (
            <Pressable
              key={c.id}
              onPress={() =>
                router.push(
                  c.phase === 'sentenced' || c.phase === 'serving' || c.phase === 'served'
                    ? `/sentence/${c.id}`
                    : `/trial/${c.id}`
                )
              }
              style={styles.caseRow}
            >
              <View style={[styles.caseDot, { backgroundColor: categoryMeta[c.category].color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.caseTitle} numberOfLines={1}>
                  {c.title}
                </Text>
                <Text style={styles.caseMeta} numberOfLines={1}>
                  {c.verdict ? verdictCopy[c.verdict].label : 'in session'} · {c.phase}
                </Text>
              </View>
              <Text style={styles.caseArrow}>→</Text>
            </Pressable>
          ))
        )}

        <View style={styles.kindCard}>
          <Text style={styles.kindTitle}>A note on being kind</Text>
          <Text style={styles.kindBody}>
            This record is a joke between friends. It is designed so it cannot be used as a weapon. Nobody
            gets rated on their body, brain, money, or family. If a case would actually hurt someone, the
            court wants it pardoned. See the charter.
          </Text>
          <Btn variant="ghost" onPress={() => router.push('/charter')} style={{ marginTop: 12 }}>
            READ THE CHARTER
          </Btn>
        </View>

        <View style={{ height: 20 }} />
      </Screen>
    </View>
  );
}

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
    color: colors.goldSoft,
    width: 60,
  },
  topTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 2.2,
    color: colors.goldSoft,
  },
  hero: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,248,234,0.08)',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: 'rgba(226,169,59,0.28)',
    padding: 18,
  },
  heroName: {
    fontFamily: fonts.display,
    fontSize: 30,
    color: colors.cream,
    marginTop: 10,
    letterSpacing: -0.6,
  },
  heroRole: {
    fontFamily: fonts.bodyMed,
    fontSize: 12,
    color: colors.goldSoft,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginTop: 3,
  },
  statRow: {
    flexDirection: 'row',
    marginTop: 16,
    width: '100%',
  },
  quoteCard: {
    marginTop: 14,
    backgroundColor: colors.crimson,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 2,
    borderColor: colors.crimsonSoft,
  },
  quote: {
    fontFamily: fonts.title,
    fontSize: 17,
    color: colors.cream,
    lineHeight: 24,
    marginTop: 8,
    fontStyle: 'italic',
  },
  quoteBy: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: 'rgba(255,248,234,0.72)',
    marginTop: 10,
  },
  tagCard: {
    marginTop: 12,
    backgroundColor: 'rgba(255,248,234,0.08)',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'rgba(226,169,59,0.22)',
    padding: 14,
  },
  tagEmoji: {
    fontSize: 26,
    marginRight: 10,
  },
  tagText: {
    flex: 1,
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.parchment,
    lineHeight: 18,
  },
  section: {
    marginTop: 22,
    marginBottom: 10,
  },
  sectionSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: 'rgba(247,235,211,0.6)',
    marginTop: 4,
    lineHeight: 17,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,248,234,0.07)',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'rgba(226,169,59,0.18)',
    padding: 12,
    marginBottom: 8,
  },
  personName: {
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    color: colors.cream,
  },
  personBlurb: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: 'rgba(247,235,211,0.62)',
    marginTop: 3,
    lineHeight: 16,
  },
  personGrudge: {
    fontFamily: fonts.title,
    fontSize: 11.5,
    color: colors.crimsonSoft,
    marginTop: 4,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  grudgeMeter: {
    alignItems: 'center',
    marginLeft: 8,
  },
  grudgeNum: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.gold,
  },
  grudgeLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 1.2,
    color: 'rgba(247,235,211,0.5)',
    textTransform: 'uppercase',
  },
  caseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,248,234,0.06)',
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(226,169,59,0.14)',
  },
  caseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  caseTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.parchment,
  },
  caseMeta: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: 'rgba(247,235,211,0.52)',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  caseArrow: {
    color: colors.goldSoft,
    fontSize: 15,
    marginLeft: 6,
  },
  empty: {
    backgroundColor: 'rgba(255,248,234,0.08)',
    borderRadius: radius.lg,
    padding: 18,
    gap: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(226,169,59,0.22)',
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: 'rgba(247,235,211,0.75)',
    lineHeight: 19,
  },
  kindCard: {
    marginTop: 22,
    backgroundColor: colors.parchment,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 2,
    borderColor: colors.gold,
  },
  kindTitle: {
    fontFamily: fonts.displayMed,
    fontSize: 18,
    color: colors.ink,
  },
  kindBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 8,
    lineHeight: 19,
  },
});
