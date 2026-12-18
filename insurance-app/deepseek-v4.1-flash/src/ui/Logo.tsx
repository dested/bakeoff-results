import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

export function LogoMark({ size = 42, ring = false }: { size?: number; ring?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityRole="image" accessibilityLabel="Harbor & Pine">
      <Rect width="1024" height="1024" rx="224" fill="#123D33" />
      {ring ? <Rect x="8" y="8" width="1008" height="1008" rx="218" fill="none" stroke={colors.inkOnDark} strokeOpacity="0.25" strokeWidth="14" /> : null}
      <Circle cx="648" cy="312" r="112" fill="#E9A13B" />
      <Rect x="452" y="670" width="54" height="136" rx="22" fill="#E9A13B" />
      <Path d="M479 140 C500 180 520 212 556 238 C520 250 494 248 479 238 C464 248 438 250 402 238 C438 212 458 180 479 140Z" fill="#FFF9EC" />
      <Path d="M479 272 C512 328 544 378 596 416 C544 436 508 432 479 414 C450 432 414 436 362 416 C414 378 446 328 479 272Z" fill="#FFF9EC" />
      <Path d="M479 414 C524 486 572 556 644 612 C572 640 520 636 479 610 C438 636 386 640 314 612 C386 556 434 486 479 414Z" fill="#FFF9EC" />
      <Path d="M92 790 C210 738 312 738 430 790 C548 842 660 842 772 790 C850 754 910 748 948 756" fill="none" stroke="#FFF9EC" strokeWidth="36" strokeLinecap="round" />
      <Path d="M148 868 C268 824 366 824 470 868 C566 908 650 906 740 872" fill="none" stroke="#E05B3F" strokeWidth="30" strokeLinecap="round" />
      <Path d="M756 868 C824 842 898 842 958 868" fill="none" stroke="#8FB8A6" strokeWidth="26" strokeLinecap="round" strokeOpacity="0.85" />
    </Svg>
  );
}
