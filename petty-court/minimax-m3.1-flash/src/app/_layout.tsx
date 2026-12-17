import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StatusBar, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Bangers_400Regular } from '@expo-google-fonts/bangers/400Regular';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';

import { CourtProvider } from '@/core/store';
import { palette } from '@/core/theme';
import { primeAudio, installAudioUnlock } from '@/core/sound';
import { FilmDirector, FilmBusProvider } from '@/core/film';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const params = useLocalSearchParams();
  // The film flag is read once: route params change as the court navigates.
  const filmRef = useRef<boolean | null>(null);
  if (filmRef.current === null) {
    const fromUrl =
      typeof window !== 'undefined' && window.location
        ? new URLSearchParams(window.location.search).get('film')
        : null;
    const fromParams = params.film != null ? String(params.film) : null;
    filmRef.current = (fromUrl ?? fromParams) === '1';
  }
  const filmMode = filmRef.current;

  const [fontsLoaded] = useFonts({
    Bangers_400Regular,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_900Black,
  });

  useEffect(() => {
    installAudioUnlock();
    void primeAudio();
  }, []);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      contentStyle: { backgroundColor: palette.ink },
      animation: Platform.OS === 'web' ? ('none' as const) : ('slide_from_right' as const),
    }),
    []
  );

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: palette.ink }} />;
  }

  return (
    <SafeAreaProvider>
      <CourtProvider>
        <FilmBusProvider active={filmMode}>
          <StatusBar barStyle="light-content" />
          <Stack screenOptions={screenOptions}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="file"
              options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="case/[id]" />
            <Stack.Screen name="card/[id]" options={{ presentation: 'modal' }} />
          </Stack>
          {filmMode ? <FilmDirector /> : null}
        </FilmBusProvider>
      </CourtProvider>
    </SafeAreaProvider>
  );
}

export const unstable_settings = {
  initialRouteName: '(tabs)',
};
