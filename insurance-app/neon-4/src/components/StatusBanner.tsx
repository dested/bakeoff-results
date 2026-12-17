import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';

// Always tells the customer the exact truth:
// 1. Sending now ("Signal is back · Sending your claim…")
// 2. Offline + queued claims ("No signal · 1 claim saved on phone, will send automatically")
// 3. Offline alone ("No signal · ID card & offline claims still work")
// 4. Online + queued waiting retry ("1 claim saved on phone · Tap to retry")
// 5. Recently synced confirmation ("Claim #CLM-2026-0419 sent & received")

export function StatusBanner() {
  const { state, fs, syncNow } = useAppStore();
  const { isOffline, isSyncing, outbox, syncBanner, lastArrivedClaimId } = state;

  let config: {
    bg: string;
    border: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconColor: string;
    title: string;
    detail: string;
    onPress?: () => void;
    testID: string;
  } | null = null;

  if (isSyncing) {
    config = {
      bg: PALETTE.pineSoft,
      border: PALETTE.mossBorder,
      icon: 'cloud-upload-outline',
      iconColor: PALETTE.pineDeep,
      title: 'Signal is back · Sending your claim…',
      detail: 'Sending your saved claim to Harbor & Pine now.',
      testID: 'status-banner-sending',
    };
  } else if (isOffline && outbox.length > 0) {
    const plural = outbox.length === 1 ? '1 claim' : `${outbox.length} claims`;
    config = {
      bg: PALETTE.ochreBg,
      border: PALETTE.ochreBorder,
      icon: 'cloud-offline-outline',
      iconColor: PALETTE.ochre,
      title: `No signal · ${plural} saved on your phone`,
      detail: 'Kept safely even if the app closes. Sends by itself once signal returns.',
      onPress: () => router.push('/(tabs)/claims'),
      testID: 'status-banner-offline-queued',
    };
  } else if (isOffline) {
    config = {
      bg: PALETTE.ochreBg,
      border: PALETTE.ochreBorder,
      icon: 'cloud-offline-outline',
      iconColor: PALETTE.ochre,
      title: 'No signal right now',
      detail: 'Your Insurance Card, coverage guide, and claim reporting still work.',
      testID: 'status-banner-offline',
    };
  } else if (outbox.length > 0) {
    const plural = outbox.length === 1 ? '1 claim' : `${outbox.length} claims`;
    config = {
      bg: PALETTE.ochreBg,
      border: PALETTE.ochreBorder,
      icon: 'time-outline',
      iconColor: PALETTE.ochre,
      title: `${plural} waiting to send`,
      detail: 'Tap to send now, or Harbor & Pine will retry automatically.',
      onPress: () => {
        syncNow();
      },
      testID: 'status-banner-queued',
    };
  } else if (syncBanner && syncBanner.kind === 'synced') {
    config = {
      bg: PALETTE.mossSoft,
      border: PALETTE.mossBorder,
      icon: 'checkmark-circle',
      iconColor: PALETTE.moss,
      title: syncBanner.title,
      detail: syncBanner.detail,
      onPress: lastArrivedClaimId
        ? () => router.push(`/claim/${lastArrivedClaimId}`)
        : () => router.push('/(tabs)/claims'),
      testID: 'status-banner-synced',
    };
  }

  if (!config) return null;

  const Wrapper = config.onPress ? Pressable : View;

  return (
    <Wrapper
      testID={config.testID}
      onPress={config.onPress}
      accessibilityRole={config.onPress ? 'button' : 'alert'}
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${config.title}. ${config.detail}`}
      style={[
        styles.banner,
        {
          backgroundColor: config.bg,
          borderColor: config.border,
        },
      ]}
    >
      <Ionicons
        name={config.icon}
        size={22}
        color={config.iconColor}
        style={styles.icon}
        accessibilityElementsHidden
      />
      <View style={styles.textWrap}>
        <Text
          style={[
            styles.title,
            { color: PALETTE.ink, fontSize: fs(15), lineHeight: fs(20) },
          ]}
        >
          {config.title}
        </Text>
        <Text
          style={[
            styles.detail,
            { color: PALETTE.inkSecondary, fontSize: fs(13.5), lineHeight: fs(18) },
          ]}
        >
          {config.detail}
        </Text>
      </View>
      {config.onPress ? (
        <Ionicons
          name="chevron-forward"
          size={20}
          color={PALETTE.inkSecondary}
          accessibilityElementsHidden
        />
      ) : null}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    marginBottom: 14,
  },
  icon: {
    flexShrink: 0,
  },
  textWrap: {
    flex: 1,
    flexShrink: 1,
  },
  title: {
    fontFamily: FONTS.bodyBold,
  },
  detail: {
    fontFamily: FONTS.body,
    marginTop: 2,
  },
});
