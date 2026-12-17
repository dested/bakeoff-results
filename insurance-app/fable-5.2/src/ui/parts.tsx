/** Pieces shared by several screens: connection note, send status, photos, claim rows. */
import React, { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { PhotoRef, PolicyId } from '../../shared/types';
import { ClaimView, LocalPhoto, photoUrl, useLocalPhoto, useStore } from '../lib/store';
import { ago, telHref, timeOf } from '../lib/format';
import { radius, useColors, useTextScale } from '../theme';
import { Icon, IconName } from './icons';
import { Btn, Press, T } from './kit';
import { showPhoto } from './PhotoViewer';

export const POLICY_ICON: Record<PolicyId | 'other', IconName> = { home: 'home', auto: 'car', boat: 'boat', other: 'question' };
export const POLICY_WORD: Record<PolicyId | 'other', string> = { home: 'Home', auto: 'Car', boat: 'Boat', other: 'Other' };

/** Re-render every so often so "2 minutes ago" stays true. */
export function useNow(everyMs = 15000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** The honest line about signal. Shows nothing when all is well. */
export function ConnectionNote({ compact }: { compact?: boolean }) {
  const c = useColors();
  const net = useStore((s) => s.net);
  const now = useNow(2000);
  if (net.online === false) {
    return (
      <View
        testID="no-signal"
        accessible
        accessibilityRole="alert"
        accessibilityLabel="No signal. Everything here still works. Anything you send is kept on this phone and goes by itself when the signal is back."
        style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: c.warnSoft, borderColor: c.warn, borderWidth: 2, borderRadius: radius.l, padding: 14 }}
      >
        <Icon name="signal-off" size={28} color={c.warn} strokeWidth={2.2} />
        <View style={{ flex: 1 }}>
          <T v="bold" color={c.warn}>
            No signal
          </T>
          {compact ? null : (
            <T v="small" color={c.text}>
              Everything here still works. Anything you send is kept on this phone and goes by itself when the signal is back.
            </T>
          )}
        </View>
      </View>
    );
  }
  if (net.online && net.cameBackAt && now - net.cameBackAt < 7000) {
    return (
      <View testID="back-in-signal" accessible accessibilityLabel="Back in signal." style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: c.goodSoft, borderColor: c.good, borderWidth: 2, borderRadius: radius.l, padding: 14 }}>
        <Icon name="signal" size={28} color={c.good} strokeWidth={2.2} />
        <T v="bold" color={c.good}>
          Back in signal
        </T>
      </View>
    );
  }
  return null;
}

/** For one claim filed on this phone: is it only here, on its way, or with the company? */
export function sendWords(v: ClaimView): { tone: 'warn' | 'plain' | 'good'; icon: IconName; title: string; detail: string } {
  if (v.sendState === 'waiting' && v.local?.notOnDisk) {
    return {
      tone: 'warn',
      icon: 'alert',
      title: 'Not sent yet. Keep this app open.',
      detail: 'This phone could not store your report (it may be full). It will send itself when there is signal, but only while the app stays open. If you can, call us instead.',
    };
  }
  if (v.sendState === 'waiting') {
    return {
      tone: 'warn',
      icon: 'phone-device',
      title: 'Not sent yet. Saved on this phone.',
      detail: 'It will send itself when there is signal. If you close the app, it sends the next time you open it. You will not lose it.',
    };
  }
  if (v.sendState === 'sending') {
    return { tone: 'plain', icon: 'cloud-up', title: 'Sending now…', detail: 'Keep the app open for a moment.' };
  }
  const at = v.local?.sentAt ? timeOf(v.local.sentAt) : '';
  return {
    tone: 'good',
    icon: 'check-circle',
    title: 'Sent. Harbor & Pine has it.',
    detail: `Claim ${v.claim?.id ?? v.local?.serverId ?? ''}${at ? ', received at ' + at : ''}.`,
  };
}

export function SendStatus({ view, onPress, testID }: { view: ClaimView; onPress?: () => void; testID?: string }) {
  const c = useColors();
  const w = sendWords(view);
  const bg = w.tone === 'warn' ? c.warnSoft : w.tone === 'good' ? c.goodSoft : c.primarySoft;
  const fg = w.tone === 'warn' ? c.warn : w.tone === 'good' ? c.good : c.text;
  const inner = (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: bg, borderColor: fg, borderWidth: 2, borderRadius: radius.l, padding: 14 }}>
      <Icon name={w.icon} size={30} color={fg} strokeWidth={2.2} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="smallBold" soft>
          {view.title}
        </T>
        <T v="bold" color={fg}>
          {w.title}
        </T>
        <T v="small">{w.detail}</T>
      </View>
      {onPress ? <Icon name="chevron-right" size={24} color={fg} /> : null}
    </View>
  );
  const label = `${view.title}. ${w.title} ${w.detail}`;
  if (onPress)
    return (
      <Press testID={testID} onPress={onPress} label={label} style={{ borderRadius: radius.l }}>
        {inner}
      </Press>
    );
  return (
    <View testID={testID} accessible accessibilityLabel={label} {...(Platform.OS === 'web' ? ({ 'aria-live': 'polite' } as any) : { accessibilityLiveRegion: 'polite' })}>
      {inner}
    </View>
  );
}

/** A photo kept on this phone. */
export function LocalThumb({ photo, size = 96, onRemove, index }: { photo: LocalPhoto; size?: number; onRemove?: () => void; index?: number }) {
  const c = useColors();
  const uri = useLocalPhoto(photo.id);
  return (
    <View style={{ width: size, height: size }}>
      <Press
        onPress={() => uri && showPhoto(uri, photo.alt ? photo.alt : `Photo ${(index ?? 0) + 1}`)}
        label={`${photo.alt ? `Photo: ${photo.alt}` : `Photo ${(index ?? 0) + 1}`}. Open it larger.`}
        quiet
        style={{ width: size, height: size, borderRadius: radius.m, overflow: 'hidden', backgroundColor: c.primarySoft, borderWidth: 1.5, borderColor: c.line }}
      >
        {uri ? <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" /> : null}
      </Press>
      {onRemove ? (
        <Press
          onPress={onRemove}
          label={`Remove photo ${(index ?? 0) + 1}`}
          style={{ position: 'absolute', right: -8, top: -8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.bg }}>
            <Icon name="close" size={16} color={c.bg} strokeWidth={3} />
          </View>
        </Press>
      ) : null}
    </View>
  );
}

/** A photo the company has. */
export function RemoteThumb({ photo, size = 96, label }: { photo: PhotoRef; size?: number; label?: string }) {
  const c = useColors();
  return (
    <Press
      onPress={() => showPhoto(photoUrl(photo.url), label ?? 'Photo')}
      label={`${label ?? 'Photo'}. Open it larger.`}
      quiet
      style={{ width: size, height: size, borderRadius: radius.m, overflow: 'hidden', backgroundColor: c.primarySoft, borderWidth: 1.5, borderColor: c.line }}
    >
      <Image source={{ uri: photoUrl(photo.url) }} style={{ width: size, height: size }} contentFit="cover" />
    </Press>
  );
}

export function claimStatusShort(v: ClaimView): { text: string; tone: 'ember' | 'warn' | 'good' | 'plain' } {
  if (v.sendState === 'waiting') return { text: 'Not sent yet. Saved on this phone.', tone: 'warn' };
  if (v.sendState === 'sending') return { text: 'Sending now…', tone: 'plain' };
  const cl = v.claim;
  if (!cl) return { text: 'Sent.', tone: 'good' };
  if (cl.waitingOn === 'you') return { text: `Waiting for you: ${cl.ask?.title ?? 'a reply'}`, tone: 'ember' };
  if (cl.status === 'paid') return { text: cl.statusLine, tone: 'good' };
  return { text: cl.statusLine, tone: 'plain' };
}

export function ClaimRow({ view, testID }: { view: ClaimView; testID?: string }) {
  const c = useColors();
  const { factor } = useTextScale();
  const st = claimStatusShort(view);
  const fg = st.tone === 'ember' ? c.emberText : st.tone === 'warn' ? c.warn : st.tone === 'good' ? c.good : c.textSoft;
  const bubble = Math.round(46 * Math.min(factor, 1.25));
  return (
    <Press
      testID={testID}
      onPress={() => router.push({ pathname: '/claims/[id]', params: { id: view.key } } as any)}
      label={`${POLICY_WORD[view.policyId]} claim: ${view.title}. ${st.text}`}
      hint="Opens this claim"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.l, backgroundColor: c.surface, borderWidth: st.tone === 'ember' ? 2 : 1.5, borderColor: st.tone === 'ember' ? c.ember : c.lineStrong }}
    >
      <View style={{ width: bubble, height: bubble, borderRadius: bubble / 2, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={POLICY_ICON[view.policyId]} size={Math.round(bubble * 0.58)} color={c.text} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="bold">{view.title}</T>
        <T v="small" color={fg} style={st.tone === 'ember' ? { fontFamily: 'AtkinsonHyperlegible_700Bold' } : undefined}>
          {st.text}
        </T>
      </View>
      <Icon name="chevron-right" size={24} color={c.textSoft} />
    </Press>
  );
}

export function call(phone: string) {
  Linking.openURL(telHref(phone)).catch(() => {});
}

export function CallButton({ phone, label, sub, kind = 'outline', testID }: { phone: string; label: string; sub?: string; kind?: 'outline' | 'solid' | 'ember' | 'accent'; testID?: string }) {
  // phone numbers stay in one piece
  const whole = (t: string) => t.replace(/\(\d{3}\) \d{3}-\d{4}/g, (m) => m.replace(/ /g, '\u00A0'));
  return <Btn testID={testID} kind={kind} icon="phone" label={label} sub={whole(sub ?? phone)} a11yLabel={`${label}, ${phone}`} hint="Starts a phone call" onPress={() => call(phone)} align="left" />;
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
      <T v="heading" heading={2}>
        {children}
      </T>
      {right}
    </View>
  );
}

export { ago };
