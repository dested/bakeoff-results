import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, CourtScreen, Divider, Eyebrow, Rise, Title, TopBar } from '../src/components/UI';
import { Icon } from '../src/components/Icon';
import { useCourt } from '../src/state/CourtState';
import { C, F } from '../src/theme';

export default function Rules() {
  const router = useRouter();
  const { resetCourt } = useCourt();
  const [confirm, setConfirm] = useState(false);
  return <CourtScreen><TopBar back title="THE KIND COURT"/><Rise><View style={styles.seal}><Icon name="shield" size={44} color={C.ink}/></View><Eyebrow>HOUSE RULES · NON-NEGOTIABLE</Eyebrow><Title style={{ marginTop: 8 }}>Petty is the game.{`\n`}<Text style={{ color: C.coral }}>Cruelty isn’t.</Text></Title><Text style={styles.intro}>A friend should be able to laugh, opt out, and still want to get fries with you tomorrow.</Text></Rise>
    <Rise delay={60}><View style={{ marginTop: 22, gap: 12 }}>{[
      ['01', 'Prosecute the act, never the person.', 'Charges are about fries, timing, and borrowed stuff. Appearance, identity, bodies, threats, and personal abuse have no place on a docket. Cruel text is stopped at filing.'],
      ['02', 'One tiny crime. One trial.', 'Duplicate active cases are blocked, juries are limited to five, and there is no public feed or pile-on button. A grudge is not a popularity contest.'],
      ['03', 'Everyone gets an easy exit.', 'Sentences are doable, consent-based, and have non-food alternatives. Anyone can end the bit. There are no streaks, public rankings, debt, or punishment for walking away.'],
      ['04', 'Private until you choose otherwise.', 'There is no account and no server. Cases stay on this device. A verdict card is only exported when you deliberately share it. Nothing is posted for you.'],
    ].map(([n, title, body]) => <Card key={n} style={styles.rule}><View style={styles.ruleNumber}><Text style={styles.ruleNumberText}>{n}</Text></View><View style={{ flex: 1 }}><Text style={styles.ruleTitle}>{title}</Text><Text style={styles.ruleBody}>{body}</Text></View></Card>)}</View></Rise>
    <Rise delay={100}><Card color={C.lilac} style={styles.local}><Icon name="scales" size={28} color={C.ink}/><Text style={styles.localTitle}>A very small legal system.</Text><Text style={styles.localText}>Petty Court is a toy, not legal advice, arbitration, or a place to resolve real harm. If something actually hurts, talk to your friend or someone you trust.</Text></Card></Rise>
    <Button label="Back to the very serious court" variant="ink" icon="gavel" onPress={() => router.back()} style={{ marginTop: 18 }}/>
    <Divider label="Local court administration"/><Text style={styles.resetText}>Want a fresh fictional docket? This resets only this device’s cases and demo history.</Text><Button label={confirm ? 'Tap again to reset the docket' : 'Reset local court'} variant="outline" onPress={() => { if (confirm) { resetCourt(); setConfirm(false); router.replace('/'); } else setConfirm(true); }}/>
  </CourtScreen>;
}

const styles = StyleSheet.create({
  seal: { width: 76, height: 76, borderRadius: 25, backgroundColor: C.lime, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }], marginBottom: 22 },
  intro: { fontFamily: F.body, fontSize: 14, lineHeight: 21, color: C.muted, marginTop: 10 },
  rule: { flexDirection: 'row', gap: 13, padding: 15 },
  ruleNumber: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center' },
  ruleNumberText: { fontFamily: F.displayBlack, fontSize: 15, color: C.ink },
  ruleTitle: { fontFamily: F.bold, fontSize: 13, lineHeight: 18, color: C.ink },
  ruleBody: { fontFamily: F.body, fontSize: 11, lineHeight: 17, color: C.muted, marginTop: 5 },
  local: { marginTop: 16, alignItems: 'center', padding: 20 },
  localTitle: { fontFamily: F.display, fontSize: 22, color: C.ink, marginTop: 8 },
  localText: { fontFamily: F.body, fontSize: 11.5, lineHeight: 17, color: C.ink2, textAlign: 'center', marginTop: 7 },
  resetText: { fontFamily: F.body, fontSize: 11, lineHeight: 16, color: C.muted, textAlign: 'center', marginBottom: 13 },
});
