import { StyleSheet, Text, View, ViewProps } from 'react-native';
import React from 'react';
import { Face } from './Face';
import { Friend } from '../lib/friends';
import { theme } from '../lib/theme';

type Props = {
  friend?: Friend | null;
  name?: string;
  size?: number;
  style?: any;
} & ViewProps;

export function Avatar({ friend, name, size = 44, style, ...rest }: Props) {
  const label = name || friend?.name;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.bgAlt,
          borderWidth: 2,
          borderColor: theme.gold,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
      {...rest}
    >
      <View style={{ width: size * 0.78, height: size * 0.78, borderRadius: size * 0.39, overflow: 'hidden' }}>
        {friend ? <Face friend={friend} width={size * 0.78} height={size * 0.78} /> : <Glyph size={size} />}
      </View>
      {label && (
        <Text style={{ marginTop: 6, fontSize: 11, fontWeight: '800', color: theme.ink, letterSpacing: 0.6 }}>{label}</Text>
      )}
    </View>
  );
}

function Glyph({ size }: { size: number }) {
  return (
    <Text style={{ fontSize: size * 0.36, textAlign: 'center', color: '#8A859A', fontWeight: '800' as const }}>
      ?
    </Text>
  );
}
