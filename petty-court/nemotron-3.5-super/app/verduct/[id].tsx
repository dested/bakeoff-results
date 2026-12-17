import { router } from 'expo-router';
import { useRoute } from 'expo-router';
import { Animated, Dimensions, Easing, StyleSheet, Text, View } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Avatar } from '../../components/Avatar';
import { Tap } from '../../components/Tap';
import { useStore, findFriend, ME } from '../../lib/store';
import { play, gavelSlam, stopTense } from '../../lib/sounds';
import { impact, notification, flash as hFlash } from '../../lib/haptics';
import { theme } from '../../lib/theme';

const { width: WIN_WIDTH, height: WIN_HEIGHT } = Dimensions.get('window');

export default function VerdictScreen() {
  const route = useRoute();
  const store = useStore();
  const film = store.film.active;
  const id = (route.params as any)?.id;
  const c = store.cases.find((x) => x.id === id);
  const defendant = c ? findFriend(c.defendantId) : null;
  const guilty = c?.verdict === 'guilty';

  const shake = useRef(new Animated.Value(0)).current;
  const [showing, setShowing] = useState<'count' | 'verdict' | 'sentence' | null>('count');
  const [num, setNum] = useState(5);
  const [tickTap, setTickTap] = useState(0);

  useEffect(() => {
    if (!c) return;
    if (film) {
      runFilm();
      return;
    }
    // manual mode: user taps to advance each second? No — countdown runs itself.
    runCountdown();
  }, [c, film]);

  async function runFilm() {
    await runCountdown();
    await new Promise((r) => setTimeout(r, 900));
    setShowing('sentence');
    await new Promise((r) => setTimeout(r, 2500));
    router.push(`/sentence/${id}?film=1`);
  }

  async function runCountdown() {
    if (store.soundOn) await play('tense', { loop: true, volume: 0.3 });
    for (let i = 5; i >= 1; i--) {
      setNum(i);
      setTickTap(i);
      if (store.soundOn) { await play('tick'); await impact('medium'); hFlash(); }
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 350, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
      await new Promise((r) => setTimeout(r, 900));
    }
    stopTense();
    setShowing('verdict');
    if (store.soundOn) { await gavelSlam(); await impact('heavy'); hFlash(); }
    await new Promise((r) => setTimeout(r, 700));
    setShowing('sentence');
  }

  if (!c) return null;

  return (
    <Screen style={styles.page}>
      <Animated.View style={[styles.stage, { transform: [{ translateX: shake.interpolate({ inputRange: [0, 1], outputRange: [-14, 14] }) }] }]}>
        {showing === 'count' && (
          <>
            <Text style={styles.countLabel}>The jury has reached a verdict</Text>
            <Text style={[styles.count, { color: guilty ? theme.guilty : theme.notGuilty }]}>{num}</Text>
            <Tap active={tickTap > 0} x={WIN_WIDTH / 2 - 24} y={WIN_HEIGHT / 2 - 24} size={52} />
          </>
        )}
        {showing === 'verdict' && (
          <>
            <Text style={styles.verdictLabel}>The verdict</Text>
            <Text style={[styles.verdict, guilty ? styles.verdictGuilty : styles.verdictNotGuilty]}>
              {guilty ? 'GUILTY' : 'NOT GUILTY'}
            </Text>
            <Avatar friend={defendant} size={56} />
            <Text style={styles.vs}>{defendant?.name} is {guilty ? 'guilty as charged' : 'cleared of all charges'}</Text>
          </>
        )}
        {showing === 'sentence' && (
          <>
            <Text style={styles.sentLabel}>The sentence</Text>
            <View style={styles.sentenceCard}>
              <Text style={styles.sentenceText}>{c.sentence}</Text>
              <Text style={styles.sentenceNote}>{c.sentenceNote}</Text>
            </View>
            <Button variant="gold" onPress={() => router.push(`/sentence/${id}`)}>
              Serve the sentence
            </Button>
            {film && <Tap active={showing === 'sentence'} x={WIN_WIDTH / 2 - 74} y={WIN_HEIGHT - 110} size={30} />}
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 60 },
  stage: { alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  countLabel: { fontSize: 15, fontWeight: '900', color: '#8A859A', marginBottom: 14, letterSpacing: 1.2 },
  count: { fontSize: 110, fontWeight: '900', color: theme.ink, letterSpacing: -8 },
  verdictLabel: { fontSize: 15, fontWeight: '900', color: '#8A859A', marginBottom: 14, letterSpacing: 1.2 },
  verdict: { fontSize: 74, fontWeight: '900', letterSpacing: -4, textAlign: 'center' },
  verdictGuilty: { color: theme.guilty },
  verdictNotGuilty: { color: theme.notGuilty },
  vs: { fontSize: 15, fontWeight: '800', color: theme.ink, marginTop: 10 },
  sentLabel: { fontSize: 15, fontWeight: '900', color: '#8A859A', marginBottom: 10, letterSpacing: 1.2 },
  sentenceCard: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: theme.gold, borderRadius: 18, padding: 20, alignItems: 'center', marginTop: 10 },
  sentenceText: { fontSize: 17, fontWeight: '800', color: theme.ink, textAlign: 'center', marginBottom: 6 },
  sentenceNote: { fontSize: 12, color: '#8A859A', textAlign: 'center' },
});
