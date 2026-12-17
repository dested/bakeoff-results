import React, { useCallback, useRef } from 'react'
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle, type TextStyle } from 'react-native'
import { C, F, radius, shadow } from '../theme'
import { play } from '../audio/sound'
import { haptic } from '../audio/haptics'

type TapProps = {
  children: React.ReactNode
  onPress?: () => void
  style?: StyleProp<ViewStyle>
  sound?: 'tap' | 'stamp' | 'vote' | 'whoosh' | null
  hapticLevel?: 'light' | 'medium' | 'heavy' | null
  disabled?: boolean
  testID?: string
  accessibilityLabel?: string
}

export function Tap({ children, onPress, style, sound = 'tap', hapticLevel = 'light', disabled, testID, accessibilityLabel }: TapProps) {
  const anim = useRef(new Animated.Value(0)).current
  const press = useCallback(() => {
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 60, useNativeDriver: false }),
      Animated.spring(anim, { toValue: 0, useNativeDriver: false, friction: 5, tension: 120 }),
    ]).start()
  }, [anim])

  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPressIn={press}
      onPress={() => {
        if (sound) play(sound, { volume: sound === 'tap' ? 0.5 : 0.9 })
        if (hapticLevel) haptic(hapticLevel)
        onPress?.()
      }}
      style={({ pressed }) => [
        typeof style === 'function' ? undefined : style,
        pressed && { transform: [{ translateY: 2 }, { scale: 0.985 }] },
        disabled && { opacity: 0.45 },
      ]}
    >
      {children}
    </Pressable>
  )
}

export function Btn({
  children,
  onPress,
  variant = 'solid',
  colour,
  style,
  testID,
  disabled,
  size = 'md',
}: {
  children: React.ReactNode
  onPress?: () => void
  variant?: 'solid' | 'outline' | 'ghost'
  colour?: string
  style?: StyleProp<ViewStyle>
  testID?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
}) {
  const bg = variant === 'solid' ? colour ?? C.stamp : 'transparent'
  const fg = variant === 'solid' ? C.white : colour ?? C.ink
  const pad = size === 'lg' ? [16, 22] : size === 'sm' ? [8, 14] : [13, 18]
  const fs = size === 'lg' ? 19 : size === 'sm' ? 13 : 16
  return (
    <Tap onPress={onPress} disabled={disabled} testID={testID} sound={variant === 'ghost' ? 'tap' : 'stamp'} hapticLevel={size === 'lg' ? 'heavy' : 'medium'}>
      <View
        style={[
          {
            backgroundColor: bg,
            borderWidth: variant === 'outline' ? 2 : 2,
            borderColor: variant === 'solid' ? C.ink : colour ?? C.ink,
            borderRadius: radius.md,
            paddingHorizontal: pad[1],
            paddingVertical: pad[0],
            alignItems: 'center',
            justifyContent: 'center',
            ...shadow(variant === 'solid' ? 2 : 1),
          },
          style,
        ]}
      >
        <Text
          style={{
            fontFamily: F.display,
            fontSize: fs,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            color: fg,
            fontWeight: '800',
          }}
        >
          {children}
        </Text>
      </View>
    </Tap>
  )
}

export function Paper({
  children,
  style,
  tone = 'card',
  edge,
  testID,
}: {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  tone?: 'card' | 'folder' | 'night'
  edge?: string
  testID?: string
}) {
  const bg = tone === 'night' ? C.night : tone === 'folder' ? C.paperDeep : C.card
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: bg,
          borderWidth: 1.5,
          borderColor: edge ?? (tone === 'night' ? '#33384a' : C.cardEdge),
          borderRadius: radius.lg,
          ...shadow(1),
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}

export function Stamp({
  text,
  colour = C.stamp,
  size = 22,
  rotate = -7,
  style,
  scale = 1,
  opacity = 1,
  double = true,
}: {
  text: string
  colour?: string
  size?: number
  rotate?: number
  style?: StyleProp<ViewStyle>
  scale?: number
  opacity?: number
  double?: boolean
}) {
  return (
    <View
      style={[
        {
          transform: [{ rotate: `${rotate}deg` }, { scale }],
          opacity,
          borderWidth: 3,
          borderColor: colour,
          borderRadius: 6,
          paddingHorizontal: 12,
          paddingVertical: 5,
          backgroundColor: 'rgba(255,253,248,0.35)',
        },
        style,
      ]}
    >
      {double && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 3,
            left: 3,
            right: 3,
            bottom: 3,
            borderWidth: 1,
            borderColor: colour,
            borderRadius: 3,
            opacity: 0.7,
          }}
        />
      )}
      <Text
        style={{
          fontFamily: F.display,
          fontSize: size,
          letterSpacing: 2,
          color: colour,
          textTransform: 'uppercase',
          fontWeight: '900',
        }}
      >
        {text}
      </Text>
    </View>
  )
}

export function Rule({ colour = C.line, dashed = true, style }: { colour?: string; dashed?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        {
          height: dashed ? 0 : 1.5,
          borderBottomWidth: dashed ? 1.5 : 0,
          borderBottomColor: colour,
          borderTopWidth: dashed ? 0 : 1.5,
          borderTopColor: colour,
          borderStyle: dashed ? 'dashed' : 'solid',
          opacity: 0.9,
        },
        style,
      ]}
    />
  )
}

export function Label({ children, colour = C.muted, style }: { children: React.ReactNode; colour?: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colour }, style]}>
      {children}
    </Text>
  )
}

export function Header({ title, sub, right, colour = C.ink }: { title: string; sub?: string; right?: React.ReactNode; colour?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.display, fontSize: 30, letterSpacing: 0.5, color: colour, textTransform: 'uppercase', fontWeight: '900', lineHeight: 32 }}>
          {title}
        </Text>
        {sub ? <Text style={{ fontFamily: F.mono, fontSize: 11.5, color: C.muted, marginTop: 3, letterSpacing: 0.4 }}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  )
}

export function Chip({
  children,
  active,
  onPress,
  colour = C.ink,
  style,
}: {
  children: React.ReactNode
  active?: boolean
  onPress?: () => void
  colour?: string
  style?: StyleProp<ViewStyle>
}) {
  return (
    <Tap onPress={onPress} sound="tap" hapticLevel="light" testID={undefined}>
      <View
        style={[
          {
            borderWidth: 1.5,
            borderColor: active ? colour : C.cardEdge,
            backgroundColor: active ? colour : C.card,
            borderRadius: radius.pill,
            paddingHorizontal: 12,
            paddingVertical: 7,
          },
          style,
        ]}
      >
        <Text
          style={{
            fontFamily: F.body,
            fontSize: 13,
            fontWeight: active ? '700' : '500',
            color: active ? C.white : C.inkSoft,
          }}
        >
          {children}
        </Text>
      </View>
    </Tap>
  )
}

export const styles = StyleSheet.create({})