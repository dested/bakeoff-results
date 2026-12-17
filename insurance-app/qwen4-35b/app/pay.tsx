import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, F, T, fmtDate, money } from '@/lib/theme';
import { Btn, Card, Pill } from '@/components/ui';
import type { PaymentMethod, PaymentResult } from '@/lib/types';

type Stage = 'form' | 'processing' | 'success' | 'declined' | 'offline';

export default function PayScreen() {
  const { fs, data, payBill, online } = useStore();
  const bill = data.bill;
  const [method, setMethod] = useState<PaymentMethod>(bill.methods[0]);
  const [stage, setStage] = useState<Stage>(bill.paid ? 'success' : 'form');
  const [receipt, setReceipt] = useState(bill.paid ?? null);
  const [declineMsg, setDeclineMsg] = useState('');
  const [attempts, setAttempts] = useState(0);

  const doPay = async (m: PaymentMethod) => {
    if (!online) {
      setStage('offline');
      return;
    }
    setStage('processing');
    const res: PaymentResult = await payBill(m.id);
    if (res.ok) {
      setReceipt(res.receipt);
      setStage('success');
    } else if (res.code === 'offline') {
      setStage('offline');
    } else {
      setDeclineMsg(res.message);
      setAttempts((a) => a + 1);
      setStage('declined');
    }
  };

  const dueLabel = fmtDate(bill.dueDate, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 24, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: C.card,
              borderWidth: 1.5,
              borderColor: C.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <MaterialCommunityIcons name="close" size={fs(22)} color={C.ink} />
          </Pressable>
          <Text accessibilityRole="header" style={[T.h1(fs), { fontFamily: F.display }]}>
            Pay your bill
          </Text>
        </View>

        {stage === 'success' && receipt ? (
          <Card style={{ marginTop: 24, alignItems: 'center', padding: 28 }}>
            <View
              style={{
                width: 84,
                height: 84,
                borderRadius: 42,
                backgroundColor: C.mossSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MaterialCommunityIcons name="check" size={48} color={C.moss} />
            </View>
            <Text style={[T.h1(fs), { marginTop: 16, textAlign: 'center' }]}>Paid</Text>
            <Text style={{ fontFamily: F.display, fontWeight: '700', fontSize: fs(30), color: C.moss, marginTop: 4 }}>
              {money(receipt.amount)}
            </Text>
            <Text style={[T.body(fs), { marginTop: 10, textAlign: 'center' }]}>
              Receipt {receipt.id} · {fmtDate(receipt.paidAt)}
            </Text>
            <Text style={[T.small(fs), { marginTop: 6, textAlign: 'center' }]}>
              A confirmation is on its way to {data.customer.phone}. Nothing else needed from you.
            </Text>
            <View style={{ marginTop: 20, alignSelf: 'stretch' }}>
              <Btn label="Done" kind="primary" size="lg" full onPress={() => router.back()} />
            </View>
          </Card>
        ) : null}

        {stage === 'declined' ? (
          <Card style={{ marginTop: 24, borderColor: C.amber, borderWidth: 1.5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <MaterialCommunityIcons name="account-off" size={fs(34)} color={C.amber} />
              <View style={{ flexGrow: 1 }}>
                <Text style={[T.h2(fs), { color: C.amber }]}>Your bank said no</Text>
              </View>
            </View>
            <Text style={[T.body(fs), { marginTop: 12 }]}>{declineMsg}</Text>
            <Text style={[T.small(fs), { marginTop: 8 }]}>
              No money moved, and your bill isn't late. This is fixable right here.
            </Text>
            <View style={{ marginTop: 16, gap: 10 }}>
              <Btn label="Try that card again" icon="refresh" kind="primary" size="lg" full onPress={() => doPay(method)} />
              <Btn
                label="Use another way"
                kind="secondary"
                size="lg"
                full
                onPress={() => setStage('form')}
              />
            </View>
            {attempts >= 2 ? (
              <Text style={[T.small(fs), { marginTop: 12, fontStyle: 'italic' }]}>
                Two declines in a row? Call your bank, or call us at (800) 555-0114 — we can take a
                bank transfer over the phone.
              </Text>
            ) : null}
          </Card>
        ) : null}

        {stage === 'offline' ? (
          <Card style={{ marginTop: 24, borderColor: C.marigoldDeep, borderWidth: 1.5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <MaterialCommunityIcons name="signal-off" size={fs(34)} color={C.marigoldDeep} />
              <Text style={[T.h2(fs), { color: C.marigoldDeep, flexGrow: 1 }]}>No signal right now</Text>
            </View>
            <Text style={[T.body(fs), { marginTop: 12 }]}>
              Paying needs a connection. Your bill is due {dueLabel} — we'll text you a reminder
              before it's late, and no late fee lands while you're offline.
            </Text>
            <View style={{ marginTop: 16 }}>
              <Btn label="Got it" kind="primary" size="lg" full onPress={() => setStage('form')} />
            </View>
          </Card>
        ) : null}

        {stage === 'form' || stage === 'processing' ? (
          <View style={{ marginTop: 20 }}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={[T.small(fs)]}>{bill.period} bill</Text>
                <Pill label={`Due ${dueLabel}`} tone="marigold" icon="calendar-clock" />
              </View>
              <Text style={{ fontFamily: F.display, fontWeight: '700', fontSize: fs(38), color: C.ink, marginTop: 6 }}>
                {money(bill.amount)}
              </Text>
            </Card>

            <Text style={[T.small(fs), { marginTop: 18, marginBottom: 8, fontWeight: '800', color: C.inkFaint }]}>
              PAY WITH
            </Text>
            {bill.methods.map((m) => {
              const active = method.id === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setMethod(m)}
                  disabled={stage === 'processing'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${m.label}, ${m.sub}${active ? ', selected' : ''}`}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    backgroundColor: active ? C.pineSoft : C.card,
                    borderWidth: active ? 2 : 1.5,
                    borderColor: active ? C.pine : C.line,
                    borderRadius: 16,
                    padding: 14,
                    marginBottom: 10,
                    minHeight: 60,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <MaterialCommunityIcons
                    name={m.kind === 'bank' ? 'bank' : 'credit-card-outline'}
                    size={fs(24)}
                    color={active ? C.pine : C.inkSoft}
                  />
                  <View style={{ flexGrow: 1 }}>
                    <Text style={T.bodyBold(fs)}>{m.label}</Text>
                    <Text style={[T.small(fs)]}>{m.sub}</Text>
                  </View>
                  {active ? (
                    <MaterialCommunityIcons name="check-circle" size={fs(24)} color={C.pine} />
                  ) : (
                    <MaterialCommunityIcons name="circle-outline" size={fs(24)} color={C.line} />
                  )}
                </Pressable>
              );
            })}

            <View style={{ marginTop: 8 }}>
              <Btn
                label={`Pay ${money(bill.amount)}`}
                kind="accent"
                size="lg"
                full
                disabled={stage === 'processing'}
                nativeID="film-pay-confirm"
                onPress={() => doPay(method)}
              />
            </View>
            {stage === 'processing' ? (
              <Text style={[T.small(fs), { textAlign: 'center', marginTop: 10 }]}>
                Talking to your bank…
              </Text>
            ) : null}
            <Text style={[T.small(fs), { textAlign: 'center', marginTop: 14, color: C.inkFaint }]}>
              Demo mode — no real money moves. Encrypted in the real app.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}