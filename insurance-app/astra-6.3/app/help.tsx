import { useState } from 'react'
import { Linking, View } from 'react-native'
import { Phone, Type, MessageCircle } from '../src/icons'
import { router } from 'expo-router'
import { Button, Choice, H, Notice, Page, panel, Sub, T } from '../src/ui'
import { update, useData, web } from '../src/store'
export function Call({ emergency = false }: { emergency?: boolean }) {
  const [show, setShow] = useState(false)
  const number = emergency ? '911' : '218-555-0146'
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={'Call ' + number}
        icon={Phone}
        onPress={() =>
          web ? setShow(!show) : Linking.openURL('tel:' + number).catch(() => setShow(true))
        }
      />
      {show && (
        <Notice icon={Phone}>
          {emergency
            ? 'Use your phone to dial 911 now. This browser can’t place emergency calls.'
            : 'Dial 218-555-0146 on a phone. For this demo, you can reach Lena in Claims.'}
        </Notice>
      )}
    </View>
  )
}
export default function Help() {
  const { large } = useData()
  return (
    <Page title="Help & settings" right={<></>}>
      <View style={panel}>
        <H>We’re here 24 hours a day</H>
        <T>Call for roadside assistance, a tow or help with a claim.</T>
        <Call />
        <Button
          variant="white"
          label="Message your adjuster"
          icon={MessageCircle}
          onPress={() => router.push('/claims')}
        />
      </View>
      <Notice warm>If anyone is hurt or in danger, get to safety and call 911 first.</Notice>
      <Choice
        label="Larger text"
        icon={Type}
        selected={large}
        detail={large ? 'On · Tap for standard size' : 'Increase text throughout the app'}
        onPress={() => update({ large: !large })}
      />
      <View style={panel}>
        <H>June Miller</H>
        <Sub>18 Birch Lane, Grand Marais, MN</Sub>
        <Sub>Member since 2012</Sub>
      </View>
    </Page>
  )
}
