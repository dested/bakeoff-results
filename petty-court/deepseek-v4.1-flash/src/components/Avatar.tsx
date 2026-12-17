import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { AVATAR_XML, PERSON_BG } from '@/lib/avatars';
import type { PersonId } from '@/lib/types';
import { C } from '@/theme';

interface AvatarProps {
  id: PersonId;
  size?: number;
  shape?: 'circle' | 'squircle';
  ring?: boolean;
  ringColor?: string;
  border?: boolean;
  dim?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Avatar({
  id,
  size = 48,
  shape = 'circle',
  ring = false,
  ringColor = C.ink,
  border = false,
  dim = false,
  style,
}: AvatarProps) {
  const radius = shape === 'circle' ? size / 2 : size * 0.27;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: PERSON_BG[id],
          overflow: 'hidden',
          borderWidth: border ? Math.max(1.6, size * 0.035) : ring ? Math.max(2, size * 0.045) : 0,
          borderColor: ring ? ringColor : C.ink,
          opacity: dim ? 0.55 : 1,
        },
        style,
      ]}
    >
      <SvgXml xml={AVATAR_XML[id]} width={size} height={size} />
    </View>
  );
}

export function AvatarPair({
  left,
  right,
  size = 52,
}: {
  left: PersonId;
  right: PersonId;
  size?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Avatar id={left} size={size} border />
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: C.ink,
          alignItems: 'center',
          justifyContent: 'center',
          marginHorizontal: -7,
          zIndex: 2,
          borderWidth: 2,
          borderColor: C.paper,
        }}
      >
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.butter }} />
      </View>
      <Avatar id={right} size={size} border />
    </View>
  );
}
