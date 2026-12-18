import React from 'react';
import { PixelRatio, Platform, Text, TextProps, TextStyle } from 'react-native';
import { useApp } from '@/state/AppContext';
import { colors, fonts } from './theme';
import type { TextSize } from '@/lib/types';

export type TextVariant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'bodyMedium'
  | 'bodyBold'
  | 'small'
  | 'smallMedium'
  | 'smallBold'
  | 'label'
  | 'button'
  | 'buttonSmall'
  | 'eyebrow'
  | 'caption'
  | 'amount'
  | 'amountSmall'
  | 'serifQuote'
  | 'tab';

const SIZE_SCALE: Record<TextSize, number> = {
  standard: 1,
  large: 1.2,
  largest: 1.45,
};

export function scaleFor(textSize: TextSize): number {
  const base = SIZE_SCALE[textSize] ?? 1;
  const os = Platform.OS === 'web' ? 1 : Math.max(1, Math.min(1.8, PixelRatio.getFontScale()));
  return Math.max(base, os);
}

const variants: Record<TextVariant, TextStyle> = {
  display: { fontFamily: fonts.serifBold, fontSize: 40, lineHeight: 44, letterSpacing: -0.8, color: colors.ink },
  h1: { fontFamily: fonts.serifBold, fontSize: 31, lineHeight: 36, letterSpacing: -0.4, color: colors.ink },
  h2: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, letterSpacing: -0.2, color: colors.ink },
  h3: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: colors.ink },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 25, color: colors.ink },
  bodyBold: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 25, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.inkSoft },
  smallMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.inkSoft },
  smallBold: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.ink },
  label: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23, color: colors.ink },
  button: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.inkOnDark },
  buttonSmall: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.inkOnDark },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  amount: {
    fontFamily: fonts.serifBold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.6,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  amountSmall: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  serifQuote: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 29, color: colors.ink },
  tab: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: colors.inkSoft },
};

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
  children?: React.ReactNode;
};

export function AppText({ variant = 'body', color, align, style, children, ...rest }: AppTextProps) {
  let scale = 1;
  try {
    const app = useApp();
    scale = scaleFor(app.textSize);
  } catch {
    scale = 1;
  }
  const base = variants[variant] ?? variants.body;
  const scaled: TextStyle = {
    ...base,
    fontSize: Math.round((base.fontSize ?? 17) * scale * 10) / 10,
    lineHeight: Math.round((base.lineHeight ?? 24) * scale * 10) / 10,
    letterSpacing: base.letterSpacing ? Math.round(base.letterSpacing * Math.min(scale, 1.25) * 100) / 100 : base.letterSpacing,
    ...(color ? { color } : null),
    ...(align ? { textAlign: align } : null),
  };
  return (
    <Text allowFontScaling={false} {...rest} style={[scaled, style]}>
      {children}
    </Text>
  );
}
