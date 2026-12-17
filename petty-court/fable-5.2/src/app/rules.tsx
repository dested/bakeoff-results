// The house rules. These are not decoration: each one is something the app actually refuses to do.
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { C, OUTLINE } from '@/theme';
import { RULES } from '@/content/court';
import { Bailiff, Icon, Judge, type IconName } from '@/art';
import { Btn, Card, Header, Screen, T } from '@/ui/kit';
import { S, blankState, replaceState, wipeState } from '@/engine/store';
import { seedHistory } from '@/engine/sim';
import { play } from '@/sound';

const ICONS: IconName[] = ['shield', 'scroll', 'megaphone', 'people', 'lock', 'handshake', 'check', 'heart'];
const COLORS = [C.green, C.yellow, C.pink, C.blue, '#CFC3F5', C.orange, C.green, C.pink];

export default function Rules() {
  const [sure, setSure] = useState(false);
  return (
    <Screen>
      <Header kicker="Why this stays funny" title="House rules" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 12 }}>
          <Judge size={88} pose="pleased" />
          <Card style={{ flex: 1, padding: 11, marginBottom: 14 }} radius={16}>
            <T v="bold" size={14.5}>
              This court is for friends. It teases what people do. It does not get to decide what people are. These rules are built in; nobody can switch them off.
            </T>
          </Card>
        </View>
        <View style={{ gap: 10 }}>
          {RULES.map((r, i) => (
            <Animated.View key={r.title} entering={FadeInDown.delay(i * 55).duration(260)}>
              <Card style={{ padding: 12, flexDirection: 'row', gap: 12 }} radius={18}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS[i % COLORS.length], borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={ICONS[i % ICONS.length]} size={22} color={C.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="label" color={C.muted}>
                    Rule {i + 1}
                  </T>
                  <T v="title" size={16.5}>
                    {r.title}
                  </T>
                  <T v="body" size={14} style={{ marginTop: 2 }}>
                    {r.body}
                  </T>
                </View>
              </Card>
            </Animated.View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22 }}>
          <Bailiff size={56} mood="happy" />
          <T v="type" size={12.5} color={C.muted} style={{ flex: 1 }}>
            The eight friends in here are invented and live on this phone. Real people you add at the table plead for themselves, and each has an off switch on their rap sheet that removes them and every case about them. Nothing is sent anywhere. There is no account, no streak, no score for being mean.
          </T>
        </View>
        <Btn
          label={sure ? 'Really? Tap again to wipe the court' : 'Start over on this phone'}
          icon="trash"
          size="sm"
          color={sure ? C.red : C.card}
          textColor={sure ? C.white : C.ink}
          wide
          style={{ marginTop: 16 }}
          sound="pop"
          onPress={async () => {
            if (!sure) {
              setSure(true);
              return;
            }
            await wipeState();
            const keepMute = S.muted;
            replaceState({ ...blankState(), muted: keepMute });
            seedHistory();
            play('gavel');
            router.replace('/');
          }}
        />
      </ScrollView>
    </Screen>
  );
}
