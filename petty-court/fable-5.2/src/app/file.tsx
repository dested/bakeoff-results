// Filing a case. Three questions, one gavel. This is the first joke.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeOut, SlideInDown, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { C, F, OUTLINE } from '@/theme';
import { FRIENDS, FRIEND_BY_ID } from '@/content/cast';
import { CAT_DIVISION, CAT_LABEL, CRIMES } from '@/content/crimes';
import { JUDGE } from '@/content/court';
import type { CrimeCat, CrimePreset, PersonId } from '@/content/types';
import { CrimeSticker, Icon, Judge, YOU_LOOKS, type Mood } from '@/art';
import { Sheet } from '@/ui/Sheets';
import { Face } from '@/ui/Face';
import { Btn, Card, Header, Pill, Press, Screen, Stamp, T, useThump } from '@/ui/kit';
import { DrawPad, EvidenceView, getPhoto, type DrawPadHandle } from '@/ui/Evidence';
import { useW, type ScrollRef } from '@/ui/layout';
import { chargeFromPreset, chargeFromText, isUnkind, isUnkindName, type Charge } from '@/engine/filter';
import { addGuest, everyone, fileCase, isFriend, isYouWord, label, openCaseAgainst } from '@/engine/sim';
import { S, changed, useCourt } from '@/engine/store';
import type { Evidence } from '@/engine/types';
import { play } from '@/sound';
import { haptic } from '@/haptics';
import { registerTarget } from '@/film/targets';

// sworn statements that fit any crime at all, for when somebody types their own
const ANY_CRIME_LINES = [
  'They did it on purpose, in front of me, and then said "what?"',
  'There were witnesses. The witnesses agree it was uncalled for.',
  'They have done it before. They are probably doing it right now.',
  'I asked nicely. Twice. The second time with eyebrows.',
  'When confronted, they said "it\'s not that deep". It is exactly that deep.',
  'I have replayed it in my head many times. It gets worse every time.',
];
const CATS: CrimeCat[] = ['food', 'late', 'borrowed', 'texting', 'spoilers', 'home', 'vibes', 'promises'];
const CAT_COLOR: Record<CrimeCat, string> = { food: C.yellow, late: C.blue, borrowed: C.green, texting: C.violet, spoilers: C.pink, home: C.orange, vibes: C.red, promises: '#B9A7E8' };

function StepDots({ step }: { step: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: i === step ? 26 : 12, height: 12, borderRadius: 6, borderWidth: 2.5, borderColor: C.ink, backgroundColor: i < step ? C.green : i === step ? C.yellow : C.card }} />
      ))}
    </View>
  );
}

function Suspect({ id, size, picked, dim, busy, onPress }: { id: PersonId; size: number; picked: boolean; dim: boolean; busy: boolean; onPress: () => void }) {
  const f = { name: label(id), epithet: isFriend(id) ? FRIEND_BY_ID[id].epithet : id === 'you' ? 'Owns this phone' : 'Real. Allegedly.' };
  const mood: Mood = picked ? 'shocked' : busy ? 'guilty' : dim ? 'sus' : 'neutral';
  return (
    <Press onPress={onPress} filmId={`suspect-${id}`} sound="pop" hap="select" style={{ width: size, opacity: dim ? 0.55 : 1 }}>
      <View style={{ alignItems: 'center' }}>
        <View>
          <Face id={id} size={size - 10} mood={mood} />
          {picked ? (
            <Animated.View entering={ZoomIn.springify().mass(1).stiffness(100).damping(10)} style={{ position: 'absolute', left: -8, right: -8, top: (size - 10) * 0.32, alignItems: 'center' }}>
              <View style={{ backgroundColor: C.card, borderRadius: 9 }}>
                <Stamp text="ACCUSED" size={15} rotate={-10} />
              </View>
            </Animated.View>
          ) : busy ? (
            <View style={{ position: 'absolute', left: -6, right: -6, bottom: -4, alignItems: 'center' }}>
              <Pill text="already in the dock" color={C.ink} textColor={C.yellow} style={{ alignSelf: 'center' }} />
            </View>
          ) : null}
        </View>
        <T v="black" size={f.name.length > 9 ? 13 : 16.5} style={{ marginTop: 3 }} numberOfLines={1}>
          {f.name}
        </T>
        <T v="small" size={11} color={C.muted} center numberOfLines={1}>
          {f.epithet}
        </T>
      </View>
    </Press>
  );
}

export default function FileScreen() {
  useCourt();
  const W = useW();
  const first = !S.firstFiled;
  // "Sue them" on a rap sheet arrives with the suspect already picked
  const { who: preset0 } = useLocalSearchParams<{ who?: string }>();
  const start = preset0 && everyone().includes(preset0 as PersonId) && preset0 !== 'you' && !openCaseAgainst(preset0 as PersonId, 'you') ? (preset0 as PersonId) : null;
  const [step, setStep] = useState(start ? 1 : 0);
  const [who, setWho] = useState<PersonId | null>(start);
  const [filer, setFiler] = useState<PersonId>('you');
  const [adding, setAdding] = useState(false);
  // the line-up: the eight invented friends, any real people at the table, and (if a guest is filing) the phone's owner
  const suspects: PersonId[] = [...FRIENDS.map((f) => f.id as PersonId), ...S.guests.map((g) => g.id as PersonId), ...(filer !== 'you' ? ['you' as PersonId] : [])].filter((p) => p !== filer);
  const [cat, setCat] = useState<CrimeCat>('food');
  const [preset, setPreset] = useState<CrimePreset | null>(null);
  const [typed, setTyped] = useState('');
  const [mode, setMode] = useState<'sentence' | 'draw' | 'photo'>('sentence');
  const [line, setLine] = useState<string | null>(null);
  const [ownLine, setOwnLine] = useState('');
  const [ownH, setOwnH] = useState(48);
  const [strokeCount, setStrokeCount] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [sketch, setSketch] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [filing, setFiling] = useState(false);
  const pad = useRef<DrawPadHandle>(null);
  const evScroll = useRef<ScrollRef>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const typedClean = typed.trim();
  const unkind = typedClean.length > 0 && isUnkind(typedClean);
  const charge: Charge | null = useMemo(() => {
    if (preset) return chargeFromPreset(preset);
    if (typedClean.length >= 3 && !unkind) return chargeFromText(typedClean);
    return null;
  }, [preset, typedClean, unkind]);
  const chipText = preset ? preset.chip : typedClean;
  const suggestions = useMemo(() => {
    if (preset) return preset.damning;
    if (charge?.crimeId) return CRIMES.find((c) => c.id === charge.crimeId)?.damning ?? [];
    let h = 0;
    for (let i = 0; i < typedClean.length; i++) h = (h * 31 + typedClean.charCodeAt(i)) >>> 0;
    return [0, 1, 2].map((i) => ANY_CRIME_LINES[(h + i * 2) % ANY_CRIME_LINES.length]);
  }, [preset, charge, typedClean]);

  const ownLineClean = ownLine.trim();
  const ownUnkind = ownLineClean.length > 0 && isUnkind(ownLineClean);
  const evidence: Evidence = useMemo(() => {
    if (mode === 'sentence') {
      if (ownLineClean && !ownUnkind) return { kind: 'sentence', text: ownLineClean };
      if (line) return { kind: 'sentence', text: line };
    } else if (mode === 'draw') {
      if (strokeCount > 0) return { kind: 'drawing', strokes: [] };
    } else if (mode === 'photo') {
      if (photo) return { kind: 'photo', uri: photo };
      if (sketch && charge) return { kind: 'sketch', cat: charge.cat };
    }
    return { kind: 'none' };
  }, [mode, ownLineClean, ownUnkind, line, strokeCount, photo, sketch, charge]);

  const refuse = (msg: string) => {
    setRefusal(msg);
    play('nope');
    haptic('error');
    shake.value = withSequence(withTiming(-9, { duration: 50 }), withTiming(9, { duration: 70 }), withTiming(-6, { duration: 60 }), withTiming(0, { duration: 60 }));
  };

  const pickWho = (id: PersonId) => {
    if (filing) return;
    if (openCaseAgainst(id, filer)) {
      refuse(JUDGE.tooSoon[Math.floor(Math.random() * JUDGE.tooSoon.length)]);
      return;
    }
    setRefusal(null);
    setWho(id);
    setTimeout(() => {
      play('whoosh', { volume: 0.5 });
      setStep(1);
    }, 520);
  };
  const pickPreset = (p: CrimePreset) => {
    setTyped('');
    setPreset(p);
    setLine(null);
    setRefusal(null);
    play('stamp', { volume: 0.7 });
    haptic('thud');
  };
  useEffect(() => {
    if (unkind) refuse(JUDGE.unkind[Math.floor(Math.random() * JUDGE.unkind.length)]);
    else if (refusal && step === 1) setRefusal(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unkind]);

  const doFile = () => {
    if (!who || !charge || filing) return;
    if (isUnkindName(S.you.name)) S.you.name = '';
    let ev = evidence;
    if (ev.kind === 'drawing') ev = { kind: 'drawing', strokes: pad.current?.getStrokes() ?? [] };
    setFiling(true);
    play('gavel');
    haptic('slam');
    const c = fileCase({ ...charge, plaintiff: filer, defendant: who, chip: chipText, evidence: ev });
    setTimeout(() => play('whoosh', { volume: 0.6 }), 1050);
    setTimeout(() => router.replace(`/case/${c.id}`), 1250);
  };

  // the film's finger draws through these
  useEffect(
    () =>
      registerTarget('film-pad', {
        press: () => {},
      }),
    [],
  );
  (globalThis as any).__tcPad = pad;

  const tile = Math.floor((W - 32 - 2 * OUTLINE - 8 - 2 * 8 - 2) / 3);
  const back = () => {
    if (filing) return;
    if (step > 0) {
      play('unpop');
      setStep(step - 1);
      setRefusal(null);
    } else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen>
      <Header onBack={back} backIcon={step === 0 ? 'close' : 'back'} kicker={`New case · step ${step + 1} of 3`} title={step === 0 ? 'Who did it?' : step === 1 ? 'What did they do?' : 'Exhibit A'} right={<StepDots step={step} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {step === 0 ? (
          <Animated.View key="s0" entering={FadeIn.duration(220)} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 4, marginBottom: 14 }}>
                <Judge size={92} pose={refusal ? 'stern' : 'idle'} />
                <Animated.View style={[{ flex: 1 }, shakeStyle]}>
                  <Card style={{ padding: 12 }} radius={18}>
                    <T v="bold" size={15}>
                      {refusal ?? (first ? 'Court is open. Somebody wronged you. Point at them.' : 'Back again. Good. Who is it this time?')}
                    </T>
                  </Card>
                </Animated.View>
              </View>
              {/* the line-up wall */}
              <View style={{ backgroundColor: C.paper2, borderRadius: 22, borderWidth: OUTLINE, borderColor: C.ink, paddingVertical: 14, paddingHorizontal: 4, overflow: 'hidden' }}>
                {[0.2, 0.4, 0.6, 0.8].map((p) => (
                  <View key={p} style={{ position: 'absolute', left: 0, right: 0, top: `${p * 100}%`, height: 2, backgroundColor: 'rgba(27,21,48,0.08)' }} />
                ))}
                <T v="label" color={C.muted} center style={{ marginBottom: 10 }}>
                  The usual suspects
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 12, columnGap: 8 }}>
                  {suspects.map((id, i) => (
                    <Animated.View key={id} entering={FadeInDown.delay(60 + Math.min(i, 9) * 45).springify().mass(1).stiffness(100).damping(13)}>
                      <Suspect id={id} size={tile} picked={who === id} dim={who !== null && who !== id} busy={!!openCaseAgainst(id, filer)} onPress={() => pickWho(id)} />
                    </Animated.View>
                  ))}
                  {S.guests.length < 9 ? (
                    <Animated.View entering={FadeInDown.delay(60 + 9 * 45).springify().mass(1).stiffness(100).damping(13)}>
                      <Press onPress={() => setAdding(true)} filmId="add-guest" sound="pop" hap="select" style={{ width: tile, opacity: who ? 0.55 : 1 }}>
                        <View style={{ alignItems: 'center' }}>
                          <View style={{ width: tile - 10, height: tile - 10, alignItems: 'center', justifyContent: 'center' }}>
                            <View style={{ width: (tile - 10) * 0.86, height: (tile - 10) * 0.86, borderRadius: tile, borderWidth: OUTLINE, borderColor: C.ink, borderStyle: 'dashed', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
                              <Icon name="plus" size={(tile - 10) * 0.36} color={C.ink} />
                            </View>
                          </View>
                          <T v="black" size={15} style={{ marginTop: 3 }}>
                            A real person
                          </T>
                          <T v="small" size={11} color={C.muted} center numberOfLines={1}>
                            Somebody at the table
                          </T>
                        </View>
                      </Press>
                    </Animated.View>
                  ) : null}
                </View>
              </View>
              {S.guests.length > 0 ? (
                <View style={{ marginTop: 14 }}>
                  <T v="label" color={C.muted} style={{ marginBottom: 6 }}>
                    Who is filing? (pass the phone)
                  </T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {(['you', ...S.guests.map((g) => g.id)] as PersonId[]).map((id) => (
                      <Press key={id} sound="pop" hap="select" filmId={`filer-${id}`} onPress={() => { setFiler(id); setWho(null); setRefusal(null); }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 12, padding: 3, borderRadius: 999, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: filer === id ? C.yellow : C.card }}>
                          <Face id={id} size={30} />
                          <T v="black" size={13.5}>
                            {label(id)}
                          </T>
                        </View>
                      </Press>
                    ))}
                  </View>
                </View>
              ) : null}
              <Press onPress={() => router.push('/rules')} sound="pop" style={{ marginTop: 16, alignSelf: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="shield" size={16} color={C.muted} />
                  <T v="small" color={C.muted}>
                    Petty crimes only. The court tries deeds, not people.
                  </T>
                </View>
              </Press>
            </ScrollView>
          </Animated.View>
        ) : null}

        {step === 1 && who ? (
          <Animated.View key="s1" entering={FadeInRight.duration(240)} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 220 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <Face id={who} size={48} mood="guilty" />
                <T v="bold" style={{ flex: 1 }}>
                  {isYouWord(who) ? "The phone's owner stands" : `${label(who)} stands`} accused. Of what, exactly?
                </T>
              </View>
              <View style={{ backgroundColor: C.card, borderRadius: 16, borderWidth: OUTLINE, borderColor: unkind ? C.red : C.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
                <Icon name="pencil" size={20} color={C.muted} />
                <TextInput
                  value={typed}
                  onChangeText={(t) => {
                    setTyped(t);
                    if (preset) setPreset(null);
                  }}
                  placeholder="In your own words: “ate my fries”"
                  placeholderTextColor={C.muted}
                  maxLength={60}
                  allowFontScaling={false}
                  style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink, paddingVertical: 13, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }}
                  returnKeyType="done"
                />
              </View>
              <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 14 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
                {CATS.map((k) => (
                  <Press key={k} onPress={() => setCat(k)} sound="pop" hap="select" filmId={`cat-${k}`}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: cat === k ? CAT_COLOR[k] : C.card }}>
                      <Icon name={k} size={18} color={C.ink} />
                      <T v="black" size={13}>
                        {CAT_LABEL[k]}
                      </T>
                    </View>
                  </Press>
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 14 }}>
                {CRIMES.filter((c) => c.cat === cat).map((c, i) => {
                  const on = preset?.id === c.id;
                  return (
                    <Animated.View key={c.id} entering={FadeInDown.delay(i * 40).duration(220)}>
                      <Press onPress={() => pickPreset(c)} sound={null} hap={null} filmId={`crime-${c.id}`}>
                        <View style={{ paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: on ? C.ink : C.card, boxShadow: on ? undefined : `0px 3px 0px ${C.ink}`, marginBottom: on ? 0 : 3, marginTop: on ? 3 : 0 }}>
                          <T v="black" size={15} color={on ? C.yellow : C.ink}>
                            {c.chip}
                          </T>
                        </View>
                      </Press>
                    </Animated.View>
                  );
                })}
              </View>
              {!charge && !unkind ? (
                <Animated.View key={cat} entering={FadeIn.duration(260)} style={{ alignItems: 'center', marginTop: 30 }}>
                  <View style={{ transform: [{ rotate: '-4deg' }] }}>
                    <CrimeSticker cat={cat} size={150} />
                  </View>
                  <T v="title" size={18} style={{ marginTop: 10 }}>
                    {CAT_DIVISION[cat]}
                  </T>
                  <T v="type" size={12.5} color={C.muted} center style={{ marginTop: 2, paddingHorizontal: 30 }}>
                    Pick a crime, or describe it in your own words. The court will find the right charge.
                  </T>
                </Animated.View>
              ) : null}
            </ScrollView>
            {/* the charge sheet */}
            {unkind || charge ? (
              <Animated.View key={unkind ? 'no' : charge?.charge} entering={SlideInDown.springify().mass(1).stiffness(100).damping(15)} style={[{ position: 'absolute', left: 12, right: 12, bottom: 8 }]}>
                <Animated.View style={shakeStyle}>
                  {unkind ? (
                    <Card color={C.card} style={{ padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                      <Judge size={76} pose="stern" />
                      <View style={{ flex: 1 }}>
                        <Pill text="Dismissed at the door" color={C.red} icon="shield" />
                        <T v="bold" size={15} style={{ marginTop: 6 }}>
                          {refusal ?? JUDGE.unkind[0]}
                        </T>
                        <T v="small" color={C.muted} style={{ marginTop: 4 }}>
                          Tell the court what they DID. “Ate my fries” is a crime. A person is not.
                        </T>
                      </View>
                    </Card>
                  ) : charge ? (
                    <Card color={C.yellow} style={{ padding: 14 }}>
                      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                        <View style={{ flex: 1 }}>
                          <T v="label" numberOfLines={1}>
                            {CAT_DIVISION[charge.cat].length > 16 ? CAT_DIVISION[charge.cat] : `The charge · ${CAT_DIVISION[charge.cat]}`}
                          </T>
                          <T v="display" size={charge.charge.length > 24 ? 21 : 26} style={{ marginTop: 2 }}>
                            {charge.charge}
                          </T>
                          <T v="type" size={12.5} style={{ marginTop: 4, opacity: 0.85 }}>
                            {charge.statute}
                          </T>
                        </View>
                        <CrimeSticker cat={charge.cat} size={78} />
                      </View>
                      <Btn label="THAT'S THE ONE" icon="gavel" color={C.ink} textColor={C.yellow} size="lg" wide style={{ marginTop: 12 }} filmId="charge-ok" sound="pop" onPress={() => { play('whoosh', { volume: 0.5 }); setStep(2); }} />
                    </Card>
                  ) : null}
                </Animated.View>
              </Animated.View>
            ) : null}
          </Animated.View>
        ) : null}

        {step === 2 && who && charge ? (
          <Animated.View key="s2" entering={FadeInRight.duration(240)} style={{ flex: 1 }}>
            <ScrollView ref={evScroll} scrollEnabled={mode !== 'draw'} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 190 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <T v="bold" color={C.muted} size={14} style={{ marginBottom: 10 }}>
                One piece of evidence against {isYouWord(who) ? "the phone's owner" : label(who)}. Make it count.
              </T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {([
                  ['sentence', 'quote', 'One damning sentence'],
                  ['draw', 'pencil', 'Draw it'],
                  ['photo', 'camera', 'Photo'],
                ] as const).map(([k, icon, lbl]) => (
                  <Press key={k} onPress={() => { setMode(k); if (k === 'draw') evScroll.current?.scrollTo({ y: 0, animated: false }); }} sound="pop" hap="select" filmId={`ev-${k}`} style={{ flex: 1 }}>
                    <View style={{ alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: mode === k ? C.yellow : C.card, boxShadow: mode === k ? undefined : `0px 3px 0px ${C.ink}`, marginTop: mode === k ? 3 : 0, marginBottom: mode === k ? 0 : 3, minHeight: 74, justifyContent: 'center' }}>
                      <Icon name={icon} size={24} color={C.ink} />
                      <T v="black" size={12} center>
                        {lbl}
                      </T>
                    </View>
                  </Press>
                ))}
              </View>

              {mode === 'sentence' ? (
                <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 14, gap: 9 }}>
                  {suggestions.map((s, i) => {
                    const on = line === s && !ownLineClean;
                    return (
                      <Press key={s} onPress={() => { setLine(s); setOwnLine(''); }} sound="type" hap="select" filmId={`line-${i}`} scaleTo={0.97}>
                        <View style={{ padding: 12, borderRadius: 12, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: on ? C.ink : '#FFFDF6', transform: [{ rotate: `${i === 1 ? 0.6 : -0.5}deg` }] }}>
                          <T v="type" size={14.5} color={on ? C.white : C.ink}>
                            {s}
                          </T>
                        </View>
                      </Press>
                    );
                  })}
                  <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: OUTLINE, borderColor: ownUnkind ? C.red : C.ink, paddingHorizontal: 12 }}>
                    <TextInput
                      value={ownLine}
                      onChangeText={setOwnLine}
                      onFocus={() => setTimeout(() => evScroll.current?.scrollToEnd({ animated: true }), 350)}
                      submitBehavior="blurAndSubmit"
                      returnKeyType="done"
                      allowFontScaling={false}
                      onContentSizeChange={(e) => setOwnH(Math.min(140, Math.max(48, Math.ceil(e.nativeEvent.contentSize.height) + 4)))}
                      placeholder="Or write your own. One sentence."
                      placeholderTextColor={C.muted}
                      maxLength={120}
                      multiline
                      style={{ fontFamily: F.type, fontSize: 15, lineHeight: 21, color: C.ink, paddingVertical: 12, height: ownLine ? ownH : 48, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }}
                    />
                  </View>
                  {ownUnkind ? (
                    <T v="small" color={C.red}>
                      Struck from the record: evidence is about what happened, not about what someone is like.
                    </T>
                  ) : null}
                </Animated.View>
              ) : null}

              {mode === 'draw' ? (
                <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 14 }}>
                  <DrawPad ref={pad} width={W - 32} onChange={setStrokeCount} />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <Btn label="Undo" icon="undo" size="sm" color={C.card} onPress={() => pad.current?.undo()} />
                    <Btn label="Start again" icon="trash" size="sm" color={C.card} onPress={() => pad.current?.clear()} />
                  </View>
                </Animated.View>
              ) : null}

              {mode === 'photo' ? (
                <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: 14, gap: 10 }}>
                  {photo || sketch ? (
                    <View style={{ alignItems: 'center', paddingTop: 8 }}>
                      <EvidenceView ev={evidence} width={W - 80} />
                    </View>
                  ) : null}
                  {Platform.OS !== 'web' ? (
                    <Btn label="Take a photo" icon="camera" color={C.card} wide onPress={async () => { const u = await getPhoto('camera'); if (u) { setPhoto(u); setSketch(false); play('stamp'); } else { setSketch(true); } }} />
                  ) : null}
                  <Btn label={Platform.OS === 'web' ? 'Choose a photo' : 'Choose from library'} icon="image" color={C.card} wide onPress={async () => { const u = await getPhoto('library'); if (u) { setPhoto(u); setSketch(false); play('stamp'); } }} />
                  <Btn label="Send the court sketch artist" sub={Platform.OS === 'web' ? 'No camera in a browser? The court provides.' : 'No photo? The court provides.'} icon="pencil" color={C.pink} wide filmId="ev-sketch" onPress={() => { setPhoto(null); setSketch(true); play('scribble'); }} />
                </Animated.View>
              ) : null}
            </ScrollView>

            <View style={{ position: 'absolute', left: 16, right: 16, bottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8, backgroundColor: C.paper, borderRadius: 12, display: filer === 'you' ? 'flex' : 'none' }}>
                <T v="label" color={C.muted}>
                  Signed
                </T>
                <View style={{ flex: 1, borderBottomWidth: 2.5, borderColor: C.ink, borderStyle: 'dashed' }}>
                  <TextInput
                    value={S.you.name}
                    onChangeText={(t) => {
                      if (isUnkindName(t.replace(/\S+$/, ''))) return; // only finished words are judged: "Fat" may be on its way to "Fatima"
                      S.you.name = t.slice(0, 14);
                      changed();
                    }}
                    onBlur={() => {
                      if (isUnkindName(S.you.name)) {
                        S.you.name = '';
                        changed();
                      }
                    }}
                    autoCorrect={false}
                    autoCapitalize="words"
                    allowFontScaling={false}
                    returnKeyType="done"
                    placeholder="your name (optional)"
                    placeholderTextColor={C.muted}
                    maxLength={14}
                    style={{ fontFamily: F.type, fontSize: 14.5, color: C.ink, paddingVertical: 5, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }}
                  />
                </View>
              </View>
              <Btn label={evidence.kind === 'none' ? 'FILE IT ANYWAY' : 'FILE IT'} sub={evidence.kind === 'none' ? 'No evidence. Bold. The jury will notice.' : `${label(filer)} v. ${label(who)} · ${charge.charge}`} icon="gavel" size="xl" color={C.red} textColor={C.white} wide filmId="file-it" sound={null} hap={null} onPress={doFile} />
            </View>
          </Animated.View>
        ) : null}
      </KeyboardAvoidingView>

      {filing && who && charge ? <FiledOverlay who={who} filer={filer} charge={charge} /> : null}
      {adding ? <AddGuestSheet onClose={() => setAdding(false)} /> : null}
    </Screen>
  );
}

function AddGuestSheet({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [look, setLook] = useState(() => 1 + Math.floor(Math.random() * (YOU_LOOKS - 1)));
  const clean = name.trim();
  const unkind = clean.length > 0 && isUnkindName(clean);
  const lower = clean.toLowerCase();
  const twin = everyone().find((p) => label(p).toLowerCase() === lower);
  const reserved = ['you', 'judge crumb', 'crumb', 'judge', 'bailiff mo', 'mo', 'the court'].includes(lower);
  const taken = clean.length > 0 && (!!twin || reserved);
  const bad = unkind || taken;
  return (
    <Sheet onClose={onClose}>
      <T v="label" color={C.muted}>
        Pass-and-play
      </T>
      <T v="title" style={{ paddingRight: 40 }}>
        Add a real person
      </T>
      <T v="body" size={14} color={C.muted} style={{ marginTop: 4, marginBottom: 12 }}>
        Somebody at the table. They join the line-up, and when they are accused you hand them the phone: they plead for themselves, and they can strike any case about them.
      </T>
      <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: OUTLINE, borderColor: bad ? C.red : C.ink, paddingHorizontal: 12 }}>
        <TextInput value={name} onChangeText={setName} placeholder="Their name" placeholderTextColor={C.muted} maxLength={14} autoFocus autoCorrect={false} autoCapitalize="words" allowFontScaling={false} returnKeyType="done" style={{ fontFamily: F.black, fontSize: 18, color: C.ink, paddingVertical: 11, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }} />
      </View>
      {bad ? (
        <T v="small" color={C.red} style={{ marginTop: 6 }}>
          {unkind ? 'The clerk will not write that down. People go by the name they would choose.' : reserved ? 'That name is taken by an officer of the court.' : `There is already a ${twin ? label(twin) : clean} in this court. Add an initial.`}
        </T>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
        {Array.from({ length: YOU_LOOKS }, (_, i) => (
          <Press key={i} sound="pop" hap="select" onPress={() => setLook(i)}>
            <View style={{ borderRadius: 40, borderWidth: 3, borderColor: look === i ? C.red : 'transparent', padding: 1 }}>
              <Face id="you" look={i} size={44} mood={look === i ? 'shocked' : 'neutral'} />
            </View>
          </Press>
        ))}
      </View>
      <Btn
        label="ADD TO THE LINE-UP"
        icon="plus"
        size="lg"
        color={C.yellow}
        wide
        style={{ marginTop: 14 }}
        disabled={!clean || bad}
        filmId="add-guest-ok"
        onPress={() => {
          if (addGuest(clean, look)) {
            play('stamp');
            onClose();
          }
        }}
      />
    </Sheet>
  );
}

function FiledOverlay({ who, filer, charge }: { who: PersonId; filer: PersonId; charge: Charge }) {
  const [hit, setHit] = useState(false);
  const thump = useThump(hit, 3);
  const rise = useSharedValue(0);
  useEffect(() => {
    const t = setTimeout(() => {
      setHit(true);
      play('stamp');
      haptic('thud');
    }, 330);
    rise.value = withDelay(900, withTiming(1, { duration: 340 }));
    return () => clearTimeout(t);
  }, [rise]);
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -rise.value * 700 }, { rotate: `${-3 - rise.value * 14}deg` }, { scale: 1 - rise.value * 0.4 }] }));
  return (
    <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(27,21,48,0.88)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
      <Animated.View style={[{ alignSelf: 'stretch' }, cardStyle]}>
        <Animated.View entering={ZoomIn.springify().mass(1).stiffness(100).damping(12)}>
          <Card color={C.paper} style={{ padding: 18 }}>
            <T v="label" color={C.muted}>
              In the Tiny Claims Court
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10 }}>
              <Face id={filer} size={54} mood="angry" />
              <T v="display" size={22}>
                v.
              </T>
              <Face id={who} size={54} mood="shocked" />
            </View>
            <T v="display" size={24}>
              {charge.charge}
            </T>
            <T v="type" size={12.5} style={{ marginTop: 4 }}>
              {charge.statute}
            </T>
            <Animated.View style={[{ position: 'absolute', right: 10, top: 30 }, thump.style]}>
              <View style={{ backgroundColor: 'rgba(255,243,220,0.9)', borderRadius: 10 }}>
                <Stamp text="FILED" size={30} rotate={12} color={C.red} />
              </View>
            </Animated.View>
          </Card>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
