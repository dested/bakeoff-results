import { StyleSheet, Text, View, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { useEffect, useState, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Link } from 'expo-router';
import { loadState, useStore } from '../lib/store';
import { onFlash } from '../lib/haptics';
import { theme } from '../lib/theme';
import { Button } from '../components/Button';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const store = useStore();

  useEffect(() => {
    loadState().then(() => setReady(true));
  }, []);

  useEffect(() => {
    const unsub = onFlash(() => {
      setFlashing(true);
      setTimeout(() => setFlashing(false), 140);
    });
    return unsub;
  }, []);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <StatusBar style="auto" />
        <View style={styles.logo}>
          <Text style={styles.mark}>C</Text>
          <Text style={styles.word}>Court</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="auto" />
      <View style={styles.bar}>
        <View style={styles.brand}>
          <View style={styles.markBox}><Text style={styles.mark}>C</Text></View>
          <Text style={styles.brandWord}>Court of Petty Crimes</Text>
        </View>
        <View style={styles.actions}>
          <Link href="/friends"><Button variant="ghost">The Record</Button></Link>
          <Button variant="ghost" onPress={() => {}}>{store.soundOn ? 'Sound on' : 'Sound off'}</Button>
        </View>
      </View>
      <View style={styles.stackContainer}>
        <Stack />
      </View>
      {flashing && <View style={styles.flash} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  splash: { flex: 1, backgroundColor: theme.ink, alignItems: 'center', justifyContent: 'center' },
  logo: { alignItems: 'center', gap: 8 },
  mark: { fontSize: 40, fontWeight: '900', color: theme.gold, letterSpacing: -2 },
  word: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', letterSpacing: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    backgroundColor: theme.paper,
    borderBottomWidth: 1,
    borderColor: theme.bgAlt,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markBox: { width: 26, height: 26, borderRadius: 13, backgroundColor: theme.gold, alignItems: 'center', justifyContent: 'center' },
  brandWord: { fontSize: 15, fontWeight: '900', color: theme.ink },
  actions: { flexDirection: 'row', gap: 8 },
  stackContainer: { flex: 1 },
  flash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.45)',
    zIndex: 900,
    pointerEvents: 'none',
  },
});
