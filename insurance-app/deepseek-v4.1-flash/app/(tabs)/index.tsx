import React, { useMemo } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { BrandHeader } from '@/components/Header';
import { ConnectivityStrip } from '@/components/ConnectivityStrip';
import { ClaimCard, OutboxCard } from '@/components/ClaimCard';
import { Card } from '@/ui/Card';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Pill } from '@/components/Common';
import { colors, radius, shadowLifted, space } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import {
  daysUntil,
  dueInLabel,
  greetingForNow,
  longDate,
  shortDate,
  usd,
  usdSigned,
} from '@/lib/format';
import { CATEGORY_META } from '@/data/seed';
import { claimKindLabel, draftProgress } from '@/lib/claims';

export default function HomeScreen() {
  const router = useRouter();
  const { claims, outbox, draft, online, syncing, payment, bill, textSize, ensureDraft } = useApp();
  const now = new Date();
  const dueDays = daysUntil(bill.dueDate, now);
  const dueLabel = dueInLabel(dueDays);
  const openClaims = useMemo(() => claims.filter((c) => c.status !== 'paid'), [claims]);
  const paidClaims = useMemo(() => claims.filter((c) => c.status === 'paid'), [claims]);
  const unreadClaim = useMemo(() => claims.find((c) => c.unread), [claims]);
  const attentionClaim = useMemo(
    () => openClaims.find((c) => c.waitingOn === 'you'),
    [openClaims],
  );
  const stackTiles = textSize === 'largest';
  const hasDraft =
    !!draft &&
    !!(draft.category || draft.what?.trim() || draft.note?.trim() || draft.photos.length > 0);

  const resumeDraft = () => {
    void tapFeedback(true);
    const progress = draftProgress(draft);
    if (progress === 'details') router.push('/claim/details');
    else if (progress === 'review') router.push('/claim/review');
    else router.push('/claim/new');
  };

  const startReport = () => {
    void tapFeedback(true);
    if (draft && draft.category && draft.what) {
      const progress = draftProgress(draft);
      if (progress === 'details') {
        router.push('/claim/details');
        return;
      }
      if (progress === 'review') {
        router.push('/claim/review');
        return;
      }
    }
    ensureDraft();
    router.push('/claim/new');
  };

  const draftName =
    hasDraft && draft && draft.category
      ? `${CATEGORY_META[draft.category].label.replace('My ', '')} claim`
      : 'new claim';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView
        testID="home-scroll"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <BrandHeader />
        <ConnectivityStrip />

        <View style={styles.content}>
          <View style={styles.greeting}>
            <AppText variant="eyebrow" color={colors.coralDark}>
              {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · Harbor Point
            </AppText>
            <AppText variant="display" style={{ marginTop: 6 }}>
              {greetingForNow(now)}, Ruth.
            </AppText>
            <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 6 }}>
              Here’s what needs you today. We’ll keep it simple.
            </AppText>
          </View>

          {unreadClaim ? (
            <Pressable
              testID="open-reply"
              accessibilityRole="button"
              accessibilityLabel={`New reply from Daniel about your ${claimKindLabel(unreadClaim.category)} claim: ${unreadClaim.what}. Read reply.`}
              accessibilityHint="Opens the claim and Daniel's message"
              onPress={() => {
                void tapFeedback(true);
                router.push(`/claim/${unreadClaim.id}`);
              }}
              style={({ pressed }) => [
                styles.replyBanner,
                pressed && { opacity: 0.9 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <View style={styles.replyTop}>
                <View style={styles.replyIcon}>
                  <Icon name="chatbubble-ellipses" size={24} color={colors.night} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="eyebrow" color="#F4C16C">
                    New from Daniel
                  </AppText>
                  <AppText variant="h2" color={colors.inkOnDark} style={{ marginTop: 3 }}>
                    Daniel replied about your {claimKindLabel(unreadClaim.category)} claim.
                  </AppText>
                  <AppText variant="small" color={colors.inkOnDarkSoft} style={{ marginTop: 5 }}>
                    Your claim was received. Read his first answer and what happens next.
                  </AppText>
                </View>
              </View>
              <View style={styles.replyCta}>
                <AppText variant="buttonSmall" color="#F4C16C">
                  Read reply
                </AppText>
                <Icon name="arrow-forward" size={20} color="#F4C16C" />
              </View>
            </Pressable>
          ) : null}

          {hasDraft ? (
            <Pressable
              testID="draft-banner"
              accessibilityRole="button"
              accessibilityLabel={`Saved draft: finish your ${draftName}. Continue where you left off.`}
              onPress={resumeDraft}
              style={({ pressed }) => [
                styles.draftBanner,
                pressed && { opacity: 0.88 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <View style={styles.draftIcon}>
                <Icon name="document-text-outline" size={22} color={colors.pine} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="smallBold" color={colors.pine}>
                  Draft saved on this phone
                </AppText>
                <AppText variant="bodyMedium" color={colors.ink}>
                  Finish your {draftName}
                </AppText>
              </View>
              <View style={styles.draftCta}>
                <AppText variant="buttonSmall" color={colors.pine}>
                  Continue
                </AppText>
                <Icon name="chevron-forward" size={18} color={colors.pine} />
              </View>
            </Pressable>
          ) : null}

          {attentionClaim ? (
            <Pressable
              testID="attention-banner"
              accessibilityRole="button"
              accessibilityLabel={`Needs you: ${attentionClaim.waitingTitle}. ${attentionClaim.waitingDetail} Review and approve.`}
              accessibilityHint="Opens the claim where you can approve the quote"
              onPress={() => {
                void tapFeedback(true);
                router.push(`/claim/${attentionClaim.id}`);
              }}
              style={({ pressed }) => [
                styles.attention,
                pressed && { opacity: 0.9 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <View style={styles.attentionHead}>
                <Pill label="Needs you" tone="coral" icon="alert-circle" />
                <AppText variant="caption" color={colors.coralDark} style={{ fontFamily: 'Manrope_700Bold' }}>
                  Home claim · {attentionClaim.id}
                </AppText>
              </View>
              <AppText variant="h2" color={colors.coralDark} style={{ marginTop: 10 }}>
                {attentionClaim.waitingTitle}
              </AppText>
              <AppText variant="body" color={colors.ink} style={{ marginTop: 6 }}>
                Daniel is waiting on you so Tidewater Plumbing can schedule your kitchen repair. It takes one tap.
              </AppText>
              <View style={styles.attentionCta}>
                <AppText variant="button" color={colors.coralDark}>
                  Review and approve
                </AppText>
                <Icon name="arrow-forward" size={22} color={colors.coralDark} />
              </View>
            </Pressable>
          ) : !unreadClaim && openClaims.length > 0 ? (
            <Card tone="sage" style={{ marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <Icon name="checkmark-circle" size={24} color={colors.success} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyBold" color={colors.pine}>
                    You’re all set for now.
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    Daniel is handling your open claim. We’ll tell you here when something needs you.
                  </AppText>
                </View>
              </View>
            </Card>
          ) : null}

          <View style={[styles.quickRow, stackTiles && { flexDirection: 'column' }]}>
            <Pressable
              testID="home-report-claim"
              accessibilityRole="button"
              accessibilityLabel="Report a claim. Under two minutes. Works without signal."
              accessibilityHint="Starts a new claim, or picks up your saved draft"
              onPress={startReport}
              style={({ pressed }) => [
                styles.quickTile,
                styles.reportTile,
                stackTiles && { flexBasis: 'auto', width: '100%', minHeight: 0 },
                pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: 'rgba(255,249,236,0.18)' }]}>
                <Icon name="add" size={28} color={colors.inkOnDark} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="h2" color={colors.inkOnDark}>
                  Report a claim
                </AppText>
                <AppText variant="small" color="rgba(255,249,236,0.88)" style={{ marginTop: 5, fontFamily: 'Manrope_500Medium' }}>
                  Under 2 minutes. Works with no signal.
                </AppText>
              </View>
              <View style={styles.quickArrow}>
                <Icon name="arrow-forward" size={22} color={colors.inkOnDark} />
              </View>
            </Pressable>

            <Pressable
              testID="home-card"
              accessibilityRole="button"
              accessibilityLabel="Show insurance card. One tap. Works in the dark without signal."
              accessibilityHint="Opens your proof of insurance"
              onPress={() => {
                void tapFeedback(true);
                router.push('/card');
              }}
              style={({ pressed }) => [
                styles.quickTile,
                styles.cardTile,
                stackTiles && { flexBasis: 'auto', width: '100%', minHeight: 0 },
                pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: 'rgba(233,161,59,0.2)' }]}>
                <Icon name="card-outline" size={27} color="#F4C16C" />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="h2" color={colors.inkOnDark}>
                  Insurance card
                </AppText>
                <AppText variant="small" color={colors.inkOnDarkSoft} style={{ marginTop: 5, fontFamily: 'Manrope_500Medium' }}>
                  One tap. Works in the dark.
                </AppText>
              </View>
              <View style={styles.quickArrow}>
                <Icon name="arrow-forward" size={22} color={colors.inkOnDark} />
              </View>
            </Pressable>
          </View>

          {!payment ? (
            <Card style={{ marginTop: 16, padding: 20 }}>
              <View style={styles.billHead}>
                <AppText variant="eyebrow" color={colors.inkSoft}>
                  Your bill
                </AppText>
                <Pill label={dueLabel} tone="amber" icon="time-outline" />
              </View>
              <View style={styles.billAmountRow}>
                <AppText variant="amount">{usd(bill.amount)}</AppText>
                <View style={{ flex: 1, minWidth: 120 }}>
                  <AppText variant="smallMedium" color={colors.inkSoft}>
                    Due {longDate(bill.dueDate)}
                  </AppText>
                  <View style={styles.changeRow}>
                    <Icon name="trending-up" size={16} color={colors.warning} />
                    <AppText variant="caption" color={colors.warning} style={{ fontFamily: 'Manrope_700Bold', flex: 1 }}>
                      Up {usdSigned(bill.change).replace('+', '')} since last month
                    </AppText>
                  </View>
                </View>
              </View>
              <View style={styles.whyBox}>
                <AppText variant="smallMedium" color={colors.ink}>
                  Home went up $11.10 because we updated your home’s rebuild cost. Auto went up $3.10 from a state fee.
                </AppText>
              </View>
              <Button
                testID="home-bill"
                label="See why and pay"
                variant="secondary"
                size="medium"
                icon="wallet-outline"
                onPress={() => router.push('/bill')}
                style={{ marginTop: 14 }}
              />
            </Card>
          ) : (
            <Card tone="sage" style={{ marginTop: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={styles.paidIcon}>
                  <Icon name="checkmark" size={24} color={colors.inkOnDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="h3" color={colors.pine}>
                    Bill paid — thank you, Ruth.
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    {usd(payment.amount)} paid {shortDate(payment.paidAt)} · Confirmation {payment.confirmation}
                  </AppText>
                </View>
              </View>
            </Card>
          )}

          <View style={styles.sectionHead}>
            <AppText variant="h2" accessibilityRole="header">
              Your claims
            </AppText>
            <Pressable
              testID="home-view-claims"
              accessibilityRole="button"
              accessibilityLabel="View all claims"
              onPress={() => router.push('/claims')}
              style={({ pressed }) => [styles.textLink, pressed && { opacity: 0.65 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
            >
              <AppText variant="buttonSmall" color={colors.pine}>
                View all
              </AppText>
              <Icon name="chevron-forward" size={17} color={colors.pine} />
            </Pressable>
          </View>

          {outbox.map((item) => (
            <OutboxCard
              key={item.id}
              item={item}
              online={online || syncing}
              onPress={() => router.push(`/claim/${item.id}`)}
            />
          ))}

          {openClaims.slice(0, 3).map((claim) => (
            <ClaimCard key={claim.id} claim={claim} onPress={() => router.push(`/claim/${claim.id}`)} />
          ))}

          {outbox.length === 0 && openClaims.length === 0 ? (
            <Card>
              <AppText variant="body" color={colors.inkSoft}>
                No open claims. If something happens, we’re right here.
              </AppText>
            </Card>
          ) : null}

          {paidClaims.length > 0 ? (
            <Pressable
              testID="home-paid-claims"
              accessibilityRole="button"
              accessibilityLabel={`${paidClaims.length} paid claim${paidClaims.length === 1 ? '' : 's'} from last year. View in Claims.`}
              onPress={() => router.push('/claims')}
              style={({ pressed }) => [styles.paidRow, pressed && { opacity: 0.7 }, Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null]}
            >
              <Icon name="checkmark-circle-outline" size={20} color={colors.inkSoft} />
              <AppText variant="smallMedium" color={colors.inkSoft} style={{ flex: 1 }}>
                {paidClaims.length} paid claim{paidClaims.length === 1 ? '' : 's'} from last year
              </AppText>
              <AppText variant="smallBold" color={colors.pine}>
                See in Claims
              </AppText>
            </Pressable>
          ) : null}

          <View style={styles.footer}>
            <AppText variant="caption" align="center" color={colors.inkMuted}>
              Harbor &amp; Pine Mutual Insurance · Harbor Point, on the lake since 1958
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const shadowSoftLocal = Platform.select({
  web: { boxShadow: '0 10px 28px rgba(182, 62, 36, 0.12)' } as any,
  default: {
    shadowColor: '#B63E24',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
});

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: 18,
  },
  greeting: {
    marginBottom: 18,
  },
  replyBanner: {
    backgroundColor: colors.pine,
    borderRadius: radius.xl,
    padding: 18,
    marginBottom: 16,
    ...shadowLifted,
  },
  replyTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  replyIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F4C16C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 14,
    flexWrap: 'wrap',
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: colors.pineMist,
    borderWidth: 1,
    borderColor: '#CFE0D5',
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 14,
  },
  draftIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  attention: {
    backgroundColor: colors.coralSoft,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: '#EAB9A7',
    padding: 20,
    marginBottom: 18,
    ...shadowSoftLocal,
  },
  attentionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  attentionCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EAB9A7',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 2,
  },
  quickTile: {
    flexGrow: 1,
    flexBasis: 160,
    minHeight: 164,
    borderRadius: radius.xl + 2,
    padding: 18,
    justifyContent: 'space-between',
    ...shadowLifted,
  },
  reportTile: {
    backgroundColor: colors.coral,
  },
  cardTile: {
    backgroundColor: colors.pine,
  },
  quickIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  quickArrow: {
    position: 'absolute',
    right: 16,
    top: 22,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,249,236,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  billHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  billAmountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 4,
    marginTop: 10,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  whyBox: {
    backgroundColor: colors.amberMist,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 12,
  },
  paidIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 26,
    marginBottom: 12,
  },
  textLink: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: 10,
  },
  paidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  footer: {
    marginTop: 22,
    paddingTop: 8,
  },
});
