/**
 * The handful of pieces every screen is made of.
 * Big, plain, and the same everywhere, so nobody has to learn a screen twice.
 */
import React, { useCallback, useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  findNodeHandle,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Icon, IconName } from './icons';
import { Colors, fonts, MAX_TOTAL_SCALE, radius, space, useColors, useTextScale } from '../theme';
import { tap } from '../lib/feedback';

/* ------------------------------------------------------------------ */
/* text                                                                */
/* ------------------------------------------------------------------ */

const VARIANTS = {
  display: { size: 34, line: 40, font: fonts.display },
  title: { size: 27, line: 33, font: fonts.display },
  heading: { size: 21.5, line: 28, font: fonts.display },
  lead: { size: 20, line: 28, font: fonts.body },
  body: { size: 18, line: 26, font: fonts.body },
  bold: { size: 18, line: 26, font: fonts.bold },
  small: { size: 15.5, line: 22, font: fonts.body },
  smallBold: { size: 15.5, line: 22, font: fonts.bold },
  button: { size: 19, line: 24, font: fonts.bold },
  figure: { size: 42, line: 48, font: fonts.bold },
} as const;

export type TextVariant = keyof typeof VARIANTS;

export interface TProps extends TextProps {
  v?: TextVariant;
  color?: string;
  soft?: boolean;
  center?: boolean;
  /** marks it as a heading for screen readers */
  heading?: boolean | 1 | 2 | 3;
}

export function T({ v = 'body', color, soft, center, heading, style, children, ...rest }: TProps) {
  const c = useColors();
  const { factor, app } = useTextScale();
  const spec = VARIANTS[v];
  const level = heading === true ? 2 : heading || undefined;
  const a11y: any = level
    ? Platform.OS === 'web'
      ? { role: 'heading', 'aria-level': level }
      : { accessibilityRole: 'header' }
    : {};
  return (
    <Text
      maxFontSizeMultiplier={MAX_TOTAL_SCALE / app}
      {...a11y}
      {...rest}
      style={[
        {
          fontFamily: spec.font,
          fontSize: Math.round(spec.size * factor * 10) / 10,
          lineHeight: Math.round(spec.line * factor),
          color: color ?? (soft ? c.textSoft : c.text),
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* pressing                                                            */
/* ------------------------------------------------------------------ */

export interface PressProps {
  onPress?: () => void;
  label: string;
  hint?: string;
  testID?: string;
  disabled?: boolean;
  busy?: boolean;
  selected?: boolean;
  role?: 'button' | 'link' | 'radio' | 'checkbox' | 'switch' | 'tab';
  /** for an accordion or anything that opens and closes */
  expanded?: boolean;
  checked?: boolean;
  style?: StyleProp<ViewStyle> | ((s: { pressed: boolean; focused: boolean; hovered: boolean }) => StyleProp<ViewStyle>);
  children?: React.ReactNode;
  quiet?: boolean;
  /** to move focus to it */
  pressRef?: React.RefObject<any>;
}

/** Base for everything tappable: role, label, focus ring, a tick you can feel. */
export function Press({ onPress, label, hint, testID, disabled, busy, selected, role = 'button', checked, expanded, style, children, quiet, pressRef }: PressProps) {
  const press = () => {
    if (!quiet) tap();
    onPress?.();
  };
  const toggles = role === 'radio' || role === 'checkbox' || role === 'switch';
  // react-native-web does not turn accessibilityState into aria-*; say it directly as well.
  const web: any =
    Platform.OS === 'web'
      ? {
          'aria-checked': toggles ? !!checked : undefined,
          'aria-selected': role === 'tab' ? !!selected : undefined,
          'aria-pressed': role === 'button' && selected !== undefined ? !!selected : undefined,
          'aria-expanded': expanded,
          'aria-disabled': disabled ? true : undefined,
          'aria-busy': busy ? true : undefined,
          // Enter works on everything; Space must too on things that are ticked or chosen.
          onKeyDown: (e: any) => {
            if ((e.key === ' ' || e.key === 'Spacebar') && role !== 'button' && !disabled && !busy) {
              e.preventDefault();
              press();
            }
          },
        }
      : {};
  return (
    <Pressable
      ref={pressRef}
      testID={testID}
      accessibilityRole={role as any}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, busy: !!busy, selected, checked, expanded }}
      {...web}
      disabled={disabled || busy}
      onPress={press}
      style={(st: any) => [
        typeof style === 'function' ? style({ pressed: !!st.pressed, focused: !!st.focused, hovered: !!st.hovered }) : style,
        st.pressed && { opacity: 0.82, transform: [{ scale: 0.985 }] },
        Platform.OS === 'web' && ({ cursor: 'pointer', userSelect: 'none', WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' } as any),
      ]}
    >
      {children}
    </Pressable>
  );
}

export type BtnKind = 'accent' | 'solid' | 'outline' | 'quiet' | 'ember';

export interface BtnProps {
  label: string;
  /** read by screen readers instead of label, when the label alone is not enough */
  a11yLabel?: string;
  sub?: string;
  onPress?: () => void;
  kind?: BtnKind;
  size?: 'big' | 'normal' | 'small';
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  hint?: string;
  align?: 'center' | 'left';
  /** to move focus to it */
  pressRef?: React.RefObject<any>;
}

export function btnColors(c: Colors, kind: BtnKind) {
  switch (kind) {
    case 'accent':
      return { bg: c.accent, fg: c.onAccent, border: c.accent };
    case 'solid':
      return { bg: c.primary, fg: c.onPrimary, border: c.primary };
    case 'ember':
      return { bg: c.ember, fg: c.onEmber, border: c.ember };
    case 'outline':
      return { bg: 'transparent', fg: c.text, border: c.lineStrong };
    default:
      return { bg: 'transparent', fg: c.text, border: 'transparent' };
  }
}

export function Btn({ label, a11yLabel, sub, onPress, kind = 'solid', size = 'normal', icon, iconRight, disabled, busy, testID, style, hint, align = 'center', pressRef }: BtnProps) {
  const c = useColors();
  const { factor } = useTextScale();
  const k = btnColors(c, kind);
  const minHeight = size === 'big' ? 68 : size === 'small' ? 48 : 58;
  const iconSize = Math.round((size === 'big' ? 28 : 24) * Math.min(factor, 1.3));
  return (
    <Press
      pressRef={pressRef}
      testID={testID}
      onPress={onPress}
      label={a11yLabel ?? (sub ? `${label}. ${sub}` : label)}
      hint={hint}
      disabled={disabled}
      busy={busy}
      style={[
        {
          minHeight,
          borderRadius: radius.l,
          backgroundColor: k.bg,
          borderWidth: 2,
          borderColor: k.border,
          paddingHorizontal: size === 'small' ? 16 : 20,
          paddingVertical: size === 'small' ? 8 : 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: align === 'center' ? 'center' : 'flex-start',
          gap: 12,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={k.fg} />
      ) : icon ? (
        <View style={{ flexShrink: 0 }}>
          <Icon name={icon} size={iconSize} color={k.fg} strokeWidth={2.2} />
        </View>
      ) : null}
      <View style={{ flexShrink: 1 }}>
        <T v="button" color={k.fg} center={align === 'center'} style={size === 'big' ? { fontSize: 21 * factor, lineHeight: 27 * factor } : undefined}>
          {label}
        </T>
        {sub ? (
          <T v="small" color={k.fg} center={align === 'center'} style={{ opacity: 0.85 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {iconRight ? (
        <View style={{ flexShrink: 0 }}>
          <Icon name={iconRight} size={iconSize} color={k.fg} strokeWidth={2.2} />
        </View>
      ) : null}
    </Press>
  );
}

/** A big row to choose something: picture, words, and where it goes. */
export function Tile({
  title,
  sub,
  icon,
  onPress,
  testID,
  selected,
  tone = 'plain',
  right,
  role,
  checked,
  a11yLabel,
}: {
  title: string;
  sub?: string;
  icon?: IconName;
  onPress?: () => void;
  testID?: string;
  selected?: boolean;
  tone?: 'plain' | 'ember' | 'accent' | 'good';
  right?: React.ReactNode | 'chevron' | 'none';
  role?: PressProps['role'];
  checked?: boolean;
  a11yLabel?: string;
}) {
  const c = useColors();
  const { factor, tight } = useTextScale();
  const bg = tone === 'ember' ? c.emberSoft : tone === 'accent' ? c.accent : tone === 'good' ? c.goodSoft : c.surface;
  const fg = tone === 'accent' ? c.onAccent : c.text;
  // Things you can press get a firm outline; things you only read get a faint one.
  const border = selected ? c.text : tone === 'ember' ? c.ember : tone === 'accent' ? c.accent : c.lineStrong;
  const bubble = Math.round(48 * Math.min(factor, 1.25));
  return (
    <Press
      testID={testID}
      onPress={onPress}
      role={role}
      checked={checked}
      selected={selected}
      label={a11yLabel ?? (sub ? `${title}. ${sub}` : title)}
      style={{
        minHeight: 76,
        borderRadius: radius.l,
        backgroundColor: bg,
        borderWidth: selected ? 3 : 1.5,
        borderColor: border,
        paddingVertical: 14,
        paddingHorizontal: selected ? 14.5 : 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
      }}
    >
      {icon && !tight ? (
        <View
          style={{
            width: bubble,
            height: bubble,
            flexShrink: 0,
            borderRadius: bubble / 2,
            backgroundColor: tone === 'accent' ? 'rgba(23,33,27,0.10)' : tone === 'ember' ? c.ember : c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size={Math.round(bubble * 0.58)} color={tone === 'ember' ? c.onEmber : fg} strokeWidth={2} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <T v="bold" color={fg} style={{ fontSize: 19.5 * factor, lineHeight: 26 * factor }}>
          {title}
        </T>
        {sub ? (
          <T v="small" color={tone === 'accent' ? c.onAccent : c.textSoft}>
            {sub}
          </T>
        ) : null}
      </View>
      <View style={{ flexShrink: 0 }}>{right === 'none' ? null : right && right !== 'chevron' ? right : <Icon name="chevron-right" size={24} color={tone === 'accent' ? c.onAccent : c.textSoft} />}</View>
    </Press>
  );
}

/* ------------------------------------------------------------------ */
/* boxes                                                               */
/* ------------------------------------------------------------------ */

export function Card({ children, style, tone = 'plain', testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plain' | 'ember' | 'good' | 'warn' | 'raised' | 'pine'; testID?: string }) {
  const c = useColors();
  const bg = tone === 'ember' ? c.emberSoft : tone === 'good' ? c.goodSoft : tone === 'warn' ? c.warnSoft : tone === 'raised' ? c.raised : tone === 'pine' ? c.primarySoft : c.surface;
  const border = tone === 'ember' ? c.ember : tone === 'good' ? c.good : tone === 'warn' ? c.warn : c.line;
  return (
    <View testID={testID} style={[{ backgroundColor: bg, borderRadius: radius.l, borderWidth: tone === 'plain' || tone === 'raised' || tone === 'pine' ? 1.5 : 2, borderColor: border, padding: 18, gap: 10 }, style]}>
      {children}
    </View>
  );
}

export function Line() {
  const c = useColors();
  return <View style={{ height: 1.5, backgroundColor: c.line, alignSelf: 'stretch' }} />;
}

/** Two things side by side, or under each other when the text is large. */
export function Split({ children, gap = 12, style, always }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle>; always?: boolean }) {
  const { stacked } = useTextScale();
  const row = always || !stacked;
  return (
    <View style={[{ flexDirection: row ? 'row' : 'column', gap, alignItems: row ? 'center' : 'stretch' }, style]}>
      {React.Children.map(children, (ch) => (ch ? <View style={row ? { flex: 1 } : undefined}>{ch}</View> : null))}
    </View>
  );
}

/** A label and its value: side by side, or stacked when the text is large. */
export function Fact({ label, value, strong, testID }: { label: string; value: string; strong?: boolean; testID?: string }) {
  const { stacked } = useTextScale();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{ flexDirection: stacked ? 'column' : 'row', justifyContent: 'space-between', gap: stacked ? 0 : 16, paddingVertical: 6 }}
    >
      <T soft style={{ flexShrink: 1 }}>
        {label}
      </T>
      <T v={strong ? 'bold' : 'body'} style={{ flexShrink: 1, textAlign: stacked ? 'left' : 'right' }}>
        {value}
      </T>
    </View>
  );
}

export function Pill({ label, tone, icon }: { label: string; tone: 'good' | 'warn' | 'ember' | 'plain' | 'accent'; icon?: IconName }) {
  const c = useColors();
  const bg = tone === 'good' ? c.goodSoft : tone === 'warn' ? c.warnSoft : tone === 'ember' ? c.emberSoft : tone === 'accent' ? c.accent : c.primarySoft;
  const fg = tone === 'good' ? c.good : tone === 'warn' ? c.warn : tone === 'ember' ? c.emberText : tone === 'accent' ? c.onAccent : c.text;
  return (
    <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1.5, borderColor: fg }}>
      {icon ? (
        <View style={{ flexShrink: 0 }}>
          <Icon name={icon} size={18} color={fg} strokeWidth={2.4} />
        </View>
      ) : null}
      <T v="smallBold" color={fg} style={{ flexShrink: 1 }}>
        {label}
      </T>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* the screen                                                          */
/* ------------------------------------------------------------------ */

export function goBack(fallback: string = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as any);
}

/** Back to the first screen, leaving nothing piled up behind it. */
export function goHome() {
  try {
    router.dismissTo('/');
  } catch {
    router.replace('/');
  }
}

export function BackButton({ onPress, label = 'Back', testID = 'back' }: { onPress?: () => void; label?: string; testID?: string }) {
  const c = useColors();
  return (
    <Press
      testID={testID}
      onPress={onPress ?? (() => goBack())}
      label={label}
      style={{ minHeight: 52, minWidth: 52, flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 14, paddingLeft: 6, borderRadius: 999, borderWidth: 1.5, borderColor: c.lineStrong, backgroundColor: c.surface }}
    >
      <Icon name="chevron-left" size={26} color={c.text} strokeWidth={2.4} />
      <T v="bold">{label}</T>
    </Press>
  );
}

let lessMotion = false;
if (Platform.OS === 'web') {
  try {
    lessMotion = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {}
} else {
  AccessibilityInfo.isReduceMotionEnabled()
    .then((v) => {
      lessMotion = v;
    })
    .catch(() => {});
}
function reduceMotion() {
  return lessMotion;
}

export interface ScreenProps {
  title?: string;
  /** shown above the title, small */
  eyebrow?: string;
  back?: boolean | string;
  onBack?: () => void;
  right?: React.ReactNode;
  /** shown above the title (a progress bar, say) */
  top?: React.ReactNode;
  /** stays at the top while the rest scrolls (a claim's Back button and its two tabs) */
  sticky?: React.ReactNode;
  footer?: React.ReactNode;
  /** the footer holds the screen's main actions: let keyboards and screen readers reach it first */
  footerFirst?: boolean;
  children: React.ReactNode;
  /** push the content to the bottom of tall screens, into thumb reach */
  bottomHeavy?: boolean;
  testID?: string;
  scrollRef?: React.RefObject<any>;
  bg?: string;
  /** announce + focus the title when this changes (for steps inside one screen) */
  focusKey?: string;
  noScroll?: boolean;
}

export function Screen({ title, eyebrow, back, onBack, right, top, sticky, footer, footerFirst, children, bottomHeavy, testID, scrollRef, bg, focusKey: focusKeyProp, noScroll }: ScreenProps) {
  // When the title changes, it is a new screen as far as a listener is concerned.
  const focusKey = focusKeyProp ?? title;
  const { cramped } = useTextScale();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const titleRef = useRef<any>(null);
  // In a browser, name the tab after the screen: it is the first thing a screen reader says.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.title = title ? `${title} · Harbor & Pine` : 'Harbor & Pine';
    }, [title]),
  );
  // A new question eases in, so it is clear that the screen changed (unless the phone asks for less motion).
  const enter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!focusKeyProp || reduceMotion()) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 190, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [focusKeyProp, enter]);
  const innerScroll = useRef<any>(null);
  const sref = scrollRef ?? innerScroll;
  const first = useRef(true);

  // When a new screen or a new step appears: start at the top, and put the
  // screen reader's focus on the question so it is read out.
  useEffect(() => {
    const isFirst = first.current;
    first.current = false;
    if (!isFirst) {
      try {
        sref.current?.scrollTo?.({ y: 0, animated: false });
      } catch {}
    }
    // On a phone the system already moves focus when a new screen slides in.
    if (isFirst && Platform.OS !== 'web') return;
    const t = setTimeout(() => {
      try {
        if (Platform.OS === 'web') {
          titleRef.current?.focus?.({ preventScroll: true });
        } else {
          const anyInfo = AccessibilityInfo as any;
          if (typeof anyInfo.sendAccessibilityEvent === 'function' && titleRef.current) anyInfo.sendAccessibilityEvent(titleRef.current, 'focus');
          else {
            const node = findNodeHandle(titleRef.current);
            if (node) AccessibilityInfo.setAccessibilityFocus(node);
          }
        }
      } catch {}
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  const head = (
    <View style={{ gap: 14 }}>
      {top}
      {back || right ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          {back ? <BackButton onPress={onBack} label={typeof back === 'string' ? back : 'Back'} /> : <View />}
          {right}
        </View>
      ) : null}
      {title ? (
        <View style={{ gap: 2 }}>
          {eyebrow ? (
            <T v="smallBold" soft>
              {eyebrow}
            </T>
          ) : null}
          <T v="title" heading={1} ref={titleRef} {...(Platform.OS === 'web' ? ({ tabIndex: -1, style: { outlineStyle: 'none' } } as any) : {})}>
            {title}
          </T>
        </View>
      ) : null}
    </View>
  );

  // On a short screen with large text a pinned footer would leave no room for
  // the screen itself, so there the footer simply follows the content.
  const pinFooter = !!footer && !cramped;
  const pinSticky = !!sticky && !cramped;
  // A screen with no Back row and no bar above its title gets a little more air at the top.
  const bare = !back && !right && !top && !sticky && !!title;
  const padTop = pinSticky ? 12 : insets.top + (bare ? 28 : 12);
  const footerBox = footer ? (
    <View
      style={
        pinFooter
          ? { paddingHorizontal: 18, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 14) + 4, backgroundColor: bg ?? c.bg, borderTopWidth: 1.5, borderTopColor: c.line, gap: 10, maxWidth: 620, width: '100%', alignSelf: 'center' }
          : { paddingTop: 14, borderTopWidth: 1.5, borderTopColor: c.line, gap: 10 }
      }
    >
      {footer}
    </View>
  ) : null;
  const body = noScroll ? (
    <View style={{ flex: 1, paddingTop: padTop, paddingHorizontal: 18, gap: 18 }}>
      {head}
      {children}
    </View>
  ) : (
    <ScrollView
      ref={sref as any}
      testID={testID ? testID + '-scroll' : undefined}
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      {...(Platform.OS === 'web' ? ({ role: 'main' } as any) : {})}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: padTop,
        paddingHorizontal: 18,
        paddingBottom: pinFooter ? 20 : insets.bottom + 28,
        gap: 18,
        maxWidth: 620,
        width: '100%',
        alignSelf: 'center',
      }}
    >
      {sticky && !pinSticky ? sticky : null}
      {head}
      {footerFirst && footer && !pinFooter ? footerBox : null}
      {bottomHeavy ? <View style={{ flexGrow: 1, minHeight: 4 }} /> : null}
      <Animated.View style={{ gap: 18, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>
      {!footerFirst && footer && !pinFooter ? footerBox : null}
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView
      testID={testID}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      // With footerFirst the footer comes first for keyboards and screen readers but is still drawn at the bottom.
      style={{ flex: 1, backgroundColor: bg ?? c.bg, flexDirection: footerFirst && pinFooter ? 'column-reverse' : 'column' }}
    >
      {footerFirst && pinFooter ? footerBox : null}
      {footerFirst && pinFooter ? null : pinSticky ? (
        <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 18, paddingBottom: 10, gap: 10, backgroundColor: bg ?? c.bg, borderBottomWidth: 1.5, borderBottomColor: c.line, maxWidth: 620, width: '100%', alignSelf: 'center' }}>{sticky}</View>
      ) : null}
      {body}
      {!footerFirst && pinFooter ? footerBox : null}
    </KeyboardAvoidingView>
  );
}

let liveTimer: any = null;
/** Says something out loud for screen readers without moving focus. */
export function announce(text: string) {
  try {
    if (Platform.OS === 'web') {
      const el = typeof document !== 'undefined' ? document.getElementById('hp-live') : null;
      if (el) {
        el.textContent = '';
        setTimeout(() => {
          el.textContent = text;
        }, 60);
        clearTimeout(liveTimer);
        liveTimer = setTimeout(() => {
          el.textContent = '';
        }, 6000);
      }
    } else {
      AccessibilityInfo.announceForAccessibility(text);
    }
  } catch {}
}

/** Mounted once at the root: the polite live region the web build announces through. */
export function LiveRegion() {
  if (Platform.OS !== 'web') return null;
  return (
    <View
      nativeID="hp-live"
      // @ts-ignore web-only
      aria-live="polite"
      role="status"
      style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01, left: -10 }}
    />
  );
}
