import React from 'react';
import { Animated, View, Platform } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { C, F } from './theme';
import { FaceSpec } from './types';
const ND = Platform.OS !== 'web';

const DARK = '#241C2C';

export function Face({ spec, size = 64, ring, border }: { spec: FaceSpec; size?: number; ring?: boolean; border?: string }) {
  const f = spec;
  const hair = f.hair;
  const skin = f.skin;
  const line = DARK;
  const parts: React.ReactNode[] = [];
  parts.push(<Circle key="dot1" cx="14" cy="20" r="2.4" fill="#00000018" />);
  parts.push(<Circle key="dot2" cx="86" cy="32" r="2.4" fill="#00000018" />);
  parts.push(<Circle key="dot3" cx="24" cy="84" r="2.4" fill="#00000018" />);
  parts.push(<Circle key="dot4" cx="76" cy="88" r="2.4" fill="#00000018" />);
  parts.push(<Rect key="bg" x="0" y="0" width="100" height="100" fill={f.bg} />);
  parts.push(<Path key="shoulders" d="M8 100 C12 82 28 76 50 76 C72 76 88 82 92 100 Z" fill={f.bg === C.paper ? C.paper2 : '#00000022'} />);
  parts.push(<Circle key="earL" cx="21" cy="57" r="8" fill={skin} />);
  parts.push(<Circle key="earR" cx="79" cy="57" r="8" fill={skin} />);
  parts.push(<Ellipse key="head" cx="50" cy="54" rx="29" ry="33" fill={skin} />);

  switch (f.style) {
    case 'curly':
      [[28, 30, 13], [42, 22, 15], [58, 21, 15], [73, 30, 13], [20, 45, 10], [80, 45, 10], [50, 17, 13]].forEach(([x, y, r], i) => parts.push(<Circle key={'c' + i} cx={x} cy={y} r={r} fill={hair} />));
      break;
    case 'bob':
      parts.push(<Path key="h" d="M18 54 C16 20 32 14 50 14 C68 14 84 20 82 54 L82 72 C78 68 76 54 76 54 L72 72 L24 72 L20 54 Z" fill={hair} />);
      parts.push(<Path key="h2" d="M22 36 C30 22 44 20 50 20 L50 30 C38 30 30 34 25 44 Z" fill="#ffffff18" />);
      break;
    case 'cap':
      parts.push(<Path key="h" d="M19 40 C20 18 34 12 50 12 C66 12 80 18 81 40 Z" fill={hair} />);
      parts.push(<Path key="brim" d="M17 38 C25 32 75 32 90 38 C92 40 90 44 86 44 L20 44 C16 44 15 40 17 38 Z" fill={hair} />);
      parts.push(<Circle key="btn" cx="50" cy="14" r="3" fill="#00000033" />);
      break;
    case 'beanie':
      parts.push(<Path key="h" d="M19 40 C20 16 34 10 50 10 C66 10 80 16 81 40 Z" fill={hair} />);
      parts.push(<Rect key="band" x="18" y="36" width="64" height="12" rx="4" fill={hair} />);
      parts.push(<Rect key="band2" x="18" y="36" width="64" height="4" rx="2" fill="#ffffff22" />);
      break;
    case 'flop':
      parts.push(<Path key="h" d="M18 48 C16 22 32 13 50 13 C70 13 84 22 82 48 C74 38 70 30 58 28 C46 26 34 32 26 44 Z" fill={hair} />);
      parts.push(<Path key="fl" d="M20 42 C30 30 46 24 58 28 C50 36 44 44 42 54 C34 50 26 48 20 42 Z" fill={hair} />);
      break;
    case 'bangs':
      parts.push(<Path key="h" d="M18 58 C16 20 32 12 50 12 C68 12 84 20 82 58 L76 58 L76 42 L24 42 L24 58 Z" fill={hair} />);
      parts.push(<Rect key="fr" x="23" y="22" width="54" height="22" fill={hair} />);
      parts.push(<Path key="fr2" d="M23 44 L32 34 L41 44 L50 33 L59 44 L68 34 L77 44 Z" fill={hair} />);
      break;
    case 'long':
      parts.push(<Path key="h" d="M16 100 C14 60 16 20 34 14 C42 10 58 10 66 14 C84 20 86 60 84 100 L72 100 C72 66 74 40 68 34 L32 34 C26 40 28 66 28 100 Z" fill={hair} />);
      parts.push(<Path key="top" d="M20 44 C18 20 34 12 50 12 C66 12 82 20 80 44 C72 32 62 28 50 28 C38 28 28 32 20 44 Z" fill={hair} />);
      break;
    case 'bun':
      parts.push(<Circle key="bun" cx="50" cy="12" r="11" fill={hair} />);
      parts.push(<Path key="h" d="M20 46 C18 20 34 14 50 14 C66 14 82 20 80 46 C70 34 60 30 50 30 C40 30 30 34 20 46 Z" fill={hair} />);
      break;
    default:
      parts.push(<Polygon key="h" points="19,46 20,26 30,32 34,16 44,26 52,13 62,24 72,17 78,32 82,27 82,48" fill={hair} />);
      parts.push(<Rect key="b" x="20" y="30" width="62" height="14" fill={hair} />);
  }

  const eyeY = 55;
  if (f.eyes === 'sleepy') {
    parts.push(<Path key="e" d="M35 56 Q40 59 45 56 M55 56 Q60 59 65 56" stroke={line} strokeWidth="2.2" fill="none" strokeLinecap="round" />);
  } else if (f.eyes === 'squint') {
    parts.push(<Path key="e" d="M34 55 L45 57 M55 57 L66 55" stroke={line} strokeWidth="2.4" fill="none" strokeLinecap="round" />);
  } else if (f.eyes === 'sharp') {
    parts.push(<Path key="e" d="M34 53 L45 55 M55 55 L66 53" stroke={line} strokeWidth="2.4" fill="none" strokeLinecap="round" />);
    parts.push(<Circle key="p1" cx="40" cy="56" r="2.1" fill={line} />);
    parts.push(<Circle key="p2" cx="60" cy="56" r="2.1" fill={line} />);
  } else if (f.eyes === 'wide') {
    parts.push(<Ellipse key="w1" cx="40" cy="55" rx="5.5" ry="6" fill="#FFFDF5" />);
    parts.push(<Ellipse key="w2" cx="60" cy="55" rx="5.5" ry="6" fill="#FFFDF5" />);
    parts.push(<Circle key="p1" cx="40.5" cy="56" r="2.7" fill={line} />);
    parts.push(<Circle key="p2" cx="60.5" cy="56" r="2.7" fill={line} />);
  } else {
    parts.push(<Circle key="p1" cx="40" cy="55" r="2.9" fill={line} />);
    parts.push(<Circle key="p2" cx="60" cy="55" r="2.9" fill={line} />);
  }
  parts.push(<Path key="browL" d="M34 48 Q40 46 45 48" stroke={line} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.75" />);
  parts.push(<Path key="browR" d="M55 48 Q60 46 66 48" stroke={line} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.75" />);
  parts.push(<Path key="nose" d="M50 58 L48.5 65 L52 65" stroke={line} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.55" />);

  switch (f.mouth) {
    case 'grin': parts.push(<Path key="m" d="M39 69 Q50 80 61 69 Q50 74 39 69 Z" fill={line} />); break;
    case 'teeth': parts.push(<Path key="m" d="M38 68 Q50 80 62 68 Z" fill={line} />); parts.push(<Path key="t" d="M40 70 Q50 72 60 70 L59 73 Q50 75 41 73 Z" fill="#FFFDF5" />); break;
    case 'smirk': parts.push(<Path key="m" d="M40 71 Q50 76 60 68" stroke={line} strokeWidth="2.4" fill="none" strokeLinecap="round" />); break;
    case 'o': parts.push(<Ellipse key="m" cx="50" cy="71" rx="4" ry="5" fill={line} />); break;
    case 'frown': parts.push(<Path key="m" d="M40 74 Q50 67 60 74" stroke={line} strokeWidth="2.4" fill="none" strokeLinecap="round" />); break;
    default: parts.push(<Line key="m" x1="42" y1="71" x2="58" y2="71" stroke={line} strokeWidth="2.2" strokeLinecap="round" />);
  }

  if (f.extra === 'glasses') {
    parts.push(<G key="g"><Rect x="31" y="48" width="17" height="14" rx="5" fill="none" stroke={line} strokeWidth="2.2" /><Rect x="52" y="48" width="17" height="14" rx="5" fill="none" stroke={line} strokeWidth="2.2" /><Line x1="48" y1="54" x2="52" y2="54" stroke={line} strokeWidth="2.2" /></G>);
  } else if (f.extra === 'hoops') {
    parts.push(<G key="g"><Circle cx="20" cy="65" r="6" fill="none" stroke="#F2B84B" strokeWidth="2.6" /><Circle cx="80" cy="65" r="6" fill="none" stroke="#F2B84B" strokeWidth="2.6" /></G>);
  } else if (f.extra === 'stubble') {
    parts.push(<G key="g" opacity="0.35">{[[38, 74], [44, 78], [50, 79], [56, 78], [62, 74], [40, 68], [60, 68]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r="1.3" fill={line} />)}</G>);
  } else if (f.extra === 'freckles') {
    parts.push(<G key="g" opacity="0.5">{[33, 38, 43].map((x, i) => <Circle key={'l' + i} cx={x} cy={63 + (i % 2) * 3} r="1.2" fill="#9A4B2B" />)}{[57, 62, 67].map((x, i) => <Circle key={'r' + i} cx={x} cy={63 + (i % 2) * 3} r="1.2" fill="#9A4B2B" />)}</G>);
  } else if (f.extra === 'monocle') {
    parts.push(<G key="g"><Circle cx="60" cy="55" r="10" fill="none" stroke="#F2B84B" strokeWidth="2" /><Path d="M64 64 Q70 74 74 84" stroke="#F2B84B" strokeWidth="1.6" fill="none" /></G>);
  }

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: ring ? 3 : 0, borderColor: border || C.ink }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100"><G>{parts}</G></Svg>
    </View>
  );
}

export function JudgeCat({ size = 96 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="49" fill={C.gold} />
        <Circle cx="50" cy="50" r="44" fill="none" stroke={C.ink} strokeWidth="1.5" strokeDasharray="3 3" />
        <Polygon points="24,50 20,26 34,36 50,20 66,36 80,26 76,50" fill="#E9C79C" />
        <Polygon points="27,44 24,32 34,40 30,46" fill="#E9A9A0" />
        <Polygon points="73,44 76,32 66,40 70,46" fill="#E9A9A0" />
        <Ellipse cx="50" cy="57" rx="30" ry="27" fill="#EDD2AB" />
        <G>
          {[[24, 30, 11], [37, 23, 12], [50, 20, 13], [63, 23, 12], [76, 30, 11], [18, 42, 9], [82, 42, 9]].map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill="#FFF9EC" />)}
          <Rect x="17" y="36" width="66" height="9" rx="4" fill="#FFF9EC" />
          {[[24, 30, 11], [37, 23, 12], [50, 20, 13], [63, 23, 12], [76, 30, 11]].map(([x, y, r], i) => <Circle key={'o' + i} cx={x} cy={y} r={r} fill="none" stroke="#D9CDB4" strokeWidth="1" />)}
        </G>
        <Ellipse cx="39" cy="57" rx="4" ry="5.5" fill={C.ink} />
        <Ellipse cx="61" cy="57" rx="4" ry="5.5" fill={C.ink} />
        <Circle cx="40.5" cy="55" r="1.4" fill="#FFF" /><Circle cx="62.5" cy="55" r="1.4" fill="#FFF" />
        <Polygon points="46,65 54,65 50,69" fill={C.red} />
        <Path d="M50 69 L50 73 M50 73 Q44 78 39 73 M50 73 Q56 78 61 73" stroke={C.ink} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <Path d="M22 64 L34 66 M22 68 L34 68 M78 64 L66 66 M78 68 L66 68" stroke={C.ink} strokeWidth="1.2" strokeLinecap="round" />
        <Rect x="66" y="76" width="26" height="7" rx="3" fill={C.ink} transform="rotate(-25 79 79)" />
        <Rect x="76" y="66" width="7" height="20" rx="2" fill={C.ink} transform="rotate(-25 79 76)" />
      </Svg>
    </View>
  );
}

export function Seal({ size = 54 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, opacity: 0.9 }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="47" fill="none" stroke={C.gold} strokeWidth="3" />
        <Circle cx="50" cy="50" r="40" fill="none" stroke={C.gold} strokeWidth="1" strokeDasharray="2 4" />
        <Path d="M30 58 L70 58 M50 58 L50 72" stroke={C.gold} strokeWidth="4" strokeLinecap="round" />
        <Rect x="56" y="34" width="26" height="9" rx="3" fill={C.gold} transform="rotate(-30 69 38)" />
        <Rect x="64" y="26" width="8" height="22" rx="2" fill={C.gold} transform="rotate(-30 68 37)" />
        <SvgText x="50" y="22" textAnchor="middle" fontSize="12" fontWeight="bold" fill={C.gold} fontFamily={F.mono}>PETTY</SvgText>
        <SvgText x="50" y="90" textAnchor="middle" fontSize="9" fill={C.gold} fontFamily={F.mono}>EST. FOREVER</SvgText>
      </Svg>
    </View>
  );
}

export function GavelIcon({ size = 26, color = C.gold }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Polygon points="56,12 86,6 94,26 64,32" fill={color} />
        <Polygon points="60,16 64,26 88,20 84,10" fill="#00000018" />
        <Polygon points="62,32 72,38 42,78 34,72" fill={color} />
        <Rect x="14" y="78" width="46" height="12" rx="4" fill={color} />
        <Rect x="18" y="80" width="38" height="3" rx="1.5" fill="#00000018" />
      </Svg>
    </View>
  );
}

const EXHIBIT: Record<string, React.ReactNode> = {
  fries: <G><Path d="M32 44 L38 84 L72 84 L78 44 Z" fill={C.red} /><Path d="M32 44 L78 44 L74 36 L36 36 Z" fill="#C9353C" /><Rect x="48" y="50" width="14" height="22" rx="2" fill={C.gold} />{[40, 50, 60, 70].map((x, i) => <Rect key={i} x={x - 3} y={18 + (i % 2) * 8} width="6" height="30" rx="3" fill={C.gold} transform={`rotate(${i * 8 - 12} ${x} 34)`} />)}</G>,
  charger: <G><Rect x="20" y="30" width="30" height="40" rx="6" fill={C.paper2} /><Rect x="25" y="36" width="20" height="28" rx="3" fill={C.ink} /><Path d="M50 50 C70 50 66 72 82 72" stroke={C.paper2} strokeWidth="7" fill="none" strokeLinecap="round" /><Rect x="78" y="64" width="14" height="16" rx="3" fill={C.blue} /></G>,
  shower: <G><Circle cx="56" cy="30" r="14" fill={C.blue} /><Path d="M46 38 L66 38 L62 48 L50 48 Z" fill={C.blue} />{[44, 54, 64, 74].map((x, i) => <Line key={i} x1={x + 4} y1="50" x2={x} y2="76" stroke={C.blue} strokeWidth="3" strokeLinecap="round" />)}<Path d="M20 84 Q40 76 60 84 Q80 76 96 84" stroke={C.blue} strokeWidth="4" fill="none" /></G>,
  yoghurt: <G><Path d="M36 34 L40 84 L68 84 L72 34 Z" fill={C.paper} /><Rect x="32" y="26" width="44" height="10" rx="3" fill={C.mint} /><Rect x="40" y="46" width="28" height="20" rx="2" fill={C.red} /><SvgText x="54" y="61" textAnchor="middle" fontSize="11" fill={C.white} fontFamily="PettyMono">MINE</SvgText></G>,
  phone: <G><Rect x="30" y="16" width="44" height="72" rx="8" fill={C.ink} /><Rect x="35" y="24" width="34" height="54" rx="3" fill={C.paper} /><Rect x="40" y="34" width="24" height="5" rx="2" fill={C.muted} /><Rect x="40" y="44" width="18" height="5" rx="2" fill={C.muted} /><Circle cx="52" cy="82" r="3" fill={C.paper2} /></G>,
  aux: <G><Circle cx="54" cy="52" r="26" fill={C.ink} /><Circle cx="54" cy="52" r="18" fill={C.lilac} /><Circle cx="54" cy="52" r="7" fill={C.ink} /><Path d="M54 26 C78 22 84 8 92 12" stroke={C.paper2} strokeWidth="5" fill="none" strokeLinecap="round" /></G>,
  umbrella: <G><Path d="M16 50 C16 24 40 12 54 12 C68 12 92 24 92 50 Z" fill={C.red} /><Path d="M54 12 L54 80 Q54 90 44 90" stroke={C.ink} strokeWidth="5" fill="none" strokeLinecap="round" /><Path d="M54 50 L54 12 M35 47 L40 20 M73 47 L68 20" stroke={C.paper} strokeWidth="2" /></G>,
  tv: <G><Rect x="14" y="24" width="76" height="50" rx="6" fill={C.ink} /><Rect x="20" y="30" width="64" height="38" rx="2" fill={C.blue} /><Path d="M36 84 L68 84" stroke={C.ink} strokeWidth="5" strokeLinecap="round" /><SvgText x="52" y="55" textAnchor="middle" fontSize="22" fill={C.white} fontFamily="PettyMono">!</SvgText></G>,
  seat: <G><Rect x="24" y="36" width="56" height="30" rx="8" fill={C.gold} /><Rect x="20" y="54" width="64" height="14" rx="6" fill={C.red} /><Rect x="26" y="66" width="7" height="18" fill={C.ink} /><Rect x="71" y="66" width="7" height="18" fill={C.ink} /></G>,
  bill: <G><Rect x="28" y="16" width="48" height="72" rx="3" fill={C.paper} /><Path d="M36 32 L68 32 M36 44 L68 44 M36 56 L58 56" stroke={C.ink} strokeWidth="3" strokeLinecap="round" /><Path d="M36 70 L68 70" stroke={C.red} strokeWidth="4" strokeLinecap="round" /></G>,
};

export function ExhibitPhoto({ id = 'fries', size = 96 }: { id?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, backgroundColor: C.white, padding: 4, borderWidth: 2, borderColor: C.ink }}>
      <View style={{ flex: 1, backgroundColor: C.gold, overflow: 'hidden' }}>
        <Svg width="100%" height="100%" viewBox="0 0 108 100"><Rect x="0" y="0" width="108" height="100" fill="#E5C87E" />{EXHIBIT[id] || EXHIBIT.fries}</Svg>
      </View>
    </View>
  );
}

export function Confetti({ count = 34, seed = 1 }: { count?: number; seed?: number }) {
  const colors = [C.red, C.gold, C.mint, C.blue, C.lilac, C.white];
  const anims = React.useMemo(() => Array.from({ length: count }, () => new Animated.Value(0)), [count]);
  React.useEffect(() => {
    const r2 = (i: number) => { const x = Math.sin(seed * 91.7 + i * 13.37 + 2 * 7.77) * 43758.5453; return x - Math.floor(x); };
    const r3 = (i: number) => { const x = Math.sin(seed * 91.7 + i * 13.37 + 3 * 7.77) * 43758.5453; return x - Math.floor(x); };
    const running = anims.map((a, i) => Animated.timing(a, { toValue: 1, duration: 1700 + r3(i) * 1700, delay: r2(i) * 500, useNativeDriver: ND }));
    Animated.parallel(running).start();
    return () => running.forEach((a) => a.stop());
  }, [anims, seed]);
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 }} pointerEvents="none">
      {Array.from({ length: count }).map((_, i) => {
        const r = (n: number) => { const x = Math.sin(seed * 91.7 + i * 13.37 + n * 7.77) * 43758.5453; return x - Math.floor(x); };
        const left = r(1) * 100;
        const drift = (r(4) - 0.5) * 90;
        const rot = r(5) * 720;
        const a = anims[i];
        const y = a.interpolate({ inputRange: [0, 1], outputRange: [-40, 1050] });
        const spin = a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', rot + 'deg'] });
        const op = a.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });
        return <Animated.View key={i} style={{ position: 'absolute', top: 0, left: `${left}%`, width: 6 + r(6) * 8, height: 10 + r(7) * 12, backgroundColor: colors[i % colors.length], borderRadius: i % 3 === 0 ? 8 : 2, opacity: op, transform: [{ translateY: y }, { translateX: drift }, { rotate: spin }] }} />;
      })}
    </View>
  );
}
