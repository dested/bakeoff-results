import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Card, Field, PageHeader, Pill, Row, Screen, SectionTitle } from '../../ui/Layout';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { startDraft, saveDraft, useStore } from '../../lib/store';
import { call } from '../../ui/bits';
import { kindForScenario } from '../../lib/kinds';
import { dateShort } from '../../lib/format';
import { useTheme } from '../../theme';
import type { Scenario, Verdict } from '../../types';

export const VERDICT: Record<Verdict, { label: string; icon: string; tone: 'ok' | 'warn' | 'danger' | 'lake' }> = {
  yes: { label: 'Yes, covered', icon: 'check-circle', tone: 'ok' },
  'yes-but': { label: 'Yes, but read this', icon: 'alert-circle', tone: 'warn' },
  depends: { label: 'It depends', icon: 'help-circle', tone: 'lake' },
  no: { label: 'No, not covered', icon: 'close-circle', tone: 'danger' },
};

export function ScenarioCard({ s, level = 3 }: { s: Scenario; level?: 2 | 3 }) {
  const v = VERDICT[s.verdict];
  const policyName = s.policy === 'home' ? 'Home' : s.policy === 'auto' ? 'Car' : 'Boat';
  return (
    <Card tone={v.tone} testID={`scenario-${s.id}`}>
      <View style={{ gap: 8 }}>
        <T v="label" color="inkSoft">
          {policyName} policy
        </T>
        <T v="heading" h={level}>
          {s.ask}
        </T>
        <Pill tone={v.tone} icon={v.icon} label={v.label} />
        <T v="bodyBold">{s.short}</T>
        <T v="body">{s.text}</T>
        <T v="body">
          <T v="bodyBold">You would pay: </T>
          {s.youPay}
        </T>
        {s.tip ? (
          <Row style={{ alignItems: 'flex-start' }} gap={8}>
            <Icon name="lightbulb-on-outline" size={22} color="brand" />
            <T v="small" style={{ flex: 1 }} color="ink">
              {s.tip}
            </T>
          </Row>
        ) : null}
        {s.claimKind ? (
          <Button
            size="md"
            variant="secondary"
            icon="alert-circle-outline"
            label="This happened. Report it"
            onPress={() => {
              const kind = kindForScenario(s) ?? 'other';
              startDraft();
              saveDraft({ safe: 'yes', kind, whenKey: 'now', whenISO: new Date().toISOString(), note: kind !== s.claimKind ? s.ask : undefined, scenarioId: s.id, step: 'wherewhen' });
              router.push('/claim/new');
            }}
          />
        ) : null}
      </View>
    </Card>
  );
}

function matches(s: Scenario, q: string): boolean {
  const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  if (!words.length) return true;
  const hay = `${s.ask} ${s.keywords.join(' ')} ${s.short}`.toLowerCase();
  return words.some((w) => hay.includes(w) || s.keywords.some((k) => k.startsWith(w) || w.startsWith(k)));
}

export default function Coverage() {
  const t = useTheme();
  const me = useStore((s) => s.me);
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (typeof params.q === 'string') setQ(params.q);
  }, [params.q]);

  const results = useMemo(() => {
    if (!q.trim()) return [];
    const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
    const sev: Record<string, number> = { no: 0, 'yes-but': 1, depends: 2, yes: 3 };
    const score = (s: Scenario) => words.reduce((n, w) => n + (s.keywords.includes(w) ? 3 : 0) + (s.ask.toLowerCase().includes(w) ? 1 : 0), 0);
    return me.scenarios
      .filter((s) => matches(s, q))
      .sort((a, b) => score(b) - score(a) || sev[a.verdict] - sev[b.verdict]);
  }, [q, me.scenarios]);
  const searching = q.trim().length > 0;
  const sevOrder: Record<string, number> = { no: 0, 'yes-but': 1 };
  const heads = me.scenarios
    .filter((s) => s.verdict === 'no' || s.verdict === 'yes-but')
    .sort((a, b) => Number(b.id === 'lake-floods-basement') - Number(a.id === 'lake-floods-basement') || sevOrder[a.verdict] - sevOrder[b.verdict])
    .slice(0, 4);
  const shown = all ? me.scenarios : me.scenarios.slice(0, 6);

  return (
    <Screen>
      <PageHeader title="Am I covered?" subtitle="Your actual policies, in plain words." />
      <Field testID="coverage-search" label="What happened, or what are you worried about?" placeholder="Try: deer, flood, burst pipe, stolen motor" value={q} onChangeText={setQ} returnKeyType="search" autoCapitalize="none" />
      {searching ? (
        <View style={{ gap: 12 }} aria-live="polite">
          <T v="label" color="inkSoft">
            {results.length ? `${results.length} answer${results.length === 1 ? '' : 's'} for “${q.trim()}”` : `Nothing matches “${q.trim()}”`}
          </T>
          {results.map((s) => (
            <ScenarioCard key={s.id} s={s} level={2} />
          ))}
          {!results.length ? (
            <Card tone="lake">
              <View style={{ gap: 8 }}>
                <T v="bodyBold">We don't have a quick answer for that one.</T>
                <T v="body">That usually means it depends on the details. Read your policy below, or call us. We would rather tell you now than after something happens.</T>
                <Button size="md" icon="phone" label={`Call ${me.contacts.officePhone}`} onPress={() => call(me.contacts.officePhone)} variant="secondary" />
              </View>
            </Card>
          ) : null}
          <Button variant="quiet" label="Clear search" onPress={() => setQ('')} />
        </View>
      ) : (
        <>
          <SectionTitle>Your three policies</SectionTitle>
          {me.policies.map((p) => (
            <Card key={p.id} testID={`policy-${p.id}`} onPress={() => router.push({ pathname: '/policy/[id]', params: { id: p.id } })} a11yLabel={`${p.name} policy. ${p.headline}. See what is covered.`}>
              <Row style={{ alignItems: 'flex-start' }} gap={14}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={p.id === 'home' ? 'home-variant-outline' : p.id === 'auto' ? 'car-side' : 'sail-boat'} size={30} color="brand" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="heading">{p.name}</T>
                  <T v="bodyBold">{p.headline}</T>
                  <T v="small">{p.summary}</T>
                  <T v="small">Renews {dateShort(p.expires)}</T>
                </View>
                <Icon name="chevron-right" size={26} color="inkSoft" />
              </Row>
            </Card>
          ))}

          <SectionTitle>Things that surprise people</SectionTitle>
          {heads.map((s) => (
            <ScenarioCard key={s.id} s={s} />
          ))}

          <SectionTitle>Common questions</SectionTitle>
          {shown.filter((s) => !heads.includes(s)).map((s) => (
            <ScenarioCard key={s.id} s={s} />
          ))}
          {!all ? <Button variant="secondary" size="md" label={`Show all ${me.scenarios.length} questions`} onPress={() => setAll(true)} /> : null}
        </>
      )}
    </Screen>
  );
}
