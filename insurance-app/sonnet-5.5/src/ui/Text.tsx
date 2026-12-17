import React from 'react';
import { Platform, Text as RNText, TextProps, TextStyle, StyleProp } from 'react-native';
import { fonts, Theme, useTheme } from '../theme';
import { useScale } from './scale';

export type Variant = 'display' | 'title' | 'heading' | 'body' | 'bodyBold' | 'label' | 'small' | 'tiny' | 'amount' | 'mono' | 'cardBig' | 'cardMid' | 'section';

const V: Record<Variant, { size: number; lh: number; font: string; color?: keyof Theme }> = {
  display: { size: 34, lh: 40, font: fonts.display, color: 'heading' },
  title: { size: 27, lh: 33, font: fonts.display, color: 'heading' },
  heading: { size: 20, lh: 26, font: fonts.bold },
  body: { size: 18, lh: 26, font: fonts.body },
  bodyBold: { size: 18, lh: 26, font: fonts.bold },
  label: { size: 16, lh: 22, font: fonts.bold },
  small: { size: 15, lh: 21, font: fonts.body, color: 'inkSoft' },
  tiny: { size: 14, lh: 18, font: fonts.body, color: 'inkSoft' },
  amount: { size: 44, lh: 50, font: fonts.displayBold, color: 'heading' },
  mono: { size: 17, lh: 24, font: fonts.bold },
  cardBig: { size: 30, lh: 36, font: fonts.bold },
  section: { size: 22, lh: 28, font: fonts.display, color: 'heading' },
  cardMid: { size: 25, lh: 30, font: fonts.bold },
};

export interface TProps extends Omit<TextProps, 'style'> {
  v?: Variant;
  color?: keyof Theme | string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  h?: 1 | 2 | 3; // heading level for screen readers
  /** do not grow with the text-size setting (tab labels etc.) */
  maxScale?: number;
}

export function T({ v = 'body', color, align, style, h, maxScale, children, ...rest }: TProps) {
  const theme = useTheme();
  const scale0 = useScale();
  // big headlines stop growing at 1.6x so a word never breaks in half; body text keeps growing
  const cap = maxScale ?? (v === 'display' || v === 'title' || v === 'amount' || v === 'section' ? 1.6 : undefined);
  const scale = cap ? Math.min(scale0, cap) : scale0;
  const spec = V[v];
  const col = color ? ((theme as any)[color] ?? color) : spec.color ? (theme as any)[spec.color] : theme.ink;
  const ex: any = {};
  if (h) {
    ex.role = 'heading';
    ex['aria-level'] = h;
  }
  const mono: any = v === 'mono' ? { letterSpacing: 0.5 } : null;
  const wrap: any = Platform.OS === 'web' ? { overflowWrap: 'anywhere' } : null; // a long number or word wraps instead of running off the screen (web)
  return (
    <RNText
      {...rest}
      {...ex}
      maxFontSizeMultiplier={2.6}
      style={[
        {
          fontFamily: spec.font,
          fontSize: spec.size * scale,
          lineHeight: spec.lh * scale,
          color: col as string,
          textAlign: align,
        },
        mono,
        wrap,
        style,
      ]}
    >
      {children}
    </RNText>
  );
}
