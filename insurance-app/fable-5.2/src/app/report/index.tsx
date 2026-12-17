/**
 * "Something happened": the claim, one question at a time.
 * Every answer is saved the moment it is given, so this can be put down
 * half done (or the app can be killed) and picked up at the same question.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Platform, View } from 'react-native';
import { router } from 'expo-router';
import type { OthersInvolved, PolicyId } from '../../../shared/types';
import { discardDraft, Draft, fileClaim, getState, isFilm, keepPhoto, startDraft, StepId, updateDraft, useStore } from '../../lib/store';
import { findPlace } from '../../lib/place';
import { pickPhotos, takePhotos } from '../../lib/camera';
import { dateLong, dayWords, timeOf, whenWords } from '../../lib/format';
import { CAUSES, findCause, OTHERS_OPTIONS, placesFor, scenarioIdFor } from '../../content/causes';
import { COVERAGE } from '../../content/coverage';
import { radius, useColors, useTextScale } from '../../theme';
import { announce, Btn, Card, Line, Press, Screen, T, Tile } from '../../ui/kit';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/icons';
import { call, ConnectionNote, LocalThumb, POLICY_ICON, POLICY_WORD } from '../../ui/parts';
import { toast } from '../../ui/Toast';
import { shutter, thump } from '../../lib/feedback';

const MAIN_STEPS: StepId[] = ['safe', 'which', 'what', 'wherewhen', 'photos', 'others', 'review'];

function stepNumber(step: StepId): number {
  const alias: Record<string, StepId> = { hurt: 'safe', where: 'wherewhen', when: 'wherewhen' };
  return MAIN_STEPS.indexOf(alias[step] ?? step) + 1;
}

function sceneFor(d: Draft): 'car' | 'home' | 'boat' | 'other' {
  return d.policyId === 'auto' ? 'car' : d.policyId === 'home' ? 'home' : d.policyId === 'boat' ? 'boat' : 'other';
}

export function othersWords(o: OthersInvolved, policyId: string | undefined): string {
  if (o.none) return 'No one else';
  const opts = OTHERS_OPTIONS[policyId ?? 'auto'] ?? OTHERS_OPTIONS.auto;
  const picked = opts.filter((x) => o[x.key]).map((x) => x.label);
  return picked.length ? picked.join('. ') : 'Not answered';
}

export default function Report() {
  const c = useColors();
  const { stacked } = useTextScale();
  const draft = useStore((s) => s.draft);
  const account = useStore((s) => s.account);
  const online = useStore((s) => s.net.online);
  const [locating, setLocating] = useState(false);
  const [fromReview, setFromReview] = useState(false);
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [busyCamera, setBusyCamera] = useState(false);
  const [findingHere, setFindingHere] = useState(false);
  const [hereFailed, setHereFailed] = useState(false);
  const leaving = useRef(false);
  const takeRef = useRef<any>(null);
  // While the keyboard is up there is little room: Back and Finish later step aside.
  const [keyboardUp, setKeyboardUp] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    // iOS can say so before the keyboard moves, so the footer changes with it and not after
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  // No report in progress? Start one. One that was opened but never answered
  // (a swipe back, a kill) is not carried on either: its "just now" may be days old.
  const looked = useRef(false);
  useEffect(() => {
    if (leaving.current) return;
    const d = draftNow();
    if (!d || (!looked.current && !d.safe)) startDraft();
    looked.current = true;
  }, [draft]);

  // Work out where the phone is while the first questions are being answered.
  const draftId = draft?.clientId;
  useEffect(() => {
    if (!draftId) return;
    const d = draftNow();
    if (d?.where) return;
    let live = true;
    setLocating(true);
    findPlace()
      .then((p) => {
        const cur = draftNow();
        if (live && p && cur && cur.clientId === draftId && !cur.where) updateDraft({ where: { text: p.text, source: 'phone', coords: p.coords } });
      })
      .finally(() => live && setLocating(false));
    return () => {
      live = false;
    };
  }, [draftId]);

  const step: StepId = draft?.step ?? 'safe';

  const go = (next: StepId, patch: Partial<Draft> = {}) => {
    updateDraft({ ...patch, step: next });
  };
  /** After an answer: on to the next question, or back to the summary if we came from there. */
  const answered = (next: StepId, patch: Partial<Draft> = {}) => {
    if (fromReview) {
      setFromReview(false);
      go('review', patch);
    } else go(next, patch);
  };

  const leave = () => {
    leaving.current = true;
    // Opened by mistake and nothing answered: there is no report to keep.
    const d = draftNow();
    if (d && !d.safe) discardDraft();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const back = () => {
    if (!draft) return leave();
    if (fromReview && step !== 'review') {
      setFromReview(false);
      return go('review');
    }
    const prev: Record<StepId, StepId | null> = {
      safe: null,
      hurt: 'safe',
      which: 'safe',
      what: 'which',
      wherewhen: draft.policyId === 'other' ? 'which' : 'what',
      where: 'wherewhen',
      when: 'wherewhen',
      photos: 'wherewhen',
      others: 'photos',
      review: findCause(draft.policyId, draft.causeId)?.skipOthers ? 'photos' : 'others',
    };
    const p = prev[step];
    if (p) go(p);
    else leave();
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  if (!draft) return <Screen title="One moment…">{null}</Screen>;

  const policy = account.policies.find((p) => p.id === draft.policyId);
  const cause = findCause(draft.policyId, draft.causeId);
  const homeLine = account.customer.address.line1;
  const whenIso = draft.when?.iso ?? draft.startedAt;
  const whenLabel = draft.when ? draft.when.label : `Just now (${timeOf(draft.startedAt)})`;
  const n = stepNumber(step);

  const finishLater = () => {
    if (draft.safe) toast({ icon: 'check-circle', title: 'Saved for later', detail: 'Nothing was sent. Carry on any time from the first screen.', ms: 3400 });
    leave();
  };

  const top = (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${n} of ${MAIN_STEPS.length}`}
      accessibilityValue={{ min: 0, max: MAIN_STEPS.length, now: n }}
      {...(Platform.OS === 'web' ? ({ 'aria-valuemin': 0, 'aria-valuemax': MAIN_STEPS.length, 'aria-valuenow': n, 'aria-valuetext': `Step ${n} of ${MAIN_STEPS.length}` } as any) : {})}
      style={{ flexDirection: 'row', gap: 6, paddingTop: 4 }}
    >
      {MAIN_STEPS.map((s, i) => (
        <View key={s} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < n ? c.accent : c.line }} />
      ))}
    </View>
  );

  // Back and "finish later" sit at the bottom, where a thumb reaches them.
  const nav = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Press
        testID="step-back"
        onPress={back}
        label={step === 'safe' ? (draft.safe ? 'Back to the first screen. Your report is saved.' : 'Back to the first screen') : 'Back to the question before'}
        style={{ flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: c.lineStrong }}
      >
        <Icon name="chevron-left" size={24} color={c.text} strokeWidth={2.4} />
        <T v="bold">Back</T>
      </Press>
      <Press testID="finish-later" onPress={finishLater} label="Finish later. Your answers are saved on this phone." style={{ flex: 1.3, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: c.lineStrong }}>
        <T v="bold" center>
          Finish later
        </T>
      </Press>
    </View>
  );
  const foot = (primary?: React.ReactNode) => (
    <View style={{ gap: 10 }}>
      {primary}
      {keyboardUp ? null : nav}
    </View>
  );

  const addShots = async (kind: 'camera' | 'library') => {
    setCameraNote(null);
    setBusyCamera(true);
    try {
      const shots = kind === 'camera' ? await takePhotos(sceneFor(draft)) : await pickPhotos();
      if (shots === null) {
        setCameraNote('The camera could not be opened. You can choose a photo from this phone instead, or skip photos and add them later.');
        return;
      }
      if (!shots.length) return;
      const kept = [];
      for (const s of shots) kept.push(await keepPhoto(s.dataUrl, s.alt));
      const cur = draftNow();
      if (cur) updateDraft({ photos: [...cur.photos, ...kept] });
      if (kind === 'library') shutter();
      announce(`${kept.length} photo${kept.length === 1 ? '' : 's'} added`);
    } finally {
      setBusyCamera(false);
      // In a browser, put a keyboard or screen reader back on the button it came from.
      if (Platform.OS === 'web' && kind === 'camera' && !isFilm) setTimeout(() => takeRef.current?.focus?.(), 120);
    }
  };

  const send = async () => {
    if (sending) return;
    setSending(true);
    thump();
    const title = cause?.title ?? (draft.note.trim().split(/[.\n]/)[0].slice(0, 60) || 'Something happened');
    const what = draft.policyId && draft.policyId !== 'other' ? `${POLICY_WORD[draft.policyId as PolicyId]}: ${cause?.label ?? 'Something else'}` : draft.note.trim().split('\n')[0] || 'Something else';
    leaving.current = true;
    const entry = await fileClaim({
      clientId: draft.clientId,
      policyId: draft.policyId ?? 'other',
      title,
      what,
      where: draft.where ? (draft.where.source === 'phone' && draft.where.text.startsWith('GPS ') ? `${draft.where.text} (from the phone)` : draft.where.text) : '',
      when: draft.when?.words ?? whenIso,
      note: draft.note.trim(),
      safe: draft.safe ?? 'unknown',
      others: draft.others,
      coords: draft.where?.coords,
      photos: draft.photos,
    });
    router.replace({ pathname: '/report/done', params: { key: entry.clientId } } as any);
  };

  /* ---------------- the questions ---------------- */

  if (step === 'safe') {
    return (
      <Screen testID="step-safe" focusKey="safe" bottomHeavy top={top} footer={foot()} title="First: is everyone okay?" eyebrow="Report what happened">
        <View style={{ gap: 12 }}>
          <Tile testID="safe-ok" icon="check-circle" title="Yes, everyone is okay" onPress={() => answered('which', { safe: 'ok' })} />
          <Tile testID="safe-hurt" tone="ember" icon="medical" title="Someone is hurt" sub="Or I'm not sure" onPress={() => go('hurt', { safe: 'hurt' })} />
        </View>
        <T v="small" soft>
          We already know who you are and what you&apos;re insured for. We&apos;ll only ask what we can&apos;t work out.
        </T>
      </Screen>
    );
  }

  if (step === 'hurt') {
    return (
      <Screen testID="step-hurt" focusKey="hurt" bottomHeavy top={top} footer={foot()} title="Call 911 first" eyebrow="Report what happened">
        <T v="lead">This report can wait. It is saved on this phone and will be here when you come back.</T>
        <View style={{ gap: 12 }}>
          <Btn testID="call-911" kind="ember" size="big" icon="phone" label="Call 911" hint="Starts a phone call to 911" onPress={() => call('911')} />
          <Btn testID="hurt-continue" kind="outline" label="Help is here. Carry on" onPress={() => answered('which')} />
        </View>
      </Screen>
    );
  }

  if (step === 'which') {
    return (
      <Screen testID="step-which" focusKey="which" bottomHeavy top={top} footer={foot()} title="What was damaged?" eyebrow="Report what happened">
        <View style={{ gap: 12 }}>
          {(['auto', 'home', 'boat'] as PolicyId[]).map((id) => {
            const p = account.policies.find((x) => x.id === id);
            if (!p) return null;
            return (
              <Tile
                key={id}
                testID={`which-${id}`}
                icon={POLICY_ICON[id]}
                title={`My ${p.label.toLowerCase()}`}
                sub={id === 'home' ? `${p.itemDetail}, ${p.itemName}` : id === 'boat' ? `${p.itemName}, motor and trailer` : p.itemName}
                selected={draft.policyId === id}
                onPress={() => {
                  if (draft.policyId === id && draft.causeId) return answered('what');
                  // What it can work out: a claim on the house happened at the house.
                  const where: Draft['where'] =
                    id === 'home'
                      ? !draft.where || draft.where.source === 'phone' || draft.where.source === 'home'
                        ? { text: `At home, ${homeLine}`, source: 'home' }
                        : draft.where
                      : draft.where?.source === 'home'
                        ? undefined
                        : draft.where;
                  go('what', { policyId: id, causeId: undefined, causeLabel: undefined, where });
                }}
              />
            );
          })}
          <Tile testID="which-other" icon="question" title="Something else, or I'm not sure" selected={draft.policyId === 'other'} onPress={() => answered('wherewhen', { policyId: 'other', causeId: undefined, causeLabel: undefined })} />
        </View>
      </Screen>
    );
  }

  if (step === 'what') {
    const list = CAUSES[(draft.policyId as PolicyId) ?? 'auto'] ?? CAUSES.auto;
    return (
      <Screen testID="step-what" focusKey="what" bottomHeavy top={top} footer={foot()} title={`What happened to ${draft.policyId === 'home' ? 'your home' : draft.policyId === 'boat' ? 'the boat' : 'the car'}?`} eyebrow={policy ? policy.itemName : 'Report what happened'}>
        <View style={{ gap: 10 }}>
          {list.map((x) => (
            <Tile
              key={x.id}
              testID={`what-${x.id}`}
              icon={x.icon}
              title={x.label}
              selected={draft.causeId === x.id}
              onPress={() => {
                let others = draft.others;
                // What it can work out: a crash with another vehicle had another driver in it.
                if (draft.policyId === 'auto' && x.id === 'crash') others = { ...others, none: false, otherDriver: true };
                if (draft.policyId === 'home' && (draft.safe === 'hurt' || x.id === 'injury')) others = { ...others, none: false, passengers: true };
                if (x.skipOthers) others = { none: true };
                answered('wherewhen', { causeId: x.id, causeLabel: x.label, others });
              }}
            />
          ))}
        </View>
      </Screen>
    );
  }

  if (step === 'wherewhen') {
    const places = placesFor(draft.policyId, homeLine);
    const whenCard = (
      <Card>
        <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', flex: stacked ? undefined : 1 }}>
            <Icon name="clock" size={30} color={c.text} />
            <View style={{ flex: 1 }} accessible accessibilityLabel={`When: ${whenLabel}`}>
              <T v="small" soft>
                When
              </T>
              <T v="bold" testID="when-value">
                {whenLabel}
              </T>
            </View>
          </View>
          <Btn testID="change-when" size="small" kind="outline" label="Change" a11yLabel="Change when it happened" onPress={() => go('when')} />
        </View>
      </Card>
    );
    // The phone knows where it is (or the person already said): one tap to confirm.
    if (draft.where) {
      return (
        <Screen
          testID="step-wherewhen"
          focusKey="wherewhen"
          bottomHeavy
          top={top}
          title="Where and when?"
          eyebrow="Report what happened"
          footer={foot(<Btn testID="wherewhen-ok" kind="accent" size="big" label="Yes, that's right" onPress={() => answered('photos')} />)}
        >
          {whenCard}
          <Card>
            <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'center', gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', flex: stacked ? undefined : 1 }}>
                <Icon name="pin" size={30} color={c.text} />
                <View style={{ flex: 1 }} accessible accessibilityLabel={`Where: ${draft.where.text}${draft.where.source === 'phone' ? ', found by this phone' : ''}`}>
                  <T v="small" soft>
                    {draft.where.source === 'phone' ? 'Where (found by this phone)' : draft.where.source === 'home' ? 'Where (your address)' : 'Where'}
                  </T>
                  <T v="bold" testID="where-value">
                    {whereWords(draft.where)}
                  </T>
                  {draft.where.source === 'phone' && draft.where.text.startsWith('GPS ') ? (
                    <T v="small" soft>
                      {draft.where.text}. We&apos;ll find the road from that.
                    </T>
                  ) : null}
                </View>
              </View>
              <Btn testID="change-where" size="small" kind="outline" label="Change" a11yLabel="Change where it happened" onPress={() => go('where')} />
            </View>
          </Card>
        </Screen>
      );
    }
    // It doesn't know: one tap on the nearest place answers it and moves on.
    return (
      <Screen testID="step-wherewhen" focusKey="wherewhen-ask" bottomHeavy top={top} footer={foot()} title="Where did it happen?" eyebrow="Report what happened">
        {whenCard}
        {locating ? (
          <Card>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <ActivityIndicator color={c.text} />
              <T style={{ flex: 1 }}>Finding where you are… or pick it below.</T>
            </View>
          </Card>
        ) : null}
        {(
          <View style={{ gap: 10 }}>
            {locating ? null : (
            <Tile
              testID="place-here"
              icon="pin"
              title="Where I am right now"
              sub={hereFailed ? 'This device can’t tell us where it is. Pick the nearest below.' : 'Let this phone find it'}
              right={findingHere ? <ActivityIndicator color={c.text} /> : 'chevron'}
              onPress={async () => {
                if (findingHere) return;
                setFindingHere(true);
                const p = await findPlace({ ask: true });
                setFindingHere(false);
                if (p) answered('photos', { where: { text: p.text, source: 'phone', coords: p.coords } });
                else {
                  setHereFailed(true);
                  announce('This device can’t tell us where it is. Pick the nearest place below.');
                }
              }}
            />
            )}
            {places.map((p) => (
              <Tile
                key={p.id}
                testID={`place-${p.id}`}
                icon={p.id === 'home' || p.id === 'dock' ? 'home' : 'pin'}
                title={p.label}
                sub={p.sub}
                onPress={() => answered('photos', { where: { text: p.id === 'home' || p.id === 'dock' ? `${p.label}, ${homeLine}` : p.label, source: p.id === 'home' ? 'home' : 'picked' } })}
              />
            ))}
            <Tile testID="place-type" icon="pencil" title="Somewhere else" sub="Type the road or the place" onPress={() => go('where')} />
          </View>
        )}
      </Screen>
    );
  }

  if (step === 'where') {
    return <WhereStep draft={draft} top={top} foot={foot} homeLine={homeLine} onDone={(where) => (fromReview ? answered('review', { where }) : go('wherewhen', { where }))} />;
  }

  if (step === 'when') {
    return <WhenStep draft={draft} top={top} foot={foot} onDone={(when) => (fromReview ? answered('review', { when }) : go('wherewhen', { when }))} />;
  }

  if (step === 'photos') {
    const shots = cause?.shots ?? ['The damage, close up', 'A wider view'];
    const count = draft.photos.length;
    return (
      <Screen
        testID="step-photos"
        focusKey="photos"
        bottomHeavy
        top={top}
        title="Add photos, if it's safe to"
        eyebrow="Report what happened"
        footer={foot(<Btn testID="photos-next" kind={count ? 'accent' : 'outline'} size="big" label={count ? `Carry on with ${count} photo${count === 1 ? '' : 's'}` : 'Skip photos for now'} sub={count ? undefined : 'You can add them later'} onPress={() => answered(cause?.skipOthers ? 'review' : 'others')} />)}
      >
        <View style={{ gap: 4 }}>
          <T soft>Good ones to take:</T>
          {shots.map((s, i) => (
            <T key={i} soft>
              {i + 1}. {s}
            </T>
          ))}
        </View>
        {count ? (
          <View testID="photo-strip" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 8 }}>
            {draft.photos.map((p, i) => (
              <LocalThumb key={p.id} photo={p} index={i} size={100} onRemove={() => updateDraft({ photos: draft.photos.filter((x) => x.id !== p.id) })} />
            ))}
          </View>
        ) : null}
        {cameraNote ? (
          <Card tone="warn">
            <T>{cameraNote}</T>
          </Card>
        ) : null}
        <View style={{ gap: 12 }}>
          <Btn pressRef={takeRef} testID="take-photo" kind={count ? 'solid' : 'accent'} size="big" icon="camera" label={count ? 'Take another photo' : 'Take a photo'} busy={busyCamera} onPress={() => addShots('camera')} />
          <Btn testID="pick-photo" kind="outline" icon="image" label="Choose from this phone" onPress={() => addShots('library')} />
        </View>
      </Screen>
    );
  }

  if (step === 'others') {
    const opts = OTHERS_OPTIONS[draft.policyId ?? 'auto'] ?? OTHERS_OPTIONS.auto;
    const o = draft.others;
    const any = !!(o.otherDriver || o.passengers || o.witness || o.police);
    return (
      <Screen
        testID="step-others"
        focusKey="others"
        bottomHeavy
        top={top}
        title="Was anyone else part of it?"
        eyebrow="Report what happened"
        footer={foot(any ? <Btn testID="others-next" kind="accent" size="big" label="Carry on" onPress={() => answered('review')} /> : undefined)}
      >
        <View style={{ gap: 10 }}>
          <Tile testID="others-none" tone={any ? 'plain' : 'accent'} icon="person" title="No one else" sub="Just me" onPress={() => answered('review', { others: { none: true } })} />
          <T soft>Or tap all that fit. Names and numbers can wait until later.</T>
          {opts.map((x) => {
            const on = !!o[x.key];
            return (
              <Tile
                key={x.key}
                testID={`others-${x.key}`}
                role="checkbox"
                checked={on}
                selected={on}
                icon={x.icon}
                title={x.label}
                right={<Icon name={on ? 'check-circle' : 'plus'} size={26} color={on ? c.good : c.textSoft} strokeWidth={2.2} />}
                onPress={() => updateDraft({ others: { ...o, none: false, [x.key]: !on } })}
              />
            );
          })}
          {any ? (
            <Field
              testID="others-details"
              label="Their details, if you have them"
              help="A name, a plate, a phone number, a report number. You don't have to."
              value={o.details ?? ''}
              onChangeText={(t) => updateDraft({ others: { ...o, details: t } })}
              multiline
            />
          ) : null}
        </View>
      </Screen>
    );
  }

  /* ---------------- review ---------------- */
  const needsWords = (draft.policyId === 'other' || !draft.policyId) && draft.note.trim().length < 3;
  const scenarioId = scenarioIdFor(draft.policyId, cause, whenIso);
  const scenario = scenarioId ? Object.values(COVERAGE).flatMap((p) => p.scenarios).find((s) => s.id === scenarioId) : undefined;
  const edit = (s: StepId) => {
    setFromReview(true);
    go(s);
  };
  const row = ({ label, value, to, testID }: { label: string; value: string; to: StepId; testID: string }) => (
    <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'center', gap: stacked ? 8 : 12, paddingVertical: 10 }}>
      <View style={{ flex: stacked ? undefined : 1 }} accessible accessibilityLabel={`${label}: ${value}`}>
        <T v="small" soft>
          {label}
        </T>
        <T v="bold">{value}</T>
      </View>
      <Btn testID={testID} size="small" kind="outline" label="Change" a11yLabel={`Change: ${label}`} onPress={() => edit(to)} />
    </View>
  );
  return (
    <Screen
      testID="step-review"
      focusKey="review"
      title="Check it, then send"
      eyebrow="Report what happened"
      top={top}
      footer={foot(
        <View style={{ gap: 8 }}>
          {online === false && !stacked ? (
            <T v="small" testID="send-offline-note">
              No signal right now. Send it anyway: it is kept on this phone and goes by itself when the signal is back.
            </T>
          ) : null}
          {needsWords ? (
            <T v="small" testID="send-needs-words">
              Tell us in a few words what happened (the box above), then send.
            </T>
          ) : null}
          <Btn testID="send-claim" kind="accent" size="big" icon="send" label="Send to Harbor & Pine" busy={sending} disabled={needsWords} onPress={send} />
        </View>,
      )}
    >
      <Card style={{ gap: 0 }}>
        {row({ testID: "edit-what", label: "What happened", value: draft.policyId === 'other' || !policy ? 'Something else' : `${policy.label} (${policy.itemName}): ${cause?.label ?? 'Something else'}`, to: draft.policyId === 'other' ? 'which' : 'what' })}
        <Line />
        {row({ testID: "edit-safe", label: "Is everyone okay?", value: draft.safe === 'hurt' ? 'Someone is hurt' : 'Yes', to: "safe" })}
        <Line />
        {row({ testID: "edit-when", label: "When", value: draft.when ? draft.when.label : whenWords(whenIso), to: "when" })}
        <Line />
        {row({ testID: "edit-where", label: "Where", value: draft.where ? whereWords(draft.where) : 'Not given', to: "where" })}
        <Line />
        {row({ testID: "edit-photos", label: "Photos", value: draft.photos.length ? `${draft.photos.length} added` : 'None yet. You can add them later.', to: "photos" })}
        {draft.photos.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 12 }}>
            {draft.photos.map((p, i) => (
              <LocalThumb key={p.id} photo={p} index={i} size={72} />
            ))}
          </View>
        ) : null}
        <Line />
        {row({ testID: "edit-others", label: "Anyone else", value: othersWords(draft.others, draft.policyId), to: "others" })}
      </Card>

      {scenario ? (
        <Card tone={scenario.verdict === 'yes' ? 'good' : scenario.verdict === 'no' ? 'ember' : 'warn'} testID="coverage-hint">
          <T v="smallBold" soft>
            Good to know before you send: is this covered?
          </T>
          <T v="bold">{scenario.answer}</T>
          <T v="small">What you would pay yourself: {scenario.youPay}</T>
        </Card>
      ) : null}

      <Field
        testID="note"
        label={draft.policyId === 'other' ? 'Tell us what happened, in a few words' : 'Anything to add? You don’t have to.'}
        help="You can also use the microphone on your keyboard and say it."
        value={draft.note}
        onChangeText={(t) => updateDraft({ note: t })}
        multiline
        placeholder="In your own words"
      />
      <ConnectionNote compact />
    </Screen>
  );
}

/** GPS numbers mean nothing to a person; say what they stand for. */
function whereWords(w: NonNullable<Draft['where']>): string {
  return w.source === 'phone' && w.text.startsWith('GPS ') ? 'Where you are right now' : w.text;
}

/** Reads the draft as it is right now (not as it was when a callback was made). */
function draftNow(): Draft | null {
  return getState().draft;
}

function WhereStep({ draft, top, foot, homeLine, onDone }: { draft: Draft; top: React.ReactNode; foot: (p?: React.ReactNode) => React.ReactNode; homeLine: string; onDone: (w: Draft['where']) => void }) {
  const [text, setText] = useState(draft.where && draft.where.source === 'typed' ? draft.where.text : '');
  const [finding, setFinding] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const places = placesFor(draft.policyId, homeLine);
  return (
    <Screen
      testID="step-where"
      focusKey="where"
      top={top}
      title="Where did it happen?"
      eyebrow="Report what happened"
      footer={foot(text.trim() ? <Btn testID="where-use" kind="accent" size="big" label="Use this place" onPress={() => onDone({ text: text.trim(), source: 'typed' })} /> : undefined)}
    >
      <Btn
        testID="where-here"
        kind="solid"
        icon="pin"
        label="Where I am right now"
        busy={finding}
        onPress={async () => {
          setFinding(true);
          setNotFound(false);
          const p = await findPlace({ ask: true });
          setFinding(false);
          if (p) onDone({ text: p.text, source: 'phone', coords: p.coords });
          else setNotFound(true);
        }}
      />
      {notFound ? (
        <Card tone="warn">
          <T>This device can&apos;t tell us where it is. Pick the nearest place below, or type it.</T>
        </Card>
      ) : null}
      <View style={{ gap: 10 }}>
        {places.map((p) => (
          <Tile key={p.id} testID={`where-${p.id}`} icon={p.id === 'home' || p.id === 'dock' ? 'home' : 'pin'} title={p.label} sub={p.sub} right="none" onPress={() => onDone({ text: p.id === 'home' || p.id === 'dock' ? `${p.label}, ${homeLine}` : p.label, source: p.id === 'home' ? 'home' : 'picked' })} />
        ))}
      </View>
      <Field testID="where-text" label="Or type it" help="A road, the nearest crossroad, a landmark." value={text} onChangeText={setText} placeholder="For example: County Road 9 by the boat launch" returnKeyType="done" />
    </Screen>
  );
}

const PARTS = [
  { id: 'morning', label: 'In the morning', hour: 9 },
  { id: 'midday', label: 'Around midday', hour: 12 },
  { id: 'afternoon', label: 'In the afternoon', hour: 15 },
  { id: 'evening', label: 'In the evening', hour: 19 },
  { id: 'night', label: 'During the night', hour: 23 },
];

function WhenStep({ draft, top, foot, onDone }: { draft: Draft; top: React.ReactNode; foot: (p?: React.ReactNode) => React.ReactNode; onDone: (w: Draft['when']) => void }) {
  const c = useColors();
  const [back, setBack] = useState(0); // days before today
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
  const dayLabel = back === 0 ? 'Today' : back === 1 ? 'Yesterday' : dateLong(day);
  const parts = PARTS.filter((p) => back > 0 || p.hour <= now.getHours());
  return (
    <Screen testID="step-when" focusKey="when" top={top} footer={foot()} title="When did it happen?" eyebrow="Report what happened">
      <View style={{ gap: 10 }}>
        <Tile testID="when-now" icon="clock" title="Just now" sub={`Around ${timeOf(draft.startedAt)}`} right="none" onPress={() => onDone(undefined)} />
        <Tile
          testID="when-lastnight"
          icon="moon"
          title="Last night"
          right="none"
          onPress={() => {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 22, 0, 0);
            onDone({ iso: d.toISOString(), label: 'Last night', words: `Last night (${dateLong(d)})` });
          }}
        />
        <Tile
          testID="when-hour"
          icon="clock"
          title="About an hour ago"
          right="none"
          onPress={() => {
            // rounded to the quarter hour: it is a guess, and should read like one
            const d = new Date(Math.round((Date.now() - 3600000) / 900000) * 900000);
            onDone({ iso: d.toISOString(), label: `About an hour ago (around ${timeOf(d)})`, words: `Around ${timeOf(d)} on ${dateLong(d)}` });
          }}
        />
      </View>
      <T v="heading" heading={2}>
        Or earlier
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Press testID="when-day-back" onPress={() => setBack(Math.min(back + 1, 60))} label="A day earlier" style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}>
          <Icon name="chevron-left" size={28} color={c.text} strokeWidth={2.4} />
        </Press>
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`Day: ${dayLabel}`} {...({ 'aria-live': 'polite' } as any)}>
          <T v="bold" center testID="when-day">
            {dayLabel}
          </T>
        </View>
        <Press testID="when-day-forward" disabled={back === 0} onPress={() => setBack(Math.max(back - 1, 0))} label="A day later" style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, opacity: back === 0 ? 0.35 : 1 }}>
          <Icon name="chevron-right" size={28} color={c.text} strokeWidth={2.4} />
        </Press>
      </View>
      <View style={{ gap: 10 }}>
        {parts.length === 0 ? <T soft>It is still early. Choose “Just now”, or go back a day.</T> : null}
        {parts.map((p) => (
          <Tile
            key={p.id}
            testID={`when-${p.id}`}
            title={p.label}
            right="none"
            onPress={() => {
              const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), p.hour, 0, 0);
              const label = `${dayWords(d)}, ${p.label.toLowerCase()}`;
              onDone({ iso: d.toISOString(), label, words: back <= 1 ? `${label} (${dateLong(d)})` : label });
            }}
          />
        ))}
      </View>
    </Screen>
  );
}
