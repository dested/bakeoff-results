import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Animated, View, Platform } from 'react-native';
import { Face, GavelIcon, JudgeCat, Seal } from '../../src/art';
import { byId, CHATTER } from '../../src/data';
import { tally } from '../../src/engine';
import { useStore } from '../../src/store';
import { C } from '../../src/theme';
import { BigButton, Dots, Paper, Pill, Press, Rule, Screen, SectionTitle, T, TopBar, VoteBar } from '../../src/ui';
import { CaseItem } from '../../src/types';
const ND = Platform.OS !== 'web';

function statusOf(c: CaseItem) {
  if (c.verdict === 'guilty' && c.sentence && !c.served) return { label: 'SENTENCE DUE', color: C.red };
  if (c.verdict === 'guilty' && c.served) return { label: 'SERVED', color: C.mint };
  if (c.verdict) return { label: c.verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY', color: c.verdict === 'guilty' ? C.red : C.mint };
  if (!c.plea && c.defendantId === 'you' && c.plaintiffId !== 'you') return { label: 'YOUR PLEA NEEDED', color: C.gold };
  if (c.votes.length < 7) return { label: 'JURY OUT', color: C.lilac };
  return { label: 'JURY DELIBERATING', color: C.blue };
}

function CaseCard({ c }: { c: CaseItem }) {
  const st = statusOf(c);
  const t = tally(c);
  const go = () => router.push((c.verdict ? '/verdict/' : '/case/') + c.id);
  return (
    <Press filmId={c.id === 'seed-4' ? 'docket-jury' : undefined} onPress={go} sound="page" style={{ marginBottom: 12 }}>
      <View style={{ backgroundColor: C.paper, borderWidth: 2.5, borderColor: C.ink, borderRadius: 16, padding: 12, shadowColor: '#080C18', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 1, shadowRadius: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <T mono size={9} color={C.ink2} style={{ letterSpacing: 1 }}>{c.caseNo} · {c.crimeId.toUpperCase()}</T>
          <Pill color={st.color} textColor={st.color === C.red ? C.white : C.ink} style={{ paddingHorizontal: 8, paddingVertical: 3 }}>{st.label}</Pill>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Face spec={byId(c.plaintiffId).face} size={38} ring border={C.ink} />
            <T mono size={9} color={C.ink2} style={{ marginHorizontal: 3 }}>v.</T>
            <Face spec={byId(c.defendantId).face} size={38} ring border={C.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <T serif size={16.5} color={C.ink} numberOfLines={2} style={{ lineHeight: 18 }}>{c.title}</T>
            <T mono size={8.5} color="#6B5C43" style={{ marginTop: 3 }} numberOfLines={1}>{byId(c.plaintiffId).short} v. {byId(c.defendantId).short}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <T mono size={8} color="#6B5C43">JURY</T>
          <VoteBar guilty={t.guilty} total={Math.max(7, t.total)} height={9} />
          <T mono size={9} color={C.red}>{t.guilty}G</T>
          <T mono size={9} color="#2E7A5B">{t.notGuilty}N</T>
        </View>
      </View>
    </Press>
  );
}

export default function Docket() {
  const { state } = useStore();
  const [tick, setTick] = useState(0);
  const fade = React.useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const i = setInterval(() => {
      Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: ND }).start(() => {
        setTick((t) => t + 1);
        Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: ND }).start();
      });
    }, 4200);
    return () => clearInterval(i);
  }, [fade]);

  const live = state.cases.filter((c) => !c.dismissed);
  const due = live.filter((c) => c.verdict === 'guilty' && c.sentence && !c.served && c.defendantId === 'you');
  const grudges = Object.values(state.grudges).reduce((a, b) => a + b, 0);
  const pending = live.filter((c) => !c.verdict);

  return (
    <Screen scroll contentStyle={{ paddingBottom: 18 }} header={<TopBar onRules={() => router.push('/rules')} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 10, gap: 8 }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.red }} />
        <T mono size={8} color={C.red} style={{ letterSpacing: 1 }}>LIVE</T>
        <Animated.View style={{ flex: 1, opacity: fade }}>
          <T mono size={9} color={C.paper2} numberOfLines={1}>{CHATTER[tick % CHATTER.length]}</T>
        </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
        <View>
          <T mono size={10} color={C.gold} style={{ letterSpacing: 1.6 }}>SESSION 1, FOREVER</T>
          <T display size={46} color={C.paper} style={{ letterSpacing: 0.5, marginTop: 2 }}>THE DOCKET</T>
          <T mono size={9} color={C.muted} style={{ marginTop: 4 }}>THE HON. CLEMENTINE P. WIGGS PRESIDING</T>
        </View>
        <JudgeCat size={78} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {[
          { n: String(live.length), l: 'CASES' },
          { n: String(pending.length), l: 'OPEN' },
          { n: String(grudges), l: 'GRUDGES' },
        ].map((x) => (
          <View key={x.l} style={{ flex: 1, backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 12, paddingVertical: 8, alignItems: 'center' }}>
            <T display size={24} color={C.gold}>{x.n}</T>
            <T mono size={8} color={C.muted} style={{ letterSpacing: 1 }}>{x.l}</T>
          </View>
        ))}
      </View>

      <Paper style={{ marginTop: 14, backgroundColor: C.red, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }} tint={C.red}>
        <Press filmId="tab-file" onPress={() => router.push('/file')} sound="pop" hapticKind="medium" style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <GavelIcon size={34} color={C.white} />
            <View style={{ flex: 1 }}>
              <T display size={26} color={C.white}>FILE A CASE</T>
              <T mono size={8.5} color={C.white} style={{ opacity: 0.85, marginTop: 3 }}>NO ACCOUNT. NO TOUR. ~20 SECONDS.</T>
            </View>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><T display size={18} color={C.red}>→</T></View>
          </View>
        </Press>
      </Paper>

      {due.length > 0 ? (
        <Paper style={{ marginTop: 12, padding: 12, backgroundColor: C.gold }} tint={C.gold}>
          <T mono size={9} color={C.ink2} style={{ letterSpacing: 1 }}>THE BAILIFF REMINDS YOU</T>
          <T serif size={17} color={C.ink} style={{ marginTop: 6 }}>“{due[0].sentence?.title}” is still outstanding. The court has noticed.</T>
          <Press onPress={() => router.push('/verdict/' + due[0].id)} style={{ alignSelf: 'flex-start', marginTop: 9, backgroundColor: C.ink, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 }}>
            <T mono size={9} color={C.gold}>SEE THE SENTENCE →</T>
          </Press>
        </Paper>
      ) : null}

      <SectionTitle right={<Seal size={30} />}>ON THE DOCKET</SectionTitle>
      {live.slice(0, 5).map((c) => <CaseCard key={c.id} c={c} />)}
      <T mono size={9} color={C.muted} style={{ textAlign: 'center', marginTop: 8, marginBottom: 20, letterSpacing: 0.8 }}>NO STREAKS. NO ADS. NO INVITES. JUST FRIES.</T>
    </Screen>
  );
}
