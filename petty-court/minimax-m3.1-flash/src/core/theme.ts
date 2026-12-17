import { Platform, TextStyle } from 'react-native';

export const palette = {
  ink: '#16111F',
  ink2: '#241B33',
  ink3: '#332647',
  paper: '#F7F0E1',
  paper2: '#EBDFC8',
  paper3: '#DCCBAE',
  line: '#120E1A',
  red: '#E24B2E',
  redDark: '#A82F19',
  green: '#2FA57D',
  greenDark: '#1C6E55',
  gold: '#F2B93C',
  goldDark: '#BC8A15',
  blue: '#4E7CF0',
  plum: '#6D4CD1',
  cream: '#FFF9EE',
  mute: '#9A8FA8',
  mute2: '#6E6380',
};

export const fonts = {
  display: 'Bangers_400Regular',
  body: 'Nunito_400Regular',
  bodyBold: 'Nunito_700Bold',
  bodyBlack: 'Nunito_900Black',
  bodySemi: 'Nunito_600SemiBold',
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

export const space = (n: number) => n * 4;

export const hardShadow = {
  shadowColor: '#000',
  shadowOpacity: 0.42,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 5 },
  elevation: 6,
};

export const softShadow = {
  shadowColor: '#000',
  shadowOpacity: 0.3,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 10,
};

export const type = {
  stamp: {
    fontFamily: fonts.display,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  } as TextStyle,
  display: {
    fontFamily: fonts.display,
    letterSpacing: 0.6,
  } as TextStyle,
  title: {
    fontFamily: fonts.bodyBlack,
    letterSpacing: -0.3,
  } as TextStyle,
  body: {
    fontFamily: fonts.body,
  } as TextStyle,
  label: {
    fontFamily: fonts.bodyBlack,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  } as TextStyle,
};

export const hairline = {
  borderWidth: 2,
  borderColor: palette.line,
};

export const sheetShadow =
  Platform.OS === 'web'
    ? ({ boxShadow: '0 10px 30px rgba(0,0,0,0.45)' } as any)
    : softShadow;

export const theme = { palette, fonts, radius, space, type, hairline, hardShadow, softShadow };
export default theme;
