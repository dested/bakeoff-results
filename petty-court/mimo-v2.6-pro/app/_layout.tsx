import {
  Fraunces_600SemiBold,
  Fraunces_600SemiBold_Italic,
  Fraunces_700Bold,
  Fraunces_900Black,
  useFonts,
} from '@expo-google-fonts/fraunces';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { onHaptic } from '../lib/haptics';
import { StoreProvider } from '../lib/store';
import { colors } from '../lib/theme';
import { unlockAudio, unlockAudioOnGesture, warmAudio } from '../lib/audio';

function HapticShell({ children }: { children: React.ReactNode }) {
  const shake = useSharedValue(0);
  useEffect(() => {
    return onHaptic((kind) => {
      const strength = kind === 'heavy' || kind === 'error' ? 1 : kind === 'success' ? 0.7 : kind === 'warning' ? 0.6 : 0.32;
      shake.value = 0;
      shake.value = withSequence(
        withTiming(strength, { duration: 28 }),
        withTiming(-strength * 0.7, { duration: 28 }),
        withTiming(strength * 0.35, { duration: 24 }),
        withTiming(0, { duration: 36 })
      );
    });
  }, [shake]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value * 3.2 }, { translateY: shake.value * 1.4 }],
  }));
  return <Animated.View style={[styles.root, style]}>{children}</Animated.View>;
}

export default function RootLayout() {
  const [loaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_600SemiBold_Italic,
    Fraunces_700Bold,
    Fraunces_900Black,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    unlockAudioOnGesture();
    void warmAudio();
    unlockAudio();
    const t = setInterval(() => unlockAudio(), 800);
    const stop = setTimeout(() => clearInterval(t), 8000);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, []);

  if (!loaded) {
    return <View style={{ flex: 1, backgroundColor: colors.wood }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StoreProvider>
          <HapticShell>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: colors.parchment },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="file" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="trial/[id]" />
              <Stack.Screen name="sentence/[id]" />
              <Stack.Screen name="record" />
              <Stack.Screen name="share/[id]" />
              <Stack.Screen name="charter" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            </Stack>
          </HapticShell>
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.parchment,
  },
});
