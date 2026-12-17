import React from 'react';
import { Tabs } from 'expo-router';
import { Dock } from '@/components/Dock';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <Dock {...props} />}
      backBehavior="history"
    >
      <Tabs.Screen name="index" options={{ title: 'Docket' }} />
      <Tabs.Screen name="record" options={{ title: 'Record' }} />
    </Tabs>
  );
}
