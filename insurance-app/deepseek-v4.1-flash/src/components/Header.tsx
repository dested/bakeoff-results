import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '@/state/AppContext';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { LogoMark } from '@/ui/Logo';
import { colors, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';

const SIZE_LABEL: Record<string, string> = {
  standard: 'Standard',
  large: 'Large',
  largest: 'Largest',
};

export function TextSizeButton() {
  const router = useRouter();
  const { textSize } = useApp();
  return (
    <Pressable
      testID="text-size-button"
      accessibilityRole="button"
      accessibilityLabel={`Text size. Currently ${SIZE_LABEL[textSize]}. Change text size.`}
      accessibilityHint="Opens reading size settings"
      onPress={() => {
        void tapFeedback();
        router.push('/settings');
      }}
      style={({ pressed }) => [styles.textBtn, pressed && { opacity: 0.7 }, webCursor]}
    >
      <AppText variant="smallBold" color={colors.ink} style={styles.aa}>
        Aa
      </AppText>
      <AppText variant="caption" color={colors.inkSoft} style={{ marginLeft: 2 }}>
        Text
      </AppText>
    </Pressable>
  );
}

export function BrandHeader() {
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandLeft}>
        <LogoMark size={44} />
        <View style={{ flexShrink: 1 }}>
          <AppText variant="h2" color={colors.ink} style={{ letterSpacing: -0.3 }}>
            Harbor &amp; Pine
          </AppText>
          <AppText variant="eyebrow" color={colors.inkSoft} style={{ marginTop: -2, fontSize: 10.5, letterSpacing: 1.2 }}>
            Insurance for the lake
          </AppText>
        </View>
      </View>
      <TextSizeButton />
    </View>
  );
}

export function FlowHeader({
  onBack,
  backLabel = 'Back',
  right,
  backTestID,
}: {
  onBack?: () => void;
  backLabel?: string;
  right?: React.ReactNode;
  backTestID?: string;
}) {
  return (
    <View style={styles.flowRow}>
      {onBack ? (
        <Pressable
          testID={backTestID ?? 'back-button'}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          accessibilityHint="Goes back to the previous screen"
          onPress={() => {
            void tapFeedback();
            onBack();
          }}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.65 }, webCursor]}
        >
          <Icon name="chevron-back" size={24} color={colors.pine} />
          <AppText variant="buttonSmall" color={colors.pine} style={{ marginLeft: -2 }}>
            {backLabel}
          </AppText>
        </Pressable>
      ) : (
        <View style={{ minHeight: 48 }} />
      )}
      <View style={styles.flowRight}>{right}</View>
    </View>
  );
}

export const webCursor = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  textBtn: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aa: {
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.4,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 6,
    minHeight: 56,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: 2,
    paddingRight: 12,
    borderRadius: radius.pill,
  },
  flowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
});
