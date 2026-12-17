import React from 'react';
import { Platform, TextInput, TextInputProps, View } from 'react-native';
import { fonts, MAX_TOTAL_SCALE, radius, useColors, useTextScale } from '../theme';
import { T } from './kit';

/** A text box with its question above it, big enough to see what you typed. */
export function Field({ label, help, style, multiline, testID, inputRef, ...rest }: TextInputProps & { label: string; help?: string; inputRef?: React.RefObject<any> }) {
  const c = useColors();
  const { factor, app } = useTextScale();
  return (
    <View style={{ gap: 6 }}>
      <T v="bold" nativeID={testID ? testID + '-label' : undefined}>
        {label}
      </T>
      {help ? (
        <T v="small" soft>
          {help}
        </T>
      ) : null}
      <TextInput
        ref={inputRef}
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={help}
        placeholderTextColor={c.lineStrong}
        multiline={multiline}
        maxFontSizeMultiplier={MAX_TOTAL_SCALE / app}
        {...rest}
        style={[
          {
            minHeight: multiline ? 112 : 60,
            borderRadius: radius.m,
            borderWidth: 2,
            borderColor: c.lineStrong,
            backgroundColor: c.raised,
            color: c.text,
            fontFamily: fonts.body,
            fontSize: 19 * factor,
            lineHeight: 26 * factor,
            paddingHorizontal: 16,
            paddingVertical: 14,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          Platform.OS === 'web' ? ({ outlineColor: c.focus } as any) : null,
          style,
        ]}
      />
    </View>
  );
}
