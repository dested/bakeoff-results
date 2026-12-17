import React, { PropsWithChildren, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter } from 'expo-router';
import { C, F, shadow } from '../theme';
import { Icon, IconName } from './Icon';
import { haptic, playSound, tapFeedback } from '../lib/audio';
import { useCourt } from '../state/CourtState';

export function Rise({ children, delay = 0, style }: PropsWithChildren<{ delay?: number; style?: ViewStyle }>) {
  const y = useRef(new Animated.Value(18)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([Animated.timing(y, { toValue: 0, delay, duration: 430, useNativeDriver: true }), Animated.timing(opacity, { toValue: 1, delay, duration: 360, useNativeDriver: true })]).start();
  }, [delay, opacity, y]);
  return <Animated.View style={[style, { opacity, transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}

export function Button({ label, onPress, variant = 'primary', icon, iconFirst = false, disabled = false, style, textStyle, testID, small = false }: {
  label: string; onPress: () => void; variant?: 'primary' | 'ink' | 'lime' | 'outline' | 'ghost' | 'paper'; icon?: IconName; iconFirst?: boolean;
  disabled?: boolean; style?: ViewStyle; textStyle?: TextStyle; testID?: string; small?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const backgroundColor = variant === 'primary' ? C.coral : variant === 'ink' ? C.ink : variant === 'lime' ? C.lime : variant === 'paper' ? C.paper2 : 'transparent';
  const color = variant === 'ink' ? C.paper2 : C.ink;
  const bordered = !['primary', 'ink', 'ghost'].includes(variant);
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={() => { if (disabled) return; tapFeedback(); onPress(); }}
    onPressIn={() => { if (!disabled) Animated.spring(scale, { toValue: 0.97, speed: 50, bounciness: 0, useNativeDriver: true }).start(); }}
    onPressOut={() => Animated.spring(scale, { toValue: 1, speed: 30, bounciness: 5, useNativeDriver: true }).start()}
    style={{ opacity: disabled ? 0.4 : 1 }}>
    <Animated.View style={[styles.button, small && styles.buttonSmall, { backgroundColor, transform: [{ scale }] }, bordered && styles.buttonBorder, variant !== 'ghost' && shadow, style]}>
      {icon && iconFirst && <Icon name={icon} size={small ? 17 : 20} color={color}/>} 
      <Text numberOfLines={2} style={[styles.buttonText, small && styles.buttonTextSmall, { color }, textStyle]}>{label}</Text>
      {icon && !iconFirst && <Icon name={icon} size={small ? 17 : 20} color={color}/>} 
    </Animated.View>
  </Pressable>;
}

export function IconButton({ name, onPress, label, dark = false, testID }: { name: IconName; onPress: () => void; label: string; dark?: boolean; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { tapFeedback(); onPress(); }} style={({ pressed }) => [styles.iconButton, dark && { backgroundColor: C.ink2, borderColor: C.paper }, pressed && { transform: [{ scale: 0.92 }] }]}>
    <Icon name={name} size={19} color={dark ? C.paper : C.ink}/>
  </Pressable>;
}

export function Card({ children, style, color = C.paper2 }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; color?: string }>) {
  return <View style={[styles.card, { backgroundColor: color }, style]}>{children}</View>;
}

export function Eyebrow({ children, color = C.coralDark, style }: PropsWithChildren<{ color?: string; style?: TextStyle }>) {
  return <Text style={[styles.eyebrow, { color }, style]}>{children}</Text>;
}

export function Title({ children, style, size = 34 }: PropsWithChildren<{ style?: TextStyle; size?: number }>) {
  return <Text style={[styles.title, { fontSize: size }, style]}>{children}</Text>;
}

export function TopBar({ back, title, dark = false }: { back?: boolean; title?: string; dark?: boolean }) {
  const router = useRouter();
  const { soundOn, setSoundOn } = useCourt();
  return <View style={styles.topBar}>
    {back ? <IconButton name="back" label="Go back" dark={dark} onPress={() => router.canGoBack() ? router.back() : router.replace('/')}/> : <View style={[styles.brandMark, dark && { backgroundColor: C.paper }]}><Icon name="scales" size={21} color={C.ink}/></View>}
    <View style={{ flex: 1 }}>
      <Text style={[styles.brand, dark && { color: C.paper }]}>{title || 'PETTY COURT'}</Text>
      {!title && <Text style={[styles.brandSub, dark && { color: C.line }]}>SMALL CRIMES. BIG JUSTICE.</Text>}
    </View>
    <IconButton testID="sound-toggle" name={soundOn ? 'sound' : 'mute'} label={soundOn ? 'Mute sounds' : 'Turn sounds on'} dark={dark} onPress={() => setSoundOn(!soundOn)}/>
    {!back && <IconButton name="shield" label="The kind court rules" dark={dark} onPress={() => router.push('/rules')}/>} 
  </View>;
}

export function CourtScreen({ children, scroll = true, dark = false, nav = false, contentStyle }: PropsWithChildren<{ scroll?: boolean; dark?: boolean; nav?: boolean; contentStyle?: ViewStyle }>) {
  const insets = useSafeAreaInsets();
  const body = <View style={[styles.content, contentStyle]}>{children}</View>;
  return <View style={[styles.screen, { backgroundColor: dark ? C.ink : C.paper, paddingTop: insets.top, paddingBottom: nav ? 0 : insets.bottom }]}>
    <View pointerEvents="none" style={[styles.courtLines, { top: insets.top + 76 }]}/>
    {scroll ? <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingBottom: nav ? 18 : 28 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{body}</ScrollView> : body}
    {nav && <BottomNav/>}
  </View>;
}

export function BottomNav() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { cases } = useCourt();
  const activeService = cases.filter(c => c.defendantId === 'you' && c.verdict === 'guilty' && c.status !== 'served' && c.status !== 'closed').length;
  const items: { path: '/' | '/records' | '/sentences'; label: string; icon: IconName }[] = [
    { path: '/', label: 'Docket', icon: 'home' }, { path: '/records', label: 'Your record', icon: 'record' }, { path: '/sentences', label: 'Sentences', icon: 'gavel' },
  ];
  return <View style={[styles.bottomNav, { height: 77 + insets.bottom, paddingBottom: Platform.OS === 'ios' ? Math.max(12, insets.bottom) : 5 }]}>
    {items.map(item => {
      const active = path === item.path;
      return <Pressable key={item.path} testID={`nav-${item.label.toLowerCase().replace(' ', '-')}`} accessibilityRole="tab" accessibilityLabel={item.label} onPress={() => { tapFeedback(); if (!active) router.push(item.path); }} style={styles.navItem}>
        <View style={[styles.navIcon, active && styles.navIconActive]}>
          <Icon name={item.icon} size={21} color={active ? C.paper : C.ink}/>
          {item.path === '/sentences' && activeService > 0 && <View style={styles.navBadge}><Text style={styles.navBadgeText}>{activeService}</Text></View>}
        </View>
        <Text style={[styles.navText, active && { color: C.paper }]}>{item.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function Chip({ label, selected, onPress, icon, testID, style }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName; testID?: string; style?: ViewStyle }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { tapFeedback(); onPress(); }} style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && { transform: [{ scale: 0.97 }] }, style]}>
    {icon && <Icon name={icon} size={17} color={selected ? C.paper : C.ink}/>}<Text style={[styles.chipText, selected && { color: C.paper }]}>{label}</Text>
  </Pressable>;
}

export function Divider({ label }: { label?: string }) {
  return <View style={styles.dividerRow}><View style={styles.divider}/>{label && <Text style={styles.dividerText}>{label}</Text>}<View style={styles.divider}/></View>;
}

export function Toast({ text, visible }: { text: string; visible: boolean }) {
  const translate = useRef(new Animated.Value(-100)).current;
  const insets = useSafeAreaInsets();
  useEffect(() => { Animated.spring(translate, { toValue: visible ? insets.top + 12 : -120, useNativeDriver: true, speed: 14, bounciness: 5 }).start(); }, [insets.top, translate, visible]);
  return <Animated.View pointerEvents="none" style={[styles.toast, { transform: [{ translateY: translate }] }]}><View style={styles.toastDot}/><Text style={styles.toastText}>{text}</Text></Animated.View>;
}

export function Stamp({ children, color = C.coral, style }: PropsWithChildren<{ color?: string; style?: ViewStyle }>) {
  return <View style={[styles.stamp, { borderColor: color }, style]}><Text style={[styles.stampText, { color }]}>{children}</Text></View>;
}

export function Confetti({ active = true }: { active?: boolean }) {
  const pieces = useRef(Array.from({ length: 22 }, (_, i) => ({ x: (i * 47) % 100, color: [C.coral, C.lime, C.lilac, C.gold][i % 4], rotate: i * 31 }))).current;
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (active) { progress.setValue(0); Animated.timing(progress, { toValue: 1, duration: 2200, useNativeDriver: true }).start(); } }, [active, progress]);
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{pieces.map((p, i) => <Animated.View key={i} style={{ position: 'absolute', left: `${p.x}%`, top: -12, width: i % 2 ? 7 : 11, height: i % 3 ? 15 : 7, backgroundColor: p.color, opacity: progress.interpolate({ inputRange: [0, .8, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-30 - (i % 4) * 35, 700] }) }, { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: [`${p.rotate}deg`, `${p.rotate + 480}deg`] }) }] }}/>)}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', overflow: 'hidden' },
  content: { paddingHorizontal: 20, paddingTop: 10, width: '100%' },
  courtLines: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: C.ink, opacity: .06 },
  topBar: { height: 62, flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 15 },
  brandMark: { width: 39, height: 39, borderRadius: 12, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.ink, transform: [{ rotate: '-4deg' }] },
  brand: { fontFamily: F.black, fontSize: 16, letterSpacing: 1.2, color: C.ink },
  brandSub: { fontFamily: F.bold, fontSize: 7.5, letterSpacing: 1.25, color: C.muted, marginTop: 2 },
  iconButton: { width: 39, height: 39, borderRadius: 13, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper2 },
  button: { minHeight: 55, borderRadius: 16, paddingHorizontal: 19, paddingVertical: 13, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { minHeight: 40, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 8 },
  buttonBorder: { borderWidth: 1.7, borderColor: C.ink },
  buttonText: { fontFamily: F.bold, fontSize: 15, letterSpacing: .1, textAlign: 'center', flexShrink: 1 },
  buttonTextSmall: { fontSize: 12.5 },
  card: { borderRadius: 22, borderWidth: 1.5, borderColor: C.ink, padding: 18 },
  eyebrow: { fontFamily: F.black, fontSize: 10, letterSpacing: 1.6, textTransform: 'uppercase' },
  title: { fontFamily: F.display, color: C.ink, lineHeight: 39, letterSpacing: -.7 },
  chip: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', minHeight: 39, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 13, borderWidth: 1.4, borderColor: C.ink, backgroundColor: C.paper2 },
  chipSelected: { backgroundColor: C.ink },
  chipText: { fontFamily: F.semibold, fontSize: 12, color: C.ink },
  bottomNav: { height: 77, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingBottom: Platform.OS === 'ios' ? 12 : 5, borderTopWidth: 1, borderTopColor: C.ink2 },
  navItem: { alignItems: 'center', justifyContent: 'center', gap: 3, minWidth: 86 },
  navIcon: { width: 43, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  navIconActive: { backgroundColor: C.coral },
  navText: { fontFamily: F.semibold, fontSize: 10, color: C.line },
  navBadge: { position: 'absolute', right: -5, top: -6, backgroundColor: C.lime, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.ink },
  navBadgeText: { fontFamily: F.black, fontSize: 9, color: C.ink },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 18 },
  divider: { height: 1, flex: 1, backgroundColor: C.line },
  dividerText: { fontFamily: F.bold, color: C.muted, fontSize: 9, letterSpacing: 1.2, textTransform: 'uppercase' },
  toast: { position: 'absolute', zIndex: 100, top: 0, left: 20, right: 20, backgroundColor: C.ink, borderColor: C.lime, borderWidth: 1.5, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow },
  toastDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.lime },
  toastText: { color: C.paper, fontFamily: F.semibold, fontSize: 12, lineHeight: 17, flex: 1 },
  stamp: { borderWidth: 4, borderRadius: 9, paddingVertical: 6, paddingHorizontal: 13, alignSelf: 'flex-start', transform: [{ rotate: '-7deg' }] },
  stampText: { fontFamily: F.black, fontSize: 25, letterSpacing: 2 },
});
