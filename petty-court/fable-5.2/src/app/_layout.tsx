import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { BowlbyOne_400Regular } from '@expo-google-fonts/bowlby-one';
import { Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { C } from '@/theme';
import { MAX_W } from '@/ui/layout';
import { Curtain, Overlays, ShakeView } from '@/ui/Overlays';
import { S, blankState, changed, loadState, replaceState, setPersist, wipeState } from '@/engine/store';
import * as sim from '@/engine/sim';
import { catchUp, friendSuesYou, friendsGoToCourt, predictTrial, reseed, seedHistory, setPace, tick } from '@/engine/sim';
import { CRIMES } from '@/content/crimes';
import { chargeFromPreset, chargeFromText } from '@/engine/filter';
import { initSound, setMuted } from '@/sound';
import { FILM } from '@/film/targets';
import { FilmDirector } from '@/film/Director';

/**
 * If a screen ever falls over, the app does not show a blank page: the court goes into recess, politely,
 * and offers a way back. (System fonts on purpose: this has to work even if nothing else loaded.)
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
      <Text allowFontScaling={false} style={{ fontSize: 30, fontWeight: '900', color: C.ink, textAlign: 'center' }}>
        COURT IS IN RECESS
      </Text>
      <Text allowFontScaling={false} style={{ fontSize: 16, fontWeight: '600', color: C.ink, textAlign: 'center', marginTop: 10, lineHeight: 22 }}>
        Something fell off the bench. It was not your fault, and nobody is being charged.
      </Text>
      <Pressable onPress={() => retry()} style={{ marginTop: 22, backgroundColor: C.ink, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 26 }}>
        <Text allowFontScaling={false} style={{ fontSize: 17, fontWeight: '900', color: C.yellow }}>
          RESUME THE SESSION
        </Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          await wipeState();
          replaceState(blankState());
          seedHistory();
          retry();
        }}
        style={{ marginTop: 14, padding: 10 }}>
        <Text allowFontScaling={false} style={{ fontSize: 14, fontWeight: '700', color: C.ink, textDecorationLine: 'underline' }}>
          Or start the court over on this phone
        </Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const [fonts, fontError] = useFonts({ BowlbyOne_400Regular, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, SpecialElite_400Regular });
  const [ready, setReady] = useState(false);
  const [curtain, setCurtain] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (FILM.on) {
        // the film always starts from a first launch and never touches saved data
        setPersist(false);
        replaceState(blankState());
        seedHistory();
        reseed(77);
        setPace(0.5);
      } else {
        const had = await loadState();
        if (!had) seedHistory();
        catchUp();
        setMuted(S.muted);
      }
      initSound().catch(() => {});
      // ?debug=1 in a browser: lets a tester summon a lawsuit or jury duty without waiting for the friends
      if (Platform.OS === 'web' && typeof window !== 'undefined' && /[?&]debug=1/.test(window.location.search)) {
        (window as any).__tc = { S: () => S, sueMe: (who?: any, crime?: string) => friendSuesYou(Date.now(), who, crime)?.id, juryDuty: () => friendsGoToCourt(Date.now(), true).id, pace: setPace, poke: changed, predict: predictTrial, sim, CRIMES, chargeFromPreset, chargeFromText };
      }
      if (alive) setReady(true);
    })();
    const iv = setInterval(() => tick(), 200);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, []);

  if ((!fonts && !fontError) || !ready) return <View style={{ flex: 1, backgroundColor: C.yellow }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: '#0D0A1A', alignItems: 'center' }}>
        <ShakeView style={{ flex: 1, width: '100%', maxWidth: MAX_W, overflow: 'hidden', backgroundColor: C.paper, ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as any) : null) }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper }, animation: 'slide_from_right' }}>
            {/* no edge-swipe out of the filing wizard: it has its own steps, and a drawing can start at the edge */}
            <Stack.Screen name="file" options={{ gestureEnabled: false }} />
          </Stack>
          <Overlays />
          {curtain ? <Curtain onDone={() => setCurtain(false)} /> : null}
          {FILM.on ? <FilmDirector /> : null}
        </ShakeView>
      </View>
    </SafeAreaProvider>
  );
}
