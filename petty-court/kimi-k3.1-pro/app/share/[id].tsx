import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useCourt } from '../../src/state/CourtState';
import { SharePoster } from '../../src/components/SharePoster';
import { Button, CourtScreen, Eyebrow, Rise, Title, TopBar } from '../../src/components/UI';
import { exportVerdictWeb } from '../../src/lib/exportCard';
import { haptic, playSound } from '../../src/lib/audio';
import { C, F } from '../../src/theme';

export default function ShareCase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCase } = useCourt(); const router = useRouter(); const poster = useRef<any>(null);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const c = getCase(id);
  useEffect(() => { playSound('success'); }, []);
  if (!c) return null;
  const share = async () => {
    setBusy(true); setMessage('');
    try {
      if (Platform.OS === 'web') { await exportVerdictWeb(c); setMessage('Stamped, exported, ready for the group chat.'); }
      else {
        const uri = await captureRef(poster, { format: 'png', quality: 1, result: 'tmpfile' });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Present this extremely official verdict' });
        else setMessage('The card is ready in your recent exports.');
      }
      haptic('success');
    } catch { setMessage('The paper jammed. Try sharing again — your verdict is safe.'); }
    setBusy(false);
  };
  return <CourtScreen dark><TopBar back dark title="OFFICIAL COURT RECEIPT"/><Rise><Eyebrow color={C.lime}>MADE IN PETTY COURT · 1080 × 1350</Eyebrow><Title style={styles.title}>Freshly stamped.{`\n`}Ready for the chat.</Title><Text style={styles.intro}>No public post. No automatic sharing. Just one deeply official-looking picture, exported when you say so.</Text></Rise>
    <Rise delay={70}><View style={styles.posterWrap}><SharePoster ref={poster} c={c}/></View></Rise>
    <Button testID="share-card" label={busy ? 'Inking the stamp…' : Platform.OS === 'web' ? 'Share or download card' : 'Share verdict card'} icon="share" variant="primary" disabled={busy} onPress={() => void share()} style={{ marginTop: 19 }}/>
    <Button label="Back to the case" variant="ghost" textStyle={{ color: C.paper }} onPress={() => router.back()}/>
    {!!message && <View style={styles.message}><Text style={styles.messageText}>{message}</Text></View>}
    <Text style={styles.footer}>EXPORTED AS PNG · NO REMOTE IMAGES · NO SOCIAL MEDIA ACCOUNT NEEDED</Text>
  </CourtScreen>;
}

const styles = StyleSheet.create({
  title: { color: C.paper, marginTop: 8 },
  intro: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.line, marginTop: 9 },
  posterWrap: { marginTop: 20, padding: 8, backgroundColor: C.coral, borderRadius: 31, borderWidth: 1.5, borderColor: C.paper, transform: [{ rotate: '-.7deg' }] },
  message: { backgroundColor: C.ink2, padding: 12, borderRadius: 12, marginTop: 8 },
  messageText: { fontFamily: F.medium, color: C.lime, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  footer: { fontFamily: F.bold, fontSize: 7, letterSpacing: .8, color: C.muted, textAlign: 'center', marginTop: 16, marginBottom: 12 },
});
