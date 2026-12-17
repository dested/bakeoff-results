import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Platform, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold_Italic, Fraunces_700Bold, Fraunces_900Black } from '@expo-google-fonts/fraunces';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_900Black } from '@expo-google-fonts/dm-sans';
import { CourtProvider, useCourt } from '../src/state/CourtState';
import { initAudio } from '../src/lib/audio';
import { Toast } from '../src/components/UI';
import { FilmDirector } from '../src/components/FilmDirector';
import { C } from '../src/theme';
import { Icon } from '../src/components/Icon';

function AppFrame() {
  const { notice, setNotice } = useCourt();
  return <>
    <StatusBar style="dark"/>
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: C.ink }, gestureEnabled: true }}>
      <Stack.Screen name="index"/>
      <Stack.Screen name="file" options={{ presentation: 'modal', animation: 'slide_from_bottom' }}/>
      <Stack.Screen name="case/[id]"/>
      <Stack.Screen name="records"/>
      <Stack.Screen name="sentences"/>
      <Stack.Screen name="rules" options={{ presentation: 'modal', animation: 'slide_from_bottom' }}/>
      <Stack.Screen name="share/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }}/>
    </Stack>
    <Toast text={notice} visible={!!notice}/>
    <FilmDirector/>
  </>;
}

export default function RootLayout() {
  const [loaded] = useFonts({ Fraunces_600SemiBold_Italic, Fraunces_700Bold, Fraunces_900Black, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_900Black });
  useEffect(() => { void initAudio(); if (Platform.OS === 'web' && typeof document !== 'undefined') { document.title = 'Petty Court — Small crimes. Big justice.'; document.body.style.margin = '0'; document.body.style.background = C.ink; document.documentElement.style.background = C.ink; } }, []);
  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 82, height: 82, borderRadius: 26, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-5deg' }] }}><Icon name="scales" size={46} color={C.ink}/></View><Text style={{ color: C.paper, fontFamily: 'Georgia', fontSize: 24, letterSpacing: 2, marginTop: 22 }}>PETTY COURT</Text><Text style={{ color: C.muted, fontSize: 9, fontWeight: '700', letterSpacing: 2, marginTop: 8 }}>THE TINY GAVEL IS WARMING UP</Text></View>;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><CourtProvider><AppFrame/></CourtProvider></SafeAreaProvider></GestureHandlerRootView>;
}
