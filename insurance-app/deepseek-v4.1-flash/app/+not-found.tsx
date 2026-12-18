import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { colors, space } from '@/ui/theme';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <View style={styles.wrap}>
        <View style={styles.icon}>
          <Icon name="compass-outline" size={38} color={colors.pine} />
        </View>
        <AppText variant="eyebrow" color={colors.coralDark} align="center" style={{ marginTop: 18 }}>
          Page not found
        </AppText>
        <AppText variant="h1" align="center" style={{ marginTop: 6 }} accessibilityRole="header">
          This trail ends here.
        </AppText>
        <AppText variant="body" align="center" color={colors.inkSoft} style={{ marginTop: 8, marginBottom: 20 }}>
          The page you were looking for moved or never existed. Nothing on your policy or claims has changed.
        </AppText>
        <Button label="Back to Today" rightIcon="arrow-forward" onPress={() => router.replace('/')} />
        <Button
          label="Call Harbor & Pine"
          variant="ghost"
          size="medium"
          icon="call-outline"
          onPress={() => {
            void Linking.openURL('tel:+15550142042');
          }}
          accessibilityHint="Opens your phone app to call Harbor & Pine"
          style={{ marginTop: 6 }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  wrap: { flex: 1, width: '100%', maxWidth: 520, paddingHorizontal: space.xl, justifyContent: 'center' },
  icon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.pineMist,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
});
