import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { hydrate, isFilm, setForcedOffline, startSync, useStore } from '../lib/store';
import { sfx } from '../lib/sfx';
import { useColors } from '../theme';
import { announce, LiveRegion } from '../ui/kit';
import { Mark } from '../ui/Mark';
import { ToastHost, toast, ToastSpec } from '../ui/Toast';
import { PhotoViewer } from '../ui/PhotoViewer';
import { incoming, success } from '../lib/feedback';
import { CameraStandIn } from '../standin/CameraStandIn';
import { Film } from '../film/Film';
import { registerOfflineShell } from '../lib/shell';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Notices things that happen while the person is looking elsewhere, and says so. */
function Watchers() {
  const lastSent = useStore((s) => s.lastSentClientId);
  const claims = useStore((s) => s.account.claims);
  const seen = useRef<Map<string, number> | null>(null);
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  // Nothing slides over the insurance card while someone else is reading it: notes wait until it is closed.
  const held = useRef<ToastSpec[]>([]);
  const say = (t: ToastSpec) => {
    if (pathRef.current.startsWith('/card')) held.current.push(t);
    else toast(t);
  };
  useEffect(() => {
    if (path.startsWith('/card') || !held.current.length) return;
    const next = held.current[held.current.length - 1];
    held.current = [];
    const t = setTimeout(() => toast(next), 500);
    return () => clearTimeout(t);
  }, [path]);

  useEffect(() => {
    if (!lastSent) return;
    success();
    // The screen after "Send" already says it in large letters.
    if (pathRef.current.startsWith('/report/done')) return;
    say({
      icon: 'check-circle',
      tone: 'good',
      title: 'Your claim was sent',
      detail: 'Harbor & Pine has it now.',
      onPress: () => router.push({ pathname: '/claims/[id]', params: { id: lastSent } } as any),
    });
  }, [lastSent]);

  useEffect(() => {
    const counts = new Map<string, number>();
    for (const c of claims) counts.set(c.id, c.messages.filter((m) => m.from === 'adjuster').length);
    const before = seen.current;
    seen.current = counts;
    if (!before) return;
    for (const c of claims) {
      const was = before.get(c.id);
      const now = counts.get(c.id) ?? 0;
      if (was !== undefined && now > was) {
        const last = [...c.messages].reverse().find((m) => m.from === 'adjuster');
        incoming();
        // Already looking at this claim? The message is on the screen; a sound is enough.
        const here = decodeURIComponent(pathRef.current);
        // (The screen after "Send" also changes to say so by itself.)
        if (here.startsWith('/report/done') || (here.startsWith('/claims/') && (here.endsWith('/' + c.id) || (!!c.clientId && here.endsWith('/' + c.clientId))))) {
          if (last) announce(`New message from ${last.name}: ${last.text}`);
          break;
        }
        say({
          icon: 'chat',
          title: `New message from ${last?.name ?? 'your adjuster'}`,
          detail: last ? (last.text.length > 90 ? last.text.slice(0, 88) + '…' : last.text) : undefined,
          onPress: () => router.push({ pathname: '/claims/[id]', params: { id: c.clientId && claimKeyFor(c.clientId) ? c.clientId : c.id } } as any),
        });
        break;
      }
    }
  }, [claims]);
  return null;
}

function claimKeyFor(clientId: string) {
  // claims filed on this phone are addressed by the id the phone gave them
  return clientId;
}

export default function Root() {
  const c = useColors();
  const hydrated = useStore((s) => s.hydrated);
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold: require('@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf'),
    Fraunces_500Medium: require('@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf'),
    AtkinsonHyperlegible_400Regular: require('@expo-google-fonts/atkinson-hyperlegible/400Regular/AtkinsonHyperlegible_400Regular.ttf'),
    AtkinsonHyperlegible_700Bold: require('@expo-google-fonts/atkinson-hyperlegible/700Bold/AtkinsonHyperlegible_700Bold.ttf'),
  });
  const ready = hydrated && (fontsLoaded || !!fontError);
  // The film opens on the mark for a breath, the way the app opens on a phone.
  const [held, setHeld] = useState(isFilm);
  useEffect(() => {
    if (!isFilm) return;
    // The evening starts at once: rain on the roof, and no bars.
    setForcedOffline(true);
    sfx.unlock();
    sfx.rain(true, 0.27);
    const t = setTimeout(() => setHeld(false), 1400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    void hydrate().then(() => startSync());
    registerOfflineShell();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = c.bg;
      document.documentElement.lang = 'en';
      // A clear ring for people using a keyboard or switch, and none for touches.
      let el = document.getElementById('hp-focus') as HTMLStyleElement | null;
      if (!el) {
        el = document.createElement('style');
        el.id = 'hp-focus';
        document.head.appendChild(el);
      }
      el.textContent = `:focus{outline:none}:focus-visible{outline:3px solid ${c.focus};outline-offset:2px}[role=heading]:focus-visible{outline:none}input:focus,textarea:focus{outline:3px solid ${c.focus};outline-offset:1px}`;
    }
  }, [c.bg, c.focus]);

  if (!ready || held) {
    return (
      <View testID="splash" style={{ flex: 1, backgroundColor: '#16382B', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <Mark size={132} tone="paper" />
        {ready ? (
          <Text style={{ fontFamily: 'Fraunces_600SemiBold', fontSize: 30, color: '#F4EEE1' }} accessibilityRole="header">
            Harbor & Pine
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={c.scheme === 'night' ? 'light' : 'dark'} />
        <View nativeID="hp-main" style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="card" options={{ animation: 'fade', gestureEnabled: true }} />
          </Stack>
        </View>
        <Watchers />
        <ToastHost />
        <PhotoViewer />
        <CameraStandIn />
        <LiveRegion />
        {isFilm ? <Film /> : null}
      </View>
    </SafeAreaProvider>
  );
}
