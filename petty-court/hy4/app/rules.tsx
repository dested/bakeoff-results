import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { JudgeCat, Seal } from '../src/art';
import { HOUSE_RULES } from '../src/data';
import { useStore } from '../src/store';
import { C } from '../src/theme';
import { BigButton, Paper, Press, Screen, T } from '../src/ui';

export default function Rules() {
  const { state, setMuted, wipe, rulesSeen } = useStore();
  return (
    <Screen scroll contentStyle={{ paddingBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, borderBottomWidth: 2, borderBottomColor: C.ink3, marginBottom: 12 }}>
        <Press onPress={() => { rulesSeen(); router.back(); }}><T mono size={12} color={C.gold}>← BACK</T></Press>
        <T mono size={9} color={C.paper} style={{ letterSpacing: 1 }}>THE HOUSE RULES</T>
        <Seal size={30} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <JudgeCat size={76} />
        <View style={{ flex: 1 }}>
          <T mono size={9} color={C.gold} style={{ letterSpacing: 1.2 }}>KIND UNDERNEATH</T>
          <T display size={30} color={C.paper}>PETTY, NOT PERSONAL</T>
        </View>
      </View>
      <T serif size={14} color={C.paper2} style={{ marginTop: 12, lineHeight: 19 }}>
        This court is a game for friends. Somebody thought about the version of this that isn't funny, and took the parts out.
      </T>
      <Paper style={{ marginTop: 14, padding: 12, backgroundColor: C.gold }} tint={C.gold}>
        <T serif size={14} color={C.ink} style={{ lineHeight: 19 }}>
          There is no server. No public posting. No accounts. The eight people here are invented, drawn in code, and their grudges are make-believe. Verdict pictures contain drawn faces only.
        </T>
      </Paper>
      {HOUSE_RULES.map((r) => (
        <View key={r.n} style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.ink }}>
            <T mono size={12} color={C.ink}>{r.n}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T display size={19} color={C.paper}>{r.t}</T>
            <T serif size={12.5} color={C.paper2} style={{ marginTop: 3, lineHeight: 17 }}>{r.d}</T>
          </View>
        </View>
      ))}
      <View style={{ height: 20 }} />
      <Press onPress={() => setMuted(!state.muted)}>
        <Paper style={{ padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }} tint={C.ink2}>
          <View style={{ flex: 1 }}>
            <T mono size={9} color={C.gold} style={{ letterSpacing: 1 }}>THE COURT, WHEN YOU ARE NOT HERE</T>
            <T serif size={13} color={C.paper} style={{ marginTop: 4 }}>New cases from the others: {state.muted ? 'PAUSED' : 'ON'}</T>
          </View>
          <View style={{ backgroundColor: state.muted ? C.ink3 : C.mint, borderWidth: 2, borderColor: C.ink, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}><T mono size={8} color={state.muted ? C.paper : C.ink}>{state.muted ? 'PAUSE' : 'ON'}</T></View>
        </Paper>
      </Press>
      <Press onPress={wipe} style={{ alignSelf: 'center', marginTop: 16, marginBottom: 18 }}><T mono size={9} color={C.red}>WIPE THE WHOLE RECORD & START OVER</T></Press>
      <BigButton label="BACK TO COURT →" onPress={() => router.back()} color={C.gold} />
    </Screen>
  );
}
