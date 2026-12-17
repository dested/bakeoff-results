import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedback } from '../lib/feedback';
import { fonts, useNarrow, useTheme, type Palette } from '../theme';
import { Icon, type IconName } from './Icon';

export { Icon, Mark } from './Icon';
export type { IconName } from './Icon';

/** Joins bits of text for a screen reader without doubled full stops ("tonight.." or "car?."). */
export function joinSentences(...parts: (string | undefined | null | false)[]) {
  return parts
    .filter(Boolean)
    .map((p) => String(p).trim())
    .filter(Boolean)
    .map((p, i, all) => (i < all.length - 1 && !/[.!?…:]$/.test(p) ? p + '.' : p))
    .join(' ');
}

/** Text only a screen reader hears. */
export function SrOnly({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }} {...({ 'aria-hidden': false } as any)}>
      {children}
    </Text>
  );
}

type Variant = 'display' | 'title' | 'h2' | 'h3' | 'body' | 'bodyBold' | 'small' | 'smallBold' | 'label' | 'big' | 'huge';

const VS: Record<Variant, { f: string; s: number; lh: number; ls?: number; up?: boolean }> = {
  huge: { f: fonts.display, s: 44, lh: 50 },
  display: { f: fonts.display, s: 34, lh: 40 },
  title: { f: fonts.display, s: 28, lh: 34 },
  h2: { f: fonts.display, s: 23, lh: 29 },
  h3: { f: fonts.bodyBold, s: 20, lh: 26 },
  big: { f: fonts.bodyBold, s: 21, lh: 27 },
  body: { f: fonts.body, s: 19, lh: 27 },
  bodyBold: { f: fonts.bodyBold, s: 19, lh: 27 },
  small: { f: fonts.body, s: 16.5, lh: 23 },
  smallBold: { f: fonts.bodyBold, s: 16.5, lh: 23 },
  label: { f: fonts.bodyBold, s: 14.5, lh: 20, ls: 0.8, up: true },
};

export function T({
  v = 'body',
  color,
  style,
  center,
  heading,
  children,
  ...rest
}: {
  v?: Variant;
  color?: string;
  style?: StyleProp<TextStyle>;
  center?: boolean;
  heading?: 1 | 2 | 3;
  children?: React.ReactNode;
  numberOfLines?: number;
  testID?: string;
  nativeID?: string;
  selectable?: boolean;
  'aria-live'?: 'polite' | 'assertive' | 'off';
  'aria-hidden'?: boolean;
  maxFontSizeMultiplier?: number;
}) {
  const { c, scale: raw } = useTheme();
  const s = VS[v];
  const big = v === 'huge' || v === 'display' || v === 'title';
  const scale = big ? Math.min(raw, 1.4) : v === 'h2' ? Math.min(raw, 1.6) : raw;
  const a11y: any = heading ? { role: 'heading', 'aria-level': heading } : {};
  // On a phone the system text size multiplies on top; big type grows less (as iOS does).
  const maxMult = rest.maxFontSizeMultiplier ?? (big ? 1.5 : v === 'h2' || v === 'h3' ? 2 : 2.6);
  return (
    <Text
      {...a11y}
      {...rest}
      maxFontSizeMultiplier={maxMult}
      style={[
        {
          fontFamily: s.f,
          fontSize: Math.round(s.s * scale),
          lineHeight: Math.round(s.lh * scale),
          color: color ?? c.ink,
          letterSpacing: s.ls,
          textTransform: s.up ? 'uppercase' : undefined,
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}>
      {children}
    </Text>
  );
}

export type BtnKind = 'primary' | 'secondary' | 'quiet' | 'pine' | 'attention' | 'danger' | 'good';

function kindColors(c: Palette, kind: BtnKind) {
  switch (kind) {
    case 'primary':
      return { bg: c.buoy, fg: c.buoyInk, border: c.buoy };
    case 'pine':
      return { bg: c.pine, fg: c.pineInk, border: c.pine };
    case 'attention':
      return { bg: c.amber, fg: c.amberInk, border: c.amber };
    case 'good':
      return { bg: c.good, fg: c.bg, border: c.good };
    case 'danger':
      return { bg: c.bad, fg: c.bg, border: c.bad };
    case 'quiet':
      return { bg: 'transparent', fg: c.ink, border: 'transparent' };
    default:
      return { bg: c.surface, fg: c.ink, border: c.line };
  }
}

export function Btn({
  label,
  sub,
  icon,
  iconRight,
  onPress,
  kind = 'secondary',
  size = 'lg',
  testID,
  hint,
  a11yLabel,
  disabled,
  style,
  align = 'center',
  feel = 'tap',
  busy,
}: {
  label: string;
  sub?: string;
  icon?: IconName;
  iconRight?: IconName;
  onPress?: () => void;
  kind?: BtnKind;
  size?: 'xl' | 'lg' | 'md' | 'sm';
  testID?: string;
  hint?: string;
  a11yLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  align?: 'center' | 'left';
  feel?: 'tap' | 'select' | 'none';
  busy?: boolean;
}) {
  const { c, scale } = useTheme();
  const { narrow } = useNarrow();
  const stack = narrow && !!icon && (size === 'xl' || size === 'lg');
  const k = kindColors(c, kind);
  const minH = size === 'xl' ? 88 : size === 'lg' ? 64 : size === 'md' ? 56 : 48;
  const iconSize = Math.round((size === 'xl' ? 32 : size === 'sm' ? 20 : 26) * Math.min(scale, 1.4));
  const press = useRef(new Animated.Value(0)).current;
  const lastPress = useRef({ t: 0, label: '' });
  const anim = (to: number) => Animated.timing(press, { toValue: to, duration: to ? 60 : 140, useNativeDriver: Platform.OS !== 'web' }).start();
  return (
    <Animated.View style={[{ transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.975] }) }] }, style]}>
      <Pressable
        testID={testID}
        role="button"
        aria-label={a11yLabel ?? (sub ? (/^[a-z]/.test(sub) ? `${label}, ${sub}` : joinSentences(label, sub)) : label)}
        aria-disabled={disabled || undefined}
        accessibilityHint={hint}
        disabled={disabled || busy}
        onPressIn={() => anim(1)}
        onPressOut={() => anim(0)}
        onPress={() => {
          // a double click on the same button opens one screen, not two
          // (a button reused by the next screen, with a new label, isn't held back)
          const now = Date.now();
          if (now - lastPress.current.t < 600 && lastPress.current.label === label) return;
          lastPress.current = { t: now, label };
          if (feel !== 'none') feedback(feel);
          onPress?.();
        }}
        style={({ pressed }) => [
          {
            minHeight: minH,
            backgroundColor: k.bg,
            borderColor: k.border,
            borderWidth: kind === 'secondary' ? 2 : 0,
            borderRadius: size === 'xl' ? 22 : 16,
            paddingHorizontal: size === 'sm' ? 14 : 20,
            paddingVertical: size === 'xl' ? 16 : 10,
            flexDirection: stack ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: align === 'left' ? 'flex-start' : 'center',
            gap: stack ? 6 : 14,
            opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
          },
          Platform.OS === 'web' ? ({ cursor: disabled ? 'default' : 'pointer', userSelect: 'none' } as any) : null,
        ]}>
        {icon ? <Icon name={icon} size={iconSize} color={k.fg} stroke={2.2} /> : null}
        <View style={{ flexShrink: 1, alignItems: align === 'left' ? 'flex-start' : 'center' }}>
          <T v={size === 'xl' ? 'title' : size === 'sm' ? 'smallBold' : 'big'} color={k.fg} center={align !== 'left'} style={size === 'xl' ? { fontFamily: fonts.displayBold } : undefined}>
            {busy ? 'One moment…' : label}
          </T>
          {sub ? (
            <T v="small" color={k.fg} center={align !== 'left'} style={{ opacity: 0.92 }}>
              {sub}
            </T>
          ) : null}
        </View>
        {iconRight ? <Icon name={iconRight} size={iconSize} color={k.fg} stroke={2.2} /> : null}
      </Pressable>
    </Animated.View>
  );
}

/** A big option to choose from, used in the claim steps. */
export function Choice({
  label,
  detail,
  icon,
  onPress,
  selected,
  testID,
  tone = 'plain',
  radio,
}: {
  label: string;
  detail?: string;
  icon?: IconName;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
  tone?: 'plain' | 'urgent' | 'good';
  radio?: boolean;
}) {
  const { c, scale } = useTheme();
  const { narrow } = useNarrow();
  const accent = tone === 'urgent' ? c.bad : tone === 'good' ? c.good : c.pine;
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={detail ? joinSentences(label, detail) : label}
      {...(radio ? { role: 'radio', 'aria-checked': !!selected } : { 'aria-selected': selected || undefined })}
      onPress={() => {
        feedback('select');
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: 72,
          borderRadius: 18,
          borderWidth: selected ? 3 : 2,
          borderColor: selected ? accent : c.line,
          backgroundColor: pressed ? c.surfaceAlt : c.surface,
          paddingVertical: 14,
          paddingHorizontal: narrow ? 12 : 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: narrow ? 8 : 14,
        },
        Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none' } as any) : null,
      ]}>
      {icon && !narrow ? (
        <View
          style={{
            width: 48 * Math.min(scale, 1.3),
            height: 48 * Math.min(scale, 1.3),
            borderRadius: 999,
            backgroundColor: tone === 'urgent' ? c.badSoft : tone === 'good' ? c.goodSoft : c.pineSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name={icon} size={26 * Math.min(scale, 1.3)} color={accent} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <T v="big">{label}</T>
        {detail ? (
          <T v="small" color={c.inkSoft}>
            {detail}
          </T>
        ) : null}
      </View>
      {selected ? <Icon name="check" size={26} color={accent} stroke={3} /> : narrow ? null : <Icon name="next" size={22} color={c.inkSoft} />}
    </Pressable>
  );
}

export function Card({ children, style, tone = 'plain', testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plain' | 'alt' | 'pine' | 'amber' | 'good' | 'bad'; testID?: string }) {
  const { c } = useTheme();
  const bg = { plain: c.surface, alt: c.surfaceAlt, pine: c.pine, amber: c.amberSoft, good: c.goodSoft, bad: c.badSoft }[tone];
  const border = { plain: c.line, alt: c.surfaceAlt, pine: c.pine, amber: c.amber, good: c.good, bad: c.bad }[tone];
  return (
    <View testID={testID} style={[{ backgroundColor: bg, borderRadius: 20, borderWidth: tone === 'amber' ? 2 : 1, borderColor: border, padding: 18, gap: 10 }, style]}>
      {children}
    </View>
  );
}

export function Pill({ label, tone = 'plain', icon, testID }: { label: string; tone?: 'plain' | 'good' | 'amber' | 'bad' | 'pine'; icon?: IconName; testID?: string }) {
  const { c } = useTheme();
  const bg = { plain: c.surfaceAlt, good: c.goodSoft, amber: c.amberSoft, bad: c.badSoft, pine: c.pineSoft }[tone];
  const fg = { plain: c.ink, good: c.good, amber: c.ink, bad: c.bad, pine: c.pine }[tone];
  return (
    <View testID={testID} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
      {icon ? <Icon name={icon} size={18} color={fg} stroke={2.4} /> : null}
      <T v="smallBold" color={fg}>
        {label}
      </T>
    </View>
  );
}

export function Avatar({ initials, tint, size = 48 }: { initials: string; tint: string; size?: number }) {
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFF8EC', fontFamily: fonts.bodyBold, fontSize: size * 0.38 }} maxFontSizeMultiplier={1.2}>
        {initials}
      </Text>
    </View>
  );
}

export function IconBtn({ icon, label, onPress, testID, color, size = 56 }: { icon: IconName; label: string; onPress: () => void; testID?: string; color?: string; size?: number }) {
  const { c } = useTheme();
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={label}
      onPress={() => {
        feedback('tap');
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => ({ minWidth: size, minHeight: size, alignItems: 'center', justifyContent: 'center', borderRadius: size / 2, backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}>
      <Icon name={icon} size={28} color={color ?? c.ink} />
    </Pressable>
  );
}

/** Screen shell: safe area, a top bar with Back/Close, scrolling body and an optional footer that stays in thumb reach. */
export function Screen({
  children,
  onBack,
  backLabel = 'Back',
  backIcon = 'back',
  right,
  footer,
  scroll = true,
  bg,
  testID,
  scrollRef,
  contentStyle,
  topBar = true,
}: {
  children: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  backIcon?: IconName;
  right?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  bg?: string;
  testID?: string;
  scrollRef?: React.Ref<any>;
  contentStyle?: StyleProp<ViewStyle>;
  topBar?: boolean;
}) {
  const { c } = useTheme();
  const { narrow } = useNarrow();
  const insets = useSafeAreaInsets();
  const pad = narrow ? 12 : 20;
  const rootRef = useRef<any>(null);
  // A new screen: move a screen reader to its first heading (web).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const t = setTimeout(() => {
      const root = rootRef.current as HTMLElement | null;
      const h = root?.querySelector?.('[role="heading"]') as HTMLElement | null;
      if (h && !root?.contains(document.activeElement)) {
        h.setAttribute('tabindex', '-1');
        h.style.outline = 'none';
        h.focus({ preventScroll: true });
      }
    }, 120);
    return () => clearTimeout(t);
  }, []);
  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1 }}
      contentContainerStyle={[{ padding: pad, paddingBottom: 32, gap: 16 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive">
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, padding: pad, gap: 16 }, contentStyle]}>{children}</View>
  );
  return (
    <View ref={rootRef} testID={testID} style={{ flex: 1, backgroundColor: bg ?? c.bg, paddingTop: insets.top }}>
      {topBar && (onBack || right) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 60 }}>
          {onBack ? (
            <Pressable
              testID="nav-back"
              role="button"
              aria-label={backLabel}
              onPress={() => {
                feedback('tap');
                onBack();
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingHorizontal: 12, borderRadius: 16, backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}>
              <Icon name={backIcon} size={26} color={c.ink} stroke={2.4} />
              <T v="bodyBold">{backLabel}</T>
            </Pressable>
          ) : (
            <View />
          )}
          {right ?? <View />}
        </View>
      ) : null}
      {body}
      {footer ? (
        <View style={{ paddingHorizontal: pad, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16), gap: 10, backgroundColor: bg ?? c.bg, borderTopWidth: 1, borderTopColor: c.line }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

export function Row({ children, style, gap = 12 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.line, marginVertical: 4 }} />;
}

export function VerdictBadge({ verdict, big }: { verdict: 'yes' | 'no' | 'depends'; big?: boolean }) {
  const { c } = useTheme();
  const map = {
    yes: { label: 'Covered', bg: c.goodSoft, fg: c.good, icon: 'check' as IconName },
    no: { label: 'Not covered', bg: c.badSoft, fg: c.bad, icon: 'x' as IconName },
    depends: { label: 'It depends', bg: c.amberSoft, fg: c.ink, icon: 'info' as IconName },
  }[verdict];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: map.bg, borderRadius: 999, paddingHorizontal: big ? 14 : 10, paddingVertical: big ? 7 : 4 }}>
      <Icon name={map.icon} size={big ? 22 : 18} color={map.fg} stroke={2.6} />
      <T v={big ? 'bodyBold' : 'smallBold'} color={map.fg}>
        {map.label}
      </T>
    </View>
  );
}

export const styles = StyleSheet.create({
  fill: { flex: 1 },
});
