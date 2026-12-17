import React, { useRef, useState } from "react";
import { View, PanResponder, StyleSheet, Text, Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";
import { T } from "../lib/theme";

export function DoodlePad({ onPathsChange }: { onPathsChange: (paths: string[]) => void }) {
  const [paths, setPaths] = useState<string[]>([]);
  const [current, setCurrent] = useState("");

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        const p = `M${locationX} ${locationY}`;
        setCurrent(p);
      },
      onPanResponderMove: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        setCurrent((c) => c + ` L${locationX} ${locationY}`);
      },
      onPanResponderRelease: () => {
        if (current) {
          const next = [...paths, current];
          setPaths(next);
          onPathsChange(next);
        }
        setCurrent("");
      },
    })
  ).current;

  return (
    <View>
      <View style={styles.canvas} {...panResponder.panHandlers}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          {paths.map((d, i) => <Path key={i} d={d} stroke={T.gold} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          {current ? <Path d={current} stroke={T.gold} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </Svg>
        {paths.length === 0 && !current ? (
          <Text style={styles.hint}>Draw your evidence ✍️</Text>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        <Pressable onPress={() => { setPaths([]); setCurrent(""); onPathsChange([]); }} style={styles.clearBtn}>
          <Text style={{ color: T.textDim, fontWeight: "600", fontSize: 13 }}>Clear</Text>
        </Pressable>
        <Text style={{ color: T.textFaint, fontSize: 12, alignSelf: "center" }}>Finger-drawn evidence is admissible</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    height: 160,
    backgroundColor: T.bg2,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: T.border,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  hint: { color: T.textFaint, fontSize: 14 },
  clearBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: T.bg3 },
});
