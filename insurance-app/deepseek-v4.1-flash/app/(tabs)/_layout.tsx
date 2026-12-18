import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { AppTabBar } from '@/components/TabBar';
import { colors, MAX_CONTENT } from '@/ui/theme';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bgDeep }}>
      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: MAX_CONTENT,
          alignSelf: 'center',
          backgroundColor: colors.bg,
        }}
      >
        <Tabs
          tabBar={(props: any) => <AppTabBar {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.bg },
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Today' }} />
          <Tabs.Screen name="claims" options={{ title: 'Claims' }} />
          <Tabs.Screen name="policy" options={{ title: 'Policy' }} />
          <Tabs.Screen name="bill" options={{ title: 'Bill' }} />
        </Tabs>
      </View>
    </View>
  );
}
