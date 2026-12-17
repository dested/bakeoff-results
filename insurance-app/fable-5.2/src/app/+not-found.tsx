import React from 'react';
import { router } from 'expo-router';
import { Btn, goHome, Screen, T } from '../ui/kit';

export default function NotFound() {
  return (
    <Screen title="That page isn't here">
      <T>Nothing is lost. Go back to the first screen.</T>
      <Btn testID="go-home" kind="accent" size="big" label="Back to the start" onPress={goHome} />
    </Screen>
  );
}
