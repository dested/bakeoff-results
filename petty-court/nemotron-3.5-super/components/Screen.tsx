import { StyleSheet, Text, View, ViewProps } from 'react-native';
import React from 'react';
import { theme, spacing } from '../lib/theme';

type Props = {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  style?: any;
} & ViewProps;

export function Screen({ children, title, subtitle, style, ...rest }: Props) {
  return (
    <View style={[styles.page, style]} {...rest}>
      {title && (
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
      )}
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.bg },
  header: { paddingHorizontal: spacing.m, paddingTop: 10, paddingBottom: 4 },
  title: { fontSize: 24, fontWeight: '900', color: theme.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: '#8A859A', marginTop: 2 },
  body: { paddingHorizontal: spacing.m, paddingBottom: spacing.l },
});
