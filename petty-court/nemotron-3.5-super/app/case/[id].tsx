import { router } from 'expo-router';
import { useRoute } from 'expo-router';
import { Animated, Dimensions, Image, StyleSheet, Text, View, Platform } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Avatar } from '../../components/Avatar';
import { Tap } from '../../components/Tap';
import { Svg, Path } from 'react-native-svg';
import { useStore, addVote, setPlea, setStatus, pleaFor, findFriend, juryFor, ME } from '../../lib/store';
import { voteFor } from '../../lib/cases';
import { Evidence } from '../../lib/friends-and-cases';
import { theme } from '../../lib/theme';

const { width: WIN_WIDTH, height: WIN_HEIGHT } = Dimensions.get('window');

export default function CaseScreen() {
  const route = useRoute();
  const store = useStore();
  const film = store.film.active;
  const id = (route.params as any)?.id;
  const c = store.cases.find((x) => x.id === id);
  if (!c) return null;
  const defendant = findFriend(c.defendantId);
  const accuser = c ? findFriend(c.accuserId) : null;

  useEffect(() => {
    if (!c) router.push('/');
    if (!c) return;
  }, [c, id]);

  useEffect(() => {
    if (!film || !c) return;
    if (c.status === 'filed') {
      const t = setTimeout(() => summon(), 1500);
      return () => clearTimeout(t);
    }
    if (c.status === 'pleaded') {
      const t = setTimeout(() => { setStatus(c.id, 'trial'); castNextVote(); }, 2200);
      return () => clearTimeout(t);
    }
    if (c.status === 'trial' && c.votes.length < juryFor(c).length) {
      const t = setTimeout(() => castNextVote(), 900);
      return () => clearTimeout(t);
    }
    if (c.status === 'verdict') {
      const t = setTimeout(() => router.push(`/verduct/${id}?film=1`), 1200);
      return () => clearTimeout(t);
    }
  }, [film, c, id]);

  if (!c) return null;

  const [tapSummon, setTapSummon] = useState(false);
  const [tapJury, setTapJury] = useState(false);
  const [tapVerdict, setTapVerdict] = useState(false);

  function summon() {
    if (!c) return;
    const { plea, text } = pleaFor(defendant!, c.charge);
    setPlea(c.id, plea, text);
    setTapSummon(true);
    setTimeout(() => setTapSummon(false), 250);
  }

  function startTrial() {
    // no state change; trial begins rendering
  }

  function castNextVote() {
    if (!c) return;
    if (c.status !== 'trial') return;
    const jurors = juryFor(c);
    const already = c.votes.map((v) => v.friendId);
    const next = jurors.find((j) => !already.includes(j.id));
    if (!next) return;
    const vote = voteFor(next, c, evidenceStrength(c));
    addVote(c.id, vote);
  }

  return (
    <Screen title="The trial" subtitle={c.charge}>
      <View style={styles.caseCard}>
        <View style={styles.headerRow}>
          <Avatar friend={defendant} size={44} />
          <View style={styles.meta}>
            <Text style={styles.vs}>{accuser?.name} v. {defendant?.name}</Text>
            <Text style={styles.status}>{statusLabel(c)}</Text>
          </View>
          <Text style={styles.seal}>Court</Text>
        </View>
        <View style={styles.evidence}>
          <Text style={styles.evLabel}>Evidence</Text>
          {renderEvidence(c.evidence)}
        </View>
      </View>

      {c.status === 'filed' && (
        <>
          <Text style={styles.q}>The accused hasn’t answered yet.</Text>
          <Button variant="gold" onPress={summon} disabled={film && !tapSummon}>
            Summon the defendant
          </Button>
          {film && <Tap active={tapSummon} x={WIN_WIDTH / 2 - 88} y={WIN_HEIGHT - 114} />}
        </>
      )}

      {c.status === 'pleaded' && (
        <>
          <View style={styles.pleaCard}>
            <Avatar friend={defendant} size={40} />
            <View style={styles.pleaBody}>
              <Text style={styles.pleaLabel}>{defendant?.name} pleads {c.plea}</Text>
              <Text style={styles.pleaText}>“{c.pleaText}”</Text>
            </View>
          </View>
          <Button variant="ghost" onPress={callJury}>
            Call the jury
          </Button>
        </>
      )}

      {c.status === 'trial' && (
        <>
          <Text style={styles.q}>The jury votes</Text>
          <View style={styles.tally}>
            <Text style={styles.tallyNum}>{c.votes.filter((v) => v.guilty).length}</Text>
            <Text style={styles.tallyLabel}>guilty of {c.votes.length} votes</Text>
          </View>
          <View style={styles.votes}>
            {c.votes.map((v) => {
              const f = findFriend(v.friendId);
              return (
                <VoteRow key={v.friendId} v={v} f={f} />
              );
            })}
          </View>
          {c.votes.length < juryFor(c).length && (
            <Button variant="ghost" onPress={castNextVote} disabled={film}>
              Call the next juror
            </Button>
          )}
          {c.votes.length >= juryFor(c).length && (
            <>
              <Button variant="gold" onPress={() => router.push(`/verduct/${id}`)}>
                Deliver the verdict
              </Button>
            </>
          )}
        </>
      )}

      {c.status === 'verdict' && (
        <>
          <Text style={styles.q}>All jurors have voted.</Text>
          <Button variant="gold" onPress={() => router.push(`/verduct/${id}?film=1`)}>
            Deliver the verdict
          </Button>
        </>
      )}
    </Screen>
  );

  function callJury() {
    if (!c) return;
    setStatus(c.id, 'trial');
    castNextVote();
  }
}

function statusLabel(c: any) {
  switch (c.status) {
    case 'filed': return 'Awaiting plea';
    case 'pleaded': return 'The accused has answered';
    case 'trial': return 'Jury is voting';
    case 'verdict': return 'Verdict ready';
    case 'sentenced': return 'Sentence awaiting';
    case 'served': return 'Case closed';
    default: return c.status;
  }
}

function evidenceStrength(c: any) {
  if (c.evidence.type === 'photo' || c.evidence.type === 'drawing') return 0.9;
  return 0.4;
}

function renderEvidence(e: Evidence) {
  if (e.type === 'photo') return <Image source={{ uri: e.data }} style={styles.photoPreview} />;
  if (e.type === 'drawing') return <SvgPreview path={e.data} />;
  return <Text style={styles.sentenceEv}>“{e.data}”</Text>;
}

function SvgPreview({ path }: { path: string }) {
  return (
    <View style={styles.drawPreview}>
      <Svg width={120} height={120}>
        <Path d={path} stroke="#262436" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

function VoteRow({ v, f }: { v: any; f: any }) {
  const guilty = v.guilty;
  return (
    <Animated.View style={styles.voteRow}>
      <Avatar friend={f} size={34} />
      <View style={styles.voteBody}>
        <Text style={styles.voteComment}>{v.comment}</Text>
        <Text style={[styles.voteChip, guilty ? styles.guilty : styles.notGuilty]}>
          {guilty ? 'GUILTY' : 'NOT GUILTY'}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  caseCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 16, padding: 14, marginBottom: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  meta: { flex: 1 },
  vs: { fontSize: 13, fontWeight: '900', color: theme.ink },
  status: { fontSize: 11, fontWeight: '800', color: '#8A859A', textTransform: 'uppercase', marginTop: 2 },
  seal: { fontSize: 12, fontWeight: '900', color: theme.gold },
  evidence: { marginTop: 8 },
  evLabel: { fontSize: 11, fontWeight: '900', color: '#8A859A', marginBottom: 6 },
  photoPreview: { width: 150, height: 150, borderRadius: 10 },
  drawPreview: { width: 120, height: 120, borderRadius: 10, borderWidth: 1, borderColor: theme.bgAlt },
  sentenceEv: { fontSize: 14, fontStyle: 'italic', color: '#5B5566', backgroundColor: '#FCF9EC', padding: 10, borderRadius: 10 },
  q: { fontSize: 16, fontWeight: '900', color: theme.ink, marginTop: 14, marginBottom: 8 },
  pleaCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F3EFE2', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 14, padding: 12, marginBottom: 10 },
  pleaBody: { flex: 1 },
  pleaLabel: { fontSize: 14, fontWeight: '900', color: theme.ink },
  pleaText: { fontSize: 13, color: '#6B6474', marginTop: 2 },
  tally: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  tallyNum: { fontSize: 28, fontWeight: '900', color: theme.guilty },
  tallyLabel: { fontSize: 13, color: '#8A859A' },
  votes: { marginBottom: 10 },
  voteRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 12, padding: 10, marginBottom: 6, opacity: 1 },
  voteBody: { flex: 1 },
  voteComment: { fontSize: 13, color: '#4A4553', marginBottom: 2 },
  voteChip: { fontSize: 10, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  guilty: { color: theme.guilty, borderColor: theme.guilty },
  notGuilty: { color: theme.notGuilty, borderColor: theme.notGuilty },
});
