import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedback } from '../lib/feedback';
import { hideToast, useStore } from '../lib/store';
import { useTheme } from '../theme';
import { Icon, T, joinSentences } from '../ui';

/** In-app notice: a claim went out, or an adjuster wrote back. */
export function Toast() {
  const toast = useStore((s) => s.toast);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(-220)).current;
  const path = usePathname();
  // Never over the card (an officer may be holding the phone), the camera,
  // a payment or a claim being written. It waits until they're done.
  const busy = /^\/(card|camera|pay|report)/.test(path || '');
  const visible = !!toast && !busy;
  useEffect(() => {
    Animated.spring(y, { toValue: visible ? 0 : -260, useNativeDriver: Platform.OS !== 'web', friction: 9 }).start();
  }, [toast?.id, visible]);
  if (!toast || busy) return null;
  const tone = toast.tone ?? 'info';
  const bg = tone === 'good' ? c.good : tone === 'attention' ? c.amber : c.pine;
  const fg = tone === 'attention' ? c.amberInk : c.bg;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, paddingTop: insets.top + 8, paddingHorizontal: 12, transform: [{ translateY: y }] }}>
      <Pressable
        testID="toast"
        role="alert"
        aria-live="assertive"
        aria-label={joinSentences(toast.title, toast.text, toast.claimId ? 'Tap to open it.' : '')}
        onPress={() => {
          feedback('tap');
          hideToast();
          if (toast.claimId && path !== `/claim/${toast.claimId}`) router.push(`/claim/${toast.claimId}`);
        }}
        style={{
          backgroundColor: bg,
          borderRadius: 20,
          padding: 16,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'flex-start',
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}>
        <View style={{ marginTop: 2 }}>
          <Icon name={tone === 'good' ? 'check' : 'message'} size={26} color={fg} stroke={2.6} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="bodyBold" color={fg}>
            {toast.title}
          </T>
          <T v="small" color={fg} numberOfLines={3}>
            {toast.text}
          </T>
        </View>
        <Pressable role="button" aria-label="Dismiss" onPress={hideToast} hitSlop={12} style={{ padding: 4 }}>
          <Icon name="x" size={22} color={fg} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}
