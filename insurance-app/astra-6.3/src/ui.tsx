import React, { ReactNode, useEffect, useRef } from 'react'
import {
  AccessibilityInfo,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native'
import { router, usePathname } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import Svg, { Path } from 'react-native-svg'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Files,
  House,
  LibraryBig,
  Phone,
  Wallet,
  WifiOff,
  type LucideIcon,
} from '../src/icons'
import { action, unread, useData, useStatus, waiting, web } from './store'
import { art } from './info'

export const green = '#104838',
  ink = '#142F28',
  muted = '#50645D',
  paper = '#FBF9F3',
  mint = '#E3F1E9',
  line = '#DFE4DD',
  orange = '#A13F17',
  peach = '#FFE6D5'
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12 }
export const panel: ViewStyle = {
  padding: 19,
  borderWidth: 1,
  borderColor: '#E4E6DF',
  borderRadius: 21,
  backgroundColor: 'white',
  gap: 12,
  boxShadow: '0px 3px 7px rgba(41,53,34,0.045)',
}
export const pad: ViewStyle = { paddingHorizontal: 21 }
export const stack: ViewStyle = { gap: 14 }
export function useScale() {
  const { large } = useData()
  const { fontScale, width } = useWindowDimensions()
  const browserScale =
    web && typeof document !== 'undefined'
      ? parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
      : 1
  const multiplier = Math.max(browserScale, large ? 1.55 : 1)
  return { scale: multiplier, big: multiplier * fontScale > 1.23 || width < 360, width }
}
type TProps = {
  children?: ReactNode
  size?: number
  weight?: 'normal' | 'bold' | 'medium' | 'semi' | 'title' | 'book'
  color?: string
  style?: TextStyle
  head?: boolean
  live?: boolean
}
export function T({ children, size = 17, weight = 'normal', color = ink, style, head, live }: TProps) {
  const { scale } = useScale()
  useEffect(() => {
    if (live && !web && typeof children === 'string') AccessibilityInfo.announceForAccessibility(children)
  }, [live, children])
  const serif = weight === 'title' || weight === 'book'
  return (
    <Text
      accessibilityRole={head ? 'header' : undefined}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[
        {
          fontFamily: weight,
          fontSize: size * scale,
          color,
          lineHeight: Math.round(size * scale * (serif ? 1.17 : 1.37)),
          letterSpacing: serif ? -size * 0.027 : -0.12,
          flexShrink: 1,
        },
        style,
      ]}
    >
      {children}
      {web ? ' ' : null}
    </Text>
  )
}
export function Title({ children, size = 34, color = ink }: TProps) {
  return (
    <T head weight="title" color={color} size={size}>
      {children}
    </T>
  )
}
export function Sub({ children }: TProps) {
  return (
    <T color={muted} size={16}>
      {children}
    </T>
  )
}
export function H({ children }: TProps) {
  return (
    <T head weight="bold" size={20}>
      {children}
    </T>
  )
}
export function Rule() {
  return <View style={{ height: 1, backgroundColor: line }} />
}
export function Logo({ color = green }: { color?: string }) {
  return (
    <View style={{ ...row, gap: 8, flexShrink: 1 }} accessible accessibilityLabel="Harbor and Pine">
      <Svg width={37} height={38} viewBox="0 0 40 42" accessible={false}>
        <Path
          fill={color}
          d="M14 0 6 13h4L3 23h5l-7 9q7-4 13-3 8 2 13 1l-6-8h4l-7-9h4zM29 8l-6 10h3l-2 3 6 8 9-3-5-6h3z"
        />
        <Path
          d="M2 36q8-5 17-2t19-3M6 40q6-3 13-1t15-2"
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </Svg>
      <T weight="title" size={21} color={color}>
        Harbor &amp; Pine
      </T>
    </View>
  )
}
export function Lena({ size = 50 }: { size?: number }) {
  return (
    <Image
      accessible={false}
      source={art.lena}
      style={{ width: size, height: size, borderRadius: 100 }}
    />
  )
}
export type TapProps = {
  label: string
  onPress: () => void
  children?: ReactNode
  style?: ViewStyle
  id?: string
  disabled?: boolean
  selected?: boolean
  hint?: string
}
export function Tap({ label, onPress, children, style, id, disabled, selected, hint }: TapProps) {
  return (
    <Pressable
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, selected }}
      onPress={() => {
        if (!web) Haptics.selectionAsync().catch(() => {})
        onPress()
      }}
      disabled={disabled}
      style={({ pressed }) => [
        {
          minHeight: 48,
          minWidth: 48,
          justifyContent: 'center',
          opacity: disabled ? 0.58 : pressed ? 0.76 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  )
}
type BProps = Omit<TapProps, 'children'> & {
  icon?: LucideIcon
  trail?: LucideIcon
  variant?: 'white' | 'plain' | 'danger' | 'mint' | 'light'
}
export function Button({ icon: Icon, trail: Trail, variant, style, ...p }: BProps) {
  const color = variant === 'danger' ? orange : variant ? green : 'white'
  return (
    <Tap
      {...p}
      style={{
        ...row,
        gap: 10,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: variant === 'plain' ? 9 : 15,
        minHeight: variant === 'plain' ? 48 : 58,
        backgroundColor:
          variant === 'white'
            ? 'white'
            : variant === 'mint'
              ? mint
              : variant === 'light'
                ? '#FFE2A2'
                : variant
                  ? 'transparent'
                  : green,
        borderWidth: variant === 'white' ? 1.25 : 0,
        borderColor: '#93ADA2',
        justifyContent: 'center',
        ...style,
      }}
    >
      {Icon && <Icon size={22} color={color} />}
      <T weight="bold" size={18} color={color} style={{ textAlign: 'center' }}>
        {p.label}
      </T>
      {Trail && <Trail size={22} color={color} />}
    </Tap>
  )
}
export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const { scale, big } = useScale()
  return (
    <View style={{ gap: 7 }}>
      <T weight="semi">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#65756E"
        style={[
          {
            fontFamily: 'normal',
            backgroundColor: 'white',
            fontSize: 18 * scale,
            minHeight: 56,
            color: ink,
            padding: 14,
            borderColor: '#92A69C',
            borderWidth: 1.2,
            borderRadius: 14,
          },
          style,
        ]}
        {...props}
        placeholder={big ? undefined : props.placeholder}
      />
    </View>
  )
}
export function Badge({
  label,
  warm = false,
  icon: Icon = warm ? CircleAlert : Check,
}: {
  label: string
  warm?: boolean
  icon?: LucideIcon
}) {
  const color = warm ? orange : green
  return (
    <View
      style={{
        ...row,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 30,
        gap: 6,
        backgroundColor: warm ? peach : mint,
      }}
    >
      <Icon size={16} color={color} strokeWidth={2.4} />
      <T color={color} weight="bold" size={14}>
        {label}
      </T>
    </View>
  )
}
export function Notice({
  children,
  warm = false,
  icon: Icon = warm ? CircleAlert : Check,
}: {
  children: ReactNode
  warm?: boolean
  icon?: LucideIcon
}) {
  const color = warm ? '#84340F' : green
  return (
    <View
      style={{
        ...row,
        borderRadius: 16,
        padding: 16,
        alignItems: 'flex-start',
        backgroundColor: warm ? peach : mint,
      }}
    >
      <View style={{ width: 23 }}>
        <Icon color={color} size={23} />
      </View>
      <T live weight="medium" color={color} size={16}>
        {children}
      </T>
    </View>
  )
}
export function Choice({
  label,
  detail,
  icon: Icon,
  artwork,
  selected,
  onPress,
  id,
  disabled,
}: TapProps & { detail?: string; icon?: LucideIcon; artwork?: number }) {
  const { big } = useScale()
  return (
    <Tap
      id={id}
      disabled={disabled}
      selected={selected}
      label={[label, detail].filter(Boolean).join(' ')}
      onPress={onPress}
      style={{
        ...row,
        justifyContent: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 13,
        minHeight: 64,
        borderWidth: 1.4,
        borderRadius: 17,
        borderColor: selected ? green : '#D9DFD7',
        backgroundColor: selected ? mint : 'white',
      }}
    >
      {!big && Icon && <Icon color={green} size={25} />}
      {artwork && !big ? (
        <Image
          accessible={false}
          source={artwork}
          style={{ width: 66, height: 58 }}
          resizeMode="contain"
        />
      ) : null}
      <View style={{ flex: 1, gap: 3 }}>
        <T weight="semi" size={18}>
          {label}
        </T>
        {detail && <Sub>{detail}</Sub>}
      </View>
      {selected === undefined ? (
        <ChevronRight size={22} color={green} />
      ) : (
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 15,
            borderWidth: 1.5,
            borderColor: selected ? green : '#94A59F',
            backgroundColor: selected ? green : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {selected && <Check color="white" size={18} />}
        </View>
      )}
    </Tap>
  )
}
export function goBack() {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}
export function Back({ onPress = goBack, label = 'Back' }: { onPress?: () => void; label?: string }) {
  return (
    <Tap id="back" label={label} onPress={onPress} style={{ ...row, gap: 6, flexShrink: 1 }}>
      <ArrowLeft color={green} size={23} />
      <T color={green} weight="bold">
        {label}
      </T>
    </Tap>
  )
}
export function Help() {
  return (
    <Tap
      label="Help"
      id="help"
      onPress={() => router.push('/help')}
      style={{
        ...row,
        gap: 7,
        paddingHorizontal: 15,
        borderRadius: 30,
        backgroundColor: '#FFFFFFAA',
        borderColor: '#17463728',
        borderWidth: 1,
      }}
    >
      <Phone size={18} strokeWidth={2.2} color={green} />
      <T weight="bold" size={16} color={green}>
        Help
      </T>
    </Tap>
  )
}
export function Banner({ home = false }: { home?: boolean } = {}) {
  const { top } = useSafeAreaInsets()
  const { offline, saveError } = useStatus()
  useData()
  const n = waiting()
  const label = saveError
    ? 'Storage full. Changes could not be saved.'
    : offline
      ? n
        ? 'Offline · ' + n + (n === 1 ? ' claim waiting' : ' claims waiting')
        : 'Offline · You can still report a claim'
      : n
        ? 'Sending ' + n + (n === 1 ? ' claim' : ' claims') + '…'
        : ''
  const Icon = offline ? WifiOff : Clock3
  return label ? (
    <View
      style={{
        ...row,
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingBottom: 8,
        paddingTop: 8 + (home ? top : 0),
        backgroundColor: '#FFE4AC',
      }}
    >
      <Icon size={18} color={ink} />
      <T live weight="semi" size={15}>
        {label}
      </T>
    </View>
  ) : null
}
const nav = [
  ['Home', '/', House],
  ['Coverage', '/coverage', LibraryBig],
  ['Claims', '/claims', Files],
  ['Billing', '/billing', Wallet],
] as const
export function Tabs() {
  const path = usePathname(),
    { bottom } = useSafeAreaInsets(),
    { claims, draft } = useData()
  const { big } = useScale()
  const attention =
    action('roof') ||
    unread('roof') ||
    draft ||
    claims.some((c) => action(c.id) || unread(c.id) || !c.arrived)
  return (
    <View
      style={{
        ...row,
        alignItems: 'stretch',
        flexWrap: 'wrap',
        gap: 0,
        paddingTop: 6,
        paddingBottom: Math.max(web ? 17 : 6, bottom),
        backgroundColor: 'white',
        borderTopWidth: 1,
        borderColor: '#DEDFD8',
      }}
    >
      {nav.map(([label, to, Icon]) => {
        const active = to === path,
          color = active ? green : '#586A63',
          dot = to === '/claims' && attention
        return (
          <Tap
            id={'tab-' + label}
            key={to}
            selected={active}
            label={label + (dot ? ', needs attention' : '')}
            onPress={() => !active && router.replace(to)}
            style={{ width: big ? '50%' : '25%', gap: 3, alignItems: 'center', paddingVertical: 5 }}
          >
            <View
              style={{
                justifyContent: 'center',
                alignItems: 'center',
                height: 34,
                width: 58,
                backgroundColor: active ? mint : 'transparent',
                borderRadius: 30,
              }}
            >
              <Icon color={color} size={25} strokeWidth={active ? 2.35 : 1.9} />
              {dot ? (
                <View
                  style={{
                    position: 'absolute',
                    backgroundColor: '#DF612D',
                    width: 12,
                    height: 12,
                    borderRadius: 9,
                    right: 9,
                    top: 1,
                    borderWidth: 1.6,
                    borderColor: 'white',
                  }}
                />
              ) : null}
            </View>
            <T size={14} weight={active ? 'bold' : 'semi'} color={color}>
              {label}
            </T>
          </Tap>
        )
      })}
    </View>
  )
}
export function announce(label: string) {
  if (!web) AccessibilityInfo.announceForAccessibility(label)
}
export function Page({
  children,
  tabs,
  title,
  back,
  right,
  footer,
  reset,
  header,
  scrollRef,
  dark = false,
}: {
  children?: ReactNode
  tabs?: boolean
  title?: string
  back?: () => void
  right?: ReactNode
  footer?: ReactNode
  reset?: string | number
  header?: ReactNode
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
  dark?: boolean
}) {
  const insets = useSafeAreaInsets(),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null),
    { big } = useScale()
  const ref = scrollRef || scroll
  useEffect(() => {
    ref.current?.scrollTo({ y: 0, animated: false })
    if (title && !web) announce(title)
    if (web) {
      const node = document.querySelector<HTMLElement>('[role="heading"]')
      if (node) {
        node.tabIndex = -1
        node.focus({ preventScroll: true })
      }
    }
  }, [reset, title])
  const top = (
    <>
      {!dark && <Banner />}
      {header || (
        <View
          style={{
            ...row,
            ...pad,
            justifyContent: 'space-between',
            paddingTop: 12,
            paddingBottom: 8,
            ...(big && { flexWrap: 'wrap' }),
          }}
        >
          {tabs ? <Logo /> : <Back onPress={back} />}
          {right || <Help />}
        </View>
      )}
    </>
  )
  const foot = footer ? (
    <View
      style={{
        ...pad,
        paddingTop: 10,
        borderTopWidth: 1,
        borderColor: line,
        backgroundColor: 'white',
        paddingBottom: Math.max(insets.bottom, 16),
      }}
    >
      {footer}
    </View>
  ) : null
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: dark ? '#0A231D' : paper, paddingTop: insets.top }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {!big && top}
      <ScrollView
        ref={ref}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 26), paddingTop: 13, gap: 17 }}
      >
        {big && top}
        <View key={reset} testID="page-body" style={{ ...pad, gap: 18 }}>
          {title && <Title>{title}</Title>}
          {children}
        </View>
        {big && foot}
        {big && tabs && <Tabs />}
      </ScrollView>
      {!big && foot}
      {tabs && !big && <Tabs />}
    </KeyboardAvoidingView>
  )
}
