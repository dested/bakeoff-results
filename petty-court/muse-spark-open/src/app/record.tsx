import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { T } from "../lib/theme";
import { FRIENDS, getFriend } from "../lib/friends";
import { getCases } from "../store";
import { Avatar } from "../components/Icons";
import { CRIME_LABELS } from "../lib/types";

export default function RecordScreen() {
  const router = useRouter();
  const cases = getCases();
  const myCases = cases.filter(c => c.defendantId === "you" || c.plaintiffId === "you");
  const guilty = cases.filter(c => c.verdict === "guilty" && c.defendantId === "you").length;
  const freed = cases.filter(c => c.verdict === "not_guilty" && c.defendantId === "you").length;
  const filed = cases.filter(c => c.plaintiffId === "you").length;
  const total = cases.length;

  const title = guilty >= 3 ? "Certified Menace" : guilty >= 1 ? "Repeat Offender" : freed >= 2 ? "Teflon Friend" : "Innocent Bystander";
  const reputation = guilty >= 2 ? "The jury knows your name. Not in a good way." : freed >= 2 ? "You talk your way out of everything. Respect." : "A mysterious figure in the courtroom.";

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}><Text style={{ color: T.textDim, fontWeight: "700" }}>‹ Back</Text></Pressable>
        <Text style={styles.headerTitle}>YOUR RECORD</Text>
        <View style={{ width: 60 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Rap sheet */}
        <View style={styles.rapSheet}>
          <View style={styles.rapTop}>
            <Text style={styles.rapLabel}>PETTY COURT • RAP SHEET</Text>
            <Text style={styles.mugEmoji}>🫵</Text>
          </View>
          <Text style={styles.rapName}>YOU</Text>
          <Text style={styles.classification}>CLASSIFICATION: {title.toUpperCase()}</Text>
          <Text style={styles.repText}>"{reputation}"</Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}><Text style={styles.statNum}>{total}</Text><Text style={styles.statLabel}>CASES</Text></View>
            <View style={styles.stat}><Text style={[styles.statNum, { color: T.red }]}>{guilty}</Text><Text style={styles.statLabel}>GUILTY</Text></View>
            <View style={styles.stat}><Text style={[styles.statNum, { color: T.green }]}>{freed}</Text><Text style={styles.statLabel}>FREED</Text></View>
            <View style={styles.stat}><Text style={styles.statNum}>{filed}</Text><Text style={styles.statLabel}>FILED</Text></View>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${total ? (guilty / total) * 100 : 0}%`, backgroundColor: T.red }]} />
            <View style={[styles.barFill, { width: `${total ? (freed / total) * 100 : 0}%`, backgroundColor: T.green }]} />
          </View>
          <Text style={styles.barLabel}>Guilt rate: {total ? Math.round((guilty / total) * 100) : 0}% — {guilty > freed ? "The court is watching." : "Living clean... for now."}</Text>
        </View>

        {/* Grudges */}
        <Text style={styles.sectionTitle}>ACTIVE GRUDGES</Text>
        {cases.filter(c => c.status !== "closed" && c.sentence && !c.sentence.served).map((c) => (
          <View key={c.id} style={styles.grudgeCard}>
            <Text style={styles.grudgeEmoji}>{c.sentence?.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.grudgeTitle}>{c.title}</Text>
              <Text style={styles.grudgeSentence}>{c.sentence?.text}</Text>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${c.sentence?.progress ?? 0}%` }]} /></View>
            </View>
          </View>
        ))}
        {cases.filter(c => c.status !== "closed" && c.sentence && !c.sentence.served).length === 0 && (
          <View style={styles.emptyGrudge}><Text style={styles.emptyText}>No active sentences. You're... free? Suspicious.</Text></View>
        )}

        {/* All cases */}
        <Text style={styles.sectionTitle}>CASE HISTORY</Text>
        {cases.map((c) => {
          const p = getFriend(c.plaintiffId);
          const d = getFriend(c.defendantId);
          const lbl = CRIME_LABELS[c.crimeTag];
          return (
            <Pressable key={c.id} onPress={() => router.push(`/verdict/${c.id}` as any)} style={styles.historyCard}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ fontSize: 11 }}>{lbl.emoji}</Text>
                <Text style={styles.historyTag}>{c.crimeTag.toUpperCase()}</Text>
                <View style={[styles.verdictPill, { backgroundColor: c.verdict === "guilty" ? T.red : c.verdict === "not_guilty" ? T.green : T.textFaint }]}>
                  <Text style={styles.verdictPillText}>{c.verdict === "guilty" ? "GUILTY" : c.verdict === "not_guilty" ? "FREE" : "PENDING"}</Text>
                </View>
              </View>
              <Text style={styles.historyTitle}>{c.title}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
                <Text style={styles.historyVs}>{p?.name ?? c.plaintiffId} → {d?.name ?? c.defendantId}</Text>
              </View>
            </Pressable>
          );
        })}

        {/* Friends standings */}
        <Text style={styles.sectionTitle}>FRIEND STANDINGS</Text>
        {FRIENDS.map((f) => {
          const asDef = cases.filter(c => c.defendantId === f.id);
          const guiltyCount = asDef.filter(c => c.verdict === "guilty").length;
          return (
            <View key={f.id} style={styles.standingRow}>
              <Avatar emoji={f.emoji} color={f.color} bg={f.bg} size={32} />
              <View style={{ flex: 1 }}>
                <Text style={styles.standingName}>{f.name}</Text>
                <Text style={styles.standingMeta}>{asDef.length} cases • {guiltyCount} guilty • {f.grudges[0].slice(0, 38)}</Text>
              </View>
              <View style={[styles.standingBadge, { backgroundColor: guiltyCount >= 2 ? T.redBg : T.greenBg, borderColor: guiltyCount >= 2 ? T.red + "33" : T.green + "33" }]}>
                <Text style={[styles.standingBadgeText, { color: guiltyCount >= 2 ? T.red : T.green }]}>{guiltyCount >= 2 ? "WANTED" : "CLEAN"}</Text>
              </View>
            </View>
          );
        })}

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
  rapSheet: { backgroundColor: "#FFF8E7", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#E8DDC0" },
  rapTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rapLabel: { color: "#8B7355", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  mugEmoji: { fontSize: 28 },
  rapName: { color: "#1A1A2E", fontWeight: "900", fontSize: 28, letterSpacing: 1, marginTop: 8 },
  classification: { color: "#8B7355", fontSize: 11, fontWeight: "800", letterSpacing: 0.8, marginTop: 2 },
  repText: { color: "#555", fontSize: 12, fontStyle: "italic", marginTop: 8, lineHeight: 16 },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 14 },
  stat: { flex: 1, backgroundColor: "#1A1A2E", borderRadius: 10, padding: 10, alignItems: "center" },
  statNum: { color: "#FFF8E7", fontWeight: "900", fontSize: 18 },
  statLabel: { color: "#9A95B0", fontSize: 8, letterSpacing: 1, fontWeight: "700" },
  barTrack: { flexDirection: "row", height: 6, backgroundColor: "#E8DDC0", borderRadius: 999, marginTop: 12, overflow: "hidden" },
  barFill: { height: "100%" },
  barLabel: { color: "#8B7355", fontSize: 10, marginTop: 6, textAlign: "center" },
  sectionTitle: { color: T.cream, fontWeight: "900", fontSize: 11, letterSpacing: 1.2, marginTop: 18, marginBottom: 10 },
  grudgeCard: { flexDirection: "row", gap: 10, backgroundColor: T.card, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: T.border, marginBottom: 8, alignItems: "center" },
  grudgeEmoji: { fontSize: 20 },
  grudgeTitle: { color: T.cream, fontWeight: "700", fontSize: 12 },
  grudgeSentence: { color: T.textDim, fontSize: 11, marginTop: 2 },
  progressTrack: { height: 4, backgroundColor: T.bg2, borderRadius: 999, marginTop: 6, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: T.gold, borderRadius: 999 },
  emptyGrudge: { backgroundColor: T.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: T.border, alignItems: "center" },
  emptyText: { color: T.textFaint, fontSize: 11, fontStyle: "italic" },
  historyCard: { backgroundColor: T.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: T.border },
  historyTag: { color: T.textFaint, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  verdictPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  verdictPillText: { color: "#fff", fontSize: 8, fontWeight: "800" },
  historyTitle: { color: T.cream, fontWeight: "700", fontSize: 13, marginTop: 6 },
  historyVs: { color: T.textDim, fontSize: 11 },
  standingRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: T.card, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: T.border },
  standingName: { color: T.cream, fontWeight: "700", fontSize: 12 },
  standingMeta: { color: T.textDim, fontSize: 10, marginTop: 2 },
  standingBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  standingBadgeText: { fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
});
