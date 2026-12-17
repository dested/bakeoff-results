import React from 'react';
import { View } from 'react-native';
import { goTab } from '../../lib/nav';
import { router, useLocalSearchParams } from 'expo-router';
import { Bullet, Card, PageHeader, Row, Screen, SectionTitle } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { dateFull, moneyExact } from '../../lib/format';
import { useStore } from '../../lib/store';
import type { CoverageItem } from '../../types';

function Items({ items, tone }: { items: CoverageItem[]; tone: 'ok' | 'danger' | 'lake' }) {
  const color = tone === 'ok' ? 'ok' : tone === 'danger' ? 'danger' : 'lake';
  const icon = tone === 'ok' ? 'check-circle' : tone === 'danger' ? 'close-circle' : 'help-circle';
  return (
    <View style={{ gap: 12 }}>
      {items.map((it) => (
        <Card key={it.title} tone={tone}>
          <View style={{ gap: 6 }}>
            <Row style={{ alignItems: 'flex-start' }} gap={10}>
              <Icon name={icon} size={26} color={color} />
              <T v="bodyBold" style={{ flex: 1 }}>
                {it.title}
              </T>
            </Row>
            <T v="body">{it.text}</T>
            {it.youPay ? (
              <T v="body">
                <T v="bodyBold">You pay: </T>
                {it.youPay}
              </T>
            ) : null}
          </View>
        </Card>
      ))}
    </View>
  );
}

export default function PolicyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = useStore((s) => s.me.policies.find((x) => x.id === id));
  if (!p)
    return (
      <Screen tabs={false}>
        <PageHeader title="We can't find that policy" back backLabel="Coverage" />
        <Button label="See my policies" onPress={() => goTab('/policy')} />
      </Screen>
    );
  return (
    <Screen tabs={false}>
      <PageHeader title={`${p.name} policy`} subtitle={p.headline} back backLabel="Coverage" />
      <Card tone="quiet">
        <View style={{ gap: 4 }}>
          <T v="body">{p.summary}</T>
          <T v="small">
            Policy {p.number} · {dateFull(p.effective)} to {dateFull(p.expires)} · {moneyExact(p.premiumCents)} a month
          </T>
        </View>
      </Card>

      <SectionTitle>What you pay yourself</SectionTitle>
      <Card tone="warn" testID="you-pay">
        <View style={{ gap: 10 }}>
          {p.youPay.map((f) => (
            <View key={f.label} style={{ gap: 2 }}>
              <T v="bodyBold" color="warnInk">
                {f.value}
              </T>
              <T v="body" color="warnInk">
                {f.label}
              </T>
            </View>
          ))}
        </View>
      </Card>

      <SectionTitle>The most we pay</SectionTitle>
      <Card>
        <View style={{ gap: 10 }}>
          {p.limits.map((f) => (
            <View key={f.label} style={{ gap: 2 }}>
              <T v="bodyBold">{f.value}</T>
              <T v="body" color="inkSoft">
                {f.label}
              </T>
            </View>
          ))}
        </View>
      </Card>

      <SectionTitle>Not covered</SectionTitle>
      <Items items={p.notCovered} tone="danger" />
      <SectionTitle>It depends</SectionTitle>
      <Items items={p.depends} tone="lake" />
      <SectionTitle>Covered</SectionTitle>
      <Items items={p.covered} tone="ok" />

      <Button variant="quiet" label="Back to coverage" onPress={() => goTab('/policy')} />
    </Screen>
  );
}
