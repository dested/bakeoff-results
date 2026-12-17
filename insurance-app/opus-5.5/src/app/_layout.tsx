import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toast } from '../components/Toast';
import { FilmLayer } from '../film/FilmLayer';
import { isFilm } from '../lib/env';
import { useTheme } from '../theme';
import { Mark } from '../ui';

export default function RootLayout() {
  const { c, mode } = useTheme();
  const [loaded] = useFonts({
    Fraunces_600SemiBold: require('@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf'),
    Fraunces_700Bold: require('@expo-google-fonts/fraunces/700Bold/Fraunces_700Bold.ttf'),
    AtkinsonHyperlegibleNext_400Regular: require('@expo-google-fonts/atkinson-hyperlegible-next/400Regular/AtkinsonHyperlegibleNext_400Regular.ttf'),
    AtkinsonHyperlegibleNext_600SemiBold: require('@expo-google-fonts/atkinson-hyperlegible-next/600SemiBold/AtkinsonHyperlegibleNext_600SemiBold.ttf'),
    AtkinsonHyperlegibleNext_700Bold: require('@expo-google-fonts/atkinson-hyperlegible-next/700Bold/AtkinsonHyperlegibleNext_700Bold.ttf'),
  });
  // Never let a slow font keep someone from their card.
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 2500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = c.bg;
      document.body.style.backgroundColor = c.bg;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', c.bg);
    }
  }, [c.bg]);

  if (!loaded && !timedOut) {
    return (
      <View style={{ flex: 1, backgroundColor: '#16342A', alignItems: 'center', justifyContent: 'center' }}>
        <Mark size={96} tree="#F4EFE4" water="#8FB9A8" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.bg },
            animation: Platform.OS === 'web' ? 'none' : 'default',
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="report" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="card" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="camera" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="pay" options={{ presentation: 'modal' }} />
        </Stack>
        <Toast />
        {isFilm ? <FilmLayer /> : null}
      </View>
    </SafeAreaProvider>
  );
}
