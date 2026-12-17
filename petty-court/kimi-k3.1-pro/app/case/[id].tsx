import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCourt, CourtCase, caseAccusation, caseTitle, containsUnkindness, isFilm, verdictTally } from '../../src/state/CourtState';
import { crime, person, pleaFor } from '../../src/data/court';
import { Avatar } from '../../src/components/Avatar';
import { Button, Card, Chip, Confetti, CourtScreen, Divider, Eyebrow, IconButton, Rise, Stamp, Title, TopBar } from '../../src/components/UI';
import { DrawingPreview } from '../../src/components/Doodle';
import { Icon } from '../../src/components/Icon';
import { C, F, shadow } from '../../src/theme';
import { haptic, playSound, tapFeedback } from '../../src/lib/audio';

function CaseHeading({ c }: { c: CourtCase }) {
  return <>
    <View style={styles.progressRow}>{['PLEA', 'JURY', 'VERDICT', 'SENTENCE'].map((label, i) => { const stage = c.status === 'plea' ? 0 : c.status === 'jury' ? 1 : c.status === 'verdict' ? 2 : 3; return <React.Fragment key={label}><View style={[styles.progressStep, i <= stage && styles.progressStepActive]}><Text style={[styles.progressText, i <= stage && { color: C.ink }]}>{label}</Text></View>{i < 3 && <View style={[styles.progressLine, i < stage && { backgroundColor: C.coral }]}/>}</React.Fragment>; })}</View>
    <View style={styles.parties}><View style={styles.party}><Avatar id={c.plaintiffId} size={48}/><Text style={styles.partyName}>{person(c.plaintiffId).name}</Text><Text style={styles.partyRole}>ACCUSER</Text></View><View style={styles.vs}><Text style={styles.vsText}>V.</Text></View><View style={styles.party}><Avatar id={c.defendantId} size={48}/><Text style={styles.partyName}>{person(c.defendantId).name}</Text><Text style={styles.partyRole}>ACCUSED</Text></View></View>
    <Text style={styles.caseTitle}>{caseTitle(c)}</Text><Text style={styles.accusation}>{caseAccusation(c)}</Text>
  </>;
}

function EvidenceCard({ c }: { c: CourtCase }) {
  return <Card style={styles.evidence}><View style={styles.evidenceHead}><Eyebrow>EXHIBIT A</Eyebrow><View style={styles.authentic}><Icon name="check" size={11} color={C.green}/><Text style={styles.authenticText}>PROBABLY AUTHENTIC</Text></View></View>
    {c.evidence.kind === 'sentence' && <Text style={styles.evidenceQuote}>“{c.evidence.text}”</Text>}
    {c.evidence.kind === 'drawing' && <DrawingPreview strokes={c.evidence.strokes}/>} 
    {c.evidence.kind === 'photo' && c.evidence.uri && <Image source={{ uri: c.evidence.uri }} style={styles.evidencePhoto}/>} 
    <View style={styles.evidenceFoot}><Icon name={c.evidence.kind === 'sentence' ? 'quote' : c.evidence.kind === 'drawing' ? 'pen' : 'camera'} size={13} color={C.muted}/><Text style={styles.evidenceFootText}>SUBMITTED BY {person(c.plaintiffId).name.toUpperCase()} · {c.number}</Text></View>
  </Card>;
}

function Plea({ c }: { c: CourtCase }) {
  const { submitPlea, callJury } = useCourt();
  const mine = c.defendantId === 'you';
  const [choice, setChoice] = useState('I can explain');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!mine && !c.plea) { const timer = setTimeout(() => submitPlea(c.id, pleaFor(c.defendantId, c.crimeId)), isFilm ? 1300 : 1700); return () => clearTimeout(timer); }
  }, [c.id, c.plea, c.crimeId, c.defendantId, mine, submitPlea]);
  const enterPlea = () => {
    const full = `${choice}${detail.trim() ? `: ${detail.trim()}` : '.'}`;
    if (containsUnkindness(full)) { setError('Defend your choices, not attack your friend. Keep it petty, not personal.'); return; }
    submitPlea(c.id, full);
  };
  return <>
    {c.plea ? <Rise><Card color={C.lilac} style={styles.pleaCard}><View style={styles.pleaHead}><Avatar id={c.defendantId} size={37}/><View style={{ flex: 1 }}><Eyebrow color={C.ink}>THE DEFENCE</Eyebrow><Text style={styles.pleaName}>{person(c.defendantId).name} has entered a plea</Text></View><Icon name="quote" size={22} color={C.ink}/></View><Text style={styles.pleaText}>“{c.plea}”</Text></Card>
      <Button testID="summon-jury" label="Summon the jury" icon="gavel" onPress={() => callJury(c.id)} style={{ marginTop: 17 }}/><Text style={styles.smallPrint}>FIVE FRIENDS · ZERO LEGAL QUALIFICATIONS · ONE VERDICT</Text></Rise> : mine ? <Card style={styles.pleaForm}>
      <Eyebrow>YOUR MOVE, ACCUSED</Eyebrow><Text style={styles.formTitle}>How do you plead?</Text><View style={styles.pleaChoices}>{['Not guilty', 'I can explain', 'Guilty, but with context'].map(p => <Chip key={p} label={p} selected={choice === p} onPress={() => setChoice(p)}/>)}</View>
      <TextInput accessibilityLabel="Your defence" value={detail} onChangeText={setDetail} placeholder="Add your side. The conditioner may be called as a witness." placeholderTextColor={C.muted} maxLength={240} multiline style={styles.defenceInput}/>
      {!!error && <Text style={styles.errorText}>{error}</Text>}<Button testID="plea-submit" label="Enter my defence" icon="arrow" onPress={enterPlea}/>
    </Card> : <Card style={styles.typing}><View style={styles.typingRow}><Avatar id={c.defendantId} size={42}/><View style={{ flex: 1 }}><Eyebrow>THE ACCUSED IS RESPONDING</Eyebrow><Text style={styles.typingTitle}>{person(c.defendantId).name} is typing a suspiciously thorough defence…</Text></View></View><View style={styles.typingDots}>{[0,1,2,3,4,5,6,7,8,9,10,11].map(i => <View key={i} style={[styles.typingDash, i < 7 && { backgroundColor: C.coral }]}/>)}</View></Card>}
  </>;
}

function Jury({ c }: { c: CourtCase }) {
  const { juryFor, addNextVote, castUserVote, revealVerdict } = useCourt();
  const jury = juryFor(c);
  const next = jury[c.votes.length];
  const [comment, setComment] = useState('');
  useEffect(() => {
    if (c.status !== 'jury' || !next || next === 'you' || c.votes.length >= 5) return;
    const timer = setTimeout(() => addNextVote(c.id), isFilm ? 1300 : 1700); return () => clearTimeout(timer);
  }, [addNextVote, c.id, c.status, c.votes.length, next]);
  const tally = verdictTally(c);
  return <>
    <Card color={C.ink} style={styles.juryBox}><View style={styles.juryTop}><View><Eyebrow color={C.lime}>THE JURY BOX</Eyebrow><Text style={styles.juryTitle}>{c.votes.length < 5 ? 'Opinions are forming.' : 'A verdict is sealed.'}</Text></View><View style={styles.tally}><Text style={styles.tallyText}>{tally.guilty} G / {tally.innocent} NG</Text></View></View>
      <View style={styles.jurors}>{jury.map((id, i) => { const vote = c.votes.find(v => v.jurorId === id); return <View key={id} style={styles.juror}><View style={{ opacity: vote ? 1 : .36 }}><Avatar id={id} size={47}/></View><Text style={[styles.jurorName, vote && { color: C.paper }]}>{person(id).name}</Text><View style={[styles.votePill, vote && { backgroundColor: vote.guilty ? C.coral : C.lime }]}><Text style={[styles.votePillText, vote && { color: C.ink }]}>{vote ? vote.guilty ? 'GUILTY' : 'NOT G.' : i === c.votes.length ? 'THINKING' : 'WAITING'}</Text></View></View>; })}</View>
      <View style={styles.juryTrack}>{jury.map((_, i) => <View key={i} style={[styles.jurySegment, i < c.votes.length && { backgroundColor: C.lime }]}/>)}</View>
    </Card>
    {next === 'you' && c.votes.length < 5 && <Card color={C.lime} style={styles.userVote}><Eyebrow color={C.ink}>YOUR JURY DUTY</Eyebrow><Text style={styles.userVoteTitle}>The group needs your extremely qualified opinion.</Text><View style={{ flexDirection: 'row', gap: 9, marginVertical: 12 }}><Button small label="Guilty" variant="ink" onPress={() => castUserVote(c.id, true, comment)} style={{ flex: 1 }}/><Button small label="Not guilty" variant="paper" onPress={() => castUserVote(c.id, false, comment)} style={{ flex: 1 }}/></View><TextInput value={comment} onChangeText={setComment} placeholder="Optional courtroom mutter…" placeholderTextColor={C.muted} maxLength={120} style={styles.commentInput}/></Card>}
    {c.votes.length > 0 && <><Divider label="Live courtroom muttering"/><View style={{ gap: 10 }}>{[...c.votes].reverse().map((v, reverseIndex) => <Rise key={v.jurorId}><Card color={reverseIndex === 0 ? C.paper2 : C.paper} style={[styles.commentCard, reverseIndex === 0 && { borderColor: v.guilty ? C.coral : C.green }]}><View style={styles.commentHead}><Avatar id={v.jurorId} size={36}/><View style={{ flex: 1 }}><Text style={styles.commentName}>{person(v.jurorId).name} <Text style={styles.commentRole}>· {person(v.jurorId).role}</Text></Text><Text style={[styles.commentVote, { color: v.guilty ? C.red : C.green }]}>{v.guilty ? 'GUILTY' : 'NOT GUILTY'}</Text></View></View><Text style={styles.commentText}>“{v.comment}”</Text></Card></Rise>)}</View></>}
    {c.votes.length >= 5 && <Rise><Card color={C.coral} style={styles.sealed}><Icon name="scales" size={31} color={C.ink}/><Text style={styles.sealedTitle}>Five votes. One tiny destiny.</Text><Text style={styles.sealedSub}>Sound up. The court is about to make this unnecessarily dramatic.</Text><Button testID="reveal-verdict" label="Reveal the verdict" icon="gavel" variant="ink" onPress={() => { haptic('medium'); playSound('swoosh'); (revealVerdict as unknown); }} style={{ marginTop: 14 }}/></Card></Rise>}
  </>;
}

function Countdown({ count, c }: { count: number; c: CourtCase }) {
  const scale = useRef(new Animated.Value(.5)).current;
  useEffect(() => { scale.setValue(.45); Animated.spring(scale, { toValue: 1, speed: 9, bounciness: 12, useNativeDriver: true }).start(); }, [count, scale]);
  return <CourtScreen dark scroll={false} contentStyle={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 70 }}>
    <View style={styles.countSeal}><Icon name="scales" size={30} color={C.ink}/></View><Eyebrow color={C.lime} style={{ marginTop: 25 }}>THE JURY HAS REACHED A VERDICT</Eyebrow>
    <Text style={styles.countTitle}>Five friends.{`\n`}One tiny destiny.</Text>
    <Animated.View style={[styles.countNumber, { transform: [{ scale }] }]}><Text style={styles.countNumberText}>{count || '…'}</Text></Animated.View>
    <View style={styles.countVotes}><Text style={styles.countVotesText}>{c.votes.map(() => '◆').join('  ·  ')}</Text></View>
    <Text style={styles.countHint}>FIVE BALLOTS · ONE STAMP · ABSOLUTELY NO TAKE-BACKS.</Text>
  </CourtScreen>;
}

function Verdict({ c, onContinue }: { c: CourtCase; onContinue: () => void }) {
  const router = useRouter();
  const guilty = c.verdict === 'guilty';
  const scale = useRef(new Animated.Value(2.2)).current;
  const rotate = useRef(new Animated.Value(-15)).current;
  useEffect(() => { Animated.parallel([Animated.spring(scale, { toValue: 1, speed: 8, bounciness: 10, useNativeDriver: true }), Animated.spring(rotate, { toValue: -6, speed: 8, bounciness: 8, useNativeDriver: true })]).start(); haptic('heavy'); }, [rotate, scale]);
  const tally = verdictTally(c);
  return <CourtScreen dark contentStyle={{ paddingBottom: 35 }}><Confetti/><TopBar back dark title={c.number}/><View style={{ alignItems: 'center', paddingTop: 10 }}>
    <Eyebrow color={C.lime}>THE COURT HAS SPOKEN</Eyebrow><Animated.View style={{ transform: [{ scale }, { rotate: rotate.interpolate({ inputRange: [-15, -6], outputRange: ['-15deg', '-6deg'] }) }], marginTop: 28 }}><Stamp color={guilty ? C.coral : C.lime} style={{ borderWidth: 6, paddingHorizontal: 17 }}><Text style={{ fontSize: 39 }}>{guilty ? 'GUILTY' : 'NOT GUILTY'}</Text></Stamp></Animated.View>
    <Text style={styles.verdictTitle}>{guilty ? 'The nonsense was real.' : 'The nonsense remains unproven.'}</Text><Text style={styles.verdictCase}>{caseTitle(c)}</Text>
    <View style={styles.finalTally}><View style={styles.finalTallyItem}><Text style={[styles.finalTallyNumber, { color: C.coral }]}>{tally.guilty}</Text><Text style={styles.finalTallyLabel}>GUILTY</Text></View><View style={styles.finalTallyDivider}/><View style={styles.finalTallyItem}><Text style={[styles.finalTallyNumber, { color: C.lime }]}>{tally.innocent}</Text><Text style={styles.finalTallyLabel}>NOT GUILTY</Text></View></View>
    <Card color={C.paper2} style={styles.majority}><Eyebrow>FROM THE MAJORITY</Eyebrow><Text style={styles.majorityText}>“{c.votes.find(v => v.guilty === guilty)?.comment}”</Text><View style={styles.majorityBy}><Avatar id={c.votes.find(v => v.guilty === guilty)?.jurorId || 'maya'} size={28}/><Text style={styles.majorityName}>{person(c.votes.find(v => v.guilty === guilty)?.jurorId || 'maya').name}, apparently a legal expert now</Text></View></Card>
    <Button testID="read-sentence" label={guilty ? 'Read the ridiculous sentence' : 'Close this nonsense'} icon={guilty ? 'gavel' : 'arrow'} variant={guilty ? 'primary' : 'lime'} onPress={onContinue} style={{ width: '100%', marginTop: 22 }}/>
    <Button label="Make a verdict card" icon="share" variant="ghost" textStyle={{ color: C.paper }} onPress={() => router.push(`/share/${c.id}`)} style={{ width: '100%', marginTop: 8 }}/>
  </View></CourtScreen>;
}

function SentenceView({ c, presented = false }: { c: CourtCase; presented?: boolean }) {
  const router = useRouter();
  const { startService, toggleTask, markServed, appealCase } = useCourt();
  const [appealOpen, setAppealOpen] = useState(false);
  const [grounds, setGrounds] = useState('New evidence has surfaced');
  const [proof, setProof] = useState<string>();
  const sentence = c.sentence;
  if (!sentence) return null;
  const status = presented && c.status === 'verdict' ? 'sentence' : c.status;
  const done = c.completedTasks.length;
  const allDone = done >= sentence.tasks.length;
  const defendant = person(c.defendantId);
  const addProof = async () => { const result = await ImagePicker.launchImageLibraryAsync({ quality: .6 }); if (!result.canceled && result.assets[0]) setProof(result.assets[0].uri); };
  return <>
    <Card color={C.ink} style={styles.sentenceHero}><View style={styles.sentenceLabelRow}><Eyebrow color={C.lime}>THE SENTENCE</Eyebrow><Text style={styles.binding}>BINDING-ISH</Text></View><Icon name="gavel" size={38} color={C.coral}/><Text style={styles.sentenceTitle}>{sentence.title}</Text><Text style={styles.sentenceDecree}>{sentence.decree}</Text><View style={styles.sentencedFace}><Avatar id={c.defendantId} size={34}/><Text style={styles.sentencedTo}>SENTENCED: {defendant.name.toUpperCase()} · {c.number}</Text></View></Card>
    {c.appealResult && <Card color={c.appealResult === 'backfired' ? C.coral : C.lime} style={styles.appealResult}><Eyebrow color={C.ink}>THE CHAOS BENCH RULED</Eyebrow><Text style={styles.appealResultTitle}>{c.appealResult === 'backfired' ? 'Appeal backfired. Spectacularly.' : c.appealResult === 'reduced' ? 'A scrap of mercy.' : 'The sentence stands.'}</Text><Text style={styles.appealResultText}>{c.appealResult === 'backfired' ? 'The new evidence was worse. One bonus task has been added.' : c.appealResult === 'reduced' ? 'One task has been swept under the legal rug.' : 'The original sentence remains beautifully petty.'}</Text></Card>}
    <Divider label={status === 'served' ? 'Proof of rehabilitation-ish' : 'Terms of the sentence'}/>
    {status === 'served' ? <Rise><Card color={C.lime} style={styles.servedCard}><View style={styles.servedSeal}><Icon name="check" size={42} color={C.paper}/></View><Eyebrow color={C.ink}>CASE CLOSED · GRUDGE RELEASED</Eyebrow><Text style={styles.servedTitle}>Sentence served.</Text><Text style={styles.servedText}>{defendant.name} has completed every ridiculous term. This crime is now legally an anecdote.</Text><Button testID="make-receipt" label="Make the official receipt" icon="share" variant="ink" onPress={() => router.push(`/share/${c.id}`)} style={{ marginTop: 18 }}/><Button label="Back to the docket" variant="ghost" onPress={() => router.replace('/')} /></Card></Rise> : <>
      <View style={styles.serviceProgress}><View style={{ flex: 1 }}><Text style={styles.serviceProgressTitle}>{status === 'sentence' ? 'AWAITING ACCEPTANCE OF NONSENSE' : status === 'serving' ? `${done} OF ${sentence.tasks.length} TERMS SERVED` : 'SENTENCE READY'}</Text><View style={styles.serviceTrack}><View style={[styles.serviceFill, { width: `${Math.min(100, done / sentence.tasks.length * 100)}%` }]}/></View></View><Text style={styles.servicePercent}>{Math.round(done / sentence.tasks.length * 100)}%</Text></View>
      <View style={{ gap: 10 }}>{sentence.tasks.map((task, i) => { const checked = c.completedTasks.includes(i); return <Pressable key={`${i}-${task}`} testID={`task-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: status !== 'serving' }} disabled={status !== 'serving'} onPress={() => { haptic('light'); toggleTask(c.id, i); }} style={({ pressed }) => [styles.task, checked && styles.taskDone, status !== 'serving' && { opacity: .75 }, pressed && { transform: [{ scale: .99 }] }]}><View style={[styles.checkbox, checked && { backgroundColor: C.green }]}>{checked ? <Icon name="check" size={19} color={C.paper}/> : <Text style={styles.taskNumber}>{i + 1}</Text>}</View><Text style={[styles.taskText, checked && styles.taskTextDone]}>{task}</Text></Pressable>; })}</View>
      {status === 'sentence' && <Button testID="start-service" label={`${defendant.id === 'you' ? 'I accept' : `${defendant.name} accepts`} this nonsense`} icon="gavel" onPress={() => startService(c.id)} style={{ marginTop: 18 }}/>} 
      {status === 'serving' && <>
        <Pressable accessibilityRole="button" onPress={() => void addProof()} style={styles.proof}><Icon name={proof ? 'check' : 'camera'} size={20} color={C.ink}/><View style={{ flex: 1 }}><Text style={styles.proofTitle}>{proof ? 'Receipt attached' : 'Add photo proof (optional)'}</Text><Text style={styles.proofSub}>{proof ? 'Highly admissible. Extremely silly.' : 'A picture, a doodle, or honour among friends.'}</Text></View>{proof && <Image source={{ uri: proof }} style={styles.proofThumb}/>}</Pressable>
        <Button testID="complete-sentence" label={allDone ? 'Mark sentence served' : `${sentence.tasks.length - done} term${sentence.tasks.length - done === 1 ? '' : 's'} still to serve`} icon="check" variant={allDone ? 'primary' : 'outline'} disabled={!allDone} onPress={() => { haptic('success'); markServed(c.id); }} style={{ marginTop: 14 }}/>
        <Text style={styles.followUp}>The court keeps this on the docket until it’s done. No streaks. No punishment. Just a gentle, persistent gavel.</Text>
      </>}
      {c.defendantId === 'you' && !c.appealed && <View style={styles.appealArea}><Button label="Appeal to the Chaos Bench" icon="balance" variant="ghost" onPress={() => setAppealOpen(!appealOpen)}/>{appealOpen && <Card color={C.lilac} style={styles.appealForm}><Eyebrow color={C.ink}>ONE APPEAL · REAL-ish CONSEQUENCES</Eyebrow><Text style={styles.appealWarning}>The bench may reduce your sentence. It may also find new evidence and make it worse.</Text><View style={styles.appealGrounds}>{['The jury was hungry', 'New evidence has surfaced', 'This attacks my lifestyle'].map(g => <Chip key={g} label={g} selected={grounds === g} onPress={() => setGrounds(g)}/>)}</View><Button testID="appeal-submit" label="Risk the appeal" variant="ink" icon="gavel" onPress={() => { appealCase(c.id, grounds); setAppealOpen(false); }}/></Card>}</View>}
    </>}
  </>;
}

function ClosedCase({ c }: { c: CourtCase }) {
  const router = useRouter();
  const acquitted = c.verdict === 'not-guilty';
  return <Card color={acquitted ? C.lime : C.lilac} style={styles.servedCard}><View style={[styles.servedSeal, { backgroundColor: acquitted ? C.green : C.ink }]}><Icon name={acquitted ? 'check' : 'shield'} size={40} color={C.paper}/></View><Eyebrow color={C.ink}>{acquitted ? 'VERDICT ENTERED · CASE CLOSED' : 'CLOSED BY CONSENT · NO VERDICT'}</Eyebrow><Text style={styles.servedTitle}>{acquitted ? 'Not guilty.' : 'Friendship wins.'}</Text><Text style={styles.servedText}>{acquitted ? 'Reasonable doubt carried the day. The wrapper’s testimony remains deeply suspicious.' : 'This bit ended without a penalty or a mark against anyone. The court remembers that you were kind, not that you lost.'}</Text>{acquitted && <Button label="Make a verdict card" icon="share" variant="ink" onPress={() => router.push(`/share/${c.id}`)} style={{ marginTop: 17 }}/>}<Button label="Back to the docket" variant="ghost" onPress={() => router.replace('/')}/></Card>;
}

function OptOutButton({ c }: { c: CourtCase }) {
  const { optOut } = useCourt(); const [confirm, setConfirm] = useState(false);
  return <View style={{ marginTop: 12 }}><Button testID="opt-out" label={confirm ? 'Confirm: close kindly, with no verdict' : 'Opt out of this bit'} variant="ghost" icon={confirm ? 'check' : 'shield'} onPress={() => { if (confirm) optOut(c.id); else setConfirm(true); }}/>{confirm && <Text style={styles.followUp}>No penalty. No record of guilt. No hard feelings.</Text>}</View>;
}

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCase, revealVerdict } = useCourt();
  const router = useRouter();
  const c = getCase(id);
  const [count, setCount] = useState<number | null>(null);
  const [presented, setPresented] = useState(false);
  useEffect(() => {
    if (count === null) return;
    if (count === 0) { const timer = setTimeout(() => { revealVerdict(c?.id || ''); setCount(null); }, 550); return () => clearTimeout(timer); }
    playSound('tick'); if (count <= 2) haptic('medium');
    const timer = setTimeout(() => setCount(n => n === null ? null : n - 1), 1000); return () => clearTimeout(timer);
  }, [c?.id, count, revealVerdict]);
  if (!c) return <CourtScreen><TopBar back/><Title>Case missing.</Title><Text style={styles.accusation}>It may have left the courtroom saying “on my way”.</Text><Button label="Back to docket" onPress={() => router.replace('/')}/></CourtScreen>;
  if (count !== null) return <Countdown count={count} c={c}/>;
  if (c.status === 'verdict' && !presented) return <Verdict c={c} onContinue={() => { if (c.verdict === 'guilty') setPresented(true); else router.replace('/'); }}/>;
  const showSentence = ['sentence', 'serving', 'served'].includes(c.status) || presented;
  return <CourtScreen contentStyle={{ paddingBottom: 35 }}><TopBar back title={c.number}/><CaseHeading c={c}/>{!showSentence && <EvidenceCard c={c}/>}<Divider label={showSentence ? 'The punishment fits the petty' : c.status === 'plea' ? 'The defence' : c.status === 'jury' ? 'Deliberations' : 'Court business'}/>
    {c.status === 'plea' && <Plea c={c}/>} 
    {c.status === 'jury' && <JuryWithReveal c={c} onReveal={() => setCount(5)}/>} 
    {showSentence && <SentenceView c={c} presented={presented}/>} 
    {c.status === 'closed' && <ClosedCase c={c}/>} 
    {!['closed', 'served'].includes(c.status) && <OptOutButton c={c}/>} 
  </CourtScreen>;
}

function JuryWithReveal({ c, onReveal }: { c: CourtCase; onReveal: () => void }) {
  const { juryFor, addNextVote, castUserVote } = useCourt();
  const jury = juryFor(c); const next = jury[c.votes.length]; const [comment, setComment] = useState('');
  useEffect(() => { if (c.status !== 'jury' || !next || next === 'you' || c.votes.length >= 5) return; const timer = setTimeout(() => addNextVote(c.id), isFilm ? 1300 : 1600); return () => clearTimeout(timer); }, [addNextVote, c.id, c.status, c.votes.length, next]);
  const tally = verdictTally(c);
  return <><Card color={C.ink} style={styles.juryBox}><View style={styles.juryTop}><View style={{ flex: 1 }}><Eyebrow color={C.lime}>THE JURY BOX</Eyebrow><Text style={styles.juryTitle}>{c.votes.length < 5 ? 'Opinions are forming.' : 'A verdict is sealed.'}</Text></View><View style={styles.tally}><Text style={styles.tallyText}>{tally.guilty} G / {tally.innocent} NG</Text></View></View><View style={styles.jurors}>{jury.map((id, i) => { const vote = c.votes.find(v => v.jurorId === id); return <View key={id} style={styles.juror}><View style={{ opacity: vote ? 1 : .36 }}><Avatar id={id} size={47}/></View><Text style={[styles.jurorName, vote && { color: C.paper }]}>{person(id).name}</Text><View style={[styles.votePill, vote && { backgroundColor: vote.guilty ? C.coral : C.lime }]}><Text style={[styles.votePillText, vote && { color: C.ink }]}>{vote ? vote.guilty ? 'GUILTY' : 'NOT G.' : i === c.votes.length ? 'THINKING' : 'WAITING'}</Text></View></View>; })}</View><View style={styles.juryTrack}>{jury.map((_, i) => <View key={i} style={[styles.jurySegment, i < c.votes.length && { backgroundColor: C.lime }]}/>)}</View></Card>
    {next === 'you' && c.votes.length < 5 && <Card color={C.lime} style={styles.userVote}><Eyebrow color={C.ink}>YOUR JURY DUTY</Eyebrow><Text style={styles.userVoteTitle}>The group needs your extremely qualified opinion.</Text><View style={{ flexDirection: 'row', gap: 9, marginVertical: 12 }}><Button testID="vote-guilty" small label="Guilty" variant="ink" onPress={() => castUserVote(c.id, true, comment)} style={{ flex: 1 }}/><Button testID="vote-not-guilty" small label="Not guilty" variant="paper" onPress={() => castUserVote(c.id, false, comment)} style={{ flex: 1 }}/></View><TextInput value={comment} onChangeText={setComment} placeholder="Optional courtroom mutter…" placeholderTextColor={C.muted} maxLength={120} style={styles.commentInput}/></Card>}
    {c.votes.length > 0 && <><Divider label="Live courtroom muttering"/><View style={{ gap: 10 }}>{[...c.votes].reverse().map((v, reverseIndex) => <Rise key={v.jurorId}><Card color={reverseIndex === 0 ? C.paper2 : C.paper} style={[styles.commentCard, reverseIndex === 0 && { borderColor: v.guilty ? C.coral : C.green }]}><View style={styles.commentHead}><Avatar id={v.jurorId} size={36}/><View style={{ flex: 1 }}><Text style={styles.commentName}>{person(v.jurorId).name} <Text style={styles.commentRole}>· {person(v.jurorId).role}</Text></Text><Text style={[styles.commentVote, { color: v.guilty ? C.red : C.green }]}>{v.guilty ? 'GUILTY' : 'NOT GUILTY'}</Text></View></View><Text style={styles.commentText}>“{v.comment}”</Text></Card></Rise>)}</View></>}
    {c.votes.length >= 5 && <Rise><Card color={C.coral} style={styles.sealed}><Icon name="scales" size={31} color={C.ink}/><Text style={styles.sealedTitle}>Five votes. One tiny destiny.</Text><Text style={styles.sealedSub}>Sound up. The court is about to make this unnecessarily dramatic.</Text><Button testID="reveal-verdict" label="Reveal the verdict" icon="gavel" variant="ink" onPress={onReveal} style={{ marginTop: 14 }}/></Card></Rise>}</>;
}

const styles = StyleSheet.create({
  progressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  progressStep: { paddingVertical: 5, paddingHorizontal: 7, borderRadius: 6, backgroundColor: C.line },
  progressStepActive: { backgroundColor: C.lime },
  progressText: { fontFamily: F.bold, fontSize: 7, letterSpacing: .5, color: C.muted },
  progressLine: { height: 2, flex: 1, backgroundColor: C.line },
  parties: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 },
  party: { alignItems: 'center', minWidth: 74 },
  partyName: { fontFamily: F.bold, fontSize: 12, color: C.ink, marginTop: 5 },
  partyRole: { fontFamily: F.bold, fontSize: 7, letterSpacing: 1, color: C.muted, marginTop: 2 },
  vs: { width: 31, height: 31, borderRadius: 16, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center', marginBottom: 23, transform: [{ rotate: '-8deg' }] },
  vsText: { fontFamily: F.displayBlack, fontSize: 14, color: C.ink },
  caseTitle: { fontFamily: F.display, fontSize: 28, lineHeight: 33, letterSpacing: -.5, textAlign: 'center', color: C.ink, marginTop: 14 },
  accusation: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.muted, textAlign: 'center', marginTop: 7, marginBottom: 17 },
  evidence: { padding: 16, transform: [{ rotate: '.35deg' }] },
  evidenceHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  authentic: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  authenticText: { fontFamily: F.bold, fontSize: 6.5, letterSpacing: .5, color: C.green },
  evidenceQuote: { fontFamily: F.italic, fontSize: 16, lineHeight: 24, color: C.ink, marginVertical: 13 },
  evidencePhoto: { height: 200, resizeMode: 'cover', borderRadius: 12, marginTop: 12 },
  evidenceFoot: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  evidenceFootText: { fontFamily: F.bold, fontSize: 7, letterSpacing: .6, color: C.muted },
  pleaCard: { padding: 16 },
  pleaHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  pleaName: { fontFamily: F.semibold, fontSize: 10, color: C.ink2, marginTop: 2 },
  pleaText: { fontFamily: F.italic, fontSize: 14, lineHeight: 21, color: C.ink, marginTop: 13 },
  smallPrint: { fontFamily: F.bold, fontSize: 7, letterSpacing: 1, color: C.muted, textAlign: 'center', marginTop: 13 },
  pleaForm: { padding: 16 },
  formTitle: { fontFamily: F.display, fontSize: 25, color: C.ink, marginTop: 5, marginBottom: 13 },
  pleaChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  defenceInput: { minHeight: 90, borderRadius: 13, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.paper, fontFamily: F.body, fontSize: 13, color: C.ink, padding: 12, marginVertical: 13, textAlignVertical: 'top' },
  errorText: { fontFamily: F.semibold, color: C.red, fontSize: 11, lineHeight: 16, marginBottom: 10 },
  typing: { padding: 17 },
  typingRow: { flexDirection: 'row', gap: 11, alignItems: 'center' },
  typingTitle: { fontFamily: F.medium, fontSize: 11, lineHeight: 16, color: C.ink, marginTop: 4 },
  typingDots: { flexDirection: 'row', gap: 5, marginTop: 16 },
  typingDash: { flex: 1, height: 5, backgroundColor: C.line, borderRadius: 3 },
  juryBox: { padding: 16 },
  juryTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  juryTitle: { fontFamily: F.display, fontSize: 21, color: C.paper, marginTop: 4 },
  tally: { backgroundColor: C.ink2, padding: 8, borderRadius: 9 },
  tallyText: { fontFamily: F.black, fontSize: 10, color: C.lime },
  jurors: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 },
  juror: { alignItems: 'center', width: '19%', gap: 4 },
  jurorName: { fontFamily: F.semibold, fontSize: 9, color: C.muted },
  votePill: { borderRadius: 5, backgroundColor: C.ink2, paddingVertical: 3, paddingHorizontal: 4, minWidth: 48, alignItems: 'center' },
  votePillText: { fontFamily: F.black, fontSize: 6.5, letterSpacing: .2, color: C.muted },
  juryTrack: { flexDirection: 'row', gap: 5, marginTop: 15 },
  jurySegment: { height: 4, flex: 1, borderRadius: 2, backgroundColor: C.ink2 },
  commentCard: { padding: 13, borderRadius: 17 },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  commentName: { fontFamily: F.bold, fontSize: 11, color: C.ink },
  commentRole: { fontFamily: F.medium, fontSize: 8, color: C.muted },
  commentVote: { fontFamily: F.black, fontSize: 8, letterSpacing: .8, marginTop: 3 },
  commentText: { fontFamily: F.body, fontSize: 11, lineHeight: 16, color: C.ink2, marginTop: 9 },
  sealed: { marginTop: 17, alignItems: 'center', padding: 20, ...shadow },
  sealedTitle: { fontFamily: F.display, fontSize: 22, color: C.ink, textAlign: 'center', marginTop: 9 },
  sealedSub: { fontFamily: F.medium, fontSize: 11, lineHeight: 16, color: C.ink2, textAlign: 'center', marginTop: 6 },
  userVote: { marginTop: 13 },
  userVoteTitle: { fontFamily: F.display, fontSize: 18, lineHeight: 23, color: C.ink, marginTop: 5 },
  commentInput: { borderWidth: 1, borderColor: C.ink, borderRadius: 10, backgroundColor: C.paper2, fontFamily: F.body, color: C.ink, padding: 10, fontSize: 12 },
  countSeal: { width: 65, height: 65, borderRadius: 22, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-5deg' }] },
  countTitle: { fontFamily: F.display, fontSize: 31, lineHeight: 37, color: C.paper, textAlign: 'center', marginTop: 12 },
  countNumber: { width: 175, height: 175, borderRadius: 88, borderWidth: 3, borderColor: C.coral, backgroundColor: C.ink2, alignItems: 'center', justifyContent: 'center', marginVertical: 32, ...shadow },
  countNumberText: { fontFamily: F.displayBlack, fontSize: 112, color: C.coral, lineHeight: 120 },
  countVotes: { backgroundColor: C.ink2, padding: 12, borderRadius: 10 },
  countVotesText: { fontFamily: F.black, fontSize: 17, color: C.paper, letterSpacing: 2 },
  countHint: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.muted, textAlign: 'center', marginTop: 18 },
  verdictTitle: { fontFamily: F.display, fontSize: 29, color: C.paper, textAlign: 'center', marginTop: 25 },
  verdictCase: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.line, textAlign: 'center', marginTop: 7 },
  finalTally: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 33, marginVertical: 23 },
  finalTallyItem: { alignItems: 'center', minWidth: 75 },
  finalTallyNumber: { fontFamily: F.displayBlack, fontSize: 43 },
  finalTallyLabel: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.line },
  finalTallyDivider: { width: 1, height: 46, backgroundColor: C.ink2 },
  majority: { width: '100%', padding: 16 },
  majorityText: { fontFamily: F.italic, fontSize: 13, lineHeight: 19, color: C.ink, marginTop: 9 },
  majorityBy: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 11 },
  majorityName: { flex: 1, fontFamily: F.medium, fontSize: 9, lineHeight: 13, color: C.muted },
  sentenceHero: { padding: 20, alignItems: 'flex-start' },
  sentenceLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 17 },
  binding: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.line, borderWidth: 1, borderColor: C.muted, padding: 5, borderRadius: 5, transform: [{ rotate: '3deg' }] },
  sentenceTitle: { fontFamily: F.display, fontSize: 28, lineHeight: 33, color: C.paper, marginTop: 13 },
  sentenceDecree: { fontFamily: F.body, fontSize: 13, lineHeight: 20, color: C.line, marginTop: 8 },
  sentencedFace: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 17, paddingTop: 13, borderTopWidth: 1, borderTopColor: C.ink2, width: '100%' },
  sentencedTo: { fontFamily: F.bold, fontSize: 8, letterSpacing: .8, color: C.lime },
  serviceProgress: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 14 },
  serviceProgressTitle: { fontFamily: F.bold, fontSize: 8, letterSpacing: 1, color: C.muted },
  serviceTrack: { height: 6, backgroundColor: C.line, borderRadius: 3, marginTop: 7, overflow: 'hidden' },
  serviceFill: { height: 6, backgroundColor: C.coral, borderRadius: 3 },
  servicePercent: { fontFamily: F.displayBlack, fontSize: 24, color: C.ink },
  task: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, backgroundColor: C.paper2, borderRadius: 17, borderWidth: 1.5, borderColor: C.ink },
  taskDone: { backgroundColor: '#E4F3E9', borderColor: C.green },
  checkbox: { width: 31, height: 31, borderRadius: 10, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper },
  taskNumber: { fontFamily: F.displayBlack, fontSize: 15, color: C.ink },
  taskText: { flex: 1, fontFamily: F.medium, fontSize: 11.5, lineHeight: 17, color: C.ink },
  taskTextDone: { color: C.green },
  proof: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 14, padding: 12, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.ink },
  proofTitle: { fontFamily: F.semibold, fontSize: 11, color: C.ink },
  proofSub: { fontFamily: F.body, fontSize: 9, color: C.muted, marginTop: 2 },
  proofThumb: { width: 39, height: 39, borderRadius: 8 },
  followUp: { fontFamily: F.body, fontSize: 10, lineHeight: 15, color: C.muted, textAlign: 'center', marginTop: 12 },
  appealArea: { marginTop: 10 },
  appealForm: { padding: 15 },
  appealWarning: { fontFamily: F.medium, fontSize: 11, lineHeight: 16, color: C.ink, marginTop: 7 },
  appealGrounds: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginVertical: 13 },
  appealResult: { marginTop: 13 },
  appealResultTitle: { fontFamily: F.display, fontSize: 21, color: C.ink, marginTop: 5 },
  appealResultText: { fontFamily: F.medium, fontSize: 11, lineHeight: 16, color: C.ink2, marginTop: 5 },
  servedCard: { alignItems: 'center', padding: 23 },
  servedSeal: { width: 82, height: 82, borderRadius: 41, backgroundColor: C.green, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 20, transform: [{ rotate: '-7deg' }], ...shadow },
  servedTitle: { fontFamily: F.displayBlack, fontSize: 35, color: C.ink, marginTop: 8 },
  servedText: { fontFamily: F.body, fontSize: 13, lineHeight: 19, color: C.ink2, textAlign: 'center', marginTop: 8 },
});
