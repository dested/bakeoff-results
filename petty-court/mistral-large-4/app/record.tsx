import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Alert } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStore, YOU_ID } from "@/store";
import { FRIENDS, friendById } from "@/data/friends";
import { Avatar } from "@/components/Avatar";
import { Card, Body, Title, Pill } from "@/components/UI";
import { YouBadge } from "./index";
import { C, F } from "@/theme";
import { KINDNESS_FOOTER } from "@/kindness";

export default function RecordScreen() {
  const { cases, grudges, resetWorld } = useStore();
  const convictions = (id: string) => cases.filter((c) => c.defendant === id && c.verdict === "guilty").length;
  const filed = (id: string) => cases.filter((c) => c.plaintiff === id).length;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Title size={38}>THE RECORD</Title>
        <Body size={14} color="#B9A8D6" style={{ marginTop: 4, marginBottom: 16 }}>
          Crimes, grudges, and what they say about everyone. This is the screen you show each other.
        </Body>

        <Pressable testID="friend-you" onPress={() => router.push(`/friend/${YOU_ID}`)} style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
          <Card pad={16} style={{ borderColor: C.purple, borderWidth: 3 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <YouBadge size={56} />
              <View style={{ flex: 1 }}>
                <Body bold size={18} color={C.ink}>You</Body>
                <Body size={12} color={C.inkSoft}>
                  {convictions(YOU_ID)} convictions · {filed(YOU_ID)} cases filed · {(grudges[YOU_ID] ?? []).length} grudges held against you
                </Body>
              </View>
              <Text style={{ fontSize: 20 }}>›</Text>
            </View>
          </Card>
        </Pressable>

        <View style={styles.grid}>
          {FRIENDS.map((f) => {
            const conv = convictions(f.id);
            const grud = (grudges[f.id] ?? []).length;
            return (
              <Pressable
                key={f.id}
                testID={`friend-${f.id}`}
                onPress={() => router.push(`/friend/${f.id}`)}
                style={({ pressed }) => [styles.tile, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}
              >
                <Card pad={14} style={styles.tileCard}>
                  <Avatar friend={f} size={64} mood={grud > 0 ? "angry" : conv > 0 ? "smug" : "neutral"} />
                  <Text style={styles.tileName}>{f.name}</Text>
                  <View style={styles.tileStats}>
                    <Pill color={conv > 0 ? C.red : C.darkLine} textColor={conv > 0 ? "#fff" : "#B9A8D6"}>
                      {conv} guilty
                    </Pill>
                    <Pill color={grud > 0 ? C.gold : C.darkLine} textColor={grud > 0 ? C.ink : "#B9A8D6"}>
                      {grud} grudges
                    </Pill>
                  </View>
                  <Text style={styles.tileWant} numberOfLines={2}>
                    {grud > 0 ? `wanted for: ${grudges[f.id][0].toLowerCase()}` : conv > 0 ? "has a record" : "clean-ish"}
                  </Text>
                </Card>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.footer}>{KINDNESS_FOOTER}</Text>
        <Pressable
          onPress={() => resetWorld()}
          style={{ marginTop: 10, alignSelf: "center", padding: 8 }}
        >
          <Text style={{ fontFamily: F.body, fontSize: 11, color: "#6E6284", textDecorationLine: "underline" }}>
            start a fresh world
          </Text>
        </Pressable>
      </ScrollView>

      <View style={styles.nav}>
        <Pressable testID="nav-home" style={styles.navTab} onPress={() => router.push("/")}>
          <Text style={styles.navIcon}>⚖️</Text>
          <Text style={styles.navLabel}>Court</Text>
        </Pressable>
        <Pressable testID="nav-record" style={styles.navTab} onPress={() => router.push("/record")}>
          <Text style={styles.navIcon}>📖</Text>
          <Text style={[styles.navLabel, { color: C.gold }]}>The Record</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 30 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14 },
  tile: { width: "47%", flexGrow: 1 },
  tileCard: { alignItems: "center", padding: 14 },
  tileName: { fontFamily: F.display, fontSize: 18, color: C.ink, marginTop: 8 },
  tileStats: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap", justifyContent: "center" },
  tileWant: { fontFamily: F.body, fontSize: 11, color: C.inkSoft, marginTop: 8, textAlign: "center" },
  footer: { fontFamily: F.body, fontSize: 11, color: "#6E6284", textAlign: "center", marginTop: 24, lineHeight: 16 },
  nav: { flexDirection: "row", borderTopWidth: 1, borderTopColor: C.darkLine, backgroundColor: C.bg2, paddingBottom: 6 },
  navTab: { flex: 1, alignItems: "center", paddingVertical: 10, gap: 2 },
  navIcon: { fontSize: 20 },
  navLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 12, color: "#8B7FA8" },
});
