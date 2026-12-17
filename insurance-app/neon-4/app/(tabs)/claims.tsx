import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { StatusBanner } from '@/src/components/StatusBanner';
import { TextSizeToggle } from '@/src/components/TextSizeToggle';
import { BigButton } from '@/src/components/BigButton';
import { AdjusterAvatar } from '@/src/components/AdjusterAvatar';
import { hapticTap } from '@/src/services/haptics';

export default function ClaimsScreen() {
  const { state, fs } = useAppStore();
  const insets = useSafeAreaInsets();

  const activeClaims = state.claims.filter((c) => !c.payout);
  const pastClaims = state.claims.filter((c) => Boolean(c.payout));

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              style={[styles.pageTitle, { fontSize: fs(26), lineHeight: fs(32) }]}
            >
              Where is my claim?
            </Text>
            <Text style={[styles.pageSub, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
              Who has it, what happens next, and your adjuster messages.
            </Text>
          </View>
          <TextSizeToggle />
        </View>

        <StatusBanner />

        <BigButton
          testID="claims-new-report-btn"
          label="Report something new"
          subtitle="Takes under 2 minutes — works offline"
          variant="lantern"
          icon={<Ionicons name="add-circle-outline" size={22} color="#FFFDF9" />}
          onPress={() => router.push('/report')}
          style={{ marginBottom: 20 }}
        />

        {/* Queued Offline Claims */}
        {state.outbox.length > 0 ? (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionTitle, { fontSize: fs(18) }]}
            >
              Saved on your phone ({state.outbox.length})
            </Text>
            {state.outbox.map((item) => (
              <View
                key={item.clientClaimId}
                testID={`claims-queued-${item.clientClaimId}`}
                style={styles.queuedCard}
                accessibilityRole="summary"
              >
                <View style={styles.ochreBadge}>
                  <Ionicons
                    name={item.syncState === 'sending' ? 'cloud-upload-outline' : 'cloud-offline-outline'}
                    size={15}
                    color={PALETTE.ochre}
                  />
                  <Text style={[styles.ochreBadgeText, { fontSize: fs(12.5) }]}>
                    {item.syncState === 'sending'
                      ? 'SENDING TO HARBOR & PINE…'
                      : 'WAITING FOR SIGNAL · SAVED ON PHONE'}
                  </Text>
                </View>

                <Text style={[styles.claimTitle, { fontSize: fs(18), lineHeight: fs(23) }]}>
                  {item.what}
                </Text>
                <Text style={[styles.claimMeta, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                  {item.assetName} · {item.where}
                </Text>
                <Text style={[styles.queuedHint, { fontSize: fs(14), lineHeight: fs(19) }]}>
                  {item.syncState === 'sending'
                    ? 'Signal returned — transmitting once now.'
                    : 'Survives closing the app or losing battery. Sends by itself once you have signal.'}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Active Claims */}
        <View style={styles.section}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionTitle, { fontSize: fs(18) }]}
          >
            Being worked on ({activeClaims.length})
          </Text>

          {activeClaims.map((claim) => {
            const isWaitingOnCustomer = claim.waitingOn === 'customer';
            return (
              <Pressable
                key={claim.id}
                testID={`claim-card-${claim.id}`}
                onPress={() => {
                  hapticTap();
                  router.push(`/claim/${claim.id}`);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Claim ${claim.claimNumber}: ${claim.what}. Status: ${claim.status}. ${claim.waitingSummary}`}
                style={({ pressed }) => [
                  styles.claimCard,
                  isWaitingOnCustomer && styles.claimCardWaiting,
                  { opacity: pressed ? 0.92 : 1 },
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      isWaitingOnCustomer ? styles.badgeLantern : styles.badgeMoss,
                    ]}
                  >
                    <Ionicons
                      name={isWaitingOnCustomer ? 'hand-left' : 'time-outline'}
                      size={14}
                      color={isWaitingOnCustomer ? '#FFFDF9' : PALETTE.moss}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color: isWaitingOnCustomer ? '#FFFDF9' : PALETTE.moss,
                          fontSize: fs(12.5),
                        },
                      ]}
                    >
                      {isWaitingOnCustomer
                        ? 'WAITING ON YOU'
                        : claim.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.claimNumber, { fontSize: fs(13) }]}>
                    {claim.claimNumber}
                  </Text>
                </View>

                <Text style={[styles.claimTitle, { fontSize: fs(18.5), lineHeight: fs(24) }]}>
                  {claim.what}
                </Text>

                <Text style={[styles.claimMeta, { fontSize: fs(14), lineHeight: fs(19) }]}>
                  {claim.assetName} · {claim.when}
                </Text>

                <View
                  style={[
                    styles.waitingBox,
                    isWaitingOnCustomer ? styles.waitingBoxUrgent : styles.waitingBoxCalm,
                  ]}
                >
                  <Text
                    style={[
                      styles.waitingBoxText,
                      {
                        color: isWaitingOnCustomer ? PALETTE.ink : PALETTE.inkSecondary,
                        fontSize: fs(14.5),
                        lineHeight: fs(20),
                      },
                    ]}
                  >
                    {claim.waitingSummary}
                  </Text>
                </View>

                <View style={styles.adjusterMiniRow}>
                  <AdjusterAvatar
                    avatarKey={claim.adjuster.avatarKey}
                    initials={claim.adjuster.initials}
                    size={36}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.adjusterMiniName, { fontSize: fs(14.5) }]}>
                      {claim.adjuster.name}
                    </Text>
                    <Text style={[styles.adjusterMiniSub, { fontSize: fs(13) }]}>
                      {claim.messages.length} message{claim.messages.length === 1 ? '' : 's'}
                      {claim.photos.length > 0
                        ? ` · ${claim.photos.length} photo${claim.photos.length === 1 ? '' : 's'}`
                        : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={22} color={PALETTE.pineDeep} />
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Paid & Closed Claims */}
        {pastClaims.length > 0 ? (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionTitle, { fontSize: fs(18) }]}
            >
              Paid &amp; closed ({pastClaims.length})
            </Text>

            {pastClaims.map((claim) => (
              <Pressable
                key={claim.id}
                testID={`claim-card-${claim.id}`}
                onPress={() => {
                  hapticTap();
                  router.push(`/claim/${claim.id}`);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Paid claim ${claim.claimNumber}: ${claim.what}. Paid ${claim.payout?.amountPaid} dollars.`}
                style={({ pressed }) => [styles.claimCard, { opacity: pressed ? 0.92 : 1 }]}
              >
                <View style={styles.cardTopRow}>
                  <View style={[styles.statusBadge, styles.badgeMoss]}>
                    <Ionicons name="checkmark-circle" size={14} color={PALETTE.moss} />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: PALETTE.moss, fontSize: fs(12.5) },
                      ]}
                    >
                      PAID ${claim.payout?.amountPaid.toLocaleString()}
                    </Text>
                  </View>
                  <Text style={[styles.claimNumber, { fontSize: fs(13) }]}>
                    {claim.claimNumber}
                  </Text>
                </View>

                <Text style={[styles.claimTitle, { fontSize: fs(17.5), lineHeight: fs(23) }]}>
                  {claim.what}
                </Text>
                <Text style={[styles.claimMeta, { fontSize: fs(14), lineHeight: fs(19) }]}>
                  {claim.assetName} · Paid {claim.payout?.paidDate}
                </Text>
                <View style={styles.pastFooter}>
                  <Text style={[styles.pastFooterText, { fontSize: fs(14) }]}>
                    View payout receipt &amp; messages
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={PALETTE.inkMuted} />
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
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
    paddingBottom: 34,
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
    marginTop: 2,
  },
  section: {
    gap: 12,
    marginBottom: 22,
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  queuedCard: {
    backgroundColor: PALETTE.ochreBg,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.ochreBorder,
    padding: 16,
    gap: 8,
  },
  ochreBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(138,90,16,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  ochreBadgeText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ochre,
  },
  queuedHint: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  claimCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 10,
  },
  claimCardWaiting: {
    borderColor: PALETTE.lantern,
    borderWidth: 2,
    backgroundColor: PALETTE.lanternSoft,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.md,
    maxWidth: '100%',
  },
  badgeLantern: {
    backgroundColor: PALETTE.lantern,
  },
  badgeMoss: {
    backgroundColor: PALETTE.mossSoft,
    borderWidth: 1,
    borderColor: PALETTE.mossBorder,
  },
  statusBadgeText: {
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  claimNumber: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.inkMuted,
  },
  claimTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  claimMeta: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: -4,
  },
  waitingBox: {
    borderRadius: RADII.sm,
    padding: 12,
  },
  waitingBoxUrgent: {
    backgroundColor: 'rgba(255,253,249,0.85)',
    borderLeftWidth: 4,
    borderLeftColor: PALETTE.lantern,
  },
  waitingBoxCalm: {
    backgroundColor: PALETTE.birchPaper,
  },
  waitingBoxText: {
    fontFamily: FONTS.bodyMedium,
  },
  adjusterMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  adjusterMiniName: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  adjusterMiniSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
  },
  pastFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  pastFooterText: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.pineDeep,
  },
});
