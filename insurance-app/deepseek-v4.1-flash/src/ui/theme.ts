import { Platform, ViewStyle } from 'react-native';

export const colors = {
  bg: '#F5F0E6',
  bgDeep: '#ECE4D4',
  surface: '#FFFDF8',
  surfaceAlt: '#F0E9DC',
  surfaceWarm: '#FAF5EB',
  ink: '#172622',
  inkSoft: '#4B5B55',
  inkMuted: '#6D7A74',
  inkOnDark: '#FFF9EC',
  inkOnDarkSoft: '#C8D6CF',
  pine: '#143F35',
  pineMid: '#215A4B',
  pineLight: '#3B7A68',
  pineSoft: '#DDE9E1',
  pineMist: '#EDF3EE',
  coral: '#D65338',
  coralDark: '#B54028',
  coralSoft: '#F9E2D8',
  coralMist: '#FCEEE8',
  amber: '#E59A2F',
  amberDark: '#A86512',
  amberSoft: '#FBEBCF',
  amberMist: '#FDF4E3',
  line: '#E4DBCB',
  lineStrong: '#D3C7B4',
  lineOnDark: 'rgba(255,249,236,0.16)',
  white: '#FFFFFF',
  success: '#2B6B50',
  successSoft: '#DCEBE1',
  warning: '#9A5B0F',
  warningSoft: '#FBEACB',
  danger: '#A83A28',
  dangerSoft: '#F8E0D8',
  night: '#06130F',
  nightCard: '#0C241E',
  nightLine: 'rgba(255,249,236,0.18)',
  overlay: 'rgba(9,21,18,0.55)',
};

export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
  serif: 'Fraunces_600SemiBold',
  serifBold: 'Fraunces_700Bold',
};

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  huge: 36,
};

export const MAX_CONTENT = 560;

export const shadowSoft: ViewStyle = Platform.select({
  web: { boxShadow: '0 8px 26px rgba(23, 38, 34, 0.07)' } as any,
  default: {
    shadowColor: '#172622',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
});

export const shadowLifted: ViewStyle = Platform.select({
  web: { boxShadow: '0 14px 36px rgba(23, 38, 34, 0.13)' } as any,
  default: {
    shadowColor: '#172622',
    shadowOpacity: 0.13,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
});

export const shadowTab: ViewStyle = Platform.select({
  web: { boxShadow: '0 -6px 24px rgba(23, 38, 34, 0.06)' } as any,
  default: {
    shadowColor: '#172622',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
});

export const categoryColor = (category: 'auto' | 'home' | 'boat') => {
  if (category === 'auto') return { fg: colors.coral, bg: colors.coralSoft };
  if (category === 'home') return { fg: colors.pine, bg: colors.pineSoft };
  return { fg: colors.amberDark, bg: colors.amberSoft };
};
