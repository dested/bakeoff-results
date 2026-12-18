import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { FlowHeader } from '@/components/Header';
import { ConnectivityStrip } from '@/components/ConnectivityStrip';
import { Pill } from '@/components/Common';
import { Card } from '@/ui/Card';
import { AppText, scaleFor } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon, IconName } from '@/ui/Icon';
import { colors, radius, space } from '@/ui/theme';
import { tapFeedback, successFeedback } from '@/lib/feedback';
import {
  addMonths,
  longDate,
  smartTime,
  usd,
} from '@/lib/format';
import type { PaymentMethod } from '@/lib/types';

function formatCardNumber(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export default function PayBillScreen() {
  const router = useRouter();
  const { bill, payment, payBill, online, textSize } = useApp();
  const scale = Math.min(scaleFor(textSize), 1.45);

  const initialMethod = bill.paymentMethods[0]?.id ?? 'visa-4021';
  const [selected, setSelected] = useState<string>(initialMethod);
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<{ title: string; message: string; code?: string } | null>(null);

  const nextDue = addMonths(bill.dueDate, 1);
  const paid = payment;
  const errorHelper = !error
    ? ''
    : error.code === 'invalid_card'
      ? 'Fix the card details above, then tap Pay again.'
      : error.code === 'offline'
        ? 'Your bill is safe. Try again when you’re back online.'
        : /nothing was charged/i.test(error.message)
          ? 'Choose a different card, then tap Pay again.'
          : 'Nothing was charged. Choose a different card, then tap Pay again.';

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/bill');
  };

  const chooseMethod = (id: string) => {
    if (processing) return;
    void tapFeedback();
    setSelected(id);
  };

  const validateAndPay = async () => {
    if (processing) return;
    void tapFeedback(true);
    setError(null);

    let methodId = selected;
    let card: { number: string; expiry: string; cvc: string; name: string } | undefined;

    if (selected === 'new') {
      const digits = cardNumber.replace(/\D/g, '');
      const exp = cardExpiry.replace(/\D/g, '');
      const cvcDigits = cardCvc.replace(/\D/g, '');
      let problem = '';
      if (digits.length < 15 || digits.length > 16) problem = 'Please check the card number — it should be 16 digits. Nothing was charged.';
      else if (!cardName.trim()) problem = 'Please add the name on the card. Nothing was charged.';
      else if (exp.length !== 4 || Number(exp.slice(0, 2)) < 1 || Number(exp.slice(0, 2)) > 12) problem = 'Please check the expiry date. Use MM/YY, like 08/29. Nothing was charged.';
      else if (cvcDigits.length < 3) problem = 'Please check the security code on the back of the card. Nothing was charged.';
      if (problem) {
        setError({ title: 'Let’s check those card details.', message: problem, code: 'invalid_card' });
        return;
      }
      methodId = 'new';
      card = { number: digits, expiry: exp, cvc: cvcDigits, name: cardName.trim() };
    }

    setProcessing(true);
    try {
      const [res] = await Promise.all([
        payBill(methodId, card),
        new Promise((resolve) => setTimeout(resolve, 700)),
      ]);
      if (res.ok && res.receipt) {
        void successFeedback();
        setError(null);
        return;
      }
      const code = res.code || 'payment_failed';
      let title = 'That payment didn’t go through.';
      if (code === 'offline') title = 'You need a signal to pay.';
      else if (code === 'invalid_card') title = 'Let’s check those card details.';
      else if (code === 'card_expired') title = 'That card has expired.';
      setError({
        title,
        code,
        message:
          res.message ||
          'Nothing was charged. It happens — your bill is still safe. Choose another card and try again.',
      });
    } catch {
      setError({
        title: 'That payment didn’t go through.',
        message: 'Nothing was charged. Your bill is safe. Please try again in a moment.',
      });
    } finally {
      setProcessing(false);
    }
  };

  if (paid) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
        <View style={styles.wrap} testID="pay-screen">
          <FlowHeader onBack={goBack} backLabel="Bill" />
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.successIcon}>
              <Icon name="checkmark" size={44} color={colors.inkOnDark} />
            </View>
            <AppText variant="eyebrow" color={colors.success} align="center" style={{ marginTop: 16 }}>
              Paid
            </AppText>
            <AppText variant="h1" align="center" style={{ marginTop: 4 }} accessibilityRole="header">
              Paid in full. Thank you, Ruth.
            </AppText>
            <AppText variant="body" align="center" color={colors.inkSoft} style={{ marginTop: 8 }}>
              Your bill is settled. Nothing else is due this month.
            </AppText>

            <Card tone="sage" style={{ marginTop: 18, padding: 20 }} testID="pay-success">
              <View style={{ alignItems: 'center' }}>
                <AppText variant="eyebrow" color={colors.pine}>
                  Amount paid
                </AppText>
                <AppText variant="display" color={colors.pine} style={{ marginTop: 2 }}>
                  {usd(paid.amount)}
                </AppText>
                <AppText variant="small" style={{ marginTop: 2 }}>
                  {smartTime(paid.paidAt)}
                </AppText>
              </View>
              <View style={styles.receiptBlock}>
                <View style={styles.receiptRow}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Paid with
                  </AppText>
                  <AppText variant="smallBold" style={{ flex: 1.5, textAlign: 'right' }}>
                    {paid.methodLabel}
                  </AppText>
                </View>
                <View style={styles.receiptRow}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Confirmation
                  </AppText>
                  <AppText variant="smallBold" style={{ flex: 1.5, textAlign: 'right' }}>
                    {paid.confirmation}
                  </AppText>
                </View>
                <View style={styles.receiptRow}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Receipt
                  </AppText>
                  <AppText variant="smallBold" style={{ flex: 1.5, textAlign: 'right' }}>
                    Saved to your account
                  </AppText>
                </View>
                <View style={[styles.receiptRow, { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#C7DDD0', marginTop: 2 }]}>
                  <AppText variant="small" style={{ flex: 1 }}>
                    Next bill
                  </AppText>
                  <AppText variant="smallBold" style={{ flex: 1.5, textAlign: 'right' }}>
                    {longDate(nextDue)} · {usd(bill.amount)}
                  </AppText>
                </View>
              </View>
            </Card>

            <View style={styles.reassure}>
              <Icon name="shield-checkmark-outline" size={22} color={colors.pine} />
              <AppText variant="small" style={{ flex: 1 }}>
                We’ll never ask for your password or full card number by phone or email.
              </AppText>
            </View>

            <Button
              testID="pay-done"
              label="Back to bill"
              onPress={() => router.replace('/bill')}
              style={{ marginTop: 18 }}
            />
            <Button
              label="Back to Today"
              variant="ghost"
              size="medium"
              onPress={() => router.replace('/')}
              style={{ marginTop: 6 }}
            />
          </ScrollView>
        </View>
      </SafeAreaView>
    );
  }

  const inputSize = {
    fontSize: 18 * scale,
    lineHeight: 25 * scale,
    minHeight: 54 + 8 * (scale - 1),
  };

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <KeyboardAvoidingView style={styles.center} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.wrap} testID="pay-screen">
          <FlowHeader onBack={goBack} backLabel="Bill" />
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <AppText variant="eyebrow" color={colors.coralDark}>
              Pay your bill
            </AppText>
            <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
              One last step, Ruth.
            </AppText>
            <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 6, marginBottom: 16 }}>
              Check the amount and choose how you’d like to pay. Nothing is charged until you tap Pay.
            </AppText>

            <Card style={{ padding: 18 }}>
              <View style={styles.amountHead}>
                <View style={{ flex: 1, minWidth: 150 }}>
                  <AppText variant="eyebrow" color={colors.inkSoft}>
                    Amount due
                  </AppText>
                  <AppText variant="amount" style={{ marginTop: 2 }}>
                    {usd(bill.amount)}
                  </AppText>
                </View>
                <Pill label={`Due ${longDate(bill.dueDate)}`} tone="amber" icon="time-outline" />
              </View>
              <View style={styles.amountBreak}>
                {bill.lines.map((l) => (
                  <View key={l.id} style={styles.amountLine}>
                    <AppText variant="small" style={{ flex: 1 }}>
                      {l.name}
                    </AppText>
                    <AppText variant="smallBold" color={colors.ink}>
                      {usd(l.amount)}
                    </AppText>
                  </View>
                ))}
              </View>
            </Card>

            {!online ? (
              <View style={styles.offlineBox} accessibilityLiveRegion="polite">
                <Icon name="cloud-offline-outline" size={22} color={colors.warning} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyBold" color={colors.ink}>
                    No signal right now.
                  </AppText>
                  <AppText variant="small" style={{ marginTop: 2 }}>
                    Your bill is safe. You can look at everything here, and the Pay button will work the moment you’re back online.
                  </AppText>
                </View>
              </View>
            ) : null}

            <AppText variant="h2" style={{ marginTop: 22, marginBottom: 4 }} accessibilityRole="header">
              How would you like to pay?
            </AppText>
            <AppText variant="small" style={{ marginBottom: 12 }}>
              Choose a saved card or use a different one.
            </AppText>

            {bill.paymentMethods.map((m) => (
              <MethodOption
                key={m.id}
                method={m}
                selected={selected === m.id}
                disabled={processing}
                onPress={() => chooseMethod(m.id)}
              />
            ))}

            <Pressable
              testID="pay-method-new"
              accessibilityRole="radio"
              accessibilityLabel="Use a new card. Enter a different card."
              accessibilityState={{ checked: selected === 'new', disabled: processing }}
              aria-checked={selected === 'new'}
              disabled={processing}
              onPress={() => chooseMethod('new')}
              style={({ pressed }) => [
                styles.method,
                selected === 'new' && styles.methodSelected,
                pressed && { opacity: 0.84 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
            >
              <Icon
                name={selected === 'new' ? 'checkmark-circle' : 'ellipse-outline'}
                size={27}
                color={selected === 'new' ? colors.pine : colors.lineStrong}
              />
              <View style={styles.methodIcon}>
                <Icon name="add-circle-outline" size={24} color={colors.pine} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyBold" color={colors.ink}>
                  Use a new card
                </AppText>
                <AppText variant="caption" style={{ marginTop: 1 }}>
                  Enter a different card
                </AppText>
              </View>
            </Pressable>

            {selected === 'new' ? (
              <Card tone="warm" style={{ marginTop: 10, padding: 16 }}>
                <AppText variant="label" style={{ marginBottom: 6 }}>
                  Card number
                </AppText>
                <TextInput
                  testID="new-card-number"
                  accessibilityLabel="Card number"
                  value={cardNumber}
                  onChangeText={(t) => setCardNumber(formatCardNumber(t))}
                  placeholder="1234 5678 9012 3456"
                  placeholderTextColor={colors.inkMuted}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  style={[styles.input, inputSize]}
                />
                <AppText variant="label" style={{ marginTop: 12, marginBottom: 6 }}>
                  Name on card
                </AppText>
                <TextInput
                  testID="new-card-name"
                  accessibilityLabel="Name on card"
                  value={cardName}
                  onChangeText={setCardName}
                  placeholder="RUTH ALVAREZ"
                  placeholderTextColor={colors.inkMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[styles.input, inputSize]}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
                  <View style={{ flexGrow: 1, flexBasis: 140 }}>
                    <AppText variant="label" style={{ marginBottom: 6 }}>
                      Expiry (MM/YY)
                    </AppText>
                    <TextInput
                      testID="new-card-expiry"
                      accessibilityLabel="Expiry date, month and year"
                      value={cardExpiry}
                      onChangeText={(t) => setCardExpiry(formatExpiry(t))}
                      placeholder="08/29"
                      placeholderTextColor={colors.inkMuted}
                      keyboardType="number-pad"
                      inputMode="numeric"
                      style={[styles.input, inputSize]}
                    />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: 120 }}>
                    <AppText variant="label" style={{ marginBottom: 6 }}>
                      Security code
                    </AppText>
                    <TextInput
                      testID="new-card-cvc"
                      accessibilityLabel="Security code on the back of the card"
                      value={cardCvc}
                      onChangeText={(t) => setCardCvc(t.replace(/\D/g, '').slice(0, 4))}
                      placeholder="123"
                      placeholderTextColor={colors.inkMuted}
                      keyboardType="number-pad"
                      inputMode="numeric"
                      secureTextEntry
                      style={[styles.input, inputSize]}
                    />
                  </View>
                </View>
                <AppText variant="caption" style={{ marginTop: 12 }}>
                  We only use this card for this payment. Demo bank: any 16-digit card works; 4000 0000 0000 0002 is declined so you can see how we handle it.
                </AppText>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 }}>
                  <Icon name="lock-closed-outline" size={17} color={colors.inkSoft} />
                  <AppText variant="caption" style={{ flex: 1 }}>
                    Encrypted and stored by Harbor & Pine. Never shown in full again.
                  </AppText>
                </View>
              </Card>
            ) : null}

            <View style={styles.reassure}>
              <Icon name="shield-checkmark-outline" size={22} color={colors.pine} />
              <AppText variant="small" style={{ flex: 1 }}>
                If a payment doesn’t go through, nothing is charged. We’ll tell you plainly and you can fix it right here.
              </AppText>
            </View>
            <View style={{ height: 12 }} />
          </ScrollView>

          <View style={styles.footer}>
            {error ? (
              <View
                testID="pay-error"
                role="alert"
                aria-live="assertive"
                accessibilityLiveRegion="assertive"
                style={styles.errorBox}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 9 }}>
                  <View style={styles.errorIcon}>
                    <Icon name="information-circle" size={24} color={colors.coralDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyBold" color={colors.coralDark}>
                      {error.title}
                    </AppText>
                    <AppText variant="small" color={colors.ink} style={{ marginTop: 3 }}>
                      {error.message}
                    </AppText>
                    {errorHelper ? (
                      <AppText variant="smallBold" color={colors.ink} style={{ marginTop: 5 }}>
                        {errorHelper}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : null}
            {!online && !error ? (
              <View style={styles.footerNote}>
                <Icon name="cloud-offline-outline" size={20} color={colors.warning} />
                <AppText variant="smallMedium" color={colors.ink} style={{ flex: 1 }}>
                  No signal. Your bill is safe; paying will work when you’re back online.
                </AppText>
              </View>
            ) : null}
            <Button
              testID="pay-submit"
              label={
                processing
                  ? 'Checking with your bank…'
                  : error
                    ? `Try again · Pay ${usd(bill.amount)}`
                    : `Pay ${usd(bill.amount)}`
              }
              icon={processing ? undefined : 'lock-closed-outline'}
              loading={processing}
              disabled={processing || !online}
              onPress={validateAndPay}
              accessibilityHint="Submits your payment. Nothing is charged until you tap this button."
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MethodOption({
  method,
  selected,
  disabled,
  onPress,
}: {
  method: PaymentMethod;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={`pay-method-${method.id}`}
      accessibilityRole="radio"
      accessibilityLabel={`${method.label}. ${method.sublabel}.${method.expired ? ' This card has expired.' : ''}`}
      accessibilityState={{ checked: selected, disabled }}
      aria-checked={selected}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.method,
        selected && styles.methodSelected,
        pressed && { opacity: 0.84 },
        Platform.OS === 'web' ? ({ cursor: disabled ? 'default' : 'pointer' } as any) : null,
      ]}
    >
      <Icon
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={27}
        color={selected ? colors.pine : colors.lineStrong}
      />
      <View style={styles.methodIcon}>
        <Icon name="card-outline" size={24} color={colors.pine} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="bodyBold" color={colors.ink}>
          {method.label}
        </AppText>
        <AppText variant="caption" style={{ marginTop: 1 }}>
          {method.sublabel}
        </AppText>
      </View>
      {method.expired ? <Pill label="Expired" tone="amber" /> : <Pill label="Saved" tone="muted" />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  center: { flex: 1, width: '100%', alignItems: 'center' },
  wrap: { flex: 1, width: '100%', maxWidth: 560 },
  scroll: { paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: 20 },
  amountHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 10,
  },
  amountBreak: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 6,
  },
  amountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  offlineBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: '#E9CB93',
    borderRadius: radius.lg,
    padding: 13,
    marginTop: 14,
  },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    minHeight: 72,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 9,
  },
  methodSelected: {
    borderColor: colors.pine,
    backgroundColor: colors.pineMist,
  },
  methodIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: colors.ink,
    fontFamily: 'Manrope_500Medium',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  reassure: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.pineMist,
    borderRadius: radius.lg,
    padding: 13,
    marginTop: 14,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: space.xl,
    paddingTop: 10,
    paddingBottom: 8,
  },
  errorBox: {
    backgroundColor: colors.coralMist,
    borderWidth: 1.5,
    borderColor: '#E9B9A8',
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 10,
  },
  errorIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.amberMist,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 10,
  },
  successIcon: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 14,
  },
  receiptBlock: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#C7DDD0',
    gap: 8,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
  },
});
