import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { C, F } from '@/lib/theme';
import { useStore } from '@/lib/store';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type TabButtonProps = {
  onPress?: unknown;
  accessibilityState?: { selected?: boolean };
};

function makeTabButton(nativeID: string, icon: IconName, activeIcon: IconName, label: string, badge?: boolean) {
  return function TabButton(props: TabButtonProps) {
    const { onPress, accessibilityState } = props;
    const press = onPress as (() => void) | undefined;
    const { fs } = useStore();
    const selected = !!accessibilityState?.selected;
    return (
      <Pressable
        nativeID={nativeID}
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={badge ? `${label}, needs your attention` : label}
        accessibilityState={{ selected }}
        style={({ pressed }) => ({
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 62,
          opacity: pressed ? 0.65 : 1,
          gap: 3,
        })}
      >
        <View>
          <MaterialCommunityIcons
            name={selected ? activeIcon : icon}
            size={fs(24)}
            color={selected ? C.pine : C.inkFaint}
          />
          {badge ? (
            <View
              style={{
                position: 'absolute',
                top: -3,
                right: -7,
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: C.amber,
                borderWidth: 2,
                borderColor: C.card,
              }}
            />
          ) : null}
        </View>
        <Text
          style={{
            fontSize: fs(11.5),
            fontWeight: selected ? '800' : '600',
            color: selected ? C.pine : C.inkFaint,
            fontFamily: F.body,
          }}
        >
          {label}
        </Text>
        {selected ? (
          <View
            style={{
              position: 'absolute',
              bottom: 3,
              width: 18,
              height: 3,
              borderRadius: 2,
              backgroundColor: C.marigold,
            }}
          />
        ) : null}
      </Pressable>
    );
  };
}

export default function TabLayout() {
  const { claims } = useStore();
  const waitingOnYou = claims.some((c) => c.serverStatus === 'waiting_you');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          borderTopWidth: 1.5,
          height: 70,
          paddingBottom: 8,
        },
        sceneStyle: { backgroundColor: C.paper },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarButton: makeTabButton('film-tab-home', 'home-outline', 'home', 'Home'),
        }}
      />
      <Tabs.Screen
        name="card"
        options={{
          title: 'Card',
          tabBarButton: makeTabButton(
            'film-tab-card',
            'card-account-details-outline',
            'card-account-details',
            'Card'
          ),
        }}
      />
      <Tabs.Screen
        name="claims"
        options={{
          title: 'Claims',
          tabBarButton: makeTabButton(
            'film-tab-claims',
            'clipboard-text-outline',
            'clipboard-text',
            'Claims',
            waitingOnYou
          ),
        }}
      />
      <Tabs.Screen
        name="coverage"
        options={{
          title: 'Coverage',
          tabBarButton: makeTabButton('film-tab-coverage', 'umbrella-outline', 'umbrella', 'Coverage'),
        }}
      />
      <Tabs.Screen
        name="bill"
        options={{
          title: 'Bill',
          tabBarButton: makeTabButton('film-tab-bill', 'receipt', 'receipt', 'Bill'),
        }}
      />
    </Tabs>
  );
}