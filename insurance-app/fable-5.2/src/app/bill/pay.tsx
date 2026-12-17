/**
 * Paying. One decision per screen, and when it doesn't go through the app
 * says so plainly, says nothing was taken, and puts the fix right there.
 */
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { router } from 'expo-router';
import type { PayResponse } from '../../../shared/types';
import { newId, NoSignal, payBill, useStore } from '../../lib/store';
import { dateLong, inDays, money } from '../../lib/format';
import { success, warning } from '../../lib/feedback';
import { useColors } from '../../theme';
import { announce, Btn, Card, Fact, goBack, goHome, Screen, T, Tile } from '../../ui/kit';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/icons';
import { CallButton, ConnectionNote } from '../../ui/parts';

type Phase = 'choose' | 'paying' | 'declined' | 'nosignal' | 'paid';

export default function Pay() {
  const c = useColors();
  const bill = useStore((s) => s.account.bill);
  const company = useStore((s) => s.account.company);
  const online = useStore((s) => s.net.online);
  const def = bill.methods.find((m) => m.isDefault) ?? bill.methods[0];
  const [methodId, setMethodId] = useState<string>(def?.id ?? 'new-card');
  const [phase, setPhase] = useState<Phase>(bill.status === 'paid' ? 'paid' : 'choose');
  const [problem, setProblem] = useState<string>('');
  const [fieldProblem, setFieldProblem] = useState<string>('');
  const [card, setCard] = useState({ number: '', exp: '', zip: '' });
  const [failedMethod, setFailedMethod] = useState<string>('');
  const [declined, setDeclined] = useState<string[]>([]);
  // One id per attempt, so asking twice about the same attempt can never charge twice.
  const attempt = useRef(newId('pay-'));

  const amount = money(bill.amountDue, true);
  const labelOf = (id: string) => bill.methods.find((m) => m.id === id)?.label ?? 'the new card';

  /** What can be seen to be wrong without asking the bank: said on the spot. */
  const cardProblem = (): string => {
    const digits = card.number.replace(/\D/g, '');
    if (!digits.length) return 'The card number is missing. Nothing was charged.';
    if (digits.length < 13) return 'The card number looks too short. Nothing was charged.';
    const m = /^(\d{2})\/(\d{2})$/.exec(card.exp);
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return 'The expiry date needs a month and a year, like 08/29. Nothing was charged.';
    const now = new Date();
    if (2000 + Number(m[2]) < now.getFullYear() || (2000 + Number(m[2]) === now.getFullYear() && Number(m[1]) < now.getMonth() + 1)) return 'That expiry date has already passed. Nothing was charged.';
    if (card.zip.length !== 5) return 'The ZIP code needs five digits. Nothing was charged.';
    return '';
  };

  const pay = async (id: string) => {
    setMethodId(id);
    setFieldProblem('');
    if (id === 'new-card') {
      const wrong = cardProblem();
      if (wrong) {
        setFieldProblem(wrong);
        warning();
        announce(wrong);
        return;
      }
    }
    setPhase('paying');
    announce('Asking your bank. This takes a few seconds.');
    let res: PayResponse;
    try {
      res = await payBill({ clientId: attempt.current, billId: bill.id, methodId: id, newCard: id === 'new-card' ? card : undefined });
    } catch (e) {
      // We don't know if the bank heard us. Keep the same attempt id so trying again is safe.
      setPhase('nosignal');
      setProblem(e instanceof NoSignal ? 'There is no signal, so we could not reach your bank.' : 'We could not reach your bank just now.');
      warning();
      announce('The payment did not go through. Nothing was charged.');
      return;
    }
    attempt.current = newId('pay-');
    if (res.ok) {
      setPhase('paid');
      success();
      announce(`Paid. ${amount}. Thank you.`);
      return;
    }
    if (res.code === 'already_paid') {
      setPhase('paid');
      return;
    }
    if (res.code === 'invalid') {
      setFieldProblem(res.message);
      setPhase('choose');
      announce(res.message);
      return;
    }
    setFailedMethod(id);
    setDeclined((d) => (d.includes(id) ? d : [...d, id]));
    // next time the choice is shown, don't offer the one that was just refused first
    const other = bill.methods.find((m) => m.id !== id && !declined.includes(m.id));
    if (other) setMethodId(other.id);
    setProblem(res.message);
    setPhase('declined');
    warning();
    announce('The payment did not go through. Nothing was charged. You can fix it here.');
  };

  if (phase === 'paid') {
    const p = bill.paid;
    return (
      <Screen testID="pay-paid" title="Paid. Thank you." footer={<Btn testID="pay-done" kind="solid" size="big" label="Done" onPress={goHome} />}>
        <Card tone="good">
          <Icon name="check-circle" size={56} color={c.good} strokeWidth={1.8} />
          <T v="figure" color={c.good}>
            {amount}
          </T>
          <Fact label="Paid from" value={p?.method ?? labelOf(methodId)} />
          <Fact label="When" value={dateLong(p?.date ?? new Date())} />
          <Fact label="Confirmation" value={p?.confirmation ?? ''} strong />
          <T v="small">Nothing more is due. Your next bill comes around {dateLong(bill.nextBillDate)}. A receipt is on its way to your email.</T>
        </Card>
      </Screen>
    );
  }

  if (phase === 'paying') {
    return (
      <Screen testID="pay-paying" title="Asking your bank…">
        <Card>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={c.text} accessibilityLabel="Working" />
            <T v="lead" style={{ flex: 1 }}>
              This takes a few seconds. Keep this screen open.
            </T>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'declined' || phase === 'nosignal') {
    const others = bill.methods.filter((m) => m.id !== failedMethod);
    return (
      <Screen testID={`pay-${phase}`} title="That didn't go through" back onBack={() => setPhase('choose')}>
        <Card tone="warn" testID="pay-problem">
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Icon name="info" size={30} color={c.warn} strokeWidth={2.2} />
            <View style={{ flex: 1, gap: 6 }}>
              <T v="heading" heading={2}>
                Nothing was charged.
              </T>
              <T>{problem.replace(/\s*Nothing was charged\.\s*/g, ' ').trim()}</T>
              {phase === 'nosignal' ? (
                <T>
                  Your insurance has not changed, and this bill is not due until {dateLong(bill.dueDate)} ({inDays(bill.dueDate)}).
                </T>
              ) : null}
            </View>
          </View>
        </Card>

        <T v="heading" heading={2} testID="pay-nosignal-head">
          {phase === 'nosignal' ? (online ? 'You have signal again' : 'When you have signal') : 'Fix it now'}
        </T>
        {phase === 'nosignal' ? (
          <Btn testID="pay-retry" kind={online === false ? 'outline' : 'accent'} size="big" icon="refresh" label="Try again" sub={online === false ? 'Still no signal' : undefined} onPress={() => pay(methodId)} />
        ) : (
          <View style={{ gap: 12 }}>
            {others.map((m, i) => (
              <Btn key={m.id} testID={`fix-${m.id}`} kind={i === 0 ? 'accent' : 'outline'} size="big" icon={m.kind === 'bank' ? 'bank' : 'card'} label={`Pay ${amount} from ${m.label}`} sub={m.detail} onPress={() => pay(m.id)} align="left" />
            ))}
            <Btn
              testID="fix-new-card"
              kind="outline"
              icon="plus"
              label="Use a different card"
              align="left"
              onPress={() => {
                setMethodId('new-card');
                setPhase('choose');
              }}
            />
            <Btn testID="fix-retry" kind="outline" icon="refresh" label={`Try ${labelOf(failedMethod)} again`} align="left" onPress={() => pay(failedMethod)} />
          </View>
        )}
        <CallButton phone={company.officePhone} label="Or pay by phone with a person" sub={`${company.officePhone} · ${company.officeHours}`} />
        <Btn testID="pay-later" kind="quiet" label="Leave it for now" onPress={() => goBack('/bill')} />
      </Screen>
    );
  }

  return (
    <Screen
      testID="pay-choose"
      back
      title={`Pay ${amount}`}
      eyebrow={`Due ${dateLong(bill.dueDate)}`}
      footer={
        <View style={{ gap: 8 }}>
          {fieldProblem ? (
            <T v="bold" color={c.warn} testID="field-problem-foot" accessibilityRole="alert">
              {fieldProblem}
            </T>
          ) : null}
          <Btn testID="pay-now" kind="accent" size="big" label={`Pay ${amount} now`} sub={`From ${labelOf(methodId)}`} onPress={() => pay(methodId)} />
        </View>
      }
    >
      <ConnectionNote compact />
      {online === false ? <T>Paying needs signal. Nothing is taken without it, and nothing is queued up behind your back.</T> : null}
      <T v="heading" heading={2}>
        How do you want to pay?
      </T>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="How do you want to pay?">
        {bill.methods.map((m) => (
          <Tile
            key={m.id}
            testID={`method-${m.id}`}
            role="radio"
            checked={methodId === m.id}
            selected={methodId === m.id}
            icon={m.kind === 'bank' ? 'bank' : 'card'}
            title={m.label}
            sub={declined.includes(m.id) ? 'The bank refused this one a moment ago' : m.detail}
            right={<Icon name={methodId === m.id ? 'check-circle' : 'plus'} size={26} color={methodId === m.id ? c.good : 'transparent'} strokeWidth={2.2} />}
            onPress={() => setMethodId(m.id)}
          />
        ))}
        <Tile
          testID="method-new-card"
          role="radio"
          checked={methodId === 'new-card'}
          selected={methodId === 'new-card'}
          icon="plus"
          title="A different card"
          right={<Icon name="check-circle" size={26} color={methodId === 'new-card' ? c.good : 'transparent'} strokeWidth={2.2} />}
          onPress={() => setMethodId('new-card')}
        />
      </View>
      {methodId === 'new-card' ? (
        <Card>
          {fieldProblem ? (
            <View style={{ flexDirection: 'row', gap: 10 }} {...(Platform.OS === 'web' ? ({ 'aria-hidden': true } as any) : {})}>
              <Icon name="info" size={24} color={c.warn} />
              <T v="bold" color={c.warn} style={{ flex: 1 }} testID="field-problem">
                {fieldProblem}
              </T>
            </View>
          ) : null}
          <Field
            testID="card-number"
            label="Card number"
            value={card.number}
            onChangeText={(t) => {
              setFieldProblem('');
              // shown in fours, the way it is printed on the card
              const digits = t.replace(/\D/g, '').slice(0, 19);
              setCard({ ...card, number: digits.replace(/(.{4})(?=.)/g, '$1 ') });
            }}
            keyboardType="number-pad"
            autoComplete="cc-number"
            placeholder="The long number"
          />
          <Field
            testID="card-exp"
            label="Expires"
            help="Month and year, like 08/29"
            value={card.exp}
            onChangeText={(t) => {
              let v = t.replace(/[^\d]/g, '').slice(0, 4);
              if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
              setFieldProblem('');
              setCard({ ...card, exp: v });
            }}
            keyboardType="number-pad"
            autoComplete="cc-exp"
            placeholder="MM/YY"
          />
          <Field
            testID="card-zip"
            label="ZIP code"
            help="The five digits where the card's bills go"
            value={card.zip}
            onChangeText={(t) => {
              setFieldProblem('');
              setCard({ ...card, zip: t.replace(/[^\d]/g, '').slice(0, 5) });
            }}
            keyboardType="number-pad"
            autoComplete="postal-code"
          />
        </Card>
      ) : null}
      <T v="small" soft>
        You&apos;ll see right away whether it worked. If it doesn&apos;t, nothing is taken and you can fix it on the spot.
      </T>
    </Screen>
  );
}
