import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { StatusBanner } from '@/src/components/StatusBanner';
import { TextSizeToggle } from '@/src/components/TextSizeToggle';
import { EmergencyModal } from '@/src/components/EmergencyModal';
import { hapticTap } from '@/src/services/haptics';
import type { CoverageScenario } from '@/src/types/domain';

type VerdictFilter = 'all' | 'yes' | 'depends' | 'no';

export default function CoverageScreen() {
  const { state, fs } = useAppStore();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VerdictFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>('sc-lake-flood');
  const [callOpen, setCallOpen] = useState(false);

  const filteredScenarios = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.coverageScenarios.filter((sc) => {
      if (filter !== 'all' && sc.verdict !== filter) return false;
      if (!q) return true;
      const hay = `${sc.question} ${sc.policyLabel} ${sc.summary} ${sc.caveat} ${sc.keywords.join(' ')}`.toLowerCase();
      return q.split(/\s+/).every((word) => hay.includes(word));
    });
  }, [state.coverageScenarios, query, filter]);

  const verdictStyle = (verdict: CoverageScenario['verdict']) => {
    if (verdict === 'yes') {
      return {
        bg: PALETTE.mossSoft,
        border: PALETTE.mossBorder,
        text: PALETTE.moss,
        icon: 'checkmark-circle' as const,
        tag: 'YES · COVERED',
      };
    }
    if (verdict === 'depends') {
      return {
        bg: PALETTE.ochreBg,
        border: PALETTE.ochreBorder,
        text: PALETTE.ochre,
        icon: 'help-circle' as const,
        tag: 'IT DEPENDS',
      };
    }
    return {
      bg: PALETTE.claySoft,
      border: PALETTE.clayBorder,
      text: PALETTE.clay,
      icon: 'close-circle' as const,
      tag: 'NO · NOT COVERED',
    };
  };

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              style={[styles.pageTitle, { fontSize: fs(26), lineHeight: fs(32) }]}
            >
              Am I covered?
            </Text>
            <Text style={[styles.pageSub, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
              Straight answers for your actual policies — including when the honest answer is &ldquo;it depends&rdquo; or &ldquo;no.&rdquo;
            </Text>
          </View>
          <TextSizeToggle />
        </View>

        <StatusBanner />

        {/* Plain-English Search Box */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={PALETTE.inkMuted} />
          <TextInput
            testID="coverage-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder="Try: deer, ceiling, flood, dock, roof, neighbor…"
            placeholderTextColor={PALETTE.inkMuted}
            accessibilityLabel="Search what is covered or not covered"
            style={[styles.searchInput, { fontSize: fs(15.5) }]}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={20} color={PALETTE.inkMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Verdict Filter Chips */}
        <View style={styles.filterRow} accessibilityRole="tablist">
          {(
            [
              { key: 'all', label: 'All (12)' },
              { key: 'yes', label: 'Yes' },
              { key: 'depends', label: 'It depends' },
              { key: 'no', label: 'No' },
            ] as const
          ).map((item) => {
            const active = filter === item.key;
            return (
              <Pressable
                key={item.key}
                testID={`coverage-filter-${item.key}`}
                onPress={() => {
                  hapticTap();
                  setFilter(item.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    {
                      color: active ? PALETTE.inkOnDark : PALETTE.ink,
                      fontSize: fs(14),
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Scenario Cards */}
        <View style={styles.scenarioList}>
          {filteredScenarios.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, { fontSize: fs(17) }]}>
                Not sure about &ldquo;{query}&rdquo;?
              </Text>
              <Text style={[styles.emptyBody, { fontSize: fs(15), lineHeight: fs(21) }]}>
                We&apos;d rather give you a straight answer in 2 minutes than make you guess. Call our Cedar Bay office and ask — asking a question never opens a claim.
              </Text>
              <Pressable
                onPress={() => setCallOpen(true)}
                accessibilityRole="button"
                style={styles.callSmallBtn}
              >
                <Ionicons name="call-outline" size={18} color={PALETTE.inkOnDark} />
                <Text style={[styles.callSmallText, { fontSize: fs(15) }]}>
                  Call Cedar Bay · {state.customer.office.phone}
                </Text>
              </Pressable>
            </View>
          ) : (
            filteredScenarios.map((sc) => {
              const vs = verdictStyle(sc.verdict);
              const isOpen = expandedId === sc.id || query.trim().length > 0;
              return (
                <Pressable
                  key={sc.id}
                  testID={`coverage-scenario-${sc.id}`}
                  onPress={() => {
                    hapticTap();
                    setExpandedId((prev) => (prev === sc.id ? null : sc.id));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${sc.question}. Answer: ${sc.verdictLabel}. You pay: ${sc.youPay}.`}
                  accessibilityState={{ expanded: isOpen }}
                  style={[styles.scenarioCard, { borderColor: isOpen ? vs.border : PALETTE.birchBorder }]}
                >
                  <View style={styles.scTopRow}>
                    <View
                      style={[
                        styles.verdictBadge,
                        { backgroundColor: vs.bg, borderColor: vs.border },
                      ]}
                    >
                      <Ionicons name={vs.icon} size={15} color={vs.text} />
                      <Text
                        style={[styles.verdictText, { color: vs.text, fontSize: fs(12.5) }]}
                      >
                        {vs.tag}
                      </Text>
                    </View>
                    <Ionicons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={PALETTE.inkMuted}
                    />
                  </View>

                  <Text style={[styles.scQuestion, { fontSize: fs(17.5), lineHeight: fs(23) }]}>
                    {sc.question}
                  </Text>

                  <Text style={[styles.scYouPay, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                    What you pay yourself: <Text style={styles.scYouPayBold}>{sc.youPay}</Text>
                  </Text>

                  {isOpen ? (
                    <View style={styles.scDetailWrap}>
                      <Text style={[styles.scSummary, { fontSize: fs(15), lineHeight: fs(22) }]}>
                        {sc.summary}
                      </Text>
                      <View
                        style={[
                          styles.caveatBox,
                          { backgroundColor: vs.bg, borderColor: vs.border },
                        ]}
                      >
                        <Text style={[styles.caveatTitle, { color: vs.text, fontSize: fs(13) }]}>
                          GOOD TO KNOW BEFOREHAND
                        </Text>
                        <Text style={[styles.caveatBody, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                          {sc.caveat}
                        </Text>
                      </View>
                      <Text style={[styles.scPolicyRef, { fontSize: fs(13) }]}>
                        Applies to: {sc.policyLabel} ({sc.policyId})
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </View>

        {/* Your 3 Policies in Plain English */}
        <Text
          accessibilityRole="header"
          style={[styles.sectionTitle, { fontSize: fs(20), lineHeight: fs(26) }]}
        >
          Your three policies in plain English
        </Text>
        <View style={styles.policyCards}>
          {state.policies.map((pol) => (
            <Pressable
              key={pol.id}
              testID={`coverage-policy-${pol.type}`}
              onPress={() => {
                hapticTap();
                router.push(`/policy/${pol.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open ${pol.shortTitle} policy details: ${pol.title}`}
              style={({ pressed }) => [
                styles.policyCard,
                { opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <View style={styles.polTopRow}>
                <Text style={[styles.polShort, { fontSize: fs(13) }]}>
                  {pol.shortTitle.toUpperCase()} · {pol.id}
                </Text>
                <Text style={[styles.polCost, { fontSize: fs(14) }]}>
                  ${pol.monthlyCost}/mo
                </Text>
              </View>
              <Text style={[styles.polTitle, { fontSize: fs(18), lineHeight: fs(23) }]}>
                {pol.title}
              </Text>
              <Text style={[styles.polSub, { fontSize: fs(14), lineHeight: fs(19) }]}>
                {pol.subtitle}
              </Text>
              <View style={styles.polFooter}>
                <Text style={[styles.polFooterLink, { fontSize: fs(14.5) }]}>
                  See deductibles, limits &amp; exclusions
                </Text>
                <Ionicons name="arrow-forward" size={18} color={PALETTE.pineDeep} />
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <EmergencyModal
        visible={callOpen}
        mode="office"
        onClose={() => setCallOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PALETTE.birchPaper,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 38,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  pageTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  pageSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: 3,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 54,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.body,
    color: PALETTE.ink,
    paddingVertical: 10,
  },
  clearBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: PALETTE.birchElevated,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: PALETTE.pineDeep,
    borderColor: PALETTE.pineDeep,
  },
  filterText: {
    fontFamily: FONTS.bodyBold,
  },
  scenarioList: {
    gap: 12,
    marginBottom: 24,
  },
  scenarioCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    padding: 16,
    gap: 8,
  },
  scTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  verdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.md,
    borderWidth: 1,
    maxWidth: '88%',
  },
  verdictText: {
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  scQuestion: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  scYouPay: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  scYouPayBold: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  scDetailWrap: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PALETTE.birchMuted,
    gap: 10,
  },
  scSummary: {
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  caveatBox: {
    borderRadius: RADII.sm,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  caveatTitle: {
    fontFamily: FONTS.monoBold,
    letterSpacing: 0.5,
  },
  caveatBody: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.ink,
  },
  scPolicyRef: {
    fontFamily: FONTS.mono,
    color: PALETTE.inkMuted,
  },
  emptyCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 18,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  emptyBody: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  callSmallBtn: {
    minHeight: 50,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.pineDeep,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  callSmallText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.inkOnDark,
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
    marginBottom: 12,
  },
  policyCards: {
    gap: 12,
  },
  policyCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 6,
  },
  polTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  polShort: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.pineDeep,
    letterSpacing: 0.5,
  },
  polCost: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkMuted,
  },
  polTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  polSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  polFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  polFooterLink: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
});
