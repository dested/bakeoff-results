// Paying the bill, in one screen: choose how, pay, and then either a receipt
// or a calm "that didn't work, here's what you can do" with fixes right there.
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import type { Bill, PayMethod, Payment } from '../data/seed';
import { feedback } from '../lib/feedback';
import { date, dayName, daysUntil, money, time } from '../lib/format';
import { apiFetch, HttpError, OfflineError, useSignal } from '../lib/net';
import { persist, setState, uid, useStore } from '../lib/store';
import { refreshWorld } from '../lib/sync';
import { useTheme } from '../theme';
import { Btn, Card, Divider, Icon, Screen, T, type IconName } from '../ui';

type Step = 'choose' | 'declined' | 'done' | 'offline' | 'unsure';
type Decline = { title: string; message: string; method: string; methodId: string };
type Receipt = { amount: number; method: string; confirmation: string; at: string };
type PayResult = { ok: boolean; already?: boolean; payment?: Payment; bill?: Bill };

function dueDay(iso: string) {
  const d = new Date(iso);
  return `${dayName(iso)}, ${date(iso, d.getFullYear() !== new Date().getFullYear())}`;
}

function dueRel(iso: string) {
  const n = daysUntil(iso);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? `in ${n}\u00a0days` : n === -1 ? 'yesterday' : `${-n}\u00a0days ago`;
}

export default function PayScreen() {
  const { c, scale } = useTheme();
  const bill = useStore((s) => s.world.bill);
  const methods = useStore((s) => s.world.methods);
  const payments = useStore((s) => s.world.payments);
  const company = useStore((s) => s.world.company);
  const signal = useSignal();

  // Visa first and preselected.
  const ordered = useMemo(() => [...methods].sort((a, b) => (a.id === 'visa' ? -1 : b.id === 'visa' ? 1 : 0)), [methods]);
  const [methodId, setMethodId] = useState<string>(ordered[0]?.id ?? 'visa');
  const [step, setStep] = useState<Step>('choose');
  const [busy, setBusy] = useState<null | 'main' | 'other' | 'retry'>(null);
  const [decline, setDecline] = useState<Decline | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [unsureWhy, setUnsureWhy] = useState<'connection' | 'server'>('connection');
  // The amount as it was when this screen opened; it doesn't jump if the bill refreshes.
  const amount = useRef(bill.amount).current;
  const openedPaid = useRef(bill.status === 'paid').current;
  // After a try whose outcome we don't know (connection dropped mid-way), the
  // next try reuses its id, so the same payment can never be taken twice.
  const unsureTry = useRef<{ clientId: string; methodId: string; retry: boolean } | null>(null);

  // Each new result (declined, paid, no signal): take a screen reader to its heading.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || step === 'choose') return;
    const t = setTimeout(() => {
      const id = step === 'done' || step === 'unsure' ? 'pay-done-screen' : `pay-${step}`;
      const h = (document.querySelector(`[data-testid="${id}"] [role="heading"]`) ?? document.querySelector(`[data-testid="pay-unsure"] [role="heading"]`)) as HTMLElement | null;
      if (h) {
        h.setAttribute('tabindex', '-1');
        h.style.outline = 'none';
        h.focus({ preventScroll: true });
      }
    }, 120);
    return () => clearTimeout(t);
  }, [step]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/bill'));
  const call = () => Linking.openURL('tel:' + company.servicePhoneDial).catch(() => {});
  const methodOf = (id: string) => methods.find((m) => m.id === id);
  const ic = Math.min(scale, 1.4);

  const finish = (res: PayResult, mId: string) => {
    const pay = res.payment;
    const b = res.bill;
    const conf = pay?.confirmation ?? b?.confirmation ?? '';
    const fromList = payments.find((p) => p.confirmation === conf);
    const r: Receipt = {
      amount: pay?.amount ?? b?.amount ?? amount,
      method: pay?.method ?? fromList?.method ?? methodOf(mId)?.label ?? '',
      confirmation: conf,
      at: pay?.at ?? b?.paidAt ?? new Date().toISOString(),
    };
    setReceipt(r);
    setStep('done');
    feedback('saved');
    setState((s) => ({
      world: {
        ...s.world,
        bill: b ?? { ...s.world.bill, status: 'paid', paidAt: r.at, confirmation: r.confirmation },
        payments: pay && !s.world.payments.some((p) => p.id === pay.id) ? [pay, ...s.world.payments] : s.world.payments,
      },
    }));
    persist('world');
    refreshWorld();
  };

  const attempt = async (mId: string, retry: boolean, which: 'main' | 'other' | 'retry') => {
    if (busy) return;
    if (signal === 'offline') {
      feedback('warn');
      setStep('offline');
      return;
    }
    const again = unsureTry.current && unsureTry.current.methodId === mId ? unsureTry.current : null;
    const clientId = again ? again.clientId : uid('pay');
    const sendRetry = again ? again.retry : retry;
    unsureTry.current = null;
    setBusy(which);
    try {
      const res = await apiFetch<PayResult>('/api/payments', {
        method: 'POST',
        body: JSON.stringify({ clientId, methodId: mId, amount, ...(sendRetry ? { retry: true } : {}) }),
      });
      finish(res, mId);
    } catch (e) {
      if (e instanceof HttpError && e.status === 402) {
        const b = e.body || {};
        setDecline({
          title: b.title || 'Your bank said no this time',
          message: b.message || 'Your bank didn’t accept the payment.',
          method: b.method || methodOf(mId)?.label || 'your card',
          methodId: mId,
        });
        setStep('declined');
        feedback('warn');
      } else {
        // The payment may or may not have arrived. Keep its id for the next try.
        unsureTry.current = { clientId, methodId: mId, retry: sendRetry };
        setUnsureWhy(e instanceof OfflineError ? 'connection' : 'server');
        setStep('unsure');
        feedback('warn');
      }
    } finally {
      setBusy(null);
    }
  };

  // ---------------------------------------------------------------- already paid / done
  const storeReceipt: Receipt | null =
    bill.status === 'paid' && bill.confirmation
      ? {
          amount: bill.amount,
          method: payments.find((p) => p.confirmation === bill.confirmation)?.method ?? '',
          confirmation: bill.confirmation,
          at: bill.paidAt ?? new Date().toISOString(),
        }
      : null;

  if (step === 'done' && receipt) return <Done receipt={receipt} onDone={close} heading="Paid. Thank you." />;
  // If we lost the connection but the payment did arrive, say so as soon as we know.
  if (step === 'unsure' && storeReceipt) return <Done receipt={storeReceipt} onDone={close} heading="It went through. Thank you." />;
  if (openedPaid && step === 'choose' && storeReceipt) return <Done receipt={storeReceipt} onDone={close} heading="This bill is already paid" />;

  // ---------------------------------------------------------------- declined
  if (step === 'declined' && decline) {
    const other = methods.find((m) => m.id !== decline.methodId);
    const declinedMethod = methodOf(decline.methodId);
    const isCard = declinedMethod?.kind !== 'bank';
    return (
      <Screen onBack={close} backLabel="Close" backIcon="x" testID="pay-declined">
        {scale < 1.3 ? (
          <View style={{ width: Math.round(64 * ic), height: Math.round(64 * ic), borderRadius: 999, backgroundColor: c.amberSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={isCard ? 'card' : 'dollar'} size={Math.round(32 * ic)} color={c.ink} stroke={2.2} />
          </View>
        ) : null}
        <T v="title" heading={1} aria-live="polite">
          {decline.title}
        </T>
        <T>{decline.message}</T>
        <T v="h2" heading={2} style={{ marginTop: 4 }}>
          What would you like to do?
        </T>
        {other ? (
          <Btn
            kind="primary"
            align="left"
            icon={other.kind === 'bank' ? 'dollar' : 'card'}
            label={`Pay from ${other.label} instead`}
            sub={other.detail}
            testID="pay-other"
            busy={busy === 'other'}
            disabled={!!busy && busy !== 'other'}
            onPress={() => {
              setMethodId(other.id);
              attempt(other.id, false, 'other');
            }}
          />
        ) : null}
        <Btn
          kind="secondary"
          align="left"
          icon="refresh"
          label={isCard ? 'Try the card again' : 'Try again'}
          sub="Sometimes it goes through the second time"
          testID="pay-retry"
          busy={busy === 'retry'}
          disabled={!!busy && busy !== 'retry'}
          onPress={() => attempt(decline.methodId, true, 'retry')}
        />
        <Btn kind="secondary" align="left" icon="phone" label="Call us to pay by phone" sub={company.servicePhone} testID="pay-call" onPress={call} />
        <Card tone="good" testID="pay-reassure">
          <Reassure text="Nothing was taken." />
          <Reassure text="Your cover is not affected." />
          <Reassure text={`The bill is due ${dueDay(bill.dueDate)}.`} />
        </Card>
        <Btn kind="quiet" label="Not now" testID="pay-notnow" onPress={close} />
      </Screen>
    );
  }

  // ---------------------------------------------------------------- no signal, nothing sent
  if (step === 'offline') {
    const back = signal !== 'offline';
    return (
      <Screen onBack={close} backLabel="Close" backIcon="x" testID="pay-offline">
        <View style={{ width: Math.round(64 * ic), height: Math.round(64 * ic), borderRadius: 999, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={back ? 'signal' : 'signalOff'} size={Math.round(32 * ic)} color={c.ink} stroke={2.2} />
        </View>
        <T v="title" heading={1} aria-live="polite">
          {back ? 'You have signal again' : 'Paying needs signal'}
        </T>
        <T>{back ? 'Nothing was sent before, so you can pay now.' : 'There’s no signal right now, so nothing was sent.'}</T>
        <Card tone="good">
          <Reassure text="Nothing is lost, and nothing was taken." />
          <Reassure text="Your cover is not affected." />
          <Reassure
            text={
              daysUntil(bill.dueDate) > 0
                ? `Your bill isn’t due until ${dueDay(bill.dueDate)}. Nothing happens before then.`
                : `Your bill is due ${dueRel(bill.dueDate)}. If you can’t get signal, call us and we’ll take it by phone.`
            }
          />
        </Card>
        {back ? (
          <Btn
            kind="primary"
            size="xl"
            label={`Pay ${money(amount)} now`}
            sub={methodOf(methodId) ? `from ${methodOf(methodId)!.label}` : undefined}
            testID="pay-confirm"
            busy={busy === 'main'}
            onPress={() => attempt(methodId, false, 'main')}
          />
        ) : (
          <T color={c.inkSoft}>This screen changes by itself when signal comes back.</T>
        )}
        <Btn kind="secondary" icon="phone" label="Call us to pay by phone" sub={company.servicePhone} testID="pay-call" onPress={call} />
        <Btn kind="quiet" label="Not now" testID="pay-notnow" onPress={close} />
      </Screen>
    );
  }

  // ---------------------------------------------------------------- sent, but no answer
  if (step === 'unsure') {
    const again = unsureTry.current;
    const mLabel = methodOf(again?.methodId ?? methodId)?.label ?? '';
    return (
      <Screen onBack={close} backLabel="Close" backIcon="x" testID="pay-unsure">
        <View style={{ width: Math.round(64 * ic), height: Math.round(64 * ic), borderRadius: 999, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={unsureWhy === 'connection' ? 'signalOff' : 'hourglass'} size={Math.round(32 * ic)} color={c.ink} stroke={2.2} />
        </View>
        <T v="title" heading={1} aria-live="polite">
          {unsureWhy === 'connection' ? 'We lost the connection' : 'We didn’t hear back'}
        </T>
        <T>
          {unsureWhy === 'connection'
            ? 'It dropped before we heard back, so we don’t know yet if the payment went through.'
            : 'Something went wrong on our side, so we don’t know yet if the payment went through.'}
        </T>
        <Card tone="alt">
          <Reassure text="You won’t be charged twice. Trying again checks first, and only pays if it didn’t go through." />
          <Reassure text="Your cover is not affected." />
          <Reassure text={`The bill is due ${dueDay(bill.dueDate)}.`} />
        </Card>
        <Btn
          kind="primary"
          size="xl"
          label="Check and finish"
          sub={signal === 'offline' ? 'Needs signal' : mLabel ? `from ${mLabel}` : undefined}
          testID="pay-confirm"
          busy={busy === 'main'}
          onPress={() => attempt(again?.methodId ?? methodId, again?.retry ?? false, 'main')}
        />
        <Btn kind="secondary" icon="phone" label="Call us to check" sub={company.servicePhone} testID="pay-call" onPress={call} />
        <Btn kind="quiet" label="Not now" testID="pay-notnow" onPress={close} />
      </Screen>
    );
  }

  // ---------------------------------------------------------------- choose and pay
  const method = methodOf(methodId);
  const offline = signal === 'offline';
  return (
    <Screen
      onBack={close}
      backLabel="Close"
      backIcon="x"
      testID="pay-choose"
      footer={
        <>
          <Btn
            kind="primary"
            size="xl"
            label={`Pay ${money(amount)}`}
            sub={offline ? 'Paying needs signal' : method ? `from ${method.label}` : undefined}
            testID="pay-confirm"
            busy={busy === 'main'}
            onPress={() => attempt(methodId, false, 'main')}
          />
          {busy ? (
            <T v="small" center color={c.inkSoft} aria-live="polite">
              Paying… this takes a few seconds.
            </T>
          ) : null}
        </>
      }>
      <T v="label" color={c.inkSoft}>
        Pay your bill
      </T>
      <View style={{ gap: 6 }}>
        <T v="huge" heading={1} testID="pay-amount">
          {money(amount)}
        </T>
        <T v="big">
          Due {dueDay(bill.dueDate)} — {dueRel(bill.dueDate)}
        </T>
      </View>

      {offline ? (
        <Card tone="alt" testID="pay-offline-note">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ paddingTop: 2 }}>
              <Icon name="signalOff" size={Math.round(26 * ic)} color={c.ink} stroke={2.2} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="bodyBold">No signal right now.</T>
              <T>
                Paying needs signal.
                {daysUntil(bill.dueDate) > 0 ? ` Your bill isn’t due until ${dueDay(bill.dueDate)}, so nothing happens before then.` : ''}
              </T>
            </View>
          </View>
        </Card>
      ) : null}

      <T v="h2" heading={2} style={{ marginTop: 8 }}>
        Pay from
      </T>
      <View role="radiogroup" aria-label="Pay from" style={{ gap: 12 }}>
        {ordered.map((m) => (
          <MethodRow key={m.id} m={m} selected={m.id === methodId} disabled={!!busy} onPress={() => setMethodId(m.id)} />
        ))}
      </View>
      <T v="small" color={c.inkSoft}>
        We take it once, today. You’ll get a confirmation number.
      </T>
    </Screen>
  );
}

function Reassure({ text }: { text: string }) {
  const { c, scale } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      <View style={{ paddingTop: 3 }}>
        <Icon name="check" size={Math.round(22 * Math.min(scale, 1.4))} color={c.good} stroke={2.8} />
      </View>
      <T v="bodyBold" style={{ flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

function MethodRow({ m, selected, onPress, disabled }: { m: PayMethod; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const { c, scale } = useTheme();
  const ic = Math.min(scale, 1.3);
  const icon: IconName = m.kind === 'bank' ? 'dollar' : 'card';
  return (
    <Pressable
      testID={`pay-method-${m.id}`}
      role="radio"
      aria-checked={selected}
      aria-label={`${m.label}. ${m.detail}`}
      disabled={disabled}
      onPress={() => {
        if (!selected) feedback('select');
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: 76,
          borderRadius: 18,
          borderWidth: selected ? 3 : 2,
          borderColor: selected ? c.pine : c.line,
          backgroundColor: pressed ? c.surfaceAlt : selected ? c.pineSoft : c.surface,
          paddingVertical: 14,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
        },
        Platform.OS === 'web' ? ({ cursor: disabled ? 'default' : 'pointer', userSelect: 'none' } as any) : null,
      ]}>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          borderWidth: 3,
          borderColor: selected ? c.pine : c.inkSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {selected ? <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.pine }} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="big">{m.label}</T>
        <T v="small" color={c.inkSoft}>
          {m.detail}
        </T>
      </View>
      <Icon name={icon} size={Math.round(28 * ic)} color={selected ? c.pine : c.inkSoft} stroke={2.2} />
    </Pressable>
  );
}

function Done({ receipt, onDone, heading }: { receipt: Receipt; onDone: () => void; heading: string }) {
  const { c, scale } = useTheme();
  const ic = Math.min(scale, 1.4);
  const d = new Date(receipt.at);
  const when = `${date(d, d.getFullYear() !== new Date().getFullYear())} at ${time(d)}`;
  return (
    <Screen onBack={onDone} backLabel="Close" backIcon="x" testID="pay-done-screen" footer={<Btn kind="pine" size="xl" label="Done" testID="pay-done" onPress={onDone} />}>
      <View style={{ width: Math.round(72 * ic), height: Math.round(72 * ic), borderRadius: 999, backgroundColor: c.good, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="check" size={Math.round(40 * ic)} color={c.bg} stroke={3} />
      </View>
      <T v="title" heading={1} color={c.good} aria-live="polite">
        {heading}
      </T>
      <T>Your bill is paid. There’s nothing more to do.</T>
      <Card tone="good" testID="pay-receipt">
        <View>
          <T v="label" color={c.inkSoft}>
            Amount
          </T>
          <T v="huge">{money(receipt.amount)}</T>
        </View>
        <Divider />
        {receipt.method ? (
          <>
            <Field label="Paid from" value={receipt.method} />
            <Divider />
          </>
        ) : null}
        <Field label="Confirmation number" value={receipt.confirmation} testID="pay-confirmation" selectable />
        <Divider />
        <Field label="Date" value={when} />
      </Card>
      <T v="small" color={c.inkSoft}>
        You can find this any time on the Bill tab.
      </T>
    </Screen>
  );
}

function Field({ label, value, selectable, testID }: { label: string; value: string; selectable?: boolean; testID?: string }) {
  const { c } = useTheme();
  return (
    <View>
      <T v="label" color={c.inkSoft}>
        {label}
      </T>
      <T v="big" selectable={selectable} testID={testID}>
        {value}
      </T>
    </View>
  );
}
