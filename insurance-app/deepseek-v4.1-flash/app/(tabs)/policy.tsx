import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { BrandHeader } from '@/components/Header';
import { ConnectivityStrip } from '@/components/ConnectivityStrip';
import { Card } from '@/ui/Card';
import { AppText } from '@/ui/AppText';
import { Icon, IconName } from '@/ui/Icon';
import { SegmentedControl, Pill } from '@/components/Common';
import { colors, radius, space } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { COMPANY_PHONE, POLICIES } from '@/data/seed';
import { usdWhole } from '@/lib/format';
import type { Category, PolicyScenario, ScenarioVerdict } from '@/lib/types';

const VERDICT: Record<
  ScenarioVerdict,
  { label: string; bg: string; border: string; fg: string; icon: IconName; pill: 'sage' | 'amber' | 'coral' }
> = {
  yes: {
    label: 'Yes',
    bg: colors.pineMist,
    border: '#C7DDD0',
    fg: colors.success,
    icon: 'checkmark-circle',
    pill: 'sage',
  },
  depends: {
    label: 'It depends',
    bg: colors.amberMist,
    border: '#EFD5A5',
    fg: colors.warning,
    icon: 'help-circle',
    pill: 'amber',
  },
  no: {
    label: 'No',
    bg: colors.coralMist,
    border: '#F0C8B9',
    fg: colors.coralDark,
    icon: 'close-circle',
    pill: 'coral',
  },
};

function VerdictBox({ scenario, compact = false }: { scenario: PolicyScenario; compact?: boolean }) {
  const v = VERDICT[scenario.verdict];
  return (
    <View
      style={[
        styles.verdictBox,
        { backgroundColor: v.bg, borderColor: v.border },
        compact && { marginTop: 0 },
      ]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.verdictHead}>
        <Icon name={v.icon} size={24} color={v.fg} />
        <AppText variant="h3" color={v.fg} style={{ flex: 1 }}>
          {scenario.headline}
        </AppText>
      </View>
      <AppText variant="body" color={colors.ink} style={{ marginTop: 8 }}>
        {scenario.detail}
      </AppText>
      {scenario.actionNote ? (
        <View style={styles.actionNote}>
          <Icon name="call-outline" size={18} color={v.fg} />
          <AppText variant="smallBold" color={v.fg} style={{ flex: 1 }}>
            {scenario.actionNote}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function findScenario(policy: (typeof POLICIES)[Category], query: string): PolicyScenario | null {
  const q = query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q) return null;
  const tokens = q.split(' ').filter((t) => t.length > 2 && !['the', 'my', 'and', 'for', 'with', 'does', 'what', 'cover', 'covered', 'if'].includes(t));
  let best: PolicyScenario | null = null;
  let bestScore = 0;
  for (const s of policy.scenarios) {
    let score = 0;
    const question = s.question.toLowerCase();
    if (question.includes(q) || q.includes(question.replace(/[.?!]/g, ''))) score += 8;
    for (const tok of tokens) {
      if (s.tags.some((tag) => tag === tok || tag.startsWith(tok) || tok.startsWith(tag))) score += 3;
      if (question.includes(tok)) score += 2;
      if (s.detail.toLowerCase().includes(tok)) score += 0.5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return bestScore >= 2.5 ? best : null;
}

export default function PolicyScreen() {
  const { textSize } = useApp();
  const [category, setCategory] = useState<Category>('auto');
  const [openId, setOpenId] = useState<string | null>(POLICIES.auto.scenarios[0].id);
  const [query, setQuery] = useState('');
  const policy = POLICIES[category];
  const best = useMemo(() => findScenario(policy, query), [policy, query]);

  const changeCategory = (next: Category) => {
    setCategory(next);
    setOpenId(POLICIES[next].scenarios[0].id);
    setQuery('');
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView
        testID="policy-scroll"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHeader />
        <ConnectivityStrip />
        <View style={styles.content}>
          <AppText variant="eyebrow" color={colors.coralDark}>
            Your coverage
          </AppText>
          <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
            Am I covered?
          </AppText>
          <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 6 }}>
            Your real policy, in everyday words. When the answer is no or “it depends,” we say so right here.
          </AppText>

          <View style={{ marginTop: 16, marginBottom: 18 }}>
            <SegmentedControl
              options={[
                { key: 'auto', label: 'Auto', icon: 'car-sport-outline' },
                { key: 'home', label: 'Home', icon: 'home-outline' },
                { key: 'boat', label: 'Boat', icon: 'boat-outline' },
              ]}
              value={category}
              onChange={changeCategory}
              testIDPrefix="policy-tab"
            />
          </View>

          <Card style={{ padding: 20 }}>
            <View style={styles.policyTop}>
              <Pill label={`${policy.label} policy`} tone="pine" icon="shield-checkmark-outline" />
              <AppText variant="caption" color={colors.inkSoft}>
                {policy.policyNumber}
              </AppText>
            </View>
            <AppText variant="h2" style={{ marginTop: 10 }}>
              {policy.nickname}
            </AppText>
            <AppText variant="serifQuote" color={colors.ink} style={{ marginTop: 10 }}>
              {policy.plainSummary}
            </AppText>
            <View style={styles.policyMeta}>
              <View style={styles.metaItem}>
                <AppText variant="eyebrow" color={colors.inkMuted}>
                  Effective
                </AppText>
                <AppText variant="smallBold" color={colors.ink}>
                  {policy.effective}
                </AppText>
              </View>
              <View style={styles.metaItem}>
                <AppText variant="eyebrow" color={colors.inkMuted}>
                  Renews
                </AppText>
                <AppText variant="smallBold" color={colors.ink}>
                  {policy.renews}
                </AppText>
              </View>
              <View style={styles.metaItem}>
                <AppText variant="eyebrow" color={colors.inkMuted}>
                  Premium
                </AppText>
                <AppText variant="smallBold" color={colors.ink}>
                  {policy.premiumNote}
                </AppText>
              </View>
            </View>
          </Card>

          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            Know this first
          </AppText>
          <Card tone="warm" style={{ padding: 16 }}>
            {policy.watchOut.map((item, index) => {
              const v = VERDICT[item.verdict];
              return (
                <View
                  key={item.title}
                  style={[styles.watchRow, index > 0 && { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, marginTop: 14 }]}
                >
                  <View style={[styles.watchIcon, { backgroundColor: v.bg }]}>
                    <Icon name={v.icon} size={21} color={v.fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <Pill label={v.label} tone={v.pill} />
                    </View>
                    <AppText variant="bodyBold" style={{ marginTop: 5 }}>
                      {item.title}
                    </AppText>
                    <AppText variant="small" style={{ marginTop: 2 }}>
                      {item.detail}
                    </AppText>
                  </View>
                </View>
              );
            })}
          </Card>

          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            Am I covered if…
          </AppText>
          <AppText variant="small" color={colors.inkSoft} style={{ marginBottom: 12 }}>
            Tap a question, or type your own worry. We’ll give you the honest answer for your policy.
          </AppText>

          <Card style={{ padding: 16, marginBottom: 14 }}>
            <AppText variant="label" color={colors.ink} style={{ marginBottom: 8 }}>
              Ask in your own words
            </AppText>
            <View style={styles.searchRow}>
              <Icon name="search-outline" size={22} color={colors.inkSoft} />
              <TextInput
                testID="policy-query"
                accessibilityLabel="Ask if you're covered. Type a situation, like hit a deer or flood."
                value={query}
                onChangeText={setQuery}
                placeholder={category === 'auto' ? 'Try: hit a deer, delivery' : category === 'home' ? 'Try: flood, burst pipe' : 'Try: rock, dock, theft'}
                placeholderTextColor={colors.inkMuted}
                style={[styles.searchInput, { fontSize: Math.round(17 * (textSize === 'largest' ? 1.3 : 1)) }]}
                returnKeyType="search"
                autoCorrect={false}
              />
              {query.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear your question"
                  onPress={() => setQuery('')}
                  style={styles.clearBtn}
                >
                  <Icon name="close-circle" size={24} color={colors.inkMuted} />
                </Pressable>
              ) : null}
            </View>
            {query.trim().length > 0 ? (
              best ? (
                <View style={{ marginTop: 12 }} testID="policy-search-result" accessibilityLiveRegion="polite">
                  <AppText variant="smallBold" color={colors.inkSoft} style={{ marginBottom: 6 }}>
                    Closest answer in your {policy.label.toLowerCase()} policy:
                  </AppText>
                  <VerdictBox scenario={best} compact />
                </View>
              ) : (
                <View style={styles.noMatch} testID="policy-search-result" accessibilityLiveRegion="polite">
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                    <Icon name="help-circle" size={23} color={colors.warning} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyBold" color={colors.ink}>
                        We can’t tell from your policy alone.
                      </AppText>
                      <AppText variant="small" style={{ marginTop: 4 }}>
                        This one needs a person. Call {COMPANY_PHONE} and ask for Daniel — he’ll tell you straight before you file.
                      </AppText>
                    </View>
                  </View>
                </View>
              )
            ) : null}
          </Card>

          {policy.scenarios.map((s) => {
            const open = openId === s.id;
            const v = VERDICT[s.verdict];
            return (
              <View key={s.id} style={styles.accWrap}>
                <Pressable
                  testID={`scenario-${s.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.question} ${open ? `Answer: ${s.headline} ${s.detail}` : 'Show answer'}`}
                  accessibilityState={{ expanded: open }}
                  onPress={() => {
                    void tapFeedback();
                    setOpenId(open ? null : s.id);
                  }}
                  style={({ pressed }) => [
                    styles.accHead,
                    open && { backgroundColor: colors.surface, borderColor: colors.lineStrong, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
                    pressed && { opacity: 0.8 },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                >
                  <AppText variant="label" color={colors.ink} style={{ flex: 1 }}>
                    {s.question}
                  </AppText>
                  {!open ? <Pill label={v.label} tone={v.pill} /> : null}
                  <Icon name={open ? 'chevron-up' : 'chevron-down'} size={21} color={colors.inkMuted} />
                </Pressable>
                {open ? (
                  <View style={styles.accBody}>
                    <VerdictBox scenario={s} compact />
                  </View>
                ) : null}
              </View>
            );
          })}

          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            What’s covered
          </AppText>
          <Card style={{ padding: 18 }}>
            {policy.covered.map((item, i) => (
              <View key={item.title} style={[styles.coverageRow, i > 0 && { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line }]}>
                <Icon name="checkmark-circle" size={23} color={colors.success} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyBold" color={colors.ink}>
                    {item.title}
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    {item.detail}
                  </AppText>
                </View>
              </View>
            ))}
          </Card>

          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            What isn’t covered
          </AppText>
          <Card tone="coral" style={{ padding: 18, borderColor: '#EFC8BA' }}>
            {policy.notCovered.map((item, i) => (
              <View key={item.title} style={[styles.coverageRow, i > 0 && { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#EFC8BA' }]}>
                <Icon name="close-circle" size={23} color={colors.coralDark} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyBold" color={colors.ink}>
                    {item.title}
                  </AppText>
                  <AppText variant="small" color={colors.ink} style={{ marginTop: 2 }}>
                    {item.detail}
                  </AppText>
                </View>
              </View>
            ))}
          </Card>

          <AppText variant="h2" style={styles.sectionTitle} accessibilityRole="header">
            What you’d pay
          </AppText>
          <Card style={{ padding: 20 }}>
            <View style={styles.deductRow}>
              <View style={{ flex: 1, minWidth: 160 }}>
                <AppText variant="eyebrow" color={colors.inkSoft}>
                  {policy.pay.deductibleLabel}
                </AppText>
                <AppText variant="amount" style={{ marginTop: 2 }}>
                  {usdWhole(policy.pay.deductible)}
                </AppText>
                <AppText variant="small" style={{ marginTop: 2 }}>
                  for each covered loss, then we pay the rest up to your limits.
                </AppText>
              </View>
              <View style={styles.deductBadge}>
                <Icon name="receipt-outline" size={25} color={colors.pine} />
                <AppText variant="caption" color={colors.pine} style={{ marginTop: 4, textAlign: 'center', fontFamily: 'Manrope_700Bold' }}>
                  Your share
                </AppText>
              </View>
            </View>
            <View style={{ marginTop: 16 }}>
              {policy.pay.rows.map((row, i) => (
                <View key={row.label} style={[styles.payRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                  <AppText variant="smallBold" color={colors.ink} style={{ flex: 1 }}>
                    {row.label}
                  </AppText>
                  <AppText variant="small" style={{ flex: 1.35 }}>
                    {row.value}
                  </AppText>
                </View>
              ))}
            </View>
            <View style={styles.bottomLine}>
              <AppText variant="bodyBold" color={colors.ink}>
                {policy.pay.bottomLine}
              </AppText>
            </View>
          </Card>

          <Card tone="warm" style={{ marginTop: 16 }}>
            <AppText variant="eyebrow" color={colors.inkSoft}>
              Policy details
            </AppText>
            <AppText variant="small" style={{ marginTop: 6 }}>
              {policy.policyNumber} · Effective {policy.effective} · Renews {policy.renews} · {policy.premiumNote}
            </AppText>
            <AppText variant="small" style={{ marginTop: 6 }}>
              Need the full policy in large print? Call {COMPANY_PHONE} and we’ll mail it to you.
            </AppText>
          </Card>

          <View style={{ height: 24 }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 30 },
  content: { paddingHorizontal: space.xl, paddingTop: 18 },
  policyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  policyMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  metaItem: { minWidth: 96, flexGrow: 1 },
  sectionTitle: { marginTop: 26, marginBottom: 10 },
  watchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  watchIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdictBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 14,
  },
  verdictHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  actionNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(23,38,34,0.1)',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    minHeight: 54,
  },
  searchInput: {
    flex: 1,
    minHeight: 50,
    color: colors.ink,
    fontFamily: 'Manrope_500Medium',
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  clearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noMatch: {
    backgroundColor: colors.amberMist,
    borderWidth: 1,
    borderColor: '#EFD5A5',
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 12,
  },
  accWrap: { marginBottom: 10 },
  accHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 58,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceWarm,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  accBody: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.lineStrong,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    padding: 10,
  },
  coverageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  deductRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 14,
  },
  deductBadge: {
    width: 92,
    minHeight: 92,
    borderRadius: 46,
    backgroundColor: colors.pineMist,
    borderWidth: 1,
    borderColor: '#D0E0D6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  payRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 11,
  },
  bottomLine: {
    backgroundColor: colors.amberMist,
    borderRadius: radius.md,
    padding: 13,
    marginTop: 10,
  },
});
