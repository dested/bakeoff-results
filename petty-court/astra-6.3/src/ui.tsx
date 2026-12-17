import React, { useEffect, useRef } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { gold, ink, paper, red, white } from './Bench'
import { Icon, SymbolName } from './Icons'
import { buzz, fx } from './sound'
export const row = { flexDirection: 'row', alignItems: 'center' } as const
export const center = { alignItems: 'center', justifyContent: 'center' } as const
export const edge = { borderWidth: 2.2, borderColor: ink, borderRadius: 19 } as const
export const gap = (gap: number) => ({ ...row, gap })
export const shade = '#71645b'
export const fill = StyleSheet.absoluteFill
export const web = Platform.OS === 'web'
export type Children = { children?: React.ReactNode }
export function T({
  children,
  f = 'Bold',
  n = 16,
  c = ink,
  style,
  align,
  lines,
}: {
  f?: 'Heavy' | 'Body' | 'Bold' | 'Black'
  n?: number
  c?: string
  style?: StyleProp<TextStyle>
  align?: 'center' | 'left' | 'right'
  lines?: number
} & Children) {
  return (
    <Text
      maxFontSizeMultiplier={1.15}
      numberOfLines={lines}
      style={[
        {
          fontSize: n,
          color: c,
          fontFamily: f,
          letterSpacing: f === 'Heavy' ? -n * 0.027 : -n * 0.017,
          textAlign: align,
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  )
}
export function Head({
  children,
  n = 29,
  align = 'left',
  style,
}: { n?: number; align?: 'left' | 'center'; style?: StyleProp<TextStyle> } & Children) {
  return (
    <T f="Heavy" n={n} align={align} style={style}>
      {children}
    </T>
  )
}
export const targets = new Map<string, () => void>()
let pointer = (_x: number, _y: number) => {}
export function track(fn: typeof pointer) {
  pointer = fn
}
export type BtnProps = Children & {
  on: () => void
  style?: StyleProp<ViewStyle>
  id?: string
  label?: string
  inactive?: boolean
  flat?: boolean
  sound?: string
}
export function Tap({
  children,
  on,
  style,
  id,
  label,
  inactive = false,
  flat = false,
  sound = 'tap',
}: BtnProps) {
  const ref = useRef<React.ElementRef<typeof View>>(null)
  const scale = useRef(new Animated.Value(1)).current
  function down() {
    Animated.timing(scale, { toValue: flat ? 0.975 : 0.935, duration: 80, useNativeDriver: !web }).start()
  }
  function up() {
    Animated.spring(scale, { toValue: 1, speed: 35, bounciness: 9, useNativeDriver: !web }).start()
  }
  function press() {
    if (inactive) return
    fx(sound)
    buzz()
    on()
  }
  useEffect(() => {
    if (id && !inactive) {
      targets.set(id, () => {
        ref.current?.measureInWindow((x, y, w, h) => pointer(x + w * 0.5, y + h * 0.5))
        down()
        setTimeout(() => {
          up()
          press()
        }, 128)
      })
      return () => {
        targets.delete(id)
      }
    }
  })
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        ref={ref}
        onPressIn={down}
        onPressOut={up}
        onPress={press}
        disabled={inactive}
        hitSlop={3}
        style={[style, inactive && { opacity: 0.48 }, web && ({ outlineStyle: 'none' } as any)]}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}
export function Plate({
  children,
  bg = white,
  style,
  depth = 3,
  r = 19,
}: { bg?: string; style?: StyleProp<ViewStyle>; depth?: number; r?: number } & Children) {
  return (
    <View style={{ paddingBottom: depth, paddingRight: depth ? 1 : 0 }}>
      <View style={[fill, { backgroundColor: ink, top: depth, left: depth ? 1 : 0, borderRadius: r }]} />
      <View style={[edge, { backgroundColor: bg, borderRadius: r }, style]}>{children}</View>
    </View>
  )
}
export function Round({
  icon,
  on,
  bg = white,
  label,
  id,
  size = 40,
}: { icon: SymbolName; bg?: string; size?: number } & BtnProps) {
  return (
    <Tap on={on} label={label || icon} id={id}>
      <View style={[edge, center, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
        <Icon name={icon} size={size * 0.54} />
      </View>
    </Tap>
  )
}
export function Action({
  children,
  bg = red,
  icon,
  inactive,
  c = bg === red ? white : ink,
  compact = false,
  ...props
}: BtnProps & { bg?: string; icon?: SymbolName; c?: string; compact?: boolean }) {
  return (
    <Tap {...props} inactive={inactive} flat>
      <Plate
        depth={compact ? 2 : 4}
        r={compact ? 14 : 18}
        bg={bg}
        style={[center, gap(9), { minHeight: compact ? 48 : 60, paddingHorizontal: 12, borderWidth: 2.5 }]}
      >
        {icon && <Icon name={icon} size={compact ? 19 : 25} color={c} weight={3} />}
        <T f="Black" n={compact ? 16 : 21} c={c}>
          {children}
        </T>
      </Plate>
    </Tap>
  )
}
export function Label({ children, c = ink, n = 12 }: { c?: string; n?: number } & Children) {
  return (
    <T f="Black" c={c} n={n} style={{ textTransform: 'uppercase', letterSpacing: 1.1 }}>
      {children}
    </T>
  )
}
export function Pill({ children, bg = gold }: { bg?: string } & Children) {
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: 7,
        paddingHorizontal: 8,
        paddingVertical: 4,
        alignSelf: 'flex-start',
      }}
    >
      <Label n={11}>{children}</Label>
    </View>
  )
}
export function Bar({
  back,
  title,
  right,
  bg = paper,
}: {
  back: () => void
  title: string
  right?: React.ReactNode
  bg?: string
}) {
  return (
    <View
      style={[
        row,
        { backgroundColor: bg, paddingHorizontal: 19, paddingVertical: 12, justifyContent: 'space-between' },
      ]}
    >
      <Round id="back" icon="back" label="Back" on={back} />
      <T f="Black" n={19}>
        {title}
      </T>
      <View style={{ minWidth: 40 }}>{right}</View>
    </View>
  )
}
export function Foot({ children, bg = paper, border = false }: { bg?: string; border?: boolean } & Children) {
  const safe = useSafeAreaInsets()
  return (
    <View
      style={{
        backgroundColor: bg,
        gap: 12,
        paddingTop: 14,
        paddingHorizontal: 20,
        paddingBottom: Math.max(safe.bottom, 19),
        borderTopWidth: border ? 2 : 0,
        borderColor: ink,
      }}
    >
      {children}
    </View>
  )
}
export function Page({ children, padding = 20 }: { padding?: number } & Children) {
  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding, gap: 16, flexGrow: 1 }}
    >
      {children}
    </ScrollView>
  )
}
export function Pop({
  children,
  slide = false,
  style,
  delay = 0,
}: { slide?: boolean; style?: StyleProp<ViewStyle>; delay?: number } & Children) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.spring(v, {
      toValue: 1,
      delay,
      speed: 26,
      bounciness: slide ? 2 : 9,
      useNativeDriver: !web,
    }).start()
  }, [])
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [slide ? 23 : 8, 0] }) },
            { scale: slide ? 1 : v.interpolate({ inputRange: [0, 1], outputRange: [0.79, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  )
}
export function Sheet({ close, title, children }: { close: () => void; title: string } & Children) {
  const safe = useSafeAreaInsets()
  return (
    <View style={[fill, { justifyContent: 'flex-end' }]}>
      <Pressable style={[fill, { backgroundColor: '#25182893' }]} onPress={close} />
      <Pop
        slide
        style={{
          backgroundColor: paper,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          borderWidth: 2.5,
          borderColor: ink,
          borderBottomWidth: 0,
          maxHeight: '93%',
        }}
      >
        <View style={[row, { justifyContent: 'space-between', padding: 20, paddingBottom: 6 }]}>
          <Head n={25}>{title}</Head>
          <Round size={35} icon="close" on={close} />
        </View>
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: Math.max(28, safe.bottom), gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </Pop>
    </View>
  )
}
