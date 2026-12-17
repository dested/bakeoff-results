import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle as SCircle } from 'react-native-svg';
import { GavelIcon, JudgeCat, Seal } from './art';
import { useFilmTarget } from './film';
import { play, Sfx } from './sound';
import { C, F, SHADOW, SHADOW_SM } from './theme';
const ND = Platform.OS !== 'web';

const listeners: ((k: string) => void)[] = [];
export function onHaptic(fn: (k: string) => void) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
export function haptic(kind: 'light' | 'medium' | 'heavy' = 'light') {
  if (Platform.OS === 'web') {
    try {
      if ((navigator as any).userActivation?.hasBeenActive) (navigator as any).vibrate?.(kind === 'heavy' ? [24, 30, 24] : 9);
    } catch (e) { /* no vibration, there is still a flash */ }
    listeners.forEach((f) => f(kind));
  } else {
    const style = kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light;
    Haptics.impactAsync(style).catch(() => {});
  }
}

export function HapticFlash() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => onHaptic((k) => {
    Animated.sequence([
      Animated.timing(a, { toValue: k === 'heavy' ? 1 : 0.45, duration: 60, useNativeDriver: ND }),
      Animated.timing(a, { toValue: 0, duration: 240, useNativeDriver: ND }),
    ]).start();
  }), [a]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999, borderWidth: 8, borderColor: C.gold, opacity: a }} />;
}

export function Dots({ opacity = 0.12, gap = 36 }: { opacity?: number; gap?: number }) {
  const circles = [];
  for (let y = 8; y < 960; y += gap) for (let x = 8; x < 440; x += gap) circles.push(<SCircle key={x + ':' + y} cx={x} cy={y} r="1.2" fill="#F6ECD6" opacity={opacity} />);
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.5 }}><Svg width="100%" height="100%" viewBox="0 0 430 960" preserveAspectRatio="none">{circles}</Svg></View>;
}

type PressProps = {
  onPress?: () => void;
  children?: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  filmId?: string;
  sound?: Sfx | false;
  hapticKind?: 'light' | 'medium' | 'heavy' | false;
  disabled?: boolean;
  scale?: number;
  testID?: string;
};

export function Press({ onPress, children, style, filmId, sound = 'tap', hapticKind = 'light', disabled, scale = 0.965, testID }: PressProps) {
  const s = useRef(new Animated.Value(1)).current;
  const handler = () => {
    if (disabled || !onPress) return;
    if (sound) play(sound);
    if (hapticKind) haptic(hapticKind);
    onPress();
  };
  const ref = useFilmTarget(filmId, handler);
  const flat: any = StyleSheet.flatten(style) || {};
  const outer: any = { flexShrink: 0 };
  const inner: any = { ...flat };
  ['width', 'flex', 'alignSelf', 'marginBottom', 'marginTop', 'marginHorizontal', 'marginLeft', 'marginRight'].forEach((k) => {
    if (flat[k] !== undefined) { outer[k] = flat[k]; if (k === 'width') inner[k] = '100%'; else if (k === 'flex') inner[k] = 1; else if (k.startsWith('margin')) inner[k] = 0; }
  });
  return (
    <Pressable
      testID={testID}
      // @ts-ignore - ref is forwarded on both native and web
      ref={ref}
      onPress={handler}
      disabled={disabled}
      onPressIn={() => Animated.spring(s, { toValue: scale, useNativeDriver: ND, speed: 40, bounciness: 0 }).start()}
      onPressOut={() => Animated.spring(s, { toValue: 1, useNativeDriver: ND, speed: 28, bounciness: 8 }).start()}
      style={outer}
    >
      <Animated.View style={[{ transform: [{ scale: s }] }, inner]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Paper({ children, style, tint }: { children?: React.ReactNode; style?: ViewStyle; tint?: string }) {
  return <View style={[{ backgroundColor: tint || C.paper, borderWidth: 2.5, borderColor: C.ink, borderRadius: 16, ...SHADOW }, style]}>{children}</View>;
}

export function Pill({ children, color = C.gold, textColor = C.ink, style }: { children?: React.ReactNode; color?: string; textColor?: string; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: color, borderWidth: 2, borderColor: C.ink, borderRadius: 100, paddingHorizontal: 10, paddingVertical: 4, ...SHADOW_SM }, style]}><T mono size={10} color={textColor} style={{ letterSpacing: 0.6 }}>{children}</T></View>;
}

type TProps = {
  children?: React.ReactNode;
  display?: boolean;
  serif?: boolean;
  mono?: boolean;
  size?: number;
  color?: string;
  style?: any;
  center?: boolean;
  numberOfLines?: number;
};

export function T({ children, display, serif, mono, size = 16, color = C.ink, style, center, numberOfLines }: TProps) {
  return <Text numberOfLines={numberOfLines} style={[{ fontFamily: display ? F.display : serif ? F.serif : mono ? F.mono : F.body, fontSize: size, color, textAlign: center ? 'center' : undefined, includeFontPadding: false }, style]}>{children}</Text>;
}

export function Rule({ color = C.ink, opacity = 0.25 }: { color?: string; opacity?: number }) {
  return <View style={{ height: 2, backgroundColor: color, opacity, marginVertical: 10 }} />;
}

export function Stamp({ text, color = C.red, rotate = -9, size = 21 }: { text: string; color?: string; rotate?: number; size?: number }) {
  return (
    <View style={{ transform: [{ rotate: rotate + 'deg' }], borderWidth: 4, borderColor: color, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 5, backgroundColor: '#00000010' }}>
      <View style={{ position: 'absolute', top: 2, left: 2, right: 2, bottom: 2, borderWidth: 1, borderColor: color, borderRadius: 3 }} />
      <T display size={size} color={color} style={{ letterSpacing: 1.3 }}>{text}</T>
    </View>
  );
}

export function Header({ title, kicker, right }: { title: string; kicker?: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 }}>
      <View style={{ flex: 1 }}>
        {kicker ? <T mono size={10} color={C.gold} style={{ letterSpacing: 1.6, marginBottom: 3 }}>{kicker}</T> : null}
        <T display size={42} color={C.paper} style={{ letterSpacing: 0.5 }}>{title}</T>
      </View>
      {right}
    </View>
  );
}

export function Screen({ children, scroll, contentStyle, header }: { children?: React.ReactNode; scroll?: boolean; contentStyle?: ViewStyle; header?: React.ReactNode }) {
  const body = <View style={[{ flex: 1, paddingHorizontal: 18 }, contentStyle]}>{header}{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: C.ink }}>
      <LinearGradient colors={[C.ink, '#101830', C.ink]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <Dots />
      {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{body}</ScrollView> : body}
    </View>
  );
}

export function TopBar({ onRules, caseNo }: { onRules: () => void; caseNo?: string }) {
  return (
    <View style={{ height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 2, borderBottomColor: C.ink3, marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <JudgeCat size={34} />
        <View>
          <T display size={22} color={C.paper} style={{ lineHeight: 20 }}>PETTY</T>
          <T mono size={7.5} color={C.muted} style={{ letterSpacing: 0.8 }}>COURT OF SMALL GRIEVANCES</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {caseNo ? <T mono size={9} color={C.gold}>{caseNo}</T> : null}
        <Press filmId="rules" onPress={onRules} style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C.paper3, backgroundColor: C.ink2, alignItems: 'center', justifyContent: 'center' }}>
          <T mono size={13} color={C.paper}>?</T>
        </Press>
      </View>
    </View>
  );
}

export function SectionTitle({ children, right }: { children?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 10, height: 10, backgroundColor: C.gold, transform: [{ rotate: '45deg' }] }} />
        <T mono size={11} color={C.paper} style={{ letterSpacing: 1.3 }}>{children}</T>
      </View>
      {right}
    </View>
  );
}

export function VoteBar({ guilty, total, height = 12 }: { guilty: number; total: number; height?: number }) {
  return (
    <View style={{ flex: 1, height, flexDirection: 'row', backgroundColor: C.ink3, borderWidth: 1.5, borderColor: C.ink, borderRadius: 100, overflow: 'hidden' }}>
      <View style={{ width: `${total ? (guilty / total) * 100 : 0}%`, backgroundColor: C.red }} />
      <View style={{ flex: 1, backgroundColor: C.mint }} />
    </View>
  );
}

export function BigButton({ label, onPress, filmId, color = C.red, disabled }: { label: string; onPress: () => void; filmId?: string; color?: string; disabled?: boolean }) {
  return (
    <Press filmId={filmId} onPress={onPress} disabled={disabled} sound="pop" hapticKind="medium" style={{ opacity: disabled ? 0.5 : 1 }}>
      <View style={{ backgroundColor: color, borderWidth: 3, borderColor: C.ink, borderRadius: 16, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', shadowColor: '#080C18', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 }}>
        <T display size={21} color={color === C.gold || color === C.mint ? C.ink : C.white} style={{ letterSpacing: 0.8 }}>{label}</T>
      </View>
    </Press>
  );
}

export function FaceBadge({ id, size = 38 }: { id: string; size?: number }) {
  const { Face } = require('./art');
  const { byId } = require('./data');
  return <Face spec={byId(id).face} size={size} ring border={C.ink} />;
}

export function CourtTabBar({ state, navigation }: any) {
  const { router } = require('expo-router');
  const routes = state.routes;
  const index = state.index;
  const active = routes[index]?.name;
  const items = [
    { key: 'index', label: 'DOCKET', route: '/', icon: '▤' },
    { key: 'sheet', label: 'SHEET', route: '/sheet', icon: '≡' },
    { key: 'file', label: 'FILE', route: '/file', icon: '+' },
    { key: 'ledger', label: 'LEDGER', route: '/ledger', icon: '▥' },
  ];
  return (
    <View style={{ backgroundColor: C.ink2, borderTopWidth: 2.5, borderTopColor: C.ink3, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
      {items.map((it) => {
        const on = active === it.key;
        if (it.key === 'file') {
          return (
            <Press key={it.key} filmId="tab-file" onPress={() => router.push('/file')} sound="pop" hapticKind="medium" style={{ alignItems: 'center', width: 82, marginTop: -22 }}>
              <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: C.red, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', ...SHADOW_RED_RED }}>
                <GavelIcon size={30} color={C.white} />
              </View>
              <T mono size={9} color={C.paper} style={{ letterSpacing: 1.2, marginTop: 5 }}>FILE</T>
            </Press>
          );
        }
        return (
          <Press key={it.key} filmId={'tab-' + it.key} onPress={() => router.push(it.route as any)} style={{ alignItems: 'center', width: 74, paddingVertical: 5 }}>
            <T mono size={20} color={on ? C.gold : C.muted}>{it.icon}</T>
            <T mono size={9} color={on ? C.gold : C.muted} style={{ letterSpacing: 1, marginTop: 3 }}>{it.label}</T>
            {on ? <View style={{ width: 20, height: 3, backgroundColor: C.gold, marginTop: 4, borderRadius: 2 }} /> : <View style={{ height: 7 }} />}
          </Press>
        );
      })}
    </View>
  );
}

const SHADOW_RED_RED = { shadowColor: '#5C1018', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 1, shadowRadius: 0, elevation: 6 };

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 16, padding: 14 },
});
