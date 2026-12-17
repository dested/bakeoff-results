import { useState } from 'react'
import { Image, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { ArrowLeft, CheckCircle2, Moon, Sun, WifiOff } from '../src/icons'
import { goBack, Logo, Tap, T, pad, row, Rule, green, ink, muted } from '../src/ui'
import { art, ids, insYear, items } from '../src/info'
import { useStatus } from '../src/store'
export default function Card() {
  const [dark, toggle] = useState(false)
  const { offline } = useStatus()
  const { top, bottom } = useSafeAreaInsets()
  const color = dark ? 'white' : ink,
    secondary = dark ? '#C5DED5' : muted,
    Icon = dark ? Sun : Moon
  const info = (label: string, value: string, size = 22) => (
    <View style={{ gap: 2, flexShrink: 1 }}>
      <T size={15} color={secondary} weight="medium">
        {label}
      </T>
      <T size={size} color={color} weight="bold">
        {value}
      </T>
    </View>
  )
  return (
    <View style={{ flex: 1, paddingTop: top, backgroundColor: '#092D25' }}>
      <StatusBar style="light" />
      <View
        style={{
          ...pad,
          ...row,
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          paddingTop: 14,
          paddingBottom: 16,
        }}
      >
        <Tap label="Back" id="back" onPress={goBack} style={{ ...row, gap: 7 }}>
          <ArrowLeft color="white" />
          <T color="white" weight="semi">
            Back
          </T>
        </Tap>
        <Tap
          label={dark ? 'Light card' : 'Night mode'}
          id="night"
          onPress={() => toggle(!dark)}
          style={{
            ...row,
            paddingHorizontal: 14,
            borderRadius: 30,
            backgroundColor: '#235044',
            gap: 8,
            flexShrink: 1,
          }}
        >
          <Icon size={20} color="white" />
          <T weight="semi" color="white">
            {dark ? 'Light card' : 'Night mode'}
          </T>
        </Tap>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 17, paddingBottom: bottom + 20, gap: 22 }}>
        <View
          style={{
            borderRadius: 23,
            overflow: 'hidden',
            backgroundColor: dark ? '#101D1B' : 'white',
            borderWidth: dark ? 1 : 0,
            borderColor: '#B3D9CD',
          }}
        >
          <View style={{ padding: 22, gap: 19 }}>
            <Logo color={dark ? 'white' : green} />
            <View style={{ gap: 8 }}>
              <T head size={24} weight="bold" color={color}>
                Auto insurance card
              </T>
              <T color={secondary} size={16}>
                Minnesota · Proof of liability coverage
              </T>
            </View>
            <Rule />
            {info('Policy number', ids.auto, 29)}
            {info('Insured driver', 'June Miller')}
            {info('Vehicle', items.auto)}
            {info('Vehicle identification number', '4S4BTACC7N3126483', 20)}
            <View style={{ ...row, flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {info('Effective', 'Jan 1, ' + insYear, 19)}
              {info('Expires', 'Jan 1, ' + (insYear + 1), 19)}
            </View>
            <Rule />
            {info('Harbor & Pine Insurance · 24 hours', '(218) 555-0146', 19)}
          </View>
          <View style={{ height: 104, overflow: 'hidden' }}>
            <Image
              source={art.lake}
              resizeMode="stretch"
              style={{
                position: 'absolute',
                bottom: -3,
                width: '100%',
                height: 188,
                opacity: dark ? 0.55 : 1,
              }}
            />
          </View>
        </View>
        <View style={{ ...row, justifyContent: 'center' }}>
          {offline ? <WifiOff color="#DAEAE1" size={20} /> : <CheckCircle2 color="#DAEAE1" size={20} />}
          <T size={16} color="#DAEAE1">
            {offline ? 'Offline · Saved on this phone' : 'Available offline'}
          </T>
        </View>
      </ScrollView>
    </View>
  )
}
