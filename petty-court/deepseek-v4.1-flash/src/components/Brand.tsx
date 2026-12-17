import React, { useId } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import { C, F } from '@/theme';

export function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x="2" y="2" width="44" height="44" rx="13" fill={C.ink} />
      <Circle cx="24" cy="24" r="15.5" fill={C.butter} stroke={C.paper} strokeWidth="2" />
      <G stroke={C.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(11.5, 11.5) scale(1.04)">
        <Path d="M13.6 4.2l6.2 6.2-2.4 2.4-6.2-6.2z" />
        <Path d="M15.6 2.2l2 2M18.8 5.4l2 2M12.2 10.8L3.8 19.2" />
        <Path d="M10.5 20.5h10" />
      </G>
      <Circle cx="38" cy="10" r="4" fill={C.tomato} stroke={C.ink} strokeWidth="1.6" />
    </Svg>
  );
}

export function Wordmark({ size = 30, color = C.ink, dot = true }: { size?: number; color?: string; dot?: boolean }) {
  return (
    <Text
      style={{
        fontFamily: F.display,
        fontSize: size,
        lineHeight: size * 1.08,
        letterSpacing: size * -0.025,
        color,
      }}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      Misdemeanor{dot ? <Text style={{ color: C.tomato }}>.</Text> : null}
    </Text>
  );
}

export function CourtKicker({ light = false, style }: { light?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, style]}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.tomato }} />
      <Text
        style={{
          fontFamily: F.monoBold,
          fontSize: 9.5,
          letterSpacing: 1.5,
          color: light ? C.butter : C.inkSoft,
        }}
      >
        COURT OF PETTY CRIMES
      </Text>
    </View>
  );
}

export function JudgePigeon({ size = 140, wig = true }: { size?: number; wig?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Path d="M20 120 C22 93 40 82 60 82 C80 82 98 93 100 120 Z" fill="#7E95A9" />
      <Ellipse cx="60" cy="112" rx="24" ry="18" fill="#A9BBC8" />
      <Path d="M36 90 C46 100 74 100 84 90 L88 102 C74 111 46 111 32 102 Z" fill="#3C8170" />
      <Circle cx="44" cy="99" r="2.4" fill="#7B5EA7" opacity=".7" />
      <Circle cx="56" cy="103" r="2.2" fill="#7B5EA7" opacity=".6" />
      <Circle cx="68" cy="101" r="2.4" fill="#7B5EA7" opacity=".7" />
      <Path d="M28 120 L33 102 C44 91 76 91 87 102 L92 120 Z" fill={C.ink} />
      <Path d="M50 92 L60 104 L70 92 L66 113 H54 Z" fill={C.paperLight} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M55 96 L60 102 L65 96" fill="none" stroke={C.ink} strokeWidth="1.6" />
      <Circle cx="89" cy="112" r="3" fill={C.butter} stroke={C.ink} strokeWidth="1.4" />
      <Path d="M82 112 L76 109.5 M82 112 L76 114.5" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" />
      <Ellipse cx="60" cy="56" rx="31" ry="30" fill="#91A6B8" />
      <Ellipse cx="48" cy="70" rx="8" ry="5" fill="#EF8B6E" opacity=".55" />
      <Ellipse cx="72" cy="70" rx="8" ry="5" fill="#EF8B6E" opacity=".55" />
      {wig && (
        <G>
          <Path d="M31 45 C33 16 87 16 89 45 C77 35 43 35 31 45 Z" fill={C.paperLight} stroke={C.ink} strokeWidth="2.4" strokeLinejoin="round" />
          <Circle cx="42" cy="30" r="8" fill={C.paperLight} stroke={C.ink} strokeWidth="2.4" />
          <Circle cx="60" cy="24" r="9" fill={C.paperLight} stroke={C.ink} strokeWidth="2.4" />
          <Circle cx="78" cy="30" r="8" fill={C.paperLight} stroke={C.ink} strokeWidth="2.4" />
          <Circle cx="29" cy="56" r="13" fill={C.paperLight} stroke={C.ink} strokeWidth="2.4" />
          <Circle cx="91" cy="56" r="13" fill={C.paperLight} stroke={C.ink} strokeWidth="2.4" />
          <Path d="M33 45 C31 51 33 58 38 62" fill="none" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" />
          <Path d="M87 45 C89 51 87 58 82 62" fill="none" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" />
          <Path d="M54 26 C56 32 58 36 60 39 M66 26 C64 32 62 36 60 39" fill="none" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" />
        </G>
      )}
      <Circle cx="47.5" cy="56" r="7" fill={C.butter} stroke={C.ink} strokeWidth="2.2" />
      <Circle cx="72.5" cy="56" r="7" fill={C.butter} stroke={C.ink} strokeWidth="2.2" />
      <Circle cx="47.5" cy="56.5" r="2.8" fill={C.ink} />
      <Circle cx="72.5" cy="56.5" r="2.8" fill={C.ink} />
      <Circle cx="48.5" cy="55.4" r=".9" fill={C.paperLight} />
      <Circle cx="73.5" cy="55.4" r=".9" fill={C.paperLight} />
      <Path d="M39 50.5 L55 53.5" stroke={C.ink} strokeWidth="2.8" strokeLinecap="round" />
      <Path d="M81 50.5 L65 53.5" stroke={C.ink} strokeWidth="2.8" strokeLinecap="round" />
      <Ellipse cx="60" cy="63" rx="6" ry="3.6" fill={C.paperLight} stroke={C.ink} strokeWidth="1.8" />
      <Path d="M53 66 C55 62.5 65 62.5 67 66 L60 79 Z" fill={C.butter} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
      <Path d="M55.5 68.5 Q60 71 64.5 68.5" fill="none" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  );
}

export function SealMark({ size = 96, color = C.ink, accent = C.tomato, bg = 'transparent' }: { size?: number; color?: string; accent?: string; bg?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {bg !== 'transparent' && <Circle cx="50" cy="50" r="48" fill={bg} />}
      <Circle cx="50" cy="50" r="46" fill="none" stroke={color} strokeWidth="2.5" />
      <Circle cx="50" cy="50" r="40" fill="none" stroke={color} strokeWidth="1" strokeDasharray="2.5 3" />
      <Circle cx="50" cy="50" r="31" fill="none" stroke={color} strokeWidth="1.6" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x = 50 + Math.cos(rad) * 35.5;
        const y = 50 + Math.sin(rad) * 35.5;
        return <Path key={deg} d={`M${x} ${y - 2.6} L${x + 2.4} ${y} L${x} ${y + 2.6} L${x - 2.4} ${y} Z`} fill={accent} />;
      })}
      <G stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(29, 28) scale(1.75)">
        <Path d="M5 7h14M7 7l-3 6a3 3 0 0 0 6 0zM17 7l-3 6a3 3 0 0 0 6 0z" />
        <Path d="M12 3v18M8 21h8" />
      </G>
      <Circle cx="50" cy="16" r="2.2" fill={accent} />
    </Svg>
  );
}

export function PaperBackdrop({ tone = C.paper }: { tone?: string }) {
  const rawId = useId();
  const id = `dots${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
            <Circle cx="2" cy="2" r="1" fill={C.ink} opacity="0.055" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export function GavelStripe() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ height: 2, flex: 1, backgroundColor: C.ink }} />
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <G stroke={C.tomato} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Path d="M13.6 4.2l6.2 6.2-2.4 2.4-6.2-6.2z" />
          <Path d="M12.2 10.8L3.8 19.2M10.5 20.5h10" />
        </G>
      </Svg>
      <View style={{ height: 2, flex: 1, backgroundColor: C.ink }} />
    </View>
  );
}

export const brandTextStyles = StyleSheet.create({
  mono: { fontFamily: F.mono, fontSize: 11, letterSpacing: 1.2, color: C.inkSoft, textTransform: 'uppercase' },
});
