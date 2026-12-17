// Bottom sheets: the appeal wheel, proof of service, the case menu.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown, ZoomIn, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, OUTLINE } from '@/theme';
import { YOU_PROOF } from '@/content/sentences';
import { Icon, Judge, type IconName } from '@/art';
import { Btn, Confetti, IconBtn, Press, Stamp, T } from './kit';
import { useW } from './layout';
import { appealOdds, label, playerAppeal, rollAppeal, submitProof } from '@/engine/sim';
import type { AppealResult, Case } from '@/engine/types';
import { UI } from '@/engine/store';
import { play } from '@/sound';
import { haptic } from '@/haptics';

export function Sheet({ children, onClose, dark, locked }: { children: React.ReactNode; onClose: () => void; dark?: boolean; locked?: boolean }) {
  const ins = useSafeAreaInsets();
  useEffect(() => {
    UI.sheets++;
    return () => {
      UI.sheets = Math.max(0, UI.sheets - 1);
    };
  }, []);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[StyleSheet.absoluteFill, { zIndex: 40, justifyContent: 'flex-end' }]}>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(18,14,34,0.72)' }]}>
        <Pressable testID="sheet-backdrop" style={{ flex: 1 }} onPress={locked ? undefined : onClose} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.springify().mass(1).stiffness(100).damping(17).stiffness(170)}
        exiting={SlideOutDown.duration(180)}
        style={{ backgroundColor: dark ? C.ink2 : C.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: OUTLINE, borderBottomWidth: 0, borderColor: C.ink, paddingHorizontal: 18, paddingTop: 10, paddingBottom: Math.max(ins.bottom, 14) + 6 }}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: dark ? C.ink3 : C.line, marginBottom: 12 }} />
        {children}
        {locked ? null : (
          <View style={{ position: 'absolute', right: 12, top: 10 }}>
            <IconBtn icon="close" size={34} sound="unpop" filmId="sheet-x" onPress={onClose} />
          </View>
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

// ---------- appeal ----------
const RESULT_COPY: Record<AppealResult, { stamp: string; color: string; line: string }> = {
  overturned: { stamp: 'OVERTURNED', color: C.green, line: 'The Court of Second Thoughts has had second thoughts. You walk.' },
  upheld: { stamp: 'UPHELD', color: C.violet, line: 'Nice try. The sentence stands exactly as it was.' },
  backfire: { stamp: 'BACKFIRED', color: C.red, line: 'The court did not enjoy being asked twice. Your sentence just grew.' },
};

export function AppealSheet({ c, onClose }: { c: Case; onClose: () => void }) {
  const W = useW();
  const odds = useMemo(() => appealOdds(c), [c]);
  const [phase, setPhase] = useState<'ask' | 'spin' | 'result'>('ask');
  const [result, setResult] = useState<AppealResult | null>(null);
  const barW = W - 36 - OUTLINE * 2;
  const x = useSharedValue(0);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * barW - 14 }] }));
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const segs: [AppealResult, number, string][] = [
    ['overturned', odds.overturned, C.green],
    ['upheld', odds.upheld, '#CFC3F5'],
    ['backfire', odds.backfire, C.red],
  ];

  const land = (r: AppealResult) => {
    if (ticker.current) clearInterval(ticker.current);
    setResult(r);
    setPhase('result');
    playerAppeal(c.id, r);
    if (r === 'overturned') {
      play('notguilty');
      haptic('success');
    } else if (r === 'upheld') {
      play('gavel');
      haptic('thud');
    } else {
      play('trombone');
      haptic('slam');
    }
  };
  const spin = () => {
    const r = rollAppeal(c);
    setPhase('spin');
    play('swell', { volume: 0.5 });
    let start = 0;
    for (const [k, p] of segs) {
      if (k === r) break;
      start += p;
    }
    const width = segs.find((s) => s[0] === r)![1];
    const target = start + width * (0.25 + Math.random() * 0.5);
    let i = 0;
    ticker.current = setInterval(() => play('tick', { rate: 1.5 - Math.min(0.6, i++ * 0.03), volume: 0.6 }), 110);
    x.value = withSequence(
      withTiming(0.97, { duration: 480, easing: Easing.inOut(Easing.quad) }),
      withTiming(0.03, { duration: 560, easing: Easing.inOut(Easing.quad) }),
      withTiming(0.92, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      withTiming(target, { duration: 1100, easing: Easing.out(Easing.cubic) }, (fin) => {
        if (fin) runOnJS(land)(r);
      }),
    );
  };

  return (
    <Sheet onClose={onClose} locked={phase === 'spin'}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 40 }}>
        <Judge size={64} pose={phase === 'result' ? (result === 'overturned' ? 'shocked' : 'pleased') : 'stern'} />
        <View style={{ flex: 1 }}>
          <T v="label" color={C.muted}>
            The Court of Second Thoughts
          </T>
          <T v="title">Appeal your sentence?</T>
        </View>
      </View>
      <T v="body" size={14.5} style={{ marginTop: 8 }}>
        One appeal per case. It can get you off. It can also make things worse. The jury voted {c.verdict?.g}–{c.verdict?.n}, so these are your odds:
      </T>
      <View style={{ marginTop: 22, marginBottom: 6 }}>
        <Animated.View style={[{ position: 'absolute', top: -16, left: 0, zIndex: 2 }, marker]}>
          <View style={{ width: 28, alignItems: 'center' }}>
            <View style={{ width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 16, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.ink }} />
          </View>
        </Animated.View>
        <View style={{ flexDirection: 'row', height: 46, borderRadius: 14, borderWidth: OUTLINE, borderColor: C.ink, overflow: 'hidden' }}>
          {segs.map(([k, p, col]) => (
            <View key={k} style={{ flex: p, backgroundColor: col, borderRightWidth: k === 'backfire' ? 0 : 2.5, borderColor: C.ink }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 7, justifyContent: 'space-between' }}>
          {segs.map(([k, p, col]) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: col, borderWidth: 2, borderColor: C.ink }} />
              <T v="black" size={12}>
                {k === 'overturned' ? 'Off free' : k === 'upheld' ? 'No change' : 'Backfire'} {Math.round(p * 100)}%
              </T>
            </View>
          ))}
        </View>
      </View>
      {phase === 'result' && result ? (
        <Animated.View entering={ZoomIn.springify().mass(1).stiffness(100).damping(10)} style={{ alignItems: 'center', marginTop: 22, gap: 8 }}>
          <Stamp text={RESULT_COPY[result].stamp} color={RESULT_COPY[result].color} size={W < 400 ? 25 : 30} rotate={-5} style={{ alignSelf: 'center' }} />
          <T v="bold" center size={15}>
            {RESULT_COPY[result].line}
          </T>
          {result === 'backfire' && c.sentence?.addOn ? (
            <View style={{ backgroundColor: C.card, borderRadius: 12, borderWidth: 2.5, borderColor: C.red, padding: 10, alignSelf: 'stretch' }}>
              <T v="label" color={C.red}>
                Plus
              </T>
              <T v="bold" size={14.5}>
                {c.sentence.addOn}
              </T>
            </View>
          ) : null}
          <Btn label={result === 'overturned' ? 'FREEDOM' : 'FINE'} size="lg" wide color={C.yellow} style={{ marginTop: 6 }} filmId="appeal-done" onPress={onClose} />
        </Animated.View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Btn label={W < 400 ? 'Back' : 'Never mind'} color={C.card} size="lg" fs={15} style={{ flex: 1 }} disabled={phase === 'spin'} onPress={onClose} />
          <Btn label="APPEAL" icon="dice" color={C.red} textColor={C.white} size="lg" style={{ flex: 1.3 }} disabled={phase === 'spin'} filmId="appeal-spin" onPress={spin} />
        </View>
      )}
      {phase === 'result' && result === 'overturned' ? <Confetti width={W} height={420} burst count={36} /> : null}
    </Sheet>
  );
}

// ---------- proof of service ----------
export function ProofSheet({ c, onClose }: { c: Case; onClose: () => void }) {
  const options = useMemo(() => {
    const a = YOU_PROOF.slice();
    const out: string[] = [];
    let s = c.no * 7 + 3;
    while (out.length < 4 && a.length) {
      s = (s * 9301 + 49297) % 233280;
      out.push(a.splice(s % a.length, 1)[0]);
    }
    return out;
  }, [c.no]);
  const [pick, setPick] = useState<string | null>(null);
  const [own, setOwn] = useState('');
  // on a phone the keyboard takes half the screen: while typing, the ready-made lines step aside
  const [typing, setTyping] = useState(false);
  const text = own.trim() || pick;
  return (
    <Sheet onClose={onClose}>
      <T v="label" color={C.muted}>
        Proof of service · for {label(c.plaintiff)}
      </T>
      <T v="title" style={{ marginBottom: 4, paddingRight: 40 }}>
        {c.defendant === 'you' ? 'Done your time?' : `Has ${label(c.defendant)} done it?`}
      </T>
      <T v="body" size={14} color={C.muted} style={{ marginBottom: 12 }}>
        “{c.sentence?.title}”. The court runs on the honour system. {c.defendant === 'you' ? 'Tell it what happened.' : `${label(c.defendant)}, in your own words:`}
      </T>
      <View style={{ gap: 8 }}>
        {(typing ? [] : options).map((o, i) => {
          const on = pick === o && !own.trim();
          return (
            <Press key={o} onPress={() => { setPick(o); setOwn(''); }} sound="type" hap="select" filmId={`proof-${i}`} scaleTo={0.97}>
              <View style={{ padding: 11, borderRadius: 12, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: on ? C.ink : C.card }}>
                <T v="type" size={14} color={on ? C.white : C.ink}>
                  {o}
                </T>
              </View>
            </Press>
          );
        })}
        <View style={{ backgroundColor: C.card, borderRadius: 12, borderWidth: OUTLINE, borderColor: C.ink, paddingHorizontal: 12 }}>
          <TextInput value={own} onChangeText={setOwn} placeholder="Or in your own words" placeholderTextColor={C.muted} maxLength={120} returnKeyType="done" allowFontScaling={false} onFocus={() => Platform.OS !== 'web' && setTyping(true)} onBlur={() => setTyping(false)} style={{ fontFamily: F.type, fontSize: 15, color: C.ink, paddingVertical: 11, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }} />
        </View>
      </View>
      <Btn label="SUBMIT TO THE COURT" icon="send" size="lg" color={C.green} wide style={{ marginTop: 14 }} disabled={!text} filmId="proof-send" onPress={() => { if (text) { submitProof(c.id, text); play('whoosh'); onClose(); } }} />
    </Sheet>
  );
}

// ---------- menu ----------
export interface MenuItem {
  icon: IconName;
  title: string;
  sub: string;
  color?: string;
  onPress: () => void;
  filmId?: string;
}
export function MenuSheet({ title, items, onClose }: { title: string; items: MenuItem[]; onClose: () => void }) {
  return (
    <Sheet onClose={onClose}>
      <T v="title" style={{ marginBottom: 10 }}>
        {title}
      </T>
      <View style={{ gap: 9 }}>
        {items.map((it) => (
          <Press key={it.title} onPress={() => { onClose(); it.onPress(); }} sound="pop" filmId={it.filmId} scaleTo={0.97}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: OUTLINE, borderColor: C.ink, backgroundColor: C.card }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: it.color ?? C.yellow, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={it.icon} size={22} color={C.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="black" size={15.5}>
                  {it.title}
                </T>
                <T v="small" color={C.muted}>
                  {it.sub}
                </T>
              </View>
            </View>
          </Press>
        ))}
      </View>
    </Sheet>
  );
}
