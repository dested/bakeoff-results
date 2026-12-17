import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Card, Divider, PageHeader, Pill, Row, Screen, SectionTitle } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { dateFull, dateLong, dateShort, dayDiff, inDays, money, moneyExact } from '../../lib/format';
import { useStore } from '../../lib/store';

export default function Bill() {
  const me = useStore((s) => s.me);
  const b = me.bill;
  const up = b.totalCents - b.previousTotalCents;
  const paid = b.status === 'paid';
  const days = dayDiff(b.dueDate);
  return (
    <Screen>
      <PageHeader title="Your bill" />
      <Card tone={paid ? 'ok' : 'plain'} testID="bill-card" border={2}>
        <View style={{ gap: 8 }}>
          {paid ? <Pill tone="ok" icon="check-circle" label={`Paid ${b.paidAt ? dateShort(b.paidAt) : ''}`} /> : <Pill tone={days <= 7 ? 'warn' : 'neutral'} icon="calendar-clock" label={`Due ${dateLong(b.dueDate)} (${inDays(b.dueDate)})`} />}
          <T v="amount" testID="bill-total">
            {moneyExact(b.totalCents)}
          </T>
          <T v="body" color="inkSoft">
            {b.periodLabel} · for your home, car and boat
          </T>
          {!paid ? (
            <>
              <Button testID="pay-now" variant="lantern" icon="credit-card-outline" label={`Pay ${moneyExact(b.totalCents)}`} onPress={() => router.push('/pay')} />
              <T v="small">You have until {dateLong(b.graceUntil)} before anything changes with your coverage.</T>
            </>
          ) : (
            <T v="body">Thank you. Nothing more to pay this month.</T>
          )}
        </View>
      </Card>

      <SectionTitle>Why it changed</SectionTitle>
      <Card tone={up > 0 ? 'warn' : 'plain'} testID="why-changed">
        <View style={{ gap: 8 }}>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <Icon name={up > 0 ? 'trending-up' : up < 0 ? 'trending-down' : 'minus'} size={28} color={up > 0 ? 'warnInk' : 'ok'} />
            <T v="bodyBold" color={up > 0 ? 'warnInk' : 'ink'} style={{ flex: 1 }}>
              {up > 0 ? `${moneyExact(up)} more than last month` : up < 0 ? `${moneyExact(-up)} less than last month` : 'Same as last month'}
            </T>
          </Row>
          <T v="body" color={up > 0 ? 'warnInk' : 'ink'}>
            {b.headlineWhy}
          </T>
          <T v="small" color={up > 0 ? 'warnInk' : 'inkSoft'}>
            Last month: {moneyExact(b.previousTotalCents)}
          </T>
        </View>
      </Card>

      {b.lines.map((l) => {
        const diff = l.cents - l.previousCents;
        return (
          <Card key={l.policyId} testID={`bill-line-${l.policyId}`}>
            <View style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={10}>
                <T v="heading" style={{ flex: 1 }}>
                  {l.label}
                </T>
                <T v="heading">{moneyExact(l.cents)}</T>
              </Row>
              <T v="small" color={diff > 0 ? 'danger' : diff < 0 ? 'ok' : 'inkSoft'}>
                {diff === 0 ? 'No change' : `${diff > 0 ? 'Up' : 'Down'} ${moneyExact(Math.abs(diff))} from ${moneyExact(l.previousCents)}`}
              </T>
              <T v="body">{l.why}</T>
            </View>
          </Card>
        );
      })}

      <SectionTitle>Payment history</SectionTitle>
      <Card>
        <View style={{ gap: 10 }}>
          {me.payments.slice(0, 6).map((p, i) => (
            <View key={p.id} style={{ gap: 10 }}>
              {i > 0 ? <Divider /> : null}
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={8}>
                <View style={{ flex: 1 }}>
                  <T v="bodyBold">{dateFull(p.at)}</T>
                  <T v="small">
                    {p.methodLabel} · {p.receiptNo}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="bodyBold" color={p.status === 'failed' ? 'danger' : 'ink'}>
                    {moneyExact(p.cents)}
                  </T>
                  <T v="small" color={p.status === 'failed' ? 'danger' : 'ok'}>
                    {p.status === 'failed' ? 'Did not go through' : 'Paid'}
                  </T>
                </View>
              </Row>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
