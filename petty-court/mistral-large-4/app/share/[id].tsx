import React, { useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStore } from "@/store";
import { VerdictCard } from "@/components/VerdictCard";
import { BigButton, GhostButton, Body, Title } from "@/components/UI";
import { C, F } from "@/theme";
import { saveCardToDevice } from "@/captureCard";
import * as Haptics from "@/haptics";
import * as Sfx from "@/sfx";

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCase } = useStore();
  const c = getCase(id);
  const ref = useRef<any>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!c || !c.verdict) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: 24 }}>
          <GhostButton label="Back" color={C.gold} onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const save = async () => {
    setSaving(true);
    const res = await saveCardToDevice(ref.current, `petty-court-verdict-${c.id.slice(1, 7)}.png`);
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      Sfx.play("fanfare");
      Haptics.success();
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Pressable testID="share-back" onPress={() => router.back()}>
          <Text style={styles.backText}>‹ back to the case</Text>
        </Pressable>
        <Title size={30} color={C.card} style={{ marginTop: 8 }}>
          Post this in the group chat
        </Title>
        <Body size={13} color="#B9A8D6" style={{ marginTop: 4, marginBottom: 18 }}>
          Made in the app, from the actual verdict.
        </Body>

        <View style={styles.cardWrap}>
          <VerdictCard ref={ref} c={c} />
        </View>

        <View style={{ height: 20 }} />
        <BigButton
          label={saved ? "✓ Saved!" : saving ? "Rendering…" : "🖼️ Save the verdict picture"}
          testID="save-image"
          color={C.green}
          disabled={saving}
          onPress={save}
        />
        {saved && (
          <Text style={styles.savedNote}>
            {Platform.OS === "web" ? "Check your downloads — then send it to the chat." : "Shared from your share sheet."}
          </Text>
        )}
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, alignItems: "center" },
  backText: { fontFamily: F.body, fontWeight: "700", fontSize: 15, color: C.gold, alignSelf: "flex-start" },
  cardWrap: {
    backgroundColor: C.bg2,
    padding: 18,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: C.darkLine,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  savedNote: { fontFamily: F.body, fontSize: 12, color: C.green, marginTop: 10, textAlign: "center" },
});
