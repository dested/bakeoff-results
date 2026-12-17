import { Link, useLocalSearchParams, router } from 'expo-router';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import React, { useEffect, useState } from 'react';
import { Screen } from '../components/Screen';
import { Button } from '../components/Button';
import { Avatar } from '../components/Avatar';
import { Tap } from '../components/Tap';
import { useStore, ME, setFilm } from '../lib/store';
import { findFriend } from '../lib/friends-and-cases';
import { theme } from '../lib/theme';

const { height: WIN_HEIGHT, width: WIN_WIDTH } = Dimensions.get('window');

function statusLabel(c: any) {
  switch (c.status) {
    case 'filed': return 'Awaiting plea';
    case 'pleaded': return 'Defendant has pleaded';
    case 'trial': return 'Jury is voting';
    case 'verdict': return 'Verdict ready';
    case 'sentenced': return 'Sentence awaiting';
    case 'served': return 'Case closed';
    case 'dismissed': return 'Dismissed';
    case 'appealed': return 'On appeal';
    default: return c.status;
  }
}

function statusColor(c: any) {
  switch (c.status) {
    case 'served': return theme.notGuilty;
    case 'dismissed': return theme.notGuilty;
    case 'sentenced': return theme.gavel;
    case 'verdict': return theme.guilty;
    default: return '#8A859A';
  }
}

export default function Home() {
  const store = useStore();
  const params = useLocalSearchParams();
  const film = store.film.active;
  const [tapFile, setTapFile] = useState(false);

  useEffect(() => {
    if (params.film === '1') {
      setFilm(true, 0);
    }
  }, [params.film]);

  useEffect(() => {
    if (!film) return;
    const t = setTimeout(() => {
      setTapFile(true);
      setTimeout(() => setTapFile(false), 250);
      router.push('/file');
    }, 3000);
    return () => clearTimeout(t);
  }, [film]);

  const yourCases = store.cases.filter((c) => c.accuserId === ME.id);
  const summoned = store.cases.filter(
    (c) => c.defendantId === ME.id && c.status !== 'served' && c.status !== 'dismissed'
  );

  return (
    <Screen title="Your docket" subtitle="Petty crimes, tried by friends.">
      {film && <Tap active={tapFile} x={WIN_WIDTH - 74} y={WIN_HEIGHT - 114} />}

      {yourCases.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.subhead}>Your cases</Text>
          {yourCases.map((c) => (
            <Link key={c.id} href={`/case/${c.id}`}>
              <CaseRow c={c} />
            </Link>
          ))}
        </View>
      )}

      {summoned.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.subhead}>Summoned to court</Text>
          {summoned.map((c) => (
            <Link key={c.id} href={`/case/${c.id}`}>
              <CaseRow c={c} summoned />
            </Link>
          ))}
        </View>
      )}

      {yourCases.length === 0 && summoned.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No cases yet. File the first one.</Text>
        </View>
      )}

      <View style={styles.fabWrap}>
        <Button
          variant="gold"
          onPress={() => {
            setTapFile(true);
            setTimeout(() => setTapFile(false), 250);
            router.push('/file');
          }}
        >
          File a case
        </Button>
      </View>
    </Screen>
  );
}

function CaseRow({ c, summoned }: { c: any; summoned?: boolean }) {
  const other = summoned ? findFriend(c.accuserId) : findFriend(c.defendantId);
  return (
    <View style={styles.row}>
      <Avatar friend={other} size={40} />
      <View style={styles.body}>
        <Text style={styles.charge}>{summoned ? `${other?.name} accuses you of:` : `You vs ${other?.name}`}</Text>
        <Text style={styles.chargeText}>{c.charge}</Text>
        <View style={styles.meta}>
          <Text style={[styles.status, { color: statusColor(c) }]}>{statusLabel(c)}</Text>
        </View>
      </View>
      <Text style={styles.arrow}>›</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 16 },
  subhead: { fontSize: 13, fontWeight: '900', color: '#8A859A', marginBottom: 8, letterSpacing: 0.6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.bgAlt,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  body: { flex: 1, marginLeft: 10 },
  charge: { fontSize: 12, fontWeight: '800', color: '#8A859A', marginBottom: 2 },
  chargeText: { fontSize: 15, fontWeight: '700', color: theme.ink, marginBottom: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  arrow: { fontSize: 18, color: '#C9C2B0', fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 40, color: '#8A859A' },
  emptyText: { fontSize: 15, color: '#8A859A' },
  fabWrap: { position: 'absolute', right: 18, bottom: 26 },
});
