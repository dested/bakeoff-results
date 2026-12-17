// Things that live above every screen: the signal banner and the toasts.
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { dismissToast, localSummary, useOnline, useStore } from '../lib/store';
import { feedback } from '../lib/feedback';
import { plural } from '../lib/format';
import { radius, useTheme } from '../theme';
import { Icon } from './Icon';
import { T } from './Text';
import { MAX_W } from './Layout';

export function SignalBanner() {
  const t = useTheme();
  const online = useOnline();
  const queue = useStore((s) => s.queue);
  const sending = useStore((s) => s.sending);
  const outbox = useStore((s) => s.outbox);
  const n = queue.length;
  const msgs = outbox.length;
  const waiting = n + msgs;
  const trouble = online && (queue.some((q) => q.lastError) || outbox.some((m) => m.lastError));
  const refused = queue.some((q) => q.blocked) || outbox.some((m) => m.blocked);

  const prev = React.useRef(online);
  const [back, setBack] = React.useState(false); // "Signal is back" stays for a few seconds
  useEffect(() => {
    if (prev.current !== online) {
      prev.current = online;
      if (online) {
        feedback.online();
        setBack(true);
        const h = setTimeout(() => setBack(false), 3000);
        return () => clearTimeout(h);
      } else {
        feedback.offline();
        setBack(false);
      }
    }
  }, [online]);

  let text = '';
  let icon = 'wifi-off';
  let bg = t.warnBg;
  let fg = t.warnInk;
  let line = t.warnLine;
  if (!online) {
    text = waiting
      ? `No signal. ${n ? plural(n, 'claim') : plural(msgs, 'message')} saved on this phone, waiting to send. Your card still works.`
      : 'No signal. Your insurance card still works, and anything you report is saved and sent later.';
  } else if (waiting && refused) {
    icon = 'alert-circle-outline';
    text = queue.some((q) => q.blocked)
      ? 'Harbor & Pine could not take your claim just now. It is still saved on this phone. Tap to see it.'
      : 'One of your messages could not be delivered. It is still saved on this phone.';
  } else if (waiting && trouble) {
    icon = 'cloud-alert';
    text = 'We could not reach Harbor & Pine just now. Your claim is safe on this phone and we are trying again.';
  } else if (back) {
    icon = 'wifi';
    bg = t.okSolid;
    fg = '#FFFFFF';
    line = t.okSolid;
    text = waiting ? 'Signal is back. Sending now…' : 'Signal is back.';
  } else if (waiting && sending.length) {
    icon = 'cloud-upload-outline';
    bg = t.lakeBg;
    fg = t.ink;
    line = t.lake;
    text = 'Sending your claim now…';
  } else if (waiting) {
    icon = 'cloud-upload-outline';
    bg = t.lakeBg;
    fg = t.ink;
    line = t.lake;
    text = `Sending ${n ? plural(n, 'claim') : plural(msgs, 'message')}…`;
  } else {
    return <View aria-live="polite" role="status" style={{ height: 0 }} />;
  }
  return (
    <View aria-live="polite" role="status" style={{ backgroundColor: bg, borderBottomWidth: 2, borderBottomColor: line }}>
      <Pressable
        testID="signal-banner"
        onPress={() => {
          if (queue.length) router.navigate('/claims');
        }}
        disabled={!queue.length}
        aria-label={text}
        style={{ width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <Icon name={icon} size={22} color={fg} />
        <T v="label" color={fg} maxScale={1.3} style={{ flex: 1 }}>
          {text}
        </T>
      </Pressable>
    </View>
  );
}

function ToastItem({ id, kind, title, text, claimId }: { id: string; kind: string; title: string; text: string; claimId?: string }) {
  const t = useTheme();
  useEffect(() => {
    const h = setTimeout(() => dismissToast(id), kind === 'message' ? 9000 : 6000);
    return () => clearTimeout(h);
  }, [id, kind]);
  const tone = kind === 'sent' ? { bg: t.okSolid, fg: '#FFFFFF', icon: 'check-circle' } : kind === 'message' ? { bg: '#14503A', fg: '#FFFFFF', icon: 'message-text' } : { bg: t.ink, fg: t.bg, icon: 'information' };
  return (
    <View style={{ position: 'relative' }}>
    <Pressable
      testID={`toast-${kind}`}
      role="alert"
      aria-label={`${title}. ${text.replace(/\.+$/, '')}. Double tap to open.`}
      onPress={() => {
        dismissToast(id);
        if (claimId) router.navigate({ pathname: '/claim/[id]', params: { id: claimId, tab: kind === 'message' ? 'messages' : 'progress' } });
      }}
      style={({ pressed }) => ({
        backgroundColor: tone.bg,
        borderRadius: radius.lg,
        padding: 14,
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
        opacity: pressed ? 0.9 : 1,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.35)',
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      })}
    >
      <Icon name={tone.icon} size={28} color={tone.fg} />
      <View style={{ flex: 1, gap: 2, paddingRight: 34 }}>
        <T v="bodyBold" color={tone.fg} maxScale={1.5}>
          {title}
        </T>
        <T v="body" color={tone.fg} numberOfLines={4} maxScale={1.5}>
          {text}
        </T>
        {claimId ? (
          <T v="label" color={tone.fg} maxScale={1.5} style={{ textDecorationLine: 'underline', marginTop: 2 }}>
            {kind === 'message' ? 'Read it' : 'See your claim'}
          </T>
        ) : null}
      </View>
    </Pressable>
    <Pressable
      testID={`toast-close-${kind}`}
      role="button"
      aria-label="Dismiss this message"
      onPress={() => dismissToast(id)}
      style={{ position: 'absolute', top: 4, right: 4, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name="close" size={24} color={tone.fg} />
    </Pressable>
    </View>
  );
}

export function ToastHost() {
  const toasts = useStore((s) => s.toasts);
  const last = toasts[toasts.length - 1];
  if (!last) return null;
  return (
    <View style={{ alignItems: 'center', paddingTop: 8, paddingBottom: 4 }}>
      <View style={{ width: '100%', maxWidth: MAX_W, paddingHorizontal: 12 }}>
        <ToastItem key={last.id} {...last} />
      </View>
    </View>
  );
}
