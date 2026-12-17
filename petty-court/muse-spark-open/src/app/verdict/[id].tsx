import React, { useEffect, useState, useRef } from "react";
import { View, Text, Pressable, StyleSheet, Animated, Dimensions, ScrollView, Share, Platform } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { T } from "../../lib/theme";
import { getFriend } from "../../lib/friends";
import { getCases, setCases } from "../../store";
import { Avatar } from "../../components/Icons";
import { playGavel, playFanfare, ensureAudio } from "../../lib/sound";
import { haptic } from "../../lib/haptics";
import Svg, { Path } from "react-native-svg";

const { width } = Dimensions.get("window");

export default function VerdictScreen() {
  const { id } = useLocalSearchParams<{ id: string; film?: string }>();
  const router = useRouter();
  const cases = getCases();
  const c = cases.find((x) => x.id === id);
  const isFilmMode = (typeof window !== "undefined" && window.location.search.includes("film=1"));
  const [phase, setPhase] = useState<"drumroll" | "reveal" | "sentence">("drumroll");
  const [appealResult, setAppealResult] = useState<string | null>(null);
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const gavelRot = useRef(new Animated.Value(0)).current;
  const drumOpacity = useRef(new Animated.Value(1)).current;

  if (!c) return <View style={styles.root}><Text style={{ color: T.cream, padding: 20 }}>Case not found</Text></View>;
  const isGuilty = c.verdict === "guilty";
  const defendant = getFriend(c.defendantId);

  useEffect(() => {
    ensureAudio();
    // Drumroll phase
    const t1 = setTimeout(() => {
      haptic("heavy");
      playGavel();
      Animated.sequence([
        Animated.timing(gavelRot, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(gavelRot, { toValue: 0, duration: 120, useNativeDriver: true }),
        Animated.timing(gavelRot, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(gavelRot, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start();
    }, 400);

    const t2 = setTimeout(() => {
      setPhase("reveal");
      haptic(isGuilty ? "error" : "success");
      playFanfare(isGuilty);
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, tension: 60, friction: 7, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(drumOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    }, 1800);

    const t3 = setTimeout(() => setPhase("sentence"), 3200);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  // Film: auto-mark served then go to record at end
  useEffect(() => {
    if (!isFilmMode || phase !== "sentence") return;
    const W = typeof window !== "undefined" ? window.innerWidth : 390;
    const t1 = setTimeout(() => {
      try { require("../../lib/film").filmTap(W * 0.5, 520); } catch {}
      // auto serve if guilty
      if (c.sentence && !c.sentence.served) {
        c.sentence.served = true; c.sentence.progress = 100; c.status = "closed"; setCases([...cases]);
      }
    }, 2500);
    const t2 = setTimeout(() => {
      try { require("../../lib/film").filmTap(W * 0.5, 620); } catch {}
    }, 4000);
    const t3 = setTimeout(() => {
      router.push("/record?film=1" as any);
    }, 7000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [phase, isFilmMode]);

  const handleAppeal = () => {
    if (c.appealUsed) return;
    c.appealUsed = true;
    haptic("medium");
    // 40% backfire, 30% reduced, 30% overturn
    const r = Math.random();
    if (r < 0.4) {
      c.appealBackfire = "APPEAL DENIED — sentence doubled! The court is not amused.";
      c.sentence = c.sentence ? { ...c.sentence, text: c.sentence.text + " (DOUBLED)", duration: "doubled!" } : c.sentence;
      setAppealResult("backfire");
      haptic("error");
    } else if (r < 0.7) {
      c.sentence = c.sentence ? { ...c.sentence, text: c.sentence.text.replace("a week", "3 days"), duration: "reduced!" } : c.sentence;
      setAppealResult("reduced");
      haptic("success");
    } else {
      c.verdict = "not_guilty";
      c.sentence = undefined;
      setAppealResult("overturned");
      haptic("success");
    }
    setCases([...cases]);
  };

  const handleShare = async () => {
    const text = `⚖️ PETTY COURT VERDICT ⚖️\n\n"${c.title}"\n${isGuilty ? "GUILTY 🔨" : "NOT GUILTY ✨"}\n\nSentence: ${c.sentence?.text ?? "No sentence — freedom!"}\n\nTry Petty Court — where friendship crimes go to trial.`;
    if (Platform.OS === "web" && (navigator as any).share) {
      try { await (navigator as any).share({ title: "Petty Court Verdict", text }); } catch {}
    } else if (Platform.OS === "web") {
      try { await navigator.clipboard.writeText(text); alert("Copied verdict to clipboard!"); } catch {}
    } else {
      try { await Share.share({ message: text }); } catch {}
    }
    haptic("success");
  };

  const serveSentence = () => {
    if (c.sentence) { c.sentence.served = true; c.sentence.progress = 100; c.status = "closed"; setCases([...cases]); }
    haptic("success");
    router.replace("/" as any);
  };

  const gavelRotate = gavelRot.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-22deg"] });

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Wood header */}
        <View style={styles.woodBar}>
          <Text style={styles.woodText}>⚖️  PETTY COURT — VERDICT  ⚖️</Text>
        </View>

        {phase === "drumroll" && (
          <Animated.View style={[styles.drumrollBox, { opacity: drumOpacity }]}>
            <Text style={styles.drumrollEmoji}>🥁</Text>
            <Text style={styles.drumrollText}>THE JURY HAS REACHED A VERDICT</Text>
            <View style={styles.drumDots}>
              <Text style={styles.drumDot}>●</Text><Text style={[styles.drumDot, { opacity: 0.6 }]}>●</Text><Text style={[styles.drumDot, { opacity: 0.3 }]}>●</Text>
            </View>
            <Animated.View style={{ transform: [{ rotate: gavelRotate }] }}>
              <Text style={{ fontSize: 48 }}>🔨</Text>
            </Animated.View>
            <Text style={styles.drumrollSub}>Order in the court...</Text>
          </Animated.View>
        )}

        {phase !== "drumroll" && (
          <Animated.View style={{ opacity, transform: [{ scale }], alignItems: "center" }}>
            {/* Seal */}
            <View style={[styles.seal, { backgroundColor: isGuilty ? T.redBg : T.greenBg, borderColor: isGuilty ? T.red : T.green }]}>
              <Text style={[styles.sealIcon, { color: isGuilty ? T.red : T.green }]}>{isGuilty ? "🔨" : "✨"}</Text>
              <Text style={[styles.sealText, { color: isGuilty ? T.red : T.green }]}>{isGuilty ? "GUILTY" : "NOT GUILTY"}</Text>
              <Text style={[styles.sealSub, { color: isGuilty ? T.red : T.green }]}>— PETTY COURT —</Text>
            </View>

            <Text style={styles.caseTitle}>"{c.title}"</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
              {defendant && <Avatar emoji={defendant.emoji} color={defendant.color} bg={defendant.bg} size={28} />}
              <Text style={styles.defendantName}>{defendant?.name ?? c.defendantId}</Text>
              <Text style={styles.verdictLabel}>{isGuilty ? "is guilty as charged" : "walks free"}</Text>
            </View>

            {/* Tally */}
            <View style={styles.tally}>
              <Text style={styles.tallyTitle}>JURY TALLY</Text>
              <View style={styles.tallyRow}>
                {c.votes.map((v, i) => (
                  <View key={i} style={[styles.tallyDot, { backgroundColor: v.vote === "guilty" ? T.red : T.green }]} />
                ))}
              </View>
              <Text style={styles.tallyText}>{c.votes.filter(v => v.vote === "guilty").length} guilty • {c.votes.filter(v => v.vote === "not_guilty").length} not guilty</Text>
            </View>

            {phase === "sentence" && (
              <View style={styles.sentenceCard}>
                {isGuilty && c.sentence ? (
                  <>
                    <Text style={styles.sentenceLabel}>SENTENCE</Text>
                    <Text style={styles.sentenceEmoji}>{c.sentence.emoji}</Text>
                    <Text style={styles.sentenceText}>{c.sentence.text}</Text>
                    <View style={styles.sentenceMeta}>
                      <Text style={styles.sentenceDuration}>⏱ {c.sentence.duration}</Text>
                      {c.sentence.served ? <Text style={styles.served}>✓ SERVED</Text> : <Text style={styles.unserved}>● TO SERVE</Text>}
                    </View>
                    {/* Progress */}
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${c.sentence.progress}%`, backgroundColor: isGuilty ? T.red : T.green }]} />
                    </View>
                    <Text style={styles.progressLabel}>{c.sentence.progress}% served</Text>

                    {appealResult && (
                      <View style={[styles.appealBanner, appealResult === "backfire" ? styles.appealBad : styles.appealGood]}>
                        <Text style={styles.appealText}>
                          {appealResult === "backfire" ? "💥 APPEAL BACKFIRED! Sentence doubled. The judge is laughing." : appealResult === "reduced" ? "✨ Sentence reduced on appeal!" : "🎉 VERDICT OVERTURNED! You walk free!"}
                        </Text>
                      </View>
                    )}

                    <View style={styles.actions}>
                      {!c.sentence.served ? (
                        <Pressable onPress={serveSentence} style={styles.serveBtn}><Text style={styles.serveText}>✓ MARK AS SERVED</Text></Pressable>
                      ) : null}
                      {!c.appealUsed && !appealResult ? (
                        <Pressable onPress={handleAppeal} style={styles.appealBtn}><Text style={styles.appealBtnText}>⚖️ APPEAL (risky!)</Text></Pressable>
                      ) : null}
                    </View>
                    {!c.appealUsed && <Text style={styles.appealWarn}>Appeals can backfire. 40% chance the judge doubles your sentence.</Text>}
                  </>
                ) : (
                  <>
                    <Text style={styles.sentenceEmoji}>🎉</Text>
                    <Text style={styles.sentenceText}>You walk free! The jury believes in you.</Text>
                    <Text style={styles.sentenceDuration}>No sentence. Go in peace.</Text>
                  </>
                )}

                <Pressable onPress={handleShare} style={styles.shareBtn}>
                  <Text style={styles.shareText}>📤  SHARE THIS VERDICT</Text>
                  <Text style={styles.shareSub}>Makes a perfect group chat bomb</Text>
                </Pressable>

                {/* Share card preview */}
                <View style={styles.shareCard}>
                  <View style={styles.shareCardTop}>
                    <Text style={styles.shareCardLogo}>⚖️ PETTY COURT</Text>
                    <Text style={styles.shareCardVerdict}>{isGuilty ? "GUILTY" : "NOT GUILTY"}</Text>
                  </View>
                  <Text style={styles.shareCardTitle}>{c.title}</Text>
                  <Text style={styles.shareCardDesc}>{c.description}</Text>
                  {c.sentence && isGuilty && <Text style={styles.shareCardSentence}>{c.sentence.emoji} {c.sentence.text}</Text>}
                  <Text style={styles.shareCardFooter}>petty.court — where friendship crimes go to trial</Text>
                </View>

                <Pressable onPress={() => router.replace("/" as any)} style={styles.doneBtn}>
                  <Text style={styles.doneText}>BACK TO DOCKET →</Text>
                </Pressable>
              </View>
            )}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  scroll: { padding: 16, alignItems: "center" },
  woodBar: { width: "100%", backgroundColor: "#2A1F14", borderRadius: 10, paddingVertical: 8, alignItems: "center", borderWidth: 1, borderColor: "#3D2E1A", marginBottom: 16 },
  woodText: { color: T.gold, fontWeight: "900", fontSize: 10, letterSpacing: 1.5 },
  drumrollBox: { alignItems: "center", paddingVertical: 40, width: "100%" },
  drumrollEmoji: { fontSize: 40 },
  drumrollText: { color: T.cream, fontWeight: "900", fontSize: 13, letterSpacing: 1.2, marginTop: 12, textAlign: "center" },
  drumDots: { flexDirection: "row", gap: 6, marginTop: 10 },
  drumDot: { color: T.gold, fontSize: 10 },
  drumrollSub: { color: T.textFaint, fontSize: 11, fontStyle: "italic", marginTop: 12 },
  seal: { width: 160, height: 160, borderRadius: 80, borderWidth: 3, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-6deg" }], marginTop: 8 },
  sealIcon: { fontSize: 28 },
  sealText: { fontWeight: "900", fontSize: 22, letterSpacing: 1, marginTop: 4 },
  sealSub: { fontSize: 8, letterSpacing: 1.5, opacity: 0.7, marginTop: 2 },
  caseTitle: { color: T.cream, fontWeight: "800", fontSize: 16, marginTop: 16, textAlign: "center" },
  defendantName: { color: T.cream, fontWeight: "700", fontSize: 13 },
  verdictLabel: { color: T.textDim, fontSize: 12 },
  tally: { backgroundColor: T.card, borderRadius: 12, padding: 12, marginTop: 16, width: "100%", alignItems: "center", borderWidth: 1, borderColor: T.border },
  tallyTitle: { color: T.textFaint, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  tallyRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  tallyDot: { width: 14, height: 14, borderRadius: 7 },
  tallyText: { color: T.textDim, fontSize: 11, marginTop: 6 },
  sentenceCard: { width: "100%", backgroundColor: T.card, borderRadius: 16, padding: 16, marginTop: 16, borderWidth: 1, borderColor: T.border, alignItems: "center" },
  sentenceLabel: { color: T.gold, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  sentenceEmoji: { fontSize: 32, marginTop: 6 },
  sentenceText: { color: T.cream, fontWeight: "700", fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 20 },
  sentenceMeta: { flexDirection: "row", gap: 10, marginTop: 10 },
  sentenceDuration: { color: T.textDim, fontSize: 11, fontWeight: "600" },
  served: { color: T.green, fontSize: 11, fontWeight: "800" },
  unserved: { color: T.red, fontSize: 11, fontWeight: "800" },
  progressTrack: { width: "100%", height: 6, backgroundColor: T.bg2, borderRadius: 999, marginTop: 12, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  progressLabel: { color: T.textFaint, fontSize: 10, marginTop: 4 },
  appealBanner: { width: "100%", borderRadius: 10, padding: 10, marginTop: 12, alignItems: "center" },
  appealBad: { backgroundColor: T.redBg, borderWidth: 1, borderColor: T.red + "44" },
  appealGood: { backgroundColor: T.greenBg, borderWidth: 1, borderColor: T.green + "44" },
  appealText: { color: T.cream, fontSize: 12, fontWeight: "700", textAlign: "center" },
  actions: { flexDirection: "row", gap: 8, marginTop: 12, width: "100%" },
  serveBtn: { flex: 1, backgroundColor: T.green, paddingVertical: 12, borderRadius: 999, alignItems: "center" },
  serveText: { color: "#fff", fontWeight: "900", fontSize: 12 },
  appealBtn: { flex: 1, backgroundColor: T.bg3, paddingVertical: 12, borderRadius: 999, alignItems: "center", borderWidth: 1, borderColor: T.border },
  appealBtnText: { color: T.cream, fontWeight: "800", fontSize: 11 },
  appealWarn: { color: T.textFaint, fontSize: 10, textAlign: "center", marginTop: 8, fontStyle: "italic" },
  shareBtn: { width: "100%", backgroundColor: T.gold, borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 16 },
  shareText: { color: "#1A1A2E", fontWeight: "900", fontSize: 13 },
  shareSub: { color: "#1A1A2E", opacity: 0.6, fontSize: 10, marginTop: 2 },
  shareCard: { width: "100%", backgroundColor: "#FFF8E7", borderRadius: 14, padding: 14, marginTop: 12 },
  shareCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  shareCardLogo: { color: "#1A1A2E", fontWeight: "900", fontSize: 10, letterSpacing: 1 },
  shareCardVerdict: { color: "#fff", fontWeight: "900", fontSize: 10, backgroundColor: "#1A1A2E", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  shareCardTitle: { color: "#1A1A2E", fontWeight: "900", fontSize: 15, marginTop: 10 },
  shareCardDesc: { color: "#555", fontSize: 11, marginTop: 4, fontStyle: "italic" },
  shareCardSentence: { color: "#1A1A2E", fontSize: 12, fontWeight: "700", marginTop: 8, backgroundColor: "#FFD23F33", padding: 8, borderRadius: 8 },
  shareCardFooter: { color: "#999", fontSize: 9, marginTop: 10, textAlign: "center", letterSpacing: 0.5 },
  doneBtn: { marginTop: 14, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999, backgroundColor: T.bg3, borderWidth: 1, borderColor: T.border },
  doneText: { color: T.textDim, fontWeight: "700", fontSize: 12 },
});
