import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, type StyleProp, type ViewStyle, type View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptics, sfx, type SfxName } from '@/audio';
import { registerTarget } from '@/film/registry';

export interface TapProps {
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle> | ((pressed: boolean) => StyleProp<ViewStyle>);
  children?: React.ReactNode | ((pressed: boolean) => React.ReactNode);
  sound?: SfxName | null;
  haptic?: 'tap' | 'select' | 'thud' | 'heavy' | 'success' | null;
  scaleTo?: number;
  disabled?: boolean;
  film?: string; // id the autopilot can tap
  hitSlop?: number;
  wrapStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Tap({
  onPress, onLongPress, style, children, sound = 'tap', haptic = 'tap', scaleTo = 0.94, disabled, film, hitSlop = 6, accessibilityLabel, wrapStyle,
}: TapProps) {
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);
  const ref = useRef<View>(null);
  const cb = useRef({ onPress, sound, haptic, disabled });
  cb.current = { onPress, sound, haptic, disabled };

  const fire = useCallback(() => {
    const c = cb.current;
    if (c.disabled) return;
    if (c.sound) sfx.play(c.sound);
    if (c.haptic) haptics[c.haptic]();
    c.onPress?.();
  }, []);

  const flash = useCallback(() => {
    setPressed(true);
    scale.value = withSpring(scaleTo, { damping: 14, stiffness: 520 });
    setTimeout(() => {
      setPressed(false);
      scale.value = withSpring(1, { damping: 7, stiffness: 340, mass: 0.7 });
    }, 140);
  }, [scale, scaleTo]);

  useEffect(() => {
    if (!film) return;
    return registerTarget(film, {
      measure: () =>
        new Promise((res) => {
          const n = ref.current;
          if (!n || !(n as any).measureInWindow) return res(null);
          (n as any).measureInWindow((x: number, y: number, w: number, h: number) => res(w || h ? { x, y, w, h } : null));
        }),
      press: () => {
        flash();
        setTimeout(fire, 90);
      },
    });
  }, [film, flash, fire]);

  const aStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const resolvedStyle = typeof style === 'function' ? style(pressed) : style;

  return (
    <Pressable
      ref={ref as any}
      style={wrapStyle}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        setPressed(true);
        scale.value = withSpring(scaleTo, { damping: 14, stiffness: 520 });
      }}
      onPressOut={() => {
        setPressed(false);
        scale.value = withSpring(1, { damping: 7, stiffness: 340, mass: 0.7 });
      }}
      onPress={fire}
      onLongPress={onLongPress}
    >
      <Animated.View style={[aStyle, resolvedStyle]}>{typeof children === 'function' ? children(pressed) : children}</Animated.View>
    </Pressable>
  );
}
