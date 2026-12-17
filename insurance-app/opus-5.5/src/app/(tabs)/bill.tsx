// The bill: what's due and when, why it changed, what each policy costs,
// autopay, and what's been paid before. Calm when there's no signal.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import type { Bill, PolicyKind } from '../../data/seed';
import { feedback } from '../../lib/feedback';
import { date, dayName, daysUntil, money } from '../../lib/format';
import { apiFetch, OfflineError, useSignal } from '../../lib/net';
import { persist, setState, useStore } from '../../lib/store';
import { useTheme } from '../../theme';
import { Btn, Card, Divider, Icon, Pill, Screen, T, type IconName } from '../../ui';

const KIND_ICON: Record<PolicyKind, IconName> = { car: 'car', home: 'house', boat: 'boat' };
const KIND_NAME: Record<PolicyKind, string> = { car: 'Car', home: 'House', boat: 'Boat' };

function sameYear(iso: string) {
  return new Date(iso).getFullYear() === new Date().getFullYear();
}

/** "Tuesday, December 23" and "in 6 days" */
function dueWords(iso: string) {
  const n = daysUntil(iso);
  const day = `${dayName(iso)}, ${date(iso, !sameYear(iso))}`;
  const rel = n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? `in ${n}\u00a0days` : n === -1 ? 'yesterday' : `${-n}\u00a0days ago`;
  const short = n >= 0 && n <= 6 ? dayName(iso) : date(iso);
  return { n, day, rel, short };
}

function signed(n: number) {
  return (n > 0 ? '+' : '') + money(n);
}

export default function BillScreen() {
  const { c, scale } = useTheme();
  const bill = useStore((s) => s.world.bill);
  const payments = useStore((s) => s.world.payments);
  const company = useStore((s) => s.world.company);
  const signal = useSignal();
  const [whyOpen, setWhyOpen] = useState(true);
  const due = dueWords(bill.dueDate);
  const paid = bill.status === 'paid';
  const diff = Math.round((bill.amount - bill.previousAmount) * 100) / 100;
  const stack = scale > 1.4;
  const ic = Math.min(scale, 1.4);
  const callService = () => Linking.openURL('tel:' + company.servicePhoneDial).catch(() => {});
  const paidWith = paid ? payments.find((p) => p.confirmation === bill.confirmation) : undefined;

  const whyTitle = diff > 0 ? `Why it went up ${money(diff)}` : diff < 0 ? `Why it went down ${money(-diff)}` : 'What changed';

  return (
    <Screen testID="bill-screen">
      {/* The bill */}
      {paid ? (
        <Card tone="good" testID="bill-paid">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: Math.round(52 * ic), height: Math.round(52 * ic), borderRadius: 999, backgroundColor: c.good, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={Math.round(30 * ic)} color={c.bg} stroke={3} />
            </View>
            <T v="title" heading={1} color={c.good} style={{ flexShrink: 1 }}>
              Paid, thank you
            </T>
          </View>
          <T v="big">
            {money(bill.amount)} paid{bill.paidAt ? ` ${date(bill.paidAt, !sameYear(bill.paidAt))}` : ''}
            {paidWith ? ` from ${paidWith.method}` : ''}.
          </T>
          {bill.confirmation ? (
            <View>
              <T v="label" color={c.inkSoft}>
                Confirmation number
              </T>
              <T v="bodyBold" selectable testID="bill-confirmation">
                {bill.confirmation}
              </T>
            </View>
          ) : null}
          <T>Nothing more to do for this bill.</T>
        </Card>
      ) : (
        <View style={{ gap: 14 }} testID="bill-due">
          <T v="label" color={c.inkSoft}>
            Your bill{bill.period ? ` for ${bill.period}` : ''}
          </T>
          <T v="title" heading={1}>
            <T v="huge">{money(bill.amount)}</T>
            {due.n < 0 ? ` was due ${due.short}` : due.n === 0 ? ' due today' : ` due ${due.short}`}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <View style={{ paddingTop: 2 }}>
              <Icon name="calendar" size={Math.round(24 * ic)} color={c.pine} stroke={2.2} />
            </View>
            <T v="big" style={{ flex: 1 }}>
              {due.day} — {due.rel}
            </T>
          </View>
          {diff !== 0 ? (
            <T color={c.inkSoft}>
              Last time it was {money(bill.previousAmount)}. It went {diff > 0 ? 'up' : 'down'} {money(Math.abs(diff))}. Here’s why, below.
            </T>
          ) : null}
          {bill.autopay ? (
            <Card tone="alt" style={{ padding: 14 }}>
              <T>
                <T v="bodyBold">Autopay is on.</T> We’ll take it {due.n <= 0 ? 'today' : `on ${due.short}`}. You don’t need to do anything.
              </T>
            </Card>
          ) : null}
          <Btn
            kind="primary"
            size="xl"
            icon="card"
            label={`Pay ${money(bill.amount)}`}
            sub={signal !== 'online' ? 'Paying needs signal' : undefined}
            testID="bill-pay"
            onPress={() => router.push('/pay')}
          />
          {signal !== 'online' ? (
            <Card tone="alt" testID="bill-offline">
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ paddingTop: 2 }}>
                  <Icon name="signalOff" size={Math.round(26 * ic)} color={c.ink} stroke={2.2} />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <T v="bodyBold">{signal === 'offline' ? 'No signal right now.' : 'We can’t reach Harbor & Pine right now.'}</T>
                  {due.n > 0 ? (
                    <T>
                      Paying needs signal. Your bill isn’t due until {due.day}, so nothing happens before then. Pay when you have signal again.
                    </T>
                  ) : (
                    <T>Paying needs signal. If you can’t get signal today, call us and we’ll take it over the phone.</T>
                  )}
                </View>
              </View>
            </Card>
          ) : null}
        </View>
      )}

      {/* Why it changed */}
      {bill.changes.length ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'flex-start' : 'center', gap: 8 }}>
            <T v="h2" heading={2} style={stack ? undefined : { flex: 1 }}>
              {whyTitle}
            </T>
            <Pressable
              testID="bill-why-toggle"
              role="button"
              aria-expanded={whyOpen}
              aria-label={whyOpen ? 'Hide why it changed' : 'Show why it changed'}
              onPress={() => {
                feedback('tap');
                setWhyOpen((o) => !o);
              }}
              style={({ pressed }) => [
                { minHeight: 56, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: pressed ? c.surfaceAlt : 'transparent' },
                Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
              ]}>
              <T v="bodyBold" color={c.pine}>
                {whyOpen ? 'Hide' : 'Show'}
              </T>
              <View style={{ transform: [{ rotate: whyOpen ? '180deg' : '0deg' }] }}>
                <Icon name="down" size={22} color={c.pine} stroke={2.6} />
              </View>
            </Pressable>
          </View>
          {whyOpen ? (
            <Card testID="bill-why">
              {bill.changes.map((ch, i) => (
                <View key={i} style={{ gap: 6 }}>
                  {i > 0 ? <Divider /> : null}
                  <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: 'flex-start', gap: stack ? 4 : 14 }}>
                    <View style={stack ? undefined : { minWidth: 92 }}>
                      <T v="big" color={ch.delta < 0 ? c.good : c.ink}>
                        {signed(ch.delta)}
                      </T>
                    </View>
                    <View style={{ flex: stack ? undefined : 1, gap: 4 }}>
                      <T v="label" color={c.inkSoft}>
                        {KIND_NAME[ch.policy]}
                      </T>
                      <T v="bodyBold">{ch.title}</T>
                      <T>{ch.text}</T>
                    </View>
                  </View>
                </View>
              ))}
              {bill.note ? (
                <>
                  <Divider />
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <View style={{ paddingTop: 2 }}>
                      <Icon name="info" size={Math.round(24 * ic)} color={c.pine} stroke={2.2} />
                    </View>
                    <T v="bodyBold" style={{ flex: 1 }}>
                      {bill.note}
                    </T>
                  </View>
                </>
              ) : null}
            </Card>
          ) : null}
        </View>
      ) : null}

      {/* Breakdown */}
      <T v="h2" heading={2} style={{ marginTop: 12 }}>
        What each policy costs
      </T>
      <Card testID="bill-lines">
        {bill.lines.map((l, i) => (
          <View key={l.policy} style={{ gap: 4 }}>
            {i > 0 ? <Divider /> : null}
            <LineRow icon={KIND_ICON[l.policy]} label={l.label} now={l.amount} before={l.previous} />
          </View>
        ))}
        <View style={{ height: 2, backgroundColor: c.line, marginVertical: 4 }} />
        <LineRow label="All together" now={bill.amount} before={bill.previousAmount} strong />
      </Card>

      {/* Autopay */}
      <T v="h2" heading={2} style={{ marginTop: 12 }}>
        Pay automatically
      </T>
      <Autopay bill={bill} />

      {/* History */}
      <T v="h2" heading={2} style={{ marginTop: 12 }}>
        Payments you’ve made
      </T>
      {payments.length ? (
        <Card testID="bill-history">
          {payments.map((p, i) => (
            <View key={p.id} style={{ gap: 4 }}>
              {i > 0 ? <Divider /> : null}
              <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'flex-start' : 'center', gap: 8 }}>
                <View style={{ flex: stack ? undefined : 1, gap: 2 }}>
                  <T v="bodyBold">
                    {money(p.amount)} on {date(p.at, !sameYear(p.at))}
                  </T>
                  <T v="small" color={c.inkSoft}>
                    {p.method}
                  </T>
                  {p.confirmation ? (
                    <T v="small" color={c.inkSoft} selectable>
                      Confirmation {p.confirmation}
                    </T>
                  ) : null}
                </View>
                {p.status === 'paid' ? <Pill label="Paid" tone="good" icon="check" /> : <Pill label="Didn’t go through" tone="plain" />}
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <T color={c.inkSoft}>No payments yet.</T>
      )}

      <Card tone="alt" style={{ marginTop: 12 }}>
        <T v="h3" heading={2}>
          Questions about your bill?
        </T>
        <T>Call us. If paying is hard right now, tell us. We can talk about it.</T>
        <Btn kind="secondary" icon="phone" label={`Call ${company.servicePhone}`} onPress={callService} testID="bill-call" />
      </Card>
    </Screen>
  );
}

function LineRow({ icon, label, now, before, strong }: { icon?: IconName; label: string; now: number; before: number; strong?: boolean }) {
  const { c, scale } = useTheme();
  const stack = scale > 1.4;
  const delta = Math.round((now - before) * 100) / 100;
  return (
    <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'flex-start' : 'center', gap: stack ? 2 : 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: stack ? undefined : 1 }}>
        {icon ? (
          <View style={{ flexShrink: 0 }}>
            <Icon name={icon} size={Math.round(24 * Math.min(scale, 1.4))} color={c.pine} stroke={2.2} />
          </View>
        ) : null}
        <T v={strong ? 'big' : 'bodyBold'} style={{ flexShrink: 1 }}>
          {label}
        </T>
      </View>
      <View style={{ alignItems: stack ? 'flex-start' : 'flex-end' }}>
        <T v={strong ? 'big' : 'bodyBold'}>{money(now)}</T>
        <T v="small" color={c.inkSoft}>
          {delta === 0 ? 'Same as last time' : `was ${money(before)} (${signed(delta)})`}
        </T>
      </View>
    </View>
  );
}

function Autopay({ bill }: { bill: Bill }) {
  const { c } = useTheme();
  const signal = useSignal();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'good' | 'info'; text: string } | null>(null);
  const on = bill.autopay;

  const toggle = async () => {
    if (busy) return;
    const next = !on;
    if (signal === 'offline') {
      feedback('warn');
      setMsg({ tone: 'info', text: 'Turning autopay on or off needs signal. Nothing changed. Try again when you have signal.' });
      return;
    }
    feedback('select');
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; bill?: Bill }>('/api/autopay', { method: 'POST', body: JSON.stringify({ on: next }) });
      setState((s) => ({ world: { ...s.world, bill: res?.bill ?? { ...s.world.bill, autopay: next } } }));
      persist('world');
      feedback('saved');
      setMsg({
        tone: 'good',
        text: next ? 'Autopay is on. We’ll take each bill from Checking ending 0921 on the day it’s due. Call us to use a different account.' : 'Autopay is off. We won’t take anything until you pay.',
      });
    } catch (e) {
      feedback('warn');
      setMsg({
        tone: 'info',
        text:
          e instanceof OfflineError
            ? 'That needs signal, and we couldn’t reach Harbor & Pine. Nothing changed. Try again when you have signal.'
            : 'That didn’t go through. Nothing changed. Please try again in a moment.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <Pressable
        testID="bill-autopay"
        role="switch"
        aria-checked={on}
        aria-busy={busy || undefined}
        aria-label={`Pay automatically. ${on ? 'On' : 'Off'}.`}
        onPress={toggle}
        style={({ pressed }) => [
          {
            minHeight: 72,
            borderRadius: 18,
            borderWidth: 2,
            borderColor: on ? c.good : c.line,
            backgroundColor: pressed ? c.surfaceAlt : c.surface,
            paddingVertical: 14,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            opacity: busy ? 0.7 : 1,
          },
          Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
        ]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="big">{busy ? 'One moment…' : on ? 'Autopay is on' : 'Autopay is off'}</T>
          <T v="small" color={c.inkSoft}>
            {on
              ? 'From Checking ending 0921, on the day each bill is due. Tap to turn it off.'
              : 'Tap to have each bill paid from Checking ending 0921 (North Shore Credit Union) on the day it’s due.'}
          </T>
        </View>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <View
            style={{
              width: 60,
              height: 36,
              borderRadius: 18,
              padding: 3,
              backgroundColor: on ? c.good : c.surfaceAlt,
              borderWidth: 2,
              borderColor: on ? c.good : c.line,
              justifyContent: 'center',
            }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: on ? c.bg : c.inkSoft, alignSelf: on ? 'flex-end' : 'flex-start' }} />
          </View>
          <T v="smallBold" color={on ? c.good : c.inkSoft}>
            {on ? 'On' : 'Off'}
          </T>
        </View>
      </Pressable>
      {msg ? (
        <View aria-live="polite" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ paddingTop: 3 }}>
            <Icon name={msg.tone === 'good' ? 'check' : signal === 'online' ? 'info' : 'signalOff'} size={22} color={msg.tone === 'good' ? c.good : c.ink} stroke={2.4} />
          </View>
          <T style={{ flex: 1 }} testID="bill-autopay-msg">
            {msg.text}
          </T>
        </View>
      ) : null}
    </View>
  );
}
