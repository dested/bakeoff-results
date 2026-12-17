/** A short note that slides in at the top when something happens elsewhere in the app. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, useColors } from '../theme';
import { Icon, IconName } from './icons';
import { announce, Press, T } from './kit';

export interface ToastSpec {
  id?: string;
  icon: IconName;
  title: string;
  detail?: string;
  tone?: 'good' | 'plain' | 'warn';
  onPress?: () => void;
  ms?: number;
}

let push: ((t: ToastSpec) => void) | null = null;

export function toast(t: ToastSpec) {
  announce(t.detail ? `${t.title}. ${t.detail}` : t.title);
  push?.(t);
}

export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [t, setT] = useState<ToastSpec | null>(null);
  const y = useRef(new Animated.Value(-160)).current;
  const timer = useRef<any>(null);

  useEffect(() => {
    push = (spec) => {
      clearTimeout(timer.current);
      setT(spec);
      y.setValue(-160);
      Animated.spring(y, { toValue: 0, useNativeDriver: Platform.OS !== 'web', friction: 9, tension: 70 }).start();
      timer.current = setTimeout(() => {
        Animated.timing(y, { toValue: -200, duration: 260, useNativeDriver: Platform.OS !== 'web' }).start(() => setT(null));
      }, spec.ms ?? 5200);
    };
    return () => {
      push = null;
      clearTimeout(timer.current);
    };
  }, [y]);

  if (!t) return null;
  const fg = t.tone === 'good' ? c.good : t.tone === 'warn' ? c.warn : c.text;
  const bg = t.tone === 'good' ? c.goodSoft : t.tone === 'warn' ? c.warnSoft : c.raised;
  const body = (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center',
        backgroundColor: bg,
        borderColor: fg,
        borderWidth: 2,
        borderRadius: radius.l,
        padding: 14,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
    >
      <Icon name={t.icon} size={30} color={fg} strokeWidth={2.2} />
      <View style={{ flex: 1 }}>
        <T v="bold" color={fg}>
          {t.title}
        </T>
        {t.detail ? <T v="small">{t.detail}</T> : null}
      </View>
      {t.onPress ? <Icon name="chevron-right" size={24} color={fg} /> : null}
    </View>
  );
  return (
    <Animated.View
      testID="toast"
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 12, right: 12, top: insets.top + 10, transform: [{ translateY: y }], zIndex: 50, maxWidth: 596, alignSelf: 'center' }}
    >
      {t.onPress ? (
        <Press testID="toast-open" onPress={t.onPress} label={`${t.title}. ${t.detail ?? ''}`} style={{ borderRadius: radius.l }}>
          {body}
        </Press>
      ) : (
        body
      )}
    </Animated.View>
  );
}
