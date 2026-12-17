import React from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaperBackdrop } from './Brand';
import { C } from '@/theme';

export function Screen({
  children,
  scroll = true,
  contentStyle,
  topInset = true,
  footer,
  testID,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  topInset?: boolean;
  footer?: React.ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const padTop = topInset ? Math.max(insets.top, 0) + 14 : 0;
  const padBottom = Math.max(insets.bottom, 0) + 28;
  return (
    <View style={styles.root} testID={testID}>
      <PaperBackdrop />
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingTop: padTop, paddingBottom: padBottom }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingTop: padTop }, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={{ paddingBottom: Math.max(insets.bottom, 10) }}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
});

export const PAD = 20;
export const MAXW = 560;
