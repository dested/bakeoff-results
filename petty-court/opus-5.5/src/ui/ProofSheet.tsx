import * as ImagePicker from 'expo-image-picker';
import { pettyCheck } from '@/data/filter';
import { shrinkPhoto } from './photo';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EvidencePhoto } from '@/art/EvidencePhoto';
import { sfx } from '@/audio/sfx';
import type { Case, Evidence, PhotoName, Stroke } from '@/engine/types';
import { IconBtn } from './IconBtn';
import { DrawPad } from './Evidence';
import { haptic } from './feedback';
import { Btn, PopIn, Txt } from './kit';
import { C } from './theme';

const PROOF_LOCKER: PhotoName[] = ['served-fries', 'returned-charger', 'apology-note'];

/** Submit proof that a sentence was served: a photo, a drawing or a sentence. */
export function ProofSheet({ c, onClose, onSubmit }: { c: Case; onClose: () => void; onSubmit: (e: Evidence) => void }) {
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const W = Math.min(winW, 520);
  const [mode, setMode] = useState<'photo' | 'draw' | 'line'>('photo');
  const [locker, setLocker] = useState<PhotoName | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [text, setText] = useState('');
  const [struck, setStruck] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const web = Platform.OS === 'web';

  const pick = async (camera: boolean) => {
    try {
      if (camera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return;
      }
      const r = camera ? await ImagePicker.launchCameraAsync({ quality: 0.5 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.5, mediaTypes: ['images'] });
      if (!r.canceled && r.assets?.[0]?.uri) setUri(await shrinkPhoto(r.assets[0].uri));
    } catch {}
  };

  const ev: Evidence | null =
    mode === 'photo' && uri
      ? { kind: 'photo', uri, text: text || undefined }
      : mode === 'photo' && locker
        ? { kind: 'locker', photo: locker, text: text || undefined }
        : mode === 'draw' && strokes.length
          ? { kind: 'drawing', strokes, w: W - 40, h: 220, text: text || undefined }
          : mode === 'line' && text.trim().length > 2
            ? { kind: 'line', text: text.trim() }
            : null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' }}>
      <Pressable onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(27,21,17,0.55)' }} />
      <View style={{ maxHeight: '88%', backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 2.5, borderColor: C.ink }}>
        <ScrollView scrollEnabled={!drawing} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 18 }} keyboardShouldPersistTaps="handled">
          <PopIn>
            <Txt v="display" size={22}>
              Proof of time served
            </Txt>
            <Txt v="ui" size={14} color={C.ink2} style={{ marginBottom: 12 }}>
              Required: {c.sentence?.proof}
            </Txt>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {(['photo', 'draw', 'line'] as const).map((m) => (
                <Btn key={m} label={m === 'photo' ? 'Photo' : m === 'draw' ? 'Draw it' : 'Swear it'} size="sm" color={mode === m ? C.ink : C.card} textColor={mode === m ? C.paper : C.ink} style={{ flex: 1 }} full onPress={() => setMode(m)} />
              ))}
            </View>
            {mode === 'photo' && (
              <View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {!web ? <Btn label="Camera" size="sm" style={{ flex: 1 }} full onPress={() => pick(true)} /> : null}
                  <Btn label={web ? 'Upload a photo' : 'Library'} size="sm" color={web ? C.mustard : C.card} style={{ flex: 1 }} full onPress={() => pick(false)} />
                </View>
                {uri ? <Txt v="bold" size={13} color={C.green} style={{ marginTop: 8 }}>Photo attached.</Txt> : null}
                <Txt v="black" size={11} color={C.ink2} upper spacing={1.2} style={{ marginTop: 12, marginBottom: 6 }}>
                  Or from the evidence locker
                </Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {PROOF_LOCKER.map((p) => (
                    <Pressable
                      key={p}
                      onPress={() => {
                        setLocker(p);
                        setUri(null);
                        sfx('tap2');
                        haptic('select');
                      }}
                      style={{ borderWidth: 3, borderColor: locker === p ? C.green : C.ink, borderRadius: 10, overflow: 'hidden', transform: [{ scale: locker === p ? 1.04 : 1 }, { rotate: locker === p ? '-2deg' : '0deg' }] }}>
                      <EvidencePhoto name={p} width={(W - 36 - 24) / 3 - 6} />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {mode === 'draw' && (
              <View>
                <DrawPad width={W - 40} height={220} color={C.ink} strokes={strokes} onChange={setStrokes} onDrawing={setDrawing} hint="draw yourself serving it" />
                {strokes.length ? (
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                    <IconBtn name="undo" onPress={() => setStrokes(strokes.slice(0, -1))} />
                    <IconBtn name="trash" onPress={() => setStrokes([])} />
                  </View>
                ) : null}
              </View>
            )}
            <View style={{ borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, backgroundColor: C.card, marginTop: 12 }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={mode === 'line' ? 'I solemnly swear I did it. Details:' : 'A caption for the court (optional)'}
                placeholderTextColor={C.ink3}
                maxLength={120}
                multiline
                style={{ fontFamily: 'SpecialElite_400Regular', fontSize: 17, padding: 12, minHeight: 54, color: C.ink }}
              />
            </View>
            <Btn
              label="Submit proof"
              size="lg"
              color={C.green}
              textColor={C.white}
              full
              disabled={!ev}
              style={{ marginTop: 14 }}
              onPress={() => {
                if (!ev) return;
                if (text.trim() && !pettyCheck(text).ok) {
                  setStruck(true);
                  setText('');
                  return;
                }
                onSubmit(ev);
              }}
              sound="stamp"
            />
            {struck ? (
              <Txt v="bold" size={13} color={C.red} center style={{ marginTop: 8 }}>
                Struck from the record. Proof of the sentence only, please.
              </Txt>
            ) : null}
          </PopIn>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
