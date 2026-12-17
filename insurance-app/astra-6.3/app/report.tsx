import { useEffect, useState } from 'react'
import { Image, View } from 'react-native'
import { router } from 'expo-router'
import {
  ArrowRight,
  Check,
  HeartPulse,
  Info,
  UserRound,
  UsersRound,
  MessageCircleQuestion,
  PenLine,
  CloudUpload,
} from '../src/icons'
import { AddPhotos, Photos } from '../src/photos'
import { Where } from '../src/where'
import { art, dateTime, items, kinds, titles } from '../src/info'
import { web, editDraft, file, Kind, startDraft, update, useData, useStatus } from '../src/store'
import {
  announce,
  Button,
  Choice,
  Field,
  H,
  Notice,
  Page,
  Rule,
  Sub,
  T,
  Tap,
  Title,
  green,
  muted,
  panel,
  row,
  useScale,
} from '../src/ui'
import { Call } from './help'

const steps = [
  'Is everyone safe?',
  'What happened?',
  'Where and when?',
  'Was anyone else involved?',
  'Photos & notes',
  'Check your report',
]
const events = {
  auto: [
    'Hit a deer or other animal',
    'Crash or collision',
    'Glass damage',
    'Weather damage',
    'Theft or vandalism',
  ],
  home: ['Storm or roof damage', 'Water leak', 'Fire or smoke', 'Break-in or theft', 'Someone was hurt'],
  marine: ['Collision or grounding', 'Storm damage', 'Taking on water', 'Theft or vandalism'],
}
export default function Report() {
  const { draft: d } = useData(),
    { offline, saveError } = useStatus(),
    { big } = useScale()
  const [preparing, prepare] = useState(false)
  const [other, custom] = useState(false),
    [discard, confirm] = useState(false),
    [busy, working] = useState(false)
  useEffect(() => {
    if (!d && !busy) startDraft()
  }, [])
  useEffect(() => {
    if (d && !web) announce('Step ' + (d.step + 1) + ' of 6. ' + steps[d.step])
  }, [d?.step])
  if (!d && saveError)
    return (
      <Page title="Couldn’t save a draft">
        <Notice warm>Free some storage on this phone. If you need help now, call us using Help.</Notice>
      </Page>
    )
  if (!d)
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <T live>{busy ? 'Saving your claim…' : 'Opening…'}</T>
      </View>
    )
  const { step, kind, safe, others, what, who, photos, note } = d
  function go(step: number) {
    custom(false)
    confirm(false)
    editDraft({ step, ...(step === 5 && { readyToReview: true }) })
  }
  const exit = () => router.replace('/')
  const next = () => go(d.readyToReview ? 5 : step + 1)
  const send = async () => {
    if (busy) return
    working(true)
    const id = await file(d)
    if (id) router.replace({ pathname: '/claim', params: { id, fresh: 'yes' } })
    else working(false)
  }
  const choose = (k: Kind) => {
    if (k !== kind) {
      editDraft({
        kind: k,
        what: '',
        where: k === 'home' ? '18 Birch Lane, Grand Marais, MN' : '',
        readyToReview: false,
      })
      custom(false)
    }
  }
  const section = (n: number, heading: string, content: string) => (
    <Tap
      id={'edit-' + n}
      label={'Edit ' + heading + ' ' + content}
      onPress={() => go(n)}
      style={{ ...row, justifyContent: 'space-between' }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Sub>{heading}</Sub>
        <T weight="semi">{content}</T>
      </View>
      <PenLine color={green} size={20} />
    </Tap>
  )
  const saved = (
    <Tap label="Save & exit" id="exit" disabled={saveError} onPress={exit} style={{ flexShrink: 1 }}>
      <T color={green} weight="bold">
        Save &amp; exit
      </T>
    </Tap>
  )
  return (
    <Page
      right={saved}
      back={() => (step ? go(step - 1) : exit)}
      reset={step}
      footer={
        step === 5 ? (
          <Button
            id="submit"
            onPress={send}
            disabled={busy || saveError}
            label={offline ? 'Save & send when online' : 'Submit claim'}
            icon={CloudUpload}
          />
        ) : undefined
      }
    >
      <View style={{ gap: 10 }}>
        <T size={15} color={muted} weight="semi">
          Report a claim · {step + 1} of 6
        </T>
        <View style={{ ...row, gap: 6 }}>
          {steps.map((s, i) => (
            <View
              key={s}
              style={{
                height: 6,
                flex: 1,
                borderRadius: 9,
                backgroundColor: step >= i ? green : '#DDE4DC',
              }}
            />
          ))}
        </View>
      </View>
      <Title>{steps[step]}</Title>
      {step === 0 && (
        <>
          <Sub>If anyone is hurt or in immediate danger, get to safety and call 911 first.</Sub>
          <Choice
            label="Yes, everyone is safe"
            id="safe"
            icon={Check}
            onPress={() => {
              editDraft({ safe: 'yes' })
              next()
            }}
          />
          <Choice
            label="No or I’m not sure"
            icon={HeartPulse}
            id="unsafe"
            onPress={() => editDraft({ safe: 'no' })}
          />
          {safe === 'no' ? (
            <>
              <Notice warm>
                Call emergency services now. Your report is saved. Come back when it’s safe.
              </Notice>
              <Call emergency />
              <Button variant="white" label="I can continue safely" onPress={next} />
            </>
          ) : (
            <Notice icon={Info}>
              Your progress is saved on this phone. You can stop and come back anytime.
            </Notice>
          )}
        </>
      )}
      {step === 1 && (
        <>
          <View style={{ ...row, alignItems: 'stretch', gap: 10, flexDirection: big ? 'column' : 'row' }}>
            {kinds.map((k) => (
              <Tap
                key={k}
                label={titles[k] + ', ' + items[k]}
                id={'kind-' + k}
                selected={k === kind}
                onPress={() => choose(k)}
                style={{
                  ...(!big && { flex: 1 }),
                  flexDirection: big ? 'row' : 'column',
                  gap: 5,
                  backgroundColor: 'white',
                  alignItems: 'center',
                  borderColor: k === kind ? green : '#DFE2DC',
                  borderWidth: k === kind ? 2 : 1.2,
                  borderRadius: 18,
                  padding: 9,
                }}
              >
                <Image resizeMode="contain" source={art[k]} style={{ width: 72, height: 55 }} />
                <T weight="bold" color={green} size={16}>
                  {titles[k]}
                </T>
                {kind === k && (
                  <View
                    style={{
                      backgroundColor: green,
                      padding: 2,
                      borderRadius: 12,
                      position: 'absolute',
                      right: 5,
                      top: 5,
                    }}
                  >
                    <Check color="white" size={15} />
                  </View>
                )}
              </Tap>
            ))}
          </View>
          <T weight="semi">{items[kind]}</T>
          <View style={{ gap: 10 }}>
            {events[kind].map((label, i) => (
              <Choice
                id={'event-' + i}
                key={label}
                label={label}
                onPress={() => {
                  editDraft({ what: label })
                  next()
                }}
              />
            ))}
            {other || (what && !events[kind].includes(what)) ? (
              <>
                <Field
                  label="What happened?"
                  value={what}
                  onChangeText={(what) => editDraft({ what })}
                  maxLength={200}
                  autoFocus
                  placeholder="Tell us in a few words"
                />
                <Button label="Continue" onPress={next} disabled={!what.trim()} />
              </>
            ) : (
              <Choice
                label="Something else"
                onPress={() => {
                  editDraft({ what: '' })
                  custom(true)
                }}
              />
            )}
          </View>
        </>
      )}
      {step === 2 && <Where d={d} next={next} />}
      {step === 3 && (
        <>
          <Sub>Include other people, vehicles or anyone else’s property that was damaged.</Sub>
          <Choice
            label="No, just me"
            icon={UserRound}
            id="alone"
            onPress={() => {
              editDraft({ others: 'No', who: '' })
              next()
            }}
          />
          <Choice
            label="Yes, someone else"
            icon={UsersRound}
            id="other"
            onPress={() => editDraft({ others: 'Yes' })}
          />
          {others === 'Yes' && (
            <>
              <Field
                label="Names or contact details (optional)"
                value={who}
                onChangeText={(who) => editDraft({ who })}
                multiline
                maxLength={1200}
                style={{ minHeight: 110, textAlignVertical: 'top' }}
              />
              <Button label="Continue" onPress={next} />
            </>
          )}
          <Choice
            label="I’m not sure"
            icon={MessageCircleQuestion}
            onPress={() => {
              editDraft({ others: 'Not sure', who: '' })
              next()
            }}
          />
        </>
      )}
      {step === 4 && (
        <>
          <Sub>Only take photos if it’s safe. You can send them to your adjuster later.</Sub>
          <View style={panel}>
            <H>Photos (optional)</H>
            <AddPhotos
              onBusy={prepare}
              kind={kind}
              photos={photos}
              change={(photos) => editDraft({ photos }, d.id)}
            />
          </View>
          <Field
            label="Anything else? (optional)"
            multiline
            testID="note"
            value={note}
            maxLength={2000}
            style={{ minHeight: 114, textAlignVertical: 'top' }}
            placeholder="Add a note about the damage"
            onChangeText={(note) => editDraft({ note })}
          />
          <Button
            disabled={preparing}
            id="review"
            label="Review claim"
            trail={ArrowRight}
            onPress={next}
          />
        </>
      )}
      {step === 5 && (
        <>
          {offline && (
            <Notice icon={Info}>
              You’re offline. We’ll keep your claim on this phone and send it as soon as you reconnect.
            </Notice>
          )}
          <View style={panel}>
            {section(1, items[kind], what)}
            <Rule />
            {section(2, 'Where and when', d.where + '\n' + dateTime(d.when))}
            <Rule />
            {section(0, 'Everyone safe?', safe === 'yes' ? 'Yes' : 'No or not sure')}
            <Rule />
            {section(3, 'Anyone else involved?', others + (who ? ' · ' + who : ''))}
            <Rule />
            {section(
              4,
              'Photos & notes',
              photos.length + ' photo' + (photos.length === 1 ? '' : 's') + (note ? ' · ' + note : ''),
            )}
            {!!photos.length && <Photos photos={photos} />}
          </View>
        </>
      )}
      {discard ? (
        <View style={panel}>
          <H>Delete this draft?</H>
          <Sub>Your answers and photos will be removed from the draft.</Sub>
          <Button label="Keep draft" onPress={() => confirm(false)} />
          <Button
            label="Delete draft"
            variant="danger"
            onPress={() => {
              update({ draft: undefined })
              exit()
            }}
          />
        </View>
      ) : (
        step === 0 && (
          <Tap label="Discard draft" style={{ alignSelf: 'center' }} onPress={() => confirm(true)}>
            <T weight="medium" color={muted}>
              Discard draft
            </T>
          </Tap>
        )
      )}
    </Page>
  )
}
