import React, { useCallback, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect, G } from 'react-native-svg';

import { palette, fonts } from '@/core/theme';

const W = 320;
const H = 240;

function round(n: number) {
  return Math.round(n * 10) / 10;
}

export function SketchPad({
  paths,
  onChange,
  color = palette.ink,
  hint = 'Draw the crime. Crude is fine. Crude is evidence.',
}: {
  paths: string[];
  onChange: (paths: string[]) => void;
  color?: string;
  hint?: string;
}) {
  const [current, setCurrent] = useState('');
  const currentRef = useRef('');

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          currentRef.current = `M ${round(locationX)} ${round(locationY)}`;
          setCurrent(currentRef.current);
        },
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          currentRef.current += ` L ${round(locationX)} ${round(locationY)}`;
          setCurrent(currentRef.current);
        },
        onPanResponderRelease: () => {
          if (currentRef.current) {
            onChange([...paths, currentRef.current]);
          }
          currentRef.current = '';
          setCurrent('');
        },
      }),
    [paths, onChange]
  );

  const clear = useCallback(() => {
    currentRef.current = '';
    setCurrent('');
    onChange([]);
  }, [onChange]);

  return (
    <View style={styles.wrap}>
      <View style={styles.pad} {...responder.panHandlers}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          <Rect x={0} y={0} width={W} height={H} fill={palette.cream} />
          <G opacity={0.5}>
            {Array.from({ length: 9 }).map((_, i) => (
              <Path
                key={`h${i}`}
                d={`M 0 ${i * 30} L ${W} ${i * 30}`}
                stroke={palette.paper3}
                strokeWidth={1}
              />
            ))}
            {Array.from({ length: 11 }).map((_, i) => (
              <Path
                key={`v${i}`}
                d={`M ${i * 32} 0 L ${i * 32} ${H}`}
                stroke={palette.paper3}
                strokeWidth={1}
              />
            ))}
          </G>
          {paths.map((d, i) => (
            <Path
              key={i}
              d={d}
              stroke={color}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
          {current ? (
            <Path
              d={current}
              stroke={color}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : null}
        </Svg>
      </View>
      <View style={styles.hintRow}>
        <View style={styles.hintDot} />
        <Text style={styles.hintText} numberOfLines={2}>
          {hint}
        </Text>
        <Pressable onPress={clear} hitSlop={10}>
          <Text style={styles.clearText}>CLEAR</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 14,
    borderWidth: 3,
    borderColor: palette.line,
    overflow: 'hidden',
    backgroundColor: palette.cream,
  },
  pad: { height: 240, width: '100%' },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: palette.paper2,
    borderTopWidth: 2,
    borderTopColor: palette.line,
  },
  hintDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.red,
  },
  hintText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 11.5,
    color: palette.ink2,
  },
  clearText: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 1.2,
    color: palette.ink2,
  },
});

export default SketchPad;
