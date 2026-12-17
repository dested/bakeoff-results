import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@/lib/store';
import { C, F, T, fmtDate } from '@/lib/theme';
import { Card, Pill, SectionLabel } from '@/components/ui';
import type { QuickAnswer } from '@/lib/types';

const VERDICTS: Record<string, { label: string; tone: 'moss' | 'amber' | 'lake'; icon: 'check-circle' | 'close-circle' | 'help-circle' }> = {
  yes: { label: 'Covered', tone: 'moss', icon: 'check-circle' },
  no: { label: 'Not covered', tone: 'amber', icon: 'close-circle' },
  depends: { label: 'It depends', tone: 'lake', icon: 'help-circle' },
};

function QuickAnswerCard({ qa }: { qa: QuickAnswer }) {
  const { fs } = useStore();
  const [open, setOpen] = useState(false);
  const v = VERDICTS[qa.verdict];
  return (
    <Card style={{ marginBottom: 10 }}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${qa.q}. ${v.label}. ${open ? 'Collapse' : 'Expand'} answer.`}
        style={{ minHeight: 44 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Pill label={v.label} tone={v.tone} icon={v.icon} />
            <Text style={[T.bodyBold(fs), { marginTop: 8 }]}>{qa.q}</Text>
            <Text style={[T.small(fs), { marginTop: 3 }]}>{qa.short}</Text>
          </View>
          <MaterialCommunityIcons
            name={open ? 'chevron-up' : 'chevron-down'}
            size={fs(20)}
            color={C.inkFaint}
            style={{ marginTop: 4 }}
          />
        </View>
      </Pressable>
      {open ? (
        <View style={{ marginTop: 10 }}>
          <Text style={[T.body(fs), { color: C.inkSoft }]}>{qa.detail}</Text>
          {qa.claim ? (
            <View style={{ marginTop: 12 }}>
              <Pressable
                onPress={() => router.push({ pathname: '/claim/new', params: { cat: qa.claim } })}
                accessibilityRole="button"
                accessibilityLabel={`Report this: ${qa.q}`}
                style={({ pressed }) => ({
                  backgroundColor: C.pine,
                  borderRadius: 999,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <Text style={{ color: C.cream, fontWeight: '800', fontSize: fs(15.5) }}>
                  Report this — start a claim
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function PolicyDetail({ policyKey }: { policyKey: 'home' | 'auto' | 'boat' }) {
  const { fs, data } = useStore();
  const p = data.policies[policyKey];
  const cov = data.coverage[policyKey];
  const deductible =
    policyKey === 'auto'
      ? `Collision $${data.policies.auto.deductibleCollision} · Comprehensive $${data.policies.auto.deductibleComprehensive}`
      : `You pay $${(data.policies[policyKey] as { deductible: number }).deductible} first`;

  return (
    <View>
      <Card style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MaterialCommunityIcons
            name={policyKey === 'home' ? 'home' : policyKey === 'auto' ? 'car' : 'sail-boat'}
            size={fs(24)}
            color={C.pine}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={T.bodyBold(fs)}>{p.subject}</Text>
            <Text style={[T.small(fs)]}>{p.detail}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <Pill label={p.id} tone="neutral" icon="identifier" />
          <Pill label="Active" tone="moss" icon="check-circle" />
        </View>
        <Text style={[T.small(fs), { marginTop: 6 }]}>
          {fmtDate(p.effective as string)} – {fmtDate(p.expires as string)}
        </Text>
      </Card>

      <Card style={{ marginBottom: 12, backgroundColor: C.marigoldSoft, borderColor: C.marigoldDeep, borderWidth: 1.5 }}>
        <Text style={{ fontSize: fs(13), fontWeight: '800', color: C.marigoldDeep, letterSpacing: 0.8 }}>
          WHAT YOU PAY YOURSELF
        </Text>
        <Text style={{ fontSize: fs(17), fontWeight: '800', color: C.ink, marginTop: 4 }}>{deductible}</Text>
        <Text style={[T.small(fs), { marginTop: 6 }]}>{cov.payYourself}</Text>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <Text style={{ fontSize: fs(13), fontWeight: '800', color: C.moss, letterSpacing: 0.8, marginBottom: 8 }}>
          WHAT'S COVERED
        </Text>
        {(cov.covered as string[]).map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <MaterialCommunityIcons name="check" size={fs(17)} color={C.moss} style={{ marginTop: 2 }} />
            <Text style={[T.body(fs), { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <Text style={{ fontSize: fs(13), fontWeight: '800', color: C.amber, letterSpacing: 0.8, marginBottom: 8 }}>
          WHAT'S NOT COVERED — AND WHY WE SAY SO
        </Text>
        {(cov.notCovered as string[]).map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <MaterialCommunityIcons name="close" size={fs(17)} color={C.amber} style={{ marginTop: 2 }} />
            <Text style={[T.body(fs), { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ backgroundColor: C.lakeSoft, borderColor: C.lake, borderWidth: 1.5 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <MaterialCommunityIcons name="information" size={fs(20)} color={C.lake} style={{ marginTop: 2 }} />
          <Text style={[T.body(fs), { flex: 1 }]}>{cov.note}</Text>
        </View>
      </Card>
    </View>
  );
}

export default function CoverageScreen() {
  const { fs, data } = useStore();
  const [q, setQ] = useState('');
  const [policyKey, setPolicyKey] = useState<'home' | 'auto' | 'boat'>('home');

  const answers = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return data.quickAnswers;
    return data.quickAnswers.filter((a) =>
      `${a.q} ${a.short} ${a.detail}`.toLowerCase().includes(s)
    );
  }, [q, data.quickAnswers]);

  const tabs: { key: 'home' | 'auto' | 'boat'; label: string }[] = [
    { key: 'home', label: 'House' },
    { key: 'auto', label: 'Car' },
    { key: 'boat', label: 'Boat' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={[T.h1(fs)]}>
          Am I covered?
        </Text>
        <Text style={[T.small(fs), { marginTop: 4 }]}>
          Plain answers for your actual policies — including the honest "no" and "it depends."
        </Text>

        <View style={{ marginTop: 16, marginBottom: 6 }}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Type what happened — pipes, deer, flood…"
            placeholderTextColor={C.inkFaint}
            accessibilityLabel="Search coverage questions"
            style={{
              minHeight: 50,
              backgroundColor: C.card,
              borderWidth: 1.5,
              borderColor: C.line,
              borderRadius: 999,
              paddingHorizontal: 18,
              fontSize: fs(15.5),
              color: C.ink,
            }}
          />
        </View>

        <SectionLabel>Common questions on this lake</SectionLabel>
        {answers.length === 0 ? (
          <Card style={{ marginBottom: 10 }}>
            <Text style={[T.small(fs)]}>
              Nothing matches that yet. Call us at (800) 555-0114 — a person answers, and we'll tell
              you straight whether it's covered.
            </Text>
          </Card>
        ) : (
          answers.map((a) => <QuickAnswerCard key={a.id} qa={a} />)
        )}

        <SectionLabel>Your policies in detail</SectionLabel>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          {tabs.map((t) => {
            const active = policyKey === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setPolicyKey(t.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={t.label}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 48,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? C.pine : C.card,
                  borderWidth: 1.5,
                  borderColor: active ? C.pine : C.line,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text
                  style={{
                    fontWeight: '800',
                    fontSize: fs(15),
                    color: active ? C.cream : C.ink,
                    fontFamily: F.body,
                  }}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <PolicyDetail policyKey={policyKey} />

        <Text style={[T.small(fs), { marginTop: 22, textAlign: 'center', color: C.inkFaint }]}>
          Coverage summaries are written for humans, not lawyers. Your policy documents have the full
          words — and Dana will walk you through any of it on the phone.
        </Text>
      </ScrollView>
    </View>
  );
}