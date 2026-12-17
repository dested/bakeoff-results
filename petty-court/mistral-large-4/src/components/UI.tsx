import React from "react";
import { Pressable, View, Text, StyleSheet, ViewStyle, TextStyle, ActivityIndicator } from "react-native";
import { C, F, radius } from "@/theme";
import * as Haptics from "@/haptics";
import * as Sfx from "@/sfx";

export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Title({ children, size = 34, color = C.card, style }: { children: React.ReactNode; size?: number; color?: string; style?: TextStyle }) {
  return <Text style={[{ fontFamily: F.display, fontSize: size, color, letterSpacing: 0.5 }, style]}>{children}</Text>;
}

export function Body({ children, size = 15, color = C.ink, style, bold }: { children: React.ReactNode; size?: number; color?: string; style?: TextStyle; bold?: boolean }) {
  return <Text style={[{ fontFamily: F.body, fontSize: size, color, fontWeight: bold ? "700" : "500" }, style]}>{children}</Text>;
}

export function BigButton({
  label,
  onPress,
  color = C.red,
  textColor = C.card,
  testID,
  disabled,
  icon,
  small,
}: {
  label: string;
  onPress?: () => void;
  color?: string;
  textColor?: string;
  testID?: string;
  disabled?: boolean;
  icon?: string;
  small?: boolean;
}) {
  return (
    <Pressable
      data-film={testID}
      testID={testID}
      disabled={disabled}
      onPress={() => {
        Haptics.tap();
        Sfx.play("pop");
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.bigBtn,
        { backgroundColor: color, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.965 : 1 }] },
        small && { paddingVertical: 12, paddingHorizontal: 18 },
      ]}
    >
      <Text style={[styles.bigBtnText, { color: textColor, fontSize: small ? 16 : 20 }]}>
        {icon ? `${icon}  ` : ""}
        {label}
      </Text>
    </Pressable>
  );
}

export function GhostButton({ label, onPress, testID, color = C.card }: { label: string; onPress?: () => void; testID?: string; color?: string }) {
  return (
    <Pressable
      data-film={testID}
      testID={testID}
      onPress={() => {
        Haptics.tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.ghostBtn,
        { borderColor: color, transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}
    >
      <Text style={[styles.ghostBtnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, pad = 16 }: { children: React.ReactNode; style?: ViewStyle; pad?: number }) {
  return <View style={[styles.card, { padding: pad }, style]}>{children}</View>;
}

export function Chip({
  label,
  selected,
  onPress,
  testID,
  color,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
  color?: string;
}) {
  return (
    <Pressable
      data-film={testID}
      testID={testID}
      onPress={() => {
        Haptics.pop();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? (color ?? C.red) : C.card,
          borderColor: selected ? (color ?? C.red) : C.line,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? C.card : C.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ children, color = C.gold, textColor = C.ink }: { children: React.ReactNode; color?: string; textColor?: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: color }]}>
      <Text style={[styles.pillText, { color: textColor }]}>{children}</Text>
    </View>
  );
}

export function Stamp({ text, color = C.red, size = 44, rotate = -8 }: { text: string; color?: string; size?: number; rotate?: number }) {
  return (
    <View
      style={{
        borderWidth: 4,
        borderColor: color,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 4,
        transform: [{ rotate: `${rotate}deg` }],
        backgroundColor: "rgba(255,246,233,0.06)",
      }}
    >
      <Text style={{ fontFamily: F.display, fontSize: size, color, letterSpacing: 2 }}>{text}</Text>
    </View>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export function Spinner() {
  return <ActivityIndicator color={C.gold} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  bigBtn: {
    borderRadius: radius.pill,
    paddingVertical: 18,
    paddingHorizontal: 26,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  bigBtnText: { fontFamily: F.display, fontSize: 20, letterSpacing: 0.5 },
  ghostBtn: {
    borderRadius: radius.pill,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderWidth: 2,
    alignItems: "center",
  },
  ghostBtnText: { fontFamily: F.body, fontWeight: "700", fontSize: 15 },
  card: {
    backgroundColor: C.card,
    borderRadius: radius.l,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  chip: {
    borderRadius: radius.pill,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderWidth: 2,
    margin: 4,
  },
  chipText: { fontFamily: F.body, fontWeight: "700", fontSize: 14 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  pillText: { fontFamily: F.body, fontWeight: "700", fontSize: 11, letterSpacing: 0.5 },
  sectionLabel: {
    fontFamily: F.body,
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 2,
    color: C.gold,
    marginBottom: 8,
    marginTop: 4,
  },
});
