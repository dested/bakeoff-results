import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Judge } from '@/art/Judge';
import { PETTY_RULES } from '@/data/filter';
import { IconBtn } from '@/ui/IconBtn';
import { Card, Rise, Txt } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Rules() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 }}>
        <IconBtn name="back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Txt v="display" size={20} style={{ flex: 1 }}>
          The Constitution
        </Txt>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}>
        <View style={{ alignItems: 'center', marginBottom: 10 }}>
          <Judge size={120} pose="stern" />
          <Txt v="type" size={15} center style={{ marginTop: 6 }}>
            Ratified by Judge Roo, forty years on the bench, on a Tuesday.
          </Txt>
        </View>
        {PETTY_RULES.map((r, i) => (
          <Rise key={i} delay={i * 60} style={{ marginBottom: 10 }}>
            <Card color={i % 2 ? C.card : '#FBF1DC'}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Txt v="display" size={26} color={C.red} lh={30}>
                  {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i] ?? i + 1}
                </Txt>
                <Txt v="bold" size={16} lh={22} style={{ flex: 1 }}>
                  {r}
                </Txt>
              </View>
            </Card>
          </Rise>
        ))}
        <Card color={C.ink} style={{ marginTop: 8 }}>
          <Txt v="black" size={12} color={C.mustard} upper spacing={1.4}>
            How the court keeps it friendly
          </Txt>
          <Txt v="ui" size={14.5} lh={21} color={C.paper} style={{ marginTop: 6 }}>
            Every charge and every piece of written evidence goes through the petty check: bodies, looks, families, money, identity and real-life harm are refused before anybody sees them. Sentences come from a list the court wrote itself — nothing costs more than a large fries, nothing is posted publicly. Anyone in a case can call recess at any time, and nobody is told who did. After three convictions in a week, nobody can take that person to court until the week is out. Grudges fade on their own.
          </Txt>
        </Card>
      </ScrollView>
    </View>
  );
}
