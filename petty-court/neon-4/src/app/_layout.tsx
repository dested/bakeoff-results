import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Fraunces_600SemiBold,
  Fraunces_700Bold,
  Fraunces_700Bold_Italic,
  Fraunces_900Black,
} from '@expo-google-fonts/fraunces';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  SpaceMono_400Regular,
  SpaceMono_700Bold,
} from '@expo-google-fonts/space-mono';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FilmOverlay } from '../components/FilmOverlay';
import { subscribeWebHapticPulse } from '../services/haptics';
import { unlockAudio } from '../services/sound';
import { CourtProvider } from '../store/CourtContext';
import { Colors } from '../theme/tokens';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_700Bold_Italic,
    Fraunces_900Black,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    SpaceMono_400Regular,
    SpaceMono_700Bold,
  });

  const pulseX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // Unlock web audio cleanly on first gesture & wire tactile web haptic micro-shake
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onGesture = () => unlockAudio();
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });

    const unsub = subscribeWebHapticPulse((intensity) => {
      const amp = intensity === 'heavy' ? 4 : 2;
      Animated.sequence([
        Animated.timing(pulseX, { toValue: amp, duration: 28, useNativeDriver: true }),
        Animated.timing(pulseX, { toValue: -amp, duration: 28, useNativeDriver: true }),
        Animated.timing(pulseX, { toValue: 0, duration: 30, useNativeDriver: true }),
      ]).start();
    });

    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      unsub();
    };
  }, [pulseX]);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.loadingShell} />;
  }

  return (
    <SafeAreaProvider>
      <CourtProvider>
        <StatusBar style="dark" />
        <View style={styles.outerBackdrop}>
          <Animated.View
            style={[
              styles.phoneFrame,
              { transform: [{ translateX: pulseX }] },
            ]}
          >
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.parchment },
                animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="file"
                options={{
                  presentation: Platform.OS === 'web' ? 'card' : 'modal',
                  animation: Platform.OS === 'web' ? 'none' : 'slide_from_bottom',
                }}
              />
              <Stack.Screen name="case/[id]" />
            </Stack>
            <FilmOverlay />
          </Animated.View>
        </View>
      </CourtProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingShell: {
    flex: 1,
    backgroundColor: Colors.parchment,
  },
  outerBackdrop: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#231A15' : Colors.parchment,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 450 : undefined,
    backgroundColor: Colors.parchment,
    overflow: 'hidden',
    position: 'relative',
  },
});
