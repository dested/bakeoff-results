import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';

import Avatar from '@/components/Avatar';
import Icon from '@/components/icons';
import { SketchPad } from '@/components/SketchPad';
import { Body, Button, Chip, CourtBackdrop, Label, Paper, Title } from '@/components/ui';
import { useCourt } from '@/core/store';
import { ROSTER } from '@/core/data/roster';
import { CHARGES, CHARGE_INDEX } from '@/core/data/charges';
import { palette, fonts, radius, space } from '@/core/theme';
import { haptic } from '@/core/haptics';
import { playSound } from '@/core/sound';
import { useFilmBus, useFilmFlash } from '@/core/film';
import type { Evidence } from '@/core/types';

type EvidenceMode = 'none' | 'photo' | 'sketch' | 'words';

export default function FileCaseScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, fileCase } = useCourt();
  const me = state.me;

  const [defendantId, setDefendantId] = useState<string | null>(null);
  const [chargeId, setChargeId] = useState<string | null>(null);
  const [customCharge, setCustomCharge] = useState('');
  const [search, setSearch] = useState('');
  const [evidenceMode, setEvidenceMode] = useState<EvidenceMode>('none');
  const [statement, setStatement] = useState('');
  const [sketchPaths, setSketchPaths] = useState<string[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickerNote, setPickerNote] = useState<string | null>(null);

  const charge = chargeId ? CHARGE_INDEX[chargeId] : undefined;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CHARGES;
    return CHARGES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.tags.some((t) => t.includes(q))
    );
  }, [search]);

  const pickPhoto = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setPickerNote('The camera was refused. The library stands in, and so does the sketch pad.');
          setEvidenceMode('photo');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.5,
        });
        if (!res.canceled && res.assets?.[0]) {
          setPhotoUri(res.assets[0].uri);
          setEvidenceMode('photo');
          playSound('stamp', { volume: 0.6 });
        }
      } else {
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.5,
        });
        if (!res.canceled && res.assets?.[0]) {
          setPhotoUri(res.assets[0].uri);
          setEvidenceMode('photo');
          playSound('stamp', { volume: 0.6 });
        }
      }
    } catch {
      setPickerNote('No camera here. The sketch pad and the written word still work.');
      setEvidenceMode('sketch');
    }
  };

  const canFile = !!defendantId && (!!chargeId || customCharge.trim().length > 2);

  const bus = useFilmBus();
  const flashCharge = useFilmFlash('file:selectCharge');
  const flashDef = useFilmFlash('file:selectDefendant');
  const flashEvidence = useFilmFlash('file:setEvidenceMode');
  const flashSubmit = useFilmFlash('file:submit');
  const submitRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!bus?.active) return;
    bus.register('file', {
      selectDefendant: (id: string) => {
        setDefendantId(id);
        playSound('tap');
      },
      selectCharge: (id: string) => {
        setChargeId(id);
        setCustomCharge('');
        playSound('tap', { volume: 0.7 });
      },
      setEvidenceMode: (m: EvidenceMode) => {
        setEvidenceMode(m);
        playSound('tap', { volume: 0.7 });
      },
      addStroke: (d: string) => setSketchPaths((p) => [...p, d]),
      submit: () => submitRef.current(),
    });
    return () => bus.unregister('file');
  }, [bus]);

  const submit = () => {
    if (!canFile || !defendantId) return;
    setBusy(true);
    let evidence: Evidence | undefined;
    if (evidenceMode === 'photo' && photoUri) {
      evidence = { kind: 'photo', uri: photoUri };
    } else if (evidenceMode === 'sketch' && sketchPaths.length) {
      evidence = { kind: 'sketch', paths: sketchPaths, strokes: sketchPaths.length };
    } else if (evidenceMode === 'words' && statement.trim()) {
      evidence = { kind: 'words', text: statement.trim() };
    } else if (statement.trim()) {
      evidence = { kind: 'words', text: statement.trim() };
    }

    const title = charge?.title ?? customCharge.trim().toUpperCase();
    const article = charge?.article ?? 'Article 1 of the Whatever They Did Act';
    const severity = charge?.severity ?? 2;

    const created = fileCase({
      chargeId: charge?.id,
      chargeTitle: title,
      article,
      severity,
      defendantId,
      evidence,
      statement:
        statement.trim() ||
        (charge ? charge.summary : 'The court has been asked to look into this, and to look into it properly.'),
    });

    playSound('stamp', { volume: 1 });
    void haptic('heavy');
    setBusy(false);
    router.replace(`/case/${created.id}`);
  };

  submitRef.current = submit;

  return (
    <View style={styles.screen}>
      <CourtBackdrop />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={[styles.header, { paddingTop: insets.top + space(2) }]}>
          <View style={{ flex: 1 }}>
            <Label color={palette.red}>SECTION 1 · FORM A</Label>
            <Text style={styles.title}>FILE A CASE</Text>
          </View>
          <Pressable
            onPress={() => {
              playSound('tap');
              router.back();
            }}
            style={styles.close}
          >
            <Icon name="close" size={22} color={palette.paper} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: space(30) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* 1 — the criminal */}
          <View style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={styles.step}>1</Text>
              <Text style={styles.blockTitle}>WHO IS ON TRIAL?</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.partyRow}
            >
              {ROSTER.map((f) => {
                const selected = defendantId === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => {
                      setDefendantId(f.id);
                      playSound('tap');
                      void haptic('tick');
                    }}
                    style={[styles.party, selected && styles.partySel]}
                  >
                    <Avatar
                      look={f.look}
                      size={54}
                      mood={selected ? 'smug' : 'neutral'}
                      ring={selected ? palette.red : undefined}
                      ringWidth={3}
                    />
                    <Text style={[styles.partyName, selected && { color: palette.gold }]} numberOfLines={1}>
                      {f.name.split(' ')[0]}
                    </Text>
                    {selected && flashDef ? <View style={styles.tapFlash} /> : null}
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => {
                  setDefendantId('you');
                  playSound('tap');
                }}
                style={[styles.party, defendantId === 'you' && styles.partySel]}
              >
                <Avatar
                  look={me.look}
                  size={54}
                  mood={defendantId === 'you' ? 'smug' : 'neutral'}
                  ring={defendantId === 'you' ? palette.red : undefined}
                  ringWidth={3}
                />
                <Text style={[styles.partyName, defendantId === 'you' && { color: palette.gold }]}>
                  You
                </Text>
              </Pressable>
            </ScrollView>
            {defendantId ? (
              <Text style={styles.hint}>
                {defendantId === 'you'
                  ? 'Against yourself. The court allows it. The court regrets it.'
                  : `${ROSTER.find((f) => f.id === defendantId)?.name} has been notified, in spirit.`}
              </Text>
            ) : null}
          </View>

          {/* 2 — the crime */}
          <View style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={styles.step}>2</Text>
              <Text style={styles.blockTitle}>WHAT DID THEY DO?</Text>
            </View>
            <View style={styles.searchWrap}>
              <Icon name="docket" size={16} color={palette.mute} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search the statutes…"
                placeholderTextColor={palette.mute2}
                style={styles.search}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipWrap}
            >
              {filtered.map((c) => {
                const selected = chargeId === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      setChargeId(c.id);
                      setCustomCharge('');
                      playSound('tap', { volume: 0.6 });
                      void haptic('tick');
                    }}
                    style={[
                      styles.chargeChip,
                      selected && { backgroundColor: palette.red, borderColor: palette.red },
                    ]}
                  >
                    <Text style={[styles.chargeText, selected && { color: palette.cream }]}>
                      {c.title}
                    </Text>
                    {selected && flashCharge ? <View style={styles.tapFlash} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.customRow}>
              <TextInput
                value={customCharge}
                onChangeText={(t) => {
                  setCustomCharge(t);
                  if (t.trim()) setChargeId(null);
                }}
                placeholder="Or invent a crime…"
                placeholderTextColor={palette.mute2}
                style={styles.customInput}
              />
            </View>
            {charge ? (
              <Paper style={styles.chargeCard}>
                <Text style={styles.article}>{charge.article}</Text>
                <Text style={styles.summary}>{charge.summary}</Text>
                <View style={styles.sevRow}>
                  <Label color={palette.mute2}>SEVERITY</Label>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    {[1, 2, 3].map((i) => (
                      <View
                        key={i}
                        style={{
                          width: 26,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor:
                            i <= charge.severity
                              ? charge.severity >= 3
                                ? palette.red
                                : palette.gold
                              : palette.paper3,
                        }}
                      />
                    ))}
                  </View>
                </View>
              </Paper>
            ) : null}
          </View>

          {/* 3 — the evidence */}
          <View style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={styles.step}>3</Text>
              <Text style={styles.blockTitle}>THE EVIDENCE</Text>
            </View>
            <View style={styles.evRow}>
              <EvTile
                icon="camera"
                title="A PHOTO"
                sub={photoUri ? 'Attached' : 'From camera or library'}
                active={evidenceMode === 'photo'}
                flash={flashEvidence && evidenceMode === 'photo'}
                onPress={() => setEvidenceMode(evidenceMode === 'photo' ? 'none' : 'photo')}
              />
              <EvTile
                icon="pen"
                title="A SKETCH"
                sub={sketchPaths.length ? `${sketchPaths.length} stroke(s)` : 'Draw it with a finger'}
                active={evidenceMode === 'sketch'}
                flash={flashEvidence && evidenceMode === 'sketch'}
                onPress={() => setEvidenceMode(evidenceMode === 'sketch' ? 'none' : 'sketch')}
              />
              <EvTile
                icon="quote"
                title="ONE LINE"
                sub="One damning sentence"
                active={evidenceMode === 'words'}
                flash={flashEvidence && evidenceMode === 'words'}
                onPress={() => setEvidenceMode(evidenceMode === 'words' ? 'none' : 'words')}
              />
            </View>

            {pickerNote ? <Text style={styles.note}>{pickerNote}</Text> : null}

            {evidenceMode === 'photo' ? (
              <View style={styles.evidencePanel}>
                {photoUri ? (
                  <View style={styles.photoBox}>
                    <Text style={styles.photoOk}>PHOTOGRAPH ATTACHED</Text>
                    <Text style={styles.photoHint}>Ready for the court file.</Text>
                  </View>
                ) : null}
                <View style={styles.photoBtns}>
                  {Platform.OS !== 'web' ? (
                    <Button
                      label="Camera"
                      icon="camera"
                      size="sm"
                      variant="dark"
                      onPress={() => pickPhoto(true)}
                    />
                  ) : null}
                  <Button
                    label="Photo library"
                    icon="docket"
                    size="sm"
                    variant="gold"
                    onPress={() => pickPhoto(false)}
                  />
                </View>
                <Text style={styles.note}>
                  {Platform.OS === 'web'
                    ? 'In a browser the camera stands in as your photo library. The sketch pad is always open.'
                    : 'If the camera refuses, the sketch pad is still open.'}
                </Text>
              </View>
            ) : null}

            {evidenceMode === 'sketch' ? (
              <View style={styles.evidencePanel}>
                <SketchPad paths={sketchPaths} onChange={setSketchPaths} />
              </View>
            ) : null}

            {evidenceMode === 'words' ? (
              <View style={styles.evidencePanel}>
                <TextInput
                  value={statement}
                  onChangeText={setStatement}
                  placeholder="He said on my way and then he was not on his way."
                  placeholderTextColor={palette.mute2}
                  multiline
                  style={styles.statement}
                />
                {charge ? (
                  <View style={styles.suggestions}>
                    {charge.evidencePrompts.map((p) => (
                      <Pressable
                        key={p}
                        onPress={() => {
                          setStatement(p);
                          playSound('tap', { volume: 0.6 });
                        }}
                        style={styles.suggestion}
                      >
                        <Icon name="plus" size={13} color={palette.gold} strokeWidth={2.6} />
                        <Text style={styles.suggestionText}>{p}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <Button
            label={busy ? 'Filing…' : 'File it. Make it official.'}
            icon="gavel"
            size="lg"
            full
            disabled={!canFile}
            onPress={submit}
          />
          {flashSubmit ? <View style={styles.tapFlash} /> : null}
          <Text style={styles.footNote}>
            Nothing leaves this device. The court has no server and no witnesses beyond this room.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function EvTile({
  icon,
  title,
  sub,
  active,
  flash,
  onPress,
}: {
  icon: any;
  title: string;
  sub: string;
  active: boolean;
  flash?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        playSound('tap', { volume: 0.7 });
        void haptic('tick');
        onPress();
      }}
      style={[styles.evTile, active && styles.evTileActive]}
    >
      <Icon name={icon} size={22} color={active ? palette.ink : palette.paper} strokeWidth={2.4} />
      <Text style={[styles.evTitle, active && { color: palette.ink }]}>{title}</Text>
      <Text style={[styles.evSub, active && { color: palette.ink2 }]} numberOfLines={2}>
        {sub}
      </Text>
      {flash ? <View style={styles.tapFlash} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.ink },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space(4),
    paddingBottom: space(3),
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 32,
    color: palette.paper,
    lineHeight: 36,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: space(4) },
  block: { marginBottom: space(6) },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: space(2), marginBottom: space(3) },
  step: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: palette.ink,
    backgroundColor: palette.gold,
    width: 24,
    height: 24,
    textAlign: 'center',
    lineHeight: 24,
    borderRadius: 12,
    overflow: 'hidden',
  },
  blockTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: palette.paper,
    letterSpacing: 0.8,
  },
  partyRow: { gap: space(3), paddingVertical: space(1), paddingRight: space(4) },
  party: { alignItems: 'center', width: 62, gap: 4 },
  partySel: {},
  partyName: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: palette.mute,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: palette.mute2,
    marginTop: space(2),
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    borderRadius: radius.md,
    paddingHorizontal: space(3),
    paddingVertical: space(2),
    marginBottom: space(3),
  },
  search: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14,
    color: palette.paper,
    padding: 0,
  },
  chipWrap: { flexDirection: 'row', gap: space(2), paddingRight: space(4), paddingVertical: 2 },
  chargeChip: {
    borderWidth: 2,
    marginBottom: space(2),
    borderColor: palette.ink3,
    backgroundColor: palette.ink2,
    borderRadius: radius.pill,
    paddingHorizontal: space(3),
    paddingVertical: space(1.5),
  },
  chargeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
    color: palette.paper,
  },
  customRow: { marginTop: space(3) },
  customInput: {
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    borderRadius: radius.md,
    paddingHorizontal: space(3),
    paddingVertical: space(2.5),
    color: palette.paper,
    fontFamily: fonts.body,
    fontSize: 14,
  },
  chargeCard: {
    marginTop: space(3),
    backgroundColor: palette.paper,
    borderColor: palette.line,
  },
  article: {
    fontFamily: fonts.bodyBlack,
    fontSize: 11,
    letterSpacing: 1,
    color: palette.red,
  },
  summary: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: palette.ink2,
    marginTop: space(1),
    lineHeight: 19,
  },
  sevRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    marginTop: space(2.5),
  },
  evRow: { flexDirection: 'row', gap: space(2) },
  evTile: {
    flex: 1,
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    borderRadius: radius.md,
    padding: space(2.5),
    gap: 4,
    minHeight: 104,
  },
  evTileActive: { backgroundColor: palette.gold, borderColor: palette.line },
  evTitle: {
    fontFamily: fonts.bodyBlack,
    fontSize: 12,
    letterSpacing: 0.8,
    color: palette.paper,
  },
  evSub: {
    fontFamily: fonts.body,
    fontSize: 10.5,
    color: palette.mute2,
    lineHeight: 14,
  },
  evidencePanel: { marginTop: space(3), gap: space(2) },
  note: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: palette.mute2,
    lineHeight: 16,
  },
  photoBox: {
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.green,
    borderRadius: radius.md,
    padding: space(3),
  },
  photoOk: {
    fontFamily: fonts.bodyBlack,
    fontSize: 12,
    letterSpacing: 1.2,
    color: palette.green,
  },
  photoHint: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: palette.mute,
    marginTop: 2,
  },
  photoBtns: { flexDirection: 'row', gap: space(2) },
  statement: {
    backgroundColor: palette.ink2,
    borderWidth: 2,
    borderColor: palette.ink3,
    borderRadius: radius.md,
    padding: space(3),
    color: palette.paper,
    fontFamily: fonts.body,
    fontSize: 15,
    minHeight: 92,
    textAlignVertical: 'top',
  },
  suggestions: { gap: space(1.5) },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    backgroundColor: palette.ink2,
    borderRadius: radius.sm,
    paddingHorizontal: space(2),
    paddingVertical: space(1.5),
  },
  suggestionText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: palette.mute,
  },
  footNote: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: palette.mute2,
    textAlign: 'center',
    marginTop: space(3),
  },
  tapFlash: {
    position: 'absolute',
    left: -6,
    right: -6,
    top: -6,
    bottom: -6,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: palette.gold,
    backgroundColor: 'rgba(242,185,60,0.18)',
  },
});
