import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View, Platform } from 'react-native';
import { Confetti, Face, JudgeCat, Seal } from '../../src/art';
import { JUDGE_LINES, byId } from '../../src/data';
import { jurorsFor, pick, rnd, tally } from '../../src/engine';
import { play } from '../../src/sound';
import { useCase, useStore } from '../../src/store';
import { C, SHADOW } from '../../src/theme';
import { BigButton, Dots, Paper, Pill, Press, Rule, Screen, T, VoteBar, haptic } from '../../src/ui';
import { CaseItem } from '../../src/types';
const ND = Platform.OS !== 'web';

type Phase = 'opening' | 'plea' | 'jury' | 'yourvote' | 'reveal' | 'done';

function EvidenceBlock({ c }: { c: CaseItem }) {
  const ev = c.evidence;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 12, padding: 9, marginTop: 10 }}>
      {ev.kind === 'photo' ? <View style={{ width: 40, height: 40, backgroundColor: C.gold, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}><T display size={20} color={C.ink}>◎</T></View> : null}
      {ev.kind === 'draw' ? <View style={{ width: 40, height: 40, backgroundColor: C.paper, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}><T display size={20} color={C.ink}>✎</T></View> : null}
      {ev.kind === 'sentence' ? <View style={{ width: 40, height: 40, backgroundColor: C.gold, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}><T display size={30} color={C.ink}>“</T></View> : null}
      <View style={{ flex: 1 }}>
        <T mono size={8} color={C.gold} style={{ letterSpacing: 1 }}>{ev.caption}</T>
        <T serif size={12.5} color={C.paper} numberOfLines={2} style={{ marginTop: 2 }}>{ev.kind === 'sentence' ? '“' + ev.text + '”' : ev.kind === 'draw' ? 'A drawing, made with one finger.' : 'A photo exhibit, submitted in anger.'}</T>
      </View>
    </View>
  );
}

function JurorDot({ id, revealed, guilty, delay }: { id: string; revealed: boolean; guilty: boolean; delay?: number }) {
  const s = useRef(new Animated.Value(0.7)).current;
  useEffect(() => { if (revealed) Animated.spring(s, { toValue: 1, useNativeDriver: ND, speed: 16, bounciness: 14 }).start(); }, [revealed]);
  return (
    <Animated.View style={{ alignItems: 'center', transform: [{ scale: s }], opacity: revealed ? 1 : 0.32, marginHorizontal: 3 }}>
      <Face spec={byId(id).face} size={34} ring border={revealed ? (guilty ? C.red : C.mint) : C.ink3} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: revealed ? (guilty ? C.red : C.mint) : C.ink3, marginTop: 3, borderWidth: 1, borderColor: C.ink }} />
    </Animated.View>
  );
}

export default function Trial() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useCase(id);
  const { setPlea, castVote, resolve } = useStore();
  const [phase, setPhase] = useState<Phase>('opening');
  const [shown, setShown] = useState(0);
  const [stamped, setStamped] = useState(false);
  const [judgeLine, setJudgeLine] = useState(JUDGE_LINES[0]);
  const ref = useRef<CaseItem | undefined>(c);
  ref.current = c;
  const flash = useRef(new Animated.Value(0)).current;
  const stampScale = useRef(new Animated.Value(0.2)).current;
  const dial = useRef(new Animated.Value(0)).current;

  const t = c ? tally(c) : { guilty: 0, notGuilty: 0, total: 7 };
  const verdict = t.guilty > t.total / 2 ? 'guilty' : 'not_guilty';
  const needsPlea = !!c && c.defendantId === 'you' && c.plaintiffId !== 'you' && !c.plea;
  const needsVote = !!c && jurorsFor(c).some((j) => j.id === 'you') && !c.votes.some((v) => v.jurorId === 'you');

  useEffect(() => {
    if (phase === 'opening') {
      play('gavel'); haptic('medium');
      setJudgeLine(JUDGE_LINES[0]);
      const a = setTimeout(() => setPhase('plea'), 1850);
      return () => clearTimeout(a);
    }
    if (phase === 'plea') {
      const cc = ref.current;
      if (!cc) return;
      if (cc.defendantId === 'you' && cc.plaintiffId !== 'you' && !cc.plea) return;
      if (!cc.plea) setPlea(cc.id, rnd(cc.id + 'plea') > 0.26 ? 'guilty' : 'not_guilty', cc.pleaLine || undefined);
      setJudgeLine('The accused has the floor. Use it wisely, or don’t.');
      play('pop');
      const a = setTimeout(() => setPhase(needsVote ? 'yourvote' : 'jury'), 1800);
      return () => clearTimeout(a);
    }
    if (phase === 'jury') {
      const cc = ref.current;
      if (!cc) return;
      setJudgeLine('The jury will now vote, and absolutely cannot resist commenting.');
      const timers: any[] = [];
      cc.votes.forEach((_, i) => {
        timers.push(setTimeout(() => { setShown(i + 1); play('tick'); }, 260 + i * 880));
      });
      timers.push(setTimeout(() => setPhase('reveal'), 260 + cc.votes.length * 880 + 620));
      return () => timers.forEach(clearTimeout);
    }
    if (phase === 'reveal') {
      setJudgeLine('Order. The jury has reached a verdict.');
      play('drum');
      Animated.loop(Animated.timing(dial, { toValue: 1, duration: 1300, useNativeDriver: ND })).start();
      const a = setTimeout(() => {
        setStamped(true);
        resolve(id);
        play(verdict === 'guilty' ? 'guilty' : 'notguilty');
        play('gavel');
        haptic('heavy');
        Animated.sequence([Animated.timing(flash, { toValue: 0.75, duration: 70, useNativeDriver: ND }), Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: ND })]).start();
        Animated.spring(stampScale, { toValue: 1, useNativeDriver: ND, speed: 12, bounciness: 12 }).start();
        const b = setTimeout(() => setPhase('done'), 2600);
        timers.push(b);
      }, 2350);
      const timers: any[] = [a];
      return () => { timers.forEach(clearTimeout); dial.stopAnimation(); };
    }
    if (phase === 'done') {
      setJudgeLine(verdict === 'guilty' ? 'A sentence has been prepared. It is fitting. It is silly.' : 'The defendant is insufferable about this. Court stands adjourned.');
    }
  }, [phase, needsPlea, needsVote, c?.plea, id, verdict]);

  if (!c) return <Screen><T mono color={C.paper}>Case not found.</T></Screen>;

  const defendant = byId(c.defendantId);
  const plaintiff = byId(c.plaintiffId);
  const jurors = jurorsFor(c);
  const revealed = phase === 'opening' || phase === 'plea' ? 0 : Math.min(shown, c.votes.length);
  const recent = c.votes.slice(Math.max(0, revealed - 2), revealed).reverse();
  const shownGuilty = c.votes.slice(0, revealed).filter((v) => v.guilty).length;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, borderBottomWidth: 2, borderBottomColor: C.ink3 }}>
        <Press onPress={() => router.back()} style={{ padding: 8 }}><T mono size={12} color={C.gold}>← BACK</T></Press>
        <View style={{ alignItems: 'center' }}><T mono size={9} color={C.paper} style={{ letterSpacing: 1.2 }}>COURT IN SESSION</T><T mono size={8} color={C.muted}>{c.caseNo}</T></View>
        <View style={{ width: 62 }}><Seal size={30} /></View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 14, padding: 8 }}>
          <JudgeCat size={44} />
          <View style={{ flex: 1 }}>
            <T mono size={8} color={C.gold} style={{ letterSpacing: 1 }}>THE HON. CLEMENTINE P. WIGGS</T>
            <T serif size={12.5} color={C.paper} numberOfLines={2} style={{ marginTop: 3, lineHeight: 15 }}>“{judgeLine}”</T>
          </View>
        </View>

        <Paper style={{ marginTop: 12, padding: 12 }}>
          <T mono size={8.5} color="#6B5C43" style={{ letterSpacing: 1 }}>THE PEOPLE OF THE GROUP CHAT v. {defendant.short}</T>
          <T serif size={22} color={C.ink} style={{ marginTop: 6, lineHeight: 24 }}>{c.title}</T>
          <Rule color={C.ink} opacity={0.2} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Face spec={plaintiff.face} size={30} ring border={C.ink} />
            <T mono size={8.5} color="#6B5C43">FILED BY {plaintiff.short}</T>
            <View style={{ flex: 1 }} />
            <Pill color={C.gold}><T mono size={8}>{c.caseNo}</T></Pill>
          </View>
          <EvidenceBlock c={c} />
        </Paper>

        {(phase !== 'opening') ? (
          <View style={{ marginTop: 12, backgroundColor: C.ink2, borderWidth: 2.5, borderColor: defendant.color, borderRadius: 16, padding: 12, ...SHADOW }}>
            <T mono size={8.5} color={defendant.color} style={{ letterSpacing: 1.2 }}>THE ACCUSED ANSWERS BACK</T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8, alignItems: 'center' }}>
              <Face spec={defendant.face} size={48} ring border={defendant.color} />
              <View style={{ flex: 1 }}>
                <T display size={18} color={C.paper}>{defendant.short}</T>
                <T serif size={13} color={C.paper2} style={{ marginTop: 4, lineHeight: 16 }}>“{c.pleaLine || 'I have nothing to say, and I will say it at length.'}”</T>
              </View>
            </View>
            {needsPlea ? (
              <View style={{ marginTop: 10 }}>
                <T mono size={9} color={C.gold}>YOUR PLEA, PLEASE</T>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 7 }}>
                  {([['guilty', 'GUILTY'], ['not_guilty', 'NOT GUILTY'], ['fifth', 'THE FIFTH (FRIES)']] as const).map(([p, label]) => (
                    <Press key={p} filmId={'plea-' + p} onPress={() => { setPlea(c.id, p); play('pop'); }} style={{ flex: 1, backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, borderRadius: 9, paddingVertical: 9, alignItems: 'center' }}>
                      <T mono size={8} color={C.ink}>{label}</T>
                    </Press>
                  ))}
                </View>
              </View>
            ) : (
              <View style={{ marginTop: 9, flexDirection: 'row', gap: 6 }}>
                <Pill color={c.plea === 'guilty' ? C.mint : C.gold}><T mono size={8}>PLEA: {c.plea === 'guilty' ? 'GUILTY' : c.plea === 'fifth' ? 'THE FIFTH' : 'NOT GUILTY'}</T></Pill>
                <T mono size={8} color={C.muted} style={{ alignSelf: 'center' }}>THEY HAD NOTES</T>
              </View>
            )}
          </View>
        ) : null}

        {needsVote && (phase === 'yourvote' || phase === 'plea') ? (
          <Paper style={{ marginTop: 12, padding: 12 }} tint={C.gold}>
            <T mono size={9} color={C.ink2} style={{ letterSpacing: 1 }}>YOU ARE ON THE JURY</T>
            <T serif size={15} color={C.ink} style={{ marginTop: 5 }}>How do you vote? Everyone will remember this.</T>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {[['GUILTY', true], ['NOT GUILTY', false]].map(([label, g]) => (
                <Press key={String(g)} onPress={() => { castVote(c.id, g as boolean); play('pop'); setPhase('jury'); }} style={{ flex: 1, backgroundColor: g ? C.red : C.mint, borderWidth: 2, borderColor: C.ink, borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}>
                  <T display size={16} color={g ? C.white : C.ink}>{label as string}</T>
                </Press>
              ))}
            </View>
          </Paper>
        ) : null}

        {phase !== 'opening' && phase !== 'plea' ? (
          <View style={{ marginTop: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T mono size={10} color={C.gold} style={{ letterSpacing: 1.3 }}>THE JURY · {revealed}/{c.votes.length} VOTES</T>
              <T mono size={9} color={C.muted}>{shownGuilty} GUILTY</T>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10 }}>
              {jurors.map((j) => {
                const v = c.votes.find((x) => x.jurorId === j.id);
                const rv = c.votes.slice(0, revealed).find((x) => x.jurorId === j.id);
                return <JurorDot key={j.id} id={j.id} revealed={!!rv} guilty={!!v?.guilty} />;
              })}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <VoteBar guilty={shownGuilty} total={c.votes.length} height={14} />
            </View>
            {recent.map((v, i) => (
              <View key={v.jurorId} style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'flex-start', opacity: i === 0 ? 1 : 0.55 }}>
                <Face spec={byId(v.jurorId).face} size={28} ring border={v.guilty ? C.red : C.mint} />
                <View style={{ flex: 1, backgroundColor: C.paper, borderRadius: 10, borderWidth: 2, borderColor: C.ink, padding: 8, borderTopLeftRadius: 2 }}>
                  <T mono size={7.5} color="#6B5C43" style={{ letterSpacing: 0.8 }}>{byId(v.jurorId).short} · {v.guilty ? 'GUILTY' : 'NOT GUILTY'}</T>
                  <T serif size={12.5} color={C.ink} style={{ marginTop: 3, lineHeight: 15 }}>“{v.comment}”</T>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {phase === 'reveal' ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#100C18F2', alignItems: 'center', justifyContent: 'center', zIndex: 30 }}>
          <Dots opacity={0.2} />
          <Animated.View style={{ transform: [{ rotate: dial.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }], opacity: stamped ? 0 : 1 }}><Seal size={110} /></Animated.View>
          {!stamped ? (
            <View style={{ alignItems: 'center', marginTop: 22 }}>
              <T mono size={10} color={C.gold} style={{ letterSpacing: 2 }}>THE JURY HAS REACHED</T>
              <T display size={40} color={C.paper} style={{ marginTop: 8, textAlign: 'center', letterSpacing: 1 }}>A VERDICT</T>
              <T mono size={9} color={C.muted} style={{ marginTop: 12, letterSpacing: 1.4 }}>{c.votes.length} VOTES CAST · SEALED</T>
              <View style={{ width: 180, height: 6, backgroundColor: C.ink3, borderRadius: 3, marginTop: 16, overflow: 'hidden' }}>
                <Animated.View style={{ width: '50%', height: 6, backgroundColor: C.gold, transform: [{ translateX: dial.interpolate({ inputRange: [0, 1], outputRange: [-90, 90] }) }] }} />
              </View>
            </View>
          ) : (
            <Animated.View style={{ position: 'absolute', alignItems: 'center', transform: [{ scale: stampScale }] }}>
              <View style={{ borderWidth: 6, borderColor: verdict === 'guilty' ? C.red : C.mint, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: '#141B2E', transform: [{ rotate: '-8deg' }], ...SHADOW }}>
                <View style={{ position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, borderWidth: 1.5, borderColor: verdict === 'guilty' ? C.red : C.mint, borderRadius: 5 }} />
                <T display size={46} color={verdict === 'guilty' ? C.red : C.mint} style={{ letterSpacing: 2, textAlign: 'center' }}>{verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY'}</T>
              </View>
              <T mono size={10} color={C.paper} style={{ marginTop: 22, letterSpacing: 1.4, textAlign: 'center' }}>{verdict === 'guilty' ? 'THE BENCH HAS THOUGHT OF SOMETHING' : 'THE DEFENDANT IS INSUFFERABLE ABOUT IT'}</T>
            </Animated.View>
          )}
          {stamped ? <Confetti count={40} seed={7} /> : null}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.white, opacity: flash }} />
        </View>
      ) : null}

      {phase === 'done' ? (
        <View style={{ paddingBottom: 16, paddingTop: 8, backgroundColor: C.ink }}>
          <BigButton filmId="read-sentence" label={verdict === 'guilty' ? 'READ THE SENTENCE →' : 'SEE THE RECORD →'} onPress={() => router.push('/verdict/' + c.id)} />
        </View>
      ) : null}
    </Screen>
  );
}
