import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { IdCard } from '../src/icons'
import { art, items, kinds, titles } from '../src/info'
import { AnswerBox, answers, deductibles } from '../src/policies'
import { Button, Choice, Field, Page, Sub, Title, T, stack } from '../src/ui'
export default function Coverage() {
  const [q, set] = useState('')
  const terms = q
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(
      (w) =>
        w.length > 1 &&
        !['am', 'is', 'it', 'my', 'the', 'to', 'covered', 'does', 'if', 'what', 'for', 'do'].includes(w),
    )
  const results = kinds
    .flatMap((kind) =>
      answers[kind].map((answer) => {
        const content = [titles[kind], kind, items[kind], ...answer.slice(1)].join(' ').toLowerCase()
        const score = terms.filter((t) => content.includes(t)).length
        return { kind, answer, score }
      }),
    )
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score)
  return (
    <Page tabs title="My coverage">
      <Field
        label="Am I covered for…"
        value={q}
        onChangeText={set}
        placeholder="Try deer, roof leak or flood"
        testID="search"
        returnKeyType="search"
        autoCorrect={false}
      />
      {q.length > 0 ? (
        <>
          <Button variant="mint" label="Clear search" onPress={() => set('')} />
          <T live weight="bold">
            {results.length ? results.length + ' matching topics' : 'No matching topics'}
          </T>
          {!results.length && (
            <Sub>Try one word like “water”, or call us through Help to check your policy.</Sub>
          )}
          {results.map(({ kind, answer }) => (
            <AnswerBox key={answer[1]} answer={answer} policy={titles[kind]} />
          ))}
        </>
      ) : (
        <>
          <Title size={24}>Your policies</Title>
          <View style={stack}>
            {kinds.map((k) => (
              <Choice
                key={k}
                id={'policy-' + k}
                label={titles[k] + ' insurance'}
                detail={items[k] + '\n' + deductibles[k] + ' deductible'}
                artwork={art[k]}
                onPress={() => router.push({ pathname: '/policy', params: { kind: k } })}
              />
            ))}
          </View>
          <Button
            icon={IdCard}
            label="Show insurance card"
            variant="white"
            onPress={() => router.push('/card')}
          />
          <Sub>
            Your deductible is the part you pay for a covered loss. Your policy lists any exceptions.
          </Sub>
        </>
      )}
    </Page>
  )
}
