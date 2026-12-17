import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/art/Icons';
import { Press, Txt } from './kit';
import { C } from './theme';

/** Bottom bar: Docket · FILE · Record */
export function TabBar({ active }: { active: 'docket' | 'record' }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingBottom: insets.bottom + 10,
        paddingTop: 10,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'flex-end',
        backgroundColor: C.paper,
        borderTopWidth: 2.5,
        borderColor: C.ink,
      }}>
      <Tab label="Docket" icon="docket" on={active === 'docket'} onPress={() => active !== 'docket' && router.replace('/')} filmId="tab-docket" />
      <View style={{ flex: 1.2, alignItems: 'center', marginTop: -34 }}>
        <Press
          onPress={() => router.push('/file')}
          filmId="tab-file"
          color={C.red}
          radius={40}
          shadow={4}
          sound="gavel"
          hapticKind="medium"
          faceStyle={{ width: 78, height: 78, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gavel" size={36} color={C.white} strokeWidth={2.6} />
        </Press>
        <Txt v="black" size={11} upper spacing={1.2} style={{ marginTop: 2 }}>
          Sue
        </Txt>
      </View>
      <Tab label="Record" icon="record" on={active === 'record'} onPress={() => active !== 'record' && router.replace('/record')} filmId="tab-record" />
    </View>
  );
}

function Tab({ label, icon, on, onPress, filmId }: { label: string; icon: 'docket' | 'record'; on: boolean; onPress: () => void; filmId: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Press onPress={onPress} filmId={filmId} color={on ? C.ink : C.paper} shadow={on ? 0 : 0} border={on ? 2.5 : 0} radius={16} sound="tap2" hapticKind="select" faceStyle={{ paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', flexDirection: 'row', gap: 8 }}>
        <Icon name={icon} size={22} color={on ? C.mustard : C.ink} strokeWidth={2.4} />
        <Txt v="black" size={14} color={on ? C.paper : C.ink}>
          {label}
        </Txt>
      </Press>
    </View>
  );
}
