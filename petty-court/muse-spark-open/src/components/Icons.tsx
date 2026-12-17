import Svg, { Path, Circle, Rect, G, Text as SvgText } from "react-native-svg";
import { View, Text } from "react-native";
import { T } from "../lib/theme";

export function GavelIcon({ size = 24, color = T.gold }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M14 2l6 6-9 9-6-6 9-9z" fill={color} opacity={0.9} />
      <Rect x="3" y="17" width="6" height="3" rx={1} fill={color} />
      <Path d="M8 14l2 2" stroke={T.bg} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

export function ScaleIcon({ size = 20, color = T.gold }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2v16" stroke={color} strokeWidth={1.6} />
      <Path d="M4 10l4 4 4-4" stroke={color} strokeWidth={1.5} fill="none" />
      <Path d="M12 10l4 4 4-4" stroke={color} strokeWidth={1.5} fill="none" />
      <Rect x="6" y="16" width={12} height={2} rx={1} fill={color} />
    </Svg>
  );
}

export function Avatar({ emoji, color, bg, size = 40 }: { emoji: string; color: string; bg: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: 1.5, borderColor: color + "55", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </View>
  );
}

export function Seal({ size = 80, guilty }: { size?: number; guilty: boolean }) {
  const c = guilty ? T.red : T.green;
  const bg = guilty ? T.redBg : T.greenBg;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: 2, borderColor: c, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-8deg" }] }}>
      <Text style={{ fontSize: size * 0.16, color: c, fontWeight: "900", letterSpacing: 1 }}>{guilty ? "GUILTY" : "NOT\nGUILTY"}</Text>
      <Text style={{ fontSize: size * 0.08, color: c, opacity: 0.7 }}>— PETTY COURT —</Text>
    </View>
  );
}
