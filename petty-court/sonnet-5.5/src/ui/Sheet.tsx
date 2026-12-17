import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { C } from '@/theme';
import { Tap } from './Tap';

/** Bottom sheet drawn inside the screen (no native Modal, so it behaves the same everywhere). */
export function Sheet({ visible, onClose, children, height = 420, tone = C.paper }: { visible: boolean; onClose: () => void; children: React.ReactNode; height?: number; tone?: string }) {
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(height);
  const o = useSharedValue(0);
  useEffect(() => {
    if (visible) {
      setMounted(true);
      y.value = withSpring(0, { damping: 17, stiffness: 190 });
      o.value = withTiming(1, { duration: 200 });
    } else {
      y.value = withTiming(height, { duration: 220, easing: Easing.in(Easing.cubic) });
      o.value = withTiming(0, { duration: 200 });
      const t = setTimeout(() => setMounted(false), 240);
      return () => clearTimeout(t);
    }
  }, [visible]);
  const pst = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const bst = useAnimatedStyle(() => ({ opacity: o.value }));
  if (!mounted) return null;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 50 }} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(14,6,22,0.72)' }, bst]}>
        <Tap onPress={onClose} film="sheet.close" sound={null} haptic={null} scaleTo={1} wrapStyle={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View
        style={[
          { position: 'absolute', left: 0, right: 0, bottom: 0, height, backgroundColor: tone, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 3, borderBottomWidth: 0, borderColor: C.ink, padding: 18, paddingBottom: 26 },
          pst,
        ]}
      >
        <View style={{ alignSelf: 'center', width: 46, height: 5, borderRadius: 3, backgroundColor: C.ink, opacity: 0.25, marginBottom: 12 }} />
        {children}
      </Animated.View>
    </View>
  );
}
