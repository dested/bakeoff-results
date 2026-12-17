import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '@/art/icons';
import { C, F, R } from '@/theme';
import { T } from './T';
import { Tap, type TapProps } from './Tap';

const TONES = {
  gold: { bg: C.gold, fg: C.ink, edge: C.gold2 },
  paper: { bg: C.paper, fg: C.ink, edge: C.paper3 },
  red: { bg: C.red, fg: C.white, edge: C.red2 },
  green: { bg: C.green, fg: C.ink, edge: C.green2 },
  plum: { bg: C.plum3, fg: C.paper, edge: C.plum0 },
  ink: { bg: C.ink, fg: C.paper, edge: C.plum0 },
  teal: { bg: C.teal, fg: C.ink, edge: '#1E8E99' },
  pink: { bg: C.pink, fg: C.ink, edge: '#C94B7C' },
} as const;
export type Tone = keyof typeof TONES;

export interface BtnProps extends Omit<TapProps, 'style' | 'children'> {
  label: string;
  tone?: Tone;
  icon?: IconName;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  sub?: string;
  style?: StyleProp<ViewStyle>;
  grow?: boolean;
}

const SIZES = { sm: { h: 40, px: 14, fs: 15, ic: 18 }, md: { h: 50, px: 18, fs: 17, ic: 20 }, lg: { h: 58, px: 22, fs: 20, ic: 24 }, xl: { h: 72, px: 26, fs: 26, ic: 30 } };

export function Btn({ label, tone = 'gold', icon, size = 'md', sub, style, grow, ...tap }: BtnProps) {
  const t = TONES[tone];
  const z = SIZES[size];
  const display = size === 'xl' || size === 'lg';
  return (
    <Tap
      {...tap}
      wrapStyle={grow ? { flexGrow: 1, flexBasis: 0 } : undefined}
      style={(pressed) => [
        {
          minHeight: z.h,
          paddingHorizontal: z.px,
          borderRadius: R.lg,
          backgroundColor: t.bg,
          borderWidth: 3,
          borderColor: C.ink,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 10,
          transform: [{ translateY: pressed ? 3 : 0 }],
          boxShadow: pressed ? `0px 1px 0px 0px ${C.ink}` : `0px 4px 0px 0px ${C.ink}`,
          opacity: tap.disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={z.ic} color={t.fg} /> : null}
      <View style={{ alignItems: 'center' }}>
        <T f={display ? 'display' : 'uiHeavy'} size={z.fs} color={t.fg} upper={display} ls={display ? 0.5 : 0} lh={z.fs * 1.15}>
          {label}
        </T>
        {sub ? (
          <T f="ui" size={12} color={t.fg} style={{ opacity: 0.75 }}>
            {sub}
          </T>
        ) : null}
      </View>
    </Tap>
  );
}
