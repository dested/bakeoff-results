import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { goTab } from '../lib/nav';
import { router } from 'expo-router';
import { Card, Field, PageHeader, Row, Screen } from '../ui/Layout';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { T } from '../ui/Text';
import { api, HttpError, NetworkError } from '../lib/api';
import { feedback } from '../lib/feedback';
import { spaceToPress } from '../ui/keys';
import { dateLong, moneyExact, uid } from '../lib/format';
import { addMethod, applyPayment, sync, useOnline, useStore } from '../lib/store';
import { radius, useTheme } from '../theme';
import type { PayFailure, Payment } from '../types';

function fmtCard(v: string) {
  return v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
}
function fmtExp(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export default function Pay() {
  const t = useTheme();
  const me = useStore((s) => s.me);
  const online = useOnline();
  const bill = me.bill;
  const [method, setMethod] = useState<string>(me.paymentMethods.find((m) => m.isDefault)?.id ?? me.paymentMethods[0]?.id ?? '');
  const [phase, setPhase] = useState<'choose' | 'paying' | 'failed' | 'paid' | 'adding'>(bill.status === 'paid' ? 'paid' : 'choose');
  const [fail, setFail] = useState<PayFailure | null>(null);
  const [failedMethod, setFailedMethod] = useState<string>('');
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [num, setNum] = useState('');
  const [exp, setExp] = useState('');
  const [cvc, setCvc] = useState('');
  const [zip, setZip] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [cardBusy, setCardBusy] = useState(false);
  const label = (id: string) => me.paymentMethods.find((m) => m.id === id)?.label ?? 'your card';
  const paying = useRef(false);
  const attemptId = useRef<{ method: string; id: string } | null>(null);

  // the bill may turn out to be paid already (reload, a second device, or a reply that got lost on the way)
  useEffect(() => {
    if (bill.status === 'paid' && phase !== 'paid' && phase !== 'paying') {
      setReceipt((r) => r ?? me.payments.find((p) => p.status === 'paid') ?? null);
      setPhase('paid');
    }
  }, [bill.status, phase]);

  const pay = async (methodId: string) => {
    if (paying.current) return; // a second tap while the first is still going does nothing
    paying.current = true;
    setMethod(methodId);
    setPhase('paying');
    setFail(null);
    // one key per payment attempt: if the answer gets lost and you try again, you cannot be charged twice
    if (!attemptId.current || attemptId.current.method !== methodId) attemptId.current = { method: methodId, id: uid('pay') };
    try {
      const r = await api.pay({ clientId: attemptId.current.id, methodId, cents: bill.totalCents });
      if (r.ok) {
        applyPayment(r.bill, r.payment);
        setReceipt(r.payment);
        setPhase('paid');
        feedback.success();
        sync();
      } else {
        setFail(r);
        setFailedMethod(methodId);
        setPhase('failed');
        feedback.warn();
        attemptId.current = null; // a declined payment is over; the next try is a new one
        sync();
      }
    } catch (e) {
      const offline = e instanceof NetworkError && e.message === 'offline'; // switched off: nothing was ever sent
      setFail({
        ok: false,
        code: 'network',
        title: offline ? 'No signal right now' : "We couldn't confirm your payment",
        message: offline
          ? 'Nothing was charged. A payment needs a connection, so it was not sent.'
          : 'We did not hear back, so we are not sure whether it went through. Your bill will show as paid if it did. You cannot be charged twice for the same bill.',
        advice: `${offline ? 'Try again when you have signal.' : 'Check the Bill screen in a moment before you try again.'} Your bill is due ${dateLong(bill.dueDate)}, and nothing changes with your coverage before ${dateLong(bill.graceUntil)}.`,
      });
      setFailedMethod(methodId);
      setPhase('failed');
      feedback.warn();
      sync();
      if (e instanceof HttpError) console.warn('pay http', e.status);
    } finally {
      paying.current = false;
    }
  };

  const addAndPay = async () => {
    const e: Record<string, string> = {};
    const digits = num.replace(/\D/g, '');
    if (digits.length < 13) e.num = 'Check the card number. It is usually 16 digits.';
    const m = /^(\d{2})\/(\d{2})$/.exec(exp);
    if (!m || +m[1] < 1 || +m[1] > 12) e.exp = 'Use month and year, like 08/28.';
    else if (new Date(2000 + +m[2], +m[1], 0, 23, 59).getTime() < Date.now()) e.exp = 'That card has expired. Try another.';
    if (!/^\d{3,4}$/.test(cvc)) e.cvc = 'The 3 digits on the back of the card.';
    if (zip.replace(/\D/g, '').length < 5) e.zip = 'Your 5-digit ZIP code.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setCardBusy(true);
    try {
      const r = await api.addCard({ number: digits, exp, cvc, zip });
      addMethod(r.method);
      setCardBusy(false);
      await pay(r.method.id);
    } catch (err) {
      setCardBusy(false);
      setErrs({ num: err instanceof NetworkError ? 'No signal right now. Try again when you have signal.' : 'We could not add that card. Please check the details.' });
    }
  };

  const back = () => (router.canGoBack() ? router.back() : goTab('/bill'));

  /* ---- paid ---- */
  if (phase === 'paid') {
    return (
      <Screen tabs={false} footer={<Button testID="pay-done" label="Done" onPress={() => goTab('/bill')} />}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 24 }} aria-live="polite" role="status">
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: t.okSolid, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={56} color="#FFFFFF" />
          </View>
          <T h={1} v="display" align="center">
            Paid. Thank you.
          </T>
          <T v="amount" testID="paid-amount">
            {moneyExact(receipt?.cents ?? bill.totalCents)}
          </T>
        </View>
        <Card tone="ok">
          <View style={{ gap: 4 }}>
            <T v="body">{receipt?.methodLabel}</T>
            <T v="small">Receipt {receipt?.receiptNo}</T>
            <T v="body">Nothing more to pay for {bill.periodLabel}.</T>
          </View>
        </Card>
      </Screen>
    );
  }

  /* ---- failed ---- */
  if (phase === 'failed' && fail) {
    const others = me.paymentMethods.filter((m) => m.id !== failedMethod);
    return (
      <Screen tabs={false}>
        <PageHeader title="Payment" back={back} backLabel="Bill" />
        <Card tone="warn" testID="pay-failed" border={3}>
          <View style={{ gap: 10 }} aria-live="assertive" role="alert">
            <Row style={{ alignItems: 'flex-start' }} gap={12}>
              <Icon name="credit-card-off-outline" size={34} color="warnInk" />
              <T h={2} v="title" color="warnInk" style={{ flex: 1 }}>
                {fail.title}
              </T>
            </Row>
            {/charged|sure/i.test(fail.message) ? null : (
              <T v="bodyBold" color="warnInk">
                Nothing was charged.
              </T>
            )}
            <T v="body" color="warnInk">
              {fail.message}
            </T>
            <T v="body" color="warnInk">
              {fail.advice}
            </T>
          </View>
        </Card>
        <T h={2} v="heading">
          Fix it now
        </T>
        <View style={{ gap: 10 }}>
          {fail.code !== 'network'
            ? others.map((m, i) => <Button key={m.id} testID={`pay-with-${m.id}`} variant={i === 0 ? 'primary' : 'secondary'} icon={m.type === 'bank' ? 'bank-outline' : 'credit-card-outline'} label={`Pay ${moneyExact(bill.totalCents)} with ${m.label}`} onPress={() => pay(m.id)} />)
            : null}
          <Button testID="pay-retry" variant={fail.code === 'network' ? 'primary' : 'secondary'} size="md" icon="refresh" label={`Try ${label(failedMethod)} again`} onPress={() => pay(failedMethod)} />
          {fail.code !== 'network' ? <Button testID="pay-add" variant="secondary" size="md" icon="plus" label="Use a different card" onPress={() => setPhase('adding')} /> : null}
          <Button variant="quiet" size="md" label="I'll do this later" onPress={() => goTab('/bill')} />
        </View>
        <T v="small">
          Due {dateLong(bill.dueDate)}. Your coverage stays as it is until {dateLong(bill.graceUntil)}.
        </T>
      </Screen>
    );
  }

  /* ---- add card ---- */
  if (phase === 'adding') {
    return (
      <Screen tabs={false} footer={<Button testID="add-card-pay" label={`Add card and pay ${moneyExact(bill.totalCents)}`} loading={cardBusy} icon="lock-outline" onPress={addAndPay} />}>
        <PageHeader title="Use a different card" back={() => setPhase(fail ? 'failed' : 'choose')} backLabel="Back" />
        <Field testID="card-number" label="Card number" keyboardType="number-pad" inputMode="numeric" autoComplete="cc-number" value={num} onChangeText={(v) => { setNum(fmtCard(v)); setErrs((e) => ({ ...e, num: '' })); }} error={errs.num} placeholder="1234 5678 9012 3456" />
        <Row gap={12} style={{ alignItems: 'flex-start' }} wrap>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Field testID="card-exp" label="Expires" keyboardType="number-pad" inputMode="numeric" autoComplete="cc-exp" value={exp} onChangeText={(v) => { setExp(fmtExp(v)); setErrs((e) => ({ ...e, exp: '' })); }} error={errs.exp} placeholder="MM/YY" />
          </View>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Field testID="card-cvc" label="Security code" keyboardType="number-pad" inputMode="numeric" autoComplete="cc-csc" value={cvc} onChangeText={(v) => { setCvc(v.replace(/\D/g, '').slice(0, 4)); setErrs((e) => ({ ...e, cvc: '' })); }} error={errs.cvc} placeholder="123" />
          </View>
        </Row>
        <Field testID="card-zip" label="ZIP code" keyboardType="number-pad" inputMode="numeric" autoComplete="postal-code" value={zip} onChangeText={(v) => { setZip(v.replace(/\D/g, '').slice(0, 5)); setErrs((e) => ({ ...e, zip: '' })); }} error={errs.zip} placeholder="56478" />
        <T v="small">Your card details go straight to our payment company. We only keep the last 4 digits.</T>
      </Screen>
    );
  }

  /* ---- choose ---- */
  return (
    <Screen
      tabs={false}
      footer={
        <>
          <Button testID="pay-confirm" variant="lantern" icon="lock-outline" label={`Pay ${moneyExact(bill.totalCents)}`} loading={phase === 'paying'} disabled={!method} onPress={() => pay(method)} />
          {!online ? <T v="small" color="warnInk">No signal. Payments need a connection.</T> : null}
        </>
      }
    >
      <PageHeader title="Pay your bill" back={back} backLabel="Bill" />
      <Card tone="quiet">
        <View style={{ gap: 2 }}>
          <T v="small">Total due {dateLong(bill.dueDate)}</T>
          <T v="amount">{moneyExact(bill.totalCents)}</T>
        </View>
      </Card>
      <T h={2} v="heading">
        Pay with
      </T>
      <View role="radiogroup" aria-label="Payment method" style={{ gap: 10 }}>
        {me.paymentMethods.map((m) => {
          const on = method === m.id;
          return (
            <Pressable
              key={m.id}
              testID={`method-${m.id}`}
              role="radio"
              aria-checked={on}
              aria-label={m.label}
              {...spaceToPress(() => setMethod(m.id))}
              onPress={() => {
                feedback.tap();
                setMethod(m.id);
              }}
              style={({ pressed }) => ({ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.lg, borderWidth: on ? 3 : 2, borderColor: on ? t.brand : t.edge, backgroundColor: on ? t.brandSoft : t.surface, opacity: pressed ? 0.9 : 1 })}
            >
              <Icon name={m.type === 'bank' ? 'bank-outline' : 'credit-card-outline'} size={30} color={on ? 'brand' : 'inkSoft'} />
              <View style={{ flex: 1 }}>
                <T v="bodyBold">{m.label}</T>
                {m.exp ? <T v="small">Expires {m.exp}</T> : null}
              </View>
              <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={28} color={on ? 'brand' : 'inkSoft'} />
            </Pressable>
          );
        })}
        <Button testID="pay-add-card" variant="secondary" size="md" icon="plus" label="Use a different card" onPress={() => setPhase('adding')} />
      </View>
    </Screen>
  );
}
