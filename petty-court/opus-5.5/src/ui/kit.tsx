import type { HostRef, ScrollRef } from '@/film/targets';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { sfx, type SfxName } from '@/audio/sfx';
import { registerTarget } from '@/film/targets';
import { mulberry32 } from '@/engine/rng';
import { haptic, type HapticKind } from './feedback';
import { BORDER, C, F, RADIUS, SHADOW } from './theme';

export const ND = Platform.OS !== 'web';

// ---------------------------------------------------------------------------------------------
// Text

type Variant = 'display' | 'ui' | 'bold' | 'black' | 'type' | 'marker';
const VAR_FONT: Record<Variant, string> = {
  display: F.display,
  ui: F.ui,
  bold: F.uiBold,
  black: F.uiBlack,
  type: F.type,
  marker: F.marker,
};

export function Txt({
  v = 'ui',
  size = 16,
  color = C.ink,
  center,
  upper,
  spacing,
  lh,
  style,
  ...rest
}: TextProps & {
  v?: Variant;
  size?: number;
  color?: string;
  center?: boolean;
  upper?: boolean;
  spacing?: number;
  lh?: number;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: VAR_FONT[v],
          fontSize: size,
          color,
          lineHeight: lh ?? Math.round(size * (v === 'display' ? 1.12 : v === 'marker' ? 1.25 : 1.3)),
          textAlign: center ? 'center' : undefined,
          textTransform: upper ? 'uppercase' : undefined,
          letterSpacing: spacing,
        },
        style,
      ]}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Press: everything tappable sinks into its shadow, clicks, and buzzes.

export interface PressProps {
  onPress?: () => void;
  filmId?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  color?: string;
  radius?: number;
  shadow?: number;
  border?: number;
  disabled?: boolean;
  sound?: SfxName | null;
  hapticKind?: HapticKind | null;
  accessibilityLabel?: string;
  /** a tap on a disabled button still answers: it shakes its head, and this runs */
  onDisabledPress?: () => void;
}

export function Press({
  onPress,
  filmId,
  children,
  style,
  faceStyle,
  color = C.card,
  radius = RADIUS,
  shadow = SHADOW,
  border = BORDER,
  disabled,
  sound = 'tap',
  hapticKind = 'light',
  accessibilityLabel,
  onDisabledPress,
}: PressProps) {
  const sink = useRef(new Animated.Value(0)).current;
  const nope = useRef(new Animated.Value(0)).current;
  const ref = useRef<HostRef>(null);
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
  const fire = () => {
    if (disabled) {
      // shake its head, like a bouncer
      sfx('error', { volume: 0.35 });
      haptic('select');
      nope.setValue(0);
      Animated.timing(nope, { toValue: 1, duration: 380, easing: Easing.linear, useNativeDriver: ND }).start();
      onDisabledPress?.();
      return;
    }
    pressRef.current?.();
  };
  const down = () => {
    if (disabled) return;
    if (sound) sfx(sound);
    if (hapticKind) haptic(hapticKind);
    Animated.spring(sink, { toValue: 1, useNativeDriver: ND, speed: 50, bounciness: 0 }).start();
  };
  const up = () => {
    Animated.spring(sink, { toValue: 0, useNativeDriver: ND, speed: 18, bounciness: 14 }).start();
  };
  useEffect(() => {
    if (!filmId) return;
    return registerTarget(filmId, {
      ref,
      press: () => {
        down();
        setTimeout(() => {
          up();
          fire();
        }, 130);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmId, disabled]);
  const tx = sink.interpolate({ inputRange: [0, 1], outputRange: [0, shadow - 0.5] });
  const shakeX = nope.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: [0, -7, 6, -4, 2, 0] });
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={down}
      onPressOut={up}
      onPress={fire}
      accessibilityState={{ disabled: !!disabled }}
      style={style}>
      <Animated.View style={{ flexGrow: 1, paddingRight: shadow, paddingBottom: shadow, transform: [{ translateX: shakeX }] }}>
      {shadow > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: shadow,
            top: shadow,
            right: 0,
            bottom: 0,
            borderRadius: radius,
            backgroundColor: C.ink,
          }}
        />
      )}
      <Animated.View
        style={[
          {
            // fill the slot, so a neighbour with a wrapped label never leaves this one sitting on its shadow
            flexGrow: 1,
            backgroundColor: color,
            borderRadius: radius,
            borderWidth: border,
            borderColor: C.ink,
            transform: [{ translateX: tx }, { translateY: tx }],
            opacity: disabled ? 0.55 : 1,
          },
          faceStyle,
        ]}>
        {children}
      </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export function Btn({
  label,
  sub,
  icon,
  color = C.mustard,
  textColor = C.ink,
  size = 'md',
  full,
  ...rest
}: Omit<PressProps, 'children'> & {
  label: string;
  sub?: string;
  icon?: React.ReactNode;
  textColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  full?: boolean;
}) {
  const pad = size === 'xl' ? 20 : size === 'lg' ? 16 : size === 'md' ? 12 : 8;
  const fs = size === 'xl' ? 26 : size === 'lg' ? 21 : size === 'md' ? 17 : 14;
  return (
    <Press
      color={color}
      radius={size === 'sm' ? 12 : RADIUS}
      shadow={size === 'sm' ? 3 : SHADOW}
      {...rest}
      style={[full ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }, rest.style]}
      faceStyle={[{ paddingVertical: pad, paddingHorizontal: pad + 8, alignItems: 'center', justifyContent: 'center' }, rest.faceStyle]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {icon}
        <Txt v={size === 'xl' || size === 'lg' ? 'display' : 'black'} size={fs} color={textColor} upper={size === 'xl' || size === 'lg'} spacing={size === 'xl' ? 1 : 0.3} center style={{ flexShrink: 1 }}>
          {label}
        </Txt>
      </View>
      {sub ? (
        <Txt v="bold" size={12} color={textColor} style={{ opacity: 0.75, marginTop: 2 }} center>
          {sub}
        </Txt>
      ) : null}
    </Press>
  );
}

// ---------------------------------------------------------------------------------------------
// Card

export function Card({
  children,
  color = C.card,
  style,
  shadow = SHADOW,
  radius = RADIUS,
  pad = 14,
}: {
  children?: React.ReactNode;
  color?: string;
  style?: StyleProp<ViewStyle>;
  shadow?: number;
  radius?: number;
  pad?: number;
}) {
  return (
    <View style={[{ paddingRight: shadow, paddingBottom: shadow }, style]}>
      {shadow > 0 && (
        <View style={{ position: 'absolute', left: shadow, top: shadow, right: 0, bottom: 0, borderRadius: radius, backgroundColor: C.ink }} />
      )}
      <View style={{ backgroundColor: color, borderRadius: radius, borderWidth: BORDER, borderColor: C.ink, padding: pad, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Pill / tag

export function Pill({ label, color = C.ink, textColor = C.paper, style, dot }: { label: string; color?: string; textColor?: string; style?: StyleProp<ViewStyle>; dot?: string }) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: color, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 2, borderColor: C.ink },
        style,
      ]}>
      {dot ? <Pulse color={dot} size={8} /> : null}
      <Txt v="black" size={11} color={textColor} upper spacing={0.8}>
        {label}
      </Txt>
    </View>
  );
}

export function Pulse({ color = C.red, size = 10 }: { color?: string; size?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
        Animated.timing(a, { toValue: 0, duration: 650, easing: Easing.in(Easing.quad), useNativeDriver: ND }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: color,
        opacity: a.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }),
        transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) }],
      }}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Rubber stamp

export function Stamp({
  text,
  color = C.red,
  size = 40,
  rotate = -8,
  style,
  sub,
}: {
  text: string;
  color?: string;
  size?: number;
  rotate?: number;
  style?: StyleProp<ViewStyle>;
  sub?: string;
}) {
  const specks = useMemo(() => {
    const r = mulberry32(text.length * 97 + size);
    return Array.from({ length: 26 }, () => ({ x: r() * 100, y: r() * 100, r: 0.6 + r() * 1.8 }));
  }, [text, size]);
  return (
    <View style={[{ transform: [{ rotate: `${rotate}deg` }], alignSelf: 'center' }, style]}>
      <View
        style={{
          borderWidth: Math.max(3, size * 0.09),
          borderColor: color,
          borderRadius: size * 0.22,
          paddingHorizontal: size * 0.35,
          paddingVertical: size * 0.08,
          alignItems: 'center',
        }}>
        <View style={{ position: 'absolute', left: 3, right: 3, top: 3, bottom: 3, borderWidth: 1.5, borderColor: color, borderRadius: size * 0.16, opacity: 0.85 }} />
        <Txt v="display" size={size} color={color} spacing={size * 0.06} upper lh={size * 1.15}>
          {text}
        </Txt>
        {sub ? (
          <Txt v="black" size={Math.max(10, size * 0.24)} color={color} upper spacing={2} style={{ marginTop: -size * 0.08, marginBottom: size * 0.04 }}>
            {sub}
          </Txt>
        ) : null}
        <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          {specks.map((s, i) => (
            <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={C.card} opacity={0.75} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

/** A stamp that slams down when it mounts. */
export function SlamStamp(props: React.ComponentProps<typeof Stamp> & { delay?: number; quiet?: boolean; onLand?: () => void }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(a, { toValue: 1, duration: 210, easing: Easing.in(Easing.cubic), useNativeDriver: ND }).start(() => {
        if (!props.quiet) {
          sfx('stamp');
          haptic('thud');
        }
        props.onLand?.();
      });
    }, props.delay ?? 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [2.8, 1] }) }],
      }}>
      <Stamp {...props} />
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------
// Entrance animation for blocks of UI

export function Rise({ children, delay = 0, style, from = 18 }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle>; from?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, delay, useNativeDriver: ND, speed: 14, bounciness: 9 }).start();
  }, [a, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: a.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

export function PopIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, delay, useNativeDriver: ND, speed: 16, bounciness: 13 }).start();
  }, [a, delay]);
  return (
    <Animated.View style={[style, { opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export function SectionLabel({ children, color = C.ink2, right }: { children: string; color?: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 10 }}>
      <Txt v="black" size={12} color={color} upper spacing={1.6}>
        {children}
      </Txt>
      <View style={{ flex: 1, height: 2, backgroundColor: color, opacity: 0.25, borderRadius: 2 }} />
      {right}
    </View>
  );
}

/** Typing indicator: three bouncing dots. */
export function Dots({ color = C.ink2 }: { color?: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(a, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: ND }));
    l.start();
    return () => l.stop();
  }, [a]);
  return (
    <View style={{ flexDirection: 'row', gap: 4, paddingVertical: 4 }}>
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: color,
            transform: [
              {
                translateY: a.interpolate({
                  inputRange: [0, (i * 0.2) % 1, (i * 0.2 + 0.15) % 1 || 0.15, 1].sort((x, y) => x - y),
                  outputRange: [0, 0, -4, 0],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}
