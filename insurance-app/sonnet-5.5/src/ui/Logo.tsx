import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Polygon, Rect, Circle } from 'react-native-svg';
import { useTheme } from '../theme';
import { T } from './Text';
import { fonts } from '../theme';
import { useScale } from './scale';

/** The Harbor & Pine mark: a pine of three tiers standing on harbor water, with a lantern-moon. */
export function Mark({ size = 40, mono }: { size?: number; mono?: string }) {
  const t = useTheme();
  const dk = t.scheme === 'dark';
  const left = mono ?? (dk ? '#6FCBA6' : '#1F5A46');
  const right = mono ?? (dk ? '#3E9A78' : '#123D30');
  const water = mono ?? (dk ? '#86C6DB' : '#2E6F84');
  const moon = mono ?? '#F2B134';
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <Rect x="29.5" y="40" width="5" height="14" fill={right} />
      <Polygon points="32,4 42,22 32,17.5 31.6,17.4 31.6,5.1" fill={right} />
      <Polygon points="32,4 32,17.5 22,22" fill={left} />
      <Polygon points="32,13.5 47,35 32,28.5 31.6,28.4 31.6,14.5" fill={right} />
      <Polygon points="32,13.5 32,28.5 17,35" fill={left} />
      <Polygon points="32,23.5 52,48 32,40 31.6,39.9 31.6,24.4" fill={right} />
      <Polygon points="32,23.5 32,40 12,48" fill={left} />
      <Circle cx="50" cy="12" r="4.5" fill={moon} />
      <Path d="M7 54 Q12 50.4 17 54 Q22 57.6 27 54 Q32 50.4 37 54 Q42 57.6 47 54 Q52 50.4 57 54" fill="none" stroke={water} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M17 60 Q22 63.6 27 60 Q32 56.4 37 60 Q42 63.6 47 60" fill="none" stroke={water} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Wordmark({ size = 22 }: { size?: number }) {
  const t = useTheme();
  const s = useScale();
  const fs = size * Math.min(s, 1.5);
  return (
    <T v="body" style={{ fontFamily: fonts.display, fontSize: fs, lineHeight: fs * 1.15, color: t.heading }} aria-label="Harbor and Pine">
      Harbor{' '}
      <T v="body" style={{ fontFamily: fonts.displayItalic, fontSize: fs, lineHeight: fs * 1.15, color: t.scheme === 'dark' ? '#F2B134' : '#B87A00' }}>
        &amp;
      </T>{' '}
      Pine
    </T>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible aria-label="Harbor and Pine">
      <Mark size={size} />
      <Wordmark size={size * 0.62} />
    </View>
  );
}
