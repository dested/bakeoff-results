import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { Judge, type JudgePose } from '@/art/Judge';
import { sfx } from '@/audio/sfx';
import { ND, Txt } from './kit';
import { BORDER, C } from './theme';

/** Judge Roo with a speech bubble whose text types itself out. */
export function JudgeSays({ text, pose = 'idle', size = 64, dark, typing = true }: { text: string; pose?: JudgePose; size?: number; dark?: boolean; typing?: boolean }) {
  const [shown, setShown] = useState(typing ? '' : text);
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!typing) {
      setShown(text);
      return;
    }
    let i = 0;
    setShown('');
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
      Animated.timing(hop, { toValue: 0, duration: 200, easing: Easing.bounce, useNativeDriver: ND }),
    ]).start();
    const id = setInterval(() => {
      i += 2;
      setShown(text.slice(0, i));
      if (i % 6 === 0) sfx('type', { volume: 0.35 });
      if (i >= text.length) clearInterval(id);
    }, 22);
    return () => clearInterval(id);
  }, [text, typing, hop]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }] }}>
        <Judge size={size} pose={pose} />
      </Animated.View>
      <View style={{ flex: 1, marginBottom: size * 0.18 }}>
        <View
          style={{
            backgroundColor: dark ? C.stage2 : C.card,
            borderWidth: BORDER,
            borderColor: dark ? C.paper : C.ink,
            borderRadius: 18,
            borderBottomLeftRadius: 4,
            paddingHorizontal: 14,
            paddingVertical: 10,
          }}>
          <Txt v="bold" size={17} lh={22} color={dark ? C.paper : C.ink}>
            {shown}
            <Txt v="bold" size={17} color="transparent">
              {text.slice(shown.length)}
            </Txt>
          </Txt>
        </View>
      </View>
    </View>
  );
}
