/** How a coverage answer is shown: the verdict in a word, what you pay, then the why. */
import React, { useState } from 'react';
import { View } from 'react-native';
import type { Scenario, Verdict } from '../content/coverage';
import { radius, useColors } from '../theme';
import { Icon } from './icons';
import { Pill, Press, T } from './kit';

export function VerdictPill({ verdict }: { verdict: Verdict }) {
  if (verdict === 'yes') return <Pill tone="good" icon="check" label="Yes, covered" />;
  if (verdict === 'no') return <Pill tone="ember" icon="close" label="Not covered" />;
  return <Pill tone="warn" icon="question" label="It depends" />;
}

export function verdictWords(v: Verdict) {
  return v === 'yes' ? 'Yes, covered' : v === 'no' ? 'Not covered' : 'It depends';
}

export function ScenarioCard({ s, open: openAtStart, testID, policyWord, muted }: { s: Scenario; open?: boolean; testID?: string; policyWord?: string; /** a guess: don't show the verdict until it is opened */ muted?: boolean }) {
  const c = useColors();
  const [open, setOpen] = useState(!!openAtStart);
  const hideVerdict = !!muted && !open;
  const edge = hideVerdict ? c.lineStrong : s.verdict === 'yes' ? c.good : s.verdict === 'no' ? c.ember : c.warn;
  return (
    <View testID={testID} style={{ borderRadius: radius.l, backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.lineStrong, borderLeftWidth: 7, borderLeftColor: edge, overflow: 'hidden' }}>
      <Press
        testID={testID ? testID + '-toggle' : undefined}
        onPress={() => setOpen(!open)}
        expanded={open}
        label={hideVerdict ? `${s.question}. Show the answer` : `${s.question}. ${verdictWords(s.verdict)}. ${open ? 'Hide the details' : 'Show the details'}`}
        style={{ padding: 16, gap: 8, minHeight: 64 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1, gap: 8 }}>
            {policyWord ? (
              <T v="smallBold" soft>
                {policyWord}
              </T>
            ) : null}
            <T v="bold">“{s.question}”</T>
            {hideVerdict ? <Pill tone="plain" icon="chevron-down" label="See the answer" /> : <VerdictPill verdict={s.verdict} />}
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={26} color={c.textSoft} />
        </View>
      </Press>
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }} accessible accessibilityLabel={`${s.answer} You would pay: ${s.youPay}. ${s.detail}`}>
          <T v="bold">{s.answer}</T>
          <View style={{ backgroundColor: s.verdict === 'no' ? c.emberSoft : s.verdict === 'depends' ? c.warnSoft : c.primarySoft, borderRadius: radius.m, padding: 12, gap: 2 }}>
            <T v="small" soft>
              What you would pay yourself
            </T>
            <T v="bold">{s.youPay}</T>
          </View>
          <T>{s.detail}</T>
        </View>
      ) : null}
    </View>
  );
}
