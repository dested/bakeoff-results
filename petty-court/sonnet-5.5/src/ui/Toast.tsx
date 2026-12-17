import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sfx } from '@/audio';
import { CAST } from '@/data/cast';
import { nameOf } from '@/engine/world';
import type { FeedItem } from '@/store/model';
import { getState, useStore } from '@/store/store';
import { C } from '@/theme';
import { Person } from './Person';
import { useVerdictLock } from './lock';
import { T } from './T';
import { Tap } from './Tap';

/** Friends tap on the glass: new feed items slide in from the top. */
export function ToastHost() {
  const feed = useStore((s) => s.feed);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const seen = useRef<string | null>(feed[0]?.id ?? null);
  const [item, setItem] = useState<FeedItem | null>(null);
  const y = useSharedValue(-160);
  const locked = useVerdictLock();

  const unlockedAt = useRef(0);
  const wasLocked = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (wasLocked.current && !locked) unlockedAt.current = Date.now();
    wasLocked.current = locked;
  }, [locked]);

  const show = (top: FeedItem) => {
    setItem(top);
    sfx.play(top.kind === 'served' ? 'knock' : top.kind === 'nag' ? 'nag' : 'ding', { volume: 0.8 });
    y.value = withSpring(0, { damping: 13, stiffness: 190 });
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      y.value = withTiming(-170, { duration: 260 });
      setTimeout(() => setItem((cur) => (cur?.id === top.id ? null : cur)), 300);
    }, top.kind === 'served' ? 6500 : 4800);
  };

  useEffect(() => {
    const top = feed[0];
    if (locked || !top || top.id === seen.current) return;
    seen.current = top.id;
    if (top.read) return;
    // let the Judge finish his sentence before friends start knocking
    const wait = Math.max(0, 2400 - (Date.now() - unlockedAt.current));
    setTimeout(() => show(top), wait);
  }, [feed, locked]);

  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (!item) return null;
  const s = getState();
  const who = item.who;
  const col = who && who !== 'you' ? CAST[who].color : C.gold;
  const label = item.kind === 'served' ? 'YOU HAVE BEEN SERVED' : item.kind === 'nag' ? 'FOLLOW-UP' : item.kind === 'sentence' ? 'SENTENCE UPDATE' : item.kind === 'appeal' ? 'APPEAL' : item.kind === 'grudge' ? 'THEY REMEMBER' : 'COURT NEWS';
  return (
    <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, top: Math.max(insets.top, 8) + 6, alignItems: 'center', zIndex: 200 }, st]}>
      <Tap
        onPress={() => {
          y.value = withTiming(-170, { duration: 200 });
          if (item.caseId) router.push(`/case/${item.caseId}`);
        }}
        sound={null}
        haptic={null}
        style={{ width: '94%', maxWidth: 440 }}
      >
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.paper, borderRadius: 18, borderWidth: 3, borderColor: C.ink, padding: 10, boxShadow: `0px 5px 0px 0px ${C.ink}` }}>
          {who ? (
            <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: col, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Person id={who} size={46} mood={item.kind === 'served' ? 'smug' : 'neutral'} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <T f="display" size={11} color={C.red2} lh={13} ls={0.5}>
              {label}{who ? ` · ${nameOf(s, who).toUpperCase()}` : ''}
            </T>
            <T f="uiBold" size={14} color={C.ink} lh={18} numberOfLines={3}>
              {item.text}
            </T>
          </View>
        </View>
      </Tap>
    </Animated.View>
  );
}
