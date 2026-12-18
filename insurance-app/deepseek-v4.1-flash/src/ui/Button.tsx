import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { tapFeedback } from '@/lib/feedback';
import { AppText } from './AppText';
import { Icon, IconName } from './Icon';
import { colors, radius } from './theme';

type Variant = 'primary' | 'dark' | 'secondary' | 'soft' | 'amber' | 'ghost' | 'danger' | 'onDark';
type Size = 'large' | 'medium' | 'small';

const palette: Record<Variant, { bg: string; fg: string; border: string; sub: string }> = {
  primary: { bg: colors.coral, fg: colors.inkOnDark, border: colors.coral, sub: 'rgba(255,249,236,0.86)' },
  dark: { bg: colors.pine, fg: colors.inkOnDark, border: colors.pine, sub: 'rgba(255,249,236,0.82)' },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.lineStrong, sub: colors.inkSoft },
  soft: { bg: colors.pineSoft, fg: colors.pine, border: colors.pineSoft, sub: colors.inkSoft },
  amber: { bg: colors.amberSoft, fg: colors.ink, border: '#F0D7A8', sub: colors.inkSoft },
  ghost: { bg: 'transparent', fg: colors.pine, border: 'transparent', sub: colors.inkSoft },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft, sub: colors.inkSoft },
  onDark: { bg: 'rgba(255,249,236,0.1)', fg: colors.inkOnDark, border: 'rgba(255,249,236,0.26)', sub: colors.inkOnDarkSoft },
};

const sizing: Record<Size, { minHeight: number; padH: number; padV: number; gap: number; icon: number }> = {
  large: { minHeight: 62, padH: 22, padV: 14, gap: 12, icon: 23 },
  medium: { minHeight: 52, padH: 18, padV: 11, gap: 9, icon: 20 },
  small: { minHeight: 48, padH: 14, padV: 9, gap: 7, icon: 18 },
};

export type ButtonProps = {
  label: string;
  sublabel?: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  rightIcon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
  align?: 'center' | 'left';
};

export function Button({
  label,
  sublabel,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  rightIcon,
  disabled = false,
  loading = false,
  testID,
  accessibilityLabel,
  accessibilityHint,
  style,
  fullWidth = true,
  align = 'center',
}: ButtonProps) {
  const p = palette[variant];
  const s = sizing[size];
  const inactive = disabled || loading;
  const labelVariant = size === 'large' ? 'button' : 'buttonSmall';
  const handlePress = () => {
    if (inactive) return;
    void tapFeedback(size === 'large');
    onPress?.();
  };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (sublabel ? `${label}. ${sublabel}` : label)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: s.minHeight,
          paddingHorizontal: s.padH,
          paddingVertical: s.padV,
          gap: s.gap,
          backgroundColor: inactive ? (variant === 'primary' || variant === 'dark' ? colors.lineStrong : colors.surfaceAlt) : p.bg,
          borderColor: inactive ? colors.line : p.border,
          opacity: pressed ? 0.86 : 1,
          transform: [{ scale: pressed ? 0.992 : 1 }],
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        Platform.OS === 'web' ? ({ cursor: inactive ? 'default' : 'pointer' } as any) : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={inactive ? colors.inkSoft : p.fg} />
      ) : icon ? (
        <Icon name={icon} size={s.icon} color={inactive ? colors.inkMuted : p.fg} />
      ) : null}
      <View style={{ flexShrink: 1, alignItems: align === 'center' ? 'center' : 'flex-start' }}>
        <AppText
          variant={labelVariant}
          color={inactive ? colors.inkSoft : p.fg}
          align={align === 'center' ? 'center' : 'left'}
        >
          {label}
        </AppText>
        {sublabel ? (
          <AppText variant="caption" color={inactive ? colors.inkMuted : p.sub} align={align === 'center' ? 'center' : 'left'} style={{ marginTop: 2 }}>
            {sublabel}
          </AppText>
        ) : null}
      </View>
      {rightIcon && !loading ? (
        <Icon name={rightIcon} size={s.icon} color={inactive ? colors.inkMuted : p.fg} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
});
