import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, OUTLINE } from '@/theme';
import { Icon, type IconName } from '@/art';
import { Press, T } from './kit';
import { needsYou } from '@/engine/sim';
import { S } from '@/engine/store';

function Tab({ icon, text, on, onPress, badge, filmId }: { icon: IconName; text: string; on: boolean; onPress: () => void; badge?: number; filmId: string }) {
  return (
    <Press onPress={onPress} sound="pop" hap="select" filmId={filmId} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 10, borderRadius: 18, backgroundColor: on ? C.yellow : 'transparent', borderWidth: on ? 2.5 : 0, borderColor: C.ink }}>
        <Icon name={icon} size={22} color={on ? C.ink : C.white} />
        <T v="black" size={14} color={on ? C.ink : C.white}>
          {text}
        </T>
        {badge ? (
          <View style={{ backgroundColor: C.red, borderRadius: 999, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: C.ink }}>
            <T v="black" size={11} color={C.white}>
              {badge}
            </T>
          </View>
        ) : null}
      </View>
    </Press>
  );
}

export function TabBar({ active }: { active: 'docket' | 'records' }) {
  const ins = useSafeAreaInsets();
  const needs = S.order.filter((id) => S.cases[id] && needsYou(S.cases[id])).length;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(ins.bottom, 10), alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', backgroundColor: C.ink, borderRadius: 24, padding: 5, gap: 4, width: 290, boxShadow: '0px 6px 0px rgba(27,21,48,0.25)' }}>
        <Tab icon="docket" text="Docket" on={active === 'docket'} badge={active === 'docket' ? undefined : needs} filmId="tab-docket" onPress={() => active !== 'docket' && router.replace('/')} />
        <Tab icon="people" text="Records" on={active === 'records'} filmId="tab-records" onPress={() => active !== 'records' && router.replace('/records')} />
      </View>
    </View>
  );
}
