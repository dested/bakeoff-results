// Crime icons: chunky ink-outlined stickers with a white die-cut border.
// Each icon is drawn twice: a white "sticker" pass (fat white strokes) and the art pass.
import React, { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { IconName } from '@/engine/types';

const INK = '#1B1511';
const SW = 3.5;
const WHITE = '#FFFFFF';
const r1 = (n: number) => Math.round(n * 10) / 10;

type Pen = {
  /** shape props: filled + ink outline (or white blob in the sticker pass) */
  S: (fill: string, w?: number) => Record<string, string | number>;
  /** line props: stroke only */
  L: (color?: string, w?: number) => Record<string, string | number>;
  /** true in the art pass: draw small interior details */
  d: boolean;
};

const STICKER = 8;
const artPen: Pen = {
  S: (fill, w = SW) => ({ fill, stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' }),
  L: (color = INK, w = SW) => ({ fill: 'none', stroke: color, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' }),
  d: true,
};
const stickerPen: Pen = {
  S: (_fill, w = SW) => ({ fill: WHITE, stroke: WHITE, strokeWidth: w + STICKER, strokeLinejoin: 'round', strokeLinecap: 'round' }),
  L: (_c, w = SW) => ({ fill: 'none', stroke: WHITE, strokeWidth: w + STICKER, strokeLinejoin: 'round', strokeLinecap: 'round' }),
  d: false,
};

/** rotate about (0,0) then translate; absolute M L C Q A Z only, circular arcs */
function xf(d: string, deg: number, dx: number, dy: number, scale = 1): string {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P = (x: number, y: number) => `${r1((x * c - y * s) * scale + dx)} ${r1((x * s + y * c) * scale + dy)}`;
  const toks = d.match(/[MLCQAZ]|-?\d*\.?\d+/g) ?? [];
  let out = '';
  let i = 0;
  while (i < toks.length) {
    const cmd = toks[i++];
    if (cmd === 'Z') {
      out += 'Z';
      continue;
    }
    out += cmd;
    const nums: number[] = [];
    while (i < toks.length && !/[MLCQAZ]/.test(toks[i])) nums.push(parseFloat(toks[i++]));
    if (cmd === 'A') {
      for (let k = 0; k + 6 < nums.length + 1; k += 7) {
        out += `${r1(nums[k] * scale)} ${r1(nums[k + 1] * scale)} 0 ${nums[k + 3]} ${nums[k + 4]} ${P(nums[k + 5], nums[k + 6])}`;
      }
    } else {
      const pts: string[] = [];
      for (let k = 0; k + 1 < nums.length; k += 2) pts.push(P(nums[k], nums[k + 1]));
      out += pts.join(' ');
    }
  }
  return out;
}

/** n-point star path */
function star(cx: number, cy: number, R: number, r: number, n = 5): string {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const rr = i % 2 === 0 ? R : r;
    d += `${i === 0 ? 'M' : 'L'}${r1(cx + rr * Math.cos(a))} ${r1(cy + rr * Math.sin(a))}`;
  }
  return d + 'Z';
}

const FRY = '#F7C548';
const FRY_SH = '#E09A2A';

/** a single fry: w wide, h tall, base centre (x, y), leaning deg */
const fry = (x: number, y: number, h: number, deg: number, w = 7) =>
  xf(`M${-w / 2} 0L${-w / 2} ${-h + 1.5}Q${-w / 2} ${-h} ${-w / 2 + 1.5} ${-h}L${w / 2 - 1.5} ${-h}Q${w / 2} ${-h} ${w / 2} ${-h + 1.5}L${w / 2} 0Z`, deg, x, y);

const GAVEL_LOCAL = {
  handle: 'M-4.2 0L-4.2 -58L4.2 -58L4.2 0A4.2 4.2 0 0 1 -4.2 0Z',
  collar: 'M-6.4 -56L6.4 -56L6.4 -63L-6.4 -63Z',
  head: 'M-20 -63L20 -63A4 4 0 0 1 24 -67L24 -84A4 4 0 0 1 20 -88L-20 -88A4 4 0 0 1 -24 -84L-24 -67A4 4 0 0 1 -20 -63Z',
  bands: 'M-16 -63.6L-16 -87.4M-11.6 -63.6L-11.6 -87.4M16 -63.6L16 -87.4M11.6 -63.6L11.6 -87.4',
  faceL: 'M-24 -67A4 4 0 0 0 -24 -84L-29 -84A3 3 0 0 0 -32 -81L-32 -70A3 3 0 0 0 -29 -67Z',
  faceR: 'M24 -67A4 4 0 0 1 24 -84L29 -84A3 3 0 0 1 32 -81L32 -70A3 3 0 0 1 29 -67Z',
};

type Draw = (p: Pen, a: string) => ReactNode;

const ICONS: Record<IconName, { accent: string; draw: Draw }> = {
  fries: {
    accent: '#E5432D',
    draw: (p, a) => (
      <G>
        <Path d={fry(36, 50, 30, -14)} {...p.S(FRY)} />
        <Path d={fry(46, 50, 38, -5)} {...p.S(FRY)} />
        <Path d={fry(56, 50, 34, 6)} {...p.S(FRY)} />
        <Path d={fry(65, 50, 28, 16)} {...p.S(FRY)} />
        <Path d={fry(51, 52, 26, 0)} {...p.S(FRY)} />
        <Path d={fry(41, 52, 22, -8)} {...p.S(FRY)} />
        <Path d="M22 42Q50 56 78 42L69 90L31 90Z" {...p.S(a)} />
        {p.d && <Path d="M28.4 54Q50 64 71.6 54" {...p.L(WHITE, 3)} />}
        {p.d && <Path d={star(50, 72, 9, 4)} fill={WHITE} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />}
        {p.d && <Path d="M27 80L35 46M66 80L72 50" {...p.L('#B92E1C', 2)} />}
      </G>
    ),
  },
  pizza: {
    accent: '#F7C548',
    draw: (p, a) => (
      <G>
        <Path d="M20 30Q50 20 80 30L50 90Z" {...p.S(a)} />
        <Path d="M60.8 66Q62 76 58.6 78.4Q55.2 76.4 56.8 70" {...p.S(a)} />
        {p.d && <Path d="M56 70L62 60" {...p.L(a, 5)} />}
        <Circle cx={40} cy={42} r={6.4} {...p.S('#E5432D', 3)} />
        <Circle cx={58} cy={46} r={5.6} {...p.S('#E5432D', 3)} />
        <Circle cx={48} cy={62} r={5} {...p.S('#E5432D', 3)} />
        {p.d && (
          <G>
            <Circle cx={38.4} cy={41} r={1.2} fill="#B92E1C" />
            <Circle cx={42} cy={44} r={1} fill="#B92E1C" />
            <Circle cx={57} cy={45} r={1.1} fill="#B92E1C" />
            <Circle cx={47.4} cy={61.4} r={1} fill="#B92E1C" />
            <Path d="M33 52L35 55M62 56L60.4 58.6M50 76L51.6 78.4" {...p.L('#3F8F3A', 2.6)} />
          </G>
        )}
        <Path d="M15.6 27.6Q50 14 84.4 27.6Q87 34 81 35Q50 24 19 35Q13 34 15.6 27.6Z" {...p.S('#D9893A')} />
        {p.d && <Path d="M28 27Q34 25 40 24M58 24Q65 25 71 27" {...p.L('#F2B36A', 2.2)} />}
      </G>
    ),
  },
  dumpling: {
    accent: '#F6E6CA',
    draw: (p, a) => (
      <G>
        <Path d="M38 22Q35 17 38 12M50 20Q47 15 50 10M62 22Q59 17 62 12" {...p.L(INK, 3)} />
        <Path
          d="M12 70C12 48 30 32 50 32C70 32 88 48 88 70Q88 78 78 78L22 78Q12 78 12 70Z"
          {...p.S(a)}
        />
        {p.d && (
          <G>
            <Path d="M24 50Q30 44 34 48Q38 40 44 44Q48 36 52 42Q58 36 62 44Q68 40 70 48Q74 44 78 50" {...p.L(INK, 2.6)} />
            <Path d="M34 48Q36 42 35 38M44 44Q45 39 44 35M52 42Q52 37 53 34M62 44Q63 39 64 36M70 48Q71 44 73 41" {...p.L('#C9A97A', 2)} />
            <Path d="M20 72Q50 76 80 72" {...p.L('#D8C29C', 2.4)} />
            <Ellipse cx={40} cy={61} rx={2.6} ry={3.2} fill={INK} />
            <Ellipse cx={60} cy={61} rx={2.6} ry={3.2} fill={INK} />
            <Circle cx={41} cy={59.8} r={0.9} fill={WHITE} />
            <Circle cx={61} cy={59.8} r={0.9} fill={WHITE} />
            <Path d="M46.4 64.6Q50 68 53.6 64.6" {...p.L(INK, 2.6)} />
            <Ellipse cx={33} cy={66} rx={3.6} ry={2.2} fill="#F49AB8" />
            <Ellipse cx={67} cy={66} rx={3.6} ry={2.2} fill="#F49AB8" />
          </G>
        )}
      </G>
    ),
  },
  shower: {
    accent: '#7CC8F5',
    draw: (p, a) => (
      <G>
        <Path d="M10 12L28 12Q34 12 34 18L34 24" {...p.L(INK, 7)} />
        {p.d && <Path d="M10 12L28 12Q34 12 34 18L34 24" {...p.L('#C9CED6', 3)} />}
        <Path d="M20 24L48 24L54 36L14 36Z" {...p.S('#C9CED6')} />
        <Path d="M20 44L17 52M28 44L26 56M36 44L35 54M44 44L45 58M52 44L55 52" {...p.L(a, 4)} />
        <Path d="M54 50L78 46Q84 45 85 51L90 82Q91 88 85 89L61 93Q55 94 54 88L49 57Q48 51 54 50Z" {...p.S('#2A2F45')} />
        {p.d && (
          <G>
            <Path d="M56 60L78 56.4L80 70L58 73.6Z" fill="#FFF9EE" />
            <Path d="M60 64L72 62M61 68.6L69 67.4" {...p.L('#3D6BE0', 2.4)} />
            <Path d="M66 86L72 85" {...p.L('#8A8FA6', 2.4)} />
            <Path d="M24 62Q26 66 24 68Q22 66 24 62ZM40 64Q42 68 40 70Q38 68 40 64ZM86 38Q88 42 86 44Q84 42 86 38Z" fill={a} stroke={INK} strokeWidth={1.6} />
            <Circle cx={22} cy={30} r={1.4} fill="#8A8FA6" />
            <Circle cx={30} cy={30} r={1.4} fill="#8A8FA6" />
            <Circle cx={38} cy={30} r={1.4} fill="#8A8FA6" />
            <Circle cx={46} cy={30} r={1.4} fill="#8A8FA6" />
          </G>
        )}
      </G>
    ),
  },
  clock: {
    accent: '#E5432D',
    draw: (p, a) => (
      <G>
        <Path d="M32 84L25 92M68 84L75 92" {...p.L(INK, 5)} />
        <Path d={xf('M-11 0A11 11 0 0 1 11 0Z', -38, 29, 30)} {...p.S('#F5B82E')} />
        <Path d={xf('M-11 0A11 11 0 0 1 11 0Z', 38, 71, 30)} {...p.S('#F5B82E')} />
        <Path d="M44 24L56 24" {...p.L(INK, 5)} />
        <Circle cx={50} cy={57} r={29} {...p.S(a)} />
        <Circle cx={50} cy={57} r={21} {...p.S('#FFF9EE', 3)} />
        {p.d && (
          <G>
            <Path d="M50 40L50 43.6M50 70.4L50 74M33 57L36.6 57M63.4 57L67 57" {...p.L(INK, 2.6)} />
            <Path d="M50 57L50 45M50 57L59 62" {...p.L(INK, 3.4)} />
            <Circle cx={50} cy={57} r={2.6} fill={INK} />
            <Path d="M12 46Q9 52 12 58M88 46Q91 52 88 58M7 42Q3 52 7 62M93 42Q97 52 93 62" {...p.L(INK, 2.4)} />
          </G>
        )}
      </G>
    ),
  },
  charger: {
    accent: '#FFFFFF',
    draw: (p, a) => (
      <G>
        <Path d="M33 18L33 10M45 18L45 10" {...p.L(INK, 6)} />
        {p.d && <Path d="M33 18L33 11M45 18L45 11" {...p.L('#C9CED6', 2.4)} />}
        <Path d="M39 46C39 64 18 60 20 76C22 92 50 92 56 78C62 64 76 60 80 70" {...p.L(INK, 9)} />
        {p.d && <Path d="M39 46C39 64 18 60 20 76C22 92 50 92 56 78C62 64 76 60 80 70" {...p.L(a, 4)} />}
        <Path d="M74 66L86 70L82 82L70 78Z" {...p.S(a, 3)} />
        <Path d="M84 74L92 77L90 82L82 79Z" {...p.S('#C9CED6', 2.6)} />
        <Path d="M24 22Q24 17 29 17L49 17Q54 17 54 22L54 42Q54 48 48 48L30 48Q24 48 24 42Z" {...p.S(a)} />
        {p.d && <Path d="M41 23L34 34L40 34L37 43L45 31L39 31Z" fill="#F5B82E" stroke={INK} strokeWidth={2} strokeLinejoin="round" />}
      </G>
    ),
  },
  hoodie: {
    accent: '#B9A4F2',
    draw: (p, a) => (
      <G>
        <Path d="M32 28C26 32 18 38 15 50L11 80Q11 84 15 84L24 85Q27 85 27.6 81L30 60L30 88L70 88L70 60L72.4 81Q73 85 76 85L85 84Q89 84 89 80L85 50C82 38 74 32 68 28Z" {...p.S(a)} />
        <Path d="M34 32C32 16 68 16 66 32Q50 42 34 32Z" {...p.S(a)} />
        {p.d && (
          <G>
            <Path d="M40 31C40 23 60 23 60 31Q50 37 40 31Z" fill="#5B4A8C" />
            <Path d="M43 37L42 54M57 37L58 54" {...p.L(INK, 2.4)} />
            <Circle cx={42} cy={56} r={2.2} fill={WHITE} stroke={INK} strokeWidth={1.8} />
            <Circle cx={58} cy={56} r={2.2} fill={WHITE} stroke={INK} strokeWidth={1.8} />
            <Path d="M36 64L64 64L69 80L31 80Z" fill="#A38BE6" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
            <Path d="M30 82L70 82M13 77L26 78.4M87 77L74 78.4" {...p.L('#8C73D6', 2.4)} />
          </G>
        )}
      </G>
    ),
  },
  tupperware: {
    accent: '#3D6BE0',
    draw: (p, a) => (
      <G>
        {p.d && (
          <G>
            <Path d="M26 86Q24 70 35 68Q42 59 52 65Q62 59 69 67Q78 69 75 86Z" fill="#F29B38" stroke={INK} strokeWidth={2.4} />
            <Circle cx={38} cy={75} r={4.4} fill="#16A274" stroke={INK} strokeWidth={2} />
            <Circle cx={61} cy={77} r={3.8} fill="#E5432D" stroke={INK} strokeWidth={2} />
            <Circle cx={50} cy={80} r={3} fill="#FFF3B0" stroke={INK} strokeWidth={2} />
          </G>
        )}
        <Path d="M18 46L82 46L77 84Q76 89 71 89L29 89Q24 89 23 84Z" {...p.S(p.d ? 'rgba(214,232,255,0.42)' : WHITE)} />
        {p.d && (
          <G>
            <Rect x={38} y={52} width={24} height={10} rx={2} fill="#FFF9EE" stroke={INK} strokeWidth={2} />
            <Path d="M42 57L49 57M51 57L58 57" {...p.L('#3D6BE0', 2)} />
            <Path d="M26 54L28.6 80" {...p.L(WHITE, 2.4)} />
          </G>
        )}
        <Path d="M8 38L14 35L14 48L8 45Z" {...p.S(a, 3)} />
        <Path d="M92 38L86 35L86 48L92 45Z" {...p.S(a, 3)} />
        <Path d="M14 36Q14 30 20 30L80 30Q86 30 86 36L86 44Q86 49 81 49L19 49Q14 49 14 44Z" {...p.S(a)} />
        {p.d && <Path d="M22 36L60 36" {...p.L('#7C9DF0', 2.4)} />}
      </G>
    ),
  },
  chat: {
    accent: '#3D6BE0',
    draw: (p, a) => (
      <G>
        <Path d="M32 20L68 20Q86 20 86 38L86 50Q86 68 68 68L42 68L22 84L26 65Q14 60 14 48L14 38Q14 20 32 20Z" {...p.S(a)} />
        {p.d && (
          <G>
            <Circle cx={34} cy={44} r={5} fill={WHITE} stroke={INK} strokeWidth={3} />
            <Circle cx={50} cy={44} r={5} fill={WHITE} stroke={INK} strokeWidth={3} />
            <Circle cx={66} cy={44} r={5} fill={WHITE} stroke={INK} strokeWidth={3} />
            <Path d="M24 32Q26 26 32 25" {...p.L('#7C9DF0', 2.6)} />
          </G>
        )}
      </G>
    ),
  },
  voicenote: {
    accent: '#16A274',
    draw: (p, a) => (
      <G>
        <Path d="M30 24L72 24Q88 24 88 40L88 52Q88 68 72 68L46 68L28 82L30 67Q12 64 12 48L12 40Q12 24 30 24Z" {...p.S(a)} />
        {p.d && (
          <G>
            <Path d="M22 38L33 46L22 54Z" fill={WHITE} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
            <Path d="M40 42L40 50M46 36L46 56M52 40L52 52M58 33L58 59M64 39L64 53M70 43L70 49M76 40L76 52" {...p.L(WHITE, 3.6)} />
          </G>
        )}
      </G>
    ),
  },
  thermostat: {
    accent: '#E5432D',
    draw: (p, a) => (
      <G>
        <Circle cx={50} cy={52} r={36} {...p.S('#FFF9EE')} />
        {p.d && (
          <G>
            <Path d="M28.8 73.2A30 30 0 0 1 24 37" {...p.L('#3D6BE0', 6)} />
            <Path d="M76 37A30 30 0 0 1 71.2 73.2" {...p.L(a, 6)} />
            <Path d="M30.6 29.6A30 30 0 0 1 69.4 29.6" {...p.L('#F5B82E', 6)} />
          </G>
        )}
        <Circle cx={50} cy={52} r={18} {...p.S('#2A2F45')} />
        {p.d && (
          <G>
            <Path d="M50 52L39 41" {...p.L(WHITE, 3.4)} />
            <Circle cx={50} cy={52} r={3} fill={WHITE} />
            <Path d="M46 82L54 82" {...p.L('#C9CED6', 3)} />
            <Path d="M56 40A13 13 0 0 1 62 46" {...p.L('#4A5070', 2.4)} />
          </G>
        )}
      </G>
    ),
  },
  blanket: {
    accent: '#F2709C',
    draw: (p, a) => (
      <G>
        <Path d="M12 58Q12 50 20 50L80 50Q88 50 88 58L88 78Q88 86 80 86L20 86Q12 86 12 78Z" {...p.S('#D85583')} />
        <Path d="M18 30Q18 22 26 22L74 22Q82 22 82 30L82 52Q82 60 74 60L26 60Q18 60 18 52Z" {...p.S(a)} />
        {p.d && (
          <G>
            <Path d="M36 23L36 59M64 23L64 59M19 41L81 41" {...p.L('#FFD1E0', 3.4)} />
            <Path d="M44 23L44 59M56 23L56 59" {...p.L('#C94877', 2)} />
            <Path d="M30 61L30 85M50 61L50 85M70 61L70 85M13 72L87 72" {...p.L('#F49AB8', 3)} />
            <Path d="M20 89L20 93M28 89L28 93M36 89L36 93M44 89L44 93M52 89L52 93M60 89L60 93M68 89L68 93M76 89L76 93" {...p.L(INK, 2.4)} />
          </G>
        )}
      </G>
    ),
  },
  tv: {
    accent: '#F5B82E',
    draw: (p, a) => (
      <G>
        <Path d="M50 30L32 12M50 30L66 10" {...p.L(INK, 3)} />
        <Circle cx={32} cy={12} r={3} {...p.S('#E5432D', 2.6)} />
        <Circle cx={66} cy={10} r={3} {...p.S('#E5432D', 2.6)} />
        <Path d="M26 82L22 90M74 82L78 90" {...p.L(INK, 5)} />
        <Path d="M10 38Q10 30 18 30L82 30Q90 30 90 38L90 76Q90 84 82 84L18 84Q10 84 10 76Z" {...p.S(a)} />
        <Path d="M18 44Q18 38 24 38L62 38Q68 38 68 44L68 70Q68 76 62 76L24 76Q18 76 18 70Z" {...p.S('#2A2F45', 3)} />
        {p.d && (
          <G>
            <Path d="M25 50L33 42M25 58L41 42" {...p.L('#4E5678', 2.6)} />
            <Circle cx={79} cy={46} r={4.4} fill="#E5432D" stroke={INK} strokeWidth={2.6} />
            <Circle cx={79} cy={60} r={3.6} fill="#FFF9EE" stroke={INK} strokeWidth={2.6} />
            <Path d="M74 70L84 70M74 75L84 75" {...p.L('#C98E12', 2.2)} />
          </G>
        )}
      </G>
    ),
  },
  aux: {
    accent: '#E5432D',
    draw: (p, a) => (
      <G>
        <Path d="M38 62C24 76 34 90 50 84C64 79 64 92 80 90" {...p.L(INK, 8)} />
        {p.d && <Path d="M38 62C24 76 34 90 50 84C64 79 64 92 80 90" {...p.L('#4A4340', 3.4)} />}
        <Path d={xf('M-3.4 -30L-3.4 -52Q-3.4 -57 0 -60Q3.4 -57 3.4 -52L3.4 -30Z', 45, 38, 62)} {...p.S('#D5DAE2', 3)} />
        {p.d && <Path d={xf('M-3.4 -40L3.4 -40M-3.4 -48L3.4 -48', 45, 38, 62)} {...p.L(INK, 2.4)} />}
        <Path d={xf('M-8 0L-8 -28Q-8 -32 -4 -32L4 -32Q8 -32 8 -28L8 0Q8 4 4 4L-4 4Q-8 4 -8 0Z', 45, 38, 62)} {...p.S(a)} />
        {p.d && <Path d={xf('M-8 -10L8 -10M-8 -16L8 -16', 45, 38, 62)} {...p.L('#B92E1C', 2.2)} />}
        <Path d="M20 30L20 14L30 12L30 28" {...p.L(INK, 3)} />
        <Ellipse cx={17} cy={31} rx={4} ry={3.2} {...p.S(INK, 2)} />
        <Ellipse cx={27} cy={29} rx={4} ry={3.2} {...p.S(INK, 2)} />
      </G>
    ),
  },
  camera: {
    accent: '#3D6BE0',
    draw: (p, a) => (
      <G>
        <Path d="M30 28Q30 22 36 22L50 22Q56 22 56 28L56 32L30 32Z" {...p.S('#2A2F45', 3)} />
        <Rect x={66} y={25} width={12} height={7} rx={2} {...p.S('#E5432D', 3)} />
        <Path d="M10 40Q10 32 18 32L82 32Q90 32 90 40L90 76Q90 84 82 84L18 84Q10 84 10 76Z" {...p.S(a)} />
        {p.d && <Path d="M11.6 46L88.4 46M11.6 72L88.4 72" {...p.L('#2C4FAE', 3)} />}
        <Circle cx={50} cy={59} r={19} {...p.S('#FFF9EE')} />
        <Circle cx={50} cy={59} r={12} {...p.S('#2A2F45', 3)} />
        {p.d && (
          <G>
            <Circle cx={50} cy={59} r={5.6} fill="#4E5678" />
            <Circle cx={45.4} cy={54.6} r={3} fill={WHITE} />
            <Rect x={74} y={37} width={10} height={6} rx={1.6} fill="#FFF3B0" stroke={INK} strokeWidth={2.2} />
          </G>
        )}
      </G>
    ),
  },
  finger: {
    accent: '#F5B82E',
    draw: (p, a) => (
      <G>
        <Path d="M33 50L33 16A7.4 7.4 0 0 1 47.8 16L47.8 50Z" {...p.S(WHITE)} />
        <Path d="M28 52Q28 44 36 44L66 44Q74 44 74 52L74 70Q74 82 62 82L40 82Q28 82 28 70Z" {...p.S(WHITE)} />
        {p.d && (
          <G>
            <Path d="M48 44L48 58M58 44L58 58M66 46L66 58" {...p.L(INK, 2.6)} />
            <Path d="M28 60Q42 56 52 62Q56 66 52 70L40 70" {...p.L(INK, 3)} />
            <Path d="M38 20L38 34" {...p.L('#D9D2C3', 2.4)} />
          </G>
        )}
        <Path d="M32 80L70 80L72 92L30 92Z" {...p.S(a)} />
        {p.d && <Path d="M34 85L68 85" {...p.L('#D99A12', 2.2)} />}
        <Path d="M18 24L12 20M20 14L16 8M58 14L64 9M60 24L67 22" {...p.L(INK, 3)} />
      </G>
    ),
  },
  car: {
    accent: '#E5432D',
    draw: (p, a) => (
      <G>
        <Path d="M8 64Q8 54 18 52L28 50L38 34Q40 30 46 30L66 30Q72 30 75 35L84 50Q92 52 92 60L92 68Q92 74 86 74L14 74Q8 74 8 68Z" {...p.S(a)} />
        {p.d && (
          <G>
            <Path d="M42 36L52 36L52 50L33 50Z" fill="#BFE3F7" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M56 36L66 36Q70 36 72 40L77 50L56 50Z" fill="#BFE3F7" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M54 52L54 70M46 58L50 58" {...p.L('#B92E1C', 2.4)} />
            <Path d="M86 56L91 57L91 62L86 62Z" fill="#FFF3B0" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
            <Path d="M10 62L15 62" {...p.L('#B92E1C', 3)} />
          </G>
        )}
        <Circle cx={28} cy={74} r={10} {...p.S('#2A2F45')} />
        <Circle cx={72} cy={74} r={10} {...p.S('#2A2F45')} />
        {p.d && (
          <G>
            <Circle cx={28} cy={74} r={4} fill="#C9CED6" />
            <Circle cx={72} cy={74} r={4} fill="#C9CED6" />
          </G>
        )}
      </G>
    ),
  },
  plant: {
    accent: '#16A274',
    draw: (p, a) => (
      <G>
        <Path d="M50 58C40 50 36 34 44 20C54 28 56 44 50 58Z" {...p.S(a)} />
        <Path d="M50 58C56 46 68 38 82 40C78 52 64 60 50 58Z" {...p.S(a)} />
        <Path d="M48 58C38 56 26 60 20 72C30 74 42 68 48 58Z" {...p.S('#2DBB87')} />
        {p.d && <Path d="M50 56Q46 40 44 24M52 57Q66 48 79 42M47 59Q34 63 23 71" {...p.L('#0E7653', 2.2)} />}
        <Path d="M30 64L70 64L65 90Q64 92 62 92L38 92Q36 92 35 90Z" {...p.S('#D9733F')} />
        <Path d="M26 58L74 58L74 66L26 66Z" {...p.S('#E58A55')} />
        <Path d="M72 14Q78 22 72 26Q66 22 72 14Z" {...p.S('#7CC8F5', 2.6)} />
        <Path d="M84 24Q88 29 84 32Q80 29 84 24Z" {...p.S('#7CC8F5', 2.4)} />
        {p.d && <Path d="M38 74L36 84" {...p.L('#B85A2C', 2.4)} />}
      </G>
    ),
  },
  gavel: {
    accent: '#8A5A3B',
    draw: (p, a) => {
      const T = (d: string) => xf(d, -110, 90, 26, 0.74);
      return (
        <G>
          <Path d="M14 78Q14 72 20 72L62 72Q68 72 68 78L68 84Q68 88 64 88L18 88Q14 88 14 84Z" {...p.S('#5E3A24')} />
          {p.d && <Path d="M20 78L62 78" {...p.L('#8A5A3B', 2.4)} />}
          <Path d={T(GAVEL_LOCAL.handle)} {...p.S('#B9814F')} />
          <Path d={T(GAVEL_LOCAL.faceL)} {...p.S('#5E3A24')} />
          <Path d={T(GAVEL_LOCAL.faceR)} {...p.S('#5E3A24')} />
          <Path d={T(GAVEL_LOCAL.head)} {...p.S(a)} />
          {p.d && <Path d={T(GAVEL_LOCAL.bands)} {...p.L('#E2AC3F', 2.2)} />}
          <Path d={T(GAVEL_LOCAL.collar)} {...p.S('#E2AC3F', 3)} />
          <Path d="M74 70L82 66M72 78L82 80M14 64L8 58" {...p.L(INK, 3)} />
        </G>
      );
    },
  },
};

function CrimeIconImpl({ name, size, color }: { name: IconName; size: number; color?: string }): React.JSX.Element {
  const icon = ICONS[name] ?? ICONS.gavel;
  const a = color ?? icon.accent;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {icon.draw(stickerPen, a)}
      {icon.draw(artPen, a)}
    </Svg>
  );
}

/** A drawn sticker for a crime. `color` overrides the icon's main accent colour. */
export const CrimeIcon = memo(CrimeIconImpl);
