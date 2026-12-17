import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { Gavel, Judge, type JudgePose } from '@/art/Judge';
import { loop, sfx } from '@/audio/sfx';
import { JUDGE } from '@/data/lines';
import { caseNo, fill, nameOf } from '@/engine/text';
import type { Mood, PersonId, Vote } from '@/engine/types';
import { chargeTitle, computeVerdict, crimeOf, revealVerdict, sentenceWheel } from '@/engine/world';
import { getWorld, IS_FILM, mutate } from '@/store/store';
import { FaceOf } from '@/ui/CaseBits';
import { flashScreen, haptic } from '@/ui/feedback';
import { Btn, ND, PopIn, Rise, SlamStamp, Txt } from '@/ui/kit';
import { Confetti, SentenceWheel, Spotlights, VoteCard } from '@/ui/Show';
import { C } from '@/ui/theme';
import { holdToasts } from '@/ui/Toast';

type Phase = 'intro' | 'cards' | 'drum' | 'slam' | 'after' | 'wheel' | 'landed';

/** Order the votes so the result stays in doubt as long as possible: the deciding vote comes last. */
function suspenseOrder(votes: [PersonId, Vote][], verdict: Vote): [PersonId, Vote][] {
  const win = votes.filter(([, v]) => v === verdict);
  const lose = votes.filter(([, v]) => v !== verdict);
  const out: [PersonId, Vote][] = [];
  // alternate, starting with the losing side, winners at the end
  while (win.length || lose.length) {
    if (lose.length) out.push(lose.shift()!);
    if (win.length) out.push(win.shift()!);
  }
  // make sure a winner is last
  if (out.length && out[out.length - 1][1] !== verdict) {
    const i = out.map((x) => x[1]).lastIndexOf(verdict);
    const [x] = out.splice(i, 1);
    out.push(x);
  }
  return out;
}

export default function VerdictScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = getWorld().cases.find((x) => x.id === id);
  const insets = useSafeAreaInsets();
  const { width: winW, height: H } = useWindowDimensions();
  const W = Math.min(winW, 520);
  // shrink the stage on short phones
  const K = Math.max(0.62, Math.min(1, (H - 120) / 800));
  const [phase, setPhase] = useState<Phase>('intro');
  const [flipped, setFlipped] = useState(0);
  const [burst, setBurst] = useState(0);
  const [spinKey, setSpinKey] = useState(0);
  const verdict: Vote = c ? c.verdict ?? computeVerdict(c) : 'guilty';
  // the show is not to be interrupted
  useFocusEffect(
    useCallback(() => {
      holdToasts(true);
      return () => holdToasts(false);
    }, []),
  );
  const guilty = verdict === 'guilty';
  const order = useMemo(() => (c ? suspenseOrder(Object.entries(c.votes) as [PersonId, Vote][], verdict) : []), [c, verdict]);
  const wheel = useMemo(() => (c ? sentenceWheel(getWorld(), c) : null), [c]);
  const zoom = useRef(new Animated.Value(0)).current;
  const gavel = useRef(new Animated.Value(0)).current; // 0 rest, 1 raised, 2 slammed
  const bg = useRef(new Animated.Value(0)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const at = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const g = order.slice(0, flipped).filter(([, v]) => v === 'guilty').length;
  const n = flipped - g;

  useEffect(() => {
    if (!c) return;
    if (c.verdictSeen) {
      // re-watching: jump to the end
      setFlipped(order.length);
      setPhase('after');
      gavel.setValue(2);
      bg.setValue(1);
      return;
    }
    loop('tension_loop', true, 0.8);
    at(1100, () => {
      setPhase('cards');
      sfx('whoosh');
    });
    // flip the cards, speeding up, with a pause before the deciding vote
    let t = 2000;
    order.forEach((_, i) => {
      const last = i === order.length - 1;
      if (last) t += 650;
      const ii = i;
      at(t, () => {
        setFlipped(ii + 1);
        sfx(order[ii][1] === 'guilty' ? 'vote_guilty' : 'vote_ng');
        haptic(last ? 'medium' : 'light');
      });
      t += Math.max(520, 880 - i * 90);
    });
    t += 500;
    at(t, () => {
      loop('tension_loop', false);
      setPhase('drum');
      sfx('drumroll');
      Animated.timing(zoom, { toValue: 1, duration: 2900, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start();
      Animated.timing(gavel, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.cubic), useNativeDriver: ND }).start();
      // a heartbeat that speeds up
      [0, 700, 1300, 1800, 2200, 2500, 2700].forEach((d) => at(t + d - t, () => haptic('light')));
    });
    t += 3000;
    at(t, () => {
      setPhase('slam');
      Animated.timing(gavel, { toValue: 2, duration: 90, easing: Easing.in(Easing.cubic), useNativeDriver: ND }).start();
      sfx(guilty ? 'reveal_guilty' : 'reveal_ng');
      flashScreen(320);
      haptic('heavy');
      setBurst(Date.now() % 100000);
      Animated.timing(bg, { toValue: 1, duration: 500, useNativeDriver: false }).start();
      Animated.spring(zoom, { toValue: 0, useNativeDriver: ND, speed: 8, bounciness: 6 }).start();
      mutate((w) => revealVerdict(w, c.id, Date.now()));
    });
    at(t + 900, () => sfx(guilty ? 'crowd_ooh' : 'confetti', { volume: 0.9 }));
    at(t + 1300, () => setPhase('after'));
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      loop('tension_loop', false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!c || !wheel) return null;
  const crime = crimeOf(c);
  const youWon = (c.plaintiff === 'you' && guilty) || (c.defendant === 'you' && !guilty);
  const stageColor = bg.interpolate({ inputRange: [0, 1], outputRange: [C.stage, guilty ? '#5A1410' : '#0B4A35'] });
  const judgePose: JudgePose = phase === 'drum' ? 'stern' : phase === 'slam' || phase === 'after' ? (guilty ? 'stern' : 'pleased') : phase === 'wheel' || phase === 'landed' ? 'smug' : 'sleepy';
  const cardW = Math.min(76, (W - 40 - (order.length - 1) * 8) / Math.max(order.length, 1));
  const verdictLine = fill(pick(guilty ? JUDGE.verdictGuilty : JUDGE.verdictNotGuilty, c.no), { def: c.defendant, pla: c.plaintiff, thing: crime.thing });
  const s = wheel.options[wheel.land];
  const lastVote = flipped > 0 ? order[flipped - 1][1] : null;
  const ended = phase === 'slam' || phase === 'after';
  const defMood: Mood = ended ? (guilty ? 'shocked' : 'happy') : phase === 'drum' ? 'sad' : lastVote === 'guilty' ? 'shocked' : lastVote === 'not_guilty' ? 'smug' : 'neutral';
  const plaMood: Mood = ended ? (guilty ? 'smug' : 'sad') : phase === 'drum' ? 'neutral' : lastVote === 'guilty' ? 'smug' : lastVote === 'not_guilty' ? 'angry' : 'neutral';

  const startWheel = () => {
    setPhase('wheel');
    sfx('whoosh');
    at(500, () => setSpinKey(Date.now() % 100000));
  };

  return (
    <Animated.View style={{ flex: 1, backgroundColor: stageColor, paddingTop: insets.top, overflow: 'hidden' }}>
      <StatusBar style="light" />
      <Spotlights width={W} height={H} color={phase === 'after' || phase === 'slam' ? (guilty ? '#FFB3A8' : '#B5FFD9') : '#FFF6D8'} />

      {/* top line */}
      <View style={{ alignItems: 'center', marginTop: 10, paddingHorizontal: 20 }}>
        <Txt v="type" size={13} color={C.paper} style={{ opacity: 0.7 }}>
          {caseNo(c.no)} · {nameOf(c.plaintiff)} v. {nameOf(c.defendant)}
        </Txt>
        <Txt v="black" size={15} color={C.mustard} center numberOfLines={1}>
          {chargeTitle(c)}
        </Txt>
      </View>

      {phase !== 'wheel' && phase !== 'landed' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          {/* the judge and the gavel */}
          <Animated.View
            style={{
              marginTop: 14,
              alignItems: 'center',
              transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }, { translateY: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, 26] }) }],
            }}>
            <View style={{ width: 240 * K, height: 206 * K, alignItems: 'center' }}>
              <Judge size={200 * K} pose={judgePose} />
              <Animated.View
                style={{
                  position: 'absolute',
                  right: -22 * K,
                  top: 96 * K,
                  width: 100,
                  height: 100,
                  transform: [
                    { translateX: 50 },
                    { translateY: 50 },
                    { rotate: gavel.interpolate({ inputRange: [0, 1, 2], outputRange: ['0deg', '42deg', '-82deg'] }) },
                    { translateX: -50 },
                    { translateY: -50 },
                  ],
                }}>
                <Gavel size={100} />
              </Animated.View>
            </View>
            <View style={{ width: 300, height: 22, backgroundColor: C.wood, borderWidth: 2.5, borderColor: C.ink, borderRadius: 5, marginTop: -8 }} />
          </Animated.View>

          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%' }}>
            {phase === 'intro' ? (
              <Rise style={{ paddingHorizontal: 30 }}>
                <Txt v="display" size={34} color={C.paper} center lh={40}>
                  THE JURY HAS{'\n'}REACHED A VERDICT
                </Txt>
              </Rise>
            ) : null}

            {(phase === 'cards' || phase === 'drum') && (
              <View style={{ alignItems: 'center' }}>
                {phase === 'cards' ? (
                  <Tally g={g} n={n} />
                ) : (
                  <Rise from={-10}>
                    <Txt v="display" size={40} color={C.mustard} center lh={46}>
                      THE VERDICT{'\n'}IS…
                    </Txt>
                  </Rise>
                )}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 18, opacity: phase === 'drum' ? 0.3 : 1 }}>
                  {order.map(([who, v], i) => (
                    <PopIn key={who} delay={i * 70}>
                      <VoteCard who={who} vote={v} flipped={i < flipped} w={cardW} />
                    </PopIn>
                  ))}
                </View>
              </View>
            )}

            {(phase === 'slam' || phase === 'after') && (
              <View style={{ alignItems: 'center', width: '100%' }}>
                <SlamStamp text={guilty ? 'Guilty' : 'Not guilty'} color={guilty ? '#FF5A42' : '#3FE0A5'} size={guilty ? Math.min(72, W / 5.9) : Math.min(54, W / 10.2)} rotate={-9} quiet />
                {phase === 'after' ? (
                  <Rise style={{ paddingHorizontal: 26, marginTop: 18 }}>
                    <Txt v="bold" size={19} color={C.paper} center lh={25}>
                      “{verdictLine}”
                    </Txt>
                    <Txt v="type" size={12} color={C.paper} center style={{ opacity: 0.6, marginTop: 4 }}>
                      — Judge Roo{youWon ? '' : ', unmoved'}
                    </Txt>
                  </Rise>
                ) : null}
              </View>
            )}
          </View>

          {/* the parties, sweating */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', width: '100%', paddingHorizontal: 26, marginBottom: 8 }}>
            <Party id={c.defendant} label="Defendant" mood={defMood} beat={flipped} size={104 * K} />
            <View style={{ alignItems: 'center', paddingBottom: 24 }}>
              {phase === 'after' || phase === 'slam' ? (
                <Txt v="display" size={30} color={C.paper}>
                  {g}–{n}
                </Txt>
              ) : (
                <Txt v="display" size={22} color={C.paper} style={{ opacity: 0.6 }}>
                  v.
                </Txt>
              )}
            </View>
            <Party id={c.plaintiff} label="Plaintiff" mood={plaMood} beat={flipped} size={104 * K} />
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', paddingTop: 8 }}>
          <Rise style={{ paddingHorizontal: 24 }}>
            <Txt v="display" size={28} color={C.paper} center>
              SENTENCING
            </Txt>
            <Txt v="bold" size={15} color={C.paper} center style={{ opacity: 0.8 }}>
              {fill(pick(JUDGE.sentencePreamble, c.no), { def: c.defendant, pla: c.plaintiff })}
            </Txt>
          </Rise>
          <View style={{ marginTop: 10 }}>
            <SentenceWheel
              options={wheel.options}
              land={wheel.land}
              size={Math.min(W - 70, 340, H < 760 ? H * 0.36 : H * 0.42)}
              spinKey={spinKey}
              onLanded={() => {
                sfx('wheel_land');
                haptic('success');
                setBurst(Date.now() % 100000);
                setPhase('landed');
              }}
            />
          </View>
          {phase === 'landed' ? (
            <PopIn style={{ marginHorizontal: 18, marginTop: -6 }}>
              <View style={{ backgroundColor: C.card, borderWidth: 2.5, borderColor: C.ink, borderRadius: 18, padding: 14 }}>
                <Txt v="black" size={11} color={C.red} upper spacing={1.6}>
                  {c.defendant === 'you' ? 'You are' : `${nameOf(c.defendant)} is`} sentenced to
                </Txt>
                <Txt v="black" size={H < 760 ? 16 : 19} lh={H < 760 ? 20 : 24} style={{ marginTop: 2 }}>
                  {fill(s.text, { pla: c.plaintiff, def: c.defendant, thing: crime.thing })}
                </Txt>
                <Txt v="type" size={12} color={C.ink2} style={{ marginTop: 6 }}>
                  DUE WITHIN {s.hours} HOURS · PROOF REQUIRED
                </Txt>
              </View>
            </PopIn>
          ) : null}
        </View>
      )}

      <Confetti width={W} height={H} burstKey={burst} fries={crime.category === 'food'} />

      {/* actions */}
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 18, gap: 10 }}>
        {phase === 'after' && guilty && !c.sentence?.servedAt && c.status !== 'appealing' && !(c.verdictSeen && c.status !== 'sentenced') ? (
          <PopIn delay={300}>
            <Btn label="Sentencing →" size="xl" color={C.mustard} full filmId="to-sentencing" onPress={startWheel} sound="boing" hapticKind="medium" />
          </PopIn>
        ) : null}
        {phase === 'after' && (!guilty || c.status !== 'sentenced') ? (
          <PopIn delay={300}>
            <Btn label="Back to the case" size="lg" color={C.card} full onPress={() => router.back()} />
          </PopIn>
        ) : null}
        {phase === 'landed' ? (
          <PopIn delay={500}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn label="Share" size="lg" color={C.mustard} style={{ flex: 1 }} full filmId="verdict-share" onPress={() => router.replace(`/share/${c.id}`)} />
              <Btn label="Done" size="lg" color={C.card} style={{ flex: 1 }} full filmId="verdict-done" onPress={() => router.back()} />
            </View>
          </PopIn>
        ) : null}
      </View>

      {phase !== 'after' && phase !== 'landed' && phase !== 'wheel' && !IS_FILM ? (
        <Pressable
          onPress={() => {
            timers.current.forEach(clearTimeout);
            timers.current = [];
            loop('tension_loop', false);
            setFlipped(order.length);
            mutate((w) => revealVerdict(w, c.id, Date.now()));
            gavel.setValue(2);
            zoom.setValue(0);
            bg.setValue(1);
            sfx(guilty ? 'gavel' : 'fanfare');
            haptic('heavy');
            setBurst(Date.now() % 100000);
            setPhase('after');
          }}
          style={{ position: 'absolute', top: insets.top + 8, right: 12, padding: 8 }}>
          <Txt v="black" size={12} color={C.paper} style={{ opacity: 0.5 }} upper spacing={1}>
            skip
          </Txt>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

function pick(a: string[], n: number) {
  return a.length ? a[n % a.length] : '';
}

function Party({ id, label, mood, beat, size = 104 }: { id: PersonId; label: string; mood: Mood; beat: number; size?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!beat) return;
    a.setValue(1);
    Animated.spring(a, { toValue: 0, useNativeDriver: ND, speed: 14, bounciness: 16 }).start();
  }, [beat, a]);
  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={{ transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }] }}>
        <FaceOf id={id} size={size} mood={mood} bg={C.card} />
      </Animated.View>
      <Txt v="black" size={15} color={C.paper} style={{ marginTop: 4 }}>
        {nameOf(id)}
      </Txt>
      <Txt v="type" size={11} color={C.paper} style={{ opacity: 0.6 }}>
        {label.toUpperCase()}
      </Txt>
    </View>
  );
}

function Tally({ g, n }: { g: number; n: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Counter label="Guilty" value={g} color={C.red} />
      <Txt v="display" size={22} color={C.paper}>
        –
      </Txt>
      <Counter label="Not guilty" value={n} color={C.green} />
    </View>
  );
}

function Counter({ label, value, color }: { label: string; value: number; color: string }) {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    a.setValue(1.5);
    Animated.spring(a, { toValue: 1, useNativeDriver: ND, speed: 20, bounciness: 14 }).start();
  }, [value, a]);
  return (
    <View style={{ alignItems: 'center', width: 110 }}>
      <Animated.View style={{ transform: [{ scale: a }], width: 74, height: 74, borderRadius: 16, backgroundColor: color, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="display" size={42} color={C.white} lh={48}>
          {value}
        </Txt>
      </Animated.View>
      <Txt v="black" size={12} color={C.paper} upper spacing={1.4} style={{ marginTop: 6 }}>
        {label}
      </Txt>
    </View>
  );
}
