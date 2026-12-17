import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Icon } from '@/art/icons';
import { mutateFace } from '@/art/faces';
import { Emblem } from '@/art/Logo';
import { CODE_OF_PETTINESS } from '@/engine/safety';
import { actions, useStore } from '@/store/store';
import { C, F } from '@/theme';
import { Btn } from '@/ui/Btn';
import { noOutline } from '@/ui/noOutline';
import { Person } from '@/ui/Person';
import { Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { Tap } from '@/ui/Tap';

function Toggle({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} sound="tick" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.plum2, borderRadius: 14, borderWidth: 2.5, borderColor: C.plum3, padding: 12 }}>
      <View style={{ flex: 1 }}>
        <T f="uiHeavy" size={15} color={C.paper}>
          {label}
        </T>
        {sub ? (
          <T f="ui" size={12} color={C.mute}>
            {sub}
          </T>
        ) : null}
      </View>
      <View style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: on ? C.green : C.plum4, borderWidth: 3, borderColor: C.ink, justifyContent: 'center', paddingHorizontal: 2 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: C.paper, borderWidth: 2, borderColor: C.ink, alignSelf: on ? 'flex-end' : 'flex-start' }} />
      </View>
    </Tap>
  );
}

export default function Rules() {
  const router = useRouter();
  const me = useStore((s) => s.me);
  const settings = useStore((s) => s.settings);
  const [name, setName] = useState(me.name === 'You' ? '' : me.name);
  const [wipe, setWipe] = useState(false);
  return (
    <Screen scroll bottomPad={24} contentStyle={{ paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.plum3, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-left" size={21} color={C.paper} />
        </Tap>
        <T f="display" size={24} color={C.gold}>
          THE FINE PRINT
        </T>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.plum2, borderRadius: 16, borderWidth: 3, borderColor: C.ink, padding: 12 }}>
        <Tap onPress={() => actions.setFace(mutateFace(me.face, 1))} style={{ borderRadius: 16 }}>
          <Person id="you" size={64} mood="smug" />
        </Tap>
        <View style={{ flex: 1 }}>
          <T f="uiHeavy" size={12} color={C.mute} upper ls={1}>
            Your name in court (tap the face to change it)
          </T>
          <TextInput
            value={name}
            onChangeText={setName}
            onBlur={() => actions.setName(name)}
            onSubmitEditing={() => actions.setName(name)}
            placeholder="You"
            placeholderTextColor="#8A74AE"
            maxLength={14}
            style={{ fontFamily: F.display, fontSize: 24, color: C.gold, padding: 0, ...noOutline }}
          />
        </View>
      </View>

      <View style={{ gap: 8, marginTop: 14 }}>
        <Toggle label="Sound" sub="Everything is synthesised on the spot." on={settings.sound} onPress={() => actions.setSetting('sound', !settings.sound)} />
        <Toggle label="Music" on={settings.music} onPress={() => actions.setSetting('music', !settings.music)} />
        <Toggle label="Haptics" sub="In a browser, the screen shakes instead." on={settings.haptics} onPress={() => actions.setSetting('haptics', !settings.haptics)} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22 }}>
        <Emblem size={44} />
        <T f="display" size={20} color={C.gold} ls={0.5} style={{ flex: 1 }}>
          THE CODE OF PETTINESS
        </T>
      </View>
      <T f="ui" size={13} color={C.mute} style={{ marginTop: 4, marginBottom: 10 }}>
        This court is for friends, for fun, and for nothing. Here is how it stays that way.
      </T>
      {CODE_OF_PETTINESS.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, marginBottom: 8, backgroundColor: C.paper, borderRadius: 14, borderWidth: 3, borderColor: C.ink, padding: 12 }}>
          <T f="display" size={22} color={C.red} lh={24} style={{ width: 24 }}>
            {i + 1}
          </T>
          <View style={{ flex: 1 }}>
            <T f="uiHeavy" size={15} color={C.ink} lh={19}>
              {r.title}
            </T>
            <T f="ui" size={13} color={C.plum3} lh={17} style={{ marginTop: 2 }}>
              {r.body}
            </T>
          </View>
        </View>
      ))}

      <View style={{ marginTop: 14, gap: 10 }}>
        {wipe ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn
              label="Yes, wipe it all"
              tone="red"
              grow
              onPress={() => {
                actions.resetAll();
                router.replace('/');
              }}
            />
            <Btn label="Keep it" tone="plum" grow onPress={() => setWipe(false)} />
          </View>
        ) : (
          <Btn label="Start over (wipe the record)" tone="plum" size="sm" onPress={() => setWipe(true)} />
        )}
        <T f="ui" size={12} color={C.mute2} center>
          Pettifog keeps everything on this phone. No accounts, no servers, no ads, no streaks. All art and sound is drawn and synthesised in code.
        </T>
      </View>
    </Screen>
  );
}
