import { Animated, StyleSheet, View, ViewProps } from 'react-native';
import React from 'react';
import { theme } from '../lib/theme';

type Props = {
  active: boolean;
  x?: number;
  y?: number;
  size?: number;
} & ViewProps;

export function Tap({ active, x, y, size = 34, style, ...rest }: Props) {
  const pulse = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (!active) {
      pulse.setValue(0);
      return;
    }
    pulse.setValue(0);
    Animated.timing(pulse, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start();
  }, [active, pulse]);

  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] });
  const r = pulse.interpolate({ inputRange: [0, 1], outputRange: [size, size * 3.4] });

  if (!active) return null;
  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          left: x,
          top: y,
          width: r,
          height: r,
          marginLeft: -r / 2,
          marginTop: -r / 2,
          opacity,
        },
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: theme.gold,
    borderRadius: 999,
    overflow: 'hidden',
    zIndex: 2000,
    pointerEvents: 'none',
  },
});
