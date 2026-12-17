/** One policy in plain words: the surprises first, then what you pay, what's covered, what isn't. */
import React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { COVERAGE, DEDUCTIBLE_EXPLAINED, PolicyId } from '../../content/coverage';
import { useStore } from '../../lib/store';
import { dateMedium } from '../../lib/format';
import { useColors } from '../../theme';
import { Btn, Card, Line, Pill, Screen, T } from '../../ui/kit';
import { Icon } from '../../ui/icons';
import { ScenarioCard } from '../../ui/coverage';
import { CallButton, SectionTitle } from '../../ui/parts';

const NAMES: Record<PolicyId, string> = { home: 'Your home insurance', auto: 'Your car insurance', boat: 'Your boat insurance' };

export default function PolicyScreen() {
  const c = useColors();
  const { policy: param } = useLocalSearchParams<{ policy: string }>();
  const id = (['home', 'auto', 'boat'].includes(String(param)) ? param : 'auto') as PolicyId;
  const policy = useStore((s) => s.account.policies.find((p) => p.id === id));
  const company = useStore((s) => s.account.company);
  const cov = COVERAGE[id];

  return (
    <Screen
      testID="policy-screen"
      back
      title={NAMES[id]}
      eyebrow={policy ? `${policy.itemName} · policy ${policy.number}` : undefined}
      footer={<Btn testID="policy-report" kind="accent" icon="alert" label="Something happened? Report it" onPress={() => router.navigate('/report')} />}
    >
      <T v="lead">{cov.inOneBreath}</T>
      {policy ? (
        <T v="small" soft>
          In force from {dateMedium(policy.effective, true)} to {dateMedium(policy.expires, true)}.
        </T>
      ) : null}

      <SectionTitle>Know this before you need it</SectionTitle>
      <View style={{ gap: 12 }}>
        {cov.watchOuts.map((w, i) => (
          <Card key={i} tone={w.verdict === 'no' ? 'ember' : 'warn'} testID={`watch-${i}`}>
            <Pill tone={w.verdict === 'no' ? 'ember' : 'warn'} icon={w.verdict === 'no' ? 'close' : 'question'} label={w.verdict === 'no' ? 'Not covered' : 'It depends'} />
            <T v="bold">{w.title}</T>
            <T>{w.detail}</T>
          </Card>
        ))}
      </View>

      <SectionTitle>What you pay yourself</SectionTitle>
      <Card>
        {cov.youPay.map((y, i) => (
          <View key={i} style={{ gap: 2 }}>
            {i > 0 ? <Line /> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingTop: i > 0 ? 8 : 0, flexWrap: 'wrap' }} accessible accessibilityLabel={`${y.label}: ${y.amount}. ${y.detail}`}>
              <T v="bold" style={{ flexShrink: 1 }}>
                {y.label}
              </T>
              <T v="bold">{y.amount}</T>
            </View>
            <T v="small" soft>
              {y.detail}
            </T>
          </View>
        ))}
        <Line />
        <T v="small">{DEDUCTIBLE_EXPLAINED}</T>
      </Card>

      <SectionTitle>What is covered</SectionTitle>
      <Card style={{ gap: 14 }}>
        {cov.covered.map((x, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }} accessible accessibilityLabel={`Covered: ${x.title}. ${x.amount ?? ''}. ${x.detail}`}>
            <Icon name="check-circle" size={26} color={c.good} strokeWidth={2.2} />
            <View style={{ flex: 1 }}>
              <T v="bold">{x.title}</T>
              {x.amount ? (
                <T v="smallBold" color={c.good}>
                  {x.amount}
                </T>
              ) : null}
              <T v="small">{x.detail}</T>
            </View>
          </View>
        ))}
      </Card>

      <SectionTitle>What is not covered</SectionTitle>
      <Card style={{ gap: 14 }}>
        {cov.notCovered.map((x, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }} accessible accessibilityLabel={`Not covered: ${x.title}. ${x.detail}`}>
            <Icon name="close" size={26} color={c.emberText} strokeWidth={2.6} />
            <View style={{ flex: 1 }}>
              <T v="bold">{x.title}</T>
              <T v="small">{x.detail}</T>
            </View>
          </View>
        ))}
      </Card>

      <SectionTitle>What if…</SectionTitle>
      <T soft>Tap one to see the answer for your policy.</T>
      <View style={{ gap: 12 }}>
        {cov.scenarios.map((s, i) => (
          <ScenarioCard key={s.id} s={s} testID={`scenario-${i}`} />
        ))}
      </View>

      <CallButton phone={company.claimsPhone} label="Not sure? Ask a person" sub={`${company.claimsPhone} · day and night`} />
    </Screen>
  );
}
