import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS, PALETTE } from '@/src/theme/tokens';
import { useAppStore } from '@/src/state/AppStore';

export default function TabsLayout() {
  const { state, fs } = useAppStore();
  const insets = useSafeAreaInsets();

  const waitingOnCustomerCount = state.claims.filter((c) => c.waitingOn === 'customer').length;
  const claimsBadgeCount = waitingOnCustomerCount + state.outbox.length;
  const billDue = state.billing.status === 'due';

  const bottomPad = Math.max(insets.bottom, Platform.OS === 'web' ? 10 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: PALETTE.pineDeep,
        tabBarInactiveTintColor: PALETTE.inkMuted,
        tabBarStyle: {
          backgroundColor: PALETTE.birchElevated,
          borderTopWidth: 1.5,
          borderTopColor: PALETTE.birchBorder,
          minHeight: 72 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad + 4,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.bodySemiBold,
          fontSize: Math.min(fs(12.5), 14.5),
          marginTop: 2,
        },
        tabBarItemStyle: {
          minHeight: 54,
          paddingVertical: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarButtonTestID: 'tab-home',
          tabBarAccessibilityLabel: 'Home tab',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={24}
              color={typeof color === 'string' ? color : PALETTE.pineDeep}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="claims"
        options={{
          title: 'Claims',
          tabBarButtonTestID: 'tab-claims',
          tabBarAccessibilityLabel:
            claimsBadgeCount > 0
              ? `Claims tab. ${claimsBadgeCount} item needs attention`
              : 'Claims tab',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Ionicons
                name={focused ? 'document-text' : 'document-text-outline'}
                size={24}
                color={typeof color === 'string' ? color : PALETTE.pineDeep}
              />
              {claimsBadgeCount > 0 ? (
                <View style={styles.badge} accessibilityElementsHidden>
                  <Text allowFontScaling={false} style={styles.badgeText}>
                    {claimsBadgeCount}
                  </Text>
                </View>
              ) : null}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="coverage"
        options={{
          title: 'Coverage',
          tabBarButtonTestID: 'tab-coverage',
          tabBarAccessibilityLabel: 'Am I covered? Coverage guide tab',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'compass' : 'compass-outline'}
              size={24}
              color={typeof color === 'string' ? color : PALETTE.pineDeep}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="billing"
        options={{
          title: 'Billing',
          tabBarButtonTestID: 'tab-billing',
          tabBarAccessibilityLabel: billDue ? 'Billing tab. Bill due in 6 days' : 'Billing tab',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWrap}>
              <Ionicons
                name={focused ? 'receipt' : 'receipt-outline'}
                size={24}
                color={typeof color === 'string' ? color : PALETTE.pineDeep}
              />
              {billDue ? <View style={styles.dot} accessibilityElementsHidden /> : null}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    position: 'relative',
    width: 30,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: PALETTE.lantern,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: PALETTE.birchElevated,
  },
  badgeText: {
    fontFamily: FONTS.bodyBold,
    color: '#FFFDF9',
    fontSize: 11,
  },
  dot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: PALETTE.ochre,
    borderWidth: 1.5,
    borderColor: PALETTE.birchElevated,
  },
});
