import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Confetti, Face, JudgeCat, Seal } from '../../src/art';
import { byId } from '../../src/data';
import { pick, rnd, tally } from '../../src/engine';
import { play } from '../../src/sound';
import { useCase, useStore } from '../../src/store';
import { C, SHADOW } from '../../src/theme';
import { BigButton, Paper, Pill, Press, Rule, Screen, Stamp, T, VoteBar, haptic } from '../../src/ui';

const PROOFS = ['A witness says so', 'I simply did it', 'The group chat saw it'];

export default function VerdictScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useCase(id);
  const { appeal, serve, nudge } = useStore();
  const [showProof, setShowProof] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [nudgeLine, setNudgeLine] = useState('');

  if (!c) return <Screen><T mono color={C.paper}>Case not found.</T></Screen>;
  const d = byId(c.defendantId);
  const p = byId(c.plaintiffId);
  const t = tally(c);
  const guilty = c.verdict === 'guilty';
  const nudgeReply = () => {
    nudge(c.id);
    setNudgeLine(pick([d.catchphrase, 'I know, I know. The bailiff and I are on first-name terms.', 'It is on my list. My list is long and mostly snacks.'], c.id + 'nudge' + c.nudges));
    play('page');
  };

  const doAppeal = () => {
    appeal(c.id);
    play('reveal');
    haptic('medium');
    setTimeout(() => play('boo'), 700);
  };

  const doServe = (proof: string) => {
    serve(c.id, proof);
    setShowProof(false);
    setCelebrate(true);
    play('served');
    haptic('heavy');
    setTimeout(() => play('chime'), 500);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, borderBottomWidth: 2, borderBottomColor: C.ink3 }}>
        <Press onPress={() => router.back()}><T mono size={12} color={C.gold}>← BACK</T></Press>
        <T mono size={9} color={C.paper} style={{ letterSpacing: 1 }}>SENTENCE & APPEALS · {c.caseNo}</T>
        <Seal size={30} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <Stamp text={guilty ? 'GUILTY' : 'NOT GUILTY'} color={guilty ? C.red : C.mint} size={38} rotate={-6} />
          <T display size={26} color={C.paper} style={{ textAlign: 'center', marginTop: 14 }}>{c.title}</T>
          <T mono size={9} color={C.muted} style={{ marginTop: 6, letterSpacing: 1 }}>THE PEOPLE v. {d.short} · {c.caseNo}</T>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
          <VoteBar guilty={t.guilty} total={t.total} height={16} />
          <T mono size={9} color={C.red}>{t.guilty}G</T>
          <T mono size={9} color={C.mint}>{t.notGuilty}N</T>
        </View>

        {guilty && c.sentence ? (
          <Paper style={{ marginTop: 16, padding: 14, backgroundColor: C.gold }} tint={C.gold}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T mono size={9} color={C.ink2} style={{ letterSpacing: 1.4 }}>THE SENTENCE · BY ORDER OF THE BENCH</T>
              <JudgeCat size={30} />
            </View>
            <T display size={34} color={C.ink} style={{ marginTop: 6, letterSpacing: 0.5 }}>{c.sentence.title}</T>
            <Rule color={C.ink} opacity={0.3} />
            <T serif size={16} color={C.ink} style={{ lineHeight: 20 }}>{c.sentence.detail}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 8 }}>
              <Pill color={C.ink} textColor={C.gold}>DUE: {c.sentence.due.toUpperCase()}</Pill>
              {c.served ? <Pill color={C.mint}>SERVED ✓</Pill> : <Pill color={C.red} textColor={C.white}>OUTSTANDING</Pill>}
            </View>
            <View style={{ position: 'absolute', right: 8, bottom: 8, opacity: 0.16, transform: [{ rotate: '-14deg' }] }}><Seal size={66} /></View>
          </Paper>
        ) : (
          <Paper style={{ marginTop: 16, padding: 14 }} tint={C.paper}>
            <T mono size={9} color="#6B5C43" style={{ letterSpacing: 1.4 }}>NO SENTENCE WAS HANDED DOWN</T>
            <T display size={28} color={C.ink} style={{ marginTop: 6 }}>THE DEFENDANT IS INSUFFERABLE ABOUT IT</T>
            <T serif size={15} color={C.ink} style={{ marginTop: 8, lineHeight: 19 }}>The plaintiff is fined one (1) dramatic apology in the group chat. The bench suggests using capital letters sparingly.</T>
          </Paper>
        )}

        {c.appeal !== 'none' ? (
          <View style={{ marginTop: 12, backgroundColor: C.ink2, borderWidth: 2.5, borderColor: c.appeal === 'enhanced' ? C.red : c.appeal === 'reduced' ? C.mint : C.gold, borderRadius: 14, padding: 12, ...SHADOW }}>
            <T mono size={9} color={c.appeal === 'enhanced' ? C.red : c.appeal === 'reduced' ? C.mint : C.gold} style={{ letterSpacing: 1.2 }}>THE COURT OF APPEALS · {c.appeal.toUpperCase()}</T>
            <T serif size={15} color={C.paper} style={{ marginTop: 6, lineHeight: 19 }}>“{c.appealLine}”</T>
            {c.appeal === 'enhanced' ? <T mono size={9} color={C.muted} style={{ marginTop: 8 }}>THE SENTENCE ABOVE HAS BEEN UPGRADED. EVERYONE SAW IT.</T> : null}
          </View>
        ) : null}

        {guilty && !c.served ? (
          <View style={{ marginTop: 14 }}>
            {c.appeal === 'none' ? (
              <Press filmId="file-appeal" onPress={doAppeal} sound="pop" style={{ marginBottom: 10 }}>
                <View style={{ backgroundColor: C.ink2, borderWidth: 2, borderColor: C.paper3, borderRadius: 14, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
                  <T mono size={10} color={C.paper}>FILE AN APPEAL</T>
                  <T mono size={8} color={C.muted}>(IT CAN BACKFIRE)</T>
                </View>
              </Press>
            ) : null}
            {showProof ? (
              <Paper style={{ padding: 12 }} tint={C.ink2}>
                <T mono size={9} color={C.gold} style={{ letterSpacing: 1 }}>PROOF OF SERVICE, PLEASE</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {PROOFS.map((pr, i) => (
                    <Press key={pr} filmId={i === 0 ? 'proof' : undefined} onPress={() => doServe(pr)} sound="pop" hapticKind="medium">
                      <View style={{ backgroundColor: C.gold, borderWidth: 2, borderColor: C.ink, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 9 }}><T mono size={8.5} color={C.ink}>{pr.toUpperCase()}</T></View>
                    </Press>
                  ))}
                </View>
                <T mono size={8} color={C.muted} style={{ marginTop: 8 }}>THE COURT FOLLOWS UP UNTIL IT IS DONE.</T>
              </Paper>
            ) : (
              <BigButton filmId="mark-served" label={c.defendantId === 'you' ? 'MARK AS SERVED →' : 'CONFIRM IT WAS SERVED →'} onPress={() => { setShowProof(true); play('page'); }} color={C.mint} />
            )}
            {c.defendantId !== 'you' ? (
              <Press onPress={nudgeReply} style={{ alignSelf: 'center', marginTop: 10 }}>
                <T mono size={9} color={C.gold}>↻ NUDGE THE DEFENDANT ({c.nudges})</T>
              </Press>
            ) : null}
            {nudgeLine ? <T serif size={12} color={C.paper2} style={{ textAlign: 'center', marginTop: 8 }}>“{nudgeLine}”</T> : null}
          </View>
        ) : null}

        {guilty && c.served ? (
          <View style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.ink2, borderWidth: 2, borderColor: C.mint, borderRadius: 14, padding: 12 }}>
            <Face spec={d.face} size={42} ring border={C.mint} />
            <View style={{ flex: 1 }}>
              <T mono size={9} color={C.mint} style={{ letterSpacing: 1 }}>SENTENCE SERVED · {c.servedProof?.toUpperCase()}</T>
              <T serif size={13} color={C.paper} style={{ marginTop: 4 }}>“{pick(['The court noticed, and softened.', 'Nobody will let it go, but kindly.', 'Grudges were quietly reduced.'], c.id + 'servedline')}”</T>
            </View>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 8 }}>
          <T mono size={10} color={C.gold} style={{ letterSpacing: 1.2 }}>THE JURY COULDN'T RESIST</T>
          <T mono size={8} color={C.muted}>{c.votes.length} COMMENTS</T>
        </View>
        {c.votes.slice(0, 3).map((v) => (
          <View key={v.jurorId} style={{ flexDirection: 'row', gap: 9, marginBottom: 8, alignItems: 'flex-start' }}>
            <Face spec={byId(v.jurorId).face} size={32} ring border={v.guilty ? C.red : C.mint} />
            <View style={{ flex: 1, backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 10, padding: 9, borderTopLeftRadius: 2 }}>
              <T mono size={8} color={v.guilty ? C.red : C.mint}>{byId(v.jurorId).short} · {v.guilty ? 'GUILTY' : 'NOT GUILTY'}</T>
              <T serif size={12.5} color={C.paper} style={{ marginTop: 3, lineHeight: 16 }}>“{v.comment}”</T>
            </View>
          </View>
        ))}

        <View style={{ height: 12 }} />
        <BigButton filmId="make-poster" label="MAKE A PICTURE FOR THE GROUP CHAT →" onPress={() => router.push('/poster/' + c.id)} color={C.gold} />
        <T mono size={8.5} color={C.muted} style={{ textAlign: 'center', marginTop: 10, marginBottom: 18 }}>A VERDICT MAKES A POSTER. NO FACES FROM PHOTOS, EVER.</T>
      </ScrollView>
      {celebrate ? <Confetti count={36} seed={3} /> : null}
    </Screen>
  );
}
