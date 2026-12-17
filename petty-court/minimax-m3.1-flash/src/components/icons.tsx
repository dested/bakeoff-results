import React, { memo } from 'react';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';

export type IconName =
  | 'docket'
  | 'chains'
  | 'ledger'
  | 'pal'
  | 'gavel'
  | 'camera'
  | 'pen'
  | 'quote'
  | 'share'
  | 'appeal'
  | 'plus'
  | 'chevron'
  | 'back'
  | 'close'
  | 'check'
  | 'trash'
  | 'bell'
  | 'scales'
  | 'sparkle'
  | 'heart'
  | 'bookmark';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

function IconImpl({ name, size = 24, color = '#16111F', strokeWidth = 2.2 }: Props) {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'docket' && (
        <G {...common}>
          <Path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l1.6 2.2h8.2A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z" />
          <Path d="M7 13h8M7 16.5h5" />
        </G>
      )}
      {name === 'chains' && (
        <G {...common}>
          <Rect x={2.5} y={9} width={9} height={6} rx={3} transform="rotate(-20 7 12)" />
          <Rect x={12.5} y={9} width={9} height={6} rx={3} transform="rotate(-20 17 12)" />
          <Path d="M11 12h2" />
        </G>
      )}
      {name === 'ledger' && (
        <G {...common}>
          <Path d="M5 4.5h13a1.5 1.5 0 0 1 1.5 1.5v14H6.5A1.5 1.5 0 0 1 5 18.5Z" />
          <Path d="M5 17.5A1.5 1.5 0 0 1 6.5 16h13" />
          <Path d="M9 8.5h6M9 12h4" />
        </G>
      )}
      {name === 'pal' && (
        <G {...common}>
          <Circle cx={9} cy={8.5} r={3.2} />
          <Circle cx={16.5} cy={9.5} r={2.6} />
          <Path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <Path d="M14.5 14.4c2.8.2 5 1.9 5 4.6" />
        </G>
      )}
      {name === 'gavel' && (
        <G {...common}>
          <Path d="M12.8 3.6 L20.4 11.2" strokeWidth={5.4} strokeLinecap="butt" />
          <Path d="M15.2 8.4 L4.6 19" strokeWidth={2.4} />
          <Path d="M2 21.5 L8 21.5" strokeWidth={2.6} />
          <Path d="M12 12.6 L16 16.6" strokeWidth={2.2} />
        </G>
      )}
      {name === 'camera' && (
        <G {...common}>
          <Path d="M3 8.5h3l1.5-2.5h9L18 8.5h3v10H3Z" />
          <Circle cx={12} cy={13} r={3.4} />
        </G>
      )}
      {name === 'pen' && (
        <G {...common}>
          <Path d="m4 20 1-4.5L15.5 5l3.5 3.5L8.5 19Z" />
          <Path d="m14 6.5 3.5 3.5" />
        </G>
      )}
      {name === 'quote' && (
        <G {...common}>
          <Path d="M9.5 6.5C7 7.5 5.5 9.8 5.5 13v4.5h5V12H8c0-2 .8-3.4 2.3-4Z" />
          <Path d="M18 6.5c-2.5 1-4 3.3-4 6.5v4.5h5V12h-2.5c0-2 .8-3.4 2.3-4Z" />
        </G>
      )}
      {name === 'share' && (
        <G {...common}>
          <Path d="M12 15V4" />
          <Path d="m8 7.5 4-3.5 4 3.5" />
          <Path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" />
        </G>
      )}
      {name === 'appeal' && (
        <G {...common}>
          <Path d="M9 14 4 9l5-5" />
          <Path d="M4 9h9a6 6 0 0 1 6 6v4" />
        </G>
      )}
      {name === 'plus' && (
        <G {...common}>
          <Path d="M12 5v14M5 12h14" />
        </G>
      )}
      {name === 'chevron' && (
        <G {...common}>
          <Path d="m9 5 7 7-7 7" />
        </G>
      )}
      {name === 'back' && (
        <G {...common}>
          <Path d="m15 5-7 7 7 7" />
        </G>
      )}
      {name === 'close' && (
        <G {...common}>
          <Path d="M6 6l12 12M18 6 6 18" />
        </G>
      )}
      {name === 'check' && (
        <G {...common}>
          <Path d="m4.5 12.5 5 5 10-11" />
        </G>
      )}
      {name === 'trash' && (
        <G {...common}>
          <Path d="M4.5 6.5h15M9 6.5V4h6v2.5" />
          <Path d="M6.5 6.5 7.5 20h9l1-13.5" />
          <Path d="M10.5 10v6M13.5 10v6" />
        </G>
      )}
      {name === 'bell' && (
        <G {...common}>
          <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2.5h-15Z" />
          <Path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
        </G>
      )}
      {name === 'scales' && (
        <G {...common}>
          <Path d="M12 4v16M7 20h10M4 8h16" />
          <Path d="M4 8 1.5 13a2.8 2.8 0 0 0 5 0Z" />
          <Path d="M20 8l-2.5 5a2.8 2.8 0 0 0 5 0Z" />
        </G>
      )}
      {name === 'sparkle' && (
        <G {...common}>
          <Path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.9L12 18.5l-1.8-5.8L4.5 10.8 10.2 9Z" />
          <Path d="M18.5 3.5v3M20 5h-3" />
        </G>
      )}
      {name === 'heart' && (
        <G {...common}>
          <Path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.6 12 20 12 20Z" />
        </G>
      )}
      {name === 'bookmark' && (
        <G {...common}>
          <Path d="M6 4h12v16l-6-4-6 4Z" />
        </G>
      )}
    </Svg>
  );
}

export const Icon = memo(IconImpl);
export default Icon;
