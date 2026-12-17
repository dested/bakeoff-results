import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStoreProvider } from '@/src/state/AppStore';
import { PALETTE } from '@/src/theme/tokens';
import { FilmDirector } from '@/src/film/FilmDirector';

// Ensure the offline engine attaches window.__app immediately on module load
import '@/src/state/offlineEngine';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold: require('../assets/fonts/Fraunces_600SemiBold.ttf'),
    Fraunces_700Bold: require('../assets/fonts/Fraunces_700Bold.ttf'),
    AtkinsonHyperlegibleNext_400Regular: require('../assets/fonts/AtkinsonHyperlegibleNext_400Regular.ttf'),
    AtkinsonHyperlegibleNext_500Medium: require('../assets/fonts/AtkinsonHyperlegibleNext_500Medium.ttf'),
    AtkinsonHyperlegibleNext_600SemiBold: require('../assets/fonts/AtkinsonHyperlegibleNext_600SemiBold.ttf'),
    AtkinsonHyperlegibleNext_700Bold: require('../assets/fonts/AtkinsonHyperlegibleNext_700Bold.ttf'),
    IBMPlexMono_500Medium: require('../assets/fonts/IBMPlexMono_500Medium.ttf'),
    IBMPlexMono_600SemiBold: require('../assets/fonts/IBMPlexMono_600SemiBold.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.splashFill} />;
  }

  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <StatusBar style="dark" />
        <View style={styles.root}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: PALETTE.birchPaper },
              animation: Platform.OS === 'web' ? 'fade' : 'slide_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="card"
              options={{
                headerShown: false,
                presentation: 'fullScreenModal',
                animation: 'fade',
              }}
            />
            <Stack.Screen
              name="report"
              options={{
                headerShown: false,
                presentation: 'modal',
              }}
            />
            <Stack.Screen name="claim/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="policy/[id]" options={{ headerShown: false }} />
          </Stack>
          <FilmDirector />
        </View>
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashFill: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
  },
  root: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
  },
});
