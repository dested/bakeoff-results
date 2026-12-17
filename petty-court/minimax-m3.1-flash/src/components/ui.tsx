import React, { memo, useCallback, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Defs, Pattern, Rect, Circle, Path, G } from 'react-native-svg';

import { palette, fonts, radius, space, type } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';
import Icon, { type IconName } from './icons';

export function Label({ children, style, color = palette.mute2 }: TextProps & { color?: string }) {
  return (
    <Text
      style={[
        type.label as any,
        { color, fontSize: 11, letterSpacing: 1.6 },
        style as any,
      ]}
    >
      {children}
    </Text>
  );
}

export function Title({
  children,
  style,
  size = 26,
  color = palette.paper,
}: TextProps & { size?: number; color?: string }) {
  return (
    <Text
      style={[
        type.title as any,
        { fontSize: size, color, lineHeight: size * 1.16 },
        style as any,
      ]}
    >
      {children}
    </Text>
  );
}

export function Body({
  children,
  style,
  size = 14,
  color = palette.paper,
  weight = 'body',
}: TextProps & { size?: number; color?: string; weight?: 'body' | 'bold' | 'black' | 'semi' }) {
  const fam =
    weight === 'bold'
      ? fonts.bodyBold
      : weight === 'black'
        ? fonts.bodyBlack
        : weight === 'semi'
          ? fonts.bodySemi
          : fonts.body;
  return (
    <Text
      style={[
        { fontFamily: fam, fontSize: size, color, lineHeight: size * 1.42 },
        style as any,
      ]}
    >
      {children}
    </Text>
  );
}

export function StampText({
  children,
  color = palette.red,
  size = 22,
  style,
  rotate = -6,
}: {
  children: React.ReactNode;
  color?: string;
  size?: number;
  style?: any;
  rotate?: number;
}) {
  return (
    <Text
      style={[
        type.stamp as any,
        {
          fontSize: size,
          color,
          lineHeight: size * 1.05,
          transform: [{ rotate: `${rotate}deg` }],
        },
        style as any,
      ]}
    >
      {children}
    </Text>
  );
}

export function Paper({
  children,
  style,
  tone = 'paper',
  lift = true,
  radius: r = radius.lg,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  tone?: 'paper' | 'dark' | 'flat';
  lift?: boolean;
  radius?: number;
}) {
  const bg = tone === 'paper' ? palette.paper : tone === 'dark' ? palette.ink2 : 'transparent';
  const border = tone === 'flat' ? 'transparent' : palette.line;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: r,
          borderWidth: tone === 'flat' ? 0 : 3,
          borderColor: border,
          padding: space(4),
        },
        lift &&
          (Platform.OS === 'web'
            ? ({ boxShadow: '0 5px 0 rgba(18,14,26,0.85)' } as any)
            : {
                shadowColor: '#000',
                shadowOpacity: 0.45,
                shadowRadius: 0,
                shadowOffset: { width: 0, height: 5 },
                elevation: 7,
              }),
        style as any,
      ]}
    >
      {children}
    </View>
  );
}

export function Chip({
  children,
  color = palette.ink,
  bg = palette.paper2,
  style,
  small,
}: {
  children: React.ReactNode;
  color?: string;
  bg?: string;
  style?: any;
  small?: boolean;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          paddingHorizontal: small ? space(2) : space(2.5),
          paddingVertical: small ? 2 : space(1),
          borderWidth: 2,
          borderColor: color,
        },
        style as any,
      ]}
    >
      <Text
        style={{
          fontFamily: fonts.bodyBlack,
          fontSize: small ? 10 : 11,
          letterSpacing: 0.8,
          color,
        }}
      >
        {children}
      </Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  style,
  size = 'md',
  disabled,
  full,
  sound = 'press',
  haptics = 'tap',
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'dark' | 'ghost' | 'danger' | 'gold';
  icon?: IconName;
  style?: any;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  full?: boolean;
  sound?: 'press' | 'tap' | 'none';
  haptics?: 'tap' | 'impact' | 'none';
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const press = useCallback(
    (v: boolean) => {
      Animated.spring(scale, {
        toValue: v ? 0.94 : 1,
        useNativeDriver: Platform.OS !== 'web',
        speed: 40,
        bounciness: 6,
      }).start();
    },
    [scale]
  );

  const colors =
    variant === 'primary'
      ? { bg: palette.red, fg: palette.cream, border: palette.line }
      : variant === 'gold'
        ? { bg: palette.gold, fg: palette.ink, border: palette.line }
        : variant === 'danger'
          ? { bg: palette.ink, fg: palette.red, border: palette.red }
          : variant === 'ghost'
            ? { bg: 'transparent', fg: palette.paper, border: palette.ink3 }
            : { bg: palette.paper, fg: palette.ink, border: palette.line };

  const pad = size === 'lg' ? space(4.5) : size === 'sm' ? space(2) : space(3);
  const fontSize = size === 'lg' ? 18 : size === 'sm' ? 12 : 15;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, full && { alignSelf: 'stretch' }]}>
      <Pressable
        disabled={disabled}
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        onPress={() => {
          if (disabled) return;
          if (sound !== 'none') playSound(sound, { volume: 0.8 });
          if (haptics !== 'none') void haptic(haptics);
          onPress?.();
        }}
        style={({ pressed }) => [
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
            borderWidth: 3,
            borderRadius: radius.md,
            paddingVertical: pad,
            paddingHorizontal: size === 'sm' ? space(3) : space(5),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: space(2),
            opacity: disabled ? 0.45 : pressed ? 0.92 : 1,
            transform: [{ translateY: pressed ? 2 : 0 }],
          },
          Platform.OS === 'web'
            ? ({ boxShadow: '0 4px 0 rgba(18,14,26,0.9)' } as any)
            : {
                shadowColor: '#000',
                shadowOpacity: 0.5,
                shadowRadius: 0,
                shadowOffset: { width: 0, height: 4 },
                elevation: 6,
              },
          style as any,
        ]}
      >
        {icon ? <Icon name={icon} size={fontSize + 4} color={colors.fg} /> : null}
        <Text
          style={{
            fontFamily: fonts.bodyBlack,
            fontSize,
            letterSpacing: 0.6,
            color: colors.fg,
            textTransform: 'uppercase',
          }}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function IconButton({
  name,
  onPress,
  color = palette.paper,
  bg = palette.ink2,
  size = 42,
  iconSize = 22,
  style,
}: {
  name: IconName;
  onPress?: () => void;
  color?: string;
  bg?: string;
  size?: number;
  iconSize?: number;
  style?: any;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={[{ transform: [{ scale }] }, style as any]}>
      <Pressable
        onPressIn={() =>
          Animated.spring(scale, {
            toValue: 0.88,
            useNativeDriver: Platform.OS !== 'web',
            speed: 40,
            bounciness: 6,
          }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, {
            toValue: 1,
            useNativeDriver: Platform.OS !== 'web',
            speed: 40,
            bounciness: 6,
          }).start()
        }
        onPress={() => {
          playSound('tap', { volume: 0.7 });
          void haptic('tick');
          onPress?.();
        }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: palette.ink,
        }}
      >
        <Icon name={name} size={iconSize} color={color} />
      </Pressable>
    </Animated.View>
  );
}

/** The dotted legal-paper background used behind every screen. */
export const CourtBackdrop = memo(function CourtBackdrop({
  color = palette.ink,
  tint = palette.plum,
}: {
  color?: string;
  tint?: string;
}) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="dots" patternUnits="userSpaceOnUse" width={26} height={26}>
            <Circle cx={2} cy={2} r={1.4} fill={palette.paper} opacity={0.05} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={color} />
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#dots)" />
        <G opacity={0.14}>
          <Path d="M-40 320 Q120 220 260 300 T560 260 L560 0 L-40 0 Z" fill={tint} opacity={0.35} />
        </G>
      </Svg>
    </View>
  );
});

export function DashedRule({ color = palette.ink3, style }: { color?: string; style?: any }) {
  return (
    <View style={[{ height: 2, flexDirection: 'row', overflow: 'hidden', opacity: 0.8 }, style as any]}>
      {Array.from({ length: 40 }).map((_, i) => (
        <View
          key={i}
          style={{
            width: 8,
            height: 2,
            marginRight: 6,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}

export function SectionTitle({
  children,
  right,
  style,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
  style?: any;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
        style as any,
      ]}
    >
      <Label color={palette.mute}>{children}</Label>
      {right}
    </View>
  );
}

export function Progress({
  value,
  color = palette.red,
  height = 10,
  track = palette.ink3,
}: {
  value: number;
  color?: string;
  height?: number;
  track?: string;
}) {
  const w = Math.max(0, Math.min(1, value));
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: track,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: palette.line,
      }}
    >
      <View
        style={{
          width: `${w * 100}%`,
          height: '100%',
          backgroundColor: color,
        }}
      />
    </View>
  );
}
