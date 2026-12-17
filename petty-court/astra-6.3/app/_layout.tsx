import { useFonts } from 'expo-font'
import { Slot } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
export default function Layout() {
  const [loaded, error] = useFonts({
    Heavy: require('@expo-google-fonts/caprasimo/400Regular/Caprasimo_400Regular.ttf'),
    Body: require('@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf'),
    Bold: require('@expo-google-fonts/dm-sans/800ExtraBold/DMSans_800ExtraBold.ttf'),
    Black: require('@expo-google-fonts/dm-sans/900Black/DMSans_900Black.ttf'),
  })
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: '#fff6de' }}>{(loaded || error) && <Slot />}</View>
    </SafeAreaProvider>
  )
}
