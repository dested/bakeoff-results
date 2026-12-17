import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Screen, useScreenTitle } from '../../ui/Layout';
import { Card, Pill, Row } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Logo } from '../../ui/Logo';
import { Scene } from '../../ui/Scene';
import { T } from '../../ui/Text';
import { BigAction, call, goClaim, StatusPill } from '../../ui/bits';
import { discardDraft, flush, localSummary, setSettings, startDraft, useOnline, useStore } from '../../lib/store';
import { ago, dateLong, dayDiff, greeting, inDays, money, plural } from '../../lib/format';
import { kindInfo } from '../../lib/kinds';
import { fonts, useTheme } from '../../theme';
import { feedback } from '../../lib/feedback';

const SIZE_STEPS = [1, 1.25, 1.5, 2];
const SIZE_NAMES: Record<number, string> = { 1: 'Standard', 1.25: 'Large', 1.5: 'Larger', 2: 'Largest' };

const QUICK = [
  { label: 'Deer', q: 'deer' },
  { label: 'Burst pipe', q: 'pipe' },
  { label: 'Lake flooding', q: 'flood' },
  { label: 'Stolen outboard', q: 'outboard' },
];

export default function Home() {
  const t = useTheme();
  const me = useStore((s) => s.me);
  const draft = useStore((s) => s.draft);
  const textScale = useStore((s) => s.settings.textScale);
  const queue = useStore((s) => s.queue);
  const sending = useStore((s) => s.sending);
  const online = useOnline();
  const waiting = me.claims.filter((c) => c.waitingOn === 'you');
  const bill = me.bill;
  const up = bill.totalCents - bill.previousTotalCents;
  const dueIn = dayDiff(bill.dueDate);
  const titleRef = useScreenTitle('Home');
  const narrow = useWindowDimensions().width < 400;
  const lapsed = me.policies.filter((p) => new Date(p.expires).getTime() < Date.now());

  const report = () => {
    if (!draft) startDraft();
    router.push('/claim/new');
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', minHeight: 52 }}>
        <Logo size={narrow ? 30 : 38} />
        <Row gap={8}>
          <Pressable
            testID="text-size"
            role="button"
            aria-label={`Text size: ${SIZE_NAMES[textScale] ?? 'Standard'}. Tap to make the text bigger.`}
            onPress={() => {
              feedback.tap();
              const i = SIZE_STEPS.indexOf(textScale);
              setSettings({ textScale: SIZE_STEPS[(i + 1) % SIZE_STEPS.length] });
            }}
            style={({ pressed }) => ({ minHeight: 48, minWidth: 56, paddingHorizontal: 10, borderRadius: 24, borderWidth: 2, borderColor: t.edge, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
          >
            <T v="bodyBold" maxScale={1.4} color="heading" style={{ fontFamily: fonts.display }}>
              Aa
            </T>
          </Pressable>
          <Pressable
            testID="open-settings"
            role="button"
            aria-label="Settings"
            onPress={() => {
              feedback.tap();
              router.push('/settings');
            }}
            style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: t.edge, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
          >
            <Icon name="cog-outline" size={26} color="heading" />
          </Pressable>
        </Row>
      </View>

      <View style={{ gap: 10 }}>
        <View style={{ justifyContent: 'flex-start' }}>
          <Scene style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          <View style={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: 96 }}>
            <T h={1} v="display" color="#FFFFFF" ref={titleRef} {...({ tabIndex: -1 } as any)}>
              {greeting()}, {me.customer.firstName}.
            </T>
          </View>
        </View>
        <T v="body" color={lapsed.length ? 'danger' : 'inkSoft'}>
          {lapsed.length ? `Your ${lapsed.map((p) => p.name.toLowerCase()).join(' and ')} policy has ended. Please call us.` : 'Your home, car and boat are covered.'}
        </T>
      </View>

      {queue.length > 0 &&
        queue.map((q) => {
          const info = kindInfo(q.sub.kind);
          const isSending = sending.includes(q.sub.clientId);
          return (
            <Card key={q.sub.clientId} tone="warn" testID="queued-card" onPress={() => goClaim(localSummary(q).id)} a11yLabel={`Claim saved on your phone, not sent yet: ${info.title}`}>
              <View style={{ gap: 8 }}>
                <Row>
                  <Icon name={isSending ? 'cloud-upload-outline' : 'cloud-off-outline'} size={28} color="warnInk" />
                  <T v="heading" color="warnInk" style={{ flex: 1 }}>
                    {isSending ? 'Sending your claim…' : online && q.lastError ? 'Your claim is saved on this phone' : online ? 'Your claim is about to send' : 'Your claim is saved on this phone'}
                  </T>
                </Row>
                <T v="body" color="warnInk">
                  {info.title} · not sent yet. {q.blocked ? 'Harbor & Pine could not take it just now. Open it to try again.' : online && q.lastError ? 'We could not reach Harbor & Pine just now. We keep trying by ourselves.' : online ? 'Sending now.' : 'It will send by itself when you have signal. Nothing else to do.'}
                </T>
              </View>
            </Card>
          );
        })}

      {draft && draft.kind && (
        <Card tone="lake" testID="draft-card">
          <View style={{ gap: 10 }}>
            <Row>
              <Icon name="pencil-outline" size={26} color="lake" />
              <T v="heading" style={{ flex: 1 }}>
                You started a claim
              </T>
            </Row>
            <T v="body">
              {kindInfo(draft.kind).title}. You stopped {ago(draft.updatedAt)}. Pick up where you left off.
            </T>
            <Row wrap>
              <Button testID="resume-draft" size="md" label="Continue" icon="arrow-right" onPress={() => router.push('/claim/new')} />
              <Button size="md" variant="quiet" label="Start over" onPress={() => discardDraft()} />
            </Row>
          </View>
        </Card>
      )}

      <View style={{ gap: 12 }}>
        <BigAction testID="home-report" tone="lantern" icon="alert-circle-outline" title="Something happened" sub="Report a claim. About 2 minutes." onPress={report} />
        <BigAction testID="home-card" tone="brand" icon="card-account-details-outline" title="Show my insurance card" sub="One tap. Works with no signal." onPress={() => router.navigate('/card')} />
      </View>

      {waiting.map((c) => (
        <Card key={c.id} tone="warn" testID="needs-you" onPress={() => goClaim(c.id, 'progress')} a11yLabel={`Waiting on you. ${c.title}. ${c.headline}`}>
          <View style={{ gap: 8 }}>
            <Pill tone="warn" icon="alert-circle" label="Waiting on you" />
            <T v="heading" color="warnInk">
              {c.title}
            </T>
            <T v="body" color="warnInk">
              {c.adjusterName ? `${c.adjusterName.split(' ')[0]} needs ` : 'We need '}
              {plural(c.waitingForCount, 'thing')} from you before the claim can move on.
            </T>
            <Row>
              <T v="label" color="warnInk" style={{ textDecorationLine: 'underline' }}>
                See what's needed
              </T>
              <Icon name="arrow-right" size={20} color="warnInk" />
            </Row>
          </View>
        </Card>
      ))}

      <Card onPress={() => router.navigate('/bill')} testID="home-bill" a11yLabel={`Bill of ${money(bill.totalCents)} due ${dateLong(bill.dueDate)}${bill.status === 'due' && up > 0 ? `. ${money(up)} more than last month. See why.` : ''}`}>
        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="label" color="inkSoft">
                {bill.status === 'paid' ? 'Bill paid. Thank you.' : `Bill due ${inDays(bill.dueDate)}`}
              </T>
              <T v="title">{money(bill.totalCents)}</T>
              <T v="body" color="inkSoft">
                by {dateLong(bill.dueDate)}
              </T>
            </View>
            <Icon name="chevron-right" size={28} color="inkSoft" />
          </Row>
          {bill.status === 'due' && up !== 0 ? (
            <T v="body" color={up > 0 ? 'danger' : 'ok'}>
              {up > 0 ? `${money(up)} more than last month. ` : `${money(-up)} less than last month. `}
              <T v="body" color="brand" style={{ textDecorationLine: 'underline' }}>
                See why
              </T>
            </T>
          ) : null}
        </View>
      </Card>

      <Card tone="quiet" testID="home-covered">
        <View style={{ gap: 10 }}>
          <T v="heading" h={2}>
            Not sure if something is covered?
          </T>
          <T v="body">Look it up before it happens. Tap one, or ask in your own words.</T>
          <Row wrap gap={8}>
            {QUICK.map((c) => (
              <Button key={c.q} size="sm" variant="secondary" label={c.label} onPress={() => router.navigate({ pathname: '/policy', params: { q: c.q } })} />
            ))}
          </Row>
        </View>
      </Card>

      <View style={{ gap: 6, paddingVertical: 8 }}>
        <T v="small">Emergency? Call 911 first.</T>
        <Button size="md" variant="secondary" icon="phone" label={`Claims line, any hour: ${me.contacts.claimsPhone}`} onPress={() => call(me.contacts.claimsPhone)} />
      </View>
    </Screen>
  );
}
