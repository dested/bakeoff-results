import { useColorScheme, useWindowDimensions, PixelRatio, Platform } from 'react-native';
import { useStore } from './lib/store';

export type Scheme = 'day' | 'night';

export interface Colors {
  scheme: Scheme;
  bg: string;
  surface: string;
  raised: string;
  line: string;
  lineStrong: string;
  text: string;
  textSoft: string;
  /** lantern amber: the one thing to press */
  accent: string;
  accentPressed: string;
  onAccent: string;
  /** pine */
  primary: string;
  onPrimary: string;
  primarySoft: string;
  /** needs you / urgent */
  ember: string;
  onEmber: string;
  emberSoft: string;
  emberText: string;
  good: string;
  goodSoft: string;
  warn: string;
  warnSoft: string;
  focus: string;
  shade: string;
}

export const day: Colors = {
  scheme: 'day',
  bg: '#F4EEE1',
  surface: '#FCF9F2',
  raised: '#FFFFFF',
  line: '#DDD3BF',
  lineStrong: '#8C8571',
  text: '#17211B',
  textSoft: '#465249',
  accent: '#F2B84B',
  accentPressed: '#E0A12C',
  onAccent: '#17211B',
  primary: '#16382B',
  onPrimary: '#F8F3E8',
  primarySoft: '#E3EBDD',
  ember: '#A93B22',
  onEmber: '#FFFFFF',
  emberSoft: '#F8E1D6',
  emberText: '#8A2C17',
  good: '#1D6B45',
  goodSoft: '#DCEBDD',
  warn: '#7A5200',
  warnSoft: '#FBEBC4',
  focus: '#0B5FFF',
  shade: 'rgba(12,26,21,0.55)',
};

export const night: Colors = {
  scheme: 'night',
  bg: '#0B1813',
  surface: '#13261E',
  raised: '#1A3328',
  line: '#2B4A3C',
  lineStrong: '#6F8A7C',
  text: '#F6F0E3',
  textSoft: '#BECABC',
  accent: '#F2B84B',
  accentPressed: '#E0A12C',
  onAccent: '#17211B',
  primary: '#E9E2CF',
  onPrimary: '#10271E',
  primarySoft: '#1F3D30',
  ember: '#C2512F',
  onEmber: '#FFFFFF',
  emberSoft: '#3A1C14',
  emberText: '#FFB59E',
  good: '#86D6A6',
  goodSoft: '#173A2A',
  warn: '#F4CF7A',
  warnSoft: '#3A2E10',
  focus: '#9CC2FF',
  shade: 'rgba(0,0,0,0.6)',
};

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displaySoft: 'Fraunces_500Medium',
  body: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
};

export const TEXT_SIZES = [
  { label: 'Regular', scale: 1 },
  { label: 'Large', scale: 1.25 },
  { label: 'Largest', scale: 1.55 },
] as const;

/** The most the text is ever enlarged (app setting times the phone's own setting). */
export const MAX_TOTAL_SCALE = 2.1;

export function useColors(): Colors {
  const pref = useStore((s) => s.prefs.theme);
  const system = useColorScheme();
  const scheme: Scheme = pref === 'auto' ? (system === 'dark' ? 'night' : 'day') : pref;
  return scheme === 'night' ? night : day;
}

let browserScale: number | null = null;
/** A browser's own "font size" setting (Chrome: Settings, Appearance), as a multiple of the usual 16 px. */
function browserFontScale(): number {
  if (browserScale != null) return browserScale;
  try {
    const px = parseFloat(getComputedStyle(document.documentElement).fontSize);
    browserScale = px > 0 ? Math.max(1, Math.min(px / 16, 2)) : 1;
  } catch {
    browserScale = 1;
  }
  return browserScale;
}

/** How much bigger than designed the text is right now, counting the phone's setting too. */
export function useTextScale() {
  const size = useStore((s) => s.prefs.textSize);
  const { fontScale: sys, width, height } = useWindowDimensions();
  const app = TEXT_SIZES[size]?.scale ?? 1;
  const system = Platform.OS === 'web' ? browserFontScale() : sys || PixelRatio.getFontScale() || 1;
  const total = Math.min(app * system, MAX_TOTAL_SCALE);
  return {
    app,
    system,
    total,
    /**
     * Multiply designed text sizes by this. In a browser that is the whole
     * enlargement. On a phone the system multiplies text by its own setting
     * afterwards (capped per text, see maxFontSizeMultiplier in ui/kit), so
     * only the app's share goes here.
     */
    factor: Platform.OS === 'web' ? total : app,
    /** put things under each other instead of side by side */
    stacked: total >= 1.3 || width < 350,
    /** a short screen, or a small one with large text: nothing may be pinned, everything scrolls */
    cramped: height < 620 || (total >= 1.3 && height < 700) || (total >= 1.2 && width < 350 && height < 760),
    /** narrow and large at once: drop decoration so the words get the room */
    tight: width < 350 && total >= 1.3,
    width,
    height,
  };
}

export const radius = { s: 10, m: 16, l: 22, xl: 28 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
