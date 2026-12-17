import { PixelRatio, useColorScheme, useWindowDimensions } from 'react-native';
import { useStore } from './lib/store';

export const light = {
  bg: '#F4EFE4',
  surface: '#FFFDF8',
  surfaceAlt: '#EAE3D3',
  ink: '#16211C',
  inkSoft: '#4B5852',
  line: '#D6CDB9',
  pine: '#16342A',
  pineInk: '#F4EFE4',
  pineSoft: '#DCE7DD',
  lake: '#2B6862',
  buoy: '#B13F16',
  buoyInk: '#FFFFFF',
  buoySoft: '#F6DDD1',
  amber: '#F3B63F',
  amberInk: '#241A05',
  amberSoft: '#FBEBC4',
  good: '#2C6A43',
  goodSoft: '#DCEEDF',
  bad: '#A3311C',
  badSoft: '#F7DCD5',
  focus: '#B13F16',
  shadow: 'rgba(22,33,28,0.10)',
};

export type Palette = typeof light;

export const dark: Palette = {
  bg: '#0E1814',
  surface: '#16231E',
  surfaceAlt: '#1E2E27',
  ink: '#F2EDE1',
  inkSoft: '#B7C2BB',
  line: '#2F4038',
  pine: '#A9D1B4',
  pineInk: '#0E1814',
  pineSoft: '#1F3329',
  lake: '#8FCFC6',
  buoy: '#F0794A',
  buoyInk: '#1A0A03',
  buoySoft: '#3A2117',
  amber: '#F3B63F',
  amberInk: '#241A05',
  amberSoft: '#3A2E12',
  good: '#8FD3A5',
  goodSoft: '#173025',
  bad: '#FF9A85',
  badSoft: '#3A1D17',
  focus: '#F0794A',
  shadow: 'rgba(0,0,0,0.4)',
};

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  body: 'AtkinsonHyperlegibleNext_400Regular',
  bodyBold: 'AtkinsonHyperlegibleNext_700Bold',
  bodyMedium: 'AtkinsonHyperlegibleNext_600SemiBold',
};

export const space = (n: number) => n * 4;

export function useTheme() {
  const system = useColorScheme();
  const pref = useStore((s) => s.prefs.theme);
  const scale = useStore((s) => s.prefs.textScale);
  const mode = pref === 'auto' ? (system === 'dark' ? 'dark' : 'light') : pref;
  return { c: mode === 'dark' ? dark : light, mode, scale } as const;
}

/** True when there is little room for words: a narrow window, a zoomed page, or very large text. */
export function useNarrow() {
  const { width, fontScale } = useWindowDimensions();
  const scale = useStore((s) => s.prefs.textScale) * Math.min(fontScale || PixelRatio.getFontScale() || 1, 2.6);
  return { narrow: width / scale < 340, width, roomy: width / scale };
}
