import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { CRIMES, FRIENDS } from '../src/data/court';
import { useCourt, Evidence, Point } from '../src/state/CourtState';
import { Avatar } from '../src/components/Avatar';
import { Button, Card, Chip, CourtScreen, Divider, Eyebrow, Rise, Title, TopBar } from '../src/components/UI';
import { Doodle } from '../src/components/Doodle';
import { Icon } from '../src/components/Icon';
import { C, F } from '../src/theme';
import { Platform } from 'react-native';
import { tapFeedback } from '../src/lib/audio';

export default function FileCase() {
  const router = useRouter();
  const { fileCase } = useCourt();
  const [defendant, setDefendant] = useState('');
  const [crimeId, setCrimeId] = useState('');
  const [kind, setKind] = useState<Evidence['kind']>('sentence');
  const [text, setText] = useState('');
  const [specifics, setSpecifics] = useState('');
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [uri, setUri] = useState<string>();
  const [error, setError] = useState('');
  const selectedCrime = CRIMES.find(c => c.id === crimeId);
  useEffect(() => { if (selectedCrime && kind === 'sentence') setText(selectedCrime.evidence); }, [kind, selectedCrime]);

  const choosePhoto = async (camera = false) => {
    setError('');
    try {
      if (camera && Platform.OS !== 'web') await ImagePicker.requestCameraPermissionsAsync();
      const result = camera && Platform.OS !== 'web' ? await ImagePicker.launchCameraAsync({ quality: .7, allowsEditing: true }) : await ImagePicker.launchImageLibraryAsync({ quality: .7, allowsEditing: true });
      if (!result.canceled && result.assets[0]) setUri(result.assets[0].uri);
    } catch { setError('That photo stayed out of court. You can draw the evidence instead.'); }
  };
  const submit = () => {
    if (!defendant || !crimeId) return;
    if (kind === 'sentence' && !text.trim()) { setError('Even one damning sentence will do.'); return; }
    if (kind === 'drawing' && !strokes.length) { setError('The court requires at least one incriminating squiggle.'); return; }
    if (kind === 'photo' && !uri) { setError('Choose a photo, or switch to a drawing. No evidence degree required.'); return; }
    const result = fileCase(defendant, crimeId, { kind, text: text.trim(), strokes, uri }, undefined, specifics.trim());
    if (result.error) { setError(result.error); if (result.id) setTimeout(() => router.replace(`/case/${result.id}`), 1100); return; }
    if (result.id) router.replace(`/case/${result.id}`);
  };

  return <CourtScreen contentStyle={{ paddingBottom: 20 }}>
    <TopBar back title="FILE A COMPLAINT"/>
    <Rise><Eyebrow>FORM PC–01 • EMOTIONAL DAMAGES: YES</Eyebrow><Title style={{ marginTop: 7 }}>Who crossed a{`\n`}very small line?</Title><Text style={styles.intro}>Thirty seconds. One suspect. Absolutely no legal training.</Text></Rise>

    <Rise delay={50}><Divider label="01 · The accused"/><View style={styles.peopleGrid}>
      {FRIENDS.map(p => <Pressable key={p.id} testID={`defendant-${p.id}`} accessibilityRole="button" accessibilityLabel={`Accuse ${p.name}`} onPress={() => { tapFeedback(); setDefendant(p.id); setError(''); }} style={({ pressed }) => [styles.person, defendant === p.id && styles.personSelected, pressed && { transform: [{ scale: .96 }] }]}>
        <Avatar id={p.id} size={49} ring={defendant === p.id}/><Text style={[styles.personName, defendant === p.id && { color: C.paper }]}>{p.name}</Text>{defendant === p.id && <View style={styles.personCheck}><Icon name="check" size={11} color={C.ink}/></View>}
      </Pressable>)}
    </View></Rise>

    <Rise delay={90}><Divider label="02 · The tiny crime"/><View style={styles.crimeGrid}>
      {CRIMES.map(c => <Pressable key={c.id} testID={`crime-${c.id}`} accessibilityRole="button" onPress={() => { tapFeedback(); setCrimeId(c.id); setError(''); }} style={({ pressed }) => [styles.crime, crimeId === c.id && styles.crimeSelected, pressed && { transform: [{ scale: .98 }] }]}>
        <View style={[styles.crimeIcon, crimeId === c.id && { backgroundColor: C.coral }]}><Icon name={c.icon} size={22} color={crimeId === c.id ? C.paper : C.ink}/></View><Text style={[styles.crimeLabel, crimeId === c.id && { color: C.paper }]}>{c.label}</Text>
      </Pressable>)}
    </View>
    {selectedCrime && <Card color={C.lilac} style={styles.chargePreview}><Eyebrow color={C.ink}>THE CHARGE</Eyebrow><Text style={styles.chargeTitle}>{selectedCrime.title}</Text><Text style={styles.chargeBody}>{selectedCrime.accusation}</Text></Card>}
    <Text style={styles.fieldLabel}>ADD THE DAMNING DETAILS <Text style={styles.optional}>(OPTIONAL)</Text></Text>
    <TextInput accessibilityLabel="Add the damning details" value={specifics} onChangeText={setSpecifics} placeholder="Be specific. Be petty. Be kind." placeholderTextColor={C.muted} multiline maxLength={180} style={styles.input}/>
    </Rise>

    <Rise delay={120}><Divider label="03 · Exhibit A"/><View style={styles.evidenceTabs}>
      <Chip testID="evidence-sentence" label="One sentence" icon="quote" selected={kind === 'sentence'} onPress={() => setKind('sentence')}/>
      <Chip testID="evidence-drawing" label="Doodle" icon="pen" selected={kind === 'drawing'} onPress={() => setKind('drawing')}/>
      <Chip testID="evidence-photo" label="Photo" icon="camera" selected={kind === 'photo'} onPress={() => setKind('photo')}/>
    </View>
    <Card style={styles.evidenceCard}>
      {kind === 'sentence' && <><Eyebrow>ONE DAMNING SENTENCE</Eyebrow><TextInput testID="evidence-text" accessibilityLabel="One damning sentence" value={text} onChangeText={setText} placeholder="I saw them. The fries saw them too." placeholderTextColor={C.muted} multiline maxLength={240} style={[styles.input, styles.evidenceInput]}/></>}
      {kind === 'drawing' && <Doodle strokes={strokes} onChange={setStrokes}/>} 
      {kind === 'photo' && <View style={{ gap: 12 }}>{uri ? <Image source={{ uri }} style={styles.photo}/> : <View style={styles.photoEmpty}><Icon name="photo" size={40} color={C.muted}/><Text style={styles.photoText}>Cold, hard pixels.</Text></View>}<View style={{ flexDirection: 'row', gap: 9 }}><Button small variant="outline" icon="photo" label={uri ? 'Replace photo' : Platform.OS === 'web' ? 'Upload a photo' : 'Choose photo'} onPress={() => void choosePhoto(false)} style={{ flex: 1 }}/>{Platform.OS !== 'web' && <Button small variant="outline" icon="camera" label="Camera" onPress={() => void choosePhoto(true)} style={{ flex: 1 }}/>}</View></View>}
    </Card></Rise>

    {!!error && <View style={styles.error}><Icon name="shield" size={20} color={C.ink}/><Text style={styles.errorText}>{error}</Text></View>}
    <View style={styles.kindNote}><Icon name="shield" size={16} color={C.green}/><Text style={styles.kindText}>Prosecute the crime, never the person. No dogpiles, no appearances, no cruelty.</Text></View>
    <Button testID="file-submit" label={defendant && crimeId ? `Summon ${FRIENDS.find(p => p.id === defendant)?.name} to court` : 'Pick a suspect & a crime'} icon="gavel" disabled={!defendant || !crimeId} onPress={submit} style={{ marginTop: 15, minHeight: 62 }}/>
    <Text style={styles.footer}>BY FILING, YOU ACCEPT THAT THE JURY MAY ALSO BE UNREASONABLE.</Text>
  </CourtScreen>;
}

const styles = StyleSheet.create({
  intro: { fontFamily: F.body, fontSize: 14, lineHeight: 20, color: C.muted, marginTop: 9 },
  peopleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: { width: '18.3%', minWidth: 64, flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 3, borderRadius: 16, borderWidth: 1.5, borderColor: 'transparent' },
  personSelected: { backgroundColor: C.ink, borderColor: C.ink },
  personName: { fontFamily: F.semibold, fontSize: 11, color: C.ink },
  personCheck: { position: 'absolute', top: 5, right: 7, width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: C.lime },
  crimeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  crime: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1.5, borderColor: C.ink, borderRadius: 15, padding: 9, backgroundColor: C.paper2 },
  crimeSelected: { backgroundColor: C.ink },
  crimeIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper },
  crimeLabel: { fontFamily: F.semibold, fontSize: 11.5, color: C.ink, flex: 1 },
  chargePreview: { marginTop: 13, padding: 15, borderRadius: 17 },
  chargeTitle: { fontFamily: F.display, fontSize: 19, lineHeight: 23, color: C.ink, marginTop: 5 },
  chargeBody: { fontFamily: F.body, fontSize: 12, lineHeight: 18, color: C.ink2, marginTop: 5 },
  fieldLabel: { fontFamily: F.bold, fontSize: 9, letterSpacing: 1, color: C.ink, marginTop: 17, marginBottom: 7 },
  optional: { color: C.muted },
  input: { borderWidth: 1.5, borderColor: C.ink, borderRadius: 14, backgroundColor: C.paper2, color: C.ink, fontFamily: F.body, fontSize: 13, lineHeight: 19, padding: 13, minHeight: 54, textAlignVertical: 'top' },
  evidenceTabs: { flexDirection: 'row', gap: 7, marginBottom: 12 },
  evidenceCard: { padding: 14, borderRadius: 17 },
  evidenceInput: { borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0, minHeight: 80, fontFamily: F.italic, fontSize: 16, lineHeight: 23 },
  photo: { height: 180, borderRadius: 12, resizeMode: 'cover' },
  photoEmpty: { height: 130, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper, borderRadius: 12, borderWidth: 1, borderColor: C.line, gap: 8 },
  photoText: { fontFamily: F.italic, fontSize: 15, color: C.muted },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 13, borderRadius: 14, backgroundColor: '#FFD7CB', borderWidth: 1.5, borderColor: C.ink },
  errorText: { flex: 1, fontFamily: F.semibold, fontSize: 12, lineHeight: 17, color: C.ink },
  kindNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 15, paddingHorizontal: 4 },
  kindText: { flex: 1, fontFamily: F.medium, fontSize: 10, lineHeight: 15, color: C.muted },
  footer: { fontFamily: F.bold, fontSize: 7.5, letterSpacing: .9, textAlign: 'center', color: C.muted, marginTop: 15, marginBottom: 8 },
});
