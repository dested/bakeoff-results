import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CrimeSceneCamera } from '../components/CrimeSceneCamera';
import { ExhibitCard } from '../components/ExhibitCard';
import { FriendAvatar } from '../components/FriendAvatar';
import { SketchCanvas } from '../components/SketchCanvas';
import { Stamp } from '../components/Stamp';
import { TactileButton } from '../components/TactileButton';
import { CRIME_PRESETS, getCrimePreset } from '../data/crimes';
import { getFriend, getOtherFriends, USER_ID } from '../data/friends';
import { checkKeepItPetty, checkPileOnProtection } from '../data/kindness';
import { CrimeCategory, Exhibit, SketchStamp, SketchStroke } from '../data/types';
import { triggerHaptic } from '../services/haptics';
import { playSound, unlockAudio } from '../services/sound';
import { isFilmMode } from '../services/storage';
import { useCourt } from '../store/CourtContext';
import { Colors, Fonts, Radii, Shadows } from '../theme/tokens';

type ExhibitTab = 'quote' | 'sketch' | 'photo';
const QUOTE_SOURCES = ['GROUP CHAT', 'OVERHEARD', 'RECEIPT', 'EYEWITNESS'] as const;

export default function FileCaseScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ suspect?: string }>();
  const { state, fileCase } = useCourt();

  const friends = useMemo(() => getOtherFriends([USER_ID]), []);
  const initialSuspect =
    params.suspect && friends.some((f) => f.id === params.suspect)
      ? params.suspect
      : friends[0].id;

  const [defendantId, setDefendantId] = useState<string>(initialSuspect);
  const [category, setCategory] = useState<CrimeCategory>('fries');
  const [dramaLevel, setDramaLevel] = useState<number>(0);
  const [title, setTitle] = useState<string>(getCrimePreset('fries').baseTitle);
  const [exhibitTab, setExhibitTab] = useState<ExhibitTab>('quote');

  // Quote exhibit state
  const [quoteText, setQuoteText] = useState<string>(
    getCrimePreset('fries').sampleQuotes[0].quote
  );
  const [quoteSource, setQuoteSource] =
    useState<(typeof QUOTE_SOURCES)[number]>('OVERHEARD');

  // Sketch exhibit state
  const [strokes, setStrokes] = useState<SketchStroke[]>([]);
  const [stamps, setStamps] = useState<SketchStamp[]>([]);

  // Photo exhibit state
  const [photoExhibit, setPhotoExhibit] = useState<Extract<Exhibit, { kind: 'photo' }> | null>(
    null
  );
  const [camOpen, setCamOpen] = useState(false);

  // Sentence selector
  const [sentenceIdx, setSentenceIdx] = useState(0);

  // Guardrail feedback & Filed slam animation
  const [bailiffNotice, setBailiffNotice] = useState<string | null>(null);
  const [filingSlam, setFilingSlam] = useState(false);
  const slamScale = useRef(new Animated.Value(2.4)).current;

  const preset = getCrimePreset(category);
  const selectedSentence = preset.sentences[sentenceIdx % preset.sentences.length];
  const defendant = getFriend(defendantId);

  useEffect(() => {
    if (params.suspect && friends.some((f) => f.id === params.suspect)) {
      setDefendantId(params.suspect);
    }
  }, [params.suspect, friends]);

  const handleSelectCategory = (cat: CrimeCategory) => {
    unlockAudio();
    playSound('tap');
    triggerHaptic('selection');
    const p = getCrimePreset(cat);
    setCategory(cat);
    setDramaLevel(0);
    setTitle(p.baseTitle);
    setSentenceIdx(0);
    if (p.sampleQuotes[0]) {
      setQuoteText(p.sampleQuotes[0].quote);
      setQuoteSource(p.sampleQuotes[0].source);
    }
    setBailiffNotice(null);
  };

  const handleMoreDramatic = () => {
    unlockAudio();
    playSound('paper');
    triggerHaptic('medium');
    const next = (dramaLevel + 1) % (preset.dramaticTitles.length + 1);
    setDramaLevel(next);
    setTitle(next === 0 ? preset.baseTitle : preset.dramaticTitles[next - 1]);
  };

  const handleSwapSentence = () => {
    unlockAudio();
    playSound('tap');
    triggerHaptic('selection');
    setSentenceIdx((i) => (i + 1) % preset.sentences.length);
  };

  const handleSubmit = () => {
    unlockAudio();
    // 1. Kindness guardrail check
    const titleCheck = checkKeepItPetty(title);
    if (!titleCheck.allowed) {
      playSound('gavel_double');
      triggerHaptic('warning');
      setBailiffNotice(titleCheck.bailiffMessage ?? 'Keep it petty, not cruel!');
      return;
    }
    const quoteCheck = checkKeepItPetty(quoteText);
    if (exhibitTab === 'quote' && !quoteCheck.allowed) {
      playSound('gavel_double');
      triggerHaptic('warning');
      setBailiffNotice(quoteCheck.bailiffMessage ?? 'Keep it petty, not cruel!');
      return;
    }

    // 2. Pile-on protection check
    const pileCheck = checkPileOnProtection(defendantId, defendant.name, state.cases);
    if (!pileCheck.allowed) {
      playSound('gavel_double');
      triggerHaptic('warning');
      setBailiffNotice(pileCheck.message ?? 'Give them a quick breather!');
      return;
    }

    setBailiffNotice(null);

    // Build Exhibit A
    let exhibit: Exhibit;
    if (exhibitTab === 'sketch' && (strokes.length > 0 || stamps.length > 0)) {
      exhibit = {
        kind: 'sketch',
        strokes,
        stamps,
        caption: `Forensic diagram of ${defendant.name}’s crime scene`,
      };
    } else if (exhibitTab === 'photo' && photoExhibit) {
      exhibit = photoExhibit;
    } else if (exhibitTab === 'photo') {
      exhibit = {
        kind: 'photo',
        reenactmentId: preset.defaultReenactment,
        caption: `Forensic Exhibit A — ${preset.shortLabel}`,
        takenAt: 'ENTERED JUST NOW',
      };
    } else {
      exhibit = {
        kind: 'quote',
        quote: quoteText.trim() || preset.sampleQuotes[0]?.quote || 'Caught in the act.',
        source: quoteSource,
        timestamp: 'JUST NOW',
      };
    }

    // Dramatic FILED rubber-stamp slam!
    setFilingSlam(true);
    playSound('stamp', 1.0);
    triggerHaptic('heavy');
    slamScale.setValue(2.4);
    Animated.spring(slamScale, {
      toValue: 1,
      friction: 5,
      tension: 150,
      useNativeDriver: true,
    }).start();

    const created = fileCase({
      defendantId,
      category,
      title,
      exhibit,
      requestedSentence: selectedSentence,
      deterministicFilm: isFilmMode(),
    });

    setTimeout(() => {
      setFilingSlam(false);
      router.replace(`/case/${created.id}`);
    }, 640);
  };

  return (
    <View style={[styles.screen, { paddingTop: Math.max(12, insets.top) }]}>
      {/* Summons Ticket Header */}
      <View style={styles.header}>
        <Pressable
          testID="file-cancel-btn"
          onPress={() => {
            playSound('tap');
            router.back();
          }}
          style={styles.cancelBtn}
        >
          <Text style={styles.cancelText}>✕</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.headerKicker}>FORM № 404 • OFFICIAL SUMMONS</Text>
          <Text style={styles.headerTitle}>File a Petty Case</Text>
        </View>
        <View style={styles.codePill}>
          <Text style={styles.codeText}>{preset.codeSection}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. PICK THE ACCUSED */}
        <View style={styles.section}>
          <View style={styles.stepRow}>
            <Text style={styles.stepLabel}>1. THE ACCUSED</Text>
            <Text style={styles.stepHint}>Tap a suspect to stamp</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suspectList}
          >
            {friends.map((f) => {
              const selected = f.id === defendantId;
              return (
                <Pressable
                  key={f.id}
                  testID={`suspect-${f.id}`}
                  onPress={() => {
                    unlockAudio();
                    playSound('stamp', 0.55);
                    triggerHaptic('medium');
                    setDefendantId(f.id);
                    setBailiffNotice(null);
                  }}
                  style={[styles.suspectCard, selected && styles.suspectCardSelected]}
                >
                  <FriendAvatar
                    friendId={f.id}
                    size={54}
                    expression={selected ? 'guilty' : 'neutral'}
                    borderColor={selected ? Colors.crimson : Colors.ink}
                  />
                  <Text style={styles.suspectName}>{f.name}</Text>
                  {selected && (
                    <View style={styles.defMiniStamp}>
                      <Text style={styles.defMiniStampText}>ACCUSED</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 2. PICK THE PETTY CRIME */}
        <View style={styles.section}>
          <View style={styles.stepRow}>
            <Text style={styles.stepLabel}>2. THE CHARGE</Text>
            <Pressable
              testID="more-dramatic-btn"
              onPress={handleMoreDramatic}
              style={styles.dramaBtn}
            >
              <Text style={styles.dramaBtnText}>⚡ MORE DRAMATIC</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {CRIME_PRESETS.map((cp) => {
              const active = cp.category === category;
              return (
                <Pressable
                  key={cp.category}
                  testID={`crime-chip-${cp.category}`}
                  onPress={() => handleSelectCategory(cp.category)}
                  style={[styles.crimeChip, active && styles.crimeChipActive]}
                >
                  <Text style={[styles.crimeChipText, active && styles.crimeChipTextActive]}>
                    {cp.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.inputBox}>
            <Text style={styles.inputKicker}>
              OFFICIAL INDICTMENT AGAINST {defendant.name.toUpperCase()}
            </Text>
            <TextInput
              testID="charge-title-input"
              value={title}
              onChangeText={(t) => {
                setTitle(t);
                setBailiffNotice(null);
              }}
              multiline
              placeholder="What petty crime did they commit?"
              placeholderTextColor={Colors.inkMuted}
              style={styles.titleInput}
            />
          </View>
        </View>

        {/* 3. EXHIBIT A (Quote / Sketch / Photo) */}
        <View style={styles.section}>
          <View style={styles.stepRow}>
            <Text style={styles.stepLabel}>3. EXHIBIT A (EVIDENCE)</Text>
          </View>

          <View style={styles.exhibitTabs}>
            {(
              [
                { id: 'quote', label: '❝ QUOTE' },
                { id: 'sketch', label: '✎ SKETCH' },
                { id: 'photo', label: '📷 PHOTO' },
              ] as { id: ExhibitTab; label: string }[]
            ).map((tab) => {
              const active = exhibitTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  testID={`exhibit-tab-${tab.id}`}
                  onPress={() => {
                    unlockAudio();
                    playSound('paper');
                    triggerHaptic('selection');
                    setExhibitTab(tab.id);
                  }}
                  style={[styles.exTab, active && styles.exTabActive]}
                >
                  <Text style={[styles.exTabText, active && styles.exTabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {exhibitTab === 'quote' && (
            <View style={styles.quoteEditor}>
              <TextInput
                testID="quote-input"
                value={quoteText}
                onChangeText={setQuoteText}
                multiline
                placeholder="One damning sentence they actually said..."
                placeholderTextColor={Colors.inkMuted}
                style={styles.quoteInput}
              />
              <View style={styles.sourceRow}>
                {QUOTE_SOURCES.map((src) => {
                  const active = quoteSource === src;
                  return (
                    <Pressable
                      key={src}
                      onPress={() => {
                        playSound('tap');
                        setQuoteSource(src);
                      }}
                      style={[styles.srcChip, active && styles.srcChipActive]}
                    >
                      <Text style={[styles.srcText, active && styles.srcTextActive]}>
                        {src}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {exhibitTab === 'sketch' && (
            <SketchCanvas
              strokes={strokes}
              stamps={stamps}
              onChange={(s, st) => {
                setStrokes(s);
                setStamps(st);
              }}
              height={200}
            />
          )}

          {exhibitTab === 'photo' && (
            <View style={styles.photoPanel}>
              {photoExhibit ? (
                <View style={{ gap: 10 }}>
                  <ExhibitCard exhibit={photoExhibit} label="EXHIBIT A • PHOTO" compact />
                  <TactileButton
                    label="RETAKE / CHANGE PHOTO"
                    variant="parchment"
                    size="sm"
                    onPress={() => setCamOpen(true)}
                  />
                </View>
              ) : (
                <View style={styles.photoEmpty}>
                  <Text style={styles.photoEmptyTitle}>Enter Photographic Proof</Text>
                  <Text style={styles.photoEmptySub}>
                    Snap a real photo, upload from device, or stage a forensic Polaroid reenactment.
                  </Text>
                  <TactileButton
                    testID="open-cam-btn"
                    label="OPEN CRIME SCENE CAM"
                    variant="ink"
                    sound="shutter"
                    onPress={() => setCamOpen(true)}
                  />
                </View>
              )}
            </View>
          )}
        </View>

        {/* 4. REQUESTED SENTENCE */}
        <View style={styles.sentenceCard}>
          <View style={styles.stepRow}>
            <Text style={styles.stepLabel}>PROPOSED SENTENCE</Text>
            <Pressable onPress={handleSwapSentence} style={styles.swapBtn}>
              <Text style={styles.swapText}>↻ SWAP</Text>
            </Pressable>
          </View>
          <Text style={styles.sentencePreview}>{selectedSentence}</Text>
        </View>

        {/* Kind Underneath Bailiff Intervention Banner */}
        {bailiffNotice && (
          <View style={styles.bailiffAlert}>
            <Stamp label="OUT OF ORDER" variant="orange" size="sm" rotate={-2} />
            <Text style={styles.bailiffText}>{bailiffNotice}</Text>
          </View>
        )}

        {/* SLAM TO FILE CTA */}
        <TactileButton
          testID="submit-summons-btn"
          label={`SLAM & FILE AGAINST ${defendant.name.toUpperCase()} →`}
          subtitle="Sends straight to 7-friend jury immediately"
          variant="crimson"
          size="lg"
          sound="stamp"
          haptic="heavy"
          onPress={handleSubmit}
        />

        <Text style={styles.kindFoot}>
          § Petty Court Promise: Always funny, never cruel. You can call a Truce anytime.
        </Text>
      </ScrollView>

      {/* Instant FILED Rubber Stamp Slam Overlay */}
      {filingSlam && (
        <View style={styles.slamOverlay}>
          <Animated.View style={{ transform: [{ scale: slamScale }, { rotate: '-8deg' }] }}>
            <Stamp label="SUMMONS FILED!" variant="crimson" size="lg" rotate={0} />
          </Animated.View>
        </View>
      )}

      <CrimeSceneCamera
        visible={camOpen}
        defaultScene={preset.defaultReenactment}
        onCapture={(ex) => setPhotoExhibit(ex)}
        onClose={() => setCamOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.parchment,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 11,
    borderBottomWidth: 2,
    borderBottomColor: Colors.ink,
    backgroundColor: Colors.parchmentWarm,
  },
  cancelBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: Fonts.monoBold,
    fontSize: 15,
    color: Colors.ink,
  },
  headerKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9,
    color: Colors.crimson,
    letterSpacing: 1,
  },
  headerTitle: {
    fontFamily: Fonts.displayBlack,
    fontSize: 20,
    color: Colors.ink,
  },
  codePill: {
    backgroundColor: Colors.highlighter,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  codeText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.ink,
  },
  scroll: {
    padding: 15,
    paddingBottom: 34,
    gap: 16,
  },
  section: {
    gap: 9,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepLabel: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.inkSoft,
    letterSpacing: 1,
  },
  stepHint: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    color: Colors.inkMuted,
  },
  suspectList: {
    gap: 9,
    paddingVertical: 2,
  },
  suspectCard: {
    alignItems: 'center',
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.borderSoft,
    borderRadius: Radii.md,
    paddingVertical: 9,
    paddingHorizontal: 10,
    width: 78,
    gap: 4,
    position: 'relative',
  },
  suspectCardSelected: {
    borderColor: Colors.crimson,
    backgroundColor: Colors.crimsonTint,
    ...Shadows.hardSm,
  },
  suspectName: {
    fontFamily: Fonts.sansBold,
    fontSize: 12,
    color: Colors.ink,
  },
  defMiniStamp: {
    backgroundColor: Colors.crimson,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
    transform: [{ rotate: '-5deg' }],
  },
  defMiniStampText: {
    fontFamily: Fonts.monoBold,
    fontSize: 7.5,
    color: Colors.paperWhite,
    letterSpacing: 0.6,
  },
  dramaBtn: {
    backgroundColor: Colors.highlighter,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  dramaBtnText: {
    fontFamily: Fonts.monoBold,
    fontSize: 10,
    color: Colors.ink,
  },
  chipsRow: {
    gap: 7,
    paddingVertical: 2,
  },
  crimeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.8,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
  },
  crimeChipActive: {
    backgroundColor: Colors.ink,
  },
  crimeChipText: {
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
    color: Colors.ink,
  },
  crimeChipTextActive: {
    color: Colors.highlighter,
  },
  inputBox: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 12,
    gap: 5,
    ...Shadows.hardSm,
  },
  inputKicker: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.crimson,
    letterSpacing: 0.9,
  },
  titleInput: {
    fontFamily: Fonts.displayBold,
    fontSize: 16.5,
    lineHeight: 22,
    color: Colors.ink,
    minHeight: 46,
    padding: 0,
  },
  exhibitTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  exTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.paperWhite,
    alignItems: 'center',
  },
  exTabActive: {
    backgroundColor: Colors.ink,
  },
  exTabText: {
    fontFamily: Fonts.monoBold,
    fontSize: 11,
    color: Colors.ink,
  },
  exTabTextActive: {
    color: Colors.highlighter,
  },
  quoteEditor: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 12,
    gap: 10,
  },
  quoteInput: {
    fontFamily: Fonts.displayItalic,
    fontSize: 15.5,
    lineHeight: 21,
    color: Colors.ink,
    minHeight: 54,
    padding: 0,
  },
  sourceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  srcChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1.4,
    borderColor: Colors.borderSoft,
    backgroundColor: Colors.parchment,
  },
  srcChipActive: {
    borderColor: Colors.ink,
    backgroundColor: Colors.highlighter,
  },
  srcText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.inkSoft,
  },
  srcTextActive: {
    color: Colors.ink,
  },
  photoPanel: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 14,
  },
  photoEmpty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  photoEmptyTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    color: Colors.ink,
  },
  photoEmptySub: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    color: Colors.inkSoft,
    textAlign: 'center',
    marginBottom: 4,
  },
  sentenceCard: {
    backgroundColor: Colors.highlighterSoft,
    borderWidth: 2,
    borderColor: Colors.ink,
    borderRadius: Radii.md,
    padding: 13,
    gap: 5,
  },
  swapBtn: {
    backgroundColor: Colors.paperWhite,
    borderWidth: 1.5,
    borderColor: Colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  swapText: {
    fontFamily: Fonts.monoBold,
    fontSize: 9.5,
    color: Colors.ink,
  },
  sentencePreview: {
    fontFamily: Fonts.sansBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.ink,
  },
  bailiffAlert: {
    backgroundColor: Colors.orangeTint,
    borderWidth: 2,
    borderColor: Colors.orange,
    borderRadius: Radii.md,
    padding: 12,
    gap: 6,
  },
  bailiffText: {
    fontFamily: Fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.ink,
  },
  kindFoot: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    color: Colors.inkMuted,
    textAlign: 'center',
    marginTop: -4,
  },
  slamOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(246, 240, 225, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
