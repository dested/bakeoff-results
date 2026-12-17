import { StyleSheet, View, ViewProps } from 'react-native';
import React from 'react';
import { theme, spacing } from '../lib/theme';

type Props = {
  children: React.ReactNode;
  padded?: boolean;
  style?: any;
} & ViewProps;

export function Card({ children, padded = true, style, ...rest }: Props) {
  return (
    <View
      style={[
        {
          backgroundColor: theme.paper,
          borderRadius: theme.radius,
          borderWidth: 1,
          borderColor: theme.bgAlt,
          shadowColor: theme.shadow,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 1,
          shadowRadius: 10,
          elevation: 4,
        },
        padded && { padding: spacing.m },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}
