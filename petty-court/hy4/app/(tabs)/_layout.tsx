import { Tabs } from 'expo-router';
import React from 'react';
import { CourtTabBar } from '../../src/ui';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <CourtTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="sheet" />
      <Tabs.Screen name="file" />
      <Tabs.Screen name="ledger" />
    </Tabs>
  );
}
