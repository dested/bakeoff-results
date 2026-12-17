import React from 'react';
import { Tabs } from 'expo-router';
import { BottomCourtBar } from '../../components/BottomCourtBar';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, lazy: false }}
      tabBar={(props) => <BottomCourtBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Docket' }} />
      <Tabs.Screen name="sentences" options={{ title: 'Sentences' }} />
      <Tabs.Screen name="records" options={{ title: 'Records' }} />
    </Tabs>
  );
}
