import React, { forwardRef, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { C, F } from '@/theme';
import { Icon } from './Icon';
import type { IconName } from '@/lib/types';
import { haptic, type HapticKind } from '@/lib/haptics';
import { playSfx, type SfxName } from '@/lib/sfx';

export const NATIVE_DRIVER = Platform.OS !== 'web';

export const T = StyleSheet.create({
  display: { fontFamily: F.display, color: C.ink, letterSpacing: -0.8 },
  displayItalic: { fontFamily: F.displayItalic, color: C.ink, letterSpacing: -0.6 },
  h1: { fontFamily: F.display, fontSize: 34, lineHeight: 37, color: C.ink, letterSpacing: -0.9 },
  h2: { fontFamily: F.display, fontSize: 26, lineHeight: 30, color: C.ink, letterSpacing: -0.5 },
  h3: { fontFamily: F.serif, fontSize: 20, lineHeight: 25, color: C.ink, letterSpacing: -0.2 },
  serif: { fontFamily: F.serif, color: C.ink },
  quote: { fontFamily: F.serifMediumItalic, color: C.ink },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 22, color: C.ink },
  bodyMedium: { fontFamily: F.bodyMedium, fontSize: 15, lineHeight: 22, color: C.ink },
  bodySemi: { fontFamily: F.bodySemi, fontSize: 14, lineHeight: 20, color: C.ink },
  bodyBold: { fontFamily: F.bodyBold, fontSize: 14, lineHeight: 20, color: C.ink },
  small: { fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.inkSoft },
  smallMedium: { fontFamily: F.bodyMedium, fontSize: 13, lineHeight: 19, color: C.inkSoft },
  micro: { fontFamily: F.bodySemi, fontSize: 11, lineHeight: 15, color: C.inkSoft },
  mono: { fontFamily: F.mono, fontSize: 11, lineHeight: 16, letterSpacing: 1.15, color: C.inkSoft, textTransform: 'uppercase' },
  monoBold: { fontFamily: F.monoBold, fontSize: 11, lineHeight: 16, letterSpacing: 1.25, color: C.ink, textTransform: 'uppercase' },
  monoSmall: { fontFamily: F.mono, fontSize: 9.5, lineHeight: 14, letterSpacing: 1.05, color: C.inkSoft, textTransform: 'uppercase' },
});

export function FadeUp({
  children,
  delay = 0,
  distance = 14,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 420,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [delay, v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

interface PressProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  sfx?: SfxName | null;
  hapticKind?: HapticKind | null;
  scaleTo?: number;
  hitSlop?: number;
  onPressIn?: () => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Press({
  children,
  onPress,
  onLongPress,
  disabled,
  style,
  testID,
  accessibilityLabel,
  sfx = null,
  hapticKind = 'light',
  scaleTo = 0.965,
  hitSlop,
  onPressIn,
}: PressProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (to: number) => {
    Animated.spring(scale, {
      toValue: to,
      useNativeDriver: NATIVE_DRIVER,
      speed: 40,
      bounciness: 5,
    }).start();
  };
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => {
        animate(scaleTo);
        onPressIn?.();
      }}
      onPressOut={() => animate(1)}
      onPress={() => {
        if (disabled) return;
        if (sfx) playSfx(sfx);
        if (hapticKind) haptic(hapticKind);
        onPress?.();
      }}
      onLongPress={onLongPress}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Card({
  children,
  style,
  innerStyle,
  offset = 4,
  shadowColor = C.ink,
  tone = C.card,
  radius = 22,
  borderWidth = 2,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  offset?: number;
  shadowColor?: string;
  tone?: string;
  radius?: number;
  borderWidth?: number;
}) {
  return (
    <View style={[{ paddingRight: offset, paddingBottom: offset }, style]}>
      <View
        style={{
          position: 'absolute',
          top: offset,
          left: offset,
          right: 0,
          bottom: 0,
          backgroundColor: shadowColor,
          borderRadius: radius,
        }}
      />
      <View
        style={[
          {
            backgroundColor: tone,
            borderRadius: radius,
            borderWidth,
            borderColor: C.ink,
          },
          innerStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'butter' | 'ghost' | 'paper';
type ButtonSize = 'lg' | 'md' | 'sm';

const VARIANT: Record<ButtonVariant, { bg: string; fg: string; border: string; shadow: string }> = {
  primary: { bg: C.tomato, fg: C.paperLight, border: C.ink, shadow: C.ink },
  secondary: { bg: C.card, fg: C.ink, border: C.ink, shadow: C.ink },
  dark: { bg: C.ink, fg: C.paperLight, border: C.ink, shadow: C.butter },
  butter: { bg: C.butter, fg: C.ink, border: C.ink, shadow: C.ink },
  ghost: { bg: 'transparent', fg: C.ink, border: 'transparent', shadow: 'transparent' },
  paper: { bg: C.paperLight, fg: C.ink, border: C.ink, shadow: C.ink },
};

const SIZE: Record<ButtonSize, { height: number; px: number; fs: number; radius: number; offset: number }> = {
  lg: { height: 56, px: 22, fs: 16, radius: 18, offset: 4 },
  md: { height: 48, px: 18, fs: 15, radius: 16, offset: 3 },
  sm: { height: 38, px: 14, fs: 13, radius: 13, offset: 2.5 },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  iconRight,
  disabled,
  fullWidth = true,
  testID,
  style,
  sfx = 'tap',
  hapticKind = 'light',
  labelStyle,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  fullWidth?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  sfx?: SfxName | null;
  hapticKind?: HapticKind | null;
  labelStyle?: StyleProp<TextStyle>;
}) {
  const v = VARIANT[variant];
  const s = SIZE[size];
  const ghost = variant === 'ghost';
  const off = ghost ? 0 : disabled ? 0 : s.offset;
  return (
    <View
      style={[
        { paddingRight: off, paddingBottom: off, alignSelf: fullWidth ? 'stretch' : 'flex-start' },
        fullWidth && { width: '100%' },
        style,
      ]}
    >
      {!ghost && !disabled && (
        <View
          style={{
            position: 'absolute',
            top: off,
            left: off,
            right: 0,
            bottom: 0,
            borderRadius: s.radius,
            backgroundColor: v.shadow,
          }}
        />
      )}
      <Press
        testID={testID}
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        sfx={sfx}
        hapticKind={hapticKind}
        style={{
          height: s.height,
          paddingHorizontal: s.px,
          borderRadius: s.radius,
          backgroundColor: disabled ? C.paperDeep : v.bg,
          borderWidth: ghost ? 0 : 2,
          borderColor: disabled ? C.line : v.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.65 : 1,
        }}
      >
        {icon && <Icon name={icon} size={s.fs + 4} color={disabled ? C.inkSoft : v.fg} strokeWidth={2.2} />}
        <Text
          numberOfLines={1}
          style={[
            {
              fontFamily: F.bodyBold,
              fontSize: s.fs,
              letterSpacing: 0.1,
              color: disabled ? C.inkSoft : v.fg,
            },
            labelStyle,
          ]}
        >
          {label}
        </Text>
        {iconRight && <Icon name={iconRight} size={s.fs + 4} color={disabled ? C.inkSoft : v.fg} strokeWidth={2.4} />}
      </Press>
    </View>
  );
}

export function Pill({
  label,
  bg = C.paperLight,
  color = C.ink,
  borderColor = C.ink,
  icon,
  dot,
  style,
  textStyle,
}: {
  label: string;
  bg?: string;
  color?: string;
  borderColor?: string;
  icon?: IconName;
  dot?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: 5,
          paddingHorizontal: 9,
          paddingVertical: 4.5,
          borderRadius: 999,
          backgroundColor: bg,
          borderWidth: 1.5,
          borderColor,
        },
        style,
      ]}
    >
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} />}
      {icon && <Icon name={icon} size={12} color={color} strokeWidth={2.4} />}
      <Text
        style={[
          {
            fontFamily: F.monoBold,
            fontSize: 9.5,
            letterSpacing: 1.05,
            color,
            textTransform: 'uppercase',
          },
          textStyle,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export function Stamp({
  label,
  color = C.guilty,
  fontSize = 30,
  rotate = '-6deg',
  bg = 'transparent',
  borderWidth = 3,
  style,
  testID,
}: {
  label: string;
  color?: string;
  fontSize?: number;
  rotate?: string;
  bg?: string;
  borderWidth?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={[
        {
          alignSelf: 'flex-start',
          transform: [{ rotate }],
          borderWidth,
          borderColor: color,
          borderRadius: fontSize * 0.34,
          padding: Math.max(3, fontSize * 0.1),
          backgroundColor: bg,
        },
        style,
      ]}
    >
      <View
        style={{
          borderWidth: Math.max(1, borderWidth * 0.45),
          borderColor: color,
          borderRadius: fontSize * 0.24,
          paddingHorizontal: fontSize * 0.42,
          paddingVertical: fontSize * 0.2,
        }}
      >
        <Text
          style={{
            fontFamily: F.display,
            fontSize,
            lineHeight: fontSize * 1.04,
            color,
            letterSpacing: fontSize * 0.035,
            textTransform: 'uppercase',
          }}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

export function SectionHeading({
  kicker,
  title,
  right,
  style,
  size = 22,
}: {
  kicker?: string;
  title: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  size?: number;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }, style]}>
      <View style={{ flex: 1 }}>
        {kicker ? <Text style={[T.mono, { color: C.tomatoDark, marginBottom: 3 }]}>{kicker}</Text> : null}
        <Text style={[T.display, { fontSize: size, lineHeight: size * 1.12 }]}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function Divider({ dashed = true, color = C.line, style }: { dashed?: boolean; color?: string; style?: StyleProp<ViewStyle> }) {
  if (!dashed) return <View style={[{ height: 2, backgroundColor: color }, style]} />;
  return (
    <View style={[{ flexDirection: 'row', overflow: 'hidden', height: 2, gap: 5 }, style]}>
      {Array.from({ length: 40 }).map((_, i) => (
        <View key={i} style={{ width: 5, height: 2, backgroundColor: color, borderRadius: 1 }} />
      ))}
    </View>
  );
}

export function Field({
  label,
  hint,
  style,
  inputStyle,
  multiline,
  testID,
  ...rest
}: TextInputProps & {
  label?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  testID?: string;
}) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={style}>
      {label ? <Text style={[T.mono, { color: C.ink, marginBottom: 7 }]}>{label}</Text> : null}
      <TextInput
        testID={testID}
        placeholderTextColor={C.inkFaint}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          {
            backgroundColor: C.paperLight,
            borderWidth: 2,
            borderColor: focused ? C.tomato : C.ink,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontFamily: F.bodyMedium,
            fontSize: 15,
            lineHeight: 21,
            color: C.ink,
            minHeight: multiline ? 96 : 48,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          inputStyle,
        ]}
        {...rest}
      />
      {hint ? <Text style={[T.small, { marginTop: 6, fontSize: 12 }]}>{hint}</Text> : null}
    </View>
  );
}

export function Dots({ color = C.ink, size = 6, style }: { color?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const v1 = useRef(new Animated.Value(0)).current;
  const v2 = useRef(new Animated.Value(0)).current;
  const v3 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, { toValue: 1, duration: 260, useNativeDriver: NATIVE_DRIVER, easing: Easing.out(Easing.quad) }),
          Animated.timing(v, { toValue: 0, duration: 320, useNativeDriver: NATIVE_DRIVER, easing: Easing.in(Easing.quad) }),
          Animated.delay(360 - delay),
        ])
      );
    const a = loop(v1, 0);
    const b = loop(v2, 130);
    const c = loop(v3, 260);
    a.start();
    b.start();
    c.start();
    return () => {
      a.stop();
      b.stop();
      c.stop();
    };
  }, [v1, v2, v3]);
  const dotStyle = (v: Animated.Value) => ({
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: color,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.8] }) }],
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
  });
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: size * 0.6, height: size * 1.8 }, style]}>
      <Animated.View style={dotStyle(v1)} />
      <Animated.View style={dotStyle(v2)} />
      <Animated.View style={dotStyle(v3)} />
    </View>
  );
}

export function Meter({
  progress,
  color = C.tomato,
  track = C.paperDeep,
  height = 10,
  style,
}: {
  progress: number;
  color?: string;
  track?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(w, { toValue: Math.max(0, Math.min(1, progress)), duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [progress, w]);
  return (
    <View style={[{ height, borderRadius: height, backgroundColor: track, borderWidth: 1.5, borderColor: C.ink, overflow: 'hidden' }, style]}>
      <Animated.View
        style={{
          height: '100%',
          backgroundColor: color,
          width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

export const Input = forwardRef<any, TextInputProps>((props, ref) => {
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={C.inkFaint}
      style={[
        {
          backgroundColor: C.paperLight,
          borderWidth: 2,
          borderColor: C.ink,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: 10,
          fontFamily: F.bodyMedium,
          fontSize: 15,
          color: C.ink,
        },
        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        props.style,
      ]}
      {...props}
    />
  );
});

export function IconButton({
  icon,
  onPress,
  size = 42,
  bg = C.card,
  color = C.ink,
  testID,
  accessibilityLabel,
  sfx,
  style,
  iconSize,
}: {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  bg?: string;
  color?: string;
  testID?: string;
  accessibilityLabel?: string;
  sfx?: SfxName | null;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}) {
  return (
    <View style={[{ width: size + 2.5, height: size + 2.5 }, style]}>
      <View
        style={{
          position: 'absolute',
          top: 2.5,
          left: 2.5,
          right: 0,
          bottom: 0,
          borderRadius: size / 2,
          backgroundColor: C.ink,
        }}
      />
      <Press
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        sfx={sfx}
        hapticKind="light"
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderWidth: 2,
          borderColor: C.ink,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={iconSize ?? size * 0.48} color={color} strokeWidth={2.2} />
      </Press>
    </View>
  );
}

export function LiveDot({ color = C.tomato, size = 7 }: { color?: string; size?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(v, { toValue: 0, duration: 700, useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size + 5,
          height: size + 5,
          borderRadius: (size + 5) / 2,
          backgroundColor: color,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.6] }) }],
        }}
      />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}
