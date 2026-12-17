import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Slot } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { initialize, web, film } from '../src/store'
import { paper } from '../src/ui'

export default function Layout() {
  const [fonts, error] = useFonts({
    normal: require('@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf'),
    medium: require('@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf'),
    semi: require('@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf'),
    bold: require('@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf'),
    book: require('@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf'),
    title: require('@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf'),
  })
  const [ready, setReady] = useState(false)
  useEffect(() => {
    initialize().then(() => setReady(true))
    if (web) {
      document.title = 'Harbor & Pine'
      const style = document.createElement('style')
      style.textContent =
        'body{background:#E6EBE5} *{scrollbar-width:none;overflow-wrap:anywhere!important} [role="heading"]{outline:none} svg{flex-shrink:0} button div[dir="auto"]{white-space:pre-line} [role="button"]{touch-action:manipulation} [role="button"]:focus-visible{outline:3px solid #BE572C;outline-offset:-3px} ::selection{background:#FFD687}'
      style.textContent +=
        ' @media(prefers-reduced-motion:no-preference){[role="button"]{transition:background-color 150ms,opacity 90ms,transform 90ms} [data-testid="page-body"]{animation:appear 220ms ease-out} @keyframes appear {from{opacity:.4;transform:translateY(6px)} to{opacity:1;transform:none}}}'
      document.head.append(style)
      if (film) style.textContent += ' [role="button"]:focus-visible{outline:none}'
      return () => style.remove()
    }
  }, [])
  useEffect(() => {
    if (ready && fonts && film) require('../src/film').play()
  }, [ready, fonts])
  if (!ready || !(fonts || error)) return null
  return (
    <View style={{ flex: 1, backgroundColor: paper, maxWidth: 550, width: '100%', alignSelf: 'center' }}>
      <StatusBar style="dark" />
      <Slot />
    </View>
  )
}
