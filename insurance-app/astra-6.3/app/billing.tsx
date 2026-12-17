import { Image, View } from 'react-native'
import { router } from 'expo-router'
import { Clock3, ReceiptText } from '../src/icons'
import { useData } from '../src/store'
import { amounts } from '../src/policies'
import { art, day, dueIn, kinds, money, shift, titles } from '../src/info'
import { Badge, Button, H, Page, Rule, Sub, T, Title, green, panel, row, useScale } from '../src/ui'
export default function Billing() {
  const { receipt, issue } = useData(),
    { big } = useScale()
  return (
    <Page title="Billing" tabs>
      <View style={panel}>
        <View style={{ ...row, justifyContent: 'space-between' }}>
          <View style={{ gap: 6, flexShrink: 1 }}>
            <Badge icon={receipt ? undefined : Clock3} label={receipt ? 'Paid in full' : dueIn(issue)} />
            <Title size={40}>{receipt ? '$0.00' : '$186.40'}</Title>
            <T color={green} weight="medium">
              {receipt ? 'Nothing due' : 'Due ' + day(shift(issue, 6), true)}
            </T>
          </View>
          {!big && <Image source={art.mail} style={{ width: 106, height: 98 }} resizeMode="contain" />}
        </View>
        <Button
          label={receipt ? 'View receipt' : 'Pay bill'}
          id="pay"
          onPress={() => router.push('/pay')}
        />
      </View>
      <Title size={25}>Why it went up</Title>
      <View style={panel}>
        <H>$12 more than last month</H>
        <T>
          Local labor and lumber costs rose. At renewal, the estimated cost to rebuild your home went from
          $330,000 to $360,000.
        </T>
        <Sub>
          Your home coverage went up by $30,000. That adds $12 a month. Your car and boat rates stayed the
          same.
        </Sub>
      </View>
      <View style={panel}>
        <H>Monthly breakdown</H>
        {kinds.map((k) => (
          <View key={k} style={{ ...row, flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <T>
              {titles[k]}
              {k === 'home' ? ' (was $77.00)' : ''}
            </T>
            <T weight="bold">{money(amounts[k])}</T>
          </View>
        ))}
        <Rule />
        <View style={{ ...row, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <H>Total</H>
          <H>$186.40</H>
        </View>
        <Sub>Last month’s total was $174.40.</Sub>
        <Button
          variant="mint"
          label="See home coverage"
          onPress={() => router.push('/policy?kind=home')}
        />
      </View>
      <Title size={25}>Payments</Title>
      {receipt && (
        <Button
          variant="white"
          icon={ReceiptText}
          label={day(receipt.paid) + ' · $186.40 paid'}
          onPress={() => router.push('/pay')}
        />
      )}
      <View style={panel}>
        <T weight="bold">{day(shift(issue, -25), true)} · $174.40 paid</T>
        <Sub>Checking ending in 2184</Sub>
      </View>
    </Page>
  )
}
