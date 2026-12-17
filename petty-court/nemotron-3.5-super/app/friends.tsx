import { Link } from 'expo-router';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import React from 'react';
import { Screen } from '../components/Screen';
import { Button } from '../components/Button';
import { Avatar } from '../components/Avatar';
import { Tap } from '../components/Tap';
import { useStore, ME, FRIENDS, findFriend } from '../lib/store';
import { theme } from '../lib/theme';

const { width: WIN_WIDTH } = Dimensions.get('window');

export default function Friends() {
  const store = useStore();
  const film = store.film.active;

  return (
    <Screen title="The record" subtitle="Everyone’s crimes, grudges, and what it says about them.">
      {film && <Tap active={true} x={WIN_WIDTH / 2 - 50} y={320} size={26} />}
      <View style={styles.grid}>
        {[ME, ...FRIENDS].map((f) => {
          const asDef = store.cases.filter((c) => c.defendantId === f.id).length;
          const asAcc = store.cases.filter((c) => c.accuserId === f.id).length;
          const heldAgainst = store.cases.filter(
            (c) => c.defendantId === f.id && c.verdict === 'guilty' && c.sentenceStatus === 'served'
          ).length;
          return (
            <Link key={f.id} href={`/friend/${f.id}`}>
              <FriendCard f={f} stats={[{ label: 'Cases vs them', v: asDef }, { label: 'Cases they filed', v: asAcc }, { label: 'Sentences served', v: heldAgainst }]} />
            </Link>
          );
        })}
      </View>
    </Screen>
  );
}

function FriendCard({ f, stats }: { f: any; stats: { label: string; v: number }[] }) {
  return (
    <View style={styles.card}>
              <Avatar friend={f} size={52} />
      <Text style={styles.handle}>{f.handle}</Text>
      <Text style={styles.bio}>{f.bio}</Text>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <Text style={styles.statNum}>{s.v}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
  card: {
    width: (WIN_WIDTH - 48 - 12) / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.bgAlt,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
  },
  handle: { fontSize: 12, fontWeight: '800', color: '#8A859A', marginTop: 6, marginBottom: 6 },
  bio: { fontSize: 11.5, color: '#4A4553', textAlign: 'center', marginBottom: 10, lineHeight: 16 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', width: '100%' },
  stat: { alignItems: 'center' },
  statNum: { fontSize: 16, fontWeight: '900', color: theme.ink },
  statLabel: { fontSize: 9, fontWeight: '900', color: '#8A859A', textTransform: 'uppercase', marginTop: 2 },
});
