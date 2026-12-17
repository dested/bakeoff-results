import React, { useEffect, useRef, useState } from 'react'
import { Keyboard, ScrollView, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Send } from '../src/icons'
import { caseInfo } from '../src/cases'
import { day, clock } from '../src/info'
import { AddPhotos, Photos } from '../src/photos'
import { markRead, sendMessage, useData, useStatus } from '../src/store'
import {
  Badge,
  Button,
  Field,
  Lena,
  Notice,
  Page,
  Sub,
  T,
  Title,
  mint,
  muted,
  panel,
  row,
} from '../src/ui'

export default function Messages() {
  const { id } = useLocalSearchParams<{ id: string }>()
  useData()
  const { offline } = useStatus()
  const { claim: c, messages, needs } = caseInfo(id)
  const [preparing, prepare] = useState(false)
  const [text, set] = useState(''),
    [photos, change] = useState<string[]>([])
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  useEffect(() => {
    markRead(id)
    if (messages.length > 1) {
      const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 180)
      return () => clearTimeout(t)
    }
  }, [messages.length, id])
  if (!c) return <Page title="Claim not found" />
  const send = (value: string) => {
    if (!value.trim() && !photos.length) return
    Keyboard.dismiss()
    if (sendMessage(id, value.trim(), photos)) {
      set('')
      change([])
    }
  }
  return (
    <Page scrollRef={scroll}>
      <View style={row}>
        <Lena size={58} />
        <View style={{ flex: 1, gap: 3 }}>
          <Title size={27}>Lena Brooks</Title>
          <Sub>Adjuster · Claim #{c.number}</Sub>
        </View>
      </View>
      {needs && (
        <Badge
          warm
          label={id === 'roof' ? 'Your turn · Send a roof photo' : 'Your turn · Reply to Lena'}
        />
      )}
      {messages.map((m) => (
        <View
          key={m.id}
          style={{ gap: 6, alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '94%' }}
        >
          <T size={14} weight="semi" color={muted}>
            {m.mine ? 'You' : 'Lena'} · {day(m.time)} · {clock(m.time)}
            {m.mine ? (m.pending ? ' · Waiting to send' : ' · Sent') : ''}
          </T>
          <View
            style={{
              ...panel,
              backgroundColor: m.mine ? mint : 'white',
              padding: 16,
              borderBottomLeftRadius: m.mine ? 20 : 3,
              borderBottomRightRadius: m.mine ? 3 : 20,
            }}
          >
            {!!m.text && <T live>{m.text}</T>}
            {!!m.photos?.length && <Photos photos={m.photos} />}
          </View>
        </View>
      ))}
      {id !== 'paid' && (
        <>
          {needs && c.kind === 'auto' && c.safe === 'yes' && (
            <>
              <Button
                disabled={preparing}
                id="drivable"
                variant="white"
                label="Yes, it’s safe to drive"
                onPress={() => send('Yes, it’s safe to drive.')}
              />
              <Button
                disabled={preparing}
                id="tow"
                variant="white"
                label="I need a tow"
                onPress={() => send('I need a tow, please.')}
              />
            </>
          )}
          <View style={panel}>
            <AddPhotos onBusy={prepare} kind={c.kind} photos={photos} change={change} />
            <Field
              label="Message to Lena"
              value={text}
              maxLength={2000}
              testID="message"
              onChangeText={set}
              placeholder="Write a message…"
              multiline
              style={{ minHeight: 86, textAlignVertical: 'top' }}
            />
            <Button
              label={offline ? 'Save & send when online' : 'Send message'}
              icon={Send}
              id="send"
              onPress={() => send(text)}
              disabled={preparing || (!photos.length && !text.trim())}
            />
          </View>
        </>
      )}
      {offline && id !== 'paid' && <Notice>Messages are saved here until you’re back online.</Notice>}
    </Page>
  )
}
