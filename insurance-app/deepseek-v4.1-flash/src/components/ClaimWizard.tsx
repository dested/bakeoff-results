import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlowHeader } from './Header';
import { AppText } from '@/ui/AppText';
import { colors, radius, space } from '@/ui/theme';

export function ClaimWizardLayout({
  step,
  onBack,
  backLabel = 'Back',
  children,
  footer,
  scrollTestID,
}: {
  step: 1 | 2 | 3;
  onBack: () => void;
  backLabel?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  scrollTestID?: string;
}) {
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.center}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.wrap}>
          <FlowHeader
            onBack={onBack}
            backLabel={backLabel}
            backTestID="claim-back"
            right={
              <View style={styles.stepPill}>
                <AppText variant="smallBold" color={colors.pine}>
                  Step {step} of 3
                </AppText>
              </View>
            }
          />
          <View
            style={styles.progressRow}
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${step} of 3`}
            accessibilityValue={{ min: 1, max: 3, now: step }}
          >
            {[1, 2, 3].map((n) => (
              <View
                key={n}
                style={[
                  styles.progressSeg,
                  { backgroundColor: n < step ? colors.pine : n === step ? colors.coral : colors.line },
                ]}
              />
            ))}
          </View>
          <ScrollView
            testID={scrollTestID}
            style={{ flex: 1 }}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          <View style={styles.footer}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function WizardTitle({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={{ marginBottom: 18 }}>
      <AppText variant="eyebrow" color={colors.coralDark}>
        {eyebrow}
      </AppText>
      <AppText variant="h1" style={{ marginTop: 4 }} accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="body" color={colors.inkSoft} style={{ marginTop: 7 }}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  center: { flex: 1, width: '100%', alignItems: 'center' },
  wrap: { flex: 1, width: '100%', maxWidth: 560 },
  stepPill: {
    backgroundColor: colors.pineMist,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#D3E2D8',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: space.xl,
    paddingTop: 2,
    paddingBottom: 8,
  },
  progressSeg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  scrollContent: {
    paddingHorizontal: space.xl,
    paddingTop: 12,
    paddingBottom: 26,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: space.xl,
    paddingTop: 12,
    paddingBottom: 10,
  },
});
