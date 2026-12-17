import React, { useEffect, useRef } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Wordmark } from '@/art/Logo';
import { PlumPattern } from '@/art/Pattern';
import { haptics, sfx } from '@/audio';
import { C } from '@/theme';
import { Slam } from './Slam';
import { T } from './T';
import { Tap } from './Tap';

/** The curtain: a gavel bang, the name, one line of attitude. Tap to skip. */
export function Splash({ onDone, hold = 1750 }: { onDone: () => void; hold?: number }) {
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 480);
  const o = useSharedValue(1);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    o.value = withTiming(0, { duration: 260 });
    setTimeout(onDone, 280);
  };
  useEffect(() => {
    const t1 = setTimeout(() => {
      sfx.play('gavel');
      haptics.heavy();
    }, 380);
    const t2 = setTimeout(finish, hold);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 1000, backgroundColor: C.plum0 }, st]}>
      <PlumPattern />
      <Tap onPress={finish} sound={null} haptic={null} scaleTo={1} wrapStyle={{ flex: 1 }} style={{ flex: 1 }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 }}>
          <Slam from={2.6} rot={-3} delay={150}>
            <Wordmark width={Math.min(W - 40, 360)} />
          </Slam>
          <Slam from={1.3} rot={0} delay={700} style={{ marginTop: 14 }}>
            <T f="marker" size={15} color={C.gold} center>
              the court for crimes too small for a real court
            </T>
          </Slam>
        </View>
      </Tap>
    </Animated.View>
  );
}
