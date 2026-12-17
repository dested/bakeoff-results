import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Rect,
} from 'react-native-svg';

declare module 'react-native' {
  namespace JSX {
    type Element = import('react').JSX.Element;
  }
}

export type FaceId =
  | 'priya'
  | 'marcus'
  | 'tessa'
  | 'ollie'
  | 'nadia'
  | 'jake'
  | 'amara'
  | 'felix'
  | 'rosa'
  | 'dev'
  | 'you'
  | 'judge';

export type FaceMood =
  | 'neutral'
  | 'happy'
  | 'smug'
  | 'shocked'
  | 'sad'
  | 'angry'
  | 'sleepy';

export type FaceColorSet = { bg: string; skin: string; hair: string; accent: string };

export const FACE_COLORS: Record<FaceId, FaceColorSet> = {
  priya: { bg: '#E8A33D', skin: '#A5713F', hair: '#2A2118', accent: '#2A9D8F' },
  marcus: { bg: '#F4A261', skin: '#F1C9A8', hair: '#1A1A1A', accent: '#264653' },
  tessa: { bg: '#EDE3FB', skin: '#F3D2B3', hair: '#B39DDB', accent: '#FFD166' },
  ollie: { bg: '#81B29A', skin: '#F2CDB0', hair: '#E07A5F', accent: '#F2E8CF' },
  nadia: { bg: '#22223B', skin: '#F2E3E0', hair: '#1B1B2F', accent: '#FF6B9D' },
  jake: { bg: '#2D6A4F', skin: '#D9A57C', hair: '#3B2A1E', accent: '#E76F51' },
  amara: { bg: '#3A5BA0', skin: '#5C3A24', hair: '#1F1510', accent: '#E9C46A' },
  felix: { bg: '#1D1D1D', skin: '#E8C39E', hair: '#F0E3A0', accent: '#B7E24C' },
  rosa: { bg: '#F7EDE0', skin: '#C9956B', hair: '#2B1B14', accent: '#C4342F' },
  dev: { bg: '#118AB2', skin: '#4A2C17', hair: '#17120E', accent: '#FFD166' },
  you: { bg: '#457B9D', skin: '#E0B08C', hair: '#6B4A2F', accent: '#F2E8CF' },
  judge: { bg: '#B5B5B5', skin: '#8D8D8D', hair: '#F5F2EA', accent: '#D4A017' },
};

const INK = '#241C15';
const MOUTH = '#7A3B34';

function Nose(props: { cx: number; cy: number; color: string; wide?: boolean }) {
  const { cx, cy, color, wide } = props;
  const s = wide ? 1.4 : 1;
  return (
    <Path
      d={`M ${cx - 1.2 * s},${cy - 2.6} Q ${cx + 2.5 * s},${cy + 0.4} ${cx - 0.5 * s},${cy + 2.7} Q ${cx - 1.5 * s},${cy + 3.1} ${cx - 1.8 * s},${cy + 2}`}
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      fill="none"
    />
  );
}

function Eye(props: {
  cx: number;
  cy: number;
  mood: FaceMood;
  skin: string;
  iris?: string;
  pupil?: 'round' | 'slit';
}) {
  const { cx, cy, mood, skin, iris = '#2A2118', pupil = 'round' } = props;
  const wide = mood === 'shocked';
  const rx = wide ? 7.2 : 6.2;
  const ry = wide ? 7.8 : 6.6;
  const irisR = wide ? 2.4 : 3.2;
  const irisCy = cy + (mood === 'sad' ? 1.1 : mood === 'sleepy' ? 1.4 : 0);
  let lid = 0;
  if (mood === 'happy') lid = 4.4;
  if (mood === 'smug') lid = 5.6;
  if (mood === 'sad') lid = 4;
  if (mood === 'angry') lid = 5.2;
  if (mood === 'sleepy') lid = 6.6;
  return (
    <G>
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#FFFFFF" />
      <Circle cx={cx} cy={irisCy} r={irisR} fill={iris} />
      {pupil === 'slit' ? (
        <Ellipse cx={cx} cy={irisCy} rx={1.1} ry={2.5} fill="#1A1410" />
      ) : (
        <Circle cx={cx} cy={irisCy} r={1.5} fill="#1A1410" />
      )}
      {lid > 0 ? (
        <Ellipse cx={cx} cy={cy - 5.2} rx={rx + 1.4} ry={lid} fill={skin} />
      ) : null}
      <Circle cx={cx + 1.1} cy={irisCy + 1.1} r={1} fill="#FFFFFF" />
    </G>
  );
}

function Brow(props: {
  cx: number;
  cy: number;
  mood: FaceMood;
  side: number;
  color: string;
  w?: number;
}) {
  const { cx, cy, mood, side, color, w = 2.4 } = props;
  const inner = cx + side * 5;
  const outer = cx - side * 5;
  let d: string;
  if (mood === 'happy') d = `M ${outer},${cy + 1} Q ${cx},${cy - 3.8} ${inner},${cy + 1}`;
  else if (mood === 'shocked') d = `M ${outer},${cy - 1.2} Q ${cx},${cy - 6} ${inner},${cy - 1.2}`;
  else if (mood === 'sad') d = `M ${outer},${cy + 2} Q ${cx},${cy} ${inner},${cy - 2.2}`;
  else if (mood === 'angry') d = `M ${outer},${cy - 2.2} L ${inner},${cy + 2.2}`;
  else if (mood === 'sleepy') d = `M ${outer},${cy + 1.2} Q ${cx},${cy + 2.2} ${inner},${cy + 1.2}`;
  else if (mood === 'smug' && side > 0) d = `M ${outer},${cy + 2} Q ${cx},${cy - 4} ${inner},${cy - 0.5}`;
  else if (mood === 'smug') d = `M ${outer},${cy + 0.5} Q ${cx},${cy + 0.6} ${inner},${cy + 1.6}`;
  else d = `M ${outer},${cy} L ${inner},${cy}`;
  return (
    <Path d={d} stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
  );
}

function Mouth(props: { cx: number; cy: number; mood: FaceMood; color: string }) {
  const { cx, cy, mood, color } = props;
  if (mood === 'shocked') {
    return <Ellipse cx={cx} cy={cy} rx={3.8} ry={5} fill="#6B3A3A" />;
  }
  let d: string;
  let w = 2.3;
  if (mood === 'happy') {
    d = `M ${cx - 8},${cy - 2} Q ${cx},${cy + 8} ${cx + 8},${cy - 2}`;
    w = 2.6;
  } else if (mood === 'smug') {
    d = `M ${cx - 3},${cy + 1.2} Q ${cx + 2},${cy + 1.4} ${cx + 7},${cy - 3.5}`;
  } else if (mood === 'sad') {
    d = `M ${cx - 6},${cy + 2} Q ${cx},${cy - 3.5} ${cx + 6},${cy + 2}`;
  } else if (mood === 'angry') {
    d = `M ${cx - 6},${cy - 0.5} L ${cx - 4},${cy + 1.7} L ${cx - 2},${cy - 0.5} L ${cx},${cy + 1.7} L ${cx + 2},${cy - 0.5} L ${cx + 4},${cy + 1.7} L ${cx + 6},${cy - 0.5}`;
    w = 2;
  } else if (mood === 'sleepy') {
    d = `M ${cx - 2.5},${cy} Q ${cx},${cy + 2.8} ${cx + 2.5},${cy}`;
    w = 2;
  } else {
    d = `M ${cx - 4},${cy} Q ${cx},${cy + 1.8} ${cx + 4},${cy}`;
  }
  return (
    <Path
      d={d}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

function CatMouth(props: { cx: number; cy: number; mood: FaceMood; color: string }) {
  const { cx, cy, mood, color } = props;
  if (mood === 'shocked') {
    return <Ellipse cx={cx} cy={cy + 5} rx={3.2} ry={4} fill="#6B3A3A" />;
  }
  const drop = mood === 'happy' ? 7.2 : mood === 'sleepy' ? 4.4 : 5.8;
  const spread = mood === 'happy' ? 7.5 : mood === 'angry' ? 5 : 6.3;
  const leftUp = mood === 'happy' ? 2.6 : mood === 'sad' ? -2.2 : mood === 'smug' ? 2.8 : mood === 'sleepy' ? 1 : 0;
  const rightUp = mood === 'happy' ? 2.6 : mood === 'sad' ? -2.2 : mood === 'smug' ? -1.4 : mood === 'sleepy' ? 1 : 0;
  return (
    <G>
      <Path
        d={`M ${cx},${cy} Q ${cx - 1.2},${cy + drop} ${cx - spread},${cy + drop + leftUp - 1}`}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={`M ${cx},${cy} Q ${cx + 1.2},${cy + drop} ${cx + spread},${cy + drop + rightUp - 1}`}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </G>
  );
}

function Bust(props: { skin: string; top: string }) {
  const { skin, top } = props;
  return (
    <G>
      <Path d="M 42,70 L 58,70 L 58,90 L 42,90 Z" fill={skin} />
      <Path d="M 4,100 C 8,84 26,77 50,77 C 74,77 92,84 96,100 Z" fill={top} />
    </G>
  );
}

function Features(props: {
  mood: FaceMood;
  skin: string;
  browColor: string;
  iris?: string;
  mouthColor?: string;
  eyeMood?: FaceMood;
  eyeY?: number;
  eyeDx?: number;
  browY?: number;
  noseY?: number;
  mouthY?: number;
  browW?: number;
  wideNose?: boolean;
  pupil?: 'round' | 'slit';
}) {
  const {
    mood,
    skin,
    browColor,
    iris,
    mouthColor = MOUTH,
    eyeMood,
    eyeY = 47,
    eyeDx = 12,
    browY = 37,
    noseY = 55,
    mouthY = 64,
    browW,
    wideNose,
    pupil,
  } = props;
  const lids = eyeMood ?? mood;
  return (
    <G>
      <Nose cx={50} cy={noseY} color={browColor} wide={wideNose} />
      <Eye cx={50 - eyeDx} cy={eyeY} mood={lids} skin={skin} iris={iris} pupil={pupil} />
      <Eye cx={50 + eyeDx} cy={eyeY} mood={lids} skin={skin} iris={iris} pupil={pupil} />
      <Brow cx={50 - eyeDx} cy={browY} mood={mood} side={1} color={browColor} w={browW} />
      <Brow cx={50 + eyeDx} cy={browY} mood={mood} side={-1} color={browColor} w={browW} />
      <Mouth cx={50} cy={mouthY} mood={mood} color={mouthColor} />
    </G>
  );
}

function Priya(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.priya;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Circle cx={30} cy={30} r={14} fill={c.hair} />
      <Circle cx={50} cy={21} r={16} fill={c.hair} />
      <Circle cx={70} cy={30} r={14} fill={c.hair} />
      <Ellipse cx={50} cy={44} rx={27} ry={27} fill={c.hair} />
      <Path
        d="M 30,36 C 28,50 29,64 36,70 C 42,75 58,75 64,70 C 71,64 72,50 70,36 C 66,28 34,28 30,36 Z"
        fill={c.skin}
      />
      <Ellipse cx={29} cy={52} rx={3.6} ry={5} fill={c.skin} />
      <Ellipse cx={71} cy={52} rx={3.6} ry={5} fill={c.skin} />
      <Circle cx={30} cy={31} r={8} fill={c.hair} />
      <Circle cx={50} cy={25} r={9} fill={c.hair} />
      <Circle cx={70} cy={31} r={8} fill={c.hair} />
      <Path d="M 30,37 Q 50,23 70,37 Q 50,31 30,37 Z" fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={INK}
        mouthColor={'#6B2E28'}
        eyeY={47}
        browY={38}
        noseY={55}
        mouthY={64}
      />
      <Path d="M 31,43 L 27.5,40" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Path d="M 69,43 L 72.5,40" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Circle cx={27} cy={62} r={5} stroke="#F0C24E" strokeWidth={2.2} fill="none" />
      <Circle cx={73} cy={62} r={5} stroke="#F0C24E" strokeWidth={2.2} fill="none" />
    </G>
  );
}

function Marcus(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.marcus;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Ellipse cx={50} cy={44} rx={23} ry={22} fill={c.hair} />
      <Ellipse cx={50} cy={50} rx={20} ry={22} fill={c.skin} />
      <Path d="M 27,42 C 27,22 73,22 73,42 L 73,45 C 62,40 38,40 27,45 Z" fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={INK}
        mouthColor={MOUTH}
        eyeY={47}
        eyeDx={12}
        browY={38}
        noseY={55}
        mouthY={64}
      />
      <Circle cx={38} cy={47} r={8.5} stroke={c.accent} strokeWidth={2} fill="none" />
      <Circle cx={62} cy={47} r={8.5} stroke={c.accent} strokeWidth={2} fill="none" />
      <Line x1={46.5} y1={47} x2={53.5} y2={47} stroke={c.accent} strokeWidth={2} />
      <Line x1={29.5} y1={46} x2={26} y2={45} stroke={c.accent} strokeWidth={2} strokeLinecap="round" />
      <Line x1={70.5} y1={46} x2={74} y2={45} stroke={c.accent} strokeWidth={2} strokeLinecap="round" />
    </G>
  );
}

function Tessa(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.tessa;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Path
        d="M 24,44 C 22,20 78,20 76,44 C 78,60 76,72 70,74 C 64,70 58,76 50,72 C 42,76 36,70 30,74 C 24,72 22,60 24,44 Z"
        fill={c.hair}
      />
      <Path
        d="M 30,38 C 28,52 32,66 50,74 C 68,66 72,52 70,38 C 66,28 34,28 30,38 Z"
        fill={c.skin}
      />
      <Circle cx={32} cy={30} r={9} fill={c.hair} />
      <Circle cx={46} cy={25} r={10} fill={c.hair} />
      <Circle cx={62} cy={28} r={9} fill={c.hair} />
      <Circle cx={70} cy={37} r={7} fill={c.hair} />
      <Circle cx={30} cy={40} r={7} fill={c.hair} />
      <Path d="M 30,38 Q 50,26 70,38 Q 52,33 30,38 Z" fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={'#7A5FAF'}
        mouthColor={MOUTH}
        eyeY={47}
        browY={38}
        noseY={55}
        mouthY={64}
      />
      <Ellipse cx={30} cy={54} rx={3.4} ry={4.8} fill={c.skin} />
      <Polygon
        points="29,54.8 29.82,56.87 32.04,57.01 30.33,58.43 30.88,60.59 29,59.4 27.12,60.59 27.67,58.43 25.96,57.01 28.18,56.87"
        fill={c.accent}
      />
    </G>
  );
}

function Ollie(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.ollie;
  const freckle = '#D9A075';
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Ellipse cx={50} cy={38} rx={23} ry={19} fill={c.hair} />
      <Circle cx={33} cy={28} r={8} fill={c.hair} />
      <Circle cx={43} cy={23} r={8} fill={c.hair} />
      <Circle cx={53} cy={22} r={8} fill={c.hair} />
      <Circle cx={63} cy={25} r={8} fill={c.hair} />
      <Circle cx={71} cy={31} r={7} fill={c.hair} />
      <Ellipse cx={50} cy={50} rx={21} ry={22} fill={c.skin} />
      <Path d="M 27,38 C 27,26 73,26 73,38 C 62,31 38,31 27,38 Z" fill={c.hair} />
      <Circle cx={34} cy={32} r={8} fill={c.hair} />
      <Circle cx={50} cy={29} r={8.5} fill={c.hair} />
      <Circle cx={66} cy={32} r={8} fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={'#B5563C'}
        mouthColor={MOUTH}
        eyeY={47}
        browY={38}
        noseY={55}
        mouthY={64}
      />
      <Circle cx={35} cy={55} r={0.9} fill={freckle} />
      <Circle cx={39} cy={57.5} r={0.9} fill={freckle} />
      <Circle cx={33} cy={58} r={0.9} fill={freckle} />
      <Circle cx={65} cy={55} r={0.9} fill={freckle} />
      <Circle cx={69} cy={57.5} r={0.9} fill={freckle} />
      <Circle cx={47} cy={53} r={0.9} fill={freckle} />
      <Circle cx={50} cy={52} r={0.9} fill={freckle} />
      <Circle cx={53} cy={53} r={0.9} fill={freckle} />
      <Circle cx={66} cy={61} r={1.3} fill="#8A5A3C" />
    </G>
  );
}

function Nadia(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.nadia;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Path d="M 18,36 C 18,14 82,14 82,36 L 82,92 L 62,92 L 64,50 C 64,36 36,36 36,50 L 38,92 L 18,92 Z" fill={c.hair} />
      <Rect x={21} y={30} width={6} height={58} rx={3} fill={c.accent} />
      <Ellipse cx={50} cy={50} rx={19} ry={25} fill={c.skin} />
      <Path d="M 31,42 C 31,24 69,24 69,42 C 60,32 40,32 31,42 Z" fill={c.hair} />
      <Features
        mood={mood}
        eyeMood={mood === 'neutral' ? 'sleepy' : mood}
        skin={c.skin}
        browColor={'#2A2A44'}
        mouthColor={MOUTH}
        eyeY={48}
        browY={39}
        noseY={56}
        mouthY={65}
      />
    </G>
  );
}

function Jake(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.jake;
  const stubble = '#7A5236';
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Ellipse cx={50} cy={38} rx={24} ry={21} fill={c.hair} />
      <Polygon points="28,30 22,11 39,26" fill={c.hair} />
      <Polygon points="42,23 37,7 53,22" fill={c.hair} />
      <Polygon points="56,21 59,8 68,26" fill={c.hair} />
      <Polygon points="72,30 81,17 73,37" fill={c.hair} />
      <Path
        d="M 30,34 C 28,52 30,66 38,72 C 44,76 56,76 62,72 C 70,66 72,52 70,34 C 62,26 38,26 30,34 Z"
        fill={c.skin}
      />
      <Path d="M 28,36 C 28,26 72,26 72,38 C 62,30 38,30 28,36 Z" fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={INK}
        mouthColor={MOUTH}
        eyeY={47}
        eyeDx={12}
        browY={38}
        noseY={55}
        mouthY={63}
      />
      <Circle cx={36} cy={65} r={1} fill={stubble} />
      <Circle cx={40} cy={68.5} r={1} fill={stubble} />
      <Circle cx={45} cy={71} r={1} fill={stubble} />
      <Circle cx={50} cy={72} r={1} fill={stubble} />
      <Circle cx={55} cy={71} r={1} fill={stubble} />
      <Circle cx={60} cy={68.5} r={1} fill={stubble} />
      <Circle cx={64} cy={65} r={1} fill={stubble} />
      <Circle cx={34} cy={61} r={1} fill={stubble} />
      <Circle cx={66} cy={61} r={1} fill={stubble} />
      <Circle cx={43} cy={73.5} r={1} fill={stubble} />
      <Circle cx={57} cy={73.5} r={1} fill={stubble} />
      <Circle cx={50} cy={75} r={1} fill={stubble} />
    </G>
  );
}

function Amara(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.amara;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Circle cx={50} cy={42} r={27} fill={c.hair} />
      <Circle cx={77} cy={42} r={6.5} fill={c.hair} />
      <Circle cx={71.8} cy={57.9} r={6.5} fill={c.hair} />
      <Circle cx={58.3} cy={67.7} r={6.5} fill={c.hair} />
      <Circle cx={41.7} cy={67.7} r={6.5} fill={c.hair} />
      <Circle cx={28.2} cy={57.9} r={6.5} fill={c.hair} />
      <Circle cx={23} cy={42} r={6.5} fill={c.hair} />
      <Circle cx={28.2} cy={26.1} r={6.5} fill={c.hair} />
      <Circle cx={41.7} cy={16.3} r={6.5} fill={c.hair} />
      <Circle cx={58.3} cy={16.3} r={6.5} fill={c.hair} />
      <Circle cx={71.8} cy={26.1} r={6.5} fill={c.hair} />
      <Ellipse cx={50} cy={52} rx={20} ry={23} fill={c.skin} />
      <Ellipse cx={29} cy={56} rx={3.4} ry={4.8} fill={c.skin} />
      <Ellipse cx={71} cy={56} rx={3.4} ry={4.8} fill={c.skin} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={'#1F1510'}
        mouthColor={'#C0705C'}
        eyeY={48}
        eyeDx={12}
        browY={38}
        noseY={57}
        mouthY={66}
        wideNose
      />
      <Circle cx={27} cy={62} r={4.5} stroke={c.accent} strokeWidth={2} fill="none" />
      <Circle cx={73} cy={62} r={4.5} stroke={c.accent} strokeWidth={2} fill="none" />
    </G>
  );
}

function Felix(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.felix;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Polygon points="30,36 21,11 43,30" fill={c.hair} />
      <Polygon points="40,30 35,5 53,26" fill={c.hair} />
      <Polygon points="52,28 57,3 67,28" fill={c.hair} />
      <Polygon points="64,32 76,11 72,37" fill={c.hair} />
      <Path
        d="M 30,32 C 28,48 32,62 50,74 C 68,62 72,48 70,32 C 62,24 38,24 30,32 Z"
        fill={c.skin}
      />
      <Path d="M 28,38 C 28,24 72,24 72,38 L 72,42 C 62,32 38,32 28,42 Z" fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={'#C4B057'}
        mouthColor={MOUTH}
        eyeY={47}
        browY={38}
        noseY={55}
        mouthY={63}
      />
      <Circle cx={29} cy={58} r={2.8} fill={c.accent} />
    </G>
  );
}

function Rosa(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.rosa;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Path
        d="M 29,40 C 27,54 28,62 31,64 C 34,60 35,50 35,42 Z"
        fill={c.hair}
      />
      <Path
        d="M 71,40 C 73,54 72,62 69,64 C 66,60 65,50 65,42 Z"
        fill={c.hair}
      />
      <Ellipse cx={50} cy={50} rx={19.5} ry={23.5} fill={c.skin} />
      <Path d="M 29,42 C 29,22 71,22 71,42 C 64,32 36,32 29,42 Z" fill={c.hair} />
      <Circle cx={73} cy={21} r={10} fill={c.hair} />
      <Ellipse cx={64} cy={29} rx={5.5} ry={4.5} fill={c.accent} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={c.hair}
        mouthColor={MOUTH}
        eyeY={47}
        browY={38}
        noseY={55}
        mouthY={64}
      />
      <Circle cx={63} cy={59} r={1.4} fill="#7A4A32" />
    </G>
  );
}

function Dev(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.dev;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Ellipse cx={50} cy={50} rx={22} ry={22} fill={c.skin} />
      <Ellipse cx={28} cy={54} rx={3.5} ry={5} fill={c.skin} />
      <Ellipse cx={72} cy={54} rx={3.5} ry={5} fill={c.skin} />
      <Ellipse cx={50} cy={27} rx={21} ry={8} fill={c.hair} />
      <Circle cx={32} cy={26} r={6.5} fill={c.hair} />
      <Circle cx={41} cy={22} r={6.5} fill={c.hair} />
      <Circle cx={50} cy={21} r={6.5} fill={c.hair} />
      <Circle cx={59} cy={22} r={6.5} fill={c.hair} />
      <Circle cx={68} cy={26} r={6.5} fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={'#0D0A08'}
        mouthColor={'#C97B63'}
        eyeY={47}
        eyeDx={12.5}
        browY={37}
        noseY={55}
        mouthY={64}
        wideNose
      />
    </G>
  );
}

function You(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.you;
  return (
    <G>
      <Bust skin={c.skin} top={c.accent} />
      <Ellipse cx={50} cy={36} rx={22} ry={16} fill={c.hair} />
      <Ellipse cx={50} cy={50} rx={20} ry={23} fill={c.skin} />
      <Polygon points="36,26 31,11 45,23" fill={c.hair} />
      <Polygon points="52,23 55,9 63,23" fill={c.hair} />
      <Path d="M 28,40 C 28,26 72,26 72,40 C 64,34 58,36 50,33 C 42,30 34,35 28,40 Z" fill={c.hair} />
      <Features
        mood={mood}
        skin={c.skin}
        browColor={'#6B4A2F'}
        mouthColor={MOUTH}
        eyeY={47}
        browY={38}
        noseY={55}
        mouthY={64}
      />
      <Polygon points="57,66 60,66.5 58.5,69" fill="#B8894A" />
      <Circle cx={61.2} cy={68.8} r={0.9} fill="#B8894A" />
      <Circle cx={40} cy={24} r={1} fill="#B8894A" />
      <Circle cx={58} cy={18} r={0.9} fill="#B8894A" />
      <Circle cx={30} cy={31} r={0.8} fill="#B8894A" />
    </G>
  );
}

function Judge(props: { mood: FaceMood }) {
  const mood = props.mood;
  const c = FACE_COLORS.judge;
  const browMood: FaceMood = mood === 'neutral' ? 'angry' : mood;
  const fur = c.skin;
  const furDark = '#6E6E6E';
  const furLight = '#A8A8A8';
  const wig = c.hair;
  const gold = c.accent;
  return (
    <G>
      <Path d="M 2,100 C 8,82 26,74 50,74 C 74,74 92,82 98,100 Z" fill={fur} stroke={furDark} strokeWidth={1.4} />
      <Path d="M 16,96 Q 22,88 28,85" stroke={furDark} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M 12,100 Q 18,94 22,91" stroke={furDark} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M 84,96 Q 78,88 72,85" stroke={furDark} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M 88,100 Q 82,94 78,91" stroke={furDark} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Polygon points="30,42 20,14 46,32" fill={fur} stroke={furDark} strokeWidth={1.4} strokeLinejoin="round" />
      <Polygon points="70,42 80,14 54,32" fill={fur} stroke={furDark} strokeWidth={1.4} strokeLinejoin="round" />
      <Polygon points="31,40 24,22 41,33" fill="#B58C8C" />
      <Polygon points="69,40 76,22 59,33" fill="#B58C8C" />
      <Circle cx={32} cy={64} r={12} fill={fur} stroke={furDark} strokeWidth={1.4} />
      <Circle cx={68} cy={64} r={12} fill={fur} stroke={furDark} strokeWidth={1.4} />
      <Ellipse cx={50} cy={54} rx={27} ry={23} fill={fur} stroke={furDark} strokeWidth={1.4} />
      <Path d="M 42,38 L 44,46" stroke={furDark} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M 50,36 L 50,45" stroke={furDark} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M 58,38 L 56,46" stroke={furDark} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M 30,58 L 38,60" stroke={furDark} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M 30,64 L 37,65.5" stroke={furDark} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M 70,58 L 62,60" stroke={furDark} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M 70,64 L 63,65.5" stroke={furDark} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Ellipse cx={50} cy={30} rx={23} ry={9} fill={wig} />
      <Circle cx={25} cy={40} r={5} fill={wig} />
      <Circle cx={22} cy={48} r={5} fill={wig} />
      <Circle cx={21} cy={56} r={5} fill={wig} />
      <Circle cx={75} cy={40} r={5} fill={wig} />
      <Circle cx={78} cy={48} r={5} fill={wig} />
      <Circle cx={79} cy={56} r={5} fill={wig} />
      <Line x1={50} y1={22} x2={50} y2={30} stroke="#DDD5C0" strokeWidth={1.2} strokeLinecap="round" />
      <Eye cx={37} cy={52} mood={mood} skin={fur} iris="#C9A227" pupil="slit" />
      <Eye cx={63} cy={52} mood={mood} skin={fur} iris="#C9A227" pupil="slit" />
      <Brow cx={37} cy={45} mood={browMood} side={1} color="#4F4F4F" w={3} />
      <Brow cx={63} cy={45} mood={browMood} side={-1} color="#4F4F4F" w={3} />
      <Ellipse cx={44} cy={66} rx={9} ry={7} fill={furLight} />
      <Ellipse cx={56} cy={66} rx={9} ry={7} fill={furLight} />
      <Path d="M 50,58 L 55,63 Q 50,65.5 45,63 Z" fill="#C98282" />
      <Line x1={36} y1={62} x2={14} y2={57} stroke="#5A5A5A" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={36} y1={67} x2={12} y2={67} stroke="#5A5A5A" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={36} y1={71} x2={14} y2={77} stroke="#5A5A5A" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={64} y1={62} x2={86} y2={57} stroke="#5A5A5A" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={64} y1={67} x2={88} y2={67} stroke="#5A5A5A" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={64} y1={71} x2={86} y2={77} stroke="#5A5A5A" strokeWidth={1.3} strokeLinecap="round" />
      <CatMouth cx={50} cy={64} mood={mood} color="#4A4A4A" />
      <Path d="M 26,82 Q 50,96 74,82 L 74,88 Q 50,102 26,88 Z" fill={gold} />
      <Circle cx={50} cy={90} r={7} fill={gold} />
      <Circle cx={50} cy={90} r={3.6} stroke="#F0D060" strokeWidth={1.5} fill="none" />
    </G>
  );
}

const PORTRAITS: Record<FaceId, (props: { mood: FaceMood }) => import('react-native').JSX.Element> = {
  priya: Priya,
  marcus: Marcus,
  tessa: Tessa,
  ollie: Ollie,
  nadia: Nadia,
  jake: Jake,
  amara: Amara,
  felix: Felix,
  rosa: Rosa,
  dev: Dev,
  you: You,
  judge: Judge,
};

export type FaceProps = {
  id: FaceId;
  size?: number;
  mood?: FaceMood;
  style?: import('react-native').ViewStyle;
};

export function Face(props: FaceProps): import('react-native').JSX.Element {
  const { id, size = 64, mood = 'neutral', style } = props;
  const colors = FACE_COLORS[id];
  const Portrait = PORTRAITS[id];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style}>
      <Rect x={0} y={0} width={100} height={100} fill={colors.bg} />
      <Circle cx={50} cy={46} r={40} fill="#FFFFFF" opacity={0.09} />
      <Portrait mood={mood} />
    </Svg>
  );
}
