import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { TextSizeToggle } from '@/src/components/TextSizeToggle';
import { BigButton } from '@/src/components/BigButton';
import { hapticTap } from '@/src/services/haptics';

export default function PolicyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, fs } = useAppStore();
  const insets = useSafeAreaInsets();

  const policy = state.policies.find((p) => p.id === id) || state.policies[0];

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            hapticTap();
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/coverage');
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Back to Coverage"
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={PALETTE.pineDeep} />
          <Text style={[styles.backText, { fontSize: fs(15.5) }]}>Coverage</Text>
        </Pressable>

        <Text style={[styles.headerId, { fontSize: fs(14) }]}>{policy.id}</Text>
        <TextSizeToggle />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <Text style={[styles.heroEyebrow, { fontSize: fs(12.5) }]}>
            {policy.shortTitle.toUpperCase()} POLICY · {policy.status.toUpperCase()}
          </Text>
          <Text
            accessibilityRole="header"
            style={[styles.heroTitle, { fontSize: fs(24), lineHeight: fs(30) }]}
          >
            {policy.title}
          </Text>
          <Text style={[styles.heroSub, { fontSize: fs(15), lineHeight: fs(21) }]}>
            {policy.subtitle}
          </Text>
          <Text style={[styles.heroDates, { fontSize: fs(13.5) }]}>
            Valid {policy.effectiveDate} – {policy.expirationDate} · ${policy.monthlyCost}/month
          </Text>
        </View>

        <BigButton
          label="Show Proof / Insurance Card"
          subtitle="Works offline · Ready anytime"
          variant="pine"
          icon={<Ionicons name="card-outline" size={21} color="#E5B971" />}
          onPress={() => router.push('/card')}
        />

        {/* What you pay yourself (Deductibles) */}
        <View style={styles.sectionCard}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionHeading, { fontSize: fs(19) }]}
          >
            What you pay yourself (deductibles)
          </Text>
          {policy.deductibles.map((d, idx) => (
            <View key={idx} style={styles.dedRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dedLabel, { fontSize: fs(15.5), lineHeight: fs(21) }]}>
                  {d.label}
                </Text>
                <Text style={[styles.dedNote, { fontSize: fs(13.5), lineHeight: fs(18) }]}>
                  {d.note}
                </Text>
              </View>
              <View style={styles.dedAmountPill}>
                <Text style={[styles.dedAmountText, { fontSize: fs(18) }]}>{d.amount}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* What IS covered */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionBadgeRow}>
            <Ionicons name="checkmark-circle" size={22} color={PALETTE.moss} />
            <Text
              accessibilityRole="header"
              style={[styles.sectionHeading, { color: PALETTE.moss, fontSize: fs(19) }]}
            >
              What is covered
            </Text>
          </View>
          {policy.covered.map((item, idx) => (
            <View key={idx} style={styles.coveredItem}>
              <Text style={[styles.coveredTitle, { fontSize: fs(16), lineHeight: fs(21) }]}>
                {item.title}
              </Text>
              <Text style={[styles.coveredLimit, { fontSize: fs(14) }]}>
                Limit: {item.limit}
              </Text>
              <Text style={[styles.coveredDetail, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                {item.detail}
              </Text>
            </View>
          ))}
        </View>

        {/* Honest "It Depends" */}
        <View style={[styles.sectionCard, styles.dependsCard]}>
          <View style={styles.sectionBadgeRow}>
            <Ionicons name="help-circle" size={22} color={PALETTE.ochre} />
            <Text
              accessibilityRole="header"
              style={[styles.sectionHeading, { color: PALETTE.ochre, fontSize: fs(19) }]}
            >
              Where it depends
            </Text>
          </View>
          {policy.itDepends.map((line, idx) => (
            <View key={idx} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, { color: PALETTE.ochre }]}>•</Text>
              <Text style={[styles.bulletText, { fontSize: fs(15), lineHeight: fs(22) }]}>
                {line}
              </Text>
            </View>
          ))}
        </View>

        {/* Honest "What is NOT covered" */}
        <View style={[styles.sectionCard, styles.notCoveredCard]}>
          <View style={styles.sectionBadgeRow}>
            <Ionicons name="close-circle" size={22} color={PALETTE.clay} />
            <Text
              accessibilityRole="header"
              style={[styles.sectionHeading, { color: PALETTE.clay, fontSize: fs(19) }]}
            >
              What is NOT covered
            </Text>
          </View>
          {policy.notCovered.map((line, idx) => (
            <View key={idx} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, { color: PALETTE.clay }]}>•</Text>
              <Text style={[styles.bulletText, { fontSize: fs(15), lineHeight: fs(22) }]}>
                {line}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.birchBorder,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 6,
  },
  backText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  headerId: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkSecondary,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 42,
    gap: 16,
  },
  heroCard: {
    backgroundColor: PALETTE.pineDeep,
    borderRadius: RADII.xl,
    padding: 20,
    gap: 6,
  },
  heroEyebrow: {
    fontFamily: FONTS.monoBold,
    color: '#E5B971',
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.inkOnDark,
  },
  heroSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkOnDarkMuted,
  },
  heroDates: {
    fontFamily: FONTS.mono,
    color: '#A7BDB5',
    marginTop: 6,
  },
  sectionCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 14,
  },
  dependsCard: {
    backgroundColor: PALETTE.ochreBg,
    borderColor: PALETTE.ochreBorder,
  },
  notCoveredCard: {
    backgroundColor: PALETTE.claySoft,
    borderColor: PALETTE.clayBorder,
  },
  sectionBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeading: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
    flex: 1,
  },
  dedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PALETTE.birchMuted,
    flexWrap: 'wrap',
  },
  dedLabel: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  dedNote: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 2,
  },
  dedAmountPill: {
    backgroundColor: PALETTE.pineSoft,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dedAmountText: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.pineDeep,
  },
  coveredItem: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PALETTE.birchMuted,
    gap: 3,
  },
  coveredTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  coveredLimit: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.moss,
  },
  coveredDetail: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: 'bold',
  },
  bulletText: {
    flex: 1,
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
});
