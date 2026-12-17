import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { StoreProvider } from "@/store";
import { Film } from "@/film";
import { C } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    LilitaOne: require("@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2"),
    SpaceGrotesk: require("@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff2"),
    SpaceGrotesk500: require("@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2"),
    SpaceGroteskBold: require("@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2"),
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <StoreProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: C.bg },
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="file" />
          <Stack.Screen name="case/[id]" />
          <Stack.Screen name="trial/[id]" />
          <Stack.Screen name="record" />
          <Stack.Screen name="friend/[id]" />
          <Stack.Screen name="share/[id]" />
        </Stack>
        <Film />
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
