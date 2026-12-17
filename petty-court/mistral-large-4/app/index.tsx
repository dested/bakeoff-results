import React from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useStore, YOU_ID, type Case } from "@/store";
import { FRIENDS, friendById, displayName } from "@/data/friends";
import { Avatar } from "@/components/Avatar";
import { BigButton, Card, Pill, Body, Title } from "@/components/UI";
import { C, F } from "@/theme";
import { statusMeta, fmtTime } from "@/status";
import { KINDNESS_FOOTER } from "@/kindness";
import * as Haptics from "@/haptics";

function CaseRow({ c, index, servedFirst }: { c: Case; index: number; servedFirst?: boolean }) {
  const meta = statusMeta(c.status);
  const pl = c.plaintiff === YOU_ID ? null : friendById(c.plaintiff);
  const df = c.defendant === YOU_ID ? null : friendById(c.defendant);
  return (
    <Pressable
      testID={servedFirst ? "served-case" : index === 0 ? "open-case" : `case-${c.id}`}
      onPress={() => {
        Haptics.tap();
        router.push(`/case/${c.id}`);
      }}
      style={({ pressed }) => [styles.row, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}
    >
      <View style={styles.rowAvatars}>
        {pl ? <Avatar friend={pl} size={40} mood={c.status === "served" ? "happy" : "neutral"} /> : <YouBadge size={40} />}
        <Text style={styles.rowVs}>vs</Text>
        {df ? <Avatar friend={df} size={40} mood={c.verdict === "guilty" ? "sad" : "neutral"} /> : <YouBadge size={40} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowCharge} numberOfLines={1}>
          {c.charge}
        </Text>
        <Text style={styles.rowSub}>
          {displayName(c.plaintiff)} vs {displayName(c.defendant)} · {fmtTime(c.createdAt)}
        </Text>
      </View>
      <Pill color={meta.color} textColor={meta.text}>
        {meta.label}
      </Pill>
    </Pressable>
  );
}

export function YouBadge({ size = 40 }: { size?: number }) {
  return (
    <View style={[styles.youBadge, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ fontFamily: F.display, fontSize: size * 0.34, color: C.card }}>YOU</Text>
    </View>
  );
}

export default function Home() {
  const { ready, cases } = useStore();
  const incoming = cases.filter((c) => c.defendant === YOU_ID && (c.status === "awaiting_plea" || c.status === "in_trial"));
  const open = cases.filter((c) => c.status !== "served" && c.status !== "dismissed");
  const done = cases.filter((c) => c.status === "served" || c.status === "dismissed");

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.the}>THE</Text>
          <Title size={46} color={C.card}>
            PETTY COURT
          </Title>
          <Svg width={240} height={14} viewBox="0 0 240 14">
            <Path d="M4 9 C 30 2, 55 13, 82 8 S 135 3, 162 9 S 220 12, 236 6" stroke={C.gold} strokeWidth={5} fill="none" strokeLinecap="round" />
          </Svg>
          <Body size={14} color="#B9A8D6" style={{ marginTop: 8 }}>
            A court for petty crimes. Your friends are the jury.
          </Body>
        </View>

        {incoming[0] && (
          <Pressable
            testID="incoming-banner"
            onPress={() => router.push(`/case/${incoming[0].id}`)}
            style={({ pressed }) => [styles.banner, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
          >
            <Text style={styles.bannerEmoji}>📥</Text>
            <View style={{ flex: 1 }}>
              <Body bold size={15} color={C.ink}>
                {displayName(incoming[0].plaintiff)} has filed a case against you
              </Body>
              <Body size={13} color={C.inkSoft}>
                “{incoming[0].charge}” — {fmtTime(incoming[0].createdAt)}
              </Body>
            </View>
            <Text style={styles.bannerCta}>ANSWER →</Text>
          </Pressable>
        )}

        <View style={{ height: 18 }} />
        <BigButton label="File a case" icon="⚖️" testID="file-case" onPress={() => router.push("/file")} />
        <View style={{ height: 10 }} />
        <Text style={styles.hint}>30 seconds from crime to courtroom. No account, no tour.</Text>

        <Text style={styles.section}>IN SESSION</Text>
        {open.length === 0 && ready && (
          <Card pad={18}>
            <Body size={14} color={C.inkSoft}>
              The docket is clear. File something petty — somebody definitely did something.
            </Body>
          </Card>
        )}
        {open.map((c, i) => (
          <CaseRow key={c.id} c={c} index={i} />
        ))}

        {done.length > 0 && (
          <>
            <Text style={styles.section}>THE RECORD SO FAR</Text>
            {done.map((c, i) => (
              <CaseRow key={c.id} c={c} index={i + open.length} servedFirst={i === 0} />
            ))}
          </>
        )}

        <Text style={styles.footer}>{KINDNESS_FOOTER}</Text>
      </ScrollView>

      <View style={styles.nav}>
        <Pressable testID="nav-home" style={styles.navTab} onPress={() => router.push("/")}>
          <Text style={[styles.navIcon]}>⚖️</Text>
          <Text style={[styles.navLabel, { color: C.gold }]}>Court</Text>
        </Pressable>
        <Pressable testID="nav-record" style={styles.navTab} onPress={() => router.push("/record")}>
          <Text style={styles.navIcon}>📖</Text>
          <Text style={styles.navLabel}>The Record</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  header: { alignItems: "flex-start", marginTop: 8, marginBottom: 6 },
  the: { fontFamily: F.display, fontSize: 16, color: C.gold, letterSpacing: 6 },
  hint: { fontFamily: F.body, fontSize: 12, color: "#8B7FA8", textAlign: "center", marginTop: 2 },
  section: { fontFamily: F.body, fontWeight: "700", fontSize: 12, letterSpacing: 2.5, color: C.gold, marginTop: 26, marginBottom: 10 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.gold,
    borderRadius: 18,
    padding: 14,
    marginTop: 14,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  bannerEmoji: { fontSize: 26 },
  bannerCta: { fontFamily: F.display, fontSize: 15, color: C.redDark },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  rowAvatars: { flexDirection: "row", alignItems: "center", gap: 4 },
  rowVs: { fontFamily: F.display, fontSize: 12, color: C.red, marginHorizontal: 2 },
  rowCharge: { fontFamily: F.display, fontSize: 17, color: C.ink },
  rowSub: { fontFamily: F.body, fontSize: 12, color: C.inkSoft, marginTop: 2 },
  youBadge: { backgroundColor: C.purple, alignItems: "center", justifyContent: "center" },
  footer: { fontFamily: F.body, fontSize: 11, color: "#6E6284", textAlign: "center", marginTop: 26, lineHeight: 16 },
  nav: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: C.darkLine,
    backgroundColor: C.bg2,
    paddingBottom: 6,
  },
  navTab: { flex: 1, alignItems: "center", paddingVertical: 10, gap: 2 },
  navIcon: { fontSize: 20 },
  navLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 12, color: "#8B7FA8" },
});
