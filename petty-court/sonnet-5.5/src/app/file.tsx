import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/art/icons';
import { Judge } from '@/art/Judge';
import { Stamp } from '@/art/Stamp';
import { haptics, sfx } from '@/audio';
import { CONTENT } from '@/content';
import { fill } from '@/content/fill';
import { CAST, ORDER } from '@/data/cast';
import { Rng } from '@/engine/rng';
import { checkText } from '@/engine/safety';
import { registerTarget } from '@/film/registry';
import { actions, getState, useStore } from '@/store/store';
import type { Evidence } from '@/store/model';
import { C, F, R } from '@/theme';
import type { FriendId } from '@/types';
import { Btn } from '@/ui/Btn';
import { noOutline } from '@/ui/noOutline';
import { EvidenceCard, PhotoSheet, SketchSheet } from '@/ui/Evidence';
import { Person } from '@/ui/Person';
import { Screen } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { Slam } from '@/ui/Slam';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';

let seedBump = 0;

export default function FileScreen() {
  const router = useRouter();
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const params = useLocalSearchParams<{ accused?: string }>();
  const filedAgainst = useStore((s) => s.filedAgainst);
  const firstRun = useStore((s) => !s.flags.firstCaseFiled);
  const [accused, setAccused] = useState<FriendId | null>(params.accused && params.accused in CAST ? (params.accused as FriendId) : null);
  const [text, setText] = useState('');
  const [presetId, setPresetId] = useState<string | undefined>();
  const [extra, setExtra] = useState<Evidence[]>([]);
  const [sheet, setSheet] = useState<null | 'photo' | 'sketch'>(null);
  const [decline, setDecline] = useState<null | { kind: 'petty' | 'snack'; line: string; hint?: string; who?: FriendId }>(null);
  const [stamping, setStamping] = useState(false);
  const [nudge, setNudge] = useState('');
  const inputRef = useRef<any>(null);

  // chips: the three classics first, then the rest in a stable shuffle
  const presets = useMemo(() => {
    const all = CONTENT.CRIMES;
    const first = (ex: string) => all.find((c) => c.exhibit === ex);
    const lead = [first('fries'), first('shower'), first('charger')].filter(Boolean) as typeof all;
    const rest = new Rng('chips' + seedBump).shuffle(all.filter((c) => !lead.includes(c)));
    return [...lead, ...rest];
  }, []);

  const onBreak = (f: FriendId) => !actions.canFileAgainst(f);
  const placeholder = accused ? `${CAST[accused].name} ... (one damning sentence)` : 'One damning sentence...';

  useEffect(() => {
    const un1 = registerTarget('file.text', {
      measure: () =>
        new Promise((res) => (inputRef.current as any)?.measureInWindow?.((x: number, y: number, w: number, h: number) => res({ x, y, w, h })) ?? res(null)),
      press: () => inputRef.current?.focus(),
      setText: (t) => {
        setText(t);
        setPresetId(undefined);
      },
    });
    return un1;
  }, []);

  const pickPreset = (id: string) => {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    setPresetId(id);
    setText(p.text);
    setExtra((e) => (e.some((x) => x.kind === 'exhibit') ? e : e));
  };

  const dice = () => {
    sfx.play('boing');
    haptics.select();
    const pool = ORDER.filter((f) => !onBreak(f));
    const f = pool[Math.floor(Math.random() * pool.length)];
    setAccused(f);
    const p = presets[Math.floor(Math.random() * presets.length)];
    pickPreset(p.id);
  };

  const submit = () => {
    if (!accused || text.trim().length < 3) {
      sfx.play('error');
      haptics.warning?.();
      setNudge(!accused ? 'Pick who did it first. Tap a face.' : 'One damning sentence, please. A chip counts.');
      setTimeout(() => setNudge(''), 2600);
      return;
    }
    const chk = checkText(text);
    if (!chk.ok) {
      sfx.play('buzzer');
      haptics.error();
      const line = fill(new Rng(text + 'x').pick(CONTENT.JUDGE.declinePetty), { D: CAST[accused].name });
      setDecline({ kind: 'petty', line, hint: chk.hint });
      return;
    }
    const preset = presets.find((p) => p.id === presetId && p.text === text.trim());
    const res = actions.fileCase({ defendant: accused, text, presetId: preset?.id, evidence: extra });
    if (!res.ok) {
      sfx.play('buzzer');
      haptics.warning();
      setDecline({ kind: 'snack', line: fill(new Rng(accused).pick(CONTENT.JUDGE.snackBreak), { D: CAST[accused].name }), who: accused });
      return;
    }
    setStamping(true);
    sfx.play('stamp');
    haptics.heavy();
    setTimeout(() => router.replace(`/case/${res.id}`), 780);
  };

  const cell = Math.floor((W - 32 - 4 * 8) / 5);
  const ready = !!accused && text.trim().length >= 3;
  const photo = extra.find((e) => e.kind === 'photo');
  const sketch = extra.find((e) => e.kind === 'sketch');
  const art = extra.find((e) => e.kind === 'exhibit');

  return (
    <Screen
      scroll
      bottomPad={16}
      contentStyle={{ paddingHorizontal: 16 }}
      overlay={
        <>
      <PhotoSheet visible={sheet === 'photo'} onClose={() => setSheet(null)} onPick={(ev) => setExtra((e) => [...e.filter((x) => x.kind !== 'photo' && x.kind !== 'exhibit'), ev])} />
      <SketchSheet visible={sheet === 'sketch'} onClose={() => setSheet(null)} onDone={(ev) => setExtra((e) => [...e.filter((x) => x.kind !== 'sketch'), ev])} />

      <Sheet visible={!!decline} onClose={() => setDecline(null)} height={470}>
        {decline ? (
          <View style={{ alignItems: 'center' }}>
            <Judge mood={decline.kind === 'snack' ? 'sleepy' : 'sad'} size={150} />
            <T f="display" size={22} color={C.ink} center style={{ marginTop: 4 }}>
              {decline.kind === 'snack' ? 'SNACK BREAK' : 'NOT PETTY ENOUGH'}
            </T>
            <T f="uiBold" size={16} color={C.ink} center style={{ marginTop: 8 }}>
              {decline.line}
            </T>
            {decline.hint ? (
              <T f="ui" size={14} color={C.plum3} center style={{ marginTop: 8 }}>
                {decline.hint}
              </T>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Btn label="OK, something petty" tone="gold" onPress={() => setDecline(null)} grow />
            </View>
          </View>
        ) : null}
      </Sheet>

      {stamping ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,8,30,0.55)' }}>
          <Slam rot={-8} from={3.4}>
            <Stamp text="FILED" color={C.red} width={300} />
          </Slam>
        </View>
      ) : null}
        </>
      }
    >
      {/* header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Tap
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name={firstRun ? 'scales' : 'cross'} size={22} color={C.paper} />
        </Tap>
        <T f="display" size={26} color={C.gold} ls={0.5}>
          FILE A CASE
        </T>
        <Tap onPress={dice} film="file.dice" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.gold, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="dice" size={22} color={C.ink} />
        </Tap>
      </View>

      {/* who */}
      <T f="uiHeavy" size={13} color={C.mute} upper ls={1.2} style={{ marginBottom: 8 }}>
        1 · Who did it?
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, rowGap: 6 }}>
        {ORDER.map((f) => {
          const sel = accused === f;
          const brk = onBreak(f);
          return (
            <Tap
              key={f}
              film={`file.accused.${f}`}
              onPress={() => setAccused(f)}
              sound="pop"
              style={{ width: cell, alignItems: 'center', opacity: brk ? 0.5 : 1 }}
            >
              <View
                style={{
                  width: cell, height: cell, borderRadius: 18, backgroundColor: sel ? C.gold : C.plum2, borderWidth: 3, borderColor: sel ? C.ink : C.plum3, alignItems: 'center', justifyContent: 'center',
                  boxShadow: sel ? `0px 4px 0px 0px ${C.ink}` : undefined, transform: [{ translateY: sel ? -3 : 0 }],
                }}
              >
                <Person id={f} size={cell - 10} mood={sel ? 'sus' : 'neutral'} />
                {brk ? (
                  <View style={{ position: 'absolute', right: -4, top: -4, backgroundColor: C.paper, borderRadius: 10, borderWidth: 2, borderColor: C.ink, padding: 2 }}>
                    <Icon name="snack" size={14} color={C.ink} />
                  </View>
                ) : null}
              </View>
              <T f={sel ? 'uiHeavy' : 'uiBold'} size={13} color={sel ? C.gold : C.paper} style={{ marginTop: 3 }}>
                {CAST[f].name}
              </T>
            </Tap>
          );
        })}
      </View>

      {/* what */}
      <T f="uiHeavy" size={13} color={C.mute} upper ls={1.2} style={{ marginTop: 14, marginBottom: 8 }}>
        2 · What did they do?
      </T>
      <View style={{ backgroundColor: C.paper, borderRadius: R.md, borderWidth: 3, borderColor: C.ink, padding: 12, boxShadow: `0px 4px 0px 0px ${C.ink}` }}>
        <T f="marker" size={14} color={C.red2} style={{ marginBottom: 2 }}>
          {accused ? `${CAST[accused].name} stands accused of...` : 'The accused stands accused of...'}
        </T>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={(t) => {
            setText(t);
            setPresetId(undefined);
          }}
          placeholder={placeholder}
          placeholderTextColor="#9A8668"
          multiline
          maxLength={140}
          style={{ fontFamily: F.type, fontSize: 21, lineHeight: 27, color: C.ink, minHeight: 56, padding: 0, ...noOutline }}
        />
        <T f="ui" size={11} color={C.plum4} style={{ textAlign: 'right' }}>
          {text.length}/140
        </T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {presets.slice(0, 14).map((p, i) => (
          <Tap
            key={p.id}
            film={i < 4 ? `file.preset.${i}` : undefined}
            onPress={() => pickPreset(p.id)}
            sound="tick"
            style={{
              paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: presetId === p.id ? C.gold : C.plum3, borderWidth: 2.5, borderColor: C.ink,
              boxShadow: `0px 3px 0px 0px ${C.ink}`,
            }}
          >
            <T f="uiBold" size={14} color={presetId === p.id ? C.ink : C.paper}>
              {p.text.replace(/\.$/, '')}
            </T>
          </Tap>
        ))}
      </ScrollView>

      {/* evidence */}
      <T f="uiHeavy" size={13} color={C.mute} upper ls={1.2} style={{ marginTop: 14, marginBottom: 8 }}>
        3 · Evidence (optional)
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          { id: 'photo', icon: 'camera' as const, label: 'Photo', ev: photo },
          { id: 'sketch', icon: 'pencil' as const, label: 'Sketch', ev: sketch },
        ].map((b) => (
          <Tap
            key={b.id}
            film={`file.${b.id}`}
            wrapStyle={{ flex: 1 }}
            onPress={() => setSheet(b.id as 'photo' | 'sketch')}
            style={{ height: 84, borderRadius: 16, backgroundColor: b.ev ? C.green : C.plum2, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 4, boxShadow: `0px 3px 0px 0px ${C.ink}` }}
          >
            {b.ev?.kind === 'photo' && b.ev.uri ? (
              <Image source={{ uri: b.ev.uri }} style={{ width: 54, height: 34, borderRadius: 6, borderWidth: 2, borderColor: C.ink }} />
            ) : (
              <Icon name={b.ev ? 'check' : b.icon} size={26} color={b.ev ? C.ink : C.paper} />
            )}
            <T f="uiHeavy" size={14} color={b.ev ? C.ink : C.paper}>
              {b.ev ? `${b.label} attached` : b.label}
            </T>
          </Tap>
        ))}
        <View style={{ flex: 1, height: 84, borderRadius: 16, backgroundColor: C.plum2, borderWidth: 3, borderColor: C.plum3, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Icon name="note" size={26} color={text.trim().length >= 3 ? C.gold : C.mute2} />
          <T f="uiHeavy" size={14} color={text.trim().length >= 3 ? C.gold : C.mute2}>
            Statement
          </T>
        </View>
      </View>
      {art ? (
        <T f="uiBold" size={12} color={C.mute} style={{ marginTop: 6 }}>
          Court artist's drawing attached.
        </T>
      ) : null}

      <View style={{ marginTop: 18 }}>
        <Btn label="File it" size="xl" tone="red" film="file.submit" icon="stamp" onPress={submit} disabled={false} />
        {nudge ? (
          <T f="marker" size={16} color={C.gold} center style={{ marginTop: 8 }}>
            {nudge}
          </T>
        ) : null}
        <T f="ui" size={12} color={C.mute2} center style={{ marginTop: 8 }}>
          Petty only. No cases about bodies, looks, money or anything that could actually hurt.
        </T>
      </View>

    </Screen>
  );
}
