import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BUNDLED_ASSETS } from '@/src/services/photos';
import { FONTS, PALETTE } from '@/src/theme/tokens';

interface AdjusterAvatarProps {
  avatarKey?: string;
  initials: string;
  size?: number;
}

export function AdjusterAvatar({ avatarKey, initials, size = 48 }: AdjusterAvatarProps) {
  const src = avatarKey ? BUNDLED_ASSETS[avatarKey] : null;
  if (src) {
    return (
      <Image
        source={src}
        style={[
          styles.img,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text style={styles.initials}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  img: {
    borderWidth: 2,
    borderColor: PALETTE.birchBorder,
    backgroundColor: PALETTE.pineSoft,
  },
  fallback: {
    backgroundColor: PALETTE.pineDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.inkOnDark,
    fontSize: 16,
  },
});
