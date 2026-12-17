import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect, Line, G } from 'react-native-svg';
import type { IconName } from '@/lib/types';

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 24, color = '#1C1712', strokeWidth = 2 }: Props) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  const strokeOnly = { stroke: 'none', fill: color };
  const body = (() => {
    switch (name) {
      case 'docket':
        return (
          <G {...common}>
            <Path d="M6 3h9l4 4v14H6z" />
            <Path d="M15 3v4h4" />
            <Path d="M9 11.5h6M9 15h6M9 18.5h3.5" />
          </G>
        );
      case 'gavel':
        return (
          <G {...common}>
            <Path d="M13.6 4.2l6.2 6.2-2.4 2.4-6.2-6.2z" />
            <Path d="M15.6 2.2l2 2M18.8 5.4l2 2M12.2 10.8L3.8 19.2" />
            <Path d="M10.5 20.5h10" />
          </G>
        );
      case 'folder':
        return (
          <G {...common}>
            <Path d="M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <Path d="M3 11h18" />
          </G>
        );
      case 'back':
        return (
          <G {...common}>
            <Path d="M14.5 5L7.5 12l7 7" />
          </G>
        );
      case 'close':
        return (
          <G {...common}>
            <Path d="M6 6l12 12M18 6L6 18" />
          </G>
        );
      case 'chevronRight':
        return (
          <G {...common}>
            <Path d="M9 5l7 7-7 7" />
          </G>
        );
      case 'check':
        return (
          <G {...common}>
            <Path d="M4.5 12.5l4.8 4.8L19.5 6.8" />
          </G>
        );
      case 'plus':
        return (
          <G {...common}>
            <Path d="M12 5v14M5 12h14" />
          </G>
        );
      case 'pen':
        return (
          <G {...common}>
            <Path d="M4 20l4.6-1L20 7.6a2.1 2.1 0 0 0-3-3L5.5 16z" />
            <Path d="M14.5 6l3.1 3.1M4 20l1.1-4.6" />
          </G>
        );
      case 'camera':
        return (
          <G {...common}>
            <Path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5L16 6.5h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
            <Circle cx="12" cy="12.5" r="3.2" />
          </G>
        );
      case 'quote':
        return (
          <G {...strokeOnly}>
            <Path d="M9.8 5.5C6.5 7.2 4.8 10 4.8 13.2V19h5.8v-6H8c.2-1.8 1.1-3.1 3-4zM19.4 5.5c-3.3 1.7-5 4.5-5 7.7V19h5.8v-6h-2.6c.2-1.8 1.1-3.1 3-4z" />
          </G>
        );
      case 'share':
        return (
          <G {...common}>
            <Path d="M12 15V3.5M8 7.5l4-4 4 4" />
            <Path d="M6.5 11H5.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
          </G>
        );
      case 'soundOn':
        return (
          <G {...common}>
            <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
            <Path d="M15.5 9a4 4 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2" />
          </G>
        );
      case 'soundOff':
        return (
          <G {...common}>
            <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
            <Path d="M16 9.5l5 5M21 9.5l-5 5" />
          </G>
        );
      case 'send':
        return (
          <G {...common}>
            <Path d="M21 3L3 10.2l7 2.9 2.9 7z" />
            <Path d="M10 13.1L21 3" />
          </G>
        );
      case 'shield':
        return (
          <G {...common}>
            <Path d="M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z" />
            <Path d="M8.5 12l2.5 2.5 4.5-5" />
          </G>
        );
      case 'sparkle':
        return (
          <G {...common}>
            <Path d="M11 3l1.8 5 5 1.8-5 1.8L11 16.6l-1.8-5-5-1.8 5-1.8z" />
            <Path d="M18.5 15l.9 2.2 2.1.8-2.1.8-.9 2.2-.9-2.2-2.1-.8 2.1-.8z" fill={color} />
          </G>
        );
      case 'clock':
        return (
          <G {...common}>
            <Circle cx="12" cy="12" r="8.5" />
            <Path d="M12 7.5V12l3 2" />
          </G>
        );
      case 'eye':
        return (
          <G {...common}>
            <Path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z" />
            <Circle cx="12" cy="12" r="3" />
          </G>
        );
      case 'scales':
        return (
          <G {...common}>
            <Path d="M12 3v18M7 21h10M5 7h14" />
            <Path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z" />
            <Circle cx="12" cy="3.4" r="1.2" fill={color} stroke="none" />
          </G>
        );
      case 'bell':
        return (
          <G {...common}>
            <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
            <Path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
          </G>
        );
      case 'refresh':
        return (
          <G {...common}>
            <Path d="M20 11a8 8 0 0 0-14.5-4M4 5v4h4M4 13a8 8 0 0 0 14.5 4M20 19v-4h-4" />
          </G>
        );
      case 'copy':
        return (
          <G {...common}>
            <Rect x="8.5" y="8.5" width="11" height="11" rx="2" />
            <Path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
          </G>
        );
      case 'download':
        return (
          <G {...common}>
            <Path d="M12 3.5v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15" />
          </G>
        );
      case 'vote':
        return (
          <G {...common}>
            <Path d="M4 12h16v8.5H4z" />
            <Path d="M8 12V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6" />
            <Path d="M9.5 9l1.8 1.8L15 7.2" />
          </G>
        );
      case 'image':
      case 'gallery':
        return (
          <G {...common}>
            <Rect x="3" y="4.5" width="18" height="15" rx="2.5" />
            <Circle cx="8.5" cy="10" r="1.7" />
            <Path d="M4 17l5-4.5 4 3.5 2.5-2 4.5 4" />
          </G>
        );
      case 'trash':
        return (
          <G {...common}>
            <Path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
          </G>
        );
      case 'undo':
        return (
          <G {...common}>
            <Path d="M8 5L4 9l4 4" />
            <Path d="M4 9h9.5a6 6 0 0 1 0 12H10" />
          </G>
        );
      case 'stamp':
        return (
          <G {...common}>
            <Path d="M6 16.5h12V20H6z" />
            <Path d="M8.5 16.5V14a3.5 3.5 0 0 1 1.7-3c1-.6 1.3-1.6 1.3-2.7a2.3 2.3 0 1 1 4.6 0c0 1.2-.8 2.1-1.5 2.9a4.2 4.2 0 0 0-1.2 2.8v2.5" />
          </G>
        );
      case 'fries':
        return (
          <G {...common}>
            <Path d="M8.5 10L6.6 4.8M11 10V3.5M13.5 10l.8-6.2M16 10l2-5" />
            <Path d="M6.5 10h11l-1.6 10.5H8.1z" />
            <Path d="M9.5 14.2q2.5 2.4 5 0" />
          </G>
        );
      case 'shower':
        return (
          <G {...common}>
            <Path d="M5 9.5a7 7 0 0 1 14 0" />
            <Path d="M12 9.5V3.5M5 9.5h14" />
            <Path d="M7.5 13v1.4M10.5 13.4v1.4M13.5 13v1.4M16.5 13.4v1.4M9 17.2v1.2M12 17.8v1.2M15 17.2v1.2" />
          </G>
        );
      case 'charger':
        return (
          <G {...common}>
            <Rect x="8" y="3.5" width="8" height="8" rx="2" />
            <Path d="M10.2 3.5V1.8M13.8 3.5V1.8M10 11.5v3a3 3 0 0 0 3 3h1a2.5 2.5 0 0 1 2.5 2.5v1.8" />
            <Path d="M12.6 5.3l-1.8 2.7h2.4l-1.8 2.7" />
          </G>
        );
      case 'leftovers':
        return (
          <G {...common}>
            <Path d="M5 9.5l2-4h10l2 4" />
            <Path d="M4.5 9.5h15v9.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5z" />
            <Path d="M8 14h8" />
            <Path d="M15.5 2.8l3.2 3.2M18.7 2.8l-3.2 3.2" />
          </G>
        );
      case 'ghost':
        return (
          <G {...common}>
            <Path d="M5 20V10a7 7 0 0 1 14 0v10l-2.3-1.7L14.4 20l-2.4-1.7L9.6 20 7.3 18.3z" />
            <Circle cx="9.5" cy="11" r="1" fill={color} stroke="none" />
            <Circle cx="14.5" cy="11" r="1" fill={color} stroke="none" />
            <Path d="M10 14.5q2 1.4 4 0" />
          </G>
        );
      case 'aux':
        return (
          <G {...common}>
            <Path d="M9 17.5V6l9-2v11" />
            <Circle cx="6.5" cy="17.5" r="2.5" />
            <Circle cx="15.5" cy="15" r="2.5" />
            <Path d="M18 4l2.5 2.5M20.5 4L18 6.5" />
          </G>
        );
      case 'dip':
        return (
          <G {...common}>
            <Path d="M7.5 12.5L9 4.8l4.2 4.3L15 4.4l2.2 8.1" />
            <Path d="M4 12.5h16c0 4.3-3.6 7.5-8 7.5s-8-3.2-8-7.5z" />
            <Path d="M8 21h8" />
          </G>
        );
      case 'spoiler':
        return (
          <G {...common}>
            <Path d="M4 5.5h16v11H12l-4.5 3.5v-3.5H4z" />
            <Path d="M12 8v3.7M12 14.4v.2" />
          </G>
        );
      case 'hoodie':
        return (
          <G {...common}>
            <Path d="M8.5 4.5L5 7 3 12l3.5 1.5L7.5 11v9h9v-9l1 2.5L21 12l-2-5-3.5-2.5" />
            <Path d="M8.5 4.5c1 2.2 2.2 3.2 3.5 3.2s2.5-1 3.5-3.2" />
            <Path d="M9.5 14.5h5V18h-5z" />
          </G>
        );
      case 'wifi':
        return (
          <G {...common}>
            <Path d="M3.5 9.5a13 13 0 0 1 17 0M6.5 13a8.5 8.5 0 0 1 11 0M9.5 16.5a4 4 0 0 1 5 0" />
            <Circle cx="12" cy="20" r="1.2" fill={color} stroke="none" />
          </G>
        );
      case 'dishes':
        return (
          <G {...common}>
            <Circle cx="10.5" cy="13.5" r="7" />
            <Circle cx="10.5" cy="13.5" r="3.4" />
            <Path d="M15.5 9.5l4-4M17 12l4.5-.4M15 6.5l.5-3.5" />
          </G>
        );
      case 'voice':
        return (
          <G {...common}>
            <Rect x="9" y="3" width="6" height="11" rx="3" />
            <Path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
          </G>
        );
      case 'lastbite':
        return (
          <G {...common}>
            <Path d="M4 11l15-5v11l-15 3z" />
            <Path d="M4 16l15-3M8 9.4V7M12 8V5.5M16 7V4.2" />
          </G>
        );
      case 'cancel':
        return (
          <G {...common}>
            <Rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
            <Path d="M3.5 10h17M8 3v4M16 3v4" />
            <Path d="M9.5 13.5l5 4M14.5 13.5l-5 4" />
          </G>
        );
      case 'replyall':
        return (
          <G {...common}>
            <Rect x="3" y="6.5" width="18" height="13" rx="2.5" />
            <Path d="M3.5 8.5L12 14.5l8.5-6" />
            <Path d="M7 3.5L4 6.5M17 3.5l3 3" />
          </G>
        );
      case 'brunch':
        return (
          <G {...common}>
            <Ellipse cx="12" cy="17.5" rx="8.5" ry="3" />
            <Path d="M3.5 17.5v-2c0-1.6 3.8-3 8.5-3s8.5 1.4 8.5 3v2" />
            <Path d="M5 13.5c0-1.5 3.1-2.7 7-2.7s7 1.2 7 2.7" />
            <Path d="M8 8.2c1-1.7 2.6-2.8 4.5-3.2" />
            <Ellipse cx="13.4" cy="6.4" rx="2" ry="1.4" />
          </G>
        );
      case 'blanket':
        return (
          <G {...common}>
            <Path d="M3 19V6M3 13.5h18V19" />
            <Path d="M3 11h5a2.5 2.5 0 0 1 2.5 2.5h-7.5" />
            <Circle cx="6.5" cy="8.3" r="1.6" />
            <Path d="M12 15.5c1-1.2 2.2-1.2 3.2 0s2.2 1.2 3.2 0 2.2-1.2 2.6 0" />
          </G>
        );
      case 'carton':
        return (
          <G {...common}>
            <Path d="M8 4h8v5l2.5 3V21H5.5V12L8 9z" />
            <Path d="M8 9.2h8M12 1.5v7.7" />
            <Path d="M8.5 15.2c2.3 1.4 4.7 1.4 7 0" />
          </G>
        );
      case 'fall':
        return (
          <G {...common}>
            <Path d="M12 4c0 5-4 8-8 9 1.5 3 5 3 8 1.5 3 1.5 6.5 1.5 8-1.5-4-1-8-4-8-9z" />
            <Path d="M12 4v5M8.5 14.5L7 18.5M15.5 14.5L17 18.5M12 15.2V19.5" />
          </G>
        );
      default:
        return (
          <G {...common}>
            <Circle cx="12" cy="12" r="8" />
          </G>
        );
    }
  })();

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}

export function GavelBadge({ size = 56, bg = '#EF4B2B', color = '#FFF8EC' }: { size?: number; bg?: string; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Circle cx="28" cy="28" r="26" fill={bg} stroke="#1C1712" strokeWidth="2.5" />
      <G stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(9, 9) scale(1.58)">
        <Path d="M13.6 4.2l6.2 6.2-2.4 2.4-6.2-6.2z" />
        <Path d="M15.6 2.2l2 2M18.8 5.4l2 2M12.2 10.8L3.8 19.2" />
        <Path d="M10.5 20.5h10" />
      </G>
    </Svg>
  );
}
