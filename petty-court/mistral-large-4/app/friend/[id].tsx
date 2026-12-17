import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStore, YOU_ID, type Case } from "@/store";
import { FRIENDS, friendById, displayName } from "@/data/friends";
import { Avatar } from "@/components/Avatar";
import { Card, Body, Title, Pill, Chip, BigButton, Stamp } from "@/components/UI";
import { YouBadge } from "../index";
import { C, F } from "@/theme";
import { fmtTime } from "@/status";

export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { cases, grudges } = useStore();
  const f = id === YOU_ID ? null : friendById(id);
  const name = id === YOU_ID ? "You" : f?.name ?? "???";
  const involved = cases.filter((c) => c.plaintiff === id || c.defendant === id);
  const convictions = involved.filter((c) => c.defendant === id && c.verdict === "guilty");
  const grud = grudges[id] ?? [];
  const mood = grud.length > 0 ? "angry" : convictions.length > 0 ? "smug" : "happy";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Pressable testID="friend-back" onPress={() => router.back()}>
          <Text style={styles.backText}>‹ the record</Text>
        </Pressable>

        <View style={{ alignItems: "center", marginTop: 10 }}>
          {f ? <Avatar friend={f} size={96} mood={mood} /> : <YouBadge size={96} />}
          <Title size={32} color={C.card} style={{ marginTop: 10 }}>
            {name}
          </Title>
          {f && <Body size={14} color="#B9A8D6" style={{ textAlign: "center", marginTop: 6 }}>{f.bio}</Body>}
          {f && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 12 }}>
              {f.traits.map((t) => (
                <Pill key={t} color={C.darkLine} textColor={C.gold}>
                  {t}
                </Pill>
              ))}
            </View>
          )}
        </View>

        {f && (
          <Card pad={16} style={{ marginTop: 18, backgroundColor: C.bg2, borderWidth: 2, borderColor: C.darkLine }}>
            <Text style={styles.sayLabel}>WHAT THE RECORD SAYS</Text>
            <Body size={15} color={C.card}>“{f.blurb}”</Body>
          </Card>
        )}

        <Text style={styles.section}>RAP SHEET · {involved.length} CASE{involved.length === 1 ? "" : "S"}</Text>
        {involved.length === 0 && (
          <Card pad={16}>
            <Body size={14} color={C.inkSoft}>
              A clean record. Suspiciously clean.
            </Body>
          </Card>
        )}
        {involved.map((c) => (
          <Pressable key={c.id} onPress={() => router.push(`/case/${c.id}`)} style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}>
            <Card pad={14} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.caseCharge} numberOfLines={1}>“{c.charge}”</Text>
                  <Text style={styles.caseSub}>
                    {displayName(c.plaintiff)} vs {displayName(c.defendant)} · {fmtTime(c.createdAt)}
                  </Text>
                </View>
                {c.verdict && <Stamp text={c.verdict === "guilty" ? "GUILTY" : "NOT GUILTY"} color={c.verdict === "guilty" ? C.red : C.green} size={15} rotate={-5} />}
                {!c.verdict && <Pill color={C.gold}>{c.status.toUpperCase()}</Pill>}
              </View>
            </Card>
          </Pressable>
        ))}

        <Text style={styles.section}>GRUDGES HELD ({grud.length})</Text>
        {grud.length === 0 ? (
          <Card pad={16}>
            <Body size={14} color={C.inkSoft}>No grudges on file. For now.</Body>
          </Card>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {grud.map((g, i) => (
              <Chip key={i} label={g} color={C.gold} selected={false} />
            ))}
          </View>
        )}

        {f && (
          <View style={{ marginTop: 22 }}>
            <BigButton label={`⚖️ File a case against ${f.name}`} testID="file-against" onPress={() => router.push(`/file?against=${f.id}`)} />
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20 },
  backText: { fontFamily: F.body, fontWeight: "700", fontSize: 15, color: C.gold },
  sayLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 10, letterSpacing: 2.5, color: C.gold, marginBottom: 6 },
  section: { fontFamily: F.body, fontWeight: "700", fontSize: 12, letterSpacing: 2.5, color: C.gold, marginTop: 24, marginBottom: 10 },
  caseCharge: { fontFamily: F.display, fontSize: 17, color: C.ink },
  caseSub: { fontFamily: F.body, fontSize: 12, color: C.inkSoft, marginTop: 2 },
});
