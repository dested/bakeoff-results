import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { FONTS, PALETTE, RADII, type TextScalePreset } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';
import { hapticTap } from '@/src/services/haptics';

const ORDER: TextScalePreset[] = ['standard', 'large', 'largest'];
const LABELS: Record<TextScalePreset, string> = {
  standard: 'Aa',
  large: 'Aa+',
  largest: 'Aa++',
};
const READOUT: Record<TextScalePreset, string> = {
  standard: 'Standard text size. Double tap to make text larger.',
  large: 'Large text size. Double tap for extra large text.',
  largest: 'Extra large text size. Double tap to return to standard text.',
};

export function TextSizeToggle() {
  const { state, setTextScale } = useAppStore();
  const current = state.textScale;

  const cycle = () => {
    hapticTap();
    const idx = ORDER.indexOf(current);
    const next = ORDER[(idx + 1) % ORDER.length];
    setTextScale(next);
  };

  return (
    <Pressable
      testID="text-size-toggle"
      onPress={cycle}
      accessibilityRole="button"
      accessibilityLabel={READOUT[current]}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: current === 'standard' ? PALETTE.birchElevated : PALETTE.pineDeep,
          borderColor: current === 'standard' ? PALETTE.birchBorderStrong : PALETTE.pineDeep,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[
          styles.label,
          { color: current === 'standard' ? PALETTE.pineDeep : PALETTE.inkOnDark },
        ]}
      >
        {LABELS[current]}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: 48,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FONTS.bodyBold,
    fontSize: 15,
    letterSpacing: 0.2,
  },
});
