/** Tap a photo to see it large. One viewer for the whole app, mounted at the root. */
import React, { useRef, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press, T } from './kit';
import { useDialogFocus } from './dialog';

interface Shown {
  uri: string;
  label: string;
}

let current: Shown | null = null;
const listeners = new Set<() => void>();

export function showPhoto(uri: string, label: string) {
  current = { uri, label };
  listeners.forEach((l) => l());
}

function close() {
  current = null;
  listeners.forEach((l) => l());
}

export function PhotoViewer() {
  const insets = useSafeAreaInsets();
  const shown = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => current,
    () => null,
  );
  if (!shown) return null;
  return <Viewer shown={shown} top={insets.top} bottom={insets.bottom} />;
}

function Viewer({ shown, top, bottom }: { shown: Shown; top: number; bottom: number }) {
  const closeRef = useRef<any>(null);
  useDialogFocus(closeRef, close);
  const insets = { top, bottom };
  return (
    <View
      testID="photo-viewer"
      accessibilityViewIsModal
      {...(Platform.OS === 'web' ? ({ role: 'dialog', 'aria-modal': true, 'aria-label': shown.label } as any) : {})}
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#050A08', zIndex: 90, paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 14) + 6, paddingHorizontal: 10, gap: 10 }}
    >
      <View style={{ flex: 1 }}>
        <Image source={{ uri: shown.uri }} style={{ flex: 1 }} contentFit="contain" accessible accessibilityLabel={shown.label} />
      </View>
      <T v="small" center color="#C9D3C8">
        {shown.label}
      </T>
      <Press pressRef={closeRef} testID="photo-close" onPress={close} label="Close the photo" style={{ minHeight: 62, borderRadius: 22, backgroundColor: '#F6F0E3', alignItems: 'center', justifyContent: 'center', maxWidth: 600, width: '100%', alignSelf: 'center' }}>
        <T v="button" color="#0B0F0C">
          Close
        </T>
      </Press>
    </View>
  );
}
