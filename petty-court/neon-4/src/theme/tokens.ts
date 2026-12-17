export const Colors = {
  // Core Courthouse Paper & Ink
  parchment: '#F6F0E1',
  parchmentWarm: '#EFE5CE',
  parchmentDeep: '#E3D5B7',
  paperWhite: '#FCF9F2',
  ink: '#1C1613',
  inkSoft: '#4A3F38',
  inkMuted: '#7E7065',
  border: '#2B221D',
  borderSoft: '#D1C2A5',

  // Judicial Accents
  crimson: '#C8322B',
  crimsonDark: '#961F1A',
  crimsonTint: '#FAE4E2',
  brass: '#D4A037',
  brassLight: '#F3D687',
  brassDark: '#946816',
  teal: '#1F7A6E',
  tealDark: '#14554C',
  tealTint: '#DFF2EE',
  highlighter: '#F6DC5E',
  highlighterSoft: '#FCF2B8',
  mahogany: '#3A1D12',
  mahoganyMid: '#592E1C',

  // TV Courtroom Verdict Dark Studio
  studioBg: '#16110E',
  studioSurface: '#241B16',
  studioBorder: '#523C2B',
  studioGold: '#F4C95D',
  studioCream: '#FBF5E6',

  // Expressive Badge Tints
  orange: '#D96B27',
  orangeTint: '#FDECE0',
  plum: '#6E3B6E',
  plumTint: '#F2E6F2',
} as const;

export const Fonts = {
  displayBlack: 'Fraunces_900Black',
  displayBold: 'Fraunces_700Bold',
  displaySemiBold: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_700Bold_Italic',
  mono: 'SpaceMono_400Regular',
  monoBold: 'SpaceMono_700Bold',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
} as const;

export const Radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const Shadows = {
  card: {
    shadowColor: '#1C1613',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 0,
    elevation: 3,
  },
  hard: {
    shadowColor: '#1C1613',
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  hardSm: {
    shadowColor: '#1C1613',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 2,
  },
  floating: {
    shadowColor: '#1C1613',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;
