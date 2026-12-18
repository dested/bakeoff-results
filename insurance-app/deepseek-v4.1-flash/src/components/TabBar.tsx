import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/state/AppContext';
import { AppText } from '@/ui/AppText';
import { Icon, IconName } from '@/ui/Icon';
import { colors, MAX_CONTENT, shadowTab } from '@/ui/theme';
import { tapFeedback } from '@/lib/feedback';
import { dueInLabel, daysUntil, usd } from '@/lib/format';

const TAB_META: Record<
  string,
  { label: string; icon: IconName; iconActive: IconName; testID: string; href: string }
> = {
  index: { label: 'Today', icon: 'home-outline', iconActive: 'home', testID: 'tab-today', href: '/' },
  claims: { label: 'Claims', icon: 'reader-outline', iconActive: 'reader', testID: 'tab-claims', href: '/claims' },
  policy: { label: 'Policy', icon: 'shield-checkmark-outline', iconActive: 'shield-checkmark', testID: 'tab-policy', href: '/policy' },
  bill: { label: 'Bill', icon: 'wallet-outline', iconActive: 'wallet', testID: 'tab-bill', href: '/bill' },
};

export function AppTabBar({ state }: any) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { payment, bill } = useApp();
  const dueDays = daysUntil(bill.dueDate);
  const billBadge = !payment && dueDays <= 14;

  return (
    <View style={styles.outer}>
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {state.routes.map((route: any, index: number) => {
          const focused = state.index === index;
          const meta = TAB_META[route.name] ?? TAB_META.index;
          let a11y = meta.label;
          if (route.name === 'bill') {
            a11y = payment
              ? 'Bill. Paid.'
              : `Bill. ${usd(bill.amount)} ${dueInLabel(dueDays).toLowerCase()}.`;
          }
          return (
            <Pressable
              key={route.key}
              testID={meta.testID}
              accessibilityRole="tab"
              accessibilityLabel={a11y}
              accessibilityState={{ selected: focused }}
              aria-selected={focused}
              onPress={() => {
                void tapFeedback();
                if (!focused) {
                  // Expo Router's Tabs does not always pass the React Navigation
                  // emitter here, so navigate through the router directly.
                  router.navigate(meta.href as any);
                }
              }}
              style={({ pressed }) => [styles.tab, pressed && { opacity: 0.65 }]}
            >
              <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                <Icon name={focused ? meta.iconActive : meta.icon} size={23} color={focused ? colors.pine : colors.inkMuted} />
                {route.name === 'bill' && billBadge ? <View style={styles.dot} /> : null}
              </View>
              <AppText
                variant="tab"
                color={focused ? colors.pine : colors.inkMuted}
                style={focused ? { fontFamily: 'Manrope_800ExtraBold' } : undefined}
              >
                {meta.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    ...shadowTab,
  },
  bar: {
    width: '100%',
    maxWidth: MAX_CONTENT,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingTop: 7,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  iconWrap: {
    width: 46,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.pineSoft,
  },
  dot: {
    position: 'absolute',
    top: 2,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.coral,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
});
