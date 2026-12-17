import { Redirect, Tabs, useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/art/icons';
import { IS_FILM } from '@/film/flag';
import { useStore } from '@/store/store';
import { C } from '@/theme';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';

let redirected = false;

function TabBar({ state }: any) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const badge = useStore((s) => Object.values(s.cases).filter((c) => c.status === 'served').length + Object.values(s.sentences).filter((x) => x.owner === 'you' && x.status === 'pending' && s.cases[x.caseId]?.revealed).length);
  const items = [
    { name: 'index', label: 'Docket', icon: 'scales' as const },
    { name: 'record', label: 'Record', icon: 'folder' as const },
  ];
  const cur = state.routes[state.index].name;
  const renderItem = (it: (typeof items)[number]) => {
    const on = cur === it.name;
    return (
      <Tap key={it.name} film={`tab.${it.name}`} onPress={() => router.navigate(it.name === 'index' ? '/' : (`/${it.name}` as any))} sound="tick" wrapStyle={{ flex: 1 }} style={{ alignItems: 'center', paddingVertical: 6 }}>
        <View>
          <Icon name={it.icon} size={28} color={on ? C.gold : C.mute2} />
          {it.name === 'index' && badge > 0 ? (
            <View style={{ position: 'absolute', right: -10, top: -6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.red, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
              <T f="uiHeavy" size={11} color={C.white} lh={14}>
                {badge}
              </T>
            </View>
          ) : null}
        </View>
        <T f="uiHeavy" size={11} color={on ? C.gold : C.mute2} lh={14}>
          {it.label}
        </T>
      </Tap>
    );
  };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }} pointerEvents="box-none">
      <View style={{ width: '100%', maxWidth: 480, flexDirection: 'row', alignItems: 'center', backgroundColor: C.ink, borderTopWidth: 3, borderColor: C.plum3, paddingBottom: Math.max(insets.bottom, 6), paddingTop: 4, height: 64 + Math.max(insets.bottom, 6) }}>
        {renderItem(items[0])}
        <View style={{ width: 96, alignItems: 'center' }}>
          <Tap
            film="tab.file"
            onPress={() => router.push('/file')}
            sound="stamp"
            haptic="thud"
            style={{ position: 'absolute', top: -46, width: 82, height: 82, borderRadius: 41, backgroundColor: C.red, borderWidth: 4, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 5px 0px 0px ${C.red2}, 0px 8px 0px 0px ${C.ink}` }}
          >
            <Icon name="stamp" size={34} color={C.white} />
            <T f="display" size={12} color={C.white} lh={13} ls={0.5}>
              FILE
            </T>
          </Tap>
        </View>
        {renderItem(items[1])}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const first = useStore((s) => s.flags.firstCaseFiled);
  if (!first && !redirected) {
    redirected = true;
    return <Redirect href="/file" />;
  }
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, lazy: false, sceneStyle: { backgroundColor: C.plum } }}>
      <Tabs.Screen name="index" options={{ title: 'Docket' }} />
      <Tabs.Screen name="record" options={{ title: 'Record' }} />
    </Tabs>
  );
}
