import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useCourt, caseTitle } from '../src/state/CourtState';
import { person } from '../src/data/court';
import { Avatar } from '../src/components/Avatar';
import { Button, Card, CourtScreen, Divider, Eyebrow, Rise, Title, TopBar } from '../src/components/UI';
import { Icon } from '../src/components/Icon';
import { C, F } from '../src/theme';
import { tapFeedback } from '../src/lib/audio';

export default function Sentences() {
  const router = useRouter();
  const { cases } = useCourt();
  const sentenced = cases.filter(c => c.sentence && (c.defendantId === 'you' || c.plaintiffId === 'you'));
  const active = sentenced.filter(c => c.status !== 'served');
  const served = sentenced.filter(c => c.status === 'served');
  return <CourtScreen nav><TopBar title="SENTENCE SERVICE"/><Rise><Eyebrow>THE DEPARTMENT OF CONSEQUENCES</Eyebrow><Title style={{ marginTop: 7 }}>Nonsense must{`\n`}be served.</Title><Text style={styles.intro}>No disappearing into the group chat. The court follows up until every ridiculous term is done.</Text></Rise>
    <Rise delay={60}><Divider label={`${active.length} outstanding sentence${active.length === 1 ? '' : 's'}`}/>{active.length ? <View style={{ gap: 14 }}>{active.map(c => { const total = c.sentence?.tasks.length || 1; const done = c.completedTasks.length; return <Card key={c.id} color={c.defendantId === 'you' ? C.coral : C.blue} style={styles.sentenceCard}><View style={styles.cardTop}><Eyebrow color={C.ink}>{c.defendantId === 'you' ? 'YOUR SENTENCE' : `OVERSEEING ${person(c.defendantId).name.toUpperCase()}`}</Eyebrow><Text style={styles.caseNo}>{c.number}</Text></View><Text style={styles.sentenceTitle}>{c.sentence?.title}</Text><Text style={styles.crimeTitle}>{caseTitle(c)}</Text><View style={styles.progressRow}><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${done / total * 100}%` }]}/></View><Text style={styles.progressText}>{done}/{total}</Text></View><View style={styles.nextTask}><View style={styles.nextNumber}><Text style={styles.nextNumberText}>{Math.min(done + 1, total)}</Text></View><Text style={styles.nextText} numberOfLines={2}>{c.sentence?.tasks[Math.min(done, total - 1)]}</Text></View><Button label={c.status === 'sentence' || c.status === 'verdict' ? 'Review sentence' : 'Continue serving'} icon="arrow" variant="ink" onPress={() => { tapFeedback(); router.push(`/case/${c.id}`); }} style={{ marginTop: 14 }}/></Card>; })}</View> : <Card color={C.lime} style={styles.clear}><Icon name="check" size={38} color={C.ink}/><Text style={styles.clearTitle}>Your slate is suspiciously clean.</Text><Text style={styles.clearText}>Enjoy it. Somebody is probably borrowing your charger right now.</Text><Button label="File a case" variant="ink" icon="plus" onPress={() => router.push('/file')} style={{ marginTop: 15 }}/></Card>}</Rise>
    <Rise delay={100}><Divider label="Served & spiritually rehabilitated"/><View style={{ gap: 10 }}>{served.map(c => <Pressable key={c.id} onPress={() => { tapFeedback(); router.push(`/case/${c.id}`); }} style={styles.servedRow}><Avatar id={c.defendantId} size={45}/><View style={{ flex: 1 }}><Text style={styles.servedTitle}>{c.sentence?.title}</Text><Text style={styles.servedSub}>{person(c.defendantId).name} · {c.sentence?.tasks.length}/{c.sentence?.tasks.length} TERMS COMPLETE</Text></View><View style={styles.servedCheck}><Icon name="check" size={18} color={C.paper}/></View></Pressable>)}</View></Rise>
    <Rise delay={140}><Card color={C.lilac} style={styles.kindCard}><Icon name="shield" size={27} color={C.ink}/><View style={{ flex: 1 }}><Text style={styles.kindTitle}>Repair, not humiliation.</Text><Text style={styles.kindText}>Every term is small, doable, and consent-based. Food can always be swapped for a sincere note. Opting out ends the bit.</Text></View></Card></Rise>
    <Text style={styles.footer}>NO STREAKS · NO PENALTIES · NO DEBT COLLECTORS (EXCEPT THEO)</Text>
  </CourtScreen>;
}

const styles = StyleSheet.create({
  intro: { fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.muted, marginTop: 9 },
  sentenceCard: { padding: 17 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  caseNo: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.ink2 },
  sentenceTitle: { fontFamily: F.display, fontSize: 24, lineHeight: 28, color: C.ink, marginTop: 10 },
  crimeTitle: { fontFamily: F.medium, fontSize: 10, color: C.ink2, marginTop: 4 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  progressTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: C.paper2, borderWidth: 1, borderColor: C.ink, overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: C.ink },
  progressText: { fontFamily: F.black, fontSize: 11, color: C.ink },
  nextTask: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.paper2, borderRadius: 13, padding: 11, marginTop: 13, borderWidth: 1, borderColor: C.ink },
  nextNumber: { width: 27, height: 27, borderRadius: 9, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  nextNumberText: { fontFamily: F.displayBlack, fontSize: 13, color: C.paper },
  nextText: { flex: 1, fontFamily: F.medium, fontSize: 10, lineHeight: 14, color: C.ink },
  clear: { alignItems: 'center', padding: 22 },
  clearTitle: { fontFamily: F.display, fontSize: 24, lineHeight: 29, color: C.ink, textAlign: 'center', marginTop: 10 },
  clearText: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.ink2, textAlign: 'center', marginTop: 7 },
  servedRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, backgroundColor: C.paper2, borderRadius: 16, borderWidth: 1.5, borderColor: C.ink },
  servedTitle: { fontFamily: F.semibold, fontSize: 11.5, color: C.ink },
  servedSub: { fontFamily: F.bold, fontSize: 7, letterSpacing: .5, color: C.muted, marginTop: 4 },
  servedCheck: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green },
  kindCard: { flexDirection: 'row', gap: 12, marginTop: 23 },
  kindTitle: { fontFamily: F.display, fontSize: 20, color: C.ink },
  kindText: { fontFamily: F.body, fontSize: 11, lineHeight: 17, color: C.ink2, marginTop: 5 },
  footer: { fontFamily: F.bold, fontSize: 7, letterSpacing: .8, color: C.muted, textAlign: 'center', marginVertical: 24 },
});
