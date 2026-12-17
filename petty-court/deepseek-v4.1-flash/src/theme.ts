import { Platform } from 'react-native';

export const C = {
  paper: '#F4EBDD',
  paperDeep: '#EADDC7',
  paperLight: '#FBF6EC',
  card: '#FFFBF3',
  ink: '#1C1712',
  inkSoft: '#6B5F52',
  inkFaint: '#A89B8B',
  line: '#D8C9B4',
  tomato: '#EF4B2B',
  tomatoDark: '#C9351A',
  tomatoTint: '#FAD9CF',
  butter: '#F6C84A',
  butterDeep: '#E2AE2B',
  butterTint: '#FBEAB8',
  sage: '#A8C89F',
  sageDeep: '#2E6B4F',
  sageTint: '#D9E7D3',
  sky: '#A5C8E8',
  skyTint: '#D6E5F3',
  lilac: '#C7B4E6',
  lilacTint: '#E8DDF5',
  coral: '#E96B45',
  seafoam: '#8FCBC1',
  white: '#FFFFFF',
  guilty: '#E23E25',
  innocent: '#2F7657',
};

export const F = {
  display: 'Fraunces_900Black',
  displayItalic: 'Fraunces_900Black_Italic',
  serif: 'Fraunces_700Bold',
  serifItalic: 'Fraunces_700Bold_Italic',
  serifSemi: 'Fraunces_600SemiBold',
  serifMediumItalic: 'Fraunces_500Medium_Italic',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemi: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',
  bodyExtra: 'DMSans_800ExtraBold',
  mono: 'IBMPlexMono_500Medium',
  monoRegular: 'IBMPlexMono_400Regular',
  monoBold: 'IBMPlexMono_600SemiBold',
};

export const SHADOW = {
  web: { boxShadow: '4px 4px 0px #1C1712' } as object,
  native: {
    shadowColor: C.ink,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
};

export const isWeb = Platform.OS === 'web';

export const CATEGORY: Record<string, { label: string; short: string; tint: string; bold: string; ink: string }> = {
  food: { label: 'Food & Drink', short: 'FOOD', tint: C.butterTint, bold: C.butter, ink: C.ink },
  time: { label: 'Time & Plans', short: 'TIME', tint: C.tomatoTint, bold: C.tomato, ink: C.ink },
  stuff: { label: 'Stuff & Property', short: 'STUFF', tint: C.skyTint, bold: C.sky, ink: C.ink },
  social: { label: 'Social Crimes', short: 'SOCIAL', tint: C.lilacTint, bold: C.lilac, ink: C.ink },
  chores: { label: 'Home & Chores', short: 'HOME', tint: C.sageTint, bold: C.sage, ink: C.ink },
};

export const CATEGORY_ORDER = ['food', 'time', 'stuff', 'social', 'chores'] as const;
