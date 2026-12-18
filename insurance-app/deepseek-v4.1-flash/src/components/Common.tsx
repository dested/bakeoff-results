import React from 'react';
import { Platform, Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { AppText } from '@/ui/AppText';
import { Icon, IconName } from '@/ui/Icon';
import { colors, radius } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';

export function Avatar({
  initials,
  color = colors.coral,
  size = 48,
}: {
  initials: string;
  color?: string;
  size?: number;
}) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppText
        variant="smallBold"
        color={colors.inkOnDark}
        style={{ fontSize: size * 0.34, lineHeight: size * 0.44, letterSpacing: 0.4 }}
      >
        {initials}
      </AppText>
    </View>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
  tone = 'light',
}: {
  options: { key: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (key: T) => void;
  testIDPrefix?: string;
  tone?: 'light' | 'dark';
}) {
  const dark = tone === 'dark';
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segWrap,
        {
          backgroundColor: dark ? 'rgba(255,249,236,0.08)' : colors.surfaceAlt,
          borderColor: dark ? colors.nightLine : colors.line,
        },
      ]}
    >
      {options.map((opt) => {
        const selected = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            testID={testIDPrefix ? `${testIDPrefix}-${opt.key}` : undefined}
            accessibilityRole="tab"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => {
              void tapFeedback();
              onChange(opt.key);
            }}
            style={({ pressed }) => [
              styles.segBtn,
              selected && {
                backgroundColor: dark ? colors.inkOnDark : colors.pine,
              },
              pressed && { opacity: 0.82 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            ]}
          >
            {opt.icon ? (
              <Icon
                name={opt.icon}
                size={19}
                color={selected ? (dark ? colors.night : colors.inkOnDark) : dark ? colors.inkOnDarkSoft : colors.inkSoft}
              />
            ) : null}
            <AppText
              variant="buttonSmall"
              color={selected ? (dark ? colors.night : colors.inkOnDark) : dark ? colors.inkOnDarkSoft : colors.inkSoft}
              style={{ textAlign: 'center' }}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export type PillTone = 'coral' | 'amber' | 'pine' | 'sage' | 'neutral' | 'muted';

const pillTones: Record<PillTone, { bg: string; fg: string; border: string }> = {
  coral: { bg: colors.coralSoft, fg: colors.coralDark, border: '#F0C7B8' },
  amber: { bg: colors.amberSoft, fg: colors.warning, border: '#EDD09C' },
  pine: { bg: colors.pineSoft, fg: colors.pine, border: '#C8DBCF' },
  sage: { bg: colors.successSoft, fg: colors.success, border: '#C2DBCB' },
  neutral: { bg: colors.surface, fg: colors.ink, border: colors.line },
  muted: { bg: colors.surfaceAlt, fg: colors.inkSoft, border: colors.line },
};

export function Pill({
  label,
  tone = 'neutral',
  icon,
  style,
}: {
  label: string;
  tone?: PillTone;
  icon?: IconName;
  style?: ViewStyle;
}) {
  const t = pillTones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      {icon ? <Icon name={icon} size={15} color={t.fg} /> : null}
      <AppText variant="caption" color={t.fg} style={{ fontFamily: 'Manrope_700Bold' }}>
        {label}
      </AppText>
    </View>
  );
}

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

export function SectionHeading({
  eyebrow,
  title,
  style,
}: {
  eyebrow?: string;
  title: string;
  style?: ViewStyle;
}) {
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      {eyebrow ? (
        <AppText variant="eyebrow" color={colors.coralDark} style={{ marginBottom: 4 }}>
          {eyebrow}
        </AppText>
      ) : null}
      <AppText variant="h2" accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  segWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.pill + 4,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
