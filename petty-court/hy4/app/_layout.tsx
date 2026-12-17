import * as Font from 'expo-font';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View } from 'react-native';
import { FilmProvider } from '../src/film';
import { StoreProvider } from '../src/store';
import { C, F } from '../src/theme';
import { HapticFlash, T } from '../src/ui';

export default function RootLayout() {
  React.useEffect(() => {
    Font.loadAsync({
      [F.display]: require('../assets/fonts/Display.ttf'),
      [F.serif]: require('../assets/fonts/Serif.ttf'),
      [F.mono]: require('../assets/fonts/Mono.ttf'),
      [F.body]: require('../assets/fonts/Body.ttf'),
    }).catch(() => {});
  }, []);
  return (
    <StoreProvider>
      <FilmProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ink }, animation: 'fade' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="case/[id]" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="verdict/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="poster/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="rules" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
        <HapticFlash />
      </FilmProvider>
    </StoreProvider>
  );
}
