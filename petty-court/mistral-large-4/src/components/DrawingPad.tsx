import React, { useRef, useState, useCallback } from "react";
import { View, Text, PanResponder, StyleSheet } from "react-native";
import Svg, { Polyline, Path } from "react-native-svg";
import { C } from "@/theme";
import { Chip } from "./UI";

export interface Stroke {
  color: string;
  points: { x: number; y: number }[]; // percent 0-100 of the pad
}

const COLORS = ["#241B2E", "#E8402A", "#4D7CFE", "#2FBF71", "#FFC53D", "#FF7BAC"];
const W = 100;
const H = 100;

export function DrawingPad({ strokes, setStrokes }: { strokes: Stroke[]; setStrokes: (s: Stroke[]) => void }) {
  const [color, setColor] = useState(COLORS[1]);
  const box = useRef<View>(null);
  const drawing = useRef<Stroke | null>(null);

  const toPct = useCallback((e: any) => {
    const x = e.nativeEvent.locationX ?? e.nativeEvent.offsetX ?? 0;
    const y = e.nativeEvent.locationY ?? e.nativeEvent.offsetY ?? 0;
    return { x: Math.max(0, Math.min(100, (x / W) * 100)), y: Math.max(0, Math.min(100, (y / H) * 100)) };
  }, []);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        drawing.current = { color, points: [toPct(e)] };
        setStrokes([...strokes, drawing.current]);
      },
      onPanResponderMove: (e) => {
        if (!drawing.current) return;
        drawing.current.points.push(toPct(e));
        setStrokes([...strokes.slice(0, -1), drawing.current]);
      },
      onPanResponderRelease: () => {
        drawing.current = null;
      },
    })
  ).current;

  return (
    <View>
      <View
        ref={box as any}
        {...pan.panHandlers}
        style={styles.pad}
        onLayout={() => {}}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          {strokes.map((s, i) =>
            s.points.length > 1 ? (
              <Polyline
                key={i}
                points={s.points.map((p) => `${p.x},${p.y}`).join(" ")}
                stroke={s.color}
                strokeWidth={1.6}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ) : (
              <Path key={i} d={`M ${s.points[0]?.x ?? 0} ${s.points[0]?.y ?? 0} l 0.01 0`} stroke={s.color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
            )
          )}
        </Svg>
        {strokes.length === 0 && (
          <View style={styles.hint} pointerEvents="none">
            <Text style={styles.hintText}>Draw the crime with your finger</Text>
          </View>
        )}
      </View>
      <View style={styles.palette}>
        {COLORS.map((col) => (
          <Chip key={col} label="" color={col} selected={color === col} onPress={() => setColor(col)} />
        ))}
        <Chip label="Undo" onPress={() => setStrokes(strokes.slice(0, -1))} />
        <Chip label="Clear" onPress={() => setStrokes([])} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { height: 220, backgroundColor: "#fff", borderRadius: 16, borderWidth: 2, borderColor: C.line, overflow: "hidden" },
  hint: { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" },
  hintText: { fontFamily: "SpaceGrotesk", fontWeight: "700", color: "#B9A98F", fontSize: 15 },
  palette: { flexDirection: "row", flexWrap: "wrap", marginTop: 10, alignItems: "center" },
});
