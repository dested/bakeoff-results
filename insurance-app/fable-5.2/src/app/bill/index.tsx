/** The bill: what is due, when, and why it changed, in words. */
import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../../lib/store';
import { dateLong, dateMedium, inDays, money } from '../../lib/format';
import { useColors, useTextScale } from '../../theme';
import { Btn, Card, Fact, Line, Screen, T } from '../../ui/kit';
import { Icon } from '../../ui/icons';
import { CallButton, ConnectionNote, POLICY_ICON, SectionTitle } from '../../ui/parts';

export default function BillScreen() {
  const c = useColors();
  const { cramped } = useTextScale();
  const bill = useStore((s) => s.account.bill);
  const company = useStore((s) => s.account.company);
  const up = Math.round((bill.amountDue - bill.lastAmount) * 100) / 100;
  const paid = bill.status === 'paid';

  return (
    <Screen
      testID="bill-screen"
      back
      title="Your bill"
      eyebrow={bill.label}
      footer={paid ? undefined : <Btn testID="pay" kind="accent" size="big" icon="dollar" label={`Pay ${money(bill.amountDue, true)}`} onPress={() => router.push('/bill/pay')} />}
    >
      <ConnectionNote compact />
      {paid ? (
        <Card tone="good" testID="bill-paid">
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Icon name="check-circle" size={40} color={c.good} strokeWidth={2} />
            <T v="title" color={c.good} style={{ flex: 1 }}>
              Paid. Nothing is due.
            </T>
          </View>
          <Fact label="Amount" value={money(bill.amountDue, true)} strong />
          <Fact label="Paid on" value={dateLong(bill.paid?.date ?? new Date())} />
          <Fact label="From" value={bill.paid?.method ?? ''} />
          <Fact label="Confirmation" value={bill.paid?.confirmation ?? ''} />
          <T v="small">Your next bill comes around {dateLong(bill.nextBillDate)}.</T>
        </Card>
      ) : (
        <Card testID="bill-due">
          <T v="smallBold" soft>
            Amount due
          </T>
          <T v="figure" testID="bill-amount" accessibilityLabel={`${money(bill.amountDue, true)} is due`}>
            {money(bill.amountDue, true)}
          </T>
          <T v="bold">
            Pay by {dateLong(bill.dueDate)} ({inDays(bill.dueDate)})
          </T>
          <T v="small" soft>
            This covers one month of your home, car and boat insurance.
          </T>
          {cramped ? <Btn testID="pay-top" kind="accent" icon="dollar" label={`Pay ${money(bill.amountDue, true)}`} onPress={() => router.push('/bill/pay')} /> : null}
        </Card>
      )}

      {up !== 0 ? (
        <>
          <SectionTitle>{up > 0 ? `Why it went up ${money(up, true)}` : `Why it went down ${money(-up, true)}`}</SectionTitle>
          <T>
            Last time you paid {money(bill.lastAmount, true)}. This time it is {money(bill.amountDue, true)}. Here is exactly where the difference comes from.
          </T>
          {bill.changes.map((ch) => (
            <Card key={ch.policyId} testID={`change-${ch.policyId}`}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Icon name={POLICY_ICON[ch.policyId]} size={28} color={c.text} />
                <T v="bold" style={{ flex: 1 }}>
                  {ch.label}
                </T>
                <T v="bold" color={ch.delta > 0 ? c.emberText : c.textSoft}>
                  {ch.delta > 0 ? `+${money(ch.delta, true)}` : ch.delta < 0 ? money(ch.delta, true) : 'Same'}
                </T>
              </View>
              <T>{ch.why}</T>
            </Card>
          ))}
          <Card tone="good" testID="reassurance">
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Icon name="info" size={26} color={c.good} strokeWidth={2.2} />
              <T style={{ flex: 1 }}>{bill.reassurance}</T>
            </View>
          </Card>
        </>
      ) : null}

      <SectionTitle>What it is for</SectionTitle>
      <Card style={{ gap: 4 }}>
        {bill.lines.map((l) => (
          <Fact key={l.policyId} label={l.label} value={money(l.amount, true)} />
        ))}
        <Line />
        <Fact label="Together" value={money(bill.amountDue, true)} strong />
      </Card>

      <SectionTitle>What you paid before</SectionTitle>
      <Card style={{ gap: 4 }}>
        {bill.history.map((p) => (
          <Fact key={p.id} label={`${dateMedium(p.date, true)} · ${p.method}`} value={money(p.amount, true)} />
        ))}
      </Card>

      <CallButton phone={company.officePhone} label="Ask a person about this bill" sub={`${company.officePhone} · ${company.officeHours}`} />
    </Screen>
  );
}
