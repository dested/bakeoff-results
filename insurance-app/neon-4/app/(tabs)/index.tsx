import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { BrandMark } from '@/src/components/BrandMark';
import { StatusBanner } from '@/src/components/StatusBanner';
import { TextSizeToggle } from '@/src/components/TextSizeToggle';
import { EmergencyModal } from '@/src/components/EmergencyModal';
import { hapticTap } from '@/src/services/haptics';

export default function HomeScreen() {
  const { state, fs, clearDraft } = useAppStore();
  const insets = useSafeAreaInsets();
  const [callModalOpen, setCallModalOpen] = useState(false);

  const waitingOnCustomer = state.claims.filter((c) => c.waitingOn === 'customer');
  const recentNonSeedClaims = state.claims.filter(
    (c) => c.id !== 'CLM-2026-0412' && c.id !== 'CLM-2025-0189'
  );
  const { billing, customer, policies, draft, outbox } = state;

  const getPolicyIcon = (type: 'auto' | 'home' | 'boat'): keyof typeof Ionicons.glyphMap => {
    if (type === 'auto') return 'car-outline';
    if (type === 'home') return 'home-outline';
    return 'boat-outline';
  };

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Warm lakeside brand header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <BrandMark size={42} variant="dark" />
            <View style={styles.brandTextWrap}>
              <Text
                accessibilityRole="header"
                style={[styles.brandName, { fontSize: fs(21), lineHeight: fs(25) }]}
              >
                Harbor &amp; Pine
              </Text>
              <Text style={[styles.brandSub, { fontSize: fs(13), lineHeight: fs(17) }]}>
                Cedar Lake Mutual · {customer.firstName} {customer.lastName}
              </Text>
            </View>
          </View>
          <TextSizeToggle />
        </View>

        {/* Always-honest connectivity / queued / synced status */}
        <StatusBanner />

        {/* Unfinished claim draft recovery card */}
        {draft ? (
          <View
            testID="home-resume-draft-card"
            style={styles.draftCard}
            accessibilityRole="summary"
          >
            <View style={styles.draftTopRow}>
              <Ionicons name="create-outline" size={22} color={PALETTE.pineDeep} />
              <Text style={[styles.draftTitle, { fontSize: fs(16) }]}>
                Unfinished claim saved on your phone
              </Text>
            </View>
            <Text style={[styles.draftSub, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
              {draft.what || 'Draft started'} · Step {draft.step} of 4. Pick right back up where you left off.
            </Text>
            <View style={styles.draftActions}>
              <Pressable
                testID="home-resume-draft-btn"
                onPress={() => {
                  hapticTap();
                  router.push('/report');
                }}
                accessibilityRole="button"
                accessibilityLabel="Continue unfinished claim"
                style={({ pressed }) => [
                  styles.draftPrimaryBtn,
                  { opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Text style={[styles.draftPrimaryText, { fontSize: fs(15.5) }]}>
                  Continue claim
                </Text>
                <Ionicons name="arrow-forward" size={18} color={PALETTE.inkOnDark} />
              </Pressable>
              <Pressable
                testID="home-discard-draft-btn"
                onPress={() => {
                  hapticTap();
                  clearDraft();
                }}
                accessibilityRole="button"
                accessibilityLabel="Start over and clear saved draft"
                style={styles.draftDiscardBtn}
              >
                <Text style={[styles.draftDiscardText, { fontSize: fs(14.5) }]}>Start over</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* PRIMARY HERO 1: Something happened (Report a claim) */}
        <Pressable
          testID="home-report-claim-btn"
          onPress={() => {
            hapticTap();
            router.push('/report');
          }}
          accessibilityRole="button"
          accessibilityLabel="Something happened. Report a claim in under two minutes, even without signal."
          style={({ pressed }) => [
            styles.heroAction,
            {
              backgroundColor: pressed ? PALETTE.lanternDeep : PALETTE.lantern,
              transform: [{ scale: pressed ? 0.988 : 1 }],
            },
          ]}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroIconCircle} accessibilityElementsHidden>
              <Ionicons name="alert-circle" size={28} color="#FFFDF9" />
            </View>
            <View style={styles.heroTextWrap}>
              <Text style={[styles.heroTitle, { fontSize: fs(22), lineHeight: fs(27) }]}>
                Something happened
              </Text>
              <Text style={[styles.heroSub, { fontSize: fs(15), lineHeight: fs(21) }]}>
                Report a car, house, or boat claim in under 2 minutes. Works even with no signal.
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={24}
              color="#FFFDF9"
              accessibilityElementsHidden
            />
          </View>
        </Pressable>

        {/* PRIMARY HERO 2: One-Tap Proof of Insurance Card (Offline + Night-Readable) */}
        <Pressable
          testID="home-id-card-btn"
          onPress={() => {
            hapticTap();
            router.push('/card');
          }}
          accessibilityRole="button"
          accessibilityLabel="Show Insurance Card. One tap, works with no signal, night-readable for a police officer."
          style={({ pressed }) => [
            styles.idCardBtn,
            {
              backgroundColor: pressed ? PALETTE.pineMid : PALETTE.pineDeep,
              transform: [{ scale: pressed ? 0.988 : 1 }],
            },
          ]}
        >
          <View style={styles.idCardRow}>
            <View style={styles.idCardIconBox} accessibilityElementsHidden>
              <Ionicons name="card" size={24} color="#E5B971" />
            </View>
            <View style={styles.heroTextWrap}>
              <Text style={[styles.idCardTitle, { fontSize: fs(19), lineHeight: fs(24) }]}>
                Show Insurance Card
              </Text>
              <Text style={[styles.idCardSub, { fontSize: fs(14), lineHeight: fs(19) }]}>
                2021 Subaru Outback · Ready offline · Dark-readable
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={22}
              color="#E5B971"
              accessibilityElementsHidden
            />
          </View>
        </Pressable>

        {/* Newly queued offline claims (visible right on Home so the person always sees the truth) */}
        {outbox.map((item) => (
          <Pressable
            key={item.clientClaimId}
            testID={`home-queued-claim-${item.clientClaimId}`}
            onPress={() => {
              hapticTap();
              router.push('/(tabs)/claims');
            }}
            accessibilityRole="button"
            accessibilityLabel={`Saved offline claim: ${item.what}. Waiting for signal.`}
            style={styles.queuedHomeCard}
          >
            <View style={styles.pillRow}>
              <View style={styles.ochrePill}>
                <Ionicons
                  name={item.syncState === 'sending' ? 'cloud-upload-outline' : 'cloud-offline-outline'}
                  size={15}
                  color={PALETTE.ochre}
                />
                <Text style={[styles.ochrePillText, { fontSize: fs(12.5) }]}>
                  {item.syncState === 'sending'
                    ? 'SENDING NOW…'
                    : 'SAVED ON PHONE · WAITING FOR SIGNAL'}
                </Text>
              </View>
            </View>
            <Text style={[styles.cardHeading, { fontSize: fs(17), lineHeight: fs(22) }]}>
              {item.what}
            </Text>
            <Text style={[styles.cardBody, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
              {item.assetName} · {item.where}
            </Text>
          </Pressable>
        ))}

        {/* Newly synced claims (e.g. deer claim just received!) */}
        {recentNonSeedClaims.map((claim) => {
          const adjMessages = claim.messages.filter((m) => m.sender === 'adjuster');
          const latestAdj = adjMessages[adjMessages.length - 1];
          return (
            <Pressable
              key={claim.id}
              testID={`home-recent-claim-${claim.id}`}
              onPress={() => {
                hapticTap();
                router.push(`/claim/${claim.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open claim ${claim.claimNumber}: ${claim.what}. Status: ${claim.status}`}
              style={({ pressed }) => [
                styles.syncedClaimCard,
                { opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <View style={styles.pillRow}>
                <View style={styles.mossPill}>
                  <Ionicons name="checkmark-circle" size={15} color={PALETTE.moss} />
                  <Text style={[styles.mossPillText, { fontSize: fs(12.5) }]}>
                    {claim.status.toUpperCase()} · {claim.claimNumber}
                  </Text>
                </View>
              </View>
              <Text style={[styles.cardHeading, { fontSize: fs(17.5), lineHeight: fs(23) }]}>
                {claim.what}
              </Text>
              <Text style={[styles.cardBody, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                {latestAdj
                  ? `${claim.adjuster.name}: "${latestAdj.text.slice(0, 92)}…"`
                  : `${claim.adjuster.name} has your claim — tap to view updates & thread.`}
              </Text>
              <View style={styles.inlineLinkRow}>
                <Text style={[styles.inlineLinkText, { fontSize: fs(15) }]}>
                  Open claim &amp; messages
                </Text>
                <Ionicons name="arrow-forward" size={18} color={PALETTE.pineDeep} />
              </View>
            </Pressable>
          );
        })}

        {/* IMPOSSIBLE-TO-MISS "Waiting on you" Callout for Active Boathouse Claim */}
        {waitingOnCustomer.map((claim) => (
          <Pressable
            key={claim.id}
            testID={`home-waiting-claim-${claim.id}`}
            onPress={() => {
              hapticTap();
              router.push(`/claim/${claim.id}`);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Action needed. Waiting on you for claim ${claim.claimNumber}: ${claim.waitingSummary}`}
            style={({ pressed }) => [
              styles.waitingCard,
              { opacity: pressed ? 0.92 : 1 },
            ]}
          >
            <View style={styles.waitingBadge}>
              <Ionicons name="hand-left" size={16} color="#FFFDF9" />
              <Text style={[styles.waitingBadgeText, { fontSize: fs(12.5) }]}>
                WAITING ON YOU · {claim.claimNumber}
              </Text>
            </View>
            <Text style={[styles.cardHeading, { fontSize: fs(18), lineHeight: fs(23) }]}>
              {claim.what}
            </Text>
            <Text style={[styles.waitingSummaryText, { fontSize: fs(15), lineHeight: fs(21) }]}>
              {claim.waitingSummary}
            </Text>
            <View style={styles.waitingFooter}>
              <Text style={[styles.waitingCta, { fontSize: fs(15.5) }]}>
                Reply to {claim.adjuster.name}
              </Text>
              <Ionicons name="arrow-forward" size={18} color={PALETTE.lantern} />
            </View>
          </Pressable>
        ))}

        {/* Upcoming Bill Card (Due in 6 days + why it went up) */}
        <Pressable
          testID="home-bill-card"
          onPress={() => {
            hapticTap();
            router.push('/(tabs)/billing');
          }}
          accessibilityRole="button"
          accessibilityLabel={
            billing.status === 'paid'
              ? `Bill paid. ${billing.amountDue} dollars paid.`
              : `Bill due in ${billing.dueInDays} days: ${billing.amountDue} dollars, up ${billing.changeAmount} dollars since last bill. Tap to see why and pay.`
          }
          style={({ pressed }) => [styles.paperCard, { opacity: pressed ? 0.92 : 1 }]}
        >
          <View style={styles.billTopRow}>
            <View style={styles.billLeft}>
              <Text style={[styles.eyebrow, { fontSize: fs(12.5) }]}>
                {billing.status === 'paid' ? 'BILLING · ALL SET' : `BILL DUE IN ${billing.dueInDays} DAYS`}
              </Text>
              <Text style={[styles.billAmount, { fontSize: fs(26), lineHeight: fs(32) }]}>
                ${billing.amountDue.toFixed(2)}
              </Text>
              <Text style={[styles.cardBody, { fontSize: fs(14), lineHeight: fs(19) }]}>
                {billing.status === 'paid'
                  ? `Paid ${billing.lastReceipt?.paidDateLabel || 'today'} · Home, Car & Boat`
                  : `Due ${billing.dueDate} · House, Car & Boat`}
              </Text>
            </View>

            <View style={styles.billRight}>
              {billing.status === 'due' ? (
                <View style={styles.upPill}>
                  <Text style={[styles.upPillText, { fontSize: fs(13) }]}>
                    +${billing.changeAmount.toFixed(0)} · Why?
                  </Text>
                </View>
              ) : (
                <View style={styles.mossPill}>
                  <Ionicons name="checkmark-circle" size={15} color={PALETTE.moss} />
                  <Text style={[styles.mossPillText, { fontSize: fs(13) }]}>Paid</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={20} color={PALETTE.inkMuted} />
            </View>
          </View>
        </Pressable>

        {/* Your Policies — Quick Plain-English Access */}
        <View style={styles.sectionHeader}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionTitle, { fontSize: fs(19), lineHeight: fs(24) }]}
          >
            Your policies
          </Text>
          <Pressable
            onPress={() => {
              hapticTap();
              router.push('/(tabs)/coverage');
            }}
            accessibilityRole="button"
            accessibilityLabel="Ask am I covered"
            style={styles.sectionActionBtn}
          >
            <Text style={[styles.sectionActionText, { fontSize: fs(14.5) }]}>
              Am I covered?
            </Text>
          </Pressable>
        </View>

        <View style={styles.policyList}>
          {policies.map((policy) => (
            <Pressable
              key={policy.id}
              testID={`home-policy-${policy.type}`}
              onPress={() => {
                hapticTap();
                router.push(`/policy/${policy.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${policy.shortTitle} policy: ${policy.title}. Policy number ${policy.id}.`}
              style={({ pressed }) => [
                styles.policyRow,
                { backgroundColor: pressed ? PALETTE.birchMuted : PALETTE.birchElevated },
              ]}
            >
              <View style={styles.policyIconCircle} accessibilityElementsHidden>
                <Ionicons name={getPolicyIcon(policy.type)} size={22} color={PALETTE.pineDeep} />
              </View>
              <View style={styles.policyTextWrap}>
                <Text style={[styles.policyTitle, { fontSize: fs(16.5), lineHeight: fs(21) }]}>
                  {policy.shortTitle} · {policy.title}
                </Text>
                <Text style={[styles.policySub, { fontSize: fs(13.5), lineHeight: fs(18) }]}>
                  {policy.id} · {policy.deductibles[0]?.amount} deductible
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={PALETTE.inkMuted} />
            </Pressable>
          ))}
        </View>

        {/* Calm local office footer */}
        <Pressable
          testID="home-call-office-btn"
          onPress={() => {
            hapticTap();
            setCallModalOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Call Harbor and Pine Cedar Bay Office at ${customer.office.phone}`}
          style={({ pressed }) => [
            styles.officeCard,
            { opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <Ionicons name="call-outline" size={22} color={PALETTE.pineDeep} />
          <View style={styles.policyTextWrap}>
            <Text style={[styles.officeTitle, { fontSize: fs(15.5) }]}>
              Talk to Cedar Bay Office · {customer.office.phone}
            </Text>
            <Text style={[styles.officeSub, { fontSize: fs(13.5) }]}>
              112 Harbor St · Real neighbors, never a phone tree
            </Text>
          </View>
        </Pressable>
      </ScrollView>

      <EmergencyModal
        visible={callModalOpen}
        mode="office"
        onClose={() => setCallModalOpen(false)}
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
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  brandTextWrap: {
    flex: 1,
  },
  brandName: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.pineDeep,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 1,
  },
  draftCard: {
    backgroundColor: PALETTE.pineSoft,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.mossBorder,
    padding: 16,
    marginBottom: 14,
    gap: 8,
  },
  draftTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  draftTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
    flex: 1,
  },
  draftSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  draftActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  draftPrimaryBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.pineDeep,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  draftPrimaryText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.inkOnDark,
  },
  draftDiscardBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    justifyContent: 'center',
  },
  draftDiscardText: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.pineDeep,
    textDecorationLine: 'underline',
  },
  heroAction: {
    borderRadius: RADII.xl,
    padding: 20,
    marginBottom: 12,
    minHeight: 104,
    justifyContent: 'center',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,253,249,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  heroTextWrap: {
    flex: 1,
    flexShrink: 1,
  },
  heroTitle: {
    fontFamily: FONTS.displayBold,
    color: '#FFFDF9',
  },
  heroSub: {
    fontFamily: FONTS.body,
    color: '#FDEBE2',
    marginTop: 4,
  },
  idCardBtn: {
    borderRadius: RADII.lg,
    padding: 18,
    marginBottom: 16,
    minHeight: 82,
    justifyContent: 'center',
  },
  idCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  idCardIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(229,185,113,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(229,185,113,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  idCardTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.inkOnDark,
  },
  idCardSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkOnDarkMuted,
    marginTop: 2,
  },
  queuedHomeCard: {
    backgroundColor: PALETTE.ochreBg,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.ochreBorder,
    padding: 16,
    marginBottom: 14,
    gap: 6,
  },
  syncedClaimCard: {
    backgroundColor: PALETTE.mossSoft,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.mossBorder,
    padding: 16,
    marginBottom: 14,
    gap: 6,
  },
  waitingCard: {
    backgroundColor: PALETTE.lanternSoft,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: PALETTE.lantern,
    padding: 16,
    marginBottom: 14,
    gap: 8,
  },
  waitingBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PALETTE.lantern,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.md,
    maxWidth: '100%',
  },
  waitingBadgeText: {
    fontFamily: FONTS.bodyBold,
    color: '#FFFDF9',
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  waitingSummaryText: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.ink,
  },
  waitingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  waitingCta: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.lantern,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ochrePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(138,90,16,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.md,
    maxWidth: '100%',
  },
  ochrePillText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ochre,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  mossPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(30,91,67,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.md,
    maxWidth: '100%',
  },
  mossPillText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.moss,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  cardHeading: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  cardBody: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  inlineLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  inlineLinkText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  paperCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    marginBottom: 20,
  },
  billTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  billLeft: {
    flex: 1,
    minWidth: 170,
  },
  eyebrow: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkMuted,
    letterSpacing: 0.6,
  },
  billAmount: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
    marginTop: 2,
  },
  billRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  upPill: {
    backgroundColor: PALETTE.ochreBg,
    borderWidth: 1,
    borderColor: PALETTE.ochreBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  upPillText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ochre,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  sectionActionBtn: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  sectionActionText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
    textDecorationLine: 'underline',
  },
  policyList: {
    gap: 10,
    marginBottom: 16,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 68,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
  },
  policyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: PALETTE.pineSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  policyTextWrap: {
    flex: 1,
    flexShrink: 1,
  },
  policyTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  policySub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 2,
  },
  officeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchMuted,
    borderWidth: 1,
    borderColor: PALETTE.birchBorder,
    minHeight: 64,
  },
  officeTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
  },
  officeSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: 2,
  },
});
