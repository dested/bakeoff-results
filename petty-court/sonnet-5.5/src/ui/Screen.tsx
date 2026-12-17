import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlumPattern } from '@/art/Pattern';
import { C } from '@/theme';

export function Screen({
  children, overlay, kav, scroll, style, contentStyle, pattern = true, bg = C.plum, bottomPad = 0, topPad = true,
}: {
  overlay?: React.ReactNode;
  kav?: boolean;
  children?: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>; pattern?: boolean; bg?: string; bottomPad?: number; topPad?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const top = topPad ? Math.max(insets.top, 12) : 0;
  return (
    <View style={[{ flex: 1, backgroundColor: bg, overflow: 'hidden' }, style]}>
      {pattern ? <PlumPattern /> : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ paddingTop: top, paddingBottom: bottomPad + Math.max(insets.bottom, 8) }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {children}
        </ScrollView>
      ) : (
        <KeyboardAvoidingView enabled={!!kav && Platform.OS === 'ios'} behavior="padding" style={[{ flex: 1, paddingTop: top, paddingBottom: bottomPad }, contentStyle]}>
          {children}
        </KeyboardAvoidingView>
      )}
      {overlay}
    </View>
  );
}
