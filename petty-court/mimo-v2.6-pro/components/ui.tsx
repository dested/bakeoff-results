import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, motion, radius, shadow, type } from '../lib/theme';
import * as Haptics from '../lib/haptics';

export function Screen({
  children,
  style,
  scroll = true,
  bg = colors.parchment,
  edges = ['top', 'bottom'],
  scrollRef,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scroll?: boolean;
  bg?: string;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  scrollRef?: React.Ref<unknown>;
}) {
  const insets = useSafeAreaInsets();
  const pad = {
    paddingTop: edges.includes('top') ? Math.max(insets.top, 14) : 0,
    paddingBottom: edges.includes('bottom') ? Math.max(insets.bottom, 22) : 22,
    paddingLeft: Math.max(insets.left, 0),
    paddingRight: Math.max(insets.right, 0),
  };
  if (!scroll) {
    return (
      <View style={[{ flex: 1, backgroundColor: bg }, pad, style]}>{children}</View>
    );
  }
  return (
    <ScrollView
      ref={scrollRef as never}
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={[pad, style]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Label({ children, color = colors.goldDark, style }: { children: React.ReactNode; color?: string; style?: StyleProp<ViewStyle> }) {
  return <Text style={[type.label, { color }, style]}>{children}</Text>;
}

export function Title({ children, style, color }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  return <Text style={[type.title, color ? { color } : null, style]}>{children}</Text>;
}

export function Body({ children, style, color, bold }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; color?: string; bold?: boolean }) {
  return <Text style={[bold ? type.bodyBold : type.body, color ? { color } : null, style]}>{children}</Text>;
}

export function Display({ children, style, color, size = 30 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; color?: string; size?: number }) {
  return (
    <Text style={[type.display, { fontSize: size, lineHeight: size * 1.06 }, color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

export function Btn({
  children,
  onPress,
  variant = 'primary',
  style,
  disabled,
  haptic = true,
  size = 'md',
}: {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'gold' | 'quiet';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  haptic?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const scale = useSharedValue(1);
  const [busy, setBusy] = useState(false);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const onPressIn = useCallback(() => {
    // eslint-disable-next-line react-hooks/immutability
    scale.value = withSpring(0.96, motion.springBounce);
  }, [scale]);
  const onPressOut = useCallback(() => {
    // eslint-disable-next-line react-hooks/immutability
    scale.value = withSpring(1, motion.spring);
  }, [scale]);

  const palette = {
    primary: { bg: colors.ink, fg: colors.cream, border: colors.ink },
    gold: { bg: colors.gold, fg: colors.ink, border: colors.goldDark },
    danger: { bg: colors.crimson, fg: colors.cream, border: colors.crimsonDark },
    ghost: { bg: 'transparent', fg: colors.ink, border: colors.inkSoft },
    quiet: { bg: colors.parchmentDark, fg: colors.inkSoft, border: colors.parchmentDeep },
  }[variant];

  const pad = size === 'sm' ? { paddingVertical: 9, paddingHorizontal: 14 } : size === 'lg' ? { paddingVertical: 18, paddingHorizontal: 22 } : { paddingVertical: 14, paddingHorizontal: 18 };

  return (
    <Animated.View style={[animated, style]}>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled || busy}
        onPress={() => {
          if (haptic) Haptics.tapMedium();
          setBusy(true);
          setTimeout(() => setBusy(false), 120);
          onPress?.();
        }}
        style={[
          styles.btn,
          pad,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            opacity: disabled ? 0.45 : 1,
          },
          variant === 'primary' || variant === 'gold' || variant === 'danger' ? shadow.button : null,
        ]}
      >
        {busy && variant !== 'ghost' ? (
          <ActivityIndicator color={palette.fg} style={{ marginRight: 8 }} />
        ) : null}
        <Text
          style={[
            styles.btnText,
            {
              color: palette.fg,
              fontSize: size === 'lg' ? 18 : size === 'sm' ? 13 : 15.5,
            },
          ]}
        >
          {children}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  tone = colors.inkSoft,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.tapLight();
        onPress?.();
      }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.ink : colors.cream,
          borderColor: selected ? colors.ink : colors.parchmentDeep,
        },
        style,
      ]}
    >
      <Text
        style={{
          fontFamily: fonts.bodyBold,
          fontSize: 13.5,
          color: selected ? colors.cream : tone,
          letterSpacing: 0.2,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Card({
  children,
  style,
  tone = colors.cream,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: string;
  onPress?: () => void;
}) {
  const inner = (
    <View style={[styles.card, { backgroundColor: tone }, style]}>{children}</View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={() => {
        Haptics.tapLight();
        onPress();
      }}
    >
      {inner}
    </Pressable>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

export function Pill({ children, tone = colors.gold, ink = colors.ink }: { children: React.ReactNode; tone?: string; ink?: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: tone }]}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: ink, letterSpacing: 1, textTransform: 'uppercase' }}>{children}</Text>
    </View>
  );
}

export function Field({
  value,
  onChange,
  placeholder,
  multiline,
  maxLength = 140,
}: {
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.parchmentDeep}
      multiline={multiline}
      maxLength={maxLength}
      style={[
        styles.field,
        multiline ? { minHeight: 92, textAlignVertical: 'top' as const } : null,
      ]}
    />
  );
}

export function Ghost({ size = 20 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.parchmentDeep }} />
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    alignSelf: 'stretch',
  },
  btnText: {
    fontFamily: fonts.bodyBold,
    letterSpacing: 0.4,
  },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginRight: 8,
    marginBottom: 8,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    padding: 16,
    ...shadow.card,
  },
  divider: {
    height: 2,
    backgroundColor: colors.parchmentDeep,
    marginVertical: 12,
    opacity: 0.8,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  field: {
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 15.5,
    color: colors.ink,
  },
});

export { Platform };
