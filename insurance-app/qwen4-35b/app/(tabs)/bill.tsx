import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, T, fmtDate, money } from '@/lib/theme';
import { Btn, Card, Pill, SectionLabel } from '@/components/ui';

export default function BillScreen() {
  const { fs, data } = useStore();
  const bill = data.bill;
  const [whyOpen, setWhyOpen] = useState(false);
  const [autopay, setAutopay] = useState(bill.autopay);

  const due = new Date(bill.dueDate);
  const daysToDue = Math.max(0, Math.ceil((due.getTime() - Date.now()) / 86400000));
  const dueLabel = fmtDate(bill.dueDate, { weekday: 'long', month: 'long', day: 'numeric' });
  const diff = bill.amount - bill.previousAmount;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <Text accessibilityRole="header" style={[T.h1(fs)]}>
          Your bill
        </Text>
        <Text style={[T.small(fs), { marginTop: 4 }]}>{bill.period} · home, car and boat together</Text>

        {bill.paid ? (
          <Card style={{ marginTop: 16, backgroundColor: C.mossSoft, borderColor: C.moss, borderWidth: 1.5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <MaterialCommunityIcons name="check-circle" size={fs(34)} color={C.moss} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[T.h2(fs), { color: C.moss }]}>Paid — thank you</Text>
                <Text style={[T.small(fs), { marginTop: 2 }]}>
                  {money(bill.paid.amount)} · receipt {bill.paid.id} ·{' '}
                  {fmtDate(bill.paid.paidAt)}
                </Text>
                <Text style={[T.small(fs), { marginTop: 2 }]}>
                  A confirmation is on its way to {data.customer.phone}.
                </Text>
              </View>
            </View>
          </Card>
        ) : (
          <Card style={{ marginTop: 16 }}>
            <Text style={[T.small(fs)]}>Amount due</Text>
            <Text style={{ fontFamily: 'Fraunces', fontWeight: '700', fontSize: fs(44), color: C.ink, marginTop: 2 }}>
              {money(bill.amount)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <Pill label={`Due ${dueLabel}`} tone="marigold" icon="calendar-clock" />
              <Pill label={`${daysToDue} days`} tone="neutral" icon="clock-outline" />
            </View>

            <View style={{ marginTop: 16 }}>
              <Btn
                label={`Pay ${money(bill.amount)}`}
                icon="lock-check-outline"
                kind="accent"
                size="lg"
                full
                nativeID="film-pay-bill"
                onPress={() => router.push('/pay')}
              />
            </View>

            <Pressable
              onPress={() => setWhyOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={whyOpen ? 'Hide why the bill changed' : 'Show why the bill changed'}
              style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, marginTop: 8 }}
            >
              <MaterialCommunityIcons
                name={whyOpen ? 'chevron-up' : 'chevron-down'}
                size={fs(18)}
                color={C.amber}
              />
              <Text style={[T.bodyBold(fs), { marginLeft: 8, color: C.amber }]}>
                {money(diff)} more than last time — why?
              </Text>
            </Pressable>

            {whyOpen ? (
              <View style={{ marginTop: 6, backgroundColor: C.cardAlt, borderRadius: 14, padding: 14 }}>
                <Text style={[T.small(fs), { marginBottom: 8 }]}>Last bill: {money(bill.previousAmount)}</Text>
                {bill.changes.map((ch, i) => (
                  <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                    <Text style={[T.small(fs), { flex: 1, paddingRight: 10 }]}>{ch.label}</Text>
                    <Text style={[T.small(fs), { fontWeight: '800', color: C.amber }]}>+{money(ch.amount)}</Text>
                  </View>
                ))}
                <View style={{ height: 1.5, backgroundColor: C.line, marginVertical: 8 }} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[T.bodyBold(fs)]}>New total</Text>
                  <Text style={[T.bodyBold(fs)]}>{money(bill.amount)}</Text>
                </View>
                <Text style={[T.small(fs), { marginTop: 8, fontStyle: 'italic' }]}>{bill.note}</Text>
              </View>
            ) : null}
          </Card>
        )}

        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <MaterialCommunityIcons
              name={autopay ? 'check-circle' : 'clock-outline'}
              size={fs(26)}
              color={autopay ? C.moss : C.inkSoft}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={T.bodyBold(fs)}>Autopay is {autopay ? 'on' : 'off'}</Text>
              <Text style={[T.small(fs), { marginTop: 2 }]}>
                {autopay
                  ? 'We\'ll charge your card 3 days before each bill and text you first.'
                  : 'Turn it on and you\'ll never have to remember a due date.'}
              </Text>
            </View>
            {!autopay ? (
              <Btn
                label="Turn on"
                kind="secondary"
                size="sm"
                onPress={() => setAutopay(true)}
              />
            ) : null}
          </View>
        </Card>

        <View style={{ marginTop: 22 }}>
          <SectionLabel>Payment history</SectionLabel>
          <Card>
            {bill.history.map((h, i) => (
              <View
                key={h.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderBottomWidth: i === bill.history.length - 1 ? 0 : 1,
                  borderBottomColor: C.line,
                }}
              >
                <MaterialCommunityIcons name="check-circle-outline" size={fs(20)} color={C.moss} />
                <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                  <Text style={T.bodyBold(fs)}>{h.label}</Text>
                  <Text style={[T.small(fs)]}>
                    {fmtDate(h.paidOn)} · {h.method}
                  </Text>
                </View>
                <Text style={T.bodyBold(fs)}>{money(h.amount)}</Text>
              </View>
            ))}
          </Card>
        </View>

        <Card style={{ marginTop: 14, backgroundColor: C.cardAlt }}>
          <Text style={[T.small(fs)]}>
            Payment methods on file:{' '}
            {bill.methods.map((m) => m.label).join(' · ')}. Payments need a signal — if yours is out,
            we'll hold the bill and text you a reminder, not a late fee.
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}