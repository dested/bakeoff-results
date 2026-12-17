import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, CourtScreen, Eyebrow, Title, TopBar } from '../src/components/UI';
import { Icon } from '../src/components/Icon';
import { C, F } from '../src/theme';

export default function NotFound() {
  const router = useRouter();
  return <CourtScreen><TopBar title="COURT CLERK"/><View style={styles.center}><Card color={C.lilac} style={styles.card}><View style={styles.seal}><Icon name="scales" size={42} color={C.ink}/></View><Eyebrow color={C.ink}>ERROR 404 · OVERWHELMINGLY PETTY</Eyebrow><Title style={{ marginTop: 8 }}>Case dismissed.</Title><Text style={styles.text}>This page left saying “on my way”. The court has checked the shower, the charger drawer and under the cushion.</Text><Button label="Return to the docket" variant="ink" icon="arrow" onPress={() => router.replace('/')} style={{ marginTop: 18 }}/></Card></View></CourtScreen>;
}
const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center', paddingVertical: 80 }, card: { alignItems: 'center', padding: 24 }, seal: { width: 76, height: 76, borderRadius: 25, backgroundColor: C.lime, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 20, transform: [{ rotate: '-5deg' }] }, text: { fontFamily: F.body, fontSize: 13, lineHeight: 20, color: C.ink2, textAlign: 'center', marginTop: 10 } });
