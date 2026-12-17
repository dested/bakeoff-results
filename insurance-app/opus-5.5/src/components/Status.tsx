import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSignal } from '../lib/net';
import { useStore, type State } from '../lib/store';
import { useTheme } from '../theme';
import { Icon, T } from '../ui';

/** The connection, said plainly. Only shown when it matters. */
export function SignalStrip({ always, testID = 'signal-strip' }: { always?: boolean; testID?: string }) {
  const sig = useSignal();
  const waiting = useStore((s) => s.outbox.length);
  const backAt = useStore((s) => s.net.backAt ?? 0);
  const { c } = useTheme();
  const [, tick] = useState(0);
  const justBack = sig === 'online' && Date.now() - backAt < 6000;
  useEffect(() => {
    if (!justBack) return;
    const t = setTimeout(() => tick((n) => n + 1), 6000 - (Date.now() - backAt) + 50);
    return () => clearTimeout(t);
  }, [justBack, backAt]);
  if (sig === 'online' && !always && !justBack) return null;
  const offline = sig !== 'online';
  return (
    <View
      testID={testID}
      aria-live="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: offline ? c.surfaceAlt : c.goodSoft,
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 14,
      }}>
      <Icon name={offline ? 'signalOff' : 'signal'} size={26} color={offline ? c.ink : c.good} stroke={2.4} />
      <View style={{ flex: 1 }}>
        <T v="bodyBold">{offline ? (sig === 'offline' ? 'No signal' : 'Can’t reach Harbor & Pine') : justBack ? 'Signal’s back' : 'Connected'}</T>
        <T v="small" color={offline ? c.inkSoft : c.ink}>
          {offline
            ? waiting
              ? 'That’s OK. What you send waits on this phone and goes by itself when there’s signal.'
              : 'That’s OK. Your card works, and a claim will wait on this phone until there’s signal.'
            : waiting
              ? 'Sending what was waiting on this phone…'
              : justBack
                ? 'Everything that was waiting has been sent.'
                : 'Everything is up to date.'}
        </T>
      </View>
    </View>
  );
}

export type DeliveryState = 'kept' | 'sending' | 'sent';

export function deliveryOf(s: State, clientId: string): DeliveryState {
  if (s.sent[clientId]) return 'sent';
  if (s.sending === clientId) return 'sending';
  return 'kept';
}

/** Where a claim filed from this phone is: kept on the phone, on its way, or with us. */
export function Delivery({ clientId, big }: { clientId: string; big?: boolean }) {
  const { c } = useTheme();
  const d = useStore((s) => deliveryOf(s, clientId));
  const sent = useStore((s) => s.sent[clientId]);
  const sig = useSignal();
  const map = {
    kept: {
      icon: 'phoneSaved' as const,
      title: 'Saved on this phone',
      text:
        sig === 'online'
          ? 'Sending in a moment.'
          : 'No signal here. It will send by itself when there is, even if you close the app. You don’t need to do anything.',
      bg: c.amberSoft,
      fg: c.ink,
      border: c.amber,
    },
    sending: { icon: 'up' as const, title: 'Sending now…', text: 'Keep going, it only takes a moment.', bg: c.pineSoft, fg: c.ink, border: c.pine },
    sent: {
      icon: 'check' as const,
      title: 'Sent to Harbor & Pine',
      text: sent ? `Claim ${sent.number}. Arrived ${new Date(sent.sentAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.` : '',
      bg: c.goodSoft,
      fg: c.good,
      border: c.good,
    },
  }[d];
  return (
    <View
      testID={`delivery-${d}`}
      aria-live="polite"
      style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: map.bg, borderColor: map.border, borderWidth: 2, borderRadius: 18, padding: big ? 18 : 14 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: map.border, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={map.icon} size={24} color={d === 'kept' ? c.amberInk : c.bg} stroke={2.6} />
      </View>
      <View style={{ flex: 1 }}>
        <T v={big ? 'h3' : 'bodyBold'} color={d === 'sent' ? c.good : c.ink}>
          {map.title}
        </T>
        <T v="small" color={c.ink}>
          {map.text}
        </T>
      </View>
    </View>
  );
}
