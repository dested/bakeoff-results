import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/ui/AppText';
import { Card } from '@/ui/Card';
import { Icon } from '@/ui/Icon';
import { Pill, PillTone } from './Common';
import { CATEGORY_META } from '@/data/seed';
import { colors, categoryColor, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { smartTime, usdWhole } from '@/lib/format';
import type { Claim, OutboxItem } from '@/lib/types';

function statusTone(claim: Claim): PillTone {
  if (claim.status === 'waiting_on_you') return 'coral';
  if (claim.status === 'paid') return 'muted';
  if (claim.status === 'waiting_on_us' || claim.status === 'working') return 'pine';
  return 'amber';
}

function statusIcon(claim: Claim): 'alert-circle' | 'checkmark-circle' | 'time-outline' | 'sync-outline' {
  if (claim.status === 'waiting_on_you') return 'alert-circle';
  if (claim.status === 'paid') return 'checkmark-circle';
  if (claim.status === 'waiting_on_us' || claim.status === 'working') return 'sync-outline';
  return 'time-outline';
}

export function ClaimCard({
  claim,
  onPress,
  testID,
}: {
  claim: Claim;
  onPress: () => void;
  testID?: string;
}) {
  const cat = CATEGORY_META[claim.category];
  const cc = categoryColor(claim.category);
  const needsYou = claim.waitingOn === 'you';
  const labelParts = [
    claim.what,
    claim.statusLabel,
    needsYou ? claim.waitingTitle : claim.paid ? claim.paid.summary : claim.waitingTitle || '',
    claim.submittedLabel,
  ].filter(Boolean);
  return (
    <Pressable
      testID={testID ?? `claim-card-${claim.id}`}
      accessibilityRole="button"
      accessibilityLabel={labelParts.join('. ')}
      accessibilityHint="Opens this claim, its progress, and your messages with the adjuster"
      onPress={() => {
        void tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        { marginBottom: 12 },
        pressed && { opacity: 0.86 },
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
      ]}
    >
      <Card tone={needsYou ? 'coral' : 'default'} style={{ padding: 16, borderWidth: needsYou ? 1.5 : 1, borderColor: needsYou ? '#EAB8A6' : colors.line }}>
        <View style={styles.rowTop}>
          <View style={[styles.iconBox, { backgroundColor: needsYou ? colors.surface : cc.bg }]}>
            <Icon name={cat.icon} size={24} color={needsYou ? colors.coralDark : cc.fg} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.pillRow}>
              <Pill label={claim.statusLabel} tone={statusTone(claim)} icon={statusIcon(claim)} />
              {claim.unread ? <Pill label="New reply" tone="coral" icon="chatbubble-ellipses-outline" /> : null}
            </View>
            <AppText variant="h3" color={colors.ink} style={{ marginTop: 8 }}>
              {claim.what}
            </AppText>
            <AppText variant="caption" color={colors.inkSoft} style={{ marginTop: 3 }}>
              {cat.label} · {claim.id} · {claim.submittedLabel}
            </AppText>
          </View>
          <Icon name="chevron-forward" size={22} color={colors.inkMuted} />
        </View>

        {needsYou ? (
          <View style={styles.needBox}>
            <Icon name="hand-left-outline" size={19} color={colors.coralDark} />
            <AppText variant="smallBold" color={colors.coralDark} style={{ flex: 1 }}>
              Waiting on you: {claim.waitingTitle}.
            </AppText>
          </View>
        ) : claim.paid ? (
          <View style={styles.infoBox}>
            <Icon name="checkmark-circle" size={19} color={colors.success} />
            <AppText variant="smallMedium" color={colors.ink} style={{ flex: 1 }}>
              {claim.paid.dateLabel} · {usdWhole(claim.paid.amount)} to you
            </AppText>
          </View>
        ) : claim.waitingTitle ? (
          <View style={styles.infoBox}>
            <Icon name="sync-outline" size={18} color={colors.pine} />
            <AppText variant="smallMedium" color={colors.ink} style={{ flex: 1 }}>
              {claim.waitingTitle}. {claim.adjuster.firstName} has it.
            </AppText>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

export function OutboxCard({
  item,
  online,
  onPress,
}: {
  item: OutboxItem;
  online: boolean;
  onPress?: () => void;
}) {
  const p = item.payload;
  const cat = CATEGORY_META[p.category];
  return (
    <Pressable
      testID={`outbox-card-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${p.what}. Saved on this phone. ${online ? 'Sending when connected' : 'Waiting for signal'}.`}
      accessibilityHint="Opens the saved claim"
      onPress={() => {
        void tapFeedback();
        onPress?.();
      }}
      style={({ pressed }) => [
        { marginBottom: 12 },
        pressed && { opacity: 0.86 },
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
      ]}
    >
      <Card tone="amber" style={{ padding: 16, borderWidth: 1.5, borderColor: '#E7C587' }}>
        <View style={styles.rowTop}>
          <View style={[styles.iconBox, { backgroundColor: colors.surface }]}>
            <Icon name="cloud-offline-outline" size={24} color={colors.warning} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.pillRow}>
              <Pill
                label={online ? 'Sending…' : 'Saved on this phone'}
                tone="amber"
                icon={online ? 'cloud-upload-outline' : 'cloud-offline-outline'}
              />
            </View>
            <AppText variant="h3" style={{ marginTop: 8 }}>
              {p.what}
            </AppText>
            <AppText variant="caption" color={colors.inkSoft} style={{ marginTop: 3 }}>
              {cat.label} · {p.where} · saved {smartTime(item.createdAt)}
            </AppText>
          </View>
          <Icon name="chevron-forward" size={22} color={colors.inkMuted} />
        </View>
        <View style={styles.needBoxAmber}>
          <Icon name="shield-checkmark-outline" size={19} color={colors.warning} />
          <AppText variant="smallBold" color={colors.warning} style={{ flex: 1 }}>
            {online
              ? 'Sending to Harbor & Pine now.'
              : "It's safe here. We'll send it by itself when signal returns."}
          </AppText>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  needBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.pineMist,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  needBoxAmber: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
});
