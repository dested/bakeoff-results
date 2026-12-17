import type { HostRef, ScrollRef } from '@/film/targets';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CrimeIcon } from '@/art/CrimeIcon';
import { EvidencePhoto } from '@/art/EvidencePhoto';
import { Face } from '@/art/Face';
import { Icon } from '@/art/Icons';
import { Judge, type JudgePose } from '@/art/Judge';
import { initSfx, sfx } from '@/audio/sfx';
import { CRIMES, CUSTOM_CRIME } from '@/data/crimes';
import { pettyCheck } from '@/data/filter';
import { JUDGE } from '@/data/lines';
import { DEFENDABLE, PEOPLE } from '@/data/people';
import { registerTarget } from '@/film/targets';
import { fill, nameOf } from '@/engine/text';
import type { Crime, Evidence, PersonId, PhotoName, Stroke } from '@/engine/types';
import { canFile, fileCase } from '@/engine/world';
import { getWorld, IS_FILM, mutate, useWorld } from '@/store/store';
import { DrawPad, INKS } from '@/ui/Evidence';
import { haptic } from '@/ui/feedback';
import { JudgeSays } from '@/ui/JudgeSays';
import { shrinkPhoto } from '@/ui/photo';
import { Btn, Card, ND, PopIn, Press, Rise, SlamStamp, Txt } from '@/ui/kit';
import { BORDER, C } from '@/ui/theme';
import { IconBtn } from '@/ui/IconBtn';

type Step = 'who' | 'what' | 'evidence' | 'filed';
type EvTab = 'line' | 'draw' | 'photo';

const LOCKER: PhotoName[] = ['empty-fries', 'phone-1pct', 'shower-phone', 'thermostat-cold', 'last-slice-gone', 'tv-spoiler'];

export default function FileScreen() {
  const w = useWorld();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const W = Math.min(winW, 520);
  const [drawing, setDrawing] = useState(false);
  const PAD_H = Math.round(Math.min(260, Math.max(180, winH * 0.29)));
  const firstRun = !w.filedFirst;
  const [intro, setIntro] = useState(firstRun);
  const [step, setStep] = useState<Step>('who');
  const [def, setDef] = useState<PersonId | null>(null);
  const [crime, setCrime] = useState<Crime | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const [tab, setTab] = useState<EvTab>('line');
  const [line, setLine] = useState('');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [ink, setInk] = useState<string>(C.ink);
  const [photo, setPhoto] = useState<{ uri?: string; locker?: PhotoName } | null>(null);
  const [judge, setJudge] = useState<{ text: string; pose: JudgePose }>({ text: pickWelcome(), pose: 'idle' });
  const [caseId, setCaseId] = useState<string | null>(null);
  const slide = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (intro) {
      initSfx().then(() => sfx('jingle'));
      const t = setTimeout(() => setIntro(false), IS_FILM ? 2300 : 2200);
      return () => clearTimeout(t);
    }
  }, [intro]);

  const go = (s: Step) => {
    sfx('whoosh', { volume: 0.6 });
    slide.setValue(0);
    setStep(s);
    Animated.spring(slide, { toValue: 1, useNativeDriver: ND, speed: 16, bounciness: 6 }).start();
  };

  const chooseDef = (p: PersonId) => {
    if (p === 'biscuit') {
      sfx('error');
      haptic('error');
      setJudge({ text: fill(JUDGE.refusedBiscuit[Math.floor(Math.random() * JUDGE.refusedBiscuit.length)] ?? 'The court does not prosecute good boys.', {}), pose: 'stern' });
      return;
    }
    // one case at a time, and mandatory mercy after a rough week: say so now, not after the evidence
    const ok = canFile(getWorld(), 'you', p, [], Date.now());
    if (!ok.ok) {
      sfx('error');
      haptic('error');
      setJudge({ text: ok.message, pose: 'stern' });
      return;
    }
    haptic('select');
    setDef(p);
    setTimeout(() => {
      setJudge({ text: fill(pickOne(JUDGE.pickCrime), { def: p }), pose: 'smug' });
      go('what');
    }, 280);
  };

  const chooseCrime = (c: Crime, customText?: string) => {
    if (customText != null) {
      const r = pettyCheck(customText);
      if (!r.ok) {
        sfx('error');
        haptic('error');
        setJudge({ text: fill(pickOne(JUDGE.refusedNotPetty), { def: def ?? 'you' }), pose: 'stern' });
        return;
      }
    }
    setCrime(c);
    setCustom(customText ?? null);
    setLine('');
    setTimeout(() => {
      setJudge({ text: fill(pickOne(JUDGE.pickEvidence), { def: def ?? 'you', thing: c.thing }), pose: 'idle' });
      go('evidence');
    }, 200);
  };

  const evidence: Evidence | null = useMemo(() => {
    const text = line.trim();
    if (tab === 'line') return text.length >= 3 ? { kind: 'line', text } : null;
    if (tab === 'draw') return strokes.length ? { kind: 'drawing', strokes, w: W - 40, h: PAD_H, text: text || undefined } : null;
    if (tab === 'photo' && photo?.uri) return { kind: 'photo', uri: photo.uri, text: text || undefined };
    if (tab === 'photo' && photo?.locker) return { kind: 'locker', photo: photo.locker, text: text || undefined };
    return null;
  }, [tab, line, strokes, photo, W, PAD_H]);

  const submit = () => {
    if (!def || !crime || !evidence) return;
    const texts = [line, custom ?? ''].filter(Boolean);
    const ok = canFile(getWorld(), 'you', def, texts, Date.now());
    if (!ok.ok) {
      sfx('error');
      haptic('error');
      setJudge({ text: ok.message, pose: 'stern' });
      return;
    }
    let id = '';
    mutate((wd) => {
      const c = fileCase(wd, { plaintiff: 'you', defendant: def, crimeId: crime.id, customCharge: custom ?? undefined, evidence }, Date.now());
      id = c.id;
    });
    setCaseId(id);
    setJudge({ text: fill(pickOne(JUDGE.filed), { def }), pose: 'pleased' });
    go('filed');
    setTimeout(() => {
      sfx('gavel');
      haptic('heavy');
    }, 520);
    setTimeout(() => router.replace(`/case/${id}`), IS_FILM ? 1450 : 1500);
  };

  const pickPhoto = async (camera: boolean) => {
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
      }
      const res = camera
        ? await ImagePicker.launchCameraAsync({ quality: 0.5, allowsEditing: true, aspect: [4, 3] })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.5, mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3] });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setPhoto({ uri: await shrinkPhoto(res.assets[0].uri) });
        sfx('stamp', { volume: 0.5 });
      }
    } catch {
      setJudge({ text: 'The camera has pleaded the fifth. Use the evidence locker.', pose: 'sleepy' });
    }
  };

  const tx = slide.interpolate({ inputRange: [0, 1], outputRange: [W * 0.6, 0] });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      {/* top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, height: 48 }}>
        {step === 'who' ? (
          firstRun ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Txt v="display" size={22}>
                ROO COURT
              </Txt>
            </View>
          ) : (
            <IconBtn name="close" onPress={() => router.back()} />
          )
        ) : step !== 'filed' ? (
          <IconBtn
            name="back"
            filmId="file-back"
            onPress={() => {
              const to = step === 'evidence' ? 'what' : 'who';
              // the judge keeps up with you going backwards too
              setJudge(to === 'what' && def ? { text: fill(pickOne(JUDGE.pickCrime), { def }), pose: 'smug' } : { text: pickWelcome(), pose: 'idle' });
              go(to);
            }}
          />
        ) : (
          <View />
        )}
        <View style={{ flex: 1 }} />
        <StepDots step={step} />
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 }}>
        <JudgeSays text={judge.text} pose={judge.pose} size={72} />
      </View>

      <Animated.View style={{ flex: 1, transform: [{ translateX: tx }], opacity: slide.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }) }}>
        {step === 'who' && <WhoStep onPick={chooseDef} selected={def} W={W} />}
        {step === 'what' && def && <WhatStep def={def} onPick={chooseCrime} />}
        {step === 'evidence' && def && crime && (
          <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!drawing} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 150 }}>
            <CaseFileSummary def={def} crime={crime} custom={custom} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 12 }}>
              <TabBtn label="One sentence" icon="quote" on={tab === 'line'} onPress={() => setTab('line')} filmId="ev-tab-line" />
              <TabBtn label="Draw it" icon="pencil" on={tab === 'draw'} onPress={() => setTab('draw')} filmId="ev-tab-draw" />
              <TabBtn label="Photo" icon="camera" on={tab === 'photo'} onPress={() => setTab('photo')} filmId="ev-tab-photo" />
            </View>
            {tab === 'draw' && (
              <View>
                <DrawPad width={W - 40} height={PAD_H} color={ink} strokes={strokes} onChange={setStrokes} filmId="drawpad" onDrawing={setDrawing} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
                  {INKS.map((k) => (
                    <Pressable
                      key={k}
                      onPress={() => {
                        setInk(k);
                        sfx('tap2');
                        haptic('select');
                      }}
                      style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: k, borderWidth: ink === k ? 4 : 2, borderColor: ink === k ? C.mustard : C.ink }}
                    />
                  ))}
                  <View style={{ flex: 1 }} />
                  <IconBtn name="undo" onPress={() => setStrokes((s) => s.slice(0, -1))} />
                  <IconBtn name="trash" onPress={() => setStrokes([])} />
                </View>
              </View>
            )}
            {tab === 'photo' && <PhotoPicker photo={photo} setPhoto={setPhoto} pickPhoto={pickPhoto} W={W} />}
            <EvidenceLine
              value={line}
              onChange={setLine}
              crime={crime}
              optional={tab !== 'line'}
              big={tab === 'line'}
            />
          </ScrollView>
        )}
        {step === 'filed' && def && crime && (
          <View style={{ paddingHorizontal: 16, alignItems: 'stretch' }}>
            <CaseFileSummary def={def} crime={crime} custom={custom} big />
            <View style={{ position: 'absolute', left: 0, right: 0, top: 40, alignItems: 'center' }}>
              <SlamStamp text="Filed" size={64} rotate={-12} delay={350} sub={caseId ? 'jury assembling' : undefined} />
            </View>
          </View>
        )}
      </Animated.View>

      {step === 'evidence' && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: insets.bottom + 16, paddingTop: 12, backgroundColor: C.paper, borderTopWidth: 2, borderColor: C.paper3 }}>
          <Btn
            label="File it"
            sub={evidence ? `${nameOf(def ?? 'you')} will be summoned immediately` : 'evidence required (any kind)'}
            size="xl"
            color={C.red}
            textColor={C.white}
            full
            disabled={!evidence}
            onDisabledPress={() => setJudge({ text: ['Evidence first. Draw it, write it, or photograph it.', 'The court cannot convict on vibes alone. Evidence, please.', 'No evidence, no trial. Even a stick figure will do.'][Math.floor(Math.random() * 3)], pose: 'stern' })}
            onPress={submit}
            filmId="file-submit"
            sound="stamp"
            hapticKind="medium"
          />
        </View>
      )}

      {intro ? <Intro onSkip={() => setIntro(false)} /> : <FilmMark id="file-ready" />}
    </KeyboardAvoidingView>
  );
}

function pickOne(a: string[]): string {
  return a[Math.floor(Math.random() * a.length)] ?? '';
}
function pickWelcome(): string {
  if (IS_FILM) return JUDGE.welcome[0] ?? 'Court is in session. Who wronged you?';
  return pickOne(JUDGE.welcome) || 'Court is in session. Who wronged you?';
}

function StepDots({ step }: { step: Step }) {
  const idx = step === 'who' ? 0 : step === 'what' ? 1 : 2;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: i === idx ? 26 : 10, height: 10, borderRadius: 5, backgroundColor: i <= idx ? C.ink : C.paper3, borderWidth: 2, borderColor: C.ink }} />
      ))}
    </View>
  );
}


function TabBtn({ label, icon, on, onPress, filmId }: { label: string; icon: React.ComponentProps<typeof Icon>['name']; on: boolean; onPress: () => void; filmId?: string }) {
  return (
    <Press
      onPress={onPress}
      filmId={filmId}
      style={{ flex: 1 }}
      radius={14}
      shadow={on ? 0 : 3}
      color={on ? C.ink : C.card}
      sound="tap2"
      hapticKind="select"
      faceStyle={{ paddingVertical: 10, alignItems: 'center', gap: 4, transform: on ? [{ translateX: 3 }, { translateY: 3 }] : [] }}>
      <Icon name={icon} size={20} color={on ? C.mustard : C.ink} strokeWidth={2.4} />
      <Txt v="black" size={12} color={on ? C.paper : C.ink}>
        {label}
      </Txt>
    </Press>
  );
}

// ---------------------------------------------------------------------------------------------

function WhoStep({ onPick, selected, W }: { onPick: (p: PersonId) => void; selected: PersonId | null; W: number }) {
  const people: PersonId[] = [...DEFENDABLE, 'biscuit'];
  const cell = (W - 32 - 16) / 3;
  const w = getWorld();
  const now = Date.now();
  const badge = (p: PersonId): { text: string; color: string } | null => {
    if (p === 'biscuit') return null;
    const r = canFile(w, 'you', p, [], now);
    if (r.ok) return null;
    if (r.code === 'double') return { text: 'on trial', color: C.mustard };
    if (r.code === 'cooling') return { text: 'resting', color: C.green };
    return null;
  };
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {people.map((p, i) => (
          <Rise key={p} delay={60 + i * 45}>
            <Press
              onPress={() => onPick(p)}
              filmId={`who-${p}`}
              radius={18}
              shadow={4}
              color={selected === p ? C.mustard : p === 'biscuit' ? C.paper2 : C.card}
              sound="tap2"
              hapticKind={null}
              style={{ width: cell }}
              faceStyle={{ alignItems: 'center', paddingTop: 10, paddingBottom: 10, paddingHorizontal: 4 }}>
              <Face id={p} size={cell * 0.62} mood={selected === p ? 'shocked' : 'neutral'} bg={PEOPLE[p].color + '33'} />
              {badge(p) ? (
                <View style={{ position: 'absolute', top: 6, right: 6, backgroundColor: badge(p)!.color, borderWidth: 2, borderColor: C.ink, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1, transform: [{ rotate: '6deg' }] }}>
                  <Txt v="black" size={9.5} upper color={badge(p)!.color === C.green ? C.white : C.ink}>
                    {badge(p)!.text}
                  </Txt>
                </View>
              ) : null}
              <Txt v="black" size={16} style={{ marginTop: 6 }}>
                {PEOPLE[p].name}
              </Txt>
              <Txt v="ui" size={W < 400 ? 10.5 : 11.5} color={C.ink2} center numberOfLines={1}>
                {PEOPLE[p].tag}
              </Txt>
            </Press>
          </Rise>
        ))}
      </View>
      <Txt v="ui" size={12} color={C.ink3} center style={{ marginTop: 18 }}>
        Your friends are the jury. No sign-up. No lawyers. No mercy (some mercy).
      </Txt>
    </ScrollView>
  );
}

function WhatStep({ def, onPick }: { def: PersonId; onPick: (c: Crime, custom?: string) => void }) {
  const sig = PEOPLE[def].signature;
  const known = CRIMES.filter((c) => sig.includes(c.category));
  const rest = CRIMES.filter((c) => !sig.includes(c.category));
  const [customOpen, setCustomOpen] = useState(false);
  const [text, setText] = useState('');
  const list = [...known, ...rest];
  const listRef = useRef<ScrollRef>(null);
  return (
    <ScrollView ref={listRef} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Face id={def} size={34} mood="smug" />
        <Txt v="black" size={13} color={C.ink2} upper spacing={1}>
          {PEOPLE[def].name} is known for
        </Txt>
      </View>
      <View style={{ gap: 8 }}>
        {list.map((c, i) => (
          <View key={c.id}>
            {i === known.length && known.length > 0 ? (
              <Txt v="black" size={13} color={C.ink2} upper spacing={1} style={{ marginTop: 14, marginBottom: 6 }}>
                Other offences
              </Txt>
            ) : null}
            <Rise delay={Math.min(i, 8) * 35}>
              <Press onPress={() => onPick(c)} filmId={`crime-${c.id}`} radius={16} shadow={3} sound="tap2" hapticKind="select" faceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 }}>
                <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: C.paper2, alignItems: 'center', justifyContent: 'center' }}>
                  <CrimeIcon name={c.icon} size={40} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt v="black" size={15.5} lh={19}>
                    {c.title}
                  </Txt>
                  <Txt v="ui" size={13} color={C.ink2}>
                    {c.plain}
                  </Txt>
                </View>
              </Press>
            </Rise>
          </View>
        ))}
        <Press
          onPress={() => {
            setCustomOpen(true);
            // bring the new field into view
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
          }}
          radius={16}
          shadow={3}
          color={C.paper2} faceStyle={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="plus" size={22} color={C.ink} />
          <Txt v="black" size={15}>
            Something else (it had better be petty)
          </Txt>
        </Press>
        {customOpen && (
          <Card pad={12}>
            <TextInput
              value={text}
              onChangeText={setText}
              autoFocus
              maxLength={70}
              placeholder="e.g. Clapped when the plane landed"
              placeholderTextColor={C.ink3}
              style={{ fontFamily: 'SpecialElite_400Regular', fontSize: 18, color: C.ink, paddingVertical: 6 }}
            />
            <Btn
              label="Charge them with that"
              size="md"
              color={C.ink}
              textColor={C.paper}
              full
              disabled={text.trim().length < 4}
              onPress={() => onPick({ ...CUSTOM_CRIME, title: text.trim() }, text.trim())}
              style={{ marginTop: 8 }}
            />
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

function CaseFileSummary({ def, crime, custom, big }: { def: PersonId; crime: Crime; custom: string | null; big?: boolean }) {
  return (
    <Card color="#F2D58F" pad={14} radius={14}>
      <View style={{ position: 'absolute', top: -2, right: 18, backgroundColor: '#E8C46C', borderWidth: 2, borderColor: C.ink, borderTopWidth: 0, paddingHorizontal: 10, paddingVertical: 2, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }}>
        <Txt v="type" size={12}>
          CASE FILE
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Face id="you" size={big ? 64 : 44} mood="smug" look={getWorld().youLook} />
        <Txt v="display" size={big ? 22 : 16}>
          v.
        </Txt>
        <Face id={def} size={big ? 64 : 44} mood="shocked" />
        <View style={{ flex: 1 }}>
          <Txt v="type" size={12} color={C.ink2}>
            DEFENDANT
          </Txt>
          <Txt v="black" size={big ? 22 : 18}>
            {PEOPLE[def].name}
          </Txt>
        </View>
      </View>
      <View style={{ height: 2, backgroundColor: C.ink, opacity: 0.15, marginVertical: 10 }} />
      <Txt v="type" size={12} color={C.ink2}>
        CHARGE
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <CrimeIcon name={crime.icon} size={28} />
        <Txt v="black" size={big ? 19 : 16} style={{ flex: 1 }}>
          {custom ?? crime.title}
        </Txt>
      </View>
      {big ? <View style={{ height: 140 }} /> : null}
    </Card>
  );
}

function EvidenceLine({ value, onChange, crime, optional, big }: { value: string; onChange: (s: string) => void; crime: Crime; optional: boolean; big: boolean }) {
  const ref = useRef<HostRef>(null);
  const [sugg, setSugg] = useState(0);
  useEffect(() => registerTarget('evidence-text', { ref, setText: onChange }), [onChange]);
  return (
    <View style={{ marginTop: 14 }}>
      <Txt v="black" size={12} color={C.ink2} upper spacing={1.2} style={{ marginBottom: 6 }}>
        {optional ? 'Add one damning sentence (optional)' : 'One damning sentence'}
      </Txt>
      <View ref={ref}>
        <Card pad={0} radius={14} shadow={3}>
          <TextInput
            value={value}
            onChangeText={onChange}
            multiline
            maxLength={120}
            placeholder={crime.evidencePrompt}
            placeholderTextColor={C.ink3}
            style={{ fontFamily: 'SpecialElite_400Regular', fontSize: big ? 21 : 17, lineHeight: big ? 28 : 23, color: C.ink, padding: 14, minHeight: big ? 120 : 64, textAlignVertical: 'top' }}
          />
        </Card>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
        <Pressable
          onPress={() => {
            const l = crime.evidenceLines[sugg % crime.evidenceLines.length];
            setSugg(sugg + 1);
            if (l) onChange(l);
            sfx('tap2');
            haptic('select');
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 99, borderWidth: 2, borderColor: C.ink, backgroundColor: C.paper2 }}>
          <Icon name="sparkle" size={14} color={C.ink} />
          <Txt v="bold" size={13}>
            Suggest one
          </Txt>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Txt v="ui" size={12} color={C.ink3}>
          {value.length}/120
        </Txt>
      </View>
    </View>
  );
}

function PhotoPicker({
  photo,
  setPhoto,
  pickPhoto,
  W,
}: {
  photo: { uri?: string; locker?: PhotoName } | null;
  setPhoto: (p: { uri?: string; locker?: PhotoName } | null) => void;
  pickPhoto: (camera: boolean) => void;
  W: number;
}) {
  const web = Platform.OS === 'web';
  const thumb = (W - 32 - 16) / 3;
  return (
    <View>
      {photo?.uri ? (
        <PopIn>
          <View style={{ borderWidth: BORDER, borderColor: C.ink, borderRadius: 14, overflow: 'hidden', marginBottom: 10 }}>
            <AnimatedImage uri={photo.uri} width={W - 40} />
          </View>
        </PopIn>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {!web ? <Btn label="Take photo" icon={<Icon name="camera" size={18} />} size="md" color={C.mustard} onPress={() => pickPhoto(true)} style={{ flex: 1 }} full /> : null}
        <Btn label={web ? 'Upload a photo' : 'Library'} icon={<Icon name="photo" size={18} />} size="md" color={web ? C.mustard : C.card} onPress={() => pickPhoto(false)} style={{ flex: 1 }} full />
      </View>
      <Txt v="black" size={12} color={C.ink2} upper spacing={1.2} style={{ marginTop: 16, marginBottom: 4 }}>
        The evidence locker
      </Txt>
      <Txt v="ui" size={12.5} color={C.ink3} style={{ marginBottom: 8 }}>
        {web ? 'No camera in a browser. The court keeps a locker of crime scenes for exactly this.' : 'Crime scenes the court keeps on file. Help yourself.'}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {LOCKER.map((p) => (
          <Pressable
            key={p}
            onPress={() => {
              setPhoto({ locker: p });
              sfx('tap2');
              haptic('select');
            }}
            style={{ borderWidth: 3, borderColor: photo?.locker === p ? C.red : C.ink, borderRadius: 10, overflow: 'hidden', transform: [{ scale: photo?.locker === p ? 1.04 : 1 }, { rotate: photo?.locker === p ? '-2deg' : '0deg' }] }}>
            <EvidencePhoto name={p} width={thumb - 6} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function AnimatedImage({ uri, width }: { uri: string; width: number }) {
  const { Image } = require('react-native') as typeof import('react-native');
  return <Image source={{ uri }} style={{ width, height: width * 0.75 }} resizeMode="cover" />;
}

// ---------------------------------------------------------------------------------------------

function FilmMark({ id }: { id: string }) {
  const ref = useRef<HostRef>(null);
  useEffect(() => registerTarget(id, { ref }), [id]);
  return <View ref={ref} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1 }} />;
}

function Intro({ onSkip }: { onSkip: () => void }) {
  const a = useRef(new Animated.Value(0)).current;
  const g = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, useNativeDriver: ND, speed: 10, bounciness: 14 }).start();
    const t = setTimeout(() => {
      Animated.sequence([
        Animated.timing(g, { toValue: 1, duration: 140, easing: Easing.in(Easing.cubic), useNativeDriver: ND }),
        Animated.spring(g, { toValue: 0, useNativeDriver: ND, speed: 20, bounciness: 8 }),
      ]).start();
      haptic('thud');
    }, 1250);
    return () => clearTimeout(t);
  }, [a, g]);
  return (
    <Pressable onPress={onSkip} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.mustard, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: a }, { translateY: g.interpolate({ inputRange: [0, 1], outputRange: [0, 8] }) }] }}>
        <Judge size={190} pose="stern" />
        <Txt v="display" size={52} style={{ marginTop: 10 }} spacing={1}>
          ROO COURT
        </Txt>
        <View style={{ backgroundColor: C.ink, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, marginTop: 6, transform: [{ rotate: '-2deg' }] }}>
          <Txt v="black" size={15} color={C.mustard} upper spacing={2}>
            The lowest court in the land
          </Txt>
        </View>
      </Animated.View>
    </Pressable>
  );
}
