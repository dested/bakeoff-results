import '../lib/store'; // installs window.__app and starts the sync/outbox loops before anything renders
import React, { useEffect } from 'react';
import { Platform, View, useColorScheme } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { Fraunces_500Medium_Italic } from '@expo-google-fonts/fraunces/500Medium_Italic';
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { iconFont } from '../ui/Icon';
import { SignalBanner, ToastHost } from '../ui/Chrome';
import { FilmLayer } from '../film/FilmLayer';
import { useTheme } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function injectWebCss() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById('hp-css')) return;
  const el = document.createElement('style');
  el.id = 'hp-css';
  el.textContent = `
    html, body { height: 100%; overscroll-behavior: none; -webkit-text-size-adjust: 100%; }
    body { margin: 0; }
    *:focus-visible { outline: 3px solid #0A4F66 !important; outline-offset: 2px; box-shadow: 0 0 0 6px #FFFFFF; border-radius: 6px; }
    @media (prefers-color-scheme: dark) { *:focus-visible { outline-color: #9FD6E8 !important; box-shadow: 0 0 0 6px #0E1815; } }
    [role="button"] { cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
    [tabindex="-1"]:focus-visible { outline: none !important; box-shadow: none !important; }
    input, textarea { outline: none; }
    @media (prefers-reduced-motion: reduce) { * { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; } }
  `;
  document.head.appendChild(el);
}
injectWebCss();

// Keep the app itself on the phone so it opens with no signal.
function registerOffline() {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const go = () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        setTimeout(() => {
          try {
            const urls = new Set<string>(['/']);
            performance.getEntriesByType('resource').forEach((r) => {
              const u = new URL(r.name);
              if (u.origin === location.origin && !u.pathname.startsWith('/api/') && !u.pathname.endsWith('/sw.js')) urls.add(u.pathname + u.search);
            });
            document.querySelectorAll('link[rel~=icon]').forEach((l) => urls.add((l as HTMLLinkElement).getAttribute('href') || '/'));
            reg.active?.postMessage({ type: 'precache', urls: Array.from(urls) });
          } catch {}
        }, 2500);
      })
      .catch(() => {});
  };
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
}
registerOffline();

function Shell() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <SignalBanner />
      <ToastHost />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: Platform.OS === 'web' ? 'none' : 'default' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="claim/new" options={{ gestureEnabled: false }} />
        </Stack>
      </View>
      <FilmLayer />
    </View>
  );
}

export default function Root() {
  const scheme = useColorScheme();
  const [loaded, err] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_500Medium_Italic,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    ...(iconFont as any),
  });
  useEffect(() => {
    if (loaded || err) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, err]);
  if (!loaded && !err) return <View style={{ flex: 1, backgroundColor: scheme === 'dark' ? '#0E1815' : '#F4EFE6' }} />;
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}
