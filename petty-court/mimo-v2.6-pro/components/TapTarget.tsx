import React, { useEffect, useRef } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { setTapTarget } from '../lib/taps';

type Measurable = {
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void;
};

export function TapTarget({
  id,
  children,
  style,
}: {
  id: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const ref = useRef<Measurable | null>(null);

  useEffect(() => {
    const sample = () => {
      const node = ref.current;
      if (node && typeof node.measureInWindow === 'function') {
        node.measureInWindow((x: number, y: number, w: number, h: number) => {
          if (w > 0 && h > 0) setTapTarget(id, x + w / 2, y + h / 2);
        });
      }
    };
    const t = setInterval(sample, 200);
    const first = setTimeout(sample, 60);
    sample();
    return () => {
      clearInterval(t);
      clearTimeout(first);
    };
  }, [id]);

  return (
    <View ref={ref as never} style={style}>
      {children}
    </View>
  );
}
