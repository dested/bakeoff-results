import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path } from 'react-native-svg';

import Avatar from '@/components/Avatar';
import CaseCard from '@/components/CaseCard';
import Icon from '@/components/icons';
import { Ticker } from '@/components/Ticker';
import { Body, CourtBackdrop, Label, Paper, Title } from '@/components/ui';
import { useCourt } from '@/core/store';
import { COURT_QUOTES } from '@/core/data/quotes';
import { ROSTER } from '@/core/data/roster';
import { palette, fonts, radius, space } from '@/core/theme';
import { displayName, firstName } from '@/core/derive';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';

export default function DocketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useCourt();
  const me = state.me;

  const cases = useMemo(
    () => state.cases.slice().sort((a, b) => b.createdAt - a.createdAt),
    [state.cases]
  );
  const open = cases.filter((c) => c.status !== 'closed');
  const yours = cases.filter((c) => c.defendantId === 'you');

  const benchLine = useMemo(() => {
    const rng = Math.floor(Date.now() / 60000);
    const f = ROSTER[rng % ROSTER.length];
    const lines = [
      `${firstName(f.id)} is reading the case file.`,
      `${firstName(f.id)} has been asked to stop refreshing the group chat.`,
      `The court is considering a motion for one more snack.`,
      `${firstName(f.id)} is taking notes. Nobody knows in what.`,
      `The kettle is on. Filings will continue shortly.`,
      `${firstName(f.id)} insists the rules were clear.`,
    ];
    return lines[rng % lines.length];
  }, []);

  return (
    <View style={styles.screen}>
      <CourtBackdrop />
      <View style={[styles.top, { paddingTop: insets.top + space(2) }]}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.seal}>
              <Svg width={34} height={34} viewBox="0 0 40 40">
                <Circle cx={20} cy={20} r={18} fill={palette.gold} stroke={palette.line} strokeWidth={2.4} />
                <G stroke={palette.line} strokeWidth={2.2} strokeLinecap="round" fill="none">
                  <Path d="M12 27h16" />
                  <Path d="M14 27 26 15" />
                  <Path d="M22 11l7 7" />
                  <Path d="M26 19l3-3 4 4-3 3z" />
                </G>
              </Svg>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.wordmark}>THE DOCKET</Text>
              <Text style={styles.tagline}>Justice for small grievances.</Text>
            </View>
            <Pressable
              onPress={() => {
                playSound('tap');
                void haptic('tick');
                router.push('/pal');
              }}
              style={styles.meBtn}
            >
              <Avatar look={me.look} size={42} ring={palette.gold} />
            </Pressable>
          </View>
        </View>
      </View>

      <Ticker items={COURT_QUOTES.slice(0, 5)} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: space(24) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statusStrip}>
          <View style={styles.liveDot} />
          <Text style={styles.statusText} numberOfLines={1}>
            {benchLine}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            playSound('whoosh', { volume: 0.8 });
            void haptic('impact');
            router.push('/file');
          }}
          style={({ pressed }) => [styles.ctaWrap, pressed && { transform: [{ scale: 0.98 }] }]}
        >
          <Paper style={styles.cta} tone="paper">
            <View style={styles.ctaLeft}>
              <Text style={styles.ctaKicker}>SECTION 1 · FILINGS OPEN</Text>
              <Text style={styles.ctaTitle}>FILE A CASE</Text>
              <Text style={styles.ctaSub}>Pick a criminal. Name a crime. Attach one damning thing.</Text>
            </View>
            <View style={styles.ctaIcon}>
              <Icon name="gavel" size={30} color={palette.red} strokeWidth={2.6} />
            </View>
          </Paper>
        </Pressable>

        <View style={styles.sectionHead}>
          <Label color={palette.mute}>ON THE DOCKET · {open.length} LIVE</Label>
          <View style={styles.sectionRule} />
        </View>

        {cases.length === 0 ? (
          <Paper style={styles.empty}>
            <Text style={styles.emptyTitle}>THE DOCKET IS EMPTY.</Text>
            <Text style={styles.emptyBody}>
              Suspicious. Nothing has gone wrong? Nobody has eaten anything, said “on my way”, or
              borrowed a charger? The court does not believe you.
            </Text>
          </Paper>
        ) : (
          cases.map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              meLook={me.look}
              meName={me.name}
              onPress={() => {
                playSound('paper', { volume: 0.8 });
                router.push(`/case/${c.id}`);
              }}
            />
          ))
        )}

        {yours.length > 0 ? (
          <View style={styles.footNote}>
            <Icon name="bell" size={16} color={palette.gold} />
            <Text style={styles.footText}>
              You are party to {yours.length} case{yours.length > 1 ? 's' : ''}. The court has been
              notified of your presence.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.ink },
  top: { paddingHorizontal: space(4) },
  header: { paddingBottom: space(3) },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  seal: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontFamily: fonts.display,
    fontSize: 30,
    color: palette.paper,
    letterSpacing: 1.4,
    lineHeight: 32,
  },
  tagline: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: palette.gold,
    letterSpacing: 0.2,
  },
  meBtn: {
    borderRadius: 24,
    borderWidth: 2,
    borderColor: palette.ink,
  },
  content: { paddingHorizontal: space(4), paddingTop: space(3) },
  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    marginBottom: space(3),
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: palette.green,
    borderWidth: 2,
    borderColor: palette.ink,
  },
  statusText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 12.5,
    color: palette.mute,
  },
  ctaWrap: { marginBottom: space(4) },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: palette.paper,
    borderColor: palette.line,
    paddingVertical: space(4),
    transform: [{ rotate: '-0.6deg' }],
  },
  ctaLeft: { flex: 1 },
  ctaKicker: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 1.6,
    color: palette.red,
  },
  ctaTitle: {
    fontFamily: fonts.display,
    fontSize: 30,
    color: palette.ink,
    lineHeight: 33,
    marginTop: 2,
  },
  ctaSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: palette.ink2,
    marginTop: 3,
    lineHeight: 17,
  },
  ctaIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: palette.line,
    backgroundColor: palette.paper2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    marginBottom: space(2.5),
  },
  sectionRule: { flex: 1, height: 2, backgroundColor: palette.ink3 },
  empty: { backgroundColor: palette.ink2, borderColor: palette.ink3 },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: palette.gold,
    marginBottom: space(1),
  },
  emptyBody: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: palette.mute,
    lineHeight: 19,
  },
  footNote: {
    flexDirection: 'row',
    gap: space(2),
    alignItems: 'flex-start',
    marginTop: space(3),
    padding: space(3),
    borderRadius: radius.md,
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
  },
  footText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: palette.mute,
    lineHeight: 18,
  },
});
