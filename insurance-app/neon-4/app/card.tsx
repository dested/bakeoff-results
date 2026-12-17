import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Brightness from 'expo-brightness';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { BrandMark } from '@/src/components/BrandMark';
import { hapticTap } from '@/src/services/haptics';

function formatSpacedVin(vin: string): string {
  // Groups VIN cleanly so a police officer can read/type it at night without squinting
  return vin.replace(/(.{4})/g, '$1 ').trim();
}

export default function ProofOfInsuranceScreen() {
  const { state, fs } = useAppStore();
  const insets = useSafeAreaInsets();
  const [selectedType, setSelectedType] = useState<'auto' | 'boat' | 'home'>('auto');
  const [darkCardMode, setDarkCardMode] = useState(false);

  const policy =
    state.policies.find((p) => p.type === selectedType) || state.policies[0];
  const { customer } = state;

  // On real phones (Expo Go), boost screen brightness & keep display awake so the officer can read it in the dark
  useEffect(() => {
    let previousBrightness: number | null = null;
    const tag = 'harbor-pine-id-card';

    if (Platform.OS !== 'web') {
      activateKeepAwakeAsync(tag).catch(() => {});
      Brightness.getBrightnessAsync()
        .then((val) => {
          previousBrightness = val;
          if (val < 0.92) {
            return Brightness.setBrightnessAsync(0.95);
          }
        })
        .catch(() => {});
    }

    return () => {
      if (Platform.OS !== 'web') {
        deactivateKeepAwake(tag).catch(() => {});
        if (previousBrightness !== null) {
          Brightness.setBrightnessAsync(previousBrightness).catch(() => {});
        }
      }
    };
  }, []);

  const cardBg = darkCardMode ? PALETTE.nightDarkCard : PALETTE.nightCard;
  const inkPrimary = darkCardMode ? PALETTE.nightDarkInk : PALETTE.nightInk;
  const inkLabel = darkCardMode ? '#A7BDB5' : '#46544F';
  const dividerColor = darkCardMode ? 'rgba(250,246,238,0.16)' : '#D8CFC0';
  const accentStripBg = darkCardMode ? '#1F3A33' : PALETTE.pineDeep;

  const docHeading =
    policy.type === 'auto'
      ? 'MINNESOTA PROOF OF AUTO INSURANCE'
      : policy.type === 'boat'
        ? 'MINNESOTA BOAT & WATERCRAFT PROOF'
        : 'HOMEOWNER CERTIFICATE OF INSURANCE';

  return (
    <View
      testID="insurance-card-screen"
      style={[
        styles.screen,
        {
          paddingTop: Math.max(insets.top, 14),
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      {/* Top minimal night-mode controls */}
      <View style={styles.topBar}>
        <Pressable
          testID="card-close-btn"
          onPress={() => {
            hapticTap();
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Close insurance card"
          style={({ pressed }) => [styles.topBtn, { opacity: pressed ? 0.78 : 1 }]}
        >
          <Ionicons name="close" size={24} color="#FAF6EE" />
          <Text style={[styles.topBtnText, { fontSize: fs(15.5) }]}>Close</Text>
        </Pressable>

        <View
          style={styles.offlinePill}
          accessibilityLabel="Stored on this phone. Works with no signal."
        >
          <Ionicons name="checkmark-circle" size={16} color="#8CE0B8" />
          <Text style={[styles.offlinePillText, { fontSize: fs(13) }]}>
            Ready offline
          </Text>
        </View>

        <Pressable
          testID="card-contrast-toggle"
          onPress={() => {
            hapticTap();
            setDarkCardMode((v) => !v);
          }}
          accessibilityRole="button"
          accessibilityLabel={
            darkCardMode
              ? 'Switch to bright high-contrast card for dark roadside reading'
              : 'Switch to low-glare dark card'
          }
          style={({ pressed }) => [styles.contrastBtn, { opacity: pressed ? 0.78 : 1 }]}
        >
          <Ionicons
            name={darkCardMode ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color="#E5B971"
          />
          <Text style={[styles.contrastText, { fontSize: fs(13.5) }]}>
            {darkCardMode ? 'Bright' : 'Low glare'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* High-Contrast Officer-Readable Proof Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: cardBg,
              borderColor: darkCardMode ? 'rgba(229,185,113,0.4)' : '#FFFDF8',
            },
          ]}
          accessible={false}
        >
          {/* Header band */}
          <View style={[styles.cardHeader, { backgroundColor: accentStripBg }]}>
            <View style={styles.cardBrandRow}>
              <BrandMark size={34} variant="light" />
              <View style={styles.cardBrandTextWrap}>
                <Text style={[styles.cardCompany, { fontSize: fs(17) }]}>
                  HARBOR &amp; PINE MUTUAL
                </Text>
                <Text style={[styles.cardDocType, { fontSize: fs(12) }]}>
                  {docHeading}
                </Text>
              </View>
            </View>
            <View style={styles.activeBadge}>
              <Text style={[styles.activeBadgeText, { fontSize: fs(12) }]}>ACTIVE</Text>
            </View>
          </View>

          {/* Main high-contrast officer data grid */}
          <View style={styles.cardBody}>
            {/* Policy Number — largest, unmistakable tabular monospace */}
            <View style={styles.primaryField}>
              <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                POLICY NUMBER
              </Text>
              <Text
                selectable
                accessibilityLabel={`Policy number ${policy.id}`}
                style={[
                  styles.policyNumberBig,
                  { color: inkPrimary, fontSize: fs(27), lineHeight: fs(33) },
                ]}
              >
                {policy.id}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: dividerColor }]} />

            {/* Effective & Expiration Dates */}
            <View style={styles.twoColRow}>
              <View style={styles.colHalf}>
                <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                  EFFECTIVE
                </Text>
                <Text
                  style={[
                    styles.monoValue,
                    { color: inkPrimary, fontSize: fs(17), lineHeight: fs(23) },
                  ]}
                >
                  {policy.effectiveDate}
                </Text>
              </View>
              <View style={styles.colHalf}>
                <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                  EXPIRES
                </Text>
                <Text
                  style={[
                    styles.monoValue,
                    { color: inkPrimary, fontSize: fs(17), lineHeight: fs(23) },
                  ]}
                >
                  {policy.expirationDate}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: dividerColor }]} />

            {/* Named Insured */}
            <View style={styles.fieldBlock}>
              <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                NAMED INSURED
              </Text>
              <Text
                style={[
                  styles.boldValue,
                  { color: inkPrimary, fontSize: fs(19), lineHeight: fs(25) },
                ]}
              >
                {customer.fullName.toUpperCase()}
              </Text>
              <Text
                style={[
                  styles.subValue,
                  { color: inkLabel, fontSize: fs(14.5), lineHeight: fs(20) },
                ]}
              >
                {customer.address}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: dividerColor }]} />

            {/* Vehicle / Boat / Home Specific Identification */}
            {policy.type === 'auto' ? (
              <>
                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                    INSURED VEHICLE
                  </Text>
                  <Text
                    style={[
                      styles.boldValue,
                      { color: inkPrimary, fontSize: fs(19), lineHeight: fs(24) },
                    ]}
                  >
                    {policy.title.toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      styles.subValue,
                      { color: inkLabel, fontSize: fs(14.5), lineHeight: fs(20) },
                    ]}
                  >
                    Plate: {policy.plate} · Forest Green
                  </Text>
                </View>

                <View
                  style={[
                    styles.vinBox,
                    darkCardMode && {
                      backgroundColor: 'rgba(250,246,238,0.08)',
                      borderColor: 'rgba(229,185,113,0.28)',
                    },
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                    VEHICLE IDENTIFICATION NUMBER (VIN)
                  </Text>
                  <Text
                    selectable
                    accessibilityLabel={`VIN ${policy.vin}`}
                    style={[
                      styles.vinValue,
                      { color: inkPrimary, fontSize: fs(19), lineHeight: fs(26) },
                    ]}
                  >
                    {formatSpacedVin(policy.vin || '')}
                  </Text>
                </View>
              </>
            ) : policy.type === 'boat' ? (
              <>
                <View style={styles.fieldBlock}>
                  <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                    INSURED WATERCRAFT
                  </Text>
                  <Text
                    style={[
                      styles.boldValue,
                      { color: inkPrimary, fontSize: fs(19), lineHeight: fs(24) },
                    ]}
                  >
                    {policy.title.toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      styles.subValue,
                      { color: inkLabel, fontSize: fs(14.5), lineHeight: fs(20) },
                    ]}
                  >
                    MN Reg: {policy.registration} · {policy.subtitle}
                  </Text>
                </View>
                <View
                  style={[
                    styles.vinBox,
                    darkCardMode && {
                      backgroundColor: 'rgba(250,246,238,0.08)',
                      borderColor: 'rgba(229,185,113,0.28)',
                    },
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                    HULL IDENTIFICATION NUMBER (HIN)
                  </Text>
                  <Text
                    selectable
                    style={[
                      styles.vinValue,
                      { color: inkPrimary, fontSize: fs(19), lineHeight: fs(26) },
                    ]}
                  >
                    {formatSpacedVin(policy.hullId || '')}
                  </Text>
                </View>
              </>
            ) : (
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(12) }]}>
                  INSURED PROPERTY
                </Text>
                <Text
                  style={[
                    styles.boldValue,
                    { color: inkPrimary, fontSize: fs(19), lineHeight: fs(24) },
                  ]}
                >
                  {policy.title.toUpperCase()}
                </Text>
                <Text
                  style={[
                    styles.subValue,
                    { color: inkLabel, fontSize: fs(14.5), lineHeight: fs(20) },
                  ]}
                >
                  {policy.subtitle} · Dwelling Limit $424,000
                </Text>
              </View>
            )}

            <View style={[styles.divider, { backgroundColor: dividerColor }]} />

            {/* Insurer & NAIC */}
            <View style={styles.twoColRow}>
              <View style={styles.colHalf}>
                <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(11.5) }]}>
                  NAIC CODE
                </Text>
                <Text style={[styles.monoValue, { color: inkPrimary, fontSize: fs(16) }]}>
                  {customer.office.naic}
                </Text>
              </View>
              <View style={styles.colHalf}>
                <Text style={[styles.fieldLabel, { color: inkLabel, fontSize: fs(11.5) }]}>
                  24/7 CLAIMS &amp; TOW
                </Text>
                <Text style={[styles.monoValue, { color: inkPrimary, fontSize: fs(16) }]}>
                  {customer.office.phone}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Policy card switcher: Car / Boat / House */}
        <View style={styles.switcherRow} accessibilityRole="tablist">
          {(['auto', 'boat', 'home'] as const).map((type) => {
            const active = selectedType === type;
            const label = type === 'auto' ? 'Car' : type === 'boat' ? 'Boat' : 'House';
            const icon: keyof typeof Ionicons.glyphMap =
              type === 'auto'
                ? 'car-outline'
                : type === 'boat'
                  ? 'boat-outline'
                  : 'home-outline';
            return (
              <Pressable
                key={type}
                testID={`card-switch-${type}`}
                onPress={() => {
                  hapticTap();
                  setSelectedType(type);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Show ${label} insurance card`}
                style={[
                  styles.switchTab,
                  active && styles.switchTabActive,
                ]}
              >
                <Ionicons
                  name={icon}
                  size={18}
                  color={active ? PALETTE.pineDeep : '#DCE7E2'}
                />
                <Text
                  style={[
                    styles.switchTabText,
                    {
                      color: active ? PALETTE.pineDeep : '#FAF6EE',
                      fontSize: fs(15),
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.footerNote, { fontSize: fs(13.5), lineHeight: fs(19) }]}>
          Kept on your phone for zero-signal roadside checks. Brightness stays steady so an officer can read it clearly in the dark.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PALETTE.nightBg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 8,
  },
  topBtn: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topBtnText: {
    fontFamily: FONTS.bodyBold,
    color: '#FAF6EE',
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(30,91,67,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(140,224,184,0.35)',
  },
  offlinePillText: {
    fontFamily: FONTS.bodySemiBold,
    color: '#D4F5E5',
  },
  contrastBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(229,185,113,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(229,185,113,0.4)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contrastText: {
    fontFamily: FONTS.bodySemiBold,
    color: '#F6DFB1',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 30,
  },
  card: {
    borderRadius: RADII.xl,
    overflow: 'hidden',
    borderWidth: 2,
  },
  cardHeader: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  cardBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 200,
  },
  cardBrandTextWrap: {
    flex: 1,
  },
  cardCompany: {
    fontFamily: FONTS.displayBold,
    color: '#FAF6EE',
    letterSpacing: 0.4,
  },
  cardDocType: {
    fontFamily: FONTS.monoBold,
    color: '#E5B971',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  activeBadge: {
    backgroundColor: '#2E7D5C',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  activeBadgeText: {
    fontFamily: FONTS.monoBold,
    color: '#FFFDF9',
    letterSpacing: 0.8,
  },
  cardBody: {
    padding: 20,
    gap: 14,
  },
  primaryField: {
    gap: 3,
  },
  fieldBlock: {
    gap: 3,
  },
  fieldLabel: {
    fontFamily: FONTS.monoBold,
    letterSpacing: 0.9,
  },
  policyNumberBig: {
    fontFamily: FONTS.monoBold,
    letterSpacing: 1.1,
  },
  monoValue: {
    fontFamily: FONTS.monoBold,
  },
  boldValue: {
    fontFamily: FONTS.bodyBold,
  },
  subValue: {
    fontFamily: FONTS.bodyMedium,
    marginTop: 2,
  },
  vinBox: {
    backgroundColor: 'rgba(22,48,43,0.07)',
    borderRadius: RADII.md,
    padding: 13,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(22,48,43,0.16)',
  },
  vinValue: {
    fontFamily: FONTS.monoBold,
    letterSpacing: 1.2,
  },
  twoColRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  colHalf: {
    flex: 1,
    minWidth: 135,
    gap: 3,
  },
  divider: {
    height: 1.5,
    width: '100%',
  },
  switcherRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  switchTab: {
    flex: 1,
    minHeight: 52,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: 'rgba(250,246,238,0.28)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  switchTabActive: {
    backgroundColor: '#FAF6EE',
    borderColor: '#FAF6EE',
  },
  switchTabText: {
    fontFamily: FONTS.bodyBold,
  },
  footerNote: {
    fontFamily: FONTS.body,
    color: '#A7BDB5',
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 8,
  },
});
