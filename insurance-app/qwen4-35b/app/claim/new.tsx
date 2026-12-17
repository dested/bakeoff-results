import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image as RNImage,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useStore } from '@/lib/store';
import { C, F, T, fmtDate } from '@/lib/theme';
import { Btn, Card, Chip } from '@/components/ui';
import {
  CATEGORIES,
  PEOPLE_OPTIONS,
  WHEN_OPTIONS,
  WHERE_PRESETS,
  categoryLabel,
  type CategoryId,
} from '@/lib/categories';
import { pickPhotos } from '@/lib/photos';
import type { ClaimDraft, Photo } from '@/lib/types';

type StepId = 'what' | 'when' | 'where' | 'safe' | 'photos' | 'details' | 'review' | 'done';
const STEP_ORDER: StepId[] = ['what', 'when', 'where', 'safe', 'photos', 'details', 'review'];
const STEP_TITLES: Record<StepId, string> = {
  what: 'What happened?',
  when: 'When was it?',
  where: 'Where?',
  safe: 'Is everyone OK?',
  photos: 'Photos (if you can)',
  details: 'Anything else?',
  review: 'One last look',
  done: 'Filed',
};

export default function NewClaimScreen() {
  const { fs, draft, saveDraft, clearDraft, fileClaim, claims, data } = useStore();
  const params = useLocalSearchParams<{ cat?: string }>();

  const [step, setStep] = useState<StepId>('what');
  const [cat, setCat] = useState<CategoryId | null>(null);
  const [whenMs, setWhenMs] = useState(0);
  const [whenLabel, setWhenLabel] = useState('Just now');
  const [where, setWhere] = useState('');
  const [customWhere, setCustomWhere] = useState('');
  const [safety, setSafety] = useState<'safe' | 'help' | 'unknown'>('unknown');
  const [people, setPeople] = useState<string[]>(['Just me']);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [note, setNote] = useState('');
  const [filedId, setFiledId] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);
  const hydrated = useRef(false);

  // resume a saved draft once
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const preCat = params.cat as CategoryId | undefined;
    if (draft && draft.step && draft.step !== 'done') {
      setStep(draft.step as StepId);
      setCat((draft.category as CategoryId) || null);
      setWhenMs(draft.when ?? 0);
      setWhenLabel(draft.whenLabel || 'Just now');
      setWhere(draft.where || '');
      setSafety(draft.safety || 'unknown');
      setPeople(draft.people?.length ? draft.people : ['Just me']);
      setPhotos(draft.photos || []);
      setNote(draft.note || '');
      setResumed(true);
    } else if (preCat && CATEGORIES.some((c) => c.id === preCat)) {
      setCat(preCat);
      setStep('when');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // auto-save the draft as they go
  useEffect(() => {
    if (step === 'done') return;
    if (!hydrated.current) return;
    const d: ClaimDraft = {
      step,
      category: cat,
      categoryLabel: cat ? categoryLabel(cat) : '',
      when: whenMs,
      whenLabel,
      where: where === 'other' ? customWhere : where,
      people,
      safety,
      photos,
      note,
      updatedAt: Date.now(),
    };
    saveDraft(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, cat, whenMs, whenLabel, where, customWhere, people, safety, photos, note]);

  const stepIdx = STEP_ORDER.indexOf(step);
  const progress = step === 'done' ? 1 : (stepIdx + 1) / STEP_ORDER.length;

  const goNext = () => {
    const i = STEP_ORDER.indexOf(step);
    if (i >= 0 && i < STEP_ORDER.length - 1) setStep(STEP_ORDER[i + 1]);
  };
  const goBack = () => {
    if (step === 'what') {
      router.back();
      return;
    }
    const i = STEP_ORDER.indexOf(step);
    if (i > 0) setStep(STEP_ORDER[i - 1]);
  };

  const wherePresets = useMemo(
    () => WHERE_PRESETS[cat || 'other'] || WHERE_PRESETS.other,
    [cat]
  );

  const filedClaim = filedId ? claims.find((c) => c.id === filedId) : null;

  const doFile = async () => {
    if (!cat) return;
    clearDraft();
    const claim = await fileClaim({
      category: cat,
      categoryLabel: categoryLabel(cat),
      what: categoryLabel(cat),
      detail: note.trim() || undefined,
      where: where === 'other' ? customWhere || 'Not given' : where,
      when: Date.now() + whenMs,
      whenLabel,
      safety: safety === 'unknown' ? 'safe' : safety,
      people,
      photos,
      note: note.trim() || undefined,
    });
    setFiledId(claim.id);
    setStep('done');
  };

  const startOver = () => {
    clearDraft();
    hydrated.current = false;
    setStep('what');
    setCat(null);
    setWhenMs(0);
    setWhenLabel('Just now');
    setWhere('');
    setCustomWhere('');
    setSafety('unknown');
    setPeople(['Just me']);
    setPhotos([]);
    setNote('');
    setResumed(false);
    setFiledId(null);
    hydrated.current = true;
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      {/* header */}
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={({ pressed }) => ({
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: C.card,
              borderWidth: 1.5,
              borderColor: C.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <MaterialCommunityIcons name="arrow-left" size={fs(22)} color={C.ink} />
          </Pressable>
          <View style={{ flexGrow: 1 }}>
            <Text style={{ fontSize: fs(13), color: C.inkFaint, fontWeight: '700' }}>
              {step === 'done' ? 'Done' : `Step ${stepIdx + 1} of ${STEP_ORDER.length} · auto-saved`}
            </Text>
            <Text accessibilityRole="header" style={{ fontSize: fs(20), fontWeight: '800', color: C.ink }}>
              {STEP_TITLES[step]}
            </Text>
          </View>
          {resumed && step !== 'done' ? (
            <Pressable
              onPress={startOver}
              accessibilityRole="button"
              accessibilityLabel="Start over"
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, padding: 6 })}
            >
              <MaterialCommunityIcons name="refresh" size={fs(20)} color={C.inkSoft} />
            </Pressable>
          ) : null}
        </View>
        <View style={{ height: 5, backgroundColor: C.line, borderRadius: 3, marginTop: 12, overflow: 'hidden' }}>
          <View style={{ height: 5, width: `${progress * 100}%`, backgroundColor: C.marigold, borderRadius: 3 }} />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={110}
      >
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          {resumed && step !== 'done' ? (
            <View style={{ marginBottom: 14, backgroundColor: C.marigoldSoft, borderRadius: 14, padding: 12 }}>
              <Text style={{ fontSize: fs(14), color: C.marigoldDeep, fontWeight: '700' }}>
                Picked up where you left off. Tap the arrow top-right to start over.
              </Text>
            </View>
          ) : null}

          {/* STEP: what */}
          {step === 'what' ? (
            <View style={{ gap: 10 }}>
              <Text style={[T.body(fs), { color: C.inkSoft, marginBottom: 4 }]}>
                Pick the closest one. You can add details later — this only starts the paperwork.
              </Text>
              {CATEGORIES.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label}
                  icon={c.icon}
                  selected={cat === c.id}
                  nativeID={c.id === 'animal' ? 'film-cat-animal' : undefined}
                  onPress={() => {
                    setCat(c.id);
                    setTimeout(() => setStep('when'), 350);
                  }}
                />
              ))}
            </View>
          ) : null}

          {/* STEP: when */}
          {step === 'when' ? (
            <View style={{ gap: 10 }}>
              <Text style={[T.body(fs), { color: C.inkSoft, marginBottom: 4 }]}>
                "Just now" is fine if you're not sure.
              </Text>
              {WHEN_OPTIONS.map((w) => (
                <Chip
                  key={w.label}
                  label={w.label}
                  selected={whenLabel === w.label && whenMs === w.ms}
                  onPress={() => {
                    setWhenMs(w.ms);
                    setWhenLabel(w.label);
                  }}
                />
              ))}
              <Chip
                label="Another day…"
                icon="calendar-clock"
                selected={whenMs < -86400e3}
                onPress={() => {
                  setWhenMs(-86400e3);
                  setWhenLabel('Yesterday');
                }}
              />
              {whenMs < -86400e3 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {[2, 3, 4, 5, 6, 7].map((d) => (
                    <Chip
                      key={d}
                      label={fmtDate(Date.now() - d * 86400e3, { month: 'short', day: 'numeric' })}
                      selected={whenMs === -d * 86400e3}
                      onPress={() => {
                        setWhenMs(-d * 86400e3);
                        setWhenLabel(fmtDate(Date.now() - d * 86400e3));
                      }}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {/* STEP: where */}
          {step === 'where' ? (
            <View style={{ gap: 10 }}>
              {wherePresets.map((w) => (
                <Chip
                  key={w}
                  label={w}
                  icon={w.startsWith('At my house') ? 'home' : w.startsWith('On') ? 'map-marker' : 'map-marker-radius'}
                  selected={where === w}
                  nativeID={w === 'On Cedar Lake Road' ? 'film-where-road' : undefined}
                  onPress={() => {
                    if (w === 'Other place…') {
                      setWhere('other');
                    } else {
                      setWhere(w);
                      setTimeout(() => setStep('safe'), 350);
                    }
                  }}
                />
              ))}
              {where === 'other' ? (
                <TextInput
                  value={customWhere}
                  onChangeText={setCustomWhere}
                  placeholder="Where did it happen?"
                  placeholderTextColor={C.inkFaint}
                  accessibilityLabel="Where did it happen"
                  style={{
                    minHeight: 52,
                    backgroundColor: C.card,
                    borderWidth: 1.5,
                    borderColor: C.line,
                    borderRadius: 16,
                    paddingHorizontal: 16,
                    fontSize: fs(16),
                    color: C.ink,
                    marginTop: 4,
                  }}
                />
              ) : null}
            </View>
          ) : null}

          {/* STEP: safe */}
          {step === 'safe' ? (
            <View style={{ gap: 12 }}>
              <Text style={[T.body(fs), { color: C.inkSoft }]}>
                This is the first thing we ask, because it's the only thing that matters most.
              </Text>
              <Pressable
                nativeID="film-safe-yes"
                onPress={() => setSafety('safe')}
                accessibilityRole="button"
                accessibilityLabel="Yes, everyone's safe"
                style={({ pressed }) => ({
                  minHeight: 64,
                  borderRadius: 18,
                  backgroundColor: safety === 'safe' ? C.moss : C.mossSoft,
                  borderWidth: 2,
                  borderColor: safety === 'safe' ? C.moss : C.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: fs(18),
                    fontWeight: '800',
                    color: safety === 'safe' ? C.cream : C.moss,
                  }}
                >
                  Yes, everyone's safe
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSafety('help')}
                accessibilityRole="button"
                accessibilityLabel="No, someone needs help"
                style={({ pressed }) => ({
                  minHeight: 64,
                  borderRadius: 18,
                  backgroundColor: safety === 'help' ? C.amber : C.amberSoft,
                  borderWidth: 2,
                  borderColor: safety === 'help' ? C.amber : C.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: fs(18),
                    fontWeight: '800',
                    color: safety === 'help' ? C.cream : C.amber,
                  }}
                >
                  No — someone needs help
                </Text>
              </Pressable>

              {safety === 'help' ? (
                <Card style={{ backgroundColor: C.amberSoft, borderColor: C.amber, borderWidth: 1.5 }}>
                  <Text style={[T.bodyBold(fs), { color: C.amber }]}>Call 911 now if anyone is hurt.</Text>
                  <View style={{ marginTop: 12, gap: 8 }}>
                    <Btn
                      label="Call 911"
                      icon="phone"
                      kind="danger"
                      size="lg"
                      full
                      onPress={() => {
                        Linking.openURL('tel:911').catch(() => {});
                      }}
                    />
                    <Btn
                      label={`Harbor & Pine emergency: ${data.company.emergency}`}
                      icon="phone-outline"
                      kind="secondary"
                      size="md"
                      full
                      onPress={() => {
                        Linking.openURL(`tel:${data.company.emergency.replace(/[^\d]/g, '')}`).catch(() => {});
                      }}
                    />
                  </View>
                  <Text style={[T.small(fs), { marginTop: 10 }]}>
                    Your claim will be marked urgent, and an adjuster will be told to call you back
                    first.
                  </Text>
                </Card>
              ) : null}

              {safety !== 'unknown' ? (
                <View style={{ marginTop: 6 }}>
                  <Text style={[T.small(fs), { fontWeight: '800', color: C.inkFaint, marginBottom: 8 }]}>
                    ANYONE ELSE INVOLVED?
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {PEOPLE_OPTIONS.map((p) => (
                      <Chip
                        key={p}
                        label={p}
                        nativeID={p === 'Just me' ? 'film-people-justme' : undefined}
                        selected={people.includes(p)}
                        onPress={() => {
                          setPeople((prev) => {
                            if (p === 'Just me') return ['Just me'];
                            const without = prev.filter((x) => x !== 'Just me');
                            return without.includes(p)
                              ? without.filter((x) => x !== p)
                              : [...without, p];
                          });
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* STEP: photos */}
          {step === 'photos' ? (
            <View style={{ gap: 12 }}>
              <Text style={[T.body(fs), { color: C.inkSoft }]}>
                Photos help Dana help you — but don't hold up the claim for them. Skip if it's hard
                right now; you can add them later from the claim page.
              </Text>
              <Btn
                label="Take or choose photos"
                icon="camera-plus"
                kind="secondary"
                size="lg"
                full
                onPress={async () => {
                  const picked = await pickPhotos();
                  if (picked.length) setPhotos((prev) => [...prev, ...picked].slice(0, 3));
                }}
              />
              {photos.length ? (
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  {photos.map((p) => (
                    <View key={p.id} style={{ position: 'relative' }}>
                      <View style={{ width: 84, height: 84, borderRadius: 14, overflow: 'hidden', backgroundColor: C.cardAlt }}>
                        <RNImage source={{ uri: p.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel="Attached photo" />
                      </View>
                      <Pressable
                        onPress={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                        accessibilityRole="button"
                        accessibilityLabel="Remove photo"
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: C.amber,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <MaterialCommunityIcons name="close" size={14} color={C.cream} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              <Btn
                label="Skip for now"
                kind="ghost"
                size="md"
                nativeID="film-skip-photos"
                onPress={goNext}
              />
            </View>
          ) : null}

          {/* STEP: details */}
          {step === 'details' ? (
            <View style={{ gap: 12 }}>
              <Text style={[T.body(fs), { color: C.inkSoft }]}>
                Anything we should know? Only what you can answer now — the rest can wait.
              </Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="e.g. The deer is still in the road. Police are on the way."
                placeholderTextColor={C.inkFaint}
                multiline
                accessibilityLabel="Anything else we should know"
                style={{
                  minHeight: 120,
                  backgroundColor: C.card,
                  borderWidth: 1.5,
                  borderColor: C.line,
                  borderRadius: 16,
                  padding: 14,
                  fontSize: fs(16),
                  color: C.ink,
                  textAlignVertical: 'top',
                }}
              />
            </View>
          ) : null}

          {/* STEP: review */}
          {step === 'review' ? (
            <View style={{ gap: 12 }}>
              <Card>
                <ReviewRow label="What" value={cat ? categoryLabel(cat) : '—'} />
                <ReviewRow label="When" value={whenLabel} />
                <ReviewRow
                  label="Where"
                  value={where === 'other' ? customWhere || '—' : where || '—'}
                />
                <ReviewRow
                  label="Everyone safe?"
                  value={safety === 'safe' ? 'Yes' : safety === 'help' ? 'Needed help — urgent' : '—'}
                />
                <ReviewRow label="Involved" value={people.join(', ')} />
                <ReviewRow label="Photos" value={photos.length ? `${photos.length} attached` : 'None'} />
                {note.trim() ? <ReviewRow label="Note" value={note.trim()} /> : null}
              </Card>
              <Card style={{ backgroundColor: C.lakeSoft, borderColor: C.lake, borderWidth: 1.5 }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <MaterialCommunityIcons name="information" size={fs(20)} color={C.lake} style={{ marginTop: 2 }} />
                  <Text style={[T.body(fs), { flex: 1 }]}>
                    If there's no signal, this is saved on your phone and sent by itself — once. You'll
                    always see which is true on the next screen.
                  </Text>
                </View>
              </Card>
              <Btn
                label="File claim"
                icon="check"
                kind="accent"
                size="lg"
                full
                nativeID="film-file"
                onPress={doFile}
              />
            </View>
          ) : null}

          {/* STEP: done */}
          {step === 'done' ? (
            <View style={{ gap: 14 }}>
              {filedClaim?.localStatus === 'sent' || filedClaim?.serverStatus ? (
                <Card style={{ backgroundColor: C.mossSoft, borderColor: C.moss, borderWidth: 1.5, alignItems: 'center', padding: 24 }}>
                  <MaterialCommunityIcons name="check-circle" size={fs(52)} color={C.moss} />
                  <Text style={[T.h1(fs), { marginTop: 10, textAlign: 'center', color: C.moss }]}>
                    Sent to Harbor &amp; Pine
                  </Text>
                  <Text style={[T.body(fs), { marginTop: 6, textAlign: 'center' }]}>
                    Ref {filedClaim?.ref}. {data.adjuster.name}, an adjuster, will reach out shortly.
                  </Text>
                </Card>
              ) : (
                <Card style={{ backgroundColor: C.marigoldSoft, borderColor: C.marigoldDeep, borderWidth: 1.5, alignItems: 'center', padding: 24 }}>
                  <MaterialCommunityIcons name="cellphone" size={fs(52)} color={C.marigoldDeep} />
                  <Text style={[T.h1(fs), { marginTop: 10, textAlign: 'center', color: C.marigoldDeep }]}>
                    Saved on this phone
                  </Text>
                  <Text style={[T.body(fs), { marginTop: 6, textAlign: 'center' }]}>
                    Ref {filedClaim?.ref || '—'}. It will send itself the moment there's signal. You
                    can close the app — nothing is lost.
                  </Text>
                </Card>
              )}

              <Card>
                <Text style={{ fontSize: fs(13), fontWeight: '800', color: C.inkFaint, letterSpacing: 0.8, marginBottom: 8 }}>
                  WHAT HAPPENS NEXT
                </Text>
                <NextStep n={1} text="An adjuster — usually Dana — reads your report and calls or messages you." />
                <NextStep n={2} text="You agree on the repair. Nothing happens to your car or house without you." />
                <NextStep n={3} text="We pay the shop directly. You pay only your deductible." last />
              </Card>

              <View style={{ gap: 10, marginTop: 6 }}>
                <Btn
                  label="See my claim"
                  kind="primary"
                  size="lg"
                  full
                  onPress={() => {
                    if (filedId) router.replace(`/claim/${filedId}`);
                  }}
                />
                <Btn
                  label="Show my insurance card"
                  kind="secondary"
                  size="lg"
                  full
                  nativeID="film-show-card"
                  onPress={() => router.push('/card')}
                />
                <Btn label="Done" kind="ghost" size="md" onPress={() => router.back()} />
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* bottom bar */}
        {step !== 'done' && step !== 'review' ? (
          <View
            style={{
              flexDirection: 'row',
              gap: 10,
              padding: 14,
              paddingBottom: Platform.OS === 'web' ? 14 : 24,
              backgroundColor: C.card,
              borderTopWidth: 1.5,
              borderTopColor: C.line,
            }}
          >
            <View style={{ flex: 1 }}>
              <Btn label="Back" kind="ghost" size="lg" full onPress={goBack} />
            </View>
            <View style={{ flex: 2 }}>
              <Btn
                label={step === 'details' ? 'Review' : 'Next'}
                kind="primary"
                size="lg"
                full
                nativeID="film-next"
                disabled={
                  (step === 'what' && !cat) ||
                  (step === 'where' && !where) ||
                  (step === 'safe' && safety === 'unknown')
                }
                onPress={goNext}
              />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  const { fs } = useStore();
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 7 }}>
      <Text style={{ width: 120, fontSize: fs(14), color: C.inkFaint, fontWeight: '700' }}>{label}</Text>
      <Text style={{ flex: 1, fontSize: fs(15.5), color: C.ink, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

function NextStep({ n, text, last }: { n: number; text: string; last?: boolean }) {
  const { fs } = useStore();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: last ? 0 : 10 }}>
      <View
        style={{
          width: fs(24),
          height: fs(24),
          borderRadius: 12,
          backgroundColor: C.pine,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: C.cream, fontSize: fs(13), fontWeight: '800' }}>{n}</Text>
      </View>
      <Text style={[T.body(fs), { flex: 1 }]}>{text}</Text>
    </View>
  );
}