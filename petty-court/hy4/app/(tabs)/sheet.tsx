import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Face, Seal } from '../../src/art';
import { byId } from '../../src/data';
import { useStore } from '../../src/store';
import { C } from '../../src/theme';
import { BigButton, Paper, Pill, Press, Screen, SectionTitle, Stamp, T, TopBar } from '../../src/ui';
import { CaseItem } from '../../src/types';

function SheetRow({ c }: { c: CaseItem }) {
  const { nudge } = useStore();
  const mine = c.defendantId === 'you';
  return (
    <Press onPress={() => router.push('/verdict/' + c.id)} sound="page">
      <Paper style={{ padding: 12, marginBottom: 12 }} tint={c.served ? C.paper2 : C.paper}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T mono size={8.5} color="#6B5C43" style={{ letterSpacing: 1 }}>{c.caseNo} · {c.sentence?.due.toUpperCase()}</T>
          <Pill color={c.served ? C.mint : C.red} textColor={c.served ? C.ink : C.white}>{c.served ? 'SERVED' : 'OUTSTANDING'}</Pill>
        </View>
        <T display size={24} color={C.ink} style={{ marginTop: 6 }}>{c.sentence?.title}</T>
        <T serif size={13} color={C.ink2} numberOfLines={2} style={{ marginTop: 4, lineHeight: 17 }}>{c.sentence?.detail}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8 }}>
          <Face spec={byId(c.defendantId).face} size={28} ring border={C.ink} />
          <T mono size={8.5} color="#6B5C43" style={{ flex: 1 }}>{mine ? 'YOU OWE THIS ONE' : byId(c.defendantId).short + ' OWES THIS ONE'}</T>
          {!mine && !c.served ? <Press onPress={() => nudge(c.id)} style={{ backgroundColor: C.ink, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 }}><T mono size={8} color={C.gold}>NUDGE ({c.nudges})</T></Press> : null}
          {c.served ? <Stamp text={c.sentence?.stamp || 'DONE'} color="#2E8B62" rotate={-8} size={12} /> : null}
        </View>
      </Paper>
    </Press>
  );
}

export default function Sheet() {
  const { state } = useStore();
  const live = state.cases.filter((c) => !c.dismissed && c.verdict === 'guilty' && c.sentence);
  const mine = live.filter((c) => c.defendantId === 'you' && !c.served);
  const others = live.filter((c) => c.defendantId !== 'you' && !c.served);
  const done = live.filter((c) => c.served);
  return (
    <Screen scroll contentStyle={{ paddingBottom: 18 }} header={<TopBar onRules={() => router.push('/rules')} />}>
      <T mono size={10} color={C.gold} style={{ letterSpacing: 1.6 }}>THE BAILIFF KEEPS A LIST</T>
      <T display size={46} color={C.paper}>YOUR SHEET</T>
      <T mono size={9} color={C.muted} style={{ marginTop: 5 }}>SENTENCES, APPEALS AND THE ONES THAT GOT SERVED.</T>

      {mine.length ? (
        <Paper style={{ marginTop: 14, padding: 12, backgroundColor: C.red }} tint={C.red}>
          <T mono size={9} color={C.white} style={{ letterSpacing: 1 }}>THE BAILIFF IS WATCHING</T>
          <T serif size={16} color={C.white} style={{ marginTop: 5 }}>{mine.length} outstanding {mine.length === 1 ? 'sentence' : 'sentences'} with your name on it. Serving one softens every grudge in the room.</T>
        </Paper>
      ) : (
        <Paper style={{ marginTop: 14, padding: 12, backgroundColor: C.mint }} tint={C.mint}>
          <T mono size={9} color={C.ink2} style={{ letterSpacing: 1 }}>THE BAILIFF IS IMPRESSED, QUIETLY</T>
          <T serif size={16} color={C.ink} style={{ marginTop: 5 }}>Nothing outstanding. You may return to your fries.</T>
        </Paper>
      )}

      <SectionTitle right={<Seal size={28} />}>TO SERVE ({mine.length + others.length})</SectionTitle>
      {mine.concat(others).map((c) => <SheetRow key={c.id} c={c} />)}
      {mine.length + others.length === 0 ? <T mono size={9} color={C.muted} style={{ marginBottom: 10 }}>NO OUTSTANDING SENTENCES. THE COURT IS BORED.</T> : null}

      <SectionTitle>SERVED ({done.length})</SectionTitle>
      {done.slice(0, 6).map((c) => <SheetRow key={c.id} c={c} />)}

      <BigButton label="FILE A CASE →" onPress={() => router.push('/file')} />
      <T mono size={8.5} color={C.muted} style={{ textAlign: 'center', marginTop: 10, marginBottom: 20 }}>GETTING OUT OF ONE TAKES AN APPEAL. APPEALS CAN BACKFIRE.</T>
    </Screen>
  );
}
