import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Modal } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStore, YOU_ID, type Case } from "@/store";
import { friendById, displayName } from "@/data/friends";
import { Avatar } from "@/components/Avatar";
import { BigButton, Card, Pill, Body, Title, Stamp, GhostButton } from "@/components/UI";
import { EvidenceView } from "@/components/EvidenceView";
import { YouBadge } from "../index";
import { C, F } from "@/theme";
import { fmtTime } from "@/status";
import * as Haptics from "@/haptics";
import * as Sfx from "@/sfx";

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const c = store.getCase(id);
  const [confirmBurn, setConfirmBurn] = useState(false);

  if (!c) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: 24 }}>
          <Body color={C.card}>Case not found — it may have been burned.</Body>
          <View style={{ height: 12 }} />
          <GhostButton label="Back to court" color={C.gold} onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const pl = c.plaintiff === YOU_ID ? null : friendById(c.plaintiff);
  const df = c.defendant === YOU_ID ? null : friendById(c.defendant);
  const youAreDefendant = c.defendant === YOU_ID;
  const guilty = c.verdict === "guilty";
  const openFollowUps = c.followUps.filter((f) => !f.done);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topbar}>
          <Pressable testID="case-back" onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backText}>‹ court</Text>
          </Pressable>
          <Pill color={C.darkLine} textColor={C.card}>
            CASE #{c.id.slice(1, 7).toUpperCase()}
          </Pill>
        </View>

        <Card pad={20}>
          <View style={styles.parties}>
            <View style={styles.party}>
              {pl ? <Avatar friend={pl} size={64} mood="happy" /> : <YouBadge size={64} />}
              <Text style={styles.partyName}>{displayName(c.plaintiff)}</Text>
              <Text style={styles.partyRole}>PLAINTIFF</Text>
            </View>
            <Text style={styles.vs}>VS</Text>
            <View style={styles.party}>
              {df ? <Avatar friend={df} size={64} mood={guilty ? "sad" : c.verdict ? "smug" : "neutral"} /> : <YouBadge size={64} />}
              <Text style={styles.partyName}>{displayName(c.defendant)}</Text>
              <Text style={styles.partyRole}>DEFENDANT</Text>
            </View>
          </View>
          <Text style={styles.charge}>“{c.charge}”</Text>
          {!!c.details && <Body size={15} color={C.inkSoft} style={{ marginTop: 6 }}>{c.details}</Body>}
          <View style={{ marginTop: 14 }}>
            <EvidenceView evidence={c.evidence} height={170} />
          </View>
          <Text style={styles.filed}>Filed {fmtTime(c.createdAt)}</Text>
        </Card>

        <View style={{ height: 16 }} />

        {(c.status === "awaiting_plea" || c.status === "in_trial" || c.status === "appealed") && (
          <Card pad={20} style={{ backgroundColor: C.bg2, borderWidth: 2, borderColor: C.darkLine }}>
            <Body bold size={17} color={C.card}>
              {youAreDefendant
                ? "You've been summoned. The jury is assembling."
                : `Waiting on ${displayName(c.defendant)} to answer the charges.`}
            </Body>
            <Body size={13} color="#B9A8D6" style={{ marginTop: 6 }}>
              {c.status === "appealed" ? "This is the appeal. It can go either way — or worse." : "The accused gets to answer back. Then the jury votes."}
            </Body>
            <View style={{ height: 14 }} />
            <BigButton
              label={c.status === "appealed" ? "🔁 Hear the appeal" : "⚖️ Enter the courtroom"}
              testID="begin-trial"
              onPress={() => {
                store.startTrial(c.id);
                router.push(`/trial/${c.id}`);
              }}
            />
          </Card>
        )}

        {c.status === "verdict" && c.verdict && (
          <Card pad={20}>
            <View style={{ alignItems: "center" }}>
              <Stamp text={guilty ? "GUILTY" : "NOT GUILTY"} color={guilty ? C.red : C.green} size={38} />
            </View>
            {guilty && c.sentence ? (
              <>
                <Text style={styles.sentLabel}>SENTENCE</Text>
                <Text style={styles.sentText}>{c.sentence}</Text>
                {c.fine ? <Pill color={C.gold}>🍟 FINE: {c.fine} fries</Pill> : null}
                <View style={{ height: 14 }} />
                <BigButton
                  label={youAreDefendant ? "✅ I served it" : `✅ ${displayName(c.defendant)} served it`}
                  testID="serve"
                  color={C.green}
                  onPress={() => { store.serve(c.id); Sfx.play("stamp"); Haptics.success(); }}
                />
                <View style={{ height: 10 }} />
                {youAreDefendant ? (
                  <GhostButton label="⚠️ Appeal the verdict" testID="appeal" color={C.red} onPress={() => { store.appeal(c.id); Sfx.play("trombone"); router.push(`/trial/${c.id}`); }} />
                ) : (
                  <GhostButton label={`📣 Nudge ${displayName(c.defendant)}`} testID="nudge" color={C.gold} onPress={() => { store.nudge(c.id); Sfx.play("pop"); }} />
                )}
              </>
            ) : (
              <Body size={15} color={C.inkSoft} style={{ marginTop: 12, textAlign: "center" }}>
                Acquitted. {displayName(c.defendant)} walks free — for now.
              </Body>
            )}
          </Card>
        )}

        {c.status === "served" && (
          <Card pad={20} style={{ backgroundColor: "#E9FBF1", borderWidth: 2, borderColor: C.green }}>
            <Body bold size={18} color={C.green}>
              ✓ SENTENCE SERVED
            </Body>
            {c.sentence && <Body size={14} color={C.inkSoft} style={{ marginTop: 6 }}>{c.sentence}</Body>}
            <Text style={styles.filed}>Served {fmtTime(c.servedAt ?? Date.now())}</Text>
            {openFollowUps.map((f, i) => (
              <View key={i} style={styles.followUp}>
                <Avatar friend={friendById(f.from)!} size={36} mood="neutral" />
                <View style={{ flex: 1 }}>
                  <Body size={13} color={C.ink}>{f.text}</Body>
                </View>
                <Pressable
                  testID="confirm-followup"
                  onPress={() => { store.confirmFollowUp(c.id, c.followUps.indexOf(f)); Haptics.success(); Sfx.play("fanfare"); }}
                  style={styles.confirmBtn}
                >
                  <Text style={styles.confirmText}>Confirm ✓</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        )}

        {c.verdict && (
          <View style={{ height: 16 }} />
        )}
        {c.verdict && (
          <>
            <BigButton label="🖼️ Share the verdict" testID="share" color={C.purple} onPress={() => router.push(`/share/${c.id}`)} />
            <View style={{ height: 10 }} />
            <GhostButton label="🔥 Burn this case" testID="burn" color="#8B7FA8" onPress={() => setConfirmBurn(true)} />
          </>
        )}

        <View style={{ height: 8 }} />
        <GhostButton label="📖 See the Record" testID="to-record" color={C.gold} onPress={() => router.push("/record")} />

        <Text style={styles.section}>CASE HISTORY</Text>
        <Card pad={16}>
          {c.history.map((h, i) => (
            <View key={i} style={styles.histRow}>
              <View style={styles.histDot} />
              <View style={{ flex: 1 }}>
                <Body size={13} color={C.ink}>{h.text}</Body>
                <Text style={styles.histTime}>{fmtTime(h.at)}</Text>
              </View>
            </View>
          ))}
        </Card>

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal visible={confirmBurn} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <Card pad={22}>
            <Title size={24}>Burn this case?</Title>
            <Body size={14} color={C.inkSoft} style={{ marginTop: 8 }}>
              It disappears from every record. Friends forgive; the court forgets. That's allowed here.
            </Body>
            <View style={{ height: 14 }} />
            <BigButton
              label="🔥 Yes, burn it"
              color={C.red}
              testID="burn-confirm"
              onPress={() => {
                store.burnCase(c.id);
                router.back();
              }}
            />
            <View style={{ height: 8 }} />
            <GhostButton label="Keep it" color={C.inkSoft} onPress={() => setConfirmBurn(false)} />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20 },
  topbar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  backBtn: { padding: 6 },
  backText: { fontFamily: F.body, fontWeight: "700", fontSize: 15, color: C.gold },
  parties: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 },
  party: { alignItems: "center" },
  partyName: { fontFamily: F.display, fontSize: 17, color: C.ink, marginTop: 6 },
  partyRole: { fontFamily: F.body, fontSize: 10, fontWeight: "700", letterSpacing: 1.5, color: C.inkSoft },
  vs: { fontFamily: F.display, fontSize: 22, color: C.red },
  charge: { fontFamily: F.display, fontSize: 24, color: C.ink, textAlign: "center", marginTop: 14 },
  filed: { fontFamily: F.body, fontSize: 11, color: C.inkSoft, textAlign: "center", marginTop: 12 },
  section: { fontFamily: F.body, fontWeight: "700", fontSize: 12, letterSpacing: 2.5, color: C.gold, marginTop: 22, marginBottom: 10 },
  sentLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 11, letterSpacing: 2.5, color: C.redDark, marginTop: 16 },
  sentText: { fontFamily: F.body, fontWeight: "700", fontSize: 16, color: C.ink, marginTop: 6, lineHeight: 22, marginBottom: 10 },
  followUp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: C.green,
  },
  confirmBtn: { backgroundColor: C.green, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  confirmText: { fontFamily: F.body, fontWeight: "700", fontSize: 12, color: "#fff" },
  histRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  histDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.gold, marginTop: 5 },
  histTime: { fontFamily: F.body, fontSize: 10, color: C.inkSoft },
  modalWrap: { flex: 1, backgroundColor: "rgba(10,6,16,0.7)", alignItems: "center", justifyContent: "center", padding: 24 },
});
