import { Animated, Pressable, StyleSheet, Text, View, ViewProps } from 'react-native';
import { theme } from '../lib/theme';
import React from 'react';

type Props = {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'danger' | 'gold';
  className?: string;
  testID?: string;
} & ViewProps;

export function Button({
  children,
  onPress,
  disabled = false,
  variant = 'primary',
  style,
  testID,
  ...rest
}: Props) {
  const [pressed, setPressed] = React.useState(false);
  const scale = pressed ? 0.96 : 1;

  const styles = variantStyles(variant);
  const disabledAlpha = disabled ? 0.45 : 1;

  return (
    <Pressable
      onPressIn={() => !disabled && setPressed(true)}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.container,
        { opacity: disabledAlpha, transform: [{ scale }] },
        style,
      ]}
      testID={testID}
      {...rest}
    >
      <Animated.View style={{ transform: [{ scale: 1 / (pressed ? 0.96 : 1)}] }} />
      <Text style={[styles.label, disabled && { opacity: 0.6 }]}>{children}</Text>
    </Pressable>
  );
}

function variantStyles(v: string) {
  const base = StyleSheet.create({
    container: {
      borderRadius: theme.radius,
      paddingVertical: 14,
      paddingHorizontal: 22,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
    },
    label: { fontWeight: '800', fontSize: 15, letterSpacing: 0.5, textAlign: 'center' },
  });
  switch (v) {
    case 'primary':
      return {
        container: { ...base.container, backgroundColor: theme.ink, borderColor: theme.ink },
        label: { ...base.label, color: '#FFFFFF' },
      };
    case 'gold':
      return {
        container: { ...base.container, backgroundColor: theme.gold, borderColor: theme.goldDark },
        label: { ...base.label, color: '#3A2E14' },
      };
    case 'ghost':
      return {
        container: { ...base.container, backgroundColor: 'transparent', borderColor: theme.bgAlt },
        label: { ...base.label, color: theme.ink },
      };
    case 'danger':
      return {
        container: { ...base.container, backgroundColor: theme.gavel, borderColor: theme.gavel },
        label: { ...base.label, color: '#FFFFFF' },
      };
    default:
      return { container: base.container, label: base.label };
  }
}
