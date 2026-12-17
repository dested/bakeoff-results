import React, { useCallback, useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleProp, TextInput, View, ViewStyle, Modal, TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { feedback } from '../lib/feedback';
import { radius, Theme, useTheme, fonts } from '../theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { T } from './Text';
import { useScale } from './scale';

export const MAX_W = 640;

/* ------------------------------------------------------------ Screen */
export function Screen({
  children,
  scroll = true,
  tabs = true,
  footer,
  contentStyle,
  bg,
  testID,
  refKey,
}: {
  children?: React.ReactNode;
  scroll?: boolean;
  tabs?: boolean; // there is a tab bar below (no bottom inset needed)
  footer?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  bg?: string;
  testID?: string;
  refKey?: string;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const inner: ViewStyle = { width: '100%', maxWidth: MAX_W, alignSelf: 'center' };
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: bg ?? t.bg }}>
      {scroll ? (
        <ScrollView
          key={refKey}
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 28, gap: 16 }, inner, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingHorizontal: 18, paddingTop: 8, gap: 16 }, inner, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={{ backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.line, paddingBottom: tabs ? 0 : insets.bottom }}>
          <View style={[inner, { paddingHorizontal: 18, paddingVertical: 12, gap: 10 }]}>{footer}</View>
        </View>
      ) : !tabs ? (
        <View style={{ height: insets.bottom }} />
      ) : null}
    </View>
  );
}

/** Names the page for the browser tab and moves a screen reader to the page heading */
export function useScreenTitle(title: string) {
  const ref = useRef<any>(null);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      // a beat later, so the screen has finished appearing
      const h = setTimeout(() => {
        try {
          document.title = `${title} · Harbor & Pine`;
          (ref.current as HTMLElement | null)?.focus?.({ preventScroll: true });
        } catch {}
      }, 60);
      return () => clearTimeout(h);
    }, [title])
  );
  return ref;
}

/* ------------------------------------------------------------ PageHeader */
export function PageHeader({
  title,
  subtitle,
  back,
  backLabel = 'Back',
  right,
  level = 1,
}: {
  title: string;
  subtitle?: string;
  back?: boolean | (() => void);
  backLabel?: string;
  right?: React.ReactNode;
  level?: 1 | 2;
}) {
  const ref = useScreenTitle(title);
  const goBack = () => {
    if (typeof back === 'function') back();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <View style={{ gap: 6, paddingTop: 6 }}>
      {back || right ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48, flexWrap: 'wrap' }}>
          {back ? <Button testID="back" variant="quiet" size="sm" icon="arrow-left" label={backLabel} onPress={goBack} style={{ marginLeft: -10 }} /> : <View />}
          {right}
        </View>
      ) : null}
      <T h={level} v="display" ref={ref as any} {...({ tabIndex: -1 } as any)} style={(Platform.OS === 'web' ? { outlineStyle: 'none' } : undefined) as any}>
        {title}
      </T>
      {subtitle ? <T v="body" color="inkSoft">{subtitle}</T> : null}
    </View>
  );
}

/* ------------------------------------------------------------ Card */
export type Tone = 'plain' | 'warn' | 'danger' | 'ok' | 'brand' | 'lake' | 'quiet';

export function toneColors(t: Theme, tone: Tone) {
  switch (tone) {
    case 'warn':
      return { bg: t.warnBg, border: t.warnLine, fg: t.warnInk };
    case 'danger':
      return { bg: t.dangerBg, border: t.danger, fg: t.ink };
    case 'ok':
      return { bg: t.okBg, border: t.ok, fg: t.ink };
    case 'brand':
      return { bg: t.brandSoft, border: t.brand, fg: t.ink };
    case 'lake':
      return { bg: t.lakeBg, border: t.lake, fg: t.ink };
    case 'quiet':
      return { bg: t.surface2, border: t.surface2, fg: t.ink };
    default:
      return { bg: t.surface, border: t.line, fg: t.ink };
  }
}

export function Card({
  tone = 'plain',
  children,
  onPress,
  a11yLabel,
  a11yHint,
  testID,
  style,
  border = 1.5,
  pad = 16,
}: {
  tone?: Tone;
  children: React.ReactNode;
  onPress?: () => void;
  a11yLabel?: string;
  a11yHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  border?: number;
  pad?: number;
}) {
  const t = useTheme();
  const c = toneColors(t, tone);
  const base: ViewStyle = { backgroundColor: c.bg, borderColor: c.border, borderWidth: tone === 'warn' || tone === 'danger' ? Math.max(border, 2.5) : border, borderRadius: radius.lg, padding: pad };
  if (!onPress) {
    return (
      <View testID={testID} style={[base, style]}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={a11yLabel}
      accessibilityHint={a11yHint}
      onPress={() => {
        feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }], minHeight: 56 }, style]}
    >
      {children}
    </Pressable>
  );
}

/* ------------------------------------------------------------ Pill */
export function Pill({ label, tone = 'quiet', icon, testID }: { label: string; tone?: Tone | 'neutral'; icon?: string; testID?: string }) {
  const t = useTheme();
  const c = toneColors(t, tone === 'neutral' ? 'quiet' : tone);
  const fg = tone === 'warn' ? t.warnInk : tone === 'danger' ? t.danger : tone === 'ok' ? t.ok : tone === 'lake' ? t.lake : tone === 'brand' ? t.brand : t.ink;
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingVertical: 5,
        paddingHorizontal: 12,
        borderRadius: radius.pill,
        backgroundColor: c.bg,
        borderWidth: 1.5,
        borderColor: c.border,
      }}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <T v="label" color={fg} style={{ flexShrink: 1 }}>
        {label}
      </T>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
      <T h={2} v="section">
        {children}
      </T>
      {right}
    </View>
  );
}

export function Row({ children, gap = 12, style, wrap }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: 1.5, backgroundColor: t.line, opacity: 0.8 }} />;
}

/* ------------------------------------------------------------ Field */
export function Field({
  label,
  hint,
  error,
  testID,
  ...rest
}: { label: string; hint?: string; error?: string; testID?: string } & TextInputProps) {
  const t = useTheme();
  const s = useScale();
  const [focus, setFocus] = React.useState(false);
  const uid = React.useId().replace(/:/g, '');
  const describedBy = [hint ? `${uid}h` : '', error ? `${uid}e` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      {hint ? (
        <T v="small" nativeID={`${uid}h`}>
          {hint}
        </T>
      ) : null}
      <TextInput
        testID={testID}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        placeholderTextColor={t.scheme === 'dark' ? '#7E918A' : '#7A877F'}
        onFocus={(e) => {
          setFocus(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          rest.onBlur?.(e);
        }}
        {...rest}
        style={[
          {
            minHeight: 56,
            borderRadius: radius.md,
            borderWidth: 2,
            borderColor: error ? t.danger : focus ? t.focus : t.edge,
            backgroundColor: t.surface,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontFamily: fonts.body,
            fontSize: 18 * s,
            color: t.ink,
            textAlignVertical: rest.multiline ? 'top' : 'center',
          },
          rest.multiline ? { minHeight: 56 * 2 } : null,
          (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as any,
          rest.style as any,
        ]}
      />
      {error ? (
        <T v="small" color="danger" aria-live="polite" nativeID={`${uid}e`}>
          {error}
        </T>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------ Sheet */
export function Sheet({ visible, onClose, title, children, testID }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode; testID?: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} aria-label="Close" role="button" />
        <View
          testID={testID}
          role="dialog"
          aria-label={title}
          aria-modal
          style={{
            backgroundColor: t.bg,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingHorizontal: 18,
            paddingTop: 18,
            paddingBottom: 18 + insets.bottom,
            gap: 14,
            maxHeight: '88%',
            width: '100%',
            maxWidth: MAX_W,
            alignSelf: 'center',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <T h={2} v="title" style={{ flexShrink: 1 }}>
              {title}
            </T>
            <Button variant="quiet" size="sm" label="Close" icon="close" onPress={onClose} testID="sheet-close" />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function Bullet({ children, tone }: { children: React.ReactNode; tone?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 10, backgroundColor: tone ?? t.brand }} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
