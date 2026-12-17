import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { HapticStyle, triggerHaptic } from '../services/haptics';
import { playSound, SoundId, unlockAudio } from '../services/sound';
import { Colors, Fonts, Radii } from '../theme/tokens';

export type ButtonVariant = 'crimson' | 'ink' | 'parchment' | 'teal' | 'brass' | 'ghost';

interface TactileButtonProps {
  label: string;
  subtitle?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  sound?: SoundId;
  haptic?: HapticStyle;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  testID?: string;
}

const STYLES_BY_VARIANT: Record<
  ButtonVariant,
  { bg: string; text: string; border: string; shadow: string }
> = {
  crimson: {
    bg: Colors.crimson,
    text: Colors.paperWhite,
    border: Colors.ink,
    shadow: Colors.ink,
  },
  ink: {
    bg: Colors.ink,
    text: Colors.parchment,
    border: Colors.ink,
    shadow: Colors.brassDark,
  },
  parchment: {
    bg: Colors.paperWhite,
    text: Colors.ink,
    border: Colors.ink,
    shadow: Colors.ink,
  },
  teal: {
    bg: Colors.teal,
    text: Colors.paperWhite,
    border: Colors.ink,
    shadow: Colors.ink,
  },
  brass: {
    bg: Colors.brass,
    text: Colors.ink,
    border: Colors.ink,
    shadow: Colors.ink,
  },
  ghost: {
    bg: 'transparent',
    text: Colors.inkSoft,
    border: Colors.borderSoft,
    shadow: 'transparent',
  },
};

export const TactileButton: React.FC<TactileButtonProps> = ({
  label,
  subtitle,
  onPress,
  variant = 'crimson',
  size = 'md',
  disabled = false,
  sound = 'tap',
  haptic = 'light',
  leftIcon,
  style,
  textStyle,
  testID,
}) => {
  const pressAnim = useRef(new Animated.Value(0)).current;
  const colors = STYLES_BY_VARIANT[variant];

  const handlePressIn = () => {
    if (disabled) return;
    Animated.timing(pressAnim, {
      toValue: 1,
      duration: 60,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressAnim, {
      toValue: 0,
      friction: 6,
      tension: 220,
      useNativeDriver: true,
    }).start();
  };

  const handlePress = () => {
    if (disabled) return;
    unlockAudio();
    playSound(sound);
    triggerHaptic(haptic);
    onPress();
  };

  const translateY = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 3],
  });

  const padV = size === 'lg' ? 15 : size === 'sm' ? 8 : 12;
  const padH = size === 'lg' ? 22 : size === 'sm' ? 12 : 16;
  const fontSize = size === 'lg' ? 16 : size === 'sm' ? 12 : 14;

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={[styles.outer, disabled && styles.disabled, style]}
    >
      {/* Solid physical under-shadow */}
      {variant !== 'ghost' && (
        <View
          style={[
            styles.underShadow,
            { backgroundColor: colors.shadow, borderRadius: Radii.md },
          ]}
        />
      )}
      <Animated.View
        style={[
          styles.face,
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
            paddingVertical: padV,
            paddingHorizontal: padH,
            borderRadius: Radii.md,
            transform: [{ translateY }],
          },
        ]}
      >
        {leftIcon ? <View style={styles.icon}>{leftIcon}</View> : null}
        <View style={styles.textCol}>
          <Text style={[styles.label, { color: colors.text, fontSize }, textStyle]}>
            {label}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.text }]}>{subtitle}</Text>
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
    paddingBottom: 3,
  },
  disabled: {
    opacity: 0.45,
  },
  underShadow: {
    position: 'absolute',
    left: 2,
    right: -1,
    top: 4,
    bottom: 0,
  },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  icon: {
    marginRight: 8,
  },
  textCol: {
    alignItems: 'center',
  },
  label: {
    fontFamily: Fonts.monoBold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    opacity: 0.88,
    marginTop: 2,
  },
});
