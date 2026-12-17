import React, { useEffect, useState, useRef } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput, Platform, Image } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { T } from "../../lib/theme";
import { getFriend } from "../../lib/friends";
import { VOTE_COMMENTS, DEFENSE_LINES } from "../../lib/friends";
import { Case } from "../../lib/types";
import { CRIME_LABELS } from "../../lib/types";
import { Avatar } from "../../components/Icons";
import { getCases, setCases } from "../../store";
import { playTap, playDrumroll } from "../../lib/sound";
import { FRIENDS } from "../../lib/friends";
import { SENTENCES } from "../../lib/types";
import { haptic } from "../../lib/haptics";
import Svg, { Path } from "react-native-svg";

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string; film?: string }>();
  const router = useRouter();
  const params = useLocalSearchParams<{ film?: string }>();
  const isFilm = params.film === "1" || (typeof window !== "undefined" && window.location.search.includes("film=1"));
  const cases = getCases();
  const c = cases.find((x) => x.id === id);
  const [defense, setDefense] = useState("");
  const [stage, setStage] = useState<"defense" | "jury" | "ready">(c?.status === "deliberation" ? "jury" : "defense");
  const [revealedVotes, setRevealedVotes] = useState<number>(0);
  const [submitted, setSubmitted] = useState(false);

  if (!c) return <View style={styles.root}><Text style={{ color: T.cream, padding: 20 }}>Case not found</Text></View>;

  const defendant = getFriend(c.defendantId);
  const plaintiff = getFriend(c.plaintiffId);
  const label = CRIME_LABELS[c.crimeTag];

  // Film: auto defense — directly fill and submit
  useEffect(() => {
    if (!isFilm || c.defense) return;
    if (stage !== "defense") return;
    const t1 = setTimeout(() => setDefense("It was communal! We share chargers!"), 700);
    const t2 = setTimeout(() => {
      const W = typeof window !== "undefined" ? window.innerWidth : 390;
      try { require("../../lib/film").filmTap(W * 0.5, 650); } catch {}
      // Directly submit with text (bypass stale closure)
      const text = "It was communal! We share chargers!";
      c.defense = text;
      if (c.votes.length === 0) {
        const jurors = FRIENDS.filter((f: any) => f.id !== c.defendantId).sort(() => Math.random() - 0.5).slice(0, 5);
        const guiltyBias = Math.random() < 0.6;
        c.votes = jurors.map((f: any, i: number) => {
          const vote = guiltyBias ? (Math.random() < 0.62 ? "guilty" : "not_guilty") : Math.random() < 0.5 ? "guilty" : "not_guilty";
          const comments = (VOTE_COMMENTS as any)[f.id]?.[vote] ?? ["Guilty"];
          return { friendId: f.id, vote, comment: comments[Math.floor(Math.random() * comments.length)], delay: 500 };
        });
        const guilty = c.votes.filter((v: any) => v.vote === "guilty").length;
        c.verdict = guilty >= 3 ? "guilty" : guilty <= 1 ? "not_guilty" : "hung";
        if (c.verdict === "guilty") {
          const s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
          c.sentence = { ...s, served: false, progress: 0 };
        } else if (c.verdict === "hung") {
          c.verdict = "guilty";
          const s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
          c.sentence = { ...s, served: false, progress: 0 };
        }
      } else {
        const guilty = c.votes.filter((v: any) => v.vote === "guilty").length;
        c.verdict = guilty >= Math.ceil(c.votes.length * 0.6) ? "guilty" : "not_guilty";
        if (c.verdict === "guilty" && !c.sentence) {
          const s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
          c.sentence = { ...s, served: false, progress: 0 };
        }
        if (c.verdict === "hung") c.verdict = "guilty";
      }
      if (!c.sentence && c.verdict === "guilty") {
        const s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
        c.sentence = { ...s, served: false, progress: 0 };
      }
      c.status = "verdict";
      setCases([...cases]);
      setStage("jury");
      haptic("medium");
    }, 1400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [isFilm, stage]);

  // jury -> verdict auto nav in film
  useEffect(() => {
    if (!isFilm || stage !== "ready") return;
    const t = setTimeout(() => {
      const W = typeof window !== "undefined" ? window.innerWidth : 390;
      try { require("../../lib/film").filmTap(W * 0.5, 780); } catch {}
      router.push(`/verdict/${c.id}?film=1` as any);
    }, 1000);
    return () => clearTimeout(t);
  }, [stage, isFilm]);

  // Jury reveal animation
  useEffect(() => {
    if (stage !== "jury") return;
    playDrumroll();
    let i = 0;
    const tick = () => {
      if (i >= c.votes.length) {
        setTimeout(() => setStage("ready"), 800);
        return;
      }
      setRevealedVotes(i + 1);
      haptic("light");
      i++;
      setTimeout(tick, c.votes[i]?.delay ?? 700);
    };
    const t = setTimeout(tick, 600);
    return () => clearTimeout(t);
  }, [stage]);

  const submitDefense = () => {
    if (!defense.trim()) return;
    c.defense = defense.trim();
    // Generate votes if not exist
    if (c.votes.length === 0) {
      const jurors = FRIENDS.filter((f: any) => f.id !== c.defendantId).sort(() => Math.random() - 0.5).slice(0, 5);
      const guiltyBias = Math.random() < 0.6;
      c.votes = jurors.map((f: any, i: number) => {
        const vote = guiltyBias ? (Math.random() < 0.62 ? "guilty" : "not_guilty") : Math.random() < 0.5 ? "guilty" : "not_guilty";
        const comments = (VOTE_COMMENTS as any)[f.id]?.[vote] ?? ["Guilty"];
        return { friendId: f.id, vote, comment: comments[Math.floor(Math.random() * comments.length)], delay: (i + 1) * 700 };
      });
      const guilty = c.votes.filter((v) => v.vote === "guilty").length;
      c.verdict = guilty >= 3 ? "guilty" : guilty <= 1 ? "not_guilty" : "hung";
      if (c.verdict === "guilty") {
        const s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
        c.sentence = { ...s, served: false, progress: 0 };
      }
    } else {
      const guilty = c.votes.filter((v) => v.vote === "guilty").length;
      c.verdict = guilty >= Math.ceil(c.votes.length * 0.6) ? "guilty" : guilty <= Math.floor(c.votes.length * 0.4) ? "not_guilty" : "hung";
      if (c.verdict === "guilty" && !c.sentence) {
        const s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)];
        c.sentence = { ...s, served: false, progress: 0 };
      }
    }
    c.status = "verdict";
    setCases([...cases]);
    setSubmitted(true);
    setStage("jury");
    haptic("medium");
  };

  const isYouDefendant = c.defendantId === "you";
  const needsDefense = isYouDefendant && !c.defense && stage === "defense";

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}><Text style={{ color: T.textDim, fontWeight: "700" }}>‹ Back</Text></Pressable>
        <Text style={styles.headerTitle}>COURTROOM</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Case header */}
        <View style={styles.caseHeader}>
          <View style={[styles.tag, { backgroundColor: label.color + "22", borderColor: label.color + "55" }]}>
            <Text style={{ fontSize: 11 }}>{label.emoji}</Text>
            <Text style={[styles.tagText, { color: label.color }]}>{c.crimeTag.toUpperCase()}</Text>
          </View>
          <Text style={styles.title}>{c.title}</Text>
          <Text style={styles.desc}>"{c.description}"</Text>
          <View style={styles.vsRow}>
            <View style={styles.person}>
              {plaintiff && <Avatar emoji={plaintiff.emoji} color={plaintiff.color} bg={plaintiff.bg} size={32} />}
              <View><Text style={styles.personName}>{plaintiff?.name ?? c.plaintiffId}</Text><Text style={styles.personRole}>Plaintiff</Text></View>
            </View>
            <Text style={styles.vs}>VS</Text>
            <View style={styles.person}>
              {defendant && <Avatar emoji={defendant.emoji} color={defendant.color} bg={defendant.bg} size={32} />}
              <View><Text style={[styles.personName, isYouDefendant && { color: T.gold }]}>{defendant?.name ?? c.defendantId}</Text><Text style={styles.personRole}>Defendant</Text></View>
            </View>
          </View>
        </View>

        {/* Evidence */}
        <View style={styles.evidenceBox}>
          <Text style={styles.evidenceLabel}>EXHIBIT A</Text>
          {c.evidence.type === "photo" && c.evidence.content.startsWith("http") ? (
            <Image source={{ uri: c.evidence.content }} style={{ width: "100%", height: 160, borderRadius: 10, marginTop: 8 }} />
          ) : c.evidence.type === "doodle" ? (
            <View style={{ height: 120, backgroundColor: T.bg, borderRadius: 10, marginTop: 8, overflow: "hidden" }}>
              <Svg width="100%" height="100%">
                {c.evidence.content.split("|").map((d, i) => d ? <Path key={i} d={d} stroke={T.gold} strokeWidth={2.5} fill="none" strokeLinecap="round" /> : null)}
              </Svg>
            </View>
          ) : (
            <Text style={styles.evidenceText}>"{c.evidence.content}"</Text>
          )}
        </View>

        {/* Defense input or display */}
        {needsDefense ? (
          <View style={styles.defenseBox}>
            <Text style={styles.defenseTitle}>Your defense, counselor 🗣️</Text>
            <Text style={styles.defenseSub}>The jury is listening. Make it good.</Text>
            <TextInput value={defense} onChangeText={setDefense} placeholder="I plead... (e.g. It was a communal fry situation!)" placeholderTextColor={T.textFaint} style={[styles.input, { height: 80, textAlignVertical: "top", paddingTop: 12 }]} multiline maxLength={100} />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              {["It was communal!", "I was peer pressured", "I plead hangry"].map((s) => (
                <Pressable key={s} onPress={() => setDefense(s)} style={styles.quickBtn}><Text style={styles.quickText}>{s}</Text></Pressable>
              ))}
            </View>
            <Pressable onPress={submitDefense} disabled={defense.trim().length < 3} style={[styles.submitBtn, defense.trim().length < 3 && { opacity: 0.4 }]}>
              <Text style={styles.submitText}>SUBMIT DEFENSE →</Text>
            </Pressable>
          </View>
        ) : c.defense ? (
          <View style={styles.defenseDisplay}>
            <Text style={styles.defenseLabel}>THE DEFENSE</Text>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start", marginTop: 6 }}>
              {defendant && <Avatar emoji={defendant.emoji} color={defendant.color} bg={defendant.bg} size={32} />}
              <View style={styles.speechBubble}>
                <Text style={styles.speechText}>"{c.defense}"</Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Jury */}
        {(stage === "jury" || stage === "ready" || !needsDefense) && c.votes.length > 0 && (
          <View style={styles.juryBox}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.juryTitle}>JURY DELIBERATION</Text>
              <View style={styles.juryCount}><Text style={styles.juryCountText}>{revealedVotes || c.votes.length}/{c.votes.length} VOTES</Text></View>
            </View>
            <View style={{ gap: 10, marginTop: 10 }}>
              {c.votes.slice(0, stage === "jury" ? revealedVotes : c.votes.length).map((v, i) => {
                const f = getFriend(v.friendId);
                const guilty = v.vote === "guilty";
                return (
                  <View key={i} style={[styles.voteRow, guilty ? styles.voteGuilty : styles.voteNotGuilty]}>
                    <Avatar emoji={f?.emoji ?? "😐"} color={f?.color ?? T.textDim} bg={f?.bg ?? T.bg3} size={30} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={styles.voteName}>{f?.name}</Text>
                        <View style={[styles.votePill, { backgroundColor: guilty ? T.red : T.green }]}><Text style={styles.votePillText}>{guilty ? "GUILTY" : "NOT GUILTY"}</Text></View>
                      </View>
                      <Text style={styles.voteComment}>"{v.comment}"</Text>
                    </View>
                  </View>
                );
              })}
              {stage === "jury" && revealedVotes < c.votes.length && (
                <View style={styles.deliberating}>
                  <Text style={styles.deliberatingText}>Jury is deliberating</Text>
                  <Text style={styles.dots}>●●●</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {stage === "ready" && (
          <Pressable
            onPress={() => { playTap(); haptic("heavy"); router.push(`/verdict/${c.id}` as any); }}
            style={({ pressed }) => [styles.verdictBtn, pressed && { transform: [{ scale: 0.98 }] }]}
          >
            <Text style={styles.verdictBtnText}>⚖️ HEAR THE VERDICT</Text>
            <Text style={styles.verdictBtnSub}>The judge is ready</Text>
          </Pressable>
        )}

        {!needsDefense && stage === "defense" && c.votes.length > 0 && (
          <Pressable onPress={() => setStage("jury")} style={styles.verdictBtn}>
            <Text style={styles.verdictBtnText}>WATCH DELIBERATION →</Text>
          </Pressable>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1, borderColor: T.border },
  backBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: T.bg3 },
  headerTitle: { color: T.cream, fontWeight: "900", fontSize: 11, letterSpacing: 1.5 },
  scroll: { padding: 16 },
  caseHeader: { backgroundColor: T.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: T.border },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, alignSelf: "flex-start" },
  tagText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  title: { color: T.cream, fontWeight: "900", fontSize: 18, marginTop: 10 },
  desc: { color: T.textDim, fontSize: 13, fontStyle: "italic", marginTop: 6, lineHeight: 18 },
  vsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, backgroundColor: T.bg2, borderRadius: 12, padding: 10 },
  person: { flexDirection: "row", alignItems: "center", gap: 8 },
  personName: { color: T.cream, fontWeight: "700", fontSize: 12 },
  personRole: { color: T.textFaint, fontSize: 9, letterSpacing: 0.8 },
  vs: { color: T.gold, fontWeight: "900", fontSize: 11 },
  evidenceBox: { backgroundColor: T.card, borderRadius: 14, padding: 12, marginTop: 12, borderWidth: 1, borderColor: T.border },
  evidenceLabel: { color: T.gold, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  evidenceText: { color: T.cream, fontSize: 15, fontStyle: "italic", fontWeight: "600", marginTop: 6, lineHeight: 20 },
  defenseBox: { backgroundColor: T.card, borderRadius: 14, padding: 14, marginTop: 12, borderWidth: 1, borderColor: T.gold + "44" },
  defenseTitle: { color: T.cream, fontWeight: "800", fontSize: 15 },
  defenseSub: { color: T.textDim, fontSize: 11, marginTop: 2, marginBottom: 10 },
  input: { backgroundColor: T.bg2, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: T.cream, fontSize: 13, borderWidth: 1, borderColor: T.border },
  quickBtn: { backgroundColor: T.bg3, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: T.border },
  quickText: { color: T.textDim, fontSize: 10, fontWeight: "600" },
  submitBtn: { backgroundColor: T.gold, paddingVertical: 12, borderRadius: 999, alignItems: "center", marginTop: 12 },
  submitText: { color: "#1A1A2E", fontWeight: "900", fontSize: 13, letterSpacing: 0.5 },
  defenseDisplay: { backgroundColor: T.card, borderRadius: 14, padding: 12, marginTop: 12, borderWidth: 1, borderColor: T.border },
  defenseLabel: { color: T.textFaint, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  speechBubble: { flex: 1, backgroundColor: T.bg2, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: T.border },
  speechText: { color: T.cream, fontSize: 13, fontStyle: "italic" },
  juryBox: { backgroundColor: T.card, borderRadius: 14, padding: 12, marginTop: 12, borderWidth: 1, borderColor: T.border },
  juryTitle: { color: T.cream, fontWeight: "900", fontSize: 11, letterSpacing: 1 },
  juryCount: { backgroundColor: T.bg3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  juryCountText: { color: T.textDim, fontSize: 10, fontWeight: "700" },
  voteRow: { flexDirection: "row", gap: 10, padding: 10, borderRadius: 12, alignItems: "flex-start" },
  voteGuilty: { backgroundColor: T.redBg, borderWidth: 1, borderColor: T.red + "33" },
  voteNotGuilty: { backgroundColor: T.greenBg, borderWidth: 1, borderColor: T.green + "33" },
  voteName: { color: T.cream, fontWeight: "700", fontSize: 12 },
  votePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  votePillText: { color: "#fff", fontSize: 8, fontWeight: "800", letterSpacing: 0.6 },
  voteComment: { color: T.textDim, fontSize: 11, marginTop: 3, fontStyle: "italic" },
  deliberating: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center", paddingVertical: 8 },
  deliberatingText: { color: T.textFaint, fontSize: 11, fontStyle: "italic" },
  dots: { color: T.gold, fontSize: 10, letterSpacing: 4 },
  verdictBtn: { backgroundColor: T.gold, borderRadius: 16, paddingVertical: 16, alignItems: "center", marginTop: 16 },
  verdictBtnText: { color: "#1A1A2E", fontWeight: "900", fontSize: 15, letterSpacing: 0.5 },
  verdictBtnSub: { color: "#1A1A2E", opacity: 0.6, fontSize: 11, marginTop: 2 },
});
