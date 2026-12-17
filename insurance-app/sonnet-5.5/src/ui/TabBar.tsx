import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedback } from '../lib/feedback';
import { dayDiff } from '../lib/format';
import { unreadFor, useStore } from '../lib/store';
import { night, radius, useTheme } from '../theme';
import { Icon } from './Icon';
import { T } from './Text';
import { MAX_W } from './Layout';

const TABS: Record<string, { label: string; icon: string; iconOn: string }> = {
  index: { label: 'Home', icon: 'home-variant-outline', iconOn: 'home-variant' },
  card: { label: 'Card', icon: 'card-account-details-outline', iconOn: 'card-account-details' },
  claims: { label: 'Claims', icon: 'clipboard-text-outline', iconOn: 'clipboard-text' },
  policy: { label: 'Coverage', icon: 'umbrella-outline', iconOn: 'umbrella' },
  bill: { label: 'Bill', icon: 'receipt-text-outline', iconOn: 'receipt-text' },
};

export function TabBar({ state, emitter, navigateToTab }: any) {
  const t0 = useTheme();
  const cardTheme = useStore((s) => s.settings.cardTheme);
  const onCard = state.routes[state.index]?.name === 'card' && cardTheme !== 'light';
  const t = onCard ? { ...night, brandSoft: '#1C3A30', brand: '#48B08B', heading: '#FFFFFF', inkSoft: '#C5D3CC', surface: '#0B1311', line: '#2B3D36', danger: t0.scheme === 'dark' ? t0.danger : '#FF9A84', onDanger: '#2A0A04' } : t0;
  const insets = useSafeAreaInsets();
  const me = useStore((s) => s.me);
  const queueN = useStore((s) => s.queue.length);
  const s = useStore((x) => x);
  const claimsAttention = me.claims.filter((c) => c.waitingOn === 'you' || unreadFor(c, s) > 0).length + queueN;
  const billSoon = me.bill.status === 'due' && dayDiff(me.bill.dueDate) <= 7;

  return (
    <View role="tablist" style={{ backgroundColor: t.surface, borderTopWidth: 1.5, borderTopColor: t.line, paddingBottom: insets.bottom }}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 4, paddingTop: 6, paddingBottom: 6 }}>
        {state.routes.map((route: any, index: number) => {
          const info = TABS[route.name];
          if (!info) return null;
          const focused = state.index === index;
          const badge = route.name === 'claims' ? claimsAttention : 0;
          const dot = route.name === 'bill' && billSoon;
          const label = badge
            ? `${info.label}, ${badge} need${badge === 1 ? 's' : ''} your attention`
            : dot
              ? `${info.label}, due soon`
              : info.label;
          return (
            <Pressable
              key={route.key}
              testID={`tab-${route.name}`}
              role="tab"
              aria-selected={focused}
              aria-label={label}
              onPress={() => {
                feedback.tap();
                const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
              }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 60,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                borderRadius: radius.md,
                paddingVertical: 4,
                backgroundColor: focused ? t.brandSoft : 'transparent',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <View>
                <Icon name={focused ? info.iconOn : info.icon} size={28} color={focused ? t.brand : t.inkSoft} />
                {badge > 0 ? (
                  <View
                    style={{ position: 'absolute', top: -4, right: -10, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: t.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}
                  >
                    <T v="tiny" color={t.onDanger} maxScale={1.2} style={{ fontFamily: undefined, fontWeight: '700' }}>
                      {String(badge)}
                    </T>
                  </View>
                ) : dot ? (
                  <View style={{ position: 'absolute', top: -2, right: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: t.lantern, borderWidth: 2, borderColor: t.surface }} />
                ) : null}
              </View>
              <T v="tiny" maxScale={1.45} color={focused ? t.heading : t.inkSoft} style={{ fontFamily: undefined, fontWeight: focused ? '700' : '500' }} numberOfLines={1}>
                {info.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
