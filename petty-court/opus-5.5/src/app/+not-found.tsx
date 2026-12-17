import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Judge } from '@/art/Judge';
import { Btn, Stamp, Txt } from '@/ui/kit';
import { C } from '@/ui/theme';

/** Any address the court doesn't recognise. */
export default function NotFound() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top + 40, paddingHorizontal: 24, alignItems: 'center' }}>
      <Judge size={170} pose="shocked" />
      <View style={{ marginTop: -10 }}>
        <Stamp text="Dismissed" color={C.red} size={30} rotate={-8} />
      </View>
      <Txt v="display" size={26} center style={{ marginTop: 24 }}>
        No such case.
      </Txt>
      <Txt v="ui" size={16} color={C.ink2} center style={{ marginTop: 8, maxWidth: 320 }}>
        The court has searched every drawer. This page has either been dismissed or was never filed.
      </Txt>
      <Btn label="Back to the docket" size="lg" color={C.mustard} full style={{ marginTop: 28, alignSelf: 'stretch' }} onPress={() => router.replace('/')} />
    </View>
  );
}
