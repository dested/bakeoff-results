import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { FlowHeader } from '@/components/Header';
import { ConnectivityStrip } from '@/components/ConnectivityStrip';
import { Avatar, Pill } from '@/components/Common';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Icon, IconName } from '@/ui/Icon';
import { colors, radius, space } from '@/ui/theme';
import { CATEGORY_META } from '@/data/seed';
import { smartTime, usdWhole } from '@/lib/format';

type Step = { title: string; detail: string; state: 'done' | 'current' | 'next'; icon: IconName };

function StepRow({ step, last }: { step: Step; last?: boolean }) {
  const done = step.state === 'done';
  const current = step.state === 'current';
  return (
    <View style={[styles.stepRow, !last && { marginBottom: 14 }]}>
      <View
        style={[
          styles.stepIcon,
          done && { backgroundColor: colors.success },
          current && { backgroundColor: colors.amberSoft, borderWidth: 1.5, borderColor: '#E4C07D' },
          !done && !current && { backgroundColor: colors.surfaceAlt },
        ]}
      >
        <Icon
          name={step.icon}
          size={19}
          color={done ? colors.inkOnDark : current ? colors.warning : colors.inkMuted}
        />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant={current ? 'bodyBold' : 'bodyMedium'} color={done || current ? colors.ink : colors.inkSoft}>
          {step.title}
        </AppText>
        <AppText variant="small" style={{ marginTop: 1 }}>
          {step.detail}
        </AppText>
      </View>
    </View>
  );
}

export default function ClaimSavedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
  const { outbox, claims, online, syncing } = useApp();
  const item = useMemo(() => outbox.find((o) => o.id === id), [outbox, id]);
  const claim = useMemo(() => claims.find((c) => c.id === id), [claims, id]);

  const goHome = () => router.replace('/');
  const sent = !!claim && !item;
  const meta = item ? item.payload : claim ? { category: claim.category, what: claim.what, where: claim.where, when: claim.when, photos: claim.photos } : null;
  const cat = meta ? CATEGORY_META[meta.category] : null;
  const adjusterMsg = claim?.messages.find((m) => m.from === 'adjuster');

  const pendingSteps: Step[] = [
    {
      title: 'Saved safely on this phone',
      detail: item ? `Saved ${smartTime(item.createdAt)}. It survives closing the app or turning off the phone.` : 'Saved on this phone.',
      state: 'done',
      icon: 'checkmark',
    },
    online
      ? {
          title: syncing ? 'Sending now…' : 'Ready to send',
          detail: 'You have signal again. We are sending it to Harbor & Pine.',
          state: 'current',
          icon: 'cloud-upload-outline',
        }
      : {
          title: 'Waiting for signal',
          detail: 'No signal right now. Nothing for you to do.',
          state: 'current',
          icon: 'cloud-offline-outline',
        },
    {
      title: 'Sent to Harbor & Pine — just once',
      detail: 'It goes out by itself when signal returns. We never send a duplicate.',
      state: 'next',
      icon: 'paper-plane-outline',
    },
    {
      title: "Daniel's first answer",
      detail: 'He will reply here, and it will show up on Today.',
      state: 'next',
      icon: 'chatbubble-ellipses-outline',
    },
  ];

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <View style={styles.wrap}>
        <FlowHeader onBack={goHome} backLabel="Done" backTestID="saved-top-home" />
        <ConnectivityStrip />
        <ScrollView
          testID="saved-screen"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {sent && claim ? (
            <>
              <View style={styles.heroIconDone}>
                <Icon name="checkmark" size={40} color={colors.inkOnDark} />
              </View>
              <AppText variant="eyebrow" color={colors.success} align="center" style={{ marginTop: 16 }}>
                Claim sent
              </AppText>
              <AppText variant="h1" align="center" style={{ marginTop: 4 }} accessibilityRole="header">
                Harbor &amp; Pine has your claim.
              </AppText>
              <AppText variant="body" align="center" color={colors.inkSoft} style={{ marginTop: 8 }}>
                Daniel received it and already sent his first answer. Nothing else is needed from you tonight.
              </AppText>

              {adjusterMsg ? (
                <Card style={{ marginTop: 18, padding: 18 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Avatar initials={claim.adjuster.initials} color={claim.adjuster.color} size={44} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyBold" color={colors.ink}>
                        {claim.adjuster.name}
                      </AppText>
                      <AppText variant="caption" color={colors.inkSoft}>
                        {claim.adjuster.role} · {smartTime(adjusterMsg.at)}
                      </AppText>
                    </View>
                    <Pill label="New reply" tone="coral" icon="chatbubble-ellipses-outline" />
                  </View>
                  <AppText variant="body" color={colors.ink} style={{ marginTop: 12 }}>
                    {adjusterMsg.body}
                  </AppText>
                </Card>
              ) : null}

              <Card tone="sage" style={{ marginTop: 14, padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Pill label="Received" tone="pine" icon="checkmark-circle" />
                  <AppText variant="smallBold" color={colors.pine}>
                    {claim.id}
                  </AppText>
                </View>
                <AppText variant="small" style={{ marginTop: 8 }}>
                  {claim.coverageLine}. Your deductible is {usdWhole(claim.deductible ?? 0)}. Daniel will call you by 9 AM with the repair details.
                </AppText>
              </Card>
            </>
          ) : (
            <>
              <View style={[styles.heroIcon, !online && { backgroundColor: '#F4C16C' }]}>
                <Icon
                  name={online ? 'cloud-upload-outline' : 'cloud-offline-outline'}
                  size={40}
                  color={online ? colors.inkOnDark : colors.night}
                />
              </View>
              <AppText variant="eyebrow" color={online ? colors.pine : colors.warning} align="center" style={{ marginTop: 16 }}>
                {online ? 'Back online' : 'Saved on this phone'}
              </AppText>
              <AppText variant="h1" align="center" style={{ marginTop: 4 }} accessibilityRole="header">
                {online
                  ? syncing
                    ? 'Sending your claim now…'
                    : "It's saved and ready to send."
                  : "It's safe here. We'll send it when you have signal."}
              </AppText>
              <AppText variant="body" align="center" color={colors.inkSoft} style={{ marginTop: 8 }}>
                {online
                  ? 'Keep this open for a moment. As soon as Harbor & Pine receives it, you’ll see Daniel’s first answer.'
                  : 'Nothing else is needed from you. You can close the app or turn off your phone — this claim stays on this phone and goes out by itself, once, when signal returns.'}
              </AppText>

              {!online ? (
                <View style={styles.safeBanner}>
                  <Icon name="shield-checkmark" size={24} color={colors.pine} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyBold" color={colors.pine}>
                      You can put your phone down.
                    </AppText>
                    <AppText variant="small" style={{ marginTop: 2 }}>
                      It will be sent once — not twice — even if the app is closed and opened again.
                    </AppText>
                  </View>
                </View>
              ) : null}

              <Card style={{ marginTop: 16, padding: 18 }}>
                <AppText variant="h3" style={{ marginBottom: 12 }}>
                  What happens now
                </AppText>
                {pendingSteps.map((s, i) => (
                  <StepRow key={s.title} step={s} last={i === pendingSteps.length - 1} />
                ))}
              </Card>

              {meta && cat ? (
                <Card tone="warm" style={{ marginTop: 14, padding: 16 }}>
                  <AppText variant="eyebrow" color={colors.inkSoft}>
                    What you told us
                  </AppText>
                  <AppText variant="h3" style={{ marginTop: 4 }}>
                    {meta.what}
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 4 }}>
                    {cat.label} · {meta.where} · {meta.when}
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    {meta.photos.length > 0
                      ? `${meta.photos.length} photo${meta.photos.length === 1 ? '' : 's'} saved with it`
                      : 'No photos — that’s okay'}
                  </AppText>
                </Card>
              ) : null}
            </>
          )}

          {!sent && (!item || online) ? (
            <AppText variant="caption" align="center" style={{ marginTop: 14 }}>
              {online && !item ? 'If this takes more than a few seconds, go back to Today. It will keep trying.' : ''}
            </AppText>
          ) : null}
          <View style={{ height: 16 }} />
        </ScrollView>

        <View style={styles.footer}>
          {sent ? (
            <>
              <Button
                testID="saved-read-reply"
                label="Read Daniel’s reply"
                rightIcon="arrow-forward"
                onPress={() => router.replace(`/claim/${id}?from=saved`)}
              />
              <Button
                testID="saved-home"
                label="Back to Today"
                variant="ghost"
                size="medium"
                onPress={goHome}
                style={{ marginTop: 6 }}
              />
            </>
          ) : (
            <>
              <Button
                testID="saved-home"
                label="Back to Today"
                rightIcon="arrow-forward"
                onPress={goHome}
              />
              <Button
                testID="saved-card"
                label="Show my insurance card"
                variant="secondary"
                size="medium"
                icon="card-outline"
                onPress={() => router.push('/card')}
                style={{ marginTop: 8 }}
              />
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  wrap: { flex: 1, width: '100%', maxWidth: 560 },
  scroll: {
    paddingHorizontal: space.xl,
    paddingTop: 14,
    paddingBottom: 20,
  },
  heroIcon: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: colors.pine,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 8,
  },
  heroIconDone: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 8,
  },
  safeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.pineMist,
    borderWidth: 1,
    borderColor: '#CCDDD2',
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 16,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: space.xl,
    paddingTop: 12,
    paddingBottom: 6,
  },
});
