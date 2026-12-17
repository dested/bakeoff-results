import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, TextInput, Pressable, StyleSheet, Image, Platform, Modal } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useStore } from "@/store";
import { CHARGES as CHARGE_LIST, chargeById } from "@/data/charges";
import { FRIENDS, friendById, displayName, YOU_ID } from "@/data/friends";
import { Avatar } from "@/components/Avatar";
import { BigButton, Card, Chip, Body, Title, SectionLabel, GhostButton } from "@/components/UI";
import { DrawingPad, type Stroke } from "@/components/DrawingPad";
import { EvidenceView } from "@/components/EvidenceView";
import { YouBadge } from "./index";
import { C, F, radius } from "@/theme";
import { KINDNESS_NOTE, MAX_TEXT } from "@/kindness";
import * as Haptics from "@/haptics";
import * as Sfx from "@/sfx";
import { captureWebPhoto, webCameraSupported, pickImageFileWeb } from "@/webcam";

type EvKind = "photo" | "drawing" | "text";

function typeInto(setter: (fn: (s: string) => string) => void, text: string, speed = 16) {
  let i = 0;
  setter(() => "");
  const iv = setInterval(() => {
    i++;
    setter(() => text.slice(0, i));
    if (i >= text.length) clearInterval(iv);
  }, speed);
}

export default function FileScreen() {
  const params = useLocalSearchParams<{ against?: string }>();
  const { fileCase } = useStore();
  const [step, setStep] = useState(0);
  const [defendant, setDefendant] = useState<string | null>(params.against ?? null);
  const [chargeId, setChargeId] = useState<string | null>(null);
  const [customCharge, setCustomCharge] = useState("");
  const [details, setDetails] = useState("");
  const [evKind, setEvKind] = useState<EvKind>("text");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [sentence, setSentence] = useState("");
  const [mean, setMean] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.against) setDefendant(params.against);
  }, [params.against]);

  const charge = chargeId ? chargeById(chargeId) : null;
  const chargeTitle = chargeId === "custom" ? customCharge.trim() || "Something else petty" : charge?.title ?? "";
  const category = charge?.category ?? "custom";

  const evidence = () => {
    if (evKind === "photo") return photoUri ? { kind: "photo" as const, uri: photoUri } : null;
    if (evKind === "drawing") return strokes.length ? { kind: "drawing" as const, svg: JSON.stringify(strokes) } : null;
    return sentence.trim() ? { kind: "text" as const, text: sentence.trim() } : null;
  };

  const canNext = () => {
    if (step === 0) return !!defendant;
    if (step === 1) return !!chargeId && (!!chargeTitle) && !!details.trim();
    if (step === 2) return !!evidence();
    return true;
  };

  const shrink = async (uri: string): Promise<string> => {
    if (Platform.OS !== "web" || !uri.startsWith("data:")) return uri;
    return new Promise((resolve) => {
      const img = new (window as any).Image();
      img.onload = () => {
        const max = 760;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve(uri);
      img.src = uri;
    });
  };

  const takePhoto = async () => {
    Haptics.pop();
    if (Platform.OS === "web") {
      if (webCameraSupported()) {
        const url = await captureWebPhoto();
        if (url) {
          setPhotoUri(await shrink(url));
          Sfx.play("stamp");
          return;
        }
      }
      await pickFromFiles();
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        await pickFromFiles();
        return;
      }
      const r = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
    }
  };

  const pickFromFiles = async () => {
    if (Platform.OS === "web") {
      const url = await pickImageFileWeb();
      if (url) setPhotoUri(await shrink(url));
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };

  const submit = () => {
    if (!defendant || !evidence()) return;
    setBusy(true);
    const res = fileCase(defendant, chargeTitle, category, details, evidence()!);
    setBusy(false);
    if (!res.ok) {
      setMean(true);
      Haptics.error();
      return;
    }
    Sfx.play("gavel");
    Haptics.heavy();
    router.replace(`/case/${res.id}`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.topbar}>
          <Pressable testID="file-back" onPress={() => (step === 0 ? router.back() : setStep(step - 1))} style={styles.backBtn}>
            <Text style={styles.backText}>‹ {step === 0 ? "cancel" : "back"}</Text>
          </Pressable>
          <View style={styles.dots}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i <= step ? C.gold : C.darkLine }]} />
            ))}
          </View>
        </View>

        {step === 0 && (
          <>
            <Title size={30}>Who did it?</Title>
            <Body size={14} color="#B9A8D6" style={{ marginTop: 4, marginBottom: 14 }}>
              Pick the accused. They'll get their day in court.
            </Body>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
              {FRIENDS.map((f) => (
                <Pressable
                  key={f.id}
                  testID={`accused-${f.id}`}
                  onPress={() => {
                    Haptics.pop();
                    setDefendant(f.id);
                  }}
                  style={[styles.accused, defendant === f.id && { borderColor: C.red, backgroundColor: C.card2, transform: [{ scale: 1.04 }] }]}
                >
                  <Avatar friend={f} size={64} mood={defendant === f.id ? "smug" : "neutral"} />
                  <Text style={styles.accusedName}>{f.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {step === 1 && (
          <>
            <Title size={30}>The charge</Title>
            <Body size={14} color="#B9A8D6" style={{ marginTop: 4, marginBottom: 10 }}>
              {charge ? charge.hint : "Pick one, or write your own."}
            </Body>
            <View style={styles.chips}>
              {CHARGE_LIST.map((c) => (
                <Chip
                  key={c.id}
                  testID={`charge-${c.id}`}
                  label={c.title}
                  selected={chargeId === c.id}
                  onPress={() => {
                    setChargeId(c.id);
                    setCustomCharge("");
                  }}
                />
              ))}
            </View>
            {chargeId === "custom" && (
              <TextInput
                testID="custom-charge"
                style={styles.input}
                placeholder="Write the petty crime…"
                placeholderTextColor="#A99A85"
                value={customCharge}
                maxLength={60}
                onChangeText={setCustomCharge}
              />
            )}
            <SectionLabel>WHAT HAPPENED?</SectionLabel>
            <TextInput
              testID="details-input"
              style={[styles.input, { minHeight: 84 }]}
              placeholder="Tell the court exactly what happened…"
              placeholderTextColor="#A99A85"
              value={details}
              maxLength={MAX_TEXT}
              multiline
              onChangeText={setDetails}
            />
            <GhostButton
              testID="suggest-details"
              label="✦ Suggest the details"
              color={C.gold}
              onPress={() => typeInto(setDetails, charge ? charge.damningSentence : "It was petty, it was personal, and it happened in the group chat.")}
            />
          </>
        )}

        {step === 2 && (
          <>
            <Title size={30}>The evidence</Title>
            <Body size={14} color="#B9A8D6" style={{ marginTop: 4, marginBottom: 12 }}>
              A photo, a drawing, or one damning sentence.
            </Body>
            <View style={styles.seg}>
              {(
                [
                  ["photo", "📷 Photo"],
                  ["drawing", "✏️ Drawing"],
                  ["text", "💬 One sentence"],
                ] as [EvKind, string][]
              ).map(([k, label]) => (
                <Pressable
                  key={k}
                  testID={`ev-${k}`}
                  onPress={() => {
                    Haptics.pop();
                    setEvKind(k);
                  }}
                  style={[styles.segBtn, evKind === k && { backgroundColor: C.red, borderColor: C.red }]}
                >
                  <Text style={[styles.segText, evKind === k && { color: C.card }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {evKind === "photo" && (
              <View>
                <View style={[styles.photoBox, photoUri && { padding: 0, overflow: "hidden" }]}>
                  {photoUri ? (
                    <Image source={{ uri: photoUri }} style={{ width: "100%", height: 220 }} resizeMode="cover" />
                  ) : (
                    <Text style={styles.photoHint}>📸</Text>
                  )}
                </View>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                  <BigButton small label="Take photo" testID="ev-camera" onPress={takePhoto} />
                  <GhostButton label="From files" testID="ev-files" onPress={pickFromFiles} color={C.gold} />
                  {photoUri && <GhostButton label="Retake" onPress={() => setPhotoUri(null)} color={C.gold} />}
                </View>
              </View>
            )}
            {evKind === "drawing" && <DrawingPad strokes={strokes} setStrokes={setStrokes} />}
            {evKind === "text" && (
              <View>
                <TextInput
                  testID="sentence-input"
                  style={[styles.input, { minHeight: 110, fontSize: 17 }]}
                  placeholder="One damning sentence…"
                  placeholderTextColor="#A99A85"
                  value={sentence}
                  maxLength={MAX_TEXT}
                  multiline
                  onChangeText={setSentence}
                />
                <View style={{ height: 8 }} />
                <GhostButton
                  testID="suggest-sentence"
                  label="✦ One damning sentence"
                  color={C.gold}
                  onPress={() =>
                    typeInto(setSentence, charge?.damningSentence ?? "The court has seen enough. This speaks for itself.", 22)
                  }
                />
              </View>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <Title size={30}>Ready to file?</Title>
            <Body size={14} color="#B9A8D6" style={{ marginTop: 4, marginBottom: 14 }}>
              This goes straight to the jury.
            </Body>
            <Card pad={18}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <YouBadge size={44} />
                <Text style={{ fontFamily: F.display, fontSize: 18, color: C.red }}>VS</Text>
                {defendant && defendant !== YOU_ID && friendById(defendant) && <Avatar friend={friendById(defendant)!} size={44} mood="shocked" />}
                <View style={{ flex: 1 }}>
                  <Body bold size={16}>
                    You vs {displayName(defendant ?? "")}
                  </Body>
                  <Body size={12} color={C.inkSoft}>
                    filed just now
                  </Body>
                </View>
              </View>
              <Text style={{ fontFamily: F.display, fontSize: 20, color: C.ink, marginTop: 12 }}>“{chargeTitle}”</Text>
              <Body size={14} color={C.inkSoft} style={{ marginTop: 4 }}>
                {details}
              </Body>
              <View style={{ marginTop: 12 }}>{evidence() && <EvidenceView evidence={evidence()!} height={130} />}</View>
            </Card>
          </>
        )}

        <View style={{ height: 18 }} />
        {step < 3 ? (
          <BigButton label="Continue →" testID="step-next" disabled={!canNext()} onPress={() => setStep(step + 1)} />
        ) : (
          <BigButton label="⚖️ File the case" testID="file-submit" disabled={busy || !canNext()} onPress={submit} />
        )}
        <View style={{ height: 30 }} />
      </ScrollView>

      <Modal visible={mean} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <Card pad={22} style={{ borderRadius: 24 }}>
            <Title size={24}>Hold on.</Title>
            <Body size={15} color={C.inkSoft} style={{ marginTop: 8 }}>
              {KINDNESS_NOTE}
            </Body>
            <View style={{ height: 14 }} />
            <BigButton label="Keep it petty" onPress={() => setMean(false)} />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  backBtn: { padding: 6 },
  backText: { fontFamily: F.body, fontWeight: "700", fontSize: 15, color: C.gold },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  accused: {
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 12,
    marginRight: 10,
    borderWidth: 3,
    borderColor: "transparent",
  },
  accusedName: { fontFamily: F.display, fontSize: 15, color: C.ink, marginTop: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
  input: {
    backgroundColor: C.card,
    borderRadius: radius.m,
    padding: 14,
    fontFamily: F.body,
    fontWeight: "500",
    fontSize: 15,
    color: C.ink,
    marginTop: 8,
  },
  seg: { flexDirection: "row", gap: 8, marginBottom: 14 },
  segBtn: { flex: 1, borderWidth: 2, borderColor: C.darkLine, borderRadius: 999, paddingVertical: 10, alignItems: "center" },
  segText: { fontFamily: F.body, fontWeight: "700", fontSize: 13, color: C.card },
  photoBox: {
    height: 220,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: C.darkLine,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.bg2,
  },
  photoHint: { fontSize: 44 },
  modalWrap: { flex: 1, backgroundColor: "rgba(10,6,16,0.7)", alignItems: "center", justifyContent: "center", padding: 24 },
});
