import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Bullet, Card, Field, PageHeader, Pill, Row, Screen } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { PhotoButtons, Thumbs } from '../../ui/PhotoButtons';
import { call } from '../../ui/bits';
import { goTab } from '../../lib/nav';
import { ClaimDraft, discardDraft, draftToSubmission, getState, saveDraft, startDraft, submitClaim, useOnline, useStore } from '../../lib/store';
import { dateShort, dayLabel, plural, time12 } from '../../lib/format';
import { hintFor, KINDS, kindInfo } from '../../lib/kinds';
import { feedback } from '../../lib/feedback';
import { whereAmI } from '../../lib/location';
import { radius, useTheme } from '../../theme';
import type { ClaimKind } from '../../types';

const TIMES = [
  { k: 'morning', label: 'Morning', hour: 9 },
  { k: 'midday', label: 'Midday', hour: 12 },
  { k: 'afternoon', label: 'Afternoon', hour: 15 },
  { k: 'evening', label: 'Evening', hour: 19 },
  { k: 'night', label: 'Night', hour: 23 },
];

function whenFrom(d: ClaimDraft): { iso: string; label: string } {
  const now = new Date();
  if (!d.whenKey || d.whenKey === 'now') {
    // "just now" is the moment you said it, even if you finish the claim later
    const at = d.whenISO ? new Date(d.whenISO) : now;
    const mins = (now.getTime() - at.getTime()) / 60000;
    return { iso: at.toISOString(), label: mins < 20 ? 'Just now' : `${dayLabel(at, now)}, ${time12(at)}` };
  }
  const off = d.whenKey === 'today' ? 0 : d.whenKey === 'yesterday' ? 1 : d.whenDay ?? 2;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - off, 12, 0, 0);
  const tm = TIMES.find((x) => x.k === d.whenTime);
  if (tm) day.setHours(tm.hour, 0, 0, 0);
  let when = day;
  if (when.getTime() > now.getTime()) when = new Date(now.getTime() - 60000);
  const base = off === 0 ? 'Earlier today' : off === 1 ? 'Yesterday' : dayLabel(day, now);
  return { iso: when.toISOString(), label: tm ? `${base}, ${tm.label.toLowerCase()}` : base };
}

function OptionCard({ icon, label, sub, onPress, selected, testID, tone }: { icon: string; label: string; sub?: string; onPress: () => void; selected?: boolean; testID?: string; tone?: 'ok' | 'danger' }) {
  const t = useTheme();
  const accent = tone === 'ok' ? t.ok : tone === 'danger' ? t.danger : t.brand;
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={sub ? `${label}. ${sub}` : label}
      aria-pressed={selected}
      onPress={() => {
        feedback.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: radius.lg,
        backgroundColor: selected ? t.brandSoft : t.surface,
        borderWidth: selected ? 3 : 2,
        borderColor: selected ? accent : t.edge,
        opacity: pressed ? 0.88 : 1,
        transform: [{ scale: pressed ? 0.99 : 1 }],
      })}
    >
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: selected ? accent : t.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={28} color={selected ? '#FFFFFF' : accent} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="bodyBold">{label}</T>
        {sub ? <T v="small">{sub}</T> : null}
      </View>
      {selected ? <Icon name="check-circle" size={28} color={accent} /> : <Icon name="chevron-right" size={26} color="inkSoft" />}
    </Pressable>
  );
}

function Chip({ label, on, onPress, testID }: { label: string; on?: boolean; onPress: () => void; testID?: string }) {
  const t = useTheme();
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-pressed={!!on}
      aria-label={label}
      onPress={() => {
        feedback.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 52,
        paddingHorizontal: 16,
        borderRadius: radius.pill,
        borderWidth: on ? 3 : 2,
        borderColor: on ? t.brand : t.edge,
        backgroundColor: on ? t.brandSoft : t.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {on ? <Icon name="check" size={20} color="brand" /> : null}
      <T v="bodyBold" color={on ? 'heading' : 'ink'}>
        {label}
      </T>
    </Pressable>
  );
}

function SummaryRow({ label, value, onChange, testID }: { label: string; value: React.ReactNode; onChange?: () => void; testID?: string }) {
  return (
    <View style={{ gap: 2, paddingVertical: 10 }} accessible={false}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={8}>
        <T v="small" style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>
          {label}
        </T>
        {onChange ? <Button testID={testID} variant="quiet" size="sm" label="Change" a11yLabel={`Change ${label}`} onPress={onChange} style={{ marginTop: -12, marginRight: -8 }} /> : null}
      </Row>
      {typeof value === 'string' ? <T v="bodyBold">{value}</T> : value}
    </View>
  );
}

export default function NewClaim() {
  const t = useTheme();
  const draft = useStore((s) => s.draft);
  const me = useStore((s) => s.me);
  const queue = useStore((s) => s.queue);
  const justSent = useStore((s) => s.justSent);
  const online = useOnline();
  const ready = useStore((s) => s.ready);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [locErr, setLocErr] = useState('');
  const [standIn, setStandIn] = useState(false);
  const [draftKind, setDraftKind] = useState<ClaimKind | undefined>(undefined);

  useEffect(() => {
    if (ready && !draft && !submitted && !busy) startDraft();
  }, [ready, draft, submitted, busy]);

  // the phone's Back button steps back through the questions (the draft is saved either way)
  const stepBack = React.useRef<() => boolean>(() => false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => stepBack.current());
    return () => sub.remove();
  }, []);

  const info = kindInfo(draft?.kind);
  const steps = useMemo(() => ['safe', 'what', 'wherewhen', 'photos', ...(draft?.kind && (info.asksOthers || draft?.step === 'others') ? ['others'] : []), 'review'], [draft?.kind, info.asksOthers, draft?.step]);

  /* ---------- after sending ---------- */
  if (submitted) {
    const sent = justSent[submitted];
    const queued = queue.find((q) => q.sub.clientId === submitted);
    const sentKind = draftKind ?? queued?.sub.kind;
    const first = me.customer.firstName;
    if (sent) {
      return (
        <Screen tabs={false} footer={<Button testID="done-see-claim" label="See my claim" icon="clipboard-text-outline" onPress={() => router.replace({ pathname: '/claim/[id]', params: { id: sent.id } })} />}>
          <View style={{ alignItems: 'center', gap: 10, paddingTop: 24 }} aria-live="polite" role="status">
            <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: t.okSolid, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={56} color="#FFFFFF" />
            </View>
            <T h={1} v="display" align="center">
              We have your claim
            </T>
            <T v="heading" align="center" testID="done-number">
              {sent.number}
            </T>
          </View>
          <Card tone="ok">
            <View style={{ gap: 8 }}>
              <T v="heading" h={2}>
                What happens next
              </T>
              <Bullet>
                <T v="body">An adjuster is being assigned. You'll get a message right here in the app, usually within minutes.</T>
              </Bullet>
              <Bullet>
                <T v="body">You don't need to do anything else now, {first}. We'll tell you if we need something from you.</T>
              </Bullet>
              <Bullet>
                <T v="body">You can add photos or write to us any time from your claim.</T>
              </Bullet>
            </View>
          </Card>
          {sentKind === 'animal' || sentKind === 'crash' ? (
            <Card tone="quiet">
              <View style={{ gap: 8 }}>
                <T v="bodyBold">Stuck at the roadside?</T>
                <T v="body">Towing is covered up to $100. Call us any hour and we will send a truck.</T>
                <Button size="md" variant="secondary" icon="phone" label={`Call ${me.contacts.claimsPhone}`} onPress={() => call(me.contacts.claimsPhone)} />
              </View>
            </Card>
          ) : null}
          <Button variant="quiet" label="Back to home" onPress={() => goTab('/')} />
        </Screen>
      );
    }
    return (
      <Screen
        tabs={false}
        footer={
          <>
            <Button testID="done-show-card" variant="primary" icon="card-account-details-outline" label="Show my insurance card" onPress={() => goTab('/card')} />
            <Button testID="done-home" variant="quiet" size="md" label="Back to home" onPress={() => goTab('/')} />
          </>
        }
      >
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 24 }} aria-live="polite" role="status" testID="saved-on-phone">
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: t.warnLine, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={online ? 'cloud-upload-outline' : 'cloud-off-outline'} size={52} color="#1B1405" />
          </View>
          <T h={1} v="display" align="center">
            {online && !queued?.lastError ? 'Sending your claim…' : 'Saved on your phone'}
          </T>
          <T v="heading" align="center" color="warnInk">
            {online && !queued?.lastError ? 'Just a moment.' : online ? 'Having trouble reaching us.' : 'It has not been sent yet.'}
          </T>
        </View>
        <Card tone="warn">
          <View style={{ gap: 8 }}>
            <T v="bodyBold" color="warnInk">
              {queued ? `Your claim (${kindInfo(queued.sub.kind).title}) is safe on this phone.` : 'Your claim is safe on this phone.'}
            </T>
            <T v="body" color="warnInk">
              {online && queued?.lastError
                ? 'We could not reach Harbor & Pine just now. We will keep trying by ourselves, and it will only be sent once. You will not lose it if the app closes.'
                : online
                  ? 'It is on its way. If the signal is slow this can take a moment. It will only be sent once, and you will not lose it if the app closes.'
                : 'There is no signal right now. As soon as there is, it will send by itself, once. You don\'t have to do anything, and you won\'t lose it if the app closes.'}
            </T>
            <T v="body" color="warnInk">
              You will see a bar at the top of the app until it has gone, and a message when it has.
            </T>
            <T v="body" color="warnInk">
              Need help right now? A phone call can work even when data does not.
            </T>
            <Button testID="done-call" size="md" variant="secondary" icon="phone" label={`Call ${me.contacts.claimsPhone}`} onPress={() => call(me.contacts.claimsPhone)} />
          </View>
        </Card>
      </Screen>
    );
  }

  if (!draft) return <Screen tabs={false}>{null}</Screen>;

  const step = steps.includes(draft.step) ? draft.step : 'safe';
  const idx = steps.indexOf(step);
  const go = (s: string) => saveDraft({ step: s });
  const next = () => go(steps[Math.min(steps.length - 1, idx + 1)]);
  const prev = () => {
    if (idx <= 0) return leave();
    go(steps[idx - 1]);
  };
  const leave = () => {
    goTab('/');
  };
  stepBack.current = () => {
    if (submitted || idx <= 0) return false;
    go(steps[idx - 1]);
    return true;
  };

  const progress = (
    <View style={{ gap: 6 }} accessible aria-label={draft.kind ? `Step ${idx + 1} of ${steps.length}` : `Step ${idx + 1}`}>
      <View style={{ flexDirection: 'row', gap: 5 }} aria-hidden>
        {steps.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 7, borderRadius: 4, backgroundColor: i <= idx ? t.brand : t.line }} />
        ))}
      </View>
      <T v="tiny">
        {draft.kind ? `Step ${idx + 1} of ${steps.length}` : `Step ${idx + 1}`} · saved as you go
      </T>
    </View>
  );

  const header = (title: string, subtitle?: string) => (
    <View style={{ gap: 12 }}>
      {progress}
      <PageHeader
        title={title}
        subtitle={subtitle}
        back={prev}
        backLabel={idx === 0 ? 'Close' : 'Back'}
        right={<Button testID="finish-later" variant="quiet" size="sm" label="Finish later" icon="content-save-outline" onPress={() => goTab('/')} />}
      />
    </View>
  );

  const doLocate = async () => {
    setLocBusy(true);
    setLocErr('');
    const before = draft?.where ?? '';
    try {
      const p = await whereAmI();
      // if the person typed their own answer while we were looking, theirs wins
      if ((getState().draft?.where ?? '') !== before) return;
      setStandIn(!!p.standIn);
      saveDraft({ where: p.text, location: p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : undefined });
      feedback.success();
    } catch (e: any) {
      setLocErr(e?.message ?? 'We could not find you. Please type where you are.');
    } finally {
      setLocBusy(false);
    }
  };

  const doSubmit = async () => {
    if (busy) return;
    setBusy(true);
    const w = whenFrom(draft);
    const sub = draftToSubmission({ ...draft, whenISO: w.iso, whenLabel: w.label });
    try {
      setDraftKind(sub.kind);
      setSubmitted(sub.clientId); // show "Saved / Sending" straight away, never the first question again
      await submitClaim(sub);
    } finally {
      setBusy(false);
    }
  };

  /* ---------- steps ---------- */
  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (step === 'safe') {
    const risky = draft.safe === 'hurt' || draft.safe === 'unsure';
    body = (
      <>
        {header('Is everyone safe?', 'Take a breath. We will ask only a few things, and your answers are saved as you go.')}
        <View style={{ gap: 12 }}>
          <OptionCard testID="safe-yes" tone="ok" icon="check-circle-outline" label="Yes, everyone is safe" selected={draft.safe === 'yes'} onPress={() => saveDraft({ safe: 'yes', step: 'what' })} />
          <OptionCard testID="safe-hurt" tone="danger" icon="medical-bag" label="Someone is hurt" sub="Call 911 first" selected={draft.safe === 'hurt'} onPress={() => saveDraft({ safe: 'hurt' })} />
          <OptionCard testID="safe-unsure" icon="help-circle-outline" label="I'm not sure" selected={draft.safe === 'unsure'} onPress={() => saveDraft({ safe: 'unsure' })} />
        </View>
        {risky ? (
          <Card tone="danger" testID="help-panel">
            <View style={{ gap: 10 }} aria-live="polite">
              <T v="heading" h={2}>
                {draft.safe === 'hurt' ? 'Call 911 now.' : 'If anyone might be hurt, call 911.'}
              </T>
              <T v="body">Stay where it is safe. Your claim can wait. Nothing here is lost.</T>
              <Button testID="call-911" variant="danger" icon="phone" label="Call 911" onPress={() => call('911')} />
              <Button testID="safe-continue" variant="secondary" size="md" label="Help is on the way. Continue my claim" onPress={() => saveDraft({ step: 'what' })} />
            </View>
          </Card>
        ) : null}
      </>
    );
  }

  if (step === 'what') {
    body = (
      <>
        {header('What happened?')}
        <View style={{ gap: 10 }}>
          {KINDS.map((k) => (
            <OptionCard
              key={k.kind}
              testID={`kind-${k.kind}`}
              icon={k.icon}
              label={k.label}
              sub={k.sub}
              selected={draft.kind === k.kind}
              onPress={() => {
                const changed = draft.kind !== k.kind;
                const patch: Partial<ClaimDraft> = { kind: k.kind as ClaimKind, step: 'wherewhen' };
                if (changed) {
                  patch.whenKey = draft.whenKey ?? 'now';
                  if (!draft.whenISO) patch.whenISO = new Date().toISOString();
                  if (!k.needsWhere) patch.where = undefined;
                  if (!k.asksOthers) patch.others = undefined;
                }
                saveDraft(patch);
              }}
            />
          ))}
        </View>
      </>
    );
    footer = <Button testID="step-back" variant="quiet" size="md" icon="arrow-left" label="Back" onPress={prev} />;
  }

  if (step === 'wherewhen') {
    const needsWhere = info.needsWhere;
    const whenKey = draft.whenKey ?? 'now';
    const ready = (!needsWhere || !!draft.where?.trim()) && !!whenKey && (whenKey !== 'day' || draft.whenDay != null);
    const addr = me.customer.address;
    const days = Array.from({ length: 13 }, (_, i) => i + 2);
    body = (
      <>
        {header(needsWhere ? 'Where and when?' : 'When did it happen?', needsWhere ? undefined : `We already have your address: ${addr.line1}.`)}
        {needsWhere ? (
          <View style={{ gap: 12 }}>
            <T h={2} v="heading">
              Where are you?
            </T>
            <Button testID="use-location" variant="primary" icon="crosshairs-gps" label={draft.where ? 'Find me again' : 'Use where I am now'} loading={locBusy} onPress={doLocate} />
            {draft.where ? (
              <Card tone="ok" testID="where-card">
                <Row>
                  <Icon name="map-marker" size={28} color="ok" />
                  <View style={{ flex: 1 }}>
                    <T v="bodyBold" testID="where-text">
                      {draft.where}
                    </T>
                    {standIn ? <T v="small">Demo location: this browser can't share a real position.</T> : null}
                  </View>
                </Row>
              </Card>
            ) : null}
            {locErr ? (
              <T v="body" color="danger" aria-live="polite">
                {locErr}
              </T>
            ) : null}
            <Field testID="where-input" label="Or type it" hint="A road, an address or a landmark" placeholder="Route 9 near the boat landing" value={draft.where ?? ''} onChangeText={(v) => saveDraft({ where: v })} autoCapitalize="sentences" returnKeyType="done" />
            <Row wrap gap={8}>
              <Chip testID="where-home" label="At home" on={draft.where === `${addr.line1}, ${addr.city}`} onPress={() => saveDraft({ where: `${addr.line1}, ${addr.city}`, location: undefined })} />
            </Row>
          </View>
        ) : null}
        <View style={{ gap: 12 }}>
          <T h={2} v="heading">
            When?
          </T>
          <Row wrap gap={8}>
            <Chip testID="when-now" label="Just now" on={whenKey === 'now'} onPress={() => saveDraft({ whenKey: 'now', whenTime: undefined, whenISO: new Date().toISOString() })} />
            <Chip testID="when-today" label="Earlier today" on={whenKey === 'today'} onPress={() => saveDraft({ whenKey: 'today' })} />
            <Chip testID="when-yesterday" label="Yesterday" on={whenKey === 'yesterday'} onPress={() => saveDraft({ whenKey: 'yesterday' })} />
            <Chip testID="when-day" label="Another day" on={whenKey === 'day'} onPress={() => saveDraft({ whenKey: 'day', whenDay: draft.whenDay ?? 2 })} />
          </Row>
          {whenKey === 'day' ? (
            <View style={{ gap: 8 }}>
              <T v="label">Which day?</T>
              <Row wrap gap={8}>
                {days.map((n) => {
                  const d = new Date(Date.now() - n * 86400000);
                  return <Chip key={n} label={dayLabel(d)} on={draft.whenDay === n} onPress={() => saveDraft({ whenDay: n })} />;
                })}
              </Row>
            </View>
          ) : null}
          {whenKey !== 'now' ? (
            <View style={{ gap: 8 }}>
              <T v="label">About what time? (optional)</T>
              <Row wrap gap={8}>
                {TIMES.map((x) => (
                  <Chip key={x.k} label={x.label} on={draft.whenTime === x.k} onPress={() => saveDraft({ whenTime: draft.whenTime === x.k ? undefined : x.k })} />
                ))}
              </Row>
            </View>
          ) : null}
        </View>
      </>
    );
    footer = (
      <>
        {!ready ? (
          <T v="small" align="center" testID="continue-why" aria-live="polite">
            Tell us where it happened to continue.
          </T>
        ) : null}
        <Button testID="step-continue" label="Continue" trailing="arrow-right" disabled={!ready} onPress={next} a11yHint={!ready ? 'Tell us where it happened first' : undefined} />
      </>
    );
  }

  if (step === 'photos') {
    body = (
      <>
        {header('Add photos', "A photo of the damage helps us decide faster. If it isn't safe to take photos right now, skip. You can add them to your claim later.")}
        <PhotoButtons kind={draft.kind} count={draft.photos.length} onAdd={(ps) => saveDraft({ photos: [...draft.photos, ...ps] })} />
        <Thumbs photos={draft.photos} onRemove={(id) => saveDraft({ photos: draft.photos.filter((p) => p.id !== id) })} />
        {draft.photos.length ? (
          <T v="small" aria-live="polite">
            {plural(draft.photos.length, 'photo')} added.
          </T>
        ) : null}
      </>
    );
    footer = draft.photos.length ? (
      <Button testID="step-continue" label="Continue" trailing="arrow-right" onPress={next} />
    ) : (
      <Button testID="photos-skip" variant="secondary" label="Skip for now" trailing="arrow-right" onPress={next} />
    );
  }

  if (step === 'others') {
    body = (
      <>
        {header('Was anyone else involved?', draft.kind === 'boat' ? 'Another boat, a dock, a swimmer, or someone on board.' : 'Another car, a cyclist, a walker, or a passenger.')}
        <View style={{ gap: 12 }}>
          <OptionCard testID="others-no" icon="account-outline" label="No, just me" selected={draft.others === 'no'} onPress={() => saveDraft({ others: 'no', step: 'review' })} />
          <OptionCard testID="others-yes" icon="account-multiple-outline" label="Yes, someone else" selected={draft.others === 'yes'} onPress={() => saveDraft({ others: 'yes' })} />
          <OptionCard testID="others-unsure" icon="help-circle-outline" label="I'm not sure" selected={draft.others === 'unsure'} onPress={() => saveDraft({ others: 'unsure', step: 'review' })} />
        </View>
        {draft.others === 'yes' ? (
          <Field testID="others-details" label="Who, and how can we reach them?" hint="Name, phone, plate number, insurance. Whatever you have. Leave it blank if you don't have it yet." multiline value={draft.othersDetails ?? ''} onChangeText={(v) => saveDraft({ othersDetails: v })} />
        ) : null}
      </>
    );
    footer = draft.others === 'yes' ? <Button testID="step-continue" label="Continue" trailing="arrow-right" onPress={next} /> : <Button testID="step-back" variant="quiet" size="md" icon="arrow-left" label="Back" onPress={prev} />;
  }

  if (step === 'review') {
    const w = whenFrom(draft);
    const hint = hintFor(draft.kind, me.scenarios, draft.scenarioId);
    body = (
      <>
        {header('Ready to send?', online ? 'Check it over. You can change anything.' : 'There is no signal right now. We will save this on your phone and send it the moment you are back in signal.')}
        {!online ? (
          <Card tone="warn" testID="offline-note">
            <Row>
              <Icon name="cloud-off-outline" size={28} color="warnInk" />
              <T v="bodyBold" color="warnInk" style={{ flex: 1 }}>
                No signal. Saving on this phone is safe.
              </T>
            </Row>
          </Card>
        ) : null}
        <Card pad={14}>
          <View>
            <SummaryRow testID="edit-what" label="What happened" value={info.title} onChange={() => go('what')} />
            {info.needsWhere ? <SummaryRow testID="edit-where" label="Where" value={draft.where?.trim() || 'Not given'} onChange={() => go('wherewhen')} /> : <SummaryRow label="Where" value={`${me.customer.address.line1} (home)`} />}
            <SummaryRow testID="edit-when" label="When" value={`${w.label}${draft.whenKey === 'now' || !draft.whenKey ? ` · ${time12(w.iso)}` : ''}`} onChange={() => go('wherewhen')} />
            <SummaryRow testID="edit-safe" label="Everyone safe?" value={draft.safe === 'hurt' ? 'Someone is hurt' : draft.safe === 'unsure' ? 'Not sure' : 'Yes, everyone is safe'} onChange={() => go('safe')} />
            <SummaryRow
              testID="edit-others"
              label="Anyone else involved?"
              value={draft.others === 'yes' ? `Yes${draft.othersDetails ? `: ${draft.othersDetails}` : ''}` : draft.others === 'unsure' ? 'Not sure' : info.asksOthers ? 'No, just me' : 'No one else (change this if that is wrong)'}
              onChange={() => go('others')}
            />
            <SummaryRow
              testID="edit-photos"
              label="Photos"
              value={draft.photos.length ? <Thumbs photos={draft.photos} size={64} /> : 'None yet. You can add them later.'}
              onChange={() => go('photos')}
            />
          </View>
        </Card>
        <Field testID="note-input" label="Anything else we should know? (optional)" multiline placeholder="Tell us in your own words" value={draft.note ?? ''} onChangeText={(v) => saveDraft({ note: v })} />
        {hint ? (
          <Card tone="brand" testID="coverage-hint">
            <View style={{ gap: 4 }}>
              <T v="label" color="brand">
                What your policy says
              </T>
              <T v="body">{hint.short}</T>
              <T v="small">You would pay: {hint.youPay}</T>
            </View>
          </Card>
        ) : null}
      </>
    );
    footer = (
      <>
        <Button
          testID="send-claim"
          variant="lantern"
          icon={online ? 'send' : 'content-save-outline'}
          label={online ? 'Send my claim' : 'Save my claim to send later'}
          loading={busy}
          onPress={doSubmit}
        />
      </>
    );
  }

  // later steps: a Back button right beside the main button, where a thumb already is
  const choiceStep = step === 'safe' || step === 'what' || (step === 'others' && draft.others !== 'yes');
  if (footer && idx > 0 && !choiceStep) {
    footer = (
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <Pressable
          testID="step-back-icon"
          role="button"
          aria-label="Back to the previous question"
          onPress={() => {
            feedback.tap();
            prev();
          }}
          style={({ pressed }) => ({ width: 64, minHeight: 64, borderRadius: radius.lg, borderWidth: 2, borderColor: t.edge, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
        >
          <Icon name="arrow-left" size={28} color="heading" />
        </Pressable>
        <View style={{ flex: 1, gap: 10 }}>{footer}</View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen tabs={false} footer={footer} refKey={step} testID={`step-${step}`}>
        {body}
      </Screen>
    </KeyboardAvoidingView>
  );
}
