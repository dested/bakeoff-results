import React from "react";
import { View, Image, Text, StyleSheet } from "react-native";
import Svg, { Polyline, Path } from "react-native-svg";
import type { Evidence } from "@/store";
import { C, F } from "@/theme";

// Evidence can be a photo, a finger drawing (strokes serialized as points), or
// one damning sentence.
export function EvidenceView({ evidence, height = 180 }: { evidence: Evidence; height?: number }) {
  if (evidence.kind === "photo" && evidence.uri) {
    return <Image source={{ uri: evidence.uri }} style={[styles.photo, { height }]} resizeMode="cover" />;
  }
  if (evidence.kind === "drawing" && evidence.svg) {
    const strokes: { color: string; points: { x: number; y: number }[] }[] = JSON.parse(evidence.svg);
    return (
      <View style={[styles.drawBox, { height }]}>
        <Svg width="100%" height="100%" viewBox="0 0 300 200" preserveAspectRatio="none">
          {strokes.map((s, i) =>
            s.points.length > 1 ? (
              <Polyline
                key={i}
                points={s.points.map((p) => `${(p.x / 100) * 300},${(p.y / 100) * 200}`).join(" ")}
                stroke={s.color}
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ) : (
              <Path key={i} d={`M ${(s.points[0].x / 100) * 300} ${(s.points[0].y / 100) * 200} l 0.1 0`} stroke={s.color} strokeWidth={6} strokeLinecap="round" />
            )
          )}
        </Svg>
      </View>
    );
  }
  return (
    <View style={[styles.quote, { minHeight: height * 0.5 }]}>
      <Text style={styles.quoteMark}>“</Text>
      <Text style={styles.quoteText}>{evidence.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", borderRadius: 14, backgroundColor: C.line },
  drawBox: { width: "100%", borderRadius: 14, backgroundColor: "#fff", borderWidth: 2, borderColor: C.line, overflow: "hidden" },
  quote: { backgroundColor: "#FFE9A8", borderRadius: 12, padding: 14, paddingLeft: 30, transform: [{ rotate: "-1deg" }] },
  quoteMark: { position: "absolute", top: 2, left: 8, fontFamily: F.display, fontSize: 34, color: C.redDark },
  quoteText: { fontFamily: F.body, fontSize: 16, fontWeight: "600", color: C.ink },
});
