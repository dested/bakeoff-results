import { router } from 'expo-router';
import { useRoute } from 'expo-router';
import { Animated, Dimensions, Easing, StyleSheet, Text, View } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Avatar } from '../../components/Avatar';
import { Tap } from '../../components/Tap';
import { useStore, serveSentence, appeal, findFriend, ME, FRIENDS } from '../../lib/store';
import { backfireSentence } from '../../lib/cases';
import { play, gavelSlam } from '../../lib/sounds';
import { impact, notification, flash as hFlash } from '../../lib/haptics';
import { theme } from '../../lib/theme';

const { width: WIN_WIDTH, height: WIN_HEIGHT } = Dimensions.get('window');

export default function SentenceScreen() {
  const route = useRoute();
  const store = useStore();
  const film = store.film.active;
  const id = (route.params as any)?.id;
  const c = store.cases.find((x) => x.id === id);
  if (!c) return null;
  const defendant = findFriend(c.defendantId);

  const shake = useRef(new Animated.Value(0)).current;
  const [stage, setStage] = useState<'serving' | 'appealing' | 'served' | 'dismissed' | 'backfire'>('serving');

  useEffect(() => {
    if (!c) return;
    if (c.sentenceStatus === 'served') setStage(c.appealResult === 'granted' ? 'dismissed' : 'served');
    if (c.appealResult === 'backfire') setStage('backfire');
    if (film && c.sentenceStatus === 'pending' && !c.appealed) {
      const t = setTimeout(() => {
        serveSentence(c.id);
        setStage('served');
      }, 2200);
      return () => clearTimeout(t);
    }
  }, [c, film, id]);

  async function markServed() {
    if (!c) return;
    if (store.soundOn) await notification('success');
    serveSentence(c.id);
    setStage('served');
  }

  async function doAppeal() {
    if (!c) return;
    setStage('appealing');
    if (store.soundOn) { await play('whoosh'); await impact('light'); hFlash(); }
    await new Promise((r) => setTimeout(r, 700));
    appeal(c.id);
    const updated = store.cases.find((x) => x.id === id)!;
    if (updated.appealResult === 'granted') {
      if (store.soundOn) await play('fanfare');
      setStage('dismissed');
    } else if (updated.appealResult === 'denied') {
      if (store.soundOn) await play('trombone');
      setStage('serving');
    } else {
      if (store.soundOn) { await gavelSlam(); await impact('heavy'); hFlash(); }
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      setStage('backfire');
    }
  }

  if (!c) return null;

  const reactions = [
    { f: FRIENDS[0], t: 'Harsh but fair.' },
    { f: FRIENDS[3], t: 'I would have voted the other way.' },
    { f: FRIENDS[5], t: 'I can’t believe this is going in the record.' },
  ];

  return (
    <Screen style={styles.page}>
      <View style={styles.card}>
        <Avatar friend={defendant} size={52} />
        <Text style={styles.crime}>{c.charge}</Text>
        <Text style={styles.verdictTag}>{c.verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY'}</Text>
        <View style={styles.sentenceBox}>
          <Text style={styles.sentence}>{c.sentence}</Text>
          <Text style={styles.note}>{c.sentenceNote}</Text>
        </View>
      </View>

      {stage === 'serving' && (
        <>
          <Text style={styles.q}>The sentence is pending until it’s served.</Text>
          <View style={styles.row}>
            <Button variant="gold" onPress={markServed} disabled={film}>Mark as served</Button>
            <Button variant="ghost" onPress={doAppeal} disabled={film}>Appeal (risky)</Button>
          </View>
          {film && <Tap active={true} x={WIN_WIDTH / 2 - 110} y={WIN_HEIGHT - 114} />}
        </>
      )}

      {stage === 'appealing' && (
        <View style={styles.waiting}>
          <Animated.View style={[styles.shake, { transform: [{ translateX: shake.interpolate({ inputRange: [0, 1], outputRange: [-12, 12] }) }] }]}>
            <Text style={styles.waitText}>The appeals court is deliberating…</Text>
          </Animated.View>
        </View>
      )}

      {stage === 'backfire' && (
        <>
          <Text style={styles.q}>The appeal backfired.</Text>
          <Text style={styles.backfireText}>{c.sentence}</Text>
          <Button variant="gold" onPress={() => { serveSentence(c.id); setStage('served'); }} disabled={film}>
            Serve the sentence
          </Button>
        </>
      )}

      {stage === 'served' && (
        <>
          <Text style={styles.q}>Case closed. It goes on the record.</Text>
          <View style={styles.reactions}>
            {reactions.slice(0, 2).map((r) => (
              <View key={r.f.id} style={styles.reaction}>
                <Avatar friend={r.f} size={30} />
                <Text style={styles.reactionText}>{r.t}</Text>
              </View>
            ))}
          </View>
          {film && <Tap active={true} x={WIN_WIDTH / 2 - 74} y={WIN_HEIGHT - 110} size={30} />}
          <Button variant="ghost" onPress={() => router.push('/friends?film=1')}>See the record</Button>
        </>
      )}

      {stage === 'dismissed' && (
        <>
          <Text style={styles.q}>Appeal granted. Case dismissed.</Text>
          <Text style={styles.freeText}>{defendant?.name} walks free. No sentence served.</Text>
          <Button variant="ghost" onPress={() => router.push('/friends?film=1')}>See the record</Button>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 60 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 18, padding: 18, alignItems: 'center', marginBottom: 14 },
  crime: { fontSize: 16, fontWeight: '900', color: theme.ink, marginTop: 8, textAlign: 'center' },
  verdictTag: { fontSize: 12, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1.4, marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: theme.guilty + '1a', color: theme.guilty },
  sentenceBox: { marginTop: 12, padding: 14, backgroundColor: '#FCF9EC', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 14, alignItems: 'center' },
  sentence: { fontSize: 16, fontWeight: '800', color: theme.ink, textAlign: 'center', marginBottom: 4 },
  note: { fontSize: 12, color: '#8A859A', textAlign: 'center' },
  q: { fontSize: 16, fontWeight: '900', color: theme.ink, marginTop: 14, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  waiting: { alignItems: 'center', paddingVertical: 30 },
  waitText: { fontSize: 15, color: '#8A859A' },
  shake: { transform: [{ translateX: 0 }] },
  backfireText: { fontSize: 16, fontWeight: '800', color: theme.gavel, textAlign: 'center', marginBottom: 12 },
  reactions: { marginTop: 10, gap: 8 },
  reaction: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 12, padding: 10 },
  reactionText: { fontSize: 13, color: '#4A4553', flex: 1 },
  freeText: { fontSize: 14, color: '#8A859A', textAlign: 'center', marginBottom: 14 },
});
