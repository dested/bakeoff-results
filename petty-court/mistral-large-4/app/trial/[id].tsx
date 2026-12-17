import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, Animated, Easing } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStore, YOU_ID, juryFor, jurorVote, type Vote, type Plea } from "@/store";
import { friendById, displayName, pick } from "@/data/friends";
import { Avatar } from "@/components/Avatar";
import { BigButton, Card, Body, Title, Stamp, GhostButton, Chip, Pill } from "@/components/UI";
import { YouBadge } from "../index";
import { C, F } from "@/theme";
import { makeSentence, fineFor } from "@/data/sentences";
import * as Haptics from "@/haptics";
import * as Sfx from "@/sfx";

import { FILM_RIG } from "@/filmrig";

type Phase = "intro" | "plea" | "jury" | "countdown" | "verdict" | "sentence";

const BAILIFF = [
  "Order in the petty court!",
  "The jury has been seated. Five friends. No lawyers.",
  "Let the record show that snacks were involved.",
  "Court is now in session.",
];

export default function TrialScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const c = store.getCase(id);
  const [phase, setPhase] = useState<Phase>("intro");
  const [pleaLine, setPleaLine] = useState<string | null>(null);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [count, setCount] = useState(3);
  const [banner, setBanner] = useState<string>(pick(BAILIFF));
  const [verdict, setVerdict] = useState<"guilty" | "not_guilty" | null>(null);
  const [sentence, setSentence] = useState("");
  const [fine, setFine] = useState(0);
  const [backfire, setBackfire] = useState(false);

  const stampAnim = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const voteAnim = useRef(new Animated.Value(0)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ivs = useRef<ReturnType<typeof setInterval>[]>([]);
  const done = useRef(false);

  const after = (ms: number, fn: () => void) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
  };
  const every = (ms: number, fn: () => void) => {
    const t = setInterval(fn, ms);
    ivs.current.push(t);
  };

  const jurors = useMemo(() => (c ? juryFor(c, store.grudges) : []), [c?.id]);
  const youAreDefendant = c?.defendant === YOU_ID;
  const df = c && c.defendant !== YOU_ID ? friendById(c.defendant) : null;
  const pl = c && c.plaintiff !== YOU_ID ? friendById(c.plaintiff) : null;

  // intro → plea
  useEffect(() => {
    if (!c) return;
    Sfx.play("gavel");
    Haptics.heavy();
    after(1900, () => setPhase("plea"));
    return () => {
      timers.current.forEach(clearTimeout);
      ivs.current.forEach(clearInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id]);

  // friend defendant pleads automatically, in character
  useEffect(() => {
    if (!c || phase !== "plea" || youAreDefendant) return;
    const f = df!;
    const t = setTimeout(() => {
      const guilty = Math.random() < 0.25;
      const line = pick(guilty ? f.pleaGuilty : f.pleaNotGuilty);
      setPleaLine(line);
      store.setPlea(c.id, guilty ? "guilty" : "not_guilty", line);
      Sfx.play("pop");
      Haptics.pop();
    }, 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, c?.id]);

  // jury votes one by one
  useEffect(() => {
    if (!c || phase !== "jury") return;
    let i = 0;
    const iv = setInterval(() => {
      if (i >= jurors.length) {
        clearInterval(iv);
        after(1100, () => setPhase("countdown"));
        return;
      }
      const voter = jurors[i];
      let v = jurorVote(c, voter, store.grudges);
      if (FILM_RIG && c.plaintiff === YOU_ID) {
        v = { ...v, vote: "guilty", comment: pick(friendById(voter)!.voteGuilty) };
      }
      setVotes((prev) => [...prev, v]);
      store.addVote(c.id, v);
      Sfx.play("pop");
      Haptics.pop();
      voteAnim.setValue(0);
      Animated.timing(voteAnim, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      i++;
    }, 1550);
    ivs.current.push(iv);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, c?.id]);

  // countdown → verdict
  useEffect(() => {
    if (!c || phase !== "countdown") return;
    Sfx.play("drumroll", { loop: true });
    const shakeLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 55, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 55, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 55, useNativeDriver: true }),
      ])
    );
    shakeLoop.start();
    let n = 3;
    setCount(3);
    const iv = setInterval(() => {
      n--;
      if (n > 0) {
        setCount(n);
        Sfx.play("tick");
        Haptics.drum();
      } else {
        clearInterval(iv);
        Sfx.stop("drumroll");
        shakeLoop.stop();
        shake.setValue(0);
        // flash
        Animated.sequence([
          Animated.timing(flash, { toValue: 1, duration: 90, useNativeDriver: true }),
          Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: true }),
        ]).start();
        Sfx.play("stamp");
        Haptics.heavy();
        // compute verdict
        const g = votes.filter((v) => v.vote === "guilty").length;
        let v_: "guilty" | "not_guilty" = g >= 3 ? "guilty" : "not_guilty";
        let severity = 1 + Math.floor(g / 2);
        let back = false;
        if (c.appeals > 0 && Math.random() < 0.45) {
          v_ = "guilty";
          severity = Math.min(4, severity + 1);
          back = true;
        }
        let s = "";
        let f = 0;
        if (v_ === "guilty") {
          f = fineFor(severity);
          s = makeSentence(c.category, { name: displayName(c.defendant).split(" ")[0], plaintiff: displayName(c.plaintiff), charge: c.charge, fine: f }, severity);
          if (back) s = "APPEAL DENIED — the sentence is DOUBLED. " + s;
        }
        setVerdict(v_);
        setSentence(s);
        setFine(f);
        setBackfire(back);
        if (!done.current) {
          done.current = true;
          store.setVerdict(c.id, v_, s, f, severity);
        }
        setPhase("verdict");
        after(300, () => {
          stampAnim.setValue(0);
          Animated.spring(stampAnim, { toValue: 1, friction: 4.5, tension: 60, useNativeDriver: true }).start();
        });
        if (v_ === "guilty") {
          after(500, () => Sfx.play("fanfare"));
          Haptics.success();
        } else {
          after(400, () => {
            Sfx.play("boo");
            setTimeout(() => Sfx.play("trombone"), 500);
          });
          Haptics.error();
        }
        after(2100, () => setPhase("sentence"));
      }
    }, 950);
    ivs.current.push(iv);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, c?.id, votes]);

  if (!c) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: 24 }}>
          <GhostButton label="Back" color={C.gold} onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const goJury = () => {
    setBanner("The jury has been seated.");
    setPhase("jury");
  };

  const plead = (p: Plea) => {
    const line =
      p === "guilty"
        ? "Guilty. I did it and I'd do it again (but quieter)."
        : p === "not_guilty"
        ? "Not guilty. I have witnesses. Myself. Twice."
        : "I plead chaos. The court may do whatever it wants.";
    setPleaLine(line);
    store.setPlea(c.id, p, line);
    Sfx.play("pop");
    Haptics.pop();
  };

  const appeal = () => {
    store.appeal(c.id);
    setVotes([]);
    setVerdict(null);
    setSentence("");
    setPleaLine(null);
    done.current = false;
    setBanner("APPEAL HEARD. The jury is re-seated. Appeals can backfire.");
    setPhase("plea");
    Sfx.play("trombone");
    router.replace(`/trial/${c.id}`);
  };

  const shakeX = shake.interpolate({ inputRange: [-1, 0, 1], outputRange: [-9, 0, 9] });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="trial-back" onPress={() => router.back()}>
          <Text style={styles.backText}>‹ exit</Text>
        </Pressable>
        <Text style={styles.headerTitle}>CASE #{c.id.slice(1, 7).toUpperCase()}</Text>
        <View style={{ width: 44 }} />
      </View>

      <Animated.View style={[styles.stage, { transform: [{ translateX: shakeX }] }]}>
        <View style={styles.spot} />
        {phase === "intro" && (
          <View style={{ alignItems: "center" }}>
            <Text style={styles.gavelEmoji}>⚖️</Text>
            <Title size={26} color={C.card} style={{ textAlign: "center" }}>
              {banner}
            </Title>
            <Body size={14} color="#B9A8D6" style={{ marginTop: 10, textAlign: "center" }}>
              {displayName(c.plaintiff)} vs {displayName(c.defendant)}
            </Body>
          </View>
        )}

        {phase === "plea" && (
          <View style={{ alignItems: "center", width: "100%" }}>
            {df ? <Avatar friend={df} size={84} mood={pleaLine ? "smug" : "neutral"} /> : <YouBadge size={84} />}
            <Title size={24} color={C.card} style={{ marginTop: 10 }}>
              {displayName(c.defendant)} takes the stand
            </Title>
            <Card pad={16} style={{ marginTop: 14, width: "100%" }}>
              {pleaLine ? (
                <Body size={16} color={C.ink}>“{pleaLine}”</Body>
              ) : youAreDefendant ? (
                <Body size={15} color={C.inkSoft}>The court asks: how do you plead?</Body>
              ) : (
                <Body size={15} color={C.inkSoft}>The accused is thinking…</Body>
              )}
            </Card>
            {youAreDefendant && !pleaLine && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14, justifyContent: "center" }}>
                <Chip label="😇 Guilty" testID="plea-guilty" color={C.red} onPress={() => plead("guilty")} />
                <Chip label="😌 Not guilty" testID="plea-notguilty" color={C.green} onPress={() => plead("not_guilty")} />
                <Chip label="🃏 Chaos" testID="plea-chaos" color={C.purple} onPress={() => plead("chaos")} />
              </View>
            )}
            {pleaLine && (
              <View style={{ marginTop: 16 }}>
                <BigButton label="Call the jury →" testID="trial-continue" onPress={goJury} />
              </View>
            )}
          </View>
        )}

        {phase === "jury" && (
          <View style={{ width: "100%" }}>
            <Title size={22} color={C.gold} style={{ textAlign: "center" }}>
              THE JURY VOTES
            </Title>
            <ScrollView style={{ maxHeight: 330, marginTop: 12 }} contentContainerStyle={{ paddingBottom: 8 }}>
              {votes.map((v, i) => {
                const f = friendById(v.voter)!;
                return (
                  <Animated.View
                    key={i}
                    style={{
                      opacity: i === votes.length - 1 ? voteAnim : 1,
                      transform: [{ translateX: i === votes.length - 1 ? voteAnim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) : 0 }],
                    }}
                  >
                    <View style={[styles.voteCard, { borderColor: v.vote === "guilty" ? C.red : C.green }]}>
                      <Avatar friend={f} size={44} mood={v.vote === "guilty" ? "angry" : "happy"} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Body bold size={15} color={C.ink}>{f.name}</Body>
                          <Pill color={v.vote === "guilty" ? C.red : C.green} textColor="#fff">
                            {v.vote === "guilty" ? "GUILTY" : "NOT GUILTY"}
                          </Pill>
                        </View>
                        <Body size={13} color={C.inkSoft} style={{ marginTop: 2 }}>
                          “{v.comment}”
                        </Body>
                      </View>
                    </View>
                  </Animated.View>
                );
              })}
              {votes.length === 0 && <Body color="#B9A8D6">Jurors are whispering…</Body>}
            </ScrollView>
          </View>
        )}

        {(phase === "countdown" || phase === "verdict" || phase === "sentence") && (
          <View style={{ alignItems: "center", width: "100%" }}>
            {phase === "countdown" && (
              <>
                <Body size={13} color={C.gold} style={{ letterSpacing: 3, fontWeight: "700" }}>
                  THE VERDICT IS COMING
                </Body>
                <Text style={styles.bigCount}>{count}</Text>
              </>
            )}
            {(phase === "verdict" || phase === "sentence") && verdict && (
              <>
                <Animated.View
                  style={{
                    transform: [
                      {
                        scale: stampAnim.interpolate({ inputRange: [0, 0.6, 1], outputRange: [3.2, 0.92, 1] }),
                      },
                      { rotate: stampAnim.interpolate({ inputRange: [0, 1], outputRange: ["-24deg", "-7deg"] }) },
                    ],
                    opacity: stampAnim,
                  }}
                >
                  <Stamp text={verdict === "guilty" ? "GUILTY" : "NOT GUILTY"} color={verdict === "guilty" ? C.red : C.green} size={52} />
                </Animated.View>
                {phase === "sentence" && (
                  <Card pad={18} style={{ width: "100%", marginTop: 22 }}>
                    {verdict === "guilty" ? (
                      <>
                        <Text style={styles.sentLabel}>{backfire ? "APPEAL BACKFIRED" : "SENTENCE"}</Text>
                        <Text style={styles.sentText}>{sentence}</Text>
                        {fine > 0 && <Pill color={C.gold}>🍟 FINE: {fine} fries</Pill>}
                      </>
                    ) : (
                      <Body size={15} color={C.inkSoft}>
                        Acquitted! {displayName(c.defendant)} walks free. The group chat erupts.
                      </Body>
                    )}
                    <View style={{ height: 16 }} />
                    <BigButton
                      label={youAreDefendant && verdict === "guilty" ? "😤 Accept the verdict" : "📜 Deliver the verdict"}
                      testID="deliver-verdict"
                      onPress={() => router.replace(`/case/${c.id}`)}
                    />
                    {youAreDefendant && verdict === "guilty" && (
                      <>
                        <View style={{ height: 10 }} />
                        <GhostButton label="⚠️ Appeal instead (risky)" testID="appeal-trial" color={C.red} onPress={appeal} />
                      </>
                    )}
                  </Card>
                )}
              </>
            )}
          </View>
        )}
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: flash }]} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.darkLine,
  },
  backText: { fontFamily: F.body, fontWeight: "700", fontSize: 15, color: C.gold },
  headerTitle: { fontFamily: F.display, fontSize: 15, color: "#B9A8D6", letterSpacing: 1 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  spot: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: C.gold,
    opacity: 0.07,
  },
  gavelEmoji: { fontSize: 54 },
  voteCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 2,
    padding: 12,
    marginBottom: 10,
  },
  bigCount: { fontFamily: F.display, fontSize: 130, color: C.card, marginTop: 6 },
  sentLabel: { fontFamily: F.body, fontWeight: "700", fontSize: 11, letterSpacing: 2.5, color: C.redDark },
  sentText: { fontFamily: F.body, fontWeight: "700", fontSize: 16, color: C.ink, marginTop: 6, lineHeight: 22, marginBottom: 10 },
  flash: { position: "absolute", inset: 0, backgroundColor: "#fff" },
});
