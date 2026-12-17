import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { hapticTap } from '@/src/services/haptics';

type ButtonVariant = 'lantern' | 'pine' | 'paper' | 'outline' | 'moss' | 'ghost';

interface BigButtonProps {
  label: string;
  subtitle?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  compact?: boolean;
}

const VARIANT_STYLES: Record<
  ButtonVariant,
  {
    bg: string;
    pressedBg: string;
    border: string;
    text: string;
    subText: string;
  }
> = {
  lantern: {
    bg: PALETTE.lantern,
    pressedBg: PALETTE.lanternDeep,
    border: PALETTE.lantern,
    text: '#FFFDF9',
    subText: '#FCE7DC',
  },
  pine: {
    bg: PALETTE.pineDeep,
    pressedBg: PALETTE.pineMid,
    border: PALETTE.pineDeep,
    text: PALETTE.inkOnDark,
    subText: PALETTE.inkOnDarkMuted,
  },
  moss: {
    bg: PALETTE.moss,
    pressedBg: '#164633',
    border: PALETTE.moss,
    text: '#FFFDF9',
    subText: '#D6EFE4',
  },
  paper: {
    bg: PALETTE.birchElevated,
    pressedBg: PALETTE.birchMuted,
    border: PALETTE.birchBorderStrong,
    text: PALETTE.ink,
    subText: PALETTE.inkSecondary,
  },
  outline: {
    bg: 'transparent',
    pressedBg: PALETTE.birchMuted,
    border: PALETTE.pineDeep,
    text: PALETTE.pineDeep,
    subText: PALETTE.inkSecondary,
  },
  ghost: {
    bg: 'transparent',
    pressedBg: PALETTE.birchMuted,
    border: 'transparent',
    text: PALETTE.pineDeep,
    subText: PALETTE.inkSecondary,
  },
};

export function BigButton({
  label,
  subtitle,
  onPress,
  variant = 'pine',
  icon,
  rightIcon,
  disabled = false,
  loading = false,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
  compact = false,
}: BigButtonProps) {
  const { fs } = useAppStore();
  const colors = VARIANT_STYLES[variant];

  return (
    <Pressable
      testID={testID}
      disabled={disabled || loading}
      onPress={() => {
        hapticTap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || (subtitle ? `${label}. ${subtitle}` : label)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: compact ? 48 : 58,
          paddingVertical: compact ? 11 : 15,
          paddingHorizontal: compact ? 16 : 18,
          backgroundColor: pressed ? colors.pressedBg : colors.bg,
          borderColor: colors.border,
          opacity: disabled ? 0.52 : 1,
          transform: [{ scale: pressed ? 0.988 : 1 }],
        },
        style,
      ]}
    >
      <View style={styles.innerRow}>
        {loading ? (
          <ActivityIndicator color={colors.text} size="small" style={styles.iconSlot} />
        ) : icon ? (
          <View style={styles.iconSlot} accessibilityElementsHidden importantForAccessibility="no">
            {icon}
          </View>
        ) : null}

        <View style={styles.textBlock}>
          <Text
            style={[
              styles.label,
              {
                color: colors.text,
                fontSize: fs(compact ? 16 : 18),
                lineHeight: fs(compact ? 22 : 24),
              },
            ]}
          >
            {label}
          </Text>
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                {
                  color: colors.subText,
                  fontSize: fs(14),
                  lineHeight: fs(19),
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightIcon ? (
          <View style={styles.rightSlot} accessibilityElementsHidden importantForAccessibility="no">
            {rightIcon}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADII.md,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  iconSlot: {
    flexShrink: 0,
  },
  rightSlot: {
    flexShrink: 0,
    marginLeft: 'auto',
  },
  textBlock: {
    flexShrink: 1,
    flexGrow: 1,
  },
  label: {
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.1,
  },
  subtitle: {
    fontFamily: FONTS.body,
    marginTop: 2,
  },
});
