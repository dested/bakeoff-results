import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { CreditCard, Landmark, LockKeyhole, CheckCircle2 } from '../src/icons'
import { Button, Choice, H, Notice, Page, Sub, T, Title, green, panel, stack } from '../src/ui'
import { pay, useData, useStatus } from '../src/store'
import { dateTime, day, shift } from '../src/info'

export default function Pay() {
  const { receipt, issue } = useData(),
    { offline } = useStatus()
  const [method, choose] = useState('bank'),
    [busy, working] = useState(false),
    [error, warn] = useState('')
  async function submit() {
    if (busy) return
    working(true)
    try {
      if (!(await pay(method))) {
        warn(
          'The bank declined this card. Nothing was charged. Select your checking account below to try again.',
        )
      }
    } catch {
      warn(
        'We couldn’t confirm payment. Check your connection and try again. You won’t be charged twice.',
      )
    } finally {
      working(false)
    }
  }
  if (receipt)
    return (
      <Page title="Payment receipt" back={() => router.replace('/billing')}>
        <View style={panel}>
          <CheckCircle2 color={green} size={45} />
          <Title size={32}>$186.40 paid</Title>
          <T live>Thank you, June. Your balance is $0.00.</T>
          <Sub>Checking ending in 2184</Sub>
          <Sub>{dateTime(receipt.paid)}</Sub>
          <Sub>Confirmation HP-{73000 + receipt.number}</Sub>
        </View>
        <Button id="done" label="Done" onPress={() => router.replace('/billing')} />
      </Page>
    )
  return (
    <Page title="Pay bill">
      <View style={panel}>
        <Sub>One-time payment today</Sub>
        <Title size={36}>$186.40</Title>
        <T>Bill due {day(shift(issue, 6), true)}</T>
      </View>
      {offline ? (
        <Notice warm>
          You’re offline. For your protection, payments need a connection. Try again when you’re back
          online.
        </Notice>
      ) : (
        !!error && <Notice warm>{error}</Notice>
      )}
      <H>Pay with</H>
      <View style={stack}>
        <Choice
          id="bank"
          selected={method === 'bank'}
          icon={Landmark}
          label="Checking •• 2184"
          detail="North Shore Bank"
          disabled={busy}
          onPress={() => {
            choose('bank')
            warn('')
          }}
        />
        <Choice
          id="debit"
          selected={method === 'card'}
          icon={CreditCard}
          label="Visa debit •• 0931"
          detail="Lake Credit Union"
          disabled={busy}
          onPress={() => {
            choose('card')
            warn('')
          }}
        />
      </View>
      <Button
        icon={LockKeyhole}
        id="confirm"
        label={busy ? 'Confirming…' : 'Pay $186.40 now'}
        disabled={busy || offline}
        onPress={submit}
      />
      <Sub>
        By tapping Pay, you authorize one payment from the selected account today. There’s no fee.
      </Sub>
    </Page>
  )
}
