import { Image, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Check, CheckCircle2, Clock3, CloudUpload, IdCard, MessageCircle, Camera } from '../src/icons'
import {
  Badge,
  Button,
  Choice,
  H,
  Lena,
  Notice,
  Page,
  Rule,
  Sub,
  T,
  Title,
  green,
  mint,
  muted,
  panel,
  peach,
  row,
  useScale,
} from '../src/ui'
import { Photos } from '../src/photos'
import { art, clock, dateTime, day, items, oldDate, shift } from '../src/info'
import { useData, useStatus } from '../src/store'
import { caseInfo } from '../src/cases'

function Stage({
  label,
  description,
  done = false,
}: {
  label: string
  description: string
  done?: boolean
}) {
  return (
    <View style={{ ...row, alignItems: 'flex-start' }}>
      <View
        style={{
          backgroundColor: done ? green : mint,
          borderRadius: 15,
          width: 27,
          height: 27,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {done ? <Check color="white" size={18} /> : <Clock3 color={green} size={18} />}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T weight="bold">{label}</T>
        <Sub>{description}</Sub>
      </View>
    </View>
  )
}
export default function ClaimView() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>()
  useData()
  const { offline } = useStatus(),
    { big } = useScale()
  const { claim: c, needs, last, status, pending } = caseInfo(id)
  if (!c)
    return (
      <Page title="Claim not found">
        <Button label="View claims" onPress={() => router.replace('/claims')} />
      </Page>
    )
  const roof = id === 'roof',
    paid = id === 'paid'
  const back = fresh ? () => router.replace('/') : undefined
  const chat = () => router.push({ pathname: '/messages', params: { id } })
  const proof = (
    <Button
      id="proof"
      icon={IdCard}
      label="Show insurance card"
      variant={c.arrived ? 'white' : undefined}
      onPress={() => router.push('/card')}
    />
  )
  const waiting = !c.arrived
  return (
    <Page back={back} reset={id + (waiting ? 'waiting' : 'sent')}>
      {waiting ? (
        <View style={{ ...panel, alignItems: 'center', gap: 15, paddingVertical: 24 }}>
          <View style={{ backgroundColor: '#FFE9B8', borderRadius: 44, padding: 20 }}>
            <CloudUpload color={green} size={41} />
          </View>
          <Title size={31}>Saved on this phone</Title>
          <T live style={{ textAlign: 'center' }} color={muted}>
            {offline
              ? 'Your claim hasn’t been sent yet. We’ll send it automatically when you’re back online.'
              : 'Sending your report now. You can leave this screen.'}
          </T>
          <View>
            <Badge icon={Clock3} label={offline ? 'Waiting for signal' : 'Sending…'} warm={offline} />
          </View>
        </View>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <Badge label={fresh ? 'Claim received' : paid ? 'Paid' : status} warm={needs && !fresh} />
            <Title size={32}>{c.what}</Title>
            <Sub>
              Claim #{c.number} · {items[c.kind]}
            </Sub>
          </View>
          {fresh && (
            <Notice icon={CheckCircle2}>
              {'Sent to Harbor & Pine at ' + clock(c.arrived!) + '. Your report is with Lena.'}
            </Notice>
          )}
        </>
      )}
      {waiting && c.kind === 'auto' && proof}
      {!waiting && !paid && (
        <View
          style={{
            ...panel,
            gap: 15,
            borderColor: needs ? '#E6A077' : '#DFE4DD',
            borderWidth: needs ? 1.5 : 1,
          }}
        >
          <View style={row}>
            <Lena size={55} />
            <View style={{ flex: 1 }}>
              <T weight="bold" size={20}>
                Lena Brooks
              </T>
              <Sub>Your adjuster</Sub>
            </View>
          </View>
          {needs && (
            <View style={{ ...row, backgroundColor: peach, borderRadius: 12, padding: 12 }}>
              <T weight="bold" color="#863508" live>
                {roof ? 'Your turn · Send a roof photo' : 'Your turn · Reply to Lena'}
              </T>
            </View>
          )}
          {last && !last.mine ? (
            <T live>{last.text}</T>
          ) : last?.mine ? (
            <T live>
              {pending
                ? 'Your message is saved and will send automatically.'
                : 'Message sent. Lena will reply here.'}
            </T>
          ) : (
            <T>Lena is checking your report. Her first message will appear here.</T>
          )}
          <Button
            label={needs ? (roof ? 'Send roof photo' : 'Reply to Lena') : 'Messages with Lena'}
            id="chat"
            icon={needs && roof ? Camera : MessageCircle}
            variant={needs ? undefined : 'mint'}
            onPress={chat}
          />
        </View>
      )}
      {paid && (
        <View style={panel}>
          <Title size={36}>$1,240 paid</Title>
          <T>{day(shift(oldDate, 9), true)} · Checking ending in 2184</T>
          <Rule />
          <Sub>Repairs cost $1,490. Your deductible was $250, so we paid the remaining $1,240.</Sub>
          <Button
            id="chat"
            label="Read Lena’s message"
            variant="mint"
            icon={MessageCircle}
            onPress={chat}
          />
        </View>
      )}
      {!waiting && (
        <View style={panel}>
          <H>Claim progress</H>
          <Stage done label="Report received" description={dateTime(c.arrived!)} />
          <Stage
            done
            label="Assigned to Lena Brooks"
            description={
              paid
                ? 'Damage and repair costs verified.'
                : roof
                  ? 'Lena reviewed your storm report.'
                  : 'Lena is reviewing the damage.'
            }
          />
          {paid ? (
            <Stage done label="Payment sent" description={day(shift(oldDate, 9), true)} />
          ) : needs ? (
            <Stage
              label="Waiting on you"
              description={
                roof
                  ? 'Lena needs a photo to plan the inspection.'
                  : 'Lena needs your reply before the next step.'
              }
            />
          ) : pending ? (
            <Stage
              label="Waiting for a connection"
              description="We’ll deliver your message to Lena automatically."
            />
          ) : (
            <Stage
              label="Waiting on Lena"
              description={
                roof
                  ? 'Next, Lena will review your photo and arrange an inspection.'
                  : 'Next, Lena will check coverage and follow up about repairs.'
              }
            />
          )}
        </View>
      )}
      <View style={panel}>
        <View style={row}>
          {!big && (
            <Image
              accessible={false}
              source={art[c.kind]}
              style={{ width: 75, height: 70 }}
              resizeMode="contain"
            />
          )}
          <View style={{ flex: 1 }}>
            <H>{waiting ? c.what : 'Your report'}</H>
            <Sub>{items[c.kind]}</Sub>
          </View>
        </View>
        <Rule />
        <T>{c.where}</T>
        <Sub>{dateTime(c.when)}</Sub>
        {!!c.note && <T>{c.note}</T>}
        {c.safe && <Sub>Everyone safe? {c.safe === 'yes' ? 'Yes' : 'No or not sure'}</Sub>}
        {c.others && (
          <Sub>
            Others involved? {c.others}
            {c.who ? ' · ' + c.who : ''}
          </Sub>
        )}
        {!!c.photos.length && <Photos photos={c.photos} />}
      </View>
      {!waiting && c.kind === 'auto' && proof}
      <Choice
        label="Check my coverage"
        onPress={() => router.push({ pathname: '/policy', params: { kind: c.kind } })}
      />
      <Button variant="plain" label="All claims" onPress={() => router.replace('/claims')} />
    </Page>
  )
}
