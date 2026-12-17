import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { CourtProvider } from '../src/state/store'
import { ShakeHost } from '../src/ui/ShakeHost'
import { C } from '../src/theme'
import { FILM } from '../src/film/mode'
import { FilmDirector } from '../src/film/FilmDirector'
import { useEffect, useState } from 'react'
import { initAudio } from '../src/audio/sound'
import { Platform } from 'react-native'

export default function Root() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
    initAudio()
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const unlock = () => {
        const ev = new Event('petty-unlock')
        window.dispatchEvent(ev)
      }
      window.addEventListener('pointerdown', unlock, { once: true })
      window.addEventListener('keydown', unlock, { once: true })
    }
  }, [])

  return (
    <SafeAreaProvider>
      <CourtProvider filmMode={FILM}>
        <ShakeHost>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: C.paper },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="docket" />
            <Stack.Screen name="book" />
            <Stack.Screen name="crew" />
            <Stack.Screen name="file" options={{ presentation: 'modal' }} />
            <Stack.Screen name="rules" options={{ presentation: 'modal' }} />
            <Stack.Screen name="trial/[id]" options={{ presentation: 'fullScreenModal' }} />
            <Stack.Screen name="share/[id]" options={{ presentation: 'modal' }} />
          </Stack>
        </ShakeHost>
        {FILM && mounted ? <FilmDirector /> : null}
      </CourtProvider>
    </SafeAreaProvider>
  )
}