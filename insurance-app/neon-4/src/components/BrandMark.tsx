import React from 'react';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';

interface BrandMarkProps {
  size?: number;
  variant?: 'dark' | 'light';
}

// Bespoke Harbor & Pine emblem: Northwoods pine inside a warm harbor arch over calm lake ripples.
// Zero blue shields.
export function BrandMark({ size = 36, variant = 'dark' }: BrandMarkProps) {
  const isDarkBg = variant === 'dark';
  const bgFill = isDarkBg ? '#16302B' : '#FAF6EE';
  const borderStroke = isDarkBg ? '#E5B971' : '#16302B';
  const pineFill = isDarkBg ? '#FAF6EE' : '#16302B';
  const archStroke = isDarkBg ? '#E5B971' : '#9C6F1E';
  const waterStroke = isDarkBg ? '#8BB6A5' : '#2D5F4C';

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Rect
        x="2"
        y="2"
        width="96"
        height="96"
        rx="22"
        fill={bgFill}
        stroke={borderStroke}
        strokeOpacity={isDarkBg ? 0.35 : 0.22}
        strokeWidth="2.5"
      />
      <Circle cx="50" cy="40" r="19" fill={archStroke} fillOpacity={0.16} />
      <Path
        d="M 24 64 L 24 42 A 26 26 0 0 1 76 42 L 76 64"
        fill="none"
        stroke={archStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <Polygon points="50,18 37,38 63,38" fill={pineFill} />
      <Polygon points="50,28 33,50 67,50" fill={pineFill} />
      <Polygon points="50,39 30,62 70,62" fill={pineFill} />
      <Rect x="47.5" y="60" width="5" height="6.5" rx="1.2" fill={archStroke} />
      <Line
        x1="50"
        y1="21"
        x2="50"
        y2="61"
        stroke={bgFill}
        strokeWidth="1.3"
        strokeOpacity={0.32}
      />
      <Rect x="20" y="66.5" width="60" height="3" rx="1.5" fill={archStroke} />
      <Rect x="27" y="73" width="46" height="2.4" rx="1.2" fill={waterStroke} />
      <Rect x="34" y="79" width="32" height="2.2" rx="1.1" fill={waterStroke} fillOpacity={0.62} />
    </Svg>
  );
}
