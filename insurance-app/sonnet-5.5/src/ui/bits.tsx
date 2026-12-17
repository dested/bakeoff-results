import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { feedback } from '../lib/feedback';
import { telUrl } from '../lib/format';
import { radius, useTheme } from '../theme';
import { Icon } from './Icon';
import { Pill } from './Layout';
import { useScale } from './scale';
import { T } from './Text';

export function call(phone: string) {
  Linking.openURL(telUrl(phone)).catch(() => {});
}

/** A big, plain, one-purpose button-card for the things people need first */
export function BigAction({
  title,
  sub,
  icon,
  tone,
  onPress,
  testID,
}: {
  title: string;
  sub: string;
  icon: string;
  tone: 'lantern' | 'brand';
  onPress: () => void;
  testID?: string;
}) {
  const t = useTheme();
  const scale = useScale();
  const stack = scale >= 1.45;
  const bg = tone === 'lantern' ? t.lantern : t.brand;
  const fg = tone === 'lantern' ? t.onLantern : t.onBrand;
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={`${title}. ${sub}`}
      onPress={() => {
        feedback.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        backgroundColor: bg,
        borderRadius: radius.xl,
        paddingVertical: 20,
        paddingHorizontal: 18,
        minHeight: 96,
        flexDirection: stack ? 'column' : 'row',
        alignItems: stack ? 'flex-start' : 'center',
        gap: stack ? 10 : 14,
        opacity: pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
        shadowColor: t.shadow,
        shadowOpacity: 1,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 3,
      })}
    >
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: tone === 'lantern' ? 'rgba(27,20,5,0.12)' : 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} color={fg} />
      </View>
      <View style={{ flex: stack ? undefined : 1, gap: 2, alignSelf: 'stretch' }}>
        <T v="heading" color={fg} style={{ fontSize: 24 * Math.min(scale, 1.8), lineHeight: 29 * Math.min(scale, 1.8) }}>
          {title}
        </T>
        <T v="body" color={fg} style={{ opacity: 0.92 }}>
          {sub}
        </T>
      </View>
      {stack ? null : <Icon name="chevron-right" size={30} color={fg} />}
    </Pressable>
  );
}

export function StatusPill({ status, label }: { status: string; label: string }) {
  const tone = status === 'waiting_on_you' ? 'warn' : status === 'paid' || status === 'closed' || status === 'approved' ? 'ok' : 'lake';
  const icon = status === 'waiting_on_you' ? 'alert-circle' : status === 'paid' || status === 'closed' || status === 'approved' ? 'check-circle' : 'progress-clock';
  return <Pill tone={tone as any} icon={icon} label={label} />;
}

export function Avatar({ initials, color, size = 48 }: { initials: string; color: string; size?: number }) {
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <T v="bodyBold" color="#FFFFFF" maxScale={1.4}>
        {initials}
      </T>
    </View>
  );
}

export function goClaim(id: string, tab?: 'progress' | 'messages') {
  router.navigate({ pathname: '/claim/[id]', params: { id, ...(tab ? { tab } : {}) } });
}
