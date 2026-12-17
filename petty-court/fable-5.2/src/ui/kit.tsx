// The parts everything is built from. Thick ink outlines, hard shadows, buttons that sink when pressed.
import React, { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { C, F, OUTLINE, R } from '@/theme';
import { play, unlock, type SoundName } from '@/sound';
import { haptic, type Hap } from '@/haptics';
import { registerTarget } from '@/film/targets';
import { Icon, type IconName } from '@/art';

// ---------- text ----------
type Variant = 'display' | 'title' | 'body' | 'bold' | 'black' | 'type' | 'small' | 'label';
const VARIANT: Record<Variant, TextStyle> = {
  display: { fontFamily: F.display, fontSize: 30, lineHeight: 34, letterSpacing: 0.5 },
  title: { fontFamily: F.display, fontSize: 20, lineHeight: 25, letterSpacing: 0.4 },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 22 },
  bold: { fontFamily: F.bold, fontSize: 16, lineHeight: 22 },
  black: { fontFamily: F.black, fontSize: 16, lineHeight: 21 },
  type: { fontFamily: F.type, fontSize: 14, lineHeight: 19 },
  small: { fontFamily: F.bold, fontSize: 13, lineHeight: 17 },
  label: { fontFamily: F.black, fontSize: 11.5, lineHeight: 15, letterSpacing: 1.3, textTransform: 'uppercase' },
};
export function T({
  v = 'body',
  color = C.ink,
  size,
  center,
  style,
  children,
  numberOfLines,
}: {
  v?: Variant;
  color?: string;
  size?: number;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
  numberOfLines?: number;
}) {
  const base = VARIANT[v];
  const sz = size ? { fontSize: size, lineHeight: Math.round(size * ((base.lineHeight ?? 20) / (base.fontSize ?? 16))) } : null;
  return (
    <Text allowFontScaling={false} numberOfLines={numberOfLines} style={[base, { color }, sz, center && { textAlign: 'center' }, style]}>
      {children}
    </Text>
  );
}

// ---------- pressing things ----------
interface PressOpts {
  onPress?: () => void;
  filmId?: string;
  sound?: SoundName | null;
  hap?: Hap | null;
  disabled?: boolean;
}
function usePress({ onPress, filmId, sound = 'tap', hap = 'tap', disabled }: PressOpts) {
  const pressed = useSharedValue(0);
  const latest = useRef({ onPress, sound, hap, disabled });
  latest.current = { onPress, sound, hap, disabled };
  const fire = () => {
    const l = latest.current;
    if (l.disabled) return;
    unlock();
    if (l.sound) play(l.sound);
    if (l.hap) haptic(l.hap);
    l.onPress?.();
  };
  useEffect(() => {
    if (!filmId) return;
    return registerTarget(filmId, {
      press: () => {
        pressed.value = withSequence(withTiming(1, { duration: 80 }), withDelay(70, withSpring(0, { damping: 17, stiffness: 340, mass: 1 })));
        setTimeout(fire, 110);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmId]);
  const handlers = {
    onPressIn: () => {
      pressed.value = withTiming(1, { duration: 60 });
    },
    onPressOut: () => {
      pressed.value = withSpring(0, { damping: 17, stiffness: 340, mass: 1 });
    },
    onPress: fire,
  };
  return { pressed, handlers };
}

/** Anything tappable: squishes a little, clicks, buzzes. */
export function Press({
  children,
  style,
  scaleTo = 0.94,
  hitSlop,
  ...opts
}: PressOpts & { children?: React.ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number; hitSlop?: number }) {
  const { pressed, handlers } = usePress(opts);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }] }));
  return (
    <Pressable {...handlers} disabled={opts.disabled} testID={opts.filmId} hitSlop={hitSlop} style={style}>
      <Animated.View style={[{ flexGrow: 1 }, a]}>{children}</Animated.View>
    </Pressable>
  );
}

/** The chunky button. It sits on a slab of ink and sinks into it. */
export function Btn({
  label,
  sub,
  icon,
  color = C.yellow,
  textColor = C.ink,
  size = 'md',
  depth,
  style,
  wide,
  fs: fsProp,
  children,
  ...opts
}: PressOpts & {
  fs?: number;
  label?: string;
  sub?: string;
  icon?: IconName;
  color?: string;
  textColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  depth?: number;
  style?: StyleProp<ViewStyle>;
  wide?: boolean;
  children?: React.ReactNode;
}) {
  const { pressed, handlers } = usePress({ ...opts, hap: opts.hap === undefined ? (size === 'xl' ? 'thud' : 'tap') : opts.hap });
  const dp = depth ?? (size === 'sm' ? 3 : size === 'xl' ? 7 : 5);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * dp }] }));
  const pad = size === 'sm' ? { paddingVertical: 7, paddingHorizontal: 12 } : size === 'lg' ? { paddingVertical: 15, paddingHorizontal: 20 } : size === 'xl' ? { paddingVertical: 19, paddingHorizontal: 22 } : { paddingVertical: 11, paddingHorizontal: 16 };
  const winW = Math.min(useWindowDimensions().width, 500);
  const base = size === 'sm' ? 13 : size === 'lg' ? 19 : size === 'xl' ? 25 : 16;
  // big full-width buttons must stay on one line on a small phone
  const fit = wide && label && (size === 'xl' || size === 'lg') ? (winW - 32 - 50 - (icon ? 44 : 0)) / (label.length * 0.74) : base;
  const fs = fsProp ?? Math.max(13, Math.min(base, fit));
  const radius = size === 'sm' ? 12 : size === 'xl' ? 22 : 16;
  return (
    <Pressable {...handlers} disabled={opts.disabled} testID={opts.filmId} style={[wide && { alignSelf: 'stretch' }, { paddingBottom: dp, opacity: opts.disabled ? 0.45 : 1 }, style]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: dp, bottom: 0, backgroundColor: C.ink, borderRadius: radius }} />
      <Animated.View
        style={[
          { backgroundColor: color, borderRadius: radius, borderWidth: OUTLINE, borderColor: C.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
          pad,
          a,
        ]}>
        {icon ? <Icon name={icon} size={fs + 6} color={textColor} /> : null}
        {children ?? (
          <View style={{ alignItems: 'center', flexShrink: 1 }}>
            <Text allowFontScaling={false} style={{ fontFamily: size === 'sm' ? F.black : F.display, fontSize: fs, color: textColor, letterSpacing: 0.4, textAlign: 'center' }}>{label}</Text>
            {sub ? <Text allowFontScaling={false} style={{ fontFamily: F.bold, fontSize: 12, color: textColor, opacity: 0.75, marginTop: 1, textAlign: 'center' }}>{sub}</Text> : null}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

/** Round icon button for headers. */
export function IconBtn({ icon, color = C.card, iconColor = C.ink, size = 42, ...opts }: PressOpts & { icon: IconName; color?: string; iconColor?: string; size?: number }) {
  const { pressed, handlers } = usePress(opts);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * 3 }] }));
  return (
    <Pressable {...handlers} testID={opts.filmId} hitSlop={8} style={{ width: size, height: size + 3 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 3, height: size, backgroundColor: C.ink, borderRadius: size / 2 }} />
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderWidth: OUTLINE, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }, a]}>
        <Icon name={icon} size={size * 0.5} color={iconColor} />
      </Animated.View>
    </Pressable>
  );
}

// ---------- surfaces ----------
export function Card({ children, style, color = C.card, shadow = 4, radius = R.lg }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; color?: string; shadow?: number; radius?: number }) {
  return (
    <View style={[{ backgroundColor: color, borderRadius: radius, borderWidth: OUTLINE, borderColor: C.ink, boxShadow: `0px ${shadow}px 0px ${C.ink}`, marginBottom: shadow }, style]}>{children}</View>
  );
}

export function Pill({ text, color = C.ink, textColor = C.white, icon, style }: { text: string; color?: string; textColor?: string; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: color, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }, style]}>
      {icon ? <Icon name={icon} size={12} color={textColor} /> : null}
      <Text allowFontScaling={false} style={{ fontFamily: F.black, fontSize: 10.5, letterSpacing: 1, color: textColor, textTransform: 'uppercase' }}>{text}</Text>
    </View>
  );
}

/** An inked rubber stamp. */
export function Stamp({ text, color = C.red, size = 22, rotate = -8, style, sub }: { text: string; color?: string; size?: number; rotate?: number; style?: StyleProp<ViewStyle>; sub?: string }) {
  return (
    <View style={[{ transform: [{ rotate: `${rotate}deg` }], borderWidth: Math.max(2.5, size * 0.13), borderColor: color, borderRadius: size * 0.32, paddingHorizontal: size * 0.5, paddingVertical: size * 0.14, alignSelf: 'flex-start', alignItems: 'center' }, style]}>
      <Text allowFontScaling={false} style={{ fontFamily: F.display, fontSize: size, color, letterSpacing: size * 0.06, lineHeight: size * 1.22 }}>{text}</Text>
      {sub ? <Text allowFontScaling={false} style={{ fontFamily: F.type, fontSize: Math.max(9, size * 0.3), color, marginTop: -2, marginBottom: 2 }}>{sub}</Text> : null}
    </View>
  );
}

// ---------- screen scaffolding ----------
export function Screen({ children, bg = C.paper, style, edges = ['top', 'bottom'] }: { children?: React.ReactNode; bg?: string; style?: StyleProp<ViewStyle>; edges?: ('top' | 'bottom')[] }) {
  const ins = useSafeAreaInsets();
  // the native stack slides screens in; a browser just swaps them, so there each screen settles in by itself
  // (a short rise from nearly-there, never from blank)
  const rise = useSharedValue(Platform.OS === 'web' ? 0 : 1);
  useEffect(() => {
    if (Platform.OS === 'web') rise.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) });
  }, [rise]);
  const riseStyle = useAnimatedStyle(() => ({ opacity: 0.55 + rise.value * 0.45, transform: [{ translateY: (1 - rise.value) * 14 }] }));
  return (
    <View style={[{ flex: 1, backgroundColor: bg, paddingTop: edges.includes('top') ? Math.max(ins.top, 10) : 0, paddingBottom: edges.includes('bottom') ? Math.max(ins.bottom, 10) : 0 }, style]}>
      {Platform.OS === 'web' ? <Animated.View style={[{ flex: 1 }, riseStyle]}>{children}</Animated.View> : children}
    </View>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function Header({ title, kicker, right, onBack, dark, backIcon = 'back' }: { title?: string; kicker?: string; right?: React.ReactNode; onBack?: () => void; dark?: boolean; backIcon?: IconName }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 12, minHeight: 52 }}>
      <IconBtn icon={backIcon} onPress={onBack ?? goBack} sound="unpop" filmId="hdr-back" />
      <View style={{ flex: 1 }}>
        {kicker ? <T v="label" color={dark ? C.yellow : C.muted} numberOfLines={1}>{kicker}</T> : null}
        {title ? (
          <T v="title" size={title.length > 15 ? 17.5 : 20} color={dark ? C.white : C.ink} numberOfLines={1}>
            {title}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// ---------- little animated bits ----------
function Dot({ i, color }: { i: number; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(i * 140, withRepeat(withSequence(withTiming(1, { duration: 280 }), withTiming(0, { duration: 280 }), withTiming(0, { duration: 300 })), -1));
  }, [i, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -v.value * 4 }], opacity: 0.45 + v.value * 0.55 }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, a]} />;
}
export function TypingDots({ color = C.ink }: { color?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', height: 14 }}>
      <Dot i={0} color={color} />
      <Dot i={1} color={color} />
      <Dot i={2} color={color} />
    </View>
  );
}

const CONFETTI_COLORS = [C.yellow, C.red, C.green, C.violet, C.pink, C.blue, C.white];
function Bit({ i, w, h, colors, burst }: { i: number; w: number; h: number; colors: string[]; burst: boolean }) {
  const p = useSharedValue(0);
  const r1 = ((i * 9301 + 49297) % 233280) / 233280;
  const r2 = ((i * 4621 + 1237) % 99991) / 99991;
  const r3 = ((i * 7919 + 733) % 65537) / 65537;
  useEffect(() => {
    p.value = withDelay(r3 * (burst ? 120 : 500), withTiming(1, { duration: 1700 + r2 * 1500, easing: burst ? Easing.out(Easing.quad) : Easing.linear }));
  }, [p, r2, r3, burst]);
  const size = 7 + r2 * 9;
  const a = useAnimatedStyle(() => {
    const t = p.value;
    let x: number;
    let y: number;
    if (burst) {
      const ang = r1 * Math.PI * 2;
      const dist = (0.25 + r2 * 0.75) * w * 0.75;
      x = w / 2 + Math.cos(ang) * dist * t;
      y = h * 0.42 + Math.sin(ang) * dist * t * 0.8 + t * t * h * 0.5;
    } else {
      x = r1 * w + Math.sin(t * 6 + r2 * 6) * 26;
      y = -30 + t * (h + 60);
    }
    return { transform: [{ translateX: x }, { translateY: y }, { rotate: `${t * (r3 > 0.5 ? 900 : -900)}deg` }], opacity: t > 0.85 ? (1 - t) / 0.15 : 1 };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size * (r3 > 0.5 ? 0.45 : 1), borderRadius: r1 > 0.7 ? size : 2, backgroundColor: colors[i % colors.length] }, a]} />;
}
export function Confetti({ width, height, count = 44, colors = CONFETTI_COLORS, burst = false }: { width: number; height: number; count?: number; colors?: string[]; burst?: boolean }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {Array.from({ length: count }, (_, i) => (
        <Bit key={i} i={i} w={width} h={height} colors={colors} burst={burst} />
      ))}
    </View>
  );
}

/** Makes its child wobble gently forever (idle life). */
export function Bob({ children, amount = 4, period = 2200, style }: { children?: React.ReactNode; amount?: number; period?: number; style?: StyleProp<ViewStyle> }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: period, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [v, period]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (v.value - 0.5) * amount * 2 }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** Scales in with a thump when `show` flips to true. */
export function useThump(show: boolean, from = 2.6): { style: any; v: SharedValue<number> } {
  const v = useSharedValue(show ? 1 : 0);
  useEffect(() => {
    v.value = show ? withSpring(1, { damping: 9, stiffness: 240, mass: 0.7 }) : 0;
  }, [show, v]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 3), transform: [{ scale: from - (from - 1) * v.value }] }));
  return { style, v };
}
