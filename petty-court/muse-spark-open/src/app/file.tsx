import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, TextInput, StyleSheet, ScrollView, Platform, Image } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { T } from "../lib/theme";
import { FRIENDS, getFriend } from "../lib/friends";
import { CRIME_TAGS, CRIME_LABELS, CrimeTag } from "../lib/types";
import { Avatar } from "../components/Icons";
import { DoodlePad } from "../components/DoodlePad";
import { playTap, ensureAudio } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { addCase } from "../store";
import { getCases } from "../store";

const STEPS = ["WHO", "WHAT", "EVIDENCE"] as const;

export default function FileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ film?: string }>();
  const isFilm = params.film === "1";
  const [step, setStep] = useState(0);
  const [defendantId, setDefendantId] = useState<string>("maya");
  const [crimeTag, setCrimeTag] = useState<CrimeTag>("food crime");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [evidenceType, setEvidenceType] = useState<"photo" | "doodle" | "sentence">("sentence");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [doodlePaths, setDoodlePaths] = useState<string[]>([]);
  const [sentence, setSentence] = useState("");
  const filmRunning = useRef(false);

  const canNext =
    (step === 0 && !!defendantId) ||
    (step === 1 && title.trim().length > 2 && desc.trim().length > 5) ||
    (step === 2 && (evidenceType === "sentence" ? sentence.trim().length > 3 : evidenceType === "photo" ? !!photoUri : doodlePaths.length > 0));

  const next = () => {
    playTap(); haptic("light");
    if (step < 2) setStep((s) => s + 1);
    else submit();
  };

  const submit = () => {
    const c = {
      id: Math.random().toString(36).slice(2, 9),
      title: title.trim() || "Untitled Crime",
      description: desc.trim(),
      crimeTag,
      defendantId,
      plaintiffId: "you" as const,
      evidence: evidenceType === "photo" ? { type: "photo" as const, content: photoUri! } : evidenceType === "doodle" ? { type: "doodle" as const, content: doodlePaths.join("|"), doodlePaths } : { type: "sentence" as const, content: sentence.trim() },
      votes: [] as any,
      appealUsed: false,
      status: "defense" as const,
      createdAt: Date.now(),
      isFromFriends: false,
    };
    addCase(c as any);
    haptic("success");
    // Navigate to case defense — preserve film
    const filmSuffix = isFilm ? "?film=1" : "";
    router.replace(`/case/${c.id}${filmSuffix}` as any);
  };

  const pickImage = async () => {
    if (Platform.OS === "web") {
      // fallback: use placeholder
      setPhotoUri("https://picsum.photos/seed/petty/600/400");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6 });
    if (!res.canceled && res.assets[0]) setPhotoUri(res.assets[0].uri);
  };

  // Film autopilot inside file flow
  useEffect(() => {
    if (!isFilm || filmRunning.current) return;
    filmRunning.current = true;
    ensureAudio();
    const { filmTap } = require("../lib/film");
    const W = typeof window !== "undefined" ? window.innerWidth : 390;
    const seq: (() => void)[] = [
      () => { filmTap(W * 0.35, 280); setDefendantId("kai"); setCrimeTag("charger theft"); },
      () => { filmTap(W * 0.75, 880); setStep(1); },
      () => { filmTap(W * 0.5, 300); setTitle("The Charger Heist"); setDesc("Has had my charger since March. Seen using it at brunch with no shame."); },
      () => { filmTap(W * 0.75, 880); setStep(2); },
      () => { filmTap(W * 0.5, 340); setEvidenceType("sentence"); setSentence("My charger. My name on it in Sharpie. Still in their bag."); },
      () => { filmTap(W * 0.75, 880); submit(); },
    ];
    let idx = 0;
    const tick = () => {
      if (idx >= seq.length) return;
      seq[idx]();
      idx++;
      setTimeout(tick, 850);
    };
    setTimeout(tick, 600);
  }, [isFilm]);

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}><Text style={{ color: T.textDim, fontWeight: "700" }}>✕</Text></Pressable>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.headerTitle}>FILE A CASE</Text>
          <View style={styles.stepsRow}>
            {STEPS.map((s, i) => (
              <View key={s} style={[styles.stepDot, i <= step && styles.stepDotActive, i === step && styles.stepDotCurrent]} />
            ))}
          </View>
        </View>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {step === 0 && (
          <View>
            <Text style={styles.qTitle}>Who did it? 👀</Text>
            <Text style={styles.qSub}>Pick your perp. They will be notified (not really).</Text>
            <View style={styles.grid}>
              {FRIENDS.map((f) => {
                const active = f.id === defendantId;
                return (
                  <Pressable key={f.id} onPress={() => { setDefendantId(f.id); haptic("selection"); playTap(); }} style={[styles.personCard, active && styles.personCardActive]}>
                    <Avatar emoji={f.emoji} color={f.color} bg={f.bg} size={46} />
                    <Text style={[styles.personName, active && { color: T.gold }]}>{f.name}</Text>
                    <Text style={styles.personMeta} numberOfLines={2}>{f.personality.slice(0, 40)}</Text>
                    {active && <View style={styles.check}><Text style={{ color: "#1A1A2E", fontWeight: "900", fontSize: 10 }}>✓</Text></View>}
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.qTitle, { marginTop: 18, fontSize: 16 }]}>What kind of crime?</Text>
            <View style={styles.tagsRow}>
              {CRIME_TAGS.map((t) => {
                const active = t === crimeTag;
                const lbl = CRIME_LABELS[t];
                return (
                  <Pressable key={t} onPress={() => { setCrimeTag(t); haptic("selection"); }} style={[styles.tagChip, active && { backgroundColor: lbl.color, borderColor: lbl.color }]}>
                    <Text style={{ fontSize: 12 }}>{lbl.emoji}</Text>
                    <Text style={[styles.tagChipText, active && { color: "#fff" }]}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {step === 1 && (
          <View>
            <Text style={styles.qTitle}>What happened? 📝</Text>
            <Text style={styles.qSub}>Give it a headline. Make the jury gasp.</Text>
            <Text style={styles.label}>CASE TITLE</Text>
            <TextInput value={title} onChangeText={setTitle} placeholder="e.g. The Great Fry Heist" placeholderTextColor={T.textFaint} style={styles.input} maxLength={40} />
            <Text style={styles.label}>WHAT WENT DOWN</Text>
            <TextInput value={desc} onChangeText={setDesc} placeholder="They said 'just one fry' and took seven. I counted." placeholderTextColor={T.textFaint} style={[styles.input, { height: 90, textAlignVertical: "top", paddingTop: 12 }]} multiline maxLength={140} />
            <Text style={styles.count}>{desc.length}/140</Text>
            <View style={styles.previewCard}>
              <View style={styles.previewTag}><Text style={{ fontSize: 10 }}>{CRIME_LABELS[crimeTag].emoji}</Text><Text style={styles.previewTagText}>{crimeTag.toUpperCase()}</Text></View>
              <Text style={styles.previewTitle}>{title || "Your title here"}</Text>
              <Text style={styles.previewDesc}>{desc || "Your story..."}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
                <Avatar emoji={getFriend(defendantId)?.emoji ?? "😤"} color={getFriend(defendantId)?.color ?? T.gold} bg={getFriend(defendantId)?.bg ?? T.bg3} size={24} />
                <Text style={{ color: T.cream, fontSize: 12, fontWeight: "700" }}>{getFriend(defendantId)?.name}</Text>
                <Text style={{ color: T.textFaint, fontSize: 11 }}>is accused</Text>
              </View>
            </View>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={styles.qTitle}>Show your evidence 🧾</Text>
            <Text style={styles.qSub}>Photo, finger drawing, or one damning sentence.</Text>
            <View style={styles.evidenceTabs}>
              {([
                ["sentence", "✍️ One-liner"],
                ["photo", "📸 Photo"],
                ["doodle", "✏️ Doodle"],
              ] as const).map(([k, label]) => (
                <Pressable key={k} onPress={() => { setEvidenceType(k); haptic("selection"); }} style={[styles.tab, evidenceType === k && styles.tabActive]}>
                  <Text style={[styles.tabText, evidenceType === k && styles.tabTextActive]}>{label}</Text>
                </Pressable>
              ))}
            </View>

            {evidenceType === "sentence" && (
              <View>
                <TextInput value={sentence} onChangeText={setSentence} placeholder='e.g. "My fries. My box. Their mouth."' placeholderTextColor={T.textFaint} style={[styles.input, { height: 80, textAlignVertical: "top", paddingTop: 12 }]} multiline maxLength={80} />
                <Text style={styles.count}>{sentence.length}/80</Text>
                {sentence ? <View style={styles.evidencePreview}><Text style={styles.evidencePreviewText}>"{sentence}"</Text><Text style={styles.evidencePreviewSub}>— Exhibit A</Text></View> : null}
              </View>
            )}
            {evidenceType === "photo" && (
              <View>
                {photoUri ? (
                  <View style={styles.photoWrap}>
                    <Image source={{ uri: photoUri }} style={styles.photo} />
                    <Pressable onPress={() => setPhotoUri(null)} style={styles.photoRemove}><Text style={{ color: "#fff", fontSize: 12 }}>✕</Text></Pressable>
                  </View>
                ) : (
                  <Pressable onPress={pickImage} style={styles.photoEmpty}>
                    <Text style={{ fontSize: 28 }}>📸</Text>
                    <Text style={{ color: T.textDim, fontWeight: "600", marginTop: 6 }}>Add photo evidence</Text>
                    <Text style={{ color: T.textFaint, fontSize: 11, marginTop: 4 }}>{Platform.OS === "web" ? "Tap to add placeholder" : "Camera or gallery"}</Text>
                  </Pressable>
                )}
              </View>
            )}
            {evidenceType === "doodle" && <DoodlePad onPathsChange={setDoodlePaths} />}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 && (
          <Pressable onPress={() => setStep((s) => s - 1)} style={styles.backFooterBtn}><Text style={{ color: T.textDim, fontWeight: "700" }}>Back</Text></Pressable>
        )}
        <Pressable onPress={next} disabled={!canNext} style={[styles.nextBtn, !canNext && { opacity: 0.35 }]}>
          <Text style={styles.nextText}>{step === 2 ? "FILE IT  🔨" : "NEXT →"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: Platform.OS === "web" ? 16 : 14, paddingBottom: 12, borderBottomWidth: 1, borderColor: T.border },
  backBtn: { width: 32, height: 32, borderRadius: 999, backgroundColor: T.bg3, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: T.cream, fontWeight: "900", fontSize: 13, letterSpacing: 1.2 },
  stepsRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  stepDot: { width: 18, height: 4, borderRadius: 999, backgroundColor: T.border },
  stepDotActive: { backgroundColor: T.goldDim },
  stepDotCurrent: { backgroundColor: T.gold, width: 24 },
  scroll: { padding: 16, paddingBottom: 24 },
  qTitle: { color: T.cream, fontWeight: "900", fontSize: 22, letterSpacing: -0.5 },
  qSub: { color: T.textDim, fontSize: 12, marginTop: 4, marginBottom: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  personCard: { width: "47.5%", backgroundColor: T.card, borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1.5, borderColor: T.border },
  personCardActive: { borderColor: T.gold, backgroundColor: T.goldBg },
  personName: { color: T.cream, fontWeight: "800", fontSize: 12, marginTop: 6 },
  personMeta: { color: T.textFaint, fontSize: 9, textAlign: "center", marginTop: 2 },
  check: { position: "absolute", top: 8, right: 8, width: 18, height: 18, borderRadius: 999, backgroundColor: T.gold, alignItems: "center", justifyContent: "center" },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  tagChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: T.card, borderWidth: 1, borderColor: T.border },
  tagChipText: { color: T.textDim, fontSize: 10, fontWeight: "700" },
  label: { color: T.textFaint, fontSize: 10, fontWeight: "800", letterSpacing: 1, marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: T.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: T.cream, fontSize: 14, borderWidth: 1, borderColor: T.border },
  count: { color: T.textFaint, fontSize: 10, textAlign: "right", marginTop: 4 },
  previewCard: { backgroundColor: T.card, borderRadius: 14, padding: 12, marginTop: 12, borderWidth: 1, borderColor: T.border },
  previewTag: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", backgroundColor: T.bg2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  previewTagText: { color: T.textDim, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  previewTitle: { color: T.cream, fontWeight: "800", fontSize: 13, marginTop: 8 },
  previewDesc: { color: T.textDim, fontSize: 11, marginTop: 4 },
  evidenceTabs: { flexDirection: "row", gap: 8, marginBottom: 12 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: T.card, alignItems: "center", borderWidth: 1, borderColor: T.border },
  tabActive: { backgroundColor: T.gold, borderColor: T.gold },
  tabText: { color: T.textDim, fontWeight: "700", fontSize: 12 },
  tabTextActive: { color: "#1A1A2E" },
  evidencePreview: { backgroundColor: T.goldBg, borderRadius: 12, padding: 14, marginTop: 10, borderWidth: 1, borderColor: T.borderGold },
  evidencePreviewText: { color: T.cream, fontSize: 14, fontStyle: "italic", fontWeight: "600" },
  evidencePreviewSub: { color: T.gold, fontSize: 10, marginTop: 6, fontWeight: "700", letterSpacing: 1 },
  photoWrap: { borderRadius: 14, overflow: "hidden", height: 180, backgroundColor: T.card },
  photo: { width: "100%", height: "100%" },
  photoRemove: { position: "absolute", top: 8, right: 8, width: 28, height: 28, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  photoEmpty: { height: 160, backgroundColor: T.card, borderRadius: 14, borderWidth: 1.5, borderColor: T.border, borderStyle: "dashed", alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderTopWidth: 1, borderColor: T.border, backgroundColor: T.bg },
  backFooterBtn: { paddingHorizontal: 18, paddingVertical: 14, borderRadius: 999, backgroundColor: T.card, borderWidth: 1, borderColor: T.border },
  nextBtn: { flex: 1, backgroundColor: T.gold, paddingVertical: 14, borderRadius: 999, alignItems: "center" },
  nextText: { color: "#1A1A2E", fontWeight: "900", fontSize: 14, letterSpacing: 0.5 },
});
