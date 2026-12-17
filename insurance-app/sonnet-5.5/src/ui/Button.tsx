import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { feedback } from '../lib/feedback';
import { radius, Theme, useTheme } from '../theme';
import { Icon } from './Icon';
import { T } from './Text';

export type BtnVariant = 'primary' | 'lantern' | 'secondary' | 'danger' | 'quiet' | 'ok' | 'night';

export interface ButtonProps {
  label: string;
  sub?: string;
  icon?: string;
  trailing?: string; // icon name on the right (e.g. chevron-right)
  onPress?: () => void;
  variant?: BtnVariant;
  size?: 'lg' | 'md' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  a11yLabel?: string;
  a11yHint?: string;
  style?: StyleProp<ViewStyle>;
  center?: boolean;
  quietSound?: boolean;
}

function colors(t: Theme, v: BtnVariant) {
  switch (v) {
    case 'primary':
      return { bg: t.brand, fg: t.onBrand, border: t.brand };
    case 'lantern':
      return { bg: t.lantern, fg: t.onLantern, border: t.lantern };
    case 'danger':
      return { bg: t.danger, fg: t.onDanger, border: t.danger };
    case 'ok':
      return { bg: t.okSolid, fg: '#FFFFFF', border: t.okSolid };
    case 'secondary':
      return { bg: t.surface, fg: t.heading, border: t.brand };
    case 'night':
      return { bg: '#0B1311', fg: '#FFFFFF', border: '#FFFFFF' };
    default:
      return { bg: 'transparent', fg: t.brand, border: 'transparent' };
  }
}

export function Button({ label, sub, icon, trailing, onPress, variant = 'primary', size = 'lg', loading, disabled, testID, a11yLabel, a11yHint, style, center, quietSound }: ButtonProps) {
  const t = useTheme();
  const c = colors(t, variant);
  const min = size === 'lg' ? 64 : size === 'md' ? 56 : 48;
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={a11yLabel ?? (sub ? `${label}. ${sub}` : label)}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
      accessibilityHint={a11yHint}
      disabled={off}
      onPress={() => {
        if (!quietSound) feedback.tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          minHeight: min,
          borderRadius: radius.lg,
          paddingVertical: size === 'lg' ? 14 : 10,
          paddingHorizontal: variant === 'quiet' ? 10 : 18,
          backgroundColor: c.bg,
          borderWidth: variant === 'secondary' || variant === 'night' ? 2 : 0,
          borderColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: center === false ? 'flex-start' : 'center',
          gap: 12,
          opacity: off ? 0.55 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={c.fg} /> : icon ? <Icon name={icon} size={size === 'lg' ? 30 : 24} color={c.fg} /> : null}
      <View style={{ flexShrink: 1, alignItems: center === false ? 'flex-start' : 'center' }}>
        <T v={size === 'lg' ? 'bodyBold' : 'label'} color={c.fg} align={center === false ? 'left' : 'center'} style={{ textDecorationLine: variant === 'quiet' ? 'underline' : 'none' }}>
          {label}
        </T>
        {sub ? (
          <T v="small" color={c.fg} align={center === false ? 'left' : 'center'} style={{ opacity: 0.9 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {trailing ? <Icon name={trailing} size={26} color={c.fg} /> : null}
    </Pressable>
  );
}
