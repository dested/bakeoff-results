import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { palette, fonts } from '@/core/theme';

export function Ticker({
  items,
  color = palette.gold,
  bg = palette.ink2,
  height = 30,
}: {
  items: string[];
  color?: string;
  bg?: string;
  height?: number;
}) {
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const text = items.join('   •   ');

  useEffect(() => {
    if (!width) return;
    x.setValue(0);
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: 1,
        duration: Math.max(9000, width * 26),
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [width, x]);

  return (
    <View style={[styles.wrap, { backgroundColor: bg, height }]}>
      <Animated.View
        style={{
          flexDirection: 'row',
          transform: [
            {
              translateX: x.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -width],
              }),
            },
          ],
        }}
      >
        <Text
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={[styles.text, { color }]}
          numberOfLines={1}
        >
          {text}
          {'   •   '}
        </Text>
        <Text style={[styles.text, { color }]} numberOfLines={1}>
          {text}
          {'   •   '}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    justifyContent: 'center',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: palette.ink,
  },
  text: {
    fontFamily: fonts.bodyBold,
    fontSize: 11.5,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
});
