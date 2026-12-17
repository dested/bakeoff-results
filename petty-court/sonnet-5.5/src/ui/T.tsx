import React from 'react';
import { Text, type TextProps } from 'react-native';
import { C, F } from '@/theme';

export interface TProps extends TextProps {
  f?: keyof typeof F;
  size?: number;
  color?: string;
  center?: boolean;
  lh?: number;
  ls?: number;
  upper?: boolean;
}

export function T({ f = 'ui', size = 16, color = C.paper, center, lh, ls, upper, style, children, ...rest }: TProps) {
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: F[f], fontSize: size, color, lineHeight: lh ?? Math.round(size * (f === 'display' ? 1.1 : 1.25)) },
        center && { textAlign: 'center' },
        ls != null && { letterSpacing: ls },
        upper && { textTransform: 'uppercase' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
