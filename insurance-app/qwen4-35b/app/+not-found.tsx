import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { C, T } from '@/lib/theme';
import { Btn } from '@/components/ui';
import { Wordmark } from '@/components/Logo';

export default function NotFound() {
  const { fs } = { fs: (n: number) => n };
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: C.paper,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <Wordmark size={26} />
      <Text style={[T.h1(fs), { marginTop: 18, textAlign: 'center' }]}>That page isn't here</Text>
      <Text style={[T.body(fs), { marginTop: 8, textAlign: 'center', color: C.inkSoft }]}>
        Nothing's broken with your account — the link just went somewhere empty.
      </Text>
      <View style={{ marginTop: 20 }}>
        <Btn label="Take me home" kind="primary" size="lg" onPress={() => router.replace('/')} />
      </View>
    </View>
  );
}