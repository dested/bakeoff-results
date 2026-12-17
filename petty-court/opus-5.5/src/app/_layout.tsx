import { AlfaSlabOne_400Regular } from '@expo-google-fonts/alfa-slab-one';
import {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initSfx, unlockAudio } from '@/audio/sfx';
import { FilmDirector } from '@/film/Director';
import { initStore, IS_FILM } from '@/store/store';
import { flash, rumble } from '@/ui/feedback';
import { C } from '@/ui/theme';
import { ToastHost } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    AlfaSlabOne_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    SpecialElite_400Regular,
    PermanentMarker_400Regular,
  });
  const [storeReady, setStoreReady] = useState(false);

  useEffect(() => {
    initStore()
      .catch(() => {})
      .finally(() => setStoreReady(true));
    initSfx().catch(() => {});
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'Roo Court';
      const html = document.documentElement;
      html.style.background = C.paper;
      document.body.style.background = C.paper;
      // no rubber-band / text selection / long-press menus: it should feel like an app
      const st = document.createElement('style');
      st.textContent = `html,body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
input,textarea{-webkit-user-select:text;user-select:text}
*:focus{outline:none}
::-webkit-scrollbar{display:none}
#root{max-width:520px;margin:0 auto;box-shadow:0 0 0 1px rgba(0,0,0,.04)}`;
      document.head.appendChild(st);
      const unlock = () => unlockAudio();
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('touchstart', unlock, true);
    }
  }, []);

  const ready = (fontsLoaded || !!fontError) && storeReady;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.mustard }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: C.ink, overflow: 'hidden' }}>
        <Animated.View style={{ flex: 1, backgroundColor: C.paper, transform: [{ translateX: rumble }, { translateY: Animated.multiply(rumble, 0.35) }] }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: C.paper },
              animation: 'slide_from_right',
            }}>
            <Stack.Screen name="index" options={{ animation: 'fade' }} />
            <Stack.Screen name="file" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
            <Stack.Screen name="verdict/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: C.stage } }} />
            <Stack.Screen name="share/[id]" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
          <ToastHost />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: flash }]} />
        {IS_FILM ? <FilmDirector /> : null}
      </View>
    </SafeAreaProvider>
  );
}
