import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Animated, Image, PanResponder, Platform, ScrollView, TextInput, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { ExhibitPhoto, Face } from '../../src/art';
import { CAST, CRIMES, DAMNING_LINES, YOU, byId, crimeById } from '../../src/data';
import { kindGuard, pick } from '../../src/engine';
import { play } from '../../src/sound';
import { useStore } from '../../src/store';
import { C, SHADOW_SM } from '../../src/theme';
import { BigButton, Paper, Pill, Press, Screen, SectionTitle, T, TopBar } from '../../src/ui';
import { Evidence } from '../../src/types';

const EXHIBITS = ['fries', 'charger', 'shower', 'yoghurt', 'aux', 'umbrella'];
const PEOPLE = [YOU, ...CAST];

function ExhibitPreview({ ev }: { ev: Evidence }) {
  return (
    <Paper style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white }} tint={C.white}>
      {ev.kind === 'photo' ? (
        ev.uri ? <Image source={{ uri: ev.uri }} style={{ width: 62, height: 62, borderRadius: 4, borderWidth: 2, borderColor: C.ink }} resizeMode="cover" /> : <ExhibitPhoto id={ev.photoId} size={62} />
      ) : ev.kind === 'draw' ? (
        <View style={{ width: 62, height: 62, backgroundColor: C.paper, borderWidth: 2, borderColor: C.ink }}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100">{ev.strokes.map((s, i) => <Polyline key={i} points={s.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />)}</Svg>
        </View>
      ) : (
        <View style={{ width: 62, height: 62, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}><T display size={34} color={C.ink}>“</T></View>
      )}
      <View style={{ flex: 1 }}>
        <T mono size={8.5} color="#6B5C43" style={{ letterSpacing: 1 }}>{ev.caption}</T>
        <T serif size={14} color={C.ink} numberOfLines={2} style={{ marginTop: 3 }}>{ev.kind === 'sentence' ? ev.text : ev.kind === 'draw' ? 'A drawing made with one finger. The court accepts it.' : 'A photo exhibit. No faces, just evidence.'}</T>
      </View>
    </Paper>
  );
}

function DrawingPad({ strokes, setStrokes }: { strokes: { x: number; y: number }[][]; setStrokes: (s: { x: number; y: number }[][]) => void }) {
  const dims = useRef({ w: 1, h: 1 });
  const cur = useRef<{ x: number; y: number }[]>([]);
  const [, force] = useState(0);
  const pr = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const p = { x: (e.nativeEvent.locationX / dims.current.w) * 100, y: (e.nativeEvent.locationY / dims.current.h) * 100 };
      cur.current = [p];
      setStrokes([...strokes, cur.current]);
    },
    onPanResponderMove: (e) => {
      const p = { x: (e.nativeEvent.locationX / dims.current.w) * 100, y: (e.nativeEvent.locationY / dims.current.h) * 100 };
      cur.current.push(p);
      force((n) => n + 1);
    },
    onPanResponderRelease: () => { cur.current = []; },
  })).current;
  return (
    <View>
      <View
        onLayout={(e) => { dims.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
        {...pr.panHandlers}
        style={{ height: 168, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, borderRadius: 12, overflow: 'hidden' }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          {strokes.map((s, i) => <Polyline key={i} points={s.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />)}
        </Svg>
        {strokes.length === 0 ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none"><T mono size={10} color="#B9A985">DRAW THE CRIME HERE</T></View> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Press onPress={() => setStrokes([])} style={{ backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}><T mono size={9} color={C.paper}>CLEAR</T></Press>
        <T mono size={9} color={C.muted} style={{ alignSelf: 'center', flex: 1, textAlign: 'right' }}>FINGER OR MOUSE. BOTH COUNT.</T>
      </View>
    </View>
  );
}

export default function FileCase() {
  const { fileCase } = useStore();
  const [defendant, setDefendant] = useState<string | null>(null);
  const [crimeId, setCrimeId] = useState<string | null>(null);
  const [ev, setEv] = useState<Evidence | null>(null);
  const [panel, setPanel] = useState<'photo' | 'draw' | 'sentence' | null>(null);
  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const [custom, setCustom] = useState('');
  const [guard, setGuard] = useState('');
  const [photoId, setPhotoId] = useState('fries');
  const scroller = useRef<any>(null);

  const chooseEv = (kind: 'photo' | 'draw' | 'sentence') => {
    play('pop');
    const next = panel === kind ? null : kind;
    setPanel(next);
    if (next) setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 140);
  };

  const takePhoto = async () => {
    try {
      let r: any;
      if (Platform.OS === 'web') {
        r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: false });
      } else {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) { setGuard('The camera needs permission. The drawn exhibits work too.'); return; }
        r = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false });
      }
      if (!r.canceled && r.assets?.[0]?.uri) {
        setEv({ kind: 'photo', uri: r.assets[0].uri, caption: 'EXHIBIT A · YOUR PHOTO' });
        setPanel(null);
        play('chime');
      }
    } catch (e) { setGuard('The camera stepped out. Pick a drawn exhibit instead.'); }
  };

  const submitCustom = () => {
    const g = kindGuard(custom);
    if (!g.ok) { setGuard(g.reason); play('boo'); return; }
    setGuard('');
    setEv({ kind: 'sentence', text: custom.trim(), caption: 'ONE DAMNING SENTENCE' });
    setPanel(null);
    play('chime');
  };

  const file = () => {
    if (!defendant || !crimeId) return;
    const evidence: Evidence = ev || { kind: 'sentence', text: 'It happened. We all know it happened.', caption: 'ONE DAMNING SENTENCE' };
    const id = fileCase(crimeId, defendant, evidence);
    play('gavel');
    router.push('/case/' + id);
  };

  return (
    <Screen contentStyle={{ paddingBottom: 0 }} header={<TopBar onRules={() => router.push('/rules')} caseNo="NEW FILING" />}>
      <ScrollView ref={scroller} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
      <T mono size={10} color={C.gold} style={{ letterSpacing: 1.6 }}>THE CLERK IS LISTENING</T>
      <T display size={44} color={C.paper} style={{ marginTop: 2 }}>FILE A CASE</T>
      <T mono size={9} color={C.muted} style={{ marginTop: 5 }}>THREE TAPS AND IT IS IN FRONT OF THE JURY.</T>

      <SectionTitle>01 / WHO DID IT?</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 12 }} style={{ marginHorizontal: -18, paddingLeft: 18 }}>
        {PEOPLE.map((p, i) => {
          const on = defendant === p.id;
          return (
            <Press key={p.id} filmId={i === 1 ? 'pick-milo' : undefined} onPress={() => { setDefendant(p.id); play('pop'); }} style={{ alignItems: 'center', width: 68 }}>
              <View style={{ padding: 3, borderRadius: 40, borderWidth: on ? 3 : 0, borderColor: C.gold, backgroundColor: on ? C.gold : 'transparent' }}>
                <Face spec={p.face} size={56} ring border={C.ink} />
              </View>
              <T mono size={8.5} color={on ? C.gold : C.paper2} style={{ marginTop: 5, letterSpacing: 0.5 }} numberOfLines={1}>{p.short}</T>
              {on ? <T mono size={7} color={C.red}>CHARGED</T> : null}
            </Press>
          );
        })}
      </ScrollView>
      {defendant ? <T mono size={9} color={C.muted} style={{ marginTop: 8 }}>DEFENDANT: {byId(defendant).alias.toUpperCase()} — “{byId(defendant).catchphrase}”</T> : null}

      <SectionTitle right={<Press onPress={() => { const c = pick(CRIMES, String(Date.now())); setCrimeId(c.id); }} style={{ backgroundColor: C.ink2, borderWidth: 2, borderColor: C.ink3, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5 }}><T mono size={8} color={C.gold}>SURPRISE ME</T></Press>}>02 / WHAT DID THEY DO?</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CRIMES.map((c, i) => {
          const on = crimeId === c.id;
          return (
            <Press key={c.id} filmId={c.id === 'charger' ? 'pick-charger' : undefined} onPress={() => { setCrimeId(c.id); play('pop'); }} style={{ width: '48.5%' }}>
              <View style={{ minHeight: 58, backgroundColor: on ? C.gold : C.ink2, borderWidth: 2, borderColor: on ? C.ink : C.ink3, borderRadius: 12, padding: 9, justifyContent: 'center', ...(on ? SHADOW_SM : {}) }}>
                <T mono size={8} color={on ? C.ink2 : C.gold} style={{ letterSpacing: 0.7 }}>{c.short}</T>
                <T serif size={13} color={on ? C.ink : C.paper} numberOfLines={2} style={{ marginTop: 3, lineHeight: 15 }}>{c.title}</T>
              </View>
            </Press>
          );
        })}
      </View>

      <SectionTitle>03 / THE EVIDENCE (OPTIONAL, BUT FUNNY)</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {([['photo', 'PHOTO'], ['draw', 'DRAW'], ['sentence', 'ONE LINE']] as const).map(([k, label]) => (
          <Press key={k} filmId={k === 'sentence' ? 'pick-sentence' : undefined} onPress={() => chooseEv(k)} style={{ flex: 1 }}>
            <View style={{ backgroundColor: panel === k || ev?.kind === k ? C.gold : C.ink2, borderWidth: 2, borderColor: panel === k || ev?.kind === k ? C.ink : C.ink3, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}>
              <T display size={17} color={panel === k || ev?.kind === k ? C.ink : C.paper}>{k === 'photo' ? '◎' : k === 'draw' ? '✎' : '“'}</T>
              <T mono size={8} color={panel === k || ev?.kind === k ? C.ink : C.paper2} style={{ marginTop: 4, letterSpacing: 0.7 }}>{label}</T>
            </View>
          </Press>
        ))}
      </View>

      {ev && panel === null ? <View style={{ marginTop: 10 }}><ExhibitPreview ev={ev} /><Press onPress={() => setPanel(ev.kind)} style={{ alignSelf: 'flex-start', marginTop: 8 }}><T mono size={9} color={C.gold}>↻ CHANGE EVIDENCE</T></Press></View> : null}

      {panel === 'photo' ? (
        <Paper style={{ marginTop: 10, padding: 12 }} tint={C.ink2}>
          <T mono size={9} color={C.gold} style={{ letterSpacing: 1 }}>PHOTO BOOTH · DRAWN EXHIBITS</T>
          <T mono size={8.5} color={C.muted} style={{ marginTop: 4 }}>{Platform.OS === 'web' ? 'The camera’s stand-in here: pick a drawn exhibit, or choose a photo from your files.' : 'No faces, just evidence. Pick a drawn exhibit or use the camera.'}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            {EXHIBITS.map((id) => (
              <Press key={id} onPress={() => { setPhotoId(id); setEv({ kind: 'photo', photoId: id, caption: 'EXHIBIT A · ' + id.toUpperCase() }); setPanel(null); play('chime'); }} style={{ alignItems: 'center' }}>
                <ExhibitPhoto id={id} size={64} />
                <T mono size={7.5} color={C.paper2} style={{ marginTop: 4 }}>{id.toUpperCase()}</T>
              </Press>
            ))}
          </View>
          <Press onPress={takePhoto} style={{ marginTop: 12, backgroundColor: C.gold, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 2, borderColor: C.ink }}>
            <T mono size={9} color={C.ink}>{Platform.OS === 'web' ? 'CHOOSE A PHOTO FROM YOUR FILES →' : 'USE THE CAMERA →'}</T>
          </Press>
          {guard ? <T mono size={9} color={C.red} style={{ marginTop: 8 }}>{guard}</T> : null}
        </Paper>
      ) : null}

      {panel === 'draw' ? (
        <Paper style={{ marginTop: 10, padding: 12 }} tint={C.ink2}>
          <T mono size={9} color={C.gold} style={{ letterSpacing: 1 }}>DRAW THE CRIME</T>
          <View style={{ marginTop: 10 }}><DrawingPad strokes={strokes} setStrokes={setStrokes} /></View>
          <Press onPress={() => { if (strokes.length) { setEv({ kind: 'draw', strokes, caption: 'EXHIBIT B · ONE FINGER' }); setPanel(null); play('chime'); } }} style={{ marginTop: 10, backgroundColor: C.gold, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 2, borderColor: C.ink }}>
            <T mono size={9} color={C.ink}>SUBMIT THE DRAWING →</T>
          </Press>
        </Paper>
      ) : null}

      {panel === 'sentence' ? (
        <Paper style={{ marginTop: 10, padding: 12 }} tint={C.ink2}>
          <T mono size={9} color={C.gold} style={{ letterSpacing: 1 }}>ONE DAMNING SENTENCE</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {DAMNING_LINES.slice(0, 6).map((line, i) => (
              <Press key={i} filmId={i === 1 ? 'pick-damning' : undefined} onPress={() => { setEv({ kind: 'sentence', text: line, caption: 'ONE DAMNING SENTENCE' }); setPanel(null); play('chime'); }}>
                <View style={{ backgroundColor: C.paper, borderRadius: 8, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 9, paddingVertical: 7, maxWidth: 180 }}>
                  <T serif size={12} color={C.ink}>“{line}”</T>
                </View>
              </Press>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' }}>
            <TextInput value={custom} onChangeText={(t) => { setCustom(t); setGuard(''); }} placeholder="Or write your own, about the thing…" placeholderTextColor="#7A86A4" maxLength={90} style={{ flex: 1, backgroundColor: C.paper, borderRadius: 10, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 9, fontFamily: 'PettyBody', fontSize: 12, color: C.ink }} />
            <Press onPress={submitCustom} style={{ backgroundColor: C.gold, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, borderWidth: 2, borderColor: C.ink }}><T mono size={9} color={C.ink}>OK</T></Press>
          </View>
          <T mono size={8} color={C.muted} style={{ marginTop: 6 }}>THE CLERK CROSSES OUT ANYTHING PERSONAL.</T>
          {guard ? <T mono size={9} color={C.red} style={{ marginTop: 6 }}>{guard}</T> : null}
        </Paper>
      ) : null}

      </ScrollView>
      <View style={{ paddingTop: 8, paddingBottom: 8 }}>
        <BigButton filmId="file-it" label="FILE IT. SUMMON THE JURY." onPress={file} disabled={!defendant || !crimeId} />
        <T mono size={8.5} color={C.muted} style={{ textAlign: 'center', marginTop: 8 }}>
          {defendant && crimeId ? 'THE ACCUSED WILL ANSWER BACK IMMEDIATELY.' : 'PICK A PERSON AND A CRIME. THAT IS THE WHOLE FORM.'}
        </T>
      </View>
    </Screen>
  );
}
