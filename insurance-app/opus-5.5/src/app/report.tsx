import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Delivery, SignalStrip, deliveryOf } from '../components/Status';
import { CATEGORIES, WATER_SOURCES, type Category, type PolicyKind } from '../data/seed';
import { pickFromLibrary, prewarmCamera, takePhotos, type ShotKind } from '../lib/camera';
import { feedback } from '../lib/feedback';
import { time, when } from '../lib/format';
import { locate } from '../lib/location';
import { fileClaim } from '../lib/outbox';
import { dropPhoto, photoUri, savePhoto } from '../lib/photos';
import { getJSON, setJSON } from '../lib/storage';
import { getState, persist, setState, uid, useStore, type Draft } from '../lib/store';
import { useTheme } from '../theme';
import { Btn, Card, Choice, Icon, IconBtn, Row, Screen, SrOnly, T, VerdictBadge, type IconName } from '../ui';

type Step = 'safe' | 'hurt' | 'thing' | 'kind' | 'source' | 'photos' | 'drivable' | 'others' | 'where' | 'review' | 'done';


function newDraft(): Draft {
  const now = new Date().toISOString();
  return { id: uid('draft'), startedAt: now, updatedAt: now, step: 'safe', history: [], photos: [], whenISO: now, whenLabel: 'now' };
}

function update(patch: Partial<Draft>) {
  const d = getState().draft;
  if (!d) return;
  setState({ draft: { ...d, ...patch, updatedAt: new Date().toISOString() } });
  persist('draft');
}

function catOf(d: Draft | null): Category | undefined {
  return d?.category ? CATEGORIES.find((c) => c.id === d.category) : undefined;
}

function after(step: Step, d: Draft): Step {
  const cat = catOf(d);
  switch (step) {
    case 'safe':
      return d.safe === 'yes' ? 'thing' : 'hurt';
    case 'hurt':
      return 'thing';
    case 'thing':
      return 'kind';
    case 'kind':
      return cat?.askSource ? 'source' : 'photos';
    case 'source':
      return 'photos';
    case 'photos':
      return cat?.askDrivable ? 'drivable' : cat?.askOthers ? 'others' : 'where';
    case 'drivable':
      return cat?.askOthers ? 'others' : 'where';
    case 'others':
      return 'where';
    case 'where':
      return 'review';
    default:
      return 'review';
  }
}

const POLICY_ICON: Record<PolicyKind, IconName> = { car: 'car', home: 'house', boat: 'boat' };

const CAT_ICON: Record<string, IconName> = {
  'car-animal': 'paw',
  'car-crash': 'car',
  'car-object': 'alert',
  'car-glass': 'glass',
  'car-theft': 'lock',
  'car-other': 'help',
  'home-water': 'drop',
  'home-storm': 'tree',
  'home-fire': 'fire',
  'home-theft': 'lock',
  'home-hurt': 'hurt',
  'home-other': 'help',
  'boat-damage': 'boat',
  'boat-theft': 'lock',
  'boat-hurt': 'hurt',
  'boat-other': 'help',
};

function cap(t: string) {
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function shotKind(cat?: Category): ShotKind {
  if (!cat) return 'generic';
  if (cat.policy === 'car') return 'car';
  if (cat.id === 'home-water') return 'house-water';
  // (the boat stand-in view isn't good enough yet; the plain one is used)
  return 'generic';
}

function todoFor(cat: Category | undefined, d: { drivable?: string }) {
  switch (cat?.id) {
    case 'car-animal':
      return [
        'Turn on your hazard lights. Stay off the road if you can.',
        'Don’t go near the deer. A hurt animal can kick.',
        'If it’s blocking the road, call 911 so the police can move it.',
        'If the police come, show them your insurance card.',
      ];
    case 'car-crash':
    case 'car-object':
      return [
        'Turn on your hazard lights. Move off the road if the car drives safely.',
        'Swap names, phone numbers and insurance with the other driver.',
        'Don’t argue about whose fault it was. That’s our job.',
        'If the police come, show them your insurance card.',
      ];
    case 'home-water':
      return [
        'Turn off the water at the main valve if you can.',
        'Turn off electricity to wet areas, if it’s safe to reach the panel.',
        'Take photos before you clean up. Keep anything you throw away until we’ve seen it, or photograph it.',
        'Keep receipts for fans, towels or a place to stay.',
      ];
    case 'car-theft':
    case 'home-theft':
    case 'boat-theft':
      return [
        'Call the police on their non-emergency line and ask for a report number. We’ll need it.',
        'Don’t touch anything the thief may have handled until the police have been.',
        'Make a list of what’s missing. Receipts or photos of the things help.',
        'If keys were taken, change the locks. We cover that too.',
      ];
    case 'home-storm':
      return ['Stay away from fallen power lines. Call the power company.', 'Cover holes with a tarp only if it’s safe.', 'Keep receipts for anything you buy.'];
    case 'home-fire':
      return ['Make sure everyone is out and the fire department has been.', 'Don’t go back inside until they say it’s safe.', 'We cover a place to stay. Your adjuster will set it up.'];
    default:
      return ['Make sure everyone is safe.', 'Take photos if you can do it safely.', 'Keep receipts for anything you have to buy.'];
  }
}

let reportShownSinceLoad = false;

export default function Report() {
  const { c, scale } = useTheme();
  const params = useLocalSearchParams<{ resume?: string }>();
  // Opened with "Something happened" while an unsent claim exists: ask, don't assume.
  const [askResume, setAskResume] = useState(() => !!getState().draft && params.resume !== '1' && (getState().draft!.history.length > 0 || !!getState().draft!.safe));
  const draft = useStore((s) => s.draft);
  const world = useStore((s) => s.world);
  const [filedId, setFiledId] = useState<string | null>(() => {
    // A reload right after sending: show the confirmation again, not a fresh claim.
    if (Platform.OS !== 'web' || typeof performance === 'undefined') return null;
    try {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const last = getJSON<{ id: string; at: number } | null>('lastFiled', null);
      const first = !reportShownSinceLoad;
      reportShownSinceLoad = true;
      const reloadedHere = nav?.type === 'reload' && new URL(nav.name).pathname === '/report';
      if (first && reloadedHere && last && Date.now() - last.at < 10 * 60000 && getState().local[last.id]) return last.id;
    } catch {}
    return null;
  });
  const [filedCat, setFiledCat] = useState<Category | undefined>(() => (filedId ? CATEGORIES.find((x) => x.id === getState().local[filedId]?.category) : undefined));
  const [filedDrivable, setFiledDrivable] = useState<string | undefined>(() => (filedId ? getState().local[filedId]?.drivable : undefined));
  const [locating, setLocating] = useState(false);
  const [editWhere, setEditWhere] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [doneArmed, setDoneArmed] = useState(false);
  useEffect(() => {
    if (!filedId) return;
    const t = setTimeout(() => setDoneArmed(true), 900);
    return () => clearTimeout(t);
  }, [filedId]);
  const scrollRef = useRef<any>(null);

  // Start a new claim, or pick up the one that was put down.
  useEffect(() => {
    if (!getState().draft && !filedId) {
      setState({ draft: newDraft() });
      persist('draft');
    }
  }, []);

  // Work out where it happened while the person answers the first questions.
  useEffect(() => {
    const d = getState().draft;
    if (!d || d.where || filedId) return;
    setLocating(true);
    locate()
      .then((place) => {
        const cur = getState().draft;
        if (!place || !cur) return;
        // keep the phone's position; use it as "where" unless it's about the house or boat at home
        const patch: any = { gps: place };
        if (!cur.where && (!cur.policy || cur.policy === 'car')) Object.assign(patch, { where: place.label, whereSource: place.source, coords: place.coords, whereDetail: place.detail });
        update(patch);
      })
      .finally(() => setLocating(false));
  }, [draft?.id]);

  const step: Step = filedId ? 'done' : ((draft?.step as Step) ?? 'safe');

  // Get the browser's stand-in camera ready as soon as we know what it should show.
  const warmKind = draft?.category ? shotKind(CATEGORIES.find((x) => x.id === draft.category)) : null;
  useEffect(() => {
    if (warmKind) prewarmCamera(warmKind);
  }, [warmKind]);

  // Move screen-reader focus and scroll to the top on every new step.
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ y: 0, animated: false });
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const t = setTimeout(() => {
        const el = document.querySelector(`[data-testid="report-${step}"] [role="heading"]`) as HTMLElement | null;
        if (el) {
          el.setAttribute('tabindex', '-1');
          el.style.outline = 'none';
          el.focus({ preventScroll: true });
        }
      }, 50);
      return () => clearTimeout(t);
    }
  }, [step]);

  const go = (next: Step, opts: { fromEdit?: boolean } = {}) => {
    const d = getState().draft;
    if (!d) return;
    // after a single change from the review screen, go straight back to it
    const target = d.editing && !opts.fromEdit && next !== 'review' && ['safe', 'hurt', 'photos', 'drivable', 'others', 'where'].includes(d.step) ? 'review' : next;
    update({ step: target, history: [...d.history, d.step], editing: opts.fromEdit ? true : target === 'review' ? false : d.editing });
  };
  const choose = (patch: Partial<Draft>) => {
    const d = getState().draft;
    if (!d) return;
    // a different kind of claim: forget answers that belonged to the old one
    const typeChanged = (patch.policy && patch.policy !== d.policy) || (patch.category && patch.category !== d.category);
    const reset: Partial<Draft> = typeChanged
      ? { drivable: undefined, others: undefined, othersDetail: undefined, othersName: undefined, othersPhone: undefined, othersPlate: undefined, othersPhotos: [], ...(patch.category ? {} : { source: undefined }), editing: false }
      : {};
    const merged = { ...d, ...reset, ...patch };
    let next = after(d.step as Step, merged);
    if (d.editing && !typeChanged && ['safe', 'drivable', 'others'].includes(d.step)) next = merged.safe !== 'yes' && d.step === 'safe' ? 'hurt' : 'review';
    update({ ...reset, ...patch, step: next, history: [...d.history, d.step], ...(next === 'review' ? { editing: false } : {}) });
  };
  const back = () => {
    const d = getState().draft;
    if (filedId) return router.back();
    if (!d || d.history.length === 0) return router.back();
    const h = [...d.history];
    const prev = h.pop()!;
    update({ step: prev, history: h });
  };
  const close = () => {
    // Nothing answered yet: don't leave an empty claim behind.
    const d = getState().draft;
    if (d && d.history.length === 0 && !d.safe && !d.photos.length) {
      setState({ draft: null });
      persist('draft');
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const cat = catOf(draft);
  const src = draft?.source ? WATER_SOURCES.find((x) => x.id === draft.source) : undefined;
  const verdictNow = src ? src.verdict : (cat?.verdict ?? 'depends');
  const coverText = src ? src.note : (cat?.coverNote ?? '');
  const policy = world.policies.find((p) => p.id === (draft?.policy ?? cat?.policy));
  // The steps this particular claim goes through (a deer asks about driving; a fire doesn't).
  const path: Step[] = (() => {
    const p: Step[] = ['safe', 'thing', 'kind'];
    if (cat?.askSource) p.push('source');
    p.push('photos');
    if (cat?.askDrivable) p.push('drivable');
    if (cat?.askOthers) p.push('others');
    p.push('where', 'review');
    return p;
  })();
  const progress = Math.max(0, path.indexOf(step === 'hurt' ? 'safe' : step));

  const send = () => {
    const d = getState().draft;
    if (!d) return;
    const cat2 = catOf(d);
    const src = WATER_SOURCES.find((s) => s.id === d.source);
    const whenText = d.whenLabel === 'now' || !d.whenLabel ? d.whenISO ?? new Date().toISOString() : d.whenLabel;
    const parts = [d.othersName, d.othersPhone, d.othersPlate, d.othersDetail].filter((x) => x && x.trim());
    const othersDetail = d.others === 'yes' ? (parts.length ? parts.join(' · ') : 'Yes (no details yet)') : undefined;
    const { clientId, saved } = fileClaim({
      what: cat2?.title ?? 'Something happened',
      title: cat2?.title,
      category: d.category,
      policyId: d.policy ?? cat2?.policy,
      source: d.source,
      where: d.where ?? '',
      // what the person said ("Last Saturday around 3 pm") when it isn't just now
      when: !d.whenLabel || d.whenLabel === 'now' ? d.whenISO ?? new Date().toISOString() : d.whenLabel,
      whenISO: d.whenISO,
      whenLabel: whenText,
      note: [d.note, src ? `Water came from: ${src.label}.` : ''].filter(Boolean).join(' '),
      photos: [...d.photos, ...(d.othersPhotos ?? [])],
      safe: d.safe,
      others: d.others,
      othersDetail,
      drivable: d.drivable,
      coords: d.coords,
    });
    saved.then((ok) => !ok && setSaveFailed(true));
    feedback('saved');
    setFiledCat(cat2);
    setFiledDrivable(d.drivable);
    setFiledId(clientId);
    setJSON('lastFiled', { id: clientId, at: Date.now() });
    setState({ draft: null });
    persist('draft');
  };

  const addPhotos = async (fromLibrary = false) => {
    const uris = fromLibrary ? await pickFromLibrary() : await takePhotos(shotKind(cat), cat?.title);
    if (!uris.length) return;
    const ids: string[] = [];
    for (const u of uris) ids.push(await savePhoto(u));
    const d = getState().draft;
    if (d) update({ photos: [...d.photos, ...ids] });
  };

  const addOthersPhotos = async () => {
    const uris = await takePhotos('generic', 'Their insurance card or plate');
    if (!uris.length) return;
    const ids: string[] = [];
    for (const u of uris) ids.push(await savePhoto(u));
    const d = getState().draft;
    if (d) update({ othersPhotos: [...(d.othersPhotos ?? []), ...ids], others: 'yes' });
  };

  const delivery = useStore((s) => (filedId ? deliveryOf(s, filedId) : null));

  if (!draft && !filedId) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  if (askResume && draft) {
    const oldCat = catOf(draft);
    return (
      <Screen testID="report-resume" onBack={close} backLabel="Close" backIcon="x">
        <T v="display" heading={1}>
          You started a claim {when(draft.startedAt)}
        </T>
        <Card tone="amber">
          <T v="h3">{oldCat ? oldCat.title : 'Not finished yet'}</T>
          <T v="body">It hasn’t been sent. Is this the same thing, or something new?</T>
        </Card>
        <Thumb />
        <Choice testID="resume-continue" icon="arrow" label="Continue that claim" detail="Your answers are still there." onPress={() => setAskResume(false)} />
        <Choice
          testID="resume-new"
          icon="plus"
          label="Start a new one"
          detail="The unsent one is thrown away."
          onPress={() => {
            setState({ draft: newDraft() });
            persist('draft');
            setAskResume(false);
          }}
        />
      </Screen>
    );
  }

  const footer = (() => {
    switch (step) {
      case 'hurt':
        return <Btn testID="hurt-continue" label="Continue the claim" icon="arrow" onPress={() => go('thing')} />;
      case 'photos':
        return (
          <>
            <Btn testID="photo-take" kind={draft!.photos.length ? 'secondary' : 'primary'} size="lg" icon="camera" label={draft!.photos.length ? 'Take another' : 'Take a photo'} onPress={() => addPhotos(false)} />
            {draft!.photos.length ? (
              <Btn testID="photos-next" kind="pine" size="lg" label={`Next (${draft!.photos.length} photo${draft!.photos.length > 1 ? 's' : ''})`} iconRight="arrow" onPress={() => go(after('photos', draft!))} />
            ) : (
              <Btn testID="photos-skip" size="md" label="Skip. Add photos later" iconRight="arrow" onPress={() => go(after('photos', draft!))} />
            )}
          </>
        );
      case 'others':
        return draft!.others === 'yes' || cat?.id === 'car-crash' || cat?.id === 'home-hurt' || cat?.id === 'boat-hurt' ? (
          <Btn testID="others-next" kind="pine" label="Next" iconRight="arrow" onPress={() => go('where')} />
        ) : null;
      case 'where':
        return <Btn testID="where-ok" kind="pine" size="lg" label="That’s right" icon="check" onPress={() => go('review')} />;
      case 'review':
        return (
          <Btn
            testID="send-claim"
            kind="primary"
            size="xl"
            icon="send"
            label="Send to Harbor & Pine"
            sub="Works without signal too"
            onPress={send}
          />
        );
      case 'done':
        return (
          <>
            <Btn testID="done-card" kind="pine" size="lg" icon="card" label="Show my insurance card" onPress={() => router.push('/card')} />
            <Btn testID="done-home" label="Done" onPress={() => doneArmed && close()} />
          </>
        );
      default:
        return null;
    }
  })();

  const whereDetail = (draft as any)?.whereDetail as string | undefined;

  return (
    <Screen
      testID={`report-${step}`}
      scrollRef={scrollRef}
      onBack={step === 'done' ? undefined : back}
      backLabel={draft && draft.history.length ? 'Back' : 'Close'}
      backIcon={draft && draft.history.length ? 'back' : 'x'}
      right={
        step === 'done' ? (
          <IconBtn icon="x" label="Close" onPress={close} testID="report-close" />
        ) : (
          <Pressable
            testID="report-later"
            role="button"
            aria-label="Finish later. Your answers are saved on this phone."
            onPress={() => {
              feedback('tap');
              close();
            }}
            style={({ pressed }) => ({ minHeight: 56, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 16, backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}>
            <T v="bodyBold" color={c.lake}>
              Finish later
            </T>
          </Pressable>
        )
      }
      footer={footer}
      contentStyle={{ flexGrow: 1 }}>
      {step !== 'done' ? (
        <View aria-live="polite">
          <SrOnly>{`Step ${progress + 1} of ${path.length}.`}</SrOnly>
        </View>
      ) : null}
      {step !== 'done' ? (
        <View aria-hidden style={{ flexDirection: 'row', gap: 6, marginTop: -6 }}>
          {path.map((s, i) => (
            <View key={s} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= progress ? c.buoy : c.line }} />
          ))}
        </View>
      ) : null}

      {step === 'safe' && (
        <>
          <T v="display" heading={1}>
            First: is everyone safe?
          </T>
          <T v="body" color={c.inkSoft}>
            Your answers are saved on this phone as you go. You can stop and come back.
          </T>
          <Thumb />
          <Choice testID="safe-yes" tone="good" icon="check" label="Yes, everyone is safe" onPress={() => choose({ safe: 'yes' })} />
          <Choice testID="safe-hurt" tone="urgent" icon="hurt" label="Someone is hurt" onPress={() => choose({ safe: 'hurt' })} />
          <Choice testID="safe-unsure" icon="help" label="I’m not sure" onPress={() => choose({ safe: 'unsure' })} />
        </>
      )}

      {step === 'hurt' && (
        <>
          <T v="display" heading={1}>
            {draft!.safe === 'hurt' ? 'Call 911 first.' : 'If you’re not sure, call 911.'}
          </T>
          <T v="body">It’s always all right to call. Then come back here. Everything you’ve done is saved.</T>
          <Btn testID="call-911" kind="danger" size="xl" icon="phone" label="Call 911" onPress={() => Linking.openURL('tel:911').catch(() => {})} />
          <Card tone="alt">
            <T v="bodyBold">While you wait</T>
            <T v="body">Don’t move someone who is badly hurt unless they’re in danger. Keep them warm.</T>
          </Card>
        </>
      )}

      {step === 'thing' && (
        <>
          <T v="display" heading={1}>
            What is it about?
          </T>
          <Thumb />
          {world.policies.map((p) => (
            <Choice
              key={p.id}
              testID={`thing-${p.id}`}
              icon={POLICY_ICON[p.id]}
              label={p.id === 'car' ? 'My car' : p.id === 'home' ? 'My house' : 'My boat'}
              detail={p.item}
              onPress={() => {
                const d = getState().draft as any;
                const typed = d?.whereSource === 'typed';
                const homePlace = { where: `${world.customer.address}, ${world.customer.town.split(',')[0]}`, whereSource: 'home', whereDetail: p.id === 'boat' ? 'Where your boat is stored for the winter' : 'Your house' };
                const gpsPlace = d?.gps ? { where: d.gps.label, whereSource: d.gps.source, coords: d.gps.coords, whereDetail: d.gps.detail } : {};
                choose({ policy: p.id, category: undefined, source: undefined, ...(typed ? {} : p.id === 'car' ? gpsPlace : homePlace) } as any);
              }}
            />
          ))}
        </>
      )}

      {step === 'kind' && (
        <>
          <T v="display" heading={1}>
            {draft!.policy === 'car' ? 'What happened to the car?' : draft!.policy === 'home' ? 'What happened at the house?' : 'What happened to the boat?'}
          </T>
          <Thumb />
          {CATEGORIES.filter((k) => k.policy === draft!.policy).map((k) => (
            <Choice key={k.id} testID={`kind-${k.id}`} icon={CAT_ICON[k.id]} label={k.label} onPress={() => choose({ category: k.id })} />
          ))}
        </>
      )}

      {step === 'source' && (
        <>
          <T v="display" heading={1}>
            Where did the water come from?
          </T>
          <T v="body" color={c.inkSoft}>
            It changes what’s covered, so we’ll tell you straight away.
          </T>
          {WATER_SOURCES.map((w) => (
            <Choice key={w.id} radio testID={`source-${w.id}`} selected={draft!.source === w.id} label={w.label} onPress={() => {
                update({ source: w.id });
                // bring the honest answer into view
                setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 80);
              }} />
          ))}
          {draft!.source ? (
            (() => {
              const w = WATER_SOURCES.find((x) => x.id === draft!.source)!;
              return (
                <Card tone={w.verdict === 'no' ? 'bad' : w.verdict === 'yes' ? 'good' : 'amber'} testID="source-verdict">
                  <View aria-live="assertive">
                    <SrOnly>{`${w.verdict === 'no' ? 'Not covered' : w.verdict === 'yes' ? 'Covered' : 'It depends'}. ${w.note}`}</SrOnly>
                  </View>
                  <VerdictBadge verdict={w.verdict} big />
                  <T v="body">{w.note}</T>
                  {w.verdict === 'no' ? (
                    <>
                      <Btn kind="pine" label="Tell us anyway" iconRight="arrow" onPress={() => go('photos')} testID="source-next" />
                      <Btn icon="phone" label={`Talk to someone first`} onPress={() => Linking.openURL(`tel:${world.company.claimsPhoneDial}`).catch(() => {})} />
                    </>
                  ) : (
                    <Btn kind="pine" label="Next" iconRight="arrow" onPress={() => go('photos')} testID="source-next" />
                  )}
                </Card>
              );
            })()
          ) : null}
        </>
      )}

      {step === 'photos' && (
        <>
          <T v="display" heading={1}>
            Take a few photos
          </T>
          {cat ? (
            <Card tone={verdictNow === 'yes' ? 'good' : verdictNow === 'no' ? 'bad' : 'amber'} testID="cover-note">
              <VerdictBadge verdict={verdictNow} />
              <T v="body">{coverText}</T>
            </Card>
          ) : null}
          <T v="body" color={c.inkSoft}>
            {cat?.id === 'car-theft'
              ? 'Where the car was parked, and any broken glass. If it’s gone, skip this.'
              : cat?.id === 'home-theft'
                ? 'How they got in (a door, a window), and where things were taken from.'
                : cat?.id === 'home-hurt' || cat?.id === 'boat-hurt'
                  ? 'Where it happened, like the steps or the dock. Not the person, unless they’re happy with that.'
                  : cat?.policy === 'car'
              ? 'The damage, close up and from a few steps back. The road around it. Only if it’s safe to stand there.'
              : cat?.policy === 'home'
                ? 'The damage, before you clean up, and the whole room.'
                : 'The damage, close up and from further back.'}
          </T>
          {draft!.photos.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {draft!.photos.map((id, i) => {
                const uri = photoUri(id);
                return (
                  <View key={id} style={{ width: 120, height: 120, borderRadius: 14, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
                    {uri ? <Image source={{ uri }} style={{ width: 120, height: 120 }} accessibilityLabel={`Photo ${i + 1}`} /> : null}
                    <Pressable
                      role="button"
                      aria-label={`Remove photo ${i + 1}`}
                      onPress={() => {
                        dropPhoto(id);
                        update({ photos: draft!.photos.filter((x) => x !== id) });
                      }}
                      style={{ position: 'absolute', top: 4, right: 4, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="x" size={22} color="#fff" stroke={2.6} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}
          <Btn testID="photo-library" size="md" icon="image" label="Choose from my photos" onPress={() => addPhotos(true)} />
        </>
      )}

      {step === 'drivable' && (
        <>
          <T v="display" heading={1}>
            Can the car be driven safely?
          </T>
          <Thumb />
          <Choice testID="drivable-yes" icon="check" tone="good" label="Yes, it drives fine" onPress={() => choose({ drivable: 'yes' })} />
          <Choice testID="drivable-no" icon="wrench" label="No, it needs a tow" detail="Towing is included. Your adjuster sends one." onPress={() => choose({ drivable: 'no' })} />
          <Choice testID="drivable-unsure" icon="help" label="Not sure" detail="Don’t drive if a light is on, it steams, or it pulls." onPress={() => choose({ drivable: 'unsure' })} />
        </>
      )}

      {step === 'others' && cat?.id === 'car-crash' ? (
        <>
          <T v="display" heading={1}>
            About the other driver
          </T>
          <T v="body" color={c.inkSoft}>
            Whatever you can get. All of it is optional, and you can add it later.
          </T>
          <Card>
            <Field label="Their name" value={draft!.othersName ?? ''} onChange={(t) => update({ othersName: t, others: 'yes' })} placeholder="e.g. Sam Berg" testID="others-name" />
            <Field label="Their phone" value={draft!.othersPhone ?? ''} onChange={(t) => update({ othersPhone: t, others: 'yes' })} placeholder="e.g. 218 555 0100" testID="others-phone" />
            <Field label="Their plate or insurance company" value={draft!.othersPlate ?? ''} onChange={(t) => update({ othersPlate: t, others: 'yes' })} placeholder="e.g. MN ABC 123, North Star Insurance" testID="others-plate" />
            <Btn icon="camera" label="Photo of their insurance card or plate" onPress={() => addOthersPhotos()} testID="others-photo" />
            <OthersThumbs ids={draft!.othersPhotos ?? []} onRemove={(id) => update({ othersPhotos: (draft!.othersPhotos ?? []).filter((x) => x !== id) })} />
          </Card>
        </>
      ) : step === 'others' && (cat?.id === 'home-hurt' || cat?.id === 'boat-hurt') ? (
        <>
          <T v="display" heading={1}>
            Who got hurt, and how?
          </T>
          <T v="body" color={c.inkSoft}>
            A few words is enough. If they need a doctor, that comes first.
          </T>
          <Field label="Who got hurt, and how" hideLabel value={draft!.othersDetail ?? ''} onChange={(t) => update({ othersDetail: t, others: 'yes' })} placeholder="e.g. A neighbor slipped on our icy steps and hurt her wrist." multiline testID="others-detail" />
        </>
      ) : step === 'others' ? (
        <>
          <T v="display" heading={1}>
            {cat?.id === 'car-animal' ? 'Was another car or person involved?' : 'Was anyone else involved?'}
          </T>
          {draft!.others !== 'yes' ? <Thumb /> : null}
          <Choice radio testID="others-no" icon="person" label={cat?.id === 'car-animal' ? 'No, just me and the animal' : 'No, just me'} selected={draft!.others === 'no'} onPress={() => choose({ others: 'no' })} />
          <Choice radio testID="others-yes" icon="people" label="Yes" detail="Their details help, but they’re optional." selected={draft!.others === 'yes'} onPress={() => update({ others: 'yes' })} />
          {draft!.others === 'yes' ? (
            <Card>
              <T v="bodyBold">About them (if you can)</T>
              <Field label="Their name" value={draft!.othersName ?? ''} onChange={(t) => update({ othersName: t })} placeholder="e.g. Sam Berg" testID="others-name" />
              <Field label="Their phone" value={draft!.othersPhone ?? ''} onChange={(t) => update({ othersPhone: t })} placeholder="e.g. 218 555 0100" testID="others-phone" />
              {cat?.policy === 'car' ? <Field label="Their plate or insurance company" value={draft!.othersPlate ?? ''} onChange={(t) => update({ othersPlate: t })} placeholder="e.g. MN ABC 123" testID="others-plate" /> : null}
              {cat?.policy === 'car' ? <Btn icon="camera" label="Photo of their insurance card or plate" onPress={() => addOthersPhotos()} testID="others-photo" /> : null}
              <OthersThumbs ids={draft!.othersPhotos ?? []} onRemove={(id) => update({ othersPhotos: (draft!.othersPhotos ?? []).filter((x) => x !== id) })} />
            </Card>
          ) : null}
        </>
      ) : null}

      {step === 'where' && (
        <>
          <T v="display" heading={1}>
            Where and when?
          </T>
          <T v="body" color={c.inkSoft}>
            We filled this in. Change it if it’s wrong.
          </T>
          <Card testID="where-card">
            <Row gap={10} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <Icon name="pin" size={28} color={c.buoy} />
              <View style={{ flex: 1 }}>
                <T v="label" color={c.inkSoft}>
                  Where
                </T>
                {locating && !draft!.where ? <T v="h3">Finding where you are…</T> : null}
                {editWhere || (!draft!.where && !locating) ? (
                  <Field
                    label="Where it happened"
                    hideLabel
                    value={draft!.where ?? ''}
                    onChange={(t) => update({ where: t, whereSource: 'typed' })}
                    placeholder="Road, town or address"
                    testID="where-input"
                    big
                    multiline
                  />
                ) : draft!.where ? (
                  <T v="h3" testID="where-text">
                    {draft!.where}
                  </T>
                ) : null}
                <T v="small" color={c.inkSoft}>
                  {draft!.whereSource === 'typed'
                    ? 'Typed by you'
                    : draft!.whereSource === 'home'
                      ? whereDetail ?? 'Your house'
                    : draft!.whereSource === 'stand-in'
                      ? (whereDetail ?? '') + ' (browser stand-in for GPS)'
                      : whereDetail ?? ''}
                </T>
                <Row gap={8} style={{ marginTop: 6 }}>
                  {!editWhere && draft!.where ? <Btn size="sm" icon="edit" label="Change" onPress={() => setEditWhere(true)} testID="where-change" /> : null}
                  <Btn
                    size="sm"
                    icon="house"
                    label="At home"
                    onPress={() => {
                      setEditWhere(false);
                      update({ where: world.customer.address + ', ' + world.customer.town.split(',')[0], whereSource: 'home' });
                    }}
                  />
                </Row>
              </View>
            </Row>
          </Card>
          <Card>
            <Row gap={10} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <Icon name="clock" size={28} color={c.buoy} />
              <View style={{ flex: 1, gap: 8 }}>
                <T v="label" color={c.inkSoft}>
                  When
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { k: 'now', l: Date.now() - new Date(draft!.startedAt).getTime() < 30 * 60000 ? `Just now, ${time(draft!.startedAt)}` : cap(when(draft!.startedAt)) },
                    { k: 'Earlier today', l: 'Earlier today' },
                    { k: 'Yesterday', l: 'Yesterday' },
                    { k: 'other', l: 'Another day' },
                  ].map((o) => {
                    const on = o.k === 'other' ? !['now', 'Earlier today', 'Yesterday'].includes(draft!.whenLabel ?? 'now') : (draft!.whenLabel ?? 'now') === o.k;
                    return (
                      <Pressable
                        key={o.k}
                        testID={`when-${o.k.replace(/\s/g, '-').toLowerCase()}`}
                        role="radio"
                        aria-checked={on}
                        aria-label={o.l}
                        onPress={() => {
                          feedback('select');
                          update({ whenLabel: o.k === 'other' ? '' : o.k, whenISO: o.k === 'now' ? draft!.startedAt : o.k === 'Yesterday' ? new Date(Date.now() - 86400000).toISOString() : new Date().toISOString() });
                        }}
                        style={{ minHeight: 52, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999, borderWidth: 2, borderColor: on ? c.pine : c.line, backgroundColor: on ? c.pineSoft : c.surface }}>
                        <T v="bodyBold" color={on ? c.pine : c.ink}>
                          {o.l}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
                {!['now', 'Earlier today', 'Yesterday'].includes(draft!.whenLabel ?? 'now') ? (
                  <Field label="When was it?" value={draft!.whenLabel ?? ''} onChange={(t) => update({ whenLabel: t })} placeholder="e.g. Saturday morning" testID="when-input" />
                ) : null}
              </View>
            </Row>
          </Card>
        </>
      )}

      {step === 'review' && (
        <>
          <T v="display" heading={1}>
            Check and send
          </T>
          <Card>
            <Summary label="What" value={`${cat?.title ?? 'Something happened'}${policy ? ` · ${policy.item}` : ''}`} onEdit={() => go('thing', { fromEdit: true })} />
            <Summary label="Everyone safe?" value={draft!.safe === 'yes' ? 'Yes' : draft!.safe === 'hurt' ? 'Someone is hurt' : 'Not sure'} onEdit={() => go('safe', { fromEdit: true })} />
            <Summary label="Where" value={draft!.where || 'Not given'} onEdit={() => go('where', { fromEdit: true })} />
            <Summary label="When" value={(draft!.whenLabel ?? 'now') === 'now' ? (Date.now() - new Date(draft!.startedAt).getTime() < 30 * 60000 ? `Just now, ${time(draft!.startedAt)}` : cap(when(draft!.startedAt))) : draft!.whenLabel || 'Not given'} onEdit={() => go('where', { fromEdit: true })} />
            <Summary label="Photos" value={draft!.photos.length ? `${draft!.photos.length} photo${draft!.photos.length > 1 ? 's' : ''}` : 'None yet. You can add them later.'} onEdit={() => go('photos', { fromEdit: true })} />
            {cat?.askDrivable ? <Summary label="Can it be driven?" value={draft!.drivable === 'yes' ? 'Yes' : draft!.drivable === 'no' ? 'No, it needs a tow' : 'Not sure'} onEdit={() => go('drivable', { fromEdit: true })} /> : null}
            {cat?.askOthers ? (
              <Summary
                label={cat.id === 'home-hurt' || cat.id === 'boat-hurt' ? 'Who got hurt' : cat.id === 'car-crash' ? 'The other driver' : 'Anyone else?'}
                value={draft!.others === 'yes' ? [draft!.othersName, draft!.othersPhone, draft!.othersPlate, draft!.othersDetail].filter(Boolean).join(' · ') || 'Yes, no details yet' : cat.id === 'car-crash' || cat.id === 'home-hurt' || cat.id === 'boat-hurt' ? 'Not given yet' : 'No'}
                onEdit={() => go('others', { fromEdit: true })}
              />
            ) : null}
          </Card>
          <Field label={cat?.id.endsWith('-other') ? 'What happened? A few words help us a lot.' : 'Anything else? (you can skip this)'} value={draft!.note ?? ''} onChange={(t) => update({ note: t })} placeholder={cat?.id === 'car-animal' ? 'e.g. A deer ran out by the boat launch.' : cat?.policy === 'home' ? 'e.g. What you saw, and what you’ve done so far.' : 'e.g. What happened, in your own words.'} multiline testID="note-input" />
          {cat ? (
            <Card tone={verdictNow === 'yes' ? 'good' : verdictNow === 'no' ? 'bad' : 'amber'}>
              <VerdictBadge verdict={verdictNow} />
              <T v="body">{coverText}</T>
            </Card>
          ) : null}
          <SignalStrip />
        </>
      )}

      {step === 'done' && (
        <>
          <T v="display" heading={1} testID="done-title" aria-live="polite">
            {delivery === 'sent' ? 'Sent. We have it.' : 'Saved. It will send by itself.'}
          </T>
          {filedId ? <Delivery clientId={filedId} big /> : null}
          {saveFailed ? (
            <Card tone="amber" testID="save-failed">
              <T v="bodyBold">This phone’s storage is full</T>
              <T v="body">Keep the app open until it says “Sent”, or call us at {world.company.claimsPhone}.</T>
            </Card>
          ) : null}
          {filedDrivable === 'no' ? (
            <Card tone="amber">
              <T v="bodyBold">Need the tow now?</T>
              <T v="body">Pine Landing Towing answers day and night. It’s included in your cover.</T>
              <Btn kind="attention" icon="phone" label={`Call ${world.company.towPhone}`} onPress={() => Linking.openURL(`tel:${world.company.towPhoneDial}`).catch(() => {})} />
            </Card>
          ) : null}
          <T v="h2" heading={2}>
            What to do now
          </T>
          <View style={{ gap: 12 }}>
            {todoFor(filedCat, { drivable: filedDrivable }).map((t, i) => (
              <Row key={i} gap={12} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <View style={{ width: 32 * Math.min(scale, 1.4), height: 32 * Math.min(scale, 1.4), borderRadius: 16 * Math.min(scale, 1.4), backgroundColor: c.pineSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <T v="smallBold" color={c.pine}>
                    {i + 1}
                  </T>
                </View>
                <T v="body" style={{ flex: 1 }}>
                  {t}
                </T>
              </Row>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

function OthersThumbs({ ids, onRemove }: { ids: string[]; onRemove: (id: string) => void }) {
  const { c } = useTheme();
  if (!ids.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {ids.map((id, i) => {
        const uri = photoUri(id);
        return (
          <View key={id} style={{ width: 96, height: 96, borderRadius: 12, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
            {uri ? <Image source={{ uri }} style={{ width: 96, height: 96 }} accessibilityLabel={`Their card or plate, photo ${i + 1}`} /> : null}
            <Pressable
              role="button"
              aria-label={`Remove their photo ${i + 1}`}
              onPress={() => onRemove(id)}
              style={{ position: 'absolute', top: 2, right: 2, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" size={20} color="#fff" stroke={2.6} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/** Pushes the answers down into thumb reach when there is room; takes no space when there isn't. */
function Thumb() {
  return <View style={{ flexGrow: 1, minHeight: 4 }} />;
}

function Summary({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <View style={{ flex: 1, paddingVertical: 6 }}>
        <T v="small" color={c.inkSoft}>
          {label}
        </T>
        <T v="bodyBold">{value}</T>
      </View>
      <Pressable
        role="button"
        aria-label={`Change ${label}`}
        onPress={() => {
          feedback('tap');
          onEdit();
        }}
        style={({ pressed }) => ({ minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}>
        <T v="bodyBold" color={c.lake}>
          Change
        </T>
      </Pressable>
    </View>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  testID,
  hideLabel,
  big,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  testID?: string;
  hideLabel?: boolean;
  big?: boolean;
}) {
  const { c, scale } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!hideLabel ? <T v="bodyBold">{label}</T> : null}
      <TextInput
        testID={testID}
        aria-label={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.inkSoft}
        multiline={multiline}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[
          {
            minHeight: multiline ? (big ? 64 : 110) : 56,
            borderWidth: 2,
            borderColor: focus ? c.pine : c.line,
            borderRadius: 14,
            backgroundColor: c.surface,
            paddingHorizontal: 14,
            paddingVertical: 12,
            color: c.ink,
            fontFamily: big ? 'AtkinsonHyperlegibleNext_700Bold' : 'AtkinsonHyperlegibleNext_400Regular',
            fontSize: Math.round((big ? 21 : 19) * scale),
            textAlignVertical: multiline ? 'top' : 'center',
          },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
        ]}
      />
    </View>
  );
}
