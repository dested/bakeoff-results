import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Icon } from '@/art/icons';
import { CAST } from '@/data/cast';
import { C } from '@/theme';
import { Btn } from '@/ui/Btn';
import { RapSheet } from '@/ui/RapSheet';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';

export default function Friend() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const f = CAST[id as keyof typeof CAST];
  if (!f) return null;
  return (
    <Screen scroll bottomPad={24}>
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-left" size={21} color={C.paper} />
        </Tap>
        <T f="display" size={22} color={C.gold}>
          RAP SHEET
        </T>
      </View>
      <RapSheet who={f.id} />
      <View style={{ paddingHorizontal: 16, marginTop: 18 }}>
        <Btn label={`File against ${f.name}`} tone="red" size="lg" icon="stamp" onPress={() => router.push(`/file?accused=${f.id}`)} />
      </View>
    </Screen>
  );
}
