import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { palette, fonts, space } from '@/core/theme';

export function VerdictStamp({
  guilty,
  run,
  size = 'lg',
}: {
  guilty: boolean;
  run: number;
  size?: 'lg' | 'sm';
}) {
  const scale = useRef(new Animated.Value(2.6)).current;
  const rot = useRef(new Animated.Value(-18)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    scale.setValue(2.6);
    rot.setValue(-18);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: Platform.OS !== 'web',
        speed: 11,
        bounciness: 9,
      }),
      Animated.timing(rot, {
        toValue: -5,
        duration: 320,
        easing: Easing.out(Easing.back(2)),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
    Animated.sequence([
      Animated.delay(120),
      Animated.timing(shake, { toValue: 1, duration: 60, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shake, { toValue: -1, duration: 60, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shake, { toValue: 0.6, duration: 50, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [run, scale, rot, shake]);

  const color = guilty ? palette.red : palette.green;
  const big = size === 'lg';

  return (
    <Animated.View
      style={{
        transform: [
          { scale },
          { rotate: rot.interpolate({ inputRange: [-18, 0], outputRange: ['-18deg', '-5deg'] }) },
          {
            translateX: shake.interpolate({
              inputRange: [-1, 1],
              outputRange: [-5, 5],
            }),
          },
        ],
      }}
    >
      <View style={[styles.stamp, { borderColor: color, paddingVertical: big ? space(2) : space(1) }]}>
        <Text
          style={[
            styles.text,
            { color, fontSize: big ? (guilty ? 58 : 41) : guilty ? 28 : 20 },
          ]}
        >
          {guilty ? 'GUILTY' : 'NOT GUILTY'}
        </Text>
        <View style={[styles.inner, { borderColor: color }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    borderWidth: 6,
    borderRadius: 10,
    paddingHorizontal: space(4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  inner: {
    position: 'absolute',
    left: 7,
    right: 7,
    top: 7,
    bottom: 7,
    borderWidth: 2,
    borderRadius: 5,
    opacity: 0.55,
  },
  text: {
    fontFamily: fonts.display,
    letterSpacing: 2,
    textAlign: 'center',
  },
});

export default VerdictStamp;
