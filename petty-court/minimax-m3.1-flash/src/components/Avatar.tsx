import React, { memo } from 'react';
import { View } from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Path,
  Rect,
} from 'react-native-svg';

import type { Look, Mood } from '@/core/types';

type Props = {
  look: Look;
  mood?: Mood;
  size?: number;
  ring?: string;
  ringWidth?: number;
  style?: any;
};

const OUTLINE = '#1B1424';

function Hair({ look }: { look: Look }) {
  const { hair, hairStyle } = look;
  switch (hairStyle) {
    case 'afro':
      return (
        <G>
          <Circle cx={50} cy={40} r={35} fill={hair} />
          <Circle cx={30} cy={44} r={14} fill={hair} />
          <Circle cx={70} cy={44} r={14} fill={hair} />
          <Circle cx={38} cy={22} r={12} fill={hair} />
          <Circle cx={62} cy={22} r={12} fill={hair} />
          <Circle cx={50} cy={18} r={13} fill={hair} />
        </G>
      );
    case 'curls':
      return (
        <G>
          <Circle cx={24} cy={40} r={11} fill={hair} />
          <Circle cx={76} cy={40} r={11} fill={hair} />
          <Circle cx={32} cy={24} r={12} fill={hair} />
          <Circle cx={50} cy={18} r={13} fill={hair} />
          <Circle cx={68} cy={24} r={12} fill={hair} />
          <Path d="M26 36 Q50 8 74 36 Q50 26 26 36 Z" fill={hair} />
        </G>
      );
    case 'locs':
      return (
        <G>
          <Path d="M26 36 Q50 6 74 36 Q50 24 26 36 Z" fill={hair} />
          <Rect x={22} y={30} width={7} height={26} rx={3.5} fill={hair} />
          <Rect x={30} y={22} width={7} height={26} rx={3.5} fill={hair} />
          <Rect x={39} y={17} width={7} height={26} rx={3.5} fill={hair} />
          <Rect x={49} y={15} width={7} height={27} rx={3.5} fill={hair} />
          <Rect x={59} y={18} width={7} height={26} rx={3.5} fill={hair} />
          <Rect x={69} y={26} width={7} height={25} rx={3.5} fill={hair} />
        </G>
      );
    case 'bob':
      return (
        <G>
          <Path d="M18 50 Q18 12 50 12 Q82 12 82 50 L82 66 Q74 58 74 44 L26 44 Q26 58 18 66 Z" fill={hair} />
        </G>
      );
    case 'long':
      return (
        <G>
          <Path d="M14 74 Q14 10 50 10 Q86 10 86 74 L86 88 L76 88 L76 48 Q50 30 24 48 L24 88 L14 88 Z" fill={hair} />
        </G>
      );
    case 'ponytail':
      return (
        <G>
          <Path d="M20 48 Q20 14 50 14 Q80 14 80 48 L74 48 Q74 30 50 30 Q26 30 26 48 Z" fill={hair} />
          <Path d="M80 40 Q96 44 94 66 Q88 58 78 58 Z" fill={hair} />
          <Circle cx={50} cy={13} r={6} fill={hair} />
        </G>
      );
    case 'bun':
      return (
        <G>
          <Circle cx={50} cy={12} r={11} fill={hair} />
          <Path d="M20 46 Q20 14 50 14 Q80 14 80 46 L74 46 Q74 32 50 32 Q26 32 26 46 Z" fill={hair} />
        </G>
      );
    case 'mohawk':
      return (
        <G>
          <Path d="M36 22 L40 4 L46 20 L50 2 L54 20 L60 4 L64 22 Z" fill={hair} />
        </G>
      );
    case 'cap':
      return (
        <G>
          <Path d="M18 38 Q18 12 50 12 Q82 12 82 38 Z" fill={look.accent} />
          <Path d="M80 36 L96 42 Q96 48 80 46 Z" fill={look.accent} />
          <Circle cx={50} cy={30} r={3} fill="#fff" opacity={0.7} />
        </G>
      );
    case 'beanie':
      return (
        <G>
          <Path d="M20 40 Q20 14 50 14 Q80 14 80 40 Z" fill={look.accent} />
          <Rect x={16} y={36} width={68} height={12} rx={6} fill={look.shirt} />
          <Circle cx={50} cy={11} r={7} fill={look.accent} />
        </G>
      );
    case 'hijab':
      return (
        <G>
          <Path d="M12 92 Q14 8 50 8 Q86 8 88 92 L88 100 L12 100 Z" fill={look.accent} />
          <Path d="M24 56 Q24 26 50 26 Q76 26 76 56 Q76 76 50 78 Q24 76 24 56 Z" fill={look.skin} />
        </G>
      );
    case 'buzz':
      return (
        <Path d="M25 40 Q25 16 50 16 Q75 16 75 40 Q60 28 50 28 Q40 28 25 40 Z" fill={hair} />
      );
    case 'buzzcut':
      return (
        <Path d="M26 38 Q26 20 50 20 Q74 20 74 38 Q62 30 50 30 Q38 30 26 38 Z" fill={hair} />
      );
    case 'bald':
    default:
      return null;
  }
}

function Eyes({ mood, look }: { mood: Mood; look: Look }) {
  const white = '#FFFFFF';
  const pupil = OUTLINE;
  const closed = mood === 'sleepy';
  const dead = mood === 'dead';
  const shocked = mood === 'shocked';

  if (dead) {
    return (
      <G stroke={OUTLINE} strokeWidth={3} strokeLinecap="round">
        <Path d="M34 39 L44 49 M44 39 L34 49" />
        <Path d="M56 39 L66 49 M66 39 L56 49" />
      </G>
    );
  }
  if (closed) {
    return (
      <G stroke={OUTLINE} strokeWidth={3} strokeLinecap="round">
        <Path d="M34 44 Q39 48 44 44" />
        <Path d="M56 44 Q61 48 66 44" />
      </G>
    );
  }
  const r = shocked ? 5.4 : 3.6;
  return (
    <G>
      <Ellipse cx={39} cy={44} rx={shocked ? 7 : 5.4} ry={shocked ? 7.4 : 4.8} fill={white} />
      <Ellipse cx={61} cy={44} rx={shocked ? 7 : 5.4} ry={shocked ? 7.4 : 4.8} fill={white} />
      <Circle cx={39 + (look.wide ? -0.4 : 0)} cy={44 + (shocked ? 0 : 0.4)} r={r} fill={pupil} />
      <Circle cx={61 + (look.wide ? -0.4 : 0)} cy={44 + (shocked ? 0 : 0.4)} r={r} fill={pupil} />
      {shocked ? (
        <G>
          <Circle cx={37.4} cy={42.2} r={1.2} fill="#fff" />
          <Circle cx={59.4} cy={42.2} r={1.2} fill="#fff" />
        </G>
      ) : null}
    </G>
  );
}

function Brows({ mood }: { mood: Mood }) {
  const ink = OUTLINE;
  const w = 3.2;
  const cap = 'round';
  switch (mood) {
    case 'angry':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M32 34 L45 38" />
          <Path d="M68 34 L55 38" />
        </G>
      );
    case 'smug':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M32 35 L45 33" />
          <Path d="M55 37 L68 33" />
        </G>
      );
    case 'shocked':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M33 30 Q39 27 45 30" />
          <Path d="M55 30 Q61 27 67 30" />
        </G>
      );
    case 'sleepy':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M33 34 L45 36" />
          <Path d="M55 36 L67 34" />
        </G>
      );
    case 'happy':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M33 33 Q39 29 45 32" />
          <Path d="M55 32 Q61 29 67 33" />
        </G>
      );
    case 'guilty':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M33 36 L45 32" />
          <Path d="M55 32 L67 36" />
        </G>
      );
    case 'thinking':
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M33 35 L45 34" />
          <Path d="M55 30 L67 31" />
        </G>
      );
    case 'dead':
      return null;
    default:
      return (
        <G stroke={ink} strokeWidth={w} strokeLinecap={cap}>
          <Path d="M33 33 L45 33" />
          <Path d="M55 33 L67 33" />
        </G>
      );
  }
}

function Mouth({ mood }: { mood: Mood }) {
  const ink = OUTLINE;
  const w = 3;
  const cap = 'round';
  switch (mood) {
    case 'happy':
      return <Path d="M38 58 Q50 70 62 58" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    case 'smug':
      return <Path d="M39 59 Q50 64 63 56" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    case 'angry':
      return <Path d="M39 62 Q50 55 61 62" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    case 'shocked':
      return <Ellipse cx={50} cy={60} rx={5} ry={6.5} fill={ink} />;
    case 'guilty':
      return <Path d="M41 62 Q50 58 59 63" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    case 'sleepy':
      return <Path d="M43 61 Q50 59 57 61" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    case 'dead':
      return <Path d="M42 62 Q50 57 58 63" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    case 'thinking':
      return <Path d="M42 60 L57 60" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
    default:
      return <Path d="M41 59 Q50 65 59 59" stroke={ink} strokeWidth={w} fill="none" strokeLinecap={cap} />;
  }
}

function Accessory({ look }: { look: Look }) {
  switch (look.accessory) {
    case 'glasses':
      return (
        <G stroke={OUTLINE} strokeWidth={2.6} fill="none">
          <Rect x={30} y={37} width={18} height={15} rx={6} />
          <Rect x={52} y={37} width={18} height={15} rx={6} />
          <Path d="M48 44 L52 44" />
        </G>
      );
    case 'roundglasses':
      return (
        <G stroke={OUTLINE} strokeWidth={2.6} fill="none">
          <Circle cx={39} cy={44} r={9} />
          <Circle cx={61} cy={44} r={9} />
          <Path d="M48 44 L52 44" />
        </G>
      );
    case 'shades':
      return (
        <G>
          <Path d="M28 39 L72 39 L70 52 Q61 56 52 52 Q50 46 48 52 Q39 56 30 52 Z" fill={OUTLINE} />
        </G>
      );
    case 'earring':
      return (
        <G>
          <Circle cx={76} cy={53} r={3.6} fill={look.accent} stroke={OUTLINE} strokeWidth={1.6} />
        </G>
      );
    case 'headphones':
      return (
        <G>
          <Path d="M22 46 Q22 14 50 14 Q78 14 78 46" stroke={OUTLINE} strokeWidth={5} fill="none" strokeLinecap="round" />
          <Rect x={14} y={40} width={13} height={22} rx={6} fill={look.accent} stroke={OUTLINE} strokeWidth={2.4} />
          <Rect x={73} y={40} width={13} height={22} rx={6} fill={look.accent} stroke={OUTLINE} strokeWidth={2.4} />
        </G>
      );
    case 'headscarf':
      return (
        <G>
          <Path d="M22 40 Q24 12 50 12 Q76 12 78 40 Q70 30 50 30 Q30 30 22 40 Z" fill={look.accent} />
          <Path d="M74 36 Q86 40 84 56 Q78 48 70 46 Z" fill={look.accent} />
        </G>
      );
    case 'freckles':
      return (
        <G fill={OUTLINE} opacity={0.55}>
          <Circle cx={32} cy={54} r={1.3} />
          <Circle cx={37} cy={57} r={1.3} />
          <Circle cx={63} cy={57} r={1.3} />
          <Circle cx={68} cy={54} r={1.3} />
        </G>
      );
    default:
      return null;
  }
}

function AvatarBase({ look, mood }: { look: Look; mood: Mood }) {
  const skin = look.skin;
  return (
    <Svg viewBox="0 0 100 100" width="100%" height="100%">
      <Rect x={0} y={0} width={100} height={100} rx={0} fill={look.bg} />
      <G>
        <Path
          d="M8 100 Q10 74 34 70 L66 70 Q90 74 92 100 Z"
          fill={look.shirt}
          stroke={OUTLINE}
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
        <Path d="M41 60 L41 74 Q50 80 59 74 L59 60 Z" fill={skin} stroke={OUTLINE} strokeWidth={2.2} />
        <Circle cx={25} cy={48} r={6} fill={skin} stroke={OUTLINE} strokeWidth={2.2} />
        <Circle cx={75} cy={48} r={6} fill={skin} stroke={OUTLINE} strokeWidth={2.2} />
        <Ellipse cx={50} cy={44} rx={26} ry={29} fill={skin} stroke={OUTLINE} strokeWidth={2.8} />
        {look.beard ? (
          <Path
            d="M26 50 Q28 82 50 82 Q72 82 74 50 Q66 68 50 68 Q34 68 26 50 Z"
            fill={look.hair}
            stroke={OUTLINE}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
        ) : null}
        <Hair look={look} />
        <Brows mood={mood} />
        <Eyes mood={mood} look={look} />
        <Mouth mood={mood} />
        <Accessory look={look} />
      </G>
    </Svg>
  );
}

function AvatarImpl({ look, mood = 'neutral', size = 56, ring, ringWidth = 3, style }: Props) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: look.bg,
          borderWidth: ring ? ringWidth : 0,
          borderColor: ring ?? 'transparent',
        },
        style,
      ]}
    >
      <AvatarBase look={look} mood={mood} />
    </View>
  );
}

export const Avatar = memo(AvatarImpl);
export default Avatar;
