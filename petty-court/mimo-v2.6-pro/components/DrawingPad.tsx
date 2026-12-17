import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from '../lib/theme';

export function DrawingPad({
  strokes,
  onChange,
  height = 180,
  readOnly = false,
  ink = colors.ink,
  bg = colors.cream,
}: {
  strokes: number[][];
  onChange?: (next: number[][]) => void;
  height?: number;
  readOnly?: boolean;
  ink?: string;
  bg?: string;
}) {
  const [live, setLive] = useState<number[]>([]);
  const liveRef = useRef<number[]>([]);
  const [size, setSize] = useState({ w: 300, h: height });

  const onChangeRef = useRef(onChange);
  const strokesRef = useRef(strokes);
  const readOnlyRef = useRef(readOnly);
  useEffect(() => {
    onChangeRef.current = onChange;
    strokesRef.current = strokes;
    readOnlyRef.current = readOnly;
  }, [onChange, strokes, readOnly]);

  /* eslint-disable react-hooks/refs */
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !readOnlyRef.current,
        onMoveShouldSetPanResponder: () => !readOnlyRef.current,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          liveRef.current = [locationX, locationY];
          setLive([...liveRef.current]);
        },
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          const last = liveRef.current;
          const lx = last[last.length - 2];
          const ly = last[last.length - 1];
          if (lx === undefined || Math.hypot(locationX - lx, locationY - ly) > 2) {
            liveRef.current.push(locationX, locationY);
            setLive([...liveRef.current]);
          }
        },
        onPanResponderRelease: () => {
          const cur = liveRef.current;
          if (cur.length >= 4) onChangeRef.current?.([...strokesRef.current, cur]);
          liveRef.current = [];
          setLive([]);
        },
        onPanResponderTerminate: () => {
          liveRef.current = [];
          setLive([]);
        },
      }),
    []
  );
  /* eslint-enable react-hooks/refs */

  const toPath = (pts: number[]) => {
    if (pts.length < 4) return '';
    let d = `M ${pts[0]} ${pts[1]}`;
    for (let i = 2; i < pts.length - 2; i += 2) {
      const x = pts[i];
      const y = pts[i + 1];
      const nx = pts[i + 2];
      const ny = pts[i + 3];
      d += ` Q ${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
    }
    return d;
  };

  return (
    <View
      style={[styles.wrap, { height, backgroundColor: bg }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...pan.panHandlers}
    >
      <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
        {strokes.map((s, i) => (
          <Path key={`s-${i}`} d={toPath(s)} stroke={ink} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {live.length >= 4 ? (
          <Path d={toPath(live)} stroke={ink} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
      </Svg>
      {strokes.length === 0 && live.length < 4 ? (
        <View pointerEvents="none" style={styles.hint}>
          <Text style={styles.hintText}>draw the crime with your finger</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    overflow: 'hidden',
  },
  hint: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintText: {
    fontFamily: fonts.bodyMed,
    fontSize: 13,
    color: colors.parchmentDeep,
    letterSpacing: 0.4,
  },
});
