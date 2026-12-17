import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useCourt, caseTitle, verdictTally } from '../src/state/CourtState';
import { person } from '../src/data/court';
import { Avatar } from '../src/components/Avatar';
import { Button, Card, CourtScreen, Divider, Eyebrow, Rise, Title, TopBar } from '../src/components/UI';
import { Icon } from '../src/components/Icon';
import { C, F, shadow } from '../src/theme';
import { tapFeedback } from '../src/lib/audio';

export default function Docket() {
  const router = useRouter();
  const { cases } = useCourt();
  const live = cases.find(c => c.id === 'charger-live') || cases.find(c => c.plaintiffId === 'you' && c.status === 'jury');
  const incoming = cases.find(c => c.defendantId === 'you' && c.status === 'plea');
  const duty = cases.find(c => c.id === 'jury-duty' && c.status === 'jury');
  const recent = cases.find(c => c.status === 'served');
  return <CourtScreen nav>
    <TopBar/>
    <Rise><View style={styles.dateRow}><Eyebrow>COURT IS IN SESSION</Eyebrow><View style={styles.liveDot}/><Text style={styles.dateText}>THE GROUP CHAT, PRESIDING</Text></View>
      <Title size={36} style={{ marginTop: 8 }}>Good afternoon, Alex.{`\n`}<Text style={{ color: C.coral }}>Been good?</Text></Title>
    </Rise>

    {live && <Rise delay={60}><Card color={C.ink} style={styles.hero}>
      <View style={styles.heroTop}><View style={styles.sessionPill}><View style={styles.sessionDot}/><Text style={styles.sessionText}>LIVE IN COURTROOM 01</Text></View><Text style={styles.caseNo}>{live.number}</Text></View>
      <View style={styles.vsRow}><View style={styles.party}><Avatar id={live.plaintiffId} size={51}/><Text style={styles.partyText}>YOU</Text></View><View style={styles.vsSeal}><Text style={styles.vsText}>V.</Text></View><View style={styles.party}><Avatar id={live.defendantId} size={51}/><Text style={styles.partyText}>{person(live.defendantId).name.toUpperCase()}</Text></View></View>
      <Text style={styles.heroTitle}>{caseTitle(live)}</Text>
      <Text style={styles.heroSub} numberOfLines={2}>The cable entered a private arrangement. Your phone faded to 3%.</Text>
      <View style={styles.juryProgress}><Text style={styles.juryProgressText}>JURY DELIBERATING</Text><Text style={styles.juryProgressCount}>{live.votes.length}/5 VOTES</Text></View>
      <View style={styles.voteTrack}>{[0,1,2,3,4].map(i => <View key={i} style={[styles.voteSegment, i < live.votes.length && { backgroundColor: i % 2 ? C.lime : C.coral }]}/>)}</View>
      <Button label="Enter the courtroom" icon="arrow" variant="lime" onPress={() => router.push(`/case/${live.id}`)} style={{ marginTop: 17 }}/>
    </Card></Rise>}

    <Rise delay={100}><Pressable testID="file-case" accessibilityRole="button" onPress={() => { tapFeedback(); router.push('/file'); }} style={({ pressed }) => [styles.fileCard, pressed && { transform: [{ scale: .985 }, { rotate: '0deg' }] }]}>
      <View style={styles.fileIcon}><Icon name="plus" size={28} color={C.ink} strokeWidth={2.5}/></View><View style={{ flex: 1 }}><Text style={styles.fileTitle}>File a case</Text><Text style={styles.fileSub}>Someone ate the last fry? Make it official.</Text></View><Icon name="arrow" size={25} color={C.ink}/>
    </Pressable><Text style={styles.noAccount}>NO ACCOUNT · NO TOUR · JUSTICE IN UNDER 30 SECONDS</Text></Rise>

    {incoming && <Rise delay={130}><Divider label="Needs your attention"/><Card color={C.paper2} style={styles.incoming}>
      <View style={styles.incomingHead}><Avatar id={incoming.plaintiffId} size={47}/><View style={{ flex: 1 }}><Eyebrow>YOU’VE BEEN SUMMONED</Eyebrow><Text style={styles.incomingName}>{person(incoming.plaintiffId).name} v. You</Text></View><View style={styles.newBadge}><Text style={styles.newBadgeText}>NEW</Text></View></View>
      <Text style={styles.incomingTitle}>{caseTitle(incoming)}</Text><Text style={styles.incomingQuote}>“On my way” was sent from inside the shower. The shower remembers.</Text>
      <Button label="Plead your case" icon="arrow" variant="outline" onPress={() => router.push(`/case/${incoming.id}`)} style={{ marginTop: 13 }}/>
    </Card></Rise>}

    {duty && <Rise delay={150}><Pressable accessibilityRole="button" onPress={() => { tapFeedback(); router.push(`/case/${duty.id}`); }} style={({ pressed }) => [styles.duty, pressed && { opacity: .8 }]}>
      <View style={styles.dutyIcon}><Icon name="gavel" size={25} color={C.ink}/></View><View style={{ flex: 1 }}><Eyebrow color={C.ink}>YOUR JURY DUTY</Eyebrow><Text style={styles.dutyTitle}>Priya v. Zadie</Text><Text style={styles.dutySub}>Four skips. Zero choruses. One vote with your name on it.</Text></View><Icon name="chevron" size={22} color={C.ink}/>
    </Pressable></Rise>}

    {recent && <Rise delay={180}><Divider label="From the archives"/><Pressable accessibilityRole="button" onPress={() => { tapFeedback(); router.push(`/case/${recent.id}`); }} style={styles.recent}>
      <View style={styles.servedMini}><Icon name="check" size={19} color={C.paper}/></View><View style={{ flex: 1 }}><Text style={styles.recentTitle}>The Skip-Button Peace Treaty</Text><Text style={styles.recentSub}>SENTENCE SERVED · GRUDGE DOWNGRADED TO ANECDOTE</Text></View><Icon name="chevron" size={20} color={C.muted}/>
    </Pressable></Rise>}
    <View style={styles.footerSeal}><Icon name="scales" size={18} color={C.muted}/><Text style={styles.footerText}>PETTY, NOT CRUEL. THE COURT HAS RULES.</Text></View>
  </CourtScreen>;
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: C.muted },
  dateText: { fontFamily: F.bold, fontSize: 8, letterSpacing: .8, color: C.muted },
  hero: { marginTop: 20, padding: 18, borderRadius: 25, borderColor: C.ink, ...shadow },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sessionPill: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.ink2, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  sessionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.coral },
  sessionText: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.paper },
  caseNo: { fontFamily: F.bold, fontSize: 9, letterSpacing: 1, color: C.line },
  vsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginVertical: 15 },
  party: { alignItems: 'center', gap: 5 },
  partyText: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.paper },
  vsSeal: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  vsText: { fontFamily: F.displayBlack, fontSize: 15, color: C.ink },
  heroTitle: { fontFamily: F.display, fontSize: 26, lineHeight: 30, color: C.paper2, textAlign: 'center', letterSpacing: -.5 },
  heroSub: { fontFamily: F.body, fontSize: 12, lineHeight: 17, color: C.line, textAlign: 'center', marginTop: 7 },
  juryProgress: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 17 },
  juryProgressText: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.line },
  juryProgressCount: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.lime },
  voteTrack: { flexDirection: 'row', gap: 5, marginTop: 7 },
  voteSegment: { height: 5, flex: 1, borderRadius: 3, backgroundColor: C.ink2 },
  fileCard: { marginTop: 18, backgroundColor: C.coral, borderRadius: 20, borderWidth: 1.5, borderColor: C.ink, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ rotate: '-.6deg' }], ...shadow },
  fileIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper2, borderWidth: 1.5, borderColor: C.ink },
  fileTitle: { fontFamily: F.displayBlack, fontSize: 22, color: C.ink },
  fileSub: { fontFamily: F.medium, fontSize: 10.5, color: C.ink, marginTop: 1 },
  noAccount: { textAlign: 'center', fontFamily: F.bold, fontSize: 7.5, letterSpacing: 1.1, color: C.muted, marginTop: 10 },
  incoming: { padding: 16 },
  incomingHead: { flexDirection: 'row', gap: 11, alignItems: 'center' },
  incomingName: { fontFamily: F.bold, fontSize: 12, color: C.ink, marginTop: 3 },
  newBadge: { backgroundColor: C.lime, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, borderWidth: 1, borderColor: C.ink, transform: [{ rotate: '4deg' }] },
  newBadgeText: { fontFamily: F.black, fontSize: 9, color: C.ink },
  incomingTitle: { fontFamily: F.display, fontSize: 21, lineHeight: 25, color: C.ink, marginTop: 13 },
  incomingQuote: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.muted, marginTop: 6 },
  duty: { marginTop: 12, padding: 14, borderRadius: 19, backgroundColor: C.lilac, borderWidth: 1.5, borderColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dutyIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: C.paper2, borderWidth: 1, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  dutyTitle: { fontFamily: F.display, fontSize: 18, color: C.ink, marginTop: 2 },
  dutySub: { fontFamily: F.medium, fontSize: 10, lineHeight: 14, color: C.ink2, marginTop: 2 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 3 },
  servedMini: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  recentTitle: { fontFamily: F.semibold, fontSize: 12, color: C.ink },
  recentSub: { fontFamily: F.bold, fontSize: 7, letterSpacing: .5, color: C.muted, marginTop: 4 },
  footerSeal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 26, marginBottom: 7 },
  footerText: { fontFamily: F.bold, fontSize: 7.5, letterSpacing: 1, color: C.muted },
});
