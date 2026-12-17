import { useRoute } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import React from 'react';
import { Screen } from '../../components/Screen';
import { Avatar } from '../../components/Avatar';
import { useStore, FRIENDS, ME, findFriend } from '../../lib/store';
import { theme } from '../../lib/theme';

export default function FriendProfile() {
  const route = useRoute();
  const store = useStore();
  const film = store.film.active;
  const id = (route.params as any)?.id;
  const f = id === ME.id ? ME : FRIENDS.find((x) => x.id === id);
  if (!f) return null;

  const asDef = store.cases.filter((c) => c.defendantId === f.id);
  const asAcc = store.cases.filter((c) => c.accuserId === f.id);
  const againstMe = asDef.filter((c) => c.accuserId === ME.id);
  const byMe = asAcc.filter((c) => c.defendantId === ME.id);

  const heldBy = f.grudges.map((g) => ({ target: findFriend(g.targetId)!, reason: g.reason }));
  const heldAgainst = FRIENDS.concat(ME).filter((o) => o.grudges.some((g) => g.targetId === f.id)).map((o) => ({
    source: o,
    reason: o.grudges.find((g) => g.targetId === f.id)!.reason,
  }));

  return (
    <Screen style={styles.page}>
      <Avatar friend={f} size={80} />
      <Text style={styles.name}>{f.name}</Text>
      <Text style={styles.handle}>{f.handle}</Text>
      <Text style={styles.badge}>{f.personality.toUpperCase()}</Text>
      <Text style={styles.bio}>{f.bio}</Text>

      <View style={styles.section}>
        <Text style={styles.subhead}>History with you</Text>
        <View style={styles.row}>
          <Text style={styles.stat}>{againstMe.length}</Text>
          <Text style={styles.statLabel}>cases they filed against you</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.stat}>{byMe.length}</Text>
          <Text style={styles.statLabel}>cases you filed against them</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.subhead}>Grudges they hold</Text>
        {heldBy.length === 0 && <Text style={styles.none}>None. For now.</Text>}
        {heldBy.map((g) => (
          <View key={g.target.id} style={styles.grudge}>
            <Text style={styles.grudgeTarget}>{g.target.name}</Text>
            <Text style={styles.grudgeReason}>“{g.reason}”</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.subhead}>Grudges held against them</Text>
        {heldAgainst.length === 0 && <Text style={styles.none}>Nobody’s keeping score (yet).</Text>}
        {heldAgainst.map((g) => (
          <View key={g.source.id} style={styles.grudge}>
            <Text style={styles.grudgeTarget}>{g.source.name}</Text>
            <Text style={styles.grudgeReason}>“{g.reason}”</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.subhead}>Recent cases</Text>
        {[...asDef, ...asAcc]
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, 3)
          .map((c) => (
            <View key={c.id} style={styles.caseRow}>
              <Text style={styles.caseCharge}>{c.charge}</Text>
              <Text style={styles.caseOutcome}>{c.verdict === 'guilty' ? 'Guilty' : c.verdict === 'not-guilty' ? 'Not guilty' : c.status}</Text>
            </View>
          ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 60, alignItems: 'center' },
  name: { fontSize: 26, fontWeight: '900', color: theme.ink, marginTop: 10 },
  handle: { fontSize: 13, fontWeight: '800', color: '#8A859A', marginBottom: 8 },
  badge: { fontSize: 10, fontWeight: '900', letterSpacing: 1.6, marginTop: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: '#FCF9EC', borderWidth: 1, borderColor: theme.bgAlt, color: theme.goldDark },
  bio: { fontSize: 13, color: '#4A4553', textAlign: 'center', marginTop: 8, paddingHorizontal: 20, lineHeight: 19 },
  section: { width: '100%', paddingHorizontal: 20, marginTop: 18, alignItems: 'center' },
  subhead: { fontSize: 12, fontWeight: '900', color: '#8A859A', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 12, padding: 12, width: '100%', marginBottom: 6 },
  stat: { fontSize: 20, fontWeight: '900', color: theme.ink },
  statLabel: { fontSize: 13, color: '#4A4553', flex: 1 },
  none: { fontSize: 13, color: '#8A859A' },
  grudge: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 12, padding: 12, width: '100%', marginBottom: 6 },
  grudgeTarget: { fontSize: 14, fontWeight: '900', color: theme.ink },
  grudgeReason: { fontSize: 12.5, color: '#6B6474', marginTop: 2 },
  caseRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 12, padding: 12, width: '100%', marginBottom: 6 },
  caseCharge: { fontSize: 14, fontWeight: '800', color: theme.ink },
  caseOutcome: { fontSize: 12, fontWeight: '800', color: '#8A859A' },
});
