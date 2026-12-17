import React, { forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CourtCase, caseTitle, verdictTally } from '../state/CourtState';
import { person } from '../data/court';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { C, F } from '../theme';

export const SharePoster = forwardRef<any, { c: CourtCase }>(function SharePoster({ c }, ref) {
  const tally = verdictTally(c);
  const served = c.status === 'served';
  const guilty = c.verdict === 'guilty';
  return <View ref={ref} collapsable={false} style={styles.poster}>
    <View style={styles.corner}/><View style={styles.head}><View style={styles.logo}><Icon name="scales" size={23} color={C.ink}/></View><View style={{ flex: 1 }}><Text style={styles.brand}>PETTY COURT</Text><Text style={styles.brandSub}>SMALL CRIMES. BIG JUSTICE.</Text></View><Text style={styles.number}>{c.number}</Text></View>
    <View style={styles.rule}/><View style={styles.parties}><View style={styles.party}><Avatar id={c.plaintiffId} size={51}/><Text style={styles.partyName}>{person(c.plaintiffId).name.toUpperCase()}</Text></View><Text style={styles.vs}>V.</Text><View style={styles.party}><Avatar id={c.defendantId} size={51}/><Text style={styles.partyName}>{person(c.defendantId).name.toUpperCase()}</Text></View></View>
    <Text style={styles.charge} numberOfLines={2}>{caseTitle(c)}</Text>
    <View style={[styles.stamp, { borderColor: served ? C.green : guilty ? C.coral : C.green }]}><Text style={[styles.stampText, { color: served ? C.green : guilty ? C.coral : C.green }]}>{served ? 'SERVED' : guilty ? 'GUILTY' : 'NOT GUILTY'}</Text></View>
    <Text style={styles.tally}>{served ? `${c.sentence?.tasks.length || 3} / ${c.sentence?.tasks.length || 3} TERMS COMPLETE` : `${tally.guilty} GUILTY  ·  ${tally.innocent} NOT GUILTY`}</Text>
    {c.sentence ? <View style={styles.sentence}><Text style={styles.sentenceLabel}>{served ? 'RIDICULOUS SENTENCE COMPLETED' : 'THE RIDICULOUS SENTENCE'}</Text><Text style={styles.sentenceTitle} numberOfLines={2}>{c.sentence.title}</Text><Text style={styles.sentenceBody} numberOfLines={2}>{served ? 'Every term served. Grudge downgraded to an anecdote.' : c.sentence.decree}</Text></View> : <View style={styles.sentence}><Text style={styles.sentenceLabel}>THE COURT FINDS</Text><Text style={styles.sentenceTitle}>Reasonable doubt. Unreasonable group chat.</Text></View>}
    <View style={styles.footer}><View><Text style={styles.signature}>The Hon. Tiny Gavel</Text><Text style={styles.footerSub}>PETTY, NOT CRUEL · SHARED BY YOU</Text></View><View style={styles.barcode}>{[3,1,4,2,1,3,2,4,1,2,3,1].map((w,i) => <View key={i} style={{ width: w, height: 25, backgroundColor: C.ink, marginRight: 2 }}/>)}</View></View>
  </View>;
});

const styles = StyleSheet.create({
  poster: { width: '100%', aspectRatio: .8, backgroundColor: C.paper2, borderRadius: 25, borderWidth: 2, borderColor: C.ink, padding: 20, overflow: 'hidden' },
  corner: { position: 'absolute', width: 90, height: 90, borderRadius: 45, backgroundColor: C.lime, right: -35, top: -35, borderWidth: 2, borderColor: C.ink },
  head: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logo: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.lime, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-5deg' }] },
  brand: { fontFamily: F.black, fontSize: 14, letterSpacing: 1.2, color: C.ink },
  brandSub: { fontFamily: F.bold, fontSize: 6.5, letterSpacing: 1.1, color: C.muted, marginTop: 2 },
  number: { fontFamily: F.bold, fontSize: 8, color: C.ink, marginTop: 23 },
  rule: { height: 2, backgroundColor: C.ink, marginTop: 14 },
  parties: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 32, marginTop: 15 },
  party: { alignItems: 'center', gap: 4 },
  partyName: { fontFamily: F.black, fontSize: 8, letterSpacing: 1, color: C.ink },
  vs: { fontFamily: F.displayBlack, fontSize: 18, color: C.coral, transform: [{ rotate: '-8deg' }] },
  charge: { fontFamily: F.display, fontSize: 18, lineHeight: 21, color: C.ink, textAlign: 'center', marginTop: 10, minHeight: 38 },
  stamp: { alignSelf: 'center', borderWidth: 5, borderRadius: 8, paddingHorizontal: 13, paddingVertical: 2, marginTop: 7, transform: [{ rotate: '-5deg' }] },
  stampText: { fontFamily: F.black, fontSize: 37, letterSpacing: 2, lineHeight: 43 },
  tally: { fontFamily: F.black, fontSize: 8, letterSpacing: 1.2, color: C.ink, textAlign: 'center', marginTop: 9 },
  sentence: { marginTop: 13, paddingTop: 11, borderTopWidth: 1, borderTopColor: C.line, alignItems: 'center' },
  sentenceLabel: { fontFamily: F.bold, fontSize: 7, letterSpacing: 1, color: C.coralDark },
  sentenceTitle: { fontFamily: F.display, fontSize: 17, lineHeight: 20, color: C.ink, textAlign: 'center', marginTop: 4 },
  sentenceBody: { fontFamily: F.body, fontSize: 8.5, lineHeight: 12, color: C.muted, textAlign: 'center', marginTop: 4 },
  footer: { position: 'absolute', left: 20, right: 20, bottom: 15, borderTopWidth: 1, borderTopColor: C.ink, paddingTop: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  signature: { fontFamily: F.italic, fontSize: 12, color: C.ink },
  footerSub: { fontFamily: F.bold, fontSize: 5.5, letterSpacing: .8, color: C.muted, marginTop: 3 },
  barcode: { flexDirection: 'row', alignItems: 'flex-end' },
});
