import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { LogoMark } from '@/ui/Logo';
import { SegmentedControl } from '@/components/Common';
import { colors, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { CUSTOMER, POLICIES } from '@/data/seed';
import type { Category } from '@/lib/types';

const CARD_META: Record<
  Category,
  {
    kind: string;
    headline: string;
    rows: { label: string; value: string; big?: boolean }[];
    coverages: { label: string; value: string }[];
    footerNote: string;
  }
> = {
  auto: {
    kind: 'Auto insurance ID card',
    headline: '2019 SUBARU FORESTER',
    rows: [
      { label: 'VIN', value: '4S4BSAFC9K3271845' },
      { label: 'Policy', value: 'HP-A-3917-26' },
      { label: 'Effective', value: '01/01/2026 – 01/01/2027' },
    ],
    coverages: [
      { label: 'Bodily injury', value: '$250,000 / $500,000' },
      { label: 'Property damage', value: '$100,000' },
      { label: 'Collision', value: '$500 deductible' },
      { label: 'Comprehensive', value: '$500 deductible' },
      { label: 'Uninsured motorist', value: '$250,000 / $500,000' },
      { label: 'Roadside help', value: 'Included' },
    ],
    footerNote: 'This card is proof of insurance. Show it to an officer from your phone — no signal needed.',
  },
  home: {
    kind: 'Homeowners insurance proof',
    headline: '18 JUNIPER LANE, HARBOR POINT',
    rows: [
      { label: 'Policy', value: 'HP-H-2048-3917' },
      { label: 'Effective', value: '03/01/2026 – 03/01/2027' },
      { label: 'Property', value: 'Single-family home' },
    ],
    coverages: [
      { label: 'Dwelling', value: '$420,000' },
      { label: 'Personal property', value: '$210,000' },
      { label: 'Personal liability', value: '$300,000' },
      { label: 'Medical payments', value: '$5,000' },
      { label: 'Deductible', value: '$1,000' },
      { label: 'Flood', value: 'Not covered' },
    ],
    footerNote: 'Proof of your homeowners policy. This policy does not cover flood.',
  },
  boat: {
    kind: 'Boat insurance proof',
    headline: '2016 SEA RAY 18 FT · “SECOND CUP”',
    rows: [
      { label: 'Hull ID', value: 'SERV1234F516' },
      { label: 'Policy', value: 'HP-B-3917-26' },
      { label: 'Effective', value: '05/15/2026 – 05/15/2027' },
      { label: 'Kept at', value: 'Harbor Point Marina, Slip B-14' },
    ],
    coverages: [
      { label: 'Agreed value', value: '$18,500' },
      { label: 'Liability', value: '$300,000' },
      { label: 'Medical payments', value: '$5,000' },
      { label: 'Deductible', value: '$250' },
    ],
    footerNote: 'Proof of your boat policy. The dock, lift and paid charters are not covered.',
  },
};

function DividerDark() {
  return <View style={{ height: 1, backgroundColor: colors.nightLine, marginVertical: 16 }} />;
}

export default function CardScreen() {
  useKeepAwake();
  const router = useRouter();
  const [category, setCategory] = useState<Category>('auto');
  const meta = CARD_META[category];
  const policy = POLICIES[category];

  const close = () => {
    void tapFeedback();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.topBar}>
        <Pressable
          testID="card-done"
          accessibilityRole="button"
          accessibilityLabel="Done. Close insurance card."
          accessibilityHint="Returns to the previous screen"
          onPress={close}
          style={({ pressed }) => [styles.doneBtn, pressed && { opacity: 0.7 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
        >
          <Icon name="chevron-down" size={24} color={colors.inkOnDark} />
          <AppText variant="buttonSmall" color={colors.inkOnDark}>
            Done
          </AppText>
        </Pressable>
        <View style={styles.nightPill}>
          <Icon name="moon" size={15} color="#F4C16C" />
          <AppText variant="caption" color="#F4C16C" style={{ fontFamily: 'Manrope_700Bold' }}>
            Night-readable
          </AppText>
        </View>
      </View>

      <ScrollView
        testID="card-screen"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.segmentWrap}>
          <SegmentedControl
            options={[
              { key: 'auto', label: 'Auto', icon: 'car-sport-outline' },
              { key: 'home', label: 'Home', icon: 'home-outline' },
              { key: 'boat', label: 'Boat', icon: 'boat-outline' },
            ]}
            value={category}
            onChange={setCategory}
            testIDPrefix="card-tab"
            tone="dark"
          />
        </View>

        <View style={styles.card}>
          <View style={styles.brandRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
              <LogoMark size={44} ring />
              <View style={{ flexShrink: 1 }}>
                <AppText variant="h3" color={colors.inkOnDark} style={{ fontFamily: 'Fraunces_700Bold', fontSize: 22, lineHeight: 27 }}>
                  Harbor &amp; Pine
                </AppText>
                <AppText variant="caption" color={colors.inkOnDarkSoft} style={{ letterSpacing: 0.4 }}>
                  Mutual Insurance · Harbor Point
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.kindRow}>
            <AppText variant="eyebrow" color="#F4C16C" style={{ letterSpacing: 1.5, flex: 1 }}>
              {meta.kind}
            </AppText>
            <Icon name="shield-checkmark" size={24} color="#F4C16C" />
          </View>

          <AppText variant="h1" color={colors.inkOnDark} style={{ marginTop: 8, fontSize: 33, lineHeight: 38 }}>
            Proof of insurance
          </AppText>

          <DividerDark />

          <View>
            <AppText variant="eyebrow" color="#F4C16C" style={{ letterSpacing: 1.4 }}>
              Insured
            </AppText>
            <AppText variant="h2" color={colors.inkOnDark} style={{ marginTop: 4, letterSpacing: 0.4 }}>
              RUTH ALVAREZ
            </AppText>
            <AppText variant="body" color={colors.inkOnDarkSoft} style={{ marginTop: 2 }}>
              18 Juniper Lane, Harbor Point
            </AppText>
          </View>

          <DividerDark />

          <View>
            <AppText variant="eyebrow" color="#F4C16C" style={{ letterSpacing: 1.4 }}>
              {category === 'auto' ? 'Vehicle' : category === 'home' ? 'Property' : 'Vessel'}
            </AppText>
            <AppText variant="h2" color={colors.inkOnDark} style={{ marginTop: 4 }}>
              {meta.headline}
            </AppText>
          </View>

          <View style={styles.rowsBlock}>
            {meta.rows.map((row) => (
              <View key={row.label} style={styles.dataRow}>
                <AppText variant="small" color={colors.inkOnDarkSoft} style={styles.dataLabel}>
                  {row.label}
                </AppText>
                <AppText variant="bodyBold" color={colors.inkOnDark} style={styles.dataValue}>
                  {row.label === 'Effective' ? `${policy.effective} – ${policy.renews}` : row.value}
                </AppText>
              </View>
            ))}
          </View>

          <DividerDark />

          <AppText variant="eyebrow" color="#F4C16C" style={{ letterSpacing: 1.4, marginBottom: 8 }}>
            Coverage at a glance
          </AppText>
          <View style={styles.coverGrid}>
            {meta.coverages.map((c) => (
              <View key={c.label} style={styles.coverItem}>
                <AppText variant="caption" color={colors.inkOnDarkSoft}>
                  {c.label}
                </AppText>
                <AppText variant="bodyBold" color={colors.inkOnDark} style={{ marginTop: 1 }}>
                  {c.value}
                </AppText>
              </View>
            ))}
          </View>

          <DividerDark />

          <View style={styles.phoneBlock}>
            <AppText variant="eyebrow" color="#F4C16C" style={{ letterSpacing: 1.4 }}>
              24-hour claims &amp; roadside
            </AppText>
            <AppText variant="h1" color={colors.inkOnDark} style={{ marginTop: 4, fontSize: 34, lineHeight: 40, letterSpacing: 0.2 }}>
              (555) 014-2042
            </AppText>
            <AppText variant="small" color={colors.inkOnDarkSoft} style={{ marginTop: 4 }}>
              Policy {policy.policyNumber} · Effective {policy.effective} to {policy.renews}
            </AppText>
          </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerRow}>
            <Icon name="phone-portrait-outline" size={20} color="#F4C16C" />
            <AppText variant="small" color={colors.inkOnDarkSoft} style={{ flex: 1 }}>
              {meta.footerNote}
            </AppText>
          </View>
          <View style={[styles.footerRow, { marginTop: 8 }]}>
            <Icon name="sunny-outline" size={20} color="#F4C16C" />
            <AppText variant="small" color={colors.inkOnDarkSoft} style={{ flex: 1 }}>
              The screen stays awake while this card is open. It works with no signal.
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.night,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 48,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,249,236,0.08)',
  },
  nightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.nightLine,
  },
  scroll: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 28,
  },
  segmentWrap: {
    marginBottom: 14,
  },
  card: {
    backgroundColor: colors.nightCard,
    borderWidth: 1.5,
    borderColor: 'rgba(255,249,236,0.22)',
    borderRadius: 26,
    padding: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  kindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 20,
  },
  rowsBlock: {
    marginTop: 12,
    gap: 8,
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 6,
  },
  dataLabel: {
    minWidth: 86,
    paddingTop: 2,
  },
  dataValue: {
    flex: 1,
    minWidth: 170,
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  coverGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    columnGap: 12,
  },
  coverItem: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 140,
    backgroundColor: 'rgba(255,249,236,0.06)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  phoneBlock: {},
  footer: {
    marginTop: 16,
    paddingHorizontal: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
});
