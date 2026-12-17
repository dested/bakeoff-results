import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, Platform, View } from 'react-native';

import { palette } from '@/core/theme';

type Piece = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  drift: number;
  delay: number;
  dur: number;
};

const COLORS = [palette.red, palette.gold, palette.green, palette.blue, palette.plum, palette.cream];

export function Confetti({
  run,
  count = 40,
  originY = 0.42,
}: {
  run: number;
  count?: number;
  originY?: number;
}) {
  const { width, height } = Dimensions.get('window');
  const progress = useRef(new Animated.Value(0)).current;

  const pieces = useMemo<Piece[]>(() => {
    const out: Piece[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 0.45 + Math.random() * 0.7;
      out.push({
        x: width * 0.5 + (Math.random() - 0.5) * width * 0.3,
        y: height * originY,
        w: 6 + Math.random() * 9,
        h: 9 + Math.random() * 14,
        color: COLORS[i % COLORS.length],
        rot: Math.random() * 360,
        drift: Math.cos(angle) * speed,
        delay: Math.random() * 300,
        dur: 1500 + Math.random() * 1200,
      });
    }
    return out;
  }, [count, width, height, originY]);

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 3000,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [run, progress]);

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}
    >
      {pieces.map((p, i) => {
        const dx = p.drift * width * 0.8;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: p.x,
              top: p.y,
              width: p.w,
              height: p.h,
              backgroundColor: p.color,
              borderRadius: 2,
              opacity: progress.interpolate({
                inputRange: [0, 0.72, 1],
                outputRange: [0, 1, 0],
              }),
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, dx],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, height * 0.6],
                  }),
                },
                {
                  rotate: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${p.rot + 520}deg`],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

export default Confetti;
