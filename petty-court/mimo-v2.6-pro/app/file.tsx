import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Face } from '../components/Face';
import { DrawingPad } from '../components/DrawingPad';
import { TapTarget } from '../components/TapTarget';
import { Btn, Chip, Field, Label, Screen } from '../components/ui';
import { categoryMeta, crimes, crimesByCategory } from '../lib/content';
import { playSound } from '../lib/audio';
import * as Haptics from '../lib/haptics';
import { newId, useStore } from '../lib/store';
import { colors, fonts, radius } from '../lib/theme';
import type { Category, Evidence } from '../lib/types';
import { friends } from '../lib/world';

const order: Category[] = ['food', 'time', 'property', 'digital', 'social', 'space'];

export default function FileCase() {
  const router = useRouter();
  const { state, dispatch } = useStore();
  const d = state.draft;
  const [sentenceEvidence, setSentenceEvidence] = useState('');
  const [strokes, setStrokes] = useState<number[][]>([]);
  const [photo, setPhoto] = useState<string | null>(null);

  const crimesInCat = useMemo(
    () => (d.category ? crimesByCategory(d.category) : crimes.slice(0, 6)),
    [d.category]
  );

  const ready = !!d.crimeId && !!d.accusedId;

  const evidence: Evidence | null = useMemo(() => {
    if (photo) return { kind: 'photo', uri: photo, caption: 'Exhibit A' };
    if (strokes.length > 0) return { kind: 'drawing', strokes };
    if (sentenceEvidence.trim().length > 2) return { kind: 'sentence', text: sentenceEvidence.trim() };
    return d.evidence;
  }, [photo, strokes, sentenceEvidence, d.evidence]);

  const fileIt = () => {
    if (!ready) return;
    dispatch({ type: 'draft_evidence', evidence });
    const id = newId();
    void playSound('gavel_double', { volume: 0.7 });
    Haptics.notifySuccess();
    dispatch({ type: 'file_case', caseId: id, at: Date.now() });
    setTimeout(() => router.replace(`/trial/${id}`), 220);
  };

  const pickPhoto = async () => {
    Haptics.tapLight();
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && perm.status !== 'undetermined') {
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        allowsEditing: true,
        aspect: [4, 3],
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setPhoto(res.assets[0].uri);
        void playSound('pop', { volume: 0.5 });
      }
    } catch {
      // web / native fallback is fine
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <Screen style={{ paddingHorizontal: 18, paddingTop: 18 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.back}>← close</Text>
          </Pressable>
          <Label>FILE A CASE</Label>
          <View style={{ width: 54 }} />
        </View>

        <Text style={styles.headline}>What happened to you?</Text>
        <Text style={styles.sub}>
          Pick the crime. Show the evidence. Name the accused. The court does the rest.
        </Text>

        <Label style={{ marginTop: 18 }}>1 · THE CRIME</Label>
        <View style={styles.chipRow}>
          {order.map((cat) => {
            const meta = categoryMeta[cat];
            return (
              <TapTarget key={cat} id={`cat-${cat}`}>
                <Chip
                  label={`${meta.icon} ${meta.label}`}
                  selected={d.category === cat}
                  onPress={() => {
                    dispatch({ type: 'draft_category', category: cat });
                    void playSound('pop', { volume: 0.35 });
                  }}
                />
              </TapTarget>
            );
          })}
        </View>

        <View style={styles.crimeGrid}>
          {crimesInCat.map((c, i) => {
            const selected = d.crimeId === c.id;
            return (
              <Animated.View key={c.id} entering={FadeInDown.delay(i * 35).springify()}>
                <TapTarget id={`crime-${c.id}`}>
                  <Pressable
                    onPress={() => {
                      dispatch({ type: 'draft_crime', crimeId: c.id });
                      Haptics.tapMedium();
                      void playSound('pop', { volume: 0.45 });
                    }}
                    style={[styles.crimeCard, selected && styles.crimeCardOn]}
                  >
                    <Text style={[styles.crimeTitle, selected && { color: colors.cream }]}>{c.title}</Text>
                    {selected ? <Text style={styles.crimeFlavor}>{c.flavor}</Text> : null}
                  </Pressable>
                </TapTarget>
              </Animated.View>
            );
          })}
        </View>

        {d.crimeId ? (
          <Animated.View entering={FadeInUp.springify()}>
            <Label style={{ marginTop: 22 }}>2 · THE EVIDENCE</Label>
            <Text style={styles.hint}>A photo, a drawing with your finger, or one damning sentence.</Text>

            <View style={styles.evidenceRow}>
              <Pressable
                onPress={pickPhoto}
                style={[styles.evidenceBtn, photo && styles.evidenceBtnOn]}
              >
                <Text style={styles.evidenceEmoji}>📷</Text>
                <Text style={styles.evidenceLabel}>Photo</Text>
              </Pressable>
              <TapTarget id="evidence-draw" style={[styles.evidenceBtn, strokes.length > 0 && styles.evidenceBtnOn]}>
                <Text style={styles.evidenceEmoji}>✏️</Text>
                <Text style={styles.evidenceLabel}>Draw</Text>
              </TapTarget>
              <View style={[styles.evidenceBtn, sentenceEvidence.length > 2 && styles.evidenceBtnOn]}>
                <Text style={styles.evidenceEmoji}>💬</Text>
                <Text style={styles.evidenceLabel}>Sentence</Text>
              </View>
            </View>

            {photo ? (
              <View style={styles.photoBox}>
                <Text style={styles.photoOk}>Exhibit A submitted. The court is taking it seriously.</Text>
                <Pressable onPress={() => setPhoto(null)}>
                  <Text style={styles.remove}>remove</Text>
                </Pressable>
              </View>
            ) : null}

            <DrawingPad
              strokes={strokes}
              onChange={(next) => {
                setStrokes(next);
                if (next.length === 1) void playSound('scribble', { volume: 0.5 });
              }}
              height={168}
            />

            <Field
              value={sentenceEvidence}
              onChange={setSentenceEvidence}
              placeholder="One damning sentence. e.g. He looked me in the eye and ate the last fry."
              multiline
              maxLength={160}
            />
          </Animated.View>
        ) : null}

        {d.crimeId ? (
          <Animated.View entering={FadeInUp.springify()}>
            <Label style={{ marginTop: 24 }}>3 · THE ACCUSED</Label>
            <Text style={styles.hint}>Choose the villain. They will answer back.</Text>
            <View style={styles.friendRow}>
              {friends.map((f) => {
                const on = d.accusedId === f.id;
                return (
                  <TapTarget key={f.id} id={`accused-${f.id}`}>
                    <Pressable
                      onPress={() => {
                        dispatch({ type: 'draft_accused', accusedId: f.id });
                        Haptics.tapLight();
                        void playSound('pop', { volume: 0.4 });
                      }}
                      style={[styles.friendCell, on && styles.friendCellOn]}
                    >
                      <Face id={f.face} size={58} mood={on ? 'shocked' : 'neutral'} />
                      <Text style={[styles.friendName, on && { color: colors.cream }]} numberOfLines={1}>
                        {f.name.split(' ')[0]}
                      </Text>
                      {f.nickname ? <Text style={styles.friendNick} numberOfLines={1}>{f.nickname}</Text> : null}
                    </Pressable>
                  </TapTarget>
                );
              })}
            </View>
          </Animated.View>
        ) : null}

        <View style={{ height: 18 }} />
        <TapTarget id="submit-case">
          <Btn size="lg" variant="danger" disabled={!ready} onPress={fileIt}>
            {ready ? 'FILE THE CASE' : 'PICK A CRIME AND A VILLAIN'}
          </Btn>
        </TapTarget>
        <Text style={styles.footNote}>
          Filed in good fun. The court cannot be used for actual meanness — see the charter.
        </Text>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  back: {
    fontFamily: fonts.bodyMed,
    fontSize: 14,
    color: colors.inkSoft,
    width: 54,
  },
  headline: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: colors.ink,
    letterSpacing: -0.8,
    lineHeight: 35,
  },
  sub: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.inkSoft,
    marginTop: 8,
    lineHeight: 20,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  crimeGrid: {
    marginTop: 10,
    gap: 8,
  },
  crimeCard: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  crimeCardOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  crimeTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.ink,
    lineHeight: 20,
  },
  crimeFlavor: {
    fontFamily: fonts.title,
    fontSize: 12.5,
    color: colors.goldSoft,
    marginTop: 5,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    color: colors.inkSoft,
    marginTop: 4,
    marginBottom: 10,
  },
  evidenceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  evidenceBtn: {
    flex: 1,
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    paddingVertical: 10,
    alignItems: 'center',
  },
  evidenceBtnOn: {
    borderColor: colors.gold,
    backgroundColor: colors.goldSoft,
  },
  evidenceEmoji: {
    fontSize: 18,
  },
  evidenceLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 11.5,
    color: colors.inkSoft,
    marginTop: 2,
  },
  photoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.goldSoft,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  photoOk: {
    flex: 1,
    fontFamily: fonts.bodyMed,
    fontSize: 12.5,
    color: colors.ink,
  },
  remove: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.crimson,
  },
  friendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  friendCell: {
    width: 96,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.parchmentDeep,
    backgroundColor: colors.cream,
  },
  friendCellOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  friendName: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.ink,
    marginTop: 6,
  },
  friendNick: {
    fontFamily: fonts.body,
    fontSize: 9.5,
    color: colors.inkSoft,
    marginTop: 1,
  },
  footNote: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 10,
    lineHeight: 16,
  },
});
