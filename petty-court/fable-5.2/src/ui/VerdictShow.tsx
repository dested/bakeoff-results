// The verdict. Built like the last ten seconds of a game show:
// lights down, the count, three sealed ballots, a drumroll, and the gavel.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInDown, FadeInUp, FadeOut, FlipInXDown, SlideInLeft, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { C, F, OUTLINE } from '@/theme';
import { JUDGE } from '@/content/court';
import type { PersonId } from '@/content/types';
import { Avatar, Bailiff, Burst, Icon, Judge, ScalesArt, type Mood } from '@/art';
import { Face } from './Face';
import { Btn, Card, Confetti, Stamp, T, useThump } from './kit';
import { useH, useW } from './layout';
import { caseTitle, docketNo, fill, hearVerdict, isFriend, isYouWord, label, revealSentence, speakerName } from '@/engine/sim';
import { S, UI } from '@/engine/store';
import type { Case, Vote } from '@/engine/types';
import { loop, play, stop } from '@/sound';
import { haptic } from '@/haptics';
import { FILM } from '@/film/targets';

type Phase = 'intro' | 'count' | 'sealed' | 'hush' | 'slam' | 'after' | 'sentence';

function orderVotes(votes: Vote[], guilty: boolean): { open: Vote[]; sealed: Vote[]; secret: boolean } {
  let open = votes.filter((v) => !v.sealed);
  let sealed = votes.filter((v) => v.sealed);
  const secret = sealed.length > 0;
  if (sealed.length === 0) {
    // old cases with no secret ballots: hold the last three back anyway
    sealed = open.slice(-3);
    open = open.slice(0, -3);
  }
  // losing side first, so the last envelope is the one that decides it
  sealed = [...sealed.filter((v) => v.guilty !== guilty), ...sealed.filter((v) => v.guilty === guilty)];
  return { open, sealed, secret };
}

function Beam({ side }: { side: -1 | 1 }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [v]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${side * (16 + v.value * 22)}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -80, [side < 0 ? 'left' : 'right']: 10, width: 120, height: 900, transformOrigin: 'top center' } as any, a]}>
      <View style={{ flex: 1, backgroundColor: 'rgba(255,200,61,0.07)', borderBottomLeftRadius: 60, borderBottomRightRadius: 60 }} />
    </Animated.View>
  );
}

function ScorePanel({ labelText, n, color, lit, w, numSize }: { labelText: string; n: number; color: string; lit: boolean; w: number; numSize: number }) {
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.value = withSequence(withTiming(1.28, { duration: 90 }), withSpring(1, { damping: 11, stiffness: 260, mass: 1 }));
  }, [n, pop]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View style={{ width: w, borderRadius: 22, borderWidth: OUTLINE, borderColor: lit ? C.white : C.ink3, backgroundColor: lit ? color : C.ink2, alignItems: 'center', paddingVertical: numSize < 50 ? 5 : 10, boxShadow: `0px 5px 0px ${lit ? 'rgba(255,255,255,0.25)' : '#120E22'}` }}>
      <T v="label" color={lit ? C.ink : color} size={12}>
        {labelText}
      </T>
      <Animated.Text allowFontScaling={false} style={[{ fontFamily: F.display, fontSize: numSize, lineHeight: Math.round(numSize * 1.12), color: lit ? C.ink : C.white }, a]}>{n}</Animated.Text>
    </View>
  );
}

function JurorDot({ id, state, size, big }: { id: PersonId; state: 'wait' | 'sealed' | 'g' | 'n'; size: number; big: boolean }) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (state === 'g' || state === 'n') s.value = withSequence(withTiming(1.5, { duration: 110 }), withSpring(big ? 1.22 : 1, { damping: 12, stiffness: 240, mass: 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, s]);
  useEffect(() => {
    if (!big && (state === 'g' || state === 'n')) s.value = withSpring(1, { damping: 14, stiffness: 200, mass: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [big]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const ring = state === 'g' ? C.red : state === 'n' ? C.green : C.ink3;
  const mood: Mood = state === 'g' ? 'angry' : state === 'n' ? 'happy' : 'neutral';
  return (
    <Animated.View style={[{ alignItems: 'center', width: size + 6 }, a]}>
      <View style={{ borderRadius: size, borderWidth: 4, borderColor: ring, opacity: state === 'wait' ? 0.45 : 1 }}>
        <Face id={id} look={S.you.look} size={size - 8} mood={mood} />
        {state === 'sealed' ? (
          <View style={{ position: 'absolute', right: -6, bottom: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.yellow, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock" size={12} color={C.ink} />
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Typed({ text, speed = 22, onDone, style }: { text: string; speed?: number; onDone?: () => void; style?: any }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let i = 0;
    const iv = setInterval(() => {
      i += 2;
      setN(i);
      if (i % 4 === 0) play('type', { volume: 0.35, rate: 0.9 + Math.random() * 0.25 });
      if (i >= text.length) {
        clearInterval(iv);
        onDone?.();
      }
    }, speed);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <T v="bold" size={17} style={style}>
      {text.slice(0, n)}
      <T v="bold" size={17} color="transparent">
        {text.slice(n)}
      </T>
    </T>
  );
}

export function VerdictShow({ c, onClose, onShare }: { c: Case; onClose: () => void; onShare: () => void }) {
  const W = useW();
  const ins = useSafeAreaInsets();
  const H = useH() - ins.top - ins.bottom; // the usable height: no notch, no home indicator
  const compact = H < 700;
  const mid = !compact && H < 860;
  const pick3 = <A,>(full: A, m: A, c3: A): A => (compact ? c3 : mid ? m : full);
  // freeze the verdict at mount: pressing the button is what makes it official
  const verdict = useMemo(() => hearVerdict(c.id) ?? c.verdict!, [c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { open, sealed, secret } = useMemo(() => orderVotes(c.votes, verdict.guilty), [c.votes, verdict.guilty]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [shown, setShown] = useState(0); // how many votes are on the board
  const [bubble, setBubble] = useState<Vote | null>(null);
  const [typedDone, setTypedDone] = useState(false);
  const all = useMemo(() => [...open, ...sealed], [open, sealed]);
  const g = all.slice(0, shown).filter((v) => v.guilty).length;
  const n = shown - g;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const flash = useSharedValue(0);
  const gavel = useSharedValue(0);
  const dim = useSharedValue(0);
  const sentenceIntro = useMemo(() => fill(JUDGE.sentenceIntro[c.no % JUDGE.sentenceIntro.length], c), [c]);
  const reaction = useMemo(() => {
    const i = c.feed.findIndex((f) => f.kind === 'stamp' && (f.stamp === 'guilty' || f.stamp === 'notGuilty'));
    return i >= 0 ? c.feed.slice(i + 1).find((f) => f.kind === 'say' && (f.who === c.defendant || f.who === c.plaintiff) && isFriend(f.who)) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.feed.length]);

  useEffect(() => {
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    const k = FILM.on ? 0.86 : 1;
    UI.showOpen = true;
    stop('murmur', 300);
    stop('theme', 500);
    loop('heartbeat', { volume: 0.85, fadeMs: 400 });
    play('swell', { volume: 0.7 });
    let t = 1300 * k;
    at(t, () => setPhase('count'));
    open.forEach((v, i) => {
      t += 430 * k;
      at(t, () => {
        setShown(i + 1);
        play('tick', { rate: 1 + i * 0.07 });
        play(v.guilty ? 'voteGuilty' : 'voteNot', { volume: 0.7 });
        haptic('tap');
      });
    });
    t += 700 * k;
    at(t, () => {
      setPhase('sealed');
      play('drumroll', { volume: 0.9 });
      dim.value = withTiming(1, { duration: 600 });
    });
    // three sealed ballots, timed so the last lands as the roll cuts out
    const gaps = sealed.length === 3 ? [900, 1050, 1500] : sealed.map(() => 3400 / Math.max(1, sealed.length));
    sealed.forEach((v, i) => {
      t += gaps[i];
      at(t, () => {
        setShown(open.length + i + 1);
        setBubble(v);
        play(v.guilty ? 'voteGuilty' : 'voteNot');
        play('tick', { rate: 1.3 + i * 0.12 });
        haptic('thud');
      });
    });
    t += 420;
    at(t, () => {
      setPhase('hush');
      setBubble(null);
      stop('heartbeat', 80);
      stop('drumroll', 60);
      gavel.value = withSequence(withTiming(-1, { duration: 320, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 130, easing: Easing.in(Easing.cubic) }));
    });
    t += 450;
    at(t, () => {
      setPhase('slam');
      play('slam');
      play('gavel', { volume: 0.9 });
      haptic('slam');
      flash.value = withSequence(withTiming(1, { duration: 40 }), withTiming(0, { duration: 420 }));
      play(verdict.guilty ? 'guilty' : 'notguilty', { delayMs: 140 });
      play('gasp', { volume: 0.5, delayMs: 100 });
      if (!verdict.guilty) play('sparkle', { delayMs: 500, volume: 0.6 });
    });
    t += 1900;
    at(t, () => setPhase('after'));
    return () => {
      UI.showOpen = false;
      timers.current.forEach(clearTimeout);
      stop('heartbeat', 100);
      stop('drumroll', 100);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  // wind-up (-1): the judge rises; strike (+1): he comes down hard
  const gavelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: gavel.value < 0 ? gavel.value * 16 : gavel.value * 5 }, { rotate: `${gavel.value < 0 ? gavel.value * 7 : gavel.value * -3}deg` }, { scale: 1 + Math.abs(Math.min(0, gavel.value)) * 0.12 }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value * 0.55 }));
  const slammed = phase === 'slam' || phase === 'after' || phase === 'sentence';
  const thump = useThump(slammed, 3.4);

  const defMood: Mood = !slammed ? (phase === 'sealed' || phase === 'hush' ? 'guilty' : 'sus') : verdict.guilty ? 'shocked' : 'happy';
  const plaMood: Mood = !slammed ? 'angry' : verdict.guilty ? 'smug' : 'shocked';
  const panelW = (W - 32 - 12) / 2;
  const jurorSize = Math.min(50, Math.floor((W - 24) / all.length) - 8);
  const stageSize = pick3(138, 116, 92);
  const burstSize = pick3(Math.min(W * 0.74, 312), 250, 196);

  const toSentence = () => {
    setPhase('sentence');
    play('swell', { volume: 0.6 });
    play('gavel3', { volume: 0.7, delayMs: 150 });
  };
  const close = () => {
    revealSentence(c.id);
    loop('murmur', { volume: 0.16, fadeMs: 800 });
    onClose();
  };

  return (
    <Animated.View entering={FadeIn.duration(260)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: '#120E22', zIndex: 50 }]}>
      <Beam side={-1} />
      <Beam side={1} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, dimStyle]} />

      {phase !== 'sentence' ? (
        <View style={{ flex: 1, paddingTop: ins.top + pick3(54, 40, 20) - Math.min(ins.top, 30), paddingHorizontal: 16 }}>
          <Animated.View entering={FadeInDown.springify().mass(1).stiffness(100).damping(12)} style={{ alignItems: 'center' }}>
            <T v="label" color={C.yellow}>
              {docketNo(c)} · {caseTitle(c)}
            </T>
            <T v="display" size={pick3(42, 38, 30)} color={C.white} center style={{ marginTop: 2 }}>
              THE VERDICT
            </T>
            <View style={{ backgroundColor: C.yellow, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, marginTop: 6, borderWidth: 2.5, borderColor: C.ink }}>
              <T v="black" size={13}>
                {c.charge}
              </T>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(500).springify().mass(1).stiffness(100).damping(13)} style={{ flexDirection: 'row', gap: 12, marginTop: pick3(22, 16, 10) }}>
            <ScorePanel labelText="Guilty" n={g} color={C.red} lit={slammed && verdict.guilty} w={panelW} numSize={pick3(68, 58, 44)} />
            <ScorePanel labelText="Not guilty" n={n} color={C.green} lit={slammed && !verdict.guilty} w={panelW} numSize={pick3(68, 58, 44)} />
          </Animated.View>

          <Animated.View entering={FadeIn.delay(900)} style={{ flexDirection: 'row', justifyContent: 'center', marginTop: pick3(20, 14, 10), gap: 2 }}>
            {all.map((v, i) => (
              <JurorDot key={v.by} id={v.by} size={jurorSize} state={i < shown ? (v.guilty ? 'g' : 'n') : i >= open.length ? 'sealed' : 'wait'} big={bubble?.by === v.by} />
            ))}
          </Animated.View>
          <View style={{ height: 22, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
            {phase === 'sealed' || phase === 'hush' ? (
              <Animated.View entering={ZoomIn.duration(200)}>
                <T v="label" color={C.yellow}>
                  {phase === 'hush' ? 'The court will rise' : secret ? `Opening ${sealed.length} sealed ballot${sealed.length === 1 ? '' : 's'}` : `And the last ${sealed.length === 1 ? 'vote' : `${sealed.length} votes`}`}
                </T>
              </Animated.View>
            ) : phase === 'count' ? (
              <T v="label" color={C.muted}>
                Counting the votes
              </T>
            ) : null}
          </View>

          {/* centre stage */}
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 }}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              {!slammed && !compact ? (
                <Animated.View entering={FadeIn.delay(900).duration(400)} exiting={FadeOut.duration(120)} style={{ marginTop: 34 }}>
                  <ScalesArt size={mid ? 104 : Math.min(150, H * 0.16)} tilt={Math.max(-1, Math.min(1, (n - g) / 2.2))} />
                </Animated.View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
              <View style={{ alignItems: 'center', opacity: slammed ? 1 : 0.7 }}>
                <Face id={c.plaintiff} look={S.you.look} size={stageSize * 0.56} mood={plaMood} />
                <T v="label" color={C.muted} style={{ marginTop: 4 }}>
                  {label(c.plaintiff)}
                </T>
              </View>
              <View style={{ alignItems: 'center' }}>
                <View style={{ position: 'absolute', top: -14, width: stageSize + 44, height: stageSize + 44, borderRadius: stageSize, backgroundColor: 'rgba(255,200,61,0.16)' }} />
                <Face id={c.defendant} look={S.you.look} size={stageSize} mood={defMood} />
                <View style={{ backgroundColor: C.ink, borderRadius: 999, borderWidth: 2.5, borderColor: C.yellow, paddingHorizontal: 10, paddingVertical: 2, marginTop: -10 }}>
                  <T v="black" size={12} color={C.yellow}>
                    THE ACCUSED · {label(c.defendant).toUpperCase()}
                  </T>
                </View>
              </View>
              {/* His Honour, who does the actual banging */}
              <View style={{ width: stageSize * 0.62, alignItems: 'center' }}>
                <Animated.View style={gavelStyle}>
                  <Judge size={stageSize * 0.84} pose={phase === 'hush' || phase === 'slam' ? 'bang' : slammed ? 'pleased' : phase === 'sealed' ? 'stern' : 'idle'} />
                </Animated.View>
              </View>
            </View>

            {bubble ? (
              <Animated.View key={bubble.by} entering={ZoomIn.springify().mass(1).stiffness(100).damping(12)} style={{ position: 'absolute', top: 0, left: 8, right: 8, alignItems: 'center' }}>
                <View style={{ backgroundColor: C.card, borderRadius: 16, borderWidth: OUTLINE, borderColor: bubble.guilty ? C.red : C.green, paddingHorizontal: 12, paddingVertical: 8, maxWidth: W - 48 }}>
                  <T v="label" color={bubble.guilty ? C.red : C.green}>
                    {speakerName(bubble.by)} · {bubble.guilty ? 'guilty' : 'not guilty'}
                  </T>
                  <T v="bold" size={14.5}>
                    {bubble.text}
                  </T>
                </View>
              </Animated.View>
            ) : null}

            {slammed ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: pick3(-26, -24, -18), bottom: stageSize * pick3(1.12, 1.1, 1.12), alignItems: 'center', justifyContent: 'center', zIndex: 5 }}>
                <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, thump.style]}>
                  <View style={{ position: 'absolute' }}>
                    <Burst size={burstSize} color={verdict.guilty ? C.red : C.green} />
                  </View>
                  <View style={{ transform: [{ rotate: '-7deg' }], alignItems: 'center' }}>
                    <T v="display" size={verdict.guilty ? pick3(52, 42, 33) : pick3(36, 29, 23)} color={C.white} center style={{ textShadowColor: C.ink, textShadowOffset: { width: 0, height: 5 }, textShadowRadius: 0, letterSpacing: 1 }}>
                      {verdict.guilty ? 'GUILTY' : 'NOT GUILTY'}
                    </T>
                    <View style={{ backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 2 }}>
                      <T v="black" size={14} color={C.white}>
                        {Math.max(verdict.g, verdict.n)} – {Math.min(verdict.g, verdict.n)} · {verdict.guilty ? 'as charged' : verdict.g === verdict.n ? 'hung jury, goes free' : isYouWord(c.defendant) ? 'you walk free' : 'walks free'}
                      </T>
                    </View>
                  </View>
                </Animated.View>
              </View>
            ) : null}
          </View>

          <View style={{ minHeight: pick3(132, 124, 100), justifyContent: 'flex-end', paddingBottom: Math.max(ins.bottom + 4, pick3(22, 18, 12)), gap: 10 }}>
            {phase === 'after' ? (
              <Animated.View entering={FadeInUp.springify().mass(1).stiffness(100).damping(14)} style={{ gap: 10 }}>
                {verdict.guilty ? (
                  <Btn label="HEAR THE SENTENCE" icon="scroll" size="xl" color={C.yellow} wide filmId="sentence-go" onPress={toSentence} />
                ) : (
                  <>
                    <Btn label="SHARE THE VERDICT" icon="share" size="lg" color={C.yellow} wide onPress={() => { close(); onShare(); }} />
                    <Btn label="Back to court" size="md" color={C.ink2} textColor={C.white} wide filmId="show-close" onPress={close} />
                  </>
                )}
              </Animated.View>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, paddingTop: ins.top + pick3(60, 44, 22) - Math.min(ins.top, 30), paddingHorizontal: 18 }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.springify().mass(1).stiffness(100).damping(13)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Judge size={pick3(124, 108, 84)} pose={typedDone ? 'pleased' : 'bang'} />
            <View style={{ flex: 1, marginBottom: 18 }}>
              <Card style={{ padding: 11 }} radius={16}>
                <T v="bold" size={14.5}>
                  {sentenceIntro}
                </T>
              </Card>
            </View>
          </Animated.View>
          <Animated.View entering={FlipInXDown.delay(450).springify().mass(1).stiffness(100).damping(13)} style={{ marginTop: 14 }}>
            <Card color={C.paper} style={{ padding: 18, paddingBottom: 26 }}>
              <T v="label" color={C.muted}>
                The sentence · {label(c.defendant)} {isYouWord(c.defendant) ? 'are' : 'is'} hereby ordered
              </T>
              <T v="display" size={pick3(27, 25, 22)} style={{ marginTop: 4 }}>
                {c.sentence?.title}
              </T>
              <View style={{ height: 3, backgroundColor: C.ink, borderRadius: 2, marginVertical: 10, width: 60 }} />
              <SentenceText text={c.sentence?.text ?? ''} onDone={() => { setTypedDone(true); play('stamp'); haptic('thud'); }} />
              {typedDone ? (
                <Animated.View entering={ZoomIn.springify().mass(1).stiffness(100).damping(9)} style={{ position: 'absolute', right: 12, bottom: -12 }}>
                  <View style={{ backgroundColor: C.paper, borderRadius: 10 }}>
                    <Stamp text="SO ORDERED" size={17} rotate={-6} color={C.violet} />
                  </View>
                </Animated.View>
              ) : null}
            </Card>
          </Animated.View>
          {typedDone && reaction ? (
            <Animated.View entering={FadeInDown.delay(250).springify().mass(1).stiffness(100).damping(14)} style={{ flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8, marginTop: 22 }}>
              <Face id={reaction.who as PersonId} look={S.you.look} size={58} mood={reaction.who === c.defendant ? 'sad' : 'smug'} />
              <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 16, borderBottomRightRadius: 5, borderWidth: 2.5, borderColor: C.ink, padding: 10 }}>
                <T v="label" color={C.muted}>
                  {speakerName(reaction.who)}
                </T>
                <T v="bold" size={14.5}>
                  {reaction.text}
                </T>
              </View>
            </Animated.View>
          ) : null}
          {typedDone ? (
            <Animated.View entering={SlideInLeft.delay(750).springify().mass(1).stiffness(100).damping(15)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
              <Bailiff size={74} mood="stern" />
              <View style={{ flex: 1, backgroundColor: C.ink2, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink3, padding: 10 }}>
                <T v="label" color={C.green}>
                  Bailiff Mo
                </T>
                <T v="bold" size={13.5} color={C.white}>
                  {!isFriend(c.defendant) ? 'I will be along to check. Eventually. No rush. I am a snail.' : `I will see that ${label(c.defendant)} serves it. I am slow. I am also inevitable.`}
                </T>
              </View>
            </Animated.View>
          ) : null}
          </ScrollView>
          {typedDone ? (
            compact ? (
              <Animated.View entering={FadeInUp.delay(1100)} style={{ flexDirection: 'row', gap: 10, paddingTop: 8, paddingBottom: Math.max(ins.bottom + 4, 12) }}>
                <Btn label="Back" size="md" color={C.ink2} textColor={C.white} style={{ flex: 1 }} filmId="show-close" onPress={close} />
                <Btn label="SHARE" icon="share" size="md" color={C.yellow} style={{ flex: 1 }} filmId="show-share" onPress={() => { close(); onShare(); }} />
              </Animated.View>
            ) : (
              <Animated.View entering={FadeInUp.delay(1100)} style={{ gap: 10, paddingTop: 8, paddingBottom: Math.max(ins.bottom + 4, 22) }}>
                <Btn label="SHARE THE VERDICT" icon="share" size="lg" color={C.yellow} wide filmId="show-share" onPress={() => { close(); onShare(); }} />
                <Btn label="Back to court" size="md" color={C.ink2} textColor={C.white} wide filmId="show-close" onPress={close} />
              </Animated.View>
            )
          ) : null}
        </View>
      )}

      {slammed && phase !== 'sentence' ? <Confetti width={W} height={H} burst count={54} colors={verdict.guilty ? [C.red, C.yellow, C.white, C.orange] : [C.green, C.yellow, C.white, C.blue]} /> : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.white }, flashStyle]} />
    </Animated.View>
  );
}

function SentenceText({ text, onDone }: { text: string; onDone: () => void }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 900);
    return () => clearTimeout(t);
  }, []);
  if (!go) return <T v="bold" size={17} color="transparent">{text}</T>;
  return <Typed text={text} onDone={onDone} />;
}
