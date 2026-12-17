import React, { useEffect, useState, useRef, useCallback } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, Dimensions, Animated, Platform } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { T } from "../lib/theme";
import { FRIENDS, getFriend } from "../lib/friends";
import { Case, CRIME_LABELS } from "../lib/types";
import { getCases, addCase, seedFriendsCases } from "../store";
import { Avatar, GavelIcon } from "../components/Icons";
import { ensureAudio, playTap } from "../lib/sound";
import { haptic } from "../lib/haptics";

const { width } = Dimensions.get("window");

function TopBar({ onRecord }: { onRecord: () => void }) {
  return (
    <View style={styles.topBar}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={styles.logoBox}>
          <Text style={styles.logoIcon}>⚖️</Text>
        </View>
        <View>
          <Text style={styles.logoText}>PETTY COURT</Text>
          <Text style={styles.logoSub}>Small crimes. Big justice.</Text>
        </View>
      </View>
      <Pressable onPress={onRecord} style={styles.recordBtn}>
        <Text style={{ fontSize: 14 }}>📜</Text>
        <Text style={{ color: T.gold, fontWeight: "800", fontSize: 12 }}>RECORD</Text>
      </Pressable>
    </View>
  );
}

function CaseCard({ c, onPress }: { c: Case; onPress: () => void }) {
  const plaintiff = getFriend(c.plaintiffId);
  const defendant = getFriend(c.defendantId);
  const label = CRIME_LABELS[c.crimeTag];
  const isLive = c.status === "deliberation";
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}>
      <View style={styles.cardTop}>
        <View style={[styles.tag, { backgroundColor: label.color + "22", borderColor: label.color + "55" }]}>
          <Text style={{ fontSize: 11 }}>{label.emoji}</Text>
          <Text style={[styles.tagText, { color: label.color }]}>{c.crimeTag.toUpperCase()}</Text>
        </View>
        <View style={[styles.statusDot, { backgroundColor: isLive ? T.green : c.verdict === "guilty" ? T.red : c.verdict === "not_guilty" ? T.green : T.textFaint }]}>
          <Text style={styles.statusText}>{isLive ? "● LIVE" : c.verdict === "guilty" ? "GUILTY" : c.verdict === "not_guilty" ? "ACQUITTED" : "CLOSED"}</Text>
        </View>
      </View>
      <Text style={styles.cardTitle}>{c.title}</Text>
      <Text style={styles.cardDesc} numberOfLines={2}>{c.description}</Text>
      <View style={styles.vsRow}>
        <View style={styles.vsLeft}>
          {plaintiff && <Avatar emoji={plaintiff.emoji} color={plaintiff.color} bg={plaintiff.bg} size={28} />}
          <Text style={styles.vsName}>{plaintiff?.name ?? c.plaintiffId}</Text>
          <Text style={styles.vsVs}>vs.</Text>
          {defendant && <Avatar emoji={defendant.emoji} color={defendant.color} bg={defendant.bg} size={28} />}
          <Text style={[styles.vsName, c.defendantId === "you" && { color: T.gold }]}>{defendant?.name ?? c.defendantId}</Text>
        </View>
        {isLive && <View style={styles.livePill}><Text style={styles.liveText}>JURY VOTING</Text></View>}
      </View>
      {c.sentence && c.verdict === "guilty" && (
        <View style={styles.sentenceRow}>
          <Text style={{ fontSize: 12 }}>{c.sentence.emoji}</Text>
          <Text style={styles.sentenceText} numberOfLines={1}>{c.sentence.text}</Text>
        </View>
      )}
    </Pressable>
  );
}

let filmTimer: any = null;

export default function Home() {
  const router = useRouter();
  const params = useLocalSearchParams<{ film?: string }>();
  const isFilm = params.film === "1";
  const [cases, setCasesState] = useState<Case[]>(() => getCases());
  const [tick, setTick] = useState(0);
  const filmStep = useRef(0);
  const scrollRef = useRef<any>(null);

  // Keep global in sync
  const refresh = useCallback(() => setCasesState([...getCases()]), []);

  // Periodic friend filing simulation
  useEffect(() => {
    const id = setInterval(() => {
      // 20% chance to file new case against you every 12s
      if (Math.random() < 0.2) {
        addCase(seedFriendsCases());
        setCasesState([...getCases()]);
      }
      setTick((t) => t + 1);
    }, 12000);
    return () => clearInterval(id);
  }, []);

  // Film autopilot
  useEffect(() => {
    if (!isFilm) return;
    ensureAudio();
    const { filmTap } = require("../lib/film");
    // Show taps on FAB after 1.5s
    const t1 = setTimeout(() => {
      try { filmTap(width * 0.82, 820); } catch {}
      haptic("medium");
      router.push("/file?film=1" as any);
    }, 1500);
    return () => clearTimeout(t1);
  }, [isFilm]);

  // Poll for updates when returning
  useEffect(() => {
    const i = setInterval(refresh, 800);
    return () => clearInterval(i);
  }, [refresh]);

  return (
    <View style={styles.root}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <TopBar onRecord={() => { playTap(); haptic("light"); router.push("/record"); }} />

        {/* Stats bar */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{cases.filter(c => c.status === "closed").length}</Text>
            <Text style={styles.statLabel}>CASES HEARD</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: T.red }]}>{cases.filter(c => c.verdict === "guilty").length}</Text>
            <Text style={styles.statLabel}>GUILTY</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: T.green }]}>{cases.filter(c => c.verdict === "not_guilty").length}</Text>
            <Text style={styles.statLabel}>FREED</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{FRIENDS.length + 1}</Text>
            <Text style={styles.statLabel}>IN CHAMBERS</Text>
          </View>
        </View>

        {/* CTA */}
        <Pressable
          onPress={() => { playTap(); haptic("medium"); router.push("/file"); }}
          style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.98 }] }]}
        >
          <View style={styles.ctaLeft}>
            <Text style={styles.ctaTitle}>FILE A CASE →</Text>
            <Text style={styles.ctaSub}>30 seconds to justice. No lawyers.</Text>
          </View>
          <View style={styles.ctaIcon}><Text style={{ fontSize: 28 }}>🔨</Text></View>
        </Pressable>

        {/* Kind rule */}
        <View style={styles.kindBanner}>
          <Text style={styles.kindIcon}>💛</Text>
          <Text style={styles.kindText}>Petty Court is for laughs between friends. No slurs, no hate, no real harm — the judge throws that out.</Text>
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>THE DOCKET</Text>
          <Text style={styles.sectionSub}>{cases.length} cases • live jury</Text>
        </View>

        {cases.map((c) => (
          <CaseCard
            key={c.id}
            c={c}
            onPress={() => {
              playTap(); haptic("light");
              if (c.status === "deliberation") router.push(`/case/${c.id}` as any);
              else if (c.verdict) router.push(`/verdict/${c.id}` as any);
              else router.push(`/case/${c.id}` as any);
            }}
          />
        ))}

        <View style={styles.friendsRow}>
          <Text style={styles.sectionTitle}>YOUR JURY</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
            {FRIENDS.map((f) => (
              <View key={f.id} style={styles.friendChip}>
                <Avatar emoji={f.emoji} color={f.color} bg={f.bg} size={44} />
                <Text style={styles.friendName}>{f.name}</Text>
                <Text style={styles.friendBias} numberOfLines={2}>{f.bias}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Floating file button */}
      <Pressable
        onPress={() => { playTap(); haptic("heavy"); router.push("/file"); }}
        style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.92 }] }]}
      >
        <Text style={styles.fabText}>＋ FILE</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  scroll: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 80 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: Platform.OS === "web" ? 12 : 8, paddingBottom: 14 },
  logoBox: { width: 38, height: 38, borderRadius: 10, backgroundColor: T.gold, alignItems: "center", justifyContent: "center" },
  logoIcon: { fontSize: 20 },
  logoText: { color: T.cream, fontWeight: "900", fontSize: 18, letterSpacing: 1.2, lineHeight: 18 },
  logoSub: { color: T.textDim, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase" },
  recordBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: T.bg3, borderWidth: 1, borderColor: T.border },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  statBox: { flex: 1, backgroundColor: T.card, borderRadius: 12, padding: 10, alignItems: "center", borderWidth: 1, borderColor: T.border },
  statNum: { color: T.cream, fontWeight: "900", fontSize: 18 },
  statLabel: { color: T.textFaint, fontSize: 8, letterSpacing: 1, fontWeight: "700" },
  cta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: T.gold, borderRadius: 16, padding: 16, marginBottom: 12 },
  ctaLeft: { flex: 1 },
  ctaTitle: { color: "#1A1A2E", fontWeight: "900", fontSize: 18, letterSpacing: 0.5 },
  ctaSub: { color: "#1A1A2E", opacity: 0.7, fontSize: 12, marginTop: 2 },
  ctaIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.1)", alignItems: "center", justifyContent: "center" },
  kindBanner: { flexDirection: "row", gap: 8, backgroundColor: T.goldBg, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: T.borderGold, marginBottom: 16, alignItems: "center" },
  kindIcon: { fontSize: 14 },
  kindText: { color: T.creamDim, fontSize: 11, flex: 1, lineHeight: 14 },
  sectionHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 },
  sectionTitle: { color: T.cream, fontWeight: "900", fontSize: 12, letterSpacing: 1.5 },
  sectionSub: { color: T.textFaint, fontSize: 11 },
  card: { backgroundColor: T.card, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  tagText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  statusDot: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  cardTitle: { color: T.cream, fontWeight: "800", fontSize: 15, marginBottom: 4 },
  cardDesc: { color: T.textDim, fontSize: 12, lineHeight: 16, marginBottom: 10 },
  vsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  vsLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  vsName: { color: T.cream, fontWeight: "700", fontSize: 12 },
  vsVs: { color: T.textFaint, fontSize: 11, fontStyle: "italic" },
  livePill: { backgroundColor: T.greenBg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: T.green + "44" },
  liveText: { color: T.green, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  sentenceRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, backgroundColor: T.bg2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  sentenceText: { color: T.textDim, fontSize: 11, flex: 1 },
  friendsRow: { marginTop: 18 },
  friendChip: { width: 88, backgroundColor: T.card, borderRadius: 14, padding: 10, alignItems: "center", borderWidth: 1, borderColor: T.border },
  friendName: { color: T.cream, fontWeight: "800", fontSize: 11, marginTop: 6 },
  friendBias: { color: T.textFaint, fontSize: 8, textAlign: "center", marginTop: 2, lineHeight: 10 },
  fab: { position: "absolute", bottom: 20, right: 16, backgroundColor: T.gold, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 999, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  fabText: { color: "#1A1A2E", fontWeight: "900", fontSize: 14, letterSpacing: 1 },
});
