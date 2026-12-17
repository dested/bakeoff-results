import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Theme, useTheme } from '../theme';
import { useScale } from './scale';

export function Icon({ name, size = 24, color, grow = true }: { name: string; size?: number; color?: keyof Theme | string; grow?: boolean }) {
  const theme = useTheme();
  const scale = useScale();
  const c = color ? ((theme as any)[color] ?? color) : theme.ink;
  const s = grow ? size * Math.min(scale, 1.6) : size;
  return (
    <MaterialCommunityIcons
      name={name as any}
      size={s}
      color={c as string}
      // decorative: the label next to it says everything
      {...({ 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no' } as any)}
    />
  );
}
export const iconFont = MaterialCommunityIcons.font;
