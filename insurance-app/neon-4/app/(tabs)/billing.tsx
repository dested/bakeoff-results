import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE, RADII } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { StatusBanner } from '@/src/components/StatusBanner';
import { TextSizeToggle } from '@/src/components/TextSizeToggle';
import { BigButton } from '@/src/components/BigButton';
import { hapticMedium, hapticTap } from '@/src/services/haptics';

interface PaymentDeclineInfo {
  code: string;
  title: string;
  message: string;
  canUpdateExpiry?: boolean;
  suggestedAlternativeMethodId?: string;
}

export default function BillingScreen() {
  const { state, fs, payBill, toggleAutopay } = useAppStore();
  const insets = useSafeAreaInsets();
  const { billing } = state;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [selectedMethodId, setSelectedMethodId] = useState<string>(billing.defaultMethodId);
  const [paying, setPaying] = useState(false);
  const [declineInfo, setDeclineInfo] = useState<PaymentDeclineInfo | null>(null);
  const [newExpiry, setNewExpiry] = useState('');
  const [showAddCard, setShowAddCard] = useState(false);
  const [newCardLast4, setNewCardLast4] = useState('');
  const [newCardExpiry, setNewCardExpiry] = useState('');
  const [showSavings, setShowSavings] = useState(false);

  const selectedMethod =
    billing.paymentMethods.find((m) => m.id === selectedMethodId) || billing.paymentMethods[0];

  const handlePayNow = async (opts?: {
    overrideMethodId?: string;
    updatedExpiry?: string;
    useNewCard?: boolean;
  }) => {
    hapticMedium();
    setPaying(true);
    try {
      const methodId = opts?.overrideMethodId || selectedMethodId;
      const result = await payBill(
        opts?.useNewCard
          ? {
              methodId: 'new',
              newMethod: {
                type: 'card',
                brand: 'Card',
                last4: newCardLast4.replace(/\D/g, '').slice(-4) || '7742',
                expiry: newCardExpiry.trim() || '08/29',
              },
            }
          : {
              methodId,
              updatedExpiry: opts?.updatedExpiry,
            }
      );

      if (result.ok) {
        setDeclineInfo(null);
        setShowAddCard(false);
        setNewExpiry('');
        setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 80);
      } else {
        setDeclineInfo({
          code: result.code || 'DECLINED',
          title: result.title || "Your payment didn't go through — nothing was charged",
          message:
            result.message ||
            'Your policies are still active. Try updating your card date or switching accounts.',
          canUpdateExpiry: result.canUpdateExpiry,
          suggestedAlternativeMethodId: result.suggestedAlternativeMethodId,
        });
      }
    } finally {
      setPaying(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollRef}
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
              Your bill
            </Text>
            <Text style={[styles.pageSub, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
              What is due, why it changed, and paying without surprises.
            </Text>
          </View>
          <TextSizeToggle />
        </View>

        <StatusBanner />

        {/* Current Bill Hero Card */}
        {billing.status === 'paid' ? (
          <View
            testID="billing-paid-card"
            style={styles.paidHeroCard}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <View style={styles.paidHeaderRow}>
              <Ionicons name="checkmark-circle" size={30} color={PALETTE.moss} />
              <Text style={[styles.paidHeroTitle, { fontSize: fs(22) }]}>
                Paid — thank you, Margaret
              </Text>
            </View>
            <Text style={[styles.paidHeroBody, { fontSize: fs(16), lineHeight: fs(22) }]}>
              ${billing.amountDue.toFixed(2)} paid on {billing.lastReceipt?.paidDateLabel || 'today'} using{' '}
              {billing.lastReceipt?.methodLabel}.
            </Text>
            <Text style={[styles.receiptId, { fontSize: fs(13.5) }]}>
              Confirmation #{billing.lastReceipt?.id} · House, Car &amp; Boat active
            </Text>
          </View>
        ) : (
          <View style={styles.dueHeroCard}>
            <View style={styles.dueTopRow}>
              <View style={styles.duePill}>
                <Ionicons name="calendar-outline" size={15} color={PALETTE.ochre} />
                <Text style={[styles.duePillText, { fontSize: fs(13) }]}>
                  DUE IN {billing.dueInDays} DAYS · {billing.dueDate.toUpperCase()}
                </Text>
              </View>
            </View>

            <Text
              accessibilityLabel={`Amount due: ${billing.amountDue} dollars`}
              style={[styles.amountHero, { fontSize: fs(38), lineHeight: fs(44) }]}
            >
              ${billing.amountDue.toFixed(2)}
            </Text>
            <Text style={[styles.amountSub, { fontSize: fs(15), lineHeight: fs(21) }]}>
              Bundled monthly bill · House, Car &amp; Boat
            </Text>

            <View style={styles.diffStrip}>
              <Text style={[styles.diffStripText, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                Up <Text style={styles.diffBold}>+${billing.changeAmount.toFixed(2)}</Text> from your last bill of ${billing.previousAmount.toFixed(2)}. Here is every dollar of why:
              </Text>
            </View>
          </View>
        )}

        {/* WHY IT CHANGED — Transparent, plain-English breakdown */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionHeading, { fontSize: fs(19), lineHeight: fs(25) }]}
          >
            Why your bill changed (+${billing.changeAmount.toFixed(0)})
          </Text>

          <View style={styles.reasonList}>
            {billing.changeReasons.map((r) => {
              const isCredit = r.delta < 0;
              return (
                <View key={r.id} style={styles.reasonItem}>
                  <View style={styles.reasonHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.reasonTitle, { fontSize: fs(16) }]}>{r.title}</Text>
                      <Text style={[styles.reasonPolicy, { fontSize: fs(13) }]}>{r.policy}</Text>
                    </View>
                    <View
                      style={[
                        styles.deltaPill,
                        isCredit ? styles.deltaCredit : styles.deltaIncrease,
                      ]}
                    >
                      <Text
                        style={[
                          styles.deltaText,
                          {
                            color: isCredit ? PALETTE.moss : PALETTE.ochre,
                            fontSize: fs(15),
                          },
                        ]}
                      >
                        {isCredit ? `-$${Math.abs(r.delta)}` : `+$${r.delta}`}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.reasonBody, { fontSize: fs(14.5), lineHeight: fs(20) }]}>
                    {r.explanation}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Policy totals summary */}
          <View style={styles.breakdownBox}>
            {billing.policyBreakdown.map((row) => (
              <View key={row.policyId} style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, { fontSize: fs(14) }]}>{row.label}</Text>
                <Text style={[styles.breakdownVal, { fontSize: fs(14.5) }]}>
                  ${row.current}.00
                </Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => {
              hapticTap();
              setShowSavings((s) => !s);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: showSavings }}
            style={styles.savingsToggle}
          >
            <Text style={[styles.savingsToggleText, { fontSize: fs(15) }]}>
              {showSavings ? 'Hide ways to lower this bill' : 'Honest ways to lower this bill'}
            </Text>
            <Ionicons
              name={showSavings ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={PALETTE.pineDeep}
            />
          </Pressable>

          {showSavings ? (
            <View style={styles.savingsList}>
              {billing.savingsIdeas.map((idea) => (
                <View key={idea.id} style={styles.savingsItem}>
                  <Text style={[styles.savingsTitle, { fontSize: fs(15) }]}>
                    {idea.title} · <Text style={{ color: PALETTE.moss }}>{idea.savings}</Text>
                  </Text>
                  <Text style={[styles.savingsNote, { fontSize: fs(14), lineHeight: fs(19) }]}>
                    {idea.note}
                  </Text>
                </View>
              ))}
              <Pressable
                onPress={() => {
                  hapticTap();
                  toggleAutopay(!billing.autopayEnabled);
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: billing.autopayEnabled }}
                style={styles.autopayBtn}
              >
                <Ionicons
                  name={billing.autopayEnabled ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={PALETTE.pineDeep}
                />
                <Text style={[styles.autopayText, { fontSize: fs(15) }]}>
                  {billing.autopayEnabled
                    ? 'Automatic Bank Draft enabled (we notify you 7 days before)'
                    : 'Turn on Automatic Bank Draft (Checking •••• 4821)'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* PAY NOW SECTION (when due) */}
        {billing.status === 'due' ? (
          <View style={styles.card}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionHeading, { fontSize: fs(19) }]}
            >
              Pay ${billing.amountDue.toFixed(2)}
            </Text>

            {/* Saved payment methods */}
            <View style={styles.methodList}>
              {billing.paymentMethods.map((pm) => {
                const selected = selectedMethodId === pm.id && !showAddCard;
                return (
                  <Pressable
                    key={pm.id}
                    testID={`billing-method-${pm.id}`}
                    onPress={() => {
                      hapticTap();
                      setSelectedMethodId(pm.id);
                      setShowAddCard(false);
                      setDeclineInfo(null);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, checked: selected }}
                    accessibilityLabel={`${pm.label}. ${pm.bank}${pm.expiry ? `. Expires ${pm.expiry}` : ''}`}
                    style={[
                      styles.methodCard,
                      selected && styles.methodCardSelected,
                    ]}
                  >
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={24}
                      color={selected ? PALETTE.pineDeep : PALETTE.inkMuted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.methodTitle, { fontSize: fs(16) }]}>
                        {pm.label}
                      </Text>
                      <Text style={[styles.methodSub, { fontSize: fs(13.5) }]}>
                        {pm.bank}
                        {pm.expiry ? ` · Exp ${pm.expiry}` : ' · Direct bank draft'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}

              <Pressable
                testID="billing-add-method-toggle"
                onPress={() => {
                  hapticTap();
                  setShowAddCard((v) => !v);
                  setDeclineInfo(null);
                }}
                accessibilityRole="button"
                style={[styles.methodCard, showAddCard && styles.methodCardSelected]}
              >
                <Ionicons name="add-circle-outline" size={24} color={PALETTE.pineDeep} />
                <Text style={[styles.methodTitle, { fontSize: fs(15.5) }]}>
                  Use a different card
                </Text>
              </Pressable>
            </View>

            {/* Inline new card fields */}
            {showAddCard ? (
              <View style={styles.inlineForm}>
                <Text style={[styles.inlineLabel, { fontSize: fs(14.5) }]}>
                  Last 4 digits or card number
                </Text>
                <TextInput
                  value={newCardLast4}
                  onChangeText={setNewCardLast4}
                  placeholder="e.g. 4242 4242 4242 7742"
                  placeholderTextColor={PALETTE.inkMuted}
                  keyboardType="number-pad"
                  style={[styles.input, { fontSize: fs(16) }]}
                />
                <Text style={[styles.inlineLabel, { fontSize: fs(14.5) }]}>
                  Expiration date (MM/YY)
                </Text>
                <TextInput
                  value={newCardExpiry}
                  onChangeText={setNewCardExpiry}
                  placeholder="e.g. 08/29"
                  placeholderTextColor={PALETTE.inkMuted}
                  style={[styles.input, { fontSize: fs(16) }]}
                />
                <BigButton
                  label={`Pay $${billing.amountDue.toFixed(2)} with new card`}
                  variant="pine"
                  loading={paying}
                  onPress={() => handlePayNow({ useNewCard: true })}
                />
              </View>
            ) : null}

            {/* CALM FAILED PAYMENT RECOVERY CARD — Fixes it right on the spot! */}
            {declineInfo ? (
              <View
                testID="billing-calm-decline-card"
                style={styles.calmDeclineCard}
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
              >
                <View style={styles.declineTopRow}>
                  <Ionicons name="information-circle" size={24} color={PALETTE.ochre} />
                  <Text style={[styles.declineTitle, { fontSize: fs(17.5), lineHeight: fs(23) }]}>
                    {declineInfo.title}
                  </Text>
                </View>

                <Text style={[styles.declineMessage, { fontSize: fs(15), lineHeight: fs(21) }]}>
                  {declineInfo.message}
                </Text>

                <Text style={[styles.fixHeader, { fontSize: fs(14.5) }]}>
                  Fix it right here — two easy choices:
                </Text>

                {/* On-the-spot Choice 1: Update the card expiration date inline */}
                {declineInfo.canUpdateExpiry ? (
                  <View style={styles.fixBox}>
                    <Text style={[styles.fixBoxLabel, { fontSize: fs(14.5) }]}>
                      1. Enter the new expiration date on Visa •••• 9014 (e.g. 11/29)
                    </Text>
                    <View style={styles.fixInlineRow}>
                      <TextInput
                        testID="billing-fix-expiry-input"
                        value={newExpiry}
                        onChangeText={setNewExpiry}
                        placeholder="MM/YY"
                        placeholderTextColor={PALETTE.inkMuted}
                        accessibilityLabel="New card expiration date, month slash year"
                        style={[styles.expiryInput, { fontSize: fs(16) }]}
                      />
                      <Pressable
                        testID="billing-fix-retry-btn"
                        disabled={paying}
                        onPress={() =>
                          handlePayNow({
                            overrideMethodId: 'pm-visa-9014',
                            updatedExpiry: newExpiry.trim() || '11/29',
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel="Update card expiration and retry payment"
                        style={({ pressed }) => [
                          styles.retryBtn,
                          { opacity: pressed ? 0.88 : 1 },
                        ]}
                      >
                        <Text style={[styles.retryBtnText, { fontSize: fs(15) }]}>
                          Update &amp; pay
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {/* On-the-spot Choice 2: 1-tap switch to Checking •••• 4821 */}
                {declineInfo.suggestedAlternativeMethodId ? (
                  <BigButton
                    testID="billing-fix-switch-btn"
                    label={`2. Pay $${billing.amountDue.toFixed(2)} with Checking •••• 4821 instead`}
                    subtitle="First Lake Bank · One tap, no extra fee"
                    variant="moss"
                    loading={paying}
                    onPress={() => {
                      setSelectedMethodId(declineInfo.suggestedAlternativeMethodId!);
                      handlePayNow({
                        overrideMethodId: declineInfo.suggestedAlternativeMethodId!,
                      });
                    }}
                  />
                ) : null}
              </View>
            ) : !showAddCard ? (
              <BigButton
                testID="billing-pay-now-btn"
                label={`Pay $${billing.amountDue.toFixed(2)} now`}
                subtitle={`Using ${selectedMethod?.label || 'saved account'}`}
                variant="pine"
                loading={paying}
                onPress={() => handlePayNow()}
                icon={<Ionicons name="lock-closed-outline" size={20} color="#E5B971" />}
              />
            ) : null}
          </View>
        ) : null}

        {/* Past Bills History */}
        <View style={styles.card}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionHeading, { fontSize: fs(18) }]}
          >
            Past payments
          </Text>
          {billing.history.map((h) => (
            <View key={`${h.id}-${h.date}`} style={styles.historyRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.historyDate, { fontSize: fs(15.5) }]}>{h.date}</Text>
                <Text style={[styles.historySub, { fontSize: fs(13.5) }]}>
                  {h.method} · {h.id}
                </Text>
              </View>
              <View style={styles.historyRight}>
                <Text style={[styles.historyAmt, { fontSize: fs(16) }]}>
                  ${h.amount.toFixed(2)}
                </Text>
                <Text style={[styles.historyStatus, { fontSize: fs(12.5) }]}>{h.status}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingBottom: 42,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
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
  dueHeroCard: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.xl,
    borderWidth: 2,
    borderColor: PALETTE.birchBorderStrong,
    padding: 20,
    gap: 8,
  },
  dueTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  duePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PALETTE.ochreBg,
    borderWidth: 1,
    borderColor: PALETTE.ochreBorder,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  duePillText: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.ochre,
  },
  amountHero: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
    marginTop: 4,
  },
  amountSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  diffStrip: {
    backgroundColor: PALETTE.ochreBg,
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 6,
  },
  diffStripText: {
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  diffBold: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ochre,
  },
  paidHeroCard: {
    backgroundColor: PALETTE.mossSoft,
    borderRadius: RADII.xl,
    borderWidth: 2,
    borderColor: PALETTE.mossBorder,
    padding: 20,
    gap: 10,
  },
  paidHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  paidHeroTitle: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.moss,
    flex: 1,
  },
  paidHeroBody: {
    fontFamily: FONTS.bodyMedium,
    color: PALETTE.ink,
  },
  receiptId: {
    fontFamily: FONTS.mono,
    color: PALETTE.inkSecondary,
  },
  card: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
    padding: 16,
    gap: 14,
  },
  sectionHeading: {
    fontFamily: FONTS.displayBold,
    color: PALETTE.ink,
  },
  reasonList: {
    gap: 12,
  },
  reasonItem: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: PALETTE.birchMuted,
    gap: 6,
  },
  reasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  reasonTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  reasonPolicy: {
    fontFamily: FONTS.mono,
    color: PALETTE.inkMuted,
    marginTop: 1,
  },
  deltaPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  deltaIncrease: {
    backgroundColor: PALETTE.ochreBg,
  },
  deltaCredit: {
    backgroundColor: PALETTE.mossSoft,
  },
  deltaText: {
    fontFamily: FONTS.monoBold,
  },
  reasonBody: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  breakdownBox: {
    backgroundColor: PALETTE.birchPaper,
    borderRadius: RADII.md,
    padding: 12,
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  breakdownLabel: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    flex: 1,
  },
  breakdownVal: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.ink,
  },
  savingsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingTop: 4,
  },
  savingsToggleText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.pineDeep,
    textDecorationLine: 'underline',
  },
  savingsList: {
    gap: 10,
  },
  savingsItem: {
    backgroundColor: PALETTE.pineSoft,
    borderRadius: RADII.md,
    padding: 12,
    gap: 4,
  },
  savingsTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  savingsNote: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
  },
  autopayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingVertical: 6,
  },
  autopayText: {
    flex: 1,
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.pineDeep,
  },
  methodList: {
    gap: 10,
  },
  methodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 66,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.birchPaper,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorder,
  },
  methodCardSelected: {
    borderColor: PALETTE.pineDeep,
    borderWidth: 2,
    backgroundColor: PALETTE.pineSoft,
  },
  methodTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  methodSub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkSecondary,
    marginTop: 2,
  },
  inlineForm: {
    gap: 10,
    paddingTop: 4,
  },
  inlineLabel: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  input: {
    backgroundColor: PALETTE.birchPaper,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 52,
    fontFamily: FONTS.mono,
    color: PALETTE.ink,
  },
  calmDeclineCard: {
    backgroundColor: PALETTE.ochreBg,
    borderRadius: RADII.lg,
    borderWidth: 2,
    borderColor: PALETTE.ochreBorder,
    padding: 16,
    gap: 12,
  },
  declineTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  declineTitle: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
    flex: 1,
  },
  declineMessage: {
    fontFamily: FONTS.body,
    color: PALETTE.ink,
  },
  fixHeader: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ochre,
  },
  fixBox: {
    backgroundColor: PALETTE.birchElevated,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: PALETTE.birchBorder,
    padding: 12,
    gap: 10,
  },
  fixBoxLabel: {
    fontFamily: FONTS.bodySemiBold,
    color: PALETTE.ink,
  },
  fixInlineRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  expiryInput: {
    flex: 1,
    minWidth: 140,
    minHeight: 50,
    backgroundColor: PALETTE.birchPaper,
    borderWidth: 1.5,
    borderColor: PALETTE.birchBorderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontFamily: FONTS.monoBold,
    color: PALETTE.ink,
  },
  retryBtn: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    backgroundColor: PALETTE.pineDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.inkOnDark,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PALETTE.birchMuted,
  },
  historyDate: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.ink,
  },
  historySub: {
    fontFamily: FONTS.body,
    color: PALETTE.inkMuted,
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  historyAmt: {
    fontFamily: FONTS.monoBold,
    color: PALETTE.ink,
  },
  historyStatus: {
    fontFamily: FONTS.bodyBold,
    color: PALETTE.moss,
  },
});
