import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useCourt, caseTitle } from '../src/state/CourtState';
import { PEOPLE, person } from '../src/data/court';
import { Avatar } from '../src/components/Avatar';
import { Button, Card, CourtScreen, Divider, Eyebrow, Rise, Stamp, Title, TopBar } from '../src/components/UI';
import { Icon } from '../src/components/Icon';
import { C, F } from '../src/theme';
import { tapFeedback } from '../src/lib/audio';

export default function Records() {
  const router = useRouter();
  const { cases } = useCourt();
  const [selected, setSelected] = useState('maya');
  const mine = cases.filter(c => c.plaintiffId === 'you' || c.defendantId === 'you');
  const convictions = mine.filter(c => c.defendantId === 'you' && c.verdict === 'guilty').length;
  const served = mine.filter(c => c.defendantId === 'you' && c.status === 'served').length;
  const friend = person(selected);
  const friendCases = cases.filter(c => c.plaintiffId === selected || c.defendantId === selected);
  const memories: Record<string, string> = { maya: 'Still remembers “on my way”. The conditioner remains a person of interest.', zadie: 'Has forgiven the skipped chorus. Has not forgotten a single note.', felix: 'Thinks your replies have an excellent third act. Eventually.', theo: 'Is prepared to discuss cable custody whenever you are. He brought tabs.' };
  return <CourtScreen nav>
    <TopBar title="THE RECORDS ROOM"/>
    <Rise><Eyebrow>ALEX’S PERMANENT-ish RECORD</Eyebrow><Title style={{ marginTop: 7 }}>A menace to{`\n`}<Text style={{ color: C.coral }}>punctuality.</Text></Title><Text style={styles.intro}>Otherwise surprisingly house-trained. Best passed around at parties; exported only when you choose.</Text></Rise>
    <Rise delay={50}><Card color={C.ink} style={styles.profile}><View style={styles.profileHead}><Avatar id="you" size={82} ring/><View style={{ flex: 1 }}><Text style={styles.name}>ALEX</Text><Text style={styles.role}>THE REASONABLE WILDCARD</Text><Text style={styles.profileQuote}>“I can explain, but I brought a pen just in case.”</Text></View></View><View style={styles.profileStamp}><Stamp color={C.lime}><Text style={{ fontSize: 14 }}>PETTY BUT RECOVERING</Text></Stamp></View>
      <View style={styles.stats}><View style={styles.stat}><Text style={styles.statNum}>{mine.filter(c => c.defendantId === 'you').length}</Text><Text style={styles.statLabel}>CHARGED</Text></View><View style={styles.statLine}/><View style={styles.stat}><Text style={styles.statNum}>{convictions}</Text><Text style={styles.statLabel}>GUILTY</Text></View><View style={styles.statLine}/><View style={styles.stat}><Text style={styles.statNum}>{served}</Text><Text style={styles.statLabel}>REFORMED</Text></View></View>
    </Card></Rise>

    <Rise delay={90}><Card color={C.lilac} style={styles.analysis}><View style={styles.analysisTitleRow}><Icon name="spark" size={25} color={C.ink}/><View><Eyebrow color={C.ink}>THE COURT’S ANALYSIS</Eyebrow><Text style={styles.analysisTitle}>Chaotic punctual-ish</Text></View></View><Text style={styles.analysisText}>Strong intentions. Flexible timelines. Replies are composed with real emotional range, then saved exclusively in your head.</Text>
      {[['TEMPORAL HONESTY', 23, C.coral], ['SNACK RESTRAINT', 64, C.gold], ['EVENTUAL REDEMPTION', 92, C.green]].map(([label, value, color]) => <View key={label as string} style={styles.trait}><View style={styles.traitRow}><Text style={styles.traitLabel}>{label}</Text><Text style={styles.traitValue}>{value}%</Text></View><View style={styles.traitTrack}><View style={[styles.traitFill, { width: `${value}%`, backgroundColor: color as string }]}/></View></View>)}
    </Card></Rise>

    <Rise delay={110}><Divider label="The grudge ledger"/><View style={{ gap: 10 }}>{['maya', 'zadie', 'felix'].map(id => <Pressable key={id} onPress={() => { tapFeedback(); setSelected(id); }} style={styles.grudge}><Avatar id={id} size={45}/><View style={{ flex: 1 }}><View style={styles.grudgeNameRow}><Text style={styles.grudgeName}>{person(id).name} remembers.</Text><View style={styles.grudgeBadge}><Text style={styles.grudgeBadgeText}>ACTIVE-ish</Text></View></View><Text style={styles.grudgeText}>{memories[id]}</Text></View></Pressable>)}</View></Rise>

    <Rise delay={130}><Divider label="The whole suspicious cast"/><View style={styles.cast}>{PEOPLE.filter(p => p.id !== 'you').map(p => <Pressable key={p.id} onPress={() => { tapFeedback(); setSelected(p.id); }} style={[styles.castPerson, selected === p.id && styles.castSelected]}><Avatar id={p.id} size={43}/><Text style={[styles.castName, selected === p.id && { color: C.paper }]}>{p.name}</Text></Pressable>)}</View>
      <Card color={friend.color} style={styles.friendCard}><View style={styles.friendHead}><Avatar id={friend.id} size={55}/><View style={{ flex: 1 }}><Eyebrow color={friend.ink}>{friend.role}</Eyebrow><Text style={[styles.friendName, { color: friend.ink }]}>{friend.name}</Text></View><Text style={styles.friendCases}>{friendCases.length} CASE{friendCases.length === 1 ? '' : 'S'}</Text></View><Text style={[styles.friendPersonality, { color: friend.ink }]}>{friend.personality}</Text><View style={styles.friendGrudge}><Icon name="quote" size={16} color={friend.ink}/><Text style={[styles.friendGrudgeText, { color: friend.ink }]}>{friend.grudge}</Text></View><View style={styles.friendHistory}>{friendCases.slice(0, 2).map(c => <Pressable key={c.id} onPress={() => { tapFeedback(); router.push(`/case/${c.id}`); }} style={styles.friendHistoryRow}><Icon name="record" size={15} color={friend.ink}/><View style={{ flex: 1 }}><Text style={[styles.friendHistoryTitle, { color: friend.ink }]} numberOfLines={1}>{caseTitle(c)}</Text><Text style={[styles.friendHistorySub, { color: friend.ink }]}>{person(c.plaintiffId).name} v. {person(c.defendantId).name} · {c.status === 'served' ? 'SERVED' : c.status === 'closed' ? c.verdict === 'not-guilty' ? 'ACQUITTED' : 'CLOSED' : 'ACTIVE'}</Text></View><Icon name="chevron" size={15} color={friend.ink}/></Pressable>)}</View></Card></Rise>

    <Rise delay={150}><Divider label="Your case history"/><View style={{ gap: 10 }}>{mine.map(c => <Pressable key={c.id} onPress={() => { tapFeedback(); router.push(`/case/${c.id}`); }} style={styles.history}><View style={[styles.historyIcon, { backgroundColor: c.verdict === 'guilty' ? C.coral : c.verdict === 'not-guilty' ? C.lime : C.blue }]}><Icon name={c.status === 'served' ? 'check' : c.defendantId === 'you' ? 'gavel' : 'record'} size={19} color={C.ink}/></View><View style={{ flex: 1 }}><Text style={styles.historyTitle} numberOfLines={1}>{caseTitle(c)}</Text><Text style={styles.historySub}>{person(c.plaintiffId).name} v. {person(c.defendantId).name} · {c.number}</Text></View><View style={{ alignItems: 'flex-end' }}><Text style={[styles.historyStatus, { color: c.status === 'served' ? C.green : C.ink }]}>{c.status === 'served' ? 'SERVED' : c.status === 'closed' ? c.verdict === 'not-guilty' ? 'ACQUITTED' : 'CLOSED KINDLY' : c.status === 'plea' ? 'AWAITING PLEA' : c.status === 'jury' ? 'IN SESSION' : c.verdict?.toUpperCase()}</Text><Text style={styles.historyDate}>{new Date(c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase()}</Text></View></Pressable>)}</View></Rise>
    <Text style={styles.footer}>NO LEADERBOARDS. YOUR FRIENDS ARE NOT A HIGH SCORE.</Text>
  </CourtScreen>;
}

const styles = StyleSheet.create({
  intro: { fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.muted, marginTop: 9 },
  profile: { marginTop: 19, padding: 18, position: 'relative', overflow: 'hidden' },
  profileHead: { flexDirection: 'row', gap: 15, alignItems: 'center' },
  name: { fontFamily: F.displayBlack, fontSize: 33, color: C.paper, lineHeight: 36 },
  role: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.lime, marginTop: 3 },
  profileQuote: { fontFamily: F.italic, fontSize: 11, lineHeight: 16, color: C.line, marginTop: 7 },
  profileStamp: { position: 'absolute', right: -8, top: 91, opacity: .9 },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 33, paddingTop: 17, borderTopWidth: 1, borderTopColor: C.ink2 },
  stat: { alignItems: 'center', minWidth: 70 },
  statNum: { fontFamily: F.displayBlack, fontSize: 30, color: C.paper },
  statLabel: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1.2, color: C.line },
  statLine: { width: 1, height: 33, backgroundColor: C.ink2 },
  analysis: { marginTop: 14 },
  analysisTitleRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  analysisTitle: { fontFamily: F.display, fontSize: 24, color: C.ink, marginTop: 3 },
  analysisText: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.ink2, marginTop: 11 },
  trait: { marginTop: 13 },
  traitRow: { flexDirection: 'row', justifyContent: 'space-between' },
  traitLabel: { fontFamily: F.bold, fontSize: 8, letterSpacing: .8, color: C.ink },
  traitValue: { fontFamily: F.black, fontSize: 10, color: C.ink },
  traitTrack: { height: 7, backgroundColor: C.paper2, borderRadius: 4, marginTop: 5, overflow: 'hidden', borderWidth: 1, borderColor: C.ink },
  traitFill: { height: 5, borderRadius: 3 },
  grudge: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 13, borderRadius: 16, backgroundColor: C.paper2, borderWidth: 1.5, borderColor: C.ink },
  grudgeNameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  grudgeName: { fontFamily: F.bold, fontSize: 12, color: C.ink },
  grudgeBadge: { backgroundColor: C.paper, paddingHorizontal: 5, paddingVertical: 3, borderRadius: 4 },
  grudgeBadgeText: { fontFamily: F.bold, fontSize: 6.5, letterSpacing: .5, color: C.coralDark },
  grudgeText: { fontFamily: F.body, fontSize: 10.5, lineHeight: 15, color: C.muted, marginTop: 4 },
  cast: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  castPerson: { width: '18.4%', flexGrow: 1, alignItems: 'center', paddingVertical: 8, gap: 4, borderRadius: 13 },
  castSelected: { backgroundColor: C.ink },
  castName: { fontFamily: F.semibold, fontSize: 9, color: C.ink },
  friendCard: { marginTop: 12 },
  friendHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  friendName: { fontFamily: F.display, fontSize: 25, marginTop: 3 },
  friendCases: { fontFamily: F.black, fontSize: 8, letterSpacing: 1 },
  friendPersonality: { fontFamily: F.body, fontSize: 11.5, lineHeight: 17, marginTop: 12 },
  friendGrudge: { flexDirection: 'row', gap: 7, alignItems: 'flex-start', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.ink },
  friendGrudgeText: { flex: 1, fontFamily: F.italic, fontSize: 11, lineHeight: 16 },
  friendHistory: { marginTop: 12, gap: 6 },
  friendHistoryRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 9, backgroundColor: 'rgba(255,255,255,.35)' },
  friendHistoryTitle: { fontFamily: F.semibold, fontSize: 10 },
  friendHistorySub: { fontFamily: F.bold, fontSize: 6.5, letterSpacing: .4, marginTop: 2, opacity: .75 },
  history: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  historyIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.ink },
  historyTitle: { fontFamily: F.semibold, fontSize: 11, color: C.ink },
  historySub: { fontFamily: F.medium, fontSize: 8.5, color: C.muted, marginTop: 4 },
  historyStatus: { fontFamily: F.black, fontSize: 7, letterSpacing: .7 },
  historyDate: { fontFamily: F.medium, fontSize: 8, color: C.muted, marginTop: 4 },
  footer: { fontFamily: F.bold, fontSize: 7.5, letterSpacing: 1, color: C.muted, textAlign: 'center', marginVertical: 25 },
});
