import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { BrandHeader } from '@/components/Header';
import { ConnectivityStrip } from '@/components/ConnectivityStrip';
import { Card } from '@/ui/Card';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Pill } from '@/components/Common';
import { colors, radius, space } from '@/ui/theme';
import {
  addMonths,
  daysUntil,
  dueInLabel,
  longDate,
  shortDate,
  smartTime,
  usd,
  usdSigned,
} from '@/lib/format';

export default function BillScreen() {
  const router = useRouter();
  const { bill, payment, online } = useApp();
  const dueDays = daysUntil(bill.dueDate);
  const dueLabel = dueInLabel(dueDays);
  const nextDue = addMonths(bill.dueDate, 1);
  const maxAmount = Math.max(bill.amount, bill.previousAmount);
  const thisPct = Math.max(12, Math.round((bill.amount / maxAmount) * 100));
  const prevPct = Math.max(12, Math.round((bill.previousAmount / maxAmount) * 100));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView testID="bill-scroll" contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <BrandHeader />
        <ConnectivityStrip />
        <View style={styles.content}>
          <AppText variant="eyebrow" color={colors.coralDark}>
            Your bill
          </AppText>
          <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
            {payment ? 'Paid and done' : 'This month’s bill'}
          </AppText>
          <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 6 }}>
            {payment
              ? 'Thank you, Ruth. Your receipt is below, and nothing else is due this month.'
              : 'What’s due, when, and exactly why it changed. No surprises.'}
          </AppText>

          {payment ? (
            <Card tone="sage" style={{ marginTop: 16, padding: 20 }}>
              <View style={styles.paidTop}>
                <View style={styles.paidCheck}>
                  <Icon name="checkmark" size={30} color={colors.inkOnDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="h2" color={colors.pine}>
                    Paid in full
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    {smartTime(payment.paidAt)}
                  </AppText>
                </View>
                <AppText variant="amountSmall" color={colors.pine}>
                  {usd(payment.amount)}
                </AppText>
              </View>
              <View style={styles.receiptRows}>
                <View style={styles.receiptRow}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Paid with
                  </AppText>
                  <AppText variant="smallBold" color={colors.ink} style={{ flex: 1.5, textAlign: 'right' }}>
                    {payment.methodLabel}
                  </AppText>
                </View>
                <View style={styles.receiptRow}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Confirmation
                  </AppText>
                  <AppText variant="smallBold" color={colors.ink} style={{ flex: 1.5, textAlign: 'right' }}>
                    {payment.confirmation}
                  </AppText>
                </View>
                <View style={styles.receiptRow}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Next bill
                  </AppText>
                  <AppText variant="smallBold" color={colors.ink} style={{ flex: 1.5, textAlign: 'right' }}>
                    {longDate(nextDue)} · {usd(bill.amount)}
                  </AppText>
                </View>
              </View>
              <Button
                testID="bill-back-home"
                label="Back to Today"
                variant="secondary"
                size="medium"
                onPress={() => router.push('/')}
                style={{ marginTop: 16 }}
              />
            </Card>
          ) : (
            <Card style={{ marginTop: 16, padding: 20 }}>
              <View style={styles.billTop}>
                <AppText variant="eyebrow" color={colors.inkSoft}>
                  Amount due
                </AppText>
                <Pill label={dueLabel} tone={dueDays <= 7 ? 'coral' : 'amber'} icon="time-outline" />
              </View>
              <AppText variant="display" style={{ marginTop: 4 }}>
                {usd(bill.amount)}
              </AppText>
              <AppText variant="bodyMedium" color={colors.inkSoft} style={{ marginTop: 4 }}>
                Due {longDate(bill.dueDate)}
              </AppText>
              <View style={styles.changeBanner}>
                <Icon name="trending-up" size={20} color={colors.warning} />
                <AppText variant="smallBold" color={colors.warning} style={{ flex: 1 }}>
                  Up {usdSigned(bill.change).replace('+', '')} from last month
                </AppText>
              </View>
              <Button
                testID="bill-pay-button"
                label={`Pay ${usd(bill.amount)}`}
                icon="card-outline"
                onPress={() => router.push('/bill/pay')}
                style={{ marginTop: 16 }}
                accessibilityHint="Opens the payment screen"
              />
              {!online ? (
                <View style={styles.offlineNote}>
                  <Icon name="cloud-offline-outline" size={20} color={colors.warning} />
                  <AppText variant="smallMedium" color={colors.ink} style={{ flex: 1 }}>
                    You have no signal right now. Your bill is safe here — you can pay as soon as you’re back online.
                  </AppText>
                </View>
              ) : (
                <AppText variant="caption" align="center" style={{ marginTop: 10 }}>
                  Takes about 10 seconds. Nothing is charged until you tap Pay.
                </AppText>
              )}
            </Card>
          )}

          <View style={styles.sectionHead}>
            <AppText variant="h2" accessibilityRole="header">
              Why it changed
            </AppText>
            <Pill label={`+${usd(bill.change)}`} tone="amber" icon="arrow-up" />
          </View>
          <Card testID="bill-why" style={{ padding: 18 }}>
            <AppText variant="body" color={colors.ink}>
              Your total went up <AppText variant="bodyBold">{usd(bill.change)}</AppText> because of two small changes.
            </AppText>
            <View style={styles.bars}>
              <View style={styles.barRow}>
                <View style={styles.barLabelRow}>
                  <AppText variant="smallMedium" color={colors.inkSoft} style={{ flex: 1 }}>
                    Last month
                  </AppText>
                  <AppText variant="smallBold" color={colors.ink}>
                    {usd(bill.previousAmount)}
                  </AppText>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${prevPct}%`, backgroundColor: colors.lineStrong }]} />
                </View>
              </View>
              <View style={[styles.barRow, { marginTop: 10 }]}>
                <View style={styles.barLabelRow}>
                  <AppText variant="smallMedium" color={colors.ink} style={{ flex: 1 }}>
                    This month
                  </AppText>
                  <AppText variant="smallBold" color={colors.coralDark}>
                    {usd(bill.amount)}
                  </AppText>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${thisPct}%`, backgroundColor: colors.coral }]} />
                </View>
              </View>
            </View>
            <View style={{ marginTop: 16 }}>
              {bill.lines.map((line, i) => (
                <View key={line.id} style={[styles.reasonRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 14, paddingTop: 14 }]}>
                  <View style={styles.reasonTop}>
                    <AppText variant="bodyBold" style={{ flex: 1 }}>
                      {line.name}
                    </AppText>
                    <AppText variant="smallBold" color={colors.warning}>
                      +{usd(line.change)}
                    </AppText>
                  </View>
                  <AppText variant="caption" color={colors.inkSoft} style={{ marginTop: 1 }}>
                    {line.detail} · now {usd(line.amount)}, was {usd(line.previous)}
                  </AppText>
                  <AppText variant="small" color={colors.ink} style={{ marginTop: 6 }}>
                    {line.reason}
                  </AppText>
                </View>
              ))}
            </View>
          </Card>

          <View style={styles.sectionHead}>
            <AppText variant="h2" accessibilityRole="header">
              What’s on this bill
            </AppText>
          </View>
          <Card style={{ padding: 18 }}>
            {bill.lines.map((line, i) => (
              <View key={line.id} style={[styles.lineRow, i > 0 && { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }]}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" color={colors.ink}>
                    {line.name}
                  </AppText>
                  <AppText variant="caption" color={colors.inkSoft}>
                    {line.detail}
                  </AppText>
                </View>
                <AppText variant="bodyBold" color={colors.ink}>
                  {usd(line.amount)}
                </AppText>
              </View>
            ))}
            <View style={styles.totalRow}>
              <AppText variant="h3">{payment ? 'Paid' : 'Total due'}</AppText>
              <AppText variant="amountSmall" color={payment ? colors.success : colors.ink}>
                {usd(bill.amount)}
              </AppText>
            </View>
            <View style={styles.boatNote}>
              <Icon name="boat-outline" size={20} color={colors.inkSoft} />
              <AppText variant="small" style={{ flex: 1 }}>
                {bill.boatNote}
              </AppText>
            </View>
          </Card>

          <View style={styles.sectionHead}>
            <AppText variant="h2" accessibilityRole="header">
              Payment history
            </AppText>
          </View>
          <Card style={{ padding: 18 }}>
            {bill.history.map((h, i) => (
              <View key={h.label + h.dueDate} style={[styles.historyRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 12, paddingTop: 12 }]}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" color={colors.ink}>
                    {h.label}
                  </AppText>
                  <AppText variant="caption" color={colors.inkSoft}>
                    Due {shortDate(h.dueDate)} · {usd(h.amount)}
                  </AppText>
                </View>
                <Pill label={h.status} tone="muted" icon="checkmark-circle-outline" />
              </View>
            ))}
          </Card>

          <Card tone="warm" style={{ marginTop: 16 }}>
            <AppText variant="small" style={{ marginTop: 0 }}>
              Something look wrong? Call Harbor &amp; Pine at (555) 014-2042. We can go through the bill line by line with you, and we’ll never ask for a password or a full card number over the phone.
            </AppText>
          </Card>
          <View style={{ height: 22 }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 30 },
  content: { paddingHorizontal: space.xl, paddingTop: 18 },
  billTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  changeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.amberMist,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  offlineNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.amberMist,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 12,
  },
  paidTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  paidCheck: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptRows: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#C7DDD0',
    gap: 8,
  },
  receiptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 26,
    marginBottom: 10,
  },
  bars: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  barRow: {},
  barLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 5,
  },
  barTrack: {
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  barFill: {
    height: 14,
    borderRadius: 7,
  },
  reasonRow: {},
  reasonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1.5,
    borderTopColor: colors.lineStrong,
  },
  boatNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 12,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
});
