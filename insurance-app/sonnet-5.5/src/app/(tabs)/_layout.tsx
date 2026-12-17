import React from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../ui/TabBar';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props: any) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="card" options={{ title: 'Card' }} />
      <Tabs.Screen name="claims" options={{ title: 'Claims' }} />
      <Tabs.Screen name="policy" options={{ title: 'Coverage' }} />
      <Tabs.Screen name="bill" options={{ title: 'Bill' }} />
    </Tabs>
  );
}
