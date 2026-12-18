import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
import { SectionHeading } from '@/components/Common';
import { colors, radius, space } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { draftProgress } from '@/lib/claims';
import { plural } from '@/lib/format';

export default function ClaimsScreen() {
  const router = useRouter();
  const { claims, outbox, draft, online, syncing, ensureDraft } = useApp();
  const openClaims = useMemo(() => claims.filter((c) => c.status !== 'paid'), [claims]);
  const paidClaims = useMemo(() => claims.filter((c) => c.status === 'paid'), [claims]);
  const needsYou = openClaims.filter((c) => c.waitingOn === 'you').length;

  const startReport = () => {
    void tapFeedback(true);
    const progress = draftProgress(draft);
    if (draft && progress === 'details') router.push('/claim/details');
    else if (draft && progress === 'review') router.push('/claim/review');
    else {
      ensureDraft();
      router.push('/claim/new');
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView testID="claims-scroll" contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <BrandHeader />
        <ConnectivityStrip />
        <View style={styles.content}>
          <AppText variant="eyebrow" color={colors.coralDark}>
            Claims
          </AppText>
          <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
            Where things stand
          </AppText>
          <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 6 }}>
            What happened, what happens next, and who has it. If we need you, it shows in coral.
          </AppText>
          <Button
            testID="claims-report"
            label="Report a claim"
            icon="add"
            onPress={startReport}
            style={{ marginTop: 16, marginBottom: 8 }}
          />

          {needsYou > 0 ? (
            <View style={styles.callout} accessibilityLiveRegion="polite">
              <Icon name="alert-circle" size={22} color={colors.coralDark} />
              <AppText variant="smallBold" color={colors.coralDark} style={{ flex: 1 }}>
                {plural(needsYou, 'claim')} waiting on you.
              </AppText>
            </View>
          ) : null}

          <SectionHeading
            eyebrow="Open"
            title={outbox.length + openClaims.length > 0 ? `${plural(outbox.length + openClaims.length, 'claim')} in motion` : 'No open claims'}
            style={{ marginTop: 24 }}
          />

          {outbox.map((item) => (
            <OutboxCard
              key={item.id}
              item={item}
              online={online || syncing}
              onPress={() => router.push(`/claim/${item.id}`)}
            />
          ))}

          {openClaims.map((claim) => (
            <ClaimCard key={claim.id} claim={claim} onPress={() => router.push(`/claim/${claim.id}`)} />
          ))}

          {outbox.length === 0 && openClaims.length === 0 ? (
            <Card>
              <AppText variant="h3">Nothing open right now.</AppText>
              <AppText variant="small" style={{ marginTop: 4 }}>
                If something happens, tap Report a claim. It takes about two minutes and works without signal.
              </AppText>
            </Card>
          ) : null}

          <SectionHeading
            eyebrow="Paid"
            title={paidClaims.length > 0 ? 'Closed and paid' : 'Nothing paid yet'}
            style={{ marginTop: 26 }}
          />
          {paidClaims.map((claim) => (
            <ClaimCard key={claim.id} claim={claim} onPress={() => router.push(`/claim/${claim.id}`)} />
          ))}
          {paidClaims.length === 0 ? (
            <Card>
              <AppText variant="small">Paid claims will be kept here with their receipts.</AppText>
            </Card>
          ) : null}

          <View style={styles.footer}>
            <AppText variant="caption" align="center" color={colors.inkMuted}>
              Harbor &amp; Pine keeps every claim and photo on file for 7 years.
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 30 },
  content: { paddingHorizontal: space.xl, paddingTop: 18 },
  callout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.coralSoft,
    borderWidth: 1,
    borderColor: '#EDC1B2',
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
  },
  footer: { marginTop: 22 },
});
