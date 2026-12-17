import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { getFriend } from '../data/friends';
import { AvatarExpression } from '../data/types';
import { Colors } from '../theme/tokens';

interface FriendAvatarProps {
  friendId: string;
  size?: number;
  expression?: AvatarExpression;
  mugshot?: boolean;
  borderColor?: string;
  showWig?: boolean;
}

export const FriendAvatar: React.FC<FriendAvatarProps> = ({
  friendId,
  size = 56,
  expression = 'neutral',
  mugshot = false,
  borderColor = Colors.ink,
  showWig = false,
}) => {
  const friend = getFriend(friendId);
  const a = friend.appearance;

  const renderBackHair = () => {
    switch (a.hairStyle) {
      case 'bob':
        return (
          <Path
            d="M 22 46 Q 20 20 50 18 Q 80 20 78 46 L 80 74 Q 72 78 66 72 L 66 44 L 34 44 L 34 72 Q 28 78 20 74 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.5}
          />
        );
      case 'wavy':
        return (
          <Path
            d="M 20 45 Q 16 18 50 16 Q 84 18 80 45 Q 86 62 79 80 Q 70 84 67 74 L 67 45 L 33 45 L 33 74 Q 30 84 21 80 Q 14 62 20 45 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.5}
          />
        );
      case 'locs':
        return (
          <G fill={a.hairColor} stroke={Colors.ink} strokeWidth={2.2}>
            <Rect x="20" y="36" width="8" height="44" rx="4" />
            <Rect x="27" y="42" width="8" height="40" rx="4" />
            <Rect x="72" y="36" width="8" height="44" rx="4" />
            <Rect x="65" y="42" width="8" height="40" rx="4" />
          </G>
        );
      case 'braids':
        return (
          <G fill={a.hairColor} stroke={Colors.ink} strokeWidth={2.2}>
            <Circle cx="50" cy="18" r="13" />
            <Circle cx="35" cy="22" r="9" />
            <Circle cx="65" cy="22" r="9" />
            <Circle cx="26" cy="36" r="8" />
            <Circle cx="74" cy="36" r="8" />
            <Circle cx="24" cy="52" r="7" />
            <Circle cx="76" cy="52" r="7" />
          </G>
        );
      case 'bun':
        return (
          <G fill={a.hairColor} stroke={Colors.ink} strokeWidth={2.4}>
            <Circle cx="50" cy="15" r="12" />
            <Path d="M 25 46 Q 24 22 50 22 Q 76 22 75 46 Z" />
          </G>
        );
      default:
        return null;
    }
  };

  const renderFrontHair = () => {
    switch (a.hairStyle) {
      case 'curly':
        return (
          <G fill={a.hairColor} stroke={Colors.ink} strokeWidth={2.3}>
            <Circle cx="34" cy="26" r="9" />
            <Circle cx="44" cy="22" r="10" />
            <Circle cx="56" cy="22" r="10" />
            <Circle cx="66" cy="26" r="9" />
            <Circle cx="29" cy="35" r="7" />
            <Circle cx="71" cy="35" r="7" />
          </G>
        );
      case 'bob':
        return (
          <Path
            d="M 27 38 Q 30 22 50 22 Q 70 22 73 38 Q 62 31 50 32 Q 38 31 27 38 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.2}
          />
        );
      case 'wavy':
        return (
          <G>
            <Path
              d="M 27 38 Q 30 21 50 21 Q 70 21 73 38 Q 58 29 44 33 Q 33 35 27 38 Z"
              fill={a.hairColor}
              stroke={Colors.ink}
              strokeWidth={2.2}
            />
            {a.accessory === 'clips' && (
              <G>
                <Circle cx="66" cy="31" r="3.4" fill={Colors.highlighter} stroke={Colors.ink} strokeWidth={1.3} />
                <Circle cx="60" cy="28" r="2.6" fill={Colors.crimson} stroke={Colors.ink} strokeWidth={1.2} />
              </G>
            )}
          </G>
        );
      case 'locs':
        return (
          <G>
            <Path
              d="M 27 38 Q 29 22 50 22 Q 71 22 73 38 L 70 33 Q 50 28 30 33 Z"
              fill={a.hairColor}
            />
            {a.accessory === 'beanie' && (
              <G>
                <Path
                  d="M 24 35 Q 25 14 50 13 Q 75 14 76 35 Z"
                  fill="#486B5A"
                  stroke={Colors.ink}
                  strokeWidth={2.5}
                />
                <Rect x="22" y="30" width="56" height="9" rx="4.5" fill="#355244" stroke={Colors.ink} strokeWidth={2.3} />
              </G>
            )}
          </G>
        );
      case 'bun':
        return (
          <Path
            d="M 28 38 Q 32 23 50 23 Q 68 23 72 38 Q 58 30 50 31 Q 42 30 28 38 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.2}
          />
        );
      case 'parted':
        return (
          <Path
            d="M 27 40 Q 26 21 50 20 Q 74 21 73 40 Q 67 30 56 30 Q 45 35 33 32 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.3}
          />
        );
      case 'buzz':
        return (
          <Path
            d="M 28 38 Q 29 22 50 21 Q 71 22 72 38 Q 62 30 50 30 Q 38 30 28 38 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.3}
          />
        );
      case 'braids':
        return (
          <Path
            d="M 28 36 Q 34 24 50 24 Q 66 24 72 36 Q 58 29 50 30 Q 42 29 28 36 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2}
          />
        );
      case 'shortBeard':
        return (
          <Path
            d="M 28 38 Q 29 21 50 21 Q 71 21 72 38 Q 62 29 50 29 Q 38 29 28 38 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.3}
          />
        );
      case 'tuft':
      default:
        return (
          <Path
            d="M 28 39 Q 27 21 48 19 Q 62 17 69 26 Q 74 31 72 39 Q 60 30 49 32 Q 39 30 28 39 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2.3}
          />
        );
    }
  };

  const renderEyesAndBrows = () => {
    switch (expression) {
      case 'shocked':
        return (
          <G>
            {/* Raised high brows */}
            <Path d="M 35 39 Q 41 35 46 39" fill="none" stroke={Colors.ink} strokeWidth={2.2} strokeLinecap="round" />
            <Path d="M 54 39 Q 59 35 65 39" fill="none" stroke={Colors.ink} strokeWidth={2.2} strokeLinecap="round" />
            {/* Wide eyes */}
            <Circle cx="41" cy="48" r="4.5" fill="#FFF" stroke={Colors.ink} strokeWidth={2} />
            <Circle cx="59" cy="48" r="4.5" fill="#FFF" stroke={Colors.ink} strokeWidth={2} />
            <Circle cx="41" cy="48" r="2" fill={Colors.ink} />
            <Circle cx="59" cy="48" r="2" fill={Colors.ink} />
          </G>
        );
      case 'laughing':
        return (
          <G>
            <Path d="M 35 41 Q 41 38 46 41" fill="none" stroke={Colors.ink} strokeWidth={2} strokeLinecap="round" />
            <Path d="M 54 41 Q 59 38 65 41" fill="none" stroke={Colors.ink} strokeWidth={2} strokeLinecap="round" />
            {/* Happy squint arcs */}
            <Path d="M 36 49 Q 41 44 46 49" fill="none" stroke={Colors.ink} strokeWidth={2.6} strokeLinecap="round" />
            <Path d="M 54 49 Q 59 44 64 49" fill="none" stroke={Colors.ink} strokeWidth={2.6} strokeLinecap="round" />
          </G>
        );
      case 'judge':
        return (
          <G>
            {/* Stern angled court brows */}
            <Line x1="35" y1="40" x2="46" y2="43" stroke={Colors.ink} strokeWidth={2.6} strokeLinecap="round" />
            <Line x1="65" y1="40" x2="54" y2="43" stroke={Colors.ink} strokeWidth={2.6} strokeLinecap="round" />
            <Circle cx="41" cy="49" r="3" fill={Colors.ink} />
            <Circle cx="59" cy="49" r="3" fill={Colors.ink} />
          </G>
        );
      case 'smug':
        return (
          <G>
            {/* One raised eyebrow! */}
            <Path d="M 35 43 L 46 43" fill="none" stroke={Colors.ink} strokeWidth={2.3} strokeLinecap="round" />
            <Path d="M 54 40 Q 60 36 65 40" fill="none" stroke={Colors.ink} strokeWidth={2.3} strokeLinecap="round" />
            <Ellipse cx="41" cy="49" rx="3.1" ry="2.4" fill={Colors.ink} />
            <Ellipse cx="59" cy="49" rx="3.1" ry="2.4" fill={Colors.ink} />
          </G>
        );
      case 'guilty':
        return (
          <G>
            {/* Worried brows + side-eye! */}
            <Line x1="35" y1="43" x2="45" y2="40" stroke={Colors.ink} strokeWidth={2.2} strokeLinecap="round" />
            <Line x1="65" y1="43" x2="55" y2="40" stroke={Colors.ink} strokeWidth={2.2} strokeLinecap="round" />
            <Circle cx="41" cy="49" r="3.6" fill="#FFF" stroke={Colors.ink} strokeWidth={1.8} />
            <Circle cx="59" cy="49" r="3.6" fill="#FFF" stroke={Colors.ink} strokeWidth={1.8} />
            <Circle cx="43" cy="49" r="1.9" fill={Colors.ink} />
            <Circle cx="61" cy="49" r="1.9" fill={Colors.ink} />
            {/* Tiny cartoon sweat drop */}
            <Path d="M 68 38 Q 72 44 68 46 Q 64 44 68 38 Z" fill="#88C9E8" stroke={Colors.ink} strokeWidth={1.3} />
          </G>
        );
      case 'neutral':
      default:
        return (
          <G>
            <Path d="M 36 42 Q 41 40 46 42" fill="none" stroke={Colors.ink} strokeWidth={2.1} strokeLinecap="round" />
            <Path d="M 54 42 Q 59 40 64 42" fill="none" stroke={Colors.ink} strokeWidth={2.1} strokeLinecap="round" />
            <Circle cx="41" cy="49" r="3" fill={Colors.ink} />
            <Circle cx="59" cy="49" r="3" fill={Colors.ink} />
            <Circle cx="42" cy="48" r="1" fill="#FFF" />
            <Circle cx="60" cy="48" r="1" fill="#FFF" />
          </G>
        );
    }
  };

  const renderMouth = () => {
    switch (expression) {
      case 'shocked':
        return <Ellipse cx="50" cy="61" rx="4.8" ry="6" fill={Colors.crimsonDark} stroke={Colors.ink} strokeWidth={2} />;
      case 'laughing':
        return (
          <Path
            d="M 41 58 Q 50 69 59 58 Z"
            fill="#FFF"
            stroke={Colors.ink}
            strokeWidth={2}
          />
        );
      case 'judge':
        return <Path d="M 43 61 Q 50 58 57 61" fill="none" stroke={Colors.ink} strokeWidth={2.4} strokeLinecap="round" />;
      case 'smug':
        return <Path d="M 43 60 Q 51 64 59 57" fill="none" stroke={Colors.ink} strokeWidth={2.4} strokeLinecap="round" />;
      case 'guilty':
        return <Path d="M 43 61 Q 47 58 50 61 Q 53 64 57 60" fill="none" stroke={Colors.ink} strokeWidth={2.2} strokeLinecap="round" />;
      case 'neutral':
      default:
        return <Path d="M 43 59 Q 50 64 57 59" fill="none" stroke={Colors.ink} strokeWidth={2.3} strokeLinecap="round" />;
    }
  };

  const renderGlasses = () => {
    if (!a.glasses || a.glasses === 'none') return null;
    if (a.glasses === 'tortoise') {
      return (
        <G fill="none" stroke="#5A3016" strokeWidth={2.6}>
          <Rect x="32" y="43" width="16" height="12" rx="4" />
          <Rect x="52" y="43" width="16" height="12" rx="4" />
          <Line x1="48" y1="48" x2="52" y2="48" />
        </G>
      );
    }
    if (a.glasses === 'wire') {
      return (
        <G fill="none" stroke={Colors.ink} strokeWidth={1.9}>
          <Circle cx="40.5" cy="49" r="7.2" />
          <Circle cx="59.5" cy="49" r="7.2" />
          <Line x1="47.7" y1="49" x2="52.3" y2="49" />
        </G>
      );
    }
    if (a.glasses === 'cateye') {
      return (
        <G fill="none" stroke={Colors.crimsonDark} strokeWidth={2.5}>
          <Path d="M 31 44 L 47 46 L 46 54 Q 38 56 32 52 Z" />
          <Path d="M 69 44 L 53 46 L 54 54 Q 62 56 68 52 Z" />
          <Line x1="47" y1="48" x2="53" y2="48" />
        </G>
      );
    }
    return null;
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: mugshot ? 12 : size / 2,
          borderColor,
          backgroundColor: mugshot ? Colors.parchmentWarm : a.bgTint,
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Mugshot height measurement lines */}
        {mugshot && (
          <G stroke={Colors.borderSoft} strokeWidth={1.3}>
            <Line x1="0" y1="20" x2="100" y2="20" />
            <Line x1="0" y1="35" x2="100" y2="35" />
            <Line x1="0" y1="50" x2="100" y2="50" />
            <Line x1="0" y1="65" x2="100" y2="65" />
            <Line x1="0" y1="80" x2="100" y2="80" />
          </G>
        )}

        {/* Back hair */}
        {renderBackHair()}

        {/* Shoulders / outfit */}
        <Path
          d="M 16 102 Q 18 76 50 75 Q 82 76 84 102 Z"
          fill={a.shirtColor}
          stroke={Colors.ink}
          strokeWidth={2.6}
        />
        {a.accessory === 'blazer' && (
          <G>
            <Path d="M 41 75 L 50 92 L 59 75 Z" fill={Colors.paperWhite} stroke={Colors.ink} strokeWidth={1.8} />
          </G>
        )}

        {/* Neck */}
        <Rect x="43" y="65" width="14" height="14" rx="5" fill={a.skin} stroke={Colors.ink} strokeWidth={2.2} />

        {/* Ears */}
        <Circle cx="27" cy="50" r="5" fill={a.skin} stroke={Colors.ink} strokeWidth={2.2} />
        <Circle cx="73" cy="50" r="5" fill={a.skin} stroke={Colors.ink} strokeWidth={2.2} />
        {a.accessory === 'hoops' && (
          <G fill="none" stroke={Colors.brass} strokeWidth={2.2}>
            <Circle cx="26" cy="56" r="4.2" />
            <Circle cx="74" cy="56" r="4.2" />
          </G>
        )}

        {/* Head */}
        <Rect x="28" y="25" width="44" height="46" rx="21" fill={a.skin} stroke={Colors.ink} strokeWidth={2.5} />

        {/* Warm cheek blush */}
        <Ellipse cx="35" cy="56" rx="4.2" ry="2.4" fill="#E07B6F" opacity={0.35} />
        <Ellipse cx="65" cy="56" rx="4.2" ry="2.4" fill="#E07B6F" opacity={0.35} />

        {/* Freckles */}
        {a.accessory === 'freckles' && (
          <G fill="#9E5E3E" opacity={0.75}>
            <Circle cx="36" cy="54" r="1" />
            <Circle cx="39" cy="55.5" r="1" />
            <Circle cx="61" cy="55.5" r="1" />
            <Circle cx="64" cy="54" r="1" />
          </G>
        )}

        {/* Beard */}
        {a.accessory === 'beard' && (
          <Path
            d="M 29 53 Q 30 72 50 73 Q 70 72 71 53 Q 64 59 50 58 Q 36 59 29 53 Z"
            fill={a.hairColor}
            stroke={Colors.ink}
            strokeWidth={2}
          />
        )}

        {/* Front hair */}
        {renderFrontHair()}

        {/* Optional Ceremonial Powdered Judge Wig! */}
        {showWig && (
          <G fill="#F7F4EC" stroke={Colors.ink} strokeWidth={2}>
            <Circle cx="30" cy="28" r="9" />
            <Circle cx="42" cy="21" r="10" />
            <Circle cx="58" cy="21" r="10" />
            <Circle cx="70" cy="28" r="9" />
            <Circle cx="24" cy="40" r="7" />
            <Circle cx="76" cy="40" r="7" />
            <Circle cx="23" cy="52" r="6" />
            <Circle cx="77" cy="52" r="6" />
          </G>
        )}

        {/* Eyes, Brows, Mouth, Glasses */}
        {renderEyesAndBrows()}
        {renderMouth()}
        {renderGlasses()}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
