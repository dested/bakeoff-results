import { Image, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { FilePenLine, IdCard } from '../src/icons'
import { art, ids, insYear, items, kinds, money, titles } from '../src/info'
import { Kind, startDraft, editDraft, useData } from '../src/store'
import { AnswerBox, answers, deductibles, limits, amounts } from '../src/policies'
import { Badge, Button, H, Page, Rule, Sub, T, Title, panel, row, useScale } from '../src/ui'
export default function Policy() {
  const { kind } = useLocalSearchParams<{ kind: Kind }>(),
    { draft } = useData(),
    { big } = useScale()
  if (!kinds.includes(kind)) return <Page title="Policy not found" />
  return (
    <Page title={titles[kind] + ' insurance'}>
      <View style={panel}>
        <View style={row}>
          {!big && (
            <Image
              accessible={false}
              source={art[kind]}
              style={{ width: 88, height: 80 }}
              resizeMode="contain"
            />
          )}
          <View style={{ flex: 1, gap: 6 }}>
            <Badge label="Active" />
            <H>{items[kind]}</H>
            <Sub>{ids[kind]}</Sub>
          </View>
        </View>
        <Rule />
        <T weight="bold" size={20}>
          You pay the first {deductibles[kind]}
        </T>
        <Sub>
          That’s your deductible for damage to your {titles[kind].toLowerCase()}. We pay the rest of a
          covered loss up to your limit.
        </Sub>
      </View>
      <Title size={25}>What’s covered?</Title>
      {answers[kind].map((a) => (
        <AnswerBox key={a[1]} answer={a} />
      ))}
      <View style={panel}>
        <H>What we’ll pay up to</H>
        <T>{limits[kind]}</T>
        <Rule />
        <T weight="bold">June Miller · {money(amounts[kind])} a month</T>
        <Sub>
          Jan 1, {insYear} to Jan 1, {insYear + 1}
        </Sub>
      </View>
      {kind === 'auto' && (
        <Button
          label="Insurance card"
          icon={IdCard}
          variant="white"
          onPress={() => router.push('/card')}
        />
      )}
      <Button
        label={draft ? 'Resume saved claim' : 'Report a claim'}
        icon={FilePenLine}
        onPress={() => {
          if (!draft) {
            startDraft()
            editDraft({ kind, where: kind === 'home' ? '18 Birch Lane, Grand Marais, MN' : '' })
          }
          router.push('/report')
        }}
      />
    </Page>
  )
}
