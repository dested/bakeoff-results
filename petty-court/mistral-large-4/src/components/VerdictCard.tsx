import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Avatar } from "./Avatar";
import { Stamp } from "./UI";
import { C, F } from "@/theme";
import type { Case } from "@/store";
import { friendById, displayName, YOU_ID } from "@/data/friends";

const AV = (id: string, size: number, mood: any) =>
  id === YOU_ID ? (
    <View style={[styles.youAvatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ fontFamily: F.display, fontSize: size * 0.42, color: C.card }}>YOU</Text>
    </View>
  ) : (
    <Avatar friend={friendById(id)!} size={size} mood={mood} />
  );

// The picture worth posting in the group chat.
export const VerdictCard = React.forwardRef<any, { c: Case }>(({ c }, ref) => {
  const guilty = c.verdict === "guilty";
  const g = c.jury.filter((v) => v.vote === "guilty").length;
  const n = c.jury.length || 5;
  return (
    <View ref={ref} style={styles.card} collapsable={false}>
      <View style={styles.head}>
        <Text style={styles.brand}>PETTY COURT</Text>
        <Text style={styles.caseNo}>CASE #{c.id.slice(1, 7).toUpperCase()}</Text>
      </View>
      <View style={styles.parties}>
        <View style={styles.party}>
          {AV(c.plaintiff, 56, "happy")}
          <Text style={styles.partyName}>{displayName(c.plaintiff)}</Text>
          <Text style={styles.partyRole}>plaintiff</Text>
        </View>
        <Text style={styles.vs}>VS</Text>
        <View style={styles.party}>
          {AV(c.defendant, 56, guilty ? "sad" : "smug")}
          <Text style={styles.partyName}>{displayName(c.defendant)}</Text>
          <Text style={styles.partyRole}>defendant</Text>
        </View>
      </View>
      <Text style={styles.charge}>“{c.charge}”</Text>
      <Text style={styles.details} numberOfLines={3}>
        {c.details || (c.evidence.kind === "photo" ? "Photo evidence. Devastating." : c.evidence.kind === "drawing" ? "A drawing. Also devastating." : c.evidence.text)}
      </Text>
      <View style={styles.juryRow}>
        <Text style={styles.juryLabel}>JURY</Text>
        <View style={styles.pips}>
          {Array.from({ length: n }).map((_, i) => (
            <View key={i} style={[styles.pip, { backgroundColor: i < g ? C.red : C.green }]} />
          ))}
        </View>
        <Text style={styles.juryScore}>
          {g}–{n - g}
        </Text>
      </View>
      <View style={styles.stampRow}>
        <Stamp text={guilty ? "GUILTY" : "NOT GUILTY"} color={guilty ? C.red : C.green} size={40} rotate={-7} />
      </View>
      {guilty && c.sentence ? (
        <View style={styles.sentenceBox}>
          <Text style={styles.sentenceLabel}>SENTENCE</Text>
          <Text style={styles.sentenceText}>{c.sentence}</Text>
          {c.fine ? <Text style={styles.fine}>FINE: 🍟 {c.fine} fries</Text> : null}
        </View>
      ) : (
        <View style={styles.sentenceBox}>
          <Text style={styles.sentenceLabel}>OUTCOME</Text>
          <Text style={styles.sentenceText}>Acquitted. The group chat celebrates. Briefly.</Text>
        </View>
      )}
      <View style={styles.foot}>
        <Text style={styles.footText}>
          tried & sentenced by friends · {new Date(c.createdAt).toLocaleDateString()} · petty court
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 340,
    backgroundColor: C.card,
    borderRadius: 24,
    padding: 20,
    borderWidth: 3,
    borderColor: C.ink,
  },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { fontFamily: F.display, fontSize: 22, color: C.ink, letterSpacing: 1 },
  caseNo: { fontFamily: F.body, fontWeight: "700", fontSize: 11, color: C.inkSoft, letterSpacing: 1 },
  parties: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16 },
  party: { alignItems: "center", flex: 1 },
  youAvatar: { backgroundColor: C.purple, alignItems: "center", justifyContent: "center" },
  partyName: { fontFamily: F.display, fontSize: 16, color: C.ink, marginTop: 6 },
  partyRole: { fontFamily: F.body, fontSize: 10, fontWeight: "700", color: C.inkSoft, letterSpacing: 1 },
  vs: { fontFamily: F.display, fontSize: 20, color: C.red },
  charge: { fontFamily: F.display, fontSize: 24, color: C.ink, marginTop: 14, lineHeight: 28 },
  details: { fontFamily: F.body, fontSize: 13, fontWeight: "500", color: C.inkSoft, marginTop: 6 },
  juryRow: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 8 },
  juryLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 11, letterSpacing: 2, color: C.inkSoft },
  pips: { flexDirection: "row", gap: 4 },
  pip: { width: 14, height: 14, borderRadius: 7 },
  juryScore: { fontFamily: F.display, fontSize: 16, color: C.ink },
  stampRow: { alignItems: "center", marginVertical: 12 },
  sentenceBox: { backgroundColor: C.ink, borderRadius: 14, padding: 12 },
  sentenceLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 10, letterSpacing: 2, color: C.gold },
  sentenceText: { fontFamily: F.body, fontWeight: "500", fontSize: 13.5, color: C.card, marginTop: 4, lineHeight: 18 },
  fine: { fontFamily: F.display, fontSize: 15, color: C.gold, marginTop: 8 },
  foot: { marginTop: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 },
  footText: { fontFamily: F.body, fontSize: 10, fontWeight: "500", color: C.inkSoft, textAlign: "center" },
});
