import React from "react";
import { Svg, Circle, Path, Rect, Ellipse } from "react-native-svg";
import type { Friend } from "@/data/friends";

export type Mood = "neutral" | "happy" | "smug" | "angry" | "sad" | "shocked";

// Faces are drawn in code — every friend has their own.
export function Avatar({
  friend,
  size = 56,
  mood = "neutral",
  ring,
}: {
  friend: Pick<Friend, "color" | "skin" | "hairStyle" | "hairColor" | "accessory" | "name">;
  size?: number;
  mood?: Mood;
  ring?: string;
}) {
  const c = size / 2;
  const faceR = size * 0.30;
  const faceY = c + size * 0.04;
  const eyeY = faceY - faceR * 0.15;
  const eyeDX = faceR * 0.42;
  const mouthY = faceY + faceR * 0.45;

  const hair = (() => {
    const hc = friend.hairColor;
    switch (friend.hairStyle) {
      case "crop":
        return <Path d={`M ${c - faceR} ${faceY - faceR * 0.55} A ${faceR} ${faceR} 0 0 1 ${c + faceR} ${faceY - faceR * 0.55} L ${c + faceR} ${faceY - faceR * 0.95} A ${faceR * 1.15} ${faceR * 1.15} 0 0 0 ${c - faceR} ${faceY - faceR * 0.95} Z`} fill={hc} />;
      case "bun":
        return (
          <>
            <Path d={`M ${c - faceR} ${faceY - faceR * 0.4} A ${faceR} ${faceR} 0 0 1 ${c + faceR} ${faceY - faceR * 0.4} L ${c + faceR} ${faceY - faceR} A ${faceR * 1.2} ${faceR * 1.2} 0 0 0 ${c - faceR} ${faceY - faceR} Z`} fill={hc} />
            <Circle cx={c} cy={faceY - faceR * 1.05} r={faceR * 0.42} fill={hc} />
          </>
        );
      case "long":
        return (
          <>
            <Path d={`M ${c - faceR * 1.25} ${faceY + faceR * 1.4} L ${c - faceR * 1.25} ${faceY - faceR * 0.7} A ${faceR * 1.25} ${faceR * 1.25} 0 0 1 ${c + faceR * 1.25} ${faceY - faceR * 0.7} L ${c + faceR * 1.25} ${faceY + faceR * 1.4} Z`} fill={hc} />
            <Circle cx={c} cy={faceY} r={faceR} fill={friend.skin} />
          </>
        );
      case "curly":
        return (
          <>
            {[-0.85, -0.45, 0, 0.45, 0.85].map((dx) => (
              <Circle key={dx} cx={c + dx * faceR} cy={faceY - faceR * 0.75} r={faceR * 0.38} fill={hc} />
            ))}
          </>
        );
      case "cap":
        return (
          <>
            <Path d={`M ${c - faceR} ${faceY - faceR * 0.35} A ${faceR} ${faceR} 0 0 1 ${c + faceR} ${faceY - faceR * 0.35} L ${c + faceR} ${faceY - faceR * 0.9} A ${faceR * 1.15} ${faceR * 1.15} 0 0 0 ${c - faceR} ${faceY - faceR * 0.9} Z`} fill={hc} />
            <Rect x={c - faceR * 1.05} y={faceY - faceR * 0.45} width={faceR * 2.1} height={faceR * 0.28} rx={faceR * 0.14} fill={hc} />
          </>
        );
      case "bob":
        return (
          <>
            <Path d={`M ${c - faceR * 1.15} ${faceY + faceR * 0.8} L ${c - faceR * 1.15} ${faceY - faceR * 0.6} A ${faceR * 1.15} ${faceR * 1.15} 0 0 1 ${c + faceR * 1.15} ${faceY - faceR * 0.6} L ${c + faceR * 1.15} ${faceY + faceR * 0.8} Z`} fill={hc} />
            <Circle cx={c} cy={faceY} r={faceR} fill={friend.skin} />
            <Path d={`M ${c - faceR} ${faceY - faceR * 0.08} A ${faceR} ${faceR} 0 0 1 ${c + faceR} ${faceY - faceR * 0.08} L ${c + faceR * 0.6} ${faceY - faceR * 0.45} A ${faceR * 0.72} ${faceR * 0.72} 0 0 0 ${c - faceR * 0.6} ${faceY - faceR * 0.45} Z`} fill={hc} />
          </>
        );
      case "ponytail":
        return (
          <>
            <Path d={`M ${c - faceR} ${faceY - faceR * 0.4} A ${faceR} ${faceR} 0 0 1 ${c + faceR} ${faceY - faceR * 0.4} L ${c + faceR} ${faceY - faceR} A ${faceR * 1.2} ${faceR * 1.2} 0 0 0 ${c - faceR} ${faceY - faceR} Z`} fill={hc} />
            <Circle cx={c + faceR * 1.05} cy={faceY - faceR * 0.5} r={faceR * 0.35} fill={hc} />
          </>
        );
      default:
        return null; // bald
    }
  })();

  const eyes = (() => {
    const r = mood === "shocked" ? faceR * 0.16 : faceR * 0.11;
    const base = (
      <>
        <Circle cx={c - eyeDX} cy={eyeY} r={r} fill="#241B2E" />
        <Circle cx={c + eyeDX} cy={eyeY} r={r} fill="#241B2E" />
      </>
    );
    if (mood === "angry")
      return (
        <>
          {base}
          <Path d={`M ${c - eyeDX - r * 1.6} ${eyeY - r * 2.2} L ${c - eyeDX + r * 1.4} ${eyeY - r * 1.2}`} stroke="#241B2E" strokeWidth={size * 0.025} strokeLinecap="round" />
          <Path d={`M ${c + eyeDX + r * 1.6} ${eyeY - r * 2.2} L ${c + eyeDX - r * 1.4} ${eyeY - r * 1.2}`} stroke="#241B2E" strokeWidth={size * 0.025} strokeLinecap="round" />
        </>
      );
    if (mood === "smug")
      return (
        <>
          <Path d={`M ${c - eyeDX - r * 1.3} ${eyeY - r * 0.8} A ${r * 1.5} ${r * 0.9} 0 0 1 ${c - eyeDX + r * 1.3} ${eyeY - r * 0.8}`} stroke="#241B2E" strokeWidth={size * 0.028} fill="none" strokeLinecap="round" />
          <Path d={`M ${c + eyeDX - r * 1.3} ${eyeY - r * 0.8} A ${r * 1.5} ${r * 0.9} 0 0 0 ${c + eyeDX + r * 1.3} ${eyeY - r * 0.8}`} stroke="#241B2E" strokeWidth={size * 0.028} fill="none" strokeLinecap="round" />
        </>
      );
    return base;
  })();

  const mouth = (() => {
    const w = faceR * 0.5;
    switch (mood) {
      case "happy":
        return <Path d={`M ${c - w} ${mouthY} A ${w} ${w * 0.8} 0 0 0 ${c + w} ${mouthY}`} stroke="#241B2E" strokeWidth={size * 0.03} fill="none" strokeLinecap="round" />;
      case "smug":
        return <Path d={`M ${c - w * 0.4} ${mouthY + faceR * 0.1} Q ${c + w * 0.2} ${mouthY + faceR * 0.32} ${c + w} ${mouthY - faceR * 0.05}`} stroke="#241B2E" strokeWidth={size * 0.03} fill="none" strokeLinecap="round" />;
      case "angry":
        return <Path d={`M ${c - w * 0.7} ${mouthY + faceR * 0.25} A ${w * 0.7} ${w * 0.5} 0 0 1 ${c + w * 0.7} ${mouthY + faceR * 0.25}`} stroke="#241B2E" strokeWidth={size * 0.03} fill="none" strokeLinecap="round" />;
      case "sad":
        return <Path d={`M ${c - w * 0.7} ${mouthY + faceR * 0.2} A ${w * 0.7} ${w * 0.5} 0 0 0 ${c + w * 0.7} ${mouthY + faceR * 0.2}`} stroke="#241B2E" strokeWidth={size * 0.03} fill="none" strokeLinecap="round" />;
      case "shocked":
        return <Ellipse cx={c} cy={mouthY + faceR * 0.1} rx={faceR * 0.22} ry={faceR * 0.28} fill="#241B2E" />;
      default:
        return <Path d={`M ${c - w * 0.6} ${mouthY} Q ${c} ${mouthY + faceR * 0.22} ${c + w * 0.6} ${mouthY}`} stroke="#241B2E" strokeWidth={size * 0.03} fill="none" strokeLinecap="round" />;
    }
  })();

  const accessory = (() => {
    switch (friend.accessory) {
      case "glasses":
        return (
          <>
            <Circle cx={c - eyeDX} cy={eyeY} r={faceR * 0.34} stroke="#241B2E" strokeWidth={size * 0.03} fill="rgba(255,255,255,0.14)" />
            <Circle cx={c + eyeDX} cy={eyeY} r={faceR * 0.34} stroke="#241B2E" strokeWidth={size * 0.03} fill="rgba(255,255,255,0.14)" />
            <Path d={`M ${c - eyeDX + faceR * 0.34} ${eyeY} L ${c + eyeDX - faceR * 0.34} ${eyeY}`} stroke="#241B2E" strokeWidth={size * 0.03} />
          </>
        );
      case "glasses-round":
        return (
          <>
            <Circle cx={c - eyeDX} cy={eyeY} r={faceR * 0.4} stroke="#241B2E" strokeWidth={size * 0.022} fill="rgba(255,255,255,0.10)" />
            <Circle cx={c + eyeDX} cy={eyeY} r={faceR * 0.4} stroke="#241B2E" strokeWidth={size * 0.022} fill="rgba(255,255,255,0.10)" />
            <Path d={`M ${c - eyeDX + faceR * 0.4} ${eyeY} L ${c + eyeDX - faceR * 0.4} ${eyeY}`} stroke="#241B2E" strokeWidth={size * 0.022} />
          </>
        );
      case "earring":
        return (
          <>
            <Circle cx={c - faceR * 0.98} cy={faceY + faceR * 0.25} r={size * 0.045} fill="#FFC53D" />
            <Circle cx={c + faceR * 0.98} cy={faceY + faceR * 0.25} r={size * 0.045} fill="#FFC53D" />
          </>
        );
      case "beanie":
        return <Rect x={c - faceR * 1.05} y={faceY - faceR * 1.15} width={faceR * 2.1} height={faceR * 0.5} rx={faceR * 0.25} fill={friend.hairColor} />;
      case "headband":
        return <Path d={`M ${c - faceR} ${faceY - faceR * 0.75} A ${faceR * 1.05} ${faceR * 1.05} 0 0 1 ${c + faceR} ${faceY - faceR * 0.75}`} stroke="#E8402A" strokeWidth={size * 0.07} fill="none" />;
      default:
        return null;
    }
  })();

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={c} cy={c} r={c - (ring ? size * 0.045 : 0)} fill={friend.color} stroke={ring ?? "none"} strokeWidth={ring ? size * 0.045 : 0} />
      <Circle cx={c} cy={faceY} r={faceR} fill={friend.skin} />
      {friend.hairStyle !== "long" && friend.hairStyle !== "bob" && hair}
      {eyes}
      {mouth}
      {accessory}
    </Svg>
  );
}
