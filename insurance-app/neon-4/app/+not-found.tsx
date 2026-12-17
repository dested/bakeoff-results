import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { FONTS, PALETTE } from '@/src/theme/tokens';
import { BigButton } from '@/src/components/BigButton';

export default function NotFoundScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Page not found</Text>
      <Text style={styles.body}>
        Let&apos;s get you right back to your Harbor &amp; Pine home screen.
      </Text>
      <BigButton label="Back to Home" onPress={() => router.replace('/(tabs)')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 26,
    color: PALETTE.ink,
  },
  body: {
    fontFamily: FONTS.body,
    fontSize: 16,
    color: PALETTE.inkSecondary,
  },
});
