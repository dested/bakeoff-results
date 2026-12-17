import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { ReenactmentSceneId } from '../data/types';
import { Colors } from '../theme/tokens';

export const WoodenGavel: React.FC<{ size?: number }> = ({ size = 120 }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    {/* Handle */}
    <G transform="translate(60 56) rotate(-32)">
      <Rect x="-5" y="6" width="11" height="58" rx="5" fill="#683319" stroke={Colors.ink} strokeWidth={3} />
      <Rect x="-4" y="20" width="9" height="5" rx="2" fill={Colors.brass} />
      <Rect x="-4" y="53" width="9" height="6" rx="2" fill={Colors.brass} />
      {/* Gavel Head */}
      <Rect x="-32" y="-19" width="64" height="29" rx="7" fill="#7C3F20" stroke={Colors.ink} strokeWidth={3.2} />
      {/* Brass bands */}
      <Rect x="-22" y="-19" width="7" height="29" fill={Colors.brass} stroke={Colors.ink} strokeWidth={2} />
      <Rect x="15" y="-19" width="7" height="29" fill={Colors.brass} stroke={Colors.ink} strokeWidth={2} />
      {/* Caps */}
      <Rect x="-36" y="-21" width="8" height="33" rx="3.5" fill="#47200E" stroke={Colors.ink} strokeWidth={2.5} />
      <Rect x="28" y="-21" width="8" height="33" rx="3.5" fill="#47200E" stroke={Colors.ink} strokeWidth={2.5} />
      <Rect x="-12" y="-13" width="24" height="4" rx="2" fill="#B76D45" opacity={0.7} />
    </G>
  </Svg>
);

export const SoundingBlock: React.FC<{ width?: number }> = ({ width = 120 }) => (
  <Svg width={width} height={width * 0.28} viewBox="0 0 120 34">
    <Rect x="8" y="16" width="104" height="14" rx="6" fill="#3D1B0B" stroke={Colors.ink} strokeWidth={3} />
    <Rect x="18" y="6" width="84" height="12" rx="5" fill="#6E361B" stroke={Colors.ink} strokeWidth={3} />
    <Rect x="26" y="10" width="68" height="3.5" rx="1.7" fill={Colors.brass} />
  </Svg>
);

export const CourtSeal: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Circle cx="40" cy="40" r="37" fill={Colors.crimson} stroke={Colors.ink} strokeWidth={3} />
    <Circle cx="40" cy="40" r="30" fill={Colors.parchment} stroke={Colors.brass} strokeWidth={3.2} />
    <Circle cx="40" cy="40" r="24" fill="none" stroke={Colors.ink} strokeWidth={1.4} strokeDasharray="3 3" />
    {/* Mini gavel + fry emblem */}
    <Path d="M 27 48 Q 35 41 43 45 Q 50 48 54 43" fill="none" stroke={Colors.brass} strokeWidth={4} strokeLinecap="round" />
    <G transform="translate(40 34) rotate(-28)">
      <Rect x="-2.5" y="2" width="5" height="20" rx="2" fill="#5D2D16" stroke={Colors.ink} strokeWidth={1.6} />
      <Rect x="-12" y="-7" width="24" height="11" rx="3" fill="#7C3F20" stroke={Colors.ink} strokeWidth={2} />
      <Rect x="-7" y="-7" width="3" height="11" fill={Colors.brass} />
      <Rect x="4" y="-7" width="3" height="11" fill={Colors.brass} />
    </G>
  </Svg>
);

/**
 * Chief Justice Biscuit — dignified courtroom beagle in a powdered wig!
 */
export const JudgeBiscuit: React.FC<{ size?: number }> = ({ size = 76 }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Circle cx="50" cy="50" r="46" fill={Colors.brassLight} stroke={Colors.ink} strokeWidth={3} />
    {/* Robe */}
    <Path d="M 16 96 Q 22 72 50 70 Q 78 72 84 96 Z" fill={Colors.ink} />
    <Path d="M 42 71 L 50 86 L 58 71 Z" fill="#FFF" />
    {/* Powdered wig curls */}
    <G fill="#FBF8F1" stroke={Colors.ink} strokeWidth={2.2}>
      <Circle cx="24" cy="42" r="9" />
      <Circle cx="76" cy="42" r="9" />
      <Circle cx="22" cy="55" r="8" />
      <Circle cx="78" cy="55" r="8" />
      <Circle cx="34" cy="24" r="10" />
      <Circle cx="50" cy="20" r="11" />
      <Circle cx="66" cy="24" r="10" />
    </G>
    {/* Beagle ears peeking out */}
    <Ellipse cx="28" cy="56" rx="7" ry="13" fill="#9E6236" stroke={Colors.ink} strokeWidth={2.2} />
    <Ellipse cx="72" cy="56" rx="7" ry="13" fill="#9E6236" stroke={Colors.ink} strokeWidth={2.2} />
    {/* Face */}
    <Circle cx="50" cy="50" r="21" fill="#D49A6A" stroke={Colors.ink} strokeWidth={2.4} />
    {/* White snout patch */}
    <Ellipse cx="50" cy="57" rx="12" ry="9" fill="#FFF8EE" />
    {/* Stern monocle / spectacles */}
    <Circle cx="42" cy="47" r="6" fill="none" stroke={Colors.brassDark} strokeWidth={2.2} />
    <Circle cx="58" cy="47" r="6" fill="none" stroke={Colors.brassDark} strokeWidth={2.2} />
    <Line x1="48" y1="47" x2="52" y2="47" stroke={Colors.brassDark} strokeWidth={2} />
    {/* Eyes */}
    <Circle cx="42" cy="47" r="2.6" fill={Colors.ink} />
    <Circle cx="58" cy="47" r="2.6" fill={Colors.ink} />
    {/* Nose & dignified expression */}
    <Ellipse cx="50" cy="55" rx="4" ry="2.8" fill={Colors.ink} />
    <Path d="M 44 62 Q 50 60 56 62" fill="none" stroke={Colors.ink} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

/**
 * Custom illustrated forensic Polaroid artwork for Web Camera Reenactments & Seed Exhibits!
 */
export const ReenactmentArt: React.FC<{ sceneId: ReenactmentSceneId; width?: number; height?: number }> = ({
  sceneId,
  width = 280,
  height = 175,
}) => {
  switch (sceneId) {
    case 'empty_fries':
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#EDE2C8" />
          {/* Diner checkered mat */}
          <Rect x="0" y="122" width="280" height="53" fill="#D7B892" />
          <Line x1="0" y1="122" x2="280" y2="122" stroke={Colors.ink} strokeWidth={2.5} />
          {/* Red fry basket */}
          <Polygon points="68,78 212,78 198,144 82,144" fill={Colors.crimson} stroke={Colors.ink} strokeWidth={3} />
          <Polygon points="76,84 204,84 195,126 85,126" fill="#FBF5E6" stroke={Colors.ink} strokeWidth={2} />
          {/* One lonely tiny fry left behind */}
          <Rect x="130" y="96" width="28" height="8" rx="4" transform="rotate(-14 144 100)" fill="#EAB43B" stroke={Colors.ink} strokeWidth={2} />
          {/* Forensic dashed outline of the STOLEN giant curly fry */}
          <Path
            d="M 102 68 Q 124 22 152 46 Q 178 68 194 28"
            fill="none"
            stroke={Colors.crimson}
            strokeWidth={4}
            strokeDasharray="7 5"
            strokeLinecap="round"
          />
          {/* Forensic evidence tent #1 */}
          <Polygon points="214,114 238,114 244,148 208,148" fill={Colors.highlighter} stroke={Colors.ink} strokeWidth={2.5} />
          <SvgText x="226" y="138" textAnchor="middle" fontSize="18" fontWeight="900" fill={Colors.ink}>1</SvgText>
          <SvgText x="140" y="38" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={Colors.crimson}>MISSING CURLY FRY (EST. 4.2 IN)</SvgText>
        </Svg>
      );

    case 'fry_tribute':
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#E3F2EE" />
          <Rect x="0" y="128" width="280" height="47" fill="#C4DFD8" />
          {/* Radiant sunbeams */}
          <G stroke={Colors.brass} strokeWidth={3} opacity={0.6}>
            <Line x1="140" y1="12" x2="140" y2="30" />
            <Line x1="78" y1="24" x2="90" y2="40" />
            <Line x1="202" y1="24" x2="190" y2="40" />
          </G>
          {/* Glorious overflowing fries! */}
          <G fill="#F7C948" stroke={Colors.ink} strokeWidth={2.5}>
            <Rect x="98" y="38" width="14" height="62" rx="5" transform="rotate(-14 105 68)" />
            <Rect x="116" y="28" width="14" height="70" rx="5" transform="rotate(-6 123 64)" />
            <Rect x="134" y="24" width="15" height="74" rx="5" />
            <Rect x="152" y="30" width="14" height="68" rx="5" transform="rotate(8 159 64)" />
            <Rect x="168" y="40" width="14" height="60" rx="5" transform="rotate(16 175 68)" />
          </G>
          {/* Red carton */}
          <Polygon points="84,82 196,82 184,148 96,148" fill={Colors.crimson} stroke={Colors.ink} strokeWidth={3} />
          <Circle cx="140" cy="116" r="15" fill={Colors.highlighter} stroke={Colors.ink} strokeWidth={2} />
          {/* Dipping sauce cup */}
          <Polygon points="204,116 244,116 239,146 209,146" fill="#FFF" stroke={Colors.ink} strokeWidth={2.5} />
          <Ellipse cx="224" cy="116" rx="20" ry="6" fill="#E65A38" stroke={Colors.ink} strokeWidth={2} />
          <SvgText x="140" y="166" textAnchor="middle" fontSize="11" fontWeight="900" fill={Colors.tealDark}>PEACE OFFERING • EXTRA CRISPY</SvgText>
        </Svg>
      );

    case 'charger_hostage':
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#E4E9F0" />
          {/* Wall outlet */}
          <Rect x="34" y="42" width="44" height="68" rx="6" fill="#FAF7F0" stroke={Colors.ink} strokeWidth={2.5} />
          <Rect x="47" y="54" width="4" height="10" fill={Colors.ink} />
          <Rect x="61" y="54" width="4" height="10" fill={Colors.ink} />
          {/* White fast-charge brick */}
          <Rect x="64" y="56" width="34" height="30" rx="5" fill="#FFF" stroke={Colors.ink} strokeWidth={2.5} />
          {/* Braided cable snaking across couch */}
          <Path d="M 98 71 C 142 71 124 128 175 124 C 216 121 210 78 242 84" fill="none" stroke={Colors.ink} strokeWidth={9} strokeLinecap="round" />
          <Path d="M 98 71 C 142 71 124 128 175 124 C 216 121 210 78 242 84" fill="none" stroke="#F8F5EE" strokeWidth={5} strokeDasharray="5 4" strokeLinecap="round" />
          {/* Red evidence circle */}
          <Circle cx="170" cy="118" r="32" fill="none" stroke={Colors.crimson} strokeWidth={3.5} strokeDasharray="6 4" />
          <Rect x="122" y="18" width="136" height="24" rx="4" fill={Colors.crimson} />
          <SvgText x="190" y="34" textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFF">MISSING SINCE MARCH</SvgText>
        </Svg>
      );

    case 'shower_omw':
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#DCE9EE" />
          {/* Bathroom steam clouds */}
          <Circle cx="58" cy="48" r="24" fill="#FFF" opacity={0.65} />
          <Circle cx="84" cy="42" r="28" fill="#FFF" opacity={0.65} />
          <Circle cx="218" cy="54" r="26" fill="#FFF" opacity={0.65} />
          {/* Phone screen showing "OMW!" */}
          <Rect x="92" y="22" width="96" height="134" rx="14" fill={Colors.ink} />
          <Rect x="98" y="32" width="84" height="114" rx="8" fill="#FBF8F1" />
          <Rect x="108" y="54" width="66" height="28" rx="10" fill="#2B7CE9" />
          <SvgText x="141" y="72" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFF">OMW!! 5 min</SvgText>
          <Rect x="104" y="96" width="72" height="32" rx="6" fill={Colors.crimsonTint} stroke={Colors.crimson} strokeWidth={1.8} />
          <SvgText x="140" y="111" textAnchor="middle" fontSize="9" fontWeight="800" fill={Colors.crimson}>GPS: STILL HOME</SvgText>
          <SvgText x="140" y="123" textAnchor="middle" fontSize="8" fontWeight="700" fill={Colors.inkSoft}>HUMIDITY: 98%</SvgText>
        </Svg>
      );

    case 'aux_crime':
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#221B18" />
          <Rect x="32" y="24" width="216" height="126" rx="14" fill="#322722" stroke={Colors.brass} strokeWidth={2.5} />
          <SvgText x="140" y="52" textAnchor="middle" fontSize="12" fontWeight="800" fill={Colors.brassLight}>NOW SKIPPING ANTHEM...</SvgText>
          {/* Progress bar stuck right before bridge */}
          <Rect x="54" y="74" width="172" height="10" rx="5" fill="#4D3E37" />
          <Rect x="54" y="74" width="128" height="10" rx="5" fill={Colors.crimson} />
          <Circle cx="182" cy="79" r="7" fill={Colors.highlighter} stroke={Colors.ink} strokeWidth={2} />
          <SvgText x="140" y="108" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FAF4E6">2:14 — 3 SECONDS BEFORE CHORUS</SvgText>
          <Rect x="94" y="118" width="92" height="22" rx="11" fill={Colors.crimson} />
          <SvgText x="140" y="133" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFF">VIBE FELONY</SvgText>
        </Svg>
      );

    case 'last_slice':
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#F2E4CE" />
          {/* Open pizza box */}
          <Rect x="56" y="22" width="168" height="132" rx="6" fill="#E3C399" stroke={Colors.ink} strokeWidth={3} />
          <Rect x="68" y="34" width="144" height="108" rx="4" fill="#F7E8CF" stroke={Colors.ink} strokeWidth={2} />
          {/* Grease ghost circle */}
          <Circle cx="140" cy="88" r="44" fill="#EAD0A8" />
          {/* Dashed triangle where last slice used to be */}
          <Polygon points="140,88 182,70 166,124" fill="none" stroke={Colors.crimson} strokeWidth={3} strokeDasharray="5 4" />
          <SvgText x="140" y="20" textAnchor="middle" fontSize="11" fontWeight="900" fill={Colors.crimson}>FINAL SLICE • ZERO POLL TAKEN</SvgText>
        </Svg>
      );

    case 'read_receipt':
    default:
      return (
        <Svg width={width} height={height} viewBox="0 0 280 175">
          <Rect width="280" height="175" fill="#F3ECE0" />
          <Rect x="28" y="26" width="224" height="122" rx="12" fill="#FFF" stroke={Colors.ink} strokeWidth={2.5} />
          <Rect x="44" y="42" width="150" height="30" rx="12" fill="#2B7CE9" />
          <SvgText x="119" y="61" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFF">Brunch at 12:30? 👀</SvgText>
          <SvgText x="192" y="88" textAnchor="end" fontSize="11" fontWeight="900" fill={Colors.crimson}>✓✓ Read 11:42 AM</SvgText>
          <Rect x="44" y="102" width="192" height="32" rx="8" fill={Colors.highlighterSoft} stroke={Colors.ink} strokeWidth={1.8} />
          <SvgText x="140" y="122" textAnchor="middle" fontSize="11" fontWeight="800" fill={Colors.ink}>POSTED LATTE STORY AT 11:46 AM</SvgText>
        </Svg>
      );
  }
};
