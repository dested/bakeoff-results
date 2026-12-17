import { router } from 'expo-router';
import { Btn, Mark, Screen, T } from '../ui';
import { useTheme } from '../theme';

export default function NotFound() {
  const { c } = useTheme();
  return (
    <Screen>
      <Mark size={56} bg={c.pine} tree={c.pineInk} />
      <T v="title" heading={1}>
        That page isn’t here
      </T>
      <T v="body">Nothing is lost. Your card, claims and bill are all on the home screen.</T>
      <Btn kind="pine" icon="home" label="Go to the home screen" onPress={() => router.replace('/')} testID="notfound-home" />
    </Screen>
  );
}
