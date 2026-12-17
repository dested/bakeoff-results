import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Fraunces_500Medium_Italic,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
  Fraunces_700Bold_Italic,
  Fraunces_900Black,
  Fraunces_900Black_Italic,
} from '@expo-google-fonts/fraunces';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  DMSans_800ExtraBold,
} from '@expo-google-fonts/dm-sans';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import { CourtProvider } from '@/state/store';
import { C } from '@/theme';
import { initSfx, unlockAudio } from '@/lib/sfx';
import { FilmDirector } from '@/components/FilmDirector';
import { FILM_MODE } from '@/lib/film';

SplashScreen.preventAutoHideAsync().catch(() => {});

function installWebGlobals() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  try {
    document.documentElement.style.height = '100%';
    document.body.style.height = '100%';
    document.body.style.margin = '0';
    document.body.style.backgroundColor = '#D9CCB8';
    document.body.style.overscrollBehavior = 'none';
    (document.body.style as any).WebkitFontSmoothing = 'antialiased';
    let el = document.getElementById('misdemeanor-global-css');
    if (!el) {
      el = document.createElement('style');
      el.id = 'misdemeanor-global-css';
      el.textContent = `
        html, body, #root { height: 100%; }
        body { margin: 0; background: #D9CCB8; }
        #root { display: flex; flex-direction: column; }
        * { -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 0px; height: 0px; }
        ::selection { background: #F6C84A; color: #1C1712; }
        input, textarea { font-family: inherit; }
      `;
      document.head.appendChild(el);
    }
  } catch {}
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_700Bold_Italic,
    Fraunces_900Black,
    Fraunces_900Black_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
  });

  useEffect(() => {
    installWebGlobals();
    initSfx();
    if (Platform.OS === 'web') {
      const onFirst = () => unlockAudio();
      window.addEventListener('pointerdown', onFirst, { passive: true });
      window.addEventListener('keydown', onFirst);
      return () => {
        window.removeEventListener('pointerdown', onFirst);
        window.removeEventListener('keydown', onFirst);
      };
    }
  }, []);

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <CourtProvider>
        <View style={{ flex: 1, backgroundColor: C.paper }}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: C.paper },
              animation: FILM_MODE ? 'none' : 'default',
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="file" options={{ animation: FILM_MODE ? 'none' : 'slide_from_bottom' }} />
            <Stack.Screen name="case/[id]" />
            <Stack.Screen name="record/[id]" />
          </Stack>
          <FilmDirector />
        </View>
      </CourtProvider>
    </SafeAreaProvider>
  );
}
