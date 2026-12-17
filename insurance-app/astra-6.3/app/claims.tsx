import { Image, View } from 'react-native'
import { router } from 'expo-router'
import { ChevronRight, Clock3, FilePenLine } from '../src/icons'
import { Badge, Button, Page, panel, row, Sub, T, Tap, Title, green, useScale } from '../src/ui'
import { Claim, useData, startDraft } from '../src/store'
import { caseInfo, paidCase, roofCase } from '../src/cases'
import { art, day, items } from '../src/info'
function Item({ claim: c }: { claim: Claim }) {
  const { big } = useScale(),
    { status, needs } = caseInfo(c.id)
  const label =
    status +
    ' ' +
    c.what +
    ' ' +
    items[c.kind] +
    ' ' +
    day(c.filed, true) +
    (c.number ? ' · #' + c.number : '')
  return (
    <Tap
      label={label}
      id={'case-' + c.id}
      onPress={() => router.push({ pathname: '/claim', params: { id: c.id } })}
      style={{ ...panel, ...row, padding: 15 }}
    >
      {!big && <Image source={art[c.kind]} style={{ width: 77, height: 75 }} resizeMode="contain" />}
      <View style={{ flex: 1, gap: 6 }}>
        <Badge label={status} warm={needs} icon={c.arrived ? undefined : Clock3} />
        <T weight="bold" size={19}>
          {c.what}
        </T>
        <Sub>{items[c.kind]}</Sub>
        <Sub>
          {day(c.filed, true)}
          {c.number ? ' · #' + c.number : ''}
        </Sub>
      </View>
      <ChevronRight size={22} color={green} />
    </Tap>
  )
}
export default function Claims() {
  const { claims, draft } = useData()
  return (
    <Page tabs title="Claims">
      <Button
        label={draft ? 'Resume saved claim' : 'Report a claim'}
        id="new"
        icon={FilePenLine}
        onPress={() => {
          startDraft()
          router.push('/report')
        }}
      />
      {draft && (
        <Sub>
          Draft saved · {draft.what || 'Started'} · Step {draft.step + 1} of 6
        </Sub>
      )}
      <Title size={25}>In progress</Title>
      {[...claims, roofCase()].map((c) => (
        <Item claim={c} key={c.id} />
      ))}
      <Title size={25}>Past claims</Title>
      <Item claim={paidCase()} />
    </Page>
  )
}
