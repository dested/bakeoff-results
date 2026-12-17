import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { claimViews, discardDraft, startDraft, useStore } from '../lib/store';
import { dateLong, inDays, money, timeOf, dayWords } from '../lib/format';
import { radius, useColors, useTextScale } from '../theme';
import { Btn, Card, Press, Screen, T, Tile } from '../ui/kit';
import { Icon } from '../ui/icons';
import { Mark } from '../ui/Mark';
import { CallButton, ClaimRow, ConnectionNote, POLICY_ICON, SectionTitle, SendStatus, useNow } from '../ui/parts';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { stacked, cramped } = useTextScale();
  const s = useStore((x) => x);
  const now = useNow(20000);
  const views = useMemo(() => claimViews(s), [s]);
  const { customer, bill, policies, company } = s.account;
  // A report counts as started once the first question has been answered.
  const draft = s.draft && s.draft.safe ? s.draft : null;
  const [confirmThrow, setConfirmThrow] = useState(false);
  const draftPolicy = draft ? policies.find((p) => p.id === draft.policyId) : undefined;
  const draftAbout = draft ? [draftPolicy ? draftPolicy.label : draft.policyId === 'other' ? 'Something else' : '', draft.causeLabel ?? ''].filter(Boolean).join(': ') : '';

  const needsYou = views.filter((v) => v.claim?.waitingOn === 'you');
  // Claims filed on this phone that are not with the company yet, or got there in the last few minutes.
  const inMotion = views.filter((v) => v.local && (v.sendState !== 'sent' || (v.local.sentAt && now - new Date(v.local.sentAt).getTime() < 10 * 60000)));

  const startReport = () => {
    router.navigate('/report');
  };

  const up = bill.amountDue - bill.lastAmount;

  const dock = (
    <View style={{ gap: 10 }}>
      <Btn
        testID="report"
        kind="accent"
        size="big"
        icon="alert"
        label={draft ? 'Carry on with your report' : 'Something happened'}
        sub={stacked ? undefined : draft ? `Started ${dayWords(draft.startedAt).toLowerCase()} at ${timeOf(draft.startedAt)}` : 'Report an accident or damage'}
        a11yLabel={draft ? 'Carry on with your report' : 'Something happened. Report an accident or damage.'}
        onPress={startReport}
        hint="Starts a claim. Works with no signal."
      />
      <Btn testID="card" kind="solid" icon="card" label="Insurance card" hint="Shows your proof of insurance. Works with no signal." onPress={() => router.push('/card')} />
    </View>
  );

  return (
    // The two things people open this app for are pinned in thumb reach, and come first for keyboards and screen readers.
    <Screen testID="home" footerFirst footer={cramped ? undefined : dock}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }} accessible accessibilityLabel="Harbor and Pine">
          <Mark size={40} tone={c.scheme === 'night' ? 'paper' : 'pine'} />
          <T v="heading" style={{ flexShrink: 1 }}>
            Harbor & Pine
          </T>
        </View>
        <Press
          testID="settings"
          onPress={() => router.push('/settings')}
          label="Text size and settings"
          style={{ minHeight: 52, minWidth: 52, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: c.lineStrong, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          <Icon name="text-size" size={26} color={c.text} />
          <T v="smallBold">Text size</T>
        </Press>
      </View>

      <T v={cramped ? 'title' : 'display'} heading={1} testID="greeting">
        {greeting()}, {customer.firstName}.
      </T>

      {cramped ? dock : null}

      <ConnectionNote />

      {needsYou.map((v) => (
        <Press
          key={v.key}
          testID="needs-you"
          onPress={() => router.push({ pathname: '/claims/[id]', params: { id: v.key } } as any)}
          label={`${v.claim?.adjuster?.firstName ?? 'Your adjuster'} is waiting for you. ${v.claim?.ask?.title}. About: ${v.title}.`}
          hint="Opens the claim"
          style={{ borderRadius: radius.l, backgroundColor: c.ember, padding: 18, gap: 8 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="hourglass" size={26} color={c.onEmber} strokeWidth={2.4} />
            <T v="bold" color={c.onEmber} style={{ flex: 1 }}>
              {v.claim?.adjuster?.firstName ?? 'Your adjuster'} is waiting for you
            </T>
          </View>
          <T v="heading" color={c.onEmber}>
            {v.claim?.ask?.title}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <T v="small" color={c.onEmber} style={{ flex: 1, opacity: 0.92 }}>
              {v.title}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF8F2', borderRadius: 999, paddingLeft: 14, paddingRight: 8, paddingVertical: 6 }}>
              <T v="smallBold" color="#8A2C17">
                Do it now
              </T>
              <Icon name="chevron-right" size={20} color="#8A2C17" strokeWidth={2.6} />
            </View>
          </View>
        </Press>
      ))}

      {inMotion.map((v) => (
        <SendStatus key={v.key} testID={`send-status-${v.sendState}`} view={v} onPress={() => router.push({ pathname: '/claims/[id]', params: { id: v.key } } as any)} />
      ))}

      {draft ? (
        <Card tone="warn" testID="draft-card">
          <T v="bold">You have a report that isn&apos;t finished</T>
          <T v="small">
            {draftAbout ? `${draftAbout}. ` : ''}Started {dayWords(draft.startedAt).toLowerCase()} at {timeOf(draft.startedAt)}. It is saved on this phone. Nothing has been sent.
          </T>
          {confirmThrow ? (
            <>
              <T v="bold">Throw this report away? It can&apos;t be brought back.</T>
              <Btn
                testID="draft-discard-yes"
                kind="ember"
                label="Yes, throw it away"
                onPress={() => {
                  discardDraft();
                  setConfirmThrow(false);
                }}
              />
              <Btn testID="draft-discard-no" kind="outline" label="No, keep it" onPress={() => setConfirmThrow(false)} />
            </>
          ) : (
            <>
              <Btn testID="draft-continue" kind="solid" label="Carry on with it" onPress={() => router.navigate('/report')} />
              <Btn testID="draft-discard" size="small" kind="outline" icon="trash" label="Throw it away" onPress={() => setConfirmThrow(true)} />
            </>
          )}
        </Card>
      ) : null}

      <SectionTitle>Your claims</SectionTitle>
      <View style={{ gap: 10 }}>
        {views.map((v, i) => (
          <ClaimRow key={v.key} view={v} testID={`claim-row-${i}`} />
        ))}
      </View>

      <SectionTitle>Your bill</SectionTitle>
      <Press
        testID="bill"
        onPress={() => router.push('/bill')}
        label={
          bill.status === 'paid'
            ? `Your bill is paid. ${money(bill.amountDue)} on ${dateLong(bill.paid?.date ?? bill.dueDate)}.`
            : `${money(bill.amountDue)} due ${dateLong(bill.dueDate)}, ${inDays(bill.dueDate)}. ${up > 0 ? `It went up ${money(up)} since last time.` : ''}`
        }
        hint="Opens your bill"
        style={{ borderRadius: radius.l, backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.lineStrong, padding: 18, gap: 6 }}
      >
        {bill.status === 'paid' ? (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Icon name="check-circle" size={30} color={c.good} strokeWidth={2.2} />
            <View style={{ flex: 1 }}>
              <T v="bold" color={c.good}>
                Paid. Nothing is due.
              </T>
              <T v="small" soft>
                {money(bill.amountDue)} · next bill around {dateLong(bill.nextBillDate)}
              </T>
            </View>
            <Icon name="chevron-right" size={24} color={c.textSoft} />
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <T v="figure" style={{ flexShrink: 1 }}>
                {money(bill.amountDue, true)}
              </T>
              <Icon name="chevron-right" size={24} color={c.textSoft} />
            </View>
            <T v="bold">
              Due {dateLong(bill.dueDate)} ({inDays(bill.dueDate)})
            </T>
            {up > 0 ? (
              <T v="small" soft>
                Up {money(up)} from last time. Tap to see why, and to pay.
              </T>
            ) : null}
          </>
        )}
      </Press>

      <SectionTitle>Am I covered?</SectionTitle>
      <View style={{ gap: 10 }}>
        <Tile testID="ask-coverage" icon="question" title="Ask in your own words" sub="“I hit a deer”, “water in the basement”…" onPress={() => router.push('/coverage')} />
        {policies.map((p) => (
          <Tile key={p.id} testID={`policy-${p.id}`} icon={POLICY_ICON[p.id]} title={`${p.label}: ${p.itemName}`} sub="What is covered, what isn't, what you pay" onPress={() => router.push({ pathname: '/coverage/[policy]', params: { policy: p.id } } as any)} />
        ))}
      </View>

      <SectionTitle>Talk to a person</SectionTitle>
      <CallButton testID="call-company" phone={company.claimsPhone} label="Call Harbor & Pine" sub={`${company.claimsPhone} · answered day and night`} />
      <Tile testID="settings-row" icon="text-size" title="Text size and settings" sub="Bigger text, light or dark" onPress={() => router.push('/settings')} />
      <View style={{ height: 4 }} />
    </Screen>
  );
}
