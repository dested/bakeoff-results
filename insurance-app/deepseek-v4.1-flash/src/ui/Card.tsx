import React from 'react';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { colors, radius, shadowSoft } from './theme';

type Tone = 'default' | 'warm' | 'sage' | 'amber' | 'coral' | 'plain' | 'pine' | 'dark';

const tones: Record<Tone, { bg: string; border: string }> = {
  default: { bg: colors.surface, border: colors.line },
  warm: { bg: colors.surfaceWarm, border: colors.line },
  sage: { bg: colors.pineMist, border: '#D3E2D8' },
  amber: { bg: colors.amberMist, border: '#F0D9AF' },
  coral: { bg: colors.coralMist, border: '#F1CDBF' },
  plain: { bg: 'transparent', border: 'transparent' },
  pine: { bg: colors.pine, border: colors.pine },
  dark: { bg: colors.nightCard, border: colors.nightLine },
};

export function Card({
  tone = 'default',
  padded = true,
  elevated = true,
  style,
  children,
  ...rest
}: ViewProps & {
  tone?: Tone;
  padded?: boolean;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  return (
    <View
      {...rest}
      style={[
        styles.base,
        { backgroundColor: t.bg, borderColor: t.border, padding: padded ? 20 : 0 },
        elevated && tone !== 'plain' && tone !== 'dark' ? shadowSoft : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
    borderWidth: 1,
  },
});
