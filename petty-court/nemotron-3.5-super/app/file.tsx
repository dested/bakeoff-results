import { Link, router } from 'expo-router';
import { Dimensions, Image, StyleSheet, Text, TextInput, TouchableOpacity, View, Platform } from 'react-native';
import { Svg, Path, Defs, Filter, FeGaussianBlur, FeColorMatrix, FeComposite } from 'react-native-svg';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Screen } from '../components/Screen';
import { Button } from '../components/Button';
import { Avatar } from '../components/Avatar';
import { Tap } from '../components/Tap';
import { useStore, createCaseAndFile, ME, FRIENDS } from '../lib/store';
import { findFriend } from '../lib/friends-and-cases';
import { CHARGES } from '../lib/friends';
import { theme } from '../lib/theme';

const { height: WIN_HEIGHT, width: WIN_WIDTH } = Dimensions.get('window');
const WEB = Platform.OS === 'web';

type Evidence = { type: 'photo' | 'drawing' | 'sentence'; data: string; caption?: string };

export default function File() {
  const store = useStore();
  const film = store.film.active;
  const [step, setStep] = useState(1);
  const [defendant, setDefendant] = useState<typeof FRIENDS[number] | null>(null);
  const [charge, setCharge] = useState('');
  const [evType, setEvType] = useState<'photo' | 'drawing' | 'sentence'>('sentence');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [drawPath, setDrawPath] = useState('');
  const [sentenceText, setSentenceText] = useState('');
  const [tapDef, setTapDef] = useState(false);
  const [tapFile, setTapFile] = useState(false);
  const drawPoints = useRef<{ x: number; y: number }[]>([]);

  useEffect(() => {
    if (!film) return;
    const t1 = setTimeout(() => {
      setDefendant(FRIENDS[1]); // Jordan
      setTapDef(true);
      setTimeout(() => setTapDef(false), 250);
      setStep(2);
    }, 1200);
    const t2 = setTimeout(() => {
      setCharge('Ate my fries');
      setStep(3);
    }, 2800);
    const t3 = setTimeout(() => {
      setEvType('drawing');
      setDrawPath('M40 110 Q80 60 120 110 T200 110');
      setStep(4);
    }, 4400);
    const t4 = setTimeout(() => {
      setTapFile(true);
      setTimeout(() => setTapFile(false), 250);
      const ev: Evidence = { type: 'drawing', data: drawPath, caption: 'Drawn by the plaintiff' };
      const c = createCaseAndFile({ accuserId: ME.id, defendantId: defendant!.id, charge, evidence: ev });
      router.push(`/case/${c.id}`);
    }, 6000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, [film, charge, defendant, drawPath]);

  const complete =
    Boolean(defendant) &&
    Boolean(charge.trim()) &&
    ((evType === 'photo' && Boolean(photoUri)) || (evType === 'drawing' && Boolean(drawPath)) || (evType === 'sentence' && Boolean(sentenceText.trim())));

  return (
    <Screen title={`Step ${step} of 4`} subtitle="File a case in under thirty seconds.">
      {step === 1 && (
        <>
          <Text style={styles.q}>Who are you taking to court?</Text>
          <View style={styles.grid}>
            {FRIENDS.map((f) => {
              const sel = defendant?.id === f.id;
              return (
                <TouchableOpacity
                  key={f.id}
                  onPress={() => {
                    setTapDef(true);
                    setTimeout(() => setTapDef(false), 250);
                    setDefendant(f);
                  }}
                  style={[styles.card, sel && styles.selected]}
                >
                  {film && f.id === 'jordan' && <Tap active={tapDef} x={60} y={130} size={26} />}
                  <Avatar friend={f} size={52} />
                  <Text style={styles.handle}>{f.handle}</Text>
                  {sel && <Text style={styles.pick}>Selected</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
          <Button variant="ghost" onPress={() => setStep(2)} disabled={!defendant}>
            Continue
          </Button>
        </>
      )}

      {step === 2 && (
        <>
          <Text style={styles.q}>What did they do?</Text>
          <TextInput style={styles.input} value={charge} onChangeText={setCharge} placeholder="e.g. Ate my fries" />
          <Text style={styles.chipLabel}>Or pick a classic:</Text>
          <View style={styles.chips}>
            {CHARGES.map((c) => (
              <TouchableOpacity key={c} onPress={() => setCharge(c)} style={styles.chip}>
                <Text style={styles.chipText}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Button variant="ghost" onPress={() => setStep(3)} disabled={!charge.trim()}>
            Continue
          </Button>
        </>
      )}

      {step === 3 && (
        <>
          <Text style={styles.q}>Evidence</Text>
          <View style={styles.tabs}>
            {['photo', 'drawing', 'sentence'].map((t) => (
              <TouchableOpacity key={t} onPress={() => setEvType(t as any)} style={[styles.tab, evType === t && styles.tabActive]}>
                <Text style={[styles.tabText, evType === t && styles.tabTextActive]}>{t[0].toUpperCase() + t.slice(1)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {evType === 'photo' && <PhotoCapture onPhoto={setPhotoUri} />}
          {evType === 'drawing' && (
            <>
              <DrawingCanvas path={drawPath} onPath={setDrawPath} points={drawPoints} />
              {drawPath && <Text style={styles.hint}>Drag to draw evidence with your finger.</Text>}
            </>
          )}
          {evType === 'sentence' && (
            <TextInput style={styles.input} value={sentenceText} onChangeText={setSentenceText} placeholder="One damning sentence" multiline numberOfLines={4} />
          )}

          <Button variant="ghost" onPress={() => setStep(4)} disabled={!evidenceComplete()}>
            Continue
          </Button>
        </>
      )}

      {step === 4 && (
        <>
          <Text style={styles.q}>Review and file</Text>
          <View style={styles.review}>
            <Avatar friend={defendant} size={44} />
            <View style={styles.reviewBody}>
              <Text style={styles.charge}>{defendant?.name}</Text>
              <Text style={styles.chargeText}>{charge}</Text>
              <Text style={styles.hint}>{evidenceCaption()}</Text>
            </View>
          </View>
          <Button variant="gold" onPress={fileCase} disabled={!complete}>
            File the case
          </Button>
          {film && <Tap active={tapFile} x={WIN_WIDTH / 2 - 74} y={WIN_HEIGHT - 94} size={30} />}
        </>
      )}
    </Screen>
  );

  function evidenceComplete() {
    if (evType === 'photo') return Boolean(photoUri);
    if (evType === 'drawing') return Boolean(drawPath);
    return Boolean(sentenceText.trim());
  }

  function evidenceCaption() {
    if (evType === 'photo') return 'Exhibit A';
    if (evType === 'drawing') return 'Drawn by the plaintiff';
    return "In their own words";
  }

  function fileCase() {
    if (!complete || !defendant) return;
    const ev: Evidence = {
      type: evType,
      data: evType === 'photo' ? photoUri! : evType === 'drawing' ? drawPath : sentenceText,
      caption: evidenceCaption(),
    };
    const c = createCaseAndFile({ accuserId: ME.id, defendantId: defendant.id, charge, evidence: ev });
    router.push(`/case/${c.id}`);
  }
}

function PhotoCapture({ onPhoto }: { onPhoto: (u: string) => void }) {
  const [uri, setUri] = useState<string | null>(null);
  if (WEB) {
    return (
      <View style={styles.cameraBox}>
        <Text style={styles.standin}>No camera in the browser.</Text>
        <TouchableOpacity onPress={() => (document.getElementById('webcam-input') as HTMLInputElement | null)?.click()} style={styles.snapBtn}>
          <Text style={styles.snapText}>Upload evidence photo</Text>
        </TouchableOpacity>
        <input id="webcam-input" type="file" accept="image/*" style={{ display: 'none' }} onChange={(e: any) => {
          const file = e.target.files?.[0];
          if (file) { setUri(URL.createObjectURL(file)); onPhoto(URL.createObjectURL(file)); }
        }} />
        {uri && <Image source={{ uri }} style={styles.preview} />}
      </View>
    );
  }
  return <NativeCamera onPhoto={onPhoto} />;
}

function NativeCamera({ onPhoto }: { onPhoto: (u: string) => void }) {
  const [permission, requestPermission] = (require('expo-camera') as any).useCameraPermissions?.() || [null, () => {}];
  const cameraRef = useRef<any>(null);
  const Camera = (require('expo-camera') as any).Camera;
  const [type, setType] = useState('back');

  if (!permission) {
    return (
      <View style={styles.cameraBox}>
        <Text style={styles.cameraText}>Camera permission needed to snap evidence.</Text>
        <Button onPress={requestPermission}>Allow camera</Button>
      </View>
    );
  }
  if (permission !== 'granted') {
    return (
      <View style={styles.cameraBox}>
        <Text style={styles.cameraText}>Waiting for camera permission…</Text>
      </View>
    );
  }
  return (
    <View style={styles.cameraBox}>
      <Camera style={styles.cameraPreview} ref={cameraRef} type={type as any} />
      <View style={styles.snapWrap}>
        <TouchableOpacity onPress={() => { setType(type === 'back' ? 'front' : 'back'); }} style={styles.flipBtn}>
          <Text style={styles.flipText}>Flip</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={takeSnap} style={styles.snapBtn}>
          <Text style={styles.snapText}>Snap</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  async function takeSnap() {
    try {
      const photo = await cameraRef.current.takePictureAsync();
      onPhoto(photo.uri);
    } catch {}
  }
}

function DrawingCanvas({ path, onPath, points }: { path: string; onPath: (p: string) => void; points: React.MutableRefObject<{ x: number; y: number }[]> }) {
  const addPoint = useCallback((x: number, y: number) => {
    const pts = [...points.current, { x, y }];
    points.current = pts;
    let d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      d += ` L${p.x} ${p.y}`;
    }
    onPath(d);
  }, [onPath, points]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_e: any, gesture: any) => addPoint(gesture.moveX, gesture.moveY),
    })
  ).current;

  return (
    <View style={styles.canvasBox}>
      <Svg width={WIN_WIDTH - 48} height={260} {...panResponder.panHandlers}>
        <Path d={path} stroke="#262436" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

import { PanResponder } from 'react-native';

const styles = StyleSheet.create({
  q: { fontSize: 17, fontWeight: '900', color: theme.ink, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  card: {
    width: (WIN_WIDTH - 48 - 20) / 2,
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: theme.bgAlt,
    borderRadius: 16,
  },
  selected: { borderColor: theme.gold, backgroundColor: '#FCF9EC' },
  handle: { fontSize: 11, fontWeight: '800', color: '#8A859A', marginTop: 6 },
  pick: { fontSize: 10, fontWeight: '900', color: theme.goldDark, marginTop: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.bgAlt,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: theme.ink,
    marginBottom: 12,
    minHeight: 52,
  },
  chipLabel: { fontSize: 12, fontWeight: '900', color: '#8A859A', marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 20 },
  chipText: { fontSize: 12, fontWeight: '800', color: theme.ink },
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  tab: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 10 },
  tabActive: { borderColor: theme.gold, backgroundColor: '#FCF9EC' },
  tabText: { fontSize: 12, fontWeight: '800', color: '#8A859A' },
  tabTextActive: { color: theme.goldDark },
  cameraBox: { alignItems: 'center', paddingVertical: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 14 },
  cameraText: { fontSize: 13, color: '#8A859A', marginBottom: 10 },
  cameraPreview: { width: WIN_WIDTH - 48, height: 260, backgroundColor: '#000000' },
  snapBtn: { backgroundColor: theme.ink, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, marginBottom: 8 },
  snapText: { color: '#FFFFFF', fontWeight: '800' },
  flipBtn: { backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.bgAlt },
  flipText: { fontSize: 11, fontWeight: '800', color: theme.ink },
  snapWrap: { position: 'absolute', bottom: 14, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 10 },
  preview: { width: 140, height: 140, borderRadius: 10, marginBottom: 8 },
  standin: { fontSize: 12, color: '#8A859A', marginBottom: 8, textAlign: 'center' },
  canvasBox: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.bgAlt, borderRadius: 14, padding: 6, marginBottom: 10 },
  hint: { fontSize: 12, color: '#8A859A', textAlign: 'center', marginTop: 4 },
  charge: { fontSize: 14, fontWeight: '800', color: theme.ink },
  chargeText: { fontSize: 16, fontWeight: '900', color: theme.ink, marginBottom: 6 },
  review: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.bgAlt,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  reviewBody: { marginLeft: 10 },
});
