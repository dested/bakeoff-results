/** After pressing Send: the plain truth about where the claim is, kept up to date. */
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { findClaimView, useStore } from '../../lib/store';
import { findCause } from '../../content/causes';
import { timeOf } from '../../lib/format';
import { useColors } from '../../theme';
import { announce, Btn, Card, goHome, Screen, T } from '../../ui/kit';
import { Icon } from '../../ui/icons';
import { CallButton, ConnectionNote } from '../../ui/parts';

export default function Done() {
  const c = useColors();
  const { key } = useLocalSearchParams<{ key: string }>();
  const view = useStore((s) => findClaimView(s, String(key)));
  const company = useStore((s) => s.account.company);
  const state = view?.sendState ?? 'waiting';
  const last = useRef<string | null>(null);
  const titleRef = useRef<any>(null);
  // "Send" and the buttons here sit in the same spot: ignore a second tap that was meant for Send.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setArmed(true), 800);
    return () => clearTimeout(t);
  }, []);
  // Put the screen reader on the news.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const t = setTimeout(() => titleRef.current?.focus?.({ preventScroll: true }), 250);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (last.current && last.current !== state) {
      announce(state === 'sent' ? 'Your claim was sent. Harbor and Pine has it.' : state === 'sending' ? 'Sending your claim now.' : 'Your claim is saved on this phone and not sent yet.');
    }
    last.current = state;
  }, [state]);

  if (!view) {
    return (
      <Screen title="That report isn't on this phone" back>
        <Btn label="Back to the start" onPress={goHome} />
      </Screen>
    );
  }

  const policyId = view.policyId;
  const cause = findCause(policyId, causeIdFromWhat(view));
  // "Put your hazard lights on" is for something that has just happened, not for last night.
  const whenRaw = view.local?.request.when ?? view.claim?.when ?? '';
  const happened = /^\d{4}-\d{2}-\d{2}T/.test(whenRaw) ? new Date(whenRaw).getTime() : NaN;
  const fresh = !isNaN(happened) && Math.abs(Date.now() - happened) < 3 * 3600000;
  const tips = fresh ? (cause?.tips ?? []) : [];
  const sent = state === 'sent';
  const adjusterWrote = !!view.claim?.messages.some((m) => m.from === 'adjuster');
  const tone = sent ? c.good : state === 'sending' ? c.text : c.warn;
  const bg = sent ? c.goodSoft : state === 'sending' ? c.primarySoft : c.warnSoft;

  return (
    <Screen
      testID={`done-${state}`}
      footer={
        <View style={{ gap: 10 }}>
          {policyId === 'auto' ? <Btn testID="done-card" kind="accent" size="big" icon="card" label="Show insurance card" onPress={() => armed && router.push('/card')} /> : null}
          <Btn testID="done-home" kind={policyId === 'auto' ? 'outline' : 'solid'} label="Back to the start" onPress={() => armed && goHome()} />
        </View>
      }
    >
      <ConnectionNote compact />
      <View
        testID="done-status"
        accessible
        {...(Platform.OS === 'web' ? ({ 'aria-live': 'polite' } as any) : { accessibilityLiveRegion: 'polite' })}
        style={{ backgroundColor: bg, borderColor: tone, borderWidth: 2, borderRadius: 26, padding: 22, gap: 10 }}
      >
        <Icon name={sent ? 'check-circle' : state === 'sending' ? 'cloud-up' : 'phone-device'} size={56} color={tone} strokeWidth={1.8} />
        <T v="display" heading={1} color={tone} testID="done-title" ref={titleRef} {...(Platform.OS === 'web' ? ({ tabIndex: -1 } as any) : {})}>
          {sent ? 'Sent. We have it.' : state === 'sending' ? 'Sending now…' : view.local?.notOnDisk ? 'Not sent yet.' : 'Saved. Not sent yet.'}
        </T>
        {sent ? (
          <>
            <T v="lead">
              Claim {view.claim?.id ?? view.local?.serverId}. Received at {timeOf(view.local?.sentAt ?? new Date())}.
            </T>
            <T testID="done-next">
              {adjusterWrote
                ? `${view.claim?.adjuster?.name ?? 'Your adjuster'} has written to you. Open the claim to read it.`
                : view.claim?.adjuster
                  ? `${view.claim.adjuster.name} has your claim and will message you here.`
                  : 'An adjuster will message you here in the next few minutes. You don’t have to do anything else right now.'}
            </T>
          </>
        ) : state === 'sending' ? (
          <T v="lead">Keep the app open for a moment.</T>
        ) : view.local?.notOnDisk ? (
          <>
            <T v="lead">Keep this app open. This phone could not store your report (it may be full).</T>
            <T>It will send itself when there is signal, but only while the app stays open. If you can, call us instead.</T>
          </>
        ) : (
          <>
            <T v="lead">There is no signal here. Your report is safe on this phone.</T>
            <T>It will send itself as soon as there is signal, and this screen will say so. If you close the app, it sends the next time you open it. It is only ever sent once.</T>
          </>
        )}
      </View>

      {sent ? <Btn testID="done-open" kind={adjusterWrote ? 'ember' : 'solid'} icon="chat" label={adjusterWrote ? 'Read the message' : 'Open this claim'} sub={adjusterWrote ? undefined : 'See who has it and what happens next'} onPress={() => router.replace({ pathname: '/claims/[id]', params: { id: view.key } } as any)} /> : null}

      {tips.length ? (
        <Card>
          <T v="heading" heading={2}>
            While you wait
          </T>
          {tips.map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <T v="bold">{i + 1}.</T>
              <T style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
        </Card>
      ) : null}

      {policyId === 'auto' ? <CallButton testID="done-tow" phone={company.roadsidePhone} label="Call for a tow truck" sub={`${company.roadsidePhone} · covered, day and night`} /> : null}
      <CallButton testID="done-call" phone={company.claimsPhone} label="Talk to a person now" sub={`${company.claimsPhone} · day and night`} />
    </Screen>
  );
}

/** The cause isn't stored on the claim, so find it again from the words. */
function causeIdFromWhat(view: { local?: { request: { what: string } }; claim?: { what: string }; policyId: string }): string | undefined {
  const what = (view.local?.request.what ?? view.claim?.what ?? '').toLowerCase();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { CAUSES } = require('../../content/causes');
  const list = (CAUSES as any)[view.policyId] as { id: string; label: string }[] | undefined;
  return list?.find((x) => what.includes(x.label.toLowerCase()))?.id;
}
