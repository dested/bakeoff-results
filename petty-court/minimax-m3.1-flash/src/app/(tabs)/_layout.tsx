import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Icon, { type IconName } from '@/components/icons';
import { palette, fonts } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';

type TabDef = { name: string; title: string; icon: IconName; color: string };

const TABS: TabDef[] = [
  { name: 'index', title: 'Docket', icon: 'docket', color: palette.gold },
  { name: 'serve', title: 'Serve', icon: 'chains', color: palette.red },
  { name: 'record', title: 'Record', icon: 'ledger', color: palette.green },
  { name: 'pal', title: 'The Pal', icon: 'pal', color: palette.blue },
];

function TabBar({ state, emitter, navigateToTab }: any) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.inner}>
        {TABS.map((tab, i) => {
          const focused = state.index === i;
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              onPress={() => {
                playSound('tap', { volume: 0.7 });
                void haptic('tick');
                const route = state?.routes?.find((r: any) => r.name === tab.name);
                const event = emitter?.emit?.({
                  type: 'tabPress',
                  target: route?.key ?? tab.name,
                  canPreventDefault: true,
                });
                if (focused || event?.defaultPrevented) return;
                if (typeof navigateToTab === 'function' && route) {
                  navigateToTab(route.key);
                } else {
                  router.navigate(tab.name === 'index' ? '/' : `/${tab.name}` as any);
                }
              }}
              style={styles.item}
            >
              <View
                style={[
                  styles.pill,
                  focused && { backgroundColor: tab.color, borderColor: palette.line },
                ]}
              >
                <Icon
                  name={tab.icon}
                  size={20}
                  color={focused ? palette.ink : palette.mute}
                  strokeWidth={2.4}
                />
              </View>
              <Text
                style={[
                  styles.label,
                  { color: focused ? tab.color : palette.mute },
                ]}
                numberOfLines={1}
              >
                {tab.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.ink },
        animation: Platform.OS === 'web' ? 'none' : 'shift',
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: palette.ink2,
    borderTopWidth: 3,
    borderTopColor: palette.ink,
    paddingTop: 8,
  },
  inner: {
    flexDirection: 'row',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    justifyContent: 'space-around',
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 6,
    flex: 1,
  },
  pill: {
    width: 44,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  label: {
    fontFamily: fonts.bodyBlack,
    fontSize: 9.5,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
