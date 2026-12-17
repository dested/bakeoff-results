import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';
import { Emblem } from '@/art/Logo';
import { Icon } from '@/art/icons';
import { Judge } from '@/art/Judge';
import { Stamp } from '@/art/Stamp';
import { haptics, music, sfx } from '@/audio';
import { fill } from '@/content/fill';
import { CONTENT } from '@/content';
import { CAST } from '@/data/cast';
import { revealOrder } from '@/engine/court';
import { Rng } from '@/engine/rng';
import { ms } from '@/film/flag';
import type { CaseRec, Vote } from '@/store/model';
import { C, F } from '@/theme';
import type { Mood } from '@/types';
import { setVerdictLock } from './lock';
import { Btn } from './Btn';
import { Confetti } from './Confetti';
import { Person } from './Person';
import { Pop } from './Pop';
import { Slam } from './Slam';
import { T } from './T';
import { Tap } from './Tap';

type YouOutcome = 'win' | 'lose' | 'neutral';

function Ballot({ v, flipped, name, w, h }: { v: Vote; flipped: boolean; name: string; w: number; h: number }) {
  const sx = useSharedValue(1);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!flipped) return;
    sx.value = withTiming(0, { duration: ms(90), easing: Easing.in(Easing.quad) });
    const t = setTimeout(() => {
      setShown(true);
      sx.value = withSpring(1, { damping: 9, stiffness: 320 });
    }, ms(95));
    return () => clearTimeout(t);
  }, [flipped]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleX: sx.value }] }));
  const guilty = v.vote === 'guilty';
  return (
    <Animated.View style={[{ width: w, height: h }, st]}>
      {shown ? (
        <View
          style={{
            flex: 1, borderRadius: 14, borderWidth: 3, borderColor: C.ink, backgroundColor: guilty ? '#FF8A80' : '#7FE3B3', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4,
            boxShadow: `0px 3px 0px 0px ${C.ink}`,
          }}
        >
          <View style={{ position: 'absolute', top: 2 }}>
            <Person id={v.juror} size={Math.min(w - 20, h - 46)} mood={v.mood} />
          </View>
          <T f="uiHeavy" size={12} color={C.ink} lh={13}>
            {name}
          </T>
          <T f="display" size={11} color={guilty ? C.red2 : C.green2} lh={13}>
            {guilty ? 'GUILTY' : 'NOT GUILTY'}
          </T>
        </View>
      ) : (
        <View style={{ flex: 1, borderRadius: 14, borderWidth: 3, borderColor: C.gold, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 3px 0px 0px ${C.plum0}` }}>
          <Emblem size={Math.min(w, h) * 0.55} />
        </View>
      )}
    </Animated.View>
  );
}

function GavelDrop() {
  const r = useSharedValue(-62);
  const y = useSharedValue(-90);
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withSequence(withTiming(1, { duration: 40 }), withDelay(ms(520), withTiming(0, { duration: ms(380) })));
    r.value = withTiming(14, { duration: ms(150), easing: Easing.in(Easing.cubic) });
    y.value = withTiming(0, { duration: ms(150), easing: Easing.in(Easing.cubic) });
  }, []);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }, { rotate: `${r.value}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', alignSelf: 'center', top: 150, zIndex: 5 }, st]}>
      <Icon name="gavel" size={190} color={C.gold} />
    </Animated.View>
  );
}

function Rays({ size }: { size: number }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withRepeat(withTiming(360, { duration: 22000, easing: Easing.linear }), -1);
  }, []);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  const wedges = useMemo(
    () =>
      Array.from({ length: 10 }).map((_, i) => {
        const a0 = (i / 10) * Math.PI * 2;
        const a1 = a0 + Math.PI / 10;
        const R = size;
        return `${size / 2},${size / 2} ${size / 2 + Math.cos(a0) * R},${size / 2 + Math.sin(a0) * R} ${size / 2 + Math.cos(a1) * R},${size / 2 + Math.sin(a1) * R}`;
      }),
    [size],
  );
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, left: 0, top: 0 }, st]}>
      <Svg width={size} height={size}>
        {wedges.map((pts, i) => (
          <Polygon key={i} points={pts} fill="#FFC83D" opacity={0.07} />
        ))}
      </Svg>
    </Animated.View>
  );
}

export function VerdictMoment({
  c, nameOf, youOutcome, onDone, replay,
}: { c: CaseRec; nameOf: (id: string) => string; youOutcome: YouOutcome; onDone: () => void; replay?: boolean }) {
  const { width: winW, height: H } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const votes = c.votes ?? [];
  const verdict = c.verdict!;
  const order = useMemo(() => revealOrder(votes, new Rng(c.id + ':order')), [c.id]);
  const [flippedN, setFlippedN] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'flip' | 'finds' | 'slam' | 'after'>('intro');
  const [caption, setCaption] = useState<{ vote: Vote; key: number } | null>(null);
  const [judgeMood, setJudgeMood] = useState<Mood>('neutral');
  const [burst, setBurst] = useState(0);
  const [title, setTitle] = useState('');
  const flipOrder = useRef(order);
  const alive = useRef(true);
  const zoom = useSharedValue(1);
  const flash = useSharedValue(0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const gCount = order.slice(0, flippedN).filter((i) => votes[i].vote === 'guilty').length;
  const nCount = flippedN - gCount;

  useEffect(() => {
    setVerdictLock(true);
    return () => setVerdictLock(false);
  }, []);

  useEffect(() => {
    alive.current = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (t: number, fn: () => void) => timers.push(setTimeout(() => alive.current && fn(), t));
    const n = order.length;
    // schedule flips: accelerating, then slow for the last two
    const gaps: number[] = [];
    for (let i = 0; i < n; i++) {
      let g = 720 - i * 60;
      if (i >= n - 2) g = i === n - 1 ? 1500 : 900;
      gaps.push(ms(Math.max(400, g)));
    }
    const start = ms(1100);
    let t = start;
    const flipTimes: number[] = [];
    for (let i = 0; i < n; i++) {
      flipTimes.push(t);
      t += gaps[i];
    }
    const rollMs = flipTimes[n - 1] - start + ms(300);

    music.play(null);
    sfx.play('whoosh');
    setJudgeMood('shock');
    at(ms(120), () => setTitle('THE JURY HAS VOTED'));
    at(start - ms(250), () => {
      setPhase('flip');
      sfx.roll(rollMs, { volume: 0.9 });
    });
    flipTimes.forEach((ft, k) => {
      at(ft, () => {
        setFlippedN(k + 1);
        setCaption({ vote: votes[order[k]], key: k });
        sfx.play('cardFlip');
        haptics.select();
        if (k >= n - 3) haptics.thud();
        if (k === n - 2) {
          sfx.play('heartbeat');
          zoom.value = withTiming(1.04, { duration: ms(900) });
        }
        if (k === n - 1) {
          zoom.value = withTiming(1.08, { duration: ms(700) });
        }
      });
    });
    const lastFlip = flipTimes[n - 1];
    at(lastFlip + ms(520), () => {
      sfx.play('cymbal');
      setPhase('finds');
      setJudgeMood(verdict.guilty ? 'angry' : 'proud');
      setTitle(verdict.guilty ? 'THE COURT FINDS...' : 'THE COURT FINDS...');
    });
    const slamAt = lastFlip + ms(520) + ms(1750);
    at(slamAt, () => {
      setPhase('slam');
      flash.value = withSequence(withTiming(1, { duration: 40 }), withTiming(0, { duration: 420 }));
      zoom.value = withSequence(withTiming(0.96, { duration: 60 }), withSpring(1, { damping: 7 }));
      sfx.play('gavel');
      haptics.heavy();
    });
    at(slamAt + ms(130), () => {
      sfx.play('stamp');
      haptics.heavy();
      setBurst((b) => b + 1);
      setTitle('');
      if (youOutcome === 'win') {
        sfx.play('fanfare');
        sfx.play('applause');
        haptics.success();
      } else if (youOutcome === 'lose') {
        sfx.play('sadTrombone');
        sfx.play('groan');
        haptics.error();
      } else {
        sfx.play(verdict.guilty ? 'stingGuilty' : 'stingFree');
        sfx.play('ooh');
        haptics.success();
      }
      setJudgeMood(youOutcome === 'lose' ? 'sad' : verdict.guilty ? 'smug' : 'proud');
    });
    at(slamAt + ms(1700), () => setPhase('after'));
    return () => {
      alive.current = false;
      timers.forEach(clearTimeout);
      sfx.stopAll?.();
    };
  }, []);

  const zst = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const fst = useAnimatedStyle(() => ({ opacity: flash.value }));

  const cols = 3;
  const gap = 8;
  const cw = Math.floor((W - 32 - gap * (cols - 1)) / cols);
  const ch = Math.min(cw * 0.92, (H - 560) / 3 + 20);
  const judgeSize = Math.min(150, H * 0.15);
  const guilty = verdict.guilty;
  const margin = `${Math.max(verdict.g, verdict.n - verdict.g)}\u2013${Math.min(verdict.g, verdict.n - verdict.g)}`;
  const winColor = guilty ? C.red : C.green;

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: '#12081C', alignItems: 'center' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: (W - 900) / 2, top: -140, width: 900, height: 900 }}>
        <Rays size={900} />
      </View>
      <Animated.View style={[{ flex: 1, width: '100%', maxWidth: 480, alignItems: 'center', paddingTop: 22 }, zst]}>
        <Pop k={judgeMood} amount={0.08}>
          <Judge mood={judgeMood} size={judgeSize} />
        </Pop>
        <View style={{ height: 34, justifyContent: 'center' }}>
          <T f="display" size={20} color={C.gold} ls={1} center>
            {title}
          </T>
        </View>

        <View style={{ width: W - 32, flexDirection: 'row', flexWrap: 'wrap', gap, marginTop: 6 }}>
          {votes.map((v, i) => (
            <Ballot key={i} v={v} flipped={order.slice(0, flippedN).includes(i)} name={nameOf(v.juror)} w={cw} h={ch} />
          ))}
        </View>

        {/* tally */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 }}>
          <Pop k={gCount} amount={0.3}>
            <View style={{ alignItems: 'center', minWidth: 110, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.red, borderWidth: 3, borderColor: C.ink }}>
              <T f="display" size={34} color={C.white} lh={36}>
                {gCount}
              </T>
              <T f="uiHeavy" size={12} color={C.white} ls={1} lh={13}>
                GUILTY
              </T>
            </View>
          </Pop>
          <Pop k={nCount} amount={0.3}>
            <View style={{ alignItems: 'center', minWidth: 110, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.green, borderWidth: 3, borderColor: C.ink }}>
              <T f="display" size={34} color={C.ink} lh={36}>
                {nCount}
              </T>
              <T f="uiHeavy" size={12} color={C.ink} ls={1} lh={13}>
                NOT GUILTY
              </T>
            </View>
          </Pop>
        </View>

        {/* caption: the juror who just flipped can't resist commenting */}
        <View style={{ height: 70, width: W - 32, justifyContent: 'center', marginTop: 10 }}>
          {caption && phase === 'flip' ? (
            <Pop k={caption.key} amount={0.06} onMount>
              <View style={{ backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ backgroundColor: caption.vote.juror === 'you' ? C.gold : CAST[caption.vote.juror as keyof typeof CAST]?.color ?? C.gold, borderRadius: 10, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <T f="uiHeavy" size={12} color={C.ink}>
                    {nameOf(caption.vote.juror)}
                  </T>
                </View>
                <T f="uiBold" size={14} color={C.ink} style={{ flex: 1 }} numberOfLines={2}>
                  {caption.vote.comment || (caption.vote.vote === 'guilty' ? 'Guilty.' : 'Not guilty.')}
                </T>
              </View>
            </Pop>
          ) : null}
        </View>
      </Animated.View>

      {/* the slam */}
      {phase === 'slam' ? <GavelDrop /> : null}
      {phase === 'slam' || phase === 'after' ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: H * 0.3, alignItems: 'center' }}>
          <Slam rot={guilty ? -7 : 6} from={3.6}>
            <Stamp text={guilty ? 'GUILTY' : 'NOT GUILTY'} color={winColor} width={Math.min(W - 24, 360)} />
          </Slam>
        </View>
      ) : null}

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFF' }, fst]} />
      {burst > 0 ? <Confetti kind={youOutcome === 'lose' || (youOutcome === 'neutral' && guilty) ? 'ash' : 'party'} w={W} h={H} burstKey={burst} count={54} /> : null}

      {phase === 'after' ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 28, maxWidth: 448, alignSelf: 'center', width: W - 32 }}>
          <Btn label={replay ? 'Done' : guilty ? 'Hear the sentence' : 'Hear the ruling'} size="lg" tone="gold" film="verdict.continue" onPress={() => onDoneRef.current()} />
        </View>
      ) : null}
    </View>
  );
}
