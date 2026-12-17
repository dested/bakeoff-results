import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { audioSettings, music, unlockAudio } from '@/audio';
import { FilmDirector } from '@/film/Director';
import { IS_FILM } from '@/film/flag';
import { actions, flushPersist, hydrate, seedOpeningCases, useHydrated, useStore } from '@/store/store';
import { C } from '@/theme';
import { ShakeRoot } from '@/ui/ShakeRoot';
import { Splash } from '@/ui/Splash';
import { ToastHost } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const [fontsLoaded, fontError] = useFonts({
    AlfaSlabOne: require('../../assets/fonts/AlfaSlabOne.ttf'),
    Bricolage500: require('../../assets/fonts/Bricolage500.ttf'),
    Bricolage700: require('../../assets/fonts/Bricolage700.ttf'),
    Bricolage800: require('../../assets/fonts/Bricolage800.ttf'),
    SpecialElite: require('../../assets/fonts/SpecialElite.ttf'),
    PermanentMarker: require('../../assets/fonts/PermanentMarker.ttf'),
  });
  const hydrated = useHydrated();
  const settings = useStore((s) => s.settings);
  const ready = (fontsLoaded || !!fontError) && hydrated;
  const [splash, setSplash] = React.useState(true);

  useEffect(() => {
    hydrate().then(() => {
      if (Object.keys(require('@/store/store').getState().cases).length === 0) seedOpeningCases();
    });
    unlockAudio();
  }, []);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
      if (typeof document !== 'undefined') document.getElementById('boot')?.remove();
    }
  }, [ready]);

  useEffect(() => {
    audioSettings.setSoundEnabled(settings.sound);
    audioSettings.setMusicEnabled(settings.music);
    audioSettings.setHapticsEnabled(settings.haptics);
  }, [settings]);

  useEffect(() => {
    if (!ready) return;
    music.play('lobby');
    actions.tick();
    const iv = setInterval(() => actions.tick(), 4000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') actions.tick();
      else flushPersist();
    });
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.plum }} />;

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: C.plum0, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 480, backgroundColor: C.plum, overflow: 'hidden' }}>
          <StatusBar style="light" />
          <ShakeRoot>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.plum }, animation: 'slide_from_right' }}>
              <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
              <Stack.Screen name="file" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="case/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="appeal/[id]" options={{ animation: 'slide_from_bottom' }} />
            </Stack>
            <ToastHost />
            {IS_FILM && !splash ? <FilmDirector /> : null}
            {splash ? <Splash onDone={() => setSplash(false)} hold={IS_FILM ? 1650 : 1500} /> : null}
          </ShakeRoot>
        </View>
      </View>
    </SafeAreaProvider>
  );
}
