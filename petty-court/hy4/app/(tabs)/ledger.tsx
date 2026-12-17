import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Face, JudgeCat, Seal } from '../../src/art';
import { ALL, CRIMES, byId, crimeById } from '../../src/data';
import { archetype, tally } from '../../src/engine';
import { useStore } from '../../src/store';
import { C } from '../../src/theme';
import { BigButton, Paper, Pill, Press, Screen, SectionTitle, T, TopBar } from '../../src/ui';

function GrudgeBar({ n }: { n: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: i < n ? C.red : C.ink3, borderWidth: 1, borderColor: i < n ? C.ink : C.ink3 }} />)}
    </View>
  );
}

export default function Ledger() {
  const { state } = useStore();
  const live = state.cases.filter((c) => !c.dismissed);
  const closed = live.filter((c) => c.verdict);
  const myWins = live.filter((c) => c.plaintiffId === 'you' && c.verdict === 'guilty').length;
  const myLosses = live.filter((c) => c.defendantId === 'you' && c.verdict === 'guilty').length;
  const served = live.filter((c) => c.defendantId === 'you' && c.served).length;
  const crimeCounts = CRIMES.map((cr) => ({ cr, n: live.filter((c) => c.crimeId === cr.id).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const maxN = Math.max(1, ...crimeCounts.map((x) => x.n));

  return (
    <Screen scroll contentStyle={{ paddingBottom: 18 }} header={<TopBar onRules={() => router.push('/rules')} />}>
      <T mono size={10} color={C.gold} style={{ letterSpacing: 1.6 }}>THE RECORD · SHOW THIS TO SOMEONE</T>
      <T display size={46} color={C.paper}>THE LEDGER</T>

      <Paper style={{ marginTop: 12, padding: 14, backgroundColor: C.gold }} tint={C.gold}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Face spec={byId('you').face} size={64} ring border={C.ink} />
          <View style={{ flex: 1 }}>
            <T mono size={8.5} color={C.ink2} style={{ letterSpacing: 1 }}>WHAT IT SAYS ABOUT YOU</T>
            <T display size={23} color={C.ink} style={{ marginTop: 2 }}>{archetype(state, 'you')}</T>
          </View>
          <JudgeCat size={40} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
          {[{ n: myWins, l: 'WON' }, { n: myLosses, l: 'CONVICTED' }, { n: served, l: 'SERVED' }, { n: state.cases.filter((c) => c.appeal === 'enhanced' && !c.dismissed).length, l: 'APPEALS LOST' }].map((x) => (
            <View key={x.l} style={{ alignItems: 'center', flex: 1 }}>
              <T display size={26} color={C.ink}>{x.n}</T>
              <T mono size={7.5} color={C.ink2} style={{ letterSpacing: 0.7 }}>{x.l}</T>
            </View>
          ))}
        </View>
      </Paper>

      <SectionTitle right={<Seal size={28} />}>THE ROSTER · 9 SOULS</SectionTitle>
      {ALL.map((f) => {
        const conv = live.filter((c) => c.defendantId === f.id && c.verdict === 'guilty').length;
        const acquit = live.filter((c) => c.defendantId === f.id && c.verdict === 'not_guilty').length;
        const filed = live.filter((c) => c.plaintiffId === f.id).length;
        const g = f.id === 'you' ? Object.values(state.grudges).reduce((a, b) => a + b, 0) : state.grudges[f.id] || 0;
        return (
          <Paper key={f.id} style={{ padding: 10, marginBottom: 9 }} tint={C.ink2}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Face spec={f.face} size={46} ring border={f.color} />
              <View style={{ flex: 1 }}>
                <T display size={18} color={C.paper}>{f.short}</T>
                <T mono size={8} color={C.gold} numberOfLines={1}>{archetype(state, f.id).toUpperCase()}</T>
                <T serif size={11.5} color={C.paper2} numberOfLines={2} style={{ marginTop: 3, lineHeight: 14 }}>{f.id === 'you' ? f.blurb : f.held}</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T mono size={8} color={C.muted}>RECORD</T>
                <T display size={17} color={C.paper}>{filed}/{conv}/{acquit}</T>
                <T mono size={7} color={C.muted}>FILED/G/NG</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9 }}>
              <T mono size={8} color={C.muted}>{f.id === 'you' ? 'THEY HOLD' : 'HOLDS AGAINST YOU'}</T>
              <GrudgeBar n={Math.min(5, Math.round(g / 2))} />
              <View style={{ flex: 1 }} />
              <T mono size={8} color={f.color}>“{f.catchphrase}”</T>
            </View>
          </Paper>
        );
      })}

      <SectionTitle>THE CRIME WAVE</SectionTitle>
      <Paper style={{ padding: 12 }} tint={C.ink2}>
        {crimeCounts.slice(0, 6).map(({ cr, n }) => (
          <View key={cr.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <T mono size={8} color={C.paper2} style={{ width: 82 }} numberOfLines={1}>{cr.short}</T>
            <View style={{ flex: 1, height: 13, backgroundColor: C.ink3, borderRadius: 3, overflow: 'hidden' }}>
              <View style={{ width: `${(n / maxN) * 100}%`, height: 13, backgroundColor: cr.category === 'Food crimes' ? C.red : cr.category === 'Digital crimes' ? C.blue : C.gold }} />
            </View>
            <T mono size={9} color={C.paper}>{n}</T>
          </View>
        ))}
      </Paper>

      <SectionTitle>WHAT THE COURT REMEMBERS</SectionTitle>
      <Paper style={{ padding: 12 }} tint={C.ink2}>
        {state.memory.slice(0, 6).map((m, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <T mono size={9} color={C.gold}>{String(i + 1).padStart(2, '0')}</T>
            <T serif size={12.5} color={C.paper} style={{ flex: 1, lineHeight: 16 }}>{m}</T>
          </View>
        ))}
      </Paper>

      <SectionTitle>RECENT VERDICTS</SectionTitle>
      {closed.slice(0, 4).map((c) => (
        <Press key={c.id} onPress={() => router.push('/verdict/' + c.id)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 12, padding: 10, marginBottom: 8 }}>
            <Pill color={c.verdict === 'guilty' ? C.red : C.mint} textColor={c.verdict === 'guilty' ? C.white : C.ink}>{c.verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY'}</Pill>
            <T serif size={12} color={C.paper} numberOfLines={1} style={{ flex: 1 }}>{c.title}</T>
            <T mono size={8} color={C.muted}>{c.caseNo}</T>
          </View>
        </Press>
      ))}

      <Press onPress={() => router.push('/rules')} style={{ marginTop: 8, marginBottom: 16, alignItems: 'center' }}><T mono size={9} color={C.gold}>READ THE HOUSE RULES →</T></Press>
    </Screen>
  );
}
